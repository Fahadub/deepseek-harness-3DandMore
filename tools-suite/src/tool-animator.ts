/**
 * tool-animator.ts — `auto_animate`: gives a still 3D model a skeleton and a set of named
 * clips, using the Auto Animator add-on in headless Blender.
 *
 * The add-on is a copy of https://github.com/Fahadub/blender-auto-animator kept in
 * tools-suite/animator (see its README). This file only offers it to the agent; the
 * Animation Studio page uses the same queue through hub-server.ts.
 */
import { promises as fs } from 'node:fs'
import path from 'node:path'
import type { Context } from '@deepseek-ai/cordis'
import { defineTool } from '@deepseek-ai/dsh-tools'
import { CLIPS_BY_KIND, MODEL_FORMATS, MODEL_KINDS, parseAnimateOptions, type AnimateResult } from './lib/auto-animator.ts'
import { animatedFolder, animateQueue } from './lib/animate-service.ts'
import type { AnimateJob } from './lib/animate-jobs.ts'
import { safeJoin } from './lib/util.ts'

export const name = 'tool-animator'
export const inject = ['tools']

function resolveWorkspace(exec: { agent?: { session?: { header?: { cwd?: string } } } }): string {
  const cwd = exec.agent?.session?.header?.cwd
  if (typeof cwd !== 'string' || cwd === '') throw new Error('no workspace selected for this session')
  return cwd
}

/** How to play the result, so that the agent does not have to guess names and loop flags. */
function usage(rel: string, r: AnimateResult): { three: string, godot: string } {
  const once = r.clips.filter(c => !c.loop).map(c => c.name)
  const first = r.clips.find(c => c.name === 'Walk')?.name ?? r.clips[0]?.name ?? 'Idle'
  const pace = r.clips.filter(c => c.speed !== undefined).map(c => `${c.name} ${c.speed}`).join(', ')
  return {
    three: `const gltf = await new GLTFLoader().loadAsync('${rel}'); const mixer = new THREE.AnimationMixer(gltf.scene); `
      + `const play = name => { const a = mixer.clipAction(THREE.AnimationClip.findByName(gltf.animations, name)); if (${JSON.stringify(once)}.includes(name)) { a.setLoop(THREE.LoopOnce); a.clampWhenFinished = true } return a.reset().fadeIn(0.2).play() }; `
      + `play('${first}'); // every frame: mixer.update(dt). The model faces +Z and stands on y = 0. Clone it with SkeletonUtils.clone.${pace === '' ? '' : ` Move it forward at the speed of its clip, in metres per second at scale 1: ${pace}.`}`,
    godot: `The GLB brings an AnimationPlayer. For looping clips (${r.clips.filter(c => c.loop).map(c => c.name).join(', ')}): player.get_animation(name).loop_mode = Animation.LOOP_LINEAR; then player.play("${first}", 0.2). The model faces +Z: turn it with rotate_y(PI) if your characters look along -Z.`,
  }
}

/** Waits until a job has ended, or stops it when the call is cancelled. */
async function settled(id: string, signal: AbortSignal | undefined): Promise<AnimateJob> {
  for (;;) {
    const job = await animateQueue().get(id)
    if (job === undefined) throw new Error('The animation job is gone')
    if (job.status !== 'queued' && job.status !== 'running') return job
    if (signal?.aborted === true) await animateQueue().cancel(id)
    await new Promise(resolve => setTimeout(resolve, 250))
  }
}

