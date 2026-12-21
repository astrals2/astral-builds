# Product

<!-- impeccable:product-schema 1 -->

> Every statement here comes from the founding brief (2026-12-21). Items marked *(assumed)* were inferred and have not been confirmed by the owner.

## Platform

web

## Stack
Named in the brief for an empty repository: Next.js App Router, React, TypeScript strict, Tailwind CSS, PostgreSQL (Supabase-compatible), Zod, Vitest, Playwright, GitHub Actions, Vercel.

## Users
Casual, competitive and veteran players, speedrunners and theorycrafters. They usually have the game open on another screen, are deciding what to equip next, and want to know why. *(assumed)* Most sessions happen at a desk in a dim room; phones are used mid-session for lookup.

## Product Purpose
An interactive encyclopedia of character optimisation: discover, build, simulate, compare, optimise and share builds across many games.

## Positioning
Every number can be opened: the formula, its variables, the source and how trustworthy it is. Each game keeps its own rules through an adapter, and anything unknown is shown as unknown.

## Operating Context
Reads game data from public datasets, normalised into versioned files with provenance. Builds are tied to a game version and go stale when a patch touches their items.

## Capabilities and Constraints
- 100 games in the catalogue; a game is "available" only when it has real, verifiable content.
- No paid services, no paid AI dependency, no scraping behind authentication or against robots.txt.
- No invented statistics, builds or ratings. Provenance classes: official, calculated, estimated, tested, community, unverified.
- English is primary; Brazilian Portuguese and Spanish are supported. Official in-game names are not translated.

## Brand Commitments
- Working name "Saab Builds", taken from the project folder *(assumed; collides with the Saab trademark, clear it before launch)*.
- Dark-first, with a light theme. Dense but uncluttered. No heavy gradients, blanket glassmorphism, neon borders, emoji icons or oversized cards.

## Evidence on Hand
Normalised datasets in `data/games/`. There are no users, testimonials, win rates or play-test results; do not fabricate them.

## Product Principles
1. Show the working, not just the answer.
2. Unknown is a valid value.
3. The game's rules live in its adapter and nowhere else.
4. Popularity is not evidence of strength.
5. Payment never touches ranking.

## Accessibility & Inclusion
Keyboard operable, WCAG 2.2 AA contrast, responsive, reduced motion respected.
