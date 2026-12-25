/**
 * Look and behaviour shared by the pages of the suite (Tools Hub, Animation Studio, GLB
 * viewer, JS Studio, Godot Studio): colours of the DeepSeek Harness UI in dark and light,
 * the choice of theme, language and amount of motion, and the movements themselves.
 *
 * The three choices live in localStorage (toolsTheme, toolsLang, toolsMotion). Every open
 * page and iframe follows a change at once through the `storage` event.
 */

/** Colours measured from the running web UI (`--dsw-alias-*`), plus the accents of the suite. Buttons are the primary button of the harness: white in the dark look, black in the light one. */
export const UI_TOKENS = `
:root {
  --ds-font-family-code: "SF Mono", "JetBrains Mono", "Fira Code", Consolas, "Liberation Mono", Menlo, Courier, monospace;
  --dsw-font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Tahoma, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Helvetica Neue", Helvetica, Arial, sans-serif;
  --dsw-radius-s: 6px; --dsw-radius-m: 8px; --dsw-radius-l: 12px; --dsw-radius-xl: 16px;
  --ui-accent: var(--dsw-alias-button-primary-fill); --ui-accent-hover: var(--dsw-alias-button-primary-hover); --ui-accent-text: var(--dsw-alias-label-primary); --ui-teal: #19b8a6; --ui-amber: #f0a04b;
  --dsw-alias-state-success-primary: #22c55e; --dsw-alias-state-warn-primary: #f59e0b; --dsw-alias-state-warning-primary: #f59e0b;
  --ui-spring: cubic-bezier(.2, 1.25, .35, 1); --ui-out: cubic-bezier(.2, .8, .2, 1);
  --ui-fast: .14s; --ui-mid: .28s; --ui-slow: .55s;
  color-scheme: light;
  --dsw-alias-bg-base: #ffffff; --dsw-alias-bg-layer-1: #ffffff; --dsw-alias-bg-layer-2: #f7f8fa; --dsw-alias-bg-layer-3: #eef0f4;
  --dsw-alias-bg-mask-1: rgba(15, 17, 21, .34);
  --dsw-alias-border-l1: rgba(15, 17, 21, .08); --dsw-alias-border-l2: rgba(15, 17, 21, .14); --dsw-alias-border-l3: rgba(15, 17, 21, .22);
  --dsw-alias-label-primary: #0f1115; --dsw-alias-label-secondary: #4c5157; --dsw-alias-label-tertiary: #6b7078; --dsw-alias-label-dimmed: #8b9098;
  --dsw-alias-interactive-bg-hover: rgba(38, 49, 72, .06); --dsw-alias-interactive-bg-active: rgba(38, 49, 72, .11);
  --dsw-alias-button-floating-fill: #ffffff; --dsw-alias-button-floating-hover: #f1f3f5;
  --dsw-alias-button-primary-fill: #0f1115; --dsw-alias-button-primary-hover: #43454a; --ui-on-primary: #ffffff;
  --dsw-alias-brand-primary: #0f1115; --dsw-alias-state-error-primary: #dc2626; --dsw-alias-markdown-code-block: #f7f8fa;
  --ui-shadow: 0 1px 2px rgba(15, 17, 21, .05), 0 10px 30px rgba(15, 17, 21, .08); --ui-shadow-lift: 0 18px 44px rgba(15, 17, 21, .16);
  --ui-glow: rgba(15, 17, 21, .08); --ui-stage: radial-gradient(120% 90% at 50% 8%, #ffffff, #e9edf4 62%, #d9dfea);
}
[data-ds-dark-theme] {
  color-scheme: dark;
  --dsw-alias-bg-base: #151517; --dsw-alias-bg-layer-1: #232324; --dsw-alias-bg-layer-2: #2c2c2e; --dsw-alias-bg-layer-3: #353638;
  --dsw-alias-bg-mask-1: rgba(0, 0, 0, .55);
  --dsw-alias-border-l1: rgba(255, 255, 255, .06); --dsw-alias-border-l2: rgba(255, 255, 255, .12); --dsw-alias-border-l3: rgba(255, 255, 255, .2);
  --dsw-alias-label-primary: #f9fafb; --dsw-alias-label-secondary: #cfd3d6; --dsw-alias-label-tertiary: #adb2b8; --dsw-alias-label-dimmed: #858b93;
  --dsw-alias-interactive-bg-hover: rgba(255, 255, 255, .08); --dsw-alias-interactive-bg-active: rgba(255, 255, 255, .14);
  --dsw-alias-button-floating-fill: #2c2c2e; --dsw-alias-button-floating-hover: #353638;
  --dsw-alias-button-primary-fill: #f9fafb; --dsw-alias-button-primary-hover: #ebeef2; --ui-on-primary: #0f1115;
  --dsw-alias-brand-primary: #f9fafb; --dsw-alias-state-error-primary: #f25a5a; --dsw-alias-markdown-code-block: #1b1b1c;
  --ui-shadow: 0 1px 2px rgba(0, 0, 0, .3), 0 12px 32px rgba(0, 0, 0, .28); --ui-shadow-lift: 0 20px 50px rgba(0, 0, 0, .5);
  --ui-glow: rgba(255, 255, 255, .13); --ui-stage: radial-gradient(120% 90% at 50% 8%, #262a34, #14161b 62%, #0d0e12);
}
`

