# Visual review, round 1 (screenshots in the scratchpad, 1440 / 834 / 390)

Pictures now load. Fix these, in order.

1. **Archetypes look identical.** Warframe, League and Elden Ring builders are the same stacked list of dashed boxes. Compose a real equipment screen for each: a central subject with its large art, slots placed around it (arsenal: weapon centre, mods in a card grid with capacity track; champion: tall portrait, six item slots in a bar, runes and spells beside; paperdoll: armour around a silhouette, weapons at the hands, talismans in a row). Use `subjectArt(data.images[id])` from `@/assets/subject` for champions and characters; `gameArt(slug).banner` as backdrop.
2. **HUD is below the fold.** Banner, game nav, breadcrumbs, h1 and intro take 370px. On builder, simulator and optimizer make the header one compact band; keep the h1.
3. **Stat column reads as an admin table.** Make it part of the HUD: big figures for the objective metrics, grouped rows below, provenance small but present.
4. **Banners are blurry.** Use `gameArt(slug).banner` (wide art) on home and game hubs, not `hero`.
5. **Library opens with rows of initials.** Within each section show available games with art first; make the no-art card quieter and shorter than a real cover.
6. **Phone overflow of 43px** on builder and simulator: the `Change one value` select (`Sweep` in workbench.tsx) does not shrink.
7. Empty slots are large and repetitive; make them compact sockets with the slot name.
8. Build page and lists: equipment should read as a loadout strip, not thumbnails wrapped under a title.
