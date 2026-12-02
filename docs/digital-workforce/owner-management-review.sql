-- Review only; not a production migration.
begin;
create table workforce_private.owners(user_id uuid primary key references public.admin_users(user_id) on delete cascade);
create table workforce_private.owner_activity(id bigint generated always as identity primary key,actor_id uuid not null,target_id uuid not null,action text not null,details jsonb not null,occurred_at timestamptz not null default now());
alter table workforce_private.owners enable row level security;
alter table workforce_private.owner_activity enable row level security;
revoke all on workforce_private.owners,workforce_private.owner_activity from public,anon,authenticated;
CREATE OR REPLACE FUNCTION workforce_private.require_owner()
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
if auth.uid() is null or not exists(select 1 from workforce_private.owners where user_id=auth.uid()) then raise exception 'Access denied' using errcode='42501'; end if;
end; $function$;

CREATE OR REPLACE FUNCTION public.workforce_enroll_member(p_user_id uuid, p_display_name text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
perform workforce_private.require_owner();
if p_user_id is null or p_display_name is null or length(trim(p_display_name)) not between 1 and 120 then raise exception 'Invalid member' using errcode='22023'; end if;
if not exists(select 1 from auth.users where id=p_user_id) then raise exception 'Unknown identity' using errcode='22023'; end if;
insert into public.team_members(user_id,display_name,role,status) values(p_user_id,trim(p_display_name),'ai_agent','suspended');
insert into workforce_private.owner_activity(actor_id,target_id,action,details) values(auth.uid(),p_user_id,'member.enroll',jsonb_build_object('status','suspended'));
return p_user_id;
end; $function$;

CREATE OR REPLACE FUNCTION public.workforce_get_activity(p_limit integer DEFAULT 50)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
perform workforce_private.require_owner();
if p_limit is null or p_limit not between 1 and 200 then raise exception 'Invalid limit' using errcode='22023'; end if;
return jsonb_build_object('agent_activity',coalesce((select jsonb_agg(to_jsonb(a) order by a.occurred_at desc,a.id desc) from (select * from public.team_activity_log order by occurred_at desc,id desc limit p_limit) a),'[]'::jsonb),'owner_activity',coalesce((select jsonb_agg(to_jsonb(a) order by a.occurred_at desc,a.id desc) from (select * from workforce_private.owner_activity order by occurred_at desc,id desc limit p_limit) a),'[]'::jsonb));
end; $function$;

CREATE OR REPLACE FUNCTION public.workforce_list_members()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
perform workforce_private.require_owner();
return coalesce((select jsonb_agg(to_jsonb(m) || jsonb_build_object('assignments',coalesce((select jsonb_agg(to_jsonb(a)) from public.team_client_access a where a.user_id=m.user_id),'[]'::jsonb))) from public.team_members m),'[]'::jsonb);
end; $function$;

CREATE OR REPLACE FUNCTION public.workforce_set_assignment(p_user_id uuid, p_client_id uuid, p_permissions text[])
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
perform workforce_private.require_owner();
if p_permissions is null or array_position(p_permissions,null) is not null or not (p_permissions <@ array['clients.read','content.read','drafts.create','drafts.edit']::text[]) then raise exception 'Invalid permissions' using errcode='22023'; end if;
if not exists(select 1 from public.clients where id=p_client_id and offboarded_at is null) or not exists(select 1 from public.team_members where user_id=p_user_id) then raise exception 'Invalid assignment' using errcode='22023'; end if;
insert into public.team_client_access(user_id,client_id,permissions) values(p_user_id,p_client_id,p_permissions) on conflict(user_id,client_id) do update set permissions=excluded.permissions;
insert into workforce_private.owner_activity(actor_id,target_id,action,details) values(auth.uid(),p_user_id,'assignment.set',jsonb_build_object('client_id',p_client_id,'permissions',p_permissions));
end; $function$;

CREATE OR REPLACE FUNCTION public.workforce_set_status(p_user_id uuid, p_status text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
perform workforce_private.require_owner();
if p_status is null or p_status not in ('active','suspended') then raise exception 'Invalid status' using errcode='22023'; end if;
update public.team_members set status=p_status where user_id=p_user_id;
if not found then raise exception 'Unknown member' using errcode='22023'; end if;
insert into workforce_private.owner_activity(actor_id,target_id,action,details) values(auth.uid(),p_user_id,'status.set',jsonb_build_object('status',p_status));
end; $function$;

revoke all on function workforce_private.require_owner() from public,anon,authenticated;
revoke all on function public.workforce_list_members() from public,anon,authenticated;
grant execute on function public.workforce_list_members() to authenticated;
revoke all on function public.workforce_set_status(uuid,text) from public,anon,authenticated;
grant execute on function public.workforce_set_status(uuid,text) to authenticated;
revoke all on function public.workforce_set_assignment(uuid,uuid,text[]) from public,anon,authenticated;
grant execute on function public.workforce_set_assignment(uuid,uuid,text[]) to authenticated;
revoke all on function public.workforce_get_activity(integer) from public,anon,authenticated;
grant execute on function public.workforce_get_activity(integer) to authenticated;
revoke all on function public.workforce_enroll_member(uuid,text) from public,anon,authenticated;
grant execute on function public.workforce_enroll_member(uuid,text) to authenticated;
commit;
