# Adding a game

1. **Source.** Confirm the licence or API terms, and `robots.txt`. Add the host to `ALLOWED_HOSTS` in `scripts/ingest/http.ts`.
2. **Reader.** Write `scripts/ingest/sources/<game>.ts`, which returns a `GameDataset`, and list it in `scripts/ingest/run.ts`. Run `npm run ingest <slug>`.
3. **Adapter.** Write `src/games/<slug>.ts` implementing `GameAdapter` from `src/core/types.ts`, and add it to `src/games/registry.ts`.
4. **Tests.** In `tests/unit/adapters.test.ts`, check at least one result against a worked example from the source, and one illegal setup.
5. **Status.** Change the game in `src/games/catalog.ts`. "Available" needs current data and tested calculations.
6. **Optional.** A tier list in `src/games/tier-specs.ts`; builds in `scripts/builds/specs.ts`, with the order in which their slots are filled in `scripts/builds/derive.ts`; a guide in `data/guides.json`.

| Part of the adapter | Purpose |
|---|---|
| `slots`, `accepts` | What can be equipped where |
| `inputs` | Attributes, target and conditions |
| `validate` | Rules the game enforces. An error blocks publishing; a warning explains |
| `calculate` | Metrics and the steps that lead to them |
| `metrics`, `formulas` | Labels, format, provenance, source |
| `allocation` | A point budget the optimizer may move |
| `limitations` | What the maths leaves out |
| `browseBy` | Settings whose values get a page of builds. Default: a setting called `class` |

`calculate` must be pure and fast: the optimizer calls it thousands of times. Return `null` for anything unknown. Bonuses that depend on a situation are off unless the reader turns the condition on. The pages, the optimizer and the search need no changes.
