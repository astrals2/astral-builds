'use client'
import { GameController, Hexagon, Plus } from '@phosphor-icons/react'

/** The adjacent title supplies the accessible name, even when the image fails. Give `alt` where the picture is the subject of the page. */
export function Art({ src, fallback, kind, gameName, className = '', eager = false, alt = '' }: { alt?: string; src?: string; fallback?: string; kind?: string; gameName?: string; className?: string; eager?: boolean }) {
  const Glyph = kind === undefined ? GameController : kind ? Hexagon : Plus
  function resolveImage(image: HTMLImageElement | null) {
    if (!image?.complete) return
    if (image.naturalWidth) {
      delete image.dataset.failed
      image.dataset.ready = 'true'
      return
    }
    delete image.dataset.ready
    if (fallback && image.src !== fallback && !image.dataset.retried) {
      image.dataset.retried = 'true'
      image.src = fallback
    } else image.dataset.failed = 'true'
  }
  return <span aria-hidden={alt && src ? undefined : true} className={`art ${className}`}>
    {gameName ? <Emblem name={gameName} /> : <Glyph size="48%" weight="duotone" aria-hidden />}
    {kind && <span className="insignia" aria-hidden>{kind.slice(0, 2).toUpperCase()}</span>}
    {/* Remote art has unknown dimensions and bypasses the image proxy by contract. */}
    {/* eslint-disable-next-line @next/next/no-img-element */}
    {src && <img key={src} width={kind === undefined ? 920 : 128} height={kind === undefined ? 430 : 128}
      alt={alt} loading={eager ? 'eager' : 'lazy'} src={src}
      ref={resolveImage}
      onLoad={(e) => resolveImage(e.currentTarget)}
      onError={(e) => resolveImage(e.currentTarget)} />}
  </span>
}

// A typographic fallback for the catalogue, derived only from the official name.
function Emblem({ name }: { name: string }) {
  const code = Array.from(name).reduce((n, ch) => (n * 31 + ch.charCodeAt(0)) % 65521, 0)
  const words = name.split(/\s+/)
  const initials = words.length > 1 ? words.map((w) => w[0]).join('').slice(0, 4) : name.slice(0, 2)
  return <svg aria-hidden className="emblem" viewBox="0 0 240 120" fill="none">
    <g stroke="currentColor" transform={`rotate(${code % 140 - 70} 120 60)`}>
      <circle cx="120" cy="60" r="48" opacity=".32" strokeDasharray="2 4" />
      <circle cx="120" cy="60" r="39" opacity=".5" strokeDasharray="55 12 20 37" />
      <ellipse cx="120" cy="60" rx="109" ry="28" opacity=".38" />
      <path d="M0 60h75m90 0h75M120 0v23m0 74v23" opacity=".5" />
      <path fill="var(--accent)" stroke="none" d="M40 32l2 7 7 2-7 2-2 7-2-7-7-2 7-2zM198 73l2 5 5 2-5 2-2 5-2-5-5-2 5-2z" />
    </g>
    <text x="120" y="69" textAnchor="middle" fill="var(--ink)" fontSize="26" fontWeight="800" letterSpacing="-1">{initials.toUpperCase()}</text>
  </svg>
}
