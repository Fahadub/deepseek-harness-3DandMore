/** Godot Studio at /tools/godot: open, run, record and check a Godot project, and read the book the agent works by. */
const UI = window.UI, $ = id => document.getElementById(id), query = new URLSearchParams(location.search)
const TEXT = {
  ar: { title: 'استوديو Godot', sub: 'المحرر الرسمي على مشاريعك: افتح، شغّل، صوّر، وافحص. والوكيل يبني ألعابًا كاملة وفق كتاب القدرات.', ready: 'Godot {v} جاهز', missing: 'Godot غير مثبت على هذا الجهاز.', get: 'نزّله من هنا', projects: 'اختر المشروع', is: 'مشروع Godot: {n}', not: 'لا يوجد project.godot فيه', open: 'افتح المحرر', run: 'شغّل اللعبة', record: 'صوّر فيديو', stop: 'أوقف التصوير', audit: 'افحص المشروع', opened: 'فُتح المحرر على المشروع', started: 'بدأت اللعبة', recording: 'بدأ التصوير. أغلق نافذة اللعبة لإيقافه. الملف: {f}', recorded: 'انتهى التصوير: {f}', clean: 'المشروع سليم: لا أخطاء ولا تنبيهات', found: '{e} أخطاء · {w} تنبيهات · {f} ملف', book: 'كتاب قدرات Godot', bookHint: 'هذا ما يقرؤه الوكيل قبل أن يبني أي لعبة.', find: 'ابحث في الكتاب…', none: 'لا مشاريع بعد. افتح مشروعًا من مركز الأدوات.' },
  en: { title: 'Godot Studio', sub: 'The official editor on your projects: open, run, record and check. The agent builds complete games by the capability book.', ready: 'Godot {v} is ready', missing: 'Godot is not installed on this computer.', get: 'Get it here', projects: 'Choose the project', is: 'Godot project: {n}', not: 'has no project.godot', open: 'Open the editor', run: 'Run the game', record: 'Record a video', stop: 'Stop recording', audit: 'Check the project', opened: 'The editor opens the project', started: 'The game has started', recording: 'Recording. Close the game window to stop. File: {f}', recorded: 'Recording finished: {f}', clean: 'The project is fine: no errors, no warnings', found: '{e} errors · {w} warnings · {f} files', book: 'Godot capability book', bookHint: 'This is what the agent reads before it builds a game.', find: 'Search the book…', none: 'No projects yet. Open one in the Tools Hub.' },
  zh: { title: 'Godot 工作室', sub: '在你的项目上使用官方编辑器：打开、运行、录制与检查。代理按照能力手册构建完整游戏。', ready: 'Godot {v} 已就绪', missing: '此电脑未安装 Godot。', get: '在此下载', projects: '选择项目', is: 'Godot 项目：{n}', not: '没有 project.godot', open: '打开编辑器', run: '运行游戏', record: '录制视频', stop: '停止录制', audit: '检查项目', opened: '编辑器已打开项目', started: '游戏已启动', recording: '正在录制。关闭游戏窗口即停止。文件：{f}', recorded: '录制完成：{f}', clean: '项目正常：没有错误或警告', found: '{e} 个错误 · {w} 个警告 · {f} 个文件', book: 'Godot 能力手册', bookHint: '代理在构建游戏之前会阅读它。', find: '搜索手册…', none: '暂无项目。请在工具中心打开项目。' },
}
const T = (key, vars) => TEXT[UI.lang][key].replace(/\{(\w)\}/g, (m, k) => vars?.[k] ?? m), ltr = s => `\u2066${s}\u2069`
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
function mine(message) { const p = String(message).split(' / '), last = p.at(-1); return p.length < 2 || !/[\u0600-\u06ff]/.test(last) ? String(message) : UI.lang === 'ar' ? last : p.slice(0, -1).join(' / ') }
async function api(path, body) { const r = await fetch(path, body === undefined ? {} : { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }), d = await r.json(); if (!r.ok) throw new Error(mine(d.error)); return d }

