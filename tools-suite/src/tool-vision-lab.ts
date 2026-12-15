/**
 * tool-vision-lab.ts — objective render QA for Blender / three.js / Godot.
 *
 * One tool, `render_audit`, that runs the offline analyzer at
 * tools-suite/vision/analyze.py (Pillow + numpy, no network) over a rendered
 * image and returns hard numbers instead of opinions:
 *
 *   brightness / clipping / contrast · saturation · colour balance
 *   edge dx/dy · Laplacian sharpness · content bbox + margins
 *   detail density · FFT texture-repetition (tiling) risk · banding risk
 *   saliency centre + rule-of-thirds · k=6 dominant palette
 *
 * Catches the usual render regressions: flat lighting, crushed shadows and
 * blown highlights, banding in smooth gradients, palette drift between two
 * iterations, and visible texture repetition. It is QA only — it never
 * creates or edits a 3D model.
 *
 * Python resolution order: DSH_PYTHON env var → PYTHON_PATH (set by the
 * edition launcher) → python → python3 → py -3. The first launch that answers
 * `analyze.py --version` is cached per process. Missing Python/Pillow/numpy
 * come back as actionable Arabic+English JSON.
 */
import { spawn } from 'node:child_process'
import { promises as fs, constants as fsConstants } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import type { Context } from '@deepseek-ai/cordis'
import { defineTool } from '@deepseek-ai/dsh-tools'

export const name = 'tool-vision-lab'
export const inject = ['tools']

/** Absolute path of the analyzer script that ships beside the plugin sources. */
export const ANALYZER_PATH = fileURLToPath(new URL('../vision/analyze.py', import.meta.url))

const PYTHON_TIMEOUT_MS = 60_000
const PROBE_TIMEOUT_MS = 15_000
const STDOUT_LIMIT = 2_000_000
const STDERR_LIMIT = 200_000
const TAIL_LIMIT = 4000

const MODES = ['analyze', 'compare', 'shape_match', 'palette'] as const

type JsonRecord = Record<string, unknown>

interface PythonLaunch {
  exe: string
  preArgs: string[]
}

interface SpawnResult {
  code: number | null
  stdout: string
  stderr: string
  timedOut: boolean
  spawnError?: string
}

let cachedPython: PythonLaunch | undefined

function resolveWorkspace(exec: unknown): string {
  const cwd = (exec as { agent?: { session?: { header?: { cwd?: string } } } })?.agent?.session?.header?.cwd
  return typeof cwd === 'string' && cwd !== '' ? cwd : process.cwd()
}

function isRecord(value: unknown): value is JsonRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function errorJson(code: string, ar: string, en: string, extra: JsonRecord = {}): JsonRecord {
  return {
    ok: false,
    tool: 'render_audit',
    generated_at: new Date().toISOString(),
    error: { code, ar, en, ...extra },
  }
}

function tail(text: string, limit = TAIL_LIMIT): string {
  const trimmed = text.trim()
  return trimmed.length <= limit ? trimmed : trimmed.slice(trimmed.length - limit)
}

function stripQuotes(value: string): string {
  const trimmed = value.trim()
  if (trimmed.length >= 2) {
    const first = trimmed[0]
    const last = trimmed[trimmed.length - 1]
    if ((first === '"' && last === '"') || (first === "'" && last === "'")) return trimmed.slice(1, -1).trim()
  }
  return trimmed
}

