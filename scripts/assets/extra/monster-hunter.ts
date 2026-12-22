/** Monster Hunter type icons from the Fandom wiki's own file list: one picture per weapon type, armour slot or charm, never per item. */
import { key, type Item, type Source } from '../lib'

type Any = any // eslint-disable-line @typescript-eslint/no-explicit-any
const agent = { 'user-agent': 'AstralBuilds-assets/1.0 (non-commercial fan site)' }
const pause = (ms: number) => new Promise((r) => setTimeout(r, ms))

/** Colour variants of one icon, in the order preferred when a type has several. */
const COLOURS = ['White', 'Brown', 'Grey', 'Blue', 'Green', 'Orange', 'Red', 'Yellow', 'Purple', 'Pink', 'Light_Blue', 'Light_Brown', 'Light_Green', 'Dark_Blue', 'Dark_Green', 'Dark_Purple', 'Dark_Red', 'Deep_Teal', 'Gold', 'Teal', 'Light_Yellow', 'Magenta']

/** Every file under a name prefix, keyed by its name without the extension (wiki names use underscores). */
const filesUnder = async (prefix: string): Promise<Map<string, string>> => {
  const files = new Map<string, string>()
  const base = prefix.replace(/ /g, '_')
  const q = new URLSearchParams({ action: 'query', format: 'json', formatversion: '2', list: 'allimages', aiprefix: prefix, ailimit: '500', aiprop: 'url' })
  const r = await fetch(`https://monsterhunter.fandom.com/api.php?${q}`, { headers: agent, signal: AbortSignal.timeout(30_000) })
  if (!r.ok) throw new Error(`${r.status} allimages ${prefix}`)
  const { query } = (await r.json()) as Any
  for (const f of query.allimages as { name: string; url: string }[]) {
    const stem = f.name.replace(/\.(png|svg|jpe?g|gif|webp)$/i, '')
    if (stem === base || (stem.startsWith(`${base}_`) && COLOURS.includes(stem.slice(base.length + 1)))) files.set(stem, f.url)
  }
  await pause(400)
  return files
}

/** The plain-colour icon for one type: the first colour in COLOURS that the wiki has, else the first one listed. */
const pick = (files: Map<string, string>, base: string): string | undefined => {
  const stem = base.replace(/ /g, '_')
  for (const c of COLOURS) { const u = files.get(`${stem}_${c}`); if (u) return u }
  return files.get(stem) ?? [...files.values()][0]
}

/** Canonical weapon types, keyed by their normalised name. Wilds writes "Sword Shield". */
const typeOf = (i: Item): string | undefined => WEAPONS[key(String((i as Any).type ?? ''))]
const WEAPONS: Record<string, string> = {
  greatsword: 'Great Sword', longsword: 'Long Sword', swordandshield: 'Sword and Shield', swordshield: 'Sword and Shield', dualblades: 'Dual Blades', hammer: 'Hammer', huntinghorn: 'Hunting Horn',
  lance: 'Lance', gunlance: 'Gunlance', switchaxe: 'Switch Axe', chargeblade: 'Charge Blade', insectglaive: 'Insect Glaive', lightbowgun: 'Light Bowgun', heavybowgun: 'Heavy Bowgun', bow: 'Bow',
}

type Options = {
  /** The prefix of a weapon-type icon set, e.g. `5thGen Item Icon-` (the type name is appended). */
  weapon: string
  /** Text after the type name, e.g. " Icon" for the plain set. */
  suffix?: string
  /** Armour slot kind (head, gloves, ...) to the icon base name. Missing slots get no picture. */
  armour?: Record<string, string>
  /** The base name of the charm icon, when the game has one. */
  charm?: string
}

/** Returns a Source that asks the wiki for each base name once, then answers each item from its type, slot or charm. */
export const monsterHunter = ({ weapon, suffix = '', armour = {}, charm }: Options): Source => async (items: Item[]) => {
  const bases = new Map<string, string>()
  for (const i of items) {
    if (i.kind === 'weapon') { const t = typeOf(i); if (t) bases.set(`w:${t}`, `${weapon}${t}${suffix}`) }
    else if (armour[i.kind]!) bases.set(`a:${i.kind}`, armour[i.kind]!)
    else if (i.kind === 'charm' && charm) bases.set('c', charm)
  }
  const urls = new Map<string, string | undefined>()
  for (const [slot, base] of bases) urls.set(slot, pick(await filesUnder(base), base))
  return (item: Item) => {
    if (item.kind === 'weapon') { const t = typeOf(item); return t ? urls.get(`w:${t}`) : undefined }
    if (item.kind === 'charm') return urls.get('c')
    return urls.get(`a:${item.kind}`)
  }
}
