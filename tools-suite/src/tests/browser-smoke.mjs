/**
 * Zero-dependency headless Chrome smoke test: every page of the hub, languages, quick search,
 * and the additions to the chat page. Pass the address that the test server prints, with its
 * token; without the token the chat page is left out:
 *
 *   node tools-suite/start.mjs --port 13021 --no-open
 *   node tools-suite/src/tests/browser-smoke.mjs "http://127.0.0.1:13021/?token=..."
 */
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { once } from 'node:events';
import assert from 'node:assert/strict';
if (!process.argv[2]) throw Error('Pass the address of the test server');
const chat = new URL(process.argv[2]), url = chat.origin;
const profile = await mkdtemp(join(tmpdir(), 'v2-editor-smoke-'));
const chrome = [process.env.CHROME_PATH, 'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'].find(file => file && existsSync(file));
if (!chrome) throw Error('Chrome or Edge was not found; set CHROME_PATH');
const child = spawn(chrome,
  ['--headless=new', '--disable-gpu', ...(process.getuid?.() === 0 ? ['--no-sandbox'] : []), '--no-first-run', '--no-default-browser-check', '--remote-debugging-port=0', '--user-data-dir=' + profile, 'about:blank'],
  { stdio: ['ignore', 'ignore', 'pipe'] });
