/** Tools Hub, part 2: the open project — files, preview, board, search, versions, Git, agents, API tester and mail. */

/* ---------------------------------------------------------------- files */
var tree = null, openDirs = new Set(), selPath = null, selKind = null, dirty = false;
var IMAGES = /\.(png|jpe?g|webp|gif|svg|avif|bmp|ico)$/i, SOUNDS = /\.(mp3|wav|ogg|m4a|flac)$/i, MOVIES = /\.(mp4|webm|mov)$/i, MODELS = /\.(glb|gltf)$/i;
function rawUrl(p) { return forWs('/tools/preview', '&p=' + encodeURIComponent(p)); }
/** Address of a page of the project; its scripts, pictures and models are found beside it. */
function siteUrl(p) { var w = WS.find(function (x) { return x.path === ws; }); return '/tools/site/' + encodeURIComponent(w ? w.id : '') + '/' + p.replace(/^\/+/, '').split('/').map(encodeURIComponent).join('/'); }
function rememberDirs() { keep('toolsTree:' + ws, JSON.stringify(Array.from(openDirs).slice(0, 300))); }
function loadTree() {
  if (!ws) { q('#tree').innerHTML = '<p class="note" style="padding:10px"></p>'; q('#tree p').textContent = tr('اختر مساحة عمل'); return; }
  api(forWs('/tools/api/files/tree'), null, function (e, x) {
    if (failed(e, x, 'تعذر تحميل الشجرة')) return;
    tree = x.j.tree; try { openDirs = new Set(JSON.parse(keep('toolsTree:' + ws) || '[]')); } catch (err) { openDirs = new Set(); /* an old or damaged note */ }
    drawTree();
  });
}
function sorted(node) { return (node.children || []).slice().sort(function (a, b) { return a.type === b.type ? a.name.localeCompare(b.name) : a.type === 'dir' ? -1 : 1; }); }
/** Draws the visible lines; a filter shows matching files with their folders. */
function drawTree() {
  if (tree === null) return;
  var box = q('#tree'), words = q('#treeQ').value.toLowerCase().split(/\s+/).filter(Boolean), at = box.scrollTop, count = 0; box.textContent = '';
  function fits(n) { return n.type === 'dir' ? sorted(n).some(fits) : words.every(function (w) { return n.path.toLowerCase().indexOf(w) !== -1; }); }
  (function level(node, depth) {
    sorted(node).forEach(function (c) {
      if (words.length && !fits(c) || count > 4000) return;
      count++;
      var dir = c.type === 'dir', open = dir && (words.length > 0 || openDirs.has(c.path)), line = document.createElement('button');
      line.type = 'button'; line.className = 'titem ' + c.type + (open ? ' open' : '') + (c.path === selPath ? ' sel' : ''); line.style.setProperty('--d', depth); line.dataset.raw = ''; line.title = c.path;
      line.setAttribute('role', 'treeitem'); if (dir) line.setAttribute('aria-expanded', String(open));
      line.innerHTML = (dir ? '<svg class="ic tw"><use href="#i-chev"/></svg><svg class="ic fold"><use href="#i-folder"/></svg>' : icon(IMAGES.test(c.name) ? 'image' : MODELS.test(c.name) ? 'cube' : 'file')) + '<bdi></bdi>';
      line.lastChild.textContent = c.name;
      line.onclick = function () {
        if (dir) { if (openDirs.has(c.path)) openDirs.delete(c.path); else openDirs.add(c.path); selPath = c.path; selKind = 'dir'; fileButtons(); rememberDirs(); drawTree(); return; }
        chooseFile(c.path);
      };
      box.appendChild(line); if (open) level(c, depth + 1);
    });
  })(tree, 0);
  if (!count) { box.innerHTML = '<p class="note" style="padding:10px"></p>'; box.firstChild.textContent = tr(words.length ? 'لا نتائج' : 'المجلد فارغ'); }
  box.scrollTop = at;
}
function setDirty(is) { dirty = is; q('#dirty').hidden = !is; }
function fileButtons() { var file = selKind === 'file'; ['#reloadBtn', '#dlFileBtn'].forEach(function (s) { q(s).disabled = !file; }); ['#renameBtn', '#deleteBtn'].forEach(function (s) { q(s).disabled = !selPath; }); if (!file) q('#saveBtn').disabled = true; }
/** Opens a file after asking about changes that were not saved. */
function chooseFile(p) {
  (dirty && p !== selPath ? sure(tr('في الملف المفتوح تغييرات غير محفوظة. هل تتركها؟'), 'ترك التغييرات') : Promise.resolve(true)).then(function (yes) {
    if (!yes) return;
    p.split('/').slice(0, -1).reduce(function (dir, part) { var next = dir ? dir + '/' + part : part; openDirs.add(next); return next; }, ''); rememberDirs();
    selPath = p; selKind = 'file'; setDirty(false); fileButtons(); drawTree(); openFile(p);
  });
}
function openFile(p, line) {
  var ed = q('#editor'), view = q('#viewFile'); q('#editPath').textContent = p; view.textContent = '';
  var picture = IMAGES.test(p) && !/\.svg$/i.test(p) ? 'img' : MODELS.test(p) ? 'iframe' : SOUNDS.test(p) ? 'audio' : MOVIES.test(p) ? 'video' : null;
  view.hidden = picture === null; ed.style.display = picture === null ? '' : 'none'; q('#saveBtn').disabled = true;
  if (picture !== null) {
    var node = document.createElement(picture); if (picture === 'audio' || picture === 'video') node.controls = true;
    node.src = picture === 'iframe' ? '/tools/glb-viewer?name=' + encodeURIComponent(p.split('/').pop()) + '&url=' + encodeURIComponent(rawUrl(p)) : rawUrl(p) + '&t=' + Date.now(); view.appendChild(node); q('#fileInfo').textContent = ''; return;
  }
  api(forWs('/tools/api/files/read', '&p=' + encodeURIComponent(p)), null, function (e, x) {
    if (failed(e, x, 'تعذر قراءة الملف') || p !== selPath) return;
    q('#fileInfo').textContent = fmtBytes(x.j.size); ed.value = x.j.text === null ? '' : x.j.text; ed.readOnly = x.j.text === null; ed.placeholder = tr('ملف ثنائي — لا يمكن تحريره نصياً'); q('#saveBtn').disabled = x.j.text === null; setDirty(false);
    if (line && x.j.text !== null) { var before = x.j.text.split('\n').slice(0, line - 1).join('\n').length + (line > 1 ? 1 : 0); ed.focus(); ed.setSelectionRange(before, before + (x.j.text.split('\n')[line - 1] || '').length); ed.scrollTop = Math.max(0, (line - 6) * 20); } else ed.scrollTop = 0;
  });
}
function saveFile() {
  if (selKind !== 'file' || q('#saveBtn').disabled) return;
  api(forWs('/tools/api/files/write'), { method: 'POST', body: { p: selPath, content: q('#editor').value } }, function (e, x) { if (!failed(e, x, 'فشل الحفظ')) { setDirty(false); toast('تم الحفظ (أُخذت لقطة للإصدار السابق)'); } });
}
on('#treeQ', 'input', drawTree); on('#saveBtn', 'click', saveFile);
on('#editor', 'input', function () { if (!dirty) setDirty(true); });
on('#editor', 'keydown', function (e) {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); saveFile(); return; }
  if (e.key !== 'Tab' || e.shiftKey || this.readOnly) return;
  e.preventDefault(); var a = this.selectionStart; this.setRangeText('  ', a, this.selectionEnd, 'end'); setDirty(true);
});
window.addEventListener('beforeunload', function (e) { if (dirty) { e.preventDefault(); e.returnValue = ''; } });
/** The folder new files go to: the chosen one, or the one of the chosen file. */
function here() { return !selPath ? '' : selKind === 'dir' ? selPath + '/' : selPath.indexOf('/') === -1 ? '' : selPath.slice(0, selPath.lastIndexOf('/') + 1); }
on('#newFileBtn', 'click', function () {
  ask(tr('مسار الملف الجديد (نسبي لمساحة العمل):'), here(), 'index.html').then(function (p) {
    if (p) api(forWs('/tools/api/files/write'), { method: 'POST', body: { p: p, content: '' } }, function (e, x) { if (!failed(e, x, 'تعذر إنشاء الملف')) { loadTree(); chooseFile(p); } });
  });
});
on('#newDirBtn', 'click', function () {
  ask(tr('مسار المجلد الجديد:'), here(), 'assets').then(function (p) { if (p) api(forWs('/tools/api/files/mkdir'), { method: 'POST', body: { p: p } }, function (e, x) { if (!failed(e, x, 'تعذر إنشاء المجلد')) { openDirs.add(p); rememberDirs(); loadTree(); } }); });
});
on('#renameBtn', 'click', function () {
  var from = selPath; if (!from) return;
  ask(tr('المسار الجديد:'), from).then(function (to) {
    if (to && to !== from) api(forWs('/tools/api/files/move'), { method: 'POST', body: { from: from, to: to } }, function (e, x) { if (!failed(e, x, 'تعذرت إعادة التسمية')) { selPath = to; q('#editPath').textContent = to; loadTree(); } });
  });
});
on('#deleteBtn', 'click', function () {
  var p = selPath; if (!p) return;
  sure(tr('حذف {p}؟ يمكن استرجاع الملفات من سجل الإصدارات.', { p: ltr(p) }), 'حذف').then(function (yes) {
    if (yes) api(forWs('/tools/api/files/delete'), { method: 'POST', body: { p: p } }, function (e, x) {
      if (failed(e, x, 'تعذر الحذف')) return;
      selPath = null; selKind = null; setDirty(false); q('#editor').value = ''; q('#editPath').textContent = ''; q('#fileInfo').textContent = ''; q('#viewFile').hidden = true; q('#editor').style.display = ''; fileButtons(); loadTree();
    });
  });
});
on('#dlFileBtn', 'click', function () { if (selKind !== 'file') return; var a = document.createElement('a'); a.href = rawUrl(selPath); a.download = selPath.split('/').pop(); a.click(); });
on('#reloadBtn', 'click', function () { if (selKind === 'file') openFile(selPath); });
LOADERS.files = loadTree; onLang(function () { if (tab === 'files') drawTree(); });

