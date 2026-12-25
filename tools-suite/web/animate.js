/**
 * Animation Studio at /tools/animate: choose still models, choose how they should move,
 * follow the queue and look at the result beside the original.
 *
 * Address: ?abs=<file> chooses a model, ?ws=<project id> the project for the results,
 * &embed=1 hides what the surrounding page already has.
 */
import { clipLabel, GROUP_ORDER, groupLabel, kindLabel } from '/tools/web/clips.js'
import { realSize } from '/tools/web/sizes.js'
import { showThumb } from '/tools/web/thumbs.js'

const UI = window.UI, $ = id => document.getElementById(id), query = new URLSearchParams(location.search)
const TEXT = {
  ar: {
    title: 'استوديو الحركة', sub: 'يحوّل أي مجسم ساكن إلى مجسم متحرك: هيكل عظمي ملائم للجسم وحركات جاهزة للألعاب', tabModels: 'المجسمات', tabStage: 'العرض', tabMotion: 'الحركة',
    fromGallery: 'مكتبة المجسمات', fromProject: 'ملفات المشروع', search: 'ابحث بالاسم…', group: 'المجموعة', all: 'الكل', still: 'ساكن', moving: 'متحرك', project: 'المشروع الذي تُحفظ فيه النتائج', noProject: 'مجلد الأدوات', theme: 'المظهر: فاتح أو داكن', language: 'اللغة',
    helloTitle: 'اختر مجسمًا من القائمة', helloText: 'اضغط على مجسم لمعاينته، أو علّم المربع الصغير على عدة مجسمات لتحريكها دفعة واحدة.', before: 'قبل', after: 'بعد', queue: 'المهام', stopAll: 'إيقاف الكل', clearDone: 'مسح المنتهي',
    kind: 'نوع المجسم', kindHint: 'التلقائي يعرف النوع من الاسم والشكل. غيّره إذا أخطأ.', energy: 'حيوية الحركة', calm: 'هادئة', normal: 'طبيعية', lively: 'حيوية', wild: 'عالية جدًا', clips: 'الحركات', clipsAll: 'كل ما يناسب المجسم', clipsSome: n => `${n} مختارة`,
    height: 'الطول بالمتر', heightKeep: 'كما هو', heightReal: 'المقترح {n}', mode: 'التفاصيل', modeAuto: 'تلقائي', modeLight: 'نسخة خفيفة', modeFull: 'كاملة', attack: 'أضف حركة هجوم للكائنات', flip: 'المجسم ينظر إلى الخلف', replace: 'استبدل الحركات الموجودة في المجسم',
    go0: 'اختر مجسمًا أولًا', go: n => n === 1 ? 'حرّك هذا المجسم' : n === 2 ? 'حرّك مجسمين' : n <= 10 ? `حرّك ${n} مجسمات` : `حرّك ${n} مجسمًا`, noBlender: 'Blender غير مثبت على هذا الجهاز.', getBlender: 'نزّله من مركز الأدوات', hasClips: 'في هذا المجسم حركات جاهزة. فعّل «استبدل الحركات الموجودة» لصنع غيرها.',
    queued: 'في الانتظار', cancelled: 'أُوقفت', failed: 'لم تنجح', stage: { start: 'تشغيل Blender', read: 'قراءة الملف', analyse: 'تحليل الشكل', 'light copy': 'صنع نسخة خفيفة', skeleton: 'بناء الهيكل العظمي', clip: 'صنع الحركة', save: 'حفظ الملف', done: 'انتهى' },
    nClips: n => n <= 10 && n > 2 ? `${n} حركات` : `${n} حركة`, tris: 'مثلث', play: 'عرض', download: 'تنزيل', copy: 'نسخ المسار', copied: 'نُسخ المسار', del: 'حذف الملف', sure: 'اضغط مرة ثانية لحذف الملف', cancel: 'إيقاف', dismiss: 'إزالة من القائمة', ready: n => `اكتملت الحركات: ${n}`, added: n => n === 1 ? 'بدأ العمل على المجسم' : `أُضيفت ${n} مجسمات إلى المهام`,
    none: 'لا توجد مجسمات مطابقة', emptyProject: 'لا توجد مجسمات في هذا المشروع بعد', old: 'صيغة قديمة', bad: 'ملف تالف', working: n => `${n} قيد العمل`, offline: 'لا يستجيب الخادم', clearPick: 'إلغاء التحديد', picked: n => `المحدد: ${n}`,
  },
  en: {
    title: 'Animation Studio', sub: 'Turns any still model into a moving one: a skeleton that fits the body and clips ready for games', tabModels: 'Models', tabStage: 'View', tabMotion: 'Motion',
    fromGallery: 'Model library', fromProject: 'Project files', search: 'Search by name…', group: 'Group', all: 'All', still: 'Still', moving: 'Animated', project: 'Project that receives the results', noProject: 'Tools folder', theme: 'Look: light or dark', language: 'Language',
    helloTitle: 'Choose a model from the list', helloText: 'Click a model to look at it, or tick the small boxes of several models to animate them in one go.', before: 'Before', after: 'After', queue: 'Jobs', stopAll: 'Stop all', clearDone: 'Clear finished',
    kind: 'Kind of model', kindHint: 'Auto tells the kind from the name and the shape. Change it when it is wrong.', energy: 'Liveliness', calm: 'calm', normal: 'natural', lively: 'lively', wild: 'very lively', clips: 'Clips', clipsAll: 'all that fit the model', clipsSome: n => `${n} chosen`,
    height: 'Height in metres', heightKeep: 'as it is', heightReal: 'suggested {n}', mode: 'Detail', modeAuto: 'Auto', modeLight: 'Light copy', modeFull: 'Full', attack: 'Add a strike clip to creatures', flip: 'The model looks backwards', replace: 'Replace clips the model already has',
    go0: 'Choose a model first', go: n => n === 1 ? 'Animate this model' : `Animate ${n} models`, noBlender: 'Blender is not installed on this computer.', getBlender: 'Get it in the Tools Hub', hasClips: 'This model already has clips. Switch on “Replace clips” to make new ones.',
    queued: 'waiting', cancelled: 'stopped', failed: 'did not work', stage: { start: 'starting Blender', read: 'reading the file', analyse: 'looking at the shape', 'light copy': 'making a light copy', skeleton: 'building the skeleton', clip: 'making clip', save: 'saving', done: 'finished' },
    nClips: n => `${n} clip${n === 1 ? '' : 's'}`, tris: 'tris', play: 'Show', download: 'Download', copy: 'Copy path', copied: 'Path copied', del: 'Delete file', sure: 'Press again to delete the file', cancel: 'Stop', dismiss: 'Remove from list', ready: n => `Animated: ${n}`, added: n => n === 1 ? 'Work on the model has begun' : `${n} models added to the queue`,
    none: 'No models match', emptyProject: 'No models in this project yet', old: 'old format', bad: 'damaged', working: n => `${n} in progress`, offline: 'The server does not answer', clearPick: 'Clear selection', picked: n => `Chosen: ${n}`,
  },
  zh: {
    title: '动画工作室', sub: '把任意静态模型变成会动的模型：贴合身体的骨架与可直接用于游戏的动画', tabModels: '模型', tabStage: '查看', tabMotion: '动画',
    fromGallery: '模型库', fromProject: '项目文件', search: '按名称搜索…', group: '分组', all: '全部', still: '静态', moving: '有动画', project: '保存结果的项目', noProject: '工具文件夹', theme: '外观：浅色或深色', language: '语言',
    helloTitle: '从列表中选择一个模型', helloText: '点击模型可预览；勾选多个模型的小方框可一次性全部制作动画。', before: '之前', after: '之后', queue: '任务', stopAll: '全部停止', clearDone: '清除已完成',
    kind: '模型类型', kindHint: '自动模式根据名称和形状判断类型；判断错误时可手动更改。', energy: '活泼程度', calm: '平静', normal: '自然', lively: '活泼', wild: '非常活泼', clips: '动画片段', clipsAll: '适合该模型的全部片段', clipsSome: n => `已选 ${n} 个`,
    height: '高度（米）', heightKeep: '保持原样', heightReal: '建议 {n}', mode: '细节', modeAuto: '自动', modeLight: '轻量副本', modeFull: '完整', attack: '为生物添加攻击动画', flip: '模型朝向相反', replace: '替换模型已有的动画',
    go0: '请先选择模型', go: n => n === 1 ? '为此模型制作动画' : `为 ${n} 个模型制作动画`, noBlender: '此电脑未安装 Blender。', getBlender: '在工具中心下载', hasClips: '该模型已有动画。打开“替换”选项可重新制作。',
    queued: '等待中', cancelled: '已停止', failed: '未成功', stage: { start: '正在启动 Blender', read: '读取文件', analyse: '分析形状', 'light copy': '制作轻量副本', skeleton: '构建骨架', clip: '制作动画', save: '保存文件', done: '完成' },
    nClips: n => `${n} 个动画`, tris: '三角面', play: '查看', download: '下载', copy: '复制路径', copied: '路径已复制', del: '删除文件', sure: '再次点击以删除文件', cancel: '停止', dismiss: '从列表移除', ready: n => `动画完成：${n}`, added: n => n === 1 ? '已开始处理模型' : `已添加 ${n} 个模型`,
    none: '没有匹配的模型', emptyProject: '该项目中还没有模型', old: '旧格式', bad: '文件损坏', working: n => `${n} 个进行中`, offline: '服务器没有响应', clearPick: '取消选择', picked: n => `已选：${n}`,
  },
}
const T = () => TEXT[UI.lang]
const ICON = {
  model: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"><path d="M12 3l7.5 4.2v9.6L12 21l-7.5-4.2V7.2zM4.5 7.2 12 11.5l7.5-4.3M12 11.5V21"/></svg>',
  tick: '<svg width="11" height="11" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M2.2 6.4l2.6 2.5 5-5.7"/></svg>',
  save: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M8 2.2v8M4.8 7.2 8 10.4l3.2-3.2M2.8 13.2h10.4"/></svg>',
  copy: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"><rect x="5.4" y="5.4" width="8" height="8" rx="1.8"/><path d="M10.4 5.4V4a1.4 1.4 0 0 0-1.4-1.4H4A1.4 1.4 0 0 0 2.6 4v5A1.4 1.4 0 0 0 4 10.4h1.4"/></svg>',
  bin: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M2.8 4.4h10.4M6.2 4.2V2.8h3.6v1.4M4.2 4.6l.6 8.6h6.4l.6-8.6"/></svg>',
  stop: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M4 4l8 8M12 4l-8 8"/></svg>',
}

