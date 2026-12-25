/**
 * Pages of the suite: their scripts and texts, the addresses that serve them, the JS Studio's
 * files, the preview of whole projects, and models of the arsenal that must not be inside out.
 *
 *   node --import tsx/esm --test tools-suite/src/tests/pages.test.ts
 */
import test from 'node:test'
import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { existsSync } from 'node:fs'
import { mkdtemp, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises'
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'
import { createContext, runInContext } from 'node:vm'
import { renderHubPage } from '../hub-page.ts'
import { runArsenalTool } from '../lib/arsenal-registry.ts'
import { handleGodotRoute } from '../lib/godot-routes.ts'
import { copyProject, exportScene, handleStudioRoute, importModel } from '../lib/studio-routes.ts'
import { renderPage, serveWeb } from '../lib/web-pages.ts'
import { sendJson } from '../lib/util.ts'

const web = fileURLToPath(new URL('../../web/', import.meta.url)), run = promisify(execFile), ARABIC = /[\u0600-\u06ff]/
const read = (file: string): Promise<string> => readFile(path.join(web, file), 'utf8')
const temp = (name: string): Promise<string> => mkdtemp(path.join(os.tmpdir(), `dsh-${name}-`))
const HUB = ['hub', 'hub-project', 'hub-care', 'hub-models', 'hub-arsenal', 'hub-guide', 'hub-palette']

/** Value of a constant that a page script declares as a plain object. */
function constant(source: string, start: string): Record<string, Record<string, unknown>> {
  const at = source.indexOf(start); assert.ok(at >= 0, start); let depth = 0, end = at + start.length - 1
  for (let quote = ''; end < source.length; end++) { const c = source[end]; if (quote) { if (c === '\\') end++; else if (c === quote) quote = '' } else if (/['"`]/.test(c)) quote = c; else if (c === '{') depth++; else if (c === '}' && --depth === 0) break }
  return runInContext(`(${source.slice(at + start.length - 1, end + 1)})`, createContext({}))
}

test('every page script parses', async () => {
  const files = (await readdir(web)).filter(f => f.endsWith('.js')).map(f => path.join(web, f)).concat(path.join(web, 'export', 'main.js')); assert.ok(files.length > 15)
  await Promise.all(files.map(f => run(process.execPath, ['--check', f])))
})

test('every Arabic text of the hub has English and Chinese; no row is unused or doubled', async () => {
  const box = createContext({}); runInContext(`${await read('hub-texts.js')};this.rows = HUB_TEXTS`, box)
  const rows = (box as { rows: string[][] }).rows, known = new Set(rows.map(r => r[0])), used = new Set<string>(), plain = (s: string): string => s.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"')
  assert.equal(known.size, rows.length); for (const r of rows) assert.ok(r.length === 3 && r[1] !== '' && r[2] !== '' && !ARABIC.test(r[1] + r[2]), r[0])
  for (const m of (await read('hub.html')).replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g, '').matchAll(/>([^<]+)<|(?:title|placeholder)="([^"]+)"/g)) { const text = plain((m[1] ?? m[2]).trim()); if (ARABIC.test(text)) used.add(text) }
  for (const name of HUB.filter(n => n !== 'hub-guide')) {
    let source = (await read(`${name}.js`)).replace(/\/\*[\s\S]*?\*\//g, ' '); const pages = source.indexOf('var PAGES = {'); if (pages >= 0) source = source.slice(0, pages) + source.slice(source.indexOf('\n};', pages))
    for (const m of source.matchAll(/'((?:[^'\\\n]|\\.)*)'/g)) if (ARABIC.test(m[1])) used.add(m[1].replace(/\\'/g, "'"))
  }
  // Names of the languages themselves, messages of the server and the content of the sample plan stay as they are.
  const exempt = [/^العربية$/, /^عنصر نموذجي /, /بأسلوب اللعبة$/, /^لعبة اختبار$/, /^أسلوب موحد للاختبار/, /^؟$/, /^[A-Z)].* \/ /]
  assert.deepEqual([...used].filter(t => !known.has(t) && !exempt.some(e => e.test(t))), []); assert.deepEqual([...known].filter(t => !used.has(t)), [])
})

