import { getDb } from '@/server/db'
export const dynamic = 'force-dynamic'
export async function GET() {
  try { await (await getDb()).system('select 1 from games limit 1'); return Response.json({ ok: true }) } catch { return Response.json({ ok: false }, { status: 503 }) }
}
