import type { GameBuilds, Quick } from '.'
import type { BuildConfig, GameItem } from '../../../src/core/types'
import { contextFrom, evaluateContext, indexItems } from '../../../src/core/engine'
import type { Work } from '../derive'

type Data = { mastery: string; cost: number; parent?: string; attack?: boolean; needs?: string[] }
const SKILLS = Array.from({ length: 28 }, (_, i) => `skill-${i + 1}`), data = (i: GameItem) => i.data as unknown as Data
/**
 * Tries every attack the goal allows with every weapon. Points go first to the skill, together with the skills it needs, that adds most for each point.
 * Then one skill at a time is taken out and its points are spent again. What is left goes to toughness.
 */
function search(w: Work, start: BuildConfig) {
  const index = indexItems(w.all), masteries = [start.slots['mastery-1'], start.slots['mastery-2']], pool = w.items.filter((i) => i.kind === 'skill' && masteries.includes(data(i).mastery)), objective = w.spec.objective, kind = w.spec.category
  let evaluations = 0
  const config = (weapon: string, main: string | null, ids: string[]): BuildConfig => ({ ...start, slots: { ...start.slots, weapon, main, ...Object.fromEntries(SKILLS.map((s, n) => [s, ids[n] ?? null])) } })
  const look = (c: BuildConfig, metric: string) => { evaluations++; const e = evaluateContext(w.adapter, contextFrom(c, index, w.aux)); return e.issues.some((i) => i.level === 'error') ? -Infinity : e.result.metrics[metric] ?? 0 }
  const chain = (i: GameItem, have: string[], main: string | null): GameItem[] | null => { const p = data(i).parent; if (!p || have.includes(p) || p === main) return [i]; const up = index.get(p), rest = up ? chain(up, have, main) : null; return rest && [...rest, i] }
  const spend = (weapon: string, main: string | null, ids: string[], metric: string, not?: string) => {
    let now = ids, value = look(config(weapon, main, now), metric)
    for (;;) {
      let best: { ids: string[]; value: number; rate: number } | undefined
      for (const i of pool) {
        if (now.includes(i.id) || i.id === main || i.id === not) continue
        const add = chain(i, now, main)
        if (!add || now.length + add.length > SKILLS.length || add.some((a) => a.id === not)) continue
        const next = [...now, ...add.map((a) => a.id)], v = look(config(weapon, main, next), metric), rate = (v - value) / add.reduce((n, a) => n + data(a).cost, 0)
        if (v > value + 1e-9 && (!best || rate > best.rate + 1e-12)) best = { ids: next, value: v, rate }
      }
      if (!best) return { ids: now, value }
      now = best.ids; value = best.value
    }
  }
  const mains = objective === 'damage' ? (w.spec.equip.main ? [w.spec.equip.main] : pool.filter((i) => data(i).attack && !!data(i).needs === (kind === 'weapon')).map((i) => i.id)) : [null]
  // A weapon that allows nothing another one does not is not tried.
  const slot = w.adapter.slots.find((s) => s.id === 'skill-1')!, uses = w.items.filter((i) => i.kind === 'weapon').map((weapon) => ({ weapon, can: new Set(pool.filter((i) => data(i).needs && w.adapter.accepts!(contextFrom({ ...start, inputs: { ...start.inputs, level: 85 }, slots: { ...start.slots, weapon: weapon.id, 'skill-2': data(i).parent ?? null } }, index, w.aux), slot, i)).map((i) => i.id)) }))
  const weapons = uses.filter((a, n) => !uses.some((b, m) => m !== n && [...a.can].every((x) => b.can.has(x)) && (b.can.size > a.can.size || m < n))).map((x) => x.weapon)
  const tries = weapons.flatMap((weapon) => mains.map((main) => ({ weapon: weapon.id, main })).filter((t) => look(config(t.weapon, t.main, []), 'points') > -Infinity)).map((t) => ({ ...t, ...spend(t.weapon, t.main, [], objective) })).sort((a, b) => b.value - a.value)
  let best = tries[0]!
  for (const t of tries.slice(0, 2)) {
    let now = t
    for (let changed = true; changed;) {
      changed = false
      for (const out of [...now.ids]) {
        const gone = new Set([out]); for (let grew = true; grew;) { grew = false; for (const id of now.ids) if (!gone.has(id) && gone.has(data(index.get(id)!).parent ?? '')) { gone.add(id); grew = true } }
        const next = spend(now.weapon, now.main, now.ids.filter((id) => !gone.has(id)), objective, out)
        if (next.value > now.value + 1e-9) { now = { ...now, ...next }; changed = true; break }
      }
    }
    if (now.value > best.value + 1e-9 || t === best) best = now
  }
  // A toughness build still needs something to hit with.
  let main = best.main
  if (!main) main = pool.filter((i) => data(i).attack && !best.ids.includes(i.id)).map((i) => ({ i, v: look(config(best.weapon, i.id, best.ids), objective) })).filter((x) => x.v >= best.value - 1e-9).sort((a, b) => look(config(best.weapon, b.i.id, best.ids), 'damage') - look(config(best.weapon, a.i.id, best.ids), 'damage'))[0]?.i.id ?? null
  return { config: config(best.weapon, main, best.ids), evaluations, exhaustive: false }
}

