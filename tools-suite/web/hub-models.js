/** Tools Hub, part 4: 3D assets — moving gallery, plan, generated pictures, engines and keys. */
var ALL_GLBS = [], glbGroup = 'all', glbLoaded = false, groupName = function (g) { return g; };
import('/tools/web/clips.js').then(function (m) { groupName = function (g) { return m.groupLabel(g, lang); }; groupName.order = m.GROUP_ORDER; if (glbLoaded) renderGlbGallery(); });

/* ---------------------------------------------------------------- sub pages */
function openSub(name) {
  var page = q('#sub-' + (name || 'gallery')) ? name || 'gallery' : 'gallery';
  document.querySelectorAll('#subs3d button').forEach(function (b) { b.classList.toggle('on', b.dataset.sub === page); });
  document.querySelectorAll('.sub-page').forEach(function (s) { s.classList.toggle('on', s.id === 'sub-' + page); });
  if (page === 'gallery') loadAssets(); if (page === 'plan') { loadTripo(); loadCap(); } if (page === 'images') loadGenImages(); if (page === 'setup') { loadEngines(); loadTripoKey(); loadImgGen(); }
}
document.querySelectorAll('#subs3d button').forEach(function (b) { b.onclick = function () { history.replaceState(null, '', '#tripo/' + b.dataset.sub); openSub(b.dataset.sub); }; });
LOADERS.tripo = openSub;

