-- Cozy Corner backend (Supabase). Only two logins exist (Moh = 'him', Mariam = 'her');
-- public sign-ups are disabled in Auth settings, so "authenticated" means one of you two.

-- ---------- people ----------
create table if not exists public.profiles (
  id uuid primary key references auth.users on delete cascade,
  name text not null,
  role text not null check (role in ('him', 'her'))
);

create or replace function public.is_him() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'him')
$$;

create or replace function public.toronto_today() returns date
language sql stable as $$ select (now() at time zone 'America/Toronto')::date $$;

-- ---------- shared tables ----------
create table if not exists public.board (
  id bigint generated always as identity primary key,
  author uuid not null default auth.uid() references auth.users on delete cascade,
  body text not null check (char_length(body) between 1 and 500),
  color text not null default 'pink',
  created_at timestamptz not null default now()
);

create table if not exists public.daily_notes (
  id bigint generated always as identity primary key,
  show_on date not null,
  body text not null check (char_length(body) between 1 and 1500),
  for_role text not null default 'her' check (for_role in ('her', 'him')), -- who the note is for
  created_at timestamptz not null default now(),
  constraint daily_notes_day_role unique (show_on, for_role)
);

create table if not exists public.reasons (
  id bigint generated always as identity primary key,
  body text not null check (char_length(body) between 1 and 300),
  created_at timestamptz not null default now()
);

create table if not exists public.memories (
  id bigint generated always as identity primary key,
  title text not null check (char_length(title) between 1 and 80),
  caption text check (char_length(caption) <= 500),
  happened_on date,
  photo_path text,
  author uuid not null default auth.uid() references auth.users on delete cascade,
  created_at timestamptz not null default now()
);

create table if not exists public.list_items (
  id bigint generated always as identity primary key,
  list text not null check (list in ('bucket', 'watch')),
  body text not null check (char_length(body) between 1 and 200),
  done boolean not null default false,
  done_at timestamptz,
  author uuid not null default auth.uid() references auth.users on delete cascade,
  created_at timestamptz not null default now()
);

create table if not exists public.lego_sets (
  id bigint generated always as identity primary key,
  set_num text check (char_length(set_num) <= 20),
  name text not null check (char_length(name) between 1 and 120),
  status text not null check (status in ('want', 'have')),
  author uuid not null default auth.uid() references auth.users on delete cascade,
  created_at timestamptz not null default now()
);

-- ---------- row level security ----------
alter table public.profiles    enable row level security;
alter table public.board       enable row level security;
alter table public.daily_notes enable row level security;
alter table public.reasons     enable row level security;
alter table public.memories    enable row level security;
alter table public.list_items  enable row level security;
alter table public.lego_sets   enable row level security;

create policy "members read profiles" on public.profiles for select to authenticated using (true);

create policy "members use board"  on public.board      for all to authenticated using (true) with check (true);
create policy "members use memories" on public.memories for all to authenticated using (true) with check (true);
create policy "members use lists"  on public.list_items for all to authenticated using (true) with check (true);
create policy "members use lego"   on public.lego_sets  for all to authenticated using (true) with check (true);

-- daily notes go both ways: each person only sees notes for them once the day arrives (Toronto time);
-- the writer sees and edits all of their own.
create policy "read unlocked notes" on public.daily_notes for select to authenticated
  using (show_on <= public.toronto_today()
         or (for_role = 'her' and public.is_him())
         or (for_role = 'him' and not public.is_him()));
create policy "writer manages notes" on public.daily_notes for all to authenticated
  using ((for_role = 'her' and public.is_him()) or (for_role = 'him' and not public.is_him()))
  with check ((for_role = 'her' and public.is_him()) or (for_role = 'him' and not public.is_him()));

-- love jar: both read, Moh writes.
create policy "read reasons" on public.reasons for select to authenticated using (true);
create policy "him writes reasons" on public.reasons for all to authenticated
  using (public.is_him()) with check (public.is_him());

