# Contracts

Read `AGENTS.md` and `docs/ARCHITECTURE.md` first. Their rules apply in full.

## Data for visuals (import only; the integrator implements them)
- `gameArt(slug)` from `@/assets`: `{ capsule, hero } | null`. Capsule is 2:3 or 460x215, treat ratio as unknown and use `object-cover`.
- `await itemImages(slug)` from `@/assets` (server): `Record<itemId, url>`.
- `data.images[itemId]` on the client `GameData`: same map.
- `archetypeOf(slug)` from `@/games/presentation`: `arsenal | champion | paperdoll | loadout | party | deck | generic`.
- Every picture may be missing, slow or broken. The fallback must look intentional (kind glyph plus name), never another item's art.
- Plain `<img>` with width/height and `loading="lazy"` below the fold. No `next/image` for remote art.

## Must keep
Every current route, form, query parameter, `#b=` share link, keyboard path, translation and test selector based on roles and names. Numbers, provenance labels and limitations stay visible. No `if (game === ...)`. No new dependency.
