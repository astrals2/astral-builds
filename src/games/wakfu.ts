import type { CalcContext } from '@/core/types'
import { statGame } from './shared/stat-game'

const URL = 'https://github.com/Tmktahu/WakForge', level = (ctx: CalcContext) => Number(ctx.config.inputs.level), slot = (id: string, label: string, kinds = [id]) => ({ id, label, kinds, group: 'Equipment' })
const metric = (id: string, label: string, group: 'offence' | 'defence' | 'utility', formula: string, digits = 0, provenance: 'calculated' | 'community' = 'calculated') => ({ id, label, format: 'number' as const, group, higherIsBetter: true, provenance, digits, objective: true, formula })
const STYLE: Record<string, { label: string; stats: string[] }> = { melee: { label: 'Melee', stats: ['melee'] }, 'melee-rear': { label: 'Melee, from behind', stats: ['melee', 'rear'] }, 'melee-berserk': { label: 'Melee, below half health', stats: ['melee', 'berserk'] }, distance: { label: 'Distance', stats: ['distance'] }, healing: { label: 'Healing', stats: ['healing'] } }

export const CLASSES = ['Cra', 'Ecaflip', 'Eliotrope', 'Eniripsa', 'Enutrof', 'Feca', 'Foggernaut', 'Huppermage', 'Iop', 'Masqueraider', 'Osamodas', 'Ouginak', 'Pandawa', 'Rogue', 'Sacrier', 'Sadida', 'Sram', 'Xelor']

