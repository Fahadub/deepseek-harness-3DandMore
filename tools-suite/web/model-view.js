/**
 * Opens a GLB and prepares it for viewing: decoders for compressed files, a studio light,
 * the size of the model as it is really drawn, and the speed at which its feet move.
 */
import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js'
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { playsOnce } from '/tools/web/clips.js'

const LIBS = '/tools/assets/three/examples/jsm/libs/'
let loader = null

/** Reads plain files and the three usual compressions: Draco, meshopt and KTX2 pictures. */
function gltfLoader(renderer) {
  if (loader === null) {
    loader = new GLTFLoader()
    loader.setDRACOLoader(new DRACOLoader().setDecoderPath(`${LIBS}draco/`))
    loader.setMeshoptDecoder(MeshoptDecoder)
  }
  if (renderer !== undefined && loader.ktx2Loader === null) loader.setKTX2Loader(new KTX2Loader().setTranscoderPath(`${LIBS}basis/`).detectSupport(renderer))
  return loader
}

/** The box around the model in the pose it has now, bones included. */
export function boundsOf(root) {
  // not updateWorldMatrix(): only this call also refreshes the bind matrices of skinned meshes
  root.updateMatrixWorld(true)
  root.traverse((o) => {
    if (o.isSkinnedMesh) { o.frustumCulled = false; o.skeleton.update(); o.computeBoundingBox(); o.computeBoundingSphere() }
  })
  return new THREE.Box3().setFromObject(root)
}

/**
 * The box around a model while a clip plays. Some files keep their skeleton at another size
 * or height than the pose they were made in, so the pose without a clip says nothing about
 * what will be seen. A clip that walks away from its start is measured where it begins.
 */
export function boundsMoving(root, clip, samples = 6) {
  const mixer = new THREE.AnimationMixer(root), boxes = []
  mixer.clipAction(clip).play()
  for (let i = 0; i < samples; i++) { mixer.setTime(clip.duration * i / samples); boxes.push(boundsOf(root)) }
  mixer.stopAllAction(); mixer.uncacheRoot(root)
  const wide = b => Math.max(b.max.x - b.min.x, b.max.z - b.min.z)
  const all = boxes.reduce((sum, b) => sum.union(b), boxes[0].clone())
  return wide(all) > 1.9 * Math.max(...boxes.map(wide)) ? boxes[0] : all
}

/** The clip that shows a model best: walking, else standing, else the first one. */
export function showpiece(clips, walkFirst = true) {
  const named = re => clips.find(c => re.test(c.name)), walk = /(^|[:|_\s])(walk|run)/i, idle = /(^|[:|_\s])(idle|swim|hover|spin)/i
  return (walkFirst ? named(walk) ?? named(idle) : named(idle) ?? named(walk)) ?? clips[0] ?? null
}

/**
 * Loads a model. The renderer is asked which compressed pictures the graphics card takes.
 * @returns {Promise<object>} root, clips [{name, clip, once, pace}], real size in metres and counts
 */
export async function loadModel(url, renderer, onProgress = () => {}) {
  const gltf = await gltfLoader(renderer).loadAsync(url, e => onProgress(e.lengthComputable && e.total > 0 ? e.loaded / e.total : null))
  const root = gltf.scene ?? gltf.scenes?.[0]
  if (!root) throw new Error('empty scene')
  const notes = gltf.parser.json.animations ?? []
  const clips = gltf.animations.map((clip, i) => ({ name: clip.name || `clip ${i + 1}`, clip, once: typeof notes[i]?.extras?.loop === 'boolean' ? !notes[i].extras.loop : playsOnce(clip.name), pace: Number(notes[i]?.extras?.speed) || 0 }))
  const count = { tris: 0, verts: 0, meshes: 0, bones: 0 }, materials = new Set(), textures = new Set()
  root.traverse((o) => {
    if (o.isBone) count.bones++
    if (!o.isMesh) return
    count.meshes++; o.castShadow = true; o.receiveShadow = true
    const g = o.geometry, n = g.attributes.position?.count ?? 0
    count.verts += n; count.tris += Math.round((g.index ? g.index.count : n) / 3)
    for (const m of [o.material].flat()) {
      materials.add(m)
      for (const v of Object.values(m)) if (v?.isTexture) textures.add(v)
    }
  })
  const first = showpiece(clips), box = first === null ? boundsOf(root) : boundsMoving(root, first.clip), size = box.getSize(new THREE.Vector3())
  return { gltf, root, clips, box, size, made: gltf.asset?.extras?.auto_animator ?? null, stats: { ...count, materials: materials.size, textures: textures.size } }
}

/** Frees everything a model holds on the graphics card. */
export function disposeModel(root) {
  root.traverse((o) => {
    o.geometry?.dispose()
    for (const m of [o.material].flat().filter(Boolean)) {
      for (const v of Object.values(m)) if (v?.isTexture) v.dispose()
      m.dispose()
    }
    o.skeleton?.dispose()
  })
}

