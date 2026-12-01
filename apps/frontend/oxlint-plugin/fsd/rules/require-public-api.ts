import fs from 'node:fs'
import path from 'node:path'

import { defineRule } from '@oxlint/plugins'

import { findRoot, layerOf, isSliced, locateFile, readSettings } from '../location.ts'

export const requirePublicApi = defineRule({
  meta: {
    type: 'problem',
    docs: { description: 'Require every slice to have a public API' },
    messages: { missing: "Slice '{{slice}}' has no public API. Add an index.ts to it." },
  },
  createOnce: (context) => {
    const known = new Map<string, boolean>()
    return {
      Program: (node) => {
        const settings = readSettings(context.settings)
        const root = findRoot(context.physicalFilename, settings)
        const location = locateFile(context.physicalFilename, settings)
        if (root === null || location === null || location.length < 4) return
        const layer = layerOf(location)
        if (layer === null || !isSliced(layer)) return
        const slice = location.slice(0, 2).join('/')
        const directory = path.join(root, slice)
        const exists =
          known.get(directory) ??
          ['index.ts', 'index.tsx'].some((name) => fs.existsSync(path.join(directory, name)))
        known.set(directory, exists)
        if (!exists) context.report({ node, messageId: 'missing', data: { slice } })
      },
    }
  },
})