let ws;
try {
  const endpoint = await new Promise((resolve, reject) => {
    const timeout = setTimeout(() => reject(Error('Chrome startup timeout')), 20000);
    let log = '';
    child.once('error', err => { clearTimeout(timeout); reject(err) });
    child.once('exit', code => { clearTimeout(timeout); reject(Error('Chrome exited: ' + code)) });
    child.stderr.on('data', chunk => {
      log += chunk.toString();
      const start = log.indexOf('DevTools listening on ');
      if (start < 0) return;
      const rest = log.slice(start + 'DevTools listening on '.length);
      const end = rest.indexOf(String.fromCharCode(10));
      if (end >= 0) { clearTimeout(timeout); resolve(rest.slice(0, end).trim()) }
    });
  });
  ws = new WebSocket(endpoint); await once(ws, 'open');
  let nextId = 0;
  const pending = new Map(), errors = [];
  ws.addEventListener('message', event => {
    const msg = JSON.parse(event.data);
    if (msg.id && pending.has(msg.id)) {
      const p = pending.get(msg.id); pending.delete(msg.id); clearTimeout(p.timeout);
      if (msg.error) p.reject(Error(msg.error.message)); else p.resolve(msg.result);
    }
    if (msg.method === 'Runtime.exceptionThrown') errors.push(msg.params.exceptionDetails.exception?.description || msg.params.exceptionDetails.text);
  });
  function command(method, params = {}, sessionId) {
    const id = ++nextId;
    return new Promise((resolve, reject) => {
      const timeout = setTimeout(() => { pending.delete(id); reject(Error('CDP timeout: ' + method)) }, 25000);
      pending.set(id, { resolve, reject, timeout }); ws.send(JSON.stringify({ id, method, params, sessionId }));
    });
  }
  const target = await command('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await command('Target.attachToTarget', { targetId: target.targetId, flatten: true });
  await command('Runtime.enable', {}, sessionId);
  await command('Page.enable', {}, sessionId);
  const evalJS = async expression => {
    const result = await command('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }, sessionId);
    if (result.exceptionDetails) throw Error(JSON.stringify(result.exceptionDetails));
    return result.result.value;
  };
  await command('Page.navigate', { url: url + '/tools' }, sessionId);
  await evalJS('new Promise(resolve => { if (document.readyState === "complete") resolve(); else window.addEventListener("load", resolve, {once:true}); })');
  // Language smoke must not persist preferences outside this disposable profile.
  await evalJS('window.realFetch = window.fetch; window.fetch = function(p,o) { if(p === "/tools/api/ui-lang") return Promise.resolve(new Response("{}", {status:200})); return window.realFetch(p,o); };');
  for (const lang of ['en', 'zh', 'ar']) {
    const result = await evalJS('(async function(){ var select=document.getElementById("langSel"); select.value=' + JSON.stringify(lang) + '; select.dispatchEvent(new Event("change",{bubbles:true})); var button=document.querySelector("[data-t=tester]"); button.click(); return {lang:document.documentElement.lang, dir:document.documentElement.dir, active:button.classList.contains("on"), title:document.getElementById("pageTitle").textContent}; })()');
    assert.equal(result.lang, lang); assert.equal(result.dir, lang === 'ar' ? 'rtl' : 'ltr'); assert.equal(result.active, true);
    assert.equal(result.title, { en: 'API Tester', zh: 'API 测试', ar: 'مختبر API' }[lang]);
    console.log('Language and API tester click:', JSON.stringify(result));
  }
  const result = await evalJS('(async function(){ lang="en"; _applyLangSafe(); var scans=0; var query=document.querySelectorAll.bind(document); document.querySelectorAll=function(s){if(s === "body *") scans++; return query(s)}; var el=document.createElement("button"); el.textContent="نظرة عامة"; document.body.appendChild(el); await new Promise(r=>setTimeout(r,400)); var first=el.textContent; el.textContent="الملفات والمحرر"; await new Promise(r=>setTimeout(r,400)); var second=el.textContent; el.remove(); return {first,second,scans}; })()');
  assert.notEqual(result.first, 'نظرة عامة'); assert.notEqual(result.second, 'الملفات والمحرر'); assert.equal(result.scans, 0);
  assert.equal(errors.length, 0, errors.join('; '));
  console.log('Scoped dynamic translation:', JSON.stringify(result));
  const pages = await evalJS('(async function(){ var seen=[]; for (var name of Object.keys(PAGES)) { openTab(name); await new Promise(r=>setTimeout(r,250)); var title=document.getElementById("pageTitle").textContent, open=document.querySelectorAll("section.tab.on"); seen.push([name, title === PAGES[name][lang][0], open.length === 1 && open[0].id === "tab-" + name, location.hash === "#" + name]); } return seen; })()');
  assert.ok(pages.length >= 17);
  for (const [name, title, shown, address] of pages) assert.ok(title && shown && address, name + ' must open with its title and address');
  console.log('Pages open: ' + pages.map(p => p[0]).join(', '));
  const key = async (name, code, modifiers = 0) => { for (const type of ['rawKeyDown', 'keyUp']) await command('Input.dispatchKeyEvent', { type, key: name, code: name.length === 1 ? 'Key' + name.toUpperCase() : name, windowsVirtualKeyCode: code, modifiers }, sessionId); };
  await evalJS('openTab("overview")'); await key('k', 75, 2);
  const found = await evalJS('(async function(){ var q=document.getElementById("palQ"); q.value="foot ik"; q.dispatchEvent(new Event("input")); for (var i=0;i<40 && !document.querySelector(".pitem");i++) await new Promise(r=>setTimeout(r,150)); return {open:palIsOpen(), hits:document.querySelectorAll(".pitem").length}; })()');
  assert.equal(found.open, true); assert.ok(found.hits > 0, 'two words must find a tool');
  await key('Escape', 27); assert.equal(await evalJS('palIsOpen()'), false); console.log('Quick search: ' + found.hits + ' hits, closes with Escape');
  assert.equal(errors.length, 0, errors.join('; '));
  if (chat.searchParams.has('token')) {
    await command('Page.navigate', { url: chat.href }, sessionId);
    await evalJS('new Promise(resolve => { if (document.readyState === "complete") resolve(); else window.addEventListener("load", resolve, {once:true}); })');
    assert.equal(await evalJS('new Promise(resolve => { var n=0; (function look(){ if (window.__dshToolsLoaded || ++n > 60) resolve(window.__dshToolsLoaded === true); else setTimeout(look, 100); })(); })'), true, 'the chat page must load the additions');
    await key('Escape', 27); await evalJS('new Promise(r => setTimeout(r, 300))');
    assert.equal(errors.length, 0, errors.join('; '));
    console.log('Chat page: additions loaded, Escape raises no error');
  } else console.log('Chat page: left out, the address has no token');
  console.log('Browser exceptions=0');
} finally {
  if (ws) ws.close();
  const exited = child.exitCode === null ? once(child, 'exit') : Promise.resolve();
  child.kill(); await exited;
  await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
}
