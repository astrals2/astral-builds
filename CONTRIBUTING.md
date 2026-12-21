# Contributing

1. Branch from `master`, run `npm install` and `npm run db:seed`.
2. Write the failing test first, then the change.
3. Run `npm run check` and open a pull request that says what changed and how you checked it.

**Data fixes.** Fix the reader in `scripts/ingest/sources`, not the file in `data/games`: the next import overwrites that file. Link the page that proves the correct value in the test.

**Formulas.** Link a source, choose the honest provenance class, add a worked example as a test and bump `adapterVersion`.

**A new game.** Follow `docs/GAME_ADAPTERS.md`. The source needs a licence that allows this use, or facts from an API whose terms allow it, and must not need a way around a login or a block.

**Guides.** Write your own analysis. Do not copy text from other sites.
