/**
 * Makes heavy models light enough for a scene: generated models often have hundreds of
 * thousands of triangles for one barrel. The shape, the pictures and the skeleton stay;
 * only triangles that hardly change the outline are taken away. The file is not changed.
 */
import * as THREE from 'three'
import { MeshoptSimplifier } from 'three/addons/libs/meshopt_simplifier.module.js'

const count = g => (g.index ? g.index.count : g.attributes.position.count) / 3

/**
 * Reduces the triangles of a model when it has clearly more than allowed.
 * @param {THREE.Object3D} root the model
 * @param {number} limit triangles for the whole model
 * @returns {Promise<number>} triangles afterwards
 */
export async function lighten(root, limit = 45000) {
  const meshes = new Map()
  root.traverse((o) => { if (o.isMesh && !o.isInstancedMesh) meshes.set(o.geometry, o) })
  const total = [...meshes.keys()].reduce((s, g) => s + count(g), 0)
  if (total <= limit * 1.25) return Math.round(total)
  await MeshoptSimplifier.ready
  let left = 0
  for (const g of meshes.keys()) {
    const n = count(g), p = g.attributes.position
    if (n < 400 || g.morphAttributes.position?.length) { left += n; continue }
    const points = new Float32Array(p.count * 3), index = g.index ? Uint32Array.from(g.index.array) : Uint32Array.from({ length: p.count }, (_, i) => i)
    for (let i = 0; i < p.count; i++) { points[i * 3] = p.getX(i); points[i * 3 + 1] = p.getY(i); points[i * 3 + 2] = p.getZ(i) }
    const [out] = MeshoptSimplifier.simplify(index, points, 3, Math.max(300, Math.floor(n * limit / total)) * 3, 0.04)
    g.setIndex(new THREE.BufferAttribute(p.count > 65535 ? out : Uint16Array.from(out), 1)); left += out.length / 3
  }
  return Math.round(left)
}
