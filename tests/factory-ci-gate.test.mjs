import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'

const entry = fileURLToPath(new URL('../scripts/factory/ci-gate.mjs', import.meta.url))

function gates(t) {
  const directory = mkdtempSync(join(tmpdir(), 'factory-ci-gate-'))
  t.after(() => rmSync(directory, { recursive: true, force: true }))
  const run = (args, env = {}) => {
    const result = spawnSync(process.execPath, [entry, ...args], {
      encoding: 'utf8',
      timeout: 20_000,
      env: { ...process.env, ...env, FACTORY_CI_GATE_DIR: directory },
    })
    return { ...result, output: result.stdout + result.stderr }
  }
  return { directory, run }
}

// Waits for a marker file, so the test controls when the gate finishes.
const held = (marker, line) => [
  process.execPath,
  '-e',
  `const t = setInterval(() => { if (require('fs').existsSync(${JSON.stringify(marker)})) { clearInterval(t); console.log(${JSON.stringify(line)}) } }, 20)`,
]

test('start returns while the gate runs, and wait reports its output and pass', (t) => {
  const { directory, run } = gates(t)
  const marker = join(directory, 'release')
  const started = run(['start', 'test:example', ...held(marker, 'released')])
  assert.equal(started.status, 0, started.output)
  assert.match(started.output, /START test:example/)
  assert.equal(existsSync(join(directory, 'test:example.json')), false)
  writeFileSync(marker, '')
  const waited = run(['wait', 'test:example'])
  assert.equal(waited.status, 0, waited.output)
  assert.match(waited.output, /^released$/m)
  assert.match(waited.output, /\[ci-gate\] PASS test:example \([\d.]+s; 0\)/)
})

test('the gate keeps the environment of its start step', (t) => {
  const { run } = gates(t)
  const script = 'console.log(process.env.GATE_VALUE, process.env.NODE_TEST_CONTEXT ?? "none")'
  run(['start', 'env', process.execPath, '-e', script], { GATE_VALUE: 'kept' })
  const waited = run(['wait', 'env'])
  assert.equal(waited.status, 0, waited.output)
  assert.match(waited.output, /^kept none$/m)
})

test('wait fails with the exit code and output of a failing gate', (t) => {
  const { run } = gates(t)
  run(['start', 'broken', process.execPath, '-e', 'console.error("broken gate"); process.exit(3)'])
  const waited = run(['wait', 'broken'])
  assert.equal(waited.status, 3, waited.output)
  assert.match(waited.output, /broken gate/)
  assert.match(waited.output, /\[ci-gate\] FAIL broken \([\d.]+s; 3\)/)
})

test('a command that cannot start fails its gate', (t) => {
  const { run } = gates(t)
  run(['start', 'missing', 'factory-ci-gate-missing-command'])
  const waited = run(['wait', 'missing'])
  assert.equal(waited.status, 1, waited.output)
  assert.match(waited.output, /ENOENT/)
  assert.match(waited.output, /FAIL missing .*spawn error/)
})

test('wait fails when the gate was never started or lost its supervisor', (t) => {
  const { directory, run } = gates(t)
  const unknown = run(['wait', 'unknown'])
  assert.equal(unknown.status, 1)
  assert.match(unknown.output, /Gate unknown was never started/)

  run(['start', 'lost', ...held(join(directory, 'never'), 'unreachable')])
  const again = run(['start', 'lost', process.execPath, '-e', ''])
  assert.equal(again.status, 1)
  assert.match(again.output, /Gate lost has already started/)
  // The supervisor leads its own process group, so this also stops the command.
  process.kill(-Number(readFileSync(join(directory, 'lost.pid'), 'utf8')), 'SIGKILL')
  const lost = run(['wait', 'lost'])
  assert.equal(lost.status, 1, lost.output)
  assert.match(lost.output, /Gate lost stopped without recording a result/)
})

test('names and modes outside the contract are refused', (t) => {
  const { run } = gates(t)
  for (const args of [['start', '../escape', 'true'], ['start', 'bare'], ['wait', 'x', 'extra'], ['supervise', 'x'], ['other', 'x']]) {
    const result = run(args)
    assert.equal(result.status, 1, args.join(' '))
    assert.match(result.output, /Usage: ci-gate/)
  }
})
