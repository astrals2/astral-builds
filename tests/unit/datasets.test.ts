import { readdirSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { datasetSchema } from '@/core/dataset-schema'
import { evaluate, defaultConfig } from '@/core/engine'
import { adapters } from '@/games/registry'
import { assertAllowed, githubAuth } from '../../scripts/ingest/http'

describe('GitHub token', () => {
  it('is sent to the API only, and never as the placeholder of automatic sessions', () => {
    const api = new URL('https://api.github.com/x')
    expect(githubAuth(api, 'abc')).toEqual({ authorization: 'Bearer abc' })
    expect(githubAuth(api, 'disabled')).toEqual({})
    expect(githubAuth(new URL('https://raw.githubusercontent.com/x'), 'abc')).toEqual({})
  })
})
import { dataset } from '../helpers'

const slugs = readdirSync('data/games').filter((f) => f.endsWith('.json')).map((f) => f.replace('.json', ''))

describe.each(slugs)('%s dataset', (slug) => {
  const d = dataset(slug), adapter = adapters[slug]!
  it('matches the schema and has unique ids', () => {
    datasetSchema.parse(d)
    expect(new Set(d.items.map((i) => i.id)).size).toBe(d.items.length)
  })
  it('only contains kinds the adapter knows, and fills every slot', () => {
    expect(d.items.filter((i) => !adapter.kinds[i.kind]).map((i) => i.id)).toEqual([])
    for (const s of adapter.slots) expect(d.items.some((i) => s.kinds.includes(i.kind)), s.id).toBe(true)
  })
  it('contains no markup', () => {
    expect(d.items.filter((i) => /<[a-z/]/i.test(i.name + i.description + i.effects.join())).map((i) => i.id)).toEqual([])
  })
  it('never produces NaN or Infinity for any single item', () => {
    for (const item of d.items) for (const slot of adapter.slots.filter((s) => s.kinds.includes(item.kind)).slice(0, 1)) {
      const c = defaultConfig(adapter)
      const { result } = evaluate(adapter, { ...c, slots: { ...c.slots, [slot.id]: item.id } }, [item], d.aux)
      for (const [k, v] of Object.entries(result.metrics)) if (v !== null) expect(Number.isFinite(v), `${item.id} ${k}`).toBe(true)
    }
  })
  it('describes every metric formula it references', () => {
    for (const m of adapter.metrics) if (m.formula) expect(adapter.formulas.some((f) => f.id === m.formula), m.id).toBe(true)
  })
})

it('keeps every build title and summary within what the database accepts', () => {
  const bad = readdirSync('data/builds').flatMap((f) => (JSON.parse(readFileSync(`data/builds/${f}`, 'utf8')) as { title: string; summary: string }[])
    .filter((b) => b.title.length < 3 || b.title.length > 100 || b.summary.length > 300).map((b) => `${f}: ${b.title}`))
  expect(bad).toEqual([])
})

describe('known values', () => {
  const effect = (id: string) => dataset('warframe').items.find((i) => i.id === id)!.effects
  it('uses released Warframe mods, not Flawed or unreleased copies', () => {
    // https://wiki.warframe.com/w/Hellfire and /w/Hell's_Chamber
    expect(effect('hellfire')).toEqual(['+90% Heat'])
    expect(effect('hells-chamber')).toEqual(['+120% Multishot'])
    expect(effect('serration')).toEqual(['+165% Damage'])
  })
})

it('leaves out Drifter weapons, which take no Warframe mods', () => {
  expect(dataset('warframe').items.some((i) => i.id === 'sirocco')).toBe(false)
})

describe('ingestion allowlist', () => {
  it('refuses internal, plain-http and unknown hosts', () => {
    for (const u of ['http://wilds.mhdb.io/x', 'https://127.0.0.1/', 'https://169.254.169.254/latest', 'https://wilds.mhdb.io.evil.test/', 'https://user@wilds.mhdb.io/', 'https://wilds.mhdb.io:8443/', 'file:///etc/passwd'])
      expect(() => assertAllowed(u), u).toThrow()
    expect(assertAllowed('https://wilds.mhdb.io/weapons').hostname).toBe('wilds.mhdb.io')
  })
})
