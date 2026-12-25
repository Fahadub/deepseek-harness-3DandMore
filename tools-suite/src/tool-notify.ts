/**
 * tool-notify — global completion / permission / stop notifications for the Web UI.
 *
 * Uses the webserver's `tapIndex` seam (same as tool-ui-inject) so the injected
 * script runs on EVERY page load of the app, whatever route the user is on.
 *
 * Detection is DOM-driven and locale-independent (the real component contracts):
 *  - RUNNING: a streaming message group carries `role="group" aria-busy="true"`
 *    (or the composer's stop button with a stop aria-label).
 *  - ENDED: that running signal goes away and stays away ~1.4s.
 *      · stopped  -> the operator pressed the stop control in the last 12s,
 *                    or the settled turn process node reads like a failure.
 *      · completed-> otherwise.
 *  - PERMISSION: an approval card (`[data-approval-key]`) or a plan-review card
 *    (`[data-plan-review-key]`) appears.
 * Historical turns rendered when opening/switching a session never notify: the
 * running state machine only arms after a live busy signal is observed, and
 * pre-existing approval cards are marked seen at start.
 * A WebSocket hook supplies a secondary permission signal only.
 *
 * Feedback:
 *  - Soft two-note WebAudio chime (no audio files, fully offline). Autoplay
 *    policy is respected: a pending chime plays after the first user gesture.
 *  - A dismissible toast at the bottom-left, stacked, in the language of the page
 *    (Arabic, English, Chinese), brand-neutral SVG icons.
 *  - A bell button inside the Settings header plays a demo notification;
 *    right-click toggles sound. It never floats on the main UI. Keyboard:
 *    Ctrl+Alt+N demo, Ctrl+Alt+M sound toggle.
 *
 * Every event fires ONCE (debounced + cooldown per kind).
 *
 * Test seam: `window.__DSH_NOTIFY` exposes
 * { version, testCount, fired, soundOn, running, frames, notify(kind), toggleSound() }.
 */
import type { Context } from '@deepseek-ai/cordis'
import type {} from '@deepseek-ai/dsh-host-webserver'

export const name = 'tool-notify'
export const inject = ['webServer']

