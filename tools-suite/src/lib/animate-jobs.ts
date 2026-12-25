/**
 * Queue of models waiting to be animated, and the history of finished ones.
 *
 * Blender works on one model at a time (two on machines with twelve or more cores;
 * DSH_ANIMATE_PARALLEL overrides it). Finished jobs are kept in animations.json in the
 * tools folder, so the results are still listed after a restart. Waiting and running jobs
 * belong to the server process and end with it.
 */
import { existsSync, promises as fs } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { AnimateError, startAutoAnimator, type AnimateOptions, type AnimateProgress, type AnimateResult, type AnimateRun } from './auto-animator.ts'
import { readJson, writeJson } from './util.ts'

export type AnimateStatus = 'queued' | 'running' | 'done' | 'error' | 'cancelled'

export interface AnimateJob {
  id: string
  /** File name of the source without its ending. */
  name: string
  source: string
  /** The GLB this job writes. */
  out: string
  options: AnimateOptions
  status: AnimateStatus
  share: number
  stage: string
  detail: string
  result?: AnimateResult
  error?: { kind: string, message: string }
  createdAt: number
  startedAt?: number
  finishedAt?: number
}

/** What the queue needs from outside; tests replace `start`. */
export interface AnimateQueueDeps {
  /** File that keeps the finished jobs. */
  store: string
  parallel: number
  findBlender: () => Promise<string | null>
  start?: (exe: string, source: string, out: string, options: AnimateOptions, onProgress: (p: AnimateProgress) => void) => AnimateRun
}

const KEEP_FINISHED = 150
const FINISHED: ReadonlySet<AnimateStatus> = new Set(['done', 'error', 'cancelled'])

/**
 * How many models may be animated at the same time on this machine.
 * @returns DSH_ANIMATE_PARALLEL (1 to 8), or 1, or 2 with twelve or more cores.
 */
export function defaultParallel(): number {
  const n = Number(process.env.DSH_ANIMATE_PARALLEL)
  if (Number.isInteger(n) && n >= 1 && n <= 8) return n
  return os.cpus().length >= 12 ? 2 : 1
}

/** Queue and history of animation jobs; see the module comment. */
export class AnimateQueue {
  private readonly jobs = new Map<string, AnimateJob>()
  private readonly runs = new Map<string, AnimateRun>()
  private readonly loaded: Promise<void>
  private seq = 0
  private saving: Promise<void> = Promise.resolve()
  private closed = false

  /** @param deps - storage, width and the way to start Blender. */
  constructor(private readonly deps: AnimateQueueDeps) {
    this.loaded = this.load()
  }

  private async load(): Promise<void> {
    const old = await readJson<{ jobs?: AnimateJob[] }>(this.deps.store, {})
    for (const job of Array.isArray(old.jobs) ? old.jobs : []) {
      if (typeof job?.id !== 'string' || !FINISHED.has(job.status)) continue
      if (job.status === 'done' && !existsSync(job.out)) continue
      this.jobs.set(job.id, job)
    }
  }

  private save(): Promise<void> {
    const keep = [...this.jobs.values()].filter(j => FINISHED.has(j.status)).slice(-KEEP_FINISHED)
    this.saving = this.saving.then(() => writeJson(this.deps.store, { jobs: keep })).catch((err: unknown) => {
      console.error('[tools] animation history was not saved:', err instanceof Error ? err.message : String(err))
    })
    return this.saving
  }

  /**
   * All jobs, the newest first. A finished job whose file was deleted by hand leaves the history.
   * @returns copies that do not change afterwards.
   */
  async list(): Promise<AnimateJob[]> {
    await this.loaded
    for (const [id, job] of this.jobs) if (job.status === 'done' && !existsSync(job.out)) this.jobs.delete(id)
    return [...this.jobs.values()].map(j => ({ ...j })).reverse()
  }

  /**
   * Finds one job.
   * @param id - job id.
   * @returns the job, or undefined.
   */
  async get(id: string): Promise<AnimateJob | undefined> {
    await this.loaded
    return this.jobs.get(id)
  }

