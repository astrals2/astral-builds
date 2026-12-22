import type { GameDataset, GameItem } from '../../../src/core/types'
import { getText } from '../http'
import { clean, commit, raw, slugify, today, uniqueIds } from '../util'

const REPO = 'seigler/bl2skills.com', url = `https://github.com/${REPO}`, PAGES = ['assassin', 'commando', 'gunzerker', 'mechromancer', 'psycho', 'siren']
const TREES: Record<string, string[]> = { assassin: ['Sniping', 'Cunning', 'Bloodshed'], commando: ['Guerrilla', 'Gunpowder', 'Survival'], gunzerker: ['Gun Lust', 'Rampage', 'Brawn'], mechromancer: ['Best Friends Forever', 'Little Big Trouble', 'Ordered Chaos'], psycho: ['Bloodlust', 'Mania', 'Hellborn'], siren: ['Motion', 'Harmony', 'Cataclysm'] }
/** Words after a number, and the stat they stand for. The longest match wins. */
const STATS: [RegExp, string[]][] = [
  [/^gun damage, accuracy, critical hit damage, fire rate, magazine size, reload speed, and maximum health/, ['gun', 'accuracy', 'critical', 'fire_rate', 'magazine', 'reload', 'health']], [/^gun, melee, and grenade damage/, ['gun', 'melee', 'grenade']], [/^damage and reload speed/, ['gun', 'reload']], [/^grenade and rocket launcher damage/, ['grenade']], [/^melee damage and maximum health/, ['melee', 'health']], [/^weapon and melee damage/, ['gun', 'melee']],
  [/^(?:gun|weapon|assault rifle|shotgun) damage/, ['gun']], [/^(?:increased )?gun damage/, ['gun']], [/^damage with (?:guns|sniper rifles|two)/, ['gun']], [/^critical hit damage/, ['critical']], [/^melee damage/, ['melee']], [/^grenade damage/, ['grenade']], [/^explosive damage/, ['explosive']], [/^burn damage/, ['burn']], [/^fire rate/, ['fire_rate']], [/^(?:increase )?reload speed/, ['reload']], [/^magazine (?:size|capacity)/, ['magazine']], [/^(?:weapon )?accuracy/, ['accuracy']], [/^max(?:imum)? health/, ['health']], [/^movement speed/, ['movement']], [/^shield capacity/, ['shield']], [/^shield recharge rate/, ['shield_rate']], [/^shield recharge delay/, ['shield_delay']], [/^damage reduction/, ['reduction']], [/^elemental effect chance/, ['effect_chance']], [/^(?:action skill|gunzerking) cooldown rate/, ['cooldown']],
]
const CONDITION: [RegExp, string][] = [[/fight for your life/i, 'last'], [/killing an enemy|kill skill/i, 'kill'], [/shields? (?:is|are|or magazine is) (?:depleted|down|empty)|when shields? /i, 'shield-down'], [/how low your health/i, 'low-health'], [/while (?:decepti0n is active|gunzerking|turret is deployed|you have an enemy phaselocked)|when gunzerking|phaselocked|during buzz axe|while deathtrap/i, 'action'], [/when on fire/i, 'fire'], [/taking damage|after getting hit|marked targets|first shot|last bullet|next shot|stack|aim|behind|in the back|cooling down|low health/i, 'other']]

