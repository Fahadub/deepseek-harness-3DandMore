/**
 * Tools Hub, part 1: language, requests, messages, dialogs, side bar and overview.
 *
 * The hub is made of classic scripts that share their functions, loaded in this order:
 * hub-texts (dictionary), hub (this file), hub-project (files, preview, board, search …),
 * hub-care (guardian, researcher), hub-models (3D assets), hub-arsenal (250 tools),
 * hub-guide (prompt guide), hub-palette (quick search; starts the page).
 */
var ws = keep('toolsWs') || '';
if (!WS.some(function (w) { return w.path === ws; })) ws = WS.length ? WS[0].path : '';

/** Reads or writes a small setting; a blocked storage only loses it. */
function keep(key, value) {
  try {
    if (value === undefined) return localStorage.getItem(key);
    localStorage.setItem(key, value);
  } catch (e) { /* storage is blocked: the setting lasts for this visit */ }
  return null;
}

/* ---------------------------------------------------------------- language */
var lang = UI.lang;
/** Text in the chosen language; `vars` fills {name} marks. */
function tr(s, vars) {
  var found = lang === 'ar' ? undefined : (DICT[lang] || {})[s];
  var out = found === undefined ? s : found;
  return vars ? out.replace(/\{(\w+)\}/g, function (mark, key) { return vars[key] === undefined ? mark : String(vars[key]); }) : out;
}
/** Messages of the server hold English and Arabic, separated by " / ". */
function mine(message) {
  var parts = String(message).split(' / '), last = parts[parts.length - 1];
  if (parts.length < 2 || !/[\u0600-\u06ff]/.test(last)) return String(message);
  return lang === 'ar' ? last : parts.slice(0, -1).join(' / ');
}
var origText = new WeakMap();
var origTitle = new WeakMap();
var lastText = new WeakMap();
var origPlaceholder = new WeakMap();
/** Translates the texts, title and placeholder of one element; the Arabic original is remembered. */
function trNode(el) {
  if (el.closest('script, style, pre, code, textarea, [contenteditable="true"], [data-raw]')) {
    if (el.tagName !== 'TEXTAREA') return;
  }
  var ph = el.getAttribute('placeholder');
  if (ph) {
    if (!origPlaceholder.has(el)) origPlaceholder.set(el, ph);
    var original = origPlaceholder.get(el);
    var translated = lang === 'ar' ? original : ((lang === 'en' && PLACEHOLDER_EN[original]) || (DICT[lang] || {})[original] || original);
    if (ph !== translated) el.setAttribute('placeholder', translated);
  }
  if (el.tagName === 'TEXTAREA') return;
  var ti = el.getAttribute('title');
  if (ti) {
    if (!origTitle.has(el) || (lang !== 'ar' && /[\u0600-\u06ff]/.test(ti) && origTitle.get(el) !== ti)) origTitle.set(el, ti);
    var srcT = origTitle.get(el);
    var ntT = lang === 'ar' ? srcT : ((DICT[lang] || {})[srcT] || srcT);
    if (ntT !== ti) el.setAttribute('title', ntT);
  }
  if (el.children.length === 0) {
    var t = (el.textContent || '').trim();
    if (t) {
      if (!origText.has(el) || (lastText.has(el) && lastText.get(el) !== t)) origText.set(el, t);
      var src = origText.get(el);
      var nt = lang === 'ar' ? src : ((DICT[lang] || {})[src] || src);
      if (nt !== t) el.textContent = el.textContent.replace(t, nt);
      lastText.set(el, nt);
    }
  } else {
    el.childNodes.forEach(function (n) {
      if (n.nodeType === 3) {
        var t2 = (n.textContent || '').trim();
        if (t2) {
          if (!origText.has(n) || (lastText.has(n) && lastText.get(n) !== t2)) origText.set(n, t2);
          var src2 = origText.get(n);
          var nt2 = lang === 'ar' ? src2 : ((DICT[lang] || {})[src2] || src2);
          if (nt2 !== t2) n.textContent = n.textContent.replace(t2, nt2);
          lastText.set(n, nt2);
        }
      }
    });
  }
}
var langHooks = [], started = false;
/** Runs `fn` whenever the language changes; for parts that are drawn by a script. */
function onLang(fn) { langHooks.push(fn); }
function applyLang() {
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  var sel = q('#langSel'); if (sel) sel.value = lang;
  document.querySelectorAll('body *').forEach(function (el) { trNode(el); });
  document.title = tr('مركز الأدوات');
  updatePageHeading(); showChoices();
  if (started) langHooks.forEach(function (fn) { try { fn(); } catch (e) { console.error('[hub] language hook failed:', e); } });
  movePill();
}

