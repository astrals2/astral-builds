/**
 * After a patch: fetches every source (or the games named), then rebuilds the builds of the games whose data changed.
 * A game stays pending until its builds are written, so running this again finishes an interrupted update.
 */
import { spawnSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import type { Report } from './ingest/pipeline'

const REPORT = '.cache/ingest-report.json', run = (script: string, args: string[]) => spawnSync(process.execPath, ['--import', 'tsx', script, ...args], { stdio: 'inherit' }).status === 0
let failed = !run('scripts/ingest/run.ts', process.argv.slice(2))
const report = JSON.parse(readFileSync(REPORT, 'utf8')) as Report
// One game at a time: a game whose builds cannot be made does not hold back the others.
for (const game of [...report.pending]) {
  if (!run('scripts/derive-builds.ts', [game])) { failed = true; console.error(`FAILED builds of ${game}`); continue }
  report.pending = report.pending.filter((g) => g !== game)
  writeFileSync(REPORT, JSON.stringify(report, null, 1))
}
if (failed) process.exitCode = 1
