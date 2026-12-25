/**
 * JS Studio at /tools/studio: arrange models of a project by hand, set their size in metres,
 * light and clips, walk through the scene, and take the result away as code or as a page.
 *
 * The scene is kept in .dsh-tools/studio/scene.json of the project. Address: ?ws=<project id>.
 */
import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { TransformControls } from 'three/addons/controls/TransformControls.js'
import { clone as cloneRigged } from 'three/addons/utils/SkeletonUtils.js'
import { clipLabel, GROUP_ORDER, groupLabel } from '/tools/web/clips.js'
import { lighten } from '/tools/web/lighten.js'
import { boundsOf, loadModel, makeFloor } from '/tools/web/model-view.js'
import { Actor, createPlayer, createWanderer } from '/tools/web/play.js'
import { scaleToReal } from '/tools/web/sizes.js'
import { createStage, GROUNDS } from '/tools/web/stage.js'
import { showThumb } from '/tools/web/thumbs.js'

const UI = window.UI, $ = id => document.getElementById(id), query = new URLSearchParams(location.search)
const TEXT = {
  ar: {
    title: 'استوديو JS', project: 'المشروع', clone: 'نسخة تحرير', cloneTip: 'ينسخ المشروع إلى مجلد جديد وتعمل على النسخة، والأصل لا يُلمس', undo: 'تراجع (Ctrl Z)', redo: 'إعادة (Ctrl Y)', move: 'تحريك (W)', turn: 'تدوير (E)', size: 'تغيير الحجم (R)', snap: 'محاذاة للشبكة (G)', drop: 'أنزله على السطح', focus: 'قرّب الكاميرا منه (F)', dup: 'تكرار (Ctrl D)', del: 'حذف (Delete)',
    save: 'حفظ', saveTip: 'يحفظ المشهد داخل المشروع (Ctrl S)', export: 'تصدير', exportTip: 'يصنع صفحة لعبة كاملة داخل المشروع تعمل وحدها', play: 'العب المشهد', stop: 'رجوع للتحرير', tabModels: 'المجسمات', tabScene: 'المشهد', tabProps: 'الخصائص', fromProject: 'المشروع', fromLibrary: 'المكتبة', search: 'ابحث…', all: 'الكل',
    dragHint: 'اسحب مجسمًا إلى المشهد، أو اضغط عليه لإضافته.', helloTitle: 'مشهدك فارغ', helloText: 'اسحب مجسمات من القائمة إلى هنا، ثم اضغط «العب المشهد» لتتجول فيه.', kWalk: 'مشي', kRun: 'ركض', kJump: 'قفز', kActs: 'حركات',
    props: 'الخصائص', name: 'الاسم', angle: 'الاتجاه', dims: 'الأبعاد بالمتر', wide: 'عرض', high: 'ارتفاع', deep: 'عمق', keep: 'حافظ على التناسب', clip: 'الحركة', none: 'بلا', role: 'الدور عند اللعب', roleStill: 'ثابت', roleWander: 'يتجول', roleHero: 'أنت', animate: 'حرّك هذا المجسم في استوديو الحركة', solid: 'جسم صلب يمنع المرور',
    light: 'وقت اليوم', clouds: 'السحب', things: 'عناصر المشهد', code: 'الكود', copyCode: 'نسخ الكود', dlCode: 'تنزيل scene.js', copied: 'نُسخ الكود', noModels: 'لا مجسمات في هذا المشروع بعد. أضف من المكتبة.', noMatch: 'لا نتائج', saved: 'حُفظ المشهد', failed: 'لم يتم ذلك: {e}', noHero: 'أضف شخصية متحركة أولًا، ثم اختر لها الدور «أنت»', exported: 'أُنشئت الصفحة في {p}', cloned: 'أنت الآن على نسخة التحرير: {p}', cannot: 'تعذر فتح {n}', hide: 'إخفاء أو إظهار',
    facts: '{n} عنصر · {t} مثلث', grass: 'عشب', sand: 'رمل', stone: 'حجر', snow: 'ثلج', dark: 'داكن', askTitle: 'تغييرات غير محفوظة', askText: 'هل تحفظ المشهد قبل فتح مشروع آخر؟', askYes: 'حفظ', askNo: 'ترك التغييرات', noProject: 'لا مشروع مفتوح',
  },
  en: {
    title: 'JS Studio', project: 'Project', clone: 'Editing copy', cloneTip: 'Copies the project to a new folder and works there; the original is not touched', undo: 'Undo (Ctrl Z)', redo: 'Redo (Ctrl Y)', move: 'Move (W)', turn: 'Turn (E)', size: 'Resize (R)', snap: 'Snap to the grid (G)', drop: 'Set it down', focus: 'Look at it (F)', dup: 'Duplicate (Ctrl D)', del: 'Delete (Delete)',
    save: 'Save', saveTip: 'Keeps the scene in the project (Ctrl S)', export: 'Export', exportTip: 'Makes a complete game page in the project that works by itself', play: 'Play the scene', stop: 'Back to editing', tabModels: 'Models', tabScene: 'Scene', tabProps: 'Properties', fromProject: 'Project', fromLibrary: 'Library', search: 'Search…', all: 'All',
    dragHint: 'Drag a model into the scene, or click it to add it.', helloTitle: 'Your scene is empty', helloText: 'Drag models from the list to this place, then press “Play the scene” and walk through it.', kWalk: 'walk', kRun: 'run', kJump: 'jump', kActs: 'moves',
    props: 'Properties', name: 'Name', angle: 'Facing', dims: 'Size in metres', wide: 'Width', high: 'Height', deep: 'Depth', keep: 'Keep proportions', clip: 'Clip', none: 'none', role: 'Role when playing', roleStill: 'Still', roleWander: 'Wanders', roleHero: 'You', animate: 'Animate this model in the Animation Studio', solid: 'Solid: nobody walks through it',
    light: 'Time of day', clouds: 'Clouds', things: 'In the scene', code: 'Code', copyCode: 'Copy code', dlCode: 'Get scene.js', copied: 'Code copied', noModels: 'No models in this project yet. Add some from the library.', noMatch: 'No results', saved: 'Scene saved', failed: 'That did not work: {e}', noHero: 'Add an animated character first and give it the role “You”', exported: 'The page was made in {p}', cloned: 'You now work on the editing copy: {p}', cannot: '{n} cannot be opened', hide: 'Hide or show',
    facts: '{n} things · {t} tris', grass: 'Grass', sand: 'Sand', stone: 'Stone', snow: 'Snow', dark: 'Dark', askTitle: 'Changes not saved', askText: 'Save the scene before another project opens?', askYes: 'Save', askNo: 'Leave changes', noProject: 'No project open',
  },
  zh: {
    title: 'JS 工作室', project: '项目', clone: '编辑副本', cloneTip: '将项目复制到新文件夹并在副本上工作，原项目不受影响', undo: '撤销 (Ctrl Z)', redo: '重做 (Ctrl Y)', move: '移动 (W)', turn: '旋转 (E)', size: '缩放 (R)', snap: '网格吸附 (G)', drop: '放到地面', focus: '聚焦 (F)', dup: '复制 (Ctrl D)', del: '删除 (Delete)',
    save: '保存', saveTip: '将场景保存到项目中 (Ctrl S)', export: '导出', exportTip: '在项目中生成可独立运行的完整游戏页面', play: '试玩场景', stop: '返回编辑', tabModels: '模型', tabScene: '场景', tabProps: '属性', fromProject: '项目', fromLibrary: '模型库', search: '搜索…', all: '全部',
    dragHint: '将模型拖入场景，或点击添加。', helloTitle: '场景还是空的', helloText: '从列表中把模型拖到这里，然后点击“试玩场景”在其中走动。', kWalk: '行走', kRun: '奔跑', kJump: '跳跃', kActs: '动作',
    props: '属性', name: '名称', angle: '朝向', dims: '尺寸（米）', wide: '宽', high: '高', deep: '深', keep: '保持比例', clip: '动画', none: '无', role: '试玩时的角色', roleStill: '静止', roleWander: '闲逛', roleHero: '你', animate: '在动画工作室中为此模型制作动画', solid: '实体：不可穿过',
    light: '时间', clouds: '云量', things: '场景中的物体', code: '代码', copyCode: '复制代码', dlCode: '下载 scene.js', copied: '代码已复制', noModels: '该项目还没有模型，请从模型库添加。', noMatch: '没有结果', saved: '场景已保存', failed: '操作未完成：{e}', noHero: '请先添加一个有动画的角色，并将其角色设为“你”', exported: '页面已生成于 {p}', cloned: '现在正在编辑副本：{p}', cannot: '无法打开 {n}', hide: '隐藏或显示',
    facts: '{n} 个物体 · {t} 三角面', grass: '草地', sand: '沙地', stone: '石地', snow: '雪地', dark: '深色', askTitle: '有未保存的更改', askText: '打开其他项目前要保存场景吗？', askYes: '保存', askNo: '放弃更改', noProject: '没有打开的项目',
  },
}
const T = (key, vars) => (TEXT[UI.lang][key] ?? key).replace(/\{(\w)\}/g, (m, k) => vars?.[k] ?? m)
const icon = name => `<svg class="ic"><use href="#s-${name}"/></svg>`
function mine(message) { const p = String(message).split(' / '), last = p.at(-1); return p.length < 2 || !/[\u0600-\u06ff]/.test(last) ? String(message) : UI.lang === 'ar' ? last : p.slice(0, -1).join(' / ') }
async function api(path, body) {
  const r = await fetch(path, body === undefined ? {} : { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }), data = await r.json().catch(() => ({}))
  if (!r.ok) throw new Error(mine(data.error ?? r.status))
  return data
}
let toastTimer = 0
function toast(text, bad = false) { const t = $('toast'); clearTimeout(toastTimer); t.textContent = text; t.className = bad ? 'on bad' : 'on'; toastTimer = setTimeout(() => { t.className = '' }, bad ? 6000 : 3200) }
const oops = err => toast(T('failed', { e: err.message }), true)
const short = n => `\u2066${n >= 1e6 ? `${(n / 1e6).toFixed(1)}M` : n >= 1e3 ? `${Math.round(n / 1e3)}k` : n}\u2069`
const keep = (key, value) => { try { if (value === undefined) return localStorage.getItem(key); localStorage.setItem(key, value) } catch { /* storage is blocked: the choice lasts for this visit */ } return null }

