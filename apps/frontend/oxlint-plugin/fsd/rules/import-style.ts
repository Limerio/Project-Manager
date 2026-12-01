import { defineRule } from '@oxlint/plugins'

import { isSliced, unitOf } from '../location.ts'
import { visitImports } from '../visit-imports.ts'

export const importStyle = defineRule({
  meta: {
    type: 'suggestion',
    docs: { description: 'Use relative imports inside a slice and the alias across slices' },
    messages: {
      escape: "'{{source}}' leaves its slice through a relative path. Use the alias instead.",
      self: "'{{source}}' points at its own slice. Use a relative path instead.",
    },
  },
  createOnce: (context) =>
    visitImports(context, ({ node, source, from, fromLayer, to }) => {
      const isSameUnit = unitOf(from) === unitOf(to.path)
      if (to.isRelative && !isSameUnit) {
        context.report({ node, messageId: 'escape', data: { source } })
      }
      if (!to.isRelative && isSameUnit && isSliced(fromLayer)) {
        context.report({ node, messageId: 'self', data: { source } })
      }
    }),
})
