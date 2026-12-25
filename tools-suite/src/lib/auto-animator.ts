/**
 * Runs the Auto Animator add-on (tools-suite/animator) in headless Blender: a still model
 * goes in, a GLB with a skeleton and named clips comes out.
 *
 * Contract with the add-on: it prints lines marked `@@AA` (progress), `@@AA_RESULT` and
 * `@@AA_ERROR`, each followed by ASCII JSON; see animator/auto_animator/aa_cli.py. The
 * options travel in a job file, so paths in any language arrive unchanged on Windows.
 */
import { spawn } from 'node:child_process'
import { promises as fs } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { killTree } from './util.ts'

const CLI = fileURLToPath(new URL('../../animator/auto_animator/aa_cli.py', import.meta.url))

/** Kinds of model the add-on tells apart. */
export const MODEL_KINDS = ['humanoid', 'quadruped', 'bird', 'winged', 'flyer', 'serpent', 'fish', 'multileg', 'blob', 'prop'] as const
export type ModelKind = typeof MODEL_KINDS[number]

/** Clips each kind can have; mirrors GAME_CLIPS in animator/auto_animator/aa_game.py (checked by animator.test.ts). */
export const CLIPS_BY_KIND: Record<ModelKind, readonly string[]> = {
  humanoid: ['Idle', 'Walk', 'Run', 'Jump', 'Talk', 'Wave', 'Look', 'Dance', 'Cheer', 'Work', 'Gather', 'Fish', 'Cast', 'Hit', 'Die'],
  quadruped: ['Idle', 'Walk', 'Trot', 'Run', 'Jump', 'Eat', 'Look', 'Hit', 'Die'],
  bird: ['Idle', 'Walk', 'Run', 'Jump', 'Peck', 'Look', 'Hit', 'Die'],
  winged: ['Idle', 'WingFlap', 'Fly', 'Walk', 'Run', 'Look', 'Hit', 'Die'],
  flyer: ['Hover', 'Hit', 'Die'],
  serpent: ['Idle', 'Slither', 'Hit', 'Die'],
  fish: ['Idle', 'Swim', 'Hit', 'Die'],
  multileg: ['Idle', 'Walk', 'Run', 'Jump', 'Hit', 'Die'],
  blob: ['Idle', 'Walk', 'Jump', 'Bounce', 'Hit', 'Die'],
  prop: ['Idle', 'Float', 'Spin', 'Shake', 'Pop'],
}

/** Extra clips a caller may ask for by name, whatever the kind. */
const MORE_CLIPS = ['Attack', 'Hop'] as const

/** File types the add-on opens. */
export const MODEL_FORMATS = ['.glb', '.gltf', '.fbx', '.obj', '.ply', '.stl', '.blend'] as const

export interface AnimateOptions {
  /** `auto` lets the add-on decide from the name and the shape. */
  kind: ModelKind | 'auto'
  /** `full` keeps mesh and materials, `light` makes a small copy, `auto` picks by weight. */
  mode: 'auto' | 'full' | 'light'
  /** Height in metres; null keeps the size of the model. */
  heightM: number | null
  /** 0.3 calm, 1 lively, 1.8 very lively. */
  energy: number
  /** Only these clips; null for every clip that fits. */
  clips: string[] | null
  /** Add a strike clip to creatures. */
  attack: boolean
  /** The model was taken back to front. */
  flip: boolean
  /** Clips the model already has may be replaced. */
  replace: boolean
  /** Longest side of the pictures in pixels. */
  texture: number
}

/** speed: metres per second at which the model has to move so that its feet do not slide (Walk, Trot, Run). */
export interface AnimateClip { name: string, seconds: number, loop: boolean, speed?: number }

export interface AnimateResult {
  cls: ModelKind
  mode: 'full' | 'light'
  clips: AnimateClip[]
  left_out: string[]
  bones: number
  triangles_before: number
  triangles: number
  bytes_before: number
  bytes: number
  height: number
  sockets: string[]
  attack_marks: { frames: number, windup_end: number, impact: number } | null
  notes: string[]
  took: number
}

