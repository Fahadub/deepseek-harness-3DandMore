/**
 * tool-assets.ts — Strict Opt-In Local Assets Catalog with Persistent Link State,
 * Per-Asset Hide/Unhide, and Safe Delete.
 *
 * POLICY (OPT-IN ONLY):
 * The AI must NOT search or use ready-made local assets on any request UNLESS:
 *   (1) The user explicitly enables the 3D Assets Link toggle (`linked === true`), OR
 *   (2) The user explicitly asks in their prompt to use ready-made/local assets
 *       (`user_explicitly_requested === true`).
 *
 * Hidden assets (`assets-state.json -> hidden[]`) and deleted files are NEVER
 * returned to the AI model so the user has full control over which GLB assets
 * the model sees or skips.
 */
import { promises as fs, constants as fsConstants } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import type { Context } from '@deepseek-ai/cordis'
import { defineTool } from '@deepseek-ai/dsh-tools'
import { readGlbInfo, type GlbInfo } from './lib/glb-info.ts'
import { groupOf, MODEL_GROUPS, type ModelGroup } from './lib/model-groups.ts'
import { toolsHome } from './lib/util.ts'

async function uiLangSync(): Promise<string> {
  try {
    const f = path.join(toolsHome(), 'ui-lang.json')
    const t = await fs.readFile(f, 'utf8')
    const l = (JSON.parse(t) as { lang?: string }).lang
    return l === 'en' || l === 'zh' ? l : 'ar'
  } catch { return 'ar' }
}

export const name = 'tool-assets'
export const inject = ['tools']

export const MODEL_EXT = new Set(['.glb', '.gltf', '.fbx', '.obj', '.ply', '.stl'])
export const IMAGE_EXT = new Set(['.png', '.jpg', '.jpeg', '.webp'])
const SKIP_DIRS = new Set(['node_modules', '.git', '.dsh-tools', '.godot', 'dist', 'build'])
const MAX_FILES_PER_FOLDER = 2500
const MAX_SCAN_BYTES_HINT = 12_000_000_000

export function embeddedPackDir(): string {
  return path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'assets-pack')
}

function pathsFile(): string {
  return path.join(toolsHome(), 'assets-paths.json')
}

function stateFile(): string {
  return path.join(toolsHome(), 'assets-state.json')
}

export function normAssetKey(p: string): string {
  const abs = path.resolve(p).replace(/\\/g, '/')
  return process.platform === 'win32' ? abs.toLowerCase() : abs
}

export interface AssetsState {
  linked: boolean
  hidden: string[]
}

export async function loadAssetsState(): Promise<AssetsState> {
  try {
    const raw = JSON.parse(await fs.readFile(stateFile(), 'utf8')) as Partial<AssetsState>
    const linked = raw.linked === true
    const hidden = Array.isArray(raw.hidden)
      ? [...new Set(raw.hidden.filter((x): x is string => typeof x === 'string' && x.trim() !== '').map(normAssetKey))]
      : []
    return { linked, hidden }
  } catch {
    return { linked: false, hidden: [] }
  }
}

async function saveAssetsState(s: AssetsState): Promise<AssetsState> {
  const clean: AssetsState = {
    linked: Boolean(s.linked),
    hidden: [...new Set(s.hidden.map(normAssetKey))],
  }
  await fs.mkdir(path.dirname(stateFile()), { recursive: true })
  await fs.writeFile(stateFile(), JSON.stringify(clean, null, 2), 'utf8')
  return clean
}

export async function setAssetsLinked(linked: boolean): Promise<AssetsState> {
  const s = await loadAssetsState()
  return saveAssetsState({ ...s, linked: Boolean(linked) })
}

export async function setAssetHidden(absPath: string, hidden: boolean): Promise<AssetsState> {
  const allowed = await isPathInsideAssetFolders(absPath)
  if (!allowed) throw new Error('المسار خارج مجلدات الأصول المسجّلة')
  const key = normAssetKey(absPath)
  const s = await loadAssetsState()
  const set = new Set(s.hidden.map(normAssetKey))
  if (hidden) set.add(key)
  else set.delete(key)
  return saveAssetsState({ ...s, hidden: [...set] })
}

export async function unhideAllAssets(): Promise<AssetsState> {
  const s = await loadAssetsState()
  return saveAssetsState({ ...s, hidden: [] })
}

