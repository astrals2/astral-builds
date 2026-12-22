/** One read-only request for research. Any public https host, as long as its robots.txt allows it. */
import { assertRobots } from '../ingest/robots'

export async function download(address: string): Promise<Buffer> {
  const url = new URL(address)
  if (url.protocol !== 'https:' || url.username || /(^|\.)wiki\.gg$|^localhost$|^[\d.]+$|^\[/.test(url.hostname)) throw new Error(`Refused: ${url.hostname}`)
  await assertRobots(url.href)
  const r = await fetch(url, { headers: { 'user-agent': 'build-platform-ingest/0.1' }, signal: AbortSignal.timeout(60_000) })
  if (!r.ok) throw new Error(`${r.status} ${url}`)
  const body = Buffer.from(await r.arrayBuffer())
  if (body.length > 60_000_000) throw new Error('File is too large')
  return body
}
