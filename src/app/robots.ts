import { SITE_URL } from '@/lib/url'
const PRIVATE = ['admin', 'moderation', 'settings', 'notifications', 'favorites', 'my-builds', 'login', 'register', 'search']
export default function robots() { return { rules: { userAgent: '*', allow: '/', disallow: ['/api/', ...['', '/pt-br', '/es'].flatMap((l) => PRIVATE.map((p) => `${l}/${p}`))] }, sitemap: `${SITE_URL}/sitemap.xml` } }