/** Creates an element: el('b', { class: 'x', text: 'y', onclick: fn }, child, ...). */
function el(tag, props = {}, ...children) {
  const node = document.createElement(tag)
  for (const [key, value] of Object.entries(props)) {
    if (key === 'text') node.textContent = value
    else if (key === 'html') node.innerHTML = value
    else if (key === 'class') node.className = value
    else if (typeof value === 'function') node[key] = value
    else if (value !== null && value !== undefined && value !== false) node.setAttribute(key, value === true ? '' : value)
  }
  node.append(...children); return node
}
async function api(path, body) {
  const r = await fetch(path, body === undefined ? {} : { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })
  const data = await r.json().catch(() => ({}))
  if (!r.ok) throw new Error(mine(data.error ?? `${r.status}`))
  return data
}
/** Messages of the server hold English and Arabic, separated by " / ". */
function mine(message) {
  const parts = String(message).split(' / '), last = parts.at(-1)
  if (parts.length < 2 || !/[\u0600-\u06ff]/.test(last)) return String(message)
  return UI.lang === 'ar' ? last : parts.slice(0, -1).join(' / ')
}
let toastTimer = 0
function toast(text, bad = false) {
  const t = $('toast'); clearTimeout(toastTimer); t.textContent = text; t.className = bad ? 'on bad' : 'on'
  toastTimer = setTimeout(() => { t.className = '' }, bad ? 6000 : 3200)
}
const store = (key, value) => { try { localStorage.setItem(key, value) } catch { /* storage is blocked: the choice lasts for this visit */ } }
const kept = (key) => { try { return localStorage.getItem(key) } catch { return null /* storage is blocked */ } }
/** Keeps a number and its unit in reading order inside Arabic text. */
const ltr = text => `\u2066${text}\u2069`
const megabytes = bytes => ltr(bytes >= 1048576 ? `${(bytes / 1048576).toFixed(bytes >= 10485760 ? 0 : 1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`)
const short = n => n >= 1e6 ? `${(n / 1e6).toFixed(1)}M` : n >= 1e3 ? `${Math.round(n / 1e3)}k` : String(n)

