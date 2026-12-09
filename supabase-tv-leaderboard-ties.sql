begin;

-- Preserve the installed ranking filters, groups and tie-break order.
do $migration$
declare
  definition text := pg_get_functiondef('tv_release.get_screen_leaderboard(uuid)'::regprocedure);
begin
  if position(' display_number' in definition) > 0
     and position('dense_rank()' in definition) > 0 then
    return;
  end if;
  if position('select p.*,' in definition) = 0
     or position(') place_number' in definition) = 0
     or position('where r.place_number<=r.top_count' in definition) = 0
     or position('r.group_key,r.place_number;' in definition) = 0 then
    raise exception 'Unexpected TV leaderboard definition';
  end if;
  definition := replace(definition, ') place_number', ') display_number');
  definition := replace(definition, 'select p.*,',
    'select p.*, dense_rank() over (partition by p.group_key order by p.total_points desc) place_number,');
  definition := replace(definition, 'where r.place_number<=r.top_count', 'where r.display_number<=r.top_count');
  definition := replace(definition, 'r.group_key,r.place_number;', 'r.group_key,r.display_number;');
  execute definition;
end;
$migration$;

commit;
