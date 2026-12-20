import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'
import { supportGlobs, uiTestGlob } from './scripts/factory/test-groups.mjs'

export default defineConfig({
  resolve: { alias: { '@': fileURLToPath(new URL('.', import.meta.url)) } },
  test: {
    environment: 'jsdom',
    include: [uiTestGlob],
    exclude: supportGlobs,
  },
})
