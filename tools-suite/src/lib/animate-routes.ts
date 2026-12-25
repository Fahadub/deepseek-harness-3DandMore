/**
 * HTTP endpoints of the Animation Studio and of the moving pictures in the gallery, all
 * under /tools/api. hub-server.ts hands every request to handleAnimateRoute first.
 */
import { createReadStream, promises as fs } from 'node:fs'
import path from 'node:path'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { isPathInsideAssetFolders } from '../tool-assets.ts'
import { blenderStatus } from '../tool-blender.ts'
import { CLIPS_BY_KIND, MODEL_FORMATS, MODEL_KINDS, parseAnimateOptions } from './auto-animator.ts'
import type { AnimateJob } from './animate-jobs.ts'
import { animatedFolder, animateQueue } from './animate-service.ts'
import { readGlbInfo } from './glb-info.ts'
import { groupOf } from './model-groups.ts'
import { findThumb, saveThumb } from './model-thumbs.ts'
import { mimeFor, readBody, readJsonBody, safeJoin, sendJson, walk } from './util.ts'

export interface AnimateRouteDeps {
  /** Registered workspaces of the web UI. */
  workspaces: () => Array<{ id: string, path: string }>
}

const isModel = (file: string): boolean => MODEL_FORMATS.some(f => file.toLowerCase().endsWith(f))
const inside = (root: string, file: string): boolean => {
  const rel = path.relative(root, file)
  return rel !== '' && !rel.startsWith('..') && !path.isAbsolute(rel)
}

/** A job as the page needs it. */
function view(job: AnimateJob, roots: string[]): object {
  const root = roots.find(r => inside(r, job.out))
  return {
    id: job.id, name: job.name, status: job.status, share: job.share, stage: job.stage, detail: job.detail, options: job.options,
    source: job.source, out: job.out, rel: root === undefined ? null : path.relative(root, job.out).replace(/\\/g, '/'), workspace: root ?? null,
    error: job.error ?? null, created: job.createdAt, started: job.startedAt ?? null, finished: job.finishedAt ?? null,
    result: job.result === undefined ? null : {
      kind: job.result.cls, mode: job.result.mode, clips: job.result.clips, left_out: job.result.left_out, bones: job.result.bones, height: job.result.height,
      triangles: job.result.triangles, triangles_before: job.result.triangles_before, bytes: job.result.bytes, bytes_before: job.result.bytes_before,
      took: job.result.took, notes: job.result.notes,
    },
  }
}

/** Sends a file without holding all of it in memory. */
async function sendFile(res: ServerResponse, file: string, headers: Record<string, string> = {}): Promise<void> {
  const st = await fs.stat(file)
  res.writeHead(200, { 'content-type': mimeFor(file), 'content-length': st.size, 'cache-control': 'no-store', ...headers })
  await new Promise<void>((resolve, reject) => {
    createReadStream(file).on('error', reject).pipe(res).on('finish', resolve).on('close', resolve)
  })
}

