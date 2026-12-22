/** `npx tsx scripts/expansion/try.ts <slug>`: does this recipe work, and what would it choose? Writes nothing the site uses. */
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import type { Recipe } from '../../src/games/recipe'
import { download } from './download'
import { tryRecipe } from './review'

const slug = process.argv[2] ?? ''
if (!/^[a-z0-9-]+$/.test(slug)) throw new Error('Give the slug of a recipe')
mkdirSync('.cache/research', { recursive: true })
const text = async (url: string) => {
  const file = `.cache/research/${createHash('sha256').update(url).digest('hex')}`
  if (!existsSync(file)) { writeFileSync(file, await download(url)); await new Promise((r) => setTimeout(r, 500)) }
  return readFileSync(file, 'utf8')
}
try { console.log(await tryRecipe(JSON.parse(readFileSync(`src/games/recipes/${slug}.json`, 'utf8')) as Recipe, text)) }
catch (e) { console.error(`FAILED ${(e as Error).message}`); process.exitCode = 1 }