export async function registeredFolders(): Promise<string[]> {
  const embedded = embeddedPackDir()
  const exists = await fs.access(embedded).then(() => true).catch(() => false)
  let stored: string[] = []
  try {
    const j = JSON.parse(await fs.readFile(pathsFile(), 'utf8')) as { folders?: string[] }
    stored = Array.isArray(j.folders) ? j.folders.filter(p => typeof p === 'string' && p !== '') : []
  } catch { /* first run */ }
  const all = [...(exists ? [embedded] : []), ...stored]
  return [...new Set(all)]
}

export async function isPathInsideAssetFolders(absPath: string): Promise<boolean> {
  if (!absPath || absPath.trim() === '') return false
  const resolved = normAssetKey(absPath)
  const folders = await registeredFolders()
  for (const f of folders) {
    const base = normAssetKey(f)
    if (resolved === base || resolved.startsWith(base + '/')) return true
  }
  return false
}

export async function deleteAssetFile(absPath: string): Promise<{ ok: boolean; deleted: string }> {
  const allowed = await isPathInsideAssetFolders(absPath)
  if (!allowed) throw new Error('لا يُسمح بحذف ملفات خارج مجلدات الأصول المسجّلة')
  const target = path.resolve(absPath)
  const ext = path.extname(target).toLowerCase()
  if (!MODEL_EXT.has(ext) && !IMAGE_EXT.has(ext)) {
    throw new Error('يُسمح بحذف ملفات الأصول ثلاثية الأبعاد والصور فقط')
  }
  const st = await fs.stat(target).catch(() => null)
  if (st === null || !st.isFile()) throw new Error('الملف غير موجود')
  await fs.unlink(target)
  const s = await loadAssetsState()
  const key = normAssetKey(target)
  if (s.hidden.includes(key)) {
    await saveAssetsState({ ...s, hidden: s.hidden.filter(k => k !== key) })
  }
  return { ok: true, deleted: target }
}

export async function addFolder(p: string): Promise<void> {
  const list = await registeredFolders()
  if (list.includes(p)) return
  list.push(p)
  await fs.mkdir(path.dirname(pathsFile()), { recursive: true })
  await fs.writeFile(pathsFile(), JSON.stringify({ folders: list }, null, 2), 'utf8')
}

export async function removeFolder(p: string): Promise<void> {
  if (p === embeddedPackDir()) throw new Error('الحزمة المدمجة دائماً مسجلة ولا تُزال')
  const list = (await registeredFolders()).filter(x => x !== p)
  await fs.writeFile(pathsFile(), JSON.stringify({ folders: list }, null, 2), 'utf8')
}

export interface AssetFile {
  name: string
  rel: string
  abs: string
  size: number
  kind: 'model' | 'image'
  hidden: boolean
}

export interface FolderScan {
  path: string
  embedded: boolean
  models: number
  visible_models: number
  hidden_models: number
  images: number
  total_bytes: number
  files: AssetFile[]
}

export async function scanFolder(p: string, hiddenSet?: Set<string>): Promise<FolderScan> {
  const hidden = hiddenSet ?? new Set((await loadAssetsState()).hidden.map(normAssetKey))
  const out: AssetFile[] = []
  let models = 0
  let visibleModels = 0
  let hiddenModels = 0
  let images = 0
  let bytes = 0
  const walk = async (dir: string, rel: string): Promise<void> => {
    let entries: import('node:fs').Dirent[] = []
    try { entries = await fs.readdir(dir, { withFileTypes: true }) } catch { return }
    for (const e of entries) {
      if (SKIP_DIRS.has(e.name)) continue
      const full = path.join(dir, e.name)
      const r = rel === '' ? e.name : `${rel}/${e.name}`
      if (e.isDirectory()) {
        await walk(full, r)
      } else {
        const ext = path.extname(e.name).toLowerCase()
        const kind = MODEL_EXT.has(ext) ? 'model' : IMAGE_EXT.has(ext) ? 'image' : null
        if (kind === null) continue
        let size = 0
        try { size = (await fs.stat(full)).size } catch { continue }
        const isHidden = hidden.has(normAssetKey(full))
        bytes += size
        if (kind === 'model') {
          models++
          if (isHidden) hiddenModels++
          else visibleModels++
        } else {
          images++
        }
        if (out.length < MAX_FILES_PER_FOLDER) {
          out.push({ name: e.name, rel: r, abs: full, size, kind, hidden: isHidden })
        }
      }
      if (bytes > MAX_SCAN_BYTES_HINT) return
    }
  }
  await walk(p, '')
  out.sort((a, b) => (a.kind === b.kind ? a.name.localeCompare(b.name) : a.kind === 'model' ? -1 : 1))
  return {
    path: p,
    embedded: p === embeddedPackDir(),
    models,
    visible_models: visibleModels,
    hidden_models: hiddenModels,
    images,
    total_bytes: bytes,
    files: out,
  }
}

