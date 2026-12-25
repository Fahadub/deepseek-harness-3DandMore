/** The film: eleven shots, 120 seconds. window.film.draw(second) paints any moment on the canvas. */
import { Actor, allModels, Bones, clamp, curve, Dust, grounded, hand, inOut, lerp, model, out, reveal, ring, rnd, Screen, smooth, spring, Studio, THREE } from './kit.js'
import { createStage } from '/tools/web/stage.js'

const q = new URLSearchParams(location.search), W = Number(q.get('w') || 1920), H = Math.round(W * 9 / 16), DUR = 120
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' })
renderer.setPixelRatio(1); renderer.setSize(W, H, false); renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap
const canvas = document.createElement('canvas'); canvas.width = W; canvas.height = H; document.body.append(canvas); const ink = canvas.getContext('2d', { alpha: false })
const soft = document.createElement('canvas'); soft.width = W >> 2; soft.height = H >> 2; const blur = soft.getContext('2d')
const V = (x, y, z) => new THREE.Vector3(x, y, z), lens = (fov = 34) => new THREE.PerspectiveCamera(fov, W / H, 0.05, 900)
function look(cam, pos, at, fov, t = 0, shake = 1) { cam.position.fromArray(pos).add(hand(t, shake)); if (fov && cam.fov !== fov) { cam.fov = fov; cam.updateProjectionMatrix() } cam.lookAt(V(...at).addScaledVector(hand(t + 9, shake), 0.4)) }
const m = (name, limit) => model(renderer, name, limit)
const expose = (v) => { renderer.toneMappingExposure = v }

// ------------------------------------------------------------------ 1. the request: words become a world
async function shotChat() {
  const scene = new THREE.Scene(), cam = lens(30), s = await new Screen(3.2).load('chat'), dust = new Dust(260, 26, 0x5f8fff, [9, 5, 5], 0.12), st = new Studio(renderer, 0x05070f, 0x14264f)
  st.scene.add(s.group, dust.points); s.group.position.set(0, 1.25, 0); st.floor.position.y = -0.4
  return { scene: st.scene, cam, update(t) {
    s.show((t - 0.45) * 30); dust.update(t + 4, 0.8); st.u.s.value = t * 0.2; s.glow.material.uniforms.o.value = 0.35 + smooth((t - 5.4) / 0.9) * 2.4; s.mesh.material.uniforms.light.value = 1 + smooth((t - 5.6) / 1.1) * 1.7
    const into = inOut((t - 5.4) / 1.6); look(cam, curve(t, [[0, [-0.02, 1.1, 1.0]], [3.6, [0.1, 1.17, 1.28], smooth], [4.6, [0.36, 1.16, 2.1]], [5.4, [0.36, 1.16, 2.14]], [7.1, [0.1, 1.2, 0.1], x => x * x * x]]), curve(t, [[0, [-0.36, 1.21, 0]], [3.6, [-0.1, 1.19, 0], smooth], [4.6, [0.36, 1.13, 0]], [5.4, [0.36, 1.13, 0]], [6.9, [0.1, 1.19, -0.2]]]), lerp(30, 44, into), t, (1 - into) * 0.7); expose(1)
  } }
}

// ------------------------------------------------------------------ 2. a statue wakes up
async function shotAwake() {
  const st = new Studio(renderer, 0x0a0f2a, 0x2750b4), cam = lens(32), a = new Actor(await m('@عدو_حارس_البلور', 34000), 1.95), r = reveal(a), bones = new Bones(a), halo = ring(), dust = new Dust(200, 20, 0x6fa4ff, [5, 3, 5], 0.16), burst = new Dust(160, 22, 0x8fc0ff, [1.1, 2.1, 1.1], 0.55)
  st.scene.add(a.root, bones.group, halo, dust.points, burst.points); st.key.color.set(0xffe2bd); st.key.intensity = 2.9; st.rim.intensity = 2.2; st.side.color.set(0xffa07a); st.side.intensity = 1.1; st.glow(0x57c7ff, 0.4)
  const track = [['idle', 0, 0.0001], ['idle', 5.6], ['look', 6.9, 1.15], ['wave', 8.4, 1.05], ['walk', 10.3], ['run', 12.7, 1, 0.35], ['attack', 15.3, 1, 0.25], ['dance', 16.7, 1, 0.35]].filter(x => a.has(x[0]))
  // the same body again and again, every copy with a clip of its own
  const light = await m('@عدو_حارس_البلور', 8000), clips = ['cheer', 'run', 'attack', 'jump', 'cast', 'walk', 'gather', 'wave', 'die', 'work', 'fish', 'talk', 'hit', 'look'], copies = clips.map((clip, i) => { const n = i + (i > 1 ? 1 : 0), row = Math.floor(n / 5), col = n % 5, c = new Actor(light, 1.95), disc = ring(0x7fb4ff), cx = (col - 2) * 1.95 + (row % 2) * 0.9, cz = -row * 2; c.at(cx, cz, 0); disc.position.set(cx, 0.012, cz); disc.scale.setScalar(0.6); st.scene.add(c.root, disc); return { c, clip, disc, born: 17 + Math.abs(col - 2) * 0.16 + row * 0.22 } })
  const under = ring(0xffd08a); under.position.y = 0.012; under.scale.setScalar(0.66); st.scene.add(under)
  return { scene: st.scene, cam, update(t) {
    a.pose(track, t); const y = curve(t, [[0, -0.1], [1.7, -0.1], [5.1, 1.95, x => x], [5.3, 2.4]]); r.rY.value = y; r.rOn.value = 1 - smooth((t - 5.3) / 0.5); halo.position.y = Math.max(0.01, y); halo.scale.setScalar(0.6 + 0.06 * Math.sin(t * 5)); halo.fade(smooth((t - 1.4) / 0.4) * (1 - smooth((t - 5) / 0.5)))
    bones.update(0.6 * smooth((t - 1.8) / 0.8) * (1 - smooth((t - 5.8) / 0.9))); dust.update(t); burst.update(t, smooth((t - 1.7) / 0.6) * (1 - smooth((t - 5.3) / 1.2)))
    for (const x of copies) { const k = (t - x.born) / 0.7; x.c.root.visible = k > 0; x.disc.fade(smooth(k) * 0.55); if (k <= 0) continue; x.c.root.scale.setScalar(Math.max(0.001, spring(k))); x.c.pose([[x.clip, 16]], t) } under.fade(smooth((t - 16.8) / 0.5) * 0.9)
    // the floor passes at the speed of the feet
    const walk = clamp(t - 10.3, 0, 2.4) * 1.35, run = clamp(t - 12.7, 0, 2.6) * 4.1; st.floor.material.uniforms.shift.value.set(0, walk + run); st.floor.material.uniforms.k.value = 0.35 + 0.4 * smooth((t - 10.1) / 0.6)
    st.u.s.value = t * 0.15; a.root.rotation.y = curve(t, [[0, 0.35], [5.4, -0.1], [8.4, 0.12], [10.2, 0.1], [10.8, 0], [18, 0]])
    look(cam, curve(t, [[0, [2.2, 0.55, 3.9]], [5.2, [-1.5, 1.25, 3.75], smooth], [7.4, [-0.35, 1.62, 1.95]], [10, [0.35, 1.55, 2.15], smooth], [11, [2.5, 1.1, 3.1]], [12.6, [1.9, 0.75, 3.3], smooth], [13.3, [1.15, 0.4, 3.2]], [15.1, [-1.6, 0.6, 3.1], smooth], [16, [-1.9, 0.9, 3.1]], [18.4, [-1.3, 1.95, 7.1]], [21, [1.7, 2.5, 7.6], smooth]]), curve(t, [[0, [0, 0.9, 0]], [5.2, [0, 0.95, 0]], [7.4, [0, 1.4, 0]], [10, [0, 1.36, 0]], [11, [0, 0.95, 0]], [16, [0, 0.95, 0]], [18.4, [0.3, 0.86, -1.2]]]), curve(t, [[0, 32], [7.4, 30], [13.3, 42], [15.1, 42], [16.4, 36], [18.6, 34]]), t); expose(1.05)
  } }
}

