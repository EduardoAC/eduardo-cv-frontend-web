import { execFileSync, spawn } from 'node:child_process'
import {
  createWriteStream,
  mkdirSync,
  readdirSync,
  rmSync,
  rmdirSync,
  writeFileSync,
} from 'node:fs'
import { relative } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { fileURLToPath } from 'node:url'
import { lostPixelSkipNotice, skipsLostPixel } from './agent-session.mjs'
import { testGroup } from './test-groups.mjs'

const root = fileURLToPath(new URL('../../', import.meta.url))
const children = new Set()
const signals = { SIGINT: 130, SIGTERM: 143 }
const npm = process.env.npm_execpath
const splitPaths = (value) => value.split('\0').filter(Boolean)
const git = (...args) =>
  execFileSync('git', args, {
    cwd: root,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  })
let interruption

// Compact by default: each gate's output goes to a log, the terminal gets one
// line per gate and a bounded excerpt on failure. Set FACTORY_VALIDATION_VERBOSE
// to stream everything.
const verbose = Boolean(process.env.FACTORY_VALIDATION_VERBOSE)
const logRoot = fileURLToPath(
  new URL('../../generated/validation/', import.meta.url),
)
const runName = `${new Date().toISOString().replace(/[:.]/g, '-')}-${process.pid}`
const runDir = `${logRoot}${runName}/`
const gates = []
const runStarted = performance.now()
const excerptLines = 60
const excerptBytes = 8000
let logsReady = false

function alive(run) {
  const pid = Number(run.slice(run.lastIndexOf('-') + 1))
  if (!Number.isInteger(pid) || pid === process.pid) return false
  try {
    process.kill(pid, 0)
    return true
  } catch (error) {
    return error.code === 'EPERM'
  }
}