/* ---------------------------------------------------------------- gallery */
var plain = function (g) { return g.name.replace(/\.\w+$/, ''); };
function shownGlbs() {
  var words = q('#glbGallerySearch').value.toLowerCase().split(/\s+/).filter(Boolean), pick = q('#glbGalleryFilter').value, sort = q('#glbGallerySort').value, order = groupName.order || [];
  var list = ALL_GLBS.filter(function (g) {
    if (pick === 'visible' && g.hidden || pick === 'hidden' && !g.hidden || pick === 'moving' && !g.clips.length || pick === 'still' && g.clips.length) return false;
    var text = (g.rel + ' ' + groupName(g.group)).toLowerCase(); return words.every(function (w) { return text.indexOf(w) !== -1; });
  });
  var weight = function (g) { return (g.problem ? 100 : 0) + (g.group === 'tests' ? 50 : 0) + order.indexOf(g.group); };
  return { all: list, list: list.filter(function (g) { return glbGroup === 'all' || g.group === glbGroup; }).sort(sort === 'name' ? function (a, b) { return a.name.localeCompare(b.name); } : sort === 'new' ? function (a, b) { return b.mtime - a.mtime; } : sort === 'light' ? function (a, b) { return a.size - b.size; } : function (a, b) { return weight(a) - weight(b) || (b.clips.length > 0) - (a.clips.length > 0); }) };
}
function renderGlbGallery() {
  var found = shownGlbs(), grid = q('#glbGalleryGrid'), hidden = ALL_GLBS.filter(function (g) { return g.hidden; }).length, order = groupName.order || [];
  q('#glbGalleryStats').textContent = tr('{n} مجسم · {v} ظاهر · {h} مخفي', { n: ALL_GLBS.length, v: ALL_GLBS.length - hidden, h: hidden }); q('#glbUnhideAllBtn').style.display = hidden ? '' : 'none';
  var chips = q('#glbGroups'), groups = order.filter(function (k) { return found.all.some(function (g) { return g.group === k; }); }); if (glbGroup !== 'all' && groups.indexOf(glbGroup) === -1) glbGroup = 'all'; chips.textContent = '';
  ['all'].concat(groups).forEach(function (k) { var b = document.createElement('button'), n = k === 'all' ? found.all.length : found.all.filter(function (g) { return g.group === k; }).length; b.type = 'button'; b.className = 'chip' + (k === glbGroup ? ' on' : ''); b.dataset.raw = ''; b.innerHTML = esc(k === 'all' ? tr('الكل') : groupName(k)) + ' <small>' + n + '</small>'; b.onclick = function () { glbGroup = k; renderGlbGallery(); }; chips.appendChild(b); });
  grid.textContent = '';
  if (!found.list.length) { grid.innerHTML = '<p class="note" style="grid-column:1/-1;padding:24px;text-align:center"></p>'; grid.firstChild.textContent = tr('لا توجد مجسمات مطابقة'); return; }
  found.list.forEach(function (g, i) {
    var card = make('<div class="gcard' + (g.hidden ? ' off' : '') + '" data-raw tabindex="0" role="button"><span class="thumb">' + icon('cube') + '</span><span class="n"><bdi></bdi></span><span class="d"></span><span class="acts"></span></div>'), acts = card.querySelector('.acts');
    card.style.setProperty('--i', i); card.title = g.rel; card.querySelector('bdi').textContent = plain(g);
    card.querySelector('.d').textContent = [g.tris ? tr('{n} مثلث', { n: ltr(short(g.tris)) }) : '', fmtBytes(g.size)].filter(Boolean).join(' · ');
    var tag = g.problem ? '<span class="tag old">' + esc(tr(g.problem === 'gltf-1' ? 'صيغة قديمة' : 'ملف تالف')) + '</span>' : g.hidden ? '<span class="tag dim">' + icon('eyeoff') + esc(tr('مخفي')) + '</span>' : g.clips.length ? '<span class="tag">' + icon('motion') + g.clips.length + '</span>' : ''; if (tag) card.appendChild(make(tag));
    function act(name, title, fn, kind) { var b = document.createElement('button'); b.type = 'button'; b.title = tr(title); b.setAttribute('aria-label', b.title); b.className = kind || ''; b.innerHTML = icon(name); b.onclick = function (e) { e.stopPropagation(); fn(); }; acts.appendChild(b); }
    if (!g.problem) act('motion', g.clips.length ? 'افتح في استوديو الحركة' : 'حرّك هذا المجسم', function () { openTab('animate', null, { abs: g.abs }); });
    act(g.hidden ? 'eye' : 'eyeoff', g.hidden ? 'أظهره للنموذج' : 'أخفه عن النموذج', function () { hideGlb(g); }); act('copy', 'نسخ المسار', function () { copy(g.abs, tr('نُسخ المسار')); }); act('bin', 'حذف من القرص', function () { deleteGlb(g); }, 'del');
    card.onclick = function () { viewAsset(g, found.list); }; card.onkeydown = function (e) { if (e.key === 'Enter' && e.target === card) viewAsset(g, found.list); };
    grid.appendChild(card); thumb(card.firstChild, g);
  });
}
/** Opens a model of the gallery in the large viewer; with a list, arrows lead to its neighbours. */
function viewAsset(g, list) {
  var at = list ? list.indexOf(g) : -1, step = function (d) { return at < 0 || list.length < 2 ? null : { icon: 'chev', text: d > 0 ? tr('التالي') : tr('السابق'), run: function () { viewAsset(list[(at + d + list.length) % list.length], list); } }; };
  showModel(plain(g), '/tools/api/assets/file?abs=' + encodeURIComponent(g.abs), [step(-1), step(1), g.problem ? null : { icon: 'motion', text: tr(g.clips.length ? 'استوديو الحركة' : 'حرّك هذا المجسم'), run: function () { closeModal(); openTab('animate', null, { abs: g.abs }); } }, { icon: 'copy', text: tr('نسخ المسار'), run: function () { copy(g.abs, tr('نُسخ المسار')); } }]);
  if (at >= 0 && list.length > 1) { var b = q('#modalTools').children, turn = lang === 'ar'; b[0].querySelector('.ic').style.transform = turn ? '' : 'rotate(180deg)'; b[1].querySelector('.ic').style.transform = turn ? 'rotate(180deg)' : ''; }
}
function hideGlb(g) {
  api('/tools/api/assets/hide', { method: 'POST', body: { abs: g.abs, hidden: !g.hidden } }, function (e, x) { if (failed(e, x, 'تعذر تحديث حالة الأصل')) return; ALL_GLBS = x.j.glbs || []; renderGlbGallery(); toast(g.hidden ? 'تم إظهار المجسم للنموذج' : 'تم إخفاء المجسم — سيتجاوزه النموذج'); });
}
function deleteGlb(g) {
  sure(tr('حذف «{n}» نهائياً من القرص؟ لا يمكن التراجع عن هذا.', { n: g.name }), 'حذف نهائي').then(function (yes) { if (yes) api('/tools/api/assets/delete', { method: 'POST', body: { abs: g.abs } }, function (e, x) { if (failed(e, x, 'تعذر الحذف')) return; ALL_GLBS = x.j.glbs || []; renderGlbGallery(); toast(tr('حُذف المجسم نهائياً: {n}', { n: g.name })); }); });
}
function updateLinkUi(linked) { q('#assetsLinkToggle').checked = !!linked; q('#assetsLinkLabel').textContent = tr(linked ? 'مربوط مع الذكاء الاصطناعي (مفعّل)' : 'غير مربوط (الذكاء الاصطناعي يتجاوز الأصول)'); q('#assetsLinkLabel').className = linked ? 'good' : ''; }
function loadAssets() {
  if (!glbLoaded) q('#glbGalleryGrid').innerHTML = Array.from({ length: 12 }, function () { return '<div class="ui-skel" style="height:206px"></div>'; }).join('');
  api('/tools/api/assets/paths', null, function (e, x) {
    if (failed(e, x)) return;
    var scans = x.j.scans || [], wrap = q('#assetsList'); ALL_GLBS = x.j.glbs || []; glbLoaded = true; updateLinkUi(x.j.linked); renderGlbGallery(); wrap.textContent = '';
    scans.forEach(function (s) {
      var row = make('<div class="folder" data-raw><span class="path"></span><span class="note" style="flex:1"></span></div>'); row.firstChild.textContent = s.path; row.firstChild.title = s.path;
      row.lastChild.textContent = (s.embedded ? tr('الحزمة المدمجة') + ' · ' : '') + tr('{m} مجسم · {i} صورة', { m: s.models, i: s.images }) + ' · ' + fmtBytes(s.total_bytes);
      if (!s.embedded) { var b = make('<button type="button" class="ui-btn small"></button>'); b.textContent = tr('إزالة من القائمة'); b.onclick = function () { api('/tools/api/assets/paths', { method: 'POST', body: { remove: true, path: s.path } }, function (e2, x2) { if (!failed(e2, x2)) loadAssets(); }); }; row.appendChild(b); }
      wrap.appendChild(row);
    });
    q('#assetsMeta').textContent = tr('{n} مجلد', { n: scans.length });
  });
}
on('#assetsLinkToggle', 'change', function () {
  api('/tools/api/assets/link', { method: 'POST', body: { linked: this.checked } }, function (e, x) { if (failed(e, x, 'فشل تحديث حالة الربط')) { loadAssets(); return; } updateLinkUi(x.j.linked); toast(x.j.linked ? tr('تم ربط الأصول — النموذج يرى {n} مجسم', { n: x.j.visible_glbs }) : 'تم فصل الأصول — النموذج لن يستخدم الأصول الجاهزة'); });
});
var glbTyping = 0;
on('#glbGallerySearch', 'input', function () { clearTimeout(glbTyping); glbTyping = setTimeout(renderGlbGallery, 130); }); on('#glbGalleryFilter', 'change', renderGlbGallery); on('#glbGallerySort', 'change', renderGlbGallery);
on('#glbUnhideAllBtn', 'click', function () { api('/tools/api/assets/hide', { method: 'POST', body: { action: 'unhide_all' } }, function (e, x) { if (failed(e, x, 'تعذر إظهار الكل')) return; ALL_GLBS = x.j.glbs || []; renderGlbGallery(); toast('أُعيد إظهار جميع المجسمات'); }); });
on('#assetsAddBtn', 'click', function () {
  var v = q('#assetsPathInput').value.trim(); if (!v) { toast('أدخل مسار مجلد أولاً', true); return; }
  api('/tools/api/assets/paths', { method: 'POST', body: { path: v } }, function (e, x) { if (failed(e, x)) return; toast('أُضيف المجلد'); q('#assetsPathInput').value = ''; loadAssets(); });
});
onLang(function () { if (tab === 'tripo') openSub(document.querySelector('#subs3d .on').dataset.sub); });

