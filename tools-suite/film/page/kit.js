/** Tools of the film: time curves, actors, the reveal from clay to colour, bones, screens, worlds. Everything is a function of time, so any frame can be drawn alone. */
import * as THREE from 'three'
import { clone as cloneRigged } from 'three/addons/utils/SkeletonUtils.js'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { lighten } from '/tools/web/lighten.js'
import { boundsOf, loadModel } from '/tools/web/model-view.js'
import { scaleToReal } from '/tools/web/sizes.js'

export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lerp = (a, b, k) => a + (b - a) * k, smooth = (x) => { x = clamp(x); return x * x * (3 - 2 * x) }
export const inOut = (x) => { x = clamp(x); return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2 }, out = x => 1 - Math.pow(1 - clamp(x), 3)
export const spring = (x) => { x = clamp(x); return x === 0 ? 0 : x === 1 ? 1 : Math.pow(2, -9 * x) * Math.sin((x * 9 - 0.75) * (2 * Math.PI) / 3.2) + 1 }
/** Value of a curve given by [time, value, ease?] points; values are numbers or arrays. */
export function curve(t, points) {
  if (t <= points[0][0]) return points[0][1]
  for (let i = 1; i < points.length; i++) if (t < points[i][0]) { const [t0, a] = points[i - 1], [t1, b, ease = inOut] = points[i], k = ease((t - t0) / (t1 - t0)); return Array.isArray(a) ? a.map((v, j) => lerp(v, b[j], k)) : lerp(a, b, k) }
  return points.at(-1)[1]
}
export const rnd = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x) }
export const hand = (t, k = 1) => new THREE.Vector3(Math.sin(t * 0.9) * 0.6 + Math.sin(t * 2.3 + 1) * 0.25, Math.sin(t * 1.1 + 2) * 0.5 + Math.sin(t * 2.7) * 0.2, Math.sin(t * 0.7 + 4) * 0.4).multiplyScalar(0.02 * k)

export const WS = location.pathname.split('/')[3], own = name => `/tools/site/${WS}/assets/3d/animated/${encodeURIComponent(name)}.glb`
let gallery = null
async function library(name) { gallery ??= fetch('/tools/api/assets/gallery').then(r => r.json()); const g = (await gallery).glbs.find(x => x.name.normalize('NFC') === `${name}.glb`.normalize('NFC')); if (!g) throw new Error(`no model ${name}`); return g }
export const allModels = async () => { await library('Fox'); return (await gallery).glbs }
const cache = new Map()
/** A model by name: `@name` was made by Auto Animator in this project, others come from the library. */
export function model(renderer, name, limit = 14000) {
  const key = `${name}|${limit}`
  if (!cache.has(key)) cache.set(key, (async () => { const mine = name[0] === '@', g = mine || name[0] === '.' ? null : await library(name), m = await loadModel(name[0] === '.' ? name.replace('./film/', './') : mine ? own(name.slice(1)) : `/tools/api/assets/file?abs=${encodeURIComponent(g.abs)}`, renderer); await lighten(m.root, limit); m.group = g?.group; return m })())
  return cache.get(key)
}

