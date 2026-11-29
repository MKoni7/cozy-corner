-- Run once in the Supabase SQL editor: the iPhone widget can now also show
-- Mariam's to-do list and her pet (read from her synced user_state rows).
create or replace function public.widget_feed(t text) returns json
language sql stable security definer set search_path = public, private as $$
  select case when exists (select 1 from private.widget_tokens where token = t) then
    json_build_object(
      'daily', (select body from public.daily_notes where show_on = public.toronto_today()),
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
