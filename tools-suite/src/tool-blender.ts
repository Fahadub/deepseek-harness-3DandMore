/**
 * tool-blender.ts — Headless Blender 4.5 integration + X-Ray Asset Inspector
 * + 360° Studio Turntable + Blender→GLB→Godot/Three.js Asset Pipeline + Godot Verify + Universal Game Architect.
 *
 * No MCP addon, no running GUI: every call spawns `blender --background
 * --factory-startup --python <script>` and parses a JSON result printed
 * between @@DSH_BEGIN@@ / @@DSH_END@@ markers, so stdout noise never corrupts the payload.
 *
 * Tools:
 *   - game_build_guide  : universal multi-engine/multi-genre architecture plan
 *   - godot_verify      : headless Godot 4.7 import + runtime verification
 *   - blender_code      : execute Python/bpy in Blender 4.5 headless
 *   - asset_inspect     : X-ray telemetry (bounds, tris, rig, bones, actions, UVs, materials, warnings)
 *   - blender_turntable : 4-angle 2x2 studio contact sheet PNG for 360° visual QA
 *   - asset_pipeline    : import -> ordered ops (transforms, floor, normals, smooth, decimate, collision) -> GLB -> Godot import
 */
import { spawn } from 'node:child_process'
import { promises as fs, constants as fsConstants } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { validateAssetOps, engineLogErrors, engineRunPassed } from './lib/engine-contract.ts'
import { findBlenderUnix, findGodotUnix } from './lib/programs.ts'
import { killTree, safeJoin } from './lib/util.ts'
import { buildGameGuide, SUPPORTED_ENGINES } from './lib/game-build-guide.ts'
import { generateSfxWav, SFX_PRESETS } from './lib/sfx-generate.ts'
import { auditGodotProject } from './lib/godot-scene-audit.ts'
import { scaffoldGameProject, SCAFFOLD_TEMPLATES } from './lib/game-scaffold.ts'
import { buildWorldRealismPlan, BIOME_PRESETS } from './lib/world-realism-architect.ts'
import { auditSceneWorld } from './lib/scene-world-audit.ts'
import { runStudioPainter, PAINTER_MODES, PAINTER_STYLES } from './lib/studio-painter.ts'
import { auditPhysicsAndCamera } from './lib/physics-camera-audit.ts'
import { runVisualEye, VISION_CONTEXTS } from './lib/visual-eye.ts'
import type { Context } from '@deepseek-ai/cordis'
import { defineTool } from '@deepseek-ai/dsh-tools'

export const name = 'tool-blender'
export const inject = ['tools']

const SUITE_DIR = fileURLToPath(new URL('../', import.meta.url))
export const BLENDER_DIR = path.join(SUITE_DIR, 'blender')
export const GODOT_EXE = path.join(SUITE_DIR, 'godot', 'Godot.exe')

const RESULT_BEGIN = '@@DSH_BEGIN@@'
const RESULT_END = '@@DSH_END@@'

function resolveWorkspace(exec: unknown): string {
  const cwd = (exec as { agent?: { session?: { header?: { cwd?: string } } } })?.agent?.session?.header?.cwd
  if (typeof cwd !== 'string' || cwd === '') throw new Error('no workspace selected for this session')
  return cwd
}

interface RunResult { code: number | null, out: string, timedOut: boolean }

/** Spawn + capture with a hard timeout; kills the whole process tree on Windows. */
export function runCaptured(exe: string, args: string[], opts: { cwd?: string, timeoutMs: number, env?: NodeJS.ProcessEnv }): Promise<RunResult> {
  return new Promise((resolve) => {
    let settled = false
    let timedOut = false
    const child = spawn(exe, args, { cwd: opts.cwd, windowsHide: true, env: opts.env })
    let out = ''
    child.stdout.on('data', (d: Buffer) => { out = (out + d.toString()).slice(-400_000) })
    child.stderr.on('data', (d: Buffer) => { out = (out + d.toString()).slice(-400_000) })
    const finish = (r: RunResult) => { if (!settled) { settled = true; clearTimeout(timer); resolve(r) } }
    const timer = setTimeout(() => {
      timedOut = true
      killTree(child)
    }, opts.timeoutMs)
    child.on('error', (err) => finish({ code: -1, out: out + String(err), timedOut: false }))
    child.on('close', (code) => finish({ code, out, timedOut }))
  })
}

/** Extract the JSON payload between the markers; null when absent/truncated. */
function parseMarkers(out: string): { ok: boolean, log?: string, error?: string, [k: string]: unknown } | null {
  const i = out.lastIndexOf(RESULT_BEGIN)
  const j = out.lastIndexOf(RESULT_END)
  if (i === -1 || j === -1 || j <= i) return null
  const body = out.slice(i + RESULT_BEGIN.length, j).trim()
  try {
    return JSON.parse(body) as { ok: boolean, log?: string, error?: string }
  } catch {
    return null
  }
}

export async function resolveBlender(): Promise<string | null> {
  if (process.platform !== 'win32') return findBlenderUnix(BLENDER_DIR)
  const candidates = [
    path.join(BLENDER_DIR, 'blender.exe'),
    process.env.BLENDER_PATH ?? '',
    'C:\\Program Files\\Blender Foundation\\blender.exe',
  ].filter(p => p !== '')
  for (const c of candidates) {
    try { await fs.access(c, fsConstants.F_OK); return c } catch { /* next */ }
  }
  for (const root of ['C:\\Program Files\\Blender Foundation', 'C:\\Program Files (x86)\\Blender Foundation']) {
    let entries: string[] = []
    try { entries = await fs.readdir(root) } catch { continue }
    for (const e of entries.sort().reverse()) {
      const candidate = path.join(root, e, 'blender.exe')
      try { await fs.access(candidate, fsConstants.F_OK); return candidate } catch { /* next */ }
    }
  }
  return null
}

let blenderCache: { at: number, exe: string | null, version: string | null } | null = null

export function clearBlenderCache(): void { blenderCache = null }

export async function blenderStatus(): Promise<{ installed: boolean, path: string | null, version: string | null }> {
  const now = Date.now()
  if (blenderCache !== null && now - blenderCache.at < 60_000) {
    return { installed: blenderCache.exe !== null, path: blenderCache.exe, version: blenderCache.version }
  }
  const exe = await resolveBlender()
  let version: string | null = null
  if (exe !== null) {
    const r = await runCaptured(exe, ['--version'], { timeoutMs: 20_000 })
    version = /Blender (\d+\.\d+\.\d+)/.exec(r.out)?.[1] ?? null
  }
  blenderCache = { at: now, exe, version }
  return { installed: exe !== null, path: exe, version }
}

export async function resolveGodot(): Promise<string | null> {
  const directory = path.dirname(GODOT_EXE)
  if (process.platform !== 'win32') return findGodotUnix(directory)
  const files = await fs.readdir(directory).catch(() => [] as string[])
  const candidates = [process.env.GODOT_PATH ?? '', ...files.filter(f => f.endsWith('_console.exe')).sort().reverse().map(f => path.join(directory, f)), GODOT_EXE]
  for (const candidate of candidates) {
    if (!candidate) continue
    if (candidate.endsWith('_console.exe') && !await fs.access(candidate.replace('_console.exe', '.exe')).then(() => true).catch(() => false)) continue
    if (await fs.stat(candidate).then(s => s.isFile()).catch(() => false)) return candidate
  }
  return null
}

export async function godotInstalled(): Promise<boolean> { return (await resolveGodot()) !== null }

const NOT_INSTALLED_HINT = 'Blender غير مثبت — ثبّته من مركز الأدوات (تبويب أصول 3D) أو blender.org، أو اضبط متغير البيئة BLENDER_PATH على مسار blender.exe'

const CODE_HEAD = [
  'import bpy, bmesh, math, os, sys, json, traceback, io, contextlib',
  'sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))',
  'import dsh_mesh as dsh',
  '_g = {"bpy": bpy, "bmesh": bmesh, "math": math, "dsh": dsh, "dsh_mesh": dsh, "__name__": "__dsh__"}',
  '_result = {"ok": False, "log": "", "error": None}',
  '_cap = io.StringIO()',
  'try:',
  '    with contextlib.redirect_stdout(_cap):',
  '        exec(compile(open(__file__ + ".user", encoding="utf-8").read(), "<dsh-blender>", "exec"), _g)',
  '    _result["ok"] = True',
  'except BaseException:',
  '    _result["error"] = traceback.format_exc(limit=8)[-4000:]',
  'finally:',
  '    _result["log"] = _cap.getvalue()[-4000:]',
  'print("@@DSH_BEGIN@@")',
  'print(json.dumps(_result))',
  'print("@@DSH_END@@")',
  '',
].join('\n')

