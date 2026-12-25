/** Tools Hub, part 5: the catalogue of 250 tools, and running the 195 of them that work without an agent. */
var catalog = null, catalogWaiting = [], arsenalDomain = 'all';
/** Calls `fn` once the catalogue is there. */
function withCatalog(fn) {
  if (catalog) { fn(); return; }
  catalogWaiting.push(fn); if (catalogWaiting.length > 1) return;
  api('/tools/api/arsenal', null, function (e, x) { if (e || x.s !== 200) { catalogWaiting = []; return; } catalog = x.j; var all = catalogWaiting; catalogWaiting = []; all.forEach(function (f) { f(); }); });
}
function words3(t) { return lang === 'en' ? [t.titleEn, t.summaryEn] : lang === 'zh' ? [t.titleZh, t.summaryZh] : [t.titleAr, t.summaryAr]; }
/** Title and explanation of a tool for a tooltip; empty when it is not in the catalogue. */
function aboutTool(id) { var t = catalog && (catalog.tools.find(function (x) { return x.id === id; }) || catalog.domains.find(function (x) { return x.id === id; })); return t ? words3(t).join(': ') : id; }
function domainName(id) {
  var d = catalog.domains.find(function (x) { return x.id === id; }); if (d) return words3(d)[0];
  return tr({ core_engineering: 'أدوات الهندسة', core_3d: 'نواة 3D', core_2d: 'نواة 2D' }[id] || id);
}
function renderArsenalView() {
  if (!catalog) return;
  var st = catalog.stats, stats = [['إجمالي الأدوات المدمجة', st.total], ['أدوات 3D الإضافية (80%)', st.added3d], ['أدوات 2D الإضافية (20%)', st.added2d], ['تعمل من هنا', st.added]], box = q('#arsenalStats');
  if (box.children.length !== stats.length) box.innerHTML = stats.map(function () { return '<div class="card stat"><div class="k"></div><div class="v"></div></div>'; }).join('');
  stats.forEach(function (s, i) { box.children[i].children[0].textContent = tr(s[0]); countUp(box.children[i].children[1], s[1], function (n) { return String(Math.round(n)); }); });
  var tokens = q('#arsenalQ').value.trim().toLowerCase().split(/\s+/).filter(Boolean), dim = q('#arsenalDim').value, runnable = q('#arsenalRunnable').checked;
  var found = catalog.tools.filter(function (t) {
    if (dim !== 'all' && t.dimension !== dim || runnable && t.source !== 'arsenal') return false;
    var hay = [t.id, t.id.replace(/_/g, ' '), t.domain, t.titleEn, t.titleAr, t.titleZh, t.summaryEn, t.summaryAr, t.summaryZh].join(' ').toLowerCase(); return tokens.every(function (w) { return hay.indexOf(w) !== -1; });
  });
  var chips = q('#arsenalDomains'), domains = found.reduce(function (list, t) { if (list.indexOf(t.domain) === -1) list.push(t.domain); return list; }, []); if (arsenalDomain !== 'all' && domains.indexOf(arsenalDomain) === -1) arsenalDomain = 'all'; chips.textContent = '';
  ['all'].concat(domains).forEach(function (d) { var b = document.createElement('button'); b.type = 'button'; b.dataset.raw = ''; b.className = 'chip' + (d === arsenalDomain ? ' on' : ''); b.innerHTML = esc(d === 'all' ? tr('كل المجالات') : domainName(d)) + ' <small>' + (d === 'all' ? found.length : found.filter(function (t) { return t.domain === d; }).length) + '</small>'; b.onclick = function () { arsenalDomain = d; renderArsenalView(); }; chips.appendChild(b); });
  var list = found.filter(function (t) { return arsenalDomain === 'all' || t.domain === arsenalDomain; }).sort(function (a, b) { return (b.source === 'arsenal') - (a.source === 'arsenal'); }), grid = q('#arsenalGrid'); grid.textContent = ''; q('#arsenalCount').textContent = ltr(list.length + ' / ' + st.total);
  list.forEach(function (t, i) {
    var w = words3(t), card = make('<button type="button" class="tcard" data-raw data-d="' + esc(t.dimension) + '"><span class="top"><code></code><span class="dim"></span>' + (t.source === 'arsenal' ? '<span class="run">' + icon('play') + '</span>' : '') + '</span><b></b><p></p></button>');
    card.style.setProperty('--i', i); card.querySelector('code').textContent = t.id; card.querySelector('.dim').textContent = t.dimension.toUpperCase(); card.querySelector('b').textContent = w[0]; card.querySelector('p').textContent = w[1]; card.title = t.source === 'arsenal' ? tr('افتح الأداة وشغّلها') : tr('تعمل من داخل المحادثة'); card.onclick = function () { openTool(t); }; grid.appendChild(card);
  });
  if (!list.length) { grid.innerHTML = '<p class="note" style="grid-column:1/-1;padding:24px;text-align:center"></p>'; grid.firstChild.textContent = tr('لا نتائج'); }
}