// ---------------------------------------------------------------- stage
const canvas = $('c'), renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }), scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(50, 1, 0.05, 900)
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); camera.position.set(7, 5, 9)
const stage = createStage(renderer, scene), orbit = new OrbitControls(camera, canvas), tc = new TransformControls(camera, canvas), grid = makeFloor(80, 1, 34), outline = new THREE.BoxHelper(new THREE.Object3D(), 0xffffff)
orbit.enableDamping = true; orbit.dampingFactor = 0.12; orbit.maxPolarAngle = Math.PI * 0.495; orbit.target.set(0, 0.8, 0); orbit.maxDistance = 160
grid.material.uniforms.uLine.value.set(0xffffff); grid.material.uniforms.uAlpha.value = 0.42; grid.position.y = 0.012; outline.visible = false; outline.material.depthTest = false; outline.material.transparent = true; outline.material.opacity = 0.85; tc.setSize(0.85)
scene.add(grid, outline, tc)
new ResizeObserver(() => { const w = Math.max(1, $('stage').clientWidth), h = Math.max(1, $('stage').clientHeight); renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix() }).observe($('stage'))

// ---------------------------------------------------------------- scene data
let ws = '', objects = [], selected = null, nextId = 1, saved = '', history = [], at = -1, playing = null, serial = 0
const files = new Map(), source = file => `/tools/preview?ws=${encodeURIComponent(ws)}&p=${encodeURIComponent(file)}`
/** A model is read once; every copy in the scene shares its geometry and pictures. */
function model(file) { if (!files.has(file)) files.set(file, loadModel(source(file), renderer).then(async (m) => { m.stats.tris = await lighten(m.root); return m }).catch((e) => { files.delete(file); throw e })); return files.get(file) }
const r3 = v => +v.toFixed(3), deg = v => +THREE.MathUtils.radToDeg(v).toFixed(1)
function data() {
  return {
    studio: 'three-human', version: 2, light: { ...stage.options },
    objects: objects.map(o => ({ id: o.id, label: o.label, file: o.file, position: o.root.position.toArray().map(r3), rotation: [o.root.rotation.x, o.root.rotation.y, o.root.rotation.z].map(deg), rotationY: Math.round(deg(o.root.rotation.y)), scale: o.root.scale.toArray().map(r3), clip: o.clip, role: o.role, solid: o.solid, hidden: o.hidden })),
  }
}
const text = () => JSON.stringify(data())
/** Notes a finished change, so that it can be undone. */
function commit() { const now = text(); if (now === history[at]) return; history = [...history.slice(Math.max(0, at - 80), at + 1), now]; at = history.length - 1; changed() }
function changed() { $('dirty').hidden = history[at] === saved; $('undo').disabled = at <= 0; $('redo').disabled = at >= history.length - 1; drawThings(); drawCode() }
async function step(by) { if (playing || history[at + by] === undefined) return; at += by; await restore(JSON.parse(history[at])); changed() }

