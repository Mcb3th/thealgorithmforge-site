begin;
create function public.agent_reserve_asset(p_client_id uuid,p_draft_id uuid,p_mime text,p_bytes bigint) returns uuid language plpgsql security invoker set search_path='' as $$
begin
return workforce_private.reserve_asset(p_client_id,p_draft_id,p_mime,p_bytes);
end; $$;
revoke all on function public.agent_reserve_asset(uuid,uuid,text,bigint) from public,anon,authenticated;
-- Deliberately disabled until upload handler and cleanup are ready.
commit;