const LEVELS = [{ level: 85, name: '', when: 'You are at the highest level.' }, { level: 40, name: ' at level 40', when: 'You are in the middle of the campaign.' }]
export const titanQuest: GameBuilds = {
  specs(d) {
    const classes = (d.aux.classes as { name: string; masteries: string[] }[]).filter((c) => c.masteries.length === 2), name = new Map(d.items.map((i) => [i.id, i.name])), attacks = d.items.filter((i) => i.data?.attack)
    return classes.flatMap((c): Quick[] => {
      const equip = { 'mastery-1': c.masteries[0]!, 'mastery-2': c.masteries[1]! }, pair = `${name.get(equip['mastery-1'])} and ${name.get(equip['mastery-2'])}`, mine = attacks.filter((i) => c.masteries.includes(data(i).mastery)), adapt = 'Raise the main attack first, then the skills in order. Every rank from items makes a skill stronger still.'
      return LEVELS.flatMap((l) => [
        ...(mine.some((i) => data(i).needs) ? [{ title: `${c.name}: weapon attack${l.name}`, category: 'weapon', objective: 'damage', equip, inputs: { level: l.level }, summary: `${pair}. The weapon, weapon skill and passives with the most damage for one hit at level ${l.level}.`, when: l.when, avoid: 'You want to know damage per second. Weapon speed is not in the source.', adapt }] : []),
        ...(mine.some((i) => !data(i).needs) ? [{ title: `${c.name}: spell${l.name}`, category: 'spell', objective: 'damage', equip, inputs: { level: l.level }, summary: `${pair}. The spell and passives with the most damage for one hit at level ${l.level}.`, when: l.when, avoid: 'You need a spell without a long recharge. Check the recharge of the main attack.', adapt }] : []),
        { title: `${c.name}: toughness${l.name}`, category: 'defence', objective: 'toughness', equip, inputs: { level: l.level }, summary: `${pair}. The permanent skills with the most average effective health at level ${l.level}.`, when: l.when, avoid: 'You want the fastest kills. Damage comes second here.', adapt },
      ])
    })
  },
  plan: {
    search,
    stages: (w) => [...(w.spec.objective === 'toughness' ? ['damage'] : ['toughness']), 'speed', 'offensive', 'defensive'].map((objective) => ({ objective, slots: ['main', ...SKILLS], why: { damage: 'Raises the damage of the main attack', toughness: 'Raises average effective health', speed: 'Raises attack speed', offensive: 'Raises Offensive Ability', defensive: 'Raises Defensive Ability' }[objective]! })),
    steps: ['Some skills are listed because reaching their tier raises the mastery, which gives health and attributes.', 'Raise each mastery only as far as its deepest skill needs, and every listed skill to its normal highest rank.', 'Damage is for one hit with a weapon of 300 physical damage. Put your own weapon in the inputs.'],
  },
}