/** A copy of a model that stands on the ground, has a height in metres and plays clips at any time. */
export class Actor {
  constructor(m, height, name = '') {
    this.root = new THREE.Group(); this.body = cloneRigged(m.root); this.root.add(this.body); this.model = m
    this.body.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false } })
    const k = height ? height / m.size.y : scaleToReal(name, m.group, m.size), b = m.box; this.height = m.size.y * k; this.size = m.size.clone().multiplyScalar(k)
    this.body.scale.multiplyScalar(k); this.body.position.set(-(b.min.x + b.max.x) / 2 * k, -b.min.y * k, -(b.min.z + b.max.z) / 2 * k)
    if (m.clips.length) { this.mixer = new THREE.AnimationMixer(this.body); this.actions = new Map(m.clips.map((c) => { const a = this.mixer.clipAction(c.clip); a.play(); a.enabled = false; a.once = c.once; return [c.name.split(/[:|/]/).pop().toLowerCase(), a] })) }
  }
  has(...names) { return names.find(n => this.actions?.has(n)) }
  /** track: [clip, from, speed, fade, offset]; the clip before fades out while the next fades in. */
  pose(track, t) {
    if (!this.mixer) return this
    let i = track.length - 1; while (i > 0 && t < track[i][1]) i--
    const cur = track[i], prev = track[i - 1], fade = cur[3] ?? 0.3, k = prev && prev[0] !== cur[0] ? smooth((t - cur[1]) / fade) : 1
    for (const a of this.actions.values()) a.enabled = false
    const set = ([name, from, speed = 1, , off = 0], w) => { const a = this.actions.get(name) ?? this.actions.values().next().value; if (w <= 0.001) return; const d = a.getClip().duration, x = Math.max(0, (t - from) * speed + off); a.enabled = true; a.setEffectiveWeight(w); a.setEffectiveTimeScale(1); a.time = a.once ? Math.min(x, d - 1e-3) : x % d }
    if (prev && k < 1) set(prev, 1 - k); set(cur, k); this.mixer.update(0); return this
  }
  at(x, z, turn = null, y = 0) { this.root.position.set(x, y, z); if (turn !== null) this.root.rotation.y = turn; return this }
}

/** Removes loose pieces that hang in the air in the lower half of a model; the largest piece and everything up in the crown stay. */
export function grounded(root) {
  root.traverse((o) => {
    if (!o.isMesh || !o.geometry.index) return; const g = o.geometry, p = g.attributes.position, index = g.index.array, at = new Map(), up = new Int32Array(p.count), find = (i) => { while (up[i] !== i) { up[i] = up[up[i]]; i = up[i] } return i }, q = new THREE.Vector3()
    for (let i = 0; i < p.count; i++) { q.fromBufferAttribute(p, i); const key = `${q.x.toFixed(3)},${q.y.toFixed(3)},${q.z.toFixed(3)}`; if (!at.has(key)) at.set(key, i); up[i] = at.get(key) }
    for (let i = 0; i < index.length; i += 3) { const a = find(index[i]); up[find(index[i + 1])] = a; up[find(index[i + 2])] = a }
    const boxes = new Map(); for (let i = 0; i < index.length; i++) { const k = find(index[i]), b = boxes.get(k) ?? new THREE.Box3(); b.expandByPoint(q.fromBufferAttribute(p, index[i])); boxes.set(k, b) }
    const size = b => { b.getSize(q); return q.length() }, [main, box] = [...boxes].sort((a, b) => size(b[1]) - size(a[1]))[0], half = (box.min.y + box.max.y) / 2, keep = new Set([...boxes].filter(([k, b]) => k === main || (b.min.y + b.max.y) / 2 > half).map(([k]) => k))
    o.geometry = g.clone(); o.geometry.setIndex([...index].filter((_, i) => keep.has(find(index[i - i % 3])))); console.info('pieces', boxes.size, 'kept', keep.size)
  })
}

