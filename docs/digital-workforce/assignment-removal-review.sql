-- Review only; not a production migration.
begin;
create function public.workforce_remove_assignment(p_user_id uuid,p_client_id uuid) returns void language plpgsql security definer set search_path='' as $$
begin
perform workforce_private.require_owner();
delete from public.team_client_access where user_id=p_user_id and client_id=p_client_id;
if not found then raise exception 'Unknown assignment' using errcode='22023'; end if;
insert into workforce_private.owner_activity(actor_id,target_id,action,details) values(auth.uid(),p_user_id,'assignment.remove',jsonb_build_object('client_id',p_client_id));
end; $$;
revoke all on function public.workforce_remove_assignment(uuid,uuid) from public,anon,authenticated;
grant execute on function public.workforce_remove_assignment(uuid,uuid) to authenticated;
commit;