/**
 * The 3D viewer at /tools/glb-viewer: shows one GLB and plays its animations.
 *
 * Address: ?url=/tools/... [&clip=Walk] [&name=...] [&lang=ar|en|zh] [&theme=dark|light]
 * Embedded in another page it answers messages { type: 'glb:play', clip }, { type: 'glb:load', url, name }
 * and reports { type: 'glb:ready', clips, stats, size } or { type: 'glb:error', message }.
 */
import * as THREE from 'three'
import { clipLabel, kindLabel } from '/tools/web/clips.js'
import { disposeModel, groundSpeed, lightStudio, loadModel, makeFloor, showpiece } from '/tools/web/model-view.js'

const UI = window.UI, $ = id => document.getElementById(id), query = new URLSearchParams(location.search)
const TEXT = {
  ar: { loading: 'جارٍ تحميل المجسم…', none: 'لم يُحدَّد مجسم للعرض', fail: 'تعذر فتح المجسم', old: 'هذا الملف بصيغة glTF 1.0 القديمة ولا تدعمها العارضات الحديثة. حوّله إلى glTF 2.0.', tris: 'مثلث', bones: 'عظمة', mats: 'خامة', clips: 'حركة', m: 'م', still: 'مجسم ساكن',
    spin: 'دوران تلقائي (R)', skeleton: 'الهيكل العظمي (S)', wire: 'شبكة المضلعات (W)', grid: 'الأرضية (G)', shot: 'حفظ صورة (P)', video: 'تسجيل فيديو للحركة (V)', full: 'ملء الشاشة (F)', home: 'إعادة الكاميرا (0)', play: 'تشغيل / إيقاف (المسافة)', all: 'عرض الكل', allTip: 'يعرض كل الحركات بالتتابع', repeat: 'تكرار', speed: 'السرعة' },
  en: { loading: 'Loading model…', none: 'No model to show', fail: 'The model cannot be opened', old: 'This file uses the old glTF 1.0 format, which current viewers do not support. Convert it to glTF 2.0.', tris: 'tris', bones: 'bones', mats: 'materials', clips: 'clips', m: 'm', still: 'still model',
    spin: 'Turntable (R)', skeleton: 'Skeleton (S)', wire: 'Wireframe (W)', grid: 'Floor (G)', shot: 'Save picture (P)', video: 'Record a video of the clip (V)', full: 'Full screen (F)', home: 'Reset camera (0)', play: 'Play / pause (Space)', all: 'Show all', allTip: 'Plays every clip in turn', repeat: 'Repeat', speed: 'Speed' },
  zh: { loading: '正在加载模型…', none: '未指定模型', fail: '无法打开模型', old: '该文件为旧版 glTF 1.0 格式，现有查看器不支持。请转换为 glTF 2.0。', tris: '三角面', bones: '骨骼', mats: '材质', clips: '动画', m: '米', still: '静态模型',
    spin: '自动旋转 (R)', skeleton: '骨架 (S)', wire: '线框 (W)', grid: '地面 (G)', shot: '保存图片 (P)', video: '录制动画视频 (V)', full: '全屏 (F)', home: '重置视角 (0)', play: '播放 / 暂停（空格）', all: '全部展示', allTip: '依次播放所有动画', repeat: '循环', speed: '速度' },
}
const T = () => TEXT[UI.lang]
const tell = (type, data) => { if (window.parent !== window) window.parent.postMessage({ type, ...data }, location.origin) }

// ---------------------------------------------------------------- scene
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' })
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); $('stage').append(renderer.domElement)
const canvas = renderer.domElement, scene = new THREE.Scene(), sun = lightStudio(renderer, scene)
const camera = new THREE.PerspectiveCamera(36, 1, 0.02, 60)
const holder = new THREE.Group(), floor = makeFloor()
const shade = new THREE.Mesh(new THREE.PlaneGeometry(12, 12), new THREE.ShadowMaterial({ opacity: 0.3 }))
shade.rotation.x = -Math.PI / 2; shade.receiveShadow = true
scene.add(holder, shade, floor)

const HOME = { yaw: 0.62, pitch: 0.2, dist: 4.6 }
const goal = { ...HOME, x: 0, y: 1, z: 0 }, eye = { ...goal, dist: 7.5, yaw: HOME.yaw - 0.9 }
const state = { spin: UI.motion === 'full', playing: true, repeat: true, speed: 1, tour: false, skeleton: false, wire: false, grid: true, travel: new THREE.Vector2(), size: 1 }
let model = null, mixer = null, action = null, current = null, bones = null, restTimer = 0, tourTimer = 0, serial = 0

