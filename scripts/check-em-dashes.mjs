import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'

const git = (...args) => execFileSync('git', args, { encoding: 'utf8', maxBuffer: 32 * 1024 * 1024 })
const paths = [
  'content/posts/*.md',
  'content/factory/articles/*.md',
  '*.js', '*.jsx', '*.ts', '*.tsx', '*.mjs', '*.cjs', '*.mts', '*.cts', '*.css', '*.scss',
]

// CI checks out a shallow merge or push commit. Locally include the branch,
// staged edits, working tree and new files without rewriting historical posts.
function baseline() {
  if (!process.env.GITHUB_ACTIONS) {
    try {
      return git('merge-base', 'HEAD', 'origin/main').trim()
    } catch {
      return 'HEAD'
    }
  }
  return 'HEAD^1'
}

function check(file, number, line) {
  if (!line.includes(String.fromCodePoint(0x2014)) && !/&(?:mdash|#0*8212|#x0*2014);|\\u(?:2014|\{0*2014\})/i.test(line)) return
  console.error(`${file}:${number}: Replace the em dash with punctuation appropriate to the context.`)
  process.exitCode = 1
}

const diff = git('diff', '--no-color', '--no-ext-diff', '--unified=0', baseline(), '--', ...paths)
let file
let number
for (const line of diff.split('\n')) {
  if (line.startsWith('diff --git ')) number = undefined
  else if (number === undefined && line.startsWith('+++ ')) file = line.slice(6)
  else if (line.startsWith('@@ ')) number = Number(line.match(/\+(\d+)/)[1])
  else if (number !== undefined && line.startsWith('+')) check(file, number++, line.slice(1))
}

for (const path of git('ls-files', '-z', '--others', '--exclude-standard', '--', ...paths).split('\0')) {
  if (path) readFileSync(path, 'utf8').split('\n').forEach((line, index) => check(path, index + 1, line))
}
