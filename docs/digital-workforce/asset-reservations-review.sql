-- Review only; no storage permissions or upload endpoints enabled.
begin;
create table workforce_private.asset_reservations (
 id uuid primary key default gen_random_uuid(),
 draft_id uuid not null references public.content_items(id) on delete restrict,
 actor_id uuid not null references public.team_members(user_id) on delete restrict,
 slot smallint not null check(slot between 1 and 5),
 mime_type text not null check(mime_type in ('image/png','image/jpeg','image/webp','video/mp4')),
 byte_size bigint not null check(byte_size>0 and byte_size<=case when mime_type='video/mp4' then 25000000 else 10000000 end),
 created_at timestamptz not null default now(),
 expires_at timestamptz not null default (now()+interval '15 minutes'),
 unique(draft_id,slot)
);
alter table workforce_private.asset_reservations enable row level security;
revoke all on workforce_private.asset_reservations from public,anon,authenticated;
commit;