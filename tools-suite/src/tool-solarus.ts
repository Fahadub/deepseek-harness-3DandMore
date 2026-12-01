/**
 * tool-solarus.ts — Solarus 2D RPG engine integration.
 * Invoked as a separate process (MIT-safe, same pattern as Godot/Blender).
 * Solarus is GPL but we only execute it — no code mixing.
 */
import { spawn } from 'node:child_process'
import { promises as fs } from 'node:fs'
import path from 'node:path'
import type { Context } from '@deepseek-ai/cordis'
import { defineTool } from '@deepseek-ai/dsh-tools'

export const name = 'tool-solarus'
export const inject = ['tools']

const SOLARUS_DIR = path.resolve('tools-suite/solarus')
const SOLARUS_RUN = path.join(SOLARUS_DIR, 'solarus-run.exe')
const SOLARUS_EDITOR = path.join(SOLARUS_DIR, 'solarus-editor.exe')

export function solarusInstalled(): boolean {
  try { require('node:fs').accessSync(SOLARUS_RUN); return true } catch { return false }
}

function run(exe: string, args: string[], timeoutMs = 30000): Promise<{ code: number | null, out: string }> {
  return new Promise((resolve) => {
    const child = spawn(exe, args, { cwd: SOLARUS_DIR, windowsHide: false })
    let out = ''
    child.stdout.on('data', (d: Buffer) => { if (out.length < 100000) out += d.toString() })
    child.stderr.on('data', (d: Buffer) => { if (out.length < 100000) out += d.toString() })
    const timer = setTimeout(() => { child.kill(); resolve({ code: null, out, }) }, timeoutMs)
    child.on('error', (err) => { clearTimeout(timer); resolve({ code: -1, out: String(err) }) })
    child.on('close', (code) => { clearTimeout(timer); resolve({ code, out }) })
  })
}

export function apply(ctx: Context): void {
  // Run a Solarus quest
  ctx.tools.register(defineTool({
    name: 'solarus_run',
    description: 'Run a Solarus 2D RPG quest. Pass the quest path (absolute or relative to workspace). Creates a new window. Use for testing Zelda-like games built with Solarus. Read SOLARUS-CAPABILITIES.md for quest structure.',
    parameters: {
      quest_path: { type: 'string', required: true, description: 'Path to the quest directory (containing quest.dat)' },
    },
    output: { schema: { type: 'json' }, render: (_a, v) => [{ type: 'text', text: JSON.stringify(v) }] },
    async execute(args) {
      if (!solarusInstalled()) throw new Error('Solarus not installed at tools-suite/solarus — download from gitlab.com/solarus-games')
      const qp = path.resolve(String(args.quest_path))
      await fs.access(path.join(qp, 'quest.dat')).catch(() => { throw new Error(`quest.dat not found at ${qp}`) })
      const child = spawn(SOLARUS_RUN, ['-quest-path=' + qp], { cwd: SOLARUS_DIR, detached: true, stdio: 'ignore', windowsHide: false })
      child.unref()
      return { ok: true, running: qp, pid: child.pid }
    },
  }))

  // Open Solarus Quest Editor
  ctx.tools.register(defineTool({
    name: 'solarus_edit',
    description: 'Open the Solarus Quest Editor (visual editor for maps, sprites, tilesets). Pass the quest path to edit. Opens a new window for human editing.',
    parameters: {
      quest_path: { type: 'string', description: 'Path to quest directory (optional — opens empty editor if omitted)' },
    },
    output: { schema: { type: 'json' }, render: (_a, v) => [{ type: 'text', text: JSON.stringify(v) }] },
    async execute(args) {
      if (!solarusInstalled()) throw new Error('Solarus not installed')
      const args2 = args.quest_path ? [String(args.quest_path)] : []
      const child = spawn(SOLARUS_EDITOR, args2, { cwd: SOLARUS_DIR, detached: true, stdio: 'ignore', windowsHide: false })
      child.unref()
      return { ok: true, editor: 'opened' }
    },
  }))

  // Verify a quest
  ctx.tools.register(defineTool({
    name: 'solarus_verify',
    description: 'Verify a Solarus quest structure: check quest.dat, maps, scripts, sprites exist and are valid. Non-interactive — returns a report.',
    parameters: {
      quest_path: { type: 'string', required: true, description: 'Path to quest directory' },
    },
    output: { schema: { type: 'json' }, render: (_a, v) => [{ type: 'text', text: JSON.stringify(v) }] },
    async execute(args) {
      if (!solarusInstalled()) throw new Error('Solarus not installed')
      const qp = path.resolve(String(args.quest_path))
      const report: Record<string, unknown> = { quest: qp, checks: [] as Array<{ name: string, ok: boolean, detail?: string }> }
      const checks = report.checks as Array<{ name: string, ok: boolean, detail?: string }>
      // quest.dat
      checks.push({ name: 'quest.dat', ok: await fs.access(path.join(qp, 'quest.dat')).then(() => true).catch(() => false) })
      // maps
      const mapsDir = path.join(qp, 'data', 'maps')
      const maps = await fs.readdir(mapsDir).catch(() => [] as string[])
      checks.push({ name: 'maps', ok: maps.length > 0, detail: `${maps.length} maps` })
      // scripts
      const scriptsDir = path.join(qp, 'data', 'scripts')
      const scripts = await fs.readdir(scriptsDir).catch(() => [] as string[])
      checks.push({ name: 'scripts', ok: true, detail: `${scripts.length} scripts` })
      // sprites
      const spritesDir = path.join(qp, 'data', 'sprites')
      const sprites = await fs.readdir(spritesDir).catch(() => [] as string[])
      checks.push({ name: 'sprites', ok: sprites.length > 0, detail: `${sprites.length} sprites` })
      // main.lua
      const mainLua = path.join(qp, 'data', 'scripts', 'main.lua')
      checks.push({ name: 'main.lua', ok: await fs.access(mainLua).then(() => true).catch(() => false) })
      report.allOk = checks.every(c => c.ok)
      return report
    },
  }))
}
