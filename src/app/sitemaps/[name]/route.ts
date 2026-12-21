import { sitemapPart } from '@/server/sitemap'
export const dynamic = 'force-dynamic'
export const GET = async (_: Request, { params }: { params: Promise<{ name: string }> }) => sitemapPart((await params).name)
