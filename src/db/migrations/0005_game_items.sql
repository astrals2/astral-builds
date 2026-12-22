-- The items of a game are always read together, so they are kept together: one compressed row
-- for each game in place of one row for each item. src/modules/item-store.ts reads and writes it.
create table game_items (
  game_slug text primary key references games(slug) on delete cascade,
  stamp text not null, live int not null, pack bytea not null, names bytea not null
);
alter table game_items enable row level security;
grant select on game_items to app_user;
create policy read_all on game_items for select to app_user using (true);
-- Already compressed: a second pass would only cost time.
alter table game_items alter column pack set storage external;
alter table game_items alter column names set storage external;