/* ---------------------------------------------------------------- preview */
function previewPath() { return q('#previewPath').value.trim() || 'index.html'; }
function showPreview() { q('#previewFrame').src = siteUrl(previewPath()) + '?t=' + Date.now(); }
on('#previewBtn', 'click', showPreview); on('#previewPath', 'keydown', function (e) { if (e.key === 'Enter') showPreview(); });
on('#previewOut', 'click', function () { window.open(siteUrl(previewPath()), '_blank'); });
q('#devices').querySelectorAll('button').forEach(function (b) {
  b.onclick = function () { q('#devices').querySelectorAll('button').forEach(function (x) { x.classList.toggle('on', x === b); }); var w = Number(b.dataset.w); q('#previewFrame').style.width = w ? 'min(' + w + 'px, 100%)' : ''; q('#device').classList.toggle('small', w > 0); };
});
LOADERS.preview = function () {
  if (!ws) return;
  api(forWs('/tools/api/files/tree'), null, function (e, x) {
    if (e || x.s !== 200) return;
    var pages = [];
    (function look(n) { (n.children || []).forEach(function (c) { if (c.type === 'dir') look(c); else if (/\.html?$/i.test(c.name)) pages.push(c.path); }); })(x.j.tree);
    pages.sort(function (a, b) { return a.split('/').length - b.split('/').length || a.localeCompare(b); });
    q('#htmlFiles').innerHTML = pages.slice(0, 200).map(function (p) { return '<option value="' + esc(p) + '">'; }).join('');
    if (!q('#previewPath').value && pages.length && q('#previewFrame').dataset.ws !== ws) { q('#previewPath').value = pages[0]; q('#previewFrame').dataset.ws = ws; showPreview(); }
  });
};
on('#shotBtn', 'click', function () {
  var img = q('#shotImg'), said = q('#shotMeta'), full = window.location.origin + siteUrl(previewPath());
  q('#shotCard').style.display = 'block'; said.textContent = tr('…جارٍ التقاط اللقطة (حتى 30 ثانية)'); img.removeAttribute('src');
  img.onload = function () { said.textContent = tr('التُقطت اللقطة. اطلب من الوكيل في الجلسة تحليلها بصرياً بأداة screenshot_verify.'); };
  img.onerror = function () { said.textContent = tr('فشل الالتقاط — تأكد من تشغيل صفحة المعاينة أولاً ووجود Edge/Chrome على الجهاز.'); };
  img.src = forWs('/tools/api/screenshot', '&url=' + encodeURIComponent(full) + '&t=' + Date.now());
});

