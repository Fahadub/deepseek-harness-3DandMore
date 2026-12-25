/**
 * Starts the harness with the tools suite on Windows, macOS and Linux.
 *
 *   node tools-suite/start.mjs                 port 3060, opens the browser
 *   node tools-suite/start.mjs --port 13021 --no-open
 *   node tools-suite/start.mjs --config-only   only writes the configuration and prints its path
 *
 * The configuration is made from cordis.template.yml: the template carries {{ROOT}} where the
 * address of this checkout belongs. Port 3060 writes cordis-runtime.yml, another port a file
 * of its own, so that two servers can run side by side. Both are ignored by Git.
 */
import { spawn } from 'node:child_process'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const suite = path.dirname(fileURLToPath(import.meta.url)), root = path.dirname(suite)

/**
 * Writes the configuration for a port.
 * @param {number} port - port of the web server.
 * @returns {string} absolute path of the written file.
 */
export function writeConfig(port) {
  const base = pathToFileURL(root).href.replace(/\/$/, ''), file = path.join(suite, port === 3060 ? 'cordis-runtime.yml' : `cordis-runtime-${port}.yml`)
  writeFileSync(file, readFileSync(path.join(suite, 'cordis.template.yml'), 'utf8').replaceAll('file:///{{ROOT}}', base).replace(/port: 3060\b/, `port: ${port}`))
  return file
}

if (process.argv[1] !== undefined && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2), at = args.indexOf('--port'), port = at === -1 ? 3060 : Number(args[at + 1])
  if (!Number.isInteger(port) || port < 1024 || port > 65535) { console.error('--port needs a number from 1024 to 65535'); process.exit(2) }
  const config = writeConfig(port)
  if (args.includes('--config-only')) console.log(config)
  else if (!existsSync(path.join(root, 'node_modules'))) { console.error('Dependencies are missing. Run this first:\n  pnpm install'); process.exit(1) }
  else {
    console.log(`DeepSeek Harness 3D\n  Chat:  http://127.0.0.1:${port}\n  Tools: http://127.0.0.1:${port}/tools\n`)
    const child = spawn(process.execPath, ['--import', 'tsx/esm', path.join('apps', 'cli', 'src', 'bin.ts'), 'web', '--patch', config, ...(args.includes('--no-open') ? ['--no-open'] : [])], { cwd: root, stdio: 'inherit' })
    for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => child.kill(signal))
    child.on('exit', (code, signal) => process.exit(code ?? (signal === null ? 0 : 1)))
  }
}