/** Skills whose sentence says something the patterns above cannot tell. Each entry: stat, which number of the text, condition, factor for stacks. */
type Fix = [stat: string, index: number, when?: string, factor?: number]
const READ: Record<string, Fix[]> = {
  'assassin-rising-sh0t': [['gun', 0, 'kill', 5], ['melee', 1, 'kill', 5]], 'assassin-ambush': [['gun', 0, 'other'], ['melee', 0, 'other']], 'assassin-0ne-sh0t-0ne-kill': [['gun', 0, 'other']], 'assassin-death-mark': [['gun', 0, 'other'], ['melee', 0, 'other']], 'assassin-backstab': [['melee', 0, 'other']], 'assassin-c0unter-strike': [],
  'commando-preparation': [['shield', 0]], 'commando-do-or-die': [['grenade', 0]], 'commando-duty-calls': [['gun', 0, 'other'], ['fire_rate', 1, 'other']],
  'gunzerker-locked-and-loaded': [['fire_rate', 0, 'kill']], 'gunzerker-divergent-likeness': [['gun', 0, 'action']], 'gunzerker-keep-it-piping-hot': [['gun', 0, 'other'], ['melee', 1, 'other'], ['grenade', 2, 'other']],
  'mechromancer-fancy-mathematics': [['shield_delay', 0, 'low-health'], ['shield_rate', 1, 'low-health']], 'mechromancer-the-better-half': [['fire_rate', 0, 'other']], 'mechromancer-potent-as-a-pony': [['health', 0]], 'mechromancer-made-of-sterner-stuff': [['reduction', 0]], 'mechromancer-20-cooler': [['cooldown', 0]], 'mechromancer-myelin': [['shield', 1]], 'mechromancer-strength-of-five-gorillas': [['melee', 0]], 'mechromancer-smaller-lighter-faster': [['reload', 0], ['magazine', 1]],
  'psycho-empty-the-rage': [['melee', 0], ['melee', 1, 'shield-down']], 'psycho-salt-the-wound': [['melee', 0, 'shield-down', 20]], 'psycho-pain-is-power': [['gun', 0], ['melee', 0], ['critical', 2]], 'psycho-release-the-beast': [['melee', 0, 'action'], ['reduction', 1, 'action']], 'psycho-strip-the-flesh': [['explosive', 0]], 'psycho-burn-baby-burn': [['burn', 0]], 'psycho-elemental-elation': [['magazine', 0, 'fire', 20]],
  'siren-fleet': [['movement', 0, 'shield-down']], 'siren-kinetic-reflection': [['reduction', 0, 'kill']], 'siren-inertia': [['reload', 1, 'kill']], 'siren-quicken': [['cooldown', 0]], 'siren-reaper': [['gun', 0, 'other']],
}
/** Skill texts for the game without the community patch. A number counts once per rank, as the source does. */
export async function borderlands2(): Promise<GameDataset> {
  const [pages, head] = await Promise.all([Promise.all(PAGES.map((p) => getText(raw(REPO, 'HEAD', `${p}.html`)))), commit(REPO, 'HEAD')]), base = { sourceUrl: url, tags: [] as string[] }, items: GameItem[] = []
  for (const [n, page] of pages.entries()) {
    const id = PAGES[n]!, hero = clean(/<h2>(.*?)<\/h2>/.exec(page)![1], 40)
    items.push({ ...base, id, kind: 'character', name: hero, type: id[0]!.toUpperCase() + id.slice(1), stats: {}, effects: TREES[id]!.map((t) => `Skill tree: ${t}`), data: {} })
    let tree = -1, tier = 0
    for (const m of page.matchAll(/class="treewrapper|class="tier" data-level="(\d+)"|data-max="(\d+)"[\s\S]*?class="description"><h2>(.*?)<\/h2>([\s\S]*?)<\/div>/g)) {
      if (m[0].startsWith('class="tree')) { tree++; continue }
      if (m[1] != null) { tier = Number(m[1]); continue }
      const max = Number(m[2]), marked = m[4]!.replace(/<em data-base="([^"]*)"[^>]*><\/em>/g, '{$1}'), text = clean(marked.replace(/&amp;/g, '&'), 900), stats: Record<string, number> = {}, parts: { stat: string; value: number; when?: string; weapon?: string; per?: string }[] = []
      for (const sentence of text.split(/(?<=\.)\s+(?=[A-Z])/)) {
        const whole = /kill skill/i.test(text) ? `Kill Skill ${sentence}` : sentence, when = CONDITION.find(([r]) => r.test(whole))?.[1], weapon = /(pistol|sniper rifle|assault rifle|shotgun)/i.exec(sentence)?.[1]!.toLowerCase().replace(' ', '-'), per = /per bloodlust stack/i.test(sentence) ? 'bloodlust' : undefined
        for (const x of sentence.matchAll(/\{([+-]?[\d.]+)\}%?\s*(?:per level )?([^{]*)/g)) {
          const label = x[2]!.toLowerCase().trim(), found = STATS.find(([r]) => r.test(label))
          if (found && /^[+-]/.test(x[1]!)) for (const stat of found[1]) { const value = Math.round(Number(x[1]) * max * 1000) / 1000; parts.push({ stat, value, ...(when && { when: per && when === 'other' ? 'kill' : when }), ...(weapon && { weapon }), ...(per && { per }) }); if (!when && !per) stats[stat] = (stats[stat] ?? 0) + value }
        }
      }
      const fix = READ[`${id}-${slugify(m[3]!)}`]
      if (fix) {
        const values = [...text.matchAll(/\{([+-]?[\d.]+)\}/g)].map((x) => Number(x[1]))
        parts.length = 0; for (const k in stats) delete stats[k]
        for (const [stat, index, when, factor] of fix) { const value = Math.round(values[index]! * max * (factor ?? 1) * 1000) / 1000; if (!Number.isFinite(value)) throw new Error(`${m[3]}: number ${index} is missing`); parts.push({ stat, value, ...(when && { when }) }); if (!when) stats[stat] = value }
      }
      if (m[3] === 'Anarchy') parts.push({ stat: 'gun', value: Number(/gain \+([\d.]+)% bonus gun damage/.exec(text)![1]), per: 'anarchy' })
      if (m[3] === 'Salt the Wound') parts.push({ stat: 'gun', value: Number(/\{\+([\d.]+)\}% Shotgun/.exec(text)![1]) * max * 20, when: 'shield-down', weapon: 'shotgun' })
      items.push({ ...base, id: `${id}-${slugify(m[3]!)}`, kind: 'skill', name: clean(m[3]!.replace(/&amp;/g, '&'), 60), type: TREES[id]![tree]!, tags: [`Tier ${tier + 1}`, ...(/kill skill/i.test(text) ? ['Kill skill'] : [])], stats: { points: max, ...stats }, effects: [text.replace(/\{([^}]*)\}/g, '$1')], data: { classes: [id], tree, tier, cost: max, parts, unique: `${id}-${slugify(m[3]!)}` } })
    }
  }
  return { game: 'borderlands-2', version: `Skill calculator of ${head.date}`, generatedAt: new Date().toISOString(), aux: {}, items: uniqueIds(items),
    sources: [{ id: 'bl2skills', name: 'bl2skills.com by Joshua Seigler', url, type: 'public_dataset', licence: 'MIT (code and files); game data © Gearbox Software', reliability: 'medium', publishedAt: head.date, verifiedAt: today(), notes: 'Skill texts and the number each rank adds. Weapons and items are not in it.' }] }
}
