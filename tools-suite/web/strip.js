/**
 * Draws the small moving picture of a model: eight views side by side in one transparent
 * WebP. A model with clips is shown moving, a still one from all sides.
 */
import * as THREE from 'three'
import { disposeModel, lightStudio, loadModel, showpiece } from '/tools/web/model-view.js'

export const FRAMES = 8
const SIZE = 176
let studio = null

function getStudio() {
  if (studio === null) {
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true })
    renderer.setPixelRatio(1); renderer.setSize(SIZE, SIZE, false)
    const scene = new THREE.Scene(); lightStudio(renderer, scene, false)
    studio = { renderer, scene, camera: new THREE.PerspectiveCamera(30, 1, 0.02, 60) }
  }
  return studio
}

/** Draws one strip and returns it as a WebP blob. */
export async function drawStrip(url) {
  const { renderer, scene, camera } = getStudio()
  const { root, clips, box, size } = await loadModel(url, renderer)
  const holder = new THREE.Group(), k = 2 / Math.max(size.x, size.y, size.z, 1e-6)
  holder.scale.setScalar(k); holder.position.set(-(box.min.x + box.max.x) / 2 * k, -(box.min.y + box.max.y) / 2 * k, -(box.min.z + box.max.z) / 2 * k); holder.add(root)
  const turn = new THREE.Group(); turn.add(holder); scene.add(turn)
  const strip = document.createElement('canvas'); strip.width = SIZE * FRAMES; strip.height = SIZE
  const ink = strip.getContext('2d')
  const clip = showpiece(clips)?.clip
  const mixer = clip ? new THREE.AnimationMixer(root) : null; mixer?.clipAction(clip).play()
  const flat = Math.hypot(size.x, size.z) * k, reach = Math.max(size.y * k * 1.06, flat * 0.98) / 2 / Math.tan(THREE.MathUtils.degToRad(15)) + 0.25
  camera.position.set(Math.sin(0.62) * 0.95, 0.34, Math.cos(0.62) * 0.95).normalize().multiplyScalar(reach); camera.lookAt(0, 0, 0)
  try {
    for (let i = 0; i < FRAMES; i++) {
      if (mixer) mixer.setTime(clip.duration * i / FRAMES); else turn.rotation.y = -Math.PI * 2 * i / FRAMES
      renderer.render(scene, camera); ink.drawImage(renderer.domElement, i * SIZE, 0)
    }
  } finally {
    scene.remove(turn); mixer?.stopAllAction(); disposeModel(root)
  }
  return await new Promise((resolve, reject) => strip.toBlob(b => b ? resolve(b) : reject(new Error('no picture')), 'image/webp', 0.72))
}
