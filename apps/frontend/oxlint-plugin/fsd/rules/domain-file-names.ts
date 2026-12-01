import { defineRule } from '@oxlint/plugins'

import { layerOf, locateFile, readSettings, stripExtension } from '../location.ts'

const TECHNICAL_NAMES = new Set([
  'actions',
  'common',
  'components',
  'constants',
  'helpers',
  'hooks',
  'interfaces',
  'misc',
  'reducers',
  'selectors',
  'store',
  'types',
  'utils',
])

export const domainFileNames = defineRule({
  meta: {
    type: 'suggestion',
    docs: { description: 'Forbid file and folder names that describe a technical role' },
    messages: {
      technical: "'{{name}}' names a technical role. Name it after the concern it serves.",
    },
  },
  createOnce: (context) => ({
    Program: (node) => {
      const location = locateFile(context.physicalFilename, readSettings(context.settings))
      if (location === null || layerOf(location) === null) return
      const name = location.map(stripExtension).find((part) => TECHNICAL_NAMES.has(part))
      if (name !== undefined) context.report({ node, messageId: 'technical', data: { name } })
    },
  }),
})
