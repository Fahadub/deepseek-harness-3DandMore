/**
 * HTTP endpoints of the JS Studio, and /tools/site/<project>/…, which serves the files of a
 * project so that a page finds its own scripts, pictures and models by relative addresses.
 * hub-server.ts hands every request to handleStudioRoute after the animation routes.
 */
import { createReadStream, existsSync, promises as fs } from 'node:fs'
import path from 'node:path'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { fileURLToPath } from 'node:url'
import { isPathInsideAssetFolders } from '../tool-assets.ts'
import { mimeFor, readJsonBody, safeJoin, sendJson, toolsDirFor } from './util.ts'

export interface StudioWorkspace { id: string, path: string, title?: string }

export interface StudioRouteDeps {
  /** Registered workspaces of the web UI. */
  workspaces: () => StudioWorkspace[]
  /** Registers a folder as a workspace. */
  register: (folder: string) => Promise<StudioWorkspace>
}

const SUITE = fileURLToPath(new URL('../../', import.meta.url))
const COPY_SUFFIX = '-تحرير'
/** Folders that an editing copy does not need. */
const NOT_COPIED = new Set(['node_modules', '.git'])
/** Files of the bundled three.js that an exported scene needs. */
const EXPORT_LIBS = ['loaders/GLTFLoader.js', 'loaders/DRACOLoader.js', 'utils/BufferGeometryUtils.js', 'utils/SkeletonUtils.js', 'libs/meshopt_decoder.module.js', 'libs/meshopt_simplifier.module.js', 'libs/draco/draco_wasm_wrapper.js', 'libs/draco/draco_decoder.wasm']
export const EXPORT_FOLDER = 'studio-scene'

/**
 * Copies a project beside itself; the original stays as it is.
 * @param folder - the project.
 * @returns the new folder, named after the original with a number when the name is taken.
 */
export async function copyProject(folder: string): Promise<string> {
  const base = folder.replace(/[\\/]+$/, '').replace(new RegExp(`${COPY_SUFFIX}(?:-\\d+)?$`), '') + COPY_SUFFIX
  let target = base
  for (let i = 2; existsSync(target); i++) target = `${base}-${i}`
  await fs.cp(folder, target, { recursive: true, errorOnExist: true, force: false, filter: source => !NOT_COPIED.has(path.basename(source)) || source === folder })
  return target
}

/**
 * Brings a model of an asset folder into a project.
 * @param root - the project.
 * @param source - absolute path of the model.
 * @returns path inside the project; a copy of the same size and name is used again.
 */
export async function importModel(root: string, source: string): Promise<string> {
  const ext = path.extname(source), name = path.basename(source, ext), size = (await fs.stat(source)).size, folder = path.join(root, 'assets', '3d')
  await fs.mkdir(folder, { recursive: true })
  for (let i = 1; ; i++) {
    const file = `${i === 1 ? name : `${name}-${i}`}${ext}`, target = path.join(folder, file), there = await fs.stat(target).catch(() => null)
    if (there === null) await fs.copyFile(source, target)
    else if (there.size !== size) continue
    return `assets/3d/${file}`
  }
}

interface SceneFile { objects: Array<{ file: string }> }

/** A scene as the page sends it; every model has to lie inside the project. */
async function checkScene(raw: unknown, root: string): Promise<SceneFile> {
  const scene = raw as Partial<SceneFile> | null
  if (typeof scene !== 'object' || scene === null || !Array.isArray(scene.objects)) throw new Error('A scene with a list of objects is expected. / يلزم إرسال مشهد فيه قائمة عناصر')
  for (const o of scene.objects) {
    if (typeof o?.file !== 'string' || !(await fs.stat(safeJoin(root, o.file)).then(s => s.isFile(), () => false))) throw new Error(`Model not found in the project: ${String(o?.file)} / المجسم غير موجود في المشروع`)
  }
  return scene as SceneFile
}

/**
 * Writes a page that shows a scene and lets the player walk through it.
 * @param root - the project.
 * @param raw - scene of the studio.
 * @returns path of the page inside the project.
 */
