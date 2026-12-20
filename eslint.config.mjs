import { fileURLToPath } from 'node:url'
import { defineConfig } from 'eslint/config'
import nextVitals from 'eslint-config-next/core-web-vitals'
import nextTypescript from 'eslint-config-next/typescript'
import oxlint from 'eslint-plugin-oxlint'

export default defineConfig([
  {
    ignores: [
      '.next/**',
      'dist/**',
      'generated/**',
      '.lostpixel/**',
      'node_modules/**',
    ],
  },
  ...nextVitals,
  ...nextTypescript,
  ...(await oxlint.buildFromConfigFile(
    fileURLToPath(new URL('./.oxlintrc.json', import.meta.url)),
  )),
])
