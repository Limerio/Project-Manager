import { defineRule } from '@oxlint/plugins'

import { isSliced, type FsdPath } from '../location.ts'
import { visitImports } from '../visit-imports.ts'

const isCrossReference = (from: FsdPath, to: FsdPath): boolean =>
  to[0] === 'entities' && to[2] === '@x' && to[3] === from[1]

export const noCrossSliceImports = defineRule({
  meta: {
    type: 'problem',
    docs: { description: 'Forbid imports between slices of the same FSD layer' },
    messages: {
      cross:
        "'{{layer}}/{{from}}' must not import from '{{layer}}/{{to}}': slices of one layer are isolated. Merge them, move the shared code down, or compose them from above.",
    },
  },
  createOnce: (context) =>
    visitImports(context, ({ node, from, fromLayer, to, toLayer }) => {
      if (fromLayer !== toLayer || !isSliced(fromLayer)) return
      if (from[1] === to.path[1] || isCrossReference(from, to.path)) return
      context.report({
        node,
        messageId: 'cross',
        data: { layer: fromLayer, from: from[1] ?? '', to: to.path[1] ?? '' },
      })
    }),
})
