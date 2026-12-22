/** Reads the value of a Lua table as data. Nothing is run: calls are kept as a name with arguments, and functions become null. */
export type Lua = string | number | boolean | null | LuaTable | { ref: string } | { call: string; args: Lua[] }
export interface LuaTable { pos: Lua[]; key: Record<string, Lua> }
export const isTable = (v: Lua | undefined): v is LuaTable => !!v && typeof v === 'object' && 'pos' in v
export const table = (v: Lua | undefined): LuaTable => (isTable(v) ? v : { pos: [], key: {} })

export function lua(src: string, at = 0): LuaTable {
  let i = at
  const fail = (what: string): never => { throw new Error(`Lua: ${what} at ${i}: ${src.slice(i, i + 40)}`) }
  const long = () => /^\[(=*)\[/.exec(src.slice(i, i + 12))
  const skip = () => {
    for (;;) {
      while (i < src.length && /\s/.test(src[i]!)) i++
      if (!src.startsWith('--', i)) return
      i += 2
      const m = long()
      if (m) { const end = src.indexOf(`]${m[1]}]`, i); i = end < 0 ? src.length : end + m[1]!.length + 2 } else { const end = src.indexOf('\n', i); i = end < 0 ? src.length : end }
    }
  }
  const is = (c: string) => { skip(); if (!src.startsWith(c, i)) return false; i += c.length; return true }
  const string = (): string | undefined => {
    const m = long()
    if (m) { i += m[0].length; if (src[i] === '\n') i++; const end = src.indexOf(`]${m[1]}]`, i); if (end < 0) fail('open string'); const s = src.slice(i, end); i = end + m[1]!.length + 2; return s }
    const q = src[i]
    if (q !== '"' && q !== "'") return undefined
    let out = ''
    for (i++; src[i] !== q; i++) { if (i >= src.length) fail('open string'); if (src[i] === '\\') { i++; out += src[i] === 'n' ? '\n' : src[i] } else out += src[i] }
    i++
    return out
  }
  const word = /[A-Za-z_][\w.:]*/y
  const name = () => { word.lastIndex = i; const m = word.exec(src); if (m) i += m[0].length; return m?.[0] }
  /** Skips to the `end` that closes a function. */
  const body = (): null => {
    let depth = 1
    while (depth) {
      skip()
      if (i >= src.length) fail('open function')
      if (string() !== undefined) continue
      const w = name()
      if (!w) i++
      else if (w === 'function' || w === 'if' || w === 'do') depth++
      else if (w === 'end') depth--
    }
    return null
  }
  const single = (): Lua => {
    skip()
    const s = string()
    if (s !== undefined) return s
    if (src[i] === '{') return tableAt()
    if (is('(')) { const v = value(); if (!is(')')) fail('expected )'); return v }
    if (is('-')) { const v = single(); return typeof v === 'number' ? -v : null }
    const n = /^(?:0x[\da-fA-F]+|\d*\.?\d+(?:e[-+]?\d+)?|\d+\.)/.exec(src.slice(i, i + 40))
    if (n) { i += n[0].length; return Number(n[0]) }
    const w = name() ?? fail('unexpected text')
    if (w === 'function') return body()
    if (w === 'not') { single(); return null }
    if (w === 'true' || w === 'false') return w === 'true'
    if (w === 'nil') return null
    if (is('(')) { const args: Lua[] = []; while (!is(')')) { args.push(value()); is(',') } return { call: w, args } }
    return { ref: w }
  }
  const value = (): Lua => {
    let left = single()
    for (;;) {
      skip()
      if (src.startsWith('..', i)) { i += 2; const r = single(); left = typeof left === 'string' && typeof r === 'string' ? left + r : null; continue }
      const op = src[i]!
      if (!'+-*/'.includes(op) || i >= src.length) return left
      i++
      const r = single()
      left = typeof left === 'number' && typeof r === 'number' ? (op === '+' ? left + r : op === '-' ? left - r : op === '*' ? left * r : left / r) : null
    }
  }
  function tableAt(): LuaTable {
    const out: LuaTable = { pos: [], key: Object.create(null) as Record<string, Lua> }
    if (!is('{')) fail('expected {')
    while (!is('}')) {
      if (src[i] === '[' && !long()) { i++; const k = value(); if (!is(']') || !is('=')) fail('expected ] ='); out.key[typeof k === 'object' && k && 'ref' in k ? k.ref : String(k)] = value() }
      else {
        const start = i, w = name()
        if (w && is('=') && src[i] !== '=') out.key[w] = value()
        else { i = start; out.pos.push(value()) }
      }
      if (!is(',')) is(';')
    }
    return out
  }
  return tableAt()
}
/** Every `name["key"] = { ... }` in a file. */
export function* luaEntries(src: string, name: string): Generator<[string, LuaTable]> {
  for (const m of src.matchAll(new RegExp(`^${name}\\["((?:[^"\\\\]|\\\\.)+)"\\] = (?=\\{)`, 'gm'))) yield [m[1]!, lua(src, m.index + m[0].length)]
}
