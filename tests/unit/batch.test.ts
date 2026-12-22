import { describe, expect, it } from 'vitest'
import { closeBatch, nextBatch } from '../../scripts/expansion/batch'

const queue = [
  { slug: 'a', state: 'Pending' }, { slug: 'b', state: 'Blocked' }, { slug: 'c', state: 'Source verified' },
  { slug: 'd', state: 'Pending', attempts: 1 }, { slug: 'e', state: 'Source found' }, { slug: 'f', state: 'Pending' },
]

describe('expansion batches', () => {
  it('takes verified sources first, then games never tried, and skips blocked ones', () => {
    expect(nextBatch(queue, null, 4)).toEqual({ number: 1, games: ['c', 'a', 'f', 'd'] })
  })
  it('resumes an open batch, without the games that left the queue', () => {
    expect(nextBatch(queue, { number: 3, games: ['done', 'a'] }, 4)).toEqual({ number: 3, games: ['a'] })
  })
  it('counts an attempt for what is left when a batch closes, and opens the next number', () => {
    const closed = closeBatch({ a: { state: 'Pending', reason: 'x' } }, { number: 3, games: ['done', 'a', 'f'] }, queue)
    expect(closed.queue).toEqual({ a: { state: 'Pending', reason: 'x', attempts: 1 }, f: { state: 'Pending', reason: 'No source checked yet.', attempts: 1 } })
    expect(nextBatch(queue, closed.batch, 1)).toEqual({ number: 4, games: ['c'] })
  })
})
