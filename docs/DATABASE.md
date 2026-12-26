# Database

Postgres 15 or later with `pg_trgm`. Migrations are SQL files in `src/db/migrations`, applied in order, each in a transaction, by `npm run db:migrate` or `npm run db:seed`.

| Area | Tables |
|---|---|
| Game data, only what community builds and history refer to (the site reads the catalogue from `data/`) | `games`, `game_versions`, `sources`, `game_items`, `item_changes` |
| Builds | `builds`, `build_items`, `build_revisions`, `guides` |
| People | `users`, `profiles`, `sessions` |
| Community | `ratings`, `favorites`, `collections`, `collection_builds`, `follows`, `comments`, `reports`, `notifications` |
| Operations | `ingestion_jobs`, `audit_logs`, `rate_limits`, `daily_events`, `schema_migrations` |

`users` holds email and password hash and is never readable by visitors. `profiles` is the public half.

## Row level security

Every table has it on. `db.as(userId, fn)` opens a transaction, sets `app.user_id`, switches to the role `app_user`, and everything ends with the transaction, so it is safe behind a transaction pooler. Tables without a policy (`users`, `sessions`, `audit_logs` and the rest of operations) are closed to that role. Column grants stop people from changing a build's origin or their own role.

`db.system` runs as the owner. Use it only for auth, imports, and moderation after a role check.

## Freshness

This applies to community builds; platform builds come recalculated with each deployment. A build stores the data version and adapter version it was calculated with. When an import changes an item, builds that use it move to "awaiting review" and authors are told. Editing the date of a build never makes it current; only recalculating against the current version does. "Mark as current" recalculates too, and refuses a build that no longer works.

## Embedded database

Without `DATABASE_URL`, data lives in `.data/pg`. Stop the server before running a script against it. It is refused on Vercel, where the disk does not persist.