// ------------------------------------------------------------------ 3. every kind of creature
const KINDS = [['@cow', 1.55, 'jump', 0.1, 0x1b3a1f, 0x5d9c3a], ['@zombie-heavy', 1.95, 'attack', 0.15, 0x140d1c, 0x5a2a55], ['@chicken', 0.62, 'run', 0, 0x3a2408, 0xc98a2b], ['@stone-golem-static', 2.5, 'attack', 0.15, 0x0d1f22, 0x2f7f78], ['@BarramundiFish', 0, 'swim', 0, 0x04182c, 0x1477a8], ['@monkey', 1.15, 'run', 0, 0x2a1a0a, 0xa8602a], ['@عدو_سفاح_الرمال', 1.95, 'cheer', 0, 0x161009, 0x9a6b22], ['@sheep', 0.95, 'run', 0, 0x1a2440, 0x7389c9]]
async function shotKinds() {
  const st = new Studio(renderer), cam = lens(34), CUT = 1.6, cast = await Promise.all(KINDS.map(async ([name, h, clip, skip, a, b], i) => { const actor = new Actor(await m(name, 16000), h || 0.62), u = reveal(actor, 0xffffff), fish = name === '@BarramundiFish'; actor.root.visible = false; st.scene.add(actor.root); return { actor, u, clip, skip, a, b, h: h || 1.1, fish, side: i % 2 ? -1 : 1 } })), halo = ring(0xffffff), dust = new Dust(120, 20, 0xffffff, [5, 3, 5], 0.2); st.scene.add(halo, dust.points); st.glow(0xffffff, 0.2)
  return { scene: st.scene, cam, update(t) {
    const i = clamp(Math.floor(t / CUT), 0, cast.length - 1), k = Math.max(0, t - i * CUT), c = cast[i], h = c.h, y = curve(k, [[0, -0.05 * h], [0.42, h * 1.1, x => x], [0.5, h * 1.4]]); cast.forEach((x, j) => { x.actor.root.visible = j === i }); st.colors(c.a, c.b)
    c.actor.pose([['idle', -5, 0.0001], [c.clip, 0.3, 1.1, 0.18, c.skip]].filter(x => c.actor.has(x[0]) || x[0] === c.clip), k); c.actor.root.position.y = c.fish ? 0.42 + Math.sin(k * 2.5) * 0.04 : 0; c.actor.root.rotation.y = c.fish ? 1.15 * c.side : 0.25 * c.side
    c.u.rY.value = y + c.actor.root.position.y; c.u.rOn.value = 1 - smooth((k - 0.42) / 0.12); halo.position.y = Math.max(0.01, y); halo.scale.setScalar(0.42 * h + 0.12); halo.fade(1 - smooth((k - 0.4) / 0.12)); dust.update(t, 0.35)
    const move = /walk|run|swim/.test(c.clip) ? clamp(k - 0.3, 0, 2) * h * (c.clip === 'run' ? 2.2 : 0.8) : 0; st.floor.material.uniforms.shift.value.set(0, move + i * 0.7); st.floor.material.uniforms.line.value.set(0xffffff); st.floor.material.uniforms.k.value = 0.32; st.rim.color.set(c.b).lerp(new THREE.Color(0xffffff), 0.45)
    const high = c.clip === 'jump' ? 1 : 0, d = (h * 1.75 + 0.35) * (1 + 0.32 * high), turn = c.side * (0.62 - k * 0.5); look(cam, [Math.sin(turn) * d * 1.1, h * (0.42 + 0.14 * k), Math.cos(turn) * d * 1.1], [0, h * (0.54 + 0.2 * high), 0], 37 - out(k / 0.5) * 3, t, 0.7 * h); expose(1.1)
  } }
}

// ------------------------------------------------------------------ 4. the library: a wall of moving models
async function shotWall() {
  const st = new Studio(renderer, 0x060913, 0x16305f), cam = lens(42), all = (await allModels()).filter(g => !g.problem && g.group !== 'tests' && !/بازوكة|قناصة|ماغنوم|مسدس|ammo|ذخيرة|Corset|Cesium|DamagedHelmet/.test(g.name.normalize('NFC'))).slice(0, 240), group = new THREE.Group(); st.scene.add(group)
  const shape = new THREE.Shape(), r = 0.09, s = 0.47; shape.moveTo(-s + r, -s); shape.lineTo(s - r, -s); shape.quadraticCurveTo(s, -s, s, -s + r); shape.lineTo(s, s - r); shape.quadraticCurveTo(s, s, s - r, s); shape.lineTo(-s + r, s); shape.quadraticCurveTo(-s, s, -s, s - r); shape.lineTo(-s, -s + r); shape.quadraticCurveTo(-s, -s, -s + r, -s)
  const card = new THREE.ShapeGeometry(shape, 5), glass = new THREE.MeshBasicMaterial({ color: 0x1b2540, transparent: true, opacity: 0.86, toneMapped: false, side: THREE.DoubleSide }), edge = new THREE.LineBasicMaterial({ color: 0x5f86e0, transparent: true, opacity: 0.55, toneMapped: false }), rim = new THREE.BufferGeometry().setFromPoints(shape.getPoints(5)), plane = new THREE.PlaneGeometry(0.86, 0.86), ROWS = 6, COLS = Math.ceil(all.length / ROWS), R = 9.2
  // people, creatures and vehicles are spread between the other things
  const order = all.map((g, i) => [g, rnd(i * 1.7)]).sort((a, b) => a[1] - b[1]).map(x => x[0]), tiles = await Promise.all(order.map(async (g, i) => {
    const tile = new THREE.Group(), tex = new THREE.Texture(); tex.colorSpace = THREE.SRGBColorSpace; tex.repeat.set(1 / 8, 1); const res = await fetch(`/tools/api/assets/thumb?abs=${encodeURIComponent(g.abs)}`); if (res.status !== 200) return null
    tex.image = await createImageBitmap(await res.blob(), { imageOrientation: 'flipY' }); tex.flipY = false; tex.generateMipmaps = true; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.anisotropy = 4; tex.needsUpdate = true
    const pic = new THREE.Mesh(plane, new THREE.MeshBasicMaterial({ map: tex, transparent: true, toneMapped: false })); pic.position.z = 0.03; tile.add(new THREE.Mesh(card, glass), new THREE.Line(rim, edge), pic); const col = Math.floor(i / ROWS), row = i % ROWS, a = (col - COLS / 2) * (1.06 / R); tile.position.set(Math.sin(a) * R, (row - ROWS / 2 + 0.5) * 1.06 + 2.7, -Math.cos(a) * R); tile.rotation.y = -a; group.add(tile); return { tile, tex, a, row, i, base: tile.position.clone() }
  }))
  return { scene: st.scene, cam, update(t) {
    for (const x of tiles) { if (!x) continue; const born = spring((t - 0.05 - Math.abs(x.a - lerp(-1.6, 1.6, t / 9)) * 0.12 - x.row * 0.05) / 0.9), wave = Math.sin(t * 1.5 - x.a * 4 + x.row * 0.5); x.tex.offset.x = Math.floor((t * 8.4 + x.i * 3) % 8) / 8; x.tile.scale.setScalar(Math.max(0.001, born)); x.tile.position.copy(x.base).addScaledVector(V(-Math.sin(x.a), 0, Math.cos(x.a)), 0.22 * wave) }
    const a = curve(t, [[0, -1.75], [7.8, 1.25, x => x * 0.75 + smooth(x) * 0.25]]), d = curve(t, [[0, 3.2], [3.6, 4.6], [6.3, 5.2], [7.8, 8.2, x => x * x * x]]), y = curve(t, [[0, 1.2], [4, 3.2], [7.8, 2.6]]); look(cam, [Math.sin(a) * d, y, -Math.cos(a) * d], [Math.sin(a + 0.2) * R, lerp(2.9, 2.6, t / 9), -Math.cos(a + 0.2) * R], curve(t, [[0, 48], [9.6, 40]]), t, 1); st.u.s.value = t * 0.3; expose(1)
  } }
}

