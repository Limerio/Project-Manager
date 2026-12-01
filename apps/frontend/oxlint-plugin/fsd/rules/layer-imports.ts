import { defineRule } from '@oxlint/plugins'

import { isAbove } from '../location.ts'
import { visitImports } from '../visit-imports.ts'

export const layerImports = defineRule({
  meta: {
    type: 'problem',
    docs: { description: 'Forbid imports from a higher FSD layer' },
    messages: {
      upward:
        "'{{from}}' must not import from '{{to}}': layers only import from the layers below them.",
    },
  },
  createOnce: (context) =>
    visitImports(context, ({ node, fromLayer, toLayer }) => {
      if (!isAbove(toLayer, fromLayer)) return
      context.report({ node, messageId: 'upward', data: { from: fromLayer, to: toLayer } })
    }),
})
