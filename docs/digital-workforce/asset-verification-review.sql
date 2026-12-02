-- Internal verification record only. Requires trusted server-side byte inspection and authorization recheck before invocation. Not a file scanner.
begin;
alter table workforce_private.asset_reservations add column verified_at timestamptz, add column verified_sha256 text check(verified_sha256 ~ '^[0-9a-f]{64}$');
alter table workforce_private.asset_reservations add constraint asset_verified_pair check ((verified_at is null)=(verified_sha256 is null));
create function workforce_private.mark_asset_verified(p_id uuid,p_sha256 text,p_actual_bytes bigint,p_actual_mime text) returns void language plpgsql security definer set search_path='' as $$
begin
update workforce_private.asset_reservations
set state='uploaded',verified_at=clock_timestamp(),verified_sha256=p_sha256
where id=p_id and state='reserved' and expires_at>clock_timestamp()
and byte_size=p_actual_bytes and mime_type=p_actual_mime
and p_sha256 is not null and p_sha256 ~ '^[0-9a-f]{64}$';
if not found then raise exception 'Reservation invalid or verification mismatch' using errcode='22023'; end if;
end; $$;
revoke all on function workforce_private.mark_asset_verified(uuid,text,bigint,text) from public,anon,authenticated;
commit;