/* ---------------------------------------------------------------- board */
var COLS = ['todo', 'doing', 'done'], board = { todo: [], doing: [], done: [] };
function loadKanban() {
  board = { todo: [], doing: [], done: [] };
  if (!ws) { renderKanban(); return; }
  api(forWs('/tools/api/kanban'), null, function (e, x) { if (!e && x.s === 200 && x.j.columns) COLS.forEach(function (c) { board[c] = x.j.columns[c] || []; }); renderKanban(); });
}
function moveCard(id, to) {
  var card = null; COLS.forEach(function (c) { board[c] = board[c].filter(function (k) { if (k.id === id) { card = k; return false; } return true; }); });
  if (card && to) board[to].push(card);
  renderKanban(); saveKanban();
}
/** Cards glide to their new place: the old positions are measured before drawing. */
function renderKanban() {
  var was = new Map(); document.querySelectorAll('.kdrop .kcard').forEach(function (n) { was.set(n.dataset.id, n.getBoundingClientRect()); });
  COLS.forEach(function (col, at) {
    var box = document.querySelector('.kcol[data-col="' + col + '"]'), drop = box.querySelector('.kdrop'); drop.textContent = ''; box.querySelector('h3 b').textContent = board[col].length || '';
    board[col].forEach(function (card) {
      var el = make('<div class="kcard" draggable="true"><p data-raw dir="auto"></p><span class="k-acts"></span></div>'), acts = el.querySelector('.k-acts'); el.dataset.id = card.id; el.querySelector('p').textContent = card.text;
      function button(name, title, fn) { var b = document.createElement('button'); b.type = 'button'; b.title = tr(title); b.innerHTML = icon(name); b.onclick = fn; acts.appendChild(b); }
      if (at > 0) button('chev', 'إلى العمود السابق', function () { moveCard(card.id, COLS[at - 1]); }); if (at > 0) acts.lastChild.style.transform = lang === 'ar' ? '' : 'rotate(180deg)';
      if (at < 2) { button('chev', 'إلى العمود التالي', function () { moveCard(card.id, COLS[at + 1]); }); acts.lastChild.style.transform = lang === 'ar' ? 'rotate(180deg)' : ''; }
      button('x', 'حذف', function () { moveCard(card.id, null); });
      el.addEventListener('dragstart', function (ev) { ev.dataTransfer.setData('text/plain', card.id); el.classList.add('drag'); }); el.addEventListener('dragend', function () { el.classList.remove('drag'); });
      drop.appendChild(el);
      var a = was.get(card.id), b = el.getBoundingClientRect();
      if (UI.motion === 'full') el.animate(a ? [{ transform: 'translate(' + (a.left - b.left) + 'px,' + (a.top - b.top) + 'px)' }, { transform: 'none' }] : [{ opacity: 0, transform: 'scale(.92)' }, { opacity: 1, transform: 'none' }], { duration: 320, easing: 'cubic-bezier(.2,1.1,.35,1)' });
    });
  });
}
function saveKanban() { api(forWs('/tools/api/kanban'), { method: 'POST', body: { columns: board } }, function (e, x) { failed(e, x, 'لم تُحفظ اللوحة'); }); }
document.querySelectorAll('.kcol').forEach(function (col) {
  col.addEventListener('dragover', function (e) { e.preventDefault(); col.classList.add('over'); });
  col.addEventListener('dragleave', function (e) { if (!col.contains(e.relatedTarget)) col.classList.remove('over'); });
  col.addEventListener('drop', function (e) { e.preventDefault(); col.classList.remove('over'); moveCard(e.dataTransfer.getData('text/plain'), col.dataset.col); });
});
function addCard() { var text = q('#kNew').value.trim(); if (!text) return; if (!ws) { toast('اختر مساحة عمل', true); return; } board[q('#kCol').value].push({ id: 'k' + Date.now().toString(36), text: text }); q('#kNew').value = ''; renderKanban(); saveKanban(); }
on('#kAdd', 'click', addCard); on('#kNew', 'keydown', function (e) { if (e.key === 'Enter') addCard(); });
function loadAgentTodos() {
  var box = q('#atBoard'); if (!ws) { box.textContent = ''; return; }
  api(forWs('/tools/api/agent-todos'), null, function (e, x) {
    box.textContent = ''; q('#atMeta').textContent = '';
    if (e || x.s !== 200) { box.innerHTML = '<span class="note"></span>'; box.firstChild.textContent = tr('تعذّرت المزامنة'); return; }
    var todos = x.j.todos || [];
    if (!todos.length) { box.innerHTML = '<span class="note"></span>'; box.firstChild.textContent = tr('لا مهام وكيل بعد — عندما يستخدم الوكيل قائمة المهام في جلسة هذه المساحة ستظهر هنا تلقائياً'); return; }
    if (x.j.updatedAt) q('#atMeta').textContent = tr('آخر تحديث: {t}', { t: ltr(new Date(x.j.updatedAt).toLocaleString('en-GB')) });
    [['in_progress', 'now'], ['pending', ''], ['completed', 'fin']].forEach(function (g) { todos.filter(function (t) { return t.status === g[0]; }).forEach(function (t) { var n = make('<div class="kcard ' + g[1] + '">' + icon(g[0] === 'completed' ? 'check' : g[0] === 'in_progress' ? 'play' : 'board') + '<p data-raw dir="auto"></p></div>'); n.lastChild.textContent = t.content; box.appendChild(n); }); });
  });
}
on('#atRefresh', 'click', loadAgentTodos);
LOADERS.kanban = function () { loadKanban(); loadAgentTodos(); }; onLang(function () { if (tab === 'kanban') LOADERS.kanban(); });