// ---------------------------------------------------------------- state
const state = { from: 'gallery', filter: 'still', group: 'all', text: '', kind: 'auto', clips: null, viewed: null, pick: new Map(), meta: null, ws: '', jobs: [], started: new Set(), touched: 0 }
const lists = { gallery: null, project: null }
const openClips = new Set()

// ---------------------------------------------------------------- choose models
function matches(m) {
  const words = state.text.toLowerCase().split(/\s+/).filter(Boolean), name = (m.rel ?? m.name).toLowerCase()
  if (!words.every(w => name.includes(w)) || (state.group !== 'all' && m.group !== state.group)) return false
  return state.filter === 'all' || (state.filter === 'moving') === (m.clips.length > 0)
}
function describe(m) {
  if (m.problem) return m.problem === 'gltf-1' ? T().old : T().bad
  return [m.clips.length ? T().nClips(m.clips.length) : '', m.tris ? `${short(m.tris)} ${T().tris}` : '', megabytes(m.size)].filter(Boolean).join(' · ')
}
function drawFilters() {
  const whole = lists[state.from] ?? [], groups = GROUP_ORDER.filter(g => whole.some(m => m.group === g))
  if (state.group !== 'all' && !groups.includes(state.group)) state.group = 'all'
  $('group').replaceChildren(...['all', ...groups].map(g => el('option', { value: g, text: g === 'all' ? T().all : `${groupLabel(g, UI.lang)} ${whole.filter(m => m.group === g).length}` }))); $('group').value = state.group
  const list = whole.filter(m => state.group === 'all' || m.group === state.group), n = { all: list.length, still: list.filter(m => !m.clips.length).length, moving: list.filter(m => m.clips.length).length }
  $('filters').replaceChildren(...['still', 'moving', 'all'].map(f => el('button', { type: 'button', class: `chip${state.filter === f ? ' on' : ''}`, text: `${T()[f]} ${n[f] || ''}`, onclick: () => { state.filter = f; drawFilters(); drawList() } })),
    ...(state.pick.size > 0 ? [el('button', { type: 'button', class: 'chip', html: `${T().picked(state.pick.size)} ${ICON.stop.replace('<svg ', '<svg width="10" height="10" style="display:inline" ')}`, title: T().clearPick, onclick: () => { state.pick.clear(); drawFilters(); drawList(); drawGo() } })] : []))
}
function drawList() {
  const list = lists[state.from]
  if (list === null) { $('list').replaceChildren(...Array.from({ length: 8 }, (_, i) => el('div', { class: 'ui-skel', style: `height:150px;--i:${i}` }))); return }
  const last = m => (m.problem ? 2 : m.group === 'tests' ? 1 : 0), rank = m => last(m) * 100 + GROUP_ORDER.indexOf(m.group)
  const shown = list.filter(matches).sort((a, b) => rank(a) - rank(b))
  $('list').replaceChildren(...shown.map((m, i) => {
    const thumb = el('span', { class: 'thumb', html: ICON.model })
    const card = el('button', { type: 'button', role: 'option', class: 'model', title: m.rel ?? m.name, style: `--i:${i}`, 'aria-selected': String(state.pick.has(m.abs)) },
      thumb, el('span', { class: 'n' }, el('bdi', { text: m.name.replace(/\.\w+$/, '') })), el('span', { class: 'd', text: describe(m) }),
      m.problem ? '' : el('span', { class: 'tick', html: ICON.tick, title: T().go(1), onclick: (e) => { e.stopPropagation(); toggle(m) } }),
      m.problem ? el('span', { class: 'tag bad', text: T().old }) : m.clips.length ? el('span', { class: 'tag', text: m.clips.length }) : '')
    card.classList.toggle('sel', state.pick.has(m.abs)); card.classList.toggle('on', state.viewed?.abs === m.abs)
    card.onclick = () => view(m); showThumb(thumb, m); return card
  }), ...(shown.length === 0 ? [el('div', { class: 'empty', text: state.from === 'project' && list.length === 0 ? T().emptyProject : T().none })] : []))
}
function toggle(m) {
  if (state.pick.has(m.abs)) state.pick.delete(m.abs); else state.pick.set(m.abs, m)
  drawFilters(); drawGo()
  for (const card of $('list').children) if (card.title === (m.rel ?? m.name)) { card.classList.toggle('sel', state.pick.has(m.abs)); card.setAttribute('aria-selected', String(state.pick.has(m.abs))) }
}
async function loadList(from) {
  try {
    if (from === 'gallery') lists.gallery = (await api('/tools/api/assets/gallery')).glbs.filter(g => !g.hidden)
    else {
      const { models } = await api(`/tools/api/animate/models?ws=${encodeURIComponent(state.ws)}`)
      lists.project = models.map(m => ({ ...m, file: `/tools/preview?ws=${encodeURIComponent(state.ws)}&p=${encodeURIComponent(m.rel)}` }))
    }
  } catch (err) { lists[from] = []; toast(`${T().offline}: ${err.message}`, true) }
  if (state.from === from) { drawFilters(); drawList() }
}

