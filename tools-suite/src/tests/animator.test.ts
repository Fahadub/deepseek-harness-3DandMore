/**
 * Auto Animator inside the harness: the copy of the add-on, the options, the queue, the
 * gallery's knowledge about models, and one real run when Blender is installed.
 *
 *   node --import tsx/esm --test tools-suite/src/tests/animator.test.ts
 */
import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { mkdtemp, mkdir, readFile, readdir, rm, stat, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { check } from '../../animator/sync.mjs'
import { AnimateError, CLIPS_BY_KIND, MODEL_KINDS, parseAnimateOptions, startAutoAnimator, type AnimateProgress, type AnimateResult, type AnimateRun } from '../lib/auto-animator.ts'
import { AnimateQueue, defaultParallel } from '../lib/animate-jobs.ts'
import { readGlbInfo } from '../lib/glb-info.ts'
import { groupOf, MODEL_GROUPS } from '../lib/model-groups.ts'
import { shippedThumbName } from '../lib/model-thumbs.ts'
import { resolveBlender } from '../tool-blender.ts'

const suite = fileURLToPath(new URL('../../', import.meta.url))
const temp = (name: string): Promise<string> => mkdtemp(path.join(os.tmpdir(), `dsh-${name}-`))

/** A GLB file with the given JSON part. */
function glb(json: object, version = 2): Buffer {
  const text = Buffer.from(JSON.stringify(json)), body = Buffer.concat([text, Buffer.alloc((4 - text.length % 4) % 4, 0x20)]), head = Buffer.alloc(20)
  head.write('glTF', 0, 'latin1'); head.writeUInt32LE(version, 4); head.writeUInt32LE(20 + body.length, 8); head.writeUInt32LE(body.length, 12); head.write('JSON', 16, 'latin1')
  return Buffer.concat([head, body])
}

test('the copy of the add-on is exactly the one that SOURCE.json names', () => {
  assert.deepEqual(check(), [])
})

test('kinds and clips are those of the add-on', async () => {
  const game = await readFile(path.join(suite, 'animator/auto_animator/aa_game.py'), 'utf8'), core = await readFile(path.join(suite, 'animator/auto_animator/aa_core.py'), 'utf8')
  const table = /GAME_CLIPS\s*=\s*\{([\s\S]*?)\n\}/.exec(game); assert.ok(table, 'GAME_CLIPS must exist')
  const clips = Object.fromEntries([...table[1].matchAll(/"(\w+)":\s*[[(]([^\])]*)[\])]/g)].map(m => [m[1], [...m[2].matchAll(/"(\w+)"/g)].map(c => c[1])]))
  assert.deepEqual(CLIPS_BY_KIND, clips)
  const classes = /CLASSES\s*=\s*[[(]([^\])]*)[\])]/.exec(core); assert.ok(classes, 'CLASSES must exist')
  assert.deepEqual([...MODEL_KINDS].sort(), [...classes[1].matchAll(/"(\w+)"/g)].map(m => m[1]).filter(c => c !== 'auto').sort())
})

test('options: defaults, spelling, limits', () => {
  assert.deepEqual(parseAnimateOptions({}), { kind: 'auto', mode: 'auto', heightM: null, energy: 1, clips: null, attack: true, flip: false, replace: false, texture: 2048 })
  const o = parseAnimateOptions({ kind: 'Quadruped', height_m: '1.4', energy: 1.5, clips: 'walk, RUN,walk', attack: false, flip: true, replace: true, mode: 'light', texture: 512 })
  assert.deepEqual(o, { kind: 'quadruped', mode: 'light', heightM: 1.4, energy: 1.5, clips: ['Walk', 'Run'], attack: false, flip: true, replace: true, texture: 512 })
  for (const wrong of [{ kind: 'car' }, { mode: 'fast' }, { energy: 9 }, { energy: 'x' }, { height_m: -1 }, { clips: ['Fly away'] }, { texture: 5 }]) assert.throws(() => parseAnimateOptions(wrong), Error, JSON.stringify(wrong))
})

const RESULT: AnimateResult = { cls: 'prop', mode: 'full', clips: [{ name: 'Idle', seconds: 1, loop: true }], left_out: [], bones: 1, triangles_before: 1, triangles: 1, bytes_before: 1, bytes: 1, height: 1, sockets: [], attack_marks: null, notes: [], took: 0 }
interface Fake { source: string, out: string, progress: (p: AnimateProgress) => void, finish: () => Promise<void>, fail: (kind: string) => void, cancelled: boolean }