function place(o, x) {
  o.label = x.label ?? o.label; o.root.position.fromArray(x.position); const [rx, ry, rz] = (x.rotation ?? [0, x.rotationY ?? 0, 0]).map(THREE.MathUtils.degToRad); o.root.rotation.set(rx, ry, rz); o.root.scale.fromArray(x.scale ?? [1, 1, 1])
  o.role = x.role ?? 'still'; o.solid = x.solid ?? o.solid; o.hidden = x.hidden === true; o.root.visible = !o.hidden; setClip(o, x.clip ?? null)
}
async function create(file, x = {}) {
  const m = await model(file), root = cloneRigged(m.root)
  root.traverse((n) => { if (n.isMesh) { n.castShadow = true; n.receiveShadow = true; if (n.isSkinnedMesh) n.frustumCulled = false } })
  const o = { id: x.id ?? nextId, file, label: x.label ?? file.split('/').pop().replace(/\.\w+$/, ''), root, model: m, clip: null, role: 'still', solid: m.clips.length === 0 && m.size.y > 0.25, hidden: false, actor: null, tris: m.stats.tris }
  nextId = Math.max(nextId, Number(o.id) || 0) + 1; root.userData.studio = o; return o
}
function drop(o) { o.actor?.stop(); scene.remove(o.root); if (selected === o) select(null) }
/** Brings the scene to a noted state; what is already there is only moved. */
async function restore(x) {
  const mine_ = ++serial, keepId = selected?.id, next = []
  stage.set({ clouds: 0.45, ...x.light }); $('time').value = stage.options.time; $('clouds').value = stage.options.clouds
  for (const [i, item] of (x.objects ?? []).entries()) {
    const id = item.id ?? i + 1; let o = objects.find(a => a.id === id && a.file === item.file)
    if (!o) { try { o = await create(item.file, { ...item, id }) } catch { toast(T('cannot', { n: item.file }), true); continue } if (mine_ !== serial) return }
    place(o, item); next.push(o)
  }
  for (const o of objects) if (!next.includes(o)) drop(o)
  for (const o of next) if (o.root.parent !== scene) scene.add(o.root)
  objects = next; select(objects.find(o => o.id === keepId) ?? null); drawLight()
}
function setClip(o, name) {
  const found = o.model.clips.find(c => c.name === name); o.clip = found ? name : null
  if (!found) { if (o.actor) { o.actor.stop(); o.actor = null; o.root.traverse((n) => { if (n.isSkinnedMesh) n.skeleton.pose() }) } return }
  o.actor ??= new Actor(o.root, o.model.clips.map(c => c.clip)); o.actor.play(name.split(/[:|/]/).pop().toLowerCase(), 0.2)
}
const boxOf = o => boundsOf(o.root)
/** Lowest height at which a model stands: on the ground or on what lies under it. */
function rest(o) {
  const b = boxOf(o), c = b.getCenter(new THREE.Vector3()); let top = 0
  for (const other of objects) { if (other === o || other.hidden) continue; const k = boxOf(other); if (c.x > k.min.x && c.x < k.max.x && c.z > k.min.z && c.z < k.max.z && k.max.y <= b.min.y + 0.05) top = Math.max(top, k.max.y) }
  o.root.position.y += top - b.min.y
}
async function add(file, point = null, kind = undefined) {
  $('hello').hidden = true
  const o = await create(file); o.root.scale.multiplyScalar(scaleToReal(file.split('/').pop(), kind, o.model.size))
  const first = o.model.clips.find(c => /(^|[:|_\s])idle/i.test(c.name)) ?? o.model.clips[0]
  if (first && !first.once) setClip(o, first.name)
  scene.add(o.root); const b = boxOf(o), c = b.getCenter(new THREE.Vector3()), spot = point ?? freeSpot(b); o.root.position.x += spot.x - c.x; o.root.position.z += spot.z - c.z; o.root.position.y -= b.min.y
  if (first && o.model.clips.some(x => /walk|run/i.test(x.name)) && !objects.some(x => x.role === 'hero')) o.role = 'hero'; else if (o.model.clips.some(x => /walk|run|trot|slither/i.test(x.name))) o.role = 'wander'
  objects.push(o); if (objects.length === 1) lookAt(o); if (UI.motion === 'full') pop(o); select(o); commit(); return o
}
/** A place beside what is there already, near the middle of the view. */
function freeSpot(b) {
  const w = Math.max(b.max.x - b.min.x, b.max.z - b.min.z, 0.6), taken = objects.map(boxOf), p = new THREE.Vector3()
  for (let i = 0; i < 90; i++) { const a = i * 2.4, r = i * 0.32 * w * 0.5; p.set(orbit.target.x + Math.cos(a) * r, 0, orbit.target.z + Math.sin(a) * r); if (!taken.some(k => p.x + w / 2 > k.min.x && p.x - w / 2 < k.max.x && p.z + w / 2 > k.min.z && p.z - w / 2 < k.max.z)) return p }
  return p
}
/** A new thing springs into place. */
function pop(o) { const s = o.root.scale.clone(), t0 = performance.now(); (function grow(now) { const k = Math.min(1, (now - t0) / 380), e = 1 + 2.2 * Math.pow(k - 1, 3) + 1.2 * Math.pow(k - 1, 2); o.root.scale.copy(s).multiplyScalar(Math.max(0.01, e)); if (k < 1) requestAnimationFrame(grow); else { o.root.scale.copy(s); fillProps() } })(t0) }

