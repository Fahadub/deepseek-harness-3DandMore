#!/usr/bin/env node
/**
 * Makes the two-minute film with a running harness. The steps and what they need are described in ABOUT.md.
 *
 *   node tools-suite/film/make.cjs <all|actors|land|scene|record|draw|encode|music> --server <address with token> --project <folder>
 */
const { execFileSync, spawn } = require('node:child_process'), fs = require('node:fs'), path = require('node:path'), { chromium } = require('playwright')

const args = process.argv.slice(2), step = args[0] ?? 'all', option = (name, other) => { const i = args.indexOf(`--${name}`); return i > 0 ? args[i + 1] : other }
const server = new URL(option('server', 'http://127.0.0.1:13060/')), BASE = server.origin, project = path.resolve(option('project', '.')), pages = path.join(project, 'film'), WIDTH = Number(option('width', 1920)), FPS = Number(option('fps', 30)), LENGTH = 120
const pictures = path.resolve(option('pictures', path.join(project, `pictures-${WIDTH}-${FPS}`))), media = path.resolve(__dirname, '../../docs/media'), wait = ms => new Promise(r => setTimeout(r, ms)), DRAW = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']

/** Asks the harness; throws with its own message when it refuses. */
async function ask(address, body) {
  const r = await fetch(BASE + address, body ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) } : {}), j = await r.json()
  if (!r.ok || j.ok === false) throw new Error(`${address}: ${j.error ?? r.status}`); return j
}
/** Id of the project; the film's pages are copied into it. */
async function open() {
  fs.mkdirSync(project, { recursive: true }); const mine = list => list.find(w => path.resolve(w.path) === project), found = mine((await ask('/tools/api/workspaces')).workspaces) ?? mine((await ask('/tools/api/workspaces/add', { path: project })).workspaces)
  if (!found) throw new Error(`the harness does not open ${project}`)
  fs.mkdirSync(path.join(pages, 'ui'), { recursive: true }); fs.cpSync(path.join(__dirname, 'page'), pages, { recursive: true }); return found.id
}
async function browser(size, more = {}) { const b = await chromium.launch({ args: DRAW }), c = await b.newContext({ viewport: size, colorScheme: 'dark', ...more }); c.setDefaultTimeout(60000); return { b, c } }

// ---------------------------------------------------------------- the cast
const ACTORS = [['عدو_حارس_البلور', 2], ['البطل', 1.78], ['cow', 1.4], ['zombie-heavy', 1.95], ['zombie-thin', 1.75], ['chicken', 0.45], ['stone-golem-static', 2.7], ['BarramundiFish', 0.5], ['monkey', 0.95], ['عدو_سفاح_الرمال', 1.9], ['الوصي_المدرع', 2.1], ['sheep', 0.85], ['Duck', 0.5], ['field', 1.35, 'humanoid'], ['ليون_raw', 1.78], ['مدرّب_الصدى', 1.8]]
async function actors(ws) {
  const { glbs } = await ask('/tools/api/assets/gallery'), waiting = new Set()
  for (const [name, height, kind] of ACTORS) {
    if (fs.existsSync(path.join(project, 'assets/3d/animated', `${name}.glb`))) continue
    const model = glbs.find(g => g.name.normalize('NFC') === `${name}.glb`.normalize('NFC')), { jobs } = await ask('/tools/api/animate/start', { ws, sources: [{ abs: model.abs }], options: { height_m: height, energy: 1.15, ...(kind ? { kind } : {}) } }); waiting.add(jobs[0].id)
  }
  while (waiting.size > 0) {
    await wait(3000)
    for (const job of (await ask('/tools/api/animate/jobs')).jobs) if (waiting.has(job.id) && !['queued', 'running'].includes(job.status)) { waiting.delete(job.id); console.log(job.name, job.status, job.error?.message ?? '') }
  }
}

