import type { GameBuilds, Quick } from '.'
import { climb } from '../climb'

type Goal = 'damage' | 'status' | 'repair' | 'shield' | 'support'
/** What each skill is for. Our reading of the descriptions in the source. */
const USE: Record<string, Goal> = Object.fromEntries((Object.entries({
  damage: 'drone-striker-drone drone-bombardier firefly-burster firefly-demolisher hive-stinger seeker-mine-explosive-mine seeker-mine-cluster chem-launcher-oxidizer sticky-bomb-explosive trap-shrapnel turret-assault turret-sniper turret-artillery',
  status: 'chem-launcher-firestarter chem-launcher-riot-foam firefly-blinder seeker-mine-airburst sticky-bomb-burn sticky-bomb-emp trap-shock turret-incinerator pulse-banshee pulse-jammer',
  repair: 'chem-launcher-reinforcer drone-fixer hive-restorer seeker-mine-mender trap-repair', shield: 'ballistic-shield-bulwark ballistic-shield-crusader ballistic-shield-reflector ballistic-shield-striker-shield',
  support: 'decoy drone-defender hive-booster hive-reviver hive-artificer pulse-scanner pulse-remote pulse-achilles',
}) as [Goal, string][]).flatMap(([g, ids]) => ids.split(' ').map((id) => [id, g])))
const PARTNER: Record<Goal, string[]> = { damage: ['turret-assault', 'drone-striker-drone'], status: ['trap-shock', 'sticky-bomb-burn'], repair: ['drone-fixer', 'hive-restorer'], shield: ['hive-restorer', 'drone-fixer'], support: ['drone-fixer', 'hive-restorer'] }
const tier = [{ metric: 'skill_tier', min: 6 }]
const MAIN: Record<Goal, [string, string, Quick['category'], NonNullable<Quick['limits']>, string]> = {
  damage: ['skill damage', 'skill_power', 'skill', tier, 'Your skills do most of the damage.'], status: ['status effects', 'status_effects', 'skill', tier, 'You control enemies with burning, shock and similar effects.'], repair: ['repair', 'repair_power', 'skill', tier, 'You keep the team alive.'],
  shield: ['armour', 'armor_regen', 'tank', [{ metric: 'armor', min: 1_020_000 }], 'You draw the fire of enemies.'], support: ['short cooldowns', 'skill_haste', 'skill', tier, 'You want this skill ready as often as possible.'],
}
const WEAPON: [string, string, string, Quick['category'], Pick<Quick, 'limits' | 'inputs'>, string][] = [
  ['Critical hits', 'the most damage with some shots to the head', 'weapon_power', 'weapon', {}, 'You use an automatic weapon.'],
  ['Headshots', 'the most damage when every shot hits the head', 'weapon_power', 'weapon', { inputs: { headshots: 100 } }, 'You use a rifle or a marksman rifle and hit the head.'],
  ['Body shots', 'the most damage without shots to the head', 'weapon_power', 'weapon', { inputs: { headshots: 0 } }, 'You use a shotgun or fire from the hip.'],
  ['Weapon damage with three armour cores', 'the most damage with half of the core attributes on armour', 'weapon_power', 'weapon', { limits: [{ metric: 'armor', min: 510_000 }] }, 'You die too often with only weapon damage.'],
  ['Weapon damage with three skill tiers', 'the most weapon damage with three skill tiers', 'weapon_power', 'weapon', { limits: [{ metric: 'skill_tier', min: 3 }] }, 'You use weapons and skills together.'],
  ['Weapon handling', 'the most weapon handling with six weapon damage cores', 'handling', 'weapon', { limits: [{ metric: 'weapon_damage', min: 90 }] }, 'Your weapon is hard to control.'],
  ['Armour regeneration', 'the most armour regeneration with six armour cores', 'armor_regen', 'tank', { limits: [{ metric: 'armor', min: 1_020_000 }] }, 'You take fire for a long time.'],
  ['Health', 'the most health with six armour cores', 'health', 'tank', { limits: [{ metric: 'armor', min: 1_020_000 }] }, 'You want the largest pool of armour and health.'],
  ['Hazard protection', 'the most hazard protection with six armour cores', 'hazard_protection', 'tank', { limits: [{ metric: 'armor', min: 1_020_000 }] }, 'Enemies burn, shock or blind you.'],
  ['Explosive resistance', 'the most explosive resistance with six armour cores', 'explosive_resistance', 'tank', { limits: [{ metric: 'armor', min: 1_020_000 }] }, 'Grenades and mines kill you.'],
  ['Protection from elites', 'the most protection from elites with six armour cores', 'elite_protection', 'tank', { limits: [{ metric: 'armor', min: 1_020_000 }] }, 'You play missions with many elite enemies.'],
]
const avoid = 'Wearing pieces only for these numbers: brand and gear set bonuses are not counted here.', adapt = 'Look for brand pieces that already carry these attributes, then change the last one at the recalibration station.'