const DSH_MESH_URL = new URL('./lib/dsh-mesh.py', import.meta.url)

const SCRIPT_URLS: Record<string, URL> = {
  'pipeline.py': new URL('./lib/asset-pipeline.py', import.meta.url),
  'inspect.py': new URL('./lib/asset-inspect.py', import.meta.url),
  'turntable.py': new URL('./lib/blender-turntable.py', import.meta.url),
  'pbr-bake.py': new URL('./lib/blender-pbr-bake.py', import.meta.url),
  'rig-animate.py': new URL('./lib/blender-rig-animate.py', import.meta.url),
  'lod-pack.py': new URL('./lib/blender-lod-pack.py', import.meta.url),
  'topology-audit.py': new URL('./lib/mesh-topology-audit.py', import.meta.url),
  'retopo-sculpt.py': new URL('./lib/mesh-retopo-sculpt.py', import.meta.url),
  'studio-detail.py': new URL('./lib/blender-studio-detail.py', import.meta.url),
}

/** Run Blender headless on a prepared script dir; returns parsed payload. */
async function runBlenderScript(exe: string, scriptName: string, extraFiles: Array<{ name: string, content: string }>, timeoutMs: number): Promise<{ payload: { ok: boolean, log?: string, error?: string, [k: string]: unknown } | null, raw: RunResult }> {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'dsh-blender-'))
  try {
    const scriptAbs = path.join(dir, scriptName)
    const staticUrl = SCRIPT_URLS[scriptName]
    await fs.writeFile(scriptAbs, staticUrl ? await fs.readFile(staticUrl, 'utf8') : CODE_HEAD, 'utf8')
    if (!staticUrl) {
      await fs.writeFile(path.join(dir, 'dsh_mesh.py'), await fs.readFile(DSH_MESH_URL, 'utf8'), 'utf8')
    }
    const args = ['--background', '--factory-startup', '--python', scriptAbs]
    const payloadFile = extraFiles.find(f => f.name.endsWith('.json'))
    for (const f of extraFiles) await fs.writeFile(path.join(dir, f.name), f.content, 'utf8')
    if (payloadFile !== undefined) args.push('--', path.join(dir, payloadFile.name))
    const raw = await runCaptured(exe, args, { timeoutMs })
    return { payload: parseMarkers(raw.out), raw }
  } finally {
    await fs.rm(dir, { recursive: true, force: true }).catch(() => { /* temp cleanup is best-effort */ })
  }
}

async function godotImport(projectDir: string): Promise<{ imported: boolean, note: string }> {
  if (!(await godotInstalled())) return { imported: false, note: 'Godot غير مثبت — الملف المصدَّر جاهز بالفعل في الأصول' }
  const exe = await resolveGodot()
  const r1 = await runCaptured(exe as string, ['--headless', '--editor', '--import', '--quit', '--path', projectDir], { cwd: projectDir, timeoutMs: 120_000 })
  if (engineRunPassed(r1)) return { imported: true, note: 'godot --import ok' }
  const r2 = await runCaptured(exe as string, ['--headless', '--editor', '--quit', '--path', projectDir], { timeoutMs: 120_000 })
  if (engineRunPassed(r2)) return { imported: true, note: 'godot editor refresh ok' }
  return { imported: false, note: ('godot import failed: ' + (r2.out || r1.out)).slice(0, 400) }
}

export async function verifyGodot(root: string, frames = 240) {
  if (!Number.isInteger(frames) || frames < 1 || frames > 3600) throw new Error('frames must be an integer from 1 to 3600')
  const project = await fs.readFile(path.join(root, 'project.godot'), 'utf8')
  if (!project.includes('run/main_scene')) throw new Error('No run/main_scene configured in project.godot')
  const exe = await resolveGodot()
  if (!exe) throw new Error('Godot not installed — configure GODOT_PATH or install it from the tools hub')
  const version = await runCaptured(exe, ['--version'], { cwd: root, timeoutMs: 20000 })
  const imported = await runCaptured(exe, ['--headless', '--editor', '--import', '--quit', '--path', root], { cwd: root, timeoutMs: 120000 })
  const ran = engineRunPassed(imported) ? await runCaptured(exe, ['--headless', '--path', root, '--quit-after', String(frames)], { cwd: root, timeoutMs: 120000 }) : null
  return {
    ok: engineRunPassed(imported) && ran !== null && engineRunPassed(ran),
    executable: exe, version: version.out.trim(), requested_frames: frames,
    import: { ok: engineRunPassed(imported), exit_code: imported.code, timed_out: imported.timedOut, errors: engineLogErrors(imported.out), tail: imported.out.slice(-4000) },
    runtime: ran ? { ok: engineRunPassed(ran), exit_code: ran.code, timed_out: ran.timedOut, errors: engineLogErrors(ran.out), tail: ran.out.slice(-4000) } : null,
    limitations: ['Headless import/runtime smoke only; does not prove camera visibility, physics behavior, control quality or physical-device performance.', 'Project scripts may quit before the requested frame count; requested_frames is an upper bound, not measured frames.'],
  }
}