// ---------------------------------------------------------------- choose and change
function select(o) {
  selected = o; outline.visible = !!o; if (o && !playing) tc.attach(o.root); else tc.detach(); fillProps(); drawThings()
  if (o) outline.setFromObject(o.root)
}
const FIELDS = ['px', 'py', 'pz', 'dx', 'dy', 'dz']
function fillProps() {
  $('props').classList.toggle('off', !selected); $('alive').hidden = !selected?.model.clips.length; $('animate').hidden = !selected || selected.model.clips.length > 0; for (const id of ['drop', 'focus', 'dup', 'del']) $(id).disabled = !selected
  if (!selected) { for (const id of [...FIELDS, 'pName']) $(id).value = ''; $('ryText').textContent = ''; return }
  const o = selected, p = o.root.position, s = boxOf(o).getSize(new THREE.Vector3()); $('pName').value = o.label;
  [p.x, p.y, p.z, s.x, s.y, s.z].forEach((v, i) => { if (document.activeElement !== $(FIELDS[i])) $(FIELDS[i]).value = v.toFixed(2) }); $('ry').value = Math.round(deg(o.root.rotation.y)); $('ryText').textContent = `${Math.round(deg(o.root.rotation.y))}°`; $('solid').checked = o.solid
  $('clips').replaceChildren(...[null, ...o.model.clips].map((c) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = c ? clipLabel(c.name, UI.lang) : T('none'); b.classList.toggle('on', (c?.name ?? null) === o.clip); b.onclick = () => { setClip(o, c?.name ?? null); fillProps(); commit() }; return b }))
  for (const b of $('role').children) b.classList.toggle('on', b.dataset.role === o.role)
  const card = lists.project?.find(m => m.rel === o.file); $('animate').href = card ? `/tools#animate?abs=${encodeURIComponent(card.abs)}` : '/tools#animate'
}
for (const b of $('role').children) b.onclick = () => { if (!selected) return; if (b.dataset.role === 'hero') for (const o of objects) if (o.role === 'hero') o.role = 'wander'; selected.role = b.dataset.role; fillProps(); commit() }
$('pName').onchange = () => { if (selected) { selected.label = $('pName').value.trim() || selected.label; commit() } }
for (const [i, id] of ['px', 'py', 'pz'].entries()) $(id).onchange = () => { if (selected && Number.isFinite($(id).valueAsNumber)) { selected.root.position.setComponent(i, $(id).valueAsNumber); fillProps(); commit() } }
for (const [i, id] of ['dx', 'dy', 'dz'].entries()) $(id).onchange = () => {
  const want = $(id).valueAsNumber; if (!selected || !(want > 0)) { fillProps(); return }
  const now = boxOf(selected).getSize(new THREE.Vector3()).getComponent(i), k = want / Math.max(now, 1e-6); if ($('keep').checked) selected.root.scale.multiplyScalar(k); else selected.root.scale.setComponent(i, selected.root.scale.getComponent(i) * k); fillProps(); commit()
}
$('ry').oninput = () => { if (selected) { selected.root.rotation.y = THREE.MathUtils.degToRad(Number($('ry').value)); $('ryText').textContent = `${$('ry').value}°` } }; $('ry').onchange = commit
$('solid').onchange = () => { if (selected) { selected.solid = $('solid').checked; commit() } }

