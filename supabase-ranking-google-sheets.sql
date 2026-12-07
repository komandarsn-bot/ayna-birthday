begin;

create table if not exists public.ranking_google_sources (
  user_id uuid primary key references auth.users(id) on delete cascade default auth.uid(),
  spreadsheet_id text check (spreadsheet_id ~ '^[A-Za-z0-9_-]{20,120}$')
);

alter table public.ranking_google_sources enable row level security;
drop policy if exists ranking_google_source_owner on public.ranking_google_sources;
create policy ranking_google_source_owner on public.ranking_google_sources
  for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
revoke all on public.ranking_google_sources from public, anon;
grant select, insert, update on public.ranking_google_sources to authenticated;

create or replace function public.import_google_ranking_achievements(entries jsonb)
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

  perform pg_advisory_xact_lock(hashtextextended('ranking-google:' || owner_id::text, 0));

  if exists (
    select 1
    from jsonb_to_recordset(entries) as r(student_id uuid, event_name text, event_stage text, result text, event_date date)
    where not exists (select 1 from public.students s where s.id = r.student_id and s.user_id = owner_id)
      or coalesce(char_length(btrim(r.event_name)), 0) not between 1 and 300
      or coalesce(char_length(btrim(r.result)), 0) not between 1 and 120
      or r.event_stage is null
      or r.event_stage not in ('Школьный', 'Районный', 'Городской', 'Республиканский', 'Международный')
      or r.event_date is null
  ) then
    raise exception 'Invalid achievement or student';
  end if;

  insert into public.achievement_events (user_id, name)
  select owner_id, min(btrim(r.event_name))
  from jsonb_to_recordset(entries) as r(event_name text)
  where not exists (
    select 1 from public.achievement_events e
    where e.user_id = owner_id
      and lower(regexp_replace(btrim(e.name), '[[:space:]]+', ' ', 'g')) = lower(btrim(r.event_name))
  )
  group by lower(btrim(r.event_name))
  on conflict (user_id, name) do nothing;

  with input as (
    select r.*, lower(btrim(r.event_name)) as event_key, lower(btrim(r.result)) as result_key
    from jsonb_to_recordset(entries) as r(student_id uuid, event_name text, event_stage text, result text, event_date date)
  ), unique_input as (
    select distinct on (student_id, event_key, event_stage, result_key, event_date) *
    from input
    order by student_id, event_key, event_stage, result_key, event_date, event_name, result
  )
  insert into public.achievements (user_id, student_id, last_name, first_name, class_name, event_id,
    event_name, achievement_level, event_stage, result, event_date)
  select owner_id, s.id, s.last_name, s.first_name, s.class_name, e.id, e.name, r.event_stage, r.event_stage, r.result, r.event_date
  from unique_input r
  join public.students s on s.id = r.student_id and s.user_id = owner_id
  join lateral (
    select e.id, e.name from public.achievement_events e
    where e.user_id = owner_id and lower(regexp_replace(btrim(e.name), '[[:space:]]+', ' ', 'g')) = r.event_key
    order by (e.name = r.event_name) desc, e.id
    limit 1
  ) e on true
  where not exists (
    select 1 from public.achievements a
    where a.user_id = owner_id and a.student_id = r.student_id and coalesce(a.event_date, a.event_end_date) = r.event_date
      and lower(regexp_replace(btrim(a.event_name), '[[:space:]]+', ' ', 'g')) = r.event_key
      and lower(btrim(a.event_stage)) = lower(r.event_stage)
      and lower(regexp_replace(btrim(a.result), '[[:space:]]+', ' ', 'g')) = r.result_key
  );

  get diagnostics added = row_count;
  return jsonb_build_object('added', added, 'duplicates', jsonb_array_length(entries) - added);
end;
$$;

revoke all on function public.import_google_ranking_achievements(jsonb) from public, anon;
grant execute on function public.import_google_ranking_achievements(jsonb) to authenticated;

commit;