/** Reset, scroll bars, focus ring, buttons and inputs that every page uses. */
export const UI_BASE = `
* { box-sizing: border-box; }
::selection { background: rgba(134, 141, 152, .42); }
* { scrollbar-width: thin; scrollbar-color: var(--dsw-alias-border-l3) transparent; }
:focus-visible { outline: 2px solid var(--dsw-alias-label-tertiary); outline-offset: 2px; }
.ui-btn {
  display: inline-flex; align-items: center; justify-content: center; gap: 7px; padding: 7px 14px; border-radius: var(--dsw-radius-m); cursor: pointer;
  border: 1px solid var(--dsw-alias-border-l2); background: transparent; color: var(--dsw-alias-label-primary); font: inherit; font-size: 13px; line-height: 20px;
  white-space: nowrap; user-select: none; transition: background var(--ui-fast), border-color var(--ui-fast), color var(--ui-fast), transform var(--ui-fast) var(--ui-out), box-shadow var(--ui-mid);
}
.ui-btn:hover { background: var(--dsw-alias-interactive-bg-hover); border-color: var(--dsw-alias-border-l3); }
.ui-btn:active { transform: scale(.965); }
.ui-btn:disabled { opacity: .42; cursor: not-allowed; transform: none; }
.ui-btn svg { flex: none; display: block; }
.ui-btn.primary { background: var(--dsw-alias-button-primary-fill); border-color: transparent; color: var(--ui-on-primary); font-weight: 600; }
.ui-btn.primary:hover { background: var(--dsw-alias-button-primary-hover); box-shadow: 0 6px 18px var(--ui-glow); }
.ui-btn.accent { background: var(--ui-accent); border-color: transparent; color: var(--ui-on-primary); font-weight: 600; }
.ui-btn.accent:hover { background: var(--ui-accent-hover); }
.ui-btn.danger { color: var(--dsw-alias-state-error-primary); border-color: rgba(242, 90, 90, .35); }
.ui-btn.danger:hover { background: rgba(242, 90, 90, .12); }
.ui-btn.icon { padding: 7px; width: 34px; height: 34px; }
.ui-btn.on { color: var(--ui-accent-text); border-color: var(--ui-accent-text); background: var(--ui-glow); }
`

