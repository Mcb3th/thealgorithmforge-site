-- Review only; not a production migration.
begin;
CREATE OR REPLACE FUNCTION workforce_private.my_permissions(p_client_id uuid)
 RETURNS text[]
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$ select coalesce(array_agg(p order by p),array[]::text[]) from unnest(array['clients.read','content.read','drafts.create','drafts.edit']::text[]) p where auth.uid() is not null and workforce_private.can_access(p_client_id,p) and exists(select 1 from public.clients c where c.id=p_client_id and c.offboarded_at is null) $function$;
revoke all on function workforce_private.my_permissions(uuid) from public,anon,authenticated;
grant usage on schema workforce_private to authenticated;
grant execute on function workforce_private.my_permissions(uuid) to authenticated;
CREATE OR REPLACE FUNCTION public.agent_get_permissions(p_client_id uuid)
 RETURNS text[]
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$ select workforce_private.my_permissions(p_client_id) $function$;
revoke all on function public.agent_get_permissions(uuid) from public,anon,authenticated;
grant execute on function public.agent_get_permissions(uuid) to authenticated;
commit;
