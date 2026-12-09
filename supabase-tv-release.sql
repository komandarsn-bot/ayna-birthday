begin;

create schema if not exists tv_release;
revoke all on schema tv_release from public, anon, authenticated;

create table if not exists tv_release.releases (
  user_id uuid primary key references auth.users(id) on delete cascade,
  published jsonb,
  previous jsonb,
  preview jsonb,
  preview_id uuid,
  reviewed boolean not null default false
);
alter table tv_release.releases enable row level security;

-- Preserve the existing TV queries for building drafts. Public TV routes below serve releases.
do $migration$
declare
  name text;
begin
  foreach name in array array['get_screen_leaderboard', 'get_screen_content_settings', 'get_screen_schedule'] loop
    if to_regprocedure('tv_release.' || name || '(uuid)') is null then
      execute replace(pg_get_functiondef(to_regprocedure('public.' || name || '(uuid)')),
        'FUNCTION public.' || name, 'FUNCTION tv_release.' || name);
    end if;
  end loop;
end;
$migration$;

create or replace function tv_release.capture(owner_id uuid)
returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'published_at', now(),
    'leaderboard', (select coalesce(jsonb_agg(to_jsonb(r)), '[]') from tv_release.get_screen_leaderboard(s.access_token) r),
    'settings', (select coalesce(jsonb_agg(to_jsonb(r)), '[]') from tv_release.get_screen_content_settings(s.access_token) r),
    'schedule', (select coalesce(jsonb_agg(to_jsonb(r)), '[]') from tv_release.get_screen_schedule(s.access_token) r),
    'news', (select coalesce(jsonb_agg(to_jsonb(n)), '[]') from (
      select id as news_id, title as news_title, body as news_body, image_path as news_image_path,
        case when cardinality(image_paths)>0 then image_paths when image_path is not null then array[image_path] else '{}'::text[] end as news_image_paths,
        link_url as news_link_url, qr_text as news_qr_text, expires_at as news_expires_at, created_at as news_created_at
      from public.news where user_id=owner_id and is_published and expires_at>now()
      order by created_at desc, id desc
    ) n),
    'birthdays', (select coalesce(jsonb_agg(to_jsonb(b)), '[]') from (
      select concat_ws(' ', last_name, first_name) as full_name, class_name as person_position, to_char(birth_date,'MM-DD') as birth_day
      from public.students where user_id=owner_id and birth_date is not null
      union all
      select case gender when 'Ж' then concat_ws(' ', 'Мисс', first_name) when 'М' then concat_ws(' ', 'Мистер', first_name)
          else concat_ws(' ', last_name, first_name, nullif(middle_name,'')) end, position, to_char(birth_date,'MM-DD')
      from public.teachers where user_id=owner_id and birth_date is not null
    ) b)
  )
  from public.screens s where s.user_id=owner_id limit 1;
$$;

insert into tv_release.releases(user_id,published)
select distinct s.user_id, tv_release.capture(s.user_id) from public.screens s
on conflict(user_id) do nothing;

create or replace function tv_release.payload(p_access_token uuid)
returns jsonb language sql stable set search_path = '' as $$
  select coalesce(r.published, '{"settings":[{}]}'::jsonb)
  from public.screens s left join tv_release.releases r on r.user_id=s.user_id
  where s.access_token=p_access_token limit 1;
$$;

create or replace function tv_release.birthdays(payload jsonb)
returns table (full_name text, person_position text)
language sql stable set search_path='' as $$
  select b.full_name,b.person_position
  from jsonb_to_recordset(payload->'birthdays') b(full_name text,person_position text,birth_day text)
  where b.birth_day=to_char(now() at time zone 'Asia/Qyzylorda','MM-DD');
$$;

create or replace function tv_release.news(payload jsonb)
returns table (news_id uuid, news_title text, news_body text, news_image_path text, news_image_paths text[],
  news_link_url text, news_qr_text text, news_expires_at timestamptz, news_created_at timestamptz)
language sql stable set search_path='' as $$
  select * from jsonb_to_recordset(payload->'news') n(
    news_id uuid,news_title text,news_body text,news_image_path text,news_image_paths text[],
    news_link_url text,news_qr_text text,news_expires_at timestamptz,news_created_at timestamptz)
  where n.news_expires_at>now() order by n.news_created_at desc,n.news_id desc limit 10;
$$;

create or replace function public.get_screen_birthdays(p_access_token uuid)
returns table (full_name text,person_position text)
language sql stable security definer set search_path='' as $$
  select * from tv_release.birthdays(tv_release.payload(p_access_token));
$$;
create or replace function public.get_screen_news(p_access_token uuid)
returns table (news_id uuid, news_title text, news_body text, news_image_path text, news_image_paths text[],
  news_link_url text, news_qr_text text, news_expires_at timestamptz, news_created_at timestamptz)
language sql stable security definer set search_path='' as $$
  select * from tv_release.news(tv_release.payload(p_access_token));
$$;
create or replace function public.get_screen_leaderboard(p_access_token uuid)
returns table (group_key text,group_label text,place_number bigint,student_name text,class_name text,
  achievements_count bigint,total_points bigint,period_label text,top_count integer)
