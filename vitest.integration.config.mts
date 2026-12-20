import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'
import { supportGlobs, uiTestGlob } from './scripts/factory/test-groups.mjs'

export default defineConfig({
  resolve: { alias: { '@': fileURLToPath(new URL('.', import.meta.url)) } },
  test: {
    environment: 'jsdom',
    include: [uiTestGlob],
    exclude: supportGlobs,
    // Full validation runs this group beside CPU-heavy gates. A user-event flow
    // took 5.4 s under that load, past Vitest's 5 s default.
    testTimeout: 15_000,
  },
})
