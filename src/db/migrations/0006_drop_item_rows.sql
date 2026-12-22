-- Every item now lives in game_items. Stop if a game was not carried over whole.
do $$ begin
  if exists (select 1 from items i left join game_items g on g.game_slug = i.game_slug group by i.game_slug, g.live having g.live is null or g.live <> count(*) filter (where not i.removed)) then
    raise exception 'Some items are not in game_items yet. Nothing was dropped.';
  end if;
end $$;
-- The slots of a build are in builds.config, which this table repeated.
drop table build_items;
drop table items;