/* ---------------------------------------------------------------- search in files */
function runSearch() {
  var query = q('#sq').value.trim(); if (!query) return; if (!ws) { toast('اختر مساحة عمل', true); return; }
  q('#sMeta').textContent = tr('…جارٍ البحث');
  api(forWs('/tools/api/search', '&q=' + encodeURIComponent(query)), null, function (e, x) {
    if (failed(e, x, 'فشل البحث')) { q('#sMeta').textContent = tr('فشل البحث'); return; }
    var found = x.j.results || [], low = query.toLowerCase();
    fillTable('#sTable', found, function (line, r) {
      line.style.cursor = 'pointer'; line.innerHTML = '<td><span class="path" data-raw></span></td><td class="note"></td><td data-raw><code class="ltr" style="display:block;font-size:12px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:62ch"></code></td>';
      line.querySelector('.path').textContent = r.file; line.children[1].textContent = r.line;
      var at = r.text.toLowerCase().indexOf(low); line.querySelector('code').innerHTML = at < 0 ? esc(r.text) : esc(r.text.slice(0, at)) + '<mark>' + esc(r.text.slice(at, at + query.length)) + '</mark>' + esc(r.text.slice(at + query.length));
      line.onclick = function () { openTab('files'); (dirty && r.file !== selPath ? sure(tr('في الملف المفتوح تغييرات غير محفوظة. هل تتركها؟'), 'ترك التغييرات') : Promise.resolve(true)).then(function (yes) { if (!yes) return; selPath = r.file; selKind = 'file'; setDirty(false); fileButtons(); openFile(r.file, r.line); }); };
    }, 'لا نتائج');
    q('#sMeta').textContent = tr('{n} نتيجة في {f} ملف', { n: found.length, f: x.j.scanned }) + (x.j.truncated ? ' — ' + tr('ظهر أول 150 فقط، حدّد البحث أكثر') : '');
  });
}
on('#sGo', 'click', runSearch); on('#sq', 'keydown', function (e) { if (e.key === 'Enter') runSearch(); });
LOADERS.search = function () { q('#sq').focus(); };

