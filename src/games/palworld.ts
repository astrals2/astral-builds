import { numbered, statGame, type StatDef } from './shared/stat-game'

const stat = (id: string, label: string, group: StatDef['group'], objective = true): StatDef => ({ id, label, group, digits: 0, ...(!objective && { objective: false }) })
const WORK: [string, string][] = [['handiwork', 'Handiwork'], ['gathering', 'Gathering'], ['logging', 'Logging'], ['transport', 'Transport'], ['planting', 'Planting'], ['medicine', 'Medicine'], ['mining', 'Mining'], ['watering', 'Watering'], ['kindling', 'Kindling'], ['farming', 'Farming'], ['cooling', 'Cooling'], ['generating', 'Generating']]

export const palworld = statGame({
  slug: 'palworld', adapterVersion: '1.0.0', sourceUrl: 'https://palsphere.app',
  slots: numbered('pal', 'Pal', 5, ['pal'], 'Team'), kinds: { pal: 'Pals' },
  categories: [{ id: 'combat', label: 'Combat' }, { id: 'base', label: 'Base work' }, { id: 'travel', label: 'Travel' }],
  limitations: ['Values are the base statistics of each species. Levels, talents, condensation, passives and active skills are left out.', 'Team totals are sums. In the game Pals fight and work one by one.', 'Partner skills are shown and not counted.', 'Each species is used once, although the game allows copies.'],
  stats: [stat('hp', 'HP', 'defence'), stat('attack', 'Ranged attack', 'offence'), stat('melee', 'Melee attack', 'offence'), stat('defense', 'Defense', 'defence'), stat('run_speed', 'Run speed', 'utility'), stat('ride_speed', 'Mounted sprint speed', 'utility'), ...WORK.map(([id, label]) => stat(id, label, 'utility'))],
})
