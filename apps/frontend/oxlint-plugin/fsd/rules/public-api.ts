import { defineRule } from '@oxlint/plugins'

import { stripExtension, unitOf, type FsdPath, type Layer } from '../location.ts'
import { visitImports } from '../visit-imports.ts'

const withoutIndex = (path: FsdPath): FsdPath =>
  stripExtension(path.at(-1) ?? '') === 'index' ? path.slice(0, -1) : path

const publicDepth = (layer: Layer): number => (layer === 'shared' ? 3 : 2)

export const publicApi = defineRule({
  meta: {
    type: 'problem',
    docs: { description: 'Forbid deep imports that bypass a public API' },
    messages: {
      deep: "'{{source}}' bypasses a public API. Import from '{{api}}' instead.",
    },
  },
  createOnce: (context) =>
    visitImports(context, ({ node, source, from, to, toLayer }) => {
      if (toLayer === 'app' || unitOf(from) === unitOf(to.path)) return
      if (to.path[2] === '@x') return
      const depth = publicDepth(toLayer)
      if (withoutIndex(to.path).length <= depth) return
      context.report({
        node,
        messageId: 'deep',
        data: { source, api: `@/${to.path.slice(0, depth).join('/')}` },
      })
    }),
})
