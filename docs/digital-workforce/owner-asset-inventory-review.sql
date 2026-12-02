begin;
create function public.workforce_list_verified_assets(p_draft_id uuid) returns table(reservation_id uuid,actor_id uuid,mime_type text,byte_size bigint,verified_at timestamptz,slot smallint) language plpgsql security definer set search_path='' as $$
begin
perform workforce_private.require_owner();
return query select r.id,r.actor_id,r.mime_type,r.byte_size,r.verified_at,r.slot from workforce_private.asset_reservations r where r.draft_id=p_draft_id and r.state='uploaded' and r.verified_at is not null and r.verified_sha256 is not null order by r.slot;
end; $$;
revoke all on function public.workforce_list_verified_assets(uuid) from public,anon,authenticated;
grant execute on function public.workforce_list_verified_assets(uuid) to authenticated;
commit;