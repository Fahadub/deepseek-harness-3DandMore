/**
 * Shows scene.json and lets the player walk through it. Made by the JS Studio of
 * DeepSeek Harness 3D; every file of this folder may be changed freely.
 *
 * W A S D or arrows walk, Shift runs, Space jumps, E greets, F strikes, X dances; on a
 * touch screen the left half steers and the right half turns the camera.
 */
import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { clone } from 'three/addons/utils/SkeletonUtils.js'
import { lighten } from './lighten.js'
import { Actor, createPlayer, createWanderer } from './play.js'
import { createStage } from './stage.js'

const canvas = document.getElementById('c'), bar = document.querySelector('#wait b')
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true }), scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(50, 1, 0.05, 900)
renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
const resize = () => { renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix() }
addEventListener('resize', resize); resize()

const data = await (await fetch('./scene.json')).json(), stage = createStage(renderer, scene); stage.set(data.light)
const loader = new GLTFLoader().setDRACOLoader(new DRACOLoader().setDecoderPath('./libs/addons/libs/draco/')).setMeshoptDecoder(MeshoptDecoder)
const files = [...new Set(data.objects.map(o => o.file))], models = new Map(); let done = 0
await Promise.all(files.map(async (file) => { const gltf = await loader.loadAsync(`../${file.split('/').map(encodeURIComponent).join('/')}`); await lighten(gltf.scene); models.set(file, gltf); bar.style.width = `${++done / files.length * 100}%` }))

const things = data.objects.filter(o => !o.hidden).map((o) => {
  const gltf = models.get(o.file), root = clone(gltf.scene); root.name = o.label; root.position.fromArray(o.position); root.rotation.set(...o.rotation.map(THREE.MathUtils.degToRad)); root.scale.fromArray(o.scale)
  root.traverse((n) => { if (n.isMesh) { n.castShadow = true; n.receiveShadow = true; if (n.isSkinnedMesh) n.frustumCulled = false } }); scene.add(root)
  return { ...o, root, clips: gltf.animations, box: null }
})
for (const t of things) { t.root.updateMatrixWorld(true); t.root.traverse((n) => { if (n.isSkinnedMesh) { n.skeleton.update(); n.computeBoundingBox() } }); t.box = new THREE.Box3().setFromObject(t.root) }
const height = t => Math.max(0.05, t.box.max.y - t.box.min.y), moves = t => t.clips.some(c => /walk|run|trot|slither|swim|hover/i.test(c.name))
const hero = things.find(t => t.role === 'hero' && moves(t)) ?? things.find(moves), boxes = things.filter(t => t !== hero && t.role !== 'wander' && t.solid).map(t => t.box), live = []
if (hero) live.push(createPlayer({ camera, dom: canvas, root: hero.root, clips: hero.clips, height: height(hero), boxes }))
else { const all = things.reduce((b, t) => b.union(t.box), new THREE.Box3()), c = all.getCenter(new THREE.Vector3()), r = all.getSize(new THREE.Vector3()).length() * 0.9; let a = 0; live.push({ update(dt) { a += dt * 0.15; camera.position.set(c.x + Math.sin(a) * r, c.y + r * 0.4, c.z + Math.cos(a) * r); camera.lookAt(c) } }) }
for (const [i, t] of things.entries()) {
  if (t === hero || t.clips.length === 0) continue
  if (t.role === 'wander') live.push(createWanderer({ root: t.root, clips: t.clips, height: height(t), boxes, reach: Math.max(2.5, height(t) * 4), seed: i + 1 }))
  else if (t.clip) { const a = new Actor(t.root, t.clips); a.play(t.clip.split(/[:|/]/).pop().toLowerCase(), 0); live.push({ update: dt => a.mixer.update(dt) }) }
}
document.getElementById('wait').classList.add('off'); canvas.focus()

const clock = new THREE.Clock()
renderer.setAnimationLoop(() => { const dt = Math.min(0.05, clock.getDelta()); for (const l of live) l.update(dt); stage.drift(clock.elapsedTime); stage.follow(hero ? hero.root.position : new THREE.Vector3()); renderer.render(scene, camera) })
window.__SCENE_READY__ = { things: things.length, hero: hero?.label ?? null }
