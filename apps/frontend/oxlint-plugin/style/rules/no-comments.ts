import { defineRule, type Comment, type Context, type Range } from '@oxlint/plugins'

const DIRECTIVE =
  /^\s*(?:(?:ox|es)lint-(?:disable|enable)|oxfmt-ignore|prettier-ignore|@ts-(?:expect-error|ignore|nocheck)|@vite-ignore|@__PURE__|#__PURE__|\/\s*<reference|\*?\s*@jsx)/

const isDirective = (comment: Comment): boolean =>
  comment.type === 'Shebang' || DIRECTIVE.test(comment.value)

const jsxContainerOf = (comment: Comment, context: Context): Range | null => {
  let node = context.sourceCode.getNodeByRangeIndex(comment.range[0])
  while (node !== null && node.type !== 'JSXExpressionContainer') {
    if (node.type !== 'JSXEmptyExpression') return null
    node = node.parent
  }
  return node === null ? null : node.range
}

const withOwnLines = ([start, end]: Range, text: string): Range => {
  const lineStart = text.lastIndexOf('\n', start - 1) + 1
  const nextBreak = text.indexOf('\n', end)
  const lineEnd = nextBreak === -1 ? text.length : nextBreak
  const isBlankBefore = text.slice(lineStart, start).trim() === ''
  const isBlankAfter = text.slice(end, lineEnd).trim() === ''
  if (isBlankBefore && isBlankAfter) return [lineStart, Math.min(lineEnd + 1, text.length)]
  if (!isBlankAfter) return [start, end]
  return [text.slice(0, start).trimEnd().length, end]
}

export const noComments = defineRule({
  meta: {
    type: 'suggestion',
    fixable: 'whitespace',
    docs: { description: 'Forbid comments other than tooling directives' },
    messages: { comment: 'Remove this comment.' },
  },
  createOnce: (context) => ({
    'Program:exit': () => {
      const { sourceCode } = context
      for (const comment of sourceCode.getAllComments()) {
        if (isDirective(comment)) continue
        const range = jsxContainerOf(comment, context) ?? comment.range
        context.report({
          loc: comment.loc,
          messageId: 'comment',
          fix: (fixer) => fixer.removeRange(withOwnLines(range, sourceCode.text)),
        })
      }
    },
  }),
})
