#!/usr/bin/env node
import { generate } from './generate.ts'

const [input, output] = process.argv.slice(2)
if (input === undefined || output === undefined) {
  throw new Error('usage: openapi-codegen <openapi.json> <schema.d.ts>')
}

const changed = await generate({ input, output })
process.stdout.write(`${output} ${changed ? 'updated' : 'is up to date'}\n`)
