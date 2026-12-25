/** Tools Hub, part 7: quick search (Ctrl K) over pages, actions, tools and models; then the page starts. */
var palItems = [], palAt = 0, palFrom = null;
function palSources() {
  var list = [];
  Object.keys(PAGES).forEach(function (k) { var item = document.querySelector('#tabs [data-t="' + k + '"] use'); list.push({ group: 'الصفحات', icon: item ? item.getAttribute('href').slice(3) : 'home', text: PAGES[k][lang][0], note: PAGES[k][lang][1], more: k + ' ' + PAGES[k].en[0] + ' ' + PAGES[k].ar[0] + ' ' + PAGES[k].zh[0], run: function () { openTab(k); } }); });
  [['folderplus', 'فتح مشروع جديد', openProject, 'open project'], ['down', 'تحميل المشروع ZIP', downloadZip, 'download zip'], ['chat', 'المحادثة', function () { window.open('/', '_blank'); }, 'chat home'], ['auto', 'تبديل المظهر', nextTheme, 'theme dark light'], ['waves', 'تبديل مقدار الحركة', nextMotion, 'motion animation calm'],
    ['key', 'المحركات والمفاتيح', function () { openTab('tripo', 'setup'); }, 'blender godot tripo key engines'], ['image', 'الصور المولدة', function () { openTab('tripo', 'images'); }, 'generated images'], ['book', 'كتيب تعليمات 3D', function () { openGuide(); }, 'prompt guide'],
    ['pen', 'العربية', function () { setLang('ar'); }, 'arabic language'], ['pen', 'English', function () { setLang('en'); }, 'language'], ['pen', '中文', function () { setLang('zh'); }, 'chinese language'],
  ].forEach(function (a) { list.push({ group: 'إجراءات', icon: a[0], text: tr(a[1]), note: '', more: a[1] + ' ' + a[3], run: a[2] }); });
  WS.forEach(function (w) { list.push({ group: 'المشاريع', icon: 'folder', text: w.title || w.path, note: w.path, more: w.path, run: function () { setWs(w.path); } }); });
  if (catalog) catalog.tools.forEach(function (t) { var w = words3(t); list.push({ group: 'الأدوات', icon: 'kit', text: w[0], note: t.id, more: t.id.replace(/_/g, ' ') + ' ' + t.titleEn + ' ' + t.titleAr + ' ' + t.titleZh, run: function () { openTool(t); } }); });
  ALL_GLBS.forEach(function (g) { list.push({ group: 'المجسمات', icon: g.clips.length ? 'motion' : 'cube', text: plain(g), note: groupName(g.group), more: g.rel, run: function () { viewAsset(g); } }); });
  return list;
}
/** Marks the parts of a text that match the typed words. */
function lit(text, words) {
  var low = text.toLowerCase(), cuts = [];
  words.forEach(function (w) { var i = low.indexOf(w); if (i !== -1) cuts.push([i, i + w.length]); }); cuts.sort(function (a, b) { return a[0] - b[0]; });
  var out = '', at = 0; cuts.forEach(function (c) { if (c[0] < at) return; out += esc(text.slice(at, c[0])) + '<mark>' + esc(text.slice(c[0], c[1])) + '</mark>'; at = c[1]; });
  return out + esc(text.slice(at));
}
function palDraw() {
  var words = q('#palQ').value.trim().toLowerCase().split(/\s+/).filter(Boolean), box = q('#palList'), count = {}, last = '';
  palItems = palSources().map(function (it) { var name = it.text.toLowerCase(), all = (it.text + ' ' + it.note + ' ' + it.more).toLowerCase(); if (!words.every(function (w) { return all.indexOf(w) !== -1; })) return null; it.rank = words.length ? (name.indexOf(words[0]) === 0 ? 0 : name.indexOf(words[0]) !== -1 ? 1 : 2) : 0; return it; }).filter(Boolean);
  var order = ['الصفحات', 'إجراءات', 'المشاريع', 'الأدوات', 'المجسمات']; palItems.sort(function (a, b) { return order.indexOf(a.group) - order.indexOf(b.group) || a.rank - b.rank; });
  palItems = palItems.filter(function (it) { count[it.group] = (count[it.group] || 0) + 1; return count[it.group] <= (words.length ? 8 : it.group === 'الأدوات' || it.group === 'المجسمات' ? 0 : 20); });
  box.textContent = ''; palAt = 0;
  palItems.forEach(function (it, i) {
    if (it.group !== last) { last = it.group; var h = document.createElement('h4'); h.dataset.raw = ''; h.textContent = tr(it.group) + (count[it.group] > 8 && words.length ? ' · ' + count[it.group] : ''); box.appendChild(h); }
    var b = make('<button type="button" class="pitem' + (i === 0 ? ' at' : '') + '" role="option" data-raw tabindex="-1">' + icon(it.icon) + '<span>' + lit(it.text, words) + '</span><small>' + lit(it.note, words) + '</small></button>'); b.dataset.i = i; b.onclick = function () { palRun(i); }; b.onmousemove = function () { palMove(i, true); }; box.appendChild(b);
  });
  if (!palItems.length) { box.innerHTML = '<p class="note" style="padding:18px;text-align:center"></p>'; box.firstChild.textContent = tr('لا نتائج'); }
}
function palMove(i, quiet) { if (!palItems.length) return; palAt = (i + palItems.length) % palItems.length; document.querySelectorAll('.pitem').forEach(function (n) { var at = Number(n.dataset.i) === palAt; n.classList.toggle('at', at); if (at && !quiet) n.scrollIntoView({ block: 'nearest' }); }); }
function palRun(i) { var it = palItems[i]; palClose(); if (it) it.run(); }
function palOpen() {
  palFrom = document.activeElement; q('#palBg').classList.add('on'); q('#palQ').value = ''; q('#palQ').focus(); palDraw();
  withCatalog(function () { if (palIsOpen()) palDraw(); });
  if (!ALL_GLBS.length) api('/tools/api/assets/gallery', null, function (e, x) { if (e || x.s !== 200) return; ALL_GLBS = x.j.glbs || []; if (palIsOpen()) palDraw(); });
}
function palIsOpen() { return q('#palBg').classList.contains('on'); }
function palClose() { q('#palBg').classList.remove('on'); if (palFrom && palFrom.isConnected) palFrom.focus({ preventScroll: true }); }
on('#palBtn', 'click', palOpen); on('#palQ', 'input', palDraw); on('#palBg', 'click', function (e) { if (e.target === this) palClose(); });
on('#palQ', 'keydown', function (e) { if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); palMove(palAt + (e.key === 'ArrowDown' ? 1 : -1)); } if (e.key === 'Enter') { e.preventDefault(); palRun(palAt); } });
document.addEventListener('keydown', function (e) {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); if (palIsOpen()) palClose(); else palOpen(); return; }
  if (e.key !== 'Escape') return;
  if (palIsOpen()) palClose();
  else if (q('#modalBg').classList.contains('on')) closeModal();
  else if (q('#app').classList.contains('menu')) q('#app').classList.remove('menu');
  else if (window.parent !== window) window.parent.postMessage({ type: 'tools:close' }, location.origin); // the hub lies over the chat
});

