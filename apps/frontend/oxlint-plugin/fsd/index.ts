import { definePlugin } from '@oxlint/plugins'

import { domainFileNames } from './rules/domain-file-names.ts'
import { explicitPublicApi } from './rules/explicit-public-api.ts'
import { importStyle } from './rules/import-style.ts'
import { layerImports } from './rules/layer-imports.ts'
import { noCrossSliceImports } from './rules/no-cross-slice-imports.ts'
import { publicApi } from './rules/public-api.ts'
import { requirePublicApi } from './rules/require-public-api.ts'
import { structure } from './rules/structure.ts'

export default definePlugin({
  meta: { name: 'fsd' },
  rules: {
    'domain-file-names': domainFileNames,
    'explicit-public-api': explicitPublicApi,
    'import-style': importStyle,
    'layer-imports': layerImports,
    'no-cross-slice-imports': noCrossSliceImports,
    'public-api': publicApi,
    'require-public-api': requirePublicApi,
    structure,
  },
})
