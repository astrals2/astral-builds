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