/* The badge of the Animation Studio shows how many models are being worked on. */
function watchJobs() {
  api('/tools/api/animate/jobs', null, function (e, x) { var n = e || x.s !== 200 ? 0 : x.j.jobs.filter(function (j) { return j.status === 'queued' || j.status === 'running'; }).length, b = q('#nAnim'); b.hidden = !n; b.textContent = n; setTimeout(watchJobs, document.hidden ? 20000 : n ? 2500 : 9000); });
}

/* Texts that are added later are translated a moment after they appear. */
var _langBusy = false;
var _langTimer = null;
var _langRoots = new Set();
var _langObserver;
var _applyLangSafe = function () {
  if (_langBusy) return;
  _langBusy = true;
  try { applyLang(); } finally { if (_langObserver) _langObserver.takeRecords(); _langBusy = false; }
};
_langObserver = new MutationObserver(function (muts) {
  if (lang === 'ar' || _langBusy) return;
  muts.forEach(function (m) {
    if (m.type === 'characterData' && m.target.parentElement) _langRoots.add(m.target.parentElement);
    m.addedNodes.forEach(function (n) { var el = n.nodeType === 1 ? n : n.parentElement; if (el) _langRoots.add(el); });
  });
  if (!_langRoots.size || _langTimer !== null) return;
  _langTimer = setTimeout(function () {
    _langTimer = null;
    var roots = Array.from(_langRoots); _langRoots.clear();
    if (lang === 'ar') return;
    _langBusy = true;
    try {
      roots.forEach(function (el) {
        if (!el.isConnected || roots.some(function (other) { return other !== el && other.contains(el); })) return;
        trNode(el); el.querySelectorAll('*').forEach(trNode);
      });
    } finally { _langObserver.takeRecords(); _langBusy = false; /* our own translations are not observed */ }
  }, 60);
});
_langObserver.observe(document.body, { childList: true, characterData: true, subtree: true });
window.addEventListener('pagehide', function () { clearTimeout(_langTimer); _langTimer = null; _langRoots.clear(); _langObserver.disconnect(); });
window.addEventListener('pageshow', function () { _langObserver.observe(document.body, { childList: true, characterData: true, subtree: true }); });

if (keep('toolsFolded')) q('#app').classList.add('folded');
fillWs(); fileButtons(); _applyLangSafe(); started = true; fromHash(); loadGuardian(); watchJobs();