language sql stable security definer set search_path='' as $$
  select * from jsonb_to_recordset(tv_release.payload(p_access_token)->'leaderboard')
  as r(group_key text,group_label text,place_number bigint,student_name text,class_name text,
    achievements_count bigint,total_points bigint,period_label text,top_count integer);
$$;
create or replace function public.get_screen_content_settings(p_access_token uuid)
returns table (show_birthdays boolean,show_announcements boolean,show_events boolean,show_leaderboard boolean)
language sql stable security definer set search_path='' as $$
  select * from jsonb_to_recordset(tv_release.payload(p_access_token)->'settings')
  as r(show_birthdays boolean,show_announcements boolean,show_events boolean,show_leaderboard boolean);
$$;
create or replace function public.get_screen_schedule(p_access_token uuid)
returns table (shift_count smallint,schedules jsonb)
language sql stable security definer set search_path='' as $$
  select * from jsonb_to_recordset(tv_release.payload(p_access_token)->'schedule') as r(shift_count smallint,schedules jsonb);
$$;

create or replace function public.manage_tv_release(p_action text,p_preview_id uuid default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  owner_id uuid := auth.uid();
  result tv_release.releases%rowtype;
begin
  if owner_id is null then raise exception 'Authentication required'; end if;
  if p_action='prepare' then
    insert into tv_release.releases(user_id,preview,preview_id)
    select owner_id, content, gen_random_uuid() from (select tv_release.capture(owner_id) as content) s where content is not null
    on conflict(user_id) do update set preview=excluded.preview, preview_id=excluded.preview_id, reviewed=false
    returning * into result;
    if not found then raise exception 'Create the TV screen first'; end if;
  elsif p_action='review' then
    update tv_release.releases set reviewed=true where user_id=owner_id and preview_id=p_preview_id and preview is not null returning * into result;
    if not found then raise exception 'Preview expired'; end if;
  elsif p_action='publish' then
    update tv_release.releases set previous=published, published=preview, preview=null,preview_id=null,reviewed=false
    where user_id=owner_id and preview_id=p_preview_id and reviewed returning * into result;
    if not found then raise exception 'Review the current preview first'; end if;
  elsif p_action='rollback' then
    update tv_release.releases set published=previous,previous=published
    where user_id=owner_id and previous is not null returning * into result;
    if not found then raise exception 'No previous release'; end if;
  elsif p_action='status' then
    select * into result from tv_release.releases where user_id=owner_id;
  else
    raise exception 'Unsupported action';
  end if;
  return jsonb_build_object('preview_id',result.preview_id,'reviewed',coalesce(result.reviewed,false),
    'has_previous',result.previous is not null,'published',result.published is not null);
end;
$$;

create or replace function tv_release.render(payload jsonb)
returns jsonb language sql stable security definer set search_path='' as $$
  select jsonb_build_object(
    'settings',payload->'settings','leaderboard',coalesce(payload->'leaderboard','[]'),
    'schedule',coalesce(payload->'schedule','[]'),
    'news',(select coalesce(jsonb_agg(to_jsonb(n)),'[]') from tv_release.news(payload) n),
    'birthdays',(select coalesce(jsonb_agg(to_jsonb(b)),'[]') from tv_release.birthdays(payload) b))
  where payload is not null;
$$;

create or replace function public.get_tv_release_published(p_access_token uuid)
returns jsonb language sql stable security definer set search_path='' as $$
  select tv_release.render(tv_release.payload(p_access_token));
$$;

create or replace function public.get_tv_release_preview(p_preview_id uuid)
returns jsonb language sql stable security definer set search_path='' as $$
  select tv_release.render(r.preview)
  from tv_release.releases r where r.user_id=auth.uid() and r.preview_id=p_preview_id;
$$;

create or replace function public.tv_release_uses_image(p_path text)
returns boolean language sql stable security definer set search_path='' as $$
  select exists (
    select 1 from tv_release.releases r cross join lateral (values (r.published),(r.previous),(r.preview)) v(snapshot)
    where r.user_id=auth.uid() and (
      v.snapshot->'schedule'->0->'schedules'->>'_tv_logo_path'=p_path or exists (
        select 1 from jsonb_array_elements(v.snapshot->'news') n
        where n->>'news_image_path'=p_path or (n->'news_image_paths') ? p_path
      )
    )
  );
$$;

revoke all on function public.manage_tv_release(text,uuid),public.get_tv_release_preview(uuid),public.tv_release_uses_image(text) from public,anon;
grant execute on function public.manage_tv_release(text,uuid),public.get_tv_release_preview(uuid),public.tv_release_uses_image(text) to authenticated;
revoke all on function public.get_tv_release_published(uuid) from public;
grant execute on function public.get_tv_release_published(uuid) to anon,authenticated;

do $migration$
begin
  if not exists (select 1 from pg_policies where schemaname='storage' and tablename='objects' and policyname='tv_release_keep_images') then
    execute 'create policy tv_release_keep_images on storage.objects as restrictive for delete to authenticated using (bucket_id <> ''news-images'' or not public.tv_release_uses_image(name))';
  end if;
end;
$migration$;

notify pgrst, 'reload schema';
commit;
