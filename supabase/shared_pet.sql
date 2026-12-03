-- Run once in the Supabase SQL editor: one pet for both logins.
-- Things in shared_state have a single copy that both of you read and change.
create table if not exists public.shared_state (
  key text primary key check (char_length(key) <= 40),
  value jsonb,
  updated_at timestamptz not null default now()
);
alter table public.shared_state enable row level security;
drop policy if exists "members share state" on public.shared_state;
create policy "members share state" on public.shared_state for all to authenticated using (true) with check (true);
grant select, insert, update, delete on public.shared_state to authenticated;

-- live updates when the other one plays with the pet
do $$ begin
  alter publication supabase_realtime add table public.shared_state;
exception when duplicate_object then null; end $$;

-- start the shared pet from Mariam's (her current pet and progress are kept as they are)
insert into public.shared_state (key, value, updated_at)
select u.key, u.value, u.updated_at
from public.user_state u join public.profiles p on p.id = u.user_id
where p.role = 'her' and u.key = 'cozy_pet'
on conflict (key) do nothing;

-- check: should show her bunny (name, level/xp)
select key, value->>'name' as name, value->>'type' as type, value->>'xp' as xp, updated_at from public.shared_state;
