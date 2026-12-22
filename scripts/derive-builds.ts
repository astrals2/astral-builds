/**
 * Produces data/builds/<game>.json and data/guides.json. Every number in them comes out of the engine, so re-running reproduces them.
 * The builds do not depend on each other, so child processes share the work. Name games to redo only those.
 * `--only <text>` prints matching builds and writes nothing.
 */
import { fork } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { availableParallelism } from 'node:os'
import { fileURLToPath } from 'node:url'
import { evaluate, formatValue, indexItems } from '../src/core/engine'
import type { BuildConfig } from '../src/core/types'
import { growth } from '../src/games/elden-ring'
import { getAdapter } from '../src/games/registry'
import { datasetOf, derive, type Derived } from './builds/derive'
import { distinct } from './builds/distinct'
import { MODS, SPECS, wanted } from './builds/specs'

// Written by hand first, so they win over a generated build with the same address.
const seen = new Set<string>()
const specs = [...SPECS.filter((s) => s.bulk), ...SPECS.filter((s) => !s.bulk)].filter((s) => (!wanted.length || wanted.includes(s.game)) && !seen.has(`${s.game}/${s.slug}`) && !!seen.add(`${s.game}/${s.slug}`))

if (process.send) {
  process.on('message', (i: number) => {
    try { process.send!({ i, ...derive(specs[i]!) }) } catch (e) { process.send!({ i, error: String(e) }) }
  })
  process.send({ ready: true })
} else await main()

