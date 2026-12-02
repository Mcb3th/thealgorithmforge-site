-- Internal only; no public endpoint until storage and cleanup are ready.
begin;
create function workforce_private.reserve_asset(p_client_id uuid,p_draft_id uuid,p_mime text,p_bytes bigint) returns uuid language plpgsql security definer set search_path='' as $$
declare v_slot smallint; v_id uuid;
begin
if not workforce_private.can_upload_asset(p_client_id,p_draft_id) then raise exception 'Access denied' using errcode='42501'; end if;
perform 1 from public.content_items where id=p_draft_id for update;
if not workforce_private.can_upload_asset(p_client_id,p_draft_id) then raise exception 'Access denied' using errcode='42501'; end if;
select s into v_slot from generate_series(1,5) s where not exists(select 1 from workforce_private.asset_reservations r where r.draft_id=p_draft_id and r.slot=s) order by s limit 1;
if v_slot is null then raise exception 'Attachment limit reached' using errcode='22023'; end if;
insert into workforce_private.asset_reservations(draft_id,actor_id,slot,mime_type,byte_size) values(p_draft_id,auth.uid(),v_slot,p_mime,p_bytes) returning id into v_id;
return v_id;
end; $$;
revoke all on function workforce_private.reserve_asset(uuid,uuid,text,bigint) from public,anon,authenticated;
commit;