/* ---------------------------------------------------------------- plan */
function loadTripo() {
  if (!ws) return;
  api(forWs('/tools/api/tripo/plan'), null, function (e, x) {
    if (e || x.s !== 200) return;
    var plan = x.j.plan; q('#tripoPlanWrap').style.display = plan ? 'block' : 'none';
    if (!plan) { q('#tripoMeta').textContent = tr('لا خطة بعد'); return; }
    q('#tripoMeta').textContent = plan.game + ' — ' + ltr(plan.assets.filter(function (a) { return a.status === 'done'; }).length + '/' + plan.assets.length) + ' · ' + tr('السقف {n}', { n: plan.count }); q('#tripoBible').textContent = plan.styleBible;
    fillTable('#tripoTable', plan.assets, function (line, a) {
      line.innerHTML = '<td data-raw></td><td><span class="status ' + esc(a.status) + '"></span></td><td><span class="path" data-raw></span></td><td class="acts"></td>'; line.children[0].textContent = a.name; line.children[1].firstChild.textContent = a.status; line.children[2].firstChild.textContent = a.file || '—';
      if (a.status === 'done' && a.file === undefined) return;
      var b = make('<button type="button" class="ui-btn small"></button>'); b.textContent = tr(a.file ? 'عرض' : 'توليد'); line.lastChild.appendChild(b);
      b.onclick = function () {
        if (a.file) { showModel(a.name, rawUrl(a.file)); return; }
        b.classList.add('busy'); toast('…يجري التوليد عبر الخادم (يتطلب مفتاح Tripo)');
        api(forWs('/tools/api/tripo/generate'), { method: 'POST', body: { name: a.name } }, function (e2, x2) { b.classList.remove('busy'); if (!failed(e2, x2, 'فشل')) toast(tr('تم توليد {n}', { n: a.name })); loadTripo(); });
      };
    }, 'لا نتائج');
  });
}
function loadCap() { if (ws) api(forWs('/tools/api/tripo/settings'), null, function (e, x) { if (!e && x.s === 200) q('#capHard').value = x.j.hardCap === null ? '' : x.j.hardCap; }); }
on('#capSave', 'click', function () { api(forWs('/tools/api/tripo/settings'), { method: 'POST', body: { hardCap: q('#capHard').value === '' ? null : Number(q('#capHard').value) } }, function (e, x) { if (!failed(e, x, 'فشل تثبيت السقف')) toast('ثُبّت السقف الإجباري'); }); });
on('#tripoRefresh', 'click', loadTripo);
on('#tripoPlanBtn', 'click', function () {
  var count = Number(q('#tripoCount').value), assets = [1, 2, 3].map(function (i) { return { name: 'asset-' + i, prompt: 'عنصر نموذجي ' + i + ' بأسلوب اللعبة' }; });
  api(forWs('/tools/api/tripo/plan'), { method: 'POST', body: { game: 'لعبة اختبار', styleBible: 'أسلوب موحد للاختبار: ألوان دافئة، طابع كرتوني بسيط.', count: count, assets: assets } }, function (e, x) { if (!failed(e, x, 'فشل')) toast(tr('خُزّنت خطة اختبار بسقف {n}', { n: count })); loadTripo(); });
});

