begin;

-- Keep older event records out of the TV response before applying its row limit.
create or replace function tv_release.news(payload jsonb)
returns table (news_id uuid, news_title text, news_body text, news_image_path text, news_image_paths text[],
  news_link_url text, news_qr_text text, news_expires_at timestamptz, news_created_at timestamptz)
language sql stable set search_path = '' as $$
  select * from jsonb_to_recordset(payload->'news') n(
    news_id uuid, news_title text, news_body text, news_image_path text, news_image_paths text[],
    news_link_url text, news_qr_text text, news_expires_at timestamptz, news_created_at timestamptz)
  where n.news_expires_at > now()
    and coalesce(nullif(n.news_image_paths[1], ''), nullif(n.news_image_path, ''), '/announcement-') like '%/announcement-%'
  order by n.news_created_at desc, n.news_id desc
  limit 10;
$$;

commit;