/* ---------------------------------------------------------------- requests and messages */
function api(path, opts, cb) {
  function notify(err, result) {
    if (!cb) return;
    try { cb(err, result); }
    catch (callbackError) {
      console.error('[hub] API callback failed:', callbackError);
      toast(tr('تعذر تحديث العرض — أعد تحميل الصفحة'), true);
    }
  }
  return Promise.resolve().then(function () {
    opts = Object.assign({}, opts || {});
    opts.headers = Object.assign({}, opts.headers || {});
    if (opts.body !== undefined) { opts.headers['Content-Type'] = 'application/json'; opts.body = JSON.stringify(opts.body); }
    return fetch(path, opts);
  }).then(function (r) {
    return r.text().then(function (tx) {
      var j;
      try { j = JSON.parse(tx); }
      catch (parseError) { throw new Error('Invalid server response (HTTP ' + r.status + ') — reload or check the server. / رد الخادم ليس JSON صالحاً'); }
      if (j === null || typeof j !== 'object') throw new Error('Expected a JSON object from the server. / رد الخادم غير صالح');
      return { s: r.status, j: j };
    });
  }).then(function (x) { notify(null, x); }, function (e) {
    var error = new Error('Request failed — check the server and retry. / تعذر الطلب: ' + String((e && e.message) || e));
    notify(error, { s: 0, j: { error: error.message } });
  });
}
function toast(msg, isErr) {
  var box = document.getElementById('toasts'), t = document.createElement('div');
  t.className = 'toast' + (isErr ? ' bad' : ''); t.dir = 'auto'; t.dataset.raw = ''; t.textContent = tr(String(msg));
  function leave() { t.classList.add('gone'); setTimeout(function () { t.remove(); }, 260); }
  t.onclick = leave; box.appendChild(t);
  while (box.children.length > 4) box.firstChild.remove();
  setTimeout(leave, isErr ? 6500 : 3400);
}
/** The address of an endpoint for the open project. */
function forWs(path, more) { return path + '?ws=' + encodeURIComponent(ws) + (more || ''); }
/** Whether a request failed; tells the reason when it did. */
function failed(err, x, what) {
  if (!err && x.s === 200) return false;
  toast((what ? tr(what) + ': ' : '') + mine((x && x.j && x.j.error) || (err && err.message) || ''), true);
  return true;
}
function q(sel) {
  var el = document.querySelector(sel);
  if (el === null && typeof console !== 'undefined') console.warn('[hub] missing element:', sel);
  return el;
}
function on(sel, type, fn) { var el = q(sel); if (el) el.addEventListener(type, fn); }
function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
function icon(name) { return '<svg class="ic"><use href="#i-' + name + '"/></svg>'; }
/** Keeps a number and its unit in reading order inside Arabic text. */
function ltr(s) { return '\u2066' + s + '\u2069'; }
function fmtBytes(n) { return ltr(n >= 1048576 ? (n / 1048576).toFixed(n >= 10485760 ? 0 : 1) + ' MB' : n >= 1024 ? Math.round(n / 1024) + ' KB' : n + ' B'); }
function short(n) { return n >= 1e6 ? (n / 1e6).toFixed(1) + 'M' : n >= 1e3 ? Math.round(n / 1e3) + 'k' : String(n); }
/** An element from HTML with one root. */
function make(html) { var d = document.createElement('div'); d.innerHTML = html; return d.firstElementChild; }
/** Shows the moving picture of a model in an element. */
function thumb(el, model) { import('/tools/web/thumbs.js').then(function (m) { m.showThumb(el, model); }, function () { /* the symbol stays */ }); }
/** Draws a table body; `row` returns the cells of one entry and may attach events. */
function fillTable(sel, list, row, emptyText) {
  var body = q(sel + ' tbody'), cols = q(sel).querySelectorAll('th').length; body.textContent = '';
  list.forEach(function (item, i) { var line = document.createElement('tr'); line.style.setProperty('--i', i); row(line, item); body.appendChild(line); });
  if (!list.length) body.innerHTML = '<tr><td class="empty" colspan="' + cols + '">' + esc(tr(emptyText)) + '</td></tr>';
}