function resize() {
  const w = Math.max(1, $('stage').clientWidth), h = Math.max(1, $('stage').clientHeight)
  renderer.setSize(w, h, false); camera.aspect = w / h
  // the model fits into the part of the picture that the controls leave free, and is moved to its middle
  const dock = $('dock').classList.contains('on') ? Math.min($('dock').offsetHeight + 10, h * 0.45) : 0, wide = w < h ? 36 * Math.min(1.5, h / w) : 36
  camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(wide) / 2) * h / (h - dock)))
  camera.setViewOffset(w, h, 0, Math.round(dock / 2), w, h); camera.updateProjectionMatrix()
}
new ResizeObserver(resize).observe($('stage')); resize()

function paint() {
  const dark = UI.isDark, t = T()
  floor.material.uniforms.uLine.value.set(dark ? 0x8fa0c4 : 0x5b6b8f); floor.material.uniforms.uAlpha.value = dark ? 0.42 : 0.5
  shade.material.opacity = dark ? 0.42 : 0.2; renderer.toneMappingExposure = dark ? 1.05 : 1.12
  for (const [id, key] of Object.entries({ tSpin: 'spin', tBones: 'skeleton', tWire: 'wire', tGrid: 'grid', tShot: 'shot', tVideo: 'video', tFull: 'full', tHome: 'home', play: 'play' })) { $(id).title = t[key]; $(id).setAttribute('aria-label', t[key]) }
  $('tour').textContent = t.all; $('tour').title = t.allTip; $('repeat').textContent = t.repeat; $('speed').title = t.speed
  if (model) { showInfo(); showClips() }
}
UI.onChange(paint)

// ---------------------------------------------------------------- model
function showInfo() {
  const t = T(), { stats, size, made, clips } = model, n = x => x.toLocaleString('en')
  const dims = Math.max(size.x, size.y, size.z) < 1e4 ? [size.x, size.y, size.z].map(v => v >= 10 ? v.toFixed(0) : v.toFixed(2)).join(' × ') + ' ' + t.m : ''
  const parts = [model.name, made?.kind ? kindLabel(made.kind, UI.lang) : '', clips.length ? [clips.length, t.clips] : t.still, [n(stats.tris), t.tris], stats.bones ? [stats.bones, t.bones] : '', [stats.materials, t.mats], dims].filter(Boolean)
  $('info').replaceChildren(...parts.map((p, i) => {
    const s = document.createElement('span'); s.className = 'glass'; s.style.setProperty('--i', i); s.dir = 'auto'
    if (Array.isArray(p)) { const b = document.createElement('b'); b.textContent = p[0]; s.append(b, ' ' + p[1]) } else { const b = document.createElement('b'); b.textContent = p; s.append(b) }
    return s
  }))
}
function showClips() {
  $('dock').classList.toggle('on', model.clips.length > 0); $('tour').hidden = model.clips.length < 2; resize()
  $('clips').replaceChildren(...model.clips.map((c, i) => {
    const b = document.createElement('button'); b.type = 'button'; b.style.setProperty('--i', i); b.textContent = clipLabel(c.name, UI.lang); b.title = c.name + (i < 9 ? ` (${i + 1})` : '')
    b.classList.toggle('on', c === current); b.append(document.createElement('i')); b.onclick = () => { state.tour = false; $('tour').classList.remove('on'); play(c) }
    c.button = b; return b
  }))
}
function play(entry, fade = 0.28) {
  if (!entry || !mixer) return
  clearTimeout(restTimer); clearTimeout(tourTimer)
  if (entry.speed === undefined) {
    const keep = action?.time ?? 0; entry.speed = groundSpeed(model.root, mixer, entry, model.size.y * model.scale)
    if (current && current !== entry) { action = mixer.clipAction(current.clip); action.play(); action.time = keep } else action = null
  }
  const next = mixer.clipAction(entry.clip)
  next.reset(); next.setLoop(entry.once ? THREE.LoopOnce : THREE.LoopRepeat, Infinity); next.clampWhenFinished = true
  if (action && action !== next) { next.fadeIn(fade); action.fadeOut(fade) }
  next.play(); action = next; current = entry; setPlaying(true)
  for (const c of model.clips) c.button?.classList.toggle('on', c === entry)
  entry.button?.scrollIntoView({ block: 'nearest', inline: 'center', behavior: UI.motion === 'calm' ? 'auto' : 'smooth' })
  if (state.tour) tourTimer = setTimeout(() => { if (state.tour) play(model.clips[(model.clips.indexOf(entry) + 1) % model.clips.length]) }, 1000 * Math.max(2.4, entry.clip.duration * (entry.once ? 1 : Math.ceil(2.2 / entry.clip.duration)) + (entry.once ? 0.7 : 0)) / state.speed)
}
function setPlaying(on) {
  state.playing = on
  $('play').innerHTML = on ? '<svg viewBox="0 0 16 16" fill="currentColor"><rect x="3" y="2" width="3.6" height="12" rx="1.2"/><rect x="9.4" y="2" width="3.6" height="12" rx="1.2"/></svg>' : '<svg viewBox="0 0 16 16" fill="currentColor"><path d="M4 2.6v10.8a.8.8 0 0 0 1.2.7l8.6-5.4a.8.8 0 0 0 0-1.4L5.2 1.9A.8.8 0 0 0 4 2.6z"/></svg>'
}
function finished() {
  clearTimeout(restTimer)
  if (state.tour || !current) return
  const entry = current
  restTimer = setTimeout(() => {
    if (current !== entry) return
    if (state.repeat) play(entry, 0.2); else play(model.clips.find(c => /idle|hover/i.test(c.name)) ?? entry)
  }, 800)
}