// ---------------------------------------------------------------- stage
/** Address of a model for the viewer; null when the browser cannot open its format. */
const fileOf = m => /\.(glb|gltf)$/i.test(m.abs) ? m.file ?? `/tools/api/assets/file?abs=${encodeURIComponent(m.abs)}` : null
const resultOf = job => `/tools/api/animate/file?id=${encodeURIComponent(job.id)}`

function show(url, name, clip) {
  const frame = $('frame'); $('hello').hidden = url !== null; frame.hidden = url === null
  $('hello').style.display = url === null ? '' : 'none'
  if (url === null) return
  if (frame.src && frame.contentWindow) frame.contentWindow.postMessage({ type: 'glb:load', url, name, clip }, location.origin)
  else frame.src = `/tools/glb-viewer?url=${encodeURIComponent(url)}&name=${encodeURIComponent(name)}`
}
function view(m) {
  state.viewed = { abs: m.abs, model: m }; state.touched = Date.now()
  $('compare').classList.remove('on'); show(fileOf(m), m.name)
  if (m.clips.length === 0 || state.kind !== 'auto') $('replace').closest('.switch').style.outline = ''
  for (const card of $('list').children) card.classList.toggle('on', card.title === (m.rel ?? m.name))
  drawGo(); drawJobs()
  if (matchMedia('(max-width: 980px)').matches) tab('stage')
}
function viewJob(job, side = 'after') {
  const before = sourceUrl(job)
  state.viewed = { abs: job.source, job, model: findModel(job.source) }
  $('compare').classList.toggle('on', before !== null); $('compare').style.setProperty('--at', side === 'before' ? 0 : 1)
  for (const b of $('compare').children) b.classList.toggle('on', b.dataset.side === side)
  show(side === 'before' && before !== null ? before : resultOf(job), job.name); drawJobs(); drawGo()
  if (matchMedia('(max-width: 980px)').matches) tab('stage')
}
const findModel = abs => [lists.project, lists.gallery].flatMap(l => l ?? []).find(m => m.abs === abs) ?? null
function sourceUrl(job) { const m = findModel(job.source); return m === null || m.problem ? null : fileOf(m) }
for (const b of $('compare').children) b.onclick = () => { if (state.viewed?.job) viewJob(state.viewed.job, b.dataset.side) }

