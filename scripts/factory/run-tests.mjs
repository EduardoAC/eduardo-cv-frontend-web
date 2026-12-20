import { pipeline } from 'node:stream/promises'
import { run } from 'node:test'
import { spec } from 'node:test/reporters'
import { fileURLToPath } from 'node:url'
import { discoverTests, testGroup } from './test-groups.mjs'

const cwd = fileURLToPath(new URL('../../', import.meta.url))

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
  events.on('test:summary', ({ file, success, counts }) => {
    if (file) executed += counts.passed + counts.failed
    else if (!success) process.exitCode = 1
  })
  await pipeline(events.compose(spec), process.stdout, { end: false })
  if (!executed)
    throw new Error(`No test cases executed for required group ${group}`)
} catch (error) {
  console.error(`[tests] ${error.message}`)
  process.exitCode = 1
}