export function apply(ctx: Context): void {
  ctx.tools.register(defineTool({
    name: 'game_build_guide',
    description: 'Universal game engineering architect for ANY engine and ANY genre (Godot 4.7 GDScript/C#, Three.js/WebGL, Blender 4.5 bpy, Solarus Lua, Mixed, Unity C#, Unreal C++, Babylon.js, Phaser 3, Python Pygame/Ursina). Returns engine API mastery notes, genre-adapted camera/physics/AI/game-feel blueprints, capability book paths, and acceptance gates. Always call BEFORE coding a game.',
    parameters: {
      engine: { type: 'string', required: true, description: SUPPORTED_ENGINES.join(' | ') },
      dimension: { type: 'string', required: true, description: '2d | 3d' },
      platforms: { type: 'array', required: true, items: { type: 'string' }, description: 'Requested targets: desktop, mobile, tablet, web' },
      genre: { type: 'string', description: 'Client-requested genre/style (e.g. racing, rpg, platformer, fps, horror, strategy, puzzle, fighting); never default all projects to the same type' },
    },
    output: { schema: { type: 'json' }, render: (_a, v) => [{ type: 'text', text: JSON.stringify(v) }] },
    async execute(args) { return buildGameGuide(args.engine, args.dimension, args.platforms as string[], args.genre) },
  }))

  ctx.tools.register(defineTool({
    name: 'godot_verify',
    description: 'Import and run the current Godot project headlessly (default 240-frame upper bound). Reject nonzero exits, timeouts and SCRIPT ERROR/ERROR logs even when Godot exits 0. Runs project scripts and may update .godot imports. Does not certify visible content, physics or human-like controls; perform viewport and device tests separately.',
    parameters: {
      frames: { type: 'number', description: 'Frame upper bound: 1..3600, default 240' },
      project_dir: { type: 'string', description: 'Optional subdirectory inside workspace containing project.godot (defaults to workspace root)' },
    },
    output: { schema: { type: 'json' }, render: (_a, v) => [{ type: 'text', text: JSON.stringify(v) }] },
    async execute(args, exec) {
      const ws = resolveWorkspace(exec)
      const target = args.project_dir ? safeJoin(ws, String(args.project_dir)) : ws
      return verifyGodot(target, args.frames ?? 240)
    },
  }))

  ctx.tools.register(defineTool({
    name: 'blender_code',
    description: 'Execute Python (bpy / bmesh / dsh) code in headless Blender 4.5 — no GUI, no MCP addon. Each call preloads `bpy`, `bmesh`, `math`, AND the precision clean-topology toolkit `dsh` (`dsh.loft_sections`, `dsh.lathe_profile`, `dsh.symmetric_part`, `dsh.boolean_cut`, `dsh.bevel_hard_edges`, `dsh.make_pbr`, `dsh.measure`). BLENDER 4.5 RULES: use engine="BLENDER_EEVEE_NEXT"; never use mesh.calc_normals() or mesh.use_auto_smooth; Principled BSDF uses "Specular IOR Level", "Coat Weight", "Transmission Weight", "Subsurface Weight", "Emission Strength". Read tools-suite/blender/BLENDER-CAPABILITIES.md. PRECISION CLOSED-LOOP WORKFLOW: build clean quad forms with `dsh.*` -> audit with `mesh_topology_audit` -> tune polygon count/symmetry with `mesh_retopo_sculpt` -> render `blender_turntable(mode="ortho_6"|"diagnostic")` -> compare against reference via `render_audit(mode="shape_match")` -> refine until high fidelity.',
    parameters: {
      code: { type: 'string', required: true, description: 'Python code using bpy, bmesh, and preloaded `dsh` precision modeling helpers (Blender 4.5)' },
    },
    output: { schema: { type: 'json' }, render: (_a, v) => [{ type: 'text', text: JSON.stringify(v) }] },
    async execute(args) {
      const status = await blenderStatus()
      if (!status.installed) throw new Error(NOT_INSTALLED_HINT)
      const { payload, raw } = await runBlenderScript(status.path as string, 'script.py', [{ name: 'script.py.user', content: String(args.code) }], 180_000)
      if (raw.timedOut) throw new Error('انتهت مهلة Blender (180 ثانية) — قسّم العملية إلى خطوات أصغر')
      if (payload === null) {
        return { ok: false, error: 'لم يصل رد صالح من Blender', exit_code: raw.code, tail: raw.out.slice(-1500) }
      }
      if (raw.code !== 0) return { ...payload, ok: false, error: payload.error ?? 'Blender exited with code ' + raw.code }
      return payload
    },
  }))

  ctx.tools.register(defineTool({
    name: 'asset_inspect',
    description: 'X-ray inspect any 3D asset (glb/gltf/fbx/obj/ply/stl/blend) headlessly via Blender 4.5 before using or modifying it. Returns exact metric bounds, pivot offset from floor, triangle/vertex counts, mesh list, armatures/bones, animation actions & durations, shape keys, PBR materials & texture packing status, UV map checks, collision proxies (-col/-convcol), and game-readiness warnings. Read-only — never alters the asset.',
    parameters: {
      source: { type: 'string', required: true, description: 'Model path inside the workspace (or absolute): glb/gltf/fbx/obj/ply/stl/blend' },
    },
    output: { schema: { type: 'json' }, render: (_a, v) => [{ type: 'text', text: JSON.stringify(v) }] },
    async execute(args, exec) {
      const status = await blenderStatus()
      if (!status.installed) throw new Error(NOT_INSTALLED_HINT)
      const root = resolveWorkspace(exec)
      const srcAbs = path.isAbsolute(String(args.source)) ? path.resolve(String(args.source)) : path.resolve(root, String(args.source))
      await fs.access(srcAbs).catch(() => { throw new Error(`المصدر غير موجود: ${String(args.source)}`) })
      const { payload, raw } = await runBlenderScript(status.path as string, 'inspect.py', [{ name: 'payload.json', content: JSON.stringify({ source: srcAbs }) }], 120_000)
      if (raw.timedOut) throw new Error('انتهت مهلة فحص المجسم (120 ثانية)')
      if (payload === null) return { ok: false, error: 'لم يصل رد صالح من Blender', exit_code: raw.code, tail: raw.out.slice(-1500) }
      return { ...payload, source: path.relative(root, srcAbs).replace(/\\/g, '/'), blender_version: status.version }
    },
  }))

  ctx.tools.register(defineTool({
    name: 'blender_turntable',
    description: 'Render multi-angle studio & diagnostic QA PNG sheets of any 3D asset in Blender 4.5 (EEVEE Next + Cycles CPU fallback). Modes: "beauty_4" (default 2x2 Front/Right/Back/3-4 Hero), "ortho_6" (3x2 zero-perspective ORTHOGRAPHIC 6-side blueprint: Front/Right/Back/Left/Top/Bottom), "wireframe" (2x2 clay + wireframe overlay revealing polygon density & edge flow), "diagnostic" (2x2 Ortho Beauty + Wireframe + World Normals + Pure Silhouette Mask ready for render_audit shape_match).',
    parameters: {
      source: { type: 'string', required: true, description: 'Model path inside workspace (or absolute): glb/gltf/fbx/obj/ply/stl/blend' },
      out_path: { type: 'string', description: 'Output PNG path inside workspace — default .dsh-tools/renders/<name>-turntable.png' },
      mode: { type: 'string', description: 'beauty_4 (default) | ortho_6 | wireframe | diagnostic' },
      size: { type: 'number', description: 'Per-view tile resolution in px (256..1024, default 512)' },
      engine: { type: 'string', description: 'auto (EEVEE Next + Cycles fallback) | cycles' },
    },
    output: { schema: { type: 'json' }, render: (_a, v) => [{ type: 'text', text: JSON.stringify(v) }] },
    async execute(args, exec) {
      const status = await blenderStatus()
      if (!status.installed) throw new Error(NOT_INSTALLED_HINT)
      const root = resolveWorkspace(exec)
      const srcAbs = path.isAbsolute(String(args.source)) ? path.resolve(String(args.source)) : path.resolve(root, String(args.source))
      await fs.access(srcAbs).catch(() => { throw new Error(`المصدر غير موجود: ${String(args.source)}`) })
      const base = path.basename(srcAbs, path.extname(srcAbs))
      const mode = typeof args.mode === 'string' && args.mode.trim() !== '' ? args.mode.trim().toLowerCase() : 'beauty_4'
      const outRel = args.out_path !== undefined && args.out_path !== '' ? String(args.out_path) : `.dsh-tools/renders/${base}-${mode}.png`
      const outAbs = safeJoin(root, path.isAbsolute(outRel) ? path.relative(root, outRel) : outRel)
      if (path.extname(outAbs).toLowerCase() !== '.png') throw new Error('Output must end in .png')
      const size = typeof args.size === 'number' && Number.isFinite(args.size) ? Math.max(256, Math.min(1024, Math.round(args.size))) : 512
      const engine = args.engine === 'cycles' ? 'cycles' : 'auto'
      const { payload, raw } = await runBlenderScript(
        status.path as string,
        'turntable.py',
        [{ name: 'payload.json', content: JSON.stringify({ source: srcAbs, out: outAbs, size, engine, mode }) }],
        240_000,
      )
      if (raw.timedOut) throw new Error('انتهت مهلة التصوير الدائري (240 ثانية) — جرّب size=384 أو engine=auto')
      if (payload === null) return { ok: false, error: 'لم يصل رد صالح من Blender', exit_code: raw.code, tail: raw.out.slice(-1500) }
      return {
        ...payload,
        source: path.relative(root, srcAbs).replace(/\\/g, '/'),
        out: path.relative(root, outAbs).replace(/\\/g, '/'),
        out_abs: outAbs,
      }
    },
  }))

  ctx.tools.register(defineTool({
    name: 'asset_pipeline',
    description: 'Blender→GLB→Godot/Three.js pipeline in one call: imports a model (glb/gltf/fbx/obj/ply/stl), applies ordered ops, exports a clean GLB into the workspace, then refreshes a Godot project headlessly. Ops: apply_transforms, origin_to_floor, center_xy, rotate {axis,degrees}, normalize_size {fit_m}, recalc_normals (fix inverted faces), shade_smooth {angle_deg}, merge_by_distance {distance}, pack_textures, decimate {ratio}, collision {ratio,suffix} (-col static concave / -convcol convex, must be last). Whole-asset transforms preserve hierarchy; rigged/animated assets reject destructive ops (apply_transforms/decimate/collision/merge_by_distance). Never overwrites source. Reports bounds, triangle_count, materials_count & actions.',
    parameters: {
      source: { type: 'string', required: true, description: 'Model path inside the workspace (or absolute): glb/gltf/fbx/obj/ply/stl' },
      out_path: { type: 'string', description: 'Output GLB path inside the workspace — default assets/3d/<name>-fix.glb' },
      ops: {
        type: 'array',
        description: 'Ordered operations, e.g. [{op:"recalc_normals"},{op:"shade_smooth",args:{angle_deg:35}},{op:"normalize_size",args:{fit_m:2}},{op:"origin_to_floor"},{op:"collision",args:{ratio:0.25}}]',
        items: {
          type: 'object',
          additionalProperties: true,
          properties: {
            op: { type: 'string', required: true, description: 'apply_transforms | origin_to_floor | center_xy | rotate | normalize_size | recalc_normals | shade_smooth | merge_by_distance | pack_textures | decimate | collision' },
            args: { type: 'object', additionalProperties: true, description: 'op-specific args' },
          },
        },
      },
      godot_import: { type: 'boolean', description: 'Refresh the Godot project after export (default true when the workspace is a Godot project)' },
    },
    output: { schema: { type: 'json' }, render: (_a, v) => [{ type: 'text', text: JSON.stringify(v) }] },
    async execute(args, exec) {
      const status = await blenderStatus()
      if (!status.installed) throw new Error(NOT_INSTALLED_HINT)
      const root = resolveWorkspace(exec)
      const srcAbs = path.isAbsolute(String(args.source)) ? path.resolve(String(args.source)) : path.resolve(root, String(args.source))
      await fs.access(srcAbs).catch(() => { throw new Error(`المصدر غير موجود: ${String(args.source)}`) })
      const base = path.basename(srcAbs, path.extname(srcAbs))
      const outRel = args.out_path !== undefined && args.out_path !== '' ? String(args.out_path) : `assets/3d/${base}-fix.glb`
      const outAbs = safeJoin(root, path.isAbsolute(outRel) ? path.relative(root, outRel) : outRel)
      if (path.extname(outAbs).toLowerCase() !== '.glb') throw new Error('Output must end in .glb')
      if (outAbs.toLowerCase() === srcAbs.toLowerCase()) throw new Error('Output must differ from source — original assets are preserved')
      const ops = validateAssetOps(args.ops)
      const payload = { source: srcAbs, out: outAbs, ops: ops.map((o: { op?: unknown, args?: unknown }) => ({ op: String((o as { op?: string })?.op ?? ''), args: ((o as { args?: Record<string, unknown> })?.args ?? {}) })) }
      const { payload: result, raw } = await runBlenderScript(status.path as string, 'pipeline.py', [{ name: 'payload.json', content: JSON.stringify(payload) }], 180_000)
      if (raw.timedOut) throw new Error('انتهت مهلة Blender (180 ثانية) — قلّل عدد العمليات أو حجم المجسم')
      const pipelineOk = result?.ok === true && raw.code === 0 && !raw.timedOut
      const godotWanted = args.godot_import === undefined ? true : Boolean(args.godot_import)
      let godot: { imported: boolean, note: string } | null = null
      let godotRequired = false
      if (pipelineOk && godotWanted) {
        const isGodotProject = await fs.access(path.join(root, 'project.godot')).then(() => true).catch(() => false)
        if (isGodotProject) { godotRequired = true; godot = await godotImport(root) }
        else godot = { imported: false, note: 'مساحة العمل ليست مشروع Godot (لا يوجد project.godot) — تم التصدير فقط' }
      }
      return {
        ok: pipelineOk && (!godotRequired || godot?.imported === true),
        error: result?.error ?? (raw.code !== 0 ? 'Blender process failed: ' + raw.code : godotRequired && !godot?.imported ? godot?.note : null),
        blender: status.path,
        source: path.relative(root, srcAbs).replace(/\\/g, '/'),
        out: path.relative(root, outAbs).replace(/\\/g, '/'),
        ops_applied: (result?.ops_applied as string[] | undefined) ?? [],
        objects: result?.objects ?? 0,
        triangle_count: result?.triangle_count ?? null,
        materials_count: result?.materials_count ?? null,
        actions: result?.actions ?? [],
        bounds_m: result?.bounds_m ?? null,
        rigged: result?.rigged ?? false,
        animated: result?.animated ?? false,
        godot,
        tail: pipelineOk ? undefined : raw.out.slice(-1200),
      }
    },
  }))

  ctx.tools.register(defineTool({
    name: 'blender_pbr_bake',
    description: 'Generate real, tileable, packed PBR textures (Albedo sRGB + Roughness + Tangent Normal Map) 100% offline inside Blender 4.5 and apply them to any 3D model (or sample sphere), auto-generating clean box UVs if missing, and export a game-ready GLB for Godot 4.7 / Three.js. Presets: wood, stone, brick, metal_brushed, metal_rusted, asphalt, grass_ground, sand_desert, fabric_cloth, marble, concrete, sci_fi_panel. Never overwrites source.',
    parameters: {
      preset: { type: 'string', required: true, description: 'wood | stone | brick | metal_brushed | metal_rusted | asphalt | grass_ground | sand_desert | fabric_cloth | marble | concrete | sci_fi_panel' },
      source: { type: 'string', description: 'Optional 3D model path inside workspace (glb/gltf/fbx/obj/ply/stl/blend). Omit to generate a preview PBR sphere.' },
      out_path: { type: 'string', description: 'Output GLB path inside workspace — default assets/3d/<name>-pbr.glb' },
      resolution: { type: 'number', description: 'Texture size in px (128..1024, default 512)' },
      tint_hex: { type: 'string', description: 'Optional hex tint e.g. "#4f8cff"' },
      roughness_scale: { type: 'number', description: 'Multiplier for roughness map (default 1.0)' },
      metallic_override: { type: 'number', description: 'Optional metallic override 0..1' },
      uv_scale: { type: 'number', description: 'UV tiling scale (default 1.0)' },
      target_meshes: { type: 'array', items: { type: 'string' }, description: 'Optional list of mesh names to texture (defaults to all visual meshes)' },
    },
    output: { schema: { type: 'json' }, render: (_a, v) => [{ type: 'text', text: JSON.stringify(v) }] },
    async execute(args, exec) {
      const status = await blenderStatus()
      if (!status.installed) throw new Error(NOT_INSTALLED_HINT)
      const root = resolveWorkspace(exec)
      let srcAbs: string | null = null
      let base = `pbr-${String(args.preset).toLowerCase()}`
      if (args.source !== undefined && String(args.source).trim() !== '') {
        srcAbs = path.isAbsolute(String(args.source)) ? path.resolve(String(args.source)) : path.resolve(root, String(args.source))
        await fs.access(srcAbs).catch(() => { throw new Error(`المصدر غير موجود: ${String(args.source)}`) })
        base = `${path.basename(srcAbs, path.extname(srcAbs))}-${String(args.preset).toLowerCase()}`
      }
      const outRel = args.out_path !== undefined && String(args.out_path).trim() !== '' ? String(args.out_path) : `assets/3d/${base}-pbr.glb`
      const outAbs = safeJoin(root, path.isAbsolute(outRel) ? path.relative(root, outRel) : outRel)
      if (path.extname(outAbs).toLowerCase() !== '.glb') throw new Error('Output must end in .glb')
      if (srcAbs && outAbs.toLowerCase() === srcAbs.toLowerCase()) throw new Error('Output must differ from source')
      const payload = {
        source: srcAbs,
        out: outAbs,
        preset: String(args.preset),
        resolution: args.resolution ?? 512,
        tint_hex: args.tint_hex ?? null,
        roughness_scale: args.roughness_scale ?? 1.0,
        metallic_override: args.metallic_override ?? null,
        uv_scale: args.uv_scale ?? 1.0,
        target_meshes: Array.isArray(args.target_meshes) ? args.target_meshes : [],
      }
      const { payload: result, raw } = await runBlenderScript(status.path as string, 'pbr-bake.py', [{ name: 'payload.json', content: JSON.stringify(payload) }], 180_000)
      if (raw.timedOut) throw new Error('انتهت مهلة خبز مواد PBR (180 ثانية)')
      if (result === null) return { ok: false, error: 'لم يصل رد صالح من Blender', exit_code: raw.code, tail: raw.out.slice(-1500) }
      return { ...result, out: path.relative(root, outAbs).replace(/\\/g, '/') }
    },
  }))

  ctx.tools.register(defineTool({
    name: 'blender_rig_animate',
    description: 'For people, animals, birds, fish, insects and monsters prefer auto_animate: it fits a skeleton to the real shape and tests every clip. Use this tool for doors, chests, wheels and turrets, or when you need its fixed bone names. Auto-rig any static character or prop in Blender 4.5 and generate multi-clip NLA-stashed animations exported cleanly to GLB for Godot 4.7 AnimationPlayer/AnimationTree and Three.js AnimationMixer. Mode "humanoid" builds a 19-bone Humanoid Armature + smooth weights + looping clips (Idle, Walk, Run, Jump, Attack, Hit, Die). Mode "prop" animates doors/chests/wheels/collectibles/turrets/wings (door_open, chest_open, wheel_spin, hover_bob, turret_recoil, wing_flap, spin_collectible). Never overwrites source.',
    parameters: {
      mode: { type: 'string', required: true, description: 'humanoid | prop' },
      source: { type: 'string', description: 'Optional static 3D model path inside workspace. Omit in humanoid mode to build a rigged humanoid reference mesh.' },
      out_path: { type: 'string', description: 'Output rigged GLB path inside workspace — default assets/3d/<name>-rigged.glb' },
      target_height_m: { type: 'number', description: 'Optional target height in meters (e.g. 1.75 for human character)' },
      clips: { type: 'array', items: { type: 'string' }, description: 'Animation clips to generate (humanoid default: Idle,Walk,Run,Jump,Attack,Hit,Die; prop: door_open,chest_open,wheel_spin,hover_bob,turret_recoil,wing_flap,spin_collectible)' },
    },
    output: { schema: { type: 'json' }, render: (_a, v) => [{ type: 'text', text: JSON.stringify(v) }] },
    async execute(args, exec) {
      const status = await blenderStatus()
      if (!status.installed) throw new Error(NOT_INSTALLED_HINT)
      const root = resolveWorkspace(exec)
      let srcAbs: string | null = null
      let base = `dsh-${String(args.mode).toLowerCase()}`
      if (args.source !== undefined && String(args.source).trim() !== '') {
        srcAbs = path.isAbsolute(String(args.source)) ? path.resolve(String(args.source)) : path.resolve(root, String(args.source))
        await fs.access(srcAbs).catch(() => { throw new Error(`المصدر غير موجود: ${String(args.source)}`) })
        base = path.basename(srcAbs, path.extname(srcAbs))
      }
      const outRel = args.out_path !== undefined && String(args.out_path).trim() !== '' ? String(args.out_path) : `assets/3d/${base}-rigged.glb`
      const outAbs = safeJoin(root, path.isAbsolute(outRel) ? path.relative(root, outRel) : outRel)
      if (path.extname(outAbs).toLowerCase() !== '.glb') throw new Error('Output must end in .glb')
      if (srcAbs && outAbs.toLowerCase() === srcAbs.toLowerCase()) throw new Error('Output must differ from source')
      const payload = {
        source: srcAbs,
        out: outAbs,
        mode: String(args.mode),
        target_height_m: args.target_height_m ?? null,
        clips: Array.isArray(args.clips) ? args.clips : null,
      }
      const { payload: result, raw } = await runBlenderScript(status.path as string, 'rig-animate.py', [{ name: 'payload.json', content: JSON.stringify(payload) }], 180_000)
      if (raw.timedOut) throw new Error('انتهت مهلة التجهيز والتحريك (180 ثانية)')
      if (result === null) return { ok: false, error: 'لم يصل رد صالح من Blender', exit_code: raw.code, tail: raw.out.slice(-1500) }
      return { ...result, out: path.relative(root, outAbs).replace(/\\/g, '/') }
    },
  }))

  ctx.tools.register(defineTool({
    name: 'blender_lod_pack',
    description: 'Generate a production 3-tier LOD pack (LOD0, LOD1, LOD2) + dedicated low-poly collider GLB (-convcol/-col) + manifest.json (triangle counts, metric bounds, Godot visibility_range & Three.js THREE.LOD distances) from any 3D model in one Blender 4.5 call. Safely preserves rigged/animated models at LOD0 without destructive decimation. Never overwrites source.',
    parameters: {
      source: { type: 'string', required: true, description: 'Source 3D model path inside workspace (glb/gltf/fbx/obj/ply/stl/blend)' },
      out_dir: { type: 'string', description: 'Output directory inside workspace — default assets/3d/<name>-lod' },
      fit_m: { type: 'number', description: 'Optional max dimension in meters to normalize all LOD tiers' },
      ratio_lod1: { type: 'number', description: 'Decimate ratio for LOD1 (default 0.45)' },
      ratio_lod2: { type: 'number', description: 'Decimate ratio for LOD2 (default 0.18)' },
      collider_ratio: { type: 'number', description: 'Decimate ratio for collider proxy (default 0.20)' },
      collider_suffix: { type: 'string', description: '-convcol (default) | -col | -convcolonly | -colonly' },
    },
    output: { schema: { type: 'json' }, render: (_a, v) => [{ type: 'text', text: JSON.stringify(v) }] },
    async execute(args, exec) {
      const status = await blenderStatus()
      if (!status.installed) throw new Error(NOT_INSTALLED_HINT)
      const root = resolveWorkspace(exec)
      const srcAbs = path.isAbsolute(String(args.source)) ? path.resolve(String(args.source)) : path.resolve(root, String(args.source))
      await fs.access(srcAbs).catch(() => { throw new Error(`المصدر غير موجود: ${String(args.source)}`) })
      const base = path.basename(srcAbs, path.extname(srcAbs))
      const dirRel = args.out_dir !== undefined && String(args.out_dir).trim() !== '' ? String(args.out_dir) : `assets/3d/${base}-lod`
      const outDirAbs = safeJoin(root, path.isAbsolute(dirRel) ? path.relative(root, dirRel) : dirRel)
      const payload = {
        source: srcAbs,
        out_dir: outDirAbs,
        base_name: base,
        fit_m: args.fit_m ?? null,
        ratio_lod1: args.ratio_lod1 ?? 0.45,
        ratio_lod2: args.ratio_lod2 ?? 0.18,
        collider_ratio: args.collider_ratio ?? 0.20,
        collider_suffix: args.collider_suffix ?? '-convcol',
      }
      const { payload: result, raw } = await runBlenderScript(status.path as string, 'lod-pack.py', [{ name: 'payload.json', content: JSON.stringify(payload) }], 180_000)
      if (raw.timedOut) throw new Error('انتهت مهلة توليد حزمة LOD (180 ثانية)')
      if (result === null) return { ok: false, error: 'لم يصل رد صالح من Blender', exit_code: raw.code, tail: raw.out.slice(-1500) }
      return { ...result, out_dir: path.relative(root, outDirAbs).replace(/\\/g, '/') }
    },
  }))

  ctx.tools.register(defineTool({
    name: 'game_scaffold',
    description: 'OPTIONAL starter scaffold generator — NOT mandatory unless the user asks for a template or you want a fast compiling baseline; you always have full creative freedom to design custom architecture, genre, art style, and controls from scratch! Generates a runnable vertical-slice starter in a new subfolder (never overwrites existing files unless overwrite=true). Templates: godot-3d-tps, godot-3d-vehicle, godot-2d-rpg, godot-2d-platformer, three-3d, phaser-2d, unity-csharp, unreal-cpp, python-pygame.',
    parameters: {
      template: { type: 'string', required: true, description: SCAFFOLD_TEMPLATES.join(' | ') },
      target_dir: { type: 'string', required: true, description: 'Relative subfolder inside workspace for the new project (e.g. "my-game" or "." for empty workspace)' },
      title: { type: 'string', description: 'Game title (Arabic or English)' },
      overwrite: { type: 'boolean', description: 'Overwrite existing files (default false — preserves existing work)' },
    },
    output: { schema: { type: 'json' }, render: (_a, v) => [{ type: 'text', text: JSON.stringify(v) }] },
    async execute(args, exec) {
      const root = resolveWorkspace(exec)
      const targetAbs = safeJoin(root, String(args.target_dir))
      const res = await scaffoldGameProject({
        template: String(args.template),
        targetDirAbs: targetAbs,
        title: args.title ? String(args.title) : undefined,
        overwrite: Boolean(args.overwrite),
      })
      return { ...res, target_dir: path.relative(root, targetAbs).replace(/\\/g, '/') || '.' }
    },
  }))

  ctx.tools.register(defineTool({
    name: 'godot_scene_audit',
    description: 'Ultra-fast static & structural Godot 4.7 project preflight auditor (<100ms). Scans project.godot, all .tscn/.tres scenes, and all .gd scripts to catch broken res:// paths, unresolved ExtResource IDs, Input actions missing from [input], deprecated Godot 3/4.2 APIs (TileMap/KinematicBody/move_and_slide(args)/yield), missing cameras/lights/CollisionShapes, and Arabic RTL issues. Run before godot_verify.',
    parameters: {
      project_dir: { type: 'string', description: 'Optional relative subfolder inside workspace containing project.godot (defaults to workspace root)' },
    },
    output: { schema: { type: 'json' }, render: (_a, v) => [{ type: 'text', text: JSON.stringify(v) }] },
    async execute(args, exec) {
      const root = resolveWorkspace(exec)
      const targetAbs = args.project_dir ? safeJoin(root, String(args.project_dir)) : root
      return auditGodotProject(targetAbs)
    },
  }))

  ctx.tools.register(defineTool({
    name: 'sfx_generate',
    description: 'Synthesize realistic, 100% offline 16-bit 44.1kHz PCM WAV game sound effects directly into the workspace (<20ms, zero external downloads) ready for Godot AudioStreamPlayer, Three.js AudioLoader, Unity, Phaser, Solarus & Python. Presets: ' + SFX_PRESETS.join(', ') + '.',
    parameters: {
      preset: { type: 'string', required: true, description: SFX_PRESETS.join(' | ') },
      out_path: { type: 'string', description: 'Output .wav path inside workspace — default assets/audio/<preset>.wav' },
      duration_s: { type: 'number', description: 'Optional duration override in seconds (0.04..6.0)' },
      pitch_scale: { type: 'number', description: 'Pitch multiplier (0.4..2.5, default 1.0 — vary 0.9..1.1 for natural variations)' },
      volume: { type: 'number', description: 'Output volume (0.05..1.0, default 0.85)' },
      seed: { type: 'number', description: 'Random seed for noise texture variation (default 1337)' },
    },
    output: { schema: { type: 'json' }, render: (_a, v) => [{ type: 'text', text: JSON.stringify(v) }] },
    async execute(args, exec) {
      const root = resolveWorkspace(exec)
      const preset = String(args.preset).trim().toLowerCase()
      const outRel = args.out_path !== undefined && String(args.out_path).trim() !== '' ? String(args.out_path) : `assets/audio/${preset}.wav`
      const outAbs = safeJoin(root, path.isAbsolute(outRel) ? path.relative(root, outRel) : outRel)
      if (path.extname(outAbs).toLowerCase() !== '.wav') throw new Error('Output must end in .wav')
      const res = await generateSfxWav({
        preset,
        outAbs,
        durationS: typeof args.duration_s === 'number' ? args.duration_s : undefined,
        pitchScale: typeof args.pitch_scale === 'number' ? args.pitch_scale : undefined,
        volume: typeof args.volume === 'number' ? args.volume : undefined,
        seed: typeof args.seed === 'number' ? args.seed : undefined,
      })
      return { ...res, out: path.relative(root, outAbs).replace(/\\/g, '/') }
    },
  }))

  ctx.tools.register(defineTool({
    name: 'mesh_topology_audit',
    description: 'Deep 3D mesh topology, millimeter bilateral symmetry, polygon-density, and 10-slice vertical caliper auditor inside Blender 4.5. Reports Quad/Tri/N-gon percentages, non-manifold edges, open boundary edges, loose vertices, zero-area faces, disconnected islands (floating parts), KDTree symmetry error in millimeters, surface area & tris/m², 10-band height width/depth profile, and topology_score_100. Read-only.',
    parameters: {
      source: { type: 'string', required: true, description: '3D model path inside workspace (glb/gltf/fbx/obj/ply/stl/blend)' },
      symmetry_axis: { type: 'string', description: 'Axis to test bilateral symmetry: X (default) | Y' },
      slices: { type: 'number', description: 'Number of vertical caliper slices from 0% to 100% height (4..20, default 10)' },
    },
    output: { schema: { type: 'json' }, render: (_a, v) => [{ type: 'text', text: JSON.stringify(v) }] },
    async execute(args, exec) {
      const status = await blenderStatus()
      if (!status.installed) throw new Error(NOT_INSTALLED_HINT)
      const root = resolveWorkspace(exec)
      const srcAbs = path.isAbsolute(String(args.source)) ? path.resolve(String(args.source)) : path.resolve(root, String(args.source))
      await fs.access(srcAbs).catch(() => { throw new Error(`المصدر غير موجود: ${String(args.source)}`) })
      const payload = {
        source: srcAbs,
        symmetry_axis: args.symmetry_axis ? String(args.symmetry_axis) : 'X',
        slices: typeof args.slices === 'number' ? args.slices : 10,
      }
      const { payload: result, raw } = await runBlenderScript(status.path as string, 'topology-audit.py', [{ name: 'payload.json', content: JSON.stringify(payload) }], 120_000)
      if (raw.timedOut) throw new Error('انتهت مهلة تدقيق التوبولوجي (120 ثانية)')
      if (result === null) return { ok: false, error: 'لم يصل رد صالح من Blender', exit_code: raw.code, tail: raw.out.slice(-1500) }
      return { ...result, source: path.relative(root, srcAbs).replace(/\\/g, '/') }
    },
  }))

  ctx.tools.register(defineTool({
    name: 'mesh_retopo_sculpt',
    description: 'Precision polygon-budget, quad remesh, hard-surface bevel polish, millimeter symmetry enforcement, and manifold topology cleaner inside Blender 4.5. Modes: "poly_budget" (hits exact target_tris protecting UV seams), "quad_remesh" (uniform voxel remesh + smooth), "hard_surface_polish" (clean + angle bevel + weighted normals + smooth angle), "enforce_symmetry" (bisect+mirror+weld to <0.1mm symmetry), "clean_topology" (weld doubles, fill small holes, kill degenerate/loose verts, triangulate N-gons). Never overwrites source; rejects rigged meshes safely.',
    parameters: {
      source: { type: 'string', required: true, description: 'Source 3D model path inside workspace (glb/gltf/fbx/obj/ply/stl/blend)' },
      mode: { type: 'string', required: true, description: 'poly_budget | quad_remesh | hard_surface_polish | enforce_symmetry | clean_topology' },
      out_path: { type: 'string', description: 'Output GLB path inside workspace — default assets/3d/<name>-<mode>.glb' },
      target_tris: { type: 'number', description: 'For poly_budget: desired triangle count (12..500000, default 5000)' },
      allow_subdivide: { type: 'boolean', description: 'For poly_budget: allow controlled subdivision when source has fewer triangles than target (default false)' },
      voxel_size_m: { type: 'number', description: 'For quad_remesh: optional explicit voxel size in meters (auto-calculated from target_faces if omitted)' },
      target_faces: { type: 'number', description: 'For quad_remesh: approximate desired quad face count (default 4000)' },
      smooth_iters: { type: 'number', description: 'For quad_remesh: corrective smooth iterations (default 4)' },
      bevel_m: { type: 'number', description: 'For hard_surface_polish: bevel width in meters (default 0.008)' },
      bevel_segments: { type: 'number', description: 'For hard_surface_polish: bevel segments 1..6 (default 2)' },
      split_angle_deg: { type: 'number', description: 'For hard_surface_polish: hard edge angle in degrees (default 35)' },
      axis: { type: 'string', description: 'For enforce_symmetry: X (default) | Y' },
      merge_dist: { type: 'number', description: 'Weld threshold in meters (default 0.0005)' },
    },
    output: { schema: { type: 'json' }, render: (_a, v) => [{ type: 'text', text: JSON.stringify(v) }] },
    async execute(args, exec) {
      const status = await blenderStatus()
      if (!status.installed) throw new Error(NOT_INSTALLED_HINT)
      const root = resolveWorkspace(exec)
      const srcAbs = path.isAbsolute(String(args.source)) ? path.resolve(String(args.source)) : path.resolve(root, String(args.source))
      await fs.access(srcAbs).catch(() => { throw new Error(`المصدر غير موجود: ${String(args.source)}`) })
      const base = path.basename(srcAbs, path.extname(srcAbs))
      const mode = String(args.mode).trim().toLowerCase()
      const outRel = args.out_path !== undefined && String(args.out_path).trim() !== '' ? String(args.out_path) : `assets/3d/${base}-${mode}.glb`
      const outAbs = safeJoin(root, path.isAbsolute(outRel) ? path.relative(root, outRel) : outRel)
      if (path.extname(outAbs).toLowerCase() !== '.glb') throw new Error('Output must end in .glb')
      if (outAbs.toLowerCase() === srcAbs.toLowerCase()) throw new Error('Output must differ from source')
      const payload = {
        source: srcAbs,
        out: outAbs,
        mode,
        target_tris: args.target_tris ?? 5000,
        allow_subdivide: Boolean(args.allow_subdivide),
        voxel_size_m: args.voxel_size_m ?? null,
        target_faces: args.target_faces ?? 4000,
        smooth_iters: args.smooth_iters ?? 4,
        bevel_m: args.bevel_m ?? 0.008,
        bevel_segments: args.bevel_segments ?? 2,
        split_angle_deg: args.split_angle_deg ?? 35.0,
        axis: args.axis ? String(args.axis) : 'X',
        merge_dist: args.merge_dist ?? 0.0005,
      }
      const { payload: result, raw } = await runBlenderScript(status.path as string, 'retopo-sculpt.py', [{ name: 'payload.json', content: JSON.stringify(payload) }], 180_000)
      if (raw.timedOut) throw new Error('انتهت مهلة إعادة بناء الهيكل والمضلعات (180 ثانية)')
      if (result === null) return { ok: false, error: 'لم يصل رد صالح من Blender', exit_code: raw.code, tail: raw.out.slice(-1500) }
      return { ...result, out: path.relative(root, outAbs).replace(/\\/g, '/') }
    },
  }))

  ctx.tools.register(defineTool({
    name: 'world_realism_architect',
    description: 'Physically-based Nature, Lighting, Natural PBR Color Science, Real-World Physics, Zero-Gap Building/Bridge Engineering, and AAA Camera Blueprint generator for ANY random game request. Auto-detects 10 natural biomes (temperate_forest, desert_dunes, alpine_snow, coastal_ocean, mediterranean_village, urban_daylight, overcast_rain, golden_hour, moonlit_night, interior_natural) and enforces original grounded naming & natural colors (forbids cliché "neon" defaults unless explicitly requested). Call alongside game_build_guide before designing any world.',
    parameters: {
      prompt: { type: 'string', description: 'User request or world description (Arabic or English)' },
      biome: { type: 'string', description: 'Optional explicit biome: ' + BIOME_PRESETS.join(' | ') },
      genre: { type: 'string', description: 'Game genre/camera style (e.g. tps, fps, racing, rpg, platformer, strategy, horror)' },
      engine: { type: 'string', description: 'Target engine: godot | three | mixed | unity | unreal (default godot)' },
    },
    output: { schema: { type: 'json' }, render: (_a, v) => [{ type: 'text', text: JSON.stringify(v) }] },
    async execute(args) {
      return buildWorldRealismPlan({
        prompt: args.prompt ? String(args.prompt) : undefined,
        biome: args.biome ? String(args.biome) : undefined,
        genre: args.genre ? String(args.genre) : undefined,
        engine: args.engine ? String(args.engine) : undefined,
      })
    },
  }))

  ctx.tools.register(defineTool({
    name: 'blender_studio_detail',
    description: 'Elevate procedural or base 3D models toward Meshy AI / Tripo AI visual richness 100% offline in Blender 4.5: adds controlled organic micro-surface relief, computes real C++ BVHTree 12-ray Hemisphere Ambient Occlusion + signed dihedral curvature (darkening crevices/joints and subtly highlighting worn edges) baked into glTF COLOR_0 alongside packed natural PBR textures (Albedo sRGB + Roughness + Tangent Normal Map). Styles: stone_carved, organic_sculpt, aged_wood, painted_metal, weathered_armor, desert_sandstone, foliage_bark, architecture_plaster, ceramic_cloth. Never overwrites source; safely preserves rigged skeletons.',
    parameters: {
      source: { type: 'string', required: true, description: 'Source 3D model path inside workspace (glb/gltf/fbx/obj/ply/stl/blend)' },
      style: { type: 'string', required: true, description: 'stone_carved | organic_sculpt | aged_wood | painted_metal | weathered_armor | desert_sandstone | foliage_bark | architecture_plaster | ceramic_cloth' },
      out_path: { type: 'string', description: 'Output detailed GLB path inside workspace — default assets/3d/<name>-detail.glb' },
      detail_level: { type: 'string', description: 'none | subtle | medium (default) | high' },
      resolution: { type: 'number', description: 'Packed PBR texture size in px (256..1024, default 512)' },
      tint_hex: { type: 'string', description: 'Optional natural hex tint e.g. "#8c7662"' },
      micro_relief: { type: 'boolean', description: 'Apply subtle organic micro-surface displacement on static meshes (default true)' },
    },
    output: { schema: { type: 'json' }, render: (_a, v) => [{ type: 'text', text: JSON.stringify(v) }] },
    async execute(args, exec) {
      const status = await blenderStatus()
      if (!status.installed) throw new Error(NOT_INSTALLED_HINT)
      const root = resolveWorkspace(exec)
      const srcAbs = path.isAbsolute(String(args.source)) ? path.resolve(String(args.source)) : path.resolve(root, String(args.source))
      await fs.access(srcAbs).catch(() => { throw new Error(`المصدر غير موجود: ${String(args.source)}`) })
      const base = path.basename(srcAbs, path.extname(srcAbs))
      const outRel = args.out_path !== undefined && String(args.out_path).trim() !== '' ? String(args.out_path) : `assets/3d/${base}-detail.glb`
      const outAbs = safeJoin(root, path.isAbsolute(outRel) ? path.relative(root, outRel) : outRel)
      if (path.extname(outAbs).toLowerCase() !== '.glb') throw new Error('Output must end in .glb')
      if (outAbs.toLowerCase() === srcAbs.toLowerCase()) throw new Error('Output must differ from source')
      const payload = {
        source: srcAbs,
        out: outAbs,
        style: String(args.style),
        detail_level: args.detail_level ? String(args.detail_level) : 'medium',
        resolution: args.resolution ?? 512,
        tint_hex: args.tint_hex ?? null,
        micro_relief: args.micro_relief === undefined ? true : Boolean(args.micro_relief),
      }
      const { payload: result, raw } = await runBlenderScript(status.path as string, 'studio-detail.py', [{ name: 'payload.json', content: JSON.stringify(payload) }], 180_000)
      if (raw.timedOut) throw new Error('انتهت مهلة تفصيل وخبز AO/Curvature (180 ثانية)')
      if (result === null) return { ok: false, error: 'لم يصل رد صالح من Blender', exit_code: raw.code, tail: raw.out.slice(-1500) }
      return { ...result, out: path.relative(root, outAbs).replace(/\\/g, '/') }
    },
  }))

  ctx.tools.register(defineTool({
    name: 'scene_world_audit',
    description: 'Zero-gap world realism, bridge/ramp slope angle, building overlap, solid collision coverage, natural color (anti-neon), and clone-discipline auditor for BOTH Godot 4.7 (.tscn/project.godot) AND Three.js (scene.json) projects. Run before shipping any 3D world to catch floating buildings, steep/gapped bridges, overlapping structures, missing colliders, and artificial fluorescent colors.',
    parameters: {
      project_dir: { type: 'string', description: 'Optional relative subfolder inside workspace (defaults to workspace root)' },
      ground_y: { type: 'number', description: 'Baseline ground elevation in meters (default 0.0)' },
    },
    output: { schema: { type: 'json' }, render: (_a, v) => [{ type: 'text', text: JSON.stringify(v) }] },
    async execute(args, exec) {
      const root = resolveWorkspace(exec)
      const targetAbs = args.project_dir ? safeJoin(root, String(args.project_dir)) : root
      const groundY = typeof args.ground_y === 'number' && Number.isFinite(args.ground_y) ? args.ground_y : 0.0
      return auditSceneWorld(targetAbs, groundY)
    },
  }))

  ctx.tools.register(defineTool({
    name: 'studio_painter',
    description:
      'High-precision offline 2D Art, Natural Landscape, Water, Mountains, Rural & Modern Architecture Facades, Cel-Shaded Cartoon Sprites, Custom Layered Canvas & 3-Channel PBR Texture Studio (Albedo + Sobel Tangent Normal + Roughness / Strictly-Masked Emissive). ' +
      'Inspired by Verdant Haven (harv-main) visual craftsmanship: 2x supersampled anti-aliasing, harmonious multi-tone natural palettes, zero blown-out neon or white wall emissive glitches, plus objective JSON color-harmony QA metrics (100% model-safe). ' +
      'Modes: ' + PAINTER_MODES.join(' | ') + '.',
    parameters: {
      mode: { type: 'string', required: true, description: PAINTER_MODES.join(' | ') },
      style: {
        type: 'string',
        description:
          'Style preset — pbr_nature_surface: ' + PAINTER_STYLES.pbr_nature_surface.join(', ') +
          ' | water_pack: ' + PAINTER_STYLES.water_pack.join(', ') +
          ' | landscape_scene: ' + PAINTER_STYLES.landscape_scene.join(', ') +
          ' | building_facade: ' + PAINTER_STYLES.building_facade.join(', ') +
          ' | cartoon_sprite: ' + PAINTER_STYLES.cartoon_sprite.join(', '),
      },
      out_path: { type: 'string', description: 'Output PNG path inside workspace (e.g. assets/textures/cobble.png or assets/sprites/hero.png)' },
      size: { type: 'number', description: 'Square output size in px (128..2048, default 512)' },
      width: { type: 'number', description: 'Width in px for landscape_scene or custom_canvas (default 1024 for landscapes)' },
      height: { type: 'number', description: 'Height in px for landscape_scene or custom_canvas (default 576 for landscapes)' },
      seed: { type: 'number', description: 'Deterministic seed (default 1337)' },
      tint_hex: { type: 'string', description: 'Optional subtle hex tint for pbr_nature_surface (e.g. "#b59a7a")' },
      primary_hex: { type: 'string', description: 'Optional primary hex color for cartoon_sprite (e.g. "#3b7fa8")' },
      accent_hex: { type: 'string', description: 'Optional accent hex color for cartoon_sprite (e.g. "#d99848")' },
      canvas_spec: { type: 'object', additionalProperties: true, description: 'For mode="custom_canvas": { width?, height?, bg_color?, layers: [{ type: "sky_gradient"|"mountain_range"|"rounded_rect"|"ellipse"|"polygon"|"line", ... }] }' },
    },
    output: { schema: { type: 'json' }, render: (_a, v) => [{ type: 'text', text: JSON.stringify(v) }] },
    async execute(args, exec) {
      const root = resolveWorkspace(exec)
      const mode = String(args.mode ?? '').trim().toLowerCase()
      const style = args.style ? String(args.style).trim().toLowerCase() : ''
      const defaultName = `${mode}-${style || 'art'}.png`
      const outRel = args.out_path !== undefined && String(args.out_path).trim() !== '' ? String(args.out_path) : `assets/art/${defaultName}`
      const outAbs = safeJoin(root, path.isAbsolute(outRel) ? path.relative(root, outRel) : outRel)
      if (path.extname(outAbs).toLowerCase() !== '.png') throw new Error('Output must end in .png')
      return runStudioPainter({
        mode,
        style,
        outAbs,
        size: typeof args.size === 'number' ? args.size : undefined,
        width: typeof args.width === 'number' ? args.width : undefined,
        height: typeof args.height === 'number' ? args.height : undefined,
        seed: typeof args.seed === 'number' ? args.seed : undefined,
        tintHex: typeof args.tint_hex === 'string' ? args.tint_hex : undefined,
        primaryHex: typeof args.primary_hex === 'string' ? args.primary_hex : undefined,
        accentHex: typeof args.accent_hex === 'string' ? args.accent_hex : undefined,
        canvasSpec: args.canvas_spec && typeof args.canvas_spec === 'object' ? (args.canvas_spec as Record<string, unknown>) : undefined,
      }, root)
    },
  }))

  ctx.tools.register(defineTool({
    name: 'physics_and_camera_audit',
    description:
      'Forensic Physics, Grounding, Lighting/Reflection, Vehicle AI, Jitter, Interior Cockpit Camera, Solid Zero-Penetration Collision, Slope/Climbing/Jump, Asset Cohesion & Dual Desktop+Mobile Controls Auditor for BOTH Godot 4.7 and Three.js/Web 2D & 3D projects. ' +
      'Catches: sunken rigged SkinnedMesh characters, rigid 1x1 flat planes clipping terrain, InstancedMesh vertexColor*instanceColor black stick grass, inverted backwards headlight cones, handedness UP x tangent sign flips (mirrored signs), AI yaw crab-walking & offsetBias steering jitter, uninterpolated fixed-step car stutter, road clearcoat glare, glowing white night buildings, uncurated >24 GLB dumps, disjoint procedural body gaps, cockpit near-clip/pitch bugs, and missing mobile touch controls.',
    parameters: {
      project_dir: { type: 'string', description: 'Optional relative subfolder inside workspace (defaults to workspace root)' },
      genre: { type: 'string', description: 'Optional game genre hint (e.g. racing, tps, rpg, platformer, 2d)' },
    },
    output: { schema: { type: 'json' }, render: (_a, v) => [{ type: 'text', text: JSON.stringify(v) }] },
    async execute(args, exec) {
      const root = resolveWorkspace(exec)
      const targetAbs = args.project_dir ? safeJoin(root, String(args.project_dir)) : root
      return auditPhysicsAndCamera(targetAbs, { genre: typeof args.genre === 'string' ? args.genre : undefined })
    },
  }))

  ctx.tools.register(defineTool({
    name: 'visual_eye',
    description:
      '5-Layer Offline Programmatic Vision Engine for text-only AI models (100% local Pillow+NumPy, zero external APIs, <200ms CPU on weak laptops). ' +
      'Gives you TRUE SPATIAL SIGHT over any game screenshot, cockpit view, terrain shot, mobile UI, or Blender turntable: ' +
      '(1) 6x4 semantic color/luma/edge grid, (2) compact 44x18 ASCII color+luminance mini-map so you literally see silhouettes, horizon & placement, ' +
      '(3) forensic detectors for glowing white buildings/glare, black cockpit occlusion, zebra stripes, pitch-black grass stick spam, and flat clipping terrain slabs, ' +
      '(4) before/after motion diff (compare_with), and (5) optional 3D scene_probe fusion (player_feet_y vs ground_y sinking check, yaw_rates jitter check, light_forward_dot inverted headlight check, mobile_overlaps). ' +
      'Call on every critical game screenshot before delivery!',
    parameters: {
      image: { type: 'string', required: true, description: 'Path to PNG/JPG/WebP screenshot (absolute or relative to workspace)' },
      compare_with: { type: 'string', description: 'Optional second screenshot path (before/after) to verify real movement or camera change' },
      context: { type: 'string', description: 'Scene context hint: ' + VISION_CONTEXTS.join(' | ') },
      include_ascii: { type: 'boolean', description: 'Include compact 44x18 ASCII color+luma spatial mini-map (default true)' },
      scene_probe: {
        type: 'object',
        additionalProperties: true,
        description: 'Optional 3D runtime telemetry to fuse with pixels: { player_feet_y?, ground_y?, jumping?, light_forward_dot?, yaw_rates?: number[], mobile_overlaps?: string[], glb_count?: number }',
      },
    },
    output: { schema: { type: 'json' }, render: (_a, v) => [{ type: 'text', text: JSON.stringify(v) }] },
    async execute(args, exec) {
      const root = resolveWorkspace(exec)
      const rawImg = String(args.image ?? '').trim()
      const imageAbs = path.isAbsolute(rawImg) ? path.resolve(rawImg) : path.resolve(root, rawImg)
      let compareAbs: string | undefined
      if (typeof args.compare_with === 'string' && args.compare_with.trim() !== '') {
        const rawCmp = args.compare_with.trim()
        compareAbs = path.isAbsolute(rawCmp) ? path.resolve(rawCmp) : path.resolve(root, rawCmp)
      }
      return runVisualEye({
        imageAbs,
        compareAbs,
        context: typeof args.context === 'string' ? args.context : 'general',
        includeAscii: args.include_ascii === undefined ? true : Boolean(args.include_ascii),
        sceneProbe: args.scene_probe && typeof args.scene_probe === 'object' ? (args.scene_probe as Record<string, unknown>) : undefined,
      })
    },
  }))
}
