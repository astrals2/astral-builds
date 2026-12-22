// Class portraits and armour slot glyphs from LOTFCalc (MIT).
import { json, key, path, type Item, type Source } from '../lib'

const REPO = 'Slushie7/LOTFCalc', SHA = '0795ac816284a96a1bb3ee9b18b4d732cb48c3ef'
const raw = (file: string) => `https://raw.githubusercontent.com/${REPO}/${SHA}/${path(file)}`
const SLOT: Record<string, string> = { head: 'Head', torso: 'Torso', arms: 'Arms', legs: 'Legs' }

export default (async () => {
  const { tree } = (await json(`https://api.github.com/repos/${REPO}/git/trees/${SHA}?recursive=1`)) as { tree: { path: string }[] }
  const classes = new Map(tree.map((t) => t.path).filter((f) => f.startsWith('img/Classes/') && /\.webp$/i.test(f)).map((f) => [key(f.split('/').pop()!.replace(/\.webp$/i, '')), raw(f)]))
  const slots = new Map(Object.entries(SLOT).map(([k, file]) => [k, raw(`img/ArmorSlots/${file}.webp`)]))
  return (item: Item) => (item.kind === 'class' ? classes.get(key(item.name)) : slots.get(item.kind))
}) satisfies Source