export async function scanAll(): Promise<FolderScan[]> {
  const state = await loadAssetsState()
  const hiddenSet = new Set(state.hidden.map(normAssetKey))
  const folders = await registeredFolders()
  const scans: FolderScan[] = []
  for (const f of folders) {
    const ok = await fs.access(f, fsConstants.F_OK).then(() => true).catch(() => false)
    if (!ok) continue
    scans.push(await scanFolder(f, hiddenSet))
  }
  return scans
}

export interface GlbGalleryEntry {
  name: string
  rel: string
  abs: string
  size: number
  folder: string
  embedded: boolean
  hidden: boolean
  /** What the model is, told from its name. */
  group: ModelGroup
  /** Last change in milliseconds; part of the key under which a picture of the model is kept. */
  mtime: number
  tris: number
  joints: number
  clips: string[]
  /** Why no viewer can open the file, when that is so. */
  problem?: GlbInfo['problem']
}

/** Runs `work` on every item, at most `width` at a time, keeping the order. */
async function mapLimited<T, R>(items: T[], width: number, work: (item: T) => Promise<R>): Promise<R[]> {
  const out: R[] = []
  let next = 0
  await Promise.all(Array.from({ length: Math.min(width, items.length) }, async () => {
    while (next < items.length) {
      const i = next++
      out[i] = await work(items[i])
    }
  }))
  return out
}

/** The parts of a gallery entry that are read from the file itself. */
async function describeGlb(abs: string): Promise<Pick<GlbGalleryEntry, 'mtime' | 'tris' | 'joints' | 'clips' | 'problem'>> {
  try {
    const [info, st] = await Promise.all([readGlbInfo(abs), fs.stat(abs)])
    return { mtime: Math.round(st.mtimeMs), tris: info.tris, joints: info.joints, clips: info.clips, ...(info.problem !== undefined ? { problem: info.problem } : {}) }
  } catch {
    // ENOENT, EACCES: removed or locked between the folder scan and now.
    return { mtime: 0, tris: 0, joints: 0, clips: [], problem: 'broken' }
  }
}

export async function listGlbGallery(): Promise<{
  linked: boolean
  total_glbs: number
  visible_glbs: number
  hidden_glbs: number
  glbs: GlbGalleryEntry[]
}> {
  const state = await loadAssetsState()
  const scans = await scanAll()
  const found = scans.flatMap(s => s.files.filter(f => f.kind === 'model' && /\.glb$/i.test(f.name)).map(file => ({ scan: s, file })))
  const glbs = await mapLimited(found, 24, async ({ scan, file }): Promise<GlbGalleryEntry> => ({
    name: file.name,
    rel: file.rel,
    abs: file.abs,
    size: file.size,
    folder: scan.path,
    embedded: scan.embedded,
    hidden: file.hidden,
    group: groupOf(file.name),
    ...(await describeGlb(file.abs)),
  }))
  const hiddenGlbs = glbs.filter(g => g.hidden).length
  return {
    linked: state.linked,
    total_glbs: glbs.length,
    visible_glbs: glbs.length - hiddenGlbs,
    hidden_glbs: hiddenGlbs,
    glbs,
  }
}