let start = new THREE.Vector3()
tc.addEventListener('mouseDown', () => { start = tc.object.scale.clone() })
tc.addEventListener('dragging-changed', (e) => { orbit.enabled = !e.value; if (!e.value) commit() })
tc.addEventListener('objectChange', () => {
  if (tc.mode === 'scale' && $('keep').checked && tc.axis && tc.axis.length < 3) { const i = 'XYZ'.indexOf(tc.axis[0]), k = tc.object.scale.getComponent(i) / start.getComponent(i); tc.object.scale.copy(start).multiplyScalar(Math.max(0.01, k)) }
  fillProps()
})
function setMode(mode) { tc.setMode(mode); for (const b of $('modes').children) b.classList.toggle('on', b.dataset.mode === mode) }
for (const b of $('modes').children) b.onclick = () => setMode(b.dataset.mode)
let snapping = false
function setSnap(on) { snapping = on; tc.setTranslationSnap(on ? 0.5 : null); tc.setRotationSnap(on ? Math.PI / 12 : null); tc.setScaleSnap(on ? 0.1 : null); $('snap').classList.toggle('on', on) }
async function duplicate() { if (!selected) return; const from = selected, x = data().objects.find(o => o.id === from.id), o = await create(from.file, { label: from.label }), w = boxOf(from).getSize(new THREE.Vector3()).x; place(o, { ...x, role: from.role === 'hero' ? 'wander' : from.role }); o.root.position.x += Math.max(0.6, w * 1.15); scene.add(o.root); objects.push(o); select(o); commit() }
function remove() { if (!selected) return; const o = selected; drop(o); objects = objects.filter(x => x !== o); commit() }
let flight = null
function lookAt(o) { const b = boxOf(o), c = b.getCenter(new THREE.Vector3()), s = b.getSize(new THREE.Vector3()).length(); const dir = camera.position.clone().sub(orbit.target).normalize(); flight = { t: 0, a: camera.position.clone(), b: c.clone().addScaledVector(dir, Math.max(1.6, s * 1.5)), c: orbit.target.clone(), d: c } }
Object.assign($('undo'), { onclick: () => void step(-1) }); $('redo').onclick = () => void step(1); $('snap').onclick = () => setSnap(!snapping); $('drop').onclick = () => { if (selected) { rest(selected); fillProps(); commit() } }; $('focus').onclick = () => selected && lookAt(selected); $('dup').onclick = () => void duplicate(); $('del').onclick = remove

// the pointer chooses what it clicks, not what it drags over
const ray = new THREE.Raycaster(), pointer = new THREE.Vector2(); let downAt = null
function aim(e) { const r = canvas.getBoundingClientRect(); pointer.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1); ray.setFromCamera(pointer, camera) }
function pick() {
  const hits = objects.filter(o => !o.hidden).map((o) => { const b = boxOf(o), p = ray.ray.intersectBox(b, new THREE.Vector3()); return p && { o, far: p.distanceTo(camera.position), big: b.getSize(new THREE.Vector3()).length() } }).filter(Boolean)
  for (const h of hits) if (h.o.tris < 90000) { const m = ray.intersectObject(h.o.root, true)[0]; h.real = m?.distance }
  const sure = hits.filter(h => h.real !== undefined).sort((a, b) => a.real - b.real), rough = hits.filter(h => h.o.tris >= 90000).sort((a, b) => a.big - b.big)
  return (sure[0] && (!rough[0] || sure[0].real < rough[0].far) ? sure[0] : rough[0] ?? sure[0])?.o ?? null
}
canvas.addEventListener('pointerdown', (e) => { downAt = tc.axis === null && e.button === 0 ? [e.clientX, e.clientY] : null })
canvas.addEventListener('pointerup', (e) => { if (playing || !downAt || Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]) > 4) return; aim(e); select(pick()) })
canvas.addEventListener('dblclick', () => { if (!playing && selected) lookAt(selected) })

