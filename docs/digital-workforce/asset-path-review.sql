-- Review only; no storage policy enabled.
begin;
create function workforce_private.can_store_reserved_asset(p_path text) returns boolean language sql volatile security definer set search_path='' as $$
select auth.uid() is not null and exists (
 select 1 from workforce_private.asset_reservations r
 join public.content_items d on d.id=r.draft_id
 where r.actor_id=auth.uid() and r.state='reserved' and r.expires_at>clock_timestamp()
 and p_path=d.client_id::text||'/'||d.id::text||'/'||r.id::text||case r.mime_type when 'image/png' then '.png' when 'image/jpeg' then '.jpg' when 'image/webp' then '.webp' when 'video/mp4' then '.mp4' end
 and workforce_private.can_upload_asset(d.client_id,d.id)
);
$$;
revoke all on function workforce_private.can_store_reserved_asset(text) from public,anon,authenticated;
commit;