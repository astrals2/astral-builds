import type { GameItem } from '../../../src/core/types'
import type { GameBuilds, Quick } from '.'
import { climb } from '../climb'
import { contributions } from '../../../src/core/analysis'
import { contextFrom, evaluateContext, indexItems } from '../../../src/core/engine'

const ROLE: Record<string, { name: string; goal: string; does: string }> = { dps: { name: 'damage', goal: 'damage', does: 'damage' }, healer: { name: 'healing', goal: 'healing', does: 'healing' }, tank: { name: 'tank', goal: 'effective_health', does: 'effective health' } }
/** Modules 33 and 34 are the newest in the data. */
const older = (i: GameItem) => !/^M3[34]/.test(i.name)
export const neverwinter: GameBuilds = {
  specs(d) {
    const weapon = (id: string, kind: string) => d.items.some((i) => i.kind === kind && (!i.data!.classes || (i.data!.classes as string[]).includes(id)))
    return d.items.filter((i) => i.kind === 'class').flatMap((c): Quick[] => {
      const role = String(c.data!.role), r = ROLE[role]!, lacks = ['mainhand', 'offhand'].filter((k) => !weapon(c.id, k)).map((k) => (k === 'mainhand' ? 'main hand' : 'off hand')), note = lacks.length ? ` The data has no ${lacks.join(' or ')} for this class: keep your best one.` : ''
      const shared = { category: role, equip: { class: c.id }, avoid: 'Reading the numbers as your character sheet: insignia, boons, feats and food are not in them.', adapt: 'If you miss a piece, take the one with the closest item level and the same ratings.' }
      const build = (title: string, objective: string, summary: string, when: string, more: Partial<Quick> = {}): Quick => ({ ...shared, title: `${c.name}: ${title}`, objective, summary: `${summary}${note}`, when, ...more })
      return [
        build(r.name === 'damage' ? 'one target' : r.name, r.goal, `Gear, artifacts, enchantments and companion powers with the most ${r.does} for ${c.name}.`, role === 'dps' ? 'You fight bosses.' : 'You already have the gear for the newest content.'),
        ...(role === 'dps' ? [build('groups', 'damage', `The same search against five enemies, where area bonuses count.`, 'You clear rooms of enemies.', { inputs: { enemies: 5 } })] : role === 'tank' ? [build('tank with damage', 'damage', `The most damage a tank path can do with this gear.`, 'Another tank holds the enemy, or you play alone.')] : [build('healer with damage', 'damage', `The most damage a healer path can do with this gear.`, 'You play alone.')]),
        build('balanced', 'balance', `Raises ${role === 'healer' ? 'healing' : 'damage'} and effective health together.`, 'You die too often with the pure version.'),
        build('gear before module 33', r.goal, `The most ${r.does} without anything named after modules 33 and 34.`, 'You are not in the newest content yet.', { pool: older }),
        build('highest item level', 'item_level', 'The highest item level this data allows.', 'A queue asks for an item level you do not have.'),
      ]
    })
  },
  plan: {
    // An item can cost more in ratings than it gives, because targets rise with item level. Nobody leaves a slot empty, so the search may not either.
    search: (w, start) => {
      const index = indexItems(w.all)
      let full = start
      for (const slot of w.adapter.slots) if (!full.slots[slot.id]) {
        const ctx = contextFrom(full, index, w.aux), worn = (i: GameItem) => ({ ...full, slots: { ...full.slots, [slot.id]: i.id } })
        const best = w.items.filter((i) => slot.kinds.includes(i.kind) && w.adapter.accepts!(ctx, slot, i)).map((i) => ({ i, v: evaluateContext(w.adapter, contextFrom(worn(i), index, w.aux)).result.metrics[w.spec.objective] ?? 0 })).sort((a, b) => b.v - a.v)[0]
        if (best) full = worn(best.i)
      }
      return climb({ top: 12, evaluations: 20_000 })({ ...w, adapter: { ...w.adapter, slots: w.adapter.slots.map((s) => ({ ...s, required: true })) } }, full)
    },
    polish: (w, config) => ({ config, reasons: Object.fromEntries(contributions(w.adapter, config, indexItems(w.all), w.aux, w.spec.objective).filter((c) => c.loss < 0).map((c) => [c.slot, 'Costs the goal least of all items for this slot. It adds item level'])) }),
    stages: (w) => { const all = w.adapter.slots.map((s) => s.id).filter((s) => s !== 'class'); return ['damage', 'healing', 'effective_health', 'item_level'].map((objective) => ({ objective, slots: all, why: { damage: 'Adds damage', healing: 'Adds healing', effective_health: 'Raises effective health', item_level: 'Raises item level' }[objective]! })) }, steps: ['Ratings lose value above their cap, so the search spreads them.', 'Bonuses that need a proc or stacks were not counted.'] },
}
