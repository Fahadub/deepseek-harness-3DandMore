/** Tools Hub, part 3: the guardian that watches the sessions, its diagnosis model, and the isolated researcher. */

/* ---------------------------------------------------------------- guardian */
var gdSeen = null, gdTouched = false, gdState = null;
['#gdEnabled', '#gdInterval', '#gdAutoDirect', '#gdStall'].forEach(function (s) { on(s, 'input', function () { gdTouched = true; }); });
function gdRender(s) {
  gdState = s;
  if (!gdTouched) { q('#gdEnabled').checked = s.enabled; q('#gdInterval').value = String(s.intervalMin); q('#gdAutoDirect').checked = s.autoDirect !== false; q('#gdStall').value = String(s.stallMin || 20); }
  q('#gdStatus').textContent = s.enabled ? tr('يعمل كل {n} دقيقة', { n: s.intervalMin }) : tr('معطّل'); q('#gdStatus').className = 'note' + (s.enabled ? ' good' : '');
  q('#gdFixCount').textContent = tr('تدخلات تلقائية اليوم: {n}', { n: ltr(((s.autoFixes && s.autoFixes.count) || 0) + '/10') });
  var open = s.proposals.filter(function (p) { return p.state === 'pending'; }), badge = q('#nGuard');
  badge.hidden = !open.length; badge.textContent = open.length;
  if (gdSeen !== null) open.forEach(function (p) { if (!gdSeen.has(p.id)) toast(tr('وكيل الصيانة وجد مشكلة: {t}', { t: p.summary.slice(0, 90) }), p.severity === 'critical'); });
  gdSeen = new Set(open.map(function (p) { return p.id; }));
  var wrap = q('#gdProposals'); wrap.textContent = '';
  s.proposals.forEach(function (p, i) {
    var c = make('<div class="card" data-raw><div class="row tight"><h3 dir="auto"></h3><span class="status"></span></div><p class="hint" dir="auto"><b></b> <span></span></p><p class="hint" dir="auto"><b></b> <span></span></p><div class="row tight" style="margin:0"></div></div>');
    c.style.animation = 'ui-rise .4s var(--ui-out) backwards'; c.style.animationDelay = Math.min(i, 10) * 40 + 'ms';
    if (p.state === 'pending') c.style.borderColor = p.severity === 'critical' ? 'var(--dsw-alias-state-error-primary)' : p.severity === 'warning' ? 'var(--dsw-alias-state-warn-primary)' : 'var(--dsw-alias-border-l3)'; else c.style.opacity = '.75';
    c.querySelector('h3').textContent = p.summary; c.querySelector('.status').textContent = tr({ pending: 'بانتظار قرارك', accepted: 'مُنفَّذ', rejected: 'مرفوض' }[p.state] || 'مُتراجَع عنه');
    var b = c.querySelectorAll('b'), t = c.querySelectorAll('p span'), row = c.lastChild; b[0].textContent = tr('السبب:'); t[0].textContent = p.rootCause; b[1].textContent = tr('سينفذ:'); t[1].textContent = p.action;
    if (p.requiresRestart) { var w = document.createElement('p'); w.className = 'hint warn'; w.textContent = tr('تنبيه: يتطلب إعادة تشغيل هذا الخادم ليكتمل الأثر'); c.insertBefore(w, row); }
    function button(kind, text, body) { var n = document.createElement('button'); n.type = 'button'; n.className = 'ui-btn small ' + kind; n.textContent = tr(text); n.onclick = function () { n.classList.add('busy'); gdAct(body); }; row.appendChild(n); }
    if (p.state === 'pending') { button('primary', 'قبول وتنفيذ', { action: 'decide', id: p.id, accept: true }); button('danger', 'رفض', { action: 'decide', id: p.id, accept: false }); }
    else if (p.state === 'accepted' && p.undoable) button('', 'تراجع', { action: 'undo', id: p.id });
    wrap.appendChild(c);
  });
  q('#gdLogCard').style.display = s.log.length ? 'block' : 'none'; q('#gdLog').textContent = s.log.map(function (l) { return l.ts + ' — ' + l.event; }).join('\n');
}
function loadGuardian() { api('/tools/api/guardian', null, function (e, x) { if (!e && x.s === 200) gdRender(x.j); }); }
function gdAct(body, said) {
  api('/tools/api/guardian', { method: 'POST', body: body }, function (e, x) {
    if (failed(e, x)) { loadGuardian(); return; }
    if (x.j.message !== undefined) toast(x.j.message, x.j.ok === false); else if (said) toast(said);
    if (x.j.state !== undefined) gdRender(x.j.state);
  });
}
on('#gdSave', 'click', function () { gdTouched = false; gdAct({ enabled: q('#gdEnabled').checked, intervalMin: Number(q('#gdInterval').value), autoDirect: q('#gdAutoDirect').checked, stallMin: Number(q('#gdStall').value || 20) }, 'حُفظت إعدادات وكيل الصيانة'); });
on('#gdScan', 'click', function () { gdAct({ action: 'scan-now' }, 'اكتمل الفحص الفوري'); });

