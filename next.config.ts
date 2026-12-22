import type { NextConfig } from 'next'

const dev = process.env.NODE_ENV === 'development'
// Pages are cached, so a per-request nonce is not possible. Inline scripts are Next's own bootstrap and the theme switch.
const csp = [
  `default-src 'self'`, `script-src 'self' 'unsafe-inline'${dev ? " 'unsafe-eval'" : ''}`, `style-src 'self' 'unsafe-inline'`, `img-src 'self' data: https://ddragon.leagueoflegends.com https://cdn.cloudflare.steamstatic.com https://shared.akamai.steamstatic.com https://raw.githubusercontent.com/wfcd/warframe-items/master/data/img/ https://enka.network`, `font-src 'self'`,
  `connect-src 'self'${dev ? ' ws:' : ''}`, `worker-src 'self' blob:`, `object-src 'none'`, `base-uri 'none'`, `form-action 'self'`, `frame-ancestors 'none'`,
].join('; ')

export default {
  poweredByHeader: false,
  serverExternalPackages: ['@electric-sql/pglite', 'postgres'],
  experimental: { serverActions: { bodySizeLimit: '4mb' }, // dataset uploads by administrators
    optimizePackageImports: ['@phosphor-icons/react'] },
  // The scheduled import reads these files at run time.
  outputFileTracingIncludes: { '/api/cron/ingest': ['./data/games/*.json'] },
  headers: async () => [{ source: '/:path*', headers: [
    { key: 'Content-Security-Policy', value: csp }, { key: 'X-Content-Type-Options', value: 'nosniff' }, { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
    { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), browsing-topics=()' }, { key: 'X-Frame-Options', value: 'DENY' },
    { key: 'Strict-Transport-Security', value: 'max-age=31536000; includeSubDomains' },
  ] }],
} satisfies NextConfig
