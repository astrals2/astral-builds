/** Read-only download for research: `npx tsx scripts/expansion/get.ts <https url> <name>`. */
import { mkdirSync, writeFileSync } from 'node:fs'
import { basename } from 'node:path'
import { assertRobots } from '../ingest/robots'

const [address = '', name = ''] = process.argv.slice(2)
const url = new URL(address)
if (url.protocol !== 'https:' || url.username || /(^|\.)wiki\.gg$|^localhost$|^[\d.]+$|^\[/.test(url.hostname)) throw new Error(`Refused: ${url.hostname}`)
await assertRobots(url.href)
const r = await fetch(url, { headers: { 'user-agent': 'build-platform-ingest/0.1' }, signal: AbortSignal.timeout(60_000) })
if (!r.ok) throw new Error(`${r.status} ${url}`)
const body = Buffer.from(await r.arrayBuffer())
if (body.length > 60_000_000) throw new Error('File is too large')
mkdirSync('.cache/research', { recursive: true })
const file = `.cache/research/${basename(name || url.pathname) || 'download'}`
writeFileSync(file, body)
console.log(`${file} ${body.length} bytes`)
