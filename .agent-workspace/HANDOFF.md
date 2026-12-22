# Astral Builds UI handoff

## Delivered

- Rewrote DESIGN.md and updated dark and light surfaces, navigation, responsive game covers, hero banners, home and game hubs.
- Added Art, GameCover, ItemArt and Inspect. The picker preserves native modal controls, search, sorting, deltas, removal and keyboard order. Hover or focus shows item facts. Escape dismisses the inspector.
- Grouped equipment by SlotDef.group with CSS for all seven archetypes. Tracks count equipped slots, since the shared contract has no universal capacity metric. Live results retain provenance, formula access, limitations and comparison controls.
- Added real equipment previews to build tables and details, item pages, comparison, simulation and optimizer changes. BuildCard lacks slots, so BuildTable reads the current page's slots in one parameterized query under db.as, then uses readNames per game. My Builds passes the viewer ID for drafts. Consider including preview IDs in BuildCard to remove that extra query.
- Added English, Brazilian Portuguese and Spanish occupancy text. No new dependencies or changes to data, calculations, migrations or adapter rules.

## Integration and visual limits

- Populate gameArt and itemImages in src/assets and expose images on client GameData. The optional image map in ItemArt tolerates the current stub. Allow approved remote image origins in the image CSP or serve locally.
- Populate archetypeOf in src/games/presentation. All slugs currently resolve to generic. Check the specialised layouts with real mappings and long translated slot names.
- There was no reference screenshot or usable art in the supplied contracts. The current build shows name-based orbital emblems and item-kind glyphs. Review final crops, transparent item backgrounds, image failure states and loading on mobile once art is connected. Covers crop and equipment uses contain.

## Verification

- npm run typecheck and npm run lint passed. git diff --check passed.
- npm run check passed through 1,092 unit tests and the production build. The standard Playwright setup then failed because Node on this Windows sandbox reports uv_os_get_passwd ENOMEM in the tsx CLI.
- Reran npm run test:e2e with process-only Node options that supplied the local user information and loaded the same seed and admin scripts through the installed tsx module. All 24 applicable tests passed, including both accessibility themes and phone overflow. The desktop run intentionally skips the phone-only menu test. Stopped the lingering test server after the last case so Playwright could exit. No test or launcher files were edited.
- Inspected local Chromium renders of home, catalogue, builder, picker with inspector and build detail. Refined the fallback emblems, compact tool header and stat precision after review.