export const wakfu = statGame({
  slug: 'wakfu', adapterVersion: '1.0.0', sourceUrl: URL,
  slots: [slot('head', 'Helmet'), slot('neck', 'Amulet'), slot('chest', 'Breastplate'), slot('ring-1', 'Ring 1', ['ring']), slot('ring-2', 'Ring 2', ['ring']), slot('boots', 'Boots', ['legs']), slot('back', 'Cloak'), slot('shoulders', 'Epaulettes'), slot('belt', 'Belt'), slot('weapon', 'Weapon', ['weapon', 'weapon-two-handed']), slot('offhand', 'Second hand'), slot('emblem', 'Emblem'), slot('pet', 'Pet'), slot('mount', 'Mount')],
  kinds: { head: 'Helmets', neck: 'Amulets', chest: 'Breastplates', ring: 'Rings', legs: 'Boots', back: 'Cloaks', shoulders: 'Epaulettes', belt: 'Belts', weapon: 'One-handed weapons', 'weapon-two-handed': 'Two-handed weapons', offhand: 'Second-hand weapons and shields', emblem: 'Emblems', pet: 'Pets', mount: 'Mounts' },
  inputs: [
    { id: 'class', label: 'Class', group: 'attributes', type: 'select', default: 'Any', options: ['Any', ...CLASSES].map((c) => ({ value: c, label: c })), help: 'Does not change the numbers.' },
    { id: 'level', label: 'Level', group: 'attributes', type: 'number', default: 245, min: 1, max: 245 },
    { id: 'elements', label: 'Number of elements you play', group: 'conditions', type: 'number', default: 2, min: 1, max: 4, help: 'Mastery in fewer elements than this is not counted, because it would not raise every spell.' },
    { id: 'style', label: 'How you attack', group: 'conditions', type: 'select', default: 'melee', options: Object.entries(STYLE).map(([value, s]) => ({ value, label: s.label })) },
  ],
  stats: [
    ...[['melee', 'Melee mastery'], ['distance', 'Distance mastery'], ['rear', 'Rear mastery'], ['berserk', 'Berserk mastery'], ['healing', 'Healing mastery'], ['crit_mastery', 'Critical mastery'], ['crit', 'Critical hit (%)']].map(([id, label]) => ({ id: id!, label: label!, group: 'offence' as const, digits: 0 })),
    ...[['hp', 'Health'], ['res_fire', 'Fire resistance'], ['res_water', 'Water resistance'], ['res_earth', 'Earth resistance'], ['res_air', 'Air resistance'], ['res_crit', 'Critical resistance'], ['res_rear', 'Rear resistance'], ['block', 'Block (%)'], ['lock', 'Lock'], ['dodge', 'Dodge']].map(([id, label]) => ({ id: id!, label: label!, group: 'defence' as const, digits: 0 })),
    ...[['ap', 'AP'], ['mp', 'MP'], ['wp', 'WP'], ['range', 'Range'], ['initiative', 'Initiative'], ['control', 'Control'], ['will', 'Force of will']].map(([id, label]) => ({ id: id!, label: label!, group: 'utility' as const, digits: 0 })),
  ],
  metrics: [metric('power', 'Average damage or healing for each 100 base', 'offence', 'power', 0, 'community'), metric('mastery', 'Elemental mastery that counts', 'offence', 'mastery'), metric('ehp', 'Effective health', 'defence', 'ehp'), metric('resistance', 'Average resistance', 'defence', 'ehp')],
  formulas: [
    { id: 'power', name: 'Average damage', expression: 'Average = 100 × ((1 − c) × (1 + M ÷ 100) + c × 1.25 × (1 + (M + critical mastery) ÷ 100))', provenance: 'community', sourceUrl: URL, variables: [{ symbol: 'M', meaning: 'Elemental mastery plus the masteries of the chosen style' }, { symbol: 'c', meaning: 'Chance of a critical hit' }, { symbol: '1.25', meaning: 'Usual bonus of a critical hit; some spells differ' }] },
    { id: 'mastery', name: 'Elemental mastery', expression: 'Mastery in every element + mastery in N elements, if N is enough', provenance: 'calculated', sourceUrl: URL, variables: [{ symbol: 'N elements', meaning: 'The elements of these bonuses are random in the game. The build assumes you rolled the ones you play' }] },
    { id: 'ehp', name: 'Effective health', expression: 'Effective health = health ÷ 0.8^(average resistance ÷ 100)', provenance: 'calculated', sourceUrl: URL, variables: [] },
  ],
  statLabels: { mastery_all: 'Elemental mastery', mastery_one: 'Mastery in 1 element', mastery_two: 'Mastery in 2 elements', mastery_three: 'Mastery in 3 elements', res_all: 'Elemental resistance', res_one: 'Resistance to 1 element', res_two: 'Resistance to 2 elements', res_three: 'Resistance to 3 elements' },
  categories: [{ id: 'melee', label: 'Melee' }, { id: 'distance', label: 'Distance' }, { id: 'healing', label: 'Healing' }, { id: 'tank', label: 'Tank' }],
  limitations: ['Characteristic points, runes, sublimations and passives are not included, so real values are higher.', 'Spells are not calculated. The class does not change the numbers, only which style suits it.', 'The random elements of an item are assumed to be the ones you want. This takes rerolls in the game.', 'The target has no resistance.'],
  fits: (ctx, s, item) => Number(item.data?.level ?? 0) <= level(ctx) && !(s.id === 'offhand' && ctx.equipped.weapon?.kind === 'weapon-two-handed') && !(item.kind === 'weapon-two-handed' && ctx.equipped.offhand),
  refusal: (ctx, _, item) => (Number(item.data?.level ?? 0) > level(ctx) ? `${item.name} needs level ${item.data!.level}.` : 'A two-handed weapon leaves no room for a second hand.'),
  base: (ctx) => ({ hp: 10 * level(ctx), ap: 6, mp: 3, wp: 6, crit: 3 }),
  derive(t, ctx) {
    const n = (k: string) => t[k] ?? 0, elements = Number(ctx.config.inputs.elements), style = STYLE[String(ctx.config.inputs.style)] ?? STYLE.melee!
    const mastery = n('mastery_all') + ['one', 'two', 'three'].reduce((a, k, i) => a + (i + 1 >= elements ? n(`mastery_${k}`) : 0), 0), m = mastery + style.stats.reduce((a, k) => a + n(k), 0), crit = Math.max(-10, Math.min(100, n('crit'))), c = Math.max(0, crit) / 100
    // Resistance to N random elements is spread evenly over the four.
    const spread = n('res_all') + (n('res_one') + 2 * n('res_two') + 3 * n('res_three')) / 4, res = Object.fromEntries(['fire', 'water', 'earth', 'air'].map((e) => [`res_${e}`, n(`res_${e}`) + spread])), resistance = Object.values(res).reduce((a, b) => a + b, 0) / 4
    return { ...res, crit, mastery, resistance, power: 100 * ((1 - c) * (1 + m / 100) + c * 1.25 * (1 + (m + n('crit_mastery')) / 100)), ehp: n('hp') / Math.max(0.1, 0.8 ** (resistance / 100)) }
  },
})
