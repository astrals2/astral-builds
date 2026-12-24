/** Builds that search engines may list. The page of a build, the lists by class and the sitemap must agree, so they all ask here. */
const OPEN = ['current', 'awaiting_review']
export const listed = (b: { visibility: string; freshness: string }) => b.visibility === 'published' && OPEN.includes(b.freshness)
export const LISTED = `b.visibility = 'published' and b.freshness in (${OPEN.map((f) => `'${f}'`).join(', ')})`