// ---------------------------------------------------------------- options
const clipsFor = kind => state.meta === null ? [] : kind === 'auto' ? [...new Set(Object.values(state.meta.clips).flat())] : state.meta.clips[kind]
function drawOptions() {
  if (state.meta === null) return
  $('kinds').replaceChildren(...['auto', ...state.meta.kinds].map(k => el('button', { type: 'button', class: `chip${state.kind === k ? ' on' : ''}`, text: kindLabel(k, UI.lang), onclick: () => { state.kind = k; state.clips = null; drawOptions() } })))
  const all = clipsFor(state.kind), some = state.clips
  $('clipChips').replaceChildren(...all.map(c => el('button', {
    type: 'button', class: `chip${some !== null && some.has(c) ? ' on' : ''}`, text: clipLabel(c, UI.lang), title: c, 'aria-pressed': String(some !== null && some.has(c)),
    onclick: () => { state.clips ??= new Set(); if (state.clips.has(c)) state.clips.delete(c); else state.clips.add(c); if (state.clips.size === 0) state.clips = null; drawOptions() },
  })))
  $('clipsText').textContent = some === null ? T().clipsAll : T().clipsSome(some.size)
  $('attack').closest('.switch').style.display = state.kind === 'prop' ? 'none' : ''
  drawEnergy()
}
function drawEnergy() {
  const e = Number($('energy').value), share = (e - 0.3) / 1.5
  $('energyText').textContent = `${e < 0.75 ? T().calm : e < 1.2 ? T().normal : e < 1.5 ? T().lively : T().wild} · ${ltr(`${Math.round(e * 100)}%`)}`
  $('beat').style.setProperty('--e', share.toFixed(2))
}
$('beat').append(...Array.from({ length: 21 }, (_, i) => el('i', { style: `--i:${i % 7}` })))
$('energy').oninput = drawEnergy

