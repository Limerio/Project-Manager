import { defineRule } from '@oxlint/plugins'

import { isLayer, isSliced, LAYERS, locateFile, readSettings, stripExtension } from '../location.ts'

const SLICE_SEGMENTS = new Set(['ui', 'model', 'api', 'lib', 'config'])
const SHARED_SEGMENTS = new Set([...SLICE_SEGMENTS, 'auth', 'i18n', 'routes'])

export const structure = defineRule({
  meta: {
    type: 'problem',
    docs: { description: 'Enforce the FSD layer / slice / segment layout' },
    messages: {
      noLayer: "'{{path}}' is outside of every layer. Expected one of: {{layers}}.",
      processes: "The 'processes' layer is deprecated. Move its code to features or pages.",
      unknownLayer: "'{{layer}}' is not an FSD layer. Expected one of: {{layers}}.",
      noSlice: "'{{path}}' sits directly in '{{layer}}'. Put it in a slice.",
      noSegment: "'{{path}}' must sit in a segment ({{segments}}) or be the slice public API.",
      unknownSegment: "'{{segment}}' is not a known segment. Expected one of: {{segments}}.",
      sharedSlice: "'{{path}}' must sit in a segment of shared ({{segments}}).",
    },
  },
  createOnce: (context) => ({
    Program: (node) => {
      const location = locateFile(context.physicalFilename, readSettings(context.settings))
      if (location === null) return
      const path = location.join('/')
      const layers = LAYERS.join(', ')
      const [layer, second, third] = location

      if (layer === undefined || location.length === 1) {
        context.report({ node, messageId: 'noLayer', data: { path, layers } })
        return
      }
      if (layer === 'processes') {
        context.report({ node, messageId: 'processes' })
        return
      }
      if (!isLayer(layer)) {
        context.report({ node, messageId: 'unknownLayer', data: { layer, layers } })
        return
      }
      if (layer === 'shared') {
        const segments = [...SHARED_SEGMENTS].join(', ')
        if (location.length === 2) {
          context.report({ node, messageId: 'sharedSlice', data: { path, segments } })
        } else if (second !== undefined && !SHARED_SEGMENTS.has(second)) {
          context.report({ node, messageId: 'unknownSegment', data: { segment: second, segments } })
        }
        return
      }
      if (!isSliced(layer)) return

      const segments = [...SLICE_SEGMENTS].join(', ')
      if (location.length === 2) {
        context.report({ node, messageId: 'noSlice', data: { path, layer } })
        return
      }
      if (location.length === 3) {
        if (stripExtension(third ?? '') !== 'index') {
          context.report({ node, messageId: 'noSegment', data: { path, segments } })
        }
        return
      }
      const isCrossReference = layer === 'entities' && third === '@x'
      if (third !== undefined && !SLICE_SEGMENTS.has(third) && !isCrossReference) {
        context.report({ node, messageId: 'unknownSegment', data: { segment: third, segments } })
      }
    },
  }),
})
