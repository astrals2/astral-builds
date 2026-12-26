/** Writes the index of the catalogue, so a server does not have to work it out when it starts. Runs before every build. */
import { mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { fileSource } from '../src/modules/catalogue'

const out = 'data/generated'
rmSync(out, { recursive: true, force: true })
const source = fileSource(), index = source.index(), names = source.names()
mkdirSync(out, { recursive: true })
writeFileSync(`${out}/index.json`, JSON.stringify(index))
writeFileSync(`${out}/names.json`, JSON.stringify(names))
console.log(`catalogue: ${Object.keys(index.games).length} games, ${Object.values(index.games).reduce((n, g) => n + g.builds.length, 0)} builds`)
