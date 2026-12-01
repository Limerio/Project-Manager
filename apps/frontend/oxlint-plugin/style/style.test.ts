import { ruleTester } from '../rule-tester.ts'
import { arrowFunctionsOnly } from './rules/arrow-functions-only.ts'
import { noComments } from './rules/no-comments.ts'
import { noSwitch } from './rules/no-switch.ts'

ruleTester.run('arrow-functions-only', arrowFunctionsOnly, {
  valid: [
    'const a = () => 1',
    'const a = { method() {}, get value() { return 1 } }',
    'class A { constructor() {} method() {} }',
    'function* values() { yield 1 }',
    'declare function a(): void',
  ],
  invalid: [
    { code: 'function a() {}', errors: [{ messageId: 'arrow' }] },
    { code: 'export default function a() {}', errors: [{ messageId: 'arrow' }] },
    { code: 'const a = function () {}', errors: [{ messageId: 'arrow' }] },
    { code: 'const a = { b: function () {} }', errors: [{ messageId: 'arrow' }] },
  ],
})

ruleTester.run('no-switch', noSwitch, {
  valid: ['const a = { b: 1 }[key]'],
  invalid: [{ code: 'switch (a) { default: }', errors: [{ messageId: 'switch' }] }],
})

ruleTester.run('no-comments', noComments, {
  valid: [
    'const url = "https://example.com" + `/* text */`',
    '// oxlint-disable-next-line no-console -- reason\nconst a = 1',
    '// @ts-expect-error missing types\nconst a = 1',
    '/// <reference types="vite/client" />',
    '#!/usr/bin/env node\nconst a = 1',
  ],
  invalid: [
    {
      code: 'const a = 1\n// note\nconst b = 2\n',
      output: 'const a = 1\nconst b = 2\n',
      errors: [{ messageId: 'comment' }],
    },
    {
      code: '/**\n * Docs.\n */\nconst a = 1 // trailing\n',
      output: 'const a = 1\n',
      errors: [{ messageId: 'comment' }, { messageId: 'comment' }],
    },
    {
      code: 'const a = /* inline */ 1\n',
      output: 'const a =  1\n',
      errors: [{ messageId: 'comment' }],
    },
    {
      code: 'const a = (\n  <b>\n    {/* note */}\n    text\n  </b>\n)\n',
      output: 'const a = (\n  <b>\n    text\n  </b>\n)\n',
      errors: [{ messageId: 'comment' }],
    },
  ],
})