/** The file name inside an address such as /tools/api/assets/file?abs=... */
function nameFrom(url) {
  const u = new URL(url, location.origin), inner = u.searchParams.get('abs') ?? u.searchParams.get('p') ?? u.searchParams.get('f') ?? u.pathname
  return inner.split(/[\\/]/).pop()
}

async function open(url, name) {
  const mine = ++serial, wait = $('wait')
  wait.className = ''; $('waitText').textContent = T().loading; $('waitBar').className = 'bar free'; $('stage').classList.remove('ready')
  try {
    if (!url || !url.startsWith('/tools/')) throw new Error(T().none)
    const loaded = await loadModel(url, renderer, (p) => { if (p !== null && mine === serial) { $('waitBar').className = 'bar'; $('waitBar').firstElementChild.style.width = `${Math.round(p * 100)}%` } })
    if (mine !== serial) { disposeModel(loaded.root); return }
    if (model) { mixer?.stopAllAction(); if (bones) { scene.remove(bones); bones.dispose(); bones = null } holder.remove(model.root); disposeModel(model.root) }
    model = { ...loaded, name: name || nameFrom(url) }
    const { size, box, root } = loaded; model.scale = 2 / Math.max(size.x, size.y, size.z, 1e-6)
    holder.scale.setScalar(model.scale); holder.position.set(-(box.min.x + box.max.x) / 2 * model.scale, -box.min.y * model.scale, -(box.min.z + box.max.z) / 2 * model.scale); holder.add(root)
    showInfo(); showClips()
    const h = size.y * model.scale, wide = Math.hypot(size.x, size.z) * model.scale
    // the line of facts above stays free; resize() already leaves room for the controls below
    const room = Math.max(0.5, 1 - ($('info').offsetHeight + 20) / Math.max(200, $('stage').clientHeight - $('dock').offsetHeight))
    Object.assign(HOME, { dist: Math.max(h * 1.6 / room, wide * 1.5, 1.2) + 0.3 + wide * 0.25 }); Object.assign(goal, HOME, { x: 0, y: h * 0.47, z: 0 }); Object.assign(eye, goal, { dist: goal.dist * 1.55, yaw: goal.yaw - (UI.motion === 'calm' ? 0 : 0.8) })
    action = null; current = null; mixer = model.clips.length ? new THREE.AnimationMixer(root) : null; mixer?.addEventListener('finished', finished)
    state.travel.set(0, 0); setWire(state.wire); setBones(state.skeleton)
    const want = query.get('clip')
    if (mixer) play(model.clips.find(c => c.name === want) ?? showpiece(model.clips), 0)
    wait.className = 'off'; $('stage').classList.add('ready')
    window.__GLB_VIEWER_READY__ = { ok: true, tris: model.stats.tris, clips: model.clips.map(c => c.name) }
    tell('glb:ready', { clips: model.clips.map(c => ({ name: c.name, once: c.once, seconds: c.clip.duration })), stats: model.stats, size: { x: size.x, y: size.y, z: size.z } })
  } catch (err) {
    if (mine !== serial) return
    const message = /version|Unsupported asset|Legacy binary/i.test(String(err?.message)) ? T().old : err?.message === T().none ? T().none : `${T().fail}: ${err?.message ?? err}`
    wait.className = 'err'; $('waitText').textContent = message; $('dock').classList.remove('on'); $('info').replaceChildren()
    window.__GLB_VIEWER_READY__ = { ok: false, error: message }; tell('glb:error', { message })
  }
}