/* the model that explains errors */
function gdmSay(text, isErr) { var s = q('#gdmStatus'); s.textContent = text; s.className = 'note' + (isErr ? ' bad' : ''); }
function gdmLoad() {
  api('/tools/api/guardian/models', null, function (e, x) {
    if (e || x.s !== 200) return;
    var sel = q('#gdmSel'), list = x.j.models || []; sel.textContent = '';
    [{ id: '', label: tr('بلا نموذج (تشخيص بالأنماط فقط)') }].concat(list.map(function (m) { return { id: m.id, label: m.name + ' · ' + m.provider }; })).forEach(function (m) { var o = document.createElement('option'); o.value = m.id; o.textContent = m.label; o.dataset.raw = ''; sel.appendChild(o); });
    sel.value = x.j.activeId || ''; gdmSay(list.length ? tr('{n} نموذج محفوظ، والمفاتيح مخفية', { n: list.length }) : tr('لا نماذج بعد'));
  });
}
function gdmTell(name, t) { gdmSay(t.ok ? tr('«{n}» متصل ({ms} ms)', { n: name, ms: t.ms }) : tr('«{n}»: فشل الاتصال: {d}', { n: name, d: String(t.detail || '').slice(0, 110) }), !t.ok); }
function gdmAct(body, then) { gdmSay(tr('جارٍ اختبار الاتصال…')); api('/tools/api/guardian/models', { method: 'POST', body: body }, function (e, x) { if (failed(e, x)) { gdmLoad(); return; } then(x.j); }); }
on('#gdmAddBtn', 'click', function () {
  var name = q('#gdmName').value.trim(), body = { action: 'add', name: name, provider: q('#gdmProvider').value.trim(), model: q('#gdmModel').value.trim(), baseUrl: q('#gdmUrl').value.trim(), apiKey: q('#gdmKey').value.trim() };
  if (!name || !body.provider || !body.model || !body.baseUrl || !body.apiKey) { gdmSay(tr('أكمل كل الحقول (الاسم/المزوّد/المعرّف/الرابط/المفتاح)'), true); return; }
  gdmAct(body, function (j) { q('#gdmKey').value = ''; gdmLoad(); setTimeout(function () { gdmTell(name, j.test || {}); }, 300); });
});
on('#gdmTestBtn', 'click', function () { var id = q('#gdmSel').value; if (!id) { gdmSay(tr('اختر نموذجاً أولاً'), true); return; } gdmAct({ action: 'test', id: id }, function (j) { gdmTell((j.name || '') + ' · ' + (j.provider || ''), j.test || {}); }); });
on('#gdmSel', 'change', function () { if (this.value) gdmAct({ action: 'select', id: this.value }, function (j) { gdmTell(j.name || '', j.test || {}); }); });
on('#gdmDelBtn', 'click', function () {
  var sel = q('#gdmSel'), id = sel.value; if (!id) { gdmSay(tr('اختر نموذجاً أولاً'), true); return; }
  sure(tr('حذف النموذج «{n}» ومفتاحه؟', { n: sel.selectedOptions[0].textContent }), 'حذف').then(function (yes) { if (yes) api('/tools/api/guardian/models', { method: 'POST', body: { action: 'delete', id: id } }, function (e, x) { if (!failed(e, x)) { toast('حُذف النموذج'); gdmLoad(); } }); });
});
LOADERS.guardian = function () { loadGuardian(); gdmLoad(); }; onLang(function () { if (gdState) gdRender(gdState); if (tab === 'guardian') gdmLoad(); });
setInterval(function () { if (!document.hidden) loadGuardian(); }, 30000);

