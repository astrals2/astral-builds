# Round 2 UI handoff

## Changes in review order

1. ConfigEditor groups real adapter slots into an equipment stage with the wide game banner behind it. Arsenal centres the weapon above a four-column mod rack, with measured drain and an occupied-slot track. Champion pairs a tall subjectArt portrait with runes and spells beside it and an item belt below. Paperdoll places two armour pairs and hand equipment around an original SVG silhouette, then shows trinkets below. Other group counts use flexible rows. Large portraits retry the same item's icon on failure. No game rules or formulas changed.
2. Tool pages share a compact game, version, heading and navigation band. Breadcrumbs appear on keyboard focus. In local Chromium the equipment stage began at 172px at 1440px viewport width, and about 220px on phones.
3. The selected objective and another available objective appear above the grouped stat rows. The table retains signed deltas, provenance and row semantics.
4. Home and hub art now use gameArt(slug).banner.
5. Available games with covers lead each section. Covers use a portrait frame. Games without art use compact text rows and broken covers collapse to a shallow emblem.
6. Sweep and goal selects shrink within their labels. A 390px isolated select regression check went from 457px to 390px. Also fixed hidden strip labels escaping their horizontal scroller.
7. Empty sockets show their slot and a small plus. The empty state remains in the accessible name.
8. BuildTable still uses b.preview. Equipment occupies its own column and the detail page has a horizontally scrollable strip linking to the items above the existing explanations.

## Verification

- npm run typecheck, npm run lint, git diff --check, 1,101 unit tests and production build passed.
- npm run check reached Playwright using the process-only Windows user-info and tsx seeding workaround from round 1. Playwright reported 3 passed, 1 skipped and 21 failed. All 21 failure reports contained ERR_NETWORK_ACCESS_DENIED for external resources in the browser console fixture. No additional assertion failures were found. Stopped the lingering test server after the cases finished. No tests or configuration changed.
- Local Chromium with remote assets blocked showed zero document overflow for Warframe, League and Elden Ring builders and Warframe simulator at 390, 834 and 1440px. Also verified the Warframe build strip stays inside the 390px viewport. Inspected the fallback layouts, including the hand row at the silhouette's hands.

## Integration and limits

- Recheck live art crops, subject portrait fallback and the browser suite where the image hosts are reachable. Real remote artwork could only be reviewed in the supplied before screenshots.
- The Warframe adapter exposes drain metrics but no numeric capacity ceiling in the result. The segmented track explicitly counts occupied slots. Capacity limits and warnings stay in adapter validation. For a true used-versus-maximum capacity meter, expose both values and their assumptions through the adapter contract.
