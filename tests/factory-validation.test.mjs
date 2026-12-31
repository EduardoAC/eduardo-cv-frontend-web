import assert from 'node:assert/strict'
import { execFileSync, spawn, spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { once } from 'node:events'
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { setTimeout as delay } from 'node:timers/promises'

const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm'
const entry = new URL('../scripts/factory/validate.mjs', import.meta.url)
const names = [
  'format:check',
  'lint:native',
  'lint:compat',
  'knip',
  'worker:typecheck',
  'test:service-worker',
  'prebuild',
  'build',
  'postbuild',
  'typecheck:app',
  'test:browser',
  'test:integration:node',
  'test:integration:ui',
  'test:seo',
  'seo:verify',
  'generate-csp-hashes',
]
const complete = /^\[validation\] Complete$/m
const fallback = /Running full validation:/
const packageScripts = JSON.parse(
  readFileSync(new URL('../package.json', import.meta.url), 'utf8'),
).scripts

function checkout(t) {
  const root = mkdtempSync(join(tmpdir(), 'factory-validation-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  for (const directory of [
    'scripts/factory',
    'tests',
    'workers/legacy-site-redirect/src',
  ]) {
    mkdirSync(join(root, directory), { recursive: true })
  }
  copyFileSync(entry, join(root, 'scripts/factory/validate.mjs'))
  for (const name of [
    'test-groups.mjs',
    'run-tests.mjs',
    'agent-session.mjs',
  ]) {
    copyFileSync(
      new URL(`../scripts/factory/${name}`, import.meta.url),
      join(root, 'scripts/factory', name),
    )
  }
  const scripts = Object.fromEntries(
    names.map((name) => [name, `node gate.mjs ${name}`]),
  )
  Object.assign(scripts, {
    'validate:fast': 'node scripts/factory/validate.mjs fast',
    'validate:impacted': 'node scripts/factory/validate.mjs impacted',
    'validate:full': 'node scripts/factory/validate.mjs full',
    'validate:visual': 'node scripts/factory/validate.mjs visual',
    test: 'node scripts/factory/validate.mjs tests',
    'test:integration': 'node gate.mjs test:integration',
    'test:factory': packageScripts['test:factory'],
    serve: 'node gate.mjs serve',
    'lost-pixel': 'node gate.mjs lost-pixel',
  })
  writeFileSync(
    join(root, 'package.json'),
    JSON.stringify({ private: true, scripts }),
  )
  writeFileSync(join(root, '.gitignore'), 'generated/\nevents.log\n')
  writeFileSync(join(root, 'package-lock.json'), '{}')
  writeFileSync(
    join(root, 'workers/legacy-site-redirect/src/index.mjs'),
    'export {}\n',
  )
  writeFileSync(
    join(root, 'gate.mjs'),
    `import { appendFileSync } from 'node:fs'
const name = process.argv[2]
appendFileSync('events.log', name + '\\n')
if (name === 'build' || name === 'test:browser' || name === 'test:integration:node') {
  console.log(name + ' base ' + process.env.SPEAKER_BASE_REF)
}
if (name === 'serve') {
  console.log('Accepting connections at http://0.0.0.0:30001')
  setInterval(() => {}, 1000)
}
if (process.env.FAIL_GATE === name) {
  console.error('intentional gate failure: ' + name)
  process.exit(9)
}
if (process.env.HOLD_GATE === name) setInterval(() => {}, 1000)
`,
  )
  const goodTest = `import test from 'node:test'
import assert from 'node:assert/strict'
test('consumer contract', () => assert.equal(308, 308))
`
  const factoryTest = join(root, 'tests/factory-probe.test.mjs')
  writeFileSync(factoryTest, goodTest)
  writeFileSync(join(root, 'tests/mentor-release.test.mjs'), goodTest)
  writeFileSync(
    join(root, 'tests/speaker-browser.test.mjs'),
    goodTest.replace('consumer contract', 'organisers can open the fixture'),
  )
  const git = (...args) =>
    execFileSync('git', args, { cwd: root, stdio: 'pipe' })
  git('init', '-q')
  git('add', '.')
  git(
    '-c',
    'user.name=Fixture',
    '-c',
    'user.email=fixture@example.test',
    'commit',
    '-qm',
    'Baseline',
  )
  git(
    '-c',
    'user.name=Fixture',
    '-c',
    'user.email=fixture@example.test',
    'commit',
    '--allow-empty',
    '-qm',
    'Candidate',
  )

  const env = {
    ...process.env,
    SPEAKER_BASE_REF: 'HEAD',
    // Most cases assert child output. Compact output has its own cases.
    FACTORY_VALIDATION_VERBOSE: '1',
    FAIL_GATE: '',
    HOLD_GATE: '',
  }
  const run = (script, args = [], overrides = {}) =>
    spawnSync(npm, ['run', script, '--', ...args], {
      cwd: root,
      env: { ...env, ...overrides },
      encoding: 'utf8',
      timeout: 10000,
    })
  return {
    root,
    factoryTest,
    goodTest,
    run,
    env,
    calls() {
      const file = join(root, 'events.log')
      return existsSync(file)
        ? readFileSync(file, 'utf8').trim().split('\n')
        : []
    },
  }
}

function assertIncomplete(result, status) {
  assert.ifError(result.error)
  assert.equal(result.status, status, result.stdout + result.stderr)
  assert.doesNotMatch(result.stdout, complete)
  assert.match(result.stderr, /\[validation\] Incomplete:/)
}

const compact = { FACTORY_VALIDATION_VERBOSE: '' }
const latest = (fixture) =>
  JSON.parse(
    readFileSync(
      join(fixture.root, 'generated/validation/latest.json'),
      'utf8',
    ),
  )

test('compact full validation prints one line per gate and keeps child output in logs', (t) => {
  const fixture = checkout(t)
  const result = fixture.run('validate:full', [], compact)
  assert.equal(result.status, 0, result.stdout + result.stderr)
  assert.match(result.stdout, complete)
  assert.doesNotMatch(result.stdout, /build base|START /)
  const summary = latest(fixture)
  assert.equal(summary.status, 'complete')
  assert.ok(summary.gates.length > 10, `${summary.gates.length} gates`)
  for (const gate of summary.gates) {
    assert.equal(gate.status, 'PASS')
    // test:factory runs the real runner in the fixture, so it records no event.
    if (gate.name !== 'test:factory')
      assert.ok(fixture.calls().includes(gate.name), gate.name)
    assert.match(result.stdout, new RegExp(`PASS ${gate.name} \\(`))
    assert.ok(existsSync(join(fixture.root, gate.log)), gate.log)
  }
  const build = summary.gates.find(({ name }) => name === 'build')
  assert.match(
    readFileSync(join(fixture.root, build.log), 'utf8'),
    /build base HEAD$/m,
  )
})

test('compact validation shows the failing gate excerpt, log and exit code', (t) => {
  const fixture = checkout(t)
  const result = fixture.run('validate:fast', [], {
    ...compact,
    FAIL_GATE: 'lint:native',
  })
  assertIncomplete(result, 9)
  assert.match(result.stdout, /FAIL lint:native \(.*; 9\)/)
  assert.match(result.stdout, /intentional gate failure: lint:native/)
  assert.match(result.stdout, /lint:native log: generated\/validation\//)
  const summary = latest(fixture)
  assert.equal(summary.status, 'incomplete')
  assert.deepEqual(
    summary.gates.map(({ name, status }) => [name, status]).sort(),
    [
      ['format:check', 'PASS'],
      ['knip', 'PASS'],
      ['lint:native', 'FAIL'],
    ],
  )
})

test('compact runs keep the five newest validation logs', (t) => {
  const fixture = checkout(t)
  for (let run = 0; run < 7; run += 1)
    assert.equal(fixture.run('validate:fast', [], compact).status, 0)
  const runs = readdirSync(join(fixture.root, 'generated/validation'), {
    withFileTypes: true,
  }).filter((entry) => entry.isDirectory())
  assert.equal(runs.length, 5)
  assert.equal(latest(fixture).status, 'complete')
  // A run whose process is still alive keeps its log, however old.
  const live = join(fixture.root, `generated/validation/0000-${process.pid}`)
  mkdirSync(live)
  assert.equal(fixture.run('validate:fast', [], compact).status, 0)
  assert.ok(existsSync(live), 'live run log removed')
})

test('an early failure replaces the previous summary', (t) => {
  const fixture = checkout(t)
  assert.equal(fixture.run('validate:fast', [], compact).status, 0)
  mkdirSync(join(fixture.root, 'generated/.factory-validation-lock'))
  const result = fixture.run('validate:full', [], compact)
  assertIncomplete(result, 1)
  const summary = latest(fixture)
  assert.equal(summary.mode, 'full')
  assert.equal(summary.status, 'incomplete')
  assert.deepEqual(summary.gates, [])
})

test('compact test output reports counts on success and only failures otherwise', (t) => {
  const fixture = checkout(t)
  const passed = fixture.run('test:factory', [], compact)
  assert.equal(passed.status, 0, passed.stdout + passed.stderr)
  assert.match(passed.stdout, /\[tests\] factory: 1 passed in 1 files/)
  assert.doesNotMatch(passed.stdout, /consumer contract/)
  writeFileSync(
    fixture.factoryTest,
    fixture.goodTest.replace('308, 308', '307, 308') +
      "test('second contract', () => assert.ok(true))\n",
  )
  const failed = fixture.run('test:factory', [], compact)
  assert.equal(failed.status, 1, failed.stdout + failed.stderr)
  assert.match(failed.stdout, /failing tests:[\s\S]*consumer contract/)
  assert.match(failed.stdout, /307 !== 308/)
  assert.doesNotMatch(failed.stdout, /second contract|node:internal/)
})

test('fast CLI propagates a gate error and reruns the same checkout', (t) => {
  const fixture = checkout(t)
  const focused = ['tests/factory-probe.test.mjs']
  const passed = fixture.run('validate:fast', focused)
  assert.equal(passed.status, 0, passed.stderr)
  assert.match(passed.stdout, /consumer contract/)
  assert.match(passed.stdout, complete)
  assert.deepEqual(fixture.calls().sort(), [
    'format:check',
    'knip',
    'lint:native',
  ])

  const failed = fixture.run('validate:fast', focused, {
    FAIL_GATE: 'format:check',
  })
  assertIncomplete(failed, 9)
  assert.match(failed.stderr, /intentional gate failure: format:check/)
  assert.equal(
    fixture.calls().filter((call) => call === 'format:check').length,
    2,
  )
})

test('impacted CLI runs the owning integration suite and responds to working-tree dependencies', (t) => {
  const fixture = checkout(t)
  const base = ['--base', 'HEAD']
  assert.match(
    fixture.run('validate:impacted', base).stdout,
    /Impacted suites: none/,
  )

  writeFileSync(
    fixture.factoryTest,
    fixture.goodTest.replace('308, 308', '307, 308'),
  )
  const failed = fixture.run('validate:impacted', base)
  assertIncomplete(failed, 1)
  assert.match(failed.stdout, /Impacted suites: test:factory/)
  assert.match(failed.stdout, /307/)
  assert.doesNotMatch(failed.stdout, /START build/)
  writeFileSync(fixture.factoryTest, fixture.goodTest)

  writeFileSync(
    join(fixture.root, 'workers/legacy-site-redirect/src/index.mjs'),
    'export const changed = true\n',
  )
  const worker = fixture.run('validate:impacted', base)
  assert.equal(worker.status, 0, worker.stderr)
  assert.match(worker.stdout, /Impacted suites: test:service-worker/)

  writeFileSync(
    join(fixture.root, 'package-lock.json'),
    '{"lockfileVersion":3}',
  )
  for (const args of [base, ['--base', 'missing-ref']]) {
    const broad = fixture.run('validate:impacted', args, { FAIL_GATE: 'build' })
    assert.match(broad.stdout, fallback)
    assertIncomplete(broad, 9)
    assert.match(broad.stderr, /intentional gate failure: build/)
  }
})

test('deployment profile runs mandatory checks and protects npm build lifecycles', (t) => {
  const fixture = checkout(t)
  const result = fixture.run('validate:full', ['--deploy'], {
    npm_config_ignore_scripts: 'true',
    SPEAKER_BASE_REF: '',
  })
  assert.equal(result.status, 0, result.stderr)
  assert.match(result.stdout, complete)
  assert.match(result.stdout, /build base HEAD\^1/)
  assert.match(result.stdout, /test:browser base HEAD\^1/)
  assert.match(result.stdout, /test:integration:node base HEAD\^1/)
  for (const gate of names)
    assert.ok(fixture.calls().includes(gate), `Missing ${gate}`)
  const phases = fixture
    .calls()
    .filter((name) =>
      ['prebuild', 'build', 'postbuild', 'typecheck:app'].includes(name),
    )
  assert.deepEqual(phases, ['prebuild', 'build', 'postbuild', 'typecheck:app'])
  assert.doesNotMatch(result.stdout, /START (visual preview|lost-pixel)/)
})

test('test discovery includes new nested tests and rejects empty groups and focus', (t) => {
  const fixture = checkout(t)
  const dir = join(fixture.root, 'tests/nested')
  mkdirSync(dir)
  const nested = join(dir, 'factory-added.test.mjs')
  const added = fixture.goodTest.replace(
    'consumer contract',
    'nested tracked contract',
  )
  writeFileSync(nested, added.replace('308, 308', '307, 308'))
  const discovery = fixture.run('validate:impacted', ['--base', 'HEAD'])
  assertIncomplete(discovery, 1)
  assert.match(discovery.stdout, /Impacted suites: test:factory/)
  assert.match(discovery.stdout, /nested tracked contract/)
  writeFileSync(nested, added)
  const passed = fixture.run('test:factory')
  assert.equal(passed.status, 0, passed.stderr)
  assert.equal(passed.stdout.match(/nested tracked contract/g)?.length, 1)

  const unmatched = fixture.run('test:factory', [
    '--test-name-pattern=unknown case',
  ])
  assert.equal(unmatched.status, 1, unmatched.stdout + unmatched.stderr)
  assert.match(unmatched.stderr, /No test cases executed/)
  rmSync(nested)
  rmSync(fixture.factoryTest)
  const empty = fixture.run('test:factory')
  assert.equal(empty.status, 1, empty.stdout + empty.stderr)
  assert.match(empty.stderr, /No test files discovered/)
})

test('discovery rejects a test file that no runner owns', (t) => {
  const fixture = checkout(t)
  for (const orphan of ['tests/widget.test.tsx', 'tests/deep/api.spec.mjs']) {
    mkdirSync(dirname(join(fixture.root, orphan)), { recursive: true })
    writeFileSync(join(fixture.root, orphan), 'export {}\n')
    const result = fixture.run('test:factory')
    assert.equal(result.status, 1, result.stdout + result.stderr)
    assert.match(
      result.stderr,
      new RegExp(`No validation group owns ${orphan}`),
    )
    assert.doesNotMatch(result.stdout, /consumer contract/)
    rmSync(join(fixture.root, orphan))
  }
  const fixtureSupport = join(fixture.root, 'tests/fixtures/sample.test.tsx')
  mkdirSync(dirname(fixtureSupport), { recursive: true })
  writeFileSync(fixtureSupport, 'export {}\n')
  const ignored = fixture.run('test:factory')
  assert.equal(ignored.status, 0, ignored.stdout + ignored.stderr)
})

test('focused fast validation rejects a UI test that the Node runner cannot run', (t) => {
  const fixture = checkout(t)
  const ui = 'tests/integration/form.test.tsx'
  mkdirSync(dirname(join(fixture.root, ui)), { recursive: true })
  writeFileSync(join(fixture.root, ui), 'export {}\n')
  const result = spawnSync(
    process.execPath,
    ['scripts/factory/run-tests.mjs', 'files', ui],
    { cwd: fixture.root, encoding: 'utf8' },
  )
  assert.equal(result.status, 1, result.stdout + result.stderr)
  assert.match(result.stderr, /Usage: run-tests/)
})

test('canonical test runs each behavioral group once without the opt-in visual gate', (t) => {
  const fixture = checkout(t)
  const result = fixture.run('test')
  assert.equal(result.status, 0, result.stdout + result.stderr)
  assert.match(result.stdout, complete)
  assert.match(result.stdout, /consumer contract/)
  assert.deepEqual(fixture.calls().sort(), [
    'test:browser',
    'test:integration',
    'test:seo',
    'test:service-worker',
  ])
})

test('impacted discovery selects only UI integration for a nested UI case', (t) => {
  const fixture = checkout(t)
  const dir = join(fixture.root, 'tests/integration/newsletter/nested')
  mkdirSync(dir, { recursive: true })
  writeFileSync(join(dir, 'new.test.tsx'), 'export {}\n')
  const result = fixture.run('validate:impacted', ['--base', 'HEAD'])
  assert.equal(result.status, 0, result.stderr + result.stdout)
  assert.match(result.stdout, /Impacted suites: test:integration:ui/)
  assert.deepEqual(fixture.calls().sort(), [
    'format:check',
    'knip',
    'lint:native',
    'test:integration:ui',
  ])
})

test('canonical typecheck enforces both compiler projects and their prepared inputs', (t) => {
  const fixture = checkout(t)
  const manifest = join(fixture.root, 'package.json')
  const pkg = JSON.parse(readFileSync(manifest, 'utf8'))
  for (const name of ['typecheck', 'typecheck:app', 'worker:typecheck']) {
    pkg.scripts[name] = packageScripts[name]
  }
  pkg.scripts['typecheck:prepare'] = 'node prepare.mjs'
  writeFileSync(manifest, JSON.stringify(pkg))
  copyFileSync(
    new URL('../scripts/factory/typecheck.mjs', import.meta.url),
    join(fixture.root, 'scripts/factory/typecheck.mjs'),
  )
  symlinkSync(
    new URL('../node_modules/', import.meta.url),
    join(fixture.root, 'node_modules'),
    'junction',
  )
  writeFileSync(
    join(fixture.root, 'prepare.mjs'),
    `import { mkdirSync, writeFileSync } from 'node:fs'
mkdirSync('dist/types', { recursive: true })
writeFileSync('next-env.d.ts', 'import "./dist/types/routes.d.ts"\\n')
writeFileSync('dist/types/routes.d.ts', 'export {}\\n')
writeFileSync('dist/types/validator.ts', 'export {}\\n')
`,
  )
  writeFileSync(
    join(fixture.root, 'tsconfig.json'),
    JSON.stringify({
      compilerOptions: { strict: true, types: [] },
      include: ['next-env.d.ts', 'app.ts', 'dist/types/**/*.ts'],
    }),
  )
  // worker:typecheck checks both Workers; the contact one stays a clean stub here.
  for (const name of ['subscription-handler', 'contact-handler']) {
    mkdirSync(join(fixture.root, `workers/${name}/src`), { recursive: true })
    writeFileSync(
      join(fixture.root, `workers/${name}/tsconfig.json`),
      JSON.stringify({
        compilerOptions: { strict: true, types: [], lib: ['ES2020'] },
        include: ['src/**/*'],
      }),
    )
  }
  writeFileSync(
    join(fixture.root, 'workers/contact-handler/src/index.ts'),
    'export const good = 1\n',
  )
  const app = join(fixture.root, 'app.ts')
  const worker = join(fixture.root, 'workers/subscription-handler/src/index.ts')
  writeFileSync(app, 'export const good = document\n')
  writeFileSync(worker, 'export const good = 1\n')
  const missing = fixture.run('typecheck:app')
  assert.notEqual(missing.status, 0)
  assert.match(missing.stderr, /next-env\.d\.ts/)
  writeFileSync(
    join(fixture.root, 'next-env.d.ts'),
    'import "./dist/types/routes.d.ts"\n',
  )
  const missingRoutes = fixture.run('typecheck:app')
  assert.notEqual(missingRoutes.status, 0)
  assert.match(missingRoutes.stderr, /Missing generated route input/)

  writeFileSync(worker, 'export const bad = document\n')
  const workerFailure = fixture.run('typecheck')
  assert.notEqual(workerFailure.status, 0)
  assert.match(
    workerFailure.stdout,
    /workers\/subscription-handler\/src\/index\.ts.*error TS/,
  )

  writeFileSync(worker, 'export const good = 1\n')
  writeFileSync(app, 'export const bad: number = "wrong"\n')
  const appFailure = fixture.run('typecheck')
  assert.notEqual(appFailure.status, 0)
  assert.match(appFailure.stdout, /app\.ts.*TS2322/)

  writeFileSync(app, 'export const good = document\n')
  const recovered = fixture.run('typecheck')
  assert.equal(recovered.status, 0, recovered.stderr + recovered.stdout)
})

test('the CSP command reports inline hashes only after reading the export', (t) => {
  const fixture = checkout(t)
  const manifest = join(fixture.root, 'package.json')
  const pkg = JSON.parse(readFileSync(manifest, 'utf8'))
  pkg.scripts['generate-csp-hashes'] = 'node scripts/generate-csp-hashes.ts'
  writeFileSync(manifest, JSON.stringify(pkg))
  copyFileSync(
    new URL('../scripts/generate-csp-hashes.ts', import.meta.url),
    join(fixture.root, 'scripts/generate-csp-hashes.ts'),
  )

  const missing = fixture.run('generate-csp-hashes')
  assert.notEqual(missing.status, 0, missing.stdout)
  assert.doesNotMatch(missing.stdout, /script-src/)
  mkdirSync(join(fixture.root, 'dist'))
  const inline = '\n  console.log("fixture")\n'
  writeFileSync(
    join(fixture.root, 'dist/index.html'),
    `<script>${inline}</script>`,
  )
  const result = fixture.run('generate-csp-hashes')
  assert.equal(result.status, 0, result.stderr)
  const expected = createHash('sha256').update(inline).digest('base64')
  assert.ok(result.stdout.includes(`'sha256-${expected}'`), result.stdout)
})

test('local full validation completes without the opt-in visual gate', (t) => {
  const fixture = checkout(t)
  const result = fixture.run('validate:full')
  assert.equal(result.status, 0, result.stdout + result.stderr)
  assert.match(result.stdout, complete)
  assert.ok(!fixture.calls().includes('serve'))
  assert.ok(!fixture.calls().includes('lost-pixel'))
})

// The suite itself can run inside an agent session, so each case sets every agent variable.
const noAgent = {
  CLAUDECODE: '',
  CODEX_THREAD_ID: '',
  AI_AGENT: '',
  FACTORY_ALLOW_LOST_PIXEL: '',
}

for (const [session, env] of [
  ['outside an agent session', noAgent],
  [
    'in an agent session the owner opted in',
    { ...noAgent, CLAUDECODE: '1', FACTORY_ALLOW_LOST_PIXEL: '1' },
  ],
]) {
  test(`the opt-in visual check ${session} rejects the wrong preview without rebuilding`, (t) => {
    const fixture = checkout(t)
    const result = fixture.run('validate:visual', [], env)
    assertIncomplete(result, 1)
    assert.match(result.stderr, /Visual preview bound port 30001/)
    assert.deepEqual(fixture.calls(), ['serve'])
  })
}

for (const agent of ['CLAUDECODE', 'CODEX_THREAD_ID', 'AI_AGENT']) {
  test(`an AI agent session (${agent}) skips the visual check before starting a preview`, (t) => {
    const fixture = checkout(t)
    const result = fixture.run('validate:visual', [], {
      ...noAgent,
      [agent]: '1',
    })
    assert.equal(result.status, 0, result.stdout + result.stderr)
    assert.match(result.stdout, /Skipped Lost Pixel in an AI agent session/)
    assert.doesNotMatch(result.stdout, complete)
    assert.deepEqual(fixture.calls(), [])
    assert.equal(latest(fixture).status, 'skipped')
  })
}

test('the Lost Pixel script skips in an AI agent session without launching it', () => {
  const result = spawnSync(
    process.execPath,
    [
      fileURLToPath(
        new URL('../scripts/factory/lost-pixel.mjs', import.meta.url),
      ),
    ],
    {
      env: { ...process.env, ...noAgent, CLAUDECODE: '1' },
      encoding: 'utf8',
      timeout: 10000,
    },
  )
  assert.equal(result.status, 0, result.stdout + result.stderr)
  assert.match(result.stdout, /\[lost-pixel\] Skipped Lost Pixel/)
})

test(
  'an interrupted validation releases its checkout and cannot report completion',
  {
    skip: process.platform === 'win32',
    timeout: 15000,
  },
  async (t) => {
    const fixture = checkout(t)
    const child = spawn(npm, ['run', 'validate:full', '--', '--deploy'], {
      cwd: fixture.root,
      env: { ...fixture.env, HOLD_GATE: 'build' },
      detached: true,
      stdio: ['ignore', 'pipe', 'pipe'],
    })
    t.after(() => {
      if (child.exitCode === null && child.signalCode === null)
        process.kill(-child.pid, 'SIGKILL')
    })
    let output = ''
    child.stdout.setEncoding('utf8').on('data', (data) => {
      output += data
    })
    child.stderr.setEncoding('utf8').on('data', (data) => {
      output += data
    })
    const closed = once(child, 'close')
    for (
      let attempt = 0;
      attempt < 100 && !fixture.calls().includes('build');
      attempt += 1
    ) {
      await delay(50)
    }
    assert.ok(fixture.calls().includes('build'), output)
    const overlapping = fixture.run('validate:full', ['--deploy'])
    assertIncomplete(overlapping, 1)
    assert.match(overlapping.stderr, /full validation holds/)
    process.kill(-child.pid, 'SIGINT')
    const [code, signal] = await closed
    assert.ok(code === 130 || signal === 'SIGINT', output)
    assert.doesNotMatch(output, complete)
    assert.doesNotMatch(output, /START typecheck:app/)
    assert.equal(
      existsSync(join(fixture.root, 'generated/.factory-validation-lock')),
      false,
    )
  },
)