function fileURLToPathLocal(uri: string): string {
  let p = uri.replace(/^file:\/\/\//, '')
  p = p.replace(/%20/g, ' ')
  if (/^\/[A-Za-z]:/.test(p)) p = p.slice(1)
  return decodeURIComponent(p)
}

/** Extract the single JSON document the analyzer prints; tolerate banner noise. */
function parseJsonPayload(text: string): JsonRecord | undefined {
  const trimmed = text.trim()
  if (trimmed === '') return undefined
  try {
    const parsed: unknown = JSON.parse(trimmed)
    return isRecord(parsed) ? parsed : undefined
  } catch {
    // Fall through: some launchers print a banner before the JSON document.
  }
  const start = trimmed.indexOf('{')
  const end = trimmed.lastIndexOf('}')
  if (start === -1 || end <= start) return undefined
  try {
    const parsed: unknown = JSON.parse(trimmed.slice(start, end + 1))
    return isRecord(parsed) ? parsed : undefined
  } catch {
    return undefined
  }
}

function errorCode(payload: JsonRecord | undefined): string | undefined {
  if (payload === undefined) return undefined
  const err = payload.error
  return isRecord(err) && typeof err.code === 'string' ? err.code : undefined
}

function pythonLaunchCandidates(): PythonLaunch[] {
  const candidates: PythonLaunch[] = []
  const add = (exe: string, preArgs: string[] = []): void => {
    const trimmed = exe.trim()
    if (trimmed === '') return
    const key = `${trimmed}\u0000${preArgs.join('\u0000')}`
    if (candidates.some((candidate) => `${candidate.exe}\u0000${candidate.preArgs.join('\u0000')}` === key)) return
    candidates.push({ exe: trimmed, preArgs })
  }
  const configured = process.env.DSH_PYTHON
  if (typeof configured === 'string') add(configured)
  // The edition launcher (run-3030.bat) exports PYTHON_PATH; honour it too.
  const launcherPython = process.env.PYTHON_PATH
  if (typeof launcherPython === 'string') add(launcherPython)
  add('python')
  add('python3')
  add('py', ['-3'])
  return candidates
}

/** Spawn the analyzer with a hard timeout; kill the whole tree on Windows. */
function spawnPython(launch: PythonLaunch, args: string[], timeoutMs: number): Promise<SpawnResult> {
  return new Promise((resolve) => {
    let settled = false
    let timedOut = false
    const child = spawn(launch.exe, [...launch.preArgs, '-X', 'utf8', ANALYZER_PATH, ...args], {
      windowsHide: true,
    })
    let stdout = ''
    let stderr = ''
    child.stdout.on('data', (chunk: Buffer) => {
      if (stdout.length < STDOUT_LIMIT) stdout += chunk.toString()
    })
    child.stderr.on('data', (chunk: Buffer) => {
      if (stderr.length < STDERR_LIMIT) stderr += chunk.toString()
    })
    const finish = (result: SpawnResult): void => {
      if (!settled) {
        settled = true
        clearTimeout(timer)
        resolve(result)
      }
    }
    const timer = setTimeout(() => {
      timedOut = true
      if (child.pid !== undefined && process.platform === 'win32') {
        spawn('taskkill', ['/PID', String(child.pid), '/T', '/F'], { windowsHide: true, stdio: 'ignore' })
          .on('error', () => child.kill('SIGKILL'))
      } else {
        child.kill('SIGKILL')
      }
    }, timeoutMs)
    child.on('error', (err: Error) => finish({ code: -1, stdout, stderr, timedOut, spawnError: String(err) }))
    child.on('close', (code: number | null) => finish({ code, stdout, stderr, timedOut }))
  })
}

const MISSING_PYTHON_AR = (attempts: string[]): string =>
  'تعذّر تشغيل بايثون. أداة فحص الريندر تحتاج مفسّر Python 3 مثبّتاً على الجهاز مع مكتبتَي ' +
  'Pillow و numpy. ثبّت Python 3.11 أو أحدث، ثم نفّذ: python -m pip install --upgrade pillow numpy. ' +
  'وإن كان بايثون في مسار غير معتاد، اضبط متغير البيئة DSH_PYTHON (أو PYTHON_PATH الذي يضبطه مشغّل النسخة) على مسار python.exe. ' +
  `محاولات التشغيل: ${attempts.join(' | ') || 'لا شيء'}. ` +
  `الملف المطلوب: ${ANALYZER_PATH}`

const MISSING_PYTHON_EN = (attempts: string[]): string =>
  'Could not start Python. Render QA needs a Python 3 interpreter with Pillow and numpy installed. ' +
  'Install Python 3.11+, then run: python -m pip install --upgrade pillow numpy. ' +
  'If Python lives at a non-standard path, set the DSH_PYTHON environment variable (or PYTHON_PATH, which the edition launcher exports) to python.exe. ' +
  `Launch attempts: ${attempts.join(' | ') || 'none'}. ` +
  `Expected script: ${ANALYZER_PATH}`

interface PythonProbe {
  launch?: PythonLaunch
  version?: string
  error?: JsonRecord
}

/** Resolve one working Python launcher; cached per process after the first hit. */
async function probePython(): Promise<PythonProbe> {
  if (cachedPython !== undefined) return { launch: cachedPython }
  const attempts: string[] = []
  for (const candidate of pythonLaunchCandidates()) {
    const result = await spawnPython(candidate, ['--version'], PROBE_TIMEOUT_MS)
    if (result.spawnError !== undefined) {
      attempts.push(`${candidate.exe}: ${result.spawnError.replace(/\s+/g, ' ').slice(0, 160)}`)
      continue
    }
    if (result.timedOut) {
      attempts.push(`${candidate.exe}: probe timed out`)
      continue
    }
    const payload = parseJsonPayload(result.stdout)
    if (payload !== undefined && payload.ok === true) {
      cachedPython = candidate
      return {
        launch: candidate,
        version: typeof payload.python === 'string' ? payload.python : undefined,
      }
    }
    attempts.push(`${candidate.exe}: exit ${String(result.code)} — ${tail(result.stderr, 200) || 'no JSON version output'}`)
  }
  return {
    error: errorJson('MISSING_PYTHON', MISSING_PYTHON_AR(attempts), MISSING_PYTHON_EN(attempts), {
      attempts,
      script: ANALYZER_PATH,
      hint_env: 'DSH_PYTHON',
      install: 'python -m pip install --upgrade pillow numpy',
    }),
  }
}

/** Resolve a user-supplied image path (absolute or workspace-relative). */
async function resolveImagePath(
  input: string,
  workspace: string,
): Promise<{ path: string; tried: string[]; exists: boolean }> {
  let raw = stripQuotes(input)
  if (/^file:\/\//i.test(raw)) raw = fileURLToPathLocal(raw)
  const candidates: string[] = []
  if (path.isAbsolute(raw)) {
    candidates.push(path.normalize(raw))
  } else {
    candidates.push(path.resolve(workspace, raw))
    const fromCwd = path.resolve(process.cwd(), raw)
    if (!candidates.includes(fromCwd)) candidates.push(fromCwd)
  }
  for (const candidate of candidates) {
    const accessible = await fs.access(candidate, fsConstants.F_OK).then(() => true).catch(() => false)
    if (accessible) return { path: candidate, tried: candidates, exists: true }
  }
  return { path: candidates[0] ?? raw, tried: candidates, exists: false }
}

function missingImageError(input: string, resolved: { path: string; tried: string[] }, workspace: string): JsonRecord {
  return errorJson(
    'FILE_NOT_FOUND',
    `الصورة غير موجودة: ${resolved.path}. مرّر مساراً مطلقاً أو نسبياً لمجلد العمل (${workspace})، ` +
      'وتأكّد أن الريندر تم تصديره فعلاً قبل تحليله.',
    `Image not found: ${resolved.path}. Pass an absolute path or one relative to the workspace (${workspace}), ` +
      'and make sure the render was actually written before auditing it.',
    { input, path: resolved.path, workspace, tried: resolved.tried },
  )
}

interface AnalyzerOutcome {
  payload?: JsonRecord
  error?: JsonRecord
}

/** Run one analyzer command, resolving Python and translating failures to JSON. */
async function runAnalyzer(args: string[]): Promise<AnalyzerOutcome> {
  const scriptExists = await fs.access(ANALYZER_PATH, fsConstants.F_OK).then(() => true).catch(() => false)
  if (!scriptExists) {
    return {
      error: errorJson(
        'SCRIPT_MISSING',
        `ملف محلّل الصور مفقود: ${ANALYZER_PATH}. يجب أن يوجد ضمن حزمة الأدوات في tools-suite/vision/analyze.py.`,
        `Analyzer script not found: ${ANALYZER_PATH}. It must ship inside the tools suite at tools-suite/vision/analyze.py.`,
        { script: ANALYZER_PATH, expected: '../vision/analyze.py relative to tools-suite/src/tool-vision-lab.ts' },
      ),
    }
  }
  const probe = await probePython()
  if (probe.error !== undefined) return { error: probe.error }
  const launch = probe.launch as PythonLaunch
  const result = await spawnPython(launch, args, PYTHON_TIMEOUT_MS)
  if (result.spawnError !== undefined) {
    cachedPython = undefined
    return {
      error: errorJson(
        'PYTHON_LAUNCH_FAILED',
        `تعذّر تشغيل بايثون (${launch.exe}) بعد نجاح الفحص الأولي. أعد المحاولة، أو اضبط DSH_PYTHON على مسار python.exe صالح.`,
        `Python (${launch.exe}) could not be launched after passing the initial probe. Retry, or set DSH_PYTHON to a valid python.exe path.`,
        { launch: launch.exe, spawn_error: result.spawnError, script: ANALYZER_PATH },
      ),
    }
  }
  if (result.timedOut) {
    return {
      error: errorJson(
        'TIMEOUT',
        'تجاوز تحليل الصورة مهلة 60 ثانية — قد تكون الصورة ضخمة جداً أو الاستدعاء عُلِّق. أعد المحاولة، أو صغّر الصورة أولاً.',
        'Image analysis exceeded the 60s timeout — the image may be very large or the call hung. Retry, or downscale the image first.',
        { timeout_s: PYTHON_TIMEOUT_MS / 1000, interpreter: launch.exe, stderr_tail: tail(result.stderr) },
      ),
    }
  }
  const payload = parseJsonPayload(result.stdout)
  if (payload === undefined) {
    return {
      error: errorJson(
        'INTERNAL_ERROR',
        'أعاد محلّل الصور مخرجات غير صالحة (ليست JSON). تحقّق من تثبيت Pillow و numpy، ' +
          `وشغّل محلياً: python "${ANALYZER_PATH}" selftest — للتحقق من سلامة الأداة.`,
        'The analyzer produced invalid (non-JSON) output. Check the Pillow and numpy install, then run locally: ' +
          `python "${ANALYZER_PATH}" selftest — to validate the tool.`,
        {
          exit_code: result.code,
          interpreter: launch.exe,
          stdout_tail: tail(result.stdout),
          stderr_tail: tail(result.stderr),
        },
      ),
    }
  }
  return { payload }
}

export function apply(ctx: Context): void {
  ctx.tools.register(defineTool({
    name: 'render_audit',
    description:
      'Objective render QA for Blender / three.js / Godot renders — NOT a 3D modeler: it only reads a finished image ' +
      'and reports numbers, it never creates or edits assets. Runs a local offline analyzer (Pillow + numpy, no network) ' +
      'over a rendered PNG/JPG/WebP/TIFF/GIF and returns brightness mean/p05/p50/p95, clipped dark/bright %, contrast ' +
      '(p95-p05), saturation, colour balance (warm/green/blue %), edge dx/dy, Laplacian sharpness, content bbox + margins, ' +
      'detail density, FFT texture-repetition (tiling) risk, gradient banding risk, saliency centre + rule-of-thirds, and ' +
      'a k=6 dominant palette (hex + share). It catches flat lighting, crushed shadows and blown highlights, banding, ' +
      'palette drift between iterations and visible texture repetition. ' +
      'Modes: analyze (default) = full report for `image`; set `compare_with` (or mode=compare) to diff a new render (B) ' +
      'against a previous one (A) with per-metric deltas; mode=shape_match compares a 3D render (`image`) against a target ' +
      'reference image (`compare_with`) and returns Silhouette IoU %, Contour F1 %, W/H Aspect Ratio Delta, 3-band vertical ' +
      'mass profile (top/mid/bottom), bilateral symmetry %, color match %, and exact Arabic+English geometric correction hints; ' +
      'palette = dominant colours only. Paths may be absolute or relative to the workspace. Read-only and deterministic.',
    parameters: {
      image: {
        type: 'string',
        required: true,
        description: 'Path of the rendered image to audit (PNG/JPG/JPEG/WebP/TIFF/GIF). Absolute, or relative to the session workspace.',
      },
      compare_with: {
        type: 'string',
        description: 'Optional reference image (A) to compare against (required for mode=compare or mode=shape_match).',
      },
      mode: {
        type: 'string',
        enum: ['analyze', 'compare', 'shape_match', 'palette'],
        default: 'analyze',
        description: 'analyze = full QA report (default); compare = B-vs-A render diff; shape_match = render-vs-reference silhouette/proportion/symmetry accuracy audit; palette = dominant colours only.',
      },
    },
    output: {
      schema: { type: 'json' },
      render: (_args, value) => [{ type: 'text', text: JSON.stringify(value, null, 2) }],
    },
    async execute(args, exec) {
      const mode = args.mode ?? 'analyze'
      if (!MODES.includes(mode)) {
        return errorJson(
          'INVALID_MODE',
          `وضع غير معروف: ${String(mode)} — المتاح: analyze أو compare أو shape_match أو palette.`,
          `Unknown mode: ${String(mode)} — available: analyze, compare, shape_match, palette.`,
        )
      }
      const workspace = resolveWorkspace(exec)
      const needsRef = mode === 'compare' || mode === 'shape_match' || (mode !== 'palette' && typeof args.compare_with === 'string' && args.compare_with.trim() !== '')
      if ((mode === 'compare' || mode === 'shape_match') && (args.compare_with === undefined || args.compare_with.trim() === '')) {
        return errorJson(
          'MISSING_ARGUMENT',
          `الوضع ${mode} يحتاج compare_with: مرّر مسار الصورة المرجعية (A) لمقارنة الريندر الجديد (B) بها.`,
          `mode=${mode} requires compare_with: pass the reference image path (A) to compare the new render (B) against.`,
        )
      }
      const image = await resolveImagePath(args.image, workspace)
      if (!image.exists) return missingImageError(args.image, image, workspace)
      let comparePath: string | undefined
      if (needsRef && typeof args.compare_with === 'string') {
        const reference = await resolveImagePath(args.compare_with, workspace)
        if (!reference.exists) {
          const failure = missingImageError(args.compare_with, reference, workspace)
          const err = failure.error as JsonRecord
          err.code = 'REFERENCE_NOT_FOUND'
          err.ar = String(err.ar).replace('الصورة غير موجودة', 'الصورة المرجعية (compare_with) غير موجودة')
          err.en = String(err.en).replace('Image not found', 'Reference image (compare_with) not found')
          return failure
        }
        comparePath = reference.path
      }
      let command: string[]
      if (mode === 'palette') command = ['palette', image.path, '--compact']
      else if (mode === 'shape_match' && comparePath !== undefined) command = ['shape_match', image.path, comparePath, '--compact']
      else if (needsRef && comparePath !== undefined) command = ['compare', image.path, comparePath, '--compact']
      else command = ['analyze', image.path, '--compact']
      const outcome = await runAnalyzer(command)
      if (outcome.error !== undefined) return outcome.error
      const payload = outcome.payload as JsonRecord
      // Python-side errors are already actionable bilingual JSON; surface them verbatim.
      if (payload.ok === false) return payload
      return payload
    },
  }))
}
