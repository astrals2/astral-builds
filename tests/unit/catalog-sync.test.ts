import { describe, expect, it } from 'vitest'
import { syncCatalog } from '@/modules/ingestion'
import { testDb } from '../db'

describe('catalogue sync', () => {
  it('opens a game that has data now, and leaves a status someone chose', async () => {
    const db = await testDb()
    await db.system("update games set status = 'in_development', status_note = 'old' where slug = 'helldivers-2'")
    await db.system("update games set status = 'legacy', status_note = 'by hand' where slug = 'warframe'")
    await syncCatalog(db)
    const rows = await db.system<{ slug: string; status: string; status_note: string }>("select slug, status, status_note from games where slug in ('helldivers-2','warframe') order by slug")
    expect(rows).toEqual([{ slug: 'helldivers-2', status: 'available', status_note: '' }, { slug: 'warframe', status: 'legacy', status_note: 'by hand' }])
  })
})