export const division2: GameBuilds = {
  specs(d) {
    const byId = new Map(d.items.map((i) => [i.id, i]))
    const skills = d.items.filter((i) => i.kind === 'skill').flatMap((s): Quick[] => {
      const goal = USE[s.id]
      if (!goal) throw new Error(`No use given for ${s.id}`)
      const partner = PARTNER[goal].find((p) => byId.get(p)!.data!.skill !== s.data!.skill)!, equip = { 'skill-1': s.id, 'skill-2': partner }, [name, objective, category, limits, when] = MAIN[goal], second = goal === 'shield' ? { title: `${s.name}: weapon damage`, objective: 'weapon_power', category: 'weapon', limits: undefined, what: 'weapon damage', when: 'You shoot from behind the shield.' } : goal === 'support' ? { title: `${s.name}: weapon damage`, objective: 'weapon_power', category: 'weapon', limits: undefined, what: 'weapon damage', when: 'The skill only supports your weapon.' } : { title: `${s.name}: short cooldowns`, objective: 'skill_haste', category: 'skill', limits: tier, what: 'skill haste', when: 'You want this skill ready as often as possible.' }
      return [{ title: `${s.name}: ${name}`, category, objective, equip, limits, summary: `Attributes, mods and talents for the most ${goal === 'support' ? 'skill haste' : goal === 'shield' ? 'armour and armour regeneration' : name} with ${s.name}.`, when, avoid, adapt }, { title: second.title, category: second.category, objective: second.objective, equip, ...(second.limits && { limits: second.limits }), summary: `Attributes, mods and talents for the most ${second.what} with ${s.name}.`, when: second.when, avoid, adapt }]
    })
    return [...WEAPON.map(([title, what, objective, category, extra, when]): Quick => ({ title, category, objective, equip: { 'skill-1': category === 'tank' ? 'ballistic-shield-bulwark' : 'pulse-achilles', 'skill-2': 'hive-restorer' }, ...extra, summary: `Attributes, mods and talents for ${what}.`, when, avoid, adapt })), ...skills]
  },
  plan: { search: climb({ sets: 0, top: 12, evaluations: 12_000 }), stages: (w) => { const slots = w.adapter.slots.map((s) => s.id), tank = w.spec.category === 'tank'; return (tank ? ['health', 'armor_regen', 'armor_on_kill', 'weapon_power', 'skill_haste', 'repair_power', 'skill_duration'] : w.spec.category === 'weapon' ? ['weapon_power', 'armor_regen', 'skill_haste', 'repair_power', 'skill_duration'] : ['skill_power', 'repair_power', 'skill_haste', 'skill_duration', 'weapon_power', 'armor']).map((objective) => ({ objective, slots, why: `Raises ${objective.replace(/_/g, ' ').replace('armor', 'armour')}` })) }, steps: ['The skill choice beside the main skill is ours.'] },
}
