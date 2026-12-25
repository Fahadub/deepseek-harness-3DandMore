/**
 * visual-eye.ts — 5-Layer Offline Programmatic Vision Engine Wrapper.
 * Gives text-only models (DeepSeek / GLM) true spatial, color, silhouette, motion-diff,
 * and forensic visual-defect sight on ANY game screenshot or 3D render using ONLY local
 * Python Pillow + NumPy (zero external APIs, <200ms on Intel laptop CPUs).
 */
import { spawn } from 'node:child_process'
import { promises as fs, constants as fsConstants } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const SCRIPT_PATH = fileURLToPath(new URL('./visual-eye.py', import.meta.url))

export const VISION_CONTEXTS = ['general', 'gameplay', 'cockpit', 'terrain', 'night', 'mobile', 'menu', '2d'] as const

export interface VisualEyeOptions {
  imageAbs: string
  compareAbs?: string
  context?: string
  includeAscii?: boolean
  sceneProbe?: Record<string, unknown>
}

function pythonCandidates(): Array<{ exe: string; pre: string[] }> {
  const out: Array<{ exe: string; pre: string[] }> = []
  const add = (exe: string | undefined, pre: string[] = []) => {
    const t = (exe ?? '').trim()
    if (!t) return
    if (!out.some(c => c.exe === t && c.pre.join(' ') === pre.join(' '))) out.push({ exe: t, pre })
  }
  add(process.env.DSH_PYTHON)
  add(process.env.PYTHON_PATH)
  add('python')
  add('python3')
  add('py', ['-3'])
  return out
}

function runPy(exe: string, args: string[], timeoutMs = 30_000): Promise<{ code: number | null; out: string; err: string; timedOut: boolean }> {
  return new Promise((resolve) => {
    let settled = false
    let timedOut = false
    const child = spawn(exe, args, { windowsHide: true })
    let out = ''
    let err = ''
    child.stdout.on('data', (d: Buffer) => { if (out.length < 1_000_000) out += d.toString('utf8') })
    child.stderr.on('data', (d: Buffer) => { if (err.length < 200_000) err += d.toString('utf8') })
    const finish = (r: { code: number | null; out: string; err: string; timedOut: boolean }) => {
      if (!settled) { settled = true; clearTimeout(timer); resolve(r) }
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
    child.on('error', (e) => finish({ code: -1, out, err: err + String(e), timedOut: false }))
    child.on('close', (code) => finish({ code, out, err, timedOut }))
  })
}

export async function runVisualEye(opts: VisualEyeOptions): Promise<Record<string, unknown>> {
  await fs.access(opts.imageAbs, fsConstants.F_OK).catch(() => {
    throw new Error(`الصورة غير موجودة: ${opts.imageAbs}`)
  })
  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'dsh-visual-eye-'))
  const payloadPath = path.join(tmpDir, 'payload.json')
  try {
    await fs.writeFile(payloadPath, JSON.stringify({
      image: opts.imageAbs,
      compare_with: opts.compareAbs ?? null,
      context: opts.context ?? 'general',
      include_ascii: opts.includeAscii !== false,
      scene_probe: opts.sceneProbe ?? null,
    }), 'utf8')

    let lastErr = 'Python unavailable'
    for (const cand of pythonCandidates()) {
      const r = await runPy(cand.exe, [...cand.pre, '-X', 'utf8', SCRIPT_PATH, payloadPath], 30_000)
      if (r.timedOut) { lastErr = `${cand.exe} timed out`; continue }
      const raw = r.out.trim()
      const start = raw.indexOf('{')
      const end = raw.lastIndexOf('}')
      if (start !== -1 && end > start) {
        try {
          return JSON.parse(raw.slice(start, end + 1)) as Record<string, unknown>
        } catch { /* try next */ }
      }
      lastErr = `${cand.exe} exit=${String(r.code)}: ${(r.err || raw).slice(0, 240)}`
    }
    return {
      ok: false,
      error: `تعذّر تشغيل visual_eye محلياً (تأكد من Python + Pillow + NumPy): ${lastErr}`,
    }
  } finally {
    await fs.rm(tmpDir, { recursive: true, force: true }).catch(() => {})
  }
}
