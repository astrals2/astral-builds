# Ownership. Never edit the other agent's files.

## Codex (branch feat/redesign-ui)
Owns `src/app/globals.css`, `src/components/**` (except `game-data.ts`, `i18n.tsx`, `optimizer.worker.ts`, `hit.ts`, `track.tsx`), markup in `src/app/**/page.tsx` and `layout.tsx`, `src/lib/messages.ts`, `DESIGN.md`, `.agent-workspace/HANDOFF.md`.
Order: design system; header and navigation; game library; game hub; reusable item/slot/tooltip components; builder HUD (working, real data); home; build list and detail; compare, simulator, optimizer.

## Claude (branch feat/redesign)
Owns `src/assets/**`, `src/core/**`, `src/games/**`, `src/modules/**`, `src/server/**`, `src/db/**`, `src/app/api/**`, `scripts/**`, `data/**`, `tests/**`, `next.config.ts`, `src/components/game-data.ts`, `docs/**`, the other `.agent-workspace` files.