/* ---------------------------------------------------------------- dialogs */
var modalDone = null, modalFrom = null;
/** Opens the dialog. `kind` is '', 'wide', 'view' (full bleed) or 'ask'; returns the body. */
function openModal(title, content, kind) {
  closeModal(); modalFrom = document.activeElement;
  q('#modalTitle').textContent = title; q('#modalTools').textContent = ''; q('#modal').className = 'modal ' + (kind || '');
  var body = q('#modalBody'); body.textContent = '';
  if (typeof content === 'string') body.innerHTML = content; else if (content) body.append(content);
  q('#modalBg').classList.add('on'); return body;
}
function closeModal() {
  if (!q('#modalBg').classList.contains('on')) return;
  q('#modalBg').classList.remove('on'); q('#modalBody').textContent = '';
  var done = modalDone; modalDone = null; if (done) done();
  if (modalFrom && modalFrom.isConnected) modalFrom.focus({ preventScroll: true });
}
on('#modalClose', 'click', closeModal);
on('#modalBg', 'click', function (e) { if (e.target === this) closeModal(); });
/** Asks for one line of text; resolves to null when the user closes the dialog. */
function ask(title, value, placeholder) {
  return new Promise(function (resolve) {
    var body = openModal(title, '<form><input type="text" class="ltr"><div class="row" style="margin-bottom:0"><button type="submit" class="ui-btn primary"></button><button type="button" class="ui-btn"></button></div></form>', 'ask');
    var input = body.querySelector('input'), buttons = body.querySelectorAll('button'), answer = null;
    input.value = value || ''; input.placeholder = placeholder || ''; buttons[0].textContent = tr('موافق'); buttons[1].textContent = tr('إلغاء');
    modalDone = function () { resolve(answer); };
    body.querySelector('form').onsubmit = function (e) { e.preventDefault(); answer = input.value.trim() || null; closeModal(); };
    buttons[1].onclick = closeModal; input.focus(); input.select();
  });
}
/** Asks for a yes; the button says what will happen. */
function sure(text, label) {
  return new Promise(function (resolve) {
    var body = openModal(tr('تأكيد'), '<p></p><div class="row" style="margin-bottom:0"><button type="button" class="ui-btn danger"></button><button type="button" class="ui-btn"></button></div>', 'ask'), yes = false;
    body.firstChild.textContent = text; body.firstChild.style.margin = '0 0 6px';
    var buttons = body.querySelectorAll('button'); buttons[0].textContent = tr(label); buttons[1].textContent = tr('إلغاء');
    modalDone = function () { resolve(yes); };
    buttons[0].onclick = function () { yes = true; closeModal(); }; buttons[1].onclick = closeModal; buttons[1].focus();
  });
}
/** Shows a model in the large viewer; `more` gives buttons for the head of the dialog. */
function showModel(name, url, more) {
  var body = openModal(name, '<iframe title="3D" allow="fullscreen"></iframe>', 'view'), frame = body.firstChild;
  frame.src = '/tools/glb-viewer?name=' + encodeURIComponent(name) + '&url=' + encodeURIComponent(url);
  (more || []).forEach(function (b) { if (b) { var n = make('<button type="button" class="ui-btn small"></button>'); n.innerHTML = icon(b.icon) + '<span>' + esc(b.text) + '</span>'; n.onclick = b.run; q('#modalTools').appendChild(n); } });
  return frame;
}
function copy(text, said) {
  var done = function () { toast(said || 'نُسخ'); };
  if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(text).then(done, function () { toast('تعذر النسخ', true); }); return; }
  var area = document.createElement('textarea'); area.value = text; document.body.appendChild(area); area.select();
  if (document.execCommand('copy')) done(); else toast('تعذر النسخ', true);
  area.remove();
}

