/** Fills picture gaps only: `npx tsx scripts/assets/extra.ts <slug>...` runs scripts/assets/extra/<slug>.ts over the items that have none. */
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import type { Item, Source } from './lib'

const real = async (url: string) => {
  if (url.startsWith('https://static.wikia.nocookie.net/')) return true
  try { const r = await fetch(url, { method: 'HEAD', redirect: 'manual', signal: AbortSignal.timeout(20_000) }); return r.status === 200 && (r.headers.get('content-type') ?? '').startsWith('image/') } catch { return false }
}
for (const slug of process.argv.slice(2)) {
  if (!/^[a-z0-9-]+$/.test(slug)) throw new Error(`Not a game: ${slug}`)
  const source = ((await import(`./extra/${slug}`)) as { default: Source }).default
  const file = `data/assets/${slug}.json`
  const have = existsSync(file) ? (JSON.parse(readFileSync(file, 'utf8')) as Record<string, string>) : {}
  const items = (JSON.parse(readFileSync(`data/games/${slug}.json`, 'utf8')) as { items: Item[] }).items.filter((i) => !have[i.id])
  const look = await source(items)
  const found = items.flatMap((i) => { const u = look(i); return u?.startsWith('https://') ? [[i.id, u] as const] : [] })
  const urls = [...new Set(found.map(([, u]) => u))], alive = new Set<string>()
  for (let n = 0; n < urls.length; n += 24) await Promise.all(urls.slice(n, n + 24).map(async (u) => { if (await real(u)) alive.add(u) }))
  const added = found.filter(([, u]) => alive.has(u))
  if (added.length) writeFileSync(file, JSON.stringify({ ...have, ...Object.fromEntries(added) }, null, 1) + '\n')
  console.log(`${slug}: +${added.length} of ${items.length} missing (${found.length - added.length} did not answer). Hosts: ${[...new Set(added.map(([, u]) => new URL(u).host))].join(' ')}`)
}
