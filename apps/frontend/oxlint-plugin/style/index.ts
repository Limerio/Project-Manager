import { definePlugin } from '@oxlint/plugins'

import { arrowFunctionsOnly } from './rules/arrow-functions-only.ts'
import { noComments } from './rules/no-comments.ts'
import { noSwitch } from './rules/no-switch.ts'

export default definePlugin({
  meta: { name: 'style' },
  rules: {
    'arrow-functions-only': arrowFunctionsOnly,
    'no-comments': noComments,
    'no-switch': noSwitch,
  },
})
