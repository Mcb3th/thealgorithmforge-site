-- Review only; requires agent-permissions-review.sql.
begin;
create function workforce_private.accessible_client_ids() returns uuid[] language plpgsql stable security definer set search_path='' as $$
begin
if auth.uid() is null or not exists(select 1 from public.team_members m where m.user_id=auth.uid() and m.status='active') or exists(select 1 from public.admin_users where user_id=auth.uid()) or exists(select 1 from public.client_users where user_id=auth.uid()) then raise exception 'Access denied' using errcode='42501'; end if;
return coalesce((select array_agg(c.id order by c.id) from public.clients c where c.offboarded_at is null and workforce_private.can_access(c.id,'clients.read')),array[]::uuid[]);
end; $$;
revoke all on function workforce_private.accessible_client_ids() from public,anon,authenticated;
grant execute on function workforce_private.accessible_client_ids() to authenticated;
create function public.agent_check_access() returns uuid[] language sql stable security invoker set search_path='' as $$ select workforce_private.accessible_client_ids() $$;
revoke all on function public.agent_check_access() from public,anon,authenticated;
grant execute on function public.agent_check_access() to authenticated;
commit;