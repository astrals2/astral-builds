import { NextResponse, type NextRequest } from 'next/server'

/** English lives at clean URLs and is served from /en internally. */
export function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl, url = req.nextUrl.clone()
  if (/^\/(pt-br|es)(\/|$)/.test(pathname)) return NextResponse.next()
  if (/^\/en(\/|$)/.test(pathname)) { url.pathname = pathname.slice(3) || '/'; return NextResponse.redirect(url, 308) }
  url.pathname = `/en${pathname === '/' ? '' : pathname}`
  return NextResponse.rewrite(url)
}
export const config = { matcher: ['/((?!_next/|api/|sitemaps/|.*\\.(?:png|svg|ico|txt|xml|webmanifest|js|woff2)$|google[0-9a-f]+\\.html$).*)'] }
