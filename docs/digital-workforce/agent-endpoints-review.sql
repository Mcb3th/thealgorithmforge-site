-- Review only; not a production migration.
begin;
CREATE OR REPLACE FUNCTION public.agent_create_draft(p_client_id uuid, p_title text, p_content_type text, p_caption text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_id uuid;
begin
if not workforce_private.can_access(p_client_id,'drafts.create') or not exists(select 1 from public.clients where id=p_client_id and offboarded_at is null) then raise exception 'Access denied' using errcode='42501'; end if;
if p_title is null or length(trim(p_title)) not between 1 and 250 or p_content_type is null or p_content_type not in ('static_post','carousel','short_form_video','story','other') or length(p_caption)>20000 then raise exception 'Invalid draft' using errcode='22023'; end if;
insert into public.content_items(client_id,title,content_type,caption,status,approval_status,client_visible,created_by) values(p_client_id,trim(p_title),p_content_type,p_caption,'draft','not_requested',false,auth.uid()) returning id into v_id;
insert into public.team_activity_log(actor_id,client_id,action) values(auth.uid(),p_client_id,'drafts.create');
return v_id;
end; $function$;

CREATE OR REPLACE FUNCTION public.agent_get_clients()
 RETURNS TABLE(client_id uuid, business_name text, website text, business_description text)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
if auth.uid() is null or not exists(select 1 from public.team_members m where m.user_id=auth.uid() and m.status='active') then raise exception 'Access denied' using errcode='42501'; end if;
return query
with allowed as materialized (select c.id,c.business_name,c.website,c.business_description from public.clients c where c.offboarded_at is null and workforce_private.can_access(c.id,'clients.read')),
logged as (insert into public.team_activity_log(actor_id,client_id,action) select auth.uid(),a.id,'clients.read' from allowed a returning team_activity_log.client_id)
select a.id,a.business_name,a.website,a.business_description from allowed a join logged l on l.client_id=a.id;
end; $function$;

CREATE OR REPLACE FUNCTION public.agent_get_content(p_client_id uuid)
 RETURNS TABLE(id uuid, title text, content_type text, caption text, status text, approval_status text, created_by uuid)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
if not workforce_private.can_access(p_client_id,'content.read') or not exists(select 1 from public.clients c where c.id=p_client_id and c.offboarded_at is null) then raise exception 'Access denied' using errcode='42501'; end if;
insert into public.team_activity_log(actor_id,client_id,action) values(auth.uid(),p_client_id,'content.read');
return query select c.id,c.title,c.content_type,c.caption,c.status,c.approval_status,c.created_by from public.content_items c where c.client_id=p_client_id;
end; $function$;

CREATE OR REPLACE FUNCTION public.agent_update_draft(p_client_id uuid, p_id uuid, p_title text, p_caption text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_id uuid;
begin
if not workforce_private.can_access(p_client_id,'drafts.edit') or not exists(select 1 from public.clients c where c.id=p_client_id and c.offboarded_at is null) then raise exception 'Access denied' using errcode='42501'; end if;
if p_title is null or length(trim(p_title)) not between 1 and 250 or length(p_caption)>20000 then raise exception 'Invalid draft' using errcode='22023'; end if;
update public.content_items c set title=trim(p_title),caption=p_caption,updated_at=now() where c.id=p_id and c.client_id=p_client_id and c.created_by=auth.uid() and c.status='draft' and c.approval_status='not_requested' and not c.client_visible returning c.id into v_id;
if v_id is null then raise exception 'Access denied' using errcode='42501'; end if;
insert into public.team_activity_log(actor_id,client_id,action) values(auth.uid(),p_client_id,'drafts.edit');
return v_id;
end; $function$;
revoke all on function public.agent_get_clients() from public,anon,authenticated;
grant execute on function public.agent_get_clients() to authenticated;
revoke all on function public.agent_get_content(uuid) from public,anon,authenticated;
grant execute on function public.agent_get_content(uuid) to authenticated;
revoke all on function public.agent_create_draft(uuid,text,text,text) from public,anon,authenticated;
grant execute on function public.agent_create_draft(uuid,text,text,text) to authenticated;
revoke all on function public.agent_update_draft(uuid,uuid,text,text) from public,anon,authenticated;
grant execute on function public.agent_update_draft(uuid,uuid,text,text) to authenticated;
commit;