// ---------------------------------------------------------------- the landscape
async function land(ws) {
  const run = (tool, params) => ask('/tools/api/arsenal/run', { ws, tool, params }).then(r => console.log(r.summary)), d = 'film/land', house = (n, params) => run('world_building_grammar', { ...params, seed: n, out_glb: `${d}/h${n}.glb` })
  await Promise.all([
    run('terrain_heightmap_gen', { mode: 'ridged', size: 512, octaves: 7, scale: 3.1, seed: 21, out_png: `${d}/a.png` }), run('world_scatter_poisson', { area_size: 60, min_distance: 0.62, max_points: 2000, seed: 9, out_json: `${d}/scatter.json` }),
    run('world_foliage_tree_gen', { species: 'conifer', detail: 1, seed: 2, out_glb: `${d}/conifer.glb` }), run('world_foliage_tree_gen', { species: 'deciduous', detail: 1, seed: 4, out_glb: `${d}/tree.glb` }),
    house(1, { floors: 1, width: 8, depth: 6, color_hex: '#efe6d2', roof_hex: '#b4553a' }), house(2, { floors: 2, width: 7, depth: 9, color_hex: '#d9b48a', roof_hex: '#8d4634' }), house(3, { floors: 2, width: 9, depth: 7, color_hex: '#b7c9bd', roof_hex: '#55687a' }), house(4, { floors: 3, width: 8, depth: 7, color_hex: '#e8d9c0', roof_hex: '#a04a35' }),
  ])
  await run('terrain_hydraulic_erode', { input_png: `${d}/a.png`, size: 512, droplets: 24000, erode_rate: 0.22, seed: 3, out_png: `${d}/eroded.png` })
}

// ---------------------------------------------------------------- the farm of the JS Studio
async function scene(ws) {
  const { b, c } = await browser({ width: 640, height: 360 }), p = await c.newPage(); await p.goto(`${BASE}/tools/site/${ws}/film/index.html?w=320`); await p.waitForFunction(() => window.__FILM_READY__)
  const farm = await p.evaluate(async ({ ws }) => {
    const THREE = await import('three'), { loadModel } = await import('/tools/web/model-view.js'), { scaleToReal } = await import('/tools/web/sizes.js'), r = new THREE.WebGLRenderer(), { glbs } = await (await fetch('/tools/api/assets/gallery')).json()
    const post = async (u, x) => (await fetch(u, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(x) })).json(), mine = n => `assets/3d/animated/${n}.glb`, list = [
      ['', 'house1', -4.2, -4.6, 28], ['', 'house2', 6.4, -6.6, -24], ['', 'silo', -8.8, -7, 15], ['', 'appletree', 2.4, -5.4, 10], ['', 'well', 3.4, -0.8, -28], ['', 'market', 9, -1.6, -50], ['', 'wheelbarrow', -1, -2.4, 50], ['', 'lantern', -1.8, -0.6, -35, 2.7], ['', 'lantern', 5.6, -2.2, 30, 2.7],
      [mine('field'), 'boy', 0.7, 9.4, 180, 1.35, 'hero', 'Idle'], [mine('sheep'), 'sheep', 3.4, 4.6, -40, 0.95, 'wander', 'Walk'], [mine('cow'), 'cow', -4.6, 0.9, 40, 1.5, 'wander', 'Walk'], [mine('chicken'), 'chicken', -1.2, 4.2, 60, 0.5, 'wander', 'Walk'],
      ...[[-11.5, -3, 5.6], [-13, -9, 6.4], [0.5, -13, 6], [11.5, -12, 5.6], [15, -1, 6.2], [-15, 3, 5.4], [-1.5, -17, 6.6], [18, -8, 6]].map(([x, z, h], i) => ['film/land/tree.glb', 'tree', x, z, i * 47, h]), ...[[-6, -13, 6.6], [4, -15, 7.4], [14.5, -7, 6.2], [-9.5, -15, 7], [8.5, -16, 6.8], [-16, -5, 6.6]].map(([x, z, h], i) => ['film/land/conifer.glb', 'conifer', x, z, i * 61, h])]
    const objects = [], known = new Map()
    for (const [from, label, x, z, turn, height, role = 'still', clip = null] of list) {
      const g = from ? null : glbs.find(a => a.name === `${label}.glb`), file = g ? (await post('/tools/api/studio/import', { ws, abs: g.abs })).file : from; if (!known.has(file)) known.set(file, loadModel(`/tools/preview?ws=${ws}&p=${encodeURIComponent(file)}`, r))
      const m = await known.get(file), k = height ? height / m.size.y : scaleToReal(label, g?.group, m.size); objects.push({ id: objects.length + 1, label, file, position: [x, -m.box.min.y * k, z], rotation: [0, turn, 0], rotationY: turn, scale: [k, k, k], clip: clip ? m.clips.find(c => c.name.endsWith(clip))?.name : null, role, solid: role === 'still', hidden: false })
    }
    return { studio: 'three-human', version: 2, light: { time: 10, ground: 'grass', clouds: 0.55 }, objects }
  }, { ws }); await b.close()
  await ask(`/tools/api/files/write?ws=${encodeURIComponent(ws)}`, { p: '.dsh-tools/studio/scene.json', content: JSON.stringify(farm, null, 2) }); console.log(`farm with ${farm.objects.length} things`)
}

