# Round 3: a complete redesign

The owner saw the published result and rejected it as too timid. Their words (translated): "the design change was supposed to change the buttons, redo the whole UI, add better animations, make it more intuitive, redesign it completely."

Treat the current look as a draft to replace, not to polish.

- New visual language from the tokens up: colour, type scale, shape, depth, texture. A visitor comparing before and after must not recognise the old site. The old coral/amber, thin-outline, flat-table look goes.
- Every control redesigned: buttons (primary, secondary, quiet, icon, toggle), tabs, selects, inputs, checkboxes, chips, pagination, dialogs, tooltips. Game-UI feel, clear hover, press, focus, disabled, loading states.
- Animation with craft, CSS and View Transitions only, no dependency: page and tab transitions, staggered reveal of grids, equip and unequip effect on slots, numbers counting on change, picker entrance, cover hover depth, skeletons. All off under prefers-reduced-motion. Never hide content until JavaScript runs.
- Intuitive: a first-time visitor knows what to do. Home leads with choosing a game (visual, searchable) and featured builds as loadouts, not a table. Builder says the next step on empty slots, picker compares with the current item, result changes are obvious at the point of the change. Game navigation groups tools by intent. On phone, a reachable action bar.
- Every route, including build list, build page, items, item page, compare, simulator, optimizer, tier list, guides, search, account pages, empty and error states.
- Keep everything in ARCHITECTURE.md "Must keep". Numbers, provenance and limitations stay visible, but may move and be restyled.
- Contract change: `gameArt(slug)` returns `{ capsule, hero?, banner? }`. Many more games will have covers and item pictures; some only a cover.

Files: same ownership as TASKS.md. e2e tests are in tests/e2e: read them and keep their roles and names working.
