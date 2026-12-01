/** Zero-dependency headless Chrome smoke test. Pass the verification URL as argv[2]. */
import { spawn } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { once } from 'node:events';
import assert from 'node:assert/strict';
const url = process.argv[2];
if (!url) throw Error('Pass the exact V2 verification URL');
const profile = await mkdtemp(join(tmpdir(), 'v2-editor-smoke-'));
const child = spawn(process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  ['--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check', '--remote-debugging-port=0', '--user-data-dir=' + profile, 'about:blank'],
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
  await command('Page.navigate', { url: url + '/' }, sessionId);
  await evalJS('new Promise(resolve => { if (document.readyState === "complete") resolve(); else window.addEventListener("load", resolve, {once:true}); })');
  const buildMenu = await evalJS('(() => {const chip=document.getElementById("tools-build-chip"); if(!chip)return {missing:true}; chip.click();const panel=document.getElementById("tools-build");const opened=panel.classList.contains("on");const modes=Array.from(panel.querySelectorAll("[data-mode]")).map(x=>x.dataset.mode);document.getElementById("tools-build-x").click();return {opened,closed:!panel.classList.contains("on"),modes};})()');
  assert.equal(buildMenu.opened,true); assert.equal(buildMenu.closed,true); assert.ok(buildMenu.modes.includes('godot') && buildMenu.modes.includes('three'));
  assert.equal(errors.length,0,errors.join('; '));
  console.log('Injected build menu opens and closes without dispatching a project task');
  console.log('Browser exceptions=0');
} finally {
  if (ws) ws.close();
  const exited = child.exitCode === null ? once(child, 'exit') : Promise.resolve();
  child.kill(); await exited;
  await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
}
