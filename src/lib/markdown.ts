export type Inline = { type: 'text' | 'bold'; text: string } | { type: 'link'; text: string; href: string }
export type Block = { type: 'h2' | 'h3' | 'p'; inline: Inline[] } | { type: 'ul'; items: Inline[][] }

function inline(s: string): Inline[] {
  const out: Inline[] = []
  let at = 0
  for (const m of s.matchAll(/\*\*([^*]+)\*\*|\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g)) {
    if (m.index > at) out.push({ type: 'text', text: s.slice(at, m.index) })
    out.push(m[1] ? { type: 'bold', text: m[1] } : { type: 'link', text: m[2]!, href: m[3]! })
    at = m.index + m[0].length
  }
  if (at < s.length) out.push({ type: 'text', text: s.slice(at) })
  return out
}
/** A deliberately small subset. It yields data, never HTML, so nothing a user writes can become markup. */
export function parseMarkdown(text: string): Block[] {
  return text.replace(/\r/g, '').split(/\n(?=#{2,3} )|(?<=^#{2,3} .*)\n|\n{2,}/m).flatMap((raw): Block[] => {
    const b = raw.trim(), h = /^(#{2,3}) (.+)$/.exec(b)
    if (!b) return []
    if (h) return [{ type: h[1] === '##' ? 'h2' : 'h3', inline: inline(h[2]!) }]
    const lines = b.split('\n')
    if (lines.every((l) => /^[-*] /.test(l))) return [{ type: 'ul', items: lines.map((l) => inline(l.slice(2))) }]
    return [{ type: 'p', inline: inline(lines.join(' ')) }]
  })
}