// ---------------------------------------------------------------- recordings of the pages
const POINTER = `(() => { const c = document.createElement('div'); c.id = '__cur'; c.style.cssText = 'position:fixed;left:0;top:0;z-index:2147483647;pointer-events:none;width:0;height:0'; c.innerHTML = '<i style="position:absolute;left:-26px;top:-26px;width:52px;height:52px;border-radius:50%;border:3px solid #7fb0ff;box-sizing:border-box;opacity:0"></i><svg width="30" height="34" viewBox="0 0 15 17" style="position:absolute;left:-2px;top:-2px;filter:drop-shadow(0 2px 4px #000a)"><path d="M1 1 L1 13.2 L4.3 10.2 L6.5 15.4 L8.9 14.4 L6.7 9.3 L11.2 9.1 Z" fill="#fff" stroke="#111" stroke-width="1.1" stroke-linejoin="round"/></svg>'; document.documentElement.append(c) })()`
/** Moves the CSS animations of a page on by some milliseconds. */
const advance = (ms) => { for (const a of document.getAnimations()) { if (a.playState === 'finished' || a.playState === 'idle') continue; if (a.__v === undefined) { a.__v = window.__vt ? 0 : Number(a.currentTime ?? 0); a.pause() } a.__v += ms; const end = Number(a.effect?.getComputedTiming().endTime ?? Infinity); try { if (a.__v >= end) a.finish(); else a.currentTime = a.__v } catch { a.cancel() } } window.__vt = true }
/** Films a page. Its time only moves when a picture is taken, so every movement is smooth however slowly this computer draws. */
async function film(name, prepare, act) {
  const dir = path.join(pages, 'ui', name); fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true })
  const { b, c } = await browser({ width: 1280, height: 720 }, { deviceScaleFactor: 1.5 }); await c.clock.install(); const p = await c.newPage(); let n = 0, x = 920, y = 620, ring = 9
  const pass = async (ms) => { await c.clock.fastForward(Math.round(ms)); await Promise.all(p.frames().map(f => f.evaluate(advance, ms).catch(() => 0))) }
  const frame = async (ms = 100 / 3) => { await pass(ms); await p.evaluate(([x, y, r]) => { const c = document.getElementById('__cur'); if (!c) return; c.style.transform = `translate(${x}px,${y}px)`; const i = c.firstElementChild; i.style.opacity = r < 9 ? 1 - r / 9 : 0; i.style.transform = `scale(${0.35 + r * 0.12})`; c.lastElementChild.style.transform = r < 3 ? 'scale(.86)' : '' }, [x, y, ring]); ring++; await p.screenshot({ path: path.join(dir, `${String(n++).padStart(4, '0')}.jpg`), type: 'jpeg', quality: 90, caret: 'initial' }) }
  const hold = async (many, ms) => { for (let i = 0; i < many; i++) await frame(ms) }
  const to = async (where, many = 12) => { let tx, ty; if (typeof where === 'string') { const r = await p.locator(where).first().boundingBox(); if (!r) throw new Error(`nothing at ${where}`); tx = r.x + r.width / 2; ty = r.y + r.height / 2 } else [tx, ty] = where; const sx = x, sy = y; for (let i = 1; i <= many; i++) { const q = i / many, e = q < 0.5 ? 4 * q * q * q : 1 - Math.pow(-2 * q + 2, 3) / 2; x = sx + (tx - sx) * e; y = sy + (ty - sy) * e - Math.sin(q * Math.PI) * 14; await p.mouse.move(x, y); await frame() } }
  const click = async (many = 3) => { ring = 0; await p.mouse.down(); await frame(); await p.mouse.up(); await hold(many - 1) }, type = async (text, each = 2) => { for (const ch of text) { await p.keyboard.type(ch); await hold(typeof each === 'function' ? each(ch) : each) } }
  const until = async (fn) => { const end = Date.now() + 90000; while (Date.now() < end) { if (await p.evaluate(fn)) return; await pass(60); await wait(25) } throw new Error('waited too long') }
  await prepare(p); await p.evaluate(POINTER); await c.clock.pauseAt(await p.evaluate(() => Date.now()) + 45000); await pass(40)
  await act({ p, pass, frame, hold, to, click, type, until }); fs.writeFileSync(path.join(dir, 'info.json'), JSON.stringify({ count: n })); await b.close(); console.log(`${name}: ${n} pictures`)
}
/** The folder of this computer is nobody's business: its path is not filmed. */
const noPath = p => p.evaluate(() => { for (const e of document.querySelectorAll('body *')) if (e.children.length === 0 && /^(?:\/|[A-Z]:\\)\S+$/.test(e.textContent.trim())) e.style.visibility = 'hidden' })
const english = p => p.addInitScript(() => { if (window.top === window) localStorage.setItem('toolsLang', 'en') })
const RECORD = {
  chat: () => film('chat', async (p) => {
    if (!server.searchParams.has('token')) throw new Error('--server needs the address with its token'); await p.goto(server.href); const box = '[role=textbox][contenteditable]'; await p.waitForSelector(box); await p.waitForTimeout(1500)
    // the notices of a first start are closed; nothing is sent, the click on the send button stays inside the page
    for (let i = 0; i < 4 && await p.evaluate(() => { const m = document.querySelector('[class*="_mask_"]'), all = m ? [...m.parentElement.querySelectorAll('button')] : [], t = all.find(x => /^Close$/.test(x.getAttribute('aria-label') ?? '')) ?? all.find(x => x.innerText.trim() === 'Continue'); t?.click(); return !!t }); i++) await p.waitForTimeout(500)
    await p.evaluate(() => { document.addEventListener('click', (e) => { const b = e.target.closest?.('button'); if (b && /^send/i.test(b.getAttribute('aria-label') ?? '')) { e.stopImmediatePropagation(); e.preventDefault() } }, true) })
  }, async (k) => { let i = 0; await k.hold(4); await k.to('[role=textbox][contenteditable]', 14); await k.click(4); await k.type('Build me a world and bring it to life', ch => ch === ' ' || i++ % 4 === 0 ? 3 : 2); await k.hold(6); await k.to('button[aria-label^="Send" i]', 14); await k.click(12) }),
  hub: () => film('hub', async (p) => { await english(p); await p.goto(`${BASE}/tools?lang=en#overview`); await p.waitForSelector('.quick button'); await p.waitForTimeout(1500); await noPath(p) }, async (k) => {
    await k.hold(2); await k.to('#quick button:nth-child(3)', 8); await k.hold(2); await k.p.keyboard.press('Control+k'); await k.hold(4); await k.type('tree', 3); await k.hold(9); await k.p.keyboard.press('Escape'); await k.hold(2); await k.to('#themeBtn', 9); await k.click(14); for (const lang of ['ar', 'zh']) { await k.p.selectOption('#langSel', lang); await k.hold(15) }
  }),
  arsenal: () => film('arsenal', async (p) => { await english(p); await p.goto(`${BASE}/tools?lang=en#arsenal`); await p.waitForSelector('.tcard'); await p.waitForTimeout(900); await noPath(p) }, async (k) => {
    const shown = () => document.querySelector('#modalBody iframe')?.contentWindow?.__GLB_VIEWER_READY__ !== undefined, start = (tool, values) => k.p.evaluate(([tool, values]) => { if (tool) openTool(catalog.tools.find(t => t.id === tool)); else { for (const [n, v] of Object.entries(values)) document.querySelector(`#modalBody [data-name=${n}]`).value = v; document.querySelector('#modalBody .foot .ui-btn.accent').click() } }, [tool, values])
    await k.hold(2); await k.to('#arsenalQ', 9); await k.click(2); await k.type('building', 1); await k.hold(2); await k.to('.tcard:has(code:text-is("world_building_grammar"))', 9); await k.click(9); await k.to('#modalBody .foot .ui-btn.accent', 9); await k.click(4); await k.until(shown); await k.hold(26)
    await k.p.keyboard.press('Escape'); await k.hold(3); await start('world_foliage_tree_gen'); await k.hold(3); await start(null, { species: 'conifer', detail: '3' }); await k.hold(3); await k.until(shown); await k.hold(24)
    await k.p.keyboard.press('Escape'); await k.hold(3); await start('terrain_hydraulic_erode'); await k.hold(2); await start(null, {}); await k.until(() => [...document.querySelectorAll('#modalBody .out img')].some(i => i.complete && i.naturalWidth > 0)); await k.hold(14)
  }),
  studio: ws => film('studio', async (p) => { await p.goto(`${BASE}/tools/studio?lang=en&ws=${ws}`); await p.waitForFunction(() => window.__STUDIO_READY__); await p.waitForTimeout(700) }, async (k) => {
    const c = await k.p.locator('#c').boundingBox(), s = await k.p.locator('#time').boundingBox(), at = v => [s.x + 8 + (s.width - 16) * v / 24, s.y + s.height / 2]; await k.p.mouse.move(c.x + c.width / 2, c.y + c.height * 0.62); for (let i = 0; i < 9; i++) { await k.p.mouse.wheel(0, -160); await k.pass(17) }
    await k.hold(2); await k.to(at(10), 9); await k.p.mouse.down(); for (let i = 1; i <= 26; i++) await k.to(at(10 + 7.75 * i / 26), 1); await k.p.mouse.up(); await k.hold(2); await k.to('#play', 10); await k.click(4); for (const key of ['ShiftLeft', 'ArrowUp']) await k.p.keyboard.down(key); await k.hold(66)
  }),
  animate: ws => film('animate', async (p) => {
    await p.goto(`${BASE}/tools/animate?lang=en&ws=${ws}`); await p.waitForSelector('.model'); await p.waitForTimeout(900)
    await p.evaluate(() => { document.querySelector('#clearDone')?.click(); const card = [...document.querySelectorAll('.model')].find(m => m.textContent.includes('stone-golem-static')); let box = card.parentElement; while (box && box.scrollHeight <= box.clientHeight + 2) box = box.parentElement; box.scrollTop += card.getBoundingClientRect().top - box.getBoundingClientRect().top - 150 }); await p.waitForTimeout(900)
  }, async (k) => {
    const view = () => document.querySelector('#frame').contentWindow?.__GLB_VIEWER_READY__?.ok === true; await k.hold(2); await k.to('.model:has-text("stone-golem-static")', 11); await k.click(4); await k.until(view); await k.hold(12); await k.to('#go', 10); await k.p.evaluate(() => { document.querySelector('#frame').contentWindow.__GLB_VIEWER_READY__ = null }); await k.click(4)
    // the real work takes about half a minute; it is shown in a second
    for (let i = 0; i < 34; i++) { await wait(850); await k.pass(400); await k.frame(100) } await k.until(() => !document.querySelector('.job.running, .job.queued')); await k.hold(3); await k.until(view); await k.hold(12)
    const viewer = k.p.frames().find(f => /glb-viewer/.test(f.url())); for (const [clip, many] of [['Walk', 15], ['Attack', 24]]) { const c = viewer.locator(`#clips button:has-text("${clip}")`).first(); await c.scrollIntoViewIfNeeded(); const r = await c.boundingBox(); await k.to([r.x + r.width / 2, r.y + r.height / 2], 7); await k.click(2); await k.hold(many) }
  }),
}
async function record(ws) { for (const name of option('page') ? [option('page')] : Object.keys(RECORD)) await RECORD[name](ws) }