/** The models the button works on: the ticked ones, otherwise the one on the stage. */
const chosen = () => state.pick.size > 0 ? [...state.pick.values()] : state.viewed?.model && !state.viewed.model.problem ? [state.viewed.model] : []
/** Offers the real height of the thing on the stage, told from its name. */
function drawHeight() {
  const m = chosen().length === 1 ? chosen()[0] : null, real = m && realSize(m.name, m.group), b = $('heightReal')
  b.hidden = !real || real.long; if (!b.hidden) { b.textContent = T().heightReal.replace('{n}', real.metres); b.onclick = () => { $('height').value = real.metres } }
}
function drawGo() {
  drawHeight()
  const n = chosen().length, blender = state.meta?.blender?.installed !== false
  $('go').disabled = n === 0 || !blender; $('goText').textContent = n === 0 ? T().go0 : T().go(n)
  const has = chosen().length > 0 && chosen().every(m => m.clips.length > 0) && !$('replace').checked
  $('note').replaceChildren(...(!blender ? [T().noBlender, ' ', el('a', { href: '/tools#assets', target: '_top', text: T().getBlender })] : has ? [T().hasClips] : []))
}
$('replace').onchange = drawGo
$('go').onclick = async () => {
  const models = chosen(), some = state.clips
  $('go').disabled = true
  try {
    const { jobs } = await api('/tools/api/animate/start', {
      ws: state.ws, sources: models.map(m => ({ abs: m.abs })),
      options: { kind: state.kind, energy: Number($('energy').value), clips: some === null ? [] : [...some], height_m: $('height').value === '' ? null : Number($('height').value), mode: $('mode').value, attack: $('attack').checked, flip: $('flip').checked, replace: $('replace').checked },
    })
    for (const j of jobs) state.started.add(j.id)
    state.touched = 0; state.pick.clear(); drawFilters(); drawList(); toast(T().added(jobs.length)); await poll()
  } catch (err) { toast(err.message, true) }
  drawGo()
}

