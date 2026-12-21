---
name: Astral Builds
description: A frame-data chart for every game. Dense, legible, and honest about where each number comes from.
colors:
  bg: "oklch(0.205 0.022 225)"
  panel: "oklch(0.242 0.024 225)"
  ink: "oklch(0.95 0.008 220)"
  muted: "oklch(0.77 0.02 220)"
  accent: "oklch(0.71 0.165 30)"
  good: "oklch(0.8 0.13 165)"
  bad: "oklch(0.78 0.13 350)"
  warn: "oklch(0.83 0.13 80)"
typography:
  heading: { fontFamily: "Archivo Variable", fontWeight: 700, fontStretch: "112%" }
  body: { fontFamily: "Archivo Variable", fontSize: "1rem", lineHeight: 1.55 }
rounded: { md: "5px", lg: "8px" }
---

# Design

## Overview

The model is the frame-data chart fighting-game players read: rows of cells, signed differences, and a label for how each value is known. Tables carry the content; panels exist to hold tables. Tokens for both themes are in `src/app/globals.css`, the source of truth.

## Colors

Colour has a job or is absent. Coral is action and the current place. Green and pink are signed change, always with a sign. Six provenance hues label how a number was obtained, always with the word. Chart series have their own validated set. Dark is the default; light has its own values, not an inversion.

## Typography

One family, Archivo, with its width axis: headings slightly wide, table heads slightly narrow. Numbers use tabular figures. Text columns stay under about 70 characters.

## Elevation

Flat. Lines separate; only dialogs and the search list cast a shadow.

## Components

- **Cells:** a 20-step bar for a share, next to its number, never alone.
- **Provenance label:** outlined, coloured, worded.
- **Metric table:** before, now, change, how we know.
- **Notice:** full border and an icon. No coloured side stripes.
- **Buttons:** one filled per view; the rest outlined or quiet.

## Do's and Don'ts

- Do show the sign, the unit and the source. Do say "no data" plainly.
- Do keep 4.5:1 contrast, visible focus and reduced motion.
- Don't use gradients, glass, neon, emoji as icons, or labels above headings.
- Don't wrap single values in large cards.