// ---------------------------------------------------------------- models to choose from
const lists = { project: null, library: null }; let from = 'project', group = 'all', dragged = null
async function loadList(which) {
  try { lists[which] = which === 'project' ? (await api(`/tools/api/animate/models?ws=${encodeURIComponent(ws)}`)).models.filter(m => /\.(glb|gltf)$/i.test(m.rel) && !m.problem).map(m => ({ ...m, file: source(m.rel) })) : (await api('/tools/api/assets/gallery')).glbs.filter(m => !m.problem && !m.hidden) } catch (e) { lists[which] = []; oops(e) }
  if (which === from) drawModels()
}
function drawModels() {
  const all = lists[from], words = $('q').value.toLowerCase().split(/\s+/).filter(Boolean), groups = GROUP_ORDER.filter(g => (all ?? []).some(m => m.group === g)); if (group !== 'all' && !groups.includes(group)) group = 'all'
  $('group').replaceChildren(...['all', ...groups].map(g => new Option(g === 'all' ? T('all') : groupLabel(g, UI.lang), g))); $('group').value = group
  if (all === null) { $('models').replaceChildren(...Array.from({ length: 6 }, () => Object.assign(document.createElement('div'), { className: 'ui-skel', style: 'height:112px' }))); return }
  const rank = m => (m.group === 'tests' ? 900 : 0) + GROUP_ORDER.indexOf(m.group) * 2 + (m.clips.length ? 0 : 1), shown = all.filter(m => (group === 'all' || m.group === group) && words.every(w => m.rel.toLowerCase().includes(w))).sort((a, b) => rank(a) - rank(b))
  $('models').replaceChildren(...shown.map((m, i) => {
    const d = document.createElement('div'); d.className = 'model'; d.draggable = true; d.tabIndex = 0; d.title = m.rel; d.style.setProperty('--i', i); d.innerHTML = `<div class="thumb">${icon('cube')}</div><b><bdi></bdi></b>${m.clips.length ? `<em>${m.clips.length}</em>` : ''}`; d.querySelector('bdi').textContent = m.name.replace(/\.\w+$/, '')
    d.onclick = () => void bring(m, d); d.onkeydown = (e) => { if (e.key === 'Enter') void bring(m, d) }; d.ondragstart = (e) => { dragged = [m, d]; e.dataTransfer.effectAllowed = 'copy'; e.dataTransfer.setData('text/plain', m.name); e.dataTransfer.setDragImage(d.firstChild, 50, 60) }; d.ondragend = () => { dragged = null }; showThumb(d.firstChild, m); return d
  }), ...(shown.length ? [] : [Object.assign(document.createElement('div'), { className: 'none', textContent: T(all.length ? 'noMatch' : 'noModels') })]))
}
/** Puts a model into the scene; one of the library is copied into the project first. */
async function bring(m, card, point) {
  if (!ws) { toast(T('noProject'), true); return }
  card?.classList.add('busy')
  try { const file = from === 'project' ? m.rel : (await api('/tools/api/studio/import', { ws, abs: m.abs })).file; await add(file, point, m.group); if (from === 'library') lists.project = null; if (matchMedia('(max-width: 900px)').matches) tab('stage') } catch (e) { oops(e) }
  card?.classList.remove('busy')
}
for (const b of $('from').children) b.onclick = () => { from = b.dataset.from; for (const x of $('from').children) x.classList.toggle('on', x === b); drawModels(); if (lists[from] === null) void loadList(from) }
$('q').oninput = drawModels; $('group').onchange = () => { group = $('group').value; drawModels() }
$('stage').ondragover = (e) => { if (dragged) { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; $('stage').classList.add('over') } }; $('stage').ondragleave = () => $('stage').classList.remove('over')
$('stage').ondrop = (e) => { $('stage').classList.remove('over'); if (!dragged) return; e.preventDefault(); aim(e); const p = ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), new THREE.Vector3()); if (snapping && p) p.set(Math.round(p.x * 2) / 2, 0, Math.round(p.z * 2) / 2); void bring(dragged[0], dragged[1], p && p.length() < 150 ? p : null); dragged = null }