// ---------------------------------------------------------------- tools
function setWire(on) {
  state.wire = on; $('tWire').classList.toggle('on', on)
  model?.root.traverse((o) => { for (const m of [o.material].flat().filter(Boolean)) m.wireframe = on })
}
function setBones(on) {
  state.skeleton = on; $('tBones').classList.toggle('on', on); $('tBones').hidden = !model?.stats.bones
  if (bones) { scene.remove(bones); bones.dispose(); bones = null }
  if (!on || !model?.stats.bones) return
  bones = new THREE.SkeletonHelper(model.root); bones.material.depthTest = false; bones.material.transparent = true; bones.renderOrder = 9; scene.add(bones)
}
const setSpin = (on) => { state.spin = on; $('tSpin').classList.toggle('on', on) }
const setGrid = (on) => { state.grid = on; floor.visible = on; $('tGrid').classList.toggle('on', on) }
const fileName = ext => `${(model?.name ?? 'model').replace(/\.\w+$/, '')}${current ? '-' + current.name.split(/[:|/]/).pop() : ''}.${ext}`
function save(blob, ext) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = fileName(ext); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000) }
function shot() { renderer.render(scene, camera); $('flash').classList.remove('on'); void $('flash').offsetWidth; $('flash').classList.add('on'); canvas.toBlob(b => b && save(b, 'png')) }
let recorder = null
function record() {
  if (recorder) { recorder.stop(); return }
  const type = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm', 'video/mp4'].find(t => window.MediaRecorder?.isTypeSupported(t))
  if (!type) return
  const parts = []; recorder = new MediaRecorder(canvas.captureStream(60), { mimeType: type, videoBitsPerSecond: 12e6 }); $('tVideo').classList.add('rec')
  recorder.ondataavailable = e => e.data.size && parts.push(e.data)
  recorder.onstop = () => { recorder = null; $('tVideo').classList.remove('rec'); save(new Blob(parts, { type }), type.includes('mp4') ? 'mp4' : 'webm') }
  const d = current?.clip.duration ?? 0; if (current) play(current, 0)
  recorder.start(); setTimeout(() => recorder?.stop(), 1000 * (d ? Math.max(d * Math.ceil(3 / d), 3) / state.speed : 6))
}
const actions = {
  tSpin: () => setSpin(!state.spin), tBones: () => setBones(!state.skeleton), tWire: () => setWire(!state.wire), tGrid: () => setGrid(!state.grid), tShot: shot, tVideo: record,
  tHome: () => { goal.yaw = eye.yaw + ((HOME.yaw - eye.yaw) % (2 * Math.PI)); Object.assign(goal, { pitch: HOME.pitch, dist: HOME.dist, x: 0, z: 0, y: model ? model.size.y * model.scale * 0.47 : 1 }) },
  tFull: () => { if (document.fullscreenElement) void document.exitFullscreen(); else void document.documentElement.requestFullscreen?.().catch(() => {}) },
  play: () => { if (action && !action.isRunning() && current?.once && action.time >= current.clip.duration - 0.01) play(current, 0.1); else setPlaying(!state.playing) },
  repeat: () => { state.repeat = !state.repeat; $('repeat').classList.toggle('on', state.repeat); if (state.repeat && current?.once && action?.paused) play(current) },
  tour: () => { state.tour = !state.tour; $('tour').classList.toggle('on', state.tour); if (state.tour) play(current ?? model.clips[0]); else clearTimeout(tourTimer) },
  speed: () => { const s = [1, 1.5, 2, 0.25, 0.5]; state.speed = s[(s.indexOf(state.speed) + 1) % s.length]; $('speed').textContent = `${state.speed}×` },
}
for (const [id, fn] of Object.entries(actions)) $(id).onclick = fn
if (!document.fullscreenEnabled) $('tFull').hidden = true
$('seek').oninput = () => { if (!action) return; setPlaying(false); state.tour = false; clearTimeout(restTimer); action.paused = false; action.enabled = true; action.time = Number($('seek').value) * current.clip.duration; mixer.update(0) }
addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return
  const id = { ' ': 'play', r: 'tSpin', s: 'tBones', w: 'tWire', g: 'tGrid', p: 'tShot', v: 'tVideo', f: 'tFull', 0: 'tHome' }[e.key.toLowerCase()]
  if (id) { e.preventDefault(); actions[id](); return }
  if (/^[1-9]$/.test(e.key) && model?.clips[e.key - 1]) play(model.clips[e.key - 1])
  if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && action) { e.preventDefault(); setPlaying(false); action.time = THREE.MathUtils.euclideanModulo(action.time + (e.key === 'ArrowRight' ? 1 : -1) / 30, current.clip.duration); mixer.update(0) }
})
addEventListener('message', (e) => {
  if (e.origin !== location.origin || typeof e.data !== 'object' || e.data === null) return
  if (e.data.type === 'glb:play' && model) { state.tour = false; play(model.clips.find(c => c.name === e.data.clip)) }
  if (e.data.type === 'glb:load' && typeof e.data.url === 'string') void open(e.data.url, e.data.name)
})

