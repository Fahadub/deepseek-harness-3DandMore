/**
 * صفحة Godot في المركز — فتح المحرر الرسمي على أي مساحة عمل + قراءة كتاب القدرات.
 */
export function renderGodotPage(): string {
  return `<!doctype html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>استوديو Godot — ديب سيك هارنس 3D</title>
<style>
  :root { --bg:#0d0e12; --bg2:#16181f; --bd:#2a2d38; --tx:#e8eaf0; --dim:#9aa0ae; --ac:#6fb3ff; --ok:#2ea043 }
  * { box-sizing:border-box }
  body { margin:0; background:var(--bg); color:var(--tx); font-family:'Segoe UI',Tahoma,sans-serif; min-height:100vh; display:flex; flex-direction:column; align-items:center; padding:28px 20px }
  .topbar { width:min(680px,94vw); display:flex; align-items:center; justify-content:space-between; margin-bottom:20px }
  .navlink { display:inline-flex; align-items:center; gap:6px; color:var(--dim); text-decoration:none; font-size:13px; padding:6px 12px; border:1px solid var(--bd); border-radius:9px; background:var(--bg2); transition:all .12s ease }
  .navlink:hover { color:var(--tx); border-color:var(--ac) }
  .logo-wrap { width:76px; height:76px; border-radius:20px; background:rgba(111,179,255,.10); border:1px solid rgba(111,179,255,.28); display:grid; place-items:center }
  .logo { width:52px; height:52px; display:block }
  h1 { font-size:21px; margin:14px 0 6px; font-weight:600 }
  p.sub { color:var(--dim); font-size:13px; margin:0 0 22px; text-align:center; max-width:660px; line-height:1.9 }
  .panel { background:var(--bg2); border:1px solid var(--bd); border-radius:14px; padding:20px; width:min(680px,94vw) }
  .row { display:flex; gap:10px; align-items:center; margin:10px 0; flex-wrap:wrap }
  select, button { background:var(--bg); color:var(--tx); border:1px solid var(--bd); border-radius:9px; padding:9px 14px; font-size:13.5px; font-family:inherit }
  select { flex:1; min-width:220px }
  button { cursor:pointer; display:inline-flex; align-items:center; gap:7px; transition:border-color .12s ease, background .12s ease }
  button.primary { border-color:var(--ac); color:var(--ac); background:rgba(111,179,255,.08) }
  button:hover { border-color:var(--ac); background:rgba(111,179,255,.14) }
  .note { color:var(--dim); font-size:12.5px; margin-top:10px; line-height:1.9 }
  #book { white-space:pre-wrap; direction:rtl; text-align:right; font-size:12.5px; background:var(--bg); border:1px solid var(--bd); border-radius:10px; padding:14px; max-height:420px; overflow:auto; margin-top:14px; display:none }
</style>
</head>
<body>
  <div class="topbar">
    <a class="navlink" href="/tools"><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="13.5" width="7" height="7" rx="1.5"/></svg>مركز الأدوات</a>
    <a class="navlink" href="/tools/studio"><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="#e8d44d" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polygon points="12,3 21,19.5 3,19.5"/><polygon points="12,19.5 7.5,11.2 16.5,11.2"/></svg>استوديو JS</a>
  </div>
  <div class="logo-wrap">
    <svg class="logo" viewBox="0 0 24 24" fill="none" stroke="#6fb3ff" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
      <path d="M7 7V4.4l2.5 1.3L12 3.4l2.5 2.3L17 4.4V7"/>
      <path d="M5 9.5H3v4.6h2M19 9.5h2v4.6h-2"/>
      <path d="M5 8.5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v7.2a4.3 4.3 0 0 1-4.3 4.3H9.3A4.3 4.3 0 0 1 5 15.7z"/>
      <circle cx="9.2" cy="12" r="1.45" fill="#6fb3ff" stroke="none"/>
      <circle cx="14.8" cy="12" r="1.45" fill="#6fb3ff" stroke="none"/>
      <path d="M12 12v2.1"/>
      <path d="M7.2 16.4h2.4v1.4h4.8v-1.4h2.4"/>
    </svg>
  </div>
  <h1>استوديو Godot 4.7 — بكامل مميزاته</h1>
  <p class="sub">المحرر الرسمي Godot 4.7.2 محمّل داخل الهارنس. يقرأ الوكيل كتاب قدراته في أول برومت (الهيكلية + GDScript/C# + المقاسات + الفحص عبر godot_verify) ثم يبني لك مشروع لعبة 2D أو 3D كاملاً يفتح هنا بلا أخطاء.</p>
  <div class="panel">
    <div class="row">
      <select id="ws"></select>
      <button class="primary" id="openBtn"><svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polygon points="6,4 20,12 6,20"/></svg>افتح محرر Godot على المشروع</button>
    </div>
    <div class="row">
      <button id="bookBtn"><svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>اعرض كتاب قدرات Godot (ما يقرؤه الوكيل)</button>
    </div>
    <p class="note">تلميح للوكيل عند طلب لعبة Godot: «استدعِ game_build_guide واقرأ tools-suite/godot/GODOT-CAPABILITIES.md أولًا ثم ابنِ المشروع كاملًا وتحقّق بـ godot_verify» — وسيتبع بروتوكول الاستكشاف والتذكر.</p>
    <div id="book"></div>
  </div>
<script>
  const q = s => document.querySelector(s)
  fetch('/tools/api/workspaces').then(r => r.json()).then(j => {
    j.workspaces.forEach(w => { const o = document.createElement('option'); o.value = w.id; o.textContent = w.path; q('#ws').appendChild(o) })
  }).catch(() => {})
  q('#openBtn').onclick = () => {
    fetch('/tools/api/godot/open', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ws: q('#ws').value }) })
      .then(r => r.json()).then(j => alert(j.ok ? 'فُتح محرر Godot على المشروع ✓' : 'فشل: ' + (j.error || 'غير معروف')))
      .catch(e => alert('فشل الاتصال: ' + e))
  }
  q('#bookBtn').onclick = () => {
    const b = q('#book')
    if (b.style.display === 'block') { b.style.display = 'none'; return }
    fetch('/tools/api/godot/book').then(r => r.text()).then(t => { b.textContent = t; b.style.display = 'block' })
  }
</script>
</body>
</html>`
}
