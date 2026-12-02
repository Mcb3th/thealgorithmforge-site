-- Development review only. Six sequential conflict tests passed.
-- Concurrent writes and auth.users update side effects still require testing.
-- Do not deploy to production.
begin;
create function workforce_private.guard_membership() returns trigger language plpgsql security definer set search_path='' as $$
begin
update auth.users set id=id where id=new.user_id;
if tg_table_name='team_members' then
 if exists(select 1 from public.admin_users where user_id=new.user_id) or exists(select 1 from public.client_users where user_id=new.user_id) then raise exception 'Conflicting workforce membership' using errcode='23514'; end if;
else
 if exists(select 1 from public.team_members where user_id=new.user_id) then raise exception 'Conflicting workforce membership' using errcode='23514'; end if;
end if;
return new;
end; $$;
revoke all on function workforce_private.guard_membership() from public,anon,authenticated;
create trigger workforce_guard before insert or update of user_id on public.team_members for each row execute function workforce_private.guard_membership();
create trigger workforce_guard before insert or update of user_id on public.admin_users for each row execute function workforce_private.guard_membership();
create trigger workforce_guard before insert or update of user_id on public.client_users for each row execute function workforce_private.guard_membership();
commit;