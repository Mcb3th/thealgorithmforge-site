-- Review only. Expiry marks reservations; slot reclamation requires storage reconciliation.
begin;
alter table workforce_private.asset_reservations add column state text not null default 'reserved' check(state in ('reserved','uploaded','expired'));
create function workforce_private.expire_asset_reservations() returns integer language plpgsql security definer set search_path='' as $$
declare n integer;
begin
update workforce_private.asset_reservations set state='expired' where state='reserved' and expires_at<=clock_timestamp();
get diagnostics n=row_count;
return n;
end; $$;
revoke all on function workforce_private.expire_asset_reservations() from public,anon,authenticated;
commit;