/** Soft studio light from all sides plus a sun with shadows; returns the sun. */
export function lightStudio(renderer, scene, shadows = true) {
  renderer.outputColorSpace = THREE.SRGBColorSpace
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.05
  const pmrem = new THREE.PMREMGenerator(renderer)
  scene.environment = pmrem.fromScene(new RoomEnvironment(renderer), 0.04).texture
  pmrem.dispose()
  const sun = new THREE.DirectionalLight(0xfff3e2, 2.1); sun.position.set(2.6, 4.6, 3.2)
  const rim = new THREE.DirectionalLight(0x9bc0ff, 1.1); rim.position.set(-3.5, 2.6, -3.4)
  scene.add(sun, sun.target, rim)
  if (shadows) {
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap
    sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.02
    Object.assign(sun.shadow.camera, { left: -2.6, right: 2.6, top: 2.6, bottom: -2.6, near: 0.5, far: 14 }); sun.shadow.camera.updateProjectionMatrix()
  }
  return sun
}

const TRAVEL = { walk: 0.55, trot: 1.1, run: 1.9, gallop: 2.2, slither: 0.5, swim: 0.8, fly: 1.6, hop: 0.9 }

/**
 * How the ground has to pass under a moving model so that its feet do not slide: while a
 * foot is down it moves backwards at walking speed. A file made by Auto Animator says the
 * speed itself; models without feet get one that suits the clip.
 * @returns {THREE.Vector2} metres per second in x and z, in the units of the model
 */
export function groundSpeed(root, mixer, entry, height) {
  const word = Object.keys(TRAVEL).find(k => entry.name.toLowerCase().includes(k))
  if (word === undefined) return new THREE.Vector2()
  if (entry.pace > 0) return new THREE.Vector2(0, -entry.pace * root.getWorldScale(new THREE.Vector3()).z)
  const feet = []
  root.traverse((o) => { if (o.isBone && /foot|_c$|toe|paw|hoof|ankle/i.test(o.name) && !/shoulder/i.test(o.name)) feet.push(o) })
  const fallback = new THREE.Vector2(0, -TRAVEL[word] * height)
  if (feet.length === 0) return fallback
  const N = 24, step = entry.clip.duration / N, p = new THREE.Vector3(), track = feet.map(() => [])
  const probe = mixer.clipAction(entry.clip); mixer.stopAllAction(); probe.reset().play()
  for (let i = 0; i <= N; i++) {
    mixer.setTime(Math.min(i * step, entry.clip.duration - 1e-4)); root.updateWorldMatrix(true, true)
    feet.forEach((f, k) => track[k].push(f.getWorldPosition(p).clone()))
  }
  mixer.stopAllAction()
  let n = 0; const v = new THREE.Vector2()
  for (const t of track) {
    const low = Math.min(...t.map(q => q.y)), high = Math.max(...t.map(q => q.y))
    if (high - low < 0.01 * height) continue
    for (let i = 0; i < N; i++) {
      if (Math.max(t[i].y, t[i + 1].y) > low + 0.25 * (high - low)) continue
      v.x += (t[i + 1].x - t[i].x) / step; v.y += (t[i + 1].z - t[i].z) / step; n++
    }
  }
  if (n === 0) return fallback
  v.divideScalar(n)
  return v.length() < 0.1 * height || v.length() > 9 * height ? fallback : v
}

/** An endless floor of thin lines that fades out with distance; move `uniforms.uShift` to let it pass by. */
export function makeFloor(size = 9, cell = 0.25, fade = 3.4) {
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { uShift: { value: new THREE.Vector2() }, uLine: { value: new THREE.Color(0x7f8aa3) }, uAlpha: { value: 0.5 }, uCell: { value: cell }, uFade: { value: fade } },
    vertexShader: 'varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `
      varying vec2 vP; uniform vec2 uShift; uniform vec3 uLine; uniform float uAlpha, uCell, uFade;
      float grid(vec2 p, float cell, float w) { vec2 q = p / cell, d = abs(fract(q - .5) - .5) / max(fwidth(q), vec2(1e-5)); return 1. - min(min(d.x, d.y) / w, 1.); }
      void main() {
        vec2 p = vec2(vP.x, -vP.y) + uShift; float r = length(vP) / uFade;
        float a = max(grid(p, uCell, 1.) * .45, grid(p, uCell * 4., 1.4));
        gl_FragColor = vec4(uLine, a * uAlpha * pow(clamp(1. - r, 0., 1.), 1.5));
        if (gl_FragColor.a < .004) discard;
      }`,
  })
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(size, size), m)
  floor.rotation.x = -Math.PI / 2; floor.position.y = 0.0005
  return floor
}
