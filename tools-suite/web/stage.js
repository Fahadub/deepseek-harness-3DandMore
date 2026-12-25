/**
 * Sky, sun and ground for a time of day. The JS Studio and the pages it exports share this
 * file, so a scene looks the same in both.
 */
import * as THREE from 'three'

/** Colours through the day: hour, sky above, sky at the horizon, sun, light of the sky, strength of the sun. */
const DAY = [
  [0, 0x050a1c, 0x101a33, 0x8fb0ff, 0x24345e, 0.55], [5, 0x101c40, 0x3b3f66, 0x9db4ff, 0x33446e, 0.5], [6.5, 0x3d5f9e, 0xf2a874, 0xffb27a, 0x8f8aa0, 1.7], [9, 0x3f86d9, 0xc9e2f5, 0xfff0d6, 0xbcd4ee, 2.8],
  [13, 0x2f7bd8, 0xcfe6f7, 0xfffaf0, 0xc9def2, 3.2], [16.5, 0x4a83cc, 0xf3dcb4, 0xffe2b0, 0xbfc7d8, 2.8], [18.5, 0x3a4c88, 0xf58a52, 0xff9a5c, 0x92809a, 1.8], [20, 0x141c42, 0x5a3f63, 0xa9b6ff, 0x3a4672, 0.6], [24, 0x050a1c, 0x101a33, 0x8fb0ff, 0x24345e, 0.55],
]
/** Kinds of ground: two colours that are mixed in patches. */
export const GROUNDS = { grass: [0x5d8a3c, 0x7da650], sand: [0xc9a66b, 0xdcc08c], stone: [0x7c7f85, 0x94979c], snow: [0xdfe8f0, 0xf6fafd], dark: [0x23262e, 0x2c303a] }

const mix = (a, b, k) => new THREE.Color(a).lerp(new THREE.Color(b), k)

/**
 * Builds the surroundings of a scene.
 * @param {{ manual?: boolean }} [how] `manual`: the light of the sky is only renewed by relight(), for pictures made one by one
 * @returns {{ relight(): void, set(options: { time?: number, ground?: string, clouds?: number }): void, follow(point: THREE.Vector3): void, drift(seconds: number): void, sun: THREE.DirectionalLight, ground: THREE.Mesh, options: object }}
 */
