import { execFileSync } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { key, type Source } from '../lib'

/** Core unit sprites, one PNG per unit id (the bare name, not its attack or defence frames). */
const repo = 'https://github.com/wesnoth/wesnoth.git'
const sha = 'de1a76fbda1d9df8b3aed05abb1c7a55eedc7df1'
const dir = 'data/core/images/units/'

export default (async () => {
  const work = mkdtempSync(join(tmpdir(), 'wesnoth-'))
  let files: string[]
  try {
    execFileSync('git', ['clone', '--quiet', '--depth=1', '--filter=blob:none', '--no-checkout', repo, work])
    files = execFileSync('git', ['-C', work, '-c', 'core.quotePath=false', 'ls-tree', '-r', '--name-only', sha], { encoding: 'utf8', maxBuffer: 1 << 28 }).split('\n')
  } finally { rmSync(work, { recursive: true, force: true }) }
  const units = new Map<string, string>()
  for (const f of files.filter((p) => p.startsWith(dir) && p.endsWith('.png')).sort((a, b) => a.length - b.length)) {
    const k = key(f.split('/').pop()!.replace(/\.png$/, ''))
    if (!units.has(k)) units.set(k, `https://raw.githubusercontent.com/wesnoth/wesnoth/${sha}/${f}`)
  }
  return (item) => (item.kind === 'unit' ? units.get(key(item.name)) : undefined)
}) satisfies Source
