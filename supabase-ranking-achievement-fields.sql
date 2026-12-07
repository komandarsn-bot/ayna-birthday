begin;

alter table public.achievements add column if not exists direction text
  check (direction is null or char_length(btrim(direction)) between 1 and 300);

create unique index if not exists achievements_ranking_direction_key
  on public.achievements (user_id, student_id, lower(btrim(direction)), lower(btrim(event_stage)),
    lower(regexp_replace(btrim(result), '[[:space:]]+', ' ', 'g')), event_date, event_end_date)
  where direction is not null;

create or replace function public.add_ranking_achievements(entries jsonb)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  owner_id uuid := auth.uid();
  added integer;
begin
  if owner_id is null then
    raise exception 'Authentication required';
  end if;
  if jsonb_typeof(entries) is distinct from 'array' then
    raise exception 'Expected an array of achievements';
  end if;

  if exists (
    select 1 from jsonb_to_recordset(entries) as r(
      student_id uuid, direction text, event_stage text, result text, event_date date, event_end_date date)
    where not exists (select 1 from public.students s where s.id = r.student_id and s.user_id = owner_id)
      or coalesce(char_length(btrim(r.direction)), 0) not between 1 and 300
      or coalesce(char_length(btrim(r.result)), 0) not between 1 and 120
      or r.event_stage is null
      or r.event_stage not in ('Школьный', 'Районный', 'Городской', 'Республиканский', 'Международный')
      or r.event_date is null or r.event_end_date is null or r.event_end_date < r.event_date
  ) then
    raise exception 'Invalid achievement, date range or student';
  end if;

  insert into public.achievements (user_id, student_id, last_name, first_name, class_name, direction,
    event_name, achievement_level, event_stage, result, event_date, event_end_date)
  select owner_id, s.id, s.last_name, s.first_name, s.class_name, btrim(r.direction), btrim(r.direction),
    r.event_stage, r.event_stage, btrim(r.result), r.event_date, r.event_end_date
  from jsonb_to_recordset(entries) as r(student_id uuid, direction text, event_stage text, result text,
    event_date date, event_end_date date)
  join public.students s on s.id = r.student_id and s.user_id = owner_id
  on conflict (user_id, student_id, lower(btrim(direction)), lower(btrim(event_stage)),
    lower(regexp_replace(btrim(result), '[[:space:]]+', ' ', 'g')), event_date, event_end_date)
    where direction is not null do nothing;

  get diagnostics added = row_count;
  return jsonb_build_object('added', added, 'duplicates', jsonb_array_length(entries) - added);
end;
$$;

revoke all on function public.add_ranking_achievements(jsonb) from public, anon;
grant execute on function public.add_ranking_achievements(jsonb) to authenticated;

commit;