export async function exportScene(root: string, raw: unknown): Promise<string> {
  const scene = await checkScene(raw, root), folder = path.join(root, EXPORT_FOLDER), web = path.join(SUITE, 'web'), three = path.join(SUITE, 'three')
  await fs.mkdir(path.join(folder, 'libs'), { recursive: true })
  const copies: Array<[string, string]> = [
    [path.join(web, 'export', 'index.html'), 'index.html'], [path.join(web, 'export', 'main.js'), 'main.js'], [path.join(web, 'stage.js'), 'stage.js'], [path.join(web, 'play.js'), 'play.js'], [path.join(web, 'lighten.js'), 'lighten.js'],
    [path.join(three, 'three.module.js'), 'libs/three.module.js'], ...EXPORT_LIBS.map((f): [string, string] => [path.join(three, 'examples', 'jsm', f), `libs/addons/${f}`]),
  ]
  for (const [from, to] of copies) {
    const target = path.join(folder, to)
    await fs.mkdir(path.dirname(target), { recursive: true })
    await fs.copyFile(from, target)
  }
  await fs.writeFile(path.join(folder, 'scene.json'), `${JSON.stringify(scene, null, 2)}\n`, 'utf8')
  return `${EXPORT_FOLDER}/index.html`
}

/** Sends a file of a project; a folder answers with its index.html. */
async function sendSite(res: ServerResponse, root: string, rel: string): Promise<void> {
  let file = safeJoin(root, rel), st = await fs.stat(file).catch(() => null)
  if (st?.isDirectory() === true) { file = path.join(file, 'index.html'); st = await fs.stat(file).catch(() => null) }
  if (st === null || !st.isFile()) { sendJson(res, 404, { error: `not found: ${rel}` }); return }
  res.writeHead(200, { 'content-type': mimeFor(file), 'content-length': st.size, 'cache-control': 'no-store' })
  await new Promise<void>((resolve, reject) => {
    createReadStream(file).on('error', reject).pipe(res).on('finish', resolve).on('close', resolve)
  })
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
export async function handleStudioRoute(req: IncomingMessage, res: ServerResponse, url: URL, p: string, deps: StudioRouteDeps): Promise<boolean> {
  const rootOf = (key: unknown): string => {
    const found = deps.workspaces().find(w => w.id === key || w.path === key)
    if (found === undefined) throw new Error('Unknown project — open it first. / المشروع غير معروف، افتحه أولًا')
    return found.path
  }
  if (req.method === 'GET' && p.startsWith('/tools/site/')) {
    const [id, ...rest] = p.slice('/tools/site/'.length).split('/')
    // Without the slash the page would look for its files one level too high.
    if (rest.length === 0 && !url.pathname.endsWith('/')) { res.writeHead(302, { location: `${url.pathname}/` }); res.end(); return true }
    await sendSite(res, rootOf(id), rest.join('/') || 'index.html')
    return true
  }
  const route = `${req.method} ${p}`
  if (route === 'GET /tools/api/studio/scene') {
    const text = await fs.readFile(path.join(toolsDirFor(rootOf(url.searchParams.get('ws'))), 'studio', 'scene.json'), 'utf8').catch(() => null)
    sendJson(res, 200, { scene: text === null ? null : JSON.parse(text) as unknown })
    return true
  }
  if (route === 'POST /tools/api/studio/import') {
    const body = await readJsonBody(req), root = rootOf(body.ws), source = path.resolve(String(body.abs ?? ''))
    if (!/\.(?:glb|gltf)$/i.test(source) || !(await isPathInsideAssetFolders(source))) throw new Error('This file is in no asset folder. / الملف خارج مجلدات الأصول')
    sendJson(res, 200, { ok: true, file: await importModel(root, source) })
    return true
  }
  if (route === 'POST /tools/api/studio/export') {
    const body = await readJsonBody(req), root = rootOf(body.ws), page = await exportScene(root, body.scene), id = deps.workspaces().find(w => w.path === root)?.id ?? ''
    sendJson(res, 200, { ok: true, page, url: `/tools/site/${encodeURIComponent(id)}/${page}` })
    return true
  }
  if (route === 'POST /tools/api/studio/clone') {
    const target = await copyProject(rootOf((await readJsonBody(req)).ws)), made = await deps.register(target)
    sendJson(res, 200, { ok: true, path: target, ws: made.id })
    return true
  }
  return false
}
