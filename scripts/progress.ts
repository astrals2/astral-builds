/** Writes docs/progress from the files that really exist: nothing here is typed by hand except `queue.json`. */
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { execSync } from 'node:child_process'
import type { GameDataset } from '../src/core/types'
import { catalog } from '../src/games/catalog'

const dir = 'docs/progress', read = <T>(f: string) => JSON.parse(readFileSync(f, 'utf8')) as T
const save = (name: string, value: unknown) => writeFileSync(`${dir}/${name}`, typeof value === 'string' ? value : JSON.stringify(value, null, 1) + '\n')
/** Decisions about games without builds: state and reason. */
type State = 'Pending' | 'Researching' | 'Source found' | 'Source verified' | 'Implementing' | 'Validating' | 'Completed' | 'Blocked'
const queue = read<Record<string, { state: State; reason: string }>>(`${dir}/queue.json`)
const candidates = read<{ slug: string; name: string }[]>(`${dir}/candidates.json`)
const plain = (s: string) => s.normalize('NFKD').toLowerCase().replace(/[^a-z0-9]/g, '')
/** Only games of the catalogue count: a file generated to review a held recipe is not a published game. */
const published = (folder: string) => readdirSync(folder).filter((f) => catalog.some((g) => `${g.slug}.json` === f))
const builds = Object.fromEntries(published('data/builds').map((f) => [f.slice(0, -5), read<unknown[]>(`data/builds/${f}`).length]))
const sources = published('data/games').flatMap((f) => read<GameDataset>(`data/games/${f}`).sources.map((s) => ({ game: f.slice(0, -5), ...s })))
const done = Object.entries(builds).filter(([, n]) => n > 0), total = done.reduce((n, [, b]) => n + b, 0)
const listed = new Set(catalog.flatMap((g) => [g.slug, plain(g.name)]))
const names = new Map([...candidates, ...catalog].map((g) => [g.slug, g.name]))
const slugs = [...new Set([...catalog.map((g) => g.slug), ...candidates.filter((g) => !listed.has(g.slug) && !listed.has(plain(g.name))).map((g) => g.slug), ...Object.keys(queue)])]
const waiting = slugs.filter((slug) => !builds[slug]).map((slug) => ({ slug, name: names.get(slug) ?? slug, ...(queue[slug] ?? { state: 'Pending' as State, reason: 'No source checked yet.' }) }))
const all = waiting, blocked = all.filter((g) => g.state === 'Blocked'), head = execSync('git rev-parse --short HEAD').toString().trim()

save('COMPLETED_GAMES.json', done.map(([slug, n]) => ({ slug, state: 'Completed', builds: n })))
save('RESEARCH_QUEUE.json', all.filter((g) => g.state !== 'Blocked'))
save('FAILED_TASKS.json', blocked)
save('DATA_SOURCES.json', sources)
save('RESEARCH_STATS.json', { catalogued: catalog.length, completed: done.length, builds: total, queued: all.length - blocked.length, blocked: blocked.length, lastCommit: head, updatedAt: new Date().toISOString() })
save('LICENSES.md', `# Licences of the data in use\n\nGame names and game data belong to their publishers. A repository licence covers what its author wrote.\n\n| Game | Source | Licence | Verified |\n|---|---|---|---|\n${sources.map((s) => `| ${s.game} | [${s.name.replace(/\|/g, '/')}](${s.url}) | ${s.licence.replace(/\|/g, '/')} | ${s.verifiedAt} |`).join('\n')}\n`)
save('PROGRESS.md', `# Progress\n\n- Games with builds: ${done.length}\n- Builds: ${total}\n- Games in the catalogue: ${catalog.length}\n- Waiting: ${all.length - blocked.length}\n- Blocked: ${blocked.length}\n- Last commit: ${head}\n\n## Builds per game\n\n${done.map(([s, n]) => `- ${s}: ${n}`).join('\n')}\n\n## Blocked\n\n${blocked.map((g) => `- ${g.slug}: ${g.reason}`).join('\n')}\n`)
if (!existsSync(`${dir}/RESUME.md`)) save('RESUME.md', `# Resume\n\n1. Branch \`feat/all-games\`. Never push or merge to main without the owner.\n2. Follow \`EXPANSION_TASK.md\`; \`npm run batch\` shows the open batch.\n3. Per game: failing test in tests/unit/more-games.test.ts, importer, adapter, builds file, register in the three indexes, ingest, derive, tests, commit.\n4. Research notes: docs/progress/research/.\n`)
console.log(`${done.length} games, ${total} builds, ${all.length - blocked.length} waiting, ${blocked.length} blocked`)
