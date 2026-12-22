/** Reads tables by their headings, so that no number is ever typed by a person or a model. */
import { load, type Cheerio, type CheerioAPI } from 'cheerio'

export type HtmlRow = Record<string, string>
const text = ($: CheerioAPI, cell: Cheerio<never>) => { const c = cell.clone(); c.find('script,style,sup,noscript').remove(); c.find('br').replaceWith('; '); c.find('a[title]').each((_, a) => { const link = $(a); if (!link.text().trim() && link.find('img').length) link.replaceWith(`${link.attr('title')!.replace(/[<>&]/g, '')}, `) }); return $(c).text().replace(/\s+/g, ' ').trim() }

/** Rows of every table that has all the wanted headings. */
export function tableRows(html: string, page: string, wanted: string[]): HtmlRow[] {
  const $ = load(html), out: HtmlRow[] = [], seen = new Set<string>()
  $('table').each((_, table) => {
    const grid: string[][] = []
    $(table).find('tr').filter((_, tr) => $(tr).closest('table').is(table)).each((y, tr) => {
      grid[y] ??= []
      let x = 0
      $(tr).children('th,td').each((_, cell) => {
        while (grid[y]![x] !== undefined) x++
        const span = (name: string) => Math.min(200, Math.max(1, Number($(cell).attr(name)) || 1)), value = text($, $(cell) as unknown as Cheerio<never>)
        for (let dy = 0; dy < span('rowspan'); dy++) for (let dx = 0; dx < span('colspan'); dx++) (grid[y + dy] ??= [])[x + dx] = value
      })
    })
    const at = grid.findIndex((r) => wanted.every((w) => r.includes(w)))
    for (const r of grid) for (const c of r) if (c) seen.add(c)
    if (at < 0) return
    const head = grid[at]!, section = $(table).prevAll('h1,h2,h3,h4,.mw-heading').first().text().replace(/\[edit\]|\s+/g, ' ').trim()
    for (const r of grid.slice(at + 1)) {
      // A repeated heading or a title across the whole table is not an item.
      if (r.length < head.length || r[head.indexOf(wanted[0]!)] === wanted[0] || new Set(r).size === 1) continue
      const row: HtmlRow = {}
      head.forEach((h, i) => { if (h && !(h in row)) row[h] = r[i] ?? '' })
      out.push({ ...row, section, page })
    }
  })
  if (!out.length) throw new Error(`${page}: no table has the columns ${wanted.join(', ')}${wanted.some((w) => !seen.has(w)) ? ` (missing: ${wanted.filter((w) => !seen.has(w)).join(', ')})` : ''}`)
  return out
}

/** The label and value pairs of a page about one item, with its title as `name`. */
export function pageRow(html: string, page: string): HtmlRow {
  const $ = load(html), row: HtmlRow = { name: $('h1').first().text().replace(/\s+/g, ' ').trim() }
  const add = (label: string, value: string) => { const l = label.replace(/:$/, ''); if (l && !(l in row)) row[l] = value }
  $('tr').each((_, tr) => { const cells = $(tr).children('th,td'); if (cells.length === 2) add(text($, cells.eq(0) as unknown as Cheerio<never>), text($, cells.eq(1) as unknown as Cheerio<never>)) })
  $('dt').each((_, dt) => { const dd = $(dt).next('dd'); if (dd.length) add(text($, $(dt) as unknown as Cheerio<never>), text($, dd as unknown as Cheerio<never>)) })
  return { ...row, page }
}