/** Clay above a rising ring, the real colours below it. */
export function reveal(actor, glow = 0x5aa0ff) {
  const u = { rY: { value: -1 }, rOn: { value: 1 }, rGlow: { value: new THREE.Color(glow) } }
  actor.body.traverse((o) => {
    if (!o.isMesh) return
    const patch = (m) => {
      const c = m.clone(); c.onBeforeCompile = (s) => {
        Object.assign(s.uniforms, u)
        s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRw;').replace('#include <project_vertex>', '#include <project_vertex>\nvRw = (modelMatrix * vec4(transformed, 1.)).xyz;')
        s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vRw; uniform float rY, rOn; uniform vec3 rGlow;')
          .replace('#include <color_fragment>', '#include <color_fragment>\nfloat rk = smoothstep(rY - .012, rY + .012, vRw.y) * rOn; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.33 + .22 * dot(diffuseColor.rgb, vec3(.3, .59, .11))), rk);')
          .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, .82, rk);').replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = mix(metalnessFactor, 0., rk);')
          .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nfloat rb = (vRw.y - rY) / .03; totalEmissiveRadiance = mix(totalEmissiveRadiance, vec3(0.), rk) + rGlow * (exp(-rb * rb) * 3.2 + exp(-abs(rb) * .35) * .22) * rOn;')
      }; c.customProgramCacheKey = () => 'reveal'; return c
    }
    o.material = Array.isArray(o.material) ? o.material.map(patch) : patch(o.material)
  })
  return u
}

/** The skeleton as glowing bones that shine through the body. */
export class Bones {
  constructor(actor, color = 0x3f8cff) {
    this.pairs = []; this.group = new THREE.Group(); const list = []
    actor.body.traverse((o) => { if (o.isBone) for (const c of o.children) if (c.isBone) list.push([o, c]) })
    const g = new THREE.OctahedronGeometry(1); g.scale(1, 0.5, 1); g.translate(0, 0.5, 0); this.material = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0, depthTest: false, blending: THREE.AdditiveBlending, toneMapped: false })
    const ball = new THREE.SphereGeometry(1, 10, 8)
    for (const [a, b] of list) { const m = new THREE.Mesh(g, this.material), s = new THREE.Mesh(ball, this.material); m.renderOrder = s.renderOrder = 20; this.group.add(m, s); this.pairs.push([a, b, m, s]) }
    this.r = actor.height
  }
  update(opacity) {
    this.group.visible = opacity > 0.004; if (!this.group.visible) return; this.material.opacity = opacity; const p = new THREE.Vector3(), q = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0)
    for (const [a, b, m, s] of this.pairs) { a.getWorldPosition(p); b.getWorldPosition(q); const d = q.clone().sub(p), l = d.length(); m.visible = l > 1e-4; m.position.copy(p); if (l > 1e-4) m.quaternion.setFromUnitVectors(up, d.divideScalar(l)); const w = Math.min(l * 0.11, this.r * 0.013); m.scale.set(w, Math.max(l, 1e-4), w); s.position.copy(p); s.scale.setScalar(this.r * 0.0105) }
  }
}

/** A studio with a coloured backdrop, soft light and a floor of light lines. */
export class Studio {
  constructor(renderer, a = 0x0b0f1c, b = 0x24407c) {
    this.scene = new THREE.Scene(); this.u = { a: { value: new THREE.Color(a) }, b: { value: new THREE.Color(b) }, s: { value: 0 } }
    const sky = new THREE.Mesh(new THREE.SphereGeometry(60, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, toneMapped: false, uniforms: this.u, vertexShader: 'varying vec3 v; void main(){ v = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying vec3 v; uniform vec3 a, b; uniform float s; void main(){ vec3 d = normalize(v); float g = exp(-pow((d.y - .1) / .34, 2.)); float w = .5 + .5 * sin(atan(d.x, d.z) * 2. + s); vec3 c = mix(a, b, g * (.45 + .55 * w)); float n = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453); gl_FragColor = vec4(c, 1.);\n#include <colorspace_fragment>\n gl_FragColor.rgb += (n - .5) / 170.; }' }))
    this.floor = new THREE.Mesh(new THREE.CircleGeometry(26, 64), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, toneMapped: false, uniforms: { shift: { value: new THREE.Vector2() }, line: { value: new THREE.Color(0x7fa8ff) }, k: { value: 0.5 } }, vertexShader: 'varying vec2 p; void main(){ p = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying vec2 p; uniform vec2 shift; uniform vec3 line; uniform float k; float grid(vec2 q, float w){ vec2 d = abs(fract(q - .5) - .5) / max(fwidth(q), vec2(1e-5)); return 1. - min(min(d.x, d.y) / w, 1.); } void main(){ vec2 q = vec2(p.x, -p.y) + shift; float r = length(p) / 13.; float a = max(grid(q * 2., 1.3) * .35, grid(q * .5, 2.)) * k * pow(clamp(1. - r, 0., 1.), 1.6); gl_FragColor = vec4(line, a); }' }))
    this.floor.rotation.x = -Math.PI / 2; this.floor.position.y = 0.004
    const base = new THREE.Mesh(new THREE.CircleGeometry(30, 48), new THREE.ShadowMaterial({ opacity: 0.55 })); base.rotation.x = -Math.PI / 2; base.receiveShadow = true
    const pm = new THREE.PMREMGenerator(renderer); this.scene.environment = pm.fromScene(new RoomEnvironment(renderer), 0.04).texture; pm.dispose()
    this.key = new THREE.DirectionalLight(0xfff0dc, 2.4); this.key.position.set(3.5, 6, 4.5); this.key.castShadow = true; this.key.shadow.mapSize.set(2048, 2048); this.key.shadow.bias = -0.0004; this.key.shadow.normalBias = 0.02; Object.assign(this.key.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6, near: 0.5, far: 22 })
    this.rim = new THREE.DirectionalLight(0x6fa0ff, 3); this.rim.position.set(-4, 3, -5); this.side = new THREE.DirectionalLight(0xb48cff, 1.5); this.side.position.set(5, 2, -3); this.scene.add(sky, base, this.floor, this.key, this.rim, this.side)
  }
  /** A soft light far behind the actor. */
  glow(color, strength) { const m = new THREE.Mesh(new THREE.PlaneGeometry(26, 17), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, uniforms: { c: { value: new THREE.Color(color) }, o: { value: strength } }, vertexShader: 'varying vec2 v; void main(){ v = uv - .5; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying vec2 v; uniform vec3 c; uniform float o; void main(){ float d = length(v) * 2., n = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453); gl_FragColor = vec4(c, o * pow(max(0., 1. - d), 2.2) + (n - .5) / 220.); }' })); m.renderOrder = -5; m.onBeforeRender = (r, s, cam) => { const d = new THREE.Vector3(); cam.getWorldDirection(d); d.y = 0; d.normalize(); m.position.set(d.x * 11, 1.3, d.z * 11); m.rotation.y = Math.atan2(-d.x, -d.z); m.updateMatrixWorld() }; m.frustumCulled = false; this.scene.add(m); return m }
  colors(a, b) { this.u.a.value.set(a); this.u.b.value.set(b) }
}

/** Points that drift upwards; their places depend only on the time. */
export class Dust {
  constructor(n, size, color, spread = [4, 4, 4], speed = 0.3) {
    this.n = n; this.spread = spread; this.speed = speed; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('k', new THREE.BufferAttribute(new Float32Array(n), 1))
    this.points = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, uniforms: { c: { value: new THREE.Color(color) }, s: { value: size }, o: { value: 1 } }, vertexShader: 'attribute float k; varying float a; uniform float s; void main(){ a = k; vec4 m = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * m; gl_PointSize = s / -m.z; }', fragmentShader: 'varying float a; uniform vec3 c; uniform float o; void main(){ float d = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(c, a * o * pow(max(0., 1. - d), 2.)); }' })); this.points.frustumCulled = false
  }
  update(t, opacity = 1) { const p = this.points.geometry.attributes.position, k = this.points.geometry.attributes.k; for (let i = 0; i < this.n; i++) { const life = (rnd(i * 3.1) + (t + 40) * this.speed * (0.5 + rnd(i * 7.7))) % 1; p.setXYZ(i, (rnd(i) - 0.5) * this.spread[0] + Math.sin(t * 0.6 + i) * 0.1, life * this.spread[1], (rnd(i * 5.3) - 0.5) * this.spread[2] + Math.cos(t * 0.5 + i * 2) * 0.1); k.setX(i, Math.sin(life * Math.PI) * (0.35 + 0.65 * rnd(i * 9.1))) } p.needsUpdate = k.needsUpdate = true; this.points.material.uniforms.o.value = opacity }
}

