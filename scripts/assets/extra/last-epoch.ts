// Skill sprites from LastEpochPlanner (MIT), matched by name. Gear has no per-item art there, so each slot gets its generic slot glyph.
import { json, key, path, type Item, type Source } from '../lib'

const REPO = 'Musholic/LastEpochPlanner', SHA = '8ca3d359c0b0555e83b41687f7f7d955f746d83c'
const raw = (file: string) => `https://raw.githubusercontent.com/${REPO}/${SHA}/${path(file)}`
const SLOT: Record<string, string> = {
  head: 'src/Assets/icon_helmet.png', body: 'src/Assets/icon_body_armour.png', belt: 'src/Assets/icon_belt.png', boots: 'src/Assets/icon_boots.png',
  gloves: 'src/Assets/icon_gloves.png', amulet: 'src/Assets/icon_amulet.png', ring: 'src/Assets/icon_ring_left.png', weapon: 'src/Assets/icon_weapon.png', offhand: 'src/Assets/icon_shield.png',
}

export default (async () => {
  const { tree } = (await json(`https://api.github.com/repos/${REPO}/git/trees/${SHA}?recursive=1`)) as { tree: { path: string }[] }
  const sprites = new Map(tree.map((t) => t.path).filter((f) => f.startsWith('src/TreeData/sprites/') && /\.png$/i.test(f)).map((f) => [key(f.split('/').pop()!.replace(/\.png$/i, '')), raw(f)]))
  return (item: Item) => (item.kind === 'skill' ? sprites.get(key(item.name)) : SLOT[item.kind] ? raw(SLOT[item.kind]!) : undefined)
}) satisfies Source
