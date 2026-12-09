begin;

-- Existing TV tabs keep using the same RPC and access token.
create or replace function tv_release.payload(p_access_token uuid)
returns jsonb language sql stable set search_path = '' as $$
  select tv_release.capture(s.user_id)
  from public.screens s
  where s.access_token = p_access_token
  limit 1;
$$;

-- Keep referenced images protected while allowing old versions' unused files to be removed.
create or replace function public.tv_release_uses_image(p_path text)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.news n
    where n.user_id = auth.uid() and (n.image_path = p_path or p_path = any(n.image_paths))
  ) or exists (
    select 1 from public.school_schedule_settings s
    where s.user_id = auth.uid() and s.schedules->>'_tv_logo_path' = p_path
  );
$$;

revoke execute on function public.manage_tv_release(text, uuid),
  public.get_tv_release_preview(uuid) from authenticated;

commit;
