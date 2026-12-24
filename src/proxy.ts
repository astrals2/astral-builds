import { NextResponse, type NextRequest } from 'next/server'

/** English lives at clean URLs and is served from /en internally. */
export function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl, url = req.nextUrl.clone(), chosen = req.cookies.get('lang')?.value
  const prefix = /^\/(pt-br|es)(\/|$)/.exec(pathname)?.[1]
  if (prefix) {
    const res = NextResponse.next()
    // A first visit in a language is remembered; after that only the menu changes it.
    if (!chosen) res.cookies.set('lang', prefix, { path: '/', maxAge: 31536000, sameSite: 'lax' })
    return res
  }
  if (/^\/en(\/|$)/.test(pathname)) { url.pathname = pathname.slice(3) || '/'; return NextResponse.redirect(url, 308) }
  if (chosen === 'pt-br' || chosen === 'es') { url.pathname = `/${chosen}${pathname === '/' ? '' : pathname}`; return NextResponse.redirect(url, 307) }
  url.pathname = `/en${pathname === '/' ? '' : pathname}`
  return NextResponse.rewrite(url)
}
export const config = { matcher: ['/((?!_next/|api/|og/|sitemaps/|.*\\.(?:png|svg|ico|txt|xml|webmanifest|js|woff2)$|google[0-9a-f]+\\.html$).*)'] }
