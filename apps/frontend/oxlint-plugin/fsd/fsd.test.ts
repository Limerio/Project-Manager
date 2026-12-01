import { ruleTester } from '../rule-tester.ts'
import { domainFileNames } from './rules/domain-file-names.ts'
import { explicitPublicApi } from './rules/explicit-public-api.ts'
import { importStyle } from './rules/import-style.ts'
import { layerImports } from './rules/layer-imports.ts'
import { noCrossSliceImports } from './rules/no-cross-slice-imports.ts'
import { publicApi } from './rules/public-api.ts'
import { requirePublicApi } from './rules/require-public-api.ts'
import { structure } from './rules/structure.ts'

const at = (path: string) => `/repo/src/${path}`

ruleTester.run('layer-imports', layerImports, {
  valid: [
    { code: "import { A } from '@/shared/ui/a'", filename: at('entities/task/ui/card.tsx') },
    { code: "import { A } from '@/entities/task'", filename: at('pages/board/ui/page.tsx') },
    { code: "import { A } from 'react'", filename: at('shared/ui/a.tsx') },
    { code: "import { A } from '@/pages/board'", filename: '/repo/scripts/tool.ts' },
  ],
  invalid: [
    {
      code: "import { A } from '@/features/edit'",
      filename: at('entities/task/ui/card.tsx'),
      errors: [{ messageId: 'upward' }],
    },
    {
      code: "import type { A } from '../../../pages/board'",
      filename: at('shared/ui/button/a.tsx'),
      errors: [{ messageId: 'upward' }],
    },
    {
      code: "export { A } from '@/app/router'",
      filename: at('pages/board/index.ts'),
      errors: [{ messageId: 'upward' }],
    },
    {
      code: "const load = () => import('@/pages/board')",
      filename: at('features/edit/lib/load.ts'),
      errors: [{ messageId: 'upward' }],
    },
  ],
})

ruleTester.run('no-cross-slice-imports', noCrossSliceImports, {
  valid: [
    { code: "import { A } from '../model/a'", filename: at('features/edit/ui/form.tsx') },
    { code: "import { A } from '@/shared/api'", filename: at('shared/ui/a.tsx') },
    {
      code: "import type { A } from '@/entities/user/@x/task'",
      filename: at('entities/task/model/task.ts'),
    },
  ],
  invalid: [
    {
      code: "import { A } from '@/features/move'",
      filename: at('features/edit/ui/form.tsx'),
      errors: [{ messageId: 'cross' }],
    },
    {
      code: "import { A } from '../../settings/ui/page'",
      filename: at('pages/board/ui/page.tsx'),
      errors: [{ messageId: 'cross' }],
    },
    {
      code: "import type { A } from '@/entities/user/@x/project'",
      filename: at('entities/task/model/task.ts'),
      errors: [{ messageId: 'cross' }],
    },
  ],
})

ruleTester.run('public-api', publicApi, {
  valid: [
    { code: "import { A } from '@/entities/task'", filename: at('pages/board/ui/page.tsx') },
    { code: "import { A } from '@/shared/ui/button'", filename: at('pages/board/ui/page.tsx') },
    { code: "import { A } from '@/shared/api'", filename: at('pages/board/ui/page.tsx') },
    { code: "import { A } from './generated/schema'", filename: at('shared/api/client.ts') },
    { code: "import { A } from './providers/query'", filename: at('app/main.tsx') },
  ],
  invalid: [
    {
      code: "import { A } from '@/entities/task/ui/card'",
      filename: at('pages/board/ui/page.tsx'),
      errors: [{ messageId: 'deep' }],
    },
    {
      code: "import { A } from '@/shared/api/generated/schema'",
      filename: at('pages/board/ui/page.tsx'),
      errors: [{ messageId: 'deep' }],
    },
  ],
})

ruleTester.run('import-style', importStyle, {
  valid: [
    { code: "import { A } from '../model/a'", filename: at('features/edit/ui/form.tsx') },
    { code: "import { A } from '@/shared/ui/a'", filename: at('shared/ui/b.tsx') },
  ],
  invalid: [
    {
      code: "import { A } from '../../../shared/api'",
      filename: at('features/edit/ui/form.tsx'),
      errors: [{ messageId: 'escape' }],
    },
    {
      code: "import { A } from '@/features/edit/model/a'",
      filename: at('features/edit/ui/form.tsx'),
      errors: [{ messageId: 'self' }],
    },
  ],
})

ruleTester.run('structure', structure, {
  valid: [
    { code: '', filename: at('app/main.tsx') },
    { code: '', filename: at('pages/board/index.ts') },
    { code: '', filename: at('pages/board/ui/page.tsx') },
    { code: '', filename: at('entities/user/@x/task.ts') },
    { code: '', filename: at('shared/auth/session.ts') },
    { code: '', filename: '/repo/vite.config.ts' },
  ],
  invalid: [
    { code: '', filename: at('main.tsx'), errors: [{ messageId: 'noLayer' }] },
    { code: '', filename: at('components/a.tsx'), errors: [{ messageId: 'unknownLayer' }] },
    { code: '', filename: at('processes/pay/model/a.ts'), errors: [{ messageId: 'processes' }] },
    { code: '', filename: at('pages/board.tsx'), errors: [{ messageId: 'noSlice' }] },
    { code: '', filename: at('pages/board/page.tsx'), errors: [{ messageId: 'noSegment' }] },
    { code: '', filename: at('pages/board/hooks/a.ts'), errors: [{ messageId: 'unknownSegment' }] },
    { code: '', filename: at('features/edit/@x/a.ts'), errors: [{ messageId: 'unknownSegment' }] },
    { code: '', filename: at('shared/index.ts'), errors: [{ messageId: 'sharedSlice' }] },
    { code: '', filename: at('shared/task/a.ts'), errors: [{ messageId: 'unknownSegment' }] },
  ],
})

ruleTester.run('require-public-api', requirePublicApi, {
  valid: [
    { code: '', filename: at('shared/ui/button.tsx') },
    { code: '', filename: at('app/main.tsx') },
  ],
  invalid: [
    { code: '', filename: at('pages/board/ui/page.tsx'), errors: [{ messageId: 'missing' }] },
  ],
})

ruleTester.run('explicit-public-api', explicitPublicApi, {
  valid: [
    { code: "export { A } from './ui/a'", filename: at('pages/board/index.ts') },
    { code: "export type { A } from './model/a'", filename: at('entities/task/index.ts') },
    { code: "export * from './a'", filename: at('pages/board/ui/page.ts') },
  ],
  invalid: [
    {
      code: "export * from './ui/a'",
      filename: at('pages/board/index.ts'),
      errors: [{ messageId: 'wildcard' }],
    },
    {
      code: 'export const a = 1',
      filename: at('shared/api/index.ts'),
      errors: [{ messageId: 'logic' }],
    },
  ],
})

ruleTester.run('domain-file-names', domainFileNames, {
  valid: [
    { code: '', filename: at('entities/task/model/task.ts') },
    { code: '', filename: '/repo/scripts/utils.ts' },
  ],
  invalid: [
    {
      code: '',
      filename: at('entities/task/model/types.ts'),
      errors: [{ messageId: 'technical' }],
    },
    { code: '', filename: at('shared/lib/utils.ts'), errors: [{ messageId: 'technical' }] },
  ],
})
