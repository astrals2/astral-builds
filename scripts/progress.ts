/** Writes docs/progress from the files that really exist: nothing here is typed by hand except `queue.json`. */
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { execSync } from 'node:child_process'
import type { GameDataset } from '../src/core/types'
import { catalog } from '../src/games/catalog'

const dir = 'docs/progress', read = <T>(f: string) => JSON.parse(readFileSync(f, 'utf8')) as T
const save = (name: string, value: unknown) => writeFileSync(`${dir}/${name}`, typeof value === 'string' ? value : JSON.stringify(value, null, 1) + '\n')
/** Decisions about games without builds: state and reason. */
const queue = read<Record<string, { state: 'Discovered' | 'Source Research' | 'License Verified' | 'Importer Ready' | 'Blocked'; reason: string }>>(`${dir}/queue.json`)
const builds = Object.fromEntries(readdirSync('data/builds').map((f) => [f.slice(0, -5), read<unknown[]>(`data/builds/${f}`).length]))
const sources = readdirSync('data/games').flatMap((f) => read<GameDataset>(`data/games/${f}`).sources.map((s) => ({ game: f.slice(0, -5), ...s })))
const done = Object.entries(builds).filter(([, n]) => n > 0), total = done.reduce((n, [, b]) => n + b, 0)
const waiting = catalog.filter((g) => !builds[g.slug]).map((g) => ({ slug: g.slug, name: g.name, ...(queue[g.slug] ?? { state: 'Discovered', reason: 'No source checked yet.' }) }))
const extra = Object.entries(queue).filter(([slug]) => !catalog.some((g) => g.slug === slug)).map(([slug, q]) => ({ slug, name: slug, ...q }))
const all = [...waiting, ...extra], blocked = all.filter((g) => g.state === 'Blocked'), head = execSync('git rev-parse --short HEAD').toString().trim()

save('COMPLETED_GAMES.json', done.map(([slug, n]) => ({ slug, state: 'Completed', builds: n })))
save('RESEARCH_QUEUE.json', all.filter((g) => g.state !== 'Blocked'))
save('FAILED_TASKS.json', blocked)
save('DATA_SOURCES.json', sources)
save('RESEARCH_STATS.json', { catalogued: catalog.length, completed: done.length, builds: total, queued: all.length - blocked.length, blocked: blocked.length, lastCommit: head, updatedAt: new Date().toISOString() })
save('LICENSES.md', `# Licences of the data in use\n\nGame names and game data belong to their publishers. A repository licence covers what its author wrote.\n\n| Game | Source | Licence | Verified |\n|---|---|---|---|\n${sources.map((s) => `| ${s.game} | [${s.name.replace(/\|/g, '/')}](${s.url}) | ${s.licence.replace(/\|/g, '/')} | ${s.verifiedAt} |`).join('\n')}\n`)
save('PROGRESS.md', `# Progress\n\n- Games with builds: ${done.length}\n- Builds: ${total}\n- Games in the catalogue: ${catalog.length}\n- Waiting: ${all.length - blocked.length}\n- Blocked: ${blocked.length}\n- Last commit: ${head}\n\n## Builds per game\n\n${done.map(([s, n]) => `- ${s}: ${n}`).join('\n')}\n\n## Blocked\n\n${blocked.map((g) => `- ${g.slug}: ${g.reason}`).join('\n')}\n`)
if (!existsSync(`${dir}/RESUME.md`)) save('RESUME.md', `# Resume\n\n1. Branch \`feat/all-games\`. Never push or merge to main without the owner.\n2. Run \`npx tsx scripts/progress.ts\`, then take the next game from RESEARCH_QUEUE.json.\n3. Per game: failing test in tests/unit/more-games.test.ts, importer, adapter, builds file, register in the three indexes, ingest, derive, tests, commit.\n4. Research notes: docs/progress/research/.\n`)
console.log(`${done.length} games, ${total} builds, ${all.length - blocked.length} waiting, ${blocked.length} blocked`)