/* ---------------------------------------------------------------- pages */
var PAGES = {
  overview: { ar: ['نظرة عامة', 'ابدأ من هنا، وتابع حالة الخادم'], en: ['Overview', 'Start here and watch the server'], zh: ['总览', '从这里开始，并查看服务器状态'] },
  animate: { ar: ['استوديو الحركة', 'مجسم ساكن يدخل، ومجسم بهيكل عظمي وحركات يخرج'], en: ['Animation Studio', 'A still model goes in, a rigged one with clips comes out'], zh: ['动画工作室', '静态模型进，带骨骼与动画的模型出'] },
  studio: { ar: ['استوديو JS', 'رتّب المشهد بيدك ويتحول إلى كود three.js'], en: ['JS Studio', 'Arrange a scene by hand and get three.js code'], zh: ['JS 工作室', '手动布置场景并生成 three.js 代码'] },
  godot: { ar: ['استوديو Godot', 'المحرر الرسمي وكتاب القدرات'], en: ['Godot Studio', 'The official editor and the capability book'], zh: ['Godot 工作室', '官方编辑器与能力手册'] },
  files: { ar: ['الملفات والمحرر', 'استعرض، حرّر، وأنشئ ملفات مساحة العمل'], en: ['Files & Editor', 'Browse, edit, and create workspace files'], zh: ['文件与编辑器', '浏览、编辑并创建工作区文件'] },
  preview: { ar: ['المعاينة الحية', 'معاينة ملفات HTML مع التقاط لقطة وتحليلها'], en: ['Live Preview', 'Preview HTML files with capture & analysis'], zh: ['实时预览', '预览 HTML 并截图分析'] },
  kanban: { ar: ['لوحة كانبان', 'مهامك اليدوية ومهام الوكيل المتزامنة'], en: ['Kanban Board', 'Your tasks and synced agent tasks'], zh: ['看板', '手动任务与同步的代理任务'] },
  tester: { ar: ['مختبر API', 'أرسل طلبات HTTP وافحص الاستجابات'], en: ['API Tester', 'Send HTTP requests and inspect responses'], zh: ['API 测试', '发送 HTTP 请求并检查响应'] },
  search: { ar: ['البحث في الملفات', 'ابحث في محتوى كل ملفات مساحة العمل'], en: ['Search Files', 'Search the content of every workspace file'], zh: ['文件搜索', '搜索所有工作区文件内容'] },
  versions: { ar: ['سجل الإصدارات', 'لقطة تلقائية قبل أول كتابة — استرجع الأصل دوماً'], en: ['Version History', 'Auto snapshot before the first write — restore anytime'], zh: ['版本历史', '首次写入前自动快照 — 随时恢复原版'] },
  agents: { ar: ['الوكلاء التلقائيون', 'راقب وأوقف وكلاء auto_agent'], en: ['Auto Agents', 'Monitor and stop auto_agent runs'], zh: ['自动代理', '监视并停止 auto_agent'] },
  guardian: { ar: ['وكيل الصيانة', 'يكشف الأعطال ويقترح الإصلاح، والقرار لك'], en: ['Maintenance Agent', 'Finds faults and proposes repairs; you decide'], zh: ['维护代理', '发现故障并提出修复建议，由你决定'] },
  research: { ar: ['وكيل الباحث', 'يبحث عن حلول خارج مشاريعك ويفحصها بأمان'], en: ['Research Agent', 'Looks for solutions outside your projects and checks them safely'], zh: ['研究代理', '在项目之外寻找方案并安全检查'] },
  email: { ar: ['إرسال بالبريد', 'أرسل المشروع مضغوطاً عبر SMTP'], en: ['Send by Email', 'Email the project as a ZIP via SMTP'], zh: ['邮件发送', '通过 SMTP 邮件发送项目压缩包'] },
  git: { ar: ['Git', 'الحالة والفرق والالتزامات'], en: ['Git', 'Status, diffs, and commits'], zh: ['Git', '状态、差异与提交'] },
  tripo: { ar: ['أصول 3D', 'معرض متحرك، وخطة موحدة، وتوليد عبر Tripo'], en: ['3D Assets', 'A moving gallery, one plan, and generation with Tripo'], zh: ['3D 资产', '动态图库、统一计划与 Tripo 生成'] },
  arsenal: { ar: ['ترسانة 250 أداة', '55 أداة نواة، و156 أداة ثلاثية الأبعاد (80%)، و39 أداة ثنائية الأبعاد (20%)، بلا قيود تصميم'], en: ['250-Tool Arsenal', '55 Core + 156 Advanced 3D (80%) + 39 Advanced 2D (20%) — Zero Design Lock-In'], zh: ['250 工具库', '55 核心 + 156 高级 3D (80%) + 39 高级 2D (20%) — 无风格束缚'] },
};
/** What each page loads when it opens; filled by the other parts. */
var LOADERS = {};
var tab = 'overview';
function updatePageHeading() {
  var words = PAGES[tab][lang];
  if (q('#pageTitle').textContent !== words[0]) q('#pageTitle').textContent = words[0];
  if (q('#pageDesc').textContent !== words[1]) q('#pageDesc').textContent = words[1];
}
function movePill() {
  var item = document.querySelector('#tabs .sb-item.on'), pill = q('#pill');
  if (item) { pill.style.transform = 'translateY(' + item.offsetTop + 'px)'; pill.style.height = item.offsetHeight + 'px'; }
}
/** Opens a page. `sub` is a part of it, `extra` parameters for a page that lives in a frame. */
function openTab(name, sub, extra) {
  if (!PAGES[name]) name = 'overview';
  tab = name;
  document.querySelectorAll('#tabs .sb-item').forEach(function (b) { b.classList.toggle('on', b.dataset.t === name); });
  document.querySelectorAll('section.tab').forEach(function (s) { s.classList.toggle('on', s.id === 'tab-' + name); });
  var section = q('#tab-' + name), framed = section.classList.contains('bleed');
  q('#app').classList.toggle('framed', framed); q('#app').classList.remove('menu');
  if (framed) openFrame(section, extra);
  var head = document.querySelector('.topbar .head'); head.classList.remove('swap'); void head.offsetWidth; head.classList.add('swap');
  updatePageHeading(); movePill(); q('#content').scrollTop = 0;
  var hash = '#' + name + (sub ? '/' + sub : '');
  if (location.hash !== hash && !(name === 'overview' && location.hash === '')) history.pushState(null, '', hash);
  if (LOADERS[name]) LOADERS[name](sub);
}
function openFrame(section, extra) {
  var frame = section.querySelector('iframe'), more = '';
  if (frame && !extra) return;
  Object.keys(extra || {}).forEach(function (k) { more += '&' + k + '=' + encodeURIComponent(extra[k]); });
  if (frame) frame.remove();
  frame = document.createElement('iframe'); frame.title = section.id; frame.allow = 'fullscreen; clipboard-write';
  frame.src = section.dataset.src + (section.dataset.src.indexOf('?') === -1 ? '?' : '&') + 'ws=' + encodeURIComponent(ws) + more;
  section.appendChild(frame);
}
/** Reads #page, #page/part and #page?key=value; the values go to a page that lives in a frame. */
function fromHash() {
  var cut = location.hash.slice(1).split('?'), parts = cut[0].split('/'), extra = null;
  if (cut[1]) { extra = {}; new URLSearchParams(cut[1]).forEach(function (v, k) { extra[k] = v; }); }
  openTab(parts[0] || 'overview', parts[1], extra);
}
window.addEventListener('popstate', fromHash);
window.addEventListener('resize', movePill);
document.querySelectorAll('#tabs .sb-item').forEach(function (b) { b.addEventListener('click', function () { openTab(b.dataset.t); }); });
document.addEventListener('click', function (e) { var go = e.target.closest && e.target.closest('[data-go]'); if (go) openTab(go.dataset.go, go.dataset.sub); });
on('#frameOut', 'click', function () { var f = document.querySelector('section.tab.on iframe'); if (f) window.open(f.contentWindow.location.href.replace('embed=1&', '').replace('?embed=1', '?'), '_blank'); });
on('#sbOpen', 'click', function () { q('#app').classList.add('menu'); movePill(); });
on('#sbVeil', 'click', function () { q('#app').classList.remove('menu'); });
on('#sbFold', 'click', function () { var folded = q('#app').classList.toggle('folded'); keep('toolsFolded', folded ? '1' : ''); setTimeout(movePill, 20); });

