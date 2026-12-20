import { globSync } from 'node:fs'
import { basename } from 'node:path'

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
    !path.endsWith('.test.mjs') ||
    path.split('/').includes('..') ||
    /\/(?:fixtures|lib|node_modules)\//.test(path)
  )
    return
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

export function discoverTests(group, cwd) {
  if (!groups.includes(group) && group !== 'speaker') {
    throw new Error(`Unknown test group ${group}`)
  }
  const files = globSync('tests/**/*.test.mjs', {
    cwd,
    exclude: [
      'tests/**/fixtures/**',
      'tests/**/lib/**',
      'tests/**/node_modules/**',
    ],
  })
    .map((path) => path.replaceAll('\\', '/'))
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
