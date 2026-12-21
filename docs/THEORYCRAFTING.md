# Theorycrafting

## Provenance classes

| Class | Meaning |
|---|---|
| Official | Published by the developer |
| Calculated | Exact arithmetic on sourced values. A result is never classed above its formula |
| Estimated | Needs an assumption about the situation |
| Tested | Measured in play. None yet |
| Community | A formula established by players |
| Unverified | Not confirmed. Shown only as such |

## Formulas

| Game | Metric | Formula | Class | Source |
|---|---|---|---|---|
| Elden Ring | Attack rating | Base × Reinforce × (1 + Σ Scaling × ReinforceScaling × Growth) | Calculated | [regulation data](https://github.com/ThomasJClark/elden-ring-weapon-calculator) |
| Monster Hunter | Effective raw | (Raw × (1 + Attack%) + Attack) × Sharpness × (1 + Affinity × CritBonus) | Community | [Game8](https://game8.co/games/Monster-Hunter-Wilds/archives/499631) |
| Monster Hunter | Expected hit | EFR × MV × raw hitzone + Element × element hitzone | Estimated | [Game8](https://game8.co/games/Monster-Hunter-Wilds/archives/499631) |
| Warframe | Average critical | 1 + CritChance × (CritMultiplier − 1) | Community | [Warframe Wiki](https://wiki.warframe.com/w/Critical_Hit) |
| Warframe | Sustained DPS | Damage per magazine ÷ (Magazine ÷ AttacksPerSecond + Reload) | Community | From the above |
| Warframe | Effective health | Health × (1 + Armour ÷ 300) + Shields | Community | [Warframe Wiki](https://wiki.warframe.com/w/Damage_2.0) |
| Genshin Impact | Talent damage | Stat × Talent% × (1 + Bonus%) × DEF × RES × Reaction × (1 + CritRate × CritDMG) | Community | [KQM](https://library.keqingmains.com/combat-mechanics/damage/damage-formula) |
| Helldivers 2 | DPS while firing | Damage × RPM ÷ 60 | Estimated | From the dataset |

What each game leaves out is in its adapter's `limitations` and on every result.

## Reading the analysis

- **Lost if you remove it.** The result without that item. Losses overlap, so they do not add up to 100%.
- **Next points.** What a few more points in each attribute would give now.
- **Alternatives.** The closest replacements with everything else unchanged. The main item is only compared with its own type.
- **Optimizer.** Tries swaps and restarts within a budget. It says how many combinations it checked, claims a maximum only when it checked all of them, and says so when nothing meets your limits.

## Tier lists

Positions, not opinions: S is the top 5%, A to 20%, B to 50%, C to 80%, D the rest, and equal scores share a tier. Each list states its metric and what it ignores. Genshin Impact, Destiny 2 and Helldivers 2 have none, because no single number there would be fair. The community ranking is kept apart and needs real ratings.

## Platform builds

`npm run derive:builds` produced the 14 published builds with the optimizer. Each says how it was found and that it has not been play-tested.
