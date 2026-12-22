/**
 * Rows of the tables of a MediaWiki page. Each row has `era` (level 2 heading), `section` (level 3), one field per
 * column header and one number field per "+23% Something" written in a cell. Markup is dropped, so values are text.
 */
export function wikiRows(wikitext: string): Record<string, unknown>[] {
  const plain = wikitext
    .replace(/<section[^>]*\/>|<ref[^>]*\/>|<ref[^>]*>[\s\S]*?<\/ref>|<!--[\s\S]*?-->/g, '')
    .replace(/\[\[(?:File|Image):[^\]]*\]\]/gi, '')
    .replace(/\[\[(?:[^\]|]*\|)?([^\]|]*)\]\]/g, '$1')
    .replace(/\{\{[^{}]*\}\}/g, '')
    .replace(/<br\s*\/?>/gi, '; ')
    .replace(/<[^>]*>|'{2,}/g, '')
  const out: Record<string, unknown>[] = []
  let era = '', section = '', head: string[] = [], cells: string[] = [], isHead = true, inTable = false
  const endRow = () => {
    if (cells.length > 1) {
      if (isHead) head = cells
      else if (head.length) {
        const row: Record<string, unknown> = { era, section }
        // Trailing asterisks on a name point to a footnote under the table.
        head.forEach((h, i) => { row[h] = (cells[i] ?? '').replace(i ? /$^/ : /\s*\*+$/, '') })
        for (const cell of cells) for (const part of cell.split(';')) {
          const found = /^\+?\s*(\d+(?:\.\d+)?)%\s+(.+)$/.exec(part.trim())
          if (found) row[found[2]!.trim()] = Number(found[1])
        }
        out.push(row)
      }
    }
    cells = []
    isHead = true
  }
  for (const line of plain.replace(/\|\|/g, '\n|').replace(/!!/g, '\n!').split('\n').map((l) => l.trim())) {
    const heading = /^(={2,3})\s*([^=]+?)\s*\1$/.exec(line)
    if (heading) { if (heading[1] === '==') { era = heading[2]!; section = '' } else section = heading[2]!; continue }
    if (line.startsWith('{|')) { inTable = true; head = []; cells = []; isHead = true }
    else if (!inTable) continue
    else if (line.startsWith('|}')) { endRow(); inTable = false }
    else if (line.startsWith('|-')) endRow()
    else if (line.startsWith('!') || line.startsWith('|')) {
      if (line.startsWith('|')) isHead = false
      cells.push(line.slice(1).replace(/^[^|[{]*=[^|]*\|/, '').trim())
    } else if (cells.length && line) cells[cells.length - 1] += ` ${line}`
  }
  return out
}