async function main() {
const only = process.argv[process.argv.indexOf('--only') + 1], picked = process.argv.includes('--only') ? specs.flatMap((s, i) => (`${s.game}/${s.slug}`.includes(only!) ? [i] : [])) : specs.map((_, i) => i)
const results: Derived[] = []
let next = 0, failed: string | undefined
await Promise.all(Array.from({ length: Math.min(picked.length, Math.max(1, Math.floor(availableParallelism() / 2))) }, () => new Promise<void>((done) => {
  const child = fork(fileURLToPath(import.meta.url), wanted, { execArgv: ['--import', 'tsx'] })
  child.on('message', (m: Derived & { i?: number; error?: string }) => {
    if (m.error) failed ??= m.error
    else if (m.i != null) results[m.i] = m
    if (failed || next >= picked.length) child.disconnect()
    else child.send(picked[next++]!)
  })
  child.on('exit', (code) => { if (code) failed ??= `A worker stopped with code ${code}`; done() })
})))
if (failed) throw new Error(failed)
const builds = results.flatMap((r) => (r?.build ? [r.build] : [])), skipped = results.flatMap((r) => (r?.skipped ? [r.skipped] : []))
if (only && process.argv.includes('--only')) { for (const r of results) if (r?.log) console.log(r.log, '\n', String(r.build?.guide).split('## How each slot was chosen')[1]); console.log('skipped:', skipped.join(', ')); return }
for (const game of new Set(specs.map((s) => s.game))) {
  const mine = distinct(builds.filter((b) => b.game === game)), shown = results.filter((r) => r?.build?.game === game)
  writeFileSync(`data/builds/${game}.json`, JSON.stringify(mine))
  console.log(`${game}: ${mine.length} builds`); for (const r of shown.filter((_, i) => i % Math.ceil(shown.length / 3) === 0)) console.log('  ', r.log.slice(0, 600))
}
if (skipped.length) console.log(`${skipped.length} skipped: ${skipped.join(', ').slice(0, 1500)}`)
if (wanted.length && !wanted.includes('warframe') && !wanted.includes('elden-ring')) return

/* ---------- guides ---------- */
const pct = (n: number) => `${(n * 100).toFixed(1)}%`
const er = datasetOf('elden-ring'), graph = (er.aux.graphs as Record<string, Parameters<typeof growth>[0]>)['0']!
const softcaps = [10, 20, 40, 60, 80, 99].map((v) => `- ${v}: ${pct(growth(graph, v))} of the weapon's scaling, ${pct((growth(graph, v) - growth(graph, v - 5)) / 5)} per point over the last five points`)
const wfa = getAdapter('warframe')!, wf = datasetOf('warframe'), wfIndex = indexItems(wf.items)
const soma = (JSON.parse(readFileSync('data/builds/warframe.json', 'utf8')) as { slug: string; config: BuildConfig }[]).find((b) => b.slug === 'soma-prime-starter-mods')!
const order: string[] = []
{ // Greedy order: at each step, add the mod that helps most right now.
  let c: BuildConfig = { ...soma.config, slots: { ...soma.config.slots, ...Object.fromEntries(MODS.map((m) => [m, null])) } }
  const left = MODS.map((m) => soma.config.slots[m]).filter((x): x is string => !!x)
  let now = evaluate(wfa, c, wf.items, wf.aux).result.metrics.sustained_dps!
  for (const slot of MODS.slice(0, left.length)) {
    const best = left.map((id) => { const n = { ...c, slots: { ...c.slots, [slot]: id } }; return { id, n, v: evaluate(wfa, n, wf.items, wf.aux).result.metrics.sustained_dps! } }).sort((a, b) => b.v - a.v)[0]!
    order.push(`- ${wfIndex.get(best.id)!.name}: +${pct(best.v / now - 1)} over the previous step, reaching ${formatValue(best.v)} sustained DPS`)
    c = best.n; now = best.v; left.splice(left.indexOf(best.id), 1)
  }
}
const crit = (a: number, b = 0.25) => 1 + a * b
const guides = [
  { game: 'elden-ring', slug: 'where-attribute-points-stop-paying', title: 'Where attribute points stop paying off', stage: 'fundamentals', summary: 'The scaling curve most weapons use, read from the game regulation file.',
    body: `Weapon damage has a fixed base plus a part that grows with your attributes. The growing part follows a curve stored in the game files, and that curve is why the community talks about soft caps.\n\n## The curve\nMost physical weapons use curve 0. At each attribute value it unlocks this share of the weapon's scaling:\n\n${softcaps.join('\n')}\n\n## What to do with this\n- Meet the weapon's requirements first. An unmet requirement replaces scaling with a 40% penalty.\n- Upgrade the weapon early. Base attack rises with every level, and scaling multiplies that base.\n- After 60 in your main attribute, compare a second attribute or more vigor before adding points.\n- Two-handing multiplies Strength by 1.5, so 54 Strength already counts as 81.\n\n## Common mistakes\n- Comparing weapons at different upgrade levels.\n- Reading attack rating as damage. Defence, resistances and the attack you use decide the final number.\n- Assuming one curve fits all: elemental and status scaling can use other curves. The simulator uses the right one for each weapon.` },
  { game: 'warframe', slug: 'which-mods-to-rank-first', title: 'Which weapon mods to rank first', stage: 'early', summary: 'An upgrade order for a critical rifle, worked out step by step.',
    body: `Mods of the same kind add together; different kinds multiply. Your first damage mod is therefore huge, and a second one of the same kind is worth less than something new.\n\n## A worked order\nStarting from an unmodded Soma Prime at max-rank mods, adding whichever mod helps most at each step:\n\n${order.join('\n')}\n\n## What to take from it\n- Get base damage and multishot first on almost any weapon.\n- Critical mods only pay off on weapons with a good base critical chance.\n- Element mods multiply the whole base damage, so they stay valuable late.\n\n## Requirements\nMax-rank mods cost Endo and Credits, and eight large mods need an Orokin Catalyst and polarised slots. Check the mod drain figure in the simulator before you invest.\n\n## Common mistakes\n- Stacking two mods that raise the same stat.\n- Ignoring reload: compare sustained DPS, not only burst.` },
  { game: 'monster-hunter-wilds', slug: 'attack-or-affinity', title: 'Attack or affinity: how to compare them', stage: 'fundamentals', summary: 'Turning attack, affinity and Critical Boost into one number.',
    body: `Attack skills add to raw. Affinity is a chance for a hit to deal 25% more. To compare them, turn both into effective raw.\n\n## The rule\n- Average gain from affinity is affinity × critical bonus.\n- At 50% affinity the average hit is ×${crit(0.5).toFixed(3)}. At 100% it is ×${crit(1).toFixed(2)}.\n- With Critical Boost 5 the bonus is 40%, so 100% affinity becomes ×${crit(1, 0.4).toFixed(2)}.\n\n## Break-even\nOn a weapon with 210 raw, attack +9 is worth ${pct(9 / 210)}. At a 25% critical bonus you need ${pct(9 / 210 / 0.25)} affinity to match it.\n\n## Order of investment\n- Sharpness first. White multiplies raw by 1.32 and blue by 1.2, a ${pct(1.32 / 1.2 - 1)} difference.\n- Then affinity you always have, then affinity that needs a weak point.\n- Critical Boost last: it does nothing without affinity.\n\n## Common mistakes\n- Counting conditional skills as permanent. The simulator keeps them off until you turn them on.\n- Going over 100% affinity. The excess is lost.` },
  { game: 'genshin-impact', slug: 'balancing-crit-rate-and-crit-dmg', title: 'Balancing CRIT Rate and CRIT DMG', stage: 'mid', summary: 'Why 1:2 is the usual target, and when it is not.',
    body: `Average damage is multiplied by 1 + CRIT Rate × CRIT DMG. Artifact rolls give twice as much CRIT DMG as CRIT Rate, so the product peaks when CRIT DMG is about twice CRIT Rate.\n\n## Examples\n- 50% and 100%: ×${(1 + 0.5 * 1).toFixed(2)}\n- 70% and 140%: ×${(1 + 0.7 * 1.4).toFixed(2)}\n- 30% and 180%: ×${(1 + 0.3 * 1.8).toFixed(2)}, although the same rolls could have given 60% and 120%: ×${(1 + 0.6 * 1.2).toFixed(2)}\n\n## When to break the rule\n- Your character or set grants CRIT Rate in combat. Count it before you balance.\n- You are near 100% CRIT Rate. Anything above is lost.\n- You use Vaporize or Melt often: some Elemental Mastery can beat more CRIT.\n\n## Order of investment\n- Level the weapon and the talents you use before farming for perfect artifacts.\n- Get the right main stats before looking at substats.` },
]
writeFileSync('data/guides.json', JSON.stringify(guides, null, 1))
console.log(order.join('\n'), '\n', softcaps.join('\n'))
}
