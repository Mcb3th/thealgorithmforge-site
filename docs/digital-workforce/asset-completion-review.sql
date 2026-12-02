-- Internal only. Trusted verifier must establish actor identity and inspect stored bytes before calling.
begin;
create function workforce_private.complete_verified_asset(p_id uuid,p_sha256 text,p_actual_bytes bigint,p_actual_mime text) returns void language plpgsql security definer set search_path='' as $$
declare d uuid; c uuid; a uuid;
begin
select r.draft_id,i.client_id,r.actor_id into d,c,a from workforce_private.asset_reservations r join public.content_items i on i.id=r.draft_id where r.id=p_id for update of r;
if not found or a is distinct from auth.uid() or not workforce_private.can_upload_asset(c,d) then raise exception 'Access denied' using errcode='42501'; end if;
perform workforce_private.mark_asset_verified(p_id,p_sha256,p_actual_bytes,p_actual_mime);
insert into public.team_activity_log(actor_id,client_id,action) values(a,c,'assets.verified');
end; $$;
revoke all on function workforce_private.complete_verified_asset(uuid,text,bigint,text) from public,anon,authenticated;
commit;