/** A ring of light around an actor. */
export function ring(color = 0x7fb4ff) {
  const g = new THREE.Group(), m = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, side: THREE.DoubleSide })
  const a = new THREE.Mesh(new THREE.TorusGeometry(1, 0.007, 8, 120), m), b = new THREE.Mesh(new THREE.RingGeometry(0.55, 1, 96), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, toneMapped: false, uniforms: { c: { value: new THREE.Color(color) }, o: { value: 0.5 } }, vertexShader: 'varying float r; void main(){ r = length(position.xy); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying float r; uniform vec3 c; uniform float o; void main(){ gl_FragColor = vec4(c, o * pow(smoothstep(.55, 1., r), 3.)); }' }))
  a.rotation.x = b.rotation.x = Math.PI / 2; g.add(a, b); g.fade = (o) => { m.opacity = o; b.material.uniforms.o.value = o * 0.5; g.visible = o > 0.004 }; return g
}

const loadImage = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error(src)); i.src = src })
/** A picture sequence of the real application on a screen with round corners. */
export class Screen {
  constructor(width, aspect = 16 / 9) {
    this.tex = new THREE.Texture(); this.tex.colorSpace = THREE.SRGBColorSpace; this.tex.generateMipmaps = true; this.tex.minFilter = THREE.LinearMipmapLinearFilter; this.tex.anisotropy = 8; const h = width / aspect
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, h), new THREE.ShaderMaterial({ transparent: true, toneMapped: false, uniforms: { map: { value: this.tex }, ratio: { value: aspect }, light: { value: 1 }, o: { value: 1 }, zoom: { value: new THREE.Vector4(0, 0, 1, 1) } }, vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying vec2 v; uniform sampler2D map; uniform float ratio, light, o; uniform vec4 zoom; void main(){ vec2 p = (v - .5) * vec2(ratio, 1.); vec2 q = abs(p) - vec2(ratio * .5, .5) + .032; float d = length(max(q, 0.)) + min(max(q.x, q.y), 0.) - .032; float a = 1. - smoothstep(-.002, .001, d); vec4 c = texture2D(map, zoom.xy + v * zoom.zw); float edge = smoothstep(-.007, -.001, d); gl_FragColor = vec4(mix(c.rgb * light, vec3(.45, .6, 1.), edge * .5), a * o); #include <colorspace_fragment>\n }'.replace('#include', '\n#include') }))
    this.glow = new THREE.Mesh(new THREE.PlaneGeometry(width * 1.5, h * 1.7), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, uniforms: { c: { value: new THREE.Color(0x3f6fe0) }, o: { value: 0.5 } }, vertexShader: 'varying vec2 v; void main(){ v = uv - .5; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying vec2 v; uniform vec3 c; uniform float o; void main(){ gl_FragColor = vec4(c, o * pow(max(0., 1. - length(v) * 2.), 2.)); }' })); this.glow.position.z = -0.05; this.group = new THREE.Group(); this.group.add(this.glow, this.mesh); this.frames = []; this.shown = -1
  }
  async load(name) { const info = await (await fetch(`./ui/${name}/info.json`)).json(); this.info = info; this.frames = await Promise.all(Array.from({ length: info.count }, (_, i) => loadImage(`./ui/${name}/${String(i).padStart(4, '0')}.jpg`))); return this }
  show(i) { i = clamp(Math.floor(i), 0, this.frames.length - 1); if (i !== this.shown) { this.shown = i; this.tex.image = this.frames[i]; this.tex.needsUpdate = true } return this }
}
export { THREE, boundsOf }