/* ---------------------------------------------------------------- API tester */
on('#tSend', 'click', function () {
  var method = q('#tMethod').value, target = q('#tUrl').value.trim(), headers = {}, t0 = Date.now(), button = q('#tSend'); if (!target) return;
  try { headers = JSON.parse(q('#tHeaders').value || '{}'); } catch (err) { toast('ترويسات JSON غير صالحة', true); return; }
  var opts = { method: method, headers: headers }; if (method !== 'GET' && method !== 'DELETE') opts.body = q('#tBody').value;
  button.classList.add('busy');
  fetch(target, opts).then(function (r) {
    return r.text().then(function (txt) {
      q('#tMeta').textContent = 'HTTP ' + r.status + ' · ' + (Date.now() - t0) + ' ms · ' + (r.headers.get('content-type') || '');
      try { txt = JSON.stringify(JSON.parse(txt), null, 2); } catch (err) { /* not JSON: shown as it came */ }
      q('#tOut').textContent = txt;
    });
  }).catch(function (err) { q('#tMeta').textContent = ''; q('#tOut').textContent = String(err); }).then(function () { button.classList.remove('busy'); });
});
on('#tUrl', 'keydown', function (e) { if (e.key === 'Enter') q('#tSend').click(); });

/* ---------------------------------------------------------------- versions */
function loadVersions() {
  if (!ws) return;
  api(forWs('/tools/api/versions', '&p=' + encodeURIComponent(q('#vFilter').value.trim())), null, function (e, x) {
    if (failed(e, x)) return;
    fillTable('#vTable', x.j.snapshots || [], function (line, s) {
      line.innerHTML = '<td><span class="path" data-raw></span></td><td class="note" data-raw></td><td class="note"></td><td class="note"></td><td class="acts"><button type="button" class="ui-btn small"></button> <button type="button" class="ui-btn small primary"></button></td>';
      line.children[0].firstChild.textContent = s.rel; line.children[1].textContent = ltr(s.ts.replace('T', ' ').slice(0, 19)); line.children[2].textContent = s.cause; line.children[3].textContent = fmtBytes(s.size);
      var b = line.querySelectorAll('button'); b[0].textContent = tr('عرض'); b[1].textContent = tr('استرجاع'); b[0].onclick = function () { showSnapshot(s); };
      b[1].onclick = function () { sure(tr('استرجاع {p} كما كان في {t}؟', { p: ltr(s.rel), t: ltr(s.ts.replace('T', ' ').slice(0, 19)) }), 'استرجاع').then(function (yes) { if (yes) api(forWs('/tools/api/versions/restore'), { method: 'POST', body: { id: s.id } }, function (e2, x2) { if (!failed(e2, x2, 'فشل الاسترجاع')) { toast('تم الاسترجاع'); loadVersions(); } }); }); };
    }, 'لا لقطات بعد — تُلتقط تلقائياً قبل كل كتابة');
  });
}
/** Marks the lines that differ between two texts (longest common subsequence; long files are compared from both ends). */
function lineDiff(a, b) {
  var x = a.split('\n'), y = b.split('\n'), out = [], s = 0, t = 0;
  while (s < x.length && s < y.length && x[s] === y[s]) s++;
  while (t < x.length - s && t < y.length - s && x[x.length - 1 - t] === y[y.length - 1 - t]) t++;
  var p = x.slice(s, x.length - t), r = y.slice(s, y.length - t);
  for (var i = Math.max(0, s - 3); i < s; i++) out.push([' ', x[i]]);
  if (p.length * r.length > 1500000) { p.forEach(function (l) { out.push(['-', l]); }); r.forEach(function (l) { out.push(['+', l]); }); }
  else {
    var w = r.length + 1, m = new Uint16Array((p.length + 1) * w), u, v;
    for (u = p.length - 1; u >= 0; u--) for (v = r.length - 1; v >= 0; v--) m[u * w + v] = p[u] === r[v] ? m[(u + 1) * w + v + 1] + 1 : Math.max(m[(u + 1) * w + v], m[u * w + v + 1]);
    for (u = 0, v = 0; u < p.length || v < r.length;) {
      if (u < p.length && v < r.length && p[u] === r[v]) { out.push([' ', p[u]]); u++; v++; }
      else if (v >= r.length || u < p.length && m[(u + 1) * w + v] >= m[u * w + v + 1]) out.push(['-', p[u++]]); else out.push(['+', r[v++]]);
    }
  }
  for (i = y.length - t; i < Math.min(y.length, y.length - t + 3); i++) out.push([' ', y[i]]);
  return out;
}
function showSnapshot(s) {
  api(forWs('/tools/api/versions/get', '&id=' + encodeURIComponent(s.id)), null, function (e, x) {
    if (failed(e, x, 'تعذر جلب اللقطة')) return;
    var body = openModal(ltr(s.rel) + ' — ' + ltr(s.ts.replace('T', ' ').slice(0, 19)), '<p class="note"></p><pre class="code diff" data-raw style="max-height:64vh"></pre>', 'wide'), pre = body.querySelector('pre');
    if (x.j.current === null) { body.firstChild.textContent = tr('الملف غير موجود حالياً على القرص'); pre.textContent = String(x.j.content).slice(0, 60000); return; }
    if (x.j.current === x.j.content) { body.firstChild.textContent = tr('اللقطة مطابقة للملف الحالي'); pre.textContent = x.j.content.slice(0, 60000); return; }
    body.firstChild.textContent = tr('الأحمر من اللقطة والأخضر من الملف الحالي');
    pre.innerHTML = lineDiff(x.j.content, x.j.current).slice(0, 4000).map(function (l) { return '<span class="' + (l[0] === '+' ? 'add' : l[0] === '-' ? 'del' : '') + '">' + l[0] + ' ' + esc(l[1]) + '</span>'; }).join('\n');
  });
}
on('#vRefresh', 'click', loadVersions); on('#vFilter', 'keydown', function (e) { if (e.key === 'Enter') loadVersions(); });
LOADERS.versions = loadVersions; onLang(function () { if (tab === 'versions') loadVersions(); });