/* ---------------------------------------------------------------- choices: project, language, look, motion */
function fillWs() {
  var sel = q('#wsSel'); sel.textContent = '';
  WS.forEach(function (w) { var o = document.createElement('option'); o.value = w.path; o.textContent = w.title || w.path; o.selected = w.path === ws; sel.appendChild(o); });
  if (!WS.length) { var none = document.createElement('option'); none.textContent = tr('لا مشروع مفتوح'); none.value = ''; sel.appendChild(none); }
  q('#wsPath').textContent = ws; q('#wsPath').title = ws;
}
function setWs(path) {
  ws = path; keep('toolsWs', ws); fillWs();
  var frame = document.querySelector('#tab-animate iframe'); if (frame) frame.remove();
  openTab(tab);
}
on('#wsSel', 'change', function () { setWs(this.value); });
on('#langSel', 'change', function () { setLang(this.value); });
function setLang(next) {
  lang = next; UI.set('lang', lang); _applyLangSafe();
  api('/tools/api/ui-lang', { method: 'POST', body: { lang: lang } }, function (err, response) {
    if (err || response.s !== 200) toast(tr('تعذر حفظ اللغة — أعد المحاولة'), true);
  });
}
function showChoices() {
  var theme = { auto: ['auto', 'المظهر: حسب النظام'], light: ['sun', 'المظهر: فاتح'], dark: ['moon', 'المظهر: داكن'] }[UI.theme], b = q('#themeBtn'), m = q('#motionBtn');
  b.innerHTML = icon(theme[0]); b.title = tr(theme[1]); b.setAttribute('aria-label', b.title);
  m.classList.toggle('on', UI.motion === 'full'); m.title = tr(UI.motion === 'full' ? 'الحركة: كاملة' : 'الحركة: هادئة'); m.setAttribute('aria-label', m.title);
}
function nextTheme() { UI.set('theme', { auto: 'light', light: 'dark', dark: 'auto' }[UI.theme]); toast(q('#themeBtn').title); }
function nextMotion() { UI.set('motion', UI.motion === 'full' ? 'calm' : 'full'); toast(q('#motionBtn').title); }
on('#themeBtn', 'click', nextTheme); on('#motionBtn', 'click', nextMotion);
UI.onChange(function () { showChoices(); if (UI.lang !== lang) { lang = UI.lang; _applyLangSafe(); } });

