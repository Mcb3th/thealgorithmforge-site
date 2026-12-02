-- Review only. Does not enable uploads or grant asset permissions.
begin;
create function workforce_private.can_upload_asset(p_client_id uuid,p_draft_id uuid) returns boolean language sql stable security definer set search_path='' as $$
select auth.uid() is not null
and workforce_private.can_access(p_client_id,'assets.upload')
and exists(select 1 from public.clients c where c.id=p_client_id and c.offboarded_at is null)
and exists(select 1 from public.content_items d where d.id=p_draft_id and d.client_id=p_client_id and d.created_by=auth.uid() and d.status='draft' and d.approval_status='not_requested' and not d.client_visible);
$$;
revoke all on function workforce_private.can_upload_asset(uuid,uuid) from public,anon,authenticated;
commit;