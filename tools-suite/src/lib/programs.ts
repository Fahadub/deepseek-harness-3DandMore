/**
 * Finds the programs this suite drives: a Chromium browser, Blender and Godot, on Windows,
 * macOS and Linux. An environment variable always wins, then the copy that the harness
 * downloads for itself, then the usual places, then PATH.
 */
import { promises as fs, constants as fsConstants } from 'node:fs'
import path from 'node:path'

const WINDOWS = process.platform === 'win32'

/** The first of these paths that is a file this process may run. */
async function firstFile(candidates: Array<string | undefined>): Promise<string | null> {
  for (const c of candidates) {
    if (c === undefined || c.trim() === '') continue
    try {
      if ((await fs.stat(c)).isFile()) {
        await fs.access(c, WINDOWS ? fsConstants.F_OK : fsConstants.X_OK)
        return c
      }
    } catch {
      // ENOENT, EACCES: not there or not runnable, try the next place.
    }
  }
  return null
}

/** Where PATH would find a program of one of these names. */
function onPath(...names: string[]): string[] {
  const dirs = (process.env.PATH ?? '').split(path.delimiter).filter(d => d !== '')
  return names.flatMap(n => dirs.map(d => path.join(d, WINDOWS ? `${n}.exe` : n)))
}

/**
 * Finds Chrome, Chromium or Edge. Chrome comes first: current Edge builds can exit 0
 * without taking a picture when they are started headless outside a shell.
 * @returns path of the executable (CHROME_PATH when set), or null.
 */
export function findBrowser(): Promise<string | null> {
  const local = process.env.LOCALAPPDATA
  const windows = ['C:\\Program Files', 'C:\\Program Files (x86)', local]
    .flatMap(root => root === undefined || root === '' ? [] : [`${root}\\Google\\Chrome\\Application\\chrome.exe`, `${root}\\Microsoft\\Edge\\Application\\msedge.exe`])
    .sort((a, b) => Number(a.includes('msedge')) - Number(b.includes('msedge')))
  const mac = ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/Applications/Chromium.app/Contents/MacOS/Chromium', '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge']
  return firstFile([
    process.env.CHROME_PATH,
    ...(WINDOWS ? windows : process.platform === 'darwin' ? mac : []),
    ...(WINDOWS ? [] : onPath('google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser', 'microsoft-edge')),
  ])
}

/**
 * Extra flags a headless browser needs on this machine.
 * @returns `--no-sandbox` for the root user of a container, where Chrome refuses to start otherwise; nothing elsewhere.
 */
export function browserFlags(): string[] {
  return process.getuid?.() === 0 ? ['--no-sandbox'] : []
}

/**
 * Finds Blender outside Windows; tool-blender.ts knows the Windows folders.
 * @param ownDir - folder into which the harness puts its own copy.
 * @returns path of the executable, or null.
 */
export function findBlenderUnix(ownDir: string): Promise<string | null> {
  return firstFile([path.join(ownDir, 'blender'), process.env.BLENDER_PATH, '/Applications/Blender.app/Contents/MacOS/Blender', ...onPath('blender'), '/snap/bin/blender'])
}

/**
 * Finds Godot 4 outside Windows; tool-blender.ts knows the Windows names.
 * @param ownDir - folder into which the harness puts its own copy.
 * @returns path of the executable, or null.
 */
export function findGodotUnix(ownDir: string): Promise<string | null> {
  return firstFile([process.env.GODOT_PATH, path.join(ownDir, 'godot'), '/Applications/Godot.app/Contents/MacOS/Godot', ...onPath('godot4', 'godot')])
}
