# Design brief: Astral Builds redesign

Goal: a premium gamer platform that feels like the equipment, ability and loadout screens of the games themselves. NOT a SaaS dashboard. Original identity: do not copy logos, art, names or exact layouts of any reference.

## References
- Mobalytics (mobalytics.gg): contextual organisation per game and per character.
- Overframe (overframe.gg): interactive HUD builder, slots as physical objects.
- Maxroll (maxroll.gg): information depth.
- Steam (store.steampowered.com): visual game library with cover art.
- Current site: https://astral-builds.vercel.app
- Owner's Warframe HUD screenshot: NOT available in this repository. Assumption from the genre: central subject, mod slots as a grid of cards around it, stat column at the side, capacity bar, dark field with one energy colour.

## Direction
- Real art of games, items, characters, abilities and runes first (see ARCHITECTURE.md). Art carries the identity.
- Builder is a HUD: slots placed by `SlotDef.group` and arranged by archetype; click or keyboard opens the picker; picker is a visual inventory grid; live stat panel beside it.
- Rich item tooltips (hover and focus, dismissable): art, type, rarity, stats, effects.
- Game library grid with covers; game hub with hero art and contextual navigation; build list and build page show equipment visually.
- Motion with purpose: equip feedback, slot highlight, value change. Respect reduced motion.
- Empty and loading states designed.
- Dense, legible, WCAG 2.2 AA. Dark first, light theme keeps working.
- This supersedes `DESIGN.md` where they differ (table-only layout, no images). Rewrite `DESIGN.md` to match. Keep from `PRODUCT.md`: no blanket glassmorphism, neon borders, emoji icons or oversized empty cards.
- Never invent stats, ratings, popularity or tiers to fill a layout.

## Skills
Use what is installed and relevant: `frontend-design`, `impeccable`, `craft-frontend`, `game-visual-master`. Skills serve this brief; do not flatten it into generic components. No interactive questions: decide and record.