export function apply(ctx: Context): void {
  ctx.tools.register(defineTool({
    name: 'local_assets',
    description:
      'STRICT OPT-IN catalog of ready-made local 3D assets (embedded pack + user folders). ' +
      'MANDATORY OPT-IN POLICY: Do NOT call or use ready-made local assets on normal user prompts! ' +
      'ONLY use local assets when EITHER (a) the user turned ON the 3D Assets Link (`linked === true` via More -> أصول 3D), OR ' +
      '(b) the user EXPLICITLY asked in their prompt to use ready-made/local assets (pass `user_explicitly_requested: true`). ' +
      'When unlinked and not explicitly requested, this tool returns `allowed: false` and an empty list — build original cohesive 3D/2D assets via Blender (`blender_code` + `blender_studio_detail`), `studio_painter`, or clean procedural geometry instead! ' +
      'Any asset the user HID or DELETED in the GLB Gallery is automatically filtered out and must NEVER be referenced. ' +
      'A character or creature without clips stands still: give it clips with `auto_animate`. ' +
      'When allowed, curate only 6–18 stylistically cohesive models and verify real post-animation SkinnedMesh feet height so characters never sink below the terrain.',
    parameters: {
      query: { type: 'string', description: 'Optional case-insensitive filter on file name (arabic or english)' },
      kind: { type: 'string', description: 'Optional: "model" or "image" to filter one kind' },
      group: { type: 'string', description: `Optional: only models of one group — ${MODEL_GROUPS.join(', ')}` },
      user_explicitly_requested: { type: 'boolean', description: 'Set true ONLY if the user explicitly asked in their message to use ready-made/local assets' },
    },
    output: { schema: { type: 'json' }, render: (_a, v) => [{ type: 'text', text: JSON.stringify(v) }] },
    async execute(args) {
      const state = await loadAssetsState()
      const explicit = args.user_explicitly_requested === true
      const allowed = state.linked || explicit
      const harnessRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..')
      const uiLang = await uiLangSync()
      const contentLangPolicy = 'لغة محتوى أي لعبة تبنيها (واجهة Godot أو three.js أو نصوص المشهد) = ui_lang أعلاه تلقائياً — عربي إن كانت ar، إنجليزي كامل إن كانت en، صيني إن كانت zh. استثناء: لغة رسائل العميل في الشات تتقدم — إن كان يكتب بلغة أخرى فابنِ المحتوى بها وأخبره. ركّز نصوص اللعبة في ملف واحد (مثل i18n/strings) ليسهل تبديلها.'
      const harnessPolicy = 'مسار المحرر (الهارنس) أعلاه — يعمل أينما وُضع المجلد. عند اكتشاف خطأ أو مرجع ميت داخل المحرر: اقترح التعديل على العميل وانتظر إذنه الصريح قبل أي تغيير داخله — لا تعدّل المحرر من تلقاء نفسك.'

      if (!allowed) {
        return {
          linked: false,
          allowed: false,
          hidden_excluded_count: state.hidden.length,
          policy:
            'الأصول الجاهزة غير مربوطة حالياً (Assets Link = OFF). يُمنع تماماً استخدام أو استدعاء الأصول الجاهزة على أي طلب ما لم يذكرها المستخدم صراحةً في طلبه أو يفعّل ربط «أصول 3D» من قائمة المزيد (More). صمّم وابنِ الأصول والمجسمات أصلياً حسب الطلب بـ Blender أو studio_painter أو three.js.',
          harness_root: harnessRoot,
          ui_lang: uiLang,
          content_lang_policy: contentLangPolicy,
          harness_policy: harnessPolicy,
          folders: [],
        }
      }

      const scans = await scanAll()
      const q = (args.query ?? '').toLowerCase().trim()
      const kind = args.kind === 'model' || args.kind === 'image' ? args.kind : null
      const group = MODEL_GROUPS.find(g => g === args.group?.trim().toLowerCase()) ?? null
      let hiddenExcludedCount = 0
      const folders = scans.map(s => {
        const visibleFiles = s.files.filter(f => {
          if (f.hidden) { hiddenExcludedCount++; return false }
          return (q === '' || f.name.toLowerCase().includes(q) || f.rel.toLowerCase().includes(q)) &&
            (kind === null || f.kind === kind) &&
            (group === null || (f.kind === 'model' && groupOf(f.name) === group))
        })
        return {
          path: s.path,
          embedded: s.embedded,
          models: s.visible_models,
          hidden_models: s.hidden_models,
          images: s.images,
          total_bytes: s.total_bytes,
          matches: visibleFiles.slice(0, 300).map(f => ({ name: f.name, abs: f.abs, rel: f.rel, kind: f.kind, size: f.size, ...(f.kind === 'model' ? { group: groupOf(f.name) } : {}) })),
          matches_shown: Math.min(visibleFiles.length, 300),
          matches_total: visibleFiles.length,
        }
      })
      return {
        linked: state.linked,
        allowed: true,
        hidden_excluded_count: hiddenExcludedCount,
        policy:
          'الأصول المربوطة/المطلوبة ظاهرة هنا فقط — تم استبعاد كافة الأصول المخفية والمحذوفة تلقائياً فتجاوزها تماماً. اختر فقط أصولاً متناسقة الأسلوب والثقافة والمقياس (6–18 أصلاً منسجماً) وتحقق من ارتفاع القدمين بعد أول إطار أنيميشن لأي SkinnedMesh.',
        harness_root: harnessRoot,
        ui_lang: uiLang,
        content_lang_policy: contentLangPolicy,
        harness_policy: harnessPolicy,
        folders,
      }
    },
  }))
}
