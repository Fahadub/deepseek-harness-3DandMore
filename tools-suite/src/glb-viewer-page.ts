/**
 * Standalone, zero-dependency 3D GLB Viewer page served at /tools/glb-viewer.
 * Used by the main chat UI's GLB Gallery modal iframe and directly in browser tabs.
 * Supports AR / EN / ZH labels via ?lang= and loads any local /tools/... GLB URL.
 */
export function renderGlbViewerPage(): string {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>3D GLB Viewer</title>
<style>
  *{box-sizing:border-box}
  html,body{margin:0;width:100%;height:100%;overflow:hidden;background:#0d0e12;color:#e8eaf0;
    font-family:-apple-system,"Segoe UI","Microsoft YaHei",sans-serif}
  #wrap{position:relative;width:100%;height:100%}
  canvas{display:block;width:100%;height:100%;cursor:grab}
  canvas:active{cursor:grabbing}
  #status{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;padding:16px;
    text-align:center;font-size:13px;color:#adb2b8;pointer-events:none;background:rgba(13,14,18,.55)}
  #status.hide{display:none}
  #status.err{color:#f85149;background:rgba(13,14,18,.88)}
  #meta{position:absolute;bottom:8px;left:10px;right:10px;display:flex;align-items:center;justify-content:space-between;
    gap:8px;pointer-events:none;font-size:11px;color:#9aa0ae}
  #meta span{background:rgba(13,14,18,.72);padding:3px 8px;border-radius:999px;border:1px solid rgba(255,255,255,.08)}
</style>
<script type="importmap">
{ "imports": { "three": "/tools/assets/three/three.module.js" } }
</script>
</head>
<body>
<div id="wrap">
  <canvas id="cv"></canvas>
  <div id="status">Loading 3D model…</div>
  <div id="meta"><span id="hint"></span><span id="info"></span></div>
</div>
<script type="module">
import * as THREE from '/tools/assets/three/three.module.js';
import { GLTFLoader } from '/tools/assets/three/examples/jsm/loaders/GLTFLoader.js';

const params = new URLSearchParams(location.search);
const lang = (params.get('lang') || 'ar').toLowerCase();
const url = (params.get('url') || '').trim();
const TXT = lang.startsWith('zh')
  ? { loading: '正在加载 3D 模型…', hint: '拖动旋转 · 滚轮缩放', noUrl: '未指定 GLB 模型路径', err: '加载 GLB 失败：', tris: '三角面' }
  : lang.startsWith('en')
    ? { loading: 'Loading 3D model…', hint: 'Drag to orbit · Scroll to zoom', noUrl: 'No GLB model URL specified', err: 'Failed to load GLB: ', tris: 'tris' }
    : { loading: 'جارٍ تحميل المجسم 3D…', hint: 'اسحب للتدوير · عجلة الفأرة للتقريب', noUrl: 'لم يُحدَّد مسار المجسم GLB', err: 'تعذر تحميل المجسم: ', tris: 'مثلث' };

const statusEl = document.getElementById('status');
const hintEl = document.getElementById('hint');
const infoEl = document.getElementById('info');
const canvas = document.getElementById('cv');
hintEl.textContent = TXT.hint;
statusEl.textContent = TXT.loading;
if (lang.startsWith('ar')) { document.documentElement.dir = 'rtl'; document.documentElement.lang = 'ar'; }

if (!url || !url.startsWith('/tools/')) {
  statusEl.textContent = TXT.noUrl;
  statusEl.classList.add('err');
} else {
  try {
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setClearColor(0x0d0e12, 1);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    if ('outputColorSpace' in renderer && THREE.SRGBColorSpace) {
      renderer.outputColorSpace = THREE.SRGBColorSpace;
    }

    const scene = new THREE.Scene();
    scene.add(new THREE.HemisphereLight(0xeef5ff, 0x2b313d, 1.35));
    const key = new THREE.DirectionalLight(0xfff6e8, 1.85);
    key.position.set(4, 7, 5);
    scene.add(key);
    const rim = new THREE.DirectionalLight(0x9bc4ff, 0.75);
    rim.position.set(-5, 3, -4);
    scene.add(rim);

    const grid = new THREE.GridHelper(6, 12, 0x3a4052, 0x222633);
    grid.position.y = -0.002;
    scene.add(grid);

    const camera = new THREE.PerspectiveCamera(45, 1, 0.02, 200);
    const state = { rotY: 0.65, rotX: 0.28, dist: 3.1, targetY: 0.55, autoSpin: true };

    const resize = () => {
      const w = Math.max(1, canvas.clientWidth || window.innerWidth || 300);
      const h = Math.max(1, canvas.clientHeight || window.innerHeight || 260);
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    };
    resize();
    new ResizeObserver(resize).observe(canvas);
    window.addEventListener('resize', resize);

    let drag = null;
    canvas.addEventListener('pointerdown', (e) => {
      drag = { x: e.clientX, y: e.clientY };
      state.autoSpin = false;
      try { canvas.setPointerCapture(e.pointerId); } catch {}
    });
    window.addEventListener('pointermove', (e) => {
      if (!drag) return;
      state.rotY -= (e.clientX - drag.x) * 0.011;
      state.rotX = Math.max(-1.25, Math.min(1.25, state.rotX + (e.clientY - drag.y) * 0.011));
      drag = { x: e.clientX, y: e.clientY };
    });
    window.addEventListener('pointerup', () => { drag = null; });
    canvas.addEventListener('wheel', (e) => {
      e.preventDefault();
      state.dist = Math.max(0.8, Math.min(14, state.dist + e.deltaY * 0.004));
    }, { passive: false });

    let lastT = performance.now();
    const tick = (now) => {
      const dt = Math.min(0.05, Math.max(0, (now - lastT) / 1000));
      lastT = now;
      if (state.autoSpin) state.rotY += dt * 0.45;
      camera.position.set(
        Math.sin(state.rotY) * Math.cos(state.rotX) * state.dist,
        Math.sin(state.rotX) * state.dist + state.targetY,
        Math.cos(state.rotY) * Math.cos(state.rotX) * state.dist,
      );
      camera.lookAt(0, state.targetY, 0);
      renderer.render(scene, camera);
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);

    const loader = new GLTFLoader();
    loader.load(
      url,
      (gltf) => {
        const root = gltf.scene || (gltf.scenes && gltf.scenes[0]);
        if (!root) {
          statusEl.textContent = TXT.err + 'empty scene';
          statusEl.classList.add('err');
          return;
        }
        const box = new THREE.Box3().setFromObject(root);
        const sz = box.getSize(new THREE.Vector3());
        const maxDim = Math.max(sz.x, sz.y, sz.z, 0.001);
        const scale = 1.9 / maxDim;
        root.scale.setScalar(scale);
        const box2 = new THREE.Box3().setFromObject(root);
        const ctr = box2.getCenter(new THREE.Vector3());
        root.position.set(-ctr.x, -box2.min.y, -ctr.z);
        state.targetY = Math.max(0.2, (box2.max.y - box2.min.y) * 0.48);
        state.dist = Math.max(2.2, Math.min(5.5, (box2.max.y - box2.min.y) * 1.65 + 1.2));
        scene.add(root);

        let tris = 0;
        root.traverse((o) => {
          if (o.isMesh && o.geometry) {
            const g = o.geometry;
            tris += g.index ? Math.round(g.index.count / 3) : Math.round((g.attributes.position?.count || 0) / 3);
          }
        });
        infoEl.textContent = tris > 0 ? (tris.toLocaleString() + ' ' + TXT.tris) : '';
        statusEl.classList.add('hide');
        window.__GLB_VIEWER_READY__ = { ok: true, tris };
      },
      undefined,
      (err) => {
        statusEl.textContent = TXT.err + (err && err.message ? err.message : 'invalid GLB');
        statusEl.classList.add('err');
        window.__GLB_VIEWER_READY__ = { ok: false, error: String(err) };
      },
    );
  } catch (err) {
    statusEl.textContent = TXT.err + (err && err.message ? err.message : String(err));
    statusEl.classList.add('err');
    window.__GLB_VIEWER_READY__ = { ok: false, error: String(err) };
  }
}
</script>
</body>
</html>`
}