/** The model a request means, once it is certain that the pages may open it. */
async function allowedModel(source: { abs?: unknown, ws?: unknown, p?: unknown }, roots: Map<string, string>): Promise<string> {
  let file: string
  if (typeof source.abs === 'string' && source.abs.trim() !== '') {
    file = path.resolve(source.abs)
    if (!(await isPathInsideAssetFolders(file)) && ![...roots.values()].some(r => inside(r, file))) {
      throw new Error('This file is in no asset folder and no open project. / الملف خارج مجلدات الأصول والمشاريع')
    }
  } else {
    const root = roots.get(String(source.ws ?? ''))
    if (root === undefined) throw new Error('Unknown project. / المشروع غير معروف')
    file = safeJoin(root, String(source.p ?? ''))
  }
  if (!isModel(file)) throw new Error(`Not a model file (${MODEL_FORMATS.join(' ')}): ${path.basename(file)} / ليس ملف مجسم`)
  if (!(await fs.stat(file).then(s => s.isFile(), () => false))) throw new Error(`File not found: ${path.basename(file)} / الملف غير موجود`)
  return file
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
export async function handleAnimateRoute(req: IncomingMessage, res: ServerResponse, url: URL, p: string, deps: AnimateRouteDeps): Promise<boolean> {
  if (!p.startsWith('/tools/api/animate/') && p !== '/tools/api/assets/thumb') return false
  const queue = animateQueue()
  const spaces = deps.workspaces()
  const roots = new Map(spaces.flatMap(w => [[w.id, w.path], [w.path, w.path]] as Array<[string, string]>))
  const route = `${req.method} ${p}`

  if (route === 'GET /tools/api/assets/thumb' || route === 'POST /tools/api/assets/thumb') {
    const file = await allowedModel({ abs: url.searchParams.get('abs') }, roots)
    if (req.method === 'POST') {
      await saveThumb(file, await readBody(req, 700 * 1024))
      sendJson(res, 200, { ok: true })
      return true
    }
    const strip = await findThumb(file)
    if (strip === null) { res.writeHead(204, { 'cache-control': 'no-store' }); res.end(); return true }
    res.writeHead(200, { 'content-type': 'image/webp', 'content-length': strip.length, 'cache-control': 'private, max-age=604800' })
    res.end(strip)
    return true
  }
  if (route === 'GET /tools/api/animate/meta') {
    sendJson(res, 200, { ok: true, kinds: MODEL_KINDS, clips: CLIPS_BY_KIND, formats: MODEL_FORMATS, blender: await blenderStatus() })
    return true
  }
  if (route === 'GET /tools/api/animate/models') {
    const root = roots.get(url.searchParams.get('ws') ?? '')
    if (root === undefined) { sendJson(res, 200, { models: [] }); return true }
    const files = (await walk(root, { maxEntries: 12000 })).filter(e => e.isFile && isModel(e.rel)).slice(0, 800)
    const models = await Promise.all(files.map(async (e) => {
      const info = e.rel.toLowerCase().endsWith('.glb') ? await readGlbInfo(e.abs).catch(() => null) : null
      return { name: path.basename(e.rel), rel: e.rel, abs: e.abs, size: e.size, mtime: e.mtime, group: groupOf(e.rel.split('/').at(-1) ?? e.rel), tris: info?.tris ?? 0, joints: info?.joints ?? 0, clips: info?.clips ?? [], ...(info?.problem !== undefined ? { problem: info.problem } : {}) }
    }))
    sendJson(res, 200, { models })
    return true
  }
  if (route === 'GET /tools/api/animate/jobs') {
    const jobs = await queue.list()
    sendJson(res, 200, { jobs: jobs.map(j => view(j, spaces.map(w => w.path))) })
    return true
  }
  if (route === 'POST /tools/api/animate/start') {
    const body = await readJsonBody(req)
    const sources = Array.isArray(body.sources) ? body.sources as Array<Record<string, unknown>> : []
    if (sources.length === 0) throw new Error('Choose at least one model. / اختر مجسماً واحداً على الأقل')
    if (sources.length > 200) throw new Error('At most 200 models at once. / 200 مجسم كحد أقصى في المرة')
    const options = parseAnimateOptions(typeof body.options === 'object' && body.options !== null ? body.options as Record<string, unknown> : {})
    const files = []
    for (const s of sources) files.push(await allowedModel(typeof s === 'object' && s !== null ? s : {}, roots))
    const folder = animatedFolder(roots.get(String(body.ws ?? '')) ?? null)
    const jobs = []
    for (const f of files) jobs.push(await queue.add(f, folder, options))
    sendJson(res, 200, { ok: true, jobs: jobs.map(j => view(j, spaces.map(w => w.path))) })
    return true
  }
  if (route === 'POST /tools/api/animate/cancel') {
    const body = await readJsonBody(req)
    const ids = body.all === true ? (await queue.list()).filter(j => j.status === 'queued' || j.status === 'running').map(j => j.id) : [String(body.id ?? '')]
    let stopped = 0
    // Waiting jobs first: stopping the running one would start the next in line.
    for (const id of ids) if ((await queue.get(id))?.status === 'queued' && await queue.cancel(id)) stopped++
    for (const id of ids) if (await queue.cancel(id)) stopped++
    sendJson(res, 200, { ok: true, stopped })
    return true
  }
  if (route === 'POST /tools/api/animate/remove') {
    const body = await readJsonBody(req)
    const gone = await queue.remove(String(body.id ?? ''), body.delete_file === true)
    sendJson(res, gone ? 200 : 404, gone ? { ok: true } : { error: 'No finished job with this id. / لا توجد مهمة منتهية بهذا المعرف' })
    return true
  }
  if (route === 'GET /tools/api/animate/file') {
    const job = await queue.get(url.searchParams.get('id') ?? '')
    if (job === undefined || job.status !== 'done') { sendJson(res, 404, { error: 'No such result. / لا توجد نتيجة' }); return true }
    const name = path.basename(job.out)
    await sendFile(res, job.out, url.searchParams.get('download') === '1'
      ? { 'content-disposition': `attachment; filename="${name.replace(/[^\x20-\x7e]|["\\]/g, '_')}"; filename*=UTF-8''${encodeURIComponent(name)}` }
      : {})
    return true
  }
  sendJson(res, 404, { error: `not found: ${route}` })
  return true
}
