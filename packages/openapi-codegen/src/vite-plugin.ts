import path from 'node:path'

import type { Plugin } from 'vite'

import { generate, type GenerateOptions } from './generate.ts'

export const openapiCodegen = (options: GenerateOptions): Plugin => ({
  name: 'openapi-codegen',
  apply: 'serve',
  configureServer: async (server) => {
    const input = path.resolve(server.config.root, options.input)
    const output = path.resolve(server.config.root, options.output)
    const { logger } = server.config

    const sync = async () => {
      try {
        const changed = await generate({ input, output })
        if (changed) logger.info('API types updated', { timestamp: true })
      } catch (error) {
        logger.error(`API types generation failed: ${String(error)}`, { timestamp: true })
      }
    }

    await sync()
    server.watcher.add(input)
    const onChange = (file: string) => {
      if (path.resolve(file) === input) void sync()
    }
    server.watcher.on('add', onChange)
    server.watcher.on('change', onChange)
  },
})