function openProject() {
  ask(tr('فتح مشروع جديد'), '', 'C:\\Users\\me\\my-game').then(function (p) {
    if (!p) return;
    api('/tools/api/workspaces/add', { method: 'POST', body: { path: p } }, function (e, x) {
      if (failed(e, x, 'تعذر فتح المشروع')) return;
      WS = x.j.workspaces || WS; setWs((WS.find(function (w) { return w.path === p; }) || WS[WS.length - 1] || { path: p }).path); toast('تم فتح المشروع');
    });
  });
}
function downloadZip() { if (!ws) { toast('اختر مساحة عمل', true); return; } window.open(forWs('/tools/zip'), '_blank'); }
on('#openProjBtn', 'click', openProject); on('#zipBtn', 'click', downloadZip);

/* ---------------------------------------------------------------- overview */
/** Counts a number up to its value. */
function countUp(el, to, write) {
  var from = Number(el.dataset.now || 0), t0 = performance.now(); el.dataset.now = to;
  if (UI.motion === 'calm' || from === to || document.hidden) { el.textContent = write(to); return; }
  (function step(t) { var k = Math.min(1, (t - t0) / 700), e = 1 - Math.pow(1 - k, 3); el.textContent = write(from + (to - from) * e); if (k < 1 && Number(el.dataset.now) === to) requestAnimationFrame(step); })(t0);
}
var healthFailTold = false;
function loadHealth() {
  api('/tools/api/health', null, function (e, x) {
    if (e || x.s !== 200) {
      if (!healthFailTold) { toast('تعذر جلب مؤشرات الصحة — سنعيد المحاولة تلقائياً', true); healthFailTold = true; }
      return;
    }
    healthFailTold = false;
    var h = x.j, box = q('#healthCards'), whole = function (n) { return String(Math.round(n)); }, gb = function (n) { return (n / 1024).toFixed(1) + ' GB'; };
    var items = [
      ['وقت التشغيل', h.uptime_sec, function (s) { return Math.floor(s / 3600) + ':' + String(Math.floor(s % 3600 / 60)).padStart(2, '0') + ' h'; }],
      ['ذاكرة النظام الحرة', h.free_mem_mb, gb, 1 - h.free_mem_mb / h.total_mem_mb], ['الذاكرة (RSS)', h.rss_mb, function (n) { return whole(n) + ' MB'; }, h.rss_mb / 2048],
      ['الأنوية', h.cpus, whole], ['مساحات العمل', h.workspaces, whole], ['وكلاء يعملون', h.auto_agents_running, whole], ['Node', null, function () { return h.node; }],
    ];
    if (box.children.length !== items.length) box.innerHTML = items.map(function (it, i) { return '<div class="card stat" style="--i:' + i + '"><div class="k"></div><div class="v"></div>' + (it[3] === undefined ? '' : '<div class="m"><i style="width:0"></i></div>') + '</div>'; }).join('');
    items.forEach(function (it, i) {
      var card = box.children[i]; card.children[0].textContent = tr(it[0]);
      if (it[1] === null) card.children[1].textContent = it[2](); else countUp(card.children[1], it[1], it[2]);
      if (it[3] !== undefined) requestAnimationFrame(function () { card.querySelector('.m i').style.width = Math.max(2, Math.min(100, it[3] * 100)) + '%'; });
    });
  });
}
/** Animated models walk across the greeting, and the newest results are listed. */
function loadParade() {
  api('/tools/api/assets/gallery', null, function (e, x) {
    if (e || x.s !== 200) return;
    var walkers = x.j.glbs.filter(function (g) { return g.joints > 0 && g.clips.length > 0 && !g.problem && !g.hidden; }).slice(0, 5), box = q('#parade'); box.textContent = '';
    q('#quickModels').textContent = tr('{n} مجسم: عاين واربط بالوكيل', { n: x.j.visible_glbs });
    walkers.forEach(function (m, i) {
      var w = document.createElement('i'); w.title = m.name.replace(/\.glb$/i, ''); w.dataset.raw = ''; w.style.cssText = '--d:' + (i / walkers.length) + ';--t:' + (24 + i * 1.5) + 's;--s:' + (0.9 + (i % 3) * 0.12) + 's';
      w.onclick = function () { viewAsset(m); }; box.appendChild(w); thumb(w, m);
    });
  });
  api('/tools/api/animate/jobs', null, function (e, x) {
    var done = e || x.s !== 200 ? [] : x.j.jobs.filter(function (j) { return j.status === 'done'; }).slice(0, 12), box = q('#recent');
    q('#recentCard').hidden = done.length === 0; box.textContent = '';
    done.forEach(function (j) {
      var card = make('<button type="button" class="rcard" data-raw><span class="thumb">' + icon('motion') + '</span><b></b><small></small></button>');
      card.children[1].textContent = j.name; card.children[2].textContent = tr('{n} حركة', { n: j.result.clips.length });
      card.onclick = function () { showModel(j.name, '/tools/api/animate/file?id=' + encodeURIComponent(j.id), [{ icon: 'down', text: tr('تنزيل'), run: function () { location.href = '/tools/api/animate/file?download=1&id=' + encodeURIComponent(j.id); } }]); };
      box.appendChild(card); thumb(card.firstChild, { abs: j.out, size: j.result.bytes, mtime: j.finished, file: '/tools/api/animate/file?id=' + encodeURIComponent(j.id) });
    });
  });
}
var acTouched = false;
['#acEnabled', '#acRetries', '#acMinutes'].forEach(function (s) { on(s, 'input', function () { acTouched = true; }); });
function acRender() {
  if (!ws) return;
  api(forWs('/tools/api/auto-continue'), null, function (e, x) {
    if (e || x.s !== 200) return;
    var s = x.j;
    if (!acTouched) { q('#acEnabled').checked = !!s.enabled; q('#acRetries').value = s.retries; q('#acMinutes').value = s.minutes; }
    var st = { idle: 'خامل', waiting: 'بانتظار تجدد الحدود', fired: 'استؤنف تلقائياً', exhausted: 'انتهت المحاولات', disabled: 'معطّل' }, waiting = s.status === 'waiting' && s.remainingMs != null;
    q('#acStatus').textContent = tr(st[s.status] || s.status) + (s.model ? ' — ' + s.model : '') + (s.lastMessage ? ' | ' + s.lastMessage : '') + ' | ' + ltr(s.used + '/' + s.retries);
    q('#acCountdown').textContent = waiting ? String(Math.floor(s.remainingMs / 60000)).padStart(2, '0') + ':' + String(Math.floor(s.remainingMs % 60000 / 1000)).padStart(2, '0') : '';
    q('#acCancel').style.display = waiting ? '' : 'none';
  });
}
on('#acSave', 'click', function () {
  api(forWs('/tools/api/auto-continue'), { method: 'POST', body: { enabled: q('#acEnabled').checked, retries: Number(q('#acRetries').value) || 1, minutes: Number(q('#acMinutes').value) || 60 } }, function (e, x) {
    if (!failed(e, x, 'فشل الحفظ')) { acTouched = false; toast('حُفظ إعداد الاستئناف'); } acRender();
  });
});
on('#acCancel', 'click', function () { api(forWs('/tools/api/auto-continue'), { method: 'POST', body: { action: 'cancel' } }, acRender); });