  /**
   * Puts one model in the queue.
   * @param source - absolute path of the model.
   * @param folder - folder for the result; the file is named after the source and never replaces another file.
   * @param options - checked options.
   * @returns the new job.
   */
  async add(source: string, folder: string, options: AnimateOptions): Promise<AnimateJob> {
    await this.loaded
    if (this.closed) throw new Error('The server is stopping. / الخادم يتوقف')
    const name = path.basename(source, path.extname(source))
    const taken = new Set([...this.jobs.values()].filter(j => !FINISHED.has(j.status)).map(j => path.normalize(j.out).toLowerCase()))
    const free = (p: string): boolean => p.toLowerCase() !== path.normalize(source).toLowerCase() && !taken.has(path.normalize(p).toLowerCase()) && !existsSync(p)
    let out = path.join(folder, `${name}.glb`)
    for (let i = 2; !free(out); i++) out = path.join(folder, `${name}-${i}.glb`)
    const job: AnimateJob = {
      id: `anim-${Date.now().toString(36)}-${(++this.seq).toString(36)}`, name, source, out, options,
      status: 'queued', share: 0, stage: 'queued', detail: '', createdAt: Date.now(),
    }
    this.jobs.set(job.id, job)
    this.pump()
    return { ...job }
  }

  /** Starts waiting jobs while there is room. */
  private pump(): void {
    if (this.closed) return
    let running = [...this.jobs.values()].filter(j => j.status === 'running').length
    for (const job of this.jobs.values()) {
      if (running >= this.deps.parallel) return
      if (job.status !== 'queued') continue
      job.status = 'running'
      job.startedAt = Date.now()
      job.stage = 'start'
      running++
      void this.work(job)
    }
  }

  private async work(job: AnimateJob): Promise<void> {
    try {
      const exe = await this.deps.findBlender()
      if (exe === null) throw new AnimateError('no-blender', 'Blender is not installed — download it from the Tools Hub (3D Assets) or set BLENDER_PATH. / Blender غير مثبت')
      if (job.status !== 'running') return
      const run = (this.deps.start ?? startAutoAnimator)(exe, job.source, job.out, job.options, (p) => {
        job.share = Math.max(job.share, Math.min(1, p.share))
        job.stage = p.stage
        job.detail = p.detail
      })
      this.runs.set(job.id, run)
      job.result = await run.done
      job.status = 'done'
      job.share = 1
      job.stage = 'done'
    } catch (err) {
      const e = err instanceof AnimateError ? err : new AnimateError('failed', err instanceof Error ? err.message : String(err))
      job.status = e.kind === 'cancelled' ? 'cancelled' : 'error'
      job.error = { kind: e.kind, message: e.message }
    } finally {
      job.finishedAt = Date.now()
      this.runs.delete(job.id)
      await this.save()
      this.pump()
    }
  }

  /**
   * Notes that the result of a finished job now lies somewhere else.
   * @param id - job id.
   * @param out - new absolute path.
   */
  async moved(id: string, out: string): Promise<void> {
    const job = this.jobs.get(id)
    if (job === undefined) return
    job.out = out
    await this.save()
  }

  /**
   * Stops a waiting or running job.
   * @param id - job id; finished jobs stay as they are.
   * @returns whether there was something to stop.
   */
  async cancel(id: string): Promise<boolean> {
    await this.loaded
    const job = this.jobs.get(id)
    if (job === undefined || FINISHED.has(job.status)) return false
    const run = this.runs.get(id)
    if (run !== undefined) {
      run.cancel()
      return true
    }
    job.status = 'cancelled'
    job.finishedAt = Date.now()
    job.error = { kind: 'cancelled', message: 'Stopped before it began. / أُلغي قبل أن يبدأ' }
    await this.save()
    return true
  }

  /**
   * Takes a finished job off the list.
   * @param id - job id.
   * @param deleteFile - also delete the GLB it made.
   * @returns whether the job was there and finished.
   */
  async remove(id: string, deleteFile: boolean): Promise<boolean> {
    await this.loaded
    const job = this.jobs.get(id)
    if (job === undefined || !FINISHED.has(job.status)) return false
    if (deleteFile && job.status === 'done') await fs.rm(job.out, { force: true })
    this.jobs.delete(id)
    await this.save()
    return true
  }

  /** Stops everything; used when the server goes down. */
  dispose(): void {
    this.closed = true
    for (const job of this.jobs.values()) if (job.status === 'queued') job.status = 'cancelled'
    for (const run of this.runs.values()) run.cancel()
  }
}