/** A queue whose Blender is a stand-in that the test controls. */
function queueWith(store: string, parallel: number, blender: string | null = 'blender'): { queue: AnimateQueue, runs: Fake[] } {
  const runs: Fake[] = []
  const queue = new AnimateQueue({ store, parallel, findBlender: async () => blender, start: (_exe, source, out, _options, progress): AnimateRun => {
    let done!: (r: AnimateResult) => void, stop!: (e: Error) => void
    const run: AnimateRun = { done: new Promise((resolve, reject) => { done = resolve; stop = reject }), cancel: () => { fake.cancelled = true; stop(new AnimateError('cancelled', 'stopped')) } }
    const fake: Fake = { source, out, progress, cancelled: false, fail: kind => stop(new AnimateError(kind, `failed: ${kind}`)), finish: async () => { await mkdir(path.dirname(out), { recursive: true }); await writeFile(out, 'glb'); done(RESULT) } }
    runs.push(fake); return run
  } })
  return { queue, runs }
}
const settle = (): Promise<void> => new Promise(resolve => setTimeout(resolve, 25))

test('queue: one after the other, names never collide, progress, cancel, history', async () => {
  const dir = await temp('queue')
  try {
    const store = path.join(dir, 'animations.json'), options = parseAnimateOptions({}), out = path.join(dir, 'out'), { queue, runs } = queueWith(store, 1)
    await mkdir(out); await writeFile(path.join(out, 'cow.glb'), 'the file of somebody else')
    const a = await queue.add(path.join(dir, 'cow.glb'), out, options), b = await queue.add(path.join(dir, 'x', 'cow.fbx'), out, options), c = await queue.add(path.join(dir, 'hen.glb'), out, options)
    assert.deepEqual([a, b, c].map(j => path.basename(j.out)), ['cow-2.glb', 'cow-3.glb', 'hen.glb'])
    await settle(); assert.equal(runs.length, 1, 'only one model at a time')
    runs[0].progress({ share: 0.5, stage: 'clip', detail: 'Walk' }); runs[0].progress({ share: 0.2, stage: 'clip', detail: 'Run' })
    assert.equal((await queue.get(a.id))?.share, 0.5, 'progress never runs backwards')
    assert.equal(await queue.cancel(c.id), true, 'a waiting job stops at once'); assert.equal((await queue.get(c.id))?.status, 'cancelled')
    await runs[0].finish(); await settle(); assert.equal((await queue.get(a.id))?.status, 'done'); assert.equal(runs.length, 2, 'the next job starts by itself')
    runs[1].fail('AlreadyAnimated'); await settle(); const failed = await queue.get(b.id); assert.equal(failed?.status, 'error'); assert.equal(failed?.error?.kind, 'AlreadyAnimated')
    assert.equal(await readFile(path.join(out, 'cow.glb'), 'utf8'), 'the file of somebody else')

    const again = queueWith(store, 1).queue, kept = await again.list()
    assert.deepEqual(kept.map(j => j.status).sort(), ['cancelled', 'done', 'error'], 'finished jobs survive a restart')
    assert.equal(await again.remove(a.id, true), true); assert.equal(existsSync(a.out), false, 'the result goes with the entry when that is asked for')
    assert.equal(await again.remove('nothing', false), false)

    const d = await queue.add(path.join(dir, 'fox.glb'), out, options); await settle(); await runs.at(-1)?.finish(); await settle(); assert.equal((await queue.list())[0]?.id, d.id)
    await rm(d.out); assert.equal((await queue.list()).some(j => j.id === d.id), false, 'a result that was deleted by hand leaves the list')
  } finally { await rm(dir, { recursive: true, force: true }) }
})

test('queue: parallel jobs, cancelling a running one, missing Blender, shutdown', async () => {
  const dir = await temp('queue2')
  try {
    const options = parseAnimateOptions({}), { queue, runs } = queueWith(path.join(dir, 'a.json'), 2)
    const jobs = []; for (const n of ['a', 'b', 'c']) jobs.push(await queue.add(path.join(dir, `${n}.glb`), dir + '/out', options))
    await settle(); assert.equal(runs.length, 2); assert.equal(await queue.cancel(jobs[0].id), true); assert.equal(runs[0].cancelled, true); await settle()
    assert.equal((await queue.get(jobs[0].id))?.status, 'cancelled'); assert.equal(runs.length, 3); assert.equal(await queue.cancel(jobs[0].id), false, 'a finished job cannot be stopped again')
    queue.dispose(); await settle(); assert.ok(runs[1].cancelled && runs[2].cancelled, 'nothing keeps running after the server'); await assert.rejects(queue.add('x.glb', dir, options), /stopping/)
    const none = queueWith(path.join(dir, 'b.json'), 1, null), job = await none.queue.add(path.join(dir, 'a.glb'), dir, options); await settle()
    assert.equal((await none.queue.get(job.id))?.error?.kind, 'no-blender'); assert.equal(none.runs.length, 0)
    const before = process.env.DSH_ANIMATE_PARALLEL; process.env.DSH_ANIMATE_PARALLEL = '3'; assert.equal(defaultParallel(), 3); process.env.DSH_ANIMATE_PARALLEL = 'many'; assert.ok(defaultParallel() <= 2)
    if (before === undefined) delete process.env.DSH_ANIMATE_PARALLEL; else process.env.DSH_ANIMATE_PARALLEL = before
  } finally { await rm(dir, { recursive: true, force: true }) }
})