// Keep the newest five runs. Never remove the log of a run that is still going.
function prepareLogs() {
  if (logsReady) return
  mkdirSync(runDir, { recursive: true })
  const runs = readdirSync(logRoot, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map(({ name }) => name)
    .sort()
  for (const old of runs.slice(0, -5))
    if (!alive(old))
      rmSync(`${logRoot}${old}`, { recursive: true, force: true })
  logsReady = true
}

function logFile(name) {
  prepareLogs()
  return `${runDir}${gates.length + 1}-${name.replace(/[^\w.-]+/g, '_')}.log`
}

// latest.json always describes this run, including gates still running.
function writeSummary(status) {
  try {
    prepareLogs()
    const summary = {
      mode: process.argv[2],
      status,
      seconds: Number(((performance.now() - runStarted) / 1000).toFixed(2)),
      logs: relative(root, runDir),
      gates,
    }
    const text = `${JSON.stringify(summary, null, 2)}\n`
    writeFileSync(`${runDir}summary.json`, text)
    writeFileSync(`${logRoot}latest.json`, text)
  } catch (error) {
    console.error(`[validation] Could not write the summary: ${error.message}`)
  }
}

function excerpt(text) {
  const tail = text.split('\n').slice(-excerptLines).join('\n')
  return tail.length > excerptBytes ? tail.slice(-excerptBytes) : tail
}

function speakerBase() {
  const ref = process.env.SPEAKER_BASE_REF || 'HEAD^1'
  git('rev-parse', '--verify', '--end-of-options', `${ref}^{commit}`)
  return ref
}

function stop(child, signal) {
  try {
    if (process.platform === 'win32') child.kill(signal)
    else process.kill(-child.pid, signal)
  } catch (error) {
    if (error.code !== 'ESRCH') console.error(error.message)
  }
}

for (const signal of Object.keys(signals)) {
  process.on(signal, () => {
    interruption ??= signal
    for (const child of children) stop(child, interruption)
    setTimeout(() => {
      for (const child of children) stop(child, 'SIGKILL')
    }, 3000).unref()
  })
}

function launch(name, args, overrides, observeOutput) {
  if (interruption) throw new Error(`Interrupted by ${interruption}`)
  if (verbose) console.log(`[validation] START ${name}`)
  const started = performance.now()
  let stopping = false
  const log = logFile(name)
  const gate = { name, status: 'RUNNING', log: relative(root, log) }
  gates.push(gate)
  writeSummary('running')
  const sink = createWriteStream(log)
  sink.on('error', (error) =>
    console.error(`[validation] ${name} log: ${error.message}`),
  )
  let recent = ''
  const record = (chunk, stream) => {
    sink.write(chunk)
    recent = (recent + chunk).slice(-4 * excerptBytes)
    if (verbose) stream.write(chunk)
  }
  const env = { ...process.env, ...overrides }
  // Nested Node runners inherit this marker and otherwise skip every test file.
  delete env.NODE_TEST_CONTEXT
  const child = spawn(process.execPath, args, {
    cwd: root,
    env,
    stdio: ['inherit', 'pipe', 'pipe'],
    detached: process.platform !== 'win32',
  })
  child.stdout?.setEncoding('utf8').on('data', (chunk) => {
    record(chunk, process.stdout)
    observeOutput?.(chunk)
  })
  child.stderr?.setEncoding('utf8').on('data', (chunk) => {
    record(chunk, process.stderr)
  })
  if (child.pid) children.add(child)
  child.once('error', (error) =>
    console.error(`[validation] ${name}: ${error.message}`),
  )
  const finished = new Promise((resolve) => {
    child.once('close', (code, signal) => {
      children.delete(child)
      const elapsed = ((performance.now() - started) / 1000).toFixed(2)
      const outcome = stopping ? 'STOP' : code === 0 ? 'PASS' : 'FAIL'
      sink.end()
      Object.assign(gate, {
        status: outcome,
        seconds: Number(elapsed),
        exit: signal ?? code ?? 'spawn error',
      })
      console.log(`[validation] ${outcome} ${name} (${elapsed}s; ${gate.exit})`)
      writeSummary('running')
      if (outcome === 'FAIL' && !verbose) {
        console.log(`[validation] ${name} log: ${gate.log}`)
        process.stdout.write(`${excerpt(recent).trimEnd()}\n`)
      }
      resolve(code ?? signals[signal] ?? 1)
    })
  })
  return {
    child,
    finished,
    terminate() {
      stopping = true
      if (children.has(child)) stop(child, 'SIGTERM')
      setTimeout(() => {
        if (children.has(child)) stop(child, 'SIGKILL')
      }, 3000).unref()
    },
  }
}

async function checked(name, args, env) {
  const code = await launch(name, args, env).finished
  if (code !== 0)
    throw Object.assign(new Error(`${name} failed with exit ${code}`), { code })
}

const script = (name, env, options = [], args = []) =>
  checked(name, [npm, ...options, 'run', name, ...args], env)

async function together(checks) {
  const outcomes = await Promise.allSettled(checks)
  const failure = outcomes.find(({ status }) => status === 'rejected')
  if (failure) throw failure.reason
}

function selectImpact(ref) {
  try {
    const base = ref
      ? git(
          'rev-parse',
          '--verify',
          '--end-of-options',
          `${ref}^{commit}`,
        ).trim()
      : git('merge-base', 'HEAD', 'origin/main').trim()
    const changed = new Set([
      ...splitPaths(
        git('diff', '--name-only', '--no-renames', '-z', base, '--'),
      ),
      ...splitPaths(git('ls-files', '--others', '--exclude-standard', '-z')),
    ])
    const selected = new Set()
    for (const path of changed) {
      const group = testGroup(path)
      if (path.startsWith('workers/legacy-site-redirect/src/'))
        selected.add('test:service-worker')
      else if (
        ['factory', 'service-worker', 'seo', 'integration:ui'].includes(group)
      )
        selected.add(`test:${group}`)
      else
        return {
          full: true,
          reason: `shared or unclassified input ${JSON.stringify(path)}`,
        }
    }
    return { checks: [...selected] }
  } catch {
    return {
      full: true,
      reason: 'Git or test ownership could not be established',
    }
  }
}

const runFast = (checks = []) =>
  together([
    script('format:check'),
    script('lint:native'),
    script('knip'),
    ...checks.map((name) => script(name)),
  ])

async function visual() {
  const url = 'http://localhost:3000/'
  const probe = () =>
    fetch(url, { signal: AbortSignal.timeout(500) }).catch(() => undefined)

  let readiness = ''
  let listeningPort
  const server = launch(
    'visual preview',
    [npm, 'run', 'serve', '--', '--no-port-switching'],
    undefined,
    (output) => {
      const lines = (readiness + output).split('\n')
      readiness = lines.pop().slice(-512)
      for (const line of lines) {
        const match = line.match(
          /Accepting connections at http:\/\/(?:localhost|0\.0\.0\.0|127\.0\.0\.1|\[::1\]):(\d+)\b/,
        )
        if (match) listeningPort = Number(match[1])
      }
    },
  )
  try {
    for (let attempt = 0; attempt < 120; attempt += 1) {
      if (
        interruption ||
        server.child.exitCode !== null ||
        server.child.signalCode !== null
      ) {
        throw new Error('Visual preview stopped before it was ready')
      }
      if (listeningPort !== undefined && listeningPort !== 3000) {
        throw new Error(
          `Visual preview bound port ${listeningPort}. Port 3000 must be free.`,
        )
      }
      const response = listeningPort === 3000 ? await probe() : undefined
      if (response) {
        await response.body?.cancel()
        if (response.ok) {
          await script('lost-pixel', { LOST_PIXEL_DISABLE_TELEMETRY: '1' })
          return
        }
      }
      await delay(250)
    }
    throw new Error('Visual preview did not become ready')
  } finally {
    server.terminate()
    await server.finished
  }
}

async function full(deploy) {
  const lock = fileURLToPath(
    new URL('../../generated/.factory-validation-lock', import.meta.url),
  )
  mkdirSync(new URL('../../generated/', import.meta.url), { recursive: true })
  try {
    mkdirSync(lock)
  } catch (error) {
    if (error.code !== 'EEXIST') throw error
    throw new Error(
      `A full validation holds ${lock}. Check that its build and tests have stopped before clearing a stale lock.`,
    )
  }
  try {
    const SPEAKER_BASE_REF = speakerBase()
    await together([
      script('format:check'),
      script('lint:native'),
      script('lint:compat'),
      script('knip'),
      script('worker:typecheck'),
      script('test:service-worker'),
      script('test:factory'),
      script('test:integration:ui'),
    ])

    if (!deploy) {
      const worker = 'https://contact-worker.example.test/'
      await script(
        'build',
        { SPEAKER_BASE_REF, NEXT_PUBLIC_CONTACT_ENDPOINT: worker },
        ['--ignore-scripts=false'],
      )
      await script(
        'test:browser',
        { SPEAKER_EXPECTED_EMAIL_WORKER_URL: worker },
        [],
        ['--', '--test-name-pattern=organisers can open'],
      )
    }

    const buildEnv = deploy
      ? { SPEAKER_BASE_REF }
      : { SPEAKER_BASE_REF, NEXT_PUBLIC_CONTACT_ENDPOINT: '' }
    await script('build', buildEnv, ['--ignore-scripts=false'])
    // The successful build just generated the manifests and the route type inputs.
    await script('typecheck:app', buildEnv)
    await together([
      script(
        'test:browser',
        deploy
          ? { SPEAKER_BASE_REF }
          : {
              SPEAKER_BASE_REF,
              SPEAKER_EXPECTED_EMAIL_WORKER_URL:
                'https://contact-handler.eduardoac.dev/contact',
            },
      ),
      script('test:integration:node', { SPEAKER_BASE_REF }),
      script('test:seo'),
      script('seo:verify'),
    ])
    if (deploy) await script('generate-csp-hashes')
  } finally {
    rmdirSync(lock)
  }
}

async function main() {
  const [mode, ...args] = process.argv.slice(2)
  if (!npm)
    throw new Error('Run validation through one of the npm validate scripts')
  if (
    mode === 'fast' &&
    args.every((path) => /^tests\/[\w/-]+\.test\.mjs$/.test(path))
  ) {
    await together([
      runFast(),
      ...(args.length
        ? [
            checked('focused tests', [
              'scripts/factory/run-tests.mjs',
              'files',
              ...args,
            ]),
          ]
        : []),
    ])
  } else if (
    mode === 'impacted' &&
    (args.length === 0 || (args.length === 2 && args[0] === '--base'))
  ) {
    const selection = selectImpact(args[1])
    if (selection.full) {
      console.log(`[validation] Running full validation: ${selection.reason}`)
      await full(false)
    } else {
      console.log(
        `[validation] Impacted suites: ${selection.checks.join(', ') || 'none'}`,
      )
      await runFast(selection.checks)
    }
  } else if (
    mode === 'full' &&
    (args.length === 0 || (args.length === 1 && args[0] === '--deploy'))
  ) {
    await full(args.length === 1)
  } else if (mode === 'tests' && args.length === 0) {
    const env = { SPEAKER_BASE_REF: speakerBase() }
    await together([
      script('test:factory'),
      script('test:service-worker'),
      script('test:seo'),
      script('test:integration', env),
      script('test:browser', env),
    ])
  } else if (mode === 'visual' && args.length === 0) {
    if (skipsLostPixel()) {
      status = 'skipped'
      console.log(`[validation] ${lostPixelSkipNotice}`)
      return
    }
    await visual()
  } else {
    throw new Error(
      'Usage: validate:fast [tests/file.test.mjs ...], validate:impacted [--base <ref>], validate:full [--deploy], test, test:visual',
    )
  }
  if (!interruption) console.log('[validation] Complete')
}

function summarise(status) {
  writeSummary(status)
  // latest.json can belong to an overlapping run; this run's own summary cannot.
  console.log(`[validation] Summary: ${relative(root, runDir)}/summary.json`)
}

let status = 'complete'
try {
  await main()
} catch (error) {
  status = 'incomplete'
  console.error(`[validation] Incomplete: ${error.message}`)
  process.exitCode = Number.isInteger(error.code) ? error.code : 1
}
if (interruption) {
  status = 'interrupted'
  console.error(`[validation] Interrupted by ${interruption}`)
  process.exitCode = signals[interruption]
}
summarise(status)
