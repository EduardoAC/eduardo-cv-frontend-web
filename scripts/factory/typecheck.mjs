import { spawnSync } from 'node:child_process'
import { mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const root = new URL('../../', import.meta.url)
const cwd = fileURLToPath(root)

function run(entry, args, env = process.env) {
  const child = spawnSync(process.execPath, [entry, ...args], {
    cwd,
    env,
    stdio: 'inherit',
  })
  if (child.error) throw child.error
  process.exitCode = child.status ?? 1
}

function checkGeneratedRoutes() {
  const declaration = readFileSync(new URL('next-env.d.ts', root), 'utf8')
  const match = declaration.match(
    /^import ["']\.\/((?:dist|\.next)\/types)\/routes\.d\.ts["'];?\r?$/m,
  )
  if (!match)
    throw new Error('next-env.d.ts does not identify generated routes')
  for (const name of ['routes.d.ts', 'validator.ts']) {
    const path = `${match[1]}/${name}`
    if (!statSync(new URL(path, root), { throwIfNoEntry: false })?.isFile()) {
      throw new Error(`Missing generated route input: ${path}`)
    }
  }
}

try {
  if (process.argv[2] === 'prepare') {
    // Next may add defaults to its project config. Give typegen an ignored copy.
    mkdirSync(new URL('generated/', root), { recursive: true })
    writeFileSync(
      new URL('generated/next-typegen.tsconfig.json', root),
      '{"extends":"../tsconfig.json"}\n',
    )
    // The build uses webpack, and next.config.js sets webpack-only options such as
    // experimental.cssChunking: false, which Turbopack validation rejects.
    run('node_modules/next/dist/bin/next', ['typegen', '--webpack'], {
      ...process.env,
      FACTORY_TYPEGEN: '1',
    })
  } else if (process.argv[2] === 'app') {
    checkGeneratedRoutes()
    run('node_modules/@typescript/native/bin/tsc', ['--noEmit'])
  } else {
    throw new Error('Expected typecheck mode prepare or app')
  }
} catch (error) {
  console.error(
    `[typecheck] ${error.message}. Run npm run typecheck or prepare a fresh build.`,
  )
  process.exitCode = 1
}