/* ---------------------------------------------------------------- Git */
function gitOut(text) {
  q('#gOut').innerHTML = String(text).split('\n').map(function (l) { return '<span class="' + (/^\+(?!\+\+)/.test(l) ? 'add' : /^-(?!--)/.test(l) ? 'del' : /^(@@|diff )/.test(l) ? 'at' : '') + '">' + esc(l) + '</span>'; }).join('\n');
}
function git(what) { if (!ws) { toast('اختر مساحة عمل', true); return; } api(forWs('/tools/api/git/' + what), null, function (e, x) { if (!failed(e, x)) gitOut(x.j.result || tr('لا تغييرات')); }); }
on('#gStatus', 'click', function () { git('status'); }); on('#gDiff', 'click', function () { git('diff'); });
on('#gCommit', 'click', function () {
  var msg = q('#gMsg').value.trim(); if (!msg) { toast('اكتب رسالة الالتزام', true); return; }
  api(forWs('/tools/api/git/commit'), { method: 'POST', body: { message: msg } }, function (e, x) { if (failed(e, x)) return; gitOut(x.j.result); if (x.j.code === 0) { q('#gMsg').value = ''; toast('تم الالتزام'); } else toast('لم يكتمل الالتزام — اقرأ الناتج', true); });
});
LOADERS.git = function () { if (ws) git('status'); };