/** Splits a hint such as "polygon?([[x,z],...]), height?, color_hex?" into its parameters. */
function parseHint(hint) {
  var parts = [], depth = 0, at = '';
  String(hint || '').split('').forEach(function (c) { if (/[([{]/.test(c)) depth++; if (/[)\]}]/.test(c)) depth--; if (c === ',' && depth === 0) { parts.push(at); at = ''; } else at += c; }); parts.push(at);
  return parts.map(function (p) { var m = /^\s*([A-Za-z_]\w*)\s*(\??)\s*:?\s*(.*)$/.exec(p); return m ? { name: m[1], optional: m[2] === '?', note: m[3].replace(/^\((.*)\)$/, '$1').trim() } : null; }).filter(Boolean);
}
/** Reads a field: numbers, true/false and JSON become values, everything else stays text. */
function readValue(text) {
  var s = text.trim(); if (s === 'true' || s === 'false') return s === 'true'; if (/^-?\d+(\.\d+)?$/.test(s)) return Number(s);
  if (/^[[{]/.test(s)) return JSON.parse(s);
  return s;
}
function openTool(t) {
  var w = words3(t), runs = t.source === 'arsenal', params = parseHint(t.paramsHint);
  var body = openModal(w[0], '<p class="hint"></p><div class="runner" data-raw><div class="side"><div class="fields"></div><div class="foot"></div></div><div class="out"><div class="idle"></div></div></div>', 'wide'), fields = body.querySelector('.fields'), out = body.querySelector('.out'), name = make('<button type="button" class="chip code"></button>');
  body.firstChild.textContent = w[1]; name.textContent = t.id; name.title = tr('نسخ اسم الأداة'); name.onclick = function () { copy(t.id, tr('نُسخ اسم الأداة: {n}', { n: t.id })); }; q('#modalTools').appendChild(name);
  if (!runs) { body.querySelector('.runner').remove(); var note = make('<div class="card" style="margin:0"><p class="hint" style="margin:0"></p></div>'); note.firstChild.textContent = tr('هذه الأداة تعمل من داخل المحادثة. اطلبها من الوكيل بالاسم: {n}', { n: ltr(t.id) }) + (t.paramsHint ? ' — ' + ltr(t.paramsHint) : ''); body.appendChild(note); return; }
  params.forEach(function (p) {
    var l = make('<label><code></code></label>'), choices = /^[\w.-]+(?:\|[\w.-]+)+$/.test(p.note) ? p.note.split('|') : null, many = !choices && p.note.length > 26, input = document.createElement(choices ? 'select' : many ? 'textarea' : 'input');
    if (choices) [''].concat(choices).forEach(function (v) { var o = document.createElement('option'); o.value = v; o.textContent = v || tr('افتراضي'); input.appendChild(o); });
    else { if (many) { l.className = 'full'; input.className = 'code'; input.style.minHeight = '58px'; } else input.type = 'text'; input.placeholder = p.note || (p.optional ? tr('افتراضي') : ''); }
    l.firstChild.textContent = p.name + (p.optional ? '' : ' *'); input.dataset.name = p.name; input.classList.add('ltr'); l.appendChild(input); fields.appendChild(l);
    if (/(?:^|_)hex$/.test(p.name) && !many && !choices) { var box = make('<span class="hex"><input type="color"></span>'), pick = box.firstChild; pick.value = /^#[0-9a-f]{6}$/i.test(p.note) ? p.note : '#8b9098'; pick.setAttribute('aria-label', p.name); pick.oninput = function () { input.value = pick.value; }; input.oninput = function () { if (/^#[0-9a-f]{6}$/i.test(input.value)) pick.value = input.value; }; l.appendChild(box); box.insertBefore(input, pick); }
  });
  var go = make('<button type="button" class="ui-btn accent">' + icon('bolt') + '<span></span></button>'), where = make('<span class="note"></span>'); go.lastChild.textContent = tr('شغّل الأداة'); where.textContent = ws ? tr('تُحفظ النتائج في مشروع {p}', { p: ltr(ws.split(/[\\/]/).pop()) }) : tr('افتح مشروعًا أولًا حتى تُحفظ فيه النتائج'); go.disabled = !ws; body.querySelector('.foot').append(go, where); if (params.length === 0) fields.hidden = true;
  out.firstChild.textContent = tr(params.length ? 'كل الحقول اختيارية: اضغط «شغّل الأداة» لتجربة القيم الافتراضية.' : 'اضغط «شغّل الأداة».');
  go.onclick = function () {
    var values = {}, wrong = null; fields.querySelectorAll('[data-name]').forEach(function (i) { if (i.value.trim() === '') return; try { values[i.dataset.name] = readValue(i.value); } catch (err) { wrong = i; } });
    if (wrong) { wrong.focus(); toast(tr('القيمة في {n} ليست JSON صالحاً', { n: wrong.dataset.name }), true); return; }
    go.classList.add('busy'); out.innerHTML = '<div class="idle"><div class="ui-skel" style="width:220px;height:120px;margin:auto"></div></div>';
    api('/tools/api/arsenal/run', { method: 'POST', body: { tool: t.id, params: values, ws: ws } }, function (e, x) { go.classList.remove('busy'); showResult(out, x.j || {}, e); });
  };
}
function showResult(out, r, err) {
  out.textContent = '';
  if (err || !r.ok) { var bad = make('<div class="idle bad" dir="auto"></div>'); bad.textContent = mine(r.error || r.summary || String(err)); out.appendChild(bad); return; }
  var stage = document.createElement('div'); stage.style.cssText = 'flex:1;display:flex;flex-direction:column;min-height:260px'; out.appendChild(stage);
  var files = r.files || [], row = make('<div class="files"></div>'), order = function (f) { return MODELS.test(f) ? 0 : IMAGES.test(f) ? 1 : SOUNDS.test(f) ? 2 : 3; }; files = files.slice().sort(function (a, b) { return order(a) - order(b); });
  function put(f) {
    stage.textContent = ''; row.querySelectorAll('.chip').forEach(function (c) { c.classList.toggle('on', c.title === f); });
    var url = rawUrl(f) + '&t=' + Date.now(), node;
    if (MODELS.test(f)) { node = document.createElement('iframe'); node.title = f; node.src = '/tools/glb-viewer?name=' + encodeURIComponent(f.split('/').pop()) + '&url=' + encodeURIComponent(url); }
    else if (IMAGES.test(f)) { node = document.createElement('img'); node.alt = f; node.src = url; }
    else if (SOUNDS.test(f)) { node = document.createElement('audio'); node.controls = true; node.src = url; }
    else { node = make('<pre class="code"></pre>'); api(forWs('/tools/api/files/read', '&p=' + encodeURIComponent(f)), null, function (e, x) { node.textContent = e || x.s !== 200 ? mine((x.j && x.j.error) || '') : x.j.text === null ? tr('ملف ثنائي') : x.j.text.slice(0, 40000); }); }
    stage.appendChild(node);
  }
  files.forEach(function (f) { var c = document.createElement('button'); c.type = 'button'; c.className = 'chip code'; c.title = f; c.textContent = f.split('/').pop(); c.onclick = function () { put(f); }; row.appendChild(c); });
  if (files.length) { var show = make('<button type="button" class="ui-btn small"></button>'); show.textContent = tr('افتح في الملفات'); show.onclick = function () { closeModal(); openTab('files'); chooseFile(files[0]); }; row.appendChild(show); put(files[0]); }
  else { var pre = make('<pre class="code"></pre>'); pre.textContent = JSON.stringify(r.data || {}, null, 2); stage.appendChild(pre); }
  var said = make('<p class="note" dir="auto" style="margin:0;padding:8px 12px;flex-basis:100%"></p>'); said.textContent = r.summary + ((r.warnings || []).length ? ' — ' + r.warnings.join(' · ') : ''); row.insertBefore(said, row.firstChild); out.appendChild(row);
}
['#arsenalQ', '#arsenalDim', '#arsenalRunnable'].forEach(function (s) { on(s, 'input', renderArsenalView); });
LOADERS.arsenal = function () { withCatalog(renderArsenalView); }; onLang(function () { if (tab === 'arsenal') renderArsenalView(); });