/* ---------------------------------------------------------------- pictures */
function loadGenImages() {
  if (!ws) return;
  api(forWs('/tools/api/generated-images'), null, function (e, x) {
    if (e || x.s !== 200) return;
    var wrap = q('#genImages'), list = x.j.images || []; wrap.textContent = '';
    list.forEach(function (p) { var a = make('<a target="_blank" data-raw><img loading="lazy" alt=""></a>'); a.href = rawUrl(p); a.title = p; a.firstChild.src = a.href; a.onclick = function (ev) { ev.preventDefault(); var b = openModal(p.split('/').pop(), '<img alt="" style="max-width:100%;display:block;margin:auto;border-radius:10px">', 'wide'); b.firstChild.src = a.href; }; wrap.appendChild(a); });
    if (!list.length) { wrap.innerHTML = '<p class="note" style="grid-column:1/-1"></p>'; wrap.firstChild.textContent = tr('لا صور بعد — ستظهر هنا تلقائياً'); }
  });
}

/* ---------------------------------------------------------------- engines and keys */
var engineTimer = 0;
function loadEngines() {
  api('/tools/api/engines/status', null, function (e, x) {
    if (e || x.s !== 200) return;
    var job = x.j.job, busy = job && job.phase === 'downloading';
    [['blender', x.j.blender || {}], ['godot', x.j.godot || {}]].forEach(function (it) {
      var on_ = it[1].installed, s = q('#' + it[0] + 'State'); s.textContent = on_ ? tr('مثبت') + (it[1].version ? ' — ' + ltr(it[1].version) : '') : tr('غير مثبت'); s.className = 'note' + (on_ ? ' good' : ''); q('#' + it[0] + 'Dl').style.display = on_ ? 'none' : ''; q('#' + it[0] + 'Dl').classList.toggle('busy', !!busy && job.engine === it[0]);
    });
    q('#enginesJob').textContent = !job ? '' : busy ? tr('قيد التنزيل بالخلفية: {n} …', { n: job.engine }) : job.phase === 'error' ? tr('فشل التنزيل: {e}', { e: job.error || '؟' }) : job.phase === 'done' ? tr('اكتمل تنزيل {n}', { n: job.engine }) : '';
    clearTimeout(engineTimer); if (busy) engineTimer = setTimeout(loadEngines, 3000);
  });
}
function engineDownload(engine) { api('/tools/api/engines/download', { method: 'POST', body: { engine: engine } }, function (e, x) { if (failed(e, x, 'تعذر بدء التنزيل')) return; toast(x.j.alreadyInstalled ? tr('{n} مثبت مسبقاً', { n: engine }) : tr('بدأ تنزيل {n} في الخلفية', { n: engine })); loadEngines(); }); }
on('#blenderDl', 'click', function () { engineDownload('blender'); }); on('#godotDl', 'click', function () { engineDownload('godot'); });
on('#recordGameBtn', 'click', function () { if (!ws) { toast('اختر مساحة عمل', true); return; } api('/tools/api/record', { method: 'POST', body: { ws: ws, fps: 30 } }, function (e, x) { if (!failed(e, x, 'تعذر بدء التصوير')) toast(tr('بدأ التصوير — أغلق نافذة اللعبة لإيقافه: {f}', { f: ltr(x.j.video || '') })); }); });
function loadImgGen() {
  api('/tools/api/imggen/settings', null, function (e, x) { if (e || x.s !== 200) return; q('#igUrl').value = x.j.baseUrl; q('#igModel').value = x.j.model; q('#igStatus').textContent = x.j.keyPresent ? tr('مهيأ — {k}', { k: ltr(x.j.keyMasked) }) : tr('بلا مفتاح (سيعمل الوكيل بخيارَي الإرفاق/المباشر ويذكّرك)'); q('#igStatus').className = 'note ' + (x.j.keyPresent ? 'good' : 'warn'); });
}
on('#igSave', 'click', function () { api('/tools/api/imggen/settings', { method: 'POST', body: { baseUrl: q('#igUrl').value.trim() || undefined, model: q('#igModel').value.trim() || undefined, key: q('#igKey').value.trim() } }, function (e, x) { if (failed(e, x, 'فشل الحفظ')) return; q('#igKey').value = ''; toast('حُفظت إعدادات توليد الصور'); loadImgGen(); }); });
on('#igTest', 'click', function () { var r = q('#igResult'); r.className = 'note'; r.textContent = tr('…يجري الاختبار'); api('/tools/api/imggen/key/test', { method: 'POST', body: {} }, function (e, x) { var ok = !e && x.s === 200 && x.j.valid; r.className = 'note ' + (ok ? 'good' : 'bad'); r.textContent = mine((x.j && (x.j.message || x.j.error)) || String(e)); }); });
function loadTripoKey() {
  api('/tools/api/tripo/key', null, function (e, x) { if (e || x.s !== 200) return; var s = x.j; q('#tripoKeyStatus').textContent = s.present ? tr(s.source === 'env' ? 'موجود في بيئة التشغيل — {k}' : 'محفوظ على الجهاز — {k}', { k: ltr(s.masked) }) : tr('لا يوجد مفتاح — الصقه أدناه واحفظه'); q('#tripoKeyStatus').className = 'note ' + (s.present ? 'good' : 'warn'); });
}
on('#tripoKeySave', 'click', function () { var v = q('#tripoKeyInput').value.trim(); if (!v) { toast('الصق المفتاح أولاً', true); return; } api('/tools/api/tripo/key', { method: 'POST', body: { key: v } }, function (e, x) { if (failed(e, x, 'فشل الحفظ')) return; q('#tripoKeyInput').value = ''; toast('حُفظ المفتاح وتفعّل فوراً'); loadTripoKey(); }); });
on('#tripoKeyTest', 'click', function () { var r = q('#tripoKeyResult'), v = q('#tripoKeyInput').value.trim(); r.className = 'note'; r.textContent = tr('…يجري الاختبار'); api('/tools/api/tripo/key/test', { method: 'POST', body: v ? { key: v } : {} }, function (e, x) { var ok = !e && x.s === 200 && x.j.valid; r.className = 'note ' + (ok ? 'good' : 'bad'); r.textContent = mine((x.j && (x.j.message || x.j.error)) || String(e)) + (ok && x.j.balance !== undefined ? ' | ' + tr('الرصيد: {b}', { b: JSON.stringify(x.j.balance) }) : ''); }); });
on('#tripoKeyShow', 'click', function () { var i = q('#tripoKeyInput'), show = i.type === 'password'; i.type = show ? 'text' : 'password'; this.textContent = tr(show ? 'إخفاء' : 'إظهار'); });
