import fs from 'node:fs/promises'
import path from 'node:path'
import { pathToFileURL } from 'node:url'

import openapiTS, { astToString } from 'openapi-typescript'
import ts from 'typescript'

const BINARY = ts.factory.createTypeReferenceNode('Blob')

const BANNER = `// Generated from the backend OpenAPI contract. Do not edit: run \`pnpm openapi\`.\n\n`

export interface GenerateOptions {
  input: string
  output: string
}

export const generate = async ({ input, output }: GenerateOptions): Promise<boolean> => {
  const ast = await openapiTS(pathToFileURL(path.resolve(input)), {
    rootTypes: true,
    rootTypesNoSchemaPrefix: true,
    transform: (schema) => ('format' in schema && schema.format === 'binary' ? BINARY : undefined),
  })
  const next = BANNER + astToString(ast)
  const current = await fs.readFile(output, 'utf8').catch(() => null)
  if (current === next) return false
  await fs.mkdir(path.dirname(output), { recursive: true })
  await fs.writeFile(output, next)
  return true
}
