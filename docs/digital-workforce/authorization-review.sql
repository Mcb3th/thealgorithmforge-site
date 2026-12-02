-- Review only; apply after foundation-review.sql in isolated test database.
begin;
create schema workforce_private;
revoke all on schema workforce_private from public, anon, authenticated;
create function workforce_private.can_access(p_client_id uuid, p_permission text)
returns boolean language sql stable security definer set search_path = ''
as $$
 select auth.uid() is not null and exists (
  select 1 from public.team_members m
  join public.team_client_access a on a.user_id = m.user_id
  where m.user_id = auth.uid() and m.status = 'active'
    and a.client_id = p_client_id and p_permission = any(a.permissions)
    and not exists (select 1 from public.admin_users u where u.user_id=m.user_id)
    and not exists (select 1 from public.client_users u where u.user_id=m.user_id)
 );
$$;
revoke all on function workforce_private.can_access(uuid,text) from public,anon,authenticated;
-- No exposed RPC or data grants yet. Future reviewed endpoints must invoke
-- this check in the same transaction as the operation and derive identity
-- from the verified caller, never from a supplied user ID.
-- Suspension applies to subsequent checks, not already-running requests.
commit;