// ------------------------------------------------------------------ 5. a landscape grows; heights, erosion and the places of the trees come from the tools of the repository
async function shotLand() {
  const w = new World({ time: 7.2, ground: 'dark', clouds: 0.5 }), cam = lens(40), SIZE = 60, TOP = 10.5, WATER = 1.62, img = await createImageBitmap(await (await fetch('./land/eroded.png')).blob()), n = img.width, k = document.createElement('canvas'); k.width = k.height = n; const x2 = k.getContext('2d', { willReadFrequently: true }); x2.filter = 'blur(1.6px)'; x2.drawImage(img, 0, 0); const px = x2.getImageData(0, 0, n, n).data
  const at = (i, j) => px[(Math.min(n - 1, Math.max(0, j)) * n + Math.min(n - 1, Math.max(0, i))) * 4] / 255, fold = v => { v = Math.abs(((v / SIZE + 0.5) % 2 + 2) % 2); return (v > 1 ? 2 - v : v) * (n - 9) + 4 }
  const land = (x, z) => { const u = fold(x), v = fold(z), i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, h = lerp(lerp(at(i, j), at(i + 1, j), a), lerp(at(i, j + 1), at(i + 1, j + 1), a), b); return Math.pow(h, 1.75) * TOP }
  const N = 400, g = new THREE.PlaneGeometry(1, 1, N, N); g.rotateX(-Math.PI / 2); const p = g.attributes.position, H = new Float32Array(p.count), S = new Float32Array(p.count * 3), far = u => 30 * u + 70 * u ** 5, e = 0.14
  for (let i = 0; i < p.count; i++) { const x = far(p.getX(i) * 2), z = far(p.getZ(i) * 2); p.setXYZ(i, x, 0, z); H[i] = land(x, z); const v = V(land(x - e, z) - land(x + e, z), 2 * e, land(x, z - e) - land(x, z + e)).normalize(); S.set([v.x, v.y, v.z], i * 3) }
  g.setAttribute('aH', new THREE.BufferAttribute(H, 1)); g.setAttribute('aN', new THREE.BufferAttribute(S, 3)); const front = { value: 0 }, clock = { value: 0 }, from = V(7.5, 0, 28)
  const rise = 'uniform float front; float rose(vec2 p){ float q = clamp((front - distance(p, vec2(7.5, 28.))) / 11., 0., 1.); return q * q * (3. - 2. * q) * (1. + .16 * sin(q * 3.14159)); }', riseJs = (x, z) => { const q = clamp((front.value - Math.hypot(x - from.x, z - from.z)) / 11); return q * q * (3 - 2 * q) * (1 + 0.16 * Math.sin(q * Math.PI)) }
  const earth = new THREE.MeshStandardMaterial({ roughness: 0.96 }); earth.onBeforeCompile = (s) => {
    s.uniforms.front = front
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute float aH; attribute vec3 aN; varying float vH, vK, vD; varying vec3 vW, vS; ${rise}`).replace('#include <beginnormal_vertex>', 'vK = rose(position.xz); vD = front - distance(position.xz, vec2(7.5, 28.)); vec3 objectNormal = normalize(mix(vec3(0., 1., 0.), aN, min(vK, 1.)));').replace('#include <begin_vertex>', 'vec3 transformed = vec3(position.x, aH * vK, position.z); vH = aH; vS = aN; vW = transformed;')
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying float vH, vK, vD; varying vec3 vW, vS;
      float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); } float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
      float net(vec2 q, float w){ vec2 d = abs(fract(q - .5) - .5) / max(fwidth(q), vec2(1e-5)); return 1. - min(min(d.x, d.y) / w, 1.); }`)
      .replace('#include <color_fragment>', `float n = n2(vW.xz * 1.3) * .5 + n2(vW.xz * 5.) * .3 + n2(vW.xz * 19.) * .2, up = normalize(vS).y;
        vec3 grass = mix(vec3(.085, .17, .035), vec3(.2, .3, .07), n), wood = vec3(.035, .09, .03), rock = mix(vec3(.12, .105, .1), vec3(.36, .32, .28), clamp(n * .75 + .38 * n2(vec2(vH * 5.5 + n * 2., vW.x * .4)) - .06, 0., 1.)), snow = vec3(.86, .9, .97), sand = vec3(.52, .43, .28);
        vec3 c = mix(grass, wood, smoothstep(2.2, 4.2, vH + n) * .75); c = mix(c, rock, clamp(smoothstep(.86, .68, up) + smoothstep(5.2, 6.8, vH + n * 1.4), 0., 1.)); c = mix(c, snow, smoothstep(6.5, 7.3, vH + n * 1.3) * smoothstep(.45, .72, up)); c = mix(sand, c, smoothstep(${WATER.toFixed(2)} + .04, ${WATER.toFixed(2)} + .3, vH + n * .12)); float real = smoothstep(1.5, 6.5, vD);
        diffuseColor.rgb = mix(vec3(.006, .012, .035), c, real);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\nfloat edge = exp(-pow((vD - 1.2) / 1.1, 2.)); totalEmissiveRadiance += vec3(.12, .34, 1.) * ((net(vW.xz, 1.4) * .5 + net(vW.xz * .2, 2.)) * (1. - real) * (.55 + edge * 3.) + edge * .55);`)
  }
  const ground = new THREE.Mesh(g, earth); ground.receiveShadow = true; ground.castShadow = true; ground.frustumCulled = false; const deep = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); deep.onBeforeCompile = (s) => { s.uniforms.front = front; s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute float aH; ${rise}`).replace('#include <begin_vertex>', 'vec3 transformed = vec3(position.x, aH * rose(position.xz), position.z);') }; ground.customDepthMaterial = deep
  const water = new THREE.Mesh(new THREE.PlaneGeometry(200, 200).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x1d6c8c, roughness: 0.09, metalness: 0.35, transparent: true, opacity: 0.86 })); water.position.y = WATER; water.material.onBeforeCompile = (s) => { Object.assign(s.uniforms, { front, clock }); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vQ;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvQ = position.xz;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vQ; uniform float front, clock;').replace('#include <color_fragment>', 'float vd = front - distance(vQ, vec2(7.5, 28.)); if (vd < 5.) discard; diffuseColor.a *= smoothstep(5., 10., vd);').replace('#include <normal_fragment_maps>', 'vec2 wv = vec2(sin(vQ.x * 3.1 + clock * 1.3 + sin(vQ.y * 1.7)) + sin(vQ.x * 7.7 - clock * 1.9 + vQ.y * 4.), cos(vQ.y * 2.7 - clock * 1.1 + sin(vQ.x * 2.1)) + sin(vQ.y * 8.3 + clock * 1.6 - vQ.x * 3.)) * .011; normal = normalize(normal + (viewMatrix * vec4(wv.x, 0., wv.y, 0.)).xyz);') }
  w.scene.add(ground, water); w.stage.ground.position.y = -3; w.scene.fog.near = 26; w.scene.fog.far = 96; const sh = w.stage.sun.shadow; sh.mapSize.set(4096, 4096); Object.assign(sh.camera, { left: -34, right: 34, top: 34, bottom: -34, near: 1, far: 110 }); sh.camera.updateProjectionMatrix(); sh.normalBias = 0.08
  // trees and houses are made by the tools too; each kind is drawn with one call
  const up = (x, z) => V(land(x - e, z) - land(x + e, z), 2 * e, land(x, z - e) - land(x, z + e)).normalize().y, o = new THREE.Object3D(), tint = new THREE.Color()
  const kind = async (file, spots, size, colour) => { const root = (await model(renderer, `./film/land/${file}.glb`)).root, sets = []; root.updateMatrixWorld(true); root.traverse((c) => { if (!c.isMesh) return; const i = new THREE.InstancedMesh(c.geometry.clone().applyMatrix4(c.matrixWorld), c.material, spots.length); i.castShadow = i.receiveShadow = true; i.frustumCulled = false; if (colour) spots.forEach((q, n) => i.setColorAt(n, colour(n))); w.scene.add(i); sets.push(i) }); return { spots, size, sets } }
  const homes = []; for (const [x0, x1, z0, z1, most] of [[-2.5, 11, 1.5, 13.4, 15], [-9, -1, -13, -2, 9]]) { let k = 0; for (let i = 0; i < 1500 && k < most; i++) { const x = lerp(x0, x1, rnd(i * 1.37 + x0)), z = lerp(z0, z1, rnd(i * 2.71 + z0)), y = land(x, z); if (y < WATER + 0.12 || y > WATER + 0.95 || up(x, z) < 0.955 || homes.some(q => Math.hypot(q.x - x, q.z - z) < 1.05)) continue; homes.push({ x, z, y, yawDeg: rnd(i * 5) * 360, scale: 0.92 + rnd(i * 3) * 0.2 }); k++ } }
  const spots = (await (await fetch('./land/scatter.json')).json()).instances.map(q => ({ ...q, y: land(q.x, q.z), up: up(q.x, q.z) })).filter(q => q.y > WATER + 0.22 && q.y < 5.4 && q.up > 0.66 && !homes.some(h => Math.hypot(h.x - q.x, h.z - q.z) < 0.72)), pine = q => q.y + rnd(q.x * 7) * 1.6 > 3.3
  const groups = await Promise.all([kind('conifer', spots.filter(pine), 0.15, i => tint.setHSL(0.3 + 0.05 * rnd(i), 0.2, 0.62 + 0.3 * rnd(i * 3)).clone()), kind('tree', spots.filter(q => !pine(q)), 0.13, i => tint.setHSL(0.17 + 0.12 * rnd(i), 0.3, 0.66 + 0.26 * rnd(i * 3)).clone()), ...[1, 2, 3, 4].map(n => kind(`h${n}`, homes.filter((_, i) => i % 4 === n - 1), 0.088))])
  const path = t => [curve(t, [[0, 7.5], [2.4, 6.6], [4.7, 2.4, smooth], [7.9, -3.4, smooth]]), curve(t, [[0, 28.5], [2.4, 21], [4.7, 9.6, x => x], [7.9, -1.6, x => x]])]
  return { scene: w.scene, cam, update(t) {
    expose(1); w.time(curve(t, [[0, 6.6], [8, 8.8, x => x]])); front.value = curve(t, [[0, 2.5], [0.45, 7, x => x], [3.9, 68, x => x * (0.45 + 0.55 * x)], [7.5, 140, x => x]]); clock.value = t * 1.6; w.stage.follow(V(0, 0, 3))
    for (const { spots, size, sets } of groups) { spots.forEach((q, i) => { const r = riseJs(q.x, q.z), s = spring((front.value - Math.hypot(q.x - from.x, q.z - from.z) - 8 - rnd(i) * 4) / 9) * q.scale * size * (size > 0.1 ? 0.7 + rnd(i * 5) * 0.6 : 1); o.position.set(q.x, q.y * r - 0.03, q.z); o.rotation.set(0, q.yawDeg, 0); o.scale.setScalar(Math.max(1e-4, s)); o.updateMatrix(); for (const c of sets) c.setMatrixAt(i, o.matrix) }); for (const c of sets) c.instanceMatrix.needsUpdate = true }
    const [x, z] = path(t), y = curve(t, [[0, 3.6], [2.2, 3.3], [4.2, 5], [6.1, 7.2, smooth], [7.9, 7.4]]); look(cam, [x, y, z], [curve(t, [[0, 5], [2.8, 3.8], [5.6, -3.4], [7.9, -11.5]]), curve(t, [[0, 1.2], [2.8, 2.6], [5, 2.4], [7.9, 1.1]]), curve(t, [[0, 12], [2.8, 2], [5.6, -8], [7.9, -11.5]])], 46, t, 1.3)
  } }
}

// ------------------------------------------------------------------ 6. the application at work
async function shotScreens() {
  const st = new Studio(renderer, 0x070a16, 0x23306b), cam = lens(34), names = ['animate', 'arsenal', 'hub', 'studio'], screens = await Promise.all(names.map(n => new Screen(3.5).load(n))), dust = new Dust(200, 20, 0x7f9cff, [12, 5, 7], 0.12), GAP = 4.35; st.scene.add(dust.points)
  screens.forEach((s, i) => { s.group.position.set(i * GAP, 1.35, 0); st.scene.add(s.group) }); st.floor.position.y = -0.3
  const hold = [0, 4.75, 8.95, 11.8], END = 16
  return { scene: st.scene, cam, update(t) {
    let x = 0; for (let j = 1; j < hold.length; j++) x += inOut((t - hold[j] + 0.35) / 0.8)
    screens.forEach((s, j) => { s.show((t - hold[j] + (j ? 0.15 : 0)) * 30); s.group.rotation.y = -0.42 * (j - x) * (Math.abs(j - x) > 1 ? 1 / Math.abs(j - x) : 1) - 0.09 * Math.sin(t * 0.7 + j); s.group.position.z = -1.1 * Math.min(1.4, Math.abs(j - x)); s.mesh.material.uniforms.light.value = 1.02 - 0.6 * clamp(Math.abs(j - x)) - (j === 2 ? 0.2 * smooth((t - hold[2] - 1.5) / 0.3) : 0); s.glow.material.uniforms.o.value = 0.5 * (1 - clamp(Math.abs(j - x))) })
    dust.update(t, 0.7); st.floor.material.uniforms.shift.value.set(-x * 0.4, 0); st.u.s.value = t * 0.25 + x * 0.8; const near = curve(t, [[0, 5.2], [0.8, 3.95], [4.4, 3.55, smooth], [5.1, 4.1], [8.6, 3.6, smooth], [9.3, 4.1], [11.5, 3.8, smooth], [12.2, 4], [14, 3.7, smooth], [END, 2.5, smooth]])
    look(cam, [x * GAP + 0.5 * Math.sin(t * 0.5), 1.5 + 0.12 * Math.sin(t * 0.4), near], [x * GAP, 1.34, 0], 34, t, 0.8); expose(1)
  } }
}

// ------------------------------------------------------------------ worlds
/** Blades of grass and flowers around the middle; they bend in the wind. */
function meadow(n, reach, colors, height = 0.22, free = () => true) {
  const g = new THREE.PlaneGeometry(0.034, 1, 1, 3); g.translate(0, 0.5, 0); const p = g.attributes.position, nn = g.attributes.normal; for (let i = 0; i < p.count; i++) { p.setX(i, p.getX(i) * (1 - p.getY(i) * 0.9)); nn.setXYZ(i, 0, 1, 0) }
  const wind = { value: 0 }, mat = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 1 }); mat.onBeforeCompile = (s) => { s.uniforms.wind = wind; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float wind;').replace('#include <begin_vertex>', '#include <begin_vertex>\nfloat bend = position.y * position.y; vec3 at0 = (instanceMatrix * vec4(0., 0., 0., 1.)).xyz; transformed.x += bend * (.22 * sin(wind * 1.7 + at0.x * .8 + at0.z * .5) + .1 * sin(wind * 4.1 + at0.x * 3.)); transformed.z += bend * .12 * cos(wind * 1.3 + at0.z);'); s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize(vNormal);') }
  const mesh = new THREE.InstancedMesh(g, mat, n), o = new THREE.Object3D(), c = new THREE.Color(); let k = 0
  for (let i = 0; k < n && i < n * 4; i++) { const a = rnd(i) * Math.PI * 2, r = Math.sqrt(rnd(i * 2.3)) * reach, x = Math.cos(a) * r, z = Math.sin(a) * r; if (!free(x, z)) continue; o.position.set(x, 0, z); o.rotation.set((rnd(i * 5) - 0.5) * 0.5, rnd(i * 3) * 6.3, 0); o.scale.set(1, height * (0.5 + rnd(i * 7)), 1); o.updateMatrix(); mesh.setMatrixAt(k, o.matrix); mesh.setColorAt(k, c.set(colors[Math.floor(rnd(i * 11) * colors.length)]).multiplyScalar(1.05 + rnd(i * 13) * 0.5)); k++ }
  mesh.count = k; mesh.receiveShadow = true; mesh.frustumCulled = false; return { mesh, wind }
}
/** Things that spring out of the ground one after the other. */
class World {
  constructor(stageOptions, exposure = 1) { this.scene = new THREE.Scene(); this.stage = createStage(renderer, this.scene, { manual: true }); this.stage.set(stageOptions); this.things = []; this.folk = []; this.exposure = exposure; this.hour = null }
  async put(name, x, z, turn, born, height = 0, limit = 9000) { const a = new Actor(await m(name, limit), height, name); if (name === 'appletree') grounded(a.body); if (name === 'church') a.body.position.y -= 0.75; a.at(x, z, turn); this.scene.add(a.root); this.things.push({ a, born }); return a }
  async walk(name, height, path, clips, limit = 12000) { const a = new Actor(await m(name, limit), height); this.scene.add(a.root); this.folk.push({ a, path, clips }); return a }
  /** A soft light that comes from the camera, so that faces are never black. */
  face(cam, strength, color = 0xfff1df) { this.lamp ??= (() => { const l = new THREE.DirectionalLight(0xffffff, 0); this.scene.add(l, l.target); return l })(); const d = new THREE.Vector3(); cam.getWorldDirection(d); this.lamp.position.copy(cam.position).add(V(0, 1.2, 0)); this.lamp.target.position.copy(cam.position).addScaledVector(d, 5); this.lamp.color.set(color); this.lamp.intensity = strength }
  /** Trees from the tools of the repository and low hills around the place. */
  async horizon(n, near, far, free = () => true, hills = 0x5d8a3c) {
    const spots = []; for (let i = 0; spots.length < n && i < n * 6; i++) { const a = rnd(i * 1.9) * Math.PI * 2, r = lerp(near, far, Math.pow(rnd(i * 4.3), 0.8)), x = Math.cos(a) * r, z = Math.sin(a) * r; if (free(x, z)) spots.push([x, z, 0.75 + rnd(i * 7) * 0.7, rnd(i * 11) * 6.3]) }
    for (const [file, share] of [['tree', q => q % 3 !== 0], ['conifer', q => q % 3 === 0]]) { const mine = spots.filter((_, i) => share(i)), root = (await model(renderer, `./film/land/${file}.glb`)).root, o = new THREE.Object3D(), c = new THREE.Color(); root.updateMatrixWorld(true); root.traverse((g) => { if (!g.isMesh) return; const k = new THREE.InstancedMesh(g.geometry.clone().applyMatrix4(g.matrixWorld), g.material, mine.length); k.castShadow = k.receiveShadow = true; k.frustumCulled = false; mine.forEach(([x, z, s, y], i) => { o.position.set(x, -0.05, z); o.rotation.y = y; o.scale.setScalar(s); o.updateMatrix(); k.setMatrixAt(i, o.matrix); k.setColorAt(i, c.setHSL(0.18 + 0.1 * rnd(i), 0.3, 0.72 + 0.2 * rnd(i * 3))) }); this.scene.add(k) }) }
    if (hills) for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2 + rnd(i) * 0.4, r = 78 + rnd(i * 3) * 26, hill = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 12, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: hills, roughness: 1 })); hill.scale.set(34 + rnd(i * 5) * 22, 7 + rnd(i * 7) * 8, 24 + rnd(i * 9) * 14); hill.position.set(Math.cos(a) * r, -1, Math.sin(a) * r); this.scene.add(hill) }
  }
  /** Sets the hour; the light of the sky is renewed with every small change, because steps would be seen as flicker. */
  time(h) { this.stage.set({ time: h }); if (this.hour === null || Math.abs(h - this.hour) > 0.002) { this.hour = h; this.stage.relight() } renderer.toneMappingExposure *= this.exposure }
  update(t) {
    for (const { a, born } of this.things) { const k = (t - born) / 0.75; a.root.visible = k > 0; a.root.scale.setScalar(Math.max(0.001, spring(k))); a.root.position.y = -0.25 * a.height * (1 - out(k * 2.2)) }
    for (const { a, path, clips } of this.folk) { const p = path(t); a.root.visible = p !== null; if (!p) continue; const n = path(t + 0.06) ?? p; a.root.position.set(p[0], p[2] ?? 0, p[1]); const dx = n[0] - p[0], dz = n[1] - p[1]; if (p[3] !== undefined) a.root.rotation.y = p[3]; else if (Math.hypot(dx, dz) > 1e-4) a.root.rotation.y = Math.atan2(dx, dz); a.pose(clips, t) }
  }
}
/** A smooth way through points at a steady speed; at its end the actor turns to `turn`. */
function trail(from, speed, points, turn = null) { const c = new THREE.CatmullRomCurve3(points.map(([x, z]) => V(x, 0, z)), false, 'centripetal'), long = c.getLength(); const f = (t) => { if (t < from) return null; const u = clamp((t - from) * speed / long), p = c.getPointAt(u); return u >= 1 && turn !== null ? [p.x, p.z, 0, turn] : [p.x, p.z] }; f.end = from + long / speed; return f }
/** Several ways after each other. */
const chain = (...ways) => (t) => { let p = null; for (const f of ways) p = f(t) ?? p; return p }
/** Straight ways through points: [time, x, z]; the turns are rounded by looking a little ahead. */
const way = (...pts) => (t) => { if (t < pts[0][0]) return null; for (let i = 1; i < pts.length; i++) if (t < pts[i][0]) { const [a, x, z] = pts[i - 1], [b, u, v] = pts[i], k = (t - a) / (b - a); return [lerp(x, u, k), lerp(z, v, k)] } const [, x, z, turn = 0] = pts.at(-1); return [x, z, 0, turn] }

// ------------------------------------------------------------------ 7. a farm grows, a day passes, the hero runs home
async function shotFarm() {
  const w = new World({ time: 5.6, ground: 'grass', clouds: 0.5 }), cam = lens(38)
  await Promise.all([w.put('house1', -4.2, -4.6, 0.5, 0.9), w.put('silo', -8.8, -7, 0.3, 1.4, 7), w.put('house2', 6.6, -7.2, -0.45, 1.7), w.put('appletree', 2.6, -5.2, 0.2, 2.1, 4.6), w.put('well', 3.4, -0.9, -0.5, 2.4), w.put('market', 9.2, -2.2, -0.9, 2.8, 3.1), w.put('wheelbarrow', -1.1, -2.6, 0.9, 3, 1), w.put('plow', -7.4, -1.4, 0.6, 3.2, 1), w.put('barrel', -6.9, -2.9, 0, 3.4), w.put('barrel', -7.6, -3.2, 1, 3.5), w.put('appletree', -12, -3, 1.4, 2.3, 5), w.put('appletree', 12.6, -7.6, 2.2, 2.5, 5.2), w.put('appletree', 0.4, -12, 2.9, 2.2, 5.6), w.put('lantern', -1.75, -1.35, -0.6, 3.7, 2.7), w.put('lantern', 5.6, -2.7, 0.5, 3.8, 2.7), w.put('lantern', -8.4, 1.2, 0.9, 3.9, 2.7),
    w.horizon(170, 17, 52, (x, z) => z < 9 || Math.abs(x) > 24)])
  // the boy walks out, waves, runs after the hen with the fox behind him, and is home when the lights go on
  const loop = [[0.2, 2.4], [2.6, 3.7], [5.6, 3.9], [7.6, 5], [6.6, 6.6], [3.4, 6.7], [0.2, 5.6], [-2.4, 3.2], [-3, 0.6], [-2.9, -1.35]], run = trail(12.3, 4.1, loop, 0.35), boy = chain(trail(5.6, 1.35, [[-3, -1.4], [-2.2, 0.4], [-0.4, 1.7], [0.2, 2.4]], 0.1), run)
  const [hero] = await Promise.all([
    w.walk('@field', 1.35, boy, [['walk', 0, 1.15], ['wave', 9.4, 1, 0.3], ['run', 12.3, 1.05, 0.2], ['cheer', run.end, 1, 0.25]], 24000),
    w.walk('@chicken', 0.5, chain(way([5.1, 0.6, 0.6], [9, 1.7, 1.8], [12.1, 1.9, 3.2]), trail(12.05, 4.1, [[1.9, 3.2], ...loop.slice(2, 8), [-4.6, 1.6], [-6.6, 0.4]], 0.6)), [['peck', 0], ['run', 12.05, 1.5, 0.15], ['idle', 18.8]]), w.walk('Fox', 0.62, chain(way([5.6, -9, 4.4], [5.7, -9, 4.4, 1.2]), trail(12.7, 4.1, [[-9, 4.4], [-4, 3.6], ...loop.slice(1, 8), [-1.2, 0.2]], 0.5)), [['survey', 0], ['run', 12.7, 1.15], ['survey', 21]]),
    w.walk('@cow', 1.5, way([4.4, -10.5, -0.6], [22, -5.2, 2.4]), [['walk', 0, 0.8]]), w.walk('@cow', 1.4, way([4.8, -5.4, 2.6], [5, -5.4, 2.6, 0.9]), [['look', 0], ['dance', 9.5], ['look', 13]]), w.walk('@sheep', 0.95, way([5, 6.8, 0.9], [13, 11, 1.8], [22, 13.4, 0]), [['walk', 0]]), w.walk('@sheep', 0.85, way([5.2, 6.2, 1.9], [5.3, 6.2, 1.9, -0.5]), [['idle', 0], ['jump', 8.6], ['idle', 11.2]]),
    w.walk('@chicken', 0.46, way([5.4, 1.2, -0.6], [5.5, 1.2, -0.6, 0.6]), [['peck', 0]]), w.walk('@Duck', 0.4, way([5.6, 4.4, 1.2], [22, 1.6, 1.9]), [['walk', 0]]),
  ])
  const free = (x, z) => Math.hypot(x + 4.2, z + 4.6) > 2.7 && Math.hypot(x - 6.6, z + 7.2) > 3 && Math.hypot(x - 3.4, z + 0.9) > 1.1, grass = meadow(15000, 21, [0x5f8f36, 0x7aa945, 0x4f7f2f, 0x90b955], 0.2, free), flowers = meadow(700, 17, [0xf4d35e, 0xee6c8a, 0xffffff, 0x9d7bff], 0.3, free), motes = new Dust(240, 34, 0xffe9a8, [24, 3.4, 16], 0.08); w.scene.add(grass.mesh, flowers.mesh, motes.points)
  // lamps and windows glow after sunset
  const lamp = [[-3.2, 1.5, -2.3, 13], [7.2, 1.5, -4.9, 12], [-1.5, 2.2, -1.2, 11], [5.4, 2.2, -2.5, 11], [-8.2, 2.2, 1.4, 9]].map(([x, y, z, k]) => { const l = new THREE.PointLight(0xffa24a, 0, 10, 1.5); l.position.set(x, y, z); w.scene.add(l); return [l, k] })
  return { scene: w.scene, cam, update(t) {
    const hour = curve(t, [[0, 5.75], [4, 8.4, x => x], [11.5, 15.4, x => x], [16.6, 18.35, x => x], [21.2, 19.95, x => x]]); expose(1.05); w.time(hour); w.stage.drift(t * 14); w.update(t); grass.wind.value = flowers.wind.value = t; const dark = smooth((hour - 18.2) / 1.1); motes.update(t, clamp((hour - 16) / 2)); for (const [i, [l, k]] of lamp.entries()) l.intensity = dark * (k + 1.6 * Math.sin(t * 9 + i * 2))
    const h = hero.root.position, chase = smooth((t - 11.6) / 1.4), side = curve(t, [[11.6, [1, 0.35, 4.4]], [14, [-2.6, 0.5, 3.9]], [16.4, [3.3, 0.85, 3.7]], [18.9, [2.6, 0.55, 4.7]], [21.2, [3.7, 1.2, 6.2], smooth]]); w.stage.follow(V(lerp(0, h.x, chase * 0.7), 0, lerp(-2, h.z, chase * 0.7)))
    const crane = curve(t, [[0, [13, 0.8, 12.5]], [5, [7.5, 5.2, 12.8]], [8.8, [-0.8, 1.5, 7.4]], [13, [1.4, 1.6, 8]]]), aim = curve(t, [[0, [-1, 1.9, -4]], [5, [-0.5, 1.2, -3]], [8.8, [0, 0.95, 1.2]], [13, [1.5, 0.9, 1]]]), at = [h.x + side[0], side[1], h.z + side[2]]
    look(cam, crane.map((v, i) => lerp(v, at[i], chase)), aim.map((v, i) => lerp(v, [h.x - 0.15, lerp(0.8, 1.35, smooth((t - 18.4) / 2)), h.z][i], chase)), curve(t, [[0, 44], [5, 40], [9, 36], [14, 38], [21, 42]]), t, 1.2); w.face(cam, 0.5 + 0.55 * smooth((hour - 16.5) / 2))
  } }
}

// ------------------------------------------------------------------ 8. a village by night
async function shotNight() {
  const w = new World({ time: 23.2, ground: 'dark', clouds: 0.4 }, 1.25), cam = lens(36); w.scene.fog.near = 7; w.scene.fog.far = 46
  await Promise.all([w.put('church', -0.5, -12, 0.15, -2, 11), w.put('stonehouse', -9.5, -9, 0.7, -2, 6.2), w.put('shacky', 9.6, -9.5, -0.6, -2, 5.6), w.put('deadtree', -6, -3.8, 0.4, -2, 5.6), w.put('deadtree', 6.4, -4.6, 2.2, -2, 6.2), w.put('بوابة_حديدية', 0, -5.4, Math.PI / 2, -2, 3.1), w.put('lantern', -2.6, 1.1, 0.7, -2, 2.5), w.put('street_lamp_01', 4.5, -2.6, 0, -2, 3.6), ...[[-3.6, -1.4, 0.2], [-2.5, -2.6, -0.1], [3.3, -1.5, -0.25], [4.5, -2.7, 0.15], [-4.9, -0.2, 0.3], [5.4, -0.3, -0.3]].map(([x, z, r]) => w.put('شاهد_قبر', x, z, r, -2, 1.15, 5000)), w.put('watchtower', 13.5, -15, 0.3, -2, 8)])
  await Promise.all([w.walk('@zombie-heavy', 1.98, way([-3, 0.4, -7.6], [9, 0.1, 1.2]), [['walk', 0, 0.85]], 16000), w.walk('@zombie-thin', 1.75, way([-3, -3.4, -6.4], [9, -1.7, 1.6]), [['walk', 0.3, 0.95]], 14000), w.walk('@zombie-heavy', 1.85, way([-3, 4, -7.4], [9, 1.9, 0.8]), [['walk', 0.45, 0.92]], 16000), w.walk('@zombie-thin', 1.7, way([-3, 7, -5.6], [9, 3.8, 1.4]), [['walk', 1.1]], 9000)])
  const grass = meadow(9000, 15, [0x10191b, 0x182426, 0x0d1614], 0.3, (x, z) => Math.abs(x) > 0.9 || z < -5), mist = new Dust(70, 900, 0x41608f, [26, 1.6, 16], 0.05), moon = new THREE.SpotLight(0xa8c4ff, 220, 60, 0.7, 0.8, 1.4), torch = [[-2.3, 2, 1.3], [4.5, 3.1, -2.3], [0, 2.4, -6.4]].map(([x, y, z]) => { const l = new THREE.PointLight(0xff8a3a, 20, 11, 1.5); l.position.set(x, y, z); w.scene.add(l); return l }); moon.position.set(-8, 15, -16); moon.target.position.set(0, 0, 0); w.scene.add(grass.mesh, mist.points, moon, moon.target); w.stage.follow(V(0, 0, -1))
  return { scene: w.scene, cam, update(t) { expose(1.2); w.time(23.2); w.update(t); grass.wind.value = t; mist.update(t, 0.1); torch.forEach((l, i) => { l.intensity = 19 + 5 * Math.sin(t * 11 + i * 3) + 3 * Math.sin(t * 23 + i) }); look(cam, curve(t, [[0, [-3.6, 0.55, 5.6]], [8.4, [2.4, 1.0, 4.7], smooth]]), curve(t, [[0, [0, 1.8, -6]], [8.4, [0.3, 1.25, -2]]]), curve(t, [[0, 40], [8.4, 36]]), t, 1.4); w.face(cam, 0.85, 0x9fbcff) } }
}

// ------------------------------------------------------------------ 9. a temple in the jungle
async function shotTemple() {
  const w = new World({ time: 17.2, ground: 'grass', clouds: 0.5 }), cam = lens(38); await w.horizon(110, 19, 50, (x, z) => z < 6)
  await Promise.all([w.put('temple-gate', 0, -8.5, 0, -1, 8.6, 16000), w.put('temple-stairs', -7.6, -7.6, 0.9, -1, 4.6), w.put('waterfall', 8.4, -8.6, -0.5, -1, 6.4), w.put('jaguar-statue', -3.7, -2.7, 0.75, -1, 1.9), w.put('jaguar-statue', 3.9, -2.9, -0.75, -1, 1.9), w.put('golden-idol', 0.1, -4.9, 0, -1, 1.3), w.put('slide-doorway', 5.6, -5.6, -0.3, -1, 3.4), ...[[-10.5, -2.5, 6.5], [10.6, -2.2, 7], [-5, -13, 8], [5.6, -13.5, 8.4], [-12.6, -9.5, 7.6], [13.4, -8.6, 7.4]].map(([x, z, h], i) => w.put('jungle-tree', x, z, i * 1.3, -1, h)), w.put('ground-foliage', -5.9, -0.2, 0.4, -1, 1), w.put('ground-foliage', 6.6, 0.3, 1.2, -1, 1.1), w.put('fallen-log', -2.6, 0.9, 0.5, -1, 0.7)])
  await Promise.all([w.walk('@stone-golem-static', 2.9, way([-2, 0.4, -7], [5.6, 0.1, -1.6], [5.7, 0.1, -1.6, 0]), [['walk', 0, 0.8], ['attack', 5.7, 1, 0.3], ['idle', 7.2]], 18000), w.walk('@monkey', 1.05, way([-2, -6.8, 1.6], [3, -2.9, 2.3], [3.1, -2.9, 2.3, 0.6]), [['run', 0], ['dance', 3.1, 1, 0.3]]), w.walk('@الوصي_المدرع', 2.05, way([-2, 6.6, -1.2], [4, 3, 0.8], [4.1, 3, 0.8, -0.5]), [['walk', 0], ['idle', 4.1]])])
  const grass = meadow(13000, 17, [0x4f8238, 0x6b9c45, 0x3a6f33, 0x93b34d], 0.27, (x, z) => Math.abs(x) > 1.4 || z < -7), motes = new Dust(200, 40, 0xffe2a0, [18, 5, 14], 0.07); w.scene.add(grass.mesh, motes.points); w.stage.follow(V(0, 0, -3))
  return { scene: w.scene, cam, update(t) { expose(1.08); w.time(17.2); w.stage.drift(t * 8); w.update(t); grass.wind.value = t; motes.update(t, 0.8); look(cam, curve(t, [[0, [6.4, 2.8, 7.4]], [4.4, [0.4, 1.5, 6.4]], [8, [-3, 0.9, 4.4], smooth]]), curve(t, [[0, [0, 2.4, -5]], [4.4, [0, 1.7, -3]], [8, [0, 1.6, -1.6]]]), curve(t, [[0, 42], [8, 36]]), t, 1.2); w.face(cam, 1.15) } }
}

// ------------------------------------------------------------------ 10. everybody dances
async function shotCrowd() {
  const w = new World({ time: 17.9, ground: 'grass', clouds: 0.55 }), cam = lens(36), rows = [['@عدو_حارس_البلور', 2.05, 0, 0], ['@البطل', 1.8, -1.75, -0.3], ['@zombie-heavy', 1.95, 1.85, -0.35], ['@field', 1.35, -0.92, 1], ['@monkey', 1.05, 0.98, 1.05], ['@stone-golem-static', 2.8, 3.75, -1.35], ['@الوصي_المدرع', 2.1, -3.5, -0.95], ['@cow', 1.55, -2.65, 0.8], ['@sheep', 0.95, 2.55, 0.95], ['@chicken', 0.5, 0.2, 1.85], ['@Duck', 0.42, -0.75, 2.05], ['@ليون_raw', 1.78, -0.95, -1.55], ['@عدو_سفاح_الرمال', 1.9, 0.95, -1.6], ['@zombie-thin', 1.72, 4.7, 0.2], ['@مدرّب_الصدى', 1.8, -4.8, 0.1]]
  const cast = await Promise.all(rows.map(async ([n, h, x, z], i) => { const a = new Actor(await m(n, 12000), h); a.at(x, z, -x * 0.07); w.scene.add(a.root); return { a, i } })), grass = meadow(12000, 17, [0x6f9f3e, 0x86b54a, 0x5b8a35, 0x9cc65a], 0.17, (x, z) => Math.hypot(x, z * 1.3) > 5.2), motes = new Dust(260, 40, 0xffd890, [16, 6, 10], 0.16); w.scene.add(grass.mesh, motes.points); w.stage.follow(V(0, 0, 0)); await w.horizon(150, 17, 50, (x, z) => z < 2)
  const N = 520, paper = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.075, 0.05), new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.6 }), N), o = new THREE.Object3D(), c = new THREE.Color(); paper.frustumCulled = false; for (let i = 0; i < N; i++) paper.setColorAt(i, c.set([0xff5d73, 0xffc145, 0x4fc3ff, 0x8dff7a, 0xc48bff, 0xffffff][i % 6])); w.scene.add(paper)
  return { scene: w.scene, cam, update(t) {
    expose(1.05); w.time(17.9); w.stage.drift(t * 8); for (const { a, i } of cast) { const lead = a.has('dance', 'cheer', 'jump', 'run', 'walk', 'swim'), cheer = a.has('cheer', 'jump', 'dance') ?? lead; a.pose([[lead, -i * 0.17, 1], [cheer, 4.6 + (i % 4) * 0.12, 1, 0.3]], t) } grass.wind.value = t; motes.update(t, 0.8)
    for (let i = 0; i < N; i++) { const born = 1.1 + (i % 3) * 1.6 + rnd(i) * 0.7, k = t - born, side = i % 2 ? 1 : -1; if (k < 0) { o.scale.setScalar(0); } else { const up = 5.2 + rnd(i * 3) * 2.6, x = side * 6.2 - side * (1.6 + rnd(i * 5) * 4.4) * (1 - Math.exp(-k * 1.5)) * 1.7, y = 0.2 + up * (1 - Math.exp(-k * 1.7)) * 1.05 - k * k * 0.28 - k * 0.35; o.scale.setScalar(y > 0.02 ? 1 : 0); o.position.set(x + Math.sin(k * 3 + i) * 0.22, y, -2.4 + rnd(i * 7) * 5 + Math.cos(k * 2.3 + i) * 0.2); o.rotation.set(k * (3 + rnd(i) * 5) + i, k * (2 + rnd(i * 9) * 4), i) } o.updateMatrix(); paper.setMatrixAt(i, o.matrix) } paper.instanceMatrix.needsUpdate = true
    look(cam, curve(t, [[0, [-4.4, 0.75, 4.9]], [4, [2.4, 1.15, 6.3], smooth], [7.6, [0, 2.5, 9.8]]]), curve(t, [[0, [-0.4, 0.98, 0]], [7.6, [0, 1.45, -0.6]]]), curve(t, [[0, 38], [7.6, 34]]), t, 1); w.face(cam, 1.3)
  } }
}

// ------------------------------------------------------------------ 11. the sign
async function shotSign() {
  const st = new Studio(renderer, 0x05070f, 0x1a2f66), cam = lens(30), dust = new Dust(320, 22, 0x6f9bff, [9, 5, 6], 0.1), cube = new THREE.Group(), edges = [], P = [[0, 1, 0], [0.866, 0.5, 0], [0.866, -0.5, 0], [0, -1, 0], [-0.866, -0.5, 0], [-0.866, 0.5, 0], [0, 0, 0]].map(p => V(...p).multiplyScalar(0.44))
  for (const [a, b] of [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 0], [6, 3], [6, 5], [6, 1]]) { const d = P[b].clone().sub(P[a]), g = new THREE.CapsuleGeometry(0.026, d.length(), 6, 12), e = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false })), holder = new THREE.Group(); holder.position.copy(P[a]); holder.quaternion.setFromUnitVectors(V(0, 1, 0), d.clone().normalize()); e.position.y = d.length() / 2; holder.add(e); cube.add(holder); edges.push(holder) }
  const word = document.createElement('canvas'); word.width = 2048; word.height = 420; const c = word.getContext('2d'); c.textAlign = 'center'; c.fillStyle = '#fff'; c.font = '700 150px Inter, "Segoe UI", sans-serif'; c.fillText('DeepSeek Harness 3D', 1024, 170); c.font = '500 58px Inter, "Segoe UI", sans-serif'; c.fillStyle = '#9db9ff'; c.fillText('github.com/Fahadub/deepseek-harness-3DandMore', 1024, 300)
  const tex = new THREE.CanvasTexture(word); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8; const sign = new THREE.Mesh(new THREE.PlaneGeometry(3.1, 3.1 * 420 / 2048), new THREE.MeshBasicMaterial({ map: tex, transparent: true, toneMapped: false, depthWrite: false })); cube.position.set(0, 1.62, 0); sign.position.set(0, 0.72, 0.05); st.scene.add(cube, sign, dust.points); st.floor.position.y = -0.2
  return { scene: st.scene, cam, update(t) { edges.forEach((e, i) => { const k = out((t - 0.1 - i * 0.09) / 0.55); e.visible = k > 0.001; e.scale.set(1, Math.max(0.001, k), 1); e.children[0].material.color.setHSL(0.612 + 0.014 * Math.sin(t * 1.2 + i * 0.5), 0.95, 0.72) }); cube.rotation.y = lerp(-0.9, 0, out(t / 1.8)) + 0.12 * Math.sin(t * 0.9); cube.scale.setScalar(1 + 0.02 * Math.sin(t * 2.4)); sign.material.opacity = smooth((t - 1.1) / 0.8); sign.position.y = 0.72 - 0.12 * (1 - out((t - 1.1) / 0.9)); dust.update(t + 3, 0.9); st.u.s.value = t * 0.3; look(cam, [0, 1.25, lerp(4.4, 4.9, smooth(t / 6))], [0, 1.16, 0], 30, t, 0.5); expose(1) } }
}

// ------------------------------------------------------------------ the cut
const SHOTS = [[0, 7, shotChat], [7, 27.6, shotAwake], [27.6, 40.4, shotKinds], [40.4, 47.9, shotWall], [47.9, 55.6, shotLand], [55.6, 71.4, shotScreens], [71.4, 92.4, shotFarm], [92.4, 99.8, shotNight], [99.8, 106.9, shotTemple], [106.9, 114.4, shotCrowd], [114.4, 120, shotSign]].map(([from, to, make]) => ({ from, to, make, live: null }))
const FADE = 0.32
async function ready(s) { s.live ??= await s.make(); return s.live }
function paint(s, t, alpha) { s.live.update(t - s.from); renderer.render(s.live.scene, s.live.cam); ink.globalAlpha = alpha; ink.drawImage(renderer.domElement, 0, 0); ink.globalAlpha = 1 }
const shade = (() => { const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'), g = x.createRadialGradient(W / 2, H / 2, H * 0.3, W / 2, H / 2, W * 0.64); for (let i = 0; i <= 12; i++) g.addColorStop(i / 12, `rgba(0,0,0,${(0.4 * Math.pow(i / 12, 2.4)).toFixed(4)})`); x.fillStyle = g; x.fillRect(0, 0, W, H); return c })()
// a trace of noise keeps smooth skies free of steps after the video is compressed
const GRAIN = 512, grain = [0, 1, 2].map((n) => { const c = document.createElement('canvas'); c.width = c.height = GRAIN; const x = c.getContext('2d'), d = x.createImageData(GRAIN, GRAIN); for (let i = 0; i < d.data.length; i += 4) { const v = rnd(i * 0.37 + n * 91) + rnd(i * 0.71 + n * 13) - 1; d.data[i] = d.data[i + 1] = d.data[i + 2] = v > 0 ? 255 : 0; d.data[i + 3] = Math.abs(v) * 5 } x.putImageData(d, 0, 0); return c })
async function draw(t) {
  const now = SHOTS.findLast(s => t >= s.from) ?? SHOTS[0], next = SHOTS[SHOTS.indexOf(now) + 1]; await ready(now); if (next && t > next.from - FADE) await ready(next)
  for (const s of SHOTS) if (s.live && s !== now && s !== next && s.to < t - 1) { s.live = null }
  paint(now, t, 1); if (next && t > next.from - FADE) paint(next, t, smooth((t - next.from + FADE) / FADE))
  // light spreads softly around bright places
  blur.globalCompositeOperation = 'copy'; blur.filter = `brightness(.82) contrast(2.1) blur(${Math.max(2, W / 260)}px)`; blur.drawImage(canvas, 0, 0, soft.width, soft.height); blur.filter = 'none'; ink.globalCompositeOperation = 'screen'; ink.globalAlpha = 0.3; ink.drawImage(soft, 0, 0, W, H); ink.globalCompositeOperation = 'source-over'; ink.globalAlpha = 1; ink.drawImage(shade, 0, 0); { const n = Math.round(t * 60), tile = grain[n % 3], ox = Math.floor(rnd(n) * GRAIN), oy = Math.floor(rnd(n * 3) * GRAIN); for (let y = -oy; y < H; y += GRAIN) for (let x = -ox; x < W; x += GRAIN) ink.drawImage(tile, x, y) }
  const black = smooth((t - (DUR - 0.7)) / 0.65); if (black > 0) { ink.globalAlpha = black; ink.fillStyle = '#000'; ink.fillRect(0, 0, W, H); ink.globalAlpha = 1 }
}
window.film = { draw, DUR, SHOTS: SHOTS.map(s => [s.from, s.to]), jpeg: (quality = 0.93) => canvas.toDataURL('image/jpeg', quality).slice(23) }
window.__FILM_READY__ = true