export function apply(ctx: Context): void {
  ctx.tools.register(defineTool({
    name: 'auto_animate',
    description: 'Turn a STILL 3D model into an animated one: sees from its shape what it is, whatever the file is called (person, four-legged animal, bird, dragon, insect in flight, snake, fish, spider, slime, object), fits a skeleton to its real shape (T-pose, A-pose, bent arms, or caught in the middle of a run), skins it and makes up to 16 clean clips '
      + '(people: Idle Walk Run Jump Talk Wave Look Dance Cheer Work Gather Fish Cast Hit Die Attack; animals: Idle Walk Trot Run Jump Eat Look Hit Die Attack; objects: Idle Float Spin Shake Pop). Every clip is tested for torn skin and colliding parts and made gentler or left out when it fails. '
      + 'Heavy models (100k+ triangles) become game-ready copies of about 2 MB; light ones keep their mesh and materials. The result faces +Z (glTF), stands on the ground at the origin and says in `clips` which clips loop and at which `speed` (metres per second) to move it in Walk, Trot and Run so that its feet do not slide. Takes 5–90 seconds. Never overwrites the source. '
      + 'Use it for EVERY character or creature that would otherwise stand still in a game, then play the clips as shown in `usage`.',
    parameters: {
      source: { type: 'string', required: true, description: `Model inside the workspace (or absolute path): ${MODEL_FORMATS.join(' ')}` },
      out_path: { type: 'string', description: 'Output .glb inside the workspace — default assets/3d/animated/<name>.glb' },
      kind: { type: 'string', description: `auto (default) or ${MODEL_KINDS.join(' | ')}. Set it when the detected kind in the result is wrong.` },
      height_m: { type: 'number', description: 'Real height in metres, e.g. 1.75 for a person, 1.4 for a cow, 0.4 for a hen. Omit to keep the size.' },
      energy: { type: 'number', description: 'How lively: 0.5 calm, 1 lively (default), 1.6 very lively' },
      mode: { type: 'string', description: 'auto (default) | full (keep mesh and materials) | light (small copy)' },
      clips: { type: 'array', items: { type: 'string' }, description: 'Only these clips. Omit for all that fit the model.' },
      attack: { type: 'boolean', description: 'Add a strike clip to creatures (default true)' },
      flip_facing: { type: 'boolean', description: 'Set true when the result walks backwards' },
      replace_clips: { type: 'boolean', description: 'Allow clips that the model already has to be replaced (default false: such a model is refused)' },
    },
    output: { schema: { type: 'json' }, render: (_a, v) => [{ type: 'text', text: JSON.stringify(v) }] },
    async execute(args, exec) {
      const root = resolveWorkspace(exec)
      const source = path.isAbsolute(args.source) ? path.resolve(args.source) : safeJoin(root, args.source)
      const ext = path.extname(source).toLowerCase()
      if (!MODEL_FORMATS.some(f => f === ext)) throw new Error(`auto_animate opens ${MODEL_FORMATS.join(' ')}, not "${ext}"`)
      await fs.access(source).catch(() => { throw new Error(`Source not found: ${args.source}`) })
      const options = parseAnimateOptions({
        kind: args.kind, height_m: args.height_m, energy: args.energy, mode: args.mode, clips: args.clips,
        attack: args.attack, flip: args.flip_facing, replace: args.replace_clips,
      })
      const wanted = args.out_path !== undefined && args.out_path.trim() !== '' ? args.out_path.trim() : null
      const target = wanted === null ? null : safeJoin(root, path.isAbsolute(wanted) ? path.relative(root, wanted) : wanted)
      if (target !== null && path.extname(target).toLowerCase() !== '.glb') throw new Error('out_path must end in .glb')
      if (target !== null && path.normalize(target).toLowerCase() === path.normalize(source).toLowerCase()) throw new Error('out_path must differ from source — the original is preserved')
      const queued = await animateQueue().add(source, animatedFolder(root), options)
      const job = await settled(queued.id, exec.signal)
      if (job.status !== 'done' || job.result === undefined) {
        return {
          ok: false, error: job.error?.message ?? 'stopped', error_kind: job.error?.kind ?? 'cancelled',
          ...(job.error?.kind === 'AlreadyAnimated' ? { hint: 'The model already has clips: load it and play them, or call again with replace_clips: true.' } : {}),
        }
      }
      let out = job.out
      if (target !== null && target !== out) {
        await fs.mkdir(path.dirname(target), { recursive: true })
        await fs.rename(out, target)
        await animateQueue().moved(job.id, target)
        out = target
      }
      const rel = path.relative(root, out).replace(/\\/g, '/')
      const r = job.result
      return {
        ok: true, out: rel, kind: r.cls, mode: r.mode, clips: r.clips, left_out: r.left_out, height_m: r.height, bones: r.bones,
        triangles: `${r.triangles_before} -> ${r.triangles}`, megabytes: `${(r.bytes_before / 1048576).toFixed(1)} -> ${(r.bytes / 1048576).toFixed(1)}`,
        attack_marks: r.attack_marks, sockets: r.sockets, notes: r.notes.filter(n => !n.startsWith('check ') && !n.startsWith('skin:')),
        other_clips_for_this_kind: CLIPS_BY_KIND[r.cls].filter(c => !r.clips.some(k => k.name === c)), seconds: r.took, usage: usage(rel, r),
      }
    },
  }))
}