// ---------------------------------------------------------------- hands on the camera
const fingers = new Map()
canvas.addEventListener('pointerdown', (e) => { fingers.set(e.pointerId, { x: e.clientX, y: e.clientY }); canvas.setPointerCapture(e.pointerId); setSpin(false) })
canvas.addEventListener('pointermove', (e) => {
  const was = fingers.get(e.pointerId); if (!was) return
  const dx = e.clientX - was.x, dy = e.clientY - was.y
  if (fingers.size === 2) {
    const other = [...fingers.entries()].find(([id]) => id !== e.pointerId)[1]
    zoom(Math.hypot(was.x - other.x, was.y - other.y) / Math.max(1, Math.hypot(e.clientX - other.x, e.clientY - other.y))); pan(dx / 2, dy / 2)
  } else if (e.buttons === 2 || e.buttons === 4 || e.shiftKey) pan(dx, dy)
  else { goal.yaw -= dx * 0.0085; goal.pitch = THREE.MathUtils.clamp(goal.pitch + dy * 0.0075, -0.35, 1.45) }
  was.x = e.clientX; was.y = e.clientY
})
for (const name of ['pointerup', 'pointercancel']) canvas.addEventListener(name, e => fingers.delete(e.pointerId))
canvas.addEventListener('contextmenu', e => e.preventDefault())
canvas.addEventListener('wheel', (e) => { e.preventDefault(); zoom(Math.exp(THREE.MathUtils.clamp(e.deltaY, -240, 240) * 0.0014)) }, { passive: false })
canvas.addEventListener('dblclick', () => actions.tHome())
function zoom(k) { goal.dist = THREE.MathUtils.clamp(goal.dist * k, 0.45, 14) }
function pan(dx, dy) {
  const k = goal.dist * 0.0016
  goal.x -= Math.cos(eye.yaw) * dx * k; goal.z += Math.sin(eye.yaw) * dx * k; goal.y = THREE.MathUtils.clamp(goal.y + dy * k, -0.5, 3)
}

// ---------------------------------------------------------------- loop
let last = performance.now(), seen = true
new IntersectionObserver((list) => { seen = list.some(x => x.isIntersecting) }).observe(canvas)
function frame(now) {
  requestAnimationFrame(frame)
  const dt = Math.min(0.05, (now - last) / 1000); last = now
  if (document.hidden || !seen) return
  if (state.spin && fingers.size === 0) goal.yaw += dt * 0.32
  const k = 1 - Math.exp(-dt * 7.5)
  for (const key of ['yaw', 'pitch', 'dist', 'x', 'y', 'z']) eye[key] += (goal[key] - eye[key]) * k
  camera.position.set(eye.x + Math.sin(eye.yaw) * Math.cos(eye.pitch) * eye.dist, Math.max(0.03, eye.y + Math.sin(eye.pitch) * eye.dist), eye.z + Math.cos(eye.yaw) * Math.cos(eye.pitch) * eye.dist); camera.lookAt(eye.x, eye.y, eye.z)
  if (mixer && action) {
    if (state.playing) mixer.update(dt * state.speed)
    const p = action.time / current.clip.duration, moving = state.playing ? state.speed : 0
    $('seek').value = p; $('seek').style.setProperty('--p', `${p * 100}%`); $('time').textContent = `${action.time.toFixed(2)} / ${current.clip.duration.toFixed(2)}`
    if (current.button) current.button.lastElementChild.style.transform = `scaleX(${p})`
    state.travel.lerp(current.speed, 1 - Math.exp(-dt * 6))
    floor.material.uniforms.uShift.value.addScaledVector(state.travel, -dt * moving)
  }
  sun.target.position.y = eye.y * 0.6
  renderer.render(scene, camera)
}
setPlaying(true); setSpin(state.spin); setGrid(true); $('repeat').classList.add('on'); paint(); requestAnimationFrame(frame)
void open((query.get('url') || '').trim(), query.get('name') || '')