test('models are described from their first bytes; old and damaged files are named', async () => {
  const dir = await temp('glb')
  try {
    const file = path.join(dir, 'm.glb'), info = async (data: Buffer): Promise<object> => { await writeFile(file, data); return readGlbInfo(file) }
    const { tris, joints, clips, problem } = await readGlbInfo((await info(glb({ asset: { version: '2.0' }, accessors: [{ count: 300 }], meshes: [{ primitives: [{ attributes: { POSITION: 0 }, indices: 0 }] }], skins: [{ joints: [1, 2, 3] }], animations: [{ name: 'Walk' }, {}] })), file))
    assert.deepEqual({ tris, joints, clips, problem }, { tris: 100, joints: 3, clips: ['Walk', 'clip 2'], problem: undefined })
    assert.equal((await info(glb({}, 1)) as { problem?: string }).problem, 'gltf-1')
    assert.equal((await info(Buffer.from('this is no model at all, just text')) as { problem?: string }).problem, 'not-glb')
    assert.equal((await info(glb({ asset: {} }).subarray(0, 26)) as { problem?: string }).problem, 'broken')
  } finally { await rm(dir, { recursive: true, force: true }) }
})

test('groups are told from English, Arabic and Chinese names', () => {
  const want: Record<string, string> = {
    'zombie-heavy.glb': 'people', 'البطل.glb': 'people', 'cow.glb': 'creatures', 'stone-golem-static.glb': 'creatures', 'CesiumMilkTruck.glb': 'vehicles', 'عربة_محطمة-2.glb': 'vehicles', 'wooden_axe_03.glb': 'gear', 'خوذة_الصدى.glb': 'gear', 'stonehouse.glb': 'buildings', 'بيت_المزرعة.glb': 'buildings',
    'WoodenChair_01.glb': 'furniture', 'عرش_الوصي.glb': 'furniture', 'treasure_chest.glb': 'boxes', 'صندوق_الغنائم.glb': 'boxes', 'appletree.glb': 'nature', 'حقل_محروث.glb': 'nature', 'food_apple_01.glb': 'food', 'golden-idol.glb': 'things', 'DispersionTest.glb': 'tests', '奶牛.glb': 'creatures', '木桶.glb': 'boxes',
  }
  for (const [name, group] of Object.entries(want)) assert.equal(groupOf(name), group, name)
  assert.ok(Object.values(want).every(g => (MODEL_GROUPS as readonly string[]).includes(g)))
})

test('every bundled model that can be opened has its moving picture, and no picture is left over', async () => {
  const folder = path.join(suite, 'assets-pack', 'models'), have = new Set((await readdir(path.join(suite, 'asset-thumbs'))).filter(f => f.endsWith('.webp'))), missing = []
  for (const name of (await readdir(folder)).filter(f => f.toLowerCase().endsWith('.glb'))) {
    const file = path.join(folder, name), thumb = shippedThumbName(name, (await stat(file)).size)
    if (!have.delete(thumb) && (await readGlbInfo(file)).problem === undefined) missing.push(name)
  }
  assert.deepEqual(missing, []); assert.deepEqual([...have], [])
})

test('Blender turns a still model into an animated GLB', { timeout: 240_000 }, async (t) => {
  const blender = await resolveBlender()
  if (blender === null) { t.skip('Blender is not installed'); return }
  const dir = await temp('animate')
  try {
    const out = path.join(dir, 'مجلد عربي', 'duck.glb'), stages: string[] = []
    const run = startAutoAnimator(blender, path.join(suite, 'assets-pack', 'models', 'Duck.glb'), out, parseAnimateOptions({ height_m: 0.4 }), p => stages.push(p.stage))
    const result = await run.done, info = await readGlbInfo(out)
    assert.equal(result.cls, 'bird'); assert.ok(Math.abs(result.height - 0.4) < 0.02, `height ${result.height}`)
    assert.ok(result.clips.some(c => c.name === 'Walk' && c.loop) && result.clips.some(c => c.name === 'Die' && !c.loop)); assert.deepEqual(info.clips.sort(), result.clips.map(c => c.name).sort()); assert.ok(info.joints > 5)
    assert.ok(stages.includes('clip') && stages.at(-1) === 'done')
    await assert.rejects(startAutoAnimator(blender, out, path.join(dir, 'again.glb'), parseAnimateOptions({}), () => {}).done, (e: unknown) => e instanceof AnimateError && e.kind === 'AlreadyAnimated')
  } finally { await rm(dir, { recursive: true, force: true }) }
})