/* ---------------------------------------------------------------- agents */
function loadAgents() {
  api('/tools/api/agents', null, function (e, x) {
    if (failed(e, x)) return;
    fillTable('#aTable', x.j.agents || [], function (line, a) {
      line.innerHTML = '<td><span class="path" data-raw></span></td><td data-raw></td><td><span class="status ' + esc(a.status) + '"></span></td><td class="note"></td><td class="acts"><button type="button" class="ui-btn small"></button></td>';
      line.children[0].firstChild.textContent = a.id; line.children[1].textContent = a.objective.slice(0, 120); line.children[1].title = a.objective; line.children[2].firstChild.textContent = a.status; line.children[3].textContent = ltr(a.rounds + '/' + a.maxRounds);
      var b = line.querySelector('button'); b.textContent = tr('السجل');
      b.onclick = function () { var log = (a.log || []).map(function (l) { return '[round ' + l.round + ' · ' + l.ts.slice(0, 19) + ' · ' + l.stopReason + ']\n' + l.summary; }).join('\n\n'); openModal(tr('سجل {id}', { id: ltr(a.id) }), '<pre class="code" data-raw></pre>', 'wide').firstChild.textContent = log || tr('(لا سجل بعد)'); };
      if (a.status === 'running') { var stop = make('<button type="button" class="ui-btn small danger"></button>'); stop.textContent = tr('إيقاف'); stop.onclick = function () { api('/tools/api/agents/stop', { method: 'POST', body: { id: a.id } }, function (e2, x2) { if (!failed(e2, x2)) { toast('أُرسل طلب الإيقاف'); setTimeout(loadAgents, 800); } }); }; line.lastChild.append(' ', stop); }
    }, 'لا وكلاء — اطلب من الوكيل في الجلسة تشغيل auto_agent');
  });
}
on('#aRefresh', 'click', loadAgents); LOADERS.agents = loadAgents; onLang(function () { if (tab === 'agents') loadAgents(); });
setInterval(function () { if (!document.hidden && tab === 'agents') loadAgents(); }, 6000);