// ---------------------------------------------------------------- the pictures and the video
async function draw(ws) {
  const from = Number(option('from', 0)), to = Number(option('to', LENGTH)), file = i => path.join(pictures, `${String(i).padStart(5, '0')}.jpg`); fs.mkdirSync(pictures, { recursive: true })
  if (!args.includes('--one')) {
    const cuts = [0, 27.6, 47.9, 60, 71.4, 81, 92.4, 106.9, LENGTH].filter(t => t > from && t < to), parts = [from, ...cuts].map((t, i) => [t, cuts[i] ?? to]); let failed = false
    await Promise.all([0, 1, 2].map(async () => { for (let part; (part = parts.shift());) await new Promise((done) => { spawn(process.execPath, [__filename, 'draw', '--one', '--server', server.href, '--project', project, '--pictures', pictures, '--width', String(WIDTH), '--fps', String(FPS), '--from', String(part[0]), '--to', String(part[1])], { stdio: 'inherit' }).on('exit', (code) => { failed ||= code !== 0; done() }) }) }))
    if (failed) throw new Error('some pictures are missing; run this step again'); return
  }
  const todo = []; for (let i = Math.round(from * FPS); i < Math.round(to * FPS); i++) if (!fs.existsSync(file(i))) todo.push(i)
  if (todo.length === 0) return; const { b, c } = await browser({ width: 640, height: 360 }); c.setDefaultTimeout(240000); const p = await c.newPage(); await p.goto(`${BASE}/tools/site/${ws}/film/index.html?w=${WIDTH}`); await p.waitForFunction(() => window.__FILM_READY__); const began = Date.now()
  for (const i of todo) { const picture = await p.evaluate(async ([t, q]) => { await window.film.draw(t); return window.film.jpeg(q) }, [i / FPS, WIDTH > 1000 ? 0.95 : 0.85]); fs.writeFileSync(`${file(i)}.part`, Buffer.from(picture, 'base64')); fs.renameSync(`${file(i)}.part`, file(i)) }
  console.log(`${from} to ${to} s: ${todo.length} pictures, ${((Date.now() - began) / todo.length / 1000).toFixed(2)} s each`); await b.close()
}
/** Parts of the film, in seconds, that the picture on the front page repeats. */
const MOMENTS = [[9, 11.4], [23.4, 25.4], [32.3, 33.5], [49, 52.4], [57.7, 59.2], [88.6, 90.6], [110.6, 112.6]]
function encode() {
  fs.mkdirSync(media, { recursive: true }); const have = fs.readdirSync(pictures).filter(f => f.endsWith('.jpg')).length; if (have !== LENGTH * FPS) throw new Error(`${have} of ${LENGTH * FPS} pictures are drawn`)
  // two passes keep the size: GitHub advises less than 50 MB for a file
  const rate = Math.round(Number(option('megabytes', 45)) * 8000 / LENGTH), log = path.join(pictures, 'passes'), film = path.join(media, 'film.mp4')
  for (const pass of [1, 2]) execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(FPS), '-i', path.join(pictures, '%05d.jpg'), '-an', '-c:v', 'libx264', '-preset', 'slow', '-b:v', `${rate}k`, '-maxrate', '9000k', '-bufsize', '18000k', '-pass', String(pass), '-passlogfile', log, '-profile:v', 'high', '-pix_fmt', 'yuv420p', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-vf', 'hqdn3d=0.7:0.7:2.5:2.5,scale=in_range=pc:in_color_matrix=bt601:out_range=tv:out_color_matrix=bt709', '-g', String(FPS * 2), '-movflags', '+faststart', ...(pass === 1 ? ['-f', 'null', '-'] : [film])], { stdio: 'inherit' })
  // the front page shows a few moments in a loop
  const loop = path.join(pictures, 'loop'); fs.rmSync(loop, { recursive: true, force: true }); fs.mkdirSync(loop); let n = 0
  for (const [a, b] of MOMENTS) for (let t = a; t < b; t += 1 / 12) fs.linkSync(path.join(pictures, `${String(Math.round(t * FPS)).padStart(5, '0')}.jpg`), path.join(loop, `${String(n++).padStart(5, '0')}.jpg`))
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', '12', '-i', path.join(loop, '%05d.jpg'), '-vf', 'scale=800:-2:flags=lanczos', '-c:v', 'libwebp_anim', '-quality', option('quality', '68'), '-compression_level', '6', '-loop', '0', path.join(media, 'film.webp')], { stdio: 'inherit' })
  for (const f of ['film.mp4', 'film.webp']) console.log(f, `${(fs.statSync(path.join(media, f)).size / 1e6).toFixed(1)} MB`)
}