test('the other pages have the same texts in all three languages, and no emoji', async () => {
  for (const [file, start] of [['animate.js', 'const TEXT = {'], ['studio.js', 'const TEXT = {'], ['godot.js', 'const TEXT = {'], ['glb-viewer.js', 'const TEXT = {'], ['chat.js', 'var TEXT = {'], ['chat-modes.js', 'window.__DSH_BUILD_MODES = {']]) {
    const text = constant(await read(file), start), keys = Object.keys(text.ar).sort(); assert.deepEqual(Object.keys(text).sort(), ['ar', 'en', 'zh'], file); assert.ok(keys.length > 5)
    for (const lang of ['en', 'zh']) { assert.deepEqual(Object.keys(text[lang]).sort(), keys, `${file} ${lang}`); assert.equal(ARABIC.test(JSON.stringify(text[lang])), false, `${file} ${lang} still has Arabic`) }
  }
  for (const file of (await readdir(web)).filter(f => /\.(?:js|css|html)$/.test(f))) assert.doesNotMatch(await read(file), /[\u{1F000}-\u{1FAFF}\u2600-\u27BF\uFE0F]/u, `${file}: icons are drawn, not taken from a font`)
})

test('buttons, badges and bars are white and black as in the harness: no purple, no blue', async () => {
  const purple = (hex: string): boolean => { const [r, g, b] = [0, 2, 4].map(i => parseInt(hex.slice(i, i + 2), 16) / 255), max = Math.max(r, g, b), min = Math.min(r, g, b), hue = (max === r ? ((g - b) / (max - min) + 6) % 6 : max === g ? (b - r) / (max - min) + 2 : (r - g) / (max - min) + 4) * 60; return max - min > 0.2 && hue > 238 && hue < 330 }
  const files = (await readdir(web)).filter(f => /\.(?:css|html)$/.test(f)).concat('chat.js', 'hub.js', 'export/index.html')
  for (const [name, text] of [...await Promise.all(files.map(async (f): Promise<[string, string]> => [f, await read(f)])), ['ui-kit.ts', await readFile(new URL('../lib/ui-kit.ts', import.meta.url), 'utf8')]]) { assert.deepEqual([...text.matchAll(/#([0-9a-f]{6})\b/gi)].map(m => m[1]).filter(purple), [], name); assert.doesNotMatch(text, /violet|purple|deepseek-(?:4|5)|#5686fe|#4176e6|#7aaaff|#4aa8ff/i, name) }
})

test('pages are complete and carry the workspace list safely', async () => {
  const html = renderHubPage([{ id: 'x', path: '/tmp/</script><b>' }]); assert.doesNotMatch(html, /\/\*(?:UI_KIT|UI_BOOT|THREE_IMPORTMAP|WORKSPACES)\*\//); assert.ok(!html.includes('</script><b>')); assert.ok(html.includes('\\u003c/script>'))
  for (const page of ['animate', 'studio', 'godot', 'glb-viewer', 'strip']) assert.doesNotMatch(await renderPage(page), /\/\*(?:UI_KIT|UI_BOOT|THREE_IMPORTMAP)\*\//, page)
  const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map(m => m[1]); assert.equal(new Set(ids).size, ids.length, 'ids are unique')
  for (const name of HUB) for (const m of (await read(`${name}.js`)).matchAll(/(?:\bq|\bon)\('#([\w-]+)'[),]/g)) assert.ok(ids.includes(m[1]), `${name}.js looks for #${m[1]}`)
})

/** A server with the routes under test and two projects. */
async function serving(projects: Array<{ id: string, path: string }>, work: (base: string) => Promise<void>): Promise<void> {
  const server = createServer((req: IncomingMessage, res: ServerResponse) => {
    void (async () => {
      const url = new URL(req.url ?? '/', 'http://127.0.0.1'), p = decodeURIComponent(url.pathname).replace(/\/+$/, '') || '/tools', deps = { workspaces: () => projects, register: async (folder: string) => { const made = { id: `new-${projects.length}`, path: folder }; projects.push(made); return made } }
      if (await handleStudioRoute(req, res, url, p, deps) || await handleGodotRoute(req, res, url, p, deps) || await serveWeb(res, p)) return
      sendJson(res, 404, { error: 'nobody answered' })
    })().catch((e: unknown) => sendJson(res, 400, { error: String(e) }))
  })
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve))
  try { await work(`http://127.0.0.1:${(server.address() as { port: number }).port}`) } finally { server.closeAllConnections(); await new Promise(resolve => server.close(resolve)) }
}

test('files of a project are served beside each other, never those outside', async () => {
  const dir = await temp('site')
  try {
    const root = path.join(dir, 'game'); await mkdir(path.join(root, 'js'), { recursive: true }); await writeFile(path.join(root, 'index.html'), '<script src="js/a.js"></script>'); await writeFile(path.join(root, 'js', 'a.js'), 'ok'); await writeFile(path.join(root, 'project.godot'), 'config_version=5\nconfig/name="Farm"\n'); await writeFile(path.join(dir, 'secret.txt'), 'secret')
    await serving([{ id: 'g', path: root }], async (base) => {
      const get = async (p: string): Promise<[number, string, string]> => { const r = await fetch(base + p, { redirect: 'manual' }); return [r.status, r.headers.get('content-type') ?? '', await r.text()] }
      assert.equal((await fetch(`${base}/tools/site/g`, { redirect: 'manual' })).headers.get('location'), '/tools/site/g/')
      assert.match((await get('/tools/site/g/'))[2], /js\/a\.js/); const [status, type, body] = await get('/tools/site/g/js/a.js'); assert.deepEqual([status, body], [200, 'ok']); assert.match(type, /javascript/)
      for (const p of ['/tools/site/g/..%2Fsecret.txt', '/tools/site/g/js/..%2F..%2Fsecret.txt', '/tools/site/other/index.html', '/tools/web/..%2Fsrc%2Fhub-server.ts', '/tools/web/none.js', '/tools/web/hub.html']) { const [code, , text] = await get(p); assert.ok(code >= 400, `${p} ${code}`); assert.doesNotMatch(text, /secret$|import /) }
      const state = await (await fetch(`${base}/tools/api/godot/status`)).json() as { projects: Array<{ godot: string | null }> }; assert.equal(state.projects[0].godot, 'Farm')
      assert.equal(((await (await fetch(`${base}/tools/api/godot/audit?ws=g`)).json()) as { ok: boolean }).ok, false, 'a project without a main scene is not fine')
    })
  } finally { await rm(dir, { recursive: true, force: true }) }
})

test('JS Studio: import, export and editing copy', async () => {
  const dir = await temp('studio')
  try {
    const root = path.join(dir, 'game'), model = path.join(dir, 'cow.glb'); await mkdir(path.join(root, 'node_modules', 'big'), { recursive: true }); await writeFile(path.join(root, 'index.html'), 'hi'); await writeFile(model, 'cow')
    assert.equal(await importModel(root, model), 'assets/3d/cow.glb'); assert.equal(await importModel(root, model), 'assets/3d/cow.glb', 'the same file is not copied twice'); await writeFile(model, 'another cow'); assert.equal(await importModel(root, model), 'assets/3d/cow-2.glb')
    const page = await exportScene(root, { objects: [{ file: 'assets/3d/cow.glb' }] }); assert.equal(page, 'studio-scene/index.html')
    const main = await readFile(path.join(root, 'studio-scene', 'main.js'), 'utf8'), at = path.join(root, 'studio-scene')
    for (const m of main.matchAll(/from '([^']+)'/g)) assert.ok(existsSync(m[1] === 'three' ? path.join(at, 'libs', 'three.module.js') : m[1].startsWith('three/addons/') ? path.join(at, 'libs', 'addons', m[1].slice(13)) : path.join(at, m[1])), `${m[1]} must be exported too`)
    await assert.rejects(exportScene(root, { objects: [{ file: '../cow.glb' }] }), /escapes|not found/); await assert.rejects(exportScene(root, { objects: [{ file: 'none.glb' }] }), /not found/); await assert.rejects(exportScene(root, 'text'), /list of objects/)
    const copy = await copyProject(root), second = await copyProject(copy); assert.equal(copy, `${root}-تحرير`); assert.equal(second, `${root}-تحرير-2`, 'a copy of a copy gets a number, not a second ending')
    assert.equal(await readFile(path.join(copy, 'index.html'), 'utf8'), 'hi'); assert.equal(existsSync(path.join(copy, 'node_modules')), false); assert.equal(existsSync(path.join(root, 'node_modules')), true)
  } finally { await rm(dir, { recursive: true, force: true }) }
})

/** Volume inside the surface of a GLB; negative when its faces look inwards. */
async function volume(file: string): Promise<number> {
  const b = await readFile(file), size = b.readUInt32LE(12), g = JSON.parse(b.toString('utf8', 20, 20 + size)), bin = b.subarray(28 + size), prim = g.meshes[0].primitives[0]
  const slice = (i: number): ArrayBuffer => { const v = g.bufferViews[g.accessors[i].bufferView]; return new Uint8Array(bin.subarray(v.byteOffset ?? 0, (v.byteOffset ?? 0) + v.byteLength)).buffer }
  const p = new Float32Array(slice(prim.attributes.POSITION)), index = new Uint32Array(slice(prim.indices)); let sum = 0
  for (let i = 0; i < index.length; i += 3) { const [a, c, d] = [0, 1, 2].map(k => p.subarray(index[i + k] * 3, index[i + k] * 3 + 3)); sum += (a[0] * (c[1] * d[2] - c[2] * d[1]) - a[1] * (c[0] * d[2] - c[2] * d[0]) + a[2] * (c[0] * d[1] - c[1] * d[0])) / 6 }
  return sum
}

test('closed models of the arsenal face outwards, with the volume they should have', async () => {
  const dir = await temp('mesh')
  try {
    const make = async (tool: string, params: object): Promise<number> => { const r = await runArsenalTool(tool, { ...params, out_glb: 'm.glb' }, { workspaceRoot: dir, blenderExe: null }); assert.equal(r.ok, true, r.error); return volume(path.join(dir, 'm.glb')) }
    const near = (a: number, b: number, what: string): void => assert.ok(Math.abs(a - b) < Math.abs(b) * 0.06, `${what}: ${a}, expected ${b}`), corner: Array<[number, number]> = [[0, 0], [4, 0], [4, 2], [2, 2], [2, 5], [0, 5]]
    near(await make('mesh_extrude_profile', { polygon: corner, height: 2 }), 28, 'L-shaped house'); near(await make('mesh_extrude_profile', { polygon: [...corner].reverse(), height: 2 }), 28, 'the same, corners the other way round')
    near(await make('mesh_loft_sweep', { points: [[0, 0, 0], [10, 0, 0]], radius: 1, radial_segments: 32 }), Math.PI * 10, 'pipe'); assert.ok(await make('mesh_cable_chain_catenary', {}) > 0, 'cable')
  } finally { await rm(dir, { recursive: true, force: true }) }
})

test('trees, rocks and houses: coloured, on the ground, facing outwards, and another one for every seed', async () => {
  const dir = await temp('nature')
  try {
    let n = 0; const make = async (tool: string, params: object) => { const file = `n${n++}.glb`, r = await runArsenalTool(tool, { ...params, out_glb: file }, { workspaceRoot: dir, blenderExe: null }); assert.equal(r.ok, true, r.error); const bytes = await readFile(path.join(dir, file)); return { bytes, json: JSON.parse(bytes.subarray(20, 20 + bytes.readUInt32LE(12)).toString()) as { accessors: Array<{ min: number[], max: number[], count: number }>, meshes: Array<{ primitives: Array<{ attributes: Record<string, number> }> }>, materials: Array<{ alphaMode?: string, pbrMetallicRoughness: { baseColorFactor: number[] } }> }, volume: await volume(path.join(dir, file)) } }
    for (const species of ['deciduous', 'conifer', 'palm', 'acacia', 'shrub', 'dead']) for (const detail of [1, 2, 3]) {
      const { json, volume: v } = await make('world_foliage_tree_gen', { species, height: 6, detail, seed: detail }), { min, max, count } = json.accessors[0], what = `${species} ${detail}`
      assert.ok(min[1] <= 0.02 && min[1] > -0.4, `${what} stands on the ground: ${min[1]}`); assert.ok(max[1] > 4.6 && max[1] < 8.2, `${what} is about as high as asked: ${max[1]}`); assert.ok(json.meshes[0].primitives[0].attributes.COLOR_0 !== undefined && json.accessors[4].count === count, `${what} has colours`); if (species !== 'palm') assert.ok(v > 0, `${what} faces outwards`)
    }
    const rock = await make('world_cliff_rock_strata', { strata: 6, width: 5, height: 4 }); assert.ok(rock.volume > 0); assert.deepEqual([rock.json.accessors[0].min[1], rock.json.accessors[0].max[1]].map(y => Math.round(y * 100) / 100), [-0.6, 4])
    for (const roof of ['flat', 'gable', 'hip']) for (const [width, depth] of [[9, 6], [6, 9]]) { const { json, volume: v } = await make('world_building_grammar', { floors: 2, width, depth, roof }); assert.ok(v > width * depth * 6, `${roof} ${width}x${depth}: ${v}`); assert.ok(json.accessors[0].max[1] > 6.4 && json.accessors[0].min[1] >= -0.81) }
    const [a, b, c] = await Promise.all([4, 4, 5].map(seed => make('world_foliage_tree_gen', { seed }))); assert.ok(a.bytes.equals(b.bytes)); assert.ok(!a.bytes.equals(c.bytes))
    const wrong = await runArsenalTool('world_foliage_tree_gen', { species: 'bamboo' }, { workspaceRoot: dir, blenderExe: null }); assert.equal(wrong.ok, false); assert.match(wrong.error ?? '', /deciduous, conifer/)
    // a colour looks in the viewer as it was asked for, and see-through things are marked as such
    const grey = (await make('mesh_extrude_profile', { color_hex: '#808080' })).json.materials[0]; assert.ok(Math.abs(grey.pbrMetallicRoughness.baseColorFactor[0] - 0.2159) < 0.001); assert.equal(grey.alphaMode, undefined)
  } finally { await rm(dir, { recursive: true, force: true }) }
})
