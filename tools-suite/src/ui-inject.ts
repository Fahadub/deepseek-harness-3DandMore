/**
 * Tools UI injection into the main Web UI index.
 * Uses the webserver's tapIndex seam to add dsh-native workspace controls:
 *  - ZERO floating dock, ZERO TTS ("استمع للرد"), ZERO duplicate Settings button.
 *  - Injects workspace items ONLY inside the sidebar's «المزيد / More / 更多» menu
 *    matching native Menu.module.css colors, spacing, icons, and ordering.
 *  - Full real-time AR / EN / ZH localization for Build Mode, 3D Assets GLB Gallery,
 *    More menu entries, buttons, toasts & prompts (preserving proper engine/tool/GLB names).
 *  - Strict opt-in 3D Assets linking (OFF by default) + full GLB Gallery with 3D Preview,
 *    Hide/Unhide (model skips hidden), and Delete.
 */
import type { Context } from '@deepseek-ai/cordis'
import { BUILD_PROTOCOL_TEXT } from './lib/game-build-guide.ts'
import type {} from '@deepseek-ai/dsh-host-webserver'

export const name = 'tool-ui-inject'
export const inject = ['webServer']

const INJECTED_SNIPPET = `
<style id="tools-ui-style">
/* Strict native token alignment with Menu.module.css (--dsw-alias-* & --dsw-specific-menu) */
.tools-menu-sep{height:1px;margin:4px 2px;flex:0 0 auto;background:var(--dsw-alias-border-l1,rgba(255,255,255,.08))}
.tools-menu-wrap{position:relative;display:flex;flex-direction:column;flex:0 0 auto}
.tools-menu-item{display:flex;align-items:center;gap:8px;width:100%;min-height:40px;padding:8px 10px;border:none;border-radius:10px;
  background:transparent;color:var(--dsw-alias-label-primary,rgb(249,250,251));font-family:inherit;font-size:14px;line-height:22px;
  cursor:pointer;text-align:start;user-select:none;transition:background .12s ease}
.tools-menu-item:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(255,255,255,.06))}
.tools-menu-ic{display:inline-flex;flex:none;width:16px;height:16px;align-items:center;justify-content:center;
  color:var(--dsw-alias-label-tertiary,rgb(173,178,184))}
.tools-menu-lbl{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.tools-menu-dot{width:7px;height:7px;border-radius:50%;flex:none;background:var(--dsw-alias-state-success-primary,#2ea043);display:none}
.tools-menu-dot.on{display:inline-block}

/* Fallback native More trigger + popover ONLY on 0.1.x builds without built-in Account/More menu */
#dsh-more-btn{display:flex;align-items:center;gap:8px;width:100%;min-height:36px;padding:7px 10px;margin-bottom:4px;border:none;
  border-radius:10px;background:transparent;color:var(--dsw-alias-label-primary,rgb(249,250,251));font-family:inherit;font-size:14px;
  line-height:20px;cursor:pointer;text-align:start;user-select:none;transition:background .12s ease}
#dsh-more-btn:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(255,255,255,.06))}
#dsh-more-btn .ic{display:inline-flex;width:16px;height:16px;flex:none;align-items:center;justify-content:center;
  color:var(--dsw-alias-label-tertiary,rgb(173,178,184))}
#dsh-more-popover{position:fixed;z-index:1100;display:none;min-width:218px;max-width:300px;padding:4px;box-sizing:border-box;
  flex-direction:column;border:1px solid var(--dsw-alias-border-inverted,rgba(255,255,255,.12));border-radius:12px;
  background:var(--dsw-specific-menu,rgb(35,35,36));box-shadow:var(--dsw-shadow-lv3,0 12px 36px rgba(0,0,0,.45))}
#dsh-more-popover.on{display:flex;animation:tools-fade .14s ease}

#tools-assets-note{position:fixed;bottom:24px;left:50%;transform:translateX(-50%);z-index:9999;display:none;
  padding:10px 14px;border-radius:12px;font-size:13px;line-height:1.7;max-width:min(460px,calc(100vw - 32px));
  border:1px solid var(--dsw-alias-state-success-primary,#2ea043);
  background:var(--dsw-alias-bg-layer-1,rgb(35,35,36));color:var(--dsw-alias-label-primary,rgb(249,250,251));
  box-shadow:0 12px 40px rgba(0,0,0,.45)}
#tools-assets-note.on{display:block;animation:tools-fade .18s ease}

/* Shared modal styles */
.dsh-modal-bg{position:fixed;inset:0;z-index:9996;display:none;align-items:center;justify-content:center;
  background:var(--dsw-alias-bg-mask-1,rgba(0,0,0,.55));backdrop-filter:blur(3px);
  font-family:var(--dsw-font-family,-apple-system,"Segoe UI","Microsoft YaHei",sans-serif)}
.dsh-modal-bg.on{display:flex;animation:tools-fade .18s ease}
.dsh-modal-panel{background:var(--dsw-alias-bg-layer-1,rgb(35,35,36));
  border:1px solid var(--dsw-alias-border-l2,rgba(255,255,255,.12));border-radius:16px;
  display:flex;flex-direction:column;overflow:hidden;
  box-shadow:0 24px 64px rgba(0,0,0,.55);animation:tools-rise .2s cubic-bezier(.2,.9,.3,1)}
.dsh-mhead{display:flex;align-items:center;gap:10px;padding:14px 18px;flex-wrap:wrap;
  border-bottom:1px solid var(--dsw-alias-border-l1,rgba(255,255,255,.08))}
.dsh-mhead .t{font-size:14.5px;font-weight:600;color:var(--dsw-alias-label-primary,rgb(249,250,251));flex:1;min-width:140px}
.dsh-btn{display:inline-flex;align-items:center;justify-content:center;gap:6px;padding:6px 12px;border-radius:8px;cursor:pointer;
  border:1px solid var(--dsw-alias-border-l2,rgba(255,255,255,.12));background:transparent;
  color:var(--dsw-alias-label-primary,rgb(249,250,251));font-size:12.5px;font-family:inherit;transition:background .12s ease}
.dsh-btn:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(255,255,255,.08))}
.dsh-btn.primary{border-color:var(--dsw-alias-state-success-primary,#2ea043);color:var(--dsw-alias-state-success-primary,#2ea043)}
.dsh-btn.danger{border-color:rgba(248,81,73,.42);color:#f85149}
.dsh-btn.danger:hover{background:rgba(248,81,73,.14)}

/* Build mode modal */
#tools-build .dsh-modal-panel{width:min(580px,92vw);max-height:82vh}
#tools-build .bbody{overflow:auto;padding:4px 0 12px}
#tools-build .bopt{display:flex;flex-direction:column;gap:4px;width:calc(100% - 32px);margin:10px 16px;padding:14px 16px;border-radius:12px;cursor:pointer;
  border:1px solid var(--dsw-alias-border-l2,rgba(255,255,255,.12));background:transparent;text-align:start;
  color:var(--dsw-alias-label-primary,rgb(249,250,251));font-family:inherit;transition:all .12s ease}
#tools-build .bopt:hover{border-color:var(--dsw-alias-state-success-primary,#2ea043);background:var(--dsw-alias-interactive-bg-hover,rgba(255,255,255,.05))}
#tools-build .bopt .n{display:flex;align-items:center;gap:8px;font-size:15px;font-weight:600}
#tools-build .bopt .n svg{flex:none;display:block}
#tools-build .bopt .d{font-size:12.5px;line-height:1.7;color:var(--dsw-alias-label-tertiary,rgb(173,178,184))}

/* GLB Assets Gallery & Link modal */
#tools-assets-modal .dsh-modal-panel{width:min(1040px,95vw);height:min(86vh,780px)}
#tools-assets-modal .abar{display:flex;align-items:center;gap:8px;padding:10px 16px;flex-wrap:wrap;
  border-bottom:1px solid var(--dsw-alias-border-l1,rgba(255,255,255,.08));background:var(--dsw-alias-bg-layer-2,rgba(255,255,255,.02))}
#tools-assets-modal .aswitch{display:inline-flex;align-items:center;gap:8px;padding:6px 12px;border-radius:999px;cursor:pointer;
  border:1px solid var(--dsw-alias-border-l2,rgba(255,255,255,.14));font-size:13px;color:var(--dsw-alias-label-primary,rgb(249,250,251))}
#tools-assets-modal .aswitch.on{border-color:var(--dsw-alias-state-success-primary,#2ea043);background:rgba(46,160,67,.14)}
#tools-assets-modal .ainput{flex:1;min-width:180px;max-width:280px;padding:6px 10px;border-radius:8px;
  border:1px solid var(--dsw-alias-border-l2,rgba(255,255,255,.12));background:var(--dsw-alias-bg-base,rgb(21,21,23));
  color:var(--dsw-alias-label-primary,rgb(249,250,251));font-size:12.5px;font-family:inherit}
#tools-assets-modal .aselect{padding:6px 10px;border-radius:8px;border:1px solid var(--dsw-alias-border-l2,rgba(255,255,255,.12));
  background:var(--dsw-alias-bg-base,rgb(21,21,23));color:var(--dsw-alias-label-primary,rgb(249,250,251));font-size:12.5px;font-family:inherit}
#tools-assets-modal .abody{flex:1;min-height:0;display:flex;gap:12px;padding:12px 16px;overflow:hidden}
#tools-assets-modal .agrid{flex:1;min-width:0;overflow:auto;display:grid;grid-template-columns:repeat(auto-fill,minmax(215px,1fr));gap:10px;align-content:start}
#tools-assets-modal .acard{display:flex;flex-direction:column;gap:6px;padding:10px;border-radius:10px;
  border:1px solid var(--dsw-alias-border-l1,rgba(255,255,255,.08));background:var(--dsw-alias-bg-layer-2,rgba(255,255,255,.03))}
#tools-assets-modal .acard.hidden{opacity:.52;border-style:dashed}
#tools-assets-modal .aname{font-size:12.5px;font-weight:600;color:var(--dsw-alias-label-primary,rgb(249,250,251));
  direction:ltr;text-align:left;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#tools-assets-modal .arel{font-size:11px;color:var(--dsw-alias-label-tertiary,rgb(173,178,184));
  direction:ltr;text-align:left;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#tools-assets-modal .aprev{width:340px;flex:none;display:none;flex-direction:column;gap:8px;padding:10px;border-radius:12px;
  border:1px solid var(--dsw-alias-border-l2,rgba(255,255,255,.12));background:var(--dsw-alias-bg-base,rgb(21,21,23))}
#tools-assets-modal .aprev.on{display:flex}
#tools-assets-modal .aprev iframe{width:100%;height:300px;border:none;border-radius:8px;background:#0d0e12;display:block}
#tools-assets-modal .ahint{padding:8px 16px;font-size:12px;color:var(--dsw-alias-label-tertiary,rgb(173,178,184));
  border-top:1px solid var(--dsw-alias-border-l1,rgba(255,255,255,.08))}
@media(max-width:760px){#tools-assets-modal .abody{flex-direction:column}#tools-assets-modal .aprev{width:100%}}

/* Tools Hub overlay */
#tools-overlay{position:fixed;inset:0;z-index:9995;display:none;
  background:var(--dsw-alias-bg-mask-1,rgba(0,0,0,.5));backdrop-filter:blur(3px)}
#tools-overlay.on{display:block;animation:tools-fade .18s ease}
#tools-overlay .frame{position:absolute;inset:18px;border-radius:16px;overflow:hidden;
  border:1px solid var(--dsw-alias-border-l2,rgba(255,255,255,.12));
  box-shadow:0 32px 90px rgba(0,0,0,.55);background:var(--dsw-alias-bg-base,rgb(21,21,23));
  animation:tools-rise .22s cubic-bezier(.2,.9,.3,1)}
#tools-overlay iframe{width:100%;height:100%;border:none;display:block}
#tools-overlay .close{position:absolute;top:28px;inset-inline-end:28px;z-index:2;
  background:var(--dsw-alias-button-floating-fill,rgb(44,44,46));border-radius:999px;padding:7px 14px}

@keyframes tools-fade{from{opacity:0}to{opacity:1}}
@keyframes tools-rise{from{opacity:0;transform:translateY(14px) scale(.985)}to{opacity:1;transform:none}}
[class*="ommand"]{unicode-bidi:plaintext}
[class*="ommand"] *{unicode-bidi:plaintext}
</style>

<div id="tools-assets-note"><span id="tools-assets-note-txt"></span></div>

<div id="dsh-more-popover" role="menu" aria-label="More"></div>

<div id="tools-assets-modal" class="dsh-modal-bg">
  <div class="dsh-modal-panel">
    <div class="dsh-mhead">
      <span class="t" id="dsh-assets-title"></span>
      <label class="aswitch" id="dsh-assets-switch">
        <input type="checkbox" id="dsh-assets-link-cb" style="margin:0;cursor:pointer">
        <span id="dsh-assets-link-txt"></span>
      </label>
      <button type="button" class="dsh-btn" id="dsh-assets-close"></button>
    </div>
    <div class="abar">
      <input type="text" class="ainput" id="dsh-assets-search">
      <select class="aselect" id="dsh-assets-filter">
        <option value="all" id="dsh-opt-all"></option>
        <option value="visible" id="dsh-opt-vis"></option>
        <option value="hidden" id="dsh-opt-hid"></option>
      </select>
      <button type="button" class="dsh-btn" id="dsh-assets-unhide-all" style="display:none"></button>
      <span id="dsh-assets-stats" style="font-size:12px;color:var(--dsw-alias-label-tertiary,rgb(173,178,184));margin-inline-start:auto"></span>
    </div>
    <div class="abody">
      <div class="agrid" id="dsh-assets-grid"></div>
      <div class="aprev" id="dsh-assets-preview">
        <div style="display:flex;align-items:center;gap:8px">
          <span id="dsh-prev-title" style="flex:1;font-size:12.5px;font-weight:600;direction:ltr;text-align:left;overflow:hidden;text-overflow:ellipsis;white-space:nowrap"></span>
          <button type="button" class="dsh-btn" id="dsh-prev-close" style="padding:3px 8px;font-size:11.5px"></button>
        </div>
        <iframe id="dsh-prev-frame" title="3D GLB Preview"></iframe>
        <span id="dsh-prev-hint" style="font-size:11px;color:var(--dsw-alias-label-tertiary,rgb(173,178,184))"></span>
      </div>
    </div>
    <div class="ahint" id="dsh-assets-hint"></div>
  </div>
</div>

<div id="tools-build" class="dsh-modal-bg">
  <div class="dsh-modal-panel">
    <div class="dsh-mhead">
      <span class="t" id="dsh-build-title"></span>
      <button type="button" class="dsh-btn" id="tools-build-x"></button>
    </div>
    <div class="bbody">
      <button class="bopt" data-mode="three">
        <span class="n"><svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="#e8d44d" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polygon points="12,3 21,19.5 3,19.5"/><polygon points="12,19.5 7.5,11.2 16.5,11.2"/></svg><span data-bm-title="three"></span></span>
        <span class="d" data-bm-desc="three"></span>
      </button>
      <button class="bopt" data-mode="godot">
        <span class="n"><svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="#6fb3ff" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M7 7V4.6l2.5 1.2L12 3.6l2.5 2.2L17 4.6V7"/><path d="M5 9.5H3.2v4.3H5M19 9.5h1.8v4.3H19"/><path d="M5 8.6a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v7a4.2 4.2 0 0 1-4.2 4.2H9.2A4.2 4.2 0 0 1 5 15.6z"/><circle cx="9.2" cy="12" r="1.2" fill="#6fb3ff" stroke="none"/><circle cx="14.8" cy="12" r="1.2" fill="#6fb3ff" stroke="none"/><path d="M7.4 16.3h2.2v1.2h4.8v-1.2h2.2"/></svg><span data-bm-title="godot"></span></span>
        <span class="d" data-bm-desc="godot"></span>
      </button>
      <button class="bopt" data-mode="blender">
        <span class="n"><svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="#f0a04b" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="13.8" cy="13.5" r="5.2"/><circle cx="13.8" cy="13.5" r="2" fill="#6fb3ff" stroke="none"/><path d="M3.5 12.6h5.5M5.2 7.5l5.4 2.8M5.8 18.2l4.1-3.1"/></svg><span data-bm-title="blender"></span></span>
        <span class="d" data-bm-desc="blender"></span>
      </button>
      <button class="bopt" data-mode="mixed">
        <span class="n"><svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="#4ecb8d" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3 20 7.5 12 12 4 7.5z"/><path d="m4 12 8 4.5 8-4.5"/><path d="m4 16.5 8 4.5 8-4.5"/></svg><span data-bm-title="mixed"></span></span>
        <span class="d" data-bm-desc="mixed"></span>
      </button>
      <button class="bopt" data-mode="rpg2d">
        <span class="n"><svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="#c084fc" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l6.5 4.2v7.6L12 21l-6.5-6.2V7.2z"/><path d="M12 7.5 15 12l-3 4.5L9 12z"/></svg><span data-bm-title="rpg2d"></span></span>
        <span class="d" data-bm-desc="rpg2d"></span>
      </button>
      <button class="bopt" data-mode="off">
        <span class="n"><svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3.5 12a8.5 8.5 0 1 0 2.6-6.1L3.5 8.3"/><path d="M3.5 3.5v4.8h4.8"/></svg><span data-bm-title="off"></span></span>
        <span class="d" data-bm-desc="off"></span>
      </button>
    </div>
  </div>
</div>

<div id="tools-overlay">
  <div class="frame"><iframe id="tools-frame" title="Tools Hub"></iframe></div>
  <button type="button" class="dsh-btn close" id="tools-close"></button>
</div>

<script>
(function () {
  var assetsLinked = false;
  var galleryItems = [];
  var previewViewer = null;
  var lastAppliedLang = '';

  /* ---- Full AR / EN / ZH Localization (keeping proper names: three.js, Godot 4.7, Blender 4.5, Solarus Lua, GLB, PBR, etc.) ---- */
  var I18N = {
    ar: {
      dir: 'rtl',
      more: 'المزيد',
      menuAssets: 'أصول 3D (معرض GLB)',
      menuBuild: 'وضع البناء',
      menuHub: 'مركز الأدوات',
      close: 'إغلاق',
      assetsTitle: 'أصول 3D — الربط ومعرض مجسمات GLB',
      linkOn: 'مربوط مع الذكاء الاصطناعي (مفعّل)',
      linkOff: 'ربط الأصول مع الذكاء الاصطناعي (مغلق)',
      searchPh: 'ابحث في مجسمات GLB بالاسم…',
      optAll: 'الكل',
      optVis: 'الظاهرة للنموذج',
      optHid: 'المخفية عن النموذج',
      unhideAll: 'إظهار الكل',
      loadingGallery: 'جارٍ تحميل معرض مجسمات GLB…',
      galleryErr: 'تعذر تحميل معرض الأصول',
      noMatch: 'لا توجد مجسمات GLB مطابقة',
      badgeVis: 'ظاهر للنموذج',
      badgeHid: 'مخفي عن النموذج',
      btnPrev: 'معاينة 3D',
      btnHide: 'إخفاء',
      btnShow: 'إظهار',
      btnDel: 'حذف',
      prevHint: 'اسحب للتدوير · عجلة الفأرة للتقريب',
      assetsHint: 'الذكاء الاصطناعي لا يستخدم هذه الأصول في أي طلب إلا عند تفعيل «ربط الأصول» هنا أو ذكرها صراحةً في رسالتك. أي مجسم تُخفيه أو تحذفه يتجاوزه النموذج تلقائياً.',
      statsFmt: function (tot, vis, hid) { return tot + ' مجسم GLB · ' + vis + ' ظاهر · ' + hid + ' مخفي'; },
      noteLinked: function (vis, hid) { return 'تم ربط الأصول — النموذج يرى الآن ' + vis + ' مجسم GLB (المخفي: ' + hid + ')'; },
      noteUnlinked: 'تم فصل الأصول — النموذج لن يستخدم الأصول الجاهزة إلا بطلب صريح',
      noteLinkErr: 'تعذر تحديث حالة ربط الأصول',
      noteUnhideAll: 'أُعيد إظهار جميع مجسمات GLB',
      noteHidden: 'تم إخفاء المجسم — سيتجاوزه النموذج',
      noteShown: 'تم إظهار المجسم للنموذج',
      noteDeleted: function (nm) { return 'تم حذف المجسم نهائياً: ' + nm; },
      confirmDel: function (nm) { return 'حذف المجسم «' + nm + '» نهائياً حتى يتجاوزه النموذج؟'; },
      notePrevErr: 'تعذر معاينة المجسم 3D',
      noteViewerErr: 'تعذر تشغيل عارض 3D',
      noteOpenChat: 'افتح محادثة لإرسال التوجيه',
      buildTitle: 'وضع البناء — اختر المحرك أو بيئة 3D',
      noteBuildSet: function (nm) { return 'وضع البناء: ' + nm + ' — أُرسل التوجيه للوكيل'; },
      noteBuildOff: 'أُلغي وضع البناء',
      bm: {
        three: {
          name: 'three.js',
          title: 'بناء بـ three.js',
          desc: 'لعبة ويب 3D كاملة بالمكتبة المحلية — تعمل بالمتصفح فوراً، مع فيزياء دقيقة وتدقيق تلقائي عبر physics_and_camera_audit وvisual_eye وgame_playtest',
          prompt: 'MODE-READY: وضع three.js مُفعّل — لا تبدأ البناء الآن — ابنِ اللعبة كتطبيق ويب كامل بمكتبة three.js المحلية (انسخ الإضافات المطلوبة فقط من tools-suite/three واتبع كتاب CAPABILITIES.md وuniversal-game-architecture.md). تتوفر لديك ترسانة 250 أداة مرنة بلا قيود تصميم عبر studio_toolbox وورش 3D/2D الـ12 (156 أداة 3D + 39 أداة 2D). لا تستخدم الأصول الجاهزة (local_assets) إلا إذا طلبها المستخدم صراحةً أو فعّل «ربط الأصول 3D» من قائمة المزيد؛ افحص المجسمات بـ asset_inspect وتحقق بـ physics_and_camera_audit وvisual_eye وgame_playtest.',
        },
        godot: {
          name: 'Godot 4.7',
          title: 'بناء بـ Godot 4.7',
          desc: 'مشروع لعبة كامل 2D/3D بـ GDScript أو C# يفتح بالمحرر بلا أخطاء — وفق كتاب GODOT-CAPABILITIES مع التحقق عبر godot_verify',
          prompt: 'MODE-READY: وضع Godot 4.7 مُفعّل — لا تبدأ البناء الآن — ابنِ مشروع Godot 4.x كاملاً يفتح بالمحرر بلا أخطاء وفق كتاب GODOT-CAPABILITIES وuniversal-game-architecture.md (هيكل project.godot/scenes/scripts/assets، GDScript أو C#، مقاسات مترية واقعية، واجهة عربية RTL). لا تستخدم الأصول الجاهزة (local_assets) إلا إذا طلبها المستخدم صراحةً أو فعّل «ربط الأصول 3D» من قائمة المزيد؛ وتحقق عبر godot_verify.',
        },
        blender: {
          name: 'Blender 4.5',
          title: 'نمذجة وتجهيز بـ Blender 4.5',
          desc: 'بناء مجسمات 3D احترافية، خامات PBR، هياكل عظمية وحركة (Rig/NLA)، فحص عبر asset_inspect وتصوير 360° عبر blender_turntable',
          prompt: 'MODE-READY: وضع Blender 4.5 مُفعّل — لا تبدأ البناء الآن — اتبع كتاب tools-suite/blender/BLENDER-CAPABILITIES.md بدقة (توافق API 4.5: BLENDER_EEVEE_NEXT ومقابس Principled BSDF الحديثة). ابنِ المجسمات أو الهياكل العظمية بـ blender_code، افحص الأبعاد والـUVs والمواد بـ asset_inspect، صوّر 4 زوايا بـ blender_turntable لمراجعة الجودة بصرياً قبل التصدير النظيف إلى GLB.',
        },
        mixed: {
          name: 'Blender + Godot + three.js',
          title: 'مزج المحركين معاً (Blender + Godot + three.js)',
          desc: 'معاينة وواجهة ويب بـ three.js + لعبة كاملة بـ Godot — بنفس الأصول الموحدة المفحوصة والمعالجة بـ Blender',
          prompt: 'MODE-READY: وضع المزيج مُفعّل — لا تبدأ البناء الآن — three.js + Godot + Blender: قرّر لكل مكوّن الأنسب: المعاينة والواجهات والعارض الفوري بـ three.js، واللعبة الفعلية مشروع Godot كامل، مع أصول موحدة مفحوصة بـ asset_inspect ومعالجة بـ asset_pipeline في Blender. لا تستخدم الأصول الجاهزة إلا إذا طلبها المستخدم أو فعّل ربط الأصول. انتظر وصف اللعبة من العميل.',
        },
        rpg2d: {
          name: '2D / RPG (Godot 2D / Solarus Lua)',
          title: 'بناء لعبة 2D / RPG (Godot 2D أو Solarus Lua)',
          desc: 'خرائط بلاطات TileMapLayer، شخصيات متحركة، حوارات NPC، نظام قتال ومهام وحقيبة ومتاجر بـ Godot 2D أو Solarus Lua',
          prompt: 'MODE-READY: وضع 2D / RPG مُفعّل — لا تبدأ البناء الآن — ابنِ لعبة 2D/RPG كاملة بـ Godot 2D (TileMapLayer، AnimatedSprite2D، حوارات NPC، قتال، مهام، حقيبة، حفظ) أو Solarus Lua (SOLARUS-CAPABILITIES.md) حسب الطلب، بواجهة عربية RTL ودون استخدام الأصول الجاهزة إلا بطلب صريح أو عند تفعيل ربط الأصول.',
        },
        off: {
          name: '',
          title: 'إلغاء وضع البناء (الوضع الذكي الشامل)',
          desc: 'يختار الوكيل المحرك واللغة الأنسب تلقائياً (Godot / three.js / Blender / Solarus / Unity / Unreal / Phaser / Python)',
          prompt: 'أُلغي وضع البناء المحدد — عد لاختيار المحرك واللغة الأنسب تلقائياً حسب طلبي في كل مرة.',
        },
      },
    },
    en: {
      dir: 'ltr',
      more: 'More',
      menuAssets: '3D Assets (GLB Gallery)',
      menuBuild: 'Build Mode',
      menuHub: 'Tools Hub',
      close: 'Close',
      assetsTitle: '3D Assets — Link & GLB Gallery',
      linkOn: 'Linked to AI (Enabled)',
      linkOff: 'Link 3D Assets to AI (Off)',
      searchPh: 'Search GLB models by name…',
      optAll: 'All',
      optVis: 'Visible to AI',
      optHid: 'Hidden from AI',
      unhideAll: 'Show All',
      loadingGallery: 'Loading GLB gallery…',
      galleryErr: 'Failed to load asset gallery',
      noMatch: 'No matching GLB models found',
      badgeVis: 'Visible to AI',
      badgeHid: 'Hidden from AI',
      btnPrev: '3D Preview',
      btnHide: 'Hide',
      btnShow: 'Show',
      btnDel: 'Delete',
      prevHint: 'Drag to orbit · Scroll wheel to zoom',
      assetsHint: 'The AI never uses these ready-made assets on any request unless you enable "Link 3D Assets" here or mention them explicitly in your prompt. Any GLB you hide or delete is automatically skipped by the model.',
      statsFmt: function (tot, vis, hid) { return tot + ' GLB · ' + vis + ' visible · ' + hid + ' hidden'; },
      noteLinked: function (vis, hid) { return '3D Assets linked — AI now sees ' + vis + ' GLB models (' + hid + ' hidden)'; },
      noteUnlinked: '3D Assets unlinked — AI will not use ready-made assets unless requested',
      noteLinkErr: 'Failed to update 3D Assets link state',
      noteUnhideAll: 'All GLB models are now visible again',
      noteHidden: 'Model hidden — AI will skip it',
      noteShown: 'Model restored — visible to AI',
      noteDeleted: function (nm) { return 'Model permanently deleted: ' + nm; },
      confirmDel: function (nm) { return 'Permanently delete "' + nm + '" from disk so the AI skips it?'; },
      notePrevErr: 'Failed to preview 3D model',
      noteViewerErr: 'Failed to initialize 3D viewer',
      noteOpenChat: 'Open a chat session to send the build mode instruction',
      buildTitle: 'Build Mode — Choose Engine or 3D Pipeline',
      noteBuildSet: function (nm) { return 'Build Mode: ' + nm + ' — instruction sent to agent'; },
      noteBuildOff: 'Build Mode disabled',
      bm: {
        three: {
          name: 'three.js',
          title: 'Build with three.js',
          desc: 'Complete 3D web game using the local bundled three.js — runs instantly in browser with accurate physics and automated checks via physics_and_camera_audit, visual_eye & game_playtest',
          prompt: 'MODE-READY: three.js mode active — do NOT start building yet — build the game as a full web app with local bundled three.js (copy only needed addons from tools-suite/three and follow CAPABILITIES.md & universal-game-architecture.md). You have 250 style-agnostic 3D/2D/Engineering tools via studio_toolbox & the 12 workbenches (156 3D + 39 2D). Do NOT use local_assets unless the user explicitly asks or enables the 3D Assets link in More; inspect meshes with asset_inspect and verify via physics_and_camera_audit, visual_eye & game_playtest.',
        },
        godot: {
          name: 'Godot 4.7',
          title: 'Build with Godot 4.7',
          desc: 'Complete 2D/3D Godot 4.x project in GDScript or C# that opens cleanly in the editor — follows GODOT-CAPABILITIES and verifies via godot_verify',
          prompt: 'MODE-READY: Godot 4.7 mode active — do NOT start building yet — build a complete error-free Godot 4.x project following GODOT-CAPABILITIES & universal-game-architecture.md (project.godot/scenes/scripts/assets, GDScript or C#, realistic metric scale). Do NOT use local_assets unless the user explicitly asks or enables the 3D Assets link in More; verify via godot_verify.',
        },
        blender: {
          name: 'Blender 4.5',
          title: 'Model & Rig with Blender 4.5',
          desc: 'Craft detailed 3D models, PBR materials, and Rig/NLA animations — inspect with asset_inspect and render 360° views with blender_turntable',
          prompt: 'MODE-READY: Blender 4.5 mode active — do NOT start building yet — follow tools-suite/blender/BLENDER-CAPABILITIES.md strictly (Blender 4.5 API: BLENDER_EEVEE_NEXT and modern Principled BSDF sockets). Build meshes/rigs with blender_code, inspect dimensions/UVs/materials with asset_inspect, and verify 4 views with blender_turntable before exporting clean GLB.',
        },
        mixed: {
          name: 'Blender + Godot + three.js',
          title: 'Hybrid Pipeline (Blender + Godot + three.js)',
          desc: 'Web preview & UI in three.js + full game in Godot — sharing unified GLB assets inspected and processed in Blender',
          prompt: 'MODE-READY: Hybrid mode active — do NOT start building yet — three.js + Godot + Blender: use three.js for live web preview/UI and Godot for the full game, sharing unified assets checked with asset_inspect and processed with asset_pipeline in Blender. Do NOT use ready-made local_assets unless requested or linked. Wait for the game description.',
        },
        rpg2d: {
          name: '2D / RPG (Godot 2D / Solarus Lua)',
          title: 'Build 2D / RPG (Godot 2D or Solarus Lua)',
          desc: 'TileMapLayer worlds, AnimatedSprite2D characters, NPC dialogue, combat, quests, inventory & shops built with Godot 2D or Solarus Lua',
          prompt: 'MODE-READY: 2D / RPG mode active — do NOT start building yet — build a complete 2D/RPG with Godot 2D (TileMapLayer, AnimatedSprite2D, NPC dialogue, combat, quests, inventory, save) or Solarus Lua (SOLARUS-CAPABILITIES.md). Do NOT use local_assets unless explicitly requested or linked.',
        },
        off: {
          name: '',
          title: 'Disable Build Mode (Smart Auto Mode)',
          desc: 'Agent automatically selects the best engine and language (Godot / three.js / Blender / Solarus / Unity / Unreal / Phaser / Python)',
          prompt: 'Build Mode disabled — automatically choose the best engine and language for each request.',
        },
      },
    },
    zh: {
      dir: 'ltr',
      more: '更多',
      menuAssets: '3D 资产（GLB 图库）',
      menuBuild: '构建模式',
      menuHub: '工具中心',
      close: '关闭',
      assetsTitle: '3D 资产 — 链接与 GLB 模型图库',
      linkOn: '已链接至 AI（已启用）',
      linkOff: '将 3D 资产链接至 AI（已关闭）',
      searchPh: '按名称搜索 GLB 模型…',
      optAll: '全部',
      optVis: '对模型可见',
      optHid: '对模型隐藏',
      unhideAll: '全部显示',
      loadingGallery: '正在加载 GLB 图库…',
      galleryErr: '加载资产图库失败',
      noMatch: '未找到匹配的 GLB 模型',
      badgeVis: '对模型可见',
      badgeHid: '对模型隐藏',
      btnPrev: '3D 预览',
      btnHide: '隐藏',
      btnShow: '显示',
      btnDel: '删除',
      prevHint: '拖动旋转 · 滚轮缩放',
      assetsHint: '除非您在此启用「链接 3D 资产」或在提示词中明确说明，否则 AI 不会在任何请求中使用这些现成资产。您隐藏或删除的任何 GLB 模型都会被模型自动跳过。',
      statsFmt: function (tot, vis, hid) { return '共 ' + tot + ' 个 GLB · 可见 ' + vis + ' · 已隐藏 ' + hid; },
      noteLinked: function (vis, hid) { return '已链接 3D 资产 — AI 当前可见 ' + vis + ' 个 GLB 模型（已隐藏 ' + hid + ' 个）'; },
      noteUnlinked: '已断开 3D 资产链接 — 除非明确要求，AI 将不使用现成资产',
      noteLinkErr: '更新 3D 资产链接状态失败',
      noteUnhideAll: '已重新显示全部 GLB 模型',
      noteHidden: '已隐藏模型 — AI 将自动跳过它',
      noteShown: '已恢复显示 — AI 现在可见',
      noteDeleted: function (nm) { return '已永久删除模型：' + nm; },
      confirmDel: function (nm) { return '确定从磁盘永久删除「' + nm + '」，使 AI 跳过该模型吗？'; },
      notePrevErr: '3D 模型预览加载失败',
      noteViewerErr: '3D 查看器启动失败',
      noteOpenChat: '请先打开对话以发送构建模式指令',
      buildTitle: '构建模式 — 选择引擎或 3D 管线',
      noteBuildSet: function (nm) { return '构建模式：' + nm + ' — 已发送指令给代理'; },
      noteBuildOff: '已关闭构建模式',
      bm: {
        three: {
          name: 'three.js',
          title: '使用 three.js 构建',
          desc: '使用本地内置 three.js 构建完整 3D 网页游戏 — 浏览器即刻运行，具备精确物理，并通过 physics_and_camera_audit、visual_eye 与 game_playtest 自动检验',
          prompt: 'MODE-READY: 已启用 three.js 模式 — 请先等待需求不要立刻构建 — 使用本地内置 three.js 构建完整网页 3D 游戏（仅从 tools-suite/three 复制所需模块，遵循 CAPABILITIES.md 与 universal-game-architecture.md）。可通过 studio_toolbox 及 12 个工作台自由调用 250 项无风格束缚的 3D/2D 工具（156 项 3D + 39 项 2D）。除非用户明确要求或在「更多」中启用 3D 资产链接，否则不要使用 local_assets；使用 asset_inspect 检查模型并通过 physics_and_camera_audit、visual_eye 和 game_playtest 验证。',
        },
        godot: {
          name: 'Godot 4.7',
          title: '使用 Godot 4.7 构建',
          desc: '使用 GDScript 或 C# 构建完整 2D/3D Godot 4.x 项目，编辑器零报错打开 — 遵循 GODOT-CAPABILITIES 并通过 godot_verify 验证',
          prompt: 'MODE-READY: 已启用 Godot 4.7 模式 — 请先等待需求不要立刻构建 — 遵循 GODOT-CAPABILITIES 与 universal-game-architecture.md 构建完整无报错的 Godot 4.x 项目（project.godot/scenes/scripts/assets、GDScript 或 C#、真实公制比例）。除非用户明确要求或启用 3D 资产链接，否则不要使用 local_assets；通过 godot_verify 验证。',
        },
        blender: {
          name: 'Blender 4.5',
          title: '使用 Blender 4.5 建模与绑定',
          desc: '打造专业 3D 模型、PBR 材质与 Rig/NLA 骨骼动画 — 通过 asset_inspect 检测并用 blender_turntable 渲染 360° 视图',
          prompt: 'MODE-READY: 已启用 Blender 4.5 模式 — 请先等待需求不要立刻构建 — 严格遵循 tools-suite/blender/BLENDER-CAPABILITIES.md（Blender 4.5 API：BLENDER_EEVEE_NEXT 与新版 Principled BSDF 接口）。使用 blender_code 建模绑定，用 asset_inspect 检查尺寸/UV/材质，用 blender_turntable 渲染四视图核验后再导出干净的 GLB。',
        },
        mixed: {
          name: 'Blender + Godot + three.js',
          title: '混合引擎管线（Blender + Godot + three.js）',
          desc: 'three.js 负责网页预览与界面 + Godot 构建完整游戏 — 共用经 Blender 检测与处理的统一 GLB 资产',
          prompt: 'MODE-READY: 已启用混合模式 — 请先等待需求不要立刻构建 — three.js + Godot + Blender：three.js 负责网页预览与界面，Godot 构建完整游戏，共用经 asset_inspect 与 asset_pipeline 在 Blender 中处理的统一资产。除非明确要求或启用资产链接，否则不要使用现成 local_assets。',
        },
        rpg2d: {
          name: '2D / RPG (Godot 2D / Solarus Lua)',
          title: '构建 2D / RPG 游戏（Godot 2D 或 Solarus Lua）',
          desc: '使用 Godot 2D 或 Solarus Lua 构建 TileMapLayer 地图、AnimatedSprite2D 角色、NPC 对话、战斗、任务、背包与商店系统',
          prompt: 'MODE-READY: 已启用 2D / RPG 模式 — 请先等待需求不要立刻构建 — 使用 Godot 2D（TileMapLayer、AnimatedSprite2D、NPC 对话、战斗、任务、背包、存档）或 Solarus Lua（SOLARUS-CAPABILITIES.md）构建完整 2D/RPG 游戏。除非明确要求或启用资产链接，否则不要使用 local_assets。',
        },
        off: {
          name: '',
          title: '关闭构建模式（智能自动模式）',
          desc: '由代理根据需求自动选择最合适的引擎与语言（Godot / three.js / Blender / Solarus / Unity / Unreal / Phaser / Python）',
          prompt: '已关闭指定构建模式 — 请根据每次需求自动选择最合适的引擎与语言。',
        },
      },
    },
  };

  function currentUiLang() {
    var l = String(document.documentElement.lang || '').toLowerCase();
    if (l.indexOf('ar') === 0) return 'ar';
    if (l.indexOf('zh') === 0) return 'zh';
    if (l.indexOf('en') === 0) return 'en';
    return document.documentElement.dir === 'rtl' ? 'ar' : 'en';
  }
  function T() { return I18N[currentUiLang()] || I18N.en; }

  function escHtml(s) {
    return String(s === null || s === undefined ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function fmtSize(b) {
    return b >= 1048576 ? (b / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(b / 1024)) + ' KB';
  }
  function assetsNote(msg, ms) {
    var n = document.getElementById('tools-assets-note');
    var t = document.getElementById('tools-assets-note-txt');
    if (!n || !t) return;
    n.style.direction = T().dir;
    t.textContent = msg;
    n.classList.add('on');
    clearTimeout(n._tm);
    n._tm = setTimeout(function () { n.classList.remove('on'); }, ms || 4000);
  }
  function openOverlay() {
    var f = document.getElementById('tools-frame');
    if (f && !f.getAttribute('src')) f.setAttribute('src', '/tools');
    document.getElementById('tools-overlay').classList.add('on');
    document.documentElement.style.overflow = 'hidden';
  }
  function closeOverlay() {
    document.getElementById('tools-overlay').classList.remove('on');
    document.documentElement.style.overflow = '';
  }
  function composerTextarea() {
    var tas = document.querySelectorAll('textarea');
    for (var i = 0; i < tas.length; i++) { if (tas[i].offsetParent !== null) return tas[i]; }
    return tas.length ? tas[0] : null;
  }
  function sendToComposer(text) {
    var ta = composerTextarea();
    if (!ta) { assetsNote(T().noteOpenChat); return false; }
    var setter = Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype, 'value').set;
    setter.call(ta, text);
    ta.dispatchEvent(new Event('input', { bubbles: true }));
    ta.focus();
    try {
      ta.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', which: 13, keyCode: 13, bubbles: true, cancelable: true }));
    } catch (err) { /* ignore */ }
    return true;
  }

  function applyLocaleToUi(force) {
    var lang = currentUiLang();
    if (!force && lang === lastAppliedLang) return;
    lastAppliedLang = lang;
    var tx = T();
    var setText = function (id, val) { var el = document.getElementById(id); if (el) el.textContent = val; };
    ['tools-assets-modal', 'tools-build', 'tools-overlay', 'dsh-more-popover'].forEach(function (id) {
      var el = document.getElementById(id);
      if (el) el.style.direction = tx.dir;
    });
    setText('dsh-assets-title', tx.assetsTitle);
    setText('dsh-assets-close', tx.close);
    setText('dsh-prev-close', tx.close);
    setText('dsh-prev-hint', tx.prevHint);
    setText('dsh-assets-hint', tx.assetsHint);
    setText('dsh-opt-all', tx.optAll);
    setText('dsh-opt-vis', tx.optVis);
    setText('dsh-opt-hid', tx.optHid);
    setText('dsh-assets-unhide-all', tx.unhideAll);
    var sp = document.getElementById('dsh-assets-search');
    if (sp) sp.setAttribute('placeholder', tx.searchPh);
    setText('dsh-build-title', tx.buildTitle);
    setText('tools-build-x', tx.close);
    setText('tools-close', tx.close);
    var modes = ['three', 'godot', 'blender', 'mixed', 'rpg2d', 'off'];
    modes.forEach(function (m) {
      var tn = document.querySelector('[data-bm-title="' + m + '"]');
      var dn = document.querySelector('[data-bm-desc="' + m + '"]');
      if (tn && tx.bm[m]) tn.textContent = tx.bm[m].title;
      if (dn && tx.bm[m]) dn.textContent = tx.bm[m].desc;
    });
    var moreBtn = document.getElementById('dsh-more-btn');
    if (moreBtn) {
      var ml = moreBtn.querySelector('.tools-menu-lbl');
      if (ml) ml.textContent = tx.more;
    }
    var lblMap = { assets: tx.menuAssets, build: tx.menuBuild, hub: tx.menuHub };
    ['assets', 'build', 'hub'].forEach(function (k) {
      var btns = document.querySelectorAll('[data-dsh-tool-btn="' + k + '"] .tools-menu-lbl');
      for (var i = 0; i < btns.length; i++) btns[i].textContent = lblMap[k];
    });
    syncAssetsSwitchUi();
    if (galleryItems.length) renderGallery();
  }

  /* ---- 3D GLB Gallery & Link Modal ---- */
  function syncAssetsSwitchUi() {
    var tx = T();
    var cb = document.getElementById('dsh-assets-link-cb');
    var sw = document.getElementById('dsh-assets-switch');
    var lt = document.getElementById('dsh-assets-link-txt');
    if (cb) cb.checked = assetsLinked;
    if (sw) sw.classList.toggle('on', assetsLinked);
    if (lt) lt.textContent = assetsLinked ? tx.linkOn : tx.linkOff;
    var dots = document.querySelectorAll('[data-dsh-dot="assets"]');
    for (var i = 0; i < dots.length; i++) dots[i].classList.toggle('on', assetsLinked);
  }
  function renderGallery() {
    var tx = T();
    var grid = document.getElementById('dsh-assets-grid');
    if (!grid) return;
    var qEl = document.getElementById('dsh-assets-search');
    var fEl = document.getElementById('dsh-assets-filter');
    var query = (qEl ? qEl.value : '').toLowerCase().trim();
    var flt = fEl ? fEl.value : 'all';
    var hiddenCount = 0;
    galleryItems.forEach(function (g) { if (g.hidden) hiddenCount++; });
    var visibleCount = galleryItems.length - hiddenCount;
    var stats = document.getElementById('dsh-assets-stats');
    if (stats) stats.textContent = tx.statsFmt(galleryItems.length, visibleCount, hiddenCount);
    var unhideBtn = document.getElementById('dsh-assets-unhide-all');
    if (unhideBtn) unhideBtn.style.display = hiddenCount > 0 ? '' : 'none';
    var filtered = galleryItems.filter(function (g) {
      if (flt === 'visible' && g.hidden) return false;
      if (flt === 'hidden' && !g.hidden) return false;
      if (query && g.name.toLowerCase().indexOf(query) === -1 && g.rel.toLowerCase().indexOf(query) === -1) return false;
      return true;
    });
    if (!filtered.length) {
      grid.innerHTML = '<div style="grid-column:1/-1;padding:24px;text-align:center;color:var(--dsw-alias-label-tertiary,rgb(173,178,184))">' + escHtml(tx.noMatch) + '</div>';
      return;
    }
    var out = '';
    filtered.forEach(function (g) {
      var enc = encodeURIComponent(g.abs);
      var nmEnc = encodeURIComponent(g.name);
      var badge = g.hidden
        ? '<span style="font-size:10.5px;padding:2px 7px;border-radius:999px;background:rgba(210,153,34,.18);color:#e3b341">' + escHtml(tx.badgeHid) + '</span>'
        : '<span style="font-size:10.5px;padding:2px 7px;border-radius:999px;background:rgba(46,160,67,.16);color:#3fb950">' + escHtml(tx.badgeVis) + '</span>';
      out += '<div class="acard' + (g.hidden ? ' hidden' : '') + '">'
        + '<div style="display:flex;align-items:center;justify-content:space-between;gap:6px">' + badge
        + '<span style="font-size:11px;color:var(--dsw-alias-label-tertiary,rgb(173,178,184))">' + fmtSize(g.size) + '</span></div>'
        + '<div class="aname" title="' + escHtml(g.rel) + '">' + escHtml(g.name) + '</div>'
        + '<div class="arel">' + escHtml(g.rel) + '</div>'
        + '<div style="display:flex;gap:5px;flex-wrap:wrap;margin-top:auto;padding-top:4px">'
        + '<button type="button" class="dsh-btn" style="padding:3px 8px;font-size:11.5px" data-ag-view="' + enc + '" data-ag-name="' + nmEnc + '">' + escHtml(tx.btnPrev) + '</button>'
        + '<button type="button" class="dsh-btn" style="padding:3px 8px;font-size:11.5px" data-ag-hide="' + enc + '" data-ag-hidden="' + (g.hidden ? '1' : '0') + '">' + escHtml(g.hidden ? tx.btnShow : tx.btnHide) + '</button>'
        + '<button type="button" class="dsh-btn danger" style="padding:3px 8px;font-size:11.5px" data-ag-del="' + enc + '" data-ag-name="' + nmEnc + '">' + escHtml(tx.btnDel) + '</button>'
        + '</div></div>';
    });
    grid.innerHTML = out;
  }
  function fetchGallery() {
    var tx = T();
    var grid = document.getElementById('dsh-assets-grid');
    if (grid && !galleryItems.length) {
      grid.innerHTML = '<div style="grid-column:1/-1;padding:24px;text-align:center;color:var(--dsw-alias-label-tertiary,rgb(173,178,184))">' + escHtml(tx.loadingGallery) + '</div>';
    }
    fetch('/tools/api/assets/gallery').then(function (r) { return r.json(); }).then(function (j) {
      assetsLinked = !!j.linked;
      galleryItems = Array.isArray(j.glbs) ? j.glbs : [];
      applyLocaleToUi(true);
    }).catch(function () {
      if (grid) grid.innerHTML = '<div style="grid-column:1/-1;padding:24px;text-align:center;color:#f85149">' + escHtml(T().galleryErr) + '</div>';
    });
  }
  function openAssetsModal() {
    applyLocaleToUi(true);
    var m = document.getElementById('tools-assets-modal');
    if (m) m.classList.add('on');
    fetchGallery();
  }
  function closeAssetsModal() {
    var m = document.getElementById('tools-assets-modal');
    if (m) m.classList.remove('on');
    var p = document.getElementById('dsh-assets-preview');
    if (p) p.classList.remove('on');
    var fr = document.getElementById('dsh-prev-frame');
    if (fr) fr.setAttribute('src', 'about:blank');
  }
  function toggleAssetsLink(nextLinked) {
    fetch('/tools/api/assets/link', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ linked: !!nextLinked }),
    }).then(function (r) { return r.json(); }).then(function (j) {
      assetsLinked = !!j.linked;
      galleryItems = Array.isArray(j.glbs) ? j.glbs : galleryItems;
      syncAssetsSwitchUi();
      renderGallery();
      var tx = T();
      assetsNote(assetsLinked ? tx.noteLinked(j.visible_glbs || 0, j.hidden_glbs || 0) : tx.noteUnlinked);
    }).catch(function () { assetsNote(T().noteLinkErr); });
  }
  function previewGlbInModal(absPath, name) {
    var box = document.getElementById('dsh-assets-preview');
    var title = document.getElementById('dsh-prev-title');
    var frame = document.getElementById('dsh-prev-frame');
    if (!box || !frame) return;
    box.classList.add('on');
    if (title) title.textContent = name || 'GLB';
    var fileUrl = '/tools/api/assets/file?abs=' + encodeURIComponent(absPath);
    frame.setAttribute('src', '/tools/glb-viewer?lang=' + encodeURIComponent(currentUiLang()) + '&url=' + encodeURIComponent(fileUrl));
  }

  /* ---- Build Mode Modal ---- */
  var currentBuildMode = 'off';
  try {
    var savedM = localStorage.getItem('dsh-build-mode');
    if (savedM && I18N.ar.bm[savedM]) currentBuildMode = savedM;
  } catch (err) { /* ignore */ }
  function buildPanel(open) {
    if (open) applyLocaleToUi(true);
    var p = document.getElementById('tools-build');
    if (p) p.classList.toggle('on', !!open);
  }
  function selectBuild(mode) {
    var tx = T();
    var entry = tx.bm[mode];
    if (!entry) return;
    currentBuildMode = mode;
    var active = mode !== 'off';
    try { localStorage.setItem('dsh-build-mode', mode); } catch (err) { /* ignore */ }
    var dots = document.querySelectorAll('[data-dsh-dot="build"]');
    for (var i = 0; i < dots.length; i++) dots[i].classList.toggle('on', active);
    sendToComposer(active ? entry.prompt + ' ' + ${JSON.stringify(BUILD_PROTOCOL_TEXT)} : entry.prompt);
    assetsNote(active ? tx.noteBuildSet(entry.name || entry.title) : tx.noteBuildOff);
    buildPanel(false);
  }

  /* ---- Workspace entries placed cleanly inside «المزيد / More / 更多» (ZERO TTS, ZERO duplicate Settings) ---- */
  function toolEntries() {
    var tx = T();
    return [
      {
        id: 'assets',
        dot: 'assets',
        active: function () { return assetsLinked; },
        label: tx.menuAssets,
        svg: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2.7 20.5 7v10L12 21.3 3.5 17V7z"/><path d="M3.5 7 12 11.6 20.5 7M12 11.6v9.7"/></svg>',
        run: openAssetsModal,
      },
      {
        id: 'build',
        dot: 'build',
        active: function () { return currentBuildMode !== 'off'; },
        label: tx.menuBuild,
        svg: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.1-3.1a5.5 5.5 0 0 1-7.4 7.4l-6.6 6.6a2.1 2.1 0 0 1-3-3l6.6-6.6a5.5 5.5 0 0 1 7.4-7.4z"/></svg>',
        run: function () { buildPanel(true); },
      },
      {
        id: 'hub',
        dot: '',
        active: function () { return false; },
        label: tx.menuHub,
        svg: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="13.5" width="7" height="7" rx="1.5"/></svg>',
        run: openOverlay,
      },
    ];
  }

  function closeMenus() {
    var pop = document.getElementById('dsh-more-popover');
    if (pop) pop.classList.remove('on');
    try {
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', keyCode: 27, which: 27, bubbles: true, cancelable: true }));
    } catch (err) { /* ignore */ }
  }

  function buildMenuRow(entry, nativeRowClass) {
    var wrap = document.createElement('div');
    wrap.className = 'tools-menu-wrap';
    wrap.setAttribute('data-dsh-tool-id', entry.id);
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.setAttribute('role', 'menuitem');
    btn.setAttribute('data-dsh-tool-btn', entry.id);
    btn.className = nativeRowClass ? ('tools-menu-item ' + nativeRowClass) : 'tools-menu-item';
    var ic = document.createElement('span');
    ic.className = 'tools-menu-ic';
    ic.innerHTML = entry.svg;
    var lbl = document.createElement('span');
    lbl.className = 'tools-menu-lbl';
    lbl.textContent = entry.label;
    btn.appendChild(ic);
    btn.appendChild(lbl);
    if (entry.dot) {
      var dot = document.createElement('span');
      dot.className = 'tools-menu-dot' + (entry.active() ? ' on' : '');
      dot.setAttribute('data-dsh-dot', entry.dot);
      btn.appendChild(dot);
    }
    btn.addEventListener('click', function (ev) {
      ev.preventDefault();
      ev.stopPropagation();
      closeMenus();
      setTimeout(entry.run, 40);
    });
    wrap.appendChild(btn);
    return wrap;
  }

  function isNativeMoreMenu(menu) {
    if (!menu || menu.id === 'dsh-more-popover') return false;
    var items = menu.querySelectorAll('[role="menuitem"]');
    for (var i = 0; i < items.length; i++) {
      var t = (items[i].textContent || '').trim().toLowerCase();
      if (t === 'settings' || t.indexOf('settings') === 0 || t.indexOf('الإعدادات') !== -1 || t.indexOf('إعدادات') !== -1 || t.indexOf('设置') !== -1) {
        return true;
      }
    }
    return false;
  }

  function injectIntoNativeMoreMenu() {
    var menus = document.querySelectorAll('[role="menu"]');
    for (var i = 0; i < menus.length; i++) {
      var menu = menus[i];
      if (!isNativeMoreMenu(menu)) continue;
      if (!menu.offsetParent && menu.getClientRects().length === 0) continue;
      if (menu.querySelector('[data-dsh-tools-sep="1"]')) continue;
      var viewport = menu.querySelector('[class*="viewport"]') || menu.querySelector('[role="presentation"]') || menu;
      if (!viewport) continue;
      var firstItem = menu.querySelector('[role="menuitem"]');
      var nativeCls = firstItem ? String(firstItem.className || '').replace(/tools-menu-item/g, '').trim() : '';
      var sep = document.createElement('div');
      sep.className = 'tools-menu-sep';
      sep.setAttribute('data-dsh-tools-sep', '1');
      viewport.appendChild(sep);
      toolEntries().forEach(function (entry) {
        if (menu.querySelector('[data-dsh-tool-id="' + entry.id + '"]')) return;
        viewport.appendChild(buildMenuRow(entry, nativeCls));
      });
    }
  }

  function ensureFallbackMoreButton() {
    var hasNativeAccountMore = document.querySelector('button[aria-label="Account menu"], button[aria-haspopup="menu"][data-signed-out]');
    var existing = document.getElementById('dsh-more-btn');
    if (hasNativeAccountMore) {
      if (existing) existing.remove();
      return;
    }
    if (existing && document.body.contains(existing)) return;
    var settingsBtn = document.querySelector('button[aria-haspopup="dialog"]');
    if (!settingsBtn) return;
    var footerSlot = settingsBtn.parentElement;
    if (!footerSlot || !footerSlot.parentElement) return;
    var btn = document.createElement('button');
    btn.id = 'dsh-more-btn';
    btn.type = 'button';
    btn.setAttribute('aria-haspopup', 'menu');
    btn.setAttribute('aria-expanded', 'false');
    btn.innerHTML = '<span class="ic"><svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor"><circle cx="5" cy="12" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="19" cy="12" r="1.8"/></svg></span><span class="tools-menu-lbl">' + escHtml(T().more) + '</span>';
    btn.addEventListener('click', function (ev) {
      ev.preventDefault();
      ev.stopPropagation();
      var pop = document.getElementById('dsh-more-popover');
      if (!pop) return;
      var willOpen = !pop.classList.contains('on');
      if (!willOpen) { pop.classList.remove('on'); btn.setAttribute('aria-expanded', 'false'); return; }
      applyLocaleToUi(true);
      pop.innerHTML = '';
      toolEntries().forEach(function (entry) { pop.appendChild(buildMenuRow(entry, '')); });
      var r = btn.getBoundingClientRect();
      pop.style.left = Math.max(12, Math.min(r.left, window.innerWidth - 240)) + 'px';
      pop.style.bottom = (window.innerHeight - r.top + 6) + 'px';
      pop.style.top = 'auto';
      pop.classList.add('on');
      btn.setAttribute('aria-expanded', 'true');
    });
    footerSlot.parentElement.insertBefore(btn, footerSlot);
  }

  var uiTickTimer = null;
  function scheduleUiSync() {
    if (uiTickTimer !== null) return;
    uiTickTimer = setTimeout(function () {
      uiTickTimer = null;
      applyLocaleToUi(false);
      injectIntoNativeMoreMenu();
      ensureFallbackMoreButton();
    }, 60);
  }

  function boot() {
    scheduleUiSync();
    var bind = function (id, evName, fn) {
      var el = document.getElementById(id);
      if (el && !el.dataset.dshBound) { el.dataset.dshBound = '1'; el.addEventListener(evName, fn); }
    };
    bind('tools-close', 'click', closeOverlay);
    bind('dsh-assets-close', 'click', closeAssetsModal);
    bind('dsh-prev-close', 'click', function () {
      var p = document.getElementById('dsh-assets-preview');
      if (p) p.classList.remove('on');
      var fr = document.getElementById('dsh-prev-frame');
      if (fr) fr.setAttribute('src', 'about:blank');
    });
    bind('dsh-assets-link-cb', 'change', function (e) { toggleAssetsLink(e.target.checked); });
    bind('dsh-assets-search', 'input', renderGallery);
    bind('dsh-assets-filter', 'change', renderGallery);
    bind('dsh-assets-unhide-all', 'click', function () {
      fetch('/tools/api/assets/hide', {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ action: 'unhide_all' }),
      }).then(function (r) { return r.json(); }).then(function (j) {
        galleryItems = Array.isArray(j.glbs) ? j.glbs : [];
        renderGallery();
        assetsNote(T().noteUnhideAll);
      });
    });
    bind('tools-build-x', 'click', function () { buildPanel(false); });
    var bp = document.getElementById('tools-build');
    if (bp && !bp.dataset.dshBound) {
      bp.dataset.dshBound = '1';
      bp.addEventListener('click', function (e) {
        if (e.target === bp) { buildPanel(false); return; }
        var opt = e.target.closest('.bopt');
        if (opt) selectBuild(opt.getAttribute('data-mode'));
      });
    }
    var am = document.getElementById('tools-assets-modal');
    if (am && !am.dataset.dshBound) {
      am.dataset.dshBound = '1';
      am.addEventListener('click', function (e) {
        if (e.target === am) { closeAssetsModal(); return; }
        var t = e.target;
        if (!(t instanceof Element)) return;
        var v = t.closest('[data-ag-view]');
        if (v) {
          previewGlbInModal(decodeURIComponent(v.getAttribute('data-ag-view')), decodeURIComponent(v.getAttribute('data-ag-name') || 'GLB'));
          return;
        }
        var h = t.closest('[data-ag-hide]');
        if (h) {
          var absH = decodeURIComponent(h.getAttribute('data-ag-hide'));
          var makeHidden = h.getAttribute('data-ag-hidden') !== '1';
          fetch('/tools/api/assets/hide', {
            method: 'POST', headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ abs: absH, hidden: makeHidden }),
          }).then(function (r) { return r.json(); }).then(function (j) {
            galleryItems = Array.isArray(j.glbs) ? j.glbs : [];
            renderGallery();
            assetsNote(makeHidden ? T().noteHidden : T().noteShown);
          });
          return;
        }
        var d = t.closest('[data-ag-del]');
        if (d) {
          var absD = decodeURIComponent(d.getAttribute('data-ag-del'));
          var nmD = decodeURIComponent(d.getAttribute('data-ag-name') || 'GLB');
          if (!confirm(T().confirmDel(nmD))) return;
          fetch('/tools/api/assets/delete', {
            method: 'POST', headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ abs: absD }),
          }).then(function (r) { return r.json(); }).then(function (j) {
            galleryItems = Array.isArray(j.glbs) ? j.glbs : [];
            renderGallery();
            assetsNote(T().noteDeleted(nmD));
          });
        }
      });
    }
    var ov = document.getElementById('tools-overlay');
    if (ov && !ov.dataset.dshBound) {
      ov.dataset.dshBound = '1';
      ov.addEventListener('click', function (e) { if (e.target === ov) closeOverlay(); });
    }
  }

  document.addEventListener('click', function (e) {
    var pop = document.getElementById('dsh-more-popover');
    var btn = document.getElementById('dsh-more-btn');
    if (pop && pop.classList.contains('on') && !pop.contains(e.target) && (!btn || !btn.contains(e.target))) {
      pop.classList.remove('on');
      if (btn) btn.setAttribute('aria-expanded', 'false');
    }
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') { closeOverlay(); closeAssetsModal(); buildPanel(false); closeMenus(); }
  });

  /* Watch live <html lang/dir> changes so switching AR/EN/ZH updates Build Mode & Assets immediately */
  new MutationObserver(function () { applyLocaleToUi(true); })
    .observe(document.documentElement, { attributes: true, attributeFilter: ['lang', 'dir'] });

  /* Hydrate live server linked status on load */
  fetch('/tools/api/assets/gallery').then(function (r) { return r.json(); }).then(function (j) {
    assetsLinked = !!j.linked;
    applyLocaleToUi(true);
  }).catch(function () { applyLocaleToUi(true); });

  new MutationObserver(boot).observe(document.body || document.documentElement, { childList: true, subtree: true });
  applyLocaleToUi(true);
  boot();

  /* Lazy Arabic localizer for stray English tooltips */
  var TOOLS_TR = {
    'Read Only': 'قراءة فقط', 'Read only': 'قراءة فقط', 'read only': 'قراءة فقط',
    'Compact older conversation history': 'ضغط السياق — يلخّص الرسائل القديمة لتتحرر مساحة الذاكرة وتستمر المحادثة لأطول',
    'Download this Session log as a ZIP archive': 'تنزيل سجل الجلسة — يحفظ كل ما جرى في هذه المحادثة كملف مضغوط ZIP',
    'record feedback about this session': 'تقييم الجلسة — سجّل رأيك في جودة الردود لتتحسن الإجابات',
    'set or view the goal for a long-running task': 'هدف طويل المدى — تحدد هدفاً فيعمل الوكيل جولات متتابعة تلقائياً حتى إنجازه أو إيقافه',
    'Switch the permission preset (sandbox mode + approval policy)': 'نمط الأذونات — يضبط عزل الأوامر (الصندوق الرملي) ومتى يطلب الوكيل موافقتك قبل التنفيذ',
    'Enter or leave plan mode': 'وضع التخطيط — يعدّ الوكيل خطة ويعرضها عليك للموافقة قبل تنفيذ أي تغيير',
    'اختر النموذج لهذه المحادثة': 'اختيار النموذج — بدّل الذكاء الاصطناعي الذي يرد في هذه المحادثة',
  };
  var trDirty = false, trTimer = null;
  function trScan() {
    if (trTimer !== null) return;
    trTimer = setTimeout(function () {
      trTimer = null;
      if (!trDirty) return;
      trDirty = false;
      if (currentUiLang() !== 'ar') return;
      var els = document.querySelectorAll('body *');
      var checked = 0;
      for (var i = 0; i < els.length && checked < 1500; i++) {
        var el = els[i];
        if (el.children.length !== 0 || el.dataset.trt === '1') continue;
        checked += 1;
        var t = (el.textContent || '').trim();
        if (t.length > 130) { el.dataset.trt = '1'; continue; }
        if (TOOLS_TR[t]) { el.dataset.trt = '1'; el.textContent = TOOLS_TR[t]; continue; }
        var title = el.getAttribute && el.getAttribute('title');
        if (title && TOOLS_TR[title]) { el.dataset.trt = '1'; el.setAttribute('title', TOOLS_TR[title]); }
      }
    }, 1200);
  }
  new MutationObserver(function () { trDirty = true; trScan(); }).observe(document.body || document.documentElement, { childList: true, subtree: true });
  trDirty = true; trScan();
})();
</script>`

export function apply(ctx: Context): void {
  ctx.effect(() => ctx.webServer.tapIndex((html: string) => {
    if (html.includes('id="tools-assets-modal"')) return html
    return html.replace('</body>', `${INJECTED_SNIPPET}\n</body>`)
  }), 'tools-ui-inject: tapIndex')
}