export interface AnimateProgress { share: number, stage: string, detail: string }

/** Why a model could not be animated. `kind` is stable; `message` is meant for people. */
export class AnimateError extends Error {
  /**
   * @param kind - `AlreadyAnimated`, `cancelled`, `timeout`, `blender`, or the add-on's own error name.
   * @param message - what happened, in words.
   */
  constructor(readonly kind: string, message: string) {
    super(message)
    this.name = 'AnimateError'
  }
}

function inRange(raw: unknown, name: string, low: number, high: number): number {
  const n = Number(raw)
  if (!Number.isFinite(n) || n < low || n > high) throw new Error(`${name} must be a number from ${low} to ${high}. / ${name}: رقم من ${low} إلى ${high}`)
  return n
}

/**
 * Checks options that come from the page or from a model call.
 * @param raw - untrusted fields: kind, mode, height_m, energy, clips, attack, flip, replace, texture.
 * @returns complete options; missing fields take the defaults of the add-on.
 */
export function parseAnimateOptions(raw: Record<string, unknown>): AnimateOptions {
  const text = (v: unknown, fallback: string): string => typeof v === 'string' && v.trim() !== '' ? v.trim().toLowerCase() : fallback
  const kind = text(raw.kind, 'auto')
  const known = kind === 'auto' ? 'auto' : MODEL_KINDS.find(k => k === kind)
  if (known === undefined) throw new Error(`Unknown kind "${kind}" — use auto or one of: ${MODEL_KINDS.join(', ')}. / نوع غير معروف`)
  const mode = text(raw.mode, 'auto')
  if (mode !== 'auto' && mode !== 'full' && mode !== 'light') throw new Error('mode is auto, full or light. / الوضع: auto أو full أو light')
  const list = Array.isArray(raw.clips) ? raw.clips : typeof raw.clips === 'string' ? raw.clips.split(',') : []
  const names = [...Object.values(CLIPS_BY_KIND).flat(), ...MORE_CLIPS]
  const clips = [...new Set(list.map(c => String(c).trim()).filter(c => c !== ''))].map((c) => {
    const name = names.find(n => n.toLowerCase() === c.toLowerCase())
    if (name === undefined) throw new Error(`Unknown clip "${c}" — known clips: ${[...new Set(names)].join(', ')}. / حركة غير معروفة`)
    return name
  })
  const given = (v: unknown): boolean => v !== undefined && v !== null && v !== ''
  return {
    kind: known,
    mode,
    heightM: given(raw.height_m) && Number(raw.height_m) !== 0 ? inRange(raw.height_m, 'height_m', 0.01, 200) : null,
    energy: given(raw.energy) ? inRange(raw.energy, 'energy', 0.3, 1.8) : 1,
    clips: clips.length > 0 ? clips : null,
    attack: raw.attack !== false,
    flip: raw.flip === true,
    replace: raw.replace === true,
    texture: given(raw.texture) ? Math.round(inRange(raw.texture, 'texture', 128, 4096)) : 2048,
  }
}

/** One marked line of the add-on, or null for everything else Blender prints. */
function parseLine(line: string): { mark: 'progress' | 'result' | 'error', data: Record<string, unknown> } | null {
  const m = /^@@AA(_RESULT|_ERROR)? (\{.*\})\s*$/.exec(line)
  if (m === null) return null
  try {
    return { mark: m[1] === '_RESULT' ? 'result' : m[1] === '_ERROR' ? 'error' : 'progress', data: JSON.parse(m[2]) as Record<string, unknown> }
  } catch {
    // SyntaxError: a line cut short when Blender was stopped carries nothing to report.
    return null
  }
}

/** How long one model may take, from DSH_ANIMATE_TIMEOUT_MIN (default 20 minutes). */
function timeoutMs(): number {
  const n = Number(process.env.DSH_ANIMATE_TIMEOUT_MIN ?? 20)
  return (Number.isFinite(n) && n > 0 ? n : 20) * 60_000
}

