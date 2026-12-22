import { createHash } from 'node:crypto'
import { mkdir, readFile, stat, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { reserve, retryable } from './pipeline'

/** Only these hosts may ever be contacted. Redirects are re-checked, so a source cannot steer us inward (SSRF). */
export const ALLOWED_HOSTS = new Set([
  'wilds.mhdb.io', 'raw.githubusercontent.com', 'api.github.com', 'www.bungie.net',
  'ddragon.leagueoflegends.com', 'db.ygoprodeck.com', 'fireemblemwiki.org', 'prts.wiki', 'aqwwiki.wikidot.com', 'demonssouls.wikidot.com', 'demonssouls.wdfiles.com', 'grayravens.com', 'assassinscreedwiki.accesstheanimus.com', 'unilord.miraheze.org', 'dragon-quest.org', 'api.sorcerytcg.com',
])
const CACHE = process.env.INGEST_CACHE ?? join(process.cwd(), '.cache', 'ingest')
const MAX_BYTES = 260 * 1024 * 1024
const DAY = 86_400_000
const lastHit = new Map<string, number>()

export function assertAllowed(raw: string): URL {
  const url = new URL(raw)
  if (url.protocol !== 'https:' || url.port || url.username || !ALLOWED_HOSTS.has(url.hostname))
    throw new Error(`Refusing to fetch ${url.origin}: host is not on the ingestion allowlist`)
  return url
}

/** `disabled` is what automatic sessions set so that nothing can publish. Public files are then read anonymously. */
export const githubAuth = (url: URL, token: string | undefined): Record<string, string> =>
  url.hostname === 'api.github.com' && token && token !== 'disabled' ? { authorization: `Bearer ${token}` } : {}

async function request(raw: string): Promise<Buffer> {
  let url = assertAllowed(raw)
  for (let hop = 0; hop < 4; hop++) {
    const wait = reserve(lastHit, url.hostname)
    if (wait > 0) await new Promise((r) => setTimeout(r, wait))
    const res = await fetch(url, {
      redirect: 'manual', signal: AbortSignal.timeout(90_000),
      // The workflow's own token raises GitHub's hourly limit. No other host ever sees it.
      headers: { 'user-agent': 'build-platform-ingest/0.1', ...githubAuth(url, process.env.GITHUB_TOKEN) },
    })
    const location = res.headers.get('location')
    if (res.status >= 300 && res.status < 400 && location) { url = assertAllowed(new URL(location, url).href); continue }
    if (!res.ok) throw Object.assign(new Error(`${res.status} from ${url.href}`), { retry: res.status === 429 || res.status >= 500 })
    const body = Buffer.from(await res.arrayBuffer())
    if (body.length > MAX_BYTES) throw new Error(`Response from ${url.href} is over the size limit`)
    return body
  }
  throw new Error(`Too many redirects from ${raw}`)
}

/** GET with a one-day disk cache, per-host spacing and bounded retries. Only a body that parses is cached. */
async function get<T>(url: string, maxAge: number, extension: string, parse: (body: Buffer) => T): Promise<T> {
  const file = join(CACHE, createHash('sha256').update(url).digest('hex') + extension)
  const cached = await stat(file).catch(() => null)
  if (cached && Date.now() - cached.mtimeMs < maxAge) return parse(await readFile(file))
  for (let attempt = 1; ; attempt++) {
    try {
      const body = await request(url)
      const parsed = parse(body)
      await mkdir(CACHE, { recursive: true })
      await writeFile(file, body)
      return parsed
    } catch (error) {
      if (!retryable(error) || attempt >= 3) throw error
      await new Promise((r) => setTimeout(r, 1000 * 2 ** attempt))
    }
  }
}

export const getJson = <T = unknown>(url: string, maxAge = DAY) => get<T>(url, maxAge, '.json', (b) => JSON.parse(b.toString('utf8')) as T)
export const getText = (url: string, maxAge = DAY) => get(url, maxAge, '.txt', (b) => b.toString('utf8'))
export const getBytes = (url: string, maxAge = DAY) => get(url, maxAge, '.bin', (b) => b)
