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
| Elden Ring | Effective HP | HP(Vigor) × Talismans ÷ Π(1 − Physical negation) | Calculated | [ERDB](https://github.com/EldenRingDatabase/erdb) |
| Elden Ring | Skill: strongest hit | Attack rating × MV ÷ 100 × Talismans | Estimated | [Tarnished's Arsenal](https://github.com/FueledByRedBull/tarnisheds-arsenal) |
| Monster Hunter | Effective raw | (Raw × (1 + Attack%) + Attack) × Sharpness × (1 + Affinity × CritBonus) | Community | [Game8](https://game8.co/games/Monster-Hunter-Wilds/archives/499631) |
| Monster Hunter | Expected hit | EFR × MV × raw hitzone + Element × element hitzone | Estimated | [Game8](https://game8.co/games/Monster-Hunter-Wilds/archives/499631) |
| Warframe | Average critical | 1 + CritChance × (CritMultiplier − 1) | Community | [Warframe Wiki](https://wiki.warframe.com/w/Critical_Hit) |
| Warframe | Sustained DPS | Damage per magazine ÷ (Magazine ÷ AttacksPerSecond + Reload) | Community | From the above |
| Warframe | Effective health | Health × (1 + Health%) × (1 + Armour × (1 + Armour%) ÷ 300) + Shields × (1 + Shield%) | Community | [Warframe Wiki](https://wiki.warframe.com/w/Damage_2.0) |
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

`npm run derive:builds` makes every published build with the optimizer. Each says how it was found and that it has not been play-tested.

1. The main search picks what raises the goal of the build.
2. Anything that adds nothing to the goal is taken out again.
3. The empty slots are filled in stages, each with a reason: more of the goal while a condition holds, then defence, comfort, or whatever that game can measure. A stage may never lower the goal, and keeps an item only if removing it would cost something.
4. Slots that no number can decide get the first legal item by name. The guide says so.

Monster Hunter armour is then swapped for the piece with the most defence whenever the goal does not change. Elden Ring armour is chosen against the weight limit from every combination of pieces without an effect of their own. `npm run derive:builds -- --only <text>` prints matching builds with their reasons and writes nothing.
