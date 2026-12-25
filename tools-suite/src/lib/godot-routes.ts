/**
 * HTTP endpoints of the Godot Studio: state of the engine and of a project, opening the
 * editor, running and recording the game, and the static check of a project.
 */
import { spawn, type ChildProcess } from 'node:child_process'
import { promises as fs } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { fileURLToPath } from 'node:url'
import { resolveGodot, runCaptured } from '../tool-blender.ts'
import { auditGodotProject } from './godot-scene-audit.ts'
import { killTree, readJsonBody, sendJson, sendText } from './util.ts'

export interface GodotRouteDeps {
  /** Registered workspaces of the web UI. */
  workspaces: () => Array<{ id: string, path: string, title?: string }>
}

const BOOK = fileURLToPath(new URL('../../godot/GODOT-CAPABILITIES.md', import.meta.url))
/** The recording that runs now, and the last one. */
let recording: { child: ChildProcess | null, video: string } | null = null
let version: { exe: string, text: string | null } | null = null

async function godot(): Promise<string> {
  const exe = await resolveGodot()
  if (exe === null) throw new Error('Godot is not installed — get it under 3D Assets, Engines & keys, or set GODOT_PATH. / Godot غير مثبت، نزّله من أصول 3D ثم «المحركات والمفاتيح»')
  return exe
}

async function versionOf(exe: string): Promise<string | null> {
  if (version?.exe !== exe) version = { exe, text: /^\d+\.\d+(?:\.\d+)?/m.exec((await runCaptured(exe, ['--version'], { timeoutMs: 15_000 })).out)?.[0] ?? null }
  return version.text
}

/** Name of the project from project.godot; null when the folder is no Godot project. */
async function projectName(root: string): Promise<string | null> {
  const text = await fs.readFile(path.join(root, 'project.godot'), 'utf8').catch(() => null)
  return text === null ? null : /config\/name="([^"]*)"/.exec(text)?.[1] ?? path.basename(root)
}

/** Shows a file in the file manager of the system. */
function reveal(file: string): void {
  const [cmd, args] = process.platform === 'win32' ? ['explorer.exe', ['/select,', file]] : process.platform === 'darwin' ? ['open', ['-R', file]] : ['xdg-open', [path.dirname(file)]]
  spawn(cmd, args as string[], { detached: true, stdio: 'ignore' }).on('error', () => { /* no file manager here: the page names the path */ }).unref()
}

/** Folder for videos: the desktop, or the home folder where there is none. */
async function videoFolder(): Promise<string> {
  const desktop = path.join(os.homedir(), 'Desktop')
  return await fs.stat(desktop).then(s => s.isDirectory(), () => false) ? desktop : os.homedir()
}

/**
 * Answers the requests this module owns.
 * @param req - request.
 * @param res - response.
 * @param url - parsed address.
 * @param p - decoded path without a slash at the end.
 * @param deps - what the endpoints need from the server.
 * @returns false when the path belongs to another part of the hub; the response is then untouched.
 */
export async function handleGodotRoute(req: IncomingMessage, res: ServerResponse, url: URL, p: string, deps: GodotRouteDeps): Promise<boolean> {
  if (!/^\/tools\/api\/(?:godot|record)(?:\/|$)/.test(p)) return false
  const rootOf = (key: unknown): string => {
    const found = deps.workspaces().find(w => w.id === key || w.path === key)
    if (found === undefined) throw new Error('Unknown project — open it first. / المشروع غير معروف، افتحه أولًا')
    return found.path
  }
  const route = `${req.method} ${p}`
  const start = async (args: (root: string) => string[]): Promise<string> => {
    const root = rootOf((await readJsonBody(req)).ws), exe = await godot()
    if (await projectName(root) === null) throw new Error('There is no project.godot in this folder. / لا يوجد project.godot في هذا المجلد')
    await new Promise<void>((resolve, reject) => {
      const child = spawn(exe, args(root), { detached: true, stdio: 'ignore', windowsHide: false })
      child.on('error', reject).on('spawn', () => { child.unref(); resolve() })
    })
    return root
  }

  if (route === 'GET /tools/api/godot/book') { sendText(res, 200, await fs.readFile(BOOK, 'utf8'), 'text/markdown; charset=utf-8'); return true }
  if (route === 'GET /tools/api/godot/status') {
    const exe = await resolveGodot(), projects = await Promise.all(deps.workspaces().map(async w => ({ id: w.id, path: w.path, title: w.title ?? path.basename(w.path), godot: await projectName(w.path) })))
    sendJson(res, 200, { installed: exe !== null, version: exe === null ? null : await versionOf(exe), projects, recording: recording === null ? null : { running: recording.child !== null, video: recording.video } })
    return true
  }
  if (route === 'GET /tools/api/godot/audit') { sendJson(res, 200, await auditGodotProject(rootOf(url.searchParams.get('ws')))); return true }
  if (route === 'POST /tools/api/godot/open') { sendJson(res, 200, { ok: true, opened: await start(root => ['--path', root, '-e']) }); return true }
  if (route === 'POST /tools/api/godot/run') { sendJson(res, 200, { ok: true, started: await start(root => ['--path', root]) }); return true }
  if (route === 'POST /tools/api/record') {
    const body = await readJsonBody(req), root = rootOf(body.ws), exe = await godot(), fps = Math.min(120, Math.max(10, Number(body.fps) || 30))
    if (await projectName(root) === null) throw new Error('There is no project.godot in this folder. / لا يوجد project.godot في هذا المجلد')
    if (recording?.child != null) killTree(recording.child)
    const video = path.join(await videoFolder(), `game-${new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19)}.avi`)
    const child = spawn(exe, ['--path', root, '--write-movie', video, '--fixed-fps', String(fps)], { stdio: 'ignore', windowsHide: false }), mine = { child: child as ChildProcess | null, video }
    recording = mine
    child.on('error', () => { mine.child = null })
    child.on('close', () => { mine.child = null; reveal(video) })
    sendJson(res, 200, { ok: true, video, fps, message: 'Recording started — close the game window to stop' })
    return true
  }
  if (route === 'GET /tools/api/record/status') { sendJson(res, 200, { recording: recording?.child != null, video: recording?.video ?? null }); return true }
  if (route === 'POST /tools/api/record/stop') {
    if (recording?.child != null) killTree(recording.child)
    sendJson(res, 200, { ok: true, video: recording?.video ?? null })
    return true
  }
  sendJson(res, 404, { error: `not found: ${route}` })
  return true
}
