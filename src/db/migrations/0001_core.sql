create extension if not exists pg_trgm;

create type user_role as enum ('user', 'contributor', 'moderator', 'admin');
create type build_origin as enum ('platform', 'verified', 'community');
create type build_visibility as enum ('draft', 'published', 'hidden');
create type freshness as enum ('current', 'awaiting_review', 'possibly_outdated', 'outdated', 'legacy', 'experimental');
create type game_status as enum ('available', 'in_development', 'awaiting_data', 'legacy');

create table games (
  slug text primary key check (slug ~ '^[a-z0-9-]+$'),
  name text not null, section text not null, position int not null,
  status game_status not null default 'awaiting_data', status_note text not null default '',
  aliases text[] not null default '{}', current_version_id bigint, updated_at timestamptz not null default now()
);
create table game_versions (
  id bigint generated always as identity primary key,
  game_slug text not null references games(slug) on delete cascade,
  label text not null, adapter_version text not null, checksum text not null, aux jsonb not null default '{}',
  created_at timestamptz not null default now(), unique (game_slug, checksum, adapter_version)
);
alter table games add foreign key (current_version_id) references game_versions(id) on delete set null;
create table sources (
  id text primary key, game_slug text not null references games(slug) on delete cascade,
  name text not null, url text not null, type text not null, licence text not null,
  reliability text not null check (reliability in ('high', 'medium', 'low')),
  published_at date, verified_at date not null, notes text not null default ''
);
create table items (
  game_slug text not null references games(slug) on delete cascade, id text not null,
  kind text not null, name text not null, type text, rarity text, description text,
  stats jsonb not null default '{}', effects jsonb not null default '[]', tags text[] not null default '{}',
  acquisition text, source_id text references sources(id) on delete set null, source_url text, data jsonb not null default '{}',
  version_id bigint not null references game_versions(id), removed boolean not null default false,
  updated_at timestamptz not null default now(), primary key (game_slug, id)
);
create index items_browse on items (game_slug, kind, name) where not removed;
create index items_name_trgm on items using gin (name gin_trgm_ops);
create table item_changes (
  id bigint generated always as identity primary key, game_slug text not null, item_id text not null,
  version_id bigint not null references game_versions(id) on delete cascade,
  change text not null check (change in ('added', 'removed', 'changed')), item_name text not null,
  fields jsonb not null default '[]', created_at timestamptz not null default now()
);
create index item_changes_by_version on item_changes (version_id);
create index item_changes_by_item on item_changes (game_slug, item_id);

create table users (
  id uuid primary key default gen_random_uuid(), email text not null unique check (email = lower(email)),
  password_hash text not null, role user_role not null default 'user', suspended boolean not null default false,
  created_at timestamptz not null default now()
);
create table profiles (
  user_id uuid primary key references users(id) on delete cascade,
  handle text not null unique check (handle ~ '^[a-z0-9_]{3,24}$'),
  display_name text not null check (length(display_name) between 1 and 40), bio text not null default '' check (length(bio) <= 500),
  reputation int not null default 0, created_at timestamptz not null default now()
);
create table sessions (
  token_hash text primary key, user_id uuid not null references users(id) on delete cascade,
  created_at timestamptz not null default now(), expires_at timestamptz not null
);
create index sessions_by_user on sessions (user_id);

