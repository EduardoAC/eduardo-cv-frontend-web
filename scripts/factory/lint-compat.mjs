import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdirSync, readFileSync, readdirSync, rmSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

// ESLint's own cache key covers file content, its version and the resolved
// rule options, but not plugin code. Key the cache on everything else that can
// change a result. No compatibility rule is type-aware, so a file's result
// depends only on that file and these inputs.
const root = new URL('../../', import.meta.url)
const cwd = fileURLToPath(root)
const inputs = [
  'package-lock.json',
  'eslint.config.mjs',
  '.oxlintrc.json',
  'tsconfig.json',
]
const paths = [
  'app',
  'components',
  'lib',
  'instrumentation.ts',
  'instrumentation-client.ts',
]

const hash = createHash('sha256').update(process.version)
for (const input of inputs)
  hash.update(input).update(readFileSync(new URL(input, root)))
const key = hash.digest('hex').slice(0, 16)
const directory = new URL('generated/eslint-cache/', root)
mkdirSync(directory, { recursive: true })
for (const entry of readdirSync(directory))
  if (entry !== key) rmSync(new URL(entry, directory), { force: true })

const result = spawnSync(
  process.execPath,
  [
    'node_modules/eslint/bin/eslint.js',
    ...paths,
    '--max-warnings=0',
    ...(process.env.FACTORY_LINT_CACHE === '0'
      ? []
      : [
          '--cache',
          '--cache-strategy',
          'content',
          '--cache-location',
          fileURLToPath(new URL(key, directory)),
        ]),
  ],
  { cwd, stdio: 'inherit' },
)
if (result.error) throw result.error
process.exitCode = result.status ?? 1