// ---------------------------------------------------------------- the music
/**
 * Pieces of the track and the second of the film at which each one starts. The track runs at 150 beats a minute, so a bar
 * lasts 1.6 s, as long as one creature is seen. One bar is played twice and two quiet bars are left out; its loud parts then
 * begin with the creatures (27.6 s), the rising mountains (50.0), the farm by day (75.6) and the temple (101.2), and its last
 * beat falls on the closing sign (114.0).
 */
const PIECES = [{ from: 0, to: 16.135, at: 0.265 }, { from: 14.535, to: 46.535, at: 16.4 }, { from: 49.735, to: 121, at: 48.4 }], BLEND = 0.03
/** Puts a track (--music file) under the finished pictures; the pictures are copied, not encoded again. */
function music() {
  const track = option('music'), film = path.join(media, 'film.mp4'), made = path.join(media, 'film.new.mp4'); if (!track) throw new Error('--music needs the sound file')
  // Neighbours overlap for a moment just before the beat, where a change is not heard.
  const cut = PIECES.map(({ from, to, at }, i) => { const start = i > 0 ? from - BLEND : from; return `[1:a]atrim=${start}:${to},asetpts=PTS-STARTPTS,aresample=48000${i > 0 ? `,afade=t=in:d=${BLEND}:curve=qsin` : ''}${i < PIECES.length - 1 ? `,afade=t=out:st=${(to - start - BLEND).toFixed(3)}:d=${BLEND}:curve=qsin` : ''},adelay=${Math.round((i > 0 ? at - BLEND : at) * 1000)}:all=1[p${i}]` })
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', film, '-i', path.resolve(track), '-filter_complex', `${cut.join(';')};${PIECES.map((_, i) => `[p${i}]`).join('')}amix=inputs=${PIECES.length}:normalize=0:duration=longest,volume=${option('gain', '-2.9')}dB,apad=whole_dur=${LENGTH},atrim=0:${LENGTH},afade=t=out:st=${LENGTH - 1.2}:d=1.2[a]`, '-map', '0:v', '-map', '[a]', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', made], { stdio: 'inherit' })
  fs.renameSync(made, film); console.log(`film.mp4 with music: ${(fs.statSync(film).size / 1e6).toFixed(1)} MB`)
}

void (async () => {
  const steps = { actors, land, scene, record, draw, encode, music }, order = step === 'all' ? Object.keys(steps).filter(s => s !== 'music' || option('music')) : [step]; if (order.some(s => !steps[s])) throw new Error(`unknown step ${step}; choose all, ${Object.keys(steps).join(', ')}`)
  const ws = order.every(s => s === 'music') ? '' : await open(); for (const s of order) { if (!args.includes('--one')) console.log(`--- ${s}`); await steps[s](ws) }
})().catch((e) => { console.error(e.message.split('\n')[0]); process.exit(1) })