/* What the agent can use in a session. The explanations come from the tool catalogue. */
var TOOL_GROUPS = [
  ['مجسمات وحركة', ['auto_animate', 'blender_code', 'blender_rig_animate', 'blender_studio_detail', 'blender_pbr_bake', 'blender_lod_pack', 'asset_pipeline', 'mesh_retopo_sculpt', 'studio_painter']],
  ['فحص وجودة', ['asset_inspect', 'blender_turntable', 'mesh_topology_audit', 'render_audit', 'visual_eye', 'scene_world_audit', 'physics_and_camera_audit', 'godot_scene_audit', 'godot_verify', 'game_playtest', 'verify_project', 'security_scan']],
  ['ألعاب وعوالم', ['game_build_guide', 'game_scaffold', 'world_realism_architect', 'sfx_generate', 'studio_toolbox', 'mesh_forge_3d', 'sculpt_retopo_3d', 'uv_pbr_3d', 'rig_anim_3d', 'world_terrain_3d', 'lighting_shader_3d', 'vfx_particles_3d', 'physics_ai_3d', 'camera_cine_3d', 'engine_opt_3d', 'art_atlas_2d', 'world_fx_2d']],
  ['مشروع وفريق', ['memory', 'context_loop', 'project_stats', 'cleanup_project', 'stack_commands', 'parallel_team', 'auto_agent', '/docs', '/review', '/er', '/verify', '/team', '/memory']],
];
var TOOL_NOTES = {
  auto_animate: 'يحوّل أي مجسم ساكن إلى مجسم متحرك: هيكل عظمي ملائم للجسم وحتى 16 حركة مفحوصة', studio_toolbox: 'ترسانة 250 أداة: 55 أداة نواة + 156 أداة 3D (80%) + 39 أداة 2D (20%) بلا قيود تصميم',
  '/docs': 'توليد README.md تلقائياً من بنية المشروع', '/review': 'مراجعة ذاتية لآخر التعديلات وإصلاح ما يُكتشف', '/er': 'مخطط قاعدة البيانات ER بصيغة Mermaid', '/verify': 'تشغيل التحقق الثلاثي وإصلاح كل فشل حتى النجاح', '/team': 'تفويض هدف لفريق الوكلاء المتوازي المتخصص', '/memory': 'عرض ذاكرة المشروع الدائمة',
};
var toolGroup = 0;
function drawToolChips() {
  q('#toolGroups').textContent = ''; q('#toolChips').textContent = '';
  TOOL_GROUPS.forEach(function (g, i) { var b = document.createElement('button'); b.type = 'button'; b.className = i === toolGroup ? 'on' : ''; b.textContent = tr(g[0]); b.onclick = function () { toolGroup = i; drawToolChips(); }; q('#toolGroups').appendChild(b); });
  TOOL_GROUPS[toolGroup][1].forEach(function (name) {
    var b = document.createElement('button'); b.type = 'button'; b.className = 'chip code'; b.dataset.raw = ''; b.textContent = name; b.title = TOOL_NOTES[name] ? tr(TOOL_NOTES[name]) : aboutTool(name);
    b.onclick = function () { if (name === 'auto_animate') openTab('animate'); else copy(name, tr('نُسخ اسم الأداة: {n}', { n: name })); }; q('#toolChips').appendChild(b);
  });
}
onLang(drawToolChips);
LOADERS.overview = function () { loadHealth(); loadParade(); acRender(); withCatalog(drawToolChips); };
onLang(function () { fillWs(); if (tab === 'overview') { loadHealth(); loadParade(); acRender(); } });
setInterval(function () { if (!document.hidden && tab === 'overview') { loadHealth(); } }, 15000);
setInterval(function () { if (!document.hidden && tab === 'overview') acRender(); }, 5000);