let state = null, chosen = query.get('ws') || '', report = null, book = [], timer = 0
const say = (text, kind = '') => { $('said').textContent = text; $('said').className = kind }
function draw() {
  document.title = T('title'); for (const n of document.querySelectorAll('[data-t]')) n.textContent = T(n.dataset.t); for (const n of document.querySelectorAll('[data-ph]')) n.placeholder = T(n.dataset.ph)
  if (!state) return
  $('engine').className = `state ${state.installed ? 'good' : 'warn'}`; $('engine').textContent = state.installed ? T('ready', { v: ltr(state.version ?? '') }) : `${T('missing')} `
  if (!state.installed) { const a = document.createElement('a'); a.href = '/tools#tripo/setup'; a.target = '_top'; a.textContent = T('get'); $('engine').append(a) }
  $('projects').replaceChildren(...state.projects.map((p) => { const b = document.createElement('button'); b.type = 'button'; b.className = `project${p.godot === null ? '' : ' yes'}${p.id === chosen ? ' on' : ''}`; b.title = p.path; b.innerHTML = '<b dir="auto"></b><small dir="auto"></small>'; b.firstChild.textContent = p.title; b.lastChild.textContent = p.godot === null ? T('not') : T('is', { n: p.godot }); b.onclick = () => { chosen = p.id; report = null; say(''); draw() }; return b }))
  if (!state.projects.length) $('projects').textContent = T('none')
  const now = state.projects.find(p => p.id === chosen), can = state.installed && now?.godot != null, live = state.recording?.running === true
  for (const id of ['open', 'run', 'record']) $(id).disabled = !can; $('audit').disabled = now?.godot == null; $('recText').textContent = T(live ? 'stop' : 'record'); $('record').classList.toggle('rec', live); if (live) $('record').disabled = false; drawReport()
}
function drawReport() {
  const box = $('report'); box.textContent = ''; if (!report) return
  const all = [...report.errors, ...report.warnings], head = document.createElement('div'); head.className = 'score'; head.innerHTML = '<div class="ring"></div><b></b>'; head.firstChild.textContent = report.score_100; head.firstChild.style.cssText = `--s:${report.score_100};--c:${report.score_100 >= 85 ? '#22c55e' : report.score_100 >= 60 ? '#f59e0b' : '#ef4444'}`
  head.lastChild.textContent = all.length ? T('found', { e: report.errors.length, w: report.warnings.length, f: report.files_scanned }) : T('clean'); box.append(head)
  all.slice(0, 120).forEach((x, i) => { const d = document.createElement('div'); d.className = `issue ${x.severity}`; d.style.setProperty('--i', i); d.innerHTML = '<div dir="auto"><span></span><br><code></code></div>'; d.querySelector('span').textContent = x.message; d.querySelector('code').textContent = `${x.file}${x.line ? `:${x.line}` : ''} · ${x.code}`; box.append(d) })
}
async function load(first = false) {
  clearTimeout(timer)
  try { const was = state?.recording; state = await api('/tools/api/godot/status'); if (first || !state.projects.some(p => p.id === chosen)) chosen = (state.projects.find(p => p.id === chosen || p.path === chosen) ?? state.projects.find(p => p.godot !== null) ?? state.projects[0])?.id ?? ''; if (was?.running && !state.recording?.running) say(T('recorded', { f: ltr(was.video) }), 'good') } catch (e) { say(e.message, 'bad') }
  draw(); if (state?.recording?.running) timer = setTimeout(load, 2000)
}
async function press(id, work) { $(id).classList.add('busy'); try { await work() } catch (e) { say(e.message, 'bad') } $(id).classList.remove('busy') }
$('open').onclick = () => press('open', async () => { await api('/tools/api/godot/open', { ws: chosen }); say(T('opened'), 'good') })
$('run').onclick = () => press('run', async () => { await api('/tools/api/godot/run', { ws: chosen }); say(T('started'), 'good') })
$('record').onclick = () => press('record', async () => { if (state.recording?.running) await api('/tools/api/record/stop', {}); else say(T('recording', { f: ltr((await api('/tools/api/record', { ws: chosen, fps: 30 })).video) }), 'good'); await load() })
$('audit').onclick = () => press('audit', async () => { say(''); report = await api(`/tools/api/godot/audit?ws=${encodeURIComponent(chosen)}`); drawReport() })

// ---------------------------------------------------------------- the book
/** Turns the part of Markdown that the book uses into HTML; everything is escaped first. */
function markdown(text) {
  const line = s => esc(s).replace(/`([^`]+)`/g, '<code>$1</code>').replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>'), out = []; let list = null, code = null
  const close = () => { if (list) { out.push(`</${list}>`); list = null } }
  for (const raw of text.split(/\r?\n/)) {
    if (/^\s*```/.test(raw)) { if (code === null) { close(); code = [] } else { out.push(`<pre><code>${esc(code.join('\n'))}</code></pre>`); code = null } continue }
    if (code !== null) { code.push(raw); continue }
    const item = /^\s*(?:([-*])|(\d+)[.)])\s+(.*)$/.exec(raw), head = /^(#{3,5})\s+(.*)$/.exec(raw)
    if (item) { const kind = item[1] ? 'ul' : 'ol'; if (list !== kind) { close(); out.push(`<${kind}>`); list = kind } out.push(`<li>${line(item[3].replace(/^\[ \]\s*/, ''))}</li>`); continue }
    close(); if (head) out.push(`<h${head[1].length} dir="auto">${line(head[2])}</h${head[1].length}>`); else if (raw.trim() && !/^\s*(---|\|)/.test(raw)) out.push(`<p dir="auto">${line(raw.replace(/^>\s?/, ''))}</p>`); else if (/^\s*\|/.test(raw) && !/^\s*\|[\s:|-]+$/.test(raw)) out.push(`<p dir="auto">${line(raw.replace(/^\s*\||\|\s*$/g, '').split('|').map(c => c.trim()).join(' — '))}</p>`)
  }
  close(); return out.join('')
}
function drawBook() {
  const words = $('q').value.toLowerCase().split(/\s+/).filter(Boolean), arabic = UI.lang === 'ar', shown = book.filter(c => /[\u0600-\u06ff]/.test(c.title) === arabic && words.every(w => (c.title + c.text).toLowerCase().includes(w)))
  $('chapters').replaceChildren(...shown.map((c) => { const d = document.createElement('details'), s = document.createElement('summary'), b = document.createElement('div'); s.textContent = c.title; s.dir = 'auto'; b.className = 'md'; d.append(s, b); d.ontoggle = () => { if (d.open && !b.innerHTML) b.innerHTML = markdown(c.text) }; if (words.length && shown.length < 4) d.open = true; return d }))
}
$('q').oninput = drawBook
fetch('/tools/api/godot/book').then(r => r.text()).then((t) => { book = t.split(/^## /m).slice(1).map((c) => { const cut = c.indexOf('\n'); return { title: c.slice(0, cut).replace(/^\d+(?:-B)?\)\s*/, '').trim(), text: c.slice(cut + 1) } }); drawBook() })
draw(); UI.onChange(() => { draw(); drawBook() }); void load(true)
