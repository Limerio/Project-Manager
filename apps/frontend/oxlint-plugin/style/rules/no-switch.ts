import { defineRule } from '@oxlint/plugins'

export const noSwitch = defineRule({
  meta: {
    type: 'suggestion',
    docs: { description: 'Forbid switch statements' },
    messages: { switch: 'Use a lookup object or early returns instead of a switch.' },
  },
  createOnce: (context) => ({
    SwitchStatement: (node) => context.report({ node, messageId: 'switch' }),
  }),
})
