import { defineRule, type Context } from '@oxlint/plugins'

import { isSliced, layerOf, locateFile, readSettings, stripExtension } from '../location.ts'

const isPublicApi = (context: Context): boolean => {
  const location = locateFile(context.physicalFilename, readSettings(context.settings))
  if (location === null) return false
  const layer = layerOf(location)
  if (layer === null || stripExtension(location.at(-1) ?? '') !== 'index') return false
  return layer === 'shared' ? location.length > 2 : isSliced(layer) && location.length === 3
}

const RE_EXPORTS = new Set(['ExportNamedDeclaration', 'ExportAllDeclaration', 'ImportDeclaration'])

export const explicitPublicApi = defineRule({
  meta: {
    type: 'problem',
    docs: { description: 'Keep public APIs to explicit, named re-exports' },
    messages: {
      wildcard: 'A public API lists its exports by name instead of `export *`.',
      logic: 'A public API only re-exports. Move this code to a segment.',
    },
  },
  createOnce: (context) => ({
    before: () => isPublicApi(context),
    ExportAllDeclaration: (node) => {
      if (node.exported === null) context.report({ node, messageId: 'wildcard' })
    },
    Program: ({ body }) => {
      for (const node of body) {
        const isDeclaration = node.type === 'ExportNamedDeclaration' && node.declaration !== null
        if (!RE_EXPORTS.has(node.type) || isDeclaration) {
          context.report({ node, messageId: 'logic' })
        }
      }
    },
  }),
})
