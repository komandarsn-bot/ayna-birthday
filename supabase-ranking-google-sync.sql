begin;

alter table public.achievements
  add column if not exists google_spreadsheet_id text,
  add column if not exists google_sheet_name text,
  add column if not exists google_row_number integer;

create unique index if not exists achievements_google_row_key
  on public.achievements (user_id, google_spreadsheet_id, google_sheet_name, google_row_number)
  where google_row_number is not null;

create or replace function public.sync_google_ranking_achievements(source_id text, entries jsonb)
returns jsonb
language plpgsql security invoker set search_path = ''
as $$
declare
  owner_id uuid := auth.uid();
  added integer;
  updated integer;
  skipped jsonb;
begin
  if owner_id is null then raise exception 'Authentication required'; end if;
  if coalesce(source_id, '') !~ '^[A-Za-z0-9_-]{20,120}$'
     or jsonb_typeof(entries) is distinct from 'array' then
    raise exception 'Invalid spreadsheet or entries';
  end if;

  perform pg_advisory_xact_lock(hashtextextended('ranking-google:' || owner_id::text, 0));

  create temporary table google_ranking_input on commit drop as
    with parsed as (
      select r.*, s.last_name, s.first_name, s.class_name,
        lower(btrim(r.direction)) as direction_key, lower(btrim(r.event_stage)) as stage_key,
        lower(regexp_replace(btrim(r.result), '[[:space:]]+', ' ', 'g')) as result_key
      from jsonb_to_recordset(entries) as r(sheet_name text, row_number integer, student_id uuid,
        direction text, event_stage text, result text, event_date date, event_end_date date)
      left join public.students s on s.id = r.student_id and s.user_id = owner_id
    )
    select distinct on (student_id, direction_key, stage_key, result_key, event_date, event_end_date)
      parsed.*, null::uuid as achievement_id, false as writable, false as ambiguous
    from parsed
    order by student_id, direction_key, stage_key, result_key, event_date, event_end_date, sheet_name, row_number;

  if exists (
    select 1 from pg_temp.google_ranking_input r
    where r.last_name is null or r.row_number is null or r.row_number < 1
      or coalesce(char_length(r.sheet_name), 0) not between 1 and 100
      or coalesce(char_length(btrim(r.direction)), 0) not between 1 and 300
      or coalesce(char_length(btrim(r.result)), 0) not between 1 and 120
      or r.event_stage is null or r.event_stage not in
        ('Школьный', 'Районный', 'Городской', 'Республиканский', 'Международный')
      or r.event_date is null or r.event_end_date is null or r.event_end_date < r.event_date
  ) then raise exception 'Invalid achievement, date range or student'; end if;

  alter table pg_temp.google_ranking_input add primary key (sheet_name, row_number);
  create index on pg_temp.google_ranking_input (achievement_id);

  -- Reserve identical achievements first, so moving rows does not exchange results.
  update pg_temp.google_ranking_input r
  set achievement_id = a.id,
      writable = a.google_spreadsheet_id is not distinct from source_id
        or (a.google_spreadsheet_id is null and a.event_id is null
          and a.event_name = a.direction and a.achievement_level = a.event_stage)
  from public.achievements a
  where a.user_id = owner_id and a.student_id = r.student_id
    and lower(btrim(a.direction)) = r.direction_key and lower(btrim(a.event_stage)) = r.stage_key
    and lower(regexp_replace(btrim(a.result), '[[:space:]]+', ' ', 'g')) = r.result_key
    and (a.event_date, a.event_end_date) = (r.event_date, r.event_end_date);

  -- A single matching achievement can be reused when its result has changed.
  with candidates as (
    select r.sheet_name, r.row_number, a.id,
      count(*) over (partition by r.sheet_name, r.row_number) as matches_for_row,
      count(*) over (partition by a.id) as matches_for_achievement
    from pg_temp.google_ranking_input r
    join public.achievements a on a.user_id = owner_id and a.student_id = r.student_id
      and lower(btrim(a.direction)) = r.direction_key and lower(btrim(a.event_stage)) = r.stage_key
      and (a.event_date, a.event_end_date) = (r.event_date, r.event_end_date)
      and (a.google_spreadsheet_id = source_id or (a.google_spreadsheet_id is null
        and a.event_id is null and a.event_name = a.direction and a.achievement_level = a.event_stage))
    where r.achievement_id is null
      and not exists (select 1 from pg_temp.google_ranking_input used where used.achievement_id = a.id)
  )
  update pg_temp.google_ranking_input r set achievement_id = c.id, writable = true
  from candidates c where (r.sheet_name, r.row_number) = (c.sheet_name, c.row_number)
    and c.matches_for_row = 1 and c.matches_for_achievement = 1;

  -- Source coordinates allow corrections to the student, level, direction or date.
  update pg_temp.google_ranking_input r set achievement_id = a.id, writable = true
  from public.achievements a
  where r.achievement_id is null and a.user_id = owner_id and a.google_spreadsheet_id = source_id
    and (a.google_sheet_name, a.google_row_number) = (r.sheet_name, r.row_number)
    and not exists (select 1 from pg_temp.google_ranking_input used where used.achievement_id = a.id);

  update pg_temp.google_ranking_input r set ambiguous = true
  where r.achievement_id is null and exists (
    select 1 from public.achievements a
    where a.user_id = owner_id and a.student_id = r.student_id
      and lower(btrim(a.direction)) = r.direction_key and lower(btrim(a.event_stage)) = r.stage_key
      and (a.event_date, a.event_end_date) = (r.event_date, r.event_end_date)
      and (a.google_spreadsheet_id = source_id or (a.google_spreadsheet_id is null
        and a.event_id is null and a.event_name = a.direction and a.achievement_level = a.event_stage))
      and not exists (select 1 from pg_temp.google_ranking_input used where used.achievement_id = a.id)
  );

  update public.achievements a set student_id = r.student_id, last_name = r.last_name,
    first_name = r.first_name, class_name = r.class_name, direction = btrim(r.direction),
    event_name = btrim(r.direction), achievement_level = r.event_stage, event_stage = r.event_stage,
    result = btrim(r.result), event_date = r.event_date, event_end_date = r.event_end_date
  from pg_temp.google_ranking_input r
  where a.user_id = owner_id and a.id = r.achievement_id and r.writable
    and (a.student_id, a.last_name, a.first_name, a.class_name, a.direction, a.event_name, a.achievement_level,
         a.event_stage, a.result, a.event_date, a.event_end_date)
      is distinct from (r.student_id, r.last_name, r.first_name, r.class_name, btrim(r.direction),
         btrim(r.direction), r.event_stage, r.event_stage, btrim(r.result), r.event_date, r.event_end_date);
  get diagnostics updated = row_count;

  -- Free occupied coordinates before moving achievements, including swaps.
  update public.achievements a set google_row_number = null
  where a.user_id = owner_id and a.google_spreadsheet_id = source_id and a.google_row_number is not null
    and exists (select 1 from pg_temp.google_ranking_input r
      where (r.writable or (r.achievement_id is null and not r.ambiguous))
        and ((a.google_sheet_name, a.google_row_number) = (r.sheet_name, r.row_number) or a.id = r.achievement_id)
        and (a.id, a.google_sheet_name, a.google_row_number) is distinct from (r.achievement_id, r.sheet_name, r.row_number));

  update public.achievements a set google_spreadsheet_id = source_id,
    google_sheet_name = r.sheet_name, google_row_number = r.row_number
  from pg_temp.google_ranking_input r
  where a.user_id = owner_id and a.id = r.achievement_id and r.writable
    and (a.google_spreadsheet_id, a.google_sheet_name, a.google_row_number)
      is distinct from (source_id, r.sheet_name, r.row_number);

  insert into public.achievements (user_id, student_id, last_name, first_name, class_name, direction,
    event_name, achievement_level, event_stage, result, event_date, event_end_date,
    google_spreadsheet_id, google_sheet_name, google_row_number)
  select owner_id, r.student_id, r.last_name, r.first_name, r.class_name, btrim(r.direction),
    btrim(r.direction), r.event_stage, r.event_stage, btrim(r.result), r.event_date, r.event_end_date,
    source_id, r.sheet_name, r.row_number
  from pg_temp.google_ranking_input r where r.achievement_id is null and not r.ambiguous;
  get diagnostics added = row_count;

  select coalesce(jsonb_agg(jsonb_build_object('sheet_name', sheet_name, 'row_number', row_number)), '[]')
  into skipped from pg_temp.google_ranking_input where ambiguous;

  return jsonb_build_object('added', added, 'updated', updated, 'skipped', skipped,
    'unchanged', jsonb_array_length(entries) - added - updated - jsonb_array_length(skipped));
end;
$$;

revoke all on function public.sync_google_ranking_achievements(text, jsonb) from public, anon;
grant execute on function public.sync_google_ranking_achievements(text, jsonb) to authenticated;
notify pgrst, 'reload schema';
commit;
