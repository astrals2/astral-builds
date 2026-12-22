// Class and slot glyphs from Diablo4Companion (MIT). Aspects and skills have no per-item art there, so they get the generic glyph.
import { json, path, type Item, type Source } from '../lib'

const REPO = 'josdemmers/Diablo4Companion', SHA = '281f86245afef9338f064b62c86b0a46edaf787d'
const raw = (file: string) => `https://raw.githubusercontent.com/${REPO}/${SHA}/${path(file)}`
const GLYPH: Record<string, string> = {
  'class-rogue': 'class_icon_rogue', boots: 'feet_icon', chest: 'torso_icon', pants: 'legs_icon', gloves: 'hands_icon', amulet: 'neck_icon',
  ring: 'ring_icon', helm: 'head_icon', weapon: 'mainhand_icon', offhand: 'offhand_icon', aspect: 'aspect_icon',
}

export default (async () => {
  const { tree } = (await json(`https://api.github.com/repos/${REPO}/git/trees/${SHA}?recursive=1`)) as { tree: { path: string }[] }
  const files = new Map(tree.map((t) => t.path).filter((f) => /\.png$/i.test(f)).map((f) => [f.split('/').pop()!.replace(/\.png$/i, ''), f]))
  const url = (glyph: string) => { const f = files.get(glyph); return f && raw(f) }
  return (item: Item) => { const glyph = GLYPH[item.kind === 'class' ? item.id : item.kind]; return glyph ? url(glyph) : undefined }
}) satisfies Source
