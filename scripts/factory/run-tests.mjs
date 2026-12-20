import { pipeline } from 'node:stream/promises'
import { run } from 'node:test'
import { spec } from 'node:test/reporters'
import { fileURLToPath } from 'node:url'
import { discoverTests, testGroup } from './test-groups.mjs'

const cwd = fileURLToPath(new URL('../../', import.meta.url))
const verbose = Boolean(process.env.FACTORY_VALIDATION_VERBOSE)

// The spec reporter ends with a failing-tests section. Drop Node's own frames.
function failures(report) {
  const start = report.lastIndexOf('\u2716 failing tests:')
  const section = start === -1 ? report : report.slice(start)
  return (
    section
      .split('\n')
      .flatMap((line) =>
        /^\s+at .*\b(node:internal|node:async_hooks)/.test(line)
          ? line.endsWith('{')
            ? ['  {']
            : []
          : [line],
      )
      .join('\n')
      .trimEnd() + '\n'
  )
}

try {
  const [group, ...args] = process.argv.slice(2)
  const option = '--test-name-pattern='
  const focused = group === 'files'
  if (
    focused
      ? !args.length ||
        args.some((file) => !file.endsWith('.test.mjs') || !testGroup(file))
      : args.length > 1 ||
        args.some((arg) => !arg.startsWith(option) || !arg.slice(option.length))
  ) {
    throw new Error(
      `Usage: run-tests <group> [${option}<pattern>] or run-tests files <test files>`,
    )
  }
  const files = focused ? [...new Set(args)] : discoverTests(group, cwd)
  const pattern = focused ? undefined : args[0]?.slice(option.length)
  delete process.env.NODE_TEST_CONTEXT
  const events = run({
    cwd,
    files,
    concurrency: group === 'review' ? 1 : true,
    ...(pattern && { testNamePatterns: [pattern] }),
  })
  let executed = 0
  let totals
  const started = performance.now()
  events.on('test:summary', ({ file, success, counts }) => {
    if (file) executed += counts.passed + counts.failed
    else {
      totals = counts
      if (!success) process.exitCode = 1
    }
  })
  if (verbose) {
    await pipeline(events.compose(spec), process.stdout, { end: false })
  } else {
    // Agents pay for every line they read. Keep the spec report, print only failures.
    let report = ''
    // An interrupted or hung run still shows where it stopped.
    for (const signal of ['SIGINT', 'SIGTERM'])
      process.once(signal, () => {
        process.stdout.write(
          report.split('\n').slice(-40).join('\n').trimEnd() + '\n',
        )
        process.exit(signal === 'SIGINT' ? 130 : 143)
      })
    for await (const chunk of events.compose(spec)) report += chunk
    if (process.exitCode) process.stdout.write(failures(report))
    else if (totals) {
      const seconds = ((performance.now() - started) / 1000).toFixed(1)
      const skipped = totals.skipped + totals.todo
      console.log(
        `[tests] ${group}: ${totals.passed} passed${skipped ? `, ${skipped} skipped` : ''} in ${files.length} files (${seconds}s)`,
      )
    }
  }
  if (!executed)
    throw new Error(`No test cases executed for required group ${group}`)
} catch (error) {
  console.error(`[tests] ${error.message}`)
  process.exitCode = 1
}
