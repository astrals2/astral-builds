# Saab Builds

A universal game build and theorycrafting platform. Every number can be opened: the formula, its variables, the source, and how far to trust it.

"Saab Builds" is a working name taken from the project folder. It collides with the Saab trademark; choose another before launch.

## Run it

Needs Node 22 or later. No database server is required: development uses an embedded Postgres.

```sh
npm install
npm run db:seed      # migrates and loads the catalogue, datasets, builds and guides
npm run dev          # http://localhost:3000
```

Create an account in the browser, stop the server, then make it an administrator (the embedded database accepts one process at a time):

```sh
npm run user:role -- <username> admin
```

## Check it

| Command | What it does |
|---|---|
| `npm run lint`, `npm run typecheck` | Static checks |
| `npm test` | Unit and database tests, including the production driver |
| `npm run build` then `npm run test:e2e` | Browser tests against the production build. First time: `npx playwright install chromium` |
| `npm run check` | All of the above |

## What works today

Of the 100 games in the catalogue, six have data and tested calculations: Elden Ring, Monster Hunter: World, Monster Hunter Wilds, Warframe, Genshin Impact and Destiny 2 (stats only: Bungie publishes no damage formula). Helldivers 2 is in development because its only open dataset stopped in February 2025. The rest say what they are waiting for.

Each game with data has a builder, simulator, optimizer, comparison, item encyclopedia and data history. Accounts add drafts, publishing, revisions, ratings, comments, collections, follows, notifications and moderation. The interface is in English, Brazilian Portuguese and Spanish.

## Documentation

[Architecture](docs/ARCHITECTURE.md) · [Database](docs/DATABASE.md) · [Data sources](docs/DATA_SOURCES.md) · [Theorycrafting](docs/THEORYCRAFTING.md) · [Game adapters](docs/GAME_ADAPTERS.md) · [Security](docs/SECURITY.md) · [Deployment](docs/DEPLOYMENT.md) · [Plan and decisions](docs/PLAN.md) · [Roadmap](docs/ROADMAP.md) · [Contributing](CONTRIBUTING.md) · [Changelog](CHANGELOG.md) · [Design](DESIGN.md) · [Product](PRODUCT.md)

An independent fan project, not affiliated with any publisher.