/** The movements. `calm` motion (or the system setting) turns them off. */
export const UI_MOTION = `
@keyframes ui-rise { from { opacity: 0; transform: translateY(12px); } to { opacity: 1; transform: none; } }
@keyframes ui-fade { from { opacity: 0; } to { opacity: 1; } }
@keyframes ui-pop { from { opacity: 0; transform: translateY(10px) scale(.965); } to { opacity: 1; transform: none; } }
@keyframes ui-shimmer { to { background-position: -200% 0; } }
@keyframes ui-pulse { 0%, 100% { box-shadow: 0 0 0 0 currentColor; opacity: 1; } 50% { box-shadow: 0 0 0 5px transparent; opacity: .75; } }
@keyframes ui-spin { to { transform: rotate(360deg); } }
@keyframes ui-strip { to { background-position-x: 100%; } }
.ui-stagger > * { animation: ui-rise var(--ui-slow) var(--ui-out) backwards; animation-delay: calc(min(var(--i, 0), 14) * 32ms); }
.ui-skel { border-radius: var(--dsw-radius-l); background: linear-gradient(100deg, var(--dsw-alias-bg-layer-2) 40%, var(--dsw-alias-bg-layer-3) 50%, var(--dsw-alias-bg-layer-2) 60%) 0 0 / 200% 100%; animation: ui-shimmer 1.3s linear infinite; }
.ui-dot { width: 8px; height: 8px; border-radius: 50%; background: currentColor; animation: ui-pulse 1.6s ease-in-out infinite; }
.ui-spin { animation: ui-spin .9s linear infinite; }
@view-transition { navigation: auto; }
::view-transition-old(root) { animation-duration: .16s; } ::view-transition-new(root) { animation-duration: .24s; }
[data-motion="calm"] *, [data-motion="calm"] *::before, [data-motion="calm"] *::after { animation-duration: .001s !important; animation-delay: 0s !important; animation-iteration-count: 1 !important; transition-duration: .001s !important; scroll-behavior: auto !important; }
`

/**
 * Runs in <head>, before anything is drawn: applies theme, language and motion, and keeps
 * them in step with the other open pages. Defines window.UI.
 */
export const UI_BOOT = `
(function () {
  var root = document.documentElement, query = new URLSearchParams(location.search), listeners = [], outer = null;
  // A page inside another page of the suite takes over its choices.
  try { if (window.parent !== window && window.parent.UI) outer = window.parent.UI; } catch (e) { /* the page around this one is from somewhere else */ }
  function read(key, param) { var v = query.get(param); try { return v || localStorage.getItem(key); } catch (e) { return v; } }
  var dark = window.matchMedia ? matchMedia('(prefers-color-scheme: dark)') : { matches: true };
  var still = window.matchMedia ? matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
  var UI = window.UI = {
    get theme() { if (outer) return outer.theme; var t = read('toolsTheme', 'theme'); return t === 'dark' || t === 'light' ? t : 'auto'; },
    get isDark() { return UI.theme === 'auto' ? dark.matches : UI.theme === 'dark'; },
    get lang() { if (outer) return outer.lang; var l = String(read('toolsLang', 'lang') || 'ar').slice(0, 2).toLowerCase(); return l === 'en' || l === 'zh' ? l : 'ar'; },
    get motion() { if (outer) return outer.motion; var m = read('toolsMotion', 'motion'); return m === 'calm' || m === 'full' ? m : still.matches ? 'calm' : 'full'; },
    set: function (key, value) {
      if (outer) { outer.set(key, value); return; }
      query.delete(key);
      try { localStorage.setItem({ theme: 'toolsTheme', lang: 'toolsLang', motion: 'toolsMotion' }[key], value); } catch (e) { /* storage is blocked: the choice lasts for this page */ query.set(key, value); }
      UI.apply();
    },
    onChange: function (fn) { listeners.push(fn); },
    offChange: function (fn) { listeners = listeners.filter(function (f) { return f !== fn; }); },
    apply: function () {
      root.toggleAttribute('data-ds-dark-theme', UI.isDark); root.dataset.motion = UI.motion;
      root.lang = UI.lang; root.dir = UI.lang === 'ar' ? 'rtl' : 'ltr';
      listeners.forEach(function (fn) { fn(); });
    },
  };
  UI.apply();
  if (outer) { outer.onChange(UI.apply); window.addEventListener('pagehide', function () { outer.offChange(UI.apply); }); }
  if (dark.addEventListener) { dark.addEventListener('change', UI.apply); still.addEventListener('change', UI.apply); }
  window.addEventListener('storage', function (e) { if (/^tools(Theme|Lang|Motion)$/.test(e.key || '')) UI.apply(); });
})();
`

/** Import map for the bundled three.js r160 and its helpers. */
export const THREE_IMPORTMAP = JSON.stringify({ imports: { 'three': '/tools/assets/three/three.module.js', 'three/addons/': '/tools/assets/three/examples/jsm/' } })
