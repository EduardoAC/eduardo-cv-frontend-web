import { globSync } from 'node:fs'
import { basename, matchesGlob } from 'node:path'

export const uiTestGlob = 'tests/integration/**/*.test.{ts,tsx}'

export const groups = [
  'factory',
  'service-worker',
  'seo',
  'integration',
  'browser',
  'review',
]

export function testGroup(path) {
  if (
    !path.startsWith('tests/') ||
    path.split('/').includes('..') ||
    /\/(?:fixtures|lib|node_modules)\//.test(path)
  )
    return
  if (matchesGlob(path, uiTestGlob)) return 'integration:ui'
  if (!path.endsWith('.test.mjs')) return
  const name = basename(path)
  if (path.startsWith('tests/review/')) return 'review'
  if (
    path.startsWith('tests/browser/') ||
    /-(?:browser|release)\.test\.mjs$/.test(name)
  )
    return 'browser'
  if (path.startsWith('tests/factory/') || name.startsWith('factory-'))
    return 'factory'
  if (/^(?:service-worker|legacy-site-)/.test(name)) return 'service-worker'
  if (name.startsWith('seo-')) return 'seo'
  return 'integration'
}

export const supportGlobs = [
  'tests/**/fixtures/**',
  'tests/**/lib/**',
  'tests/**/node_modules/**',
]
const find = (pattern, cwd) =>
  globSync(pattern, { cwd, exclude: supportGlobs }).map((path) =>
    path.replaceAll('\\', '/'),
  )

// Any test-like file must belong to exactly one runner, or no group would run it.
export function unownedTests(cwd) {
  return find('tests/**/*.{test,spec}.{js,cjs,mjs,jsx,ts,cts,mts,tsx}', cwd)
    .filter((path) => !testGroup(path))
    .sort()
}

export function discoverTests(group, cwd) {
  if (!groups.includes(group) && group !== 'speaker') {
    throw new Error(`Unknown test group ${group}`)
  }
  const orphans = unownedTests(cwd)
  if (orphans.length)
    throw new Error(`No validation group owns ${orphans.join(', ')}`)
  const files = find('tests/**/*.test.mjs', cwd)
    .filter((path) => {
      const owner = testGroup(path)
      return group === 'speaker'
        ? Boolean(owner) &&
            owner !== 'review' &&
            /^speaker(?:-|\.test)/.test(basename(path))
        : owner === group
    })
    .sort()
  if (!files.length)
    throw new Error(`No test files discovered for required group ${group}`)
  return files
}