export function createStage(renderer, scene, { manual = false } = {}) {
  const options = { time: 15, ground: 'grass', clouds: 0.45 }
  renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap
  const sky = new THREE.Mesh(new THREE.SphereGeometry(420, 40, 20), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, toneMapped: false,
    uniforms: { top: { value: new THREE.Color() }, low: { value: new THREE.Color() }, sun: { value: new THREE.Color() }, dir: { value: new THREE.Vector3() }, night: { value: 0 }, clouds: { value: 0.45 }, wind: { value: 0 } },
    vertexShader: 'varying vec3 v; void main(){ v = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec3 v; uniform vec3 top, low, sun, dir; uniform float night, clouds, wind;
      float hash(vec3 p){ p = fract(p * .3183 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
      float ch(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float cn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(ch(i), ch(i + vec2(1, 0)), f.x), mix(ch(i + vec2(0, 1)), ch(i + vec2(1, 1)), f.x), f.y); }
      float puffs(vec2 p){ float s = 0., a = .54; for (int i = 0; i < 5; i++) { s += a * cn(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 7.3; a *= .47; } return s; }
      void main(){ vec3 d = normalize(v); float h = max(d.y, 0.); vec3 c = mix(low, top, pow(h, .55)); float s = max(dot(d, dir), 0.);
        c += sun * (pow(s, 420.) * 1.6 + pow(s, 26.) * .22 + pow(s, 5.) * .07);
        vec3 far = d * 150., g = floor(far), spot = .28 + .44 * vec3(hash(g + 1.7), hash(g + 5.1), hash(g + 9.4)); float star = step(.972, hash(g)) * smoothstep(.2, .02, length(fract(far) - spot)) * smoothstep(.02, .3, d.y); c += vec3(.9, .94, 1.) * star * night * (.5 + 1.3 * hash(g + 3.));
        // Clouds lie on a flat layer far above; the side towards the sun is lighter.
        if (clouds > .01 && d.y > .01) {
          vec2 q = d.xz / (d.y + .2) * 1.5 + vec2(wind, wind * .35); float n = puffs(q), edge = 1. - clouds * .78, cover = smoothstep(edge - .16, edge + .2, n + .08) * smoothstep(.01, .2, d.y);
          float side = clamp(.55 + (n - puffs(q + dir.xz * .22)) * 2.6, 0., 1.); vec3 day = mix(mix(low, top, .35) * .8, vec3(.93, .95, 1.) * .55 + sun * .5, side); c = mix(c, mix(day, low * 1.5, night), cover * mix(.9, .55, night));
        }
        gl_FragColor = vec4(c, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }))
  sky.frustumCulled = false; sky.renderOrder = -10
  const ground = new THREE.Mesh(new THREE.CircleGeometry(400, 72), new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0 })), paint = { a: { value: new THREE.Color() }, b: { value: new THREE.Color() } }
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; ground.name = 'ground'
  ground.material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { groundA: paint.a, groundB: paint.b })
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vGround;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvGround = position.xy;')
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>
      varying vec2 vGround; uniform vec3 groundA, groundB;
      float gh(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float gn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(gh(i), gh(i + vec2(1, 0)), f.x), mix(gh(i + vec2(0, 1)), gh(i + vec2(1, 1)), f.x), f.y); }`)
      .replace('#include <color_fragment>', '#include <color_fragment>\nfloat gk = gn(vGround * .35) * .55 + gn(vGround * 1.7) * .3 + gn(vGround * 9.) * .15; diffuseColor.rgb = mix(groundA, groundB, gk);')
  }
  const sun = new THREE.DirectionalLight(0xffffff, 3), fill = new THREE.HemisphereLight(0xffffff, 0x3b3a30, 1.1)
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.03
  Object.assign(sun.shadow.camera, { left: -16, right: 16, top: 16, bottom: -16, near: 1, far: 90 }); sun.shadow.camera.updateProjectionMatrix()
  scene.add(sky, ground, sun, sun.target, fill); scene.fog = new THREE.Fog(0xffffff, 40, 230)
  // The sky also lights the things: a small copy of it is turned into an environment picture.
  const pmrem = new THREE.PMREMGenerator(renderer), skyOnly = new THREE.Scene(), floor = new THREE.Mesh(new THREE.CircleGeometry(300, 24), new THREE.MeshBasicMaterial())
  floor.rotation.x = -Math.PI / 2; floor.position.y = -6; skyOnly.add(new THREE.Mesh(sky.geometry, sky.material), floor); let lit = null, due = 0
  function relight() { due = 0; const next = pmrem.fromScene(skyOnly, 0.02, 1, 900); lit?.dispose(); lit = next; scene.environment = next.texture }
  const dir = new THREE.Vector3(), at = new THREE.Vector3()

  function set(change = {}) {
    Object.assign(options, change); const t = THREE.MathUtils.clamp(Number(options.time) || 0, 0, 24), i = Math.max(1, DAY.findIndex(d => d[0] >= t)), a = DAY[i - 1], b = DAY[i], k = (t - a[0]) / Math.max(1e-6, b[0] - a[0])
    const top = mix(a[1], b[1], k), low = mix(a[2], b[2], k), light = mix(a[3], b[3], k), day = t > 5.8 && t < 19.3
    // By night the moon takes the place of the sun.
    const turn = day ? (t - 5.8) / 13.5 : ((t + 24 - 19.3) % 24) / 10.5, angle = Math.PI * turn
    dir.set(Math.cos(angle), Math.max(0.12, Math.sin(angle) * (day ? 1 : 0.75)), 0.42).normalize()
    const u = sky.material.uniforms; u.top.value.copy(top); u.low.value.copy(low); u.sun.value.copy(light); u.dir.value.copy(dir); u.night.value = day ? 0 : 1; u.clouds.value = THREE.MathUtils.clamp(Number(options.clouds) || 0, 0, 1)
    sun.color.copy(light); sun.intensity = a[5] + (b[5] - a[5]) * k; fill.color.copy(mix(a[4], b[4], k)); fill.intensity = day ? 0.55 : 0.5; scene.fog.color.copy(low); renderer.toneMappingExposure = day ? 1 : 1.25
    const [ga, gb] = GROUNDS[options.ground] ?? GROUNDS.grass; paint.a.value.set(ga); paint.b.value.set(gb); floor.material.color.set(ga).multiplyScalar(day ? 0.55 : 0.2); follow(at)
    if (lit === null) relight(); else if (!manual && due === 0) due = requestAnimationFrame(relight)
  }
  /** Keeps the shadows around the place that is looked at. */
  function follow(point) { at.copy(point); sun.target.position.copy(at); sun.position.copy(at).addScaledVector(dir, 42); sky.position.set(at.x, 0, at.z) }
  /** Moves the clouds to where the wind has taken them after so many seconds. */
  function drift(seconds) { sky.material.uniforms.wind.value = seconds * 0.006 }
  set()
  return { set, follow, drift, relight, sun, ground, options }
}
