import { defineRule, type ESTree } from '@oxlint/plugins'

const isMethod = (node: ESTree.Node): boolean => {
  const { parent } = node
  if (parent?.type === 'MethodDefinition') return true
  return parent?.type === 'Property' && (parent.method || parent.kind !== 'init')
}

export const arrowFunctionsOnly = defineRule({
  meta: {
    type: 'suggestion',
    docs: { description: 'Require arrow functions, except where the language forbids them' },
    messages: { arrow: 'Use an arrow function.' },
  },
  createOnce: (context) => {
    const check = (node: ESTree.Function) => {
      if (node.generator || isMethod(node)) return
      context.report({ node, messageId: 'arrow' })
    }
    return { FunctionDeclaration: check, FunctionExpression: check }
  },
})
