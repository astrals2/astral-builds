import ts from 'typescript'

export type Literal = string | number | boolean | null | Literal[] | { [key: string]: Literal }
/** The data in a JavaScript file, as pairs of name and value. The file is parsed, never run: anything that is not a plain value becomes null. */
export function literals(src: string): [string, Literal][] {
  const value = (n: ts.Expression): Literal => {
    if (ts.isStringLiteralLike(n)) return n.text
    if (ts.isNumericLiteral(n)) return Number(n.text)
    if (n.kind === ts.SyntaxKind.TrueKeyword || n.kind === ts.SyntaxKind.FalseKeyword) return n.kind === ts.SyntaxKind.TrueKeyword
    if (ts.isPrefixUnaryExpression(n) && n.operator === ts.SyntaxKind.MinusToken) { const v = value(n.operand); return typeof v === 'number' ? -v : null }
    if (ts.isParenthesizedExpression(n)) return value(n.expression)
    if (ts.isBinaryExpression(n) && n.operatorToken.kind === ts.SyntaxKind.PlusToken) { const a = value(n.left), b = value(n.right); return typeof a === 'string' && typeof b === 'string' ? a + b : null }
    if (ts.isArrayLiteralExpression(n)) return n.elements.map(value)
    if (ts.isObjectLiteralExpression(n)) return Object.fromEntries(n.properties.flatMap((p) => (ts.isPropertyAssignment(p) && !ts.isComputedPropertyName(p.name) ? [[(p.name as ts.Identifier | ts.StringLiteral).text, value(p.initializer)] as const] : [])))
    return null
  }
  const out: [string, Literal][] = [], file = ts.createSourceFile('data.js', src, ts.ScriptTarget.Latest, false, ts.ScriptKind.JS)
  const visit = (n: ts.Node): void => {
    if (ts.isExpressionStatement(n)) {
      const e = n.expression
      if (ts.isBinaryExpression(e) && e.operatorToken.kind === ts.SyntaxKind.EqualsToken && (ts.isObjectLiteralExpression(e.right) || ts.isArrayLiteralExpression(e.right))) return void out.push([src.slice(e.left.pos, e.left.end).replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '').trim(), value(e.right)])
      if (ts.isCallExpression(e) && e.arguments[0] && (ts.isObjectLiteralExpression(e.arguments[0]) || ts.isArrayLiteralExpression(e.arguments[0]))) return void out.push([src.slice(e.expression.pos, e.expression.end).trim(), value(e.arguments[0])])
    }
    ts.forEachChild(n, visit)
  }
  visit(file)
  return out
}
/** The constants of a TypeScript file by name. Spreads and names are followed when they point to a constant in the same file or in `known`. Nothing is run. */
export function constants(src: string, known: Record<string, Literal> = {}): Record<string, Literal> {
  const scope: Record<string, Literal> = { ...known }, own: Record<string, Literal> = {}, object = (v: Literal) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {})
  const value = (n: ts.Expression): Literal => {
    if (ts.isAsExpression(n) || ts.isSatisfiesExpression(n) || ts.isParenthesizedExpression(n)) return value(n.expression)
    if (ts.isIdentifier(n)) return scope[n.text] ?? null
    if (ts.isPropertyAccessExpression(n)) return object(value(n.expression))[n.name.text] ?? null
    if (ts.isStringLiteralLike(n)) return n.text
    if (ts.isNumericLiteral(n)) return Number(n.text)
    if (n.kind === ts.SyntaxKind.TrueKeyword || n.kind === ts.SyntaxKind.FalseKeyword) return n.kind === ts.SyntaxKind.TrueKeyword
    if (ts.isPrefixUnaryExpression(n) && n.operator === ts.SyntaxKind.MinusToken) { const v = value(n.operand); return typeof v === 'number' ? -v : null }
    if (ts.isArrayLiteralExpression(n)) return n.elements.flatMap((e) => { if (!ts.isSpreadElement(e)) return [value(e)]; const v = value(e.expression); return Array.isArray(v) ? v : [] })
    if (ts.isObjectLiteralExpression(n)) {
      let o: Record<string, Literal> = {}
      for (const p of n.properties) if (ts.isSpreadAssignment(p)) o = { ...o, ...object(value(p.expression)) }; else if (ts.isPropertyAssignment(p) && !ts.isComputedPropertyName(p.name)) o[(p.name as ts.Identifier | ts.StringLiteral).text] = value(p.initializer); else if (ts.isShorthandPropertyAssignment(p)) o[p.name.text] = scope[p.name.text] ?? null
      return o
    }
    return null
  }
  for (const n of ts.createSourceFile('data.ts', src, ts.ScriptTarget.Latest, false, ts.ScriptKind.TS).statements) if (ts.isVariableStatement(n)) for (const d of n.declarationList.declarations) if (ts.isIdentifier(d.name) && d.initializer) own[d.name.text] = scope[d.name.text] = value(d.initializer)
  return own
}
