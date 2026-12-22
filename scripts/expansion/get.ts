/** Download for research: `npx tsx scripts/expansion/get.ts <https url> <name>`. */
import { mkdirSync, writeFileSync } from 'node:fs'
import { basename } from 'node:path'
import { download } from './download'

const [address = '', name = ''] = process.argv.slice(2)
const body = await download(address)
mkdirSync('.cache/research', { recursive: true })
const file = `.cache/research/${basename(name || new URL(address).pathname) || 'download'}`
writeFileSync(file, body)
console.log(`${file} ${body.length} bytes`)
