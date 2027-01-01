// Lets a CI job overlap a long gate with later steps while the gate keeps its
// own named step. `start` runs the command in the background and returns at
// once; `wait` streams the gate's output, then ends with its time and status.
import { spawn } from 'node:child_process'
import {
  closeSync,
  existsSync,
  mkdirSync,
  openSync,
  readFileSync,
  readSync,
  renameSync,
  writeFileSync,
  writeSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { fileURLToPath } from 'node:url'

const usage =
  'Usage: ci-gate start <name> <command> [args...] or ci-gate wait <name>'
const directory =
  process.env.FACTORY_CI_GATE_DIR ||
  join(process.env.RUNNER_TEMP || tmpdir(), 'factory-ci-gates')
const files = (name) => ({
  log: join(directory, `${name}.log`),
  pid: join(directory, `${name}.pid`),
  result: join(directory, `${name}.json`),
})

function alive(pid) {
  try {
    process.kill(pid, 0)
    return true
  } catch (error) {
    return error.code === 'EPERM'
  }
}

function start(name, command) {
  const { log, pid } = files(name)
  mkdirSync(directory, { recursive: true })
  if (existsSync(pid)) throw new Error(`Gate ${name} has already started`)
  writeFileSync(log, '')
  // No pipe to this step survives it: the runner would wait for it to close.
  const supervisor = spawn(
    process.execPath,
    [fileURLToPath(import.meta.url), 'supervise', name, ...command],
    { detached: true, stdio: 'ignore' },
  )
  writeFileSync(pid, String(supervisor.pid))
  supervisor.unref()
  console.log(`[ci-gate] START ${name}: ${command.join(' ')}`)
}

async function supervise(name, command) {
  const { log, result } = files(name)
  const output = openSync(log, 'a')
  const env = { ...process.env }
  // Nested Node runners inherit this marker and otherwise skip every test file.
  delete env.NODE_TEST_CONTEXT
  const started = performance.now()
  const child = spawn(command[0], command.slice(1), {
    env,
    stdio: ['ignore', output, output],
  })
  for (const signal of ['SIGINT', 'SIGTERM'])
    process.once(signal, () => child.kill(signal))
  // events.once would reject the close wait on a spawn error, so listen directly.
  const exit = await new Promise((resolve) => {
    child.once('error', (error) => {
      writeSync(output, `[ci-gate] ${name}: ${error.message}\n`)
      resolve('spawn error')
    })
    child.once('close', (code, signal) => resolve(code ?? signal))
  })
  closeSync(output)
  const seconds = Number(((performance.now() - started) / 1000).toFixed(2))
  // Rename into place, so a waiting step never reads half a result.
  writeFileSync(`${result}.tmp`, JSON.stringify({ exit, seconds }))
  renameSync(`${result}.tmp`, result)
}

async function wait(name) {
  const { log, pid, result } = files(name)
  if (!existsSync(pid)) throw new Error(`Gate ${name} was never started`)
  const supervisor = Number(readFileSync(pid, 'utf8'))
  const input = openSync(log, 'r')
  const buffer = Buffer.alloc(64 * 1024)
  let offset = 0
  const drain = () => {
    for (let read; (read = readSync(input, buffer, 0, buffer.length, offset)); ) {
      writeSync(1, buffer, 0, read)
      offset += read
    }
  }
  while (!existsSync(result)) {
    drain()
    if (!alive(supervisor) && !existsSync(result))
      throw new Error(`Gate ${name} stopped without recording a result`)
    await delay(250)
  }
  drain()
  closeSync(input)
  const { exit, seconds } = JSON.parse(readFileSync(result, 'utf8'))
  console.log(
    `[ci-gate] ${exit === 0 ? 'PASS' : 'FAIL'} ${name} (${seconds}s; ${exit})`,
  )
  if (exit !== 0) process.exitCode = Number.isInteger(exit) ? exit : 1
}

try {
  const [mode, name, ...command] = process.argv.slice(2)
  if (!/^[\w.:-]+$/.test(name ?? '')) throw new Error(usage)
  if (mode === 'start' && command.length) start(name, command)
  else if (mode === 'supervise' && command.length)
    await supervise(name, command)
  else if (mode === 'wait' && !command.length) await wait(name)
  else throw new Error(usage)
} catch (error) {
  console.error(`[ci-gate] ${error.message}`)
  process.exitCode = 1
}
