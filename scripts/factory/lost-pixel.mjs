import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { lostPixelSkipNotice, skipsLostPixel } from './agent-session.mjs'

if (skipsLostPixel()) {
  console.log(`[lost-pixel] ${lostPixelSkipNotice}`)
} else {
  const bin = fileURLToPath(
    new URL(
      `../../node_modules/.bin/lost-pixel${process.platform === 'win32' ? '.cmd' : ''}`,
      import.meta.url,
    ),
  )
  const result = spawnSync(bin, process.argv.slice(2), {
    stdio: 'inherit',
    shell: process.platform === 'win32',
  })
  if (result.error) throw result.error
  process.exitCode = result.status ?? 1
}