-- the "Grant API access to new tables automatically" option is off, so grant explicitly
grant usage on schema public to authenticated;
grant select on public.profiles to authenticated;
grant select, insert, update, delete on public.board, public.daily_notes, public.reasons,
  public.memories, public.list_items, public.lego_sets to authenticated;
revoke all on function public.is_him() from public, anon;
grant execute on function public.is_him() to authenticated;

-- ---------- photo storage (private) ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('memories', 'memories', false, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

create policy "members read photos"   on storage.objects for select to authenticated using (bucket_id = 'memories');
create policy "members upload photos" on storage.objects for insert to authenticated with check (bucket_id = 'memories');
create policy "members delete photos" on storage.objects for delete to authenticated using (bucket_id = 'memories');

-- ---------- live updates for the note board ----------
alter publication supabase_realtime add table public.board;

-- ---------- iPhone widget feed (Scriptable) ----------
-- The widget can't log in, so it calls this function with a long secret token.
-- It only returns today's daily note, the latest board note, and Mariam's to-dos and pet.
create schema if not exists private;
create table if not exists private.widget_tokens (token text primary key);

create or replace function public.widget_feed(t text) returns json
language sql stable security definer set search_path = public, private as $$
  select case when exists (select 1 from private.widget_tokens where token = t) then
    json_build_object(
      'daily', (select body from public.daily_notes where show_on = public.toronto_today() and for_role = 'her'),
      'board', (select json_build_object('body', b.body, 'from', p.name, 'at', b.created_at)
                from public.board b left join public.profiles p on p.id = b.author
                order by b.created_at desc limit 1),
      'todos', (select s.value from public.user_state s join public.profiles p on p.id = s.user_id
                where p.role = 'her' and s.key = 'cozy_todos'),
      'pet',   (select json_build_object('type', s.value->>'type', 'name', s.value->>'name', 'xp', s.value->'xp')
                from public.user_state s join public.profiles p on p.id = s.user_id
                where p.role = 'her' and s.key = 'cozy_pet' and s.value is not null and s.value <> 'null'::jsonb)
    )
  end
$$;
revoke all on function public.widget_feed(text) from public;
grant execute on function public.widget_feed(text) to anon, authenticated;

-- ---------- auto-create a profile when a login is created in the dashboard ----------
-- emails starting with "moh@" are Moh ('him'); anything else is Mariam ('her').
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, name, role)
  values (new.id,
          case when new.email ilike 'moh@%' then 'Moh' else 'Mariam' end,
          case when new.email ilike 'moh@%' then 'him' else 'her' end)
  on conflict (id) do nothing;
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- widget token (value is NOT stored in this repo):
-- insert into private.widget_tokens values (replace(gen_random_uuid()::text,'-','') || replace(gen_random_uuid()::text,'-','')) returning token;

-- ---------- memory comments ----------
create table if not exists public.memory_comments (
  id bigint generated always as identity primary key,
  memory_id bigint not null references public.memories on delete cascade,
  author uuid not null default auth.uid() references auth.users on delete cascade,
  body text not null check (char_length(body) between 1 and 300),
  created_at timestamptz not null default now()
);
create index if not exists memory_comments_memory_idx on public.memory_comments (memory_id, created_at);
alter table public.memory_comments enable row level security;
create policy "members read comments" on public.memory_comments for select to authenticated using (true);
create policy "members add own comments" on public.memory_comments for insert to authenticated with check (author = auth.uid());
create policy "authors delete own comments" on public.memory_comments for delete to authenticated using (author = auth.uid());
grant select, insert, delete on public.memory_comments to authenticated;

-- ---------- per-login state synced across devices (pet, to-dos, notes, countdowns...) ----------
create table if not exists public.user_state (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  key text not null check (char_length(key) <= 40),
  value jsonb,
  updated_at timestamptz not null default now(),
  primary key (user_id, key)
);
alter table public.user_state enable row level security;
drop policy if exists "own state" on public.user_state;
create policy "own state" on public.user_state for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
grant select, insert, update, delete on public.user_state to authenticated;
