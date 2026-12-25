/**
 * Copies the Auto Animator add-on into the harness, or checks that the copy is unchanged.
 *
 *   node tools-suite/animator/sync.mjs ../blender-auto-animator   copy from a checkout
 *   node tools-suite/animator/sync.mjs --check                    compare with SOURCE.json
 *
 * The add-on has its own repository; its files are never edited here. SOURCE.json records
 * where they came from and the SHA-256 of each one.
 */
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const target = path.join(here, 'auto_animator')
const manifest = path.join(here, 'SOURCE.json')

/** SHA-256 of every Python file of a folder, by name; line ends do not count. */
function digests(dir) {
  const files = readdirSync(dir).filter(f => f.endsWith('.py')).sort()
  return Object.fromEntries(files.map(f => [f, createHash('sha256').update(readFileSync(path.join(dir, f), 'utf8').replace(/\r\n/g, '\n')).digest('hex')]))
}

/** Problems found in the copy; empty when it matches SOURCE.json. */
export function check() {
  const want = JSON.parse(readFileSync(manifest, 'utf8')).files
  const have = digests(target)
  return [...new Set([...Object.keys(want), ...Object.keys(have)])].sort()
    .filter(f => want[f] !== have[f])
    .map(f => have[f] === undefined ? `${f} is missing` : want[f] === undefined ? `${f} is not listed` : `${f} was changed`)
}

function copyFrom(checkout) {
  const from = path.join(checkout, 'auto_animator')
  if (!existsSync(path.join(from, 'aa_cli.py'))) throw new Error(`No Auto Animator 1.4 or newer in ${from}`)
  const git = (...args) => execFileSync('git', ['-C', checkout, ...args], { encoding: 'utf8' }).trim()
  if (git('status', '--porcelain', '--', 'auto_animator') !== '') throw new Error('The checkout has uncommitted changes in auto_animator — commit them first')
  rmSync(target, { recursive: true, force: true })
  mkdirSync(target, { recursive: true })
  for (const f of readdirSync(from).filter(f => f.endsWith('.py'))) cpSync(path.join(from, f), path.join(target, f))
  cpSync(path.join(checkout, 'LICENSE'), path.join(target, 'LICENSE'))
  const version = /"version": \((\d+), (\d+), (\d+)\)/.exec(readFileSync(path.join(from, '__init__.py'), 'utf8'))
  if (version === null) throw new Error('No version in auto_animator/__init__.py')
  writeFileSync(manifest, `${JSON.stringify({
    name: 'Auto Animator', repository: 'https://github.com/Fahadub/blender-auto-animator',
    version: version.slice(1).join('.'), commit: git('rev-parse', 'HEAD'), files: digests(target),
  }, null, 2)}\n`)
}

if (process.argv[1] !== undefined && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const arg = process.argv[2]
  if (arg === undefined) {
    console.error('usage: node tools-suite/animator/sync.mjs <checkout of blender-auto-animator> | --check')
    process.exit(2)
  }
  if (arg !== '--check') copyFrom(path.resolve(arg))
  const problems = check()
  if (problems.length > 0) {
    console.error(`Auto Animator copy differs from SOURCE.json:\n  ${problems.join('\n  ')}`)
    process.exit(1)
  }
  const { version, commit } = JSON.parse(readFileSync(manifest, 'utf8'))
  console.log(`Auto Animator ${version} (${commit.slice(0, 7)}): copy matches`)
}
