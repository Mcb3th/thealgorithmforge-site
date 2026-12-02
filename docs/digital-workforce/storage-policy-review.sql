-- Development review only. Requires a private bucket provisioned through Storage API.
-- Do not apply until file validation and reservation completion are implemented.
begin;
grant execute on function workforce_private.can_store_reserved_asset(text) to authenticated;
create policy workforce_reserved_asset_insert on storage.objects for insert to authenticated
with check (bucket_id='workforce-draft-assets' and workforce_private.can_store_reserved_asset(name));
-- No agent SELECT, UPDATE or DELETE policy is granted here.
rollback;