const SNIPPET = `
<style id="dsh-notify-style">
/* Harness theme tokens only (light values as fallbacks): the notification surface,
   border, labels and the bell are the SAME colors as the DeepSeek Harness UI, and
   they follow the app automatically when the operator switches light/dark. */
#dsh-notify-root{position:fixed;left:16px;bottom:16px;z-index:2147483000;display:flex;flex-direction:column-reverse;gap:10px;align-items:flex-start;pointer-events:none;font-family:var(--dsw-font-family,system-ui,-apple-system,"Segoe UI",Tahoma,sans-serif)}
#dsh-notify-root .dn-toast{--dn-accent:var(--dsw-alias-button-primary-fill,#0f1115);pointer-events:auto;width:min(360px,calc(100vw - 96px));background:var(--dsw-alias-bg-base,#fff);color:var(--dsw-alias-label-primary,#0f1115);border:1px solid var(--dsw-alias-border-l2,#0000001a);border-inline-start:3px solid var(--dn-accent);border-radius:12px;box-shadow:0 8px 24px rgba(0,0,0,.10),0 1px 3px rgba(0,0,0,.06);padding:12px 14px 14px;padding-inline-end:38px;position:relative;text-align:start;overflow:hidden;animation:dn-in .42s cubic-bezier(.2,1.25,.35,1);transition:transform .2s ease}
#dsh-notify-root .dn-toast:hover{transform:translateY(-2px)}
#dsh-notify-root .dn-toast[data-kind="permission"]{--dn-accent:var(--dsw-alias-button-primary-hover,#43454a)}
#dsh-notify-root .dn-toast[data-kind="stopped"]{--dn-accent:var(--dsw-alias-state-error-primary,#ec1313)}
#dsh-notify-root .dn-toast.dn-out{animation:dn-out .18s ease-in forwards}
#dsh-notify-root .dn-head{display:flex;align-items:center;gap:8px;font-weight:600;font-size:13.5px;line-height:1.5;color:var(--dsw-alias-label-primary,#0f1115)}
#dsh-notify-root .dn-ico{display:inline-flex;width:18px;height:18px;flex:0 0 18px;color:var(--dn-accent)}
#dsh-notify-root .dn-body{margin-top:4px;font-size:12.5px;line-height:1.6;color:var(--dsw-alias-label-secondary,#61666b)}
#dsh-notify-root .dn-close{position:absolute;top:8px;inset-inline-end:8px;width:22px;height:22px;border-radius:7px;border:1px solid transparent;background:transparent;color:var(--dsw-alias-label-tertiary,#81858c);cursor:pointer;font-size:15px;line-height:18px;padding:0}
#dsh-notify-root .dn-close:hover{background:var(--dsw-alias-button-floating-hover,#f1f3f5);color:var(--dsw-alias-label-primary,#0f1115)}
#dsh-notify-root .dn-bar{position:absolute;bottom:0;inset-inline-start:0;height:2px;background:var(--dn-accent);opacity:.85;animation:dn-bar 8s linear forwards}
#dsh-notify-bell{display:inline-flex;align-items:center;justify-content:center;width:28px;height:28px;padding:0;flex:none;border:none;border-radius:var(--dsw-radius-sm,8px);background:transparent;color:var(--dsw-alias-label-secondary,#61666b);cursor:pointer;transition:background .15s,color .15s}
#dsh-notify-bell:hover{background:var(--dsw-alias-interactive-bg-hover,#f1f3f5);color:var(--dsw-alias-label-primary,#0f1115)}
#dsh-notify-bell.dn-muted{color:var(--dsw-alias-label-tertiary,#81858c)}
#dsh-notify-bell svg{width:16px;height:16px}
@keyframes dn-in{from{opacity:0;transform:translateX(-24px) scale(.94)}to{opacity:1;transform:none}}
@keyframes dn-ring{0%,100%{transform:none}20%{transform:rotate(14deg)}45%{transform:rotate(-11deg)}70%{transform:rotate(6deg)}}
#dsh-notify-root .dn-ico{animation:dn-ring .8s ease .18s;transform-origin:50% 10%}
@keyframes dn-out{to{opacity:0;transform:translateY(6px) scale(.98)}}
@keyframes dn-bar{from{width:100%}to{width:0}}
@media (prefers-reduced-motion:reduce){#dsh-notify-root .dn-toast{animation:none}#dsh-notify-root .dn-bar{animation:none}}
@media (prefers-color-scheme:dark){
  #dsh-notify-root .dn-toast{box-shadow:0 8px 24px rgba(0,0,0,.45),0 1px 3px rgba(0,0,0,.35)}
}
</style>
<div id="dsh-notify-root" role="status" aria-live="polite"></div>
<script>
(function () {
  if (window.__DSH_NOTIFY) return;
  var ROOT = document.getElementById('dsh-notify-root');
  var BELL = null;
  var BELL_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.7 21a2 2 0 0 1-3.4 0"/></svg>';
  var state = { version: '1.2', testCount: 0, fired: 0, lastByKind: {}, lastByKey: {} };
  var soundOn = true;
  try { var saved = localStorage.getItem('dsh-notify-sound'); if (saved === '0') soundOn = false; } catch (e) {}
  var actx = null, pendingChime = false, maxToasts = 3;

  var ICONS = {
    completed: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6L9 17l-5-5"/></svg>',
    permission: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="10" width="16" height="10" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg>',
    stopped: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="6" y="6" width="12" height="12" rx="2"/></svg>'
  };
  var TEXT = {
    ar: {
      completed: { title: 'اكتمل العمل', body: 'انتهت جلسة العمل — راجع النتيجة عندما يناسبك.' },
      permission: { title: 'يحتاج إذنك', body: 'هناك طلب بانتظار الموافقة — افتح الواجهة للرد.' },
      stopped: { title: 'توقف العمل', body: 'توقفت الجلسة أو أُوقفت قبل الإكمال.' },
      close: 'إغلاق', on: 'الإشعارات — إشعار تجريبي (كليك يمين: كتم الصوت)', off: 'الإشعارات — الصوت مكتوم (كليك يمين: تفعيل)'
    },
    en: {
      completed: { title: 'Work finished', body: 'The session has ended — look at the result when it suits you.' },
      permission: { title: 'Needs your permission', body: 'A request is waiting for approval — open the page to answer.' },
      stopped: { title: 'Work stopped', body: 'The session stopped or was stopped before it was done.' },
      close: 'Close', on: 'Notifications — play a sample (right click: mute)', off: 'Notifications — sound is off (right click: turn on)'
    },
    zh: {
      completed: { title: '工作完成', body: '会话已结束 — 方便时请查看结果。' },
      permission: { title: '需要你的许可', body: '有请求等待批准 — 请打开页面处理。' },
      stopped: { title: '工作停止', body: '会话在完成前停止或被停止。' },
      close: '关闭', on: '通知 — 播放示例（右键：静音）', off: '通知 — 声音已关闭（右键：开启）'
    }
  };
  function words() {
    var l = String(document.documentElement.lang || '').slice(0, 2).toLowerCase();
    return TEXT[l] || (document.documentElement.dir === 'rtl' ? TEXT.ar : TEXT.en);
  }

  function ensureCtx() {
    if (!actx) {
      try { var AC = window.AudioContext || window.webkitAudioContext; if (AC) actx = new AC(); } catch (e) { actx = null; }
    }
    return actx;
  }
  function tone(ctx) {
    var now = ctx.currentTime + 0.01;
    var notes = [{ f: 783.99, t: 0 }, { f: 1046.5, t: 0.13 }];
    for (var i = 0; i < notes.length; i++) {
      var n = notes[i];
      var osc = ctx.createOscillator();
      var gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = n.f;
      gain.gain.setValueAtTime(0.0001, now + n.t);
      gain.gain.exponentialRampToValueAtTime(0.085, now + n.t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + n.t + 1.05);
      osc.connect(gain); gain.connect(ctx.destination);
      osc.start(now + n.t); osc.stop(now + n.t + 1.1);
    }
  }
  function playChime() {
    if (!soundOn) return;
    var ctx = ensureCtx();
    if (!ctx) return;
    if (ctx.state === 'suspended') { pendingChime = true; try { ctx.resume(); } catch (e) {} return; }
    try { tone(ctx); } catch (e) {}
  }
  function flushPending() { if (!pendingChime) return; pendingChime = false; playChime(); }
  document.addEventListener('pointerdown', flushPending, true);
  document.addEventListener('keydown', flushPending, true);

  function removeToast(el) {
    if (!el || el.dataset.dnOut === '1') return;
    el.dataset.dnOut = '1';
    el.classList.add('dn-out');
    setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 200);
  }
  function showToast(kind) {
    if (!ROOT) return;
    var t = words()[kind] || words().completed;
    while (ROOT.children.length >= maxToasts) removeToast(ROOT.firstChild);
    var el = document.createElement('div');
    el.className = 'dn-toast';
    el.dir = words() === TEXT.ar ? 'rtl' : 'ltr';
    el.setAttribute('data-kind', kind);
    var head = document.createElement('div'); head.className = 'dn-head';
    var ico = document.createElement('span'); ico.className = 'dn-ico'; ico.innerHTML = ICONS[kind] || ICONS.completed;
    var title = document.createElement('span'); title.textContent = t.title;
    head.appendChild(ico); head.appendChild(title);
    var body = document.createElement('div'); body.className = 'dn-body'; body.textContent = t.body;
    var close = document.createElement('button'); close.className = 'dn-close'; close.type = 'button'; close.setAttribute('aria-label', words().close); close.textContent = '\\u00d7';
    close.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); removeToast(el); });
    var bar = document.createElement('div'); bar.className = 'dn-bar';
    el.appendChild(head); el.appendChild(body); el.appendChild(close); el.appendChild(bar);
    el.addEventListener('click', function () { removeToast(el); });
    ROOT.appendChild(el);
    setTimeout(function () { removeToast(el); }, 8000);
  }
  function notify(kind, key, force) {
    kind = kind === 'permission' || kind === 'stopped' ? kind : 'completed';
    var now = Date.now();
    if (!force) {
      if (state.lastByKind[kind] && now - state.lastByKind[kind] < 2500) return false;
      var k = kind + ':' + (key || 'global');
      if (state.lastByKey[k] && now - state.lastByKey[k] < 20000) return false;
      state.lastByKey[k] = now;
    }
    state.lastByKind[kind] = now;
    state.fired++;
    state.last = { kind: kind, key: key || 'global', at: now, forced: force === true };
    showToast(kind);
    playChime();
    return true;
  }

  // ---------- secondary signal: approval wording on the socket ----------
  var FRAMES = [];
  function record(kind, text) {
    try {
      if (typeof text !== 'string') return;
      FRAMES.push({ k: kind || '-', n: text.length, s: text.slice(0, 220) });
      if (FRAMES.length > 30) FRAMES.shift();
    } catch (e) {}
  }
  function socketPermission(text) {
    if (typeof text !== 'string' || text.length > 400000) return false;
    return /"(approval|approvalRequest|permissionRequest)"\\s*:/.test(text) ||
           /"(type|kind)"\\s*:\\s*\\"(approval|permission)[^"]*"/i.test(text);
  }
  // Frame recording is diagnostic only: the DOM contract is the single source of
  // truth for events, so unrelated frames can never raise a false alert.
  (function hookSocket() {
    var Native = window.WebSocket;
    if (!Native || Native.__dshNotifyHooked) return;
    function Wrapped(url, protocols) {
      var ws = protocols === undefined ? new Native(url) : new Native(url, protocols);
      try {
        ws.addEventListener('message', function (ev) {
          try { record(socketPermission(ev && ev.data) ? 'permission?' : null, ev && ev.data); } catch (e) {}
        });
      } catch (e) {}
      return ws;
    }
    Wrapped.prototype = Native.prototype;
    Wrapped.CONNECTING = 0; Wrapped.OPEN = 1; Wrapped.CLOSING = 2; Wrapped.CLOSED = 3;
    Wrapped.__dshNotifyHooked = true;
    try { window.WebSocket = Wrapped; } catch (e) {}
  })();

  // ---------- primary signal: DOM contract of the conversation UI ----------
  var STOP_LABEL = /^(stop|إيقاف|إيقاف التوليد|停止|中止|остановить)/i;
  var FAIL_WORD = /(^|\\s)(فشل|خطأ|تعذّر|failed|failure|error)($|\\s)/i;
  var seenApproval = new WeakSet();
  var armed = false, stopClickedAt = 0, idleTimer = null, notifiedOnce = false;

  function stopButtonPresent() {
    try {
      var btns = document.querySelectorAll('button[aria-label]');
      for (var i = 0; i < btns.length; i++) {
        var l = btns[i].getAttribute('aria-label') || '';
        if (STOP_LABEL.test(l.trim())) return true;
      }
    } catch (e) {}
    return false;
  }
  function isRunning() {
    try {
      if (document.querySelector('[role="group"][aria-busy="true"],[aria-busy="true"][role="log"]')) return true;
      if (document.querySelector('[data-streaming="true"],[data-generating="true"]')) return true;
      return stopButtonPresent();
    } catch (e) { return false; }
  }
  function failureVisible() {
    try {
      var nodes = document.querySelectorAll('[data-turn-process]');
      for (var i = 0; i < nodes.length; i++) {
        var txt = (nodes[i].textContent || '').trim();
        if (txt.length && txt.length < 200 && FAIL_WORD.test(txt)) return true;
      }
    } catch (e) {}
    return false;
  }
  function scanApprovals() {
    try {
      var cards = document.querySelectorAll('[data-approval-key],[data-plan-review-key]');
      for (var i = 0; i < cards.length; i++) {
        if (seenApproval.has(cards[i])) continue;
        seenApproval.add(cards[i]);
        if (cards[i].getAttribute('aria-busy') === 'true') continue;
        notify('permission', 'ui', false);
      }
    } catch (e) {}
  }
  function scan() {
    scanApprovals();
    var run = isRunning();
    if (run) {
      if (!armed) { armed = true; notifiedOnce = false; }
      if (idleTimer) { clearTimeout(idleTimer); idleTimer = null; }
      return;
    }
    if (!armed || idleTimer) return;
    idleTimer = setTimeout(function () {
      idleTimer = null;
      if (isRunning()) return;
      if (!armed || notifiedOnce) return;
      notifiedOnce = true;
      armed = false;
      var stopped = (Date.now() - stopClickedAt < 12000) || failureVisible();
      notify(stopped ? 'stopped' : 'completed', 'turn', false);
    }, 1400);
  }
  var scanPending = false;
  function scheduleScan() {
    if (scanPending) return;
    scanPending = true;
    setTimeout(function () { scanPending = false; scan(); }, 300);
  }
  try {
    new MutationObserver(function () { scheduleScan(); ensureSettingsBell(); }).observe(document.documentElement || document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['aria-busy', 'data-approval-key', 'data-plan-review-key', 'data-turn-process'] });
  } catch (e) {}
  // Mark what already exists so opening a session never raises historical alerts.
  (function prime() {
    try {
      var cards = document.querySelectorAll('[data-approval-key],[data-plan-review-key]');
      for (var i = 0; i < cards.length; i++) seenApproval.add(cards[i]);
    } catch (e) {}
    scan();
  })();
  document.addEventListener('pointerdown', function (e) {
    try {
      var el = e.target;
      while (el && el !== document.body) {
        if (el.tagName === 'BUTTON') {
          var l = el.getAttribute('aria-label') || '';
          if (STOP_LABEL.test(l.trim())) { stopClickedAt = Date.now(); break; }
        }
        el = el.parentNode;
      }
    } catch (err) {}
  }, true);

  // ---------- bell button inside Settings + shortcuts ----------
  function syncBell() {
    if (!BELL) return;
    if (soundOn) BELL.classList.remove('dn-muted'); else BELL.classList.add('dn-muted');
    BELL.title = soundOn ? words().on : words().off;
    BELL.setAttribute('aria-label', BELL.title);
  }
  function toggleSound() {
    soundOn = !soundOn;
    try { localStorage.setItem('dsh-notify-sound', soundOn ? '1' : '0'); } catch (e) {}
    syncBell();
    showToast(soundOn ? 'completed' : 'stopped');
    if (soundOn) playChime();
  }
  function createBell() {
    var b = document.createElement('button');
    b.id = 'dsh-notify-bell';
    b.type = 'button';
    b.className = 'dn-settings-bell';
    b.setAttribute('data-dsh-notify-settings-bell', '1');
    b.innerHTML = BELL_SVG;
    b.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); state.testCount++; notify('completed', 'demo', true); });
    b.addEventListener('contextmenu', function (e) { e.preventDefault(); e.stopPropagation(); toggleSound(); });
    return b;
  }
  // The bell lives in the Settings shell's header action strip. It is created
  // only while the settings dialog exists, so it is never a floating control on
  // the main UI. The MutationObserver re-adds it if React replaces the header.
  function ensureSettingsBell() {
    var panel = document.querySelector('[role="dialog"][data-shortcut-modal="settings"]');
    if (!panel) return;
    if (panel.querySelector('#dsh-notify-bell')) return;
    var content = panel.children[1];
    var header = content && content.children[0];
    if (!header) return;
    var actions = null;
    for (var i = 0; i < header.children.length; i++) {
      if (header.children[i].tagName === 'DIV') { actions = header.children[i]; break; }
    }
    if (!actions) return;
    BELL = createBell();
    actions.appendChild(BELL);
    syncBell();
  }
  document.addEventListener('keydown', function (e) {
    if (!e.ctrlKey || !e.altKey) return;
    var k = e.key ? e.key.toLowerCase() : '';
    if (k === 'n') { e.preventDefault(); state.testCount++; notify('permission', 'demo', true); }
    else if (k === 'm') { e.preventDefault(); toggleSound(); }
  });
  ensureSettingsBell();

  window.__DSH_NOTIFY = {
    version: state.version,
    get testCount() { return state.testCount; },
    get fired() { return state.fired; },
    get soundOn() { return soundOn; },
    get running() { return isRunning(); },
    get armed() { return armed; },
    get frames() { return FRAMES.slice(-10); },
    get last() { return state.last || null; },
    get approvals() { try { return document.querySelectorAll('[data-approval-key]').length; } catch (e) { return -1; } },
    get planReviews() { try { return document.querySelectorAll('[data-plan-review-key]').length; } catch (e) { return -1; } },
    get turns() { try { return document.querySelectorAll('[data-turn-process]').length; } catch (e) { return -1; } },
    notify: function (kind) { state.testCount++; return notify(kind || 'completed', 'api', true); },
    toggleSound: toggleSound
  };
})();
</script>`

export function apply(ctx: Context): void {
  ctx.effect(
    () =>
      ctx.webServer.tapIndex((html: string) => {
        if (html.includes('id="dsh-notify-root"')) return html
        return html.replace('</body>', `${SNIPPET}\n</body>`)
      }),
    'tool-notify: tapIndex',
  )
}
