/** robots.txt, read for everyone and for the names Anthropic's agents use: this project is run by one. */
const NAMES = ['*', 'claudebot', 'claude-web', 'claude-user', 'claude-searchbot', 'anthropic-ai', 'build-platform-ingest']

export function allows(robots: string, path: string): boolean {
  const groups = new Map<string, [boolean, string][]>()
  let names: string[] = [], open = false
  for (const line of robots.split(/\r?\n/)) {
    const m = /^\s*(user-agent|allow|disallow)\s*:\s*([^#]*)/i.exec(line)
    if (!m) continue
    const value = m[2]!.trim()
    if (m[1]!.toLowerCase() === 'user-agent') { if (!open) names = []; names.push(value.toLowerCase()); open = true; continue }
    open = false
    for (const n of names) groups.set(n, [...(groups.get(n) ?? []), ...(value ? [[m[1]!.toLowerCase() === 'allow', value] as [boolean, string]] : [])])
  }
  const matches = (rule: string) => new RegExp('^' + rule.replace(/[.+?^{}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\$(?!$)/g, '\\$')).test(path)
  // The longest rule wins, and Allow wins a tie. Every group that concerns us has to agree.
  return NAMES.every((n) => (groups.get(n) ?? []).filter(([, rule]) => matches(rule)).sort((a, b) => b[1].length - a[1].length || Number(b[0]) - Number(a[0]))[0]?.[0] ?? true)
}

const cache = new Map<string, Promise<string>>()
/** Fails when the site refuses, and when its rules cannot be read. */
export async function assertRobots(address: string) {
  const url = new URL(address)
  if (/^(raw\.githubusercontent|api\.github)\.com$/.test(url.hostname)) return
  if (!cache.has(url.origin)) cache.set(url.origin, fetch(`${url.origin}/robots.txt`, { headers: { 'user-agent': 'build-platform-ingest/0.1' }, signal: AbortSignal.timeout(30_000) }).then(async (r) => {
    if (r.status === 404 || r.status === 410) return ''
    if (!r.ok) throw new Error(`${url.hostname}: robots.txt answered ${r.status}`)
    return r.text()
  }))
  if (!allows(await cache.get(url.origin)!, url.pathname + url.search)) throw new Error(`${url.hostname}: robots.txt refuses ${url.pathname}`)
}