/* ---------------------------------------------------------------- mail */
LOADERS.email = function () {
  if (!ws) return;
  api(forWs('/tools/api/email/config'), null, function (e, x) {
    if (e || x.s !== 200 || !x.j.config) return;
    var c = x.j.config; q('#mHost').value = c.host || ''; q('#mPort').value = c.port || 465; q('#mSecure').checked = c.secure !== false; q('#mUser').value = c.user || ''; q('#mPass').value = c.pass ? '••••' : ''; q('#mFromName').value = c.fromName || 'الأدوات'; q('#mFromAddr').value = c.fromAddress || '';
  });
};
on('#mSave', 'click', function () {
  api(forWs('/tools/api/email/config'), { method: 'POST', body: { host: q('#mHost').value.trim(), port: Number(q('#mPort').value) || 465, secure: q('#mSecure').checked, user: q('#mUser').value, pass: q('#mPass').value, fromName: q('#mFromName').value, fromAddress: q('#mFromAddr').value.trim() } }, function (e, x) { if (!failed(e, x, 'فشل الحفظ')) toast('حُفظت إعدادات SMTP'); });
});
on('#mSend', 'click', function () {
  var to = q('#mTo').value.trim(), out = q('#mOut'), button = this; if (!to) { toast('اكتب بريد المستلم', true); return; }
  sure(tr('إرسال المشروع كاملاً إلى {to}؟', { to: ltr(to) }), 'إرسال').then(function (yes) {
    if (!yes) return;
    out.textContent = tr('…يُضغط المشروع ويُرسل'); button.classList.add('busy');
    api(forWs('/tools/api/email/send'), { method: 'POST', body: { to: to } }, function (e, x) { button.classList.remove('busy'); if (failed(e, x, 'فشل الإرسال')) { out.textContent = mine((x.j && x.j.error) || String(e)); return; } out.textContent = tr('أُرسل: {n} ملف، {s}', { n: x.j.files, s: fmtBytes(x.j.sent_bytes) }); toast('أُرسل البريد'); });
  });
});
