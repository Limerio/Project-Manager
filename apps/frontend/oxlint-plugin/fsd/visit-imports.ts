import type { Context, ESTree, VisitorWithHooks } from '@oxlint/plugins'

import {
  layerOf,
  locateFile,
  readSettings,
  resolveImport,
  type FsdPath,
  type Layer,
  type ResolvedImport,
} from './location.ts'

export interface ImportEdge {
  node: ESTree.Node
  source: string
  from: FsdPath
  fromLayer: Layer
  to: ResolvedImport
  toLayer: Layer
}

export const visitImports = (
  context: Context,
  onImport: (edge: ImportEdge) => void,
): VisitorWithHooks => {
  const check = (node: ESTree.Node | null | undefined) => {
    if (node?.type !== 'Literal' || typeof node.value !== 'string') return
    const settings = readSettings(context.settings)
    const from = locateFile(context.physicalFilename, settings)
    const to = resolveImport(node.value, context.physicalFilename, settings)
    if (from === null || to === null) return
    const fromLayer = layerOf(from)
    const toLayer = layerOf(to.path)
    if (fromLayer === null || toLayer === null) return
    onImport({ node, source: node.value, from, fromLayer, to, toLayer })
  }

  return {
    ImportDeclaration: (node) => check(node.source),
    ExportNamedDeclaration: (node) => check(node.source),
    ExportAllDeclaration: (node) => check(node.source),
    ImportExpression: (node) => check(node.source),
    TSImportType: (node) => check(node.source),
  }
}
