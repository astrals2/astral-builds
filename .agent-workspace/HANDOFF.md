# Round 3 UI handoff

## Delivered

- Replaced the previous theme with ink, graphite, lime, a custom angular mark, condensed display typography, stepped surfaces and solid controls. Updated DESIGN.md. Shared styles reach every route, including admin, settings, legal content, empty states and the existing error pages.
- Rebuilt home around game selection. The cover rail filters as the player types and the form still submits to the catalogue. Featured equipment keeps effects and loss figures. Public build lists now use loadout cards. Your Builds retains real rows for managing drafts. Both consume b.preview.
- Grouped game tabs by intent and added phone shortcuts. Workbench actions jump to results or equipment without overwriting #b=. Slot prompts, picker comparison, before and after values and signed changes use the existing evaluator. No formula, game rule or data changes.
- Updated hub tools, detail and reference pages, item lists, comparison, optimizer, simulator, tiers, guides, search and authentication. New strings are in English, Brazilian Portuguese and Spanish.
- Added progressive View Transitions, CSS entrances, card depth, inventory and slot feedback, skeletons and a decorative count to the final formatted objective. Reduced motion disables animations. Missing art falls back to the same item's icon or an emblem. Optional hero and banner fields are handled.

## Verification

- npm run lint, npm run typecheck, 1,111 unit tests, the Next production build and git diff --check passed.
- npm run check reached Playwright. Final result was 3 passed, 1 skipped and 21 failed. Every failed report contained ERR_NETWORK_ACCESS_DENIED from remote assets in the console fixture. No additional assertion failures remained. The first pass caught a missing tbody on Your Builds, which was restored and retested. The Windows sandbox required the same process-only Node user-info and tsx seed workaround as round 2. Stopped the lingering Playwright server after every test finished. No test or config edits.
- Inspected local Chromium at desktop, tablet and phone widths. A 390px sweep of 18 pages including translations showed zero document overflow. Verified game filtering, tab navigation, keyboard selection, inline equip and removal deltas, results focus, image failures before hydration and zero active animations with reduced motion. Sample axe scans passed on home, builds and builder in both themes with theme set before loading.

## Integration limits

Remote image hosts are blocked here. Recheck live crops, portrait fallbacks and the full browser suite on a connected machine. No dependencies were installed and no commits, pushes or deployments were made.