export interface AnimateRun {
  /** Settles when Blender has ended; rejects with {@link AnimateError}. */
  done: Promise<AnimateResult>
  /** Stops Blender; `done` then rejects with kind `cancelled`. */
  cancel: () => void
}

/**
 * Starts Blender on one model.
 * @param exe - path of the Blender executable.
 * @param source - absolute path of the model.
 * @param out - absolute path of the GLB to write; it appears only when it is complete.
 * @param options - from {@link parseAnimateOptions}.
 * @param onProgress - called for every step the add-on reports.
 * @returns the running job.
 */
export function startAutoAnimator(exe: string, source: string, out: string, options: AnimateOptions, onProgress: (p: AnimateProgress) => void = () => {}): AnimateRun {
  let stop: ((why: AnimateError) => void) | null = null
  let stopped: AnimateError | null = null
  const cancel = (): void => {
    stopped ??= new AnimateError('cancelled', 'Stopped. / أُوقف التحريك')
    stop?.(stopped)
  }
  const done = (async () => {
    const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'dsh-animate-'))
    try {
      const job = path.join(dir, 'job.json')
      await fs.writeFile(job, JSON.stringify({
        'in': source, 'out': out, 'mode': options.mode, 'type': options.kind, 'height': options.heightM, 'energy': options.energy,
        'clips': options.clips, 'texture': options.texture, 'flip': options.flip, 'no-attack': !options.attack, 'replace': options.replace,
      }), 'utf8')
      if (stopped !== null) throw stopped
      return await new Promise<AnimateResult>((resolve, reject) => {
        // Blender's own temporary files go into the folder of the job, which is removed below even when Blender is stopped.
        const env = { ...process.env, TMPDIR: dir, TEMP: dir, TMP: dir }
        const child = spawn(exe, ['--background', '--factory-startup', '--python', CLI, '--', '--job', job], { windowsHide: true, env })
        let result: AnimateResult | null = null
        let failure: AnimateError | null = null
        let rest = ''
        let tail = ''
        const read = (chunk: Buffer): void => {
          const text = chunk.toString('utf8')
          tail = (tail + text).slice(-3000)
          const lines = (rest + text).split('\n')
          rest = lines.pop() ?? ''
          for (const line of lines) {
            const hit = parseLine(line)
            if (hit === null) continue
            if (hit.mark === 'progress') onProgress({ share: Number(hit.data.share) || 0, stage: String(hit.data.what ?? ''), detail: String(hit.data.detail ?? '') })
            else if (hit.mark === 'result') result = hit.data as Record<string, unknown> & AnimateResult
            else failure = new AnimateError(String(hit.data.kind ?? 'blender'), String(hit.data.error ?? 'unknown error'))
          }
        }
        child.stdout.on('data', read)
        child.stderr.on('data', (d: Buffer) => { tail = (tail + d.toString('utf8')).slice(-3000) })
        stop = () => { killTree(child) }
        const timer = setTimeout(() => {
          stopped ??= new AnimateError('timeout', `Blender took longer than ${Math.round(timeoutMs() / 60_000)} minutes — try mode "light" or raise DSH_ANIMATE_TIMEOUT_MIN. / انتهت المهلة`)
          killTree(child)
        }, timeoutMs())
        child.on('error', (err) => { clearTimeout(timer); reject(new AnimateError('blender', `Blender did not start: ${err.message}`)) })
        child.on('close', (code) => {
          clearTimeout(timer)
          if (stopped !== null) reject(stopped)
          else if (failure !== null) reject(failure)
          else if (result !== null) resolve(result)
          else reject(new AnimateError('blender', `Blender ended with code ${code} and no result: ${tail.trim().split('\n').slice(-4).join(' | ').slice(0, 600)}`))
        })
      })
    } finally {
      await fs.rm(dir, { recursive: true, force: true })
    }
  })()
  return { done, cancel }
}