/* ---------------------------------------------------------------- researcher */
var rsTrialOk = false, rsState = null;
function rsRender(s) {
  rsState = s;
  q('#rsStatus').textContent = tr(s.running ? 'يعمل الآن…' : 'معطّل'); q('#rsStatus').className = 'note' + (s.running ? ' good' : '');
  q('#rsStart').style.display = s.running ? 'none' : ''; q('#rsStop').style.display = s.running ? '' : 'none'; q('#rsApprove').style.display = rsTrialOk && !s.running ? '' : 'none';
  q('#rsProgress').textContent = s.goal ? tr('الهدف: {g} — تنزيلات هذه الجولة: {n}', { g: s.goal, n: ltr(s.downloadsThisRun + '/' + s.maxDownloads) }) : '';
  var names = { harvested: 'اقتُطف', 'skipped-risk': 'مرفوض أمنيًا', 'skipped-done': 'منتهٍ سابقًا', failed: 'فشل التنزيل', empty: 'بلا فائدة' }, count = {};
  s.downloads.forEach(function (d) { count[d.result] = (count[d.result] || 0) + 1; });
  q('#rsDownloadsCard').style.display = s.downloads.length ? 'block' : 'none';
  q('#rsCounts').textContent = Object.keys(count).map(function (k) { return tr(names[k] || k) + ': ' + count[k]; }).join(' · ');
  fillTable('#rsTable', s.downloads, function (line, d) { line.innerHTML = '<td><span class="path" data-raw></span></td><td><span class="status ' + (d.result === 'harvested' ? 'completed' : d.result === 'failed' || d.result === 'skipped-risk' ? 'error' : '') + '"></span></td><td class="note" data-raw></td>'; line.children[0].firstChild.textContent = d.provider + '/' + d.id; line.children[1].firstChild.textContent = tr(names[d.result] || d.result); line.children[2].textContent = d.note || '—'; }, 'لا نتائج');
  var waiting = s.approvals.filter(function (a) { return a.state === 'pending'; }), v = q('#rsVersions'), ap = q('#rsApprovals'); v.textContent = ''; ap.textContent = '';
  q('#rsVersionsCard').style.display = s.versions.length || waiting.length ? 'block' : 'none';
  function line(box, text, label, name) { var n = make('<div class="folder" data-raw><span style="flex:1" dir="auto"></span><button type="button" class="ui-btn small danger"></button></div>'); n.firstChild.textContent = text; n.lastChild.textContent = tr(label); n.lastChild.onclick = function () { sure(tr('حذف النسخة {n} نهائيًا؟', { n: ltr(name) }), 'حذف').then(function (yes) { if (yes) rsAction({ action: 'delete-version', name: name }); }); }; box.appendChild(n); }
  s.versions.forEach(function (x) { line(v, x.name + ' — ' + tr('{n} ملف', { n: x.files }) + ' · ' + ltr(x.createdAt.slice(0, 16).replace('T', ' ')), 'حذف', x.name); });
  waiting.forEach(function (a) { var m = /v\d+/.exec(a.question); line(ap, tr('قرار مطلوب:') + ' ' + a.question, 'نفّذ الحذف', m ? m[0] : ''); });
  q('#rsLogCard').style.display = s.log.length ? 'block' : 'none'; q('#rsLog').textContent = s.log.map(function (l) { return l.ts + ' — ' + l.event; }).join('\n');
}
function rsLoad() { api('/tools/api/research', null, function (e, x) { if (!e && x.s === 200) rsRender(x.j); }); }
function rsAction(body) {
  api('/tools/api/research', { method: 'POST', body: body }, function (e, x) {
    if (failed(e, x)) return;
    if (x.j.message !== undefined) toast(x.j.message, !x.j.ok);
    if (x.j.checks !== undefined) { rsTrialOk = x.j.ok; toast(tr(x.j.ok ? 'النسخة التجريبية سليمة' : 'النسخة التجريبية فيها إخفاقات') + ' — ' + x.j.checks.join(' · ').slice(0, 180), !x.j.ok); }
    if (x.j.state !== undefined) rsRender(x.j.state);
  });
}
on('#rsStart', 'click', function () { var g = q('#rsGoal').value.trim(); if (!g) { toast('اكتب هدف البحث أولًا', true); return; } rsTrialOk = false; rsAction({ action: 'start', goal: g }); });
on('#rsStop', 'click', function () { rsAction({ action: 'stop' }); }); on('#rsTrial', 'click', function () { rsAction({ action: 'trial' }); }); on('#rsApprove', 'click', function () { rsAction({ action: 'approve' }); });
LOADERS.research = rsLoad; onLang(function () { if (rsState) rsRender(rsState); });
setInterval(function () { if (!document.hidden && rsState && rsState.running) rsLoad(); }, 5000);