// ---------------------------------------------------------------- lists on the right
function drawThings() {
  $('hello').hidden = objects.length > 0; $('count').textContent = objects.length || ''; $('facts').textContent = objects.length ? T('facts', { n: objects.length, t: short(objects.reduce((s, o) => s + o.tris, 0)) }) : ''; $('play').disabled = objects.length === 0; $('export').disabled = objects.length === 0
  $('objs').replaceChildren(...objects.map((o) => { const d = document.createElement('div'); d.className = `obj${o === selected ? ' on' : ''}${o.hidden ? ' off' : ''}`; d.innerHTML = `${o.role === 'hero' ? '<svg class="ic star"><use href="#s-star"/></svg>' : icon(o.clip ? 'play' : 'cube')}<span dir="auto"></span><button type="button">${icon('eye')}</button>`; d.children[1].textContent = o.label; d.lastChild.title = T('hide'); d.onclick = () => select(o); d.ondblclick = () => lookAt(o); d.lastChild.onclick = (e) => { e.stopPropagation(); o.hidden = !o.hidden; o.root.visible = !o.hidden; commit() }; return d }))
}
function drawLight() { const t = Number($('time').value); $('timeText').textContent = `${String(Math.floor(t) % 24).padStart(2, '0')}:${String(Math.round(t % 1 * 60)).padStart(2, '0')}`; $('grounds').replaceChildren(...Object.entries(GROUNDS).map(([k, [a, b]]) => { const x = document.createElement('button'); x.type = 'button'; x.title = T(k); x.setAttribute('aria-label', T(k)); x.className = stage.options.ground === k ? 'on' : ''; x.style.background = `linear-gradient(135deg, #${a.toString(16).padStart(6, '0')}, #${b.toString(16).padStart(6, '0')})`; x.onclick = () => { stage.set({ ground: k }); drawLight(); commit() }; return x })) }
$('time').oninput = () => { stage.set({ time: Number($('time').value) }); drawLight() }; $('time').onchange = commit; $('clouds').oninput = () => stage.set({ clouds: Number($('clouds').value) }); $('clouds').onchange = commit
/** A module that rebuilds the scene in a project of its own. */
function code() {
  const d = data(), rows = d.objects.filter(o => !o.hidden).map(o => `  { name: ${JSON.stringify(o.label)}, file: ${JSON.stringify(o.file)}, position: [${o.position.join(', ')}], rotation: [${o.rotation.join(', ')}], scale: [${o.scale.join(', ')}]${o.clip ? `, clip: ${JSON.stringify(o.clip)}` : ''} },`)
  return `// Scene from the JS Studio: metres and degrees, +Y is up. Call buildScene once and update(dt) in every frame.
import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { clone } from 'three/addons/utils/SkeletonUtils.js'

export const placed = [
${rows.join('\n')}
]

export async function buildScene(scene, base = './') {
  const loader = new GLTFLoader(), files = new Map(), mixers = []
  for (const p of placed) {
    if (!files.has(p.file)) files.set(p.file, loader.loadAsync(base + p.file))
    const gltf = await files.get(p.file), model = clone(gltf.scene)
    model.name = p.name
    model.position.set(...p.position)
    model.rotation.set(...p.rotation.map(THREE.MathUtils.degToRad))
    model.scale.set(...p.scale)
    model.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = true })
    scene.add(model)
    const clip = p.clip && THREE.AnimationClip.findByName(gltf.animations, p.clip)
    if (clip) { const mixer = new THREE.AnimationMixer(model); mixer.clipAction(clip).play(); mixers.push(mixer) }
  }
  return { update: dt => mixers.forEach(m => m.update(dt)) }
}
`
}
function drawCode() { if ($('code').closest('details').open) $('code').textContent = code() }
$('code').closest('details').ontoggle = drawCode; $('copyCode').onclick = async () => { await navigator.clipboard.writeText(code()); toast(T('copied')) }
$('dlCode').onclick = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([code()], { type: 'text/javascript' })); a.download = 'scene.js'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000) }

// ---------------------------------------------------------------- play
function startPlay() {
  const canWalk = o => !o.hidden && o.model.clips.some(c => /walk|run|trot|slither|swim|hover/i.test(c.name)), hero = objects.find(o => o.role === 'hero' && canWalk(o)) ?? (selected && canWalk(selected) ? selected : objects.find(canWalk)); if (!hero) { toast(T('noHero'), true); return }
  const before = text(), height = o => Math.max(0.05, boxOf(o).getSize(new THREE.Vector3()).y), chosen = selected?.id; select(null); for (const o of objects) { if (o === hero || o.role === 'wander') { o.actor?.stop(); o.actor = null } }
  const boxes = objects.filter(o => o !== hero && o.role !== 'wander' && o.solid && !o.hidden).map(boxOf), clips = o => o.model.clips.map(c => c.clip)
  hero.root.rotation.set(0, hero.root.rotation.y, 0); playing = { before, chosen, camera: camera.position.clone(), target: orbit.target.clone(), hero, player: createPlayer({ camera, dom: canvas, root: hero.root, clips: clips(hero), height: height(hero), boxes }), others: objects.filter(o => o !== hero && o.role === 'wander' && !o.hidden && o.model.clips.length).map((o, i) => createWanderer({ root: o.root, clips: clips(o), height: height(o), boxes, reach: Math.max(2.5, height(o) * 4), seed: i + 1 })) }
  orbit.enabled = false; grid.visible = false; document.body.classList.add('playing'); canvas.tabIndex = 0; canvas.focus()
}
async function stopPlay() {
  const p = playing; if (!p) return; playing = null; p.player.dispose(); for (const o of p.others) o.dispose(); for (const o of objects) { o.actor?.stop(); o.actor = null }
  document.body.classList.remove('playing'); orbit.enabled = true; grid.visible = true; camera.position.copy(p.camera); orbit.target.copy(p.target); await restore(JSON.parse(p.before)); select(objects.find(o => o.id === p.chosen) ?? null)
}
$('play').onclick = startPlay; $('stop').onclick = () => void stopPlay()