// ---------------------------------------------------------------- queue
const busy = j => j.status === 'queued' || j.status === 'running'
function line(job) {
  const t = T(), r = job.result
  if (job.status === 'queued') return [t.queued]
  if (job.status === 'cancelled') return [t.cancelled]
  if (job.status === 'error') return [job.error?.kind === 'AlreadyAnimated' ? t.hasClips : job.error?.kind === 'no-blender' ? t.noBlender : `${t.failed}: ${mine(job.error?.message ?? '')}`]
  if (job.status === 'running') return [`${ltr(`${Math.round(job.share * 100)}%`)} · ${t.stage[job.stage] ?? job.stage}${job.stage === 'clip' ? ` ${clipLabel(job.detail, UI.lang)}` : job.stage === 'skeleton' || job.stage === 'light copy' ? ` · ${kindLabel(job.detail, UI.lang)}` : ''}`]
  return [el('em', { text: t.nClips(r.clips.length) }), ` · ${kindLabel(r.kind, UI.lang)} · ${short(r.triangles)} ${t.tris} · ${megabytes(r.bytes)}`]
}
const cards = new Map()
function drawJobs() {
  const jobs = state.jobs, active = jobs.filter(busy)
  $('queue').classList.toggle('on', jobs.length > 0); $('stopAll').style.display = active.length ? '' : 'none'; $('clearDone').style.display = jobs.some(j => !busy(j)) ? '' : 'none'
  $('queueNote').textContent = active.length ? T().working(active.length) : ''
  for (const [id, node] of cards) if (!jobs.some(j => j.id === id)) { node.remove(); cards.delete(id) }
  jobs.forEach((job, i) => {
    let node = cards.get(job.id)
    if (node === undefined) { node = el('div', { class: 'job' }, el('b'), el('div', { class: 's' }), el('div', { class: 'a' }), el('div', { class: 'p' }, el('i'))); node.style.animation = 'ui-pop .4s var(--ui-out)'; cards.set(job.id, node) }
    if ($('jobs').children[i] !== node) $('jobs').insertBefore(node, $('jobs').children[i] ?? null)
    const [name, status, tools, bar] = node.children
    node.className = `job ${job.status}${state.viewed?.job?.id === job.id ? ' open' : ''}`; name.replaceChildren(el('bdi', { text: job.name })); name.title = job.out; status.replaceChildren(...line(job)); status.title = status.textContent
    bar.style.display = busy(job) ? '' : 'none'; bar.firstChild.style.width = `${Math.max(job.status === 'running' ? 4 : 0, job.share * 100)}%`
    node.onclick = job.status === 'done' ? () => viewJob(job) : null
    const key = `${job.status} ${UI.lang}`; if (tools.dataset.key === key) return
    tools.dataset.key = key
    const button = (icon, title, fn) => el('button', { type: 'button', title, 'aria-label': title, html: ICON[icon], onclick: (e) => { e.stopPropagation(); void fn(e.currentTarget) } })
    tools.replaceChildren(...(busy(job) ? [button('stop', T().cancel, () => act('cancel', { id: job.id }))] : [
      ...(job.status === 'done' ? [
        el('a', { href: `${resultOf(job)}&download=1`, title: T().download, 'aria-label': T().download, html: ICON.save, onclick: e => e.stopPropagation() }),
        button('copy', T().copy, async () => { await navigator.clipboard?.writeText(job.rel ?? job.out); toast(`${T().copied}: ${job.rel ?? job.out}`) }),
        button('bin', T().del, (b) => { if (b.dataset.sure) void act('remove', { id: job.id, delete_file: true }); else { b.dataset.sure = '1'; b.style.color = 'var(--dsw-alias-state-error-primary)'; b.title = T().sure; toast(T().sure); setTimeout(() => { delete b.dataset.sure; b.style.color = ''; b.title = T().del }, 3500) } }),
      ] : []), button('stop', T().dismiss, () => act('remove', { id: job.id }))]))
  })
}
async function act(what, body) {
  try { await api(`/tools/api/animate/${what}`, body); await poll() } catch (err) { toast(err.message, true) }
}
$('stopAll').onclick = () => act('cancel', { all: true })
$('clearDone').onclick = async () => { for (const j of state.jobs.filter(x => !busy(x))) await api('/tools/api/animate/remove', { id: j.id }).catch(() => null /* already gone */); await poll() }

let timer = 0
async function poll() {
  clearTimeout(timer)
  const was = new Map(state.jobs.map(j => [j.id, j.status]))
  try {
    state.jobs = (await api('/tools/api/animate/jobs')).jobs
    const fresh = state.jobs.filter(j => state.started.has(j.id) && !busy(j) && (was.get(j.id) ?? 'queued') !== j.status)
    for (const j of fresh) {
      state.started.delete(j.id)
      if (j.status === 'error') toast(`${j.name}: ${line(j)[0]}`, true)
      if (j.status !== 'done') continue
      toast(T().ready(j.name)); if (state.touched === 0) viewJob(j)
    }
    if (fresh.some(j => j.status === 'done') && lists.project !== null) void loadList('project')
    if (state.viewed?.job) state.viewed.job = state.jobs.find(j => j.id === state.viewed.job.id) ?? state.viewed.job
    drawJobs()
  } catch { /* the server restarts: the next round asks again */ }
  timer = setTimeout(poll, document.hidden ? 8000 : state.jobs.some(busy) ? 600 : 5000)
}

