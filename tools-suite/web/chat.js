/**
 * Additions to the chat page: Build Mode, 3D Assets, Animation Studio and Tools Hub as
 * entries of the application's own "More" menu, their dialogs, and Arabic tooltips.
 *
 * Nothing floats over the chat: the entries appear only inside the menu, and the dialogs are
 * built when they are first opened. Texts follow the language of the page at once.
 */
(function () {
  if (window.__dshToolsLoaded) return;
  window.__dshToolsLoaded = true;

  /* ---------------------------------------------------------------- texts */
  var TEXT = {
    ar: {
      more: 'المزيد', menuBuild: 'وضع البناء', menuAssets: 'أصول 3D (معرض GLB)', menuAnimate: 'استوديو الحركة', menuHub: 'مركز الأدوات', close: 'إغلاق', cancel: 'إلغاء',
      assetsTitle: 'أصول 3D — الربط ومعرض مجسمات GLB', linkOn: 'مربوط مع الذكاء الاصطناعي (مفعّل)', linkOff: 'ربط الأصول مع الذكاء الاصطناعي (مغلق)', searchPh: 'ابحث في مجسمات GLB بالاسم…',
      optAll: 'الكل', optMoving: 'المتحركة', optStill: 'الساكنة', optVis: 'الظاهرة للنموذج', optHid: 'المخفية عن النموذج', unhideAll: 'إظهار الكل', loading: 'جارٍ تحميل المعرض…', galleryErr: 'تعذر تحميل معرض الأصول', noMatch: 'لا توجد مجسمات مطابقة',
      hidden: 'مخفي', old: 'صيغة قديمة', animate: 'حرّكه', motion: 'استوديو الحركة', hide: 'أخفه عن النموذج', show: 'أظهره للنموذج', use: 'أضفه إلى رسالتي', del: 'حذف من القرص', tris: 'مثلث',
      assetsHint: 'الذكاء الاصطناعي لا يستخدم هذه الأصول في أي طلب إلا عند تفعيل «ربط الأصول» هنا أو ذكرها صراحةً في رسالتك. أي مجسم تُخفيه أو تحذفه يتجاوزه النموذج تلقائياً.',
      stats: '{n} مجسم · {v} ظاهر · {h} مخفي', linked: 'تم ربط الأصول — النموذج يرى الآن {v} مجسم', unlinked: 'تم فصل الأصول — النموذج لن يستخدم الأصول الجاهزة إلا بطلب صريح', failed: 'لم يتم ذلك: {e}', shownAll: 'أُعيد إظهار جميع المجسمات', hid: 'تم إخفاء المجسم — سيتجاوزه النموذج', shown: 'تم إظهار المجسم للنموذج',
      deleted: 'تم حذف المجسم نهائياً: {n}', confirmDel: 'حذف المجسم «{n}» نهائياً من القرص؟', useText: 'استخدم هذا المجسم الجاهز: {p}', used: 'أُضيف المجسم إلى رسالتك', noChat: 'افتح محادثة أولًا',
      buildTitle: 'وضع البناء — اختر المحرك أو بيئة 3D', buildSet: 'وضع البناء: {n} — أُرسل التوجيه للوكيل', buildReady: 'وضع البناء: {n} — التوجيه جاهز في خانة الكتابة، راجعه ثم أرسله', buildOff: 'أُلغي وضع البناء',
    },
    en: {
      more: 'More', menuBuild: 'Build Mode', menuAssets: '3D Assets (GLB Gallery)', menuAnimate: 'Animation Studio', menuHub: 'Tools Hub', close: 'Close', cancel: 'Cancel',
      assetsTitle: '3D Assets — Link & GLB Gallery', linkOn: 'Linked to AI (Enabled)', linkOff: 'Link 3D Assets to AI (Off)', searchPh: 'Search GLB models by name…',
      optAll: 'All', optMoving: 'Animated', optStill: 'Still', optVis: 'Visible to AI', optHid: 'Hidden from AI', unhideAll: 'Show All', loading: 'Loading the gallery…', galleryErr: 'Failed to load asset gallery', noMatch: 'No matching models',
      hidden: 'hidden', old: 'old format', animate: 'Animate', motion: 'Animation Studio', hide: 'Hide from AI', show: 'Show to AI', use: 'Add to my message', del: 'Delete from disk', tris: 'tris',
      assetsHint: 'The AI never uses these ready-made assets on any request unless you enable "Link 3D Assets" here or mention them explicitly in your prompt. Any GLB you hide or delete is automatically skipped by the model.',
      stats: '{n} models · {v} visible · {h} hidden', linked: '3D Assets linked — the AI now sees {v} models', unlinked: '3D Assets unlinked — the AI will not use ready-made assets unless requested', failed: 'That did not work: {e}', shownAll: 'All models are visible again', hid: 'Model hidden — the AI will skip it', shown: 'Model restored — visible to the AI',
      deleted: 'Model deleted: {n}', confirmDel: 'Delete “{n}” from the disk for good?', useText: 'Use this ready-made model: {p}', used: 'The model was added to your message', noChat: 'Open a chat first',
      buildTitle: 'Build Mode — Choose Engine or 3D Pipeline', buildSet: 'Build Mode: {n} — instruction sent to the agent', buildReady: 'Build Mode: {n} — the instruction is in the message box, check it and send it', buildOff: 'Build Mode disabled',
    },
    zh: {
      more: '更多', menuBuild: '构建模式', menuAssets: '3D 资产（GLB 图库）', menuAnimate: '动画工作室', menuHub: '工具中心', close: '关闭', cancel: '取消',
      assetsTitle: '3D 资产 — 链接与 GLB 模型图库', linkOn: '已链接至 AI（已启用）', linkOff: '将 3D 资产链接至 AI（已关闭）', searchPh: '按名称搜索 GLB 模型…',
      optAll: '全部', optMoving: '有动画', optStill: '静态', optVis: '对模型可见', optHid: '对模型隐藏', unhideAll: '全部显示', loading: '正在加载图库…', galleryErr: '加载资产图库失败', noMatch: '没有匹配的模型',
      hidden: '已隐藏', old: '旧格式', animate: '制作动画', motion: '动画工作室', hide: '对 AI 隐藏', show: '向 AI 显示', use: '加入我的消息', del: '从磁盘删除', tris: '三角面',
      assetsHint: '除非您在此启用「链接 3D 资产」或在提示词中明确说明，否则 AI 不会在任何请求中使用这些现成资产。您隐藏或删除的任何 GLB 模型都会被模型自动跳过。',
      stats: '共 {n} 个 · 可见 {v} · 已隐藏 {h}', linked: '已链接 3D 资产 — AI 当前可见 {v} 个模型', unlinked: '已断开 3D 资产链接 — 除非明确要求，AI 将不使用现成资产', failed: '操作未完成：{e}', shownAll: '已重新显示全部模型', hid: '已隐藏模型 — AI 将自动跳过它', shown: '已恢复显示 — AI 现在可见',
      deleted: '已删除模型：{n}', confirmDel: '确定从磁盘永久删除“{n}”？', useText: '使用这个现成模型：{p}', used: '已将模型加入消息', noChat: '请先打开对话',
      buildTitle: '构建模式 — 选择引擎或 3D 管线', buildSet: '构建模式：{n} — 已发送指令给代理', buildReady: '构建模式：{n} — 指令已填入输入框，请查看后发送', buildOff: '已关闭构建模式',
    },
  };
  function lang() {
    var l = String(document.documentElement.lang || '').slice(0, 2).toLowerCase();
    return TEXT[l] ? l : document.documentElement.dir === 'rtl' ? 'ar' : 'en';
  }
  function t(key, vars) { return (TEXT[lang()][key] || key).replace(/\{(\w)\}/g, function (m, k) { return vars && vars[k] !== undefined ? vars[k] : m; }); }
  function mine(message) { var p = String(message).split(' / '), last = p[p.length - 1]; return p.length < 2 || !/[\u0600-\u06ff]/.test(last) ? String(message) : lang() === 'ar' ? last : p.slice(0, -1).join(' / '); }

  /* ---------------------------------------------------------------- small helpers */
  var $ = function (id) { return document.getElementById(id); };
  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  var DRAW = {
    build: '<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.1-3.1a5.5 5.5 0 0 1-7.4 7.4l-6.6 6.6a2.1 2.1 0 0 1-3-3l6.6-6.6a5.5 5.5 0 0 1 7.4-7.4z"/>',
    assets: '<path d="M12 2.7 20.5 7v10L12 21.3 3.5 17V7zM3.5 7 12 11.6 20.5 7M12 11.6v9.7"/>',
    animate: '<circle cx="13.6" cy="4.7" r="1.9"/><path d="M12.8 8.4 9.6 13l3.6 2.3-1.4 5M9.6 13l-3.9 4.7M8 9.8l4.8-1.4 2.7 3 3 .3"/>',
    hub: '<rect x="3.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="13.5" width="7" height="7" rx="1.5"/>',
    x: '<path d="M6 6l12 12M18 6 6 18"/>', eye: '<path d="M2.5 12S6 5.8 12 5.8 21.5 12 21.5 12 18 18.2 12 18.2 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/>',
    off: '<path d="M4 4l16 16M9.6 6.1A9.6 9.6 0 0 1 12 5.8c6 0 9.5 6.2 9.5 6.2a17 17 0 0 1-2.7 3.3M6.4 7.9A16.6 16.6 0 0 0 2.5 12S6 18.2 12 18.2a9 9 0 0 0 4-.9"/>',
    chat: '<path d="M4 6.5A2.5 2.5 0 0 1 6.5 4h11A2.5 2.5 0 0 1 20 6.5v7a2.5 2.5 0 0 1-2.5 2.5H11l-4.5 4v-4A2.5 2.5 0 0 1 4 13.5zM12 7.3v5.4M9.3 10h5.4"/>',
    bin: '<path d="M4.5 7h15M9.5 6.8V4.5h5v2.3M6.5 7.2l.9 12.3h9.2l.9-12.3M10.2 11v5M13.8 11v5"/>',
    three: '<path d="M12 3 21 19.5H3zM12 19.5 7.5 11.2h9z"/>', godot: '<path d="M7 7V4.6l2.5 1.2L12 3.6l2.5 2.2L17 4.6V7M5 9.5H3.2v4.3H5M19 9.5h1.8v4.3H19M5 8.6a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v7a4.2 4.2 0 0 1-4.2 4.2H9.2A4.2 4.2 0 0 1 5 15.6zM7.4 16.3h2.2v1.2h4.8v-1.2h2.2"/><circle cx="9.2" cy="12" r="1"/><circle cx="14.8" cy="12" r="1"/>',
    blender: '<circle cx="13.8" cy="13.5" r="5.2"/><circle cx="13.8" cy="13.5" r="1.9"/><path d="M3.5 12.6h5.5M5.2 7.5l5.4 2.8M5.8 18.2l4.1-3.1"/>', mixed: '<path d="M12 3 20 7.5 12 12 4 7.5zM4 12l8 4.5 8-4.5M4 16.5 12 21l8-4.5"/>',
    rpg2d: '<path d="M12 3l6.5 4.2v7.6L12 21l-6.5-6.2V7.2zM12 7.5 15 12l-3 4.5L9 12z"/>', auto: '<path d="M3.5 12a8.5 8.5 0 1 0 2.6-6.1L3.5 8.3M3.5 3.5v4.8h4.8"/>',
  };
  function icon(name) { return '<svg class="ic" viewBox="0 0 24 24">' + DRAW[name] + '</svg>'; }
  function make(html) { var d = document.createElement('div'); d.innerHTML = html; return d.firstElementChild; }
  function save(key, value) { try { localStorage.setItem(key, value); } catch (e) { /* storage is blocked: the choice lasts for this visit */ } }
  function read(key) { try { return localStorage.getItem(key); } catch (e) { return null; /* storage is blocked */ } }
  function api(path, body) {
    return fetch(path, body === undefined ? {} : { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }).then(function (r) {
      return r.json().then(function (j) { if (!r.ok) throw new Error(mine(j.error || r.status)); return j; });
    });
  }
  var noteTimer = 0;
  function note(text, bad) {
    var n = $('tools-assets-note'); if (!n) { n = make('<div id="tools-assets-note" class="dst" role="status" dir="auto"></div>'); document.body.appendChild(n); }
    clearTimeout(noteTimer); n.classList.remove('on'); void n.offsetWidth; n.textContent = text; n.className = 'dst on' + (bad ? ' bad' : ''); noteTimer = setTimeout(function () { n.classList.remove('on'); }, bad ? 6500 : 4200);
  }

  /* ---------------------------------------------------------------- the message box */
  /** The visible editor of the chat: a rich text field, or a plain one in older builds. */
  function composer() {
    var all = document.querySelectorAll('[role="textbox"][contenteditable="true"], textarea');
    for (var i = all.length - 1; i >= 0; i--) if (all[i].offsetParent !== null && !all[i].closest('.dst')) return all[i];
    return null;
  }
  function draftOf(box) { return (box.tagName === 'TEXTAREA' ? box.value : box.innerText).trim(); }
  /** Puts text at the start or the end of the message; an existing draft is kept. */
  function write(box, text, atStart) {
    box.focus();
    if (box.tagName === 'TEXTAREA') {
      var old = box.value, next = old.trim() === '' ? text : atStart ? text + '\n\n' + old : old + '\n' + text;
      Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set.call(box, next); box.dispatchEvent(new Event('input', { bubbles: true })); return;
    }
    var had = draftOf(box) !== '', range = document.createRange(), sel = window.getSelection(); range.selectNodeContents(box); range.collapse(atStart); sel.removeAllRanges(); sel.addRange(range);
    var data = new DataTransfer(); data.setData('text/plain', had ? (atStart ? text + '\n\n' : '\n' + text) : text);
    // The editor reads a paste event and keeps line breaks; insertText is the way out when it does not.
    var taken = !box.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }));
    if (!taken) document.execCommand('insertText', false, data.getData('text/plain').replace(/\s*\n\s*/g, ' '));
  }
  function sendButton(box) {
    for (var up = box.parentElement; up && up !== document.body; up = up.parentElement) {
      var found = Array.from(up.querySelectorAll('button')).find(function (b) { return /^(send|إرسال|发送)/i.test((b.getAttribute('aria-label') || '').trim()) || b.type === 'submit'; });
      if (found) return found;
    }
    return null;
  }
  /** Writes an instruction and sends it; with a draft in the box the user sends it. Resolves to 'sent', 'ready' or 'none'. */
  function instruct(text) {
    var box = composer(); if (!box) return Promise.resolve('none');
    var clean = draftOf(box) === ''; write(box, text, true);
    return new Promise(function (resolve) {
      var tries = 0;
      (function look() { var b = clean ? sendButton(box) : null; if (b && !b.disabled) { b.click(); resolve('sent'); return; } if (!clean || ++tries > 12) { resolve('ready'); return; } setTimeout(look, 80); })();
    });
  }

  /* ---------------------------------------------------------------- Tools Hub and Animation Studio over the chat */
  function isDark() { return document.body.hasAttribute('data-ds-dark-theme') || document.documentElement.hasAttribute('data-ds-dark-theme'); }
  function openHub(page, params) {
    var o = $('tools-overlay'), more = params ? '?' + new URLSearchParams(params) : '';
    if (!o) {
      o = make('<div id="tools-overlay" class="dst"><div class="frame"><iframe id="tools-frame" title="Tools Hub" allow="fullscreen; clipboard-write"></iframe></div><button type="button" class="dsh-btn close" id="tools-close">' + icon('x') + '</button></div>');
      document.body.appendChild(o); $('tools-close').onclick = closeHub; o.onclick = function (e) { if (e.target === o) closeHub(); };
    }
    $('tools-close').title = t('close'); $('tools-close').setAttribute('aria-label', t('close'));
    // The hub takes over the look and the language of the chat.
    $('tools-frame').src = '/tools?theme=' + (isDark() ? 'dark' : 'light') + '&lang=' + lang() + '&t=' + Date.now() + '#' + (page || 'overview') + more;
    o.classList.add('on'); document.documentElement.style.overflow = 'hidden';
  }
  function closeHub() { var o = $('tools-overlay'); if (!o || !o.classList.contains('on')) return; o.classList.remove('on'); document.documentElement.style.overflow = ''; $('tools-frame').src = 'about:blank'; pollJobs(); }
  window.addEventListener('message', function (e) { if (e.origin === location.origin && e.data && e.data.type === 'tools:close') closeHub(); });

  /* ---------------------------------------------------------------- 3D assets */
  var linked = false, glbs = [], group = 'all', shown = null, names = null;
  function groupName(g) { return names ? names.groupLabel(g, lang()) : g; }
  function openAssets() {
    var m = $('tools-assets-modal');
    if (!m) {
      m = make('<div id="tools-assets-modal" class="dsh-modal-bg dst"><div class="dsh-modal-panel" role="dialog" aria-modal="true"><div class="dsh-mhead"><span class="t" id="dsh-assets-title"></span><label class="aswitch" id="dsh-assets-switch"><input type="checkbox" id="dsh-assets-link-cb"><i></i><span id="dsh-assets-link-txt"></span></label><button type="button" class="dsh-btn icon" id="dsh-assets-close">' + icon('x') + '</button></div>'
        + '<div class="abar"><input type="search" class="ainput" id="dsh-assets-search" autocomplete="off"><select class="aselect" id="dsh-assets-filter"><option value="all"></option><option value="moving"></option><option value="still"></option><option value="visible"></option><option value="hidden"></option></select><button type="button" class="dsh-btn" id="dsh-assets-unhide-all"></button><span id="dsh-assets-stats"></span></div><div id="dsh-assets-groups"></div>'
        + '<div class="abody"><div class="agrid" id="dsh-assets-grid"></div><div class="aprev" id="dsh-assets-preview"><iframe id="dsh-prev-frame" title="3D" allow="fullscreen"></iframe><div class="apbar" id="dsh-prev-bar"></div></div></div><div class="ahint" id="dsh-assets-hint"></div></div></div>');
      document.body.appendChild(m); m.onclick = function (e) { if (e.target === m) closeAssets(); }; $('dsh-assets-close').onclick = closeAssets;
      $('dsh-assets-link-cb').onchange = function () { var want = this.checked; api('/tools/api/assets/link', { linked: want }).then(function (j) { take(j); note(linked ? t('linked', { v: j.visible_glbs }) : t('unlinked')); }).catch(oops); };
      var typing = 0; $('dsh-assets-search').oninput = function () { clearTimeout(typing); typing = setTimeout(drawAssets, 120); }; $('dsh-assets-filter').onchange = drawAssets;
      $('dsh-assets-unhide-all').onclick = function () { api('/tools/api/assets/hide', { action: 'unhide_all' }).then(function (j) { take(j); note(t('shownAll')); }).catch(oops); };
      import('/tools/web/clips.js').then(function (mod) { names = mod; drawAssets(); });
    }
    m.classList.add('on'); assetTexts();
    if (!glbs.length) $('dsh-assets-grid').innerHTML = '<div class="aempty"><div class="dst-wait"></div>' + esc(t('loading')) + '</div>';
    api('/tools/api/assets/gallery').then(take).catch(function () { $('dsh-assets-grid').innerHTML = '<div class="aempty">' + esc(t('galleryErr')) + '</div>'; });
    $('dsh-assets-search').focus({ preventScroll: true });
  }
  function closeAssets() { var m = $('tools-assets-modal'); if (!m) return; m.classList.remove('on'); showAsset(null); }
  function oops(e) { note(t('failed', { e: e.message }), true); syncLink(); }
  function take(j) { linked = !!j.linked; glbs = Array.isArray(j.glbs) ? j.glbs : glbs; syncLink(); drawAssets(); }
  function syncLink() {
    document.querySelectorAll('[data-dsh-dot="assets"]').forEach(function (d) { d.classList.toggle('on', linked); });
    if (!$('dsh-assets-link-cb')) return; $('dsh-assets-link-cb').checked = linked; $('dsh-assets-switch').classList.toggle('on', linked); $('dsh-assets-link-txt').textContent = t(linked ? 'linkOn' : 'linkOff');
  }
  function assetTexts() {
    var m = $('tools-assets-modal'); if (!m) return; m.dir = lang() === 'ar' ? 'rtl' : 'ltr';
    $('dsh-assets-title').textContent = t('assetsTitle'); $('dsh-assets-close').title = t('close'); $('dsh-assets-search').placeholder = t('searchPh'); $('dsh-assets-unhide-all').textContent = t('unhideAll'); $('dsh-assets-hint').textContent = t('assetsHint');
    ['optAll', 'optMoving', 'optStill', 'optVis', 'optHid'].forEach(function (k, i) { $('dsh-assets-filter').options[i].textContent = t(k); }); syncLink(); drawAssets();
  }
  function size(b) { return '\u2066' + (b >= 1048576 ? (b / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(b / 1024)) + ' KB') + '\u2069'; }
  function short(n) { return '\u2066' + (n >= 1e6 ? (n / 1e6).toFixed(1) + 'M' : n >= 1e3 ? Math.round(n / 1e3) + 'k' : n) + '\u2069'; }
  function drawAssets() {
    var grid = $('dsh-assets-grid'); if (!grid || !glbs.length) return;
    var words = $('dsh-assets-search').value.toLowerCase().split(/\s+/).filter(Boolean), pick = $('dsh-assets-filter').value, hiddenCount = glbs.filter(function (g) { return g.hidden; }).length, order = names ? names.GROUP_ORDER : [];
    $('dsh-assets-stats').textContent = t('stats', { n: glbs.length, v: glbs.length - hiddenCount, h: hiddenCount }); $('dsh-assets-unhide-all').style.display = hiddenCount ? '' : 'none';
    var found = glbs.filter(function (g) { if (pick === 'visible' && g.hidden || pick === 'hidden' && !g.hidden || pick === 'moving' && !g.clips.length || pick === 'still' && g.clips.length) return false; var all = (g.rel + ' ' + groupName(g.group)).toLowerCase(); return words.every(function (w) { return all.indexOf(w) !== -1; }); });
    var groups = order.filter(function (k) { return found.some(function (g) { return g.group === k; }); }); if (group !== 'all' && groups.indexOf(group) === -1) group = 'all';
    $('dsh-assets-groups').textContent = ''; ['all'].concat(groups).forEach(function (k) { var b = document.createElement('button'); b.type = 'button'; b.className = k === group ? 'on' : ''; b.innerHTML = esc(k === 'all' ? t('optAll') : groupName(k)) + ' <small>' + (k === 'all' ? found.length : found.filter(function (g) { return g.group === k; }).length) + '</small>'; b.onclick = function () { group = k; drawAssets(); }; $('dsh-assets-groups').appendChild(b); });
    var rank = function (g) { return (g.problem ? 1000 : 0) + (g.group === 'tests' ? 500 : 0) + order.indexOf(g.group) * 2 + (g.clips.length ? 0 : 1); };
    var list = found.filter(function (g) { return group === 'all' || g.group === group; }).sort(function (a, b) { return rank(a) - rank(b); }); grid.textContent = '';
    if (!list.length) { grid.innerHTML = '<div class="aempty">' + esc(t('noMatch')) + '</div>'; return; }
    list.forEach(function (g, i) {
      var card = make('<div class="acard' + (g.hidden ? ' hidden' : '') + (shown && shown.abs === g.abs ? ' now' : '') + '" tabindex="0" role="button"><span class="athumb">' + icon('assets') + '</span><div class="aname"><bdi></bdi></div><div class="arel"></div><div class="aacts"></div></div>'), acts = card.lastChild;
      card.style.setProperty('--i', i); card.title = g.rel; card.dataset.abs = g.abs; card.querySelector('bdi').textContent = g.name.replace(/\.\w+$/, ''); card.querySelector('.arel').textContent = [g.tris ? short(g.tris) + ' ' + t('tris') : '', size(g.size)].filter(Boolean).join(' · ');
      if (g.problem || g.hidden || g.clips.length) { var tag = make('<span class="atag' + (g.problem ? ' old' : g.hidden ? ' dim' : '') + '"></span>'); tag.textContent = g.problem ? t('old') : g.hidden ? t('hidden') : g.clips.length; card.appendChild(tag); }
      function act(name, key, fn, cls) { var b = document.createElement('button'); b.type = 'button'; b.className = cls || ''; b.title = t(key); b.setAttribute('aria-label', b.title); b.innerHTML = icon(name); b.onclick = function (e) { e.stopPropagation(); fn(g); }; acts.appendChild(b); }
      act('chat', 'use', useAsset); if (!g.problem) act('animate', g.clips.length ? 'motion' : 'animate', animateAsset); act(g.hidden ? 'eye' : 'off', g.hidden ? 'show' : 'hide', hideAsset); act('bin', 'del', deleteAsset, 'del');
      card.onclick = function () { showAsset(g); }; card.onkeydown = function (e) { if (e.key === 'Enter' && e.target === card) showAsset(g); }; grid.appendChild(card);
      import('/tools/web/thumbs.js').then(function (mod) { mod.showThumb(card.firstChild, g); });
    });
  }
  function useAsset(g) { var box = composer(); if (!box) { note(t('noChat'), true); return; } closeAssets(); write(box, t('useText', { p: g.abs }), false); note(t('used')); }
  function animateAsset(g) { closeAssets(); openHub('animate', { abs: g.abs }); }
  function hideAsset(g) { api('/tools/api/assets/hide', { abs: g.abs, hidden: !g.hidden }).then(function (j) { take(j); note(t(g.hidden ? 'shown' : 'hid')); }).catch(oops); }
  function deleteAsset(g) { confirmBox(t('confirmDel', { n: g.name }), t('del')).then(function (yes) { if (yes) api('/tools/api/assets/delete', { abs: g.abs }).then(function (j) { if (shown && shown.abs === g.abs) showAsset(null); take(j); note(t('deleted', { n: g.name })); }).catch(oops); }); }
  /** Shows a model beside the list, with what can be done with it. */
  function showAsset(g) {
    shown = g; var box = $('dsh-assets-preview'); if (!box) return; box.classList.toggle('on', !!g);
    document.querySelectorAll('#dsh-assets-grid .acard').forEach(function (c) { c.classList.toggle('now', !!g && c.dataset.abs === g.abs); });
    if (!g) { $('dsh-prev-frame').src = 'about:blank'; return; }
    $('dsh-prev-frame').src = '/tools/glb-viewer?theme=' + (isDark() ? 'dark' : 'light') + '&lang=' + encodeURIComponent(lang()) + '&name=' + encodeURIComponent(g.name.replace(/\.\w+$/, '')) + '&url=' + encodeURIComponent('/tools/api/assets/file?abs=' + encodeURIComponent(g.abs));
    var bar = $('dsh-prev-bar'); bar.textContent = ''; [['chat', 'use', useAsset, ' accent'], g.problem ? null : ['animate', g.clips.length ? 'motion' : 'animate', animateAsset, ''], ['x', 'close', function () { showAsset(null); }, '']].forEach(function (a) { if (!a) return; var b = make('<button type="button" class="dsh-btn' + a[3] + '">' + icon(a[0]) + '<span></span></button>'); b.lastChild.textContent = t(a[1]); b.onclick = function () { a[2](g); }; bar.appendChild(b); });
  }
  function confirmBox(text, label) {
    return new Promise(function (resolve) {
      var m = make('<div class="dsh-modal-bg dst on" style="z-index:9998"><div class="dsh-modal-panel" role="alertdialog" style="width:min(420px,92vw);padding:18px;gap:14px"><p style="margin:0;font-size:13.5px;line-height:1.8" dir="auto"></p><div style="display:flex;gap:8px"><button type="button" class="dsh-btn" style="color:var(--dst-bad);border-color:var(--dst-bad)"></button><button type="button" class="dsh-btn"></button></div></div></div>'), b = m.querySelectorAll('button');
      m.dir = lang() === 'ar' ? 'rtl' : 'ltr'; m.querySelector('p').textContent = text; b[0].textContent = label; b[1].textContent = t('cancel'); function end(v) { m.remove(); resolve(v); } b[0].onclick = function () { end(true); }; b[1].onclick = function () { end(false); }; m.onclick = function (e) { if (e.target === m) end(false); }; m.onkeydown = function (e) { if (e.key === 'Escape') { e.stopPropagation(); end(false); } }; document.body.appendChild(m); b[1].focus();
    });
  }

  /* ---------------------------------------------------------------- build mode */
  var MODES = window.__DSH_BUILD_MODES, mode = MODES.en[read('dsh-build-mode')] ? read('dsh-build-mode') : 'off', LOOK = { three: ['three', 'var(--dst-text)'], godot: ['godot', 'var(--dst-text)'], blender: ['blender', 'var(--dst-text)'], mixed: ['mixed', 'var(--dst-text)'], rpg2d: ['rpg2d', 'var(--dst-text)'], off: ['auto', 'var(--dst-text)'] };
  function openBuild() {
    var m = $('tools-build');
    if (!m) { m = make('<div id="tools-build" class="dsh-modal-bg dst"><div class="dsh-modal-panel" role="dialog" aria-modal="true"><div class="dsh-mhead"><span class="t" id="dsh-build-title"></span><button type="button" class="dsh-btn icon" id="tools-build-x">' + icon('x') + '</button></div><div class="bbody"></div></div></div>'); document.body.appendChild(m); m.onclick = function (e) { if (e.target === m) closeBuild(); }; $('tools-build-x').onclick = closeBuild; }
    m.classList.add('on'); buildTexts(); var now = m.querySelector('.now') || m.querySelector('.bopt'); now.focus({ preventScroll: true });
  }
  function closeBuild() { var m = $('tools-build'); if (m) m.classList.remove('on'); }
  function buildTexts() {
    var m = $('tools-build'); if (!m) return; m.dir = lang() === 'ar' ? 'rtl' : 'ltr'; $('dsh-build-title').textContent = t('buildTitle'); $('tools-build-x').title = t('close'); var body = m.querySelector('.bbody'); body.textContent = '';
    Object.keys(LOOK).forEach(function (k, i) { var w = MODES[lang()][k], b = make('<button type="button" class="bopt' + (k === mode ? ' now' : '') + '" data-mode="' + k + '"><span class="n">' + icon(LOOK[k][0]) + '<span></span></span><span class="d"></span></button>'); b.style.setProperty('--c', LOOK[k][1]); b.style.setProperty('--i', i); b.querySelector('.n span').textContent = w.title; b.querySelector('.d').textContent = w.desc; b.onclick = function () { chooseMode(k); }; body.appendChild(b); });
  }
  function chooseMode(k) {
    var w = MODES[lang()][k]; closeBuild();
    instruct(k === 'off' ? w.prompt : w.prompt + ' ' + (window.__DSH_BUILD_PROTOCOL || '')).then(function (how) {
      if (how === 'none') { note(t('noChat'), true); return; }
      mode = k; save('dsh-build-mode', k); document.querySelectorAll('[data-dsh-dot="build"]').forEach(function (d) { d.classList.toggle('on', k !== 'off'); });
      note(how === 'ready' ? t('buildReady', { n: w.name || w.title }) : k === 'off' ? t('buildOff') : t('buildSet', { n: w.name }));
    });
  }

  /* ---------------------------------------------------------------- entries of the "More" menu */
  var working = 0;
  /** How many models are being animated; shown as a number in the menu. */
  function pollJobs() { fetch('/tools/api/animate/jobs').then(function (r) { return r.json(); }).then(function (j) { working = (j.jobs || []).filter(function (x) { return x.status === 'queued' || x.status === 'running'; }).length; document.querySelectorAll('[data-dsh-dot="animate"]').forEach(markJobs); }).catch(function () { working = 0; /* the server is restarting */ }); }
  function markJobs(d) { d.classList.toggle('on', working > 0); d.classList.add('num'); d.textContent = working || ''; }
  function entries() {
    return [
      { id: 'build', label: t('menuBuild'), on: mode !== 'off', run: openBuild }, { id: 'assets', label: t('menuAssets'), on: linked, run: openAssets },
      { id: 'animate', label: t('menuAnimate'), on: working > 0, run: function () { openHub('animate'); } }, { id: 'hub', label: t('menuHub'), on: false, run: function () { openHub(); } },
    ];
  }
  function closeMenus() {
    var pop = $('dsh-more-popover'), more = $('dsh-more-btn'); if (pop) pop.classList.remove('on'); if (more) more.setAttribute('aria-expanded', 'false');
    // The application closes its own menu on Escape. Our listener below ignores events made by scripts, so this ends here.
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', keyCode: 27, which: 27, bubbles: true, cancelable: true }));
  }
  function row(entry, nativeClass) {
    var wrap = make('<div class="tools-menu-wrap"><button type="button" role="menuitem"><span class="tools-menu-ic"></span><span class="tools-menu-lbl"></span><span class="tools-menu-dot"></span></button></div>'), b = wrap.firstChild, dot = b.lastChild;
    wrap.dataset.dshToolId = entry.id; b.dataset.dshToolBtn = entry.id; b.className = ('tools-menu-item ' + (nativeClass || '')).trim(); b.firstChild.innerHTML = '<svg viewBox="0 0 24 24">' + DRAW[entry.id] + '</svg>'; b.children[1].textContent = entry.label; dot.dataset.dshDot = entry.id; dot.classList.toggle('on', entry.on); if (entry.id === 'animate') markJobs(dot);
    b.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); closeMenus(); setTimeout(entry.run, 40); }); return wrap;
  }
  /** The menu that holds the settings of the application, whatever the language. */
  function isNativeMoreMenu(menu) {
    return menu.id !== 'dsh-more-popover' && Array.from(menu.querySelectorAll('[role="menuitem"]')).some(function (i) { return /^settings|إعدادات|设置/i.test((i.textContent || '').trim()); });
  }
  function fillNativeMenu() {
    document.querySelectorAll('[role="menu"]').forEach(function (menu) {
      if (menu.querySelector('[data-dsh-tools-sep]') || !menu.getClientRects().length || !isNativeMoreMenu(menu)) return;
      var place = menu.querySelector('[class*="viewport"]') || menu.querySelector('[role="presentation"]') || menu, first = menu.querySelector('[role="menuitem"]'), sep = make('<div class="tools-menu-sep" data-dsh-tools-sep="1"></div>');
      place.appendChild(sep); entries().forEach(function (e) { place.appendChild(row(e, first ? String(first.className || '') : '')); }); pollJobs();
    });
  }
  /** Builds without an account menu get a "More" button of their own above the settings button. */
  function ownMoreButton() {
    var have = $('dsh-more-btn');
    if (document.querySelector('button[aria-label="Account menu"], button[aria-haspopup="menu"][data-signed-out]')) { if (have) have.remove(); return; }
    if (have && have.isConnected) return;
    var settings = document.querySelector('button[aria-haspopup="dialog"]'), foot = settings && settings.parentElement; if (!foot || !foot.parentElement) return;
    var b = make('<button type="button" id="dsh-more-btn" aria-haspopup="menu" aria-expanded="false"><span class="tools-menu-ic"><svg viewBox="0 0 24 24" style="fill:currentColor;stroke:none"><circle cx="5" cy="12" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="19" cy="12" r="1.8"/></svg></span><span class="tools-menu-lbl"></span></button>'); b.lastChild.textContent = t('more');
    b.onclick = function (e) {
      e.preventDefault(); e.stopPropagation(); var pop = $('dsh-more-popover'); if (!pop) { pop = make('<div id="dsh-more-popover" role="menu"></div>'); document.body.appendChild(pop); }
      if (pop.classList.contains('on')) { pop.classList.remove('on'); b.setAttribute('aria-expanded', 'false'); return; }
      pop.textContent = ''; pop.dir = lang() === 'ar' ? 'rtl' : 'ltr'; entries().forEach(function (x) { pop.appendChild(row(x)); }); var r = b.getBoundingClientRect(); pop.style.left = Math.max(12, Math.min(r.left, innerWidth - 240)) + 'px'; pop.style.bottom = (innerHeight - r.top + 6) + 'px'; pop.classList.add('on'); b.setAttribute('aria-expanded', 'true'); pollJobs();
    };
    foot.parentElement.insertBefore(b, foot);
  }

  /* ---------------------------------------------------------------- Arabic for a few English tooltips of the application */
  var TIPS = {
    'read only': 'قراءة فقط',
    'compact older conversation history': 'ضغط السياق — يلخّص الرسائل القديمة لتتحرر مساحة الذاكرة وتستمر المحادثة لأطول',
    'download this session log as a zip archive': 'تنزيل سجل الجلسة — يحفظ كل ما جرى في هذه المحادثة كملف مضغوط ZIP',
    'record feedback about this session': 'تقييم الجلسة — سجّل رأيك في جودة الردود لتتحسن الإجابات',
    'set or view the goal for a long-running task': 'هدف طويل المدى — تحدد هدفاً فيعمل الوكيل جولات متتابعة تلقائياً حتى إنجازه أو إيقافه',
    'switch the permission preset (sandbox mode + approval policy)': 'نمط الأذونات — يضبط عزل الأوامر (الصندوق الرملي) ومتى يطلب الوكيل موافقتك قبل التنفيذ',
    'enter or leave plan mode': 'وضع التخطيط — يعدّ الوكيل خطة ويعرضها عليك للموافقة قبل تنفيذ أي تغيير',
    'اختر النموذج لهذه المحادثة': 'اختيار النموذج — بدّل الذكاء الاصطناعي الذي يرد في هذه المحادثة',
  };
  /** Only what was added to the page is looked at, so long chats cost nothing. */
  function translateTips(root) {
    var list = root.querySelectorAll ? [root].concat(Array.from(root.querySelectorAll('*'))) : []; if (list.length > 4000) list = list.slice(0, 4000);
    list.forEach(function (el) {
      if (el.children.length === 0 && el.textContent.length < 130) { var said = TIPS[el.textContent.trim().toLowerCase()]; if (said) el.textContent = said; }
      var tip = el.getAttribute('title'); if (tip && TIPS[tip.toLowerCase()]) el.setAttribute('title', TIPS[tip.toLowerCase()]);
    });
  }

  /* ---------------------------------------------------------------- start */
  var fresh = new Set([document.body]), timer = null;
  function tick() {
    timer = null; fillNativeMenu(); ownMoreButton();
    var roots = Array.from(fresh); fresh.clear();
    if (lang() === 'ar') roots.forEach(function (r) { if (r.isConnected && !(r.closest && r.closest('.dst'))) translateTips(r); });
  }
  new MutationObserver(function (list) { list.forEach(function (m) { m.addedNodes.forEach(function (n) { if (n.nodeType === 1) fresh.add(n); }); }); if (timer === null && fresh.size) timer = setTimeout(tick, 60); }).observe(document.body, { childList: true, subtree: true });
  new MutationObserver(function () {
    fresh.add(document.body); if (timer === null) timer = setTimeout(tick, 60); assetTexts(); buildTexts();
    var more = $('dsh-more-btn'); if (more) more.lastChild.textContent = t('more'); document.querySelectorAll('[data-dsh-tool-btn]').forEach(function (b) { b.children[1].textContent = t({ build: 'menuBuild', assets: 'menuAssets', animate: 'menuAnimate', hub: 'menuHub' }[b.dataset.dshToolBtn]); });
  }).observe(document.documentElement, { attributes: true, attributeFilter: ['lang', 'dir'] });
  document.addEventListener('click', function (e) { var pop = $('dsh-more-popover'), b = $('dsh-more-btn'); if (pop && pop.classList.contains('on') && !pop.contains(e.target) && (!b || !b.contains(e.target))) { pop.classList.remove('on'); if (b) b.setAttribute('aria-expanded', 'false'); } });
  document.addEventListener('keydown', function (e) { if (e.key !== 'Escape' || !e.isTrusted) return; if (shown) { showAsset(null); return; } closeHub(); closeAssets(); closeBuild(); var pop = $('dsh-more-popover'); if (pop) pop.classList.remove('on'); });
  fetch('/tools/api/assets/paths?quick=1').then(function (r) { return r.json(); }).then(function (j) { linked = !!j.linked; syncLink(); }).catch(function () { /* the dot is set when the gallery opens */ });
  timer = setTimeout(tick, 60);
})();
