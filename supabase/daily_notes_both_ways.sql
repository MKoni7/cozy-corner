-- Run once in the Supabase SQL editor: daily notes go both ways.
-- Existing notes stay as Moh's notes for Mariam (for_role 'her'); Mariam's notes for Moh use 'him'.
-- Each person only sees the other's notes once their day arrives (Toronto time).
alter table public.daily_notes add column if not exists for_role text not null default 'her'
  check (for_role in ('her', 'him'));
alter table public.daily_notes drop constraint if exists daily_notes_show_on_key;
alter table public.daily_notes drop constraint if exists daily_notes_day_role;
alter table public.daily_notes add constraint daily_notes_day_role unique (show_on, for_role);

drop policy if exists "read unlocked notes" on public.daily_notes;
drop policy if exists "him writes notes" on public.daily_notes;
drop policy if exists "writer manages notes" on public.daily_notes;
create policy "read unlocked notes" on public.daily_notes for select to authenticated
  using (show_on <= public.toronto_today()
         or (for_role = 'her' and public.is_him())
         or (for_role = 'him' and not public.is_him()));
create policy "writer manages notes" on public.daily_notes for all to authenticated
  using ((for_role = 'her' and public.is_him()) or (for_role = 'him' and not public.is_him()))
  with check ((for_role = 'her' and public.is_him()) or (for_role = 'him' and not public.is_him()));

-- the iPhone widget keeps showing only Moh's note for Mariam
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