// ---------------------------------------------------------------- page
function tab(name) { document.querySelector('main').dataset.tab = name; for (const b of $('tabs').children) b.classList.toggle('on', b.dataset.tab === name); $('tabs').style.setProperty('--at', [...$('tabs').children].findIndex(b => b.dataset.tab === name)) }
for (const b of $('tabs').children) b.onclick = () => tab(b.dataset.tab)
for (const b of $('from').children) b.onclick = () => {
  state.from = b.dataset.from; for (const x of $('from').children) x.classList.toggle('on', x === b); $('from').style.setProperty('--at', state.from === 'gallery' ? 0 : 1)
  drawFilters(); drawList(); if (lists[state.from] === null) void loadList(state.from)
}
let typing = 0
$('q').oninput = () => { clearTimeout(typing); typing = setTimeout(() => { state.text = $('q').value; if (state.text && !(lists[state.from] ?? []).some(matches)) state.filter = 'all'; drawFilters(); drawList() }, 120) }
addEventListener('keydown', (e) => { if (e.key === '/' && !/INPUT|SELECT|TEXTAREA/.test(document.activeElement?.tagName ?? '')) { e.preventDefault(); $('q').focus() } })
$('group').onchange = () => { state.group = $('group').value; drawFilters(); drawList() }
$('ws').onchange = () => { state.ws = $('ws').value; store('toolsAnimateWs', state.ws); lists.project = null; if (state.from === 'project') { drawList(); void loadList('project') } }
$('themeBtn').onclick = () => UI.set('theme', UI.isDark ? 'light' : 'dark')
$('langBtn').onclick = () => UI.set('lang', { ar: 'en', en: 'zh', zh: 'ar' }[UI.lang])

function words() {
  const t = T(); document.title = t.title
  for (const n of document.querySelectorAll('[data-t]')) n.textContent = t[n.dataset.t]
  for (const n of document.querySelectorAll('[data-ph]')) n.placeholder = t[n.dataset.ph]
  for (const n of document.querySelectorAll('[data-tip]')) { n.title = t[n.dataset.tip]; n.setAttribute('aria-label', t[n.dataset.tip]) }
  $('langBtn').textContent = { ar: 'ع', en: 'EN', zh: '中' }[UI.lang]
  if ($('ws').options.length > 0) $('ws').options[$('ws').options.length - 1].textContent = t.noProject
  drawFilters(); drawList(); drawOptions(); drawGo(); for (const n of cards.values()) delete n.children[2].dataset.key; drawJobs()
}

async function begin() {
  if (query.get('embed') === '1') document.documentElement.dataset.embed = '1'
  words(); UI.onChange(words)
  const [meta, spaces] = await Promise.all([api('/tools/api/animate/meta').catch(() => null), api('/tools/api/workspaces').catch(() => ({ workspaces: [] }))])
  state.meta = meta
  $('ws').replaceChildren(...spaces.workspaces.map(w => el('option', { value: w.id, text: w.title || w.path.split(/[\\/]/).pop(), title: w.path })), el('option', { value: '', text: T().noProject }))
  const want = query.get('ws') ?? kept('toolsAnimateWs'), found = spaces.workspaces.find(w => w.id === want || w.path === want)
  state.ws = found?.id ?? spaces.workspaces[0]?.id ?? ''; $('ws').value = state.ws
  drawOptions(); drawGo(); void poll()
  await loadList('gallery')
  const abs = query.get('abs')
  if (abs) {
    let model = findModel(abs)
    if (model === null) { await loadList('project'); model = findModel(abs); if (model !== null) $('from').children[1].click() }
    if (model !== null) { if (model.clips.length > 0) state.filter = 'all'; drawFilters(); drawList(); view(model); [...$('list').children].find(c => c.classList.contains('on'))?.scrollIntoView({ block: 'center' }) }
  }
  // a few moving examples on the empty stage
  const samples = (lists.gallery ?? []).filter(m => m.clips.length > 0 && m.joints > 0 && !m.problem).slice(0, 3)
  $('walkers').replaceChildren(...samples.map((m) => { const i = el('i'); showThumb(i, m); return i }))
}
void begin()