// ---------------------------------------------------------------- project
async function save() { if (!ws) return false; try { const now = text(); await api(`/tools/api/files/write?ws=${encodeURIComponent(ws)}`, { p: '.dsh-tools/studio/scene.json', content: JSON.stringify({ ...JSON.parse(now), savedAt: new Date().toISOString() }, null, 2) }); saved = now; changed(); toast(T('saved')); return true } catch (e) { oops(e); return false } }
$('save').onclick = () => void save()
$('export').onclick = async () => { $('export').classList.add('busy'); try { const r = await api('/tools/api/studio/export', { ws, scene: data() }); toast(T('exported', { p: `\u2066${r.page}\u2069` })); window.open(r.url, '_blank') } catch (e) { oops(e) } $('export').classList.remove('busy') }
$('clone').onclick = async () => { $('clone').classList.add('busy'); try { if (at > 0 && history[at] !== saved) await save(); const r = await api('/tools/api/studio/clone', { ws }); await openProject(r.ws); toast(T('cloned', { p: `\u2066${r.path}\u2069` })) } catch (e) { oops(e) } $('clone').classList.remove('busy') }
function askSave() { return new Promise((resolve) => { $('ask').hidden = false; const end = (v) => { $('ask').hidden = true; resolve(v) }; $('askYes').onclick = () => end(true); $('askNo').onclick = () => end(false); $('askYes').focus() }) }
async function openProject(id) {
  const { workspaces } = await api('/tools/api/workspaces'), found = workspaces.find(w => w.id === id || w.path === id) ?? workspaces[0]
  $('ws').replaceChildren(...workspaces.map((w) => { const o = new Option(w.title || w.path.split(/[\\/]/).pop(), w.id); o.title = w.path; return o }), ...(workspaces.length ? [] : [new Option(T('noProject'), '')])); ws = found?.id ?? ''; $('ws').value = ws; keep('toolsStudioWs', ws); files.clear(); lists.project = null
  const { scene: kept } = ws ? await api(`/tools/api/studio/scene?ws=${encodeURIComponent(ws)}`) : { scene: null }; await restore(kept ?? { objects: [], light: { time: 15, ground: 'grass' } }); saved = text(); history = [saved]; at = 0; changed(); drawModels(); await loadList('project')
  if (lists.project.length === 0 && from === 'project') $('from').children[1].click(); if (objects.length) { const all = objects.reduce((b, o) => b.union(boxOf(o)), new THREE.Box3()), c = all.getCenter(new THREE.Vector3()), s = all.getSize(new THREE.Vector3()).length(); orbit.target.copy(c); camera.position.set(c.x + s * 0.55, c.y + s * 0.38, c.z + s * 0.75) }
}
$('ws').onchange = async () => { const id = $('ws').value; if (history[at] !== saved && await askSave()) await save(); openProject(id).catch(oops) }
addEventListener('beforeunload', (e) => { if (history[at] !== undefined && history[at] !== saved) e.preventDefault() })

addEventListener('keydown', (e) => {
  if (e.key === 'Escape') { if (playing) void stopPlay(); else select(null); return }
  if (playing || /INPUT|SELECT|TEXTAREA/.test(document.activeElement?.tagName ?? '') && document.activeElement.type !== 'range') return
  const cmd = e.ctrlKey || e.metaKey, run = cmd ? { KeyZ: () => void step(e.shiftKey ? 1 : -1), KeyY: () => void step(1), KeyD: () => void duplicate(), KeyS: () => void save() }[e.code] : { KeyW: () => setMode('translate'), KeyE: () => setMode('rotate'), KeyR: () => setMode('scale'), KeyG: () => setSnap(!snapping), KeyF: () => selected && lookAt(selected), KeyP: startPlay, Delete: remove, Backspace: remove }[e.code]
  if (run) { e.preventDefault(); run(); return }
  const move = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.code]; if (move && selected && !cmd) { e.preventDefault(); const k = snapping ? 0.5 : 0.1; selected.root.position.x += move[0] * k; selected.root.position.z += move[1] * k; fillProps(); commit() }
})
function tab(name) { document.querySelector('main').dataset.tab = name; for (const b of $('tabs').children) b.classList.toggle('on', b.dataset.tab === name) }
for (const b of $('tabs').children) b.onclick = () => tab(b.dataset.tab)

function words() {
  document.title = T('title'); for (const n of document.querySelectorAll('[data-t]')) n.textContent = T(n.dataset.t); for (const n of document.querySelectorAll('[data-ph]')) n.placeholder = T(n.dataset.ph); for (const n of document.querySelectorAll('[data-tip]')) { n.title = T(n.dataset.tip); n.setAttribute('aria-label', n.title) }
  drawModels(); drawThings(); drawLight(); fillProps(); drawCode()
}

// ---------------------------------------------------------------- loop
let last = performance.now(), seen = true
new IntersectionObserver((list) => { seen = list.some(x => x.isIntersecting) }).observe(canvas)
function frame(now) {
  requestAnimationFrame(frame); const dt = Math.min(0.05, (now - last) / 1000); last = now; if (document.hidden || !seen) return; stage.drift(now / 1000)
  if (playing) { playing.player.update(dt); for (const o of playing.others) o.update(dt); stage.follow(playing.hero.root.position); for (const o of objects) o.actor?.mixer.update(dt) } else {
    for (const o of objects) o.actor?.mixer.update(dt)
    if (flight) { flight.t = Math.min(1, flight.t + dt * 2.6); const k = 1 - Math.pow(1 - flight.t, 3); camera.position.lerpVectors(flight.a, flight.b, k); orbit.target.lerpVectors(flight.c, flight.d, k); if (flight.t >= 1) flight = null }
    orbit.update(); stage.follow(orbit.target); grid.position.x = Math.round(orbit.target.x); grid.position.z = Math.round(orbit.target.z); if (selected) outline.setFromObject(selected.root)
  }
  renderer.render(scene, camera)
}
words(); UI.onChange(words); changed(); requestAnimationFrame(frame)
openProject(query.get('ws') || keep('toolsStudioWs') || '').then(() => { window.__STUDIO_READY__ = true }, oops)
