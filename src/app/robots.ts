import { SITE_URL } from '@/lib/url'
/** Private pages say `noindex` themselves. They are not blocked here: a crawler that cannot open a page never reads its `noindex`. */
export default function robots() { return { rules: { userAgent: '*', allow: '/', disallow: ['/api/'] }, sitemap: `${SITE_URL}/sitemap.xml` } }
