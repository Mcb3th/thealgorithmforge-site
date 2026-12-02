-- Review only; not a production migration.
begin;
create function public.workforce_list_clients() returns table(client_id uuid,business_name text) language plpgsql security definer set search_path='' as $$
begin
perform workforce_private.require_owner();
return query select c.id,c.business_name from public.clients c where c.offboarded_at is null order by c.business_name,c.id;
end; $$;
revoke all on function public.workforce_list_clients() from public,anon,authenticated;
grant execute on function public.workforce_list_clients() to authenticated;
commit;
