/** `npm run recipes` lists every file of src/games/recipes, so that adding a game edits no shared file. */
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'

const dir = 'src/games/recipes'
const read = (f: string) => JSON.parse(readFileSync(`${dir}/${f}`, 'utf8')) as { slug: string; held?: string }
const found = readdirSync(dir).filter((f) => f.endsWith('.json')).sort()
for (const f of found) if (read(f).slug !== f.slice(0, -5)) throw new Error(`${f}: the slug must match the file name`)
// `held` says why a working recipe is not offered yet.
const files = found.filter((f) => !read(f).held)
writeFileSync(`${dir}/index.ts`, `// Written by \`npm run recipes\`. Do not edit.\nimport type { Recipe } from '../recipe'\n${files.map((f, i) => `import r${i} from './${f}'\n`).join('')}\nexport const recipes = [${files.map((_, i) => `r${i}`).join(', ')}] as unknown as Recipe[]\n`)
console.log(`${files.length} recipes`)
