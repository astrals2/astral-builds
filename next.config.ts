import type { NextConfig } from 'next'

const dev = process.env.NODE_ENV === 'development'
// Pages are cached, so a per-request nonce is not possible. Inline scripts are Next's own bootstrap and the theme switch.
const csp = [
  `default-src 'self'`, `script-src 'self' 'unsafe-inline'${dev ? " 'unsafe-eval'" : ''}`, `style-src 'self' 'unsafe-inline'`, `img-src 'self' data: https://ddragon.leagueoflegends.com https://cdn.cloudflare.steamstatic.com https://shared.akamai.steamstatic.com https://enka.network https://static-cdn.jtvnw.net https://static.runelite.net https://static.divine-pride.net https://www.bungie.net https://eldenring.fanapis.com https://wow.zamimg.com https://repoe-fork.github.io https://swarfarm.com https://akmweb.youngjoygame.com https://palsphere.app https://api.dofusdb.fr https://raw.githubusercontent.com https://upload.wikimedia.org https://thumb.wikimedia.org https://tr.rbxcdn.com https://static.wikia.nocookie.net https://cdn.fireemblemwiki.org`, `font-src 'self'`,
  `connect-src 'self'${dev ? ' ws:' : ''}`, `worker-src 'self' blob:`, `object-src 'none'`, `base-uri 'none'`, `form-action 'self'`, `frame-ancestors 'none'`,
].join('; ')

export default {
  poweredByHeader: false,
  serverExternalPackages: ['@electric-sql/pglite', 'postgres'],
  experimental: { serverActions: { bodySizeLimit: '4mb' }, // dataset uploads by administrators
    optimizePackageImports: ['@phosphor-icons/react'] },
  // The scheduled import reads these files at run time.
  // The embedded database is for development and refuses to run on Vercel. sharp is an option of the picture renderer that we do not use.
  outputFileTracingExcludes: { '/**': ['./node_modules/@electric-sql/**', './node_modules/sharp/**', './node_modules/@img/**'] },
  outputFileTracingIncludes: { '/api/cron/ingest': ['./data/games/*.json'] },
  // Share pictures used to have one address per language.
  redirects: async () => [{ source: '/:locale(en|pt-br|es)?/games/:game/builds/:slug/opengraph-image:rest(.*)', destination: '/og/:game/:slug', permanent: true }],
  headers: async () => [{ source: '/:path*', headers: [
    { key: 'Content-Security-Policy', value: csp }, { key: 'X-Content-Type-Options', value: 'nosniff' }, { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
    { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), browsing-topics=()' }, { key: 'X-Frame-Options', value: 'DENY' },
    { key: 'Strict-Transport-Security', value: 'max-age=31536000; includeSubDomains' },
  ] }],
} satisfies NextConfig