create table builds (
  id uuid primary key default gen_random_uuid(), game_slug text not null references games(slug) on delete cascade,
  slug text not null, author_id uuid references users(id) on delete cascade, origin build_origin not null default 'community',
  visibility build_visibility not null default 'draft', freshness freshness not null default 'current', freshness_note text not null default '',
  title text not null check (length(title) between 3 and 100), summary text not null default '' check (length(summary) <= 300),
  guide text not null default '' check (length(guide) <= 20000), category text not null,
  difficulty smallint check (difficulty between 1 and 5), config jsonb not null, metrics jsonb not null default '{}',
  method jsonb, version_id bigint not null references game_versions(id), adapter_version text not null, revision int not null default 1,
  forked_from uuid references builds(id) on delete set null, created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  verified_at timestamptz, unique (game_slug, slug), check (author_id is not null or origin = 'platform')
);
create index builds_browse on builds (game_slug, category, updated_at desc) where visibility = 'published';
create index builds_by_author on builds (author_id);
create index builds_title_trgm on builds using gin (title gin_trgm_ops);
create table build_items (
  build_id uuid not null references builds(id) on delete cascade, slot text not null, game_slug text not null, item_id text not null,
  primary key (build_id, slot), foreign key (game_slug, item_id) references items(game_slug, id)
);
create index build_items_by_item on build_items (game_slug, item_id);
create table build_revisions (
  build_id uuid not null references builds(id) on delete cascade, revision int not null, snapshot jsonb not null,
  note text not null default '', editor_id uuid references users(id) on delete set null, created_at timestamptz not null default now(), primary key (build_id, revision)
);
create table ratings (
  build_id uuid not null references builds(id) on delete cascade, user_id uuid not null references users(id) on delete cascade,
  score smallint not null check (score between 1 and 5), created_at timestamptz not null default now(), primary key (build_id, user_id)
);
create table favorites (
  user_id uuid not null references users(id) on delete cascade, build_id uuid not null references builds(id) on delete cascade,
  created_at timestamptz not null default now(), primary key (user_id, build_id)
);
create table collections (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references users(id) on delete cascade,
  name text not null check (length(name) between 1 and 60), is_public boolean not null default false, created_at timestamptz not null default now()
);
create table collection_builds (
  collection_id uuid not null references collections(id) on delete cascade, build_id uuid not null references builds(id) on delete cascade,
  added_at timestamptz not null default now(), primary key (collection_id, build_id)
);
create table follows (
  follower_id uuid not null references users(id) on delete cascade, creator_id uuid not null references users(id) on delete cascade,
  created_at timestamptz not null default now(), primary key (follower_id, creator_id), check (follower_id <> creator_id)
);
create table comments (
  id uuid primary key default gen_random_uuid(), build_id uuid not null references builds(id) on delete cascade,
  user_id uuid not null references users(id) on delete cascade, body text not null check (length(body) between 1 and 2000),
  hidden boolean not null default false, created_at timestamptz not null default now()
);
create index comments_by_build on comments (build_id, created_at);
create table reports (
  id uuid primary key default gen_random_uuid(), reporter_id uuid references users(id) on delete set null,
  target_type text not null check (target_type in ('build', 'item', 'comment', 'contact')), target_id text not null,
  reason text not null check (reason in ('incorrect', 'outdated', 'abuse', 'spam', 'other')), details text not null check (length(details) between 5 and 2000),
  status text not null default 'open' check (status in ('open', 'resolved', 'dismissed')), resolution text not null default '',
  resolver_id uuid references users(id) on delete set null, created_at timestamptz not null default now(), resolved_at timestamptz
);
create index reports_open on reports (created_at) where status = 'open';
create table notifications (
  id bigint generated always as identity primary key, user_id uuid not null references users(id) on delete cascade,
  kind text not null, message text not null, href text, read_at timestamptz, created_at timestamptz not null default now()
);
create index notifications_by_user on notifications (user_id, created_at desc);

create table guides (
  id uuid primary key default gen_random_uuid(), game_slug text not null references games(slug) on delete cascade, slug text not null,
  title text not null check (length(title) between 3 and 120), summary text not null, stage text not null check (stage in ('fundamentals', 'early', 'mid', 'endgame')),
  body text not null, published boolean not null default false, version_id bigint references game_versions(id), author_id uuid references users(id) on delete set null,
  updated_at timestamptz not null default now(), unique (game_slug, slug)
);
create table ingestion_jobs (
  id bigint generated always as identity primary key, game_slug text not null, status text not null check (status in ('ok', 'unchanged', 'failed')),
  message text not null default '', added int not null default 0, removed int not null default 0, changed int not null default 0,
  affected_builds int not null default 0, started_at timestamptz not null default now()
);
create table audit_logs (
  id bigint generated always as identity primary key, actor_id uuid references users(id) on delete set null, action text not null,
  target text not null, detail jsonb not null default '{}', created_at timestamptz not null default now()
);
create table rate_limits (key text not null, bucket bigint not null, hits int not null default 1, primary key (key, bucket));
-- Aggregated daily counts. No user, address, cookie or device is ever stored.
create table daily_events (day date not null, event text not null, subject text not null default '', count int not null default 1, primary key (day, event, subject));
