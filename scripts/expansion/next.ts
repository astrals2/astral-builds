/** `npm run batch` shows the open batch; `npm run batch -- --close` ends it and opens the next. */
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { closeBatch, nextBatch, type Batch } from './batch'

const dir = 'docs/progress'
const read = <T>(file: string) => JSON.parse(readFileSync(`${dir}/${file}`, 'utf8')) as T
const save = (file: string, value: unknown) => writeFileSync(`${dir}/${file}`, JSON.stringify(value, null, 1) + '\n')

const overrides = read<Parameters<typeof closeBatch>[0]>('queue.json')
// The list of waiting games is generated; the states in queue.json are newer than it.
let queue = read<{ slug: string; state: string }[]>('RESEARCH_QUEUE.json').map((g) => ({ ...g, ...overrides[g.slug] }))
let current = existsSync(`${dir}/BATCH.json`) ? read<Batch>('BATCH.json') : null
if (current && process.argv.includes('--close')) {
  const closed = closeBatch(overrides, current, queue)
  save('queue.json', closed.queue)
  queue = queue.map((g) => ({ ...g, ...closed.queue[g.slug] }))
  current = closed.batch
}
const batch = nextBatch(queue, current, 20)
save('BATCH.json', batch)
console.log(`batch ${batch.number}`)
for (const slug of batch.games) { const g = queue.find((x) => x.slug === slug)!; console.log(`${slug}\t${g.state}`) }
