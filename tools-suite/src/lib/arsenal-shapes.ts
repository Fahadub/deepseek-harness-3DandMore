/**
 * Coloured shapes for the world tools: trees, layered rock and buildings.
 *
 * Every triangle has its own corners, normal and colour, so one GLB with one material carries
 * bark, leaves, glass and roof. The same seed always gives the same shape.
 */
import type { MeshGeometryData } from './arsenal-types.ts'

type Vec3 = [number, number, number]
type Random = () => number

const add = (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]]
const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
const times = (a: Vec3, k: number): Vec3 => [a[0] * k, a[1] * k, a[2] * k]
const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const unit = (a: Vec3): Vec3 => times(a, 1 / (Math.hypot(...a) || 1))
const mix = (a: Vec3, b: Vec3, k: number): Vec3 => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]
const shade = (a: Vec3, k: number): Vec3 => [Math.min(1, a[0] * k), Math.min(1, a[1] * k), Math.min(1, a[2] * k)]

/** Corners and triangles of a ball, divided `detail` times. */
function ball(detail: number): { corners: Vec3[]; triangles: number[] } {
  const t = (1 + Math.sqrt(5)) / 2
  const corners = ([[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]] as Vec3[]).map(unit)
  let triangles = [0, 11, 5, 0, 5, 1, 0, 1, 7, 0, 7, 10, 0, 10, 11, 1, 5, 9, 5, 11, 4, 11, 10, 2, 10, 7, 6, 7, 1, 8, 3, 9, 4, 3, 4, 2, 3, 2, 6, 3, 6, 8, 3, 8, 9, 4, 9, 5, 2, 4, 11, 6, 2, 10, 8, 6, 7, 9, 8, 1]
  for (let d = 0; d < detail; d++) {
    const half = new Map<string, number>(), next: number[] = []
    const middle = (a: number, b: number): number => {
      const key = a < b ? `${a}.${b}` : `${b}.${a}`, known = half.get(key)
      if (known !== undefined) return known
      corners.push(unit(add(corners[a], corners[b]))); half.set(key, corners.length - 1)
      return corners.length - 1
    }
    for (let i = 0; i < triangles.length; i += 3) {
      const [a, b, c] = [triangles[i], triangles[i + 1], triangles[i + 2]], ab = middle(a, b), bc = middle(b, c), ca = middle(c, a)
      next.push(a, ab, ca, b, bc, ab, c, ca, bc, ab, bc, ca)
    }
    triangles = next
  }
  return { corners, triangles }
}

/** Collects coloured triangles; colours are written as they look on a screen (0 to 1). */
class Shape {
  readonly positions: number[] = []
  readonly normals: number[] = []
  readonly colors: number[] = []

  triangle(a: Vec3, b: Vec3, c: Vec3, color: Vec3): void {
    const n = cross(sub(b, a), sub(c, a))
    if (Math.hypot(...n) < 1e-12) return
    const normal = unit(n)
    for (const p of [a, b, c]) { this.positions.push(...p); this.normals.push(...normal); this.colors.push(...color) }
  }

  quad(a: Vec3, b: Vec3, c: Vec3, d: Vec3, color: Vec3): void { this.triangle(a, b, c, color); this.triangle(a, c, d, color) }

  /** A box; `turn` is an angle around the vertical axis through the middle of the whole shape. */
  box(center: Vec3, size: Vec3, color: Vec3, turn = 0): void {
    const [hx, hy, hz] = times(size, 0.5), cos = Math.cos(turn), sin = Math.sin(turn)
    const at = (x: number, y: number, z: number): Vec3 => { const px = center[0] + x * hx, pz = center[2] + z * hz; return [px * cos + pz * sin, center[1] + y * hy, pz * cos - px * sin] }
    this.quad(at(-1, -1, 1), at(1, -1, 1), at(1, 1, 1), at(-1, 1, 1), color); this.quad(at(1, -1, -1), at(-1, -1, -1), at(-1, 1, -1), at(1, 1, -1), color)
    this.quad(at(1, -1, 1), at(1, -1, -1), at(1, 1, -1), at(1, 1, 1), color); this.quad(at(-1, -1, -1), at(-1, -1, 1), at(-1, 1, 1), at(-1, 1, -1), color)
    this.quad(at(-1, 1, 1), at(1, 1, 1), at(1, 1, -1), at(-1, 1, -1), color); this.quad(at(-1, -1, -1), at(1, -1, -1), at(1, -1, 1), at(-1, -1, 1), color)
  }

  /** A branch through points; both ends are closed. */
  tube(points: Vec3[], radii: number[], sides: number, color: Vec3, random: Random): void {
    const rings: Vec3[][] = points.map((p, i) => {
      const along = unit(sub(points[Math.min(points.length - 1, i + 1)], points[Math.max(0, i - 1)])), side = unit(cross(Math.abs(along[1]) > 0.95 ? [1, 0, 0] : [0, 1, 0], along)), up = cross(along, side)
      return Array.from({ length: sides }, (_, s) => { const a = s / sides * Math.PI * 2; return add(p, add(times(side, Math.cos(a) * radii[i]), times(up, Math.sin(a) * radii[i]))) })
    })
    for (let i = 0; i + 1 < rings.length; i++) for (let s = 0; s < sides; s++) { const n = (s + 1) % sides; this.quad(rings[i][s], rings[i][n], rings[i + 1][n], rings[i + 1][s], shade(color, 0.86 + random() * 0.26)) }
    for (let s = 0; s < sides; s++) { const n = (s + 1) % sides, last = rings.length - 1; this.triangle(points[0], rings[0][n], rings[0][s], color); this.triangle(points[last], rings[last][s], rings[last][n], color) }
  }

  /** An uneven ball: leaves, moss or fruit. It is lighter on top and darker underneath. */
  blob(center: Vec3, radius: Vec3, color: Vec3, random: Random, detail = 1, uneven = 0.16): void {
    const { corners, triangles } = ball(detail), moved = corners.map((c): Vec3 => { const k = 1 + (random() - 0.5) * 2 * uneven; return [center[0] + c[0] * radius[0] * k, center[1] + c[1] * radius[1] * k, center[2] + c[2] * radius[2] * k] })
    for (let i = 0; i < triangles.length; i += 3) {
      const [a, b, c] = [moved[triangles[i]], moved[triangles[i + 1]], moved[triangles[i + 2]]], height = ((a[1] + b[1] + c[1]) / 3 - center[1]) / radius[1]
      this.triangle(a, b, c, shade(mix(shade(color, 0.6), mix(color, [1, 0.96, 0.62], 0.16), (height + 1) / 2), 0.92 + random() * 0.18))
    }
  }

  /** @returns the finished mesh for buildGlbBuffer. */
  mesh(name: string, more: Partial<MeshGeometryData> = {}): MeshGeometryData {
    return { name, positions: this.positions, normals: this.normals, colors: this.colors, indices: Array.from({ length: this.positions.length / 3 }, (_, i) => i), baseColor: [1, 1, 1, 1], metallic: 0, roughness: 0.9, ...more }
  }
}

/** Kinds of trees that buildTree() knows. */
export const TREE_SPECIES = ['deciduous', 'conifer', 'palm', 'acacia', 'shrub', 'dead'] as const
export type TreeSpecies = typeof TREE_SPECIES[number]

/** Where a branch starts, where it leads and how thick it is. */
function branch(s: Shape, from: Vec3, to: Vec3, thick: number, thin: number, bark: Vec3, random: Random, sag = 0): void {
  const middle = add(mix(from, to, 0.5), [(random() - 0.5) * thick * 2, sag, (random() - 0.5) * thick * 2])
  s.tube([from, middle, to], [thick, (thick + thin) / 2, thin], 5, bark, random)
}

/**
 * Builds a tree or shrub that stands on y = 0, with its roots a little below the ground.
 * @param species - kind of tree
 * @param h - height in metres
 * @param leaf - colour of the leaves, 0 to 1 as seen on a screen
 * @param bark - colour of the trunk
 * @param random - seeded source of numbers from 0 to 1
 * @param detail - 1 for forests seen from afar, 2 for the usual tree, 3 for a tree in front of the camera
 * @returns a mesh with colours per corner
 */
export function buildTree(species: TreeSpecies, h: number, leaf: Vec3, bark: Vec3, random: Random, detail: 1 | 2 | 3 = 2): MeshGeometryData {
  const s = new Shape(), turn = random() * Math.PI * 2, round = detail - 1
  /** The trunk widens towards the roots and bends a little. */
  const trunk = (top: number, thick: number, thin: number, bend: number): Vec3 => {
    const n = detail === 1 ? 3 : 6, at = (k: number): Vec3 => [Math.cos(turn) * bend * k * k + Math.sin(k * 5 + turn) * thick * 0.25 * k, top * k - (k === 0 ? h * 0.03 : 0), Math.sin(turn) * bend * k * k]
    s.tube(Array.from({ length: n + 1 }, (_, i) => at(i / n)), Array.from({ length: n + 1 }, (_, i) => { const k = i / n; return (thick + (thin - thick) * k) * (i === 0 ? 1.75 : i === 1 ? 1.12 : 1) }), detail === 1 ? 5 : 5 + detail, bark, random)
    return at(1)
  }

  if (species === 'conifer') {
    trunk(h * 0.9, h * 0.034, h * 0.008, 0)
    const tiers = [4, 6, 8][round], sides = [6, 11, 15][round]
    for (let i = 0; i < tiers; i++) {
      const k = i / (tiers - 1), low = h * (0.16 + 0.63 * k), r = h * (0.235 - 0.165 * k), top: Vec3 = [0, low + h * (0.27 - 0.06 * k), 0], under: Vec3 = [0, low + h * 0.045, 0], spin = random() * 6
      const rim = Array.from({ length: sides * 2 }, (_, j): Vec3 => { const a = spin + j / (sides * 2) * Math.PI * 2, tip = j % 2 === 0, d = r * (tip ? 1 + random() * 0.14 : 0.72); return [Math.cos(a) * d, low - (tip ? h * 0.022 * (1 + random()) : -h * 0.012), Math.sin(a) * d] })
      for (let j = 0; j < rim.length; j++) { const a = rim[j], b = rim[(j + 1) % rim.length]; s.triangle(top, b, a, shade(mix(leaf, [0.9, 1, 0.7], 0.06 + 0.1 * k), 0.84 + random() * 0.26)); s.triangle(under, a, b, shade(leaf, 0.46)) }
    }
  } else if (species === 'palm') {
    const head = trunk(h * 0.86, h * 0.03, h * 0.019, h * 0.16), fronds = [7, 11, 15][round]
    for (let i = 0; i < fronds; i++) {
      const a = turn + i / fronds * Math.PI * 2 + (random() - 0.5) * 0.25, long = h * (0.34 + random() * 0.08), lift = h * (0.05 + (i % 2) * 0.075), steps = [4, 7, 10][round], out: Vec3 = [Math.cos(a), 0, Math.sin(a)], side: Vec3 = [-out[2], 0, out[0]]
      const rib = Array.from({ length: steps + 1 }, (_, j): Vec3 => { const k = j / steps; return add(head, add(times(out, long * k * (1 - 0.18 * k)), [0, lift * Math.sin(k * 1.9) * 1.5 - h * 0.2 * k * k, 0])) })
      const wide = (j: number): number => h * 0.052 * Math.sin(Math.PI * Math.min(1, (j / steps) * 0.86 + 0.13)) * (j % 2 === 0 ? 1 : 0.72)
      for (let j = 0; j < steps; j++) for (const w of [1, -1]) {
        const edge = (n: number): Vec3 => add(rib[n], add(times(side, w * wide(n)), [0, -wide(n) * 0.5, 0])), tint = shade(leaf, (w > 0 ? 1.02 : 0.82) + random() * 0.14)
        if (w > 0) s.quad(rib[j], edge(j), edge(j + 1), rib[j + 1], tint); else s.quad(rib[j], rib[j + 1], edge(j + 1), edge(j), tint)
      }
    }
    for (let i = 0; i < 4; i++) { const a = turn + i * 1.7; s.blob(add(head, [Math.cos(a) * h * 0.032, -h * 0.022, Math.sin(a) * h * 0.032]), [h * 0.018, h * 0.02, h * 0.018], [0.42, 0.29, 0.16], random, 0, 0.04) }
  } else if (species === 'acacia') {
    const fork = trunk(h * 0.4, h * 0.042, h * 0.03, h * 0.05), arms = 4
    for (let i = 0; i < arms; i++) {
      const a = turn + i / arms * Math.PI * 2 + random() * 0.5, d = h * (0.17 + random() * 0.12), end = add(fork, [Math.cos(a) * d, h * (0.4 + random() * 0.12), Math.sin(a) * d]), w = h * (0.21 + random() * 0.06)
      branch(s, fork, end, h * 0.024, h * 0.011, bark, random, -h * 0.02); s.blob(end, [w, h * 0.058, w], leaf, random, round, 0.12)
    }
    s.blob(add(fork, [0, h * 0.53, 0]), [h * 0.25, h * 0.065, h * 0.25], leaf, random, round, 0.12)
  } else if (species === 'shrub') {
    const n = 6
    for (let i = 0; i < n; i++) { const a = turn + i / n * Math.PI * 2, d = i === 0 ? 0 : h * 0.34, r = h * (i === 0 ? 0.52 : 0.3 + random() * 0.12); s.blob([Math.cos(a) * d, r * 0.82, Math.sin(a) * d], [r, r * 0.95, r], leaf, random, round, 0.17) }
    // The lowest leaves rest on the ground instead of growing into it.
    for (let i = 1; i < s.positions.length; i += 3) s.positions[i] = Math.max(s.positions[i], -0.02 * h)
  } else if (species === 'dead') {
    const top = trunk(h * 0.55, h * 0.042, h * 0.02, h * 0.08)
    const grow = (from: Vec3, dir: Vec3, length: number, thick: number, depth: number): void => {
      const end = add(from, times(unit(dir), length)); branch(s, from, end, thick, thick * 0.55, bark, random, length * 0.05); if (depth === 0) return
      const n = depth > 1 ? 3 : 2; for (let i = 0; i < n; i++) { const a = random() * Math.PI * 2; grow(end, add(unit(dir), [Math.cos(a) * 0.85, 0.12 + random() * 0.4, Math.sin(a) * 0.85]), length * (0.56 + random() * 0.16), thick * 0.55, depth - 1) }
    }
    for (let i = 0; i < 4; i++) { const a = turn + i / 4 * Math.PI * 2 + random() * 0.6; grow(i < 1 ? top : mix([0, h * 0.34, 0], top, i / 4), [Math.cos(a), 0.95, Math.sin(a)], h * 0.2, h * 0.019, detail) }
  } else {
    const top = trunk(h * 0.52, h * 0.046, h * 0.026, h * 0.04), n = 6
    s.blob(add(top, [0, h * 0.24, 0]), [h * 0.215, h * 0.205, h * 0.215], leaf, random, detail, detail === 1 ? 0.12 : 0.085)
    for (let i = 0; i < n; i++) {
      const a = turn + i / n * Math.PI * 2 + (random() - 0.5) * 0.5, d = h * (0.17 + random() * 0.05), r = h * (0.125 + random() * 0.045), end = add(top, [Math.cos(a) * d, h * (0.07 + (i % 3) * 0.075), Math.sin(a) * d])
      if (i % 2 === 0) branch(s, mix([0, h * 0.24, 0], top, 0.55 + random() * 0.35), end, h * 0.017, h * 0.008, bark, random)
      s.blob(end, [r, r * 0.88, r], shade(leaf, 0.9 + random() * 0.2), random, round, 0.14)
    }
  }
  return s.mesh(`tree_${species}`, { doubleSided: species === 'palm' })
}

/**
 * Builds a rock of uneven layers with a flat top that can be walked on; the lowest layer reaches 0.6 m into the ground.
 * @param layers - number of layers
 * @param width - width at the foot in metres
 * @param height - height above the ground in metres
 * @param color - colour of the stone, 0 to 1 as seen on a screen
 * @param random - seeded source of numbers from 0 to 1
 * @returns a mesh with colours per corner
 */
export function buildStrata(layers: number, width: number, height: number, color: Vec3, random: Random): MeshGeometryData {
  const s = new Shape(), sides = 22, wobble = Array.from({ length: 5 }, (_, i) => [i + 2, random() * 6.3, 0.17 / (i + 1)])
  // Hard layers are thick and stand out, soft layers are thin and washed out.
  const thick = Array.from({ length: layers }, (_, l) => (l % 2 === 0 ? 1 : 0.55) * (0.75 + random() * 0.6)), unitHeight = (height + 0.6) / thick.reduce((sum, t) => sum + t, 0)
  const outline = (k: number, extra: number, y: number, jag: number[], shift: Vec3): Vec3[] => Array.from({ length: sides }, (_, i): Vec3 => {
    const a = i / sides * Math.PI * 2, r = width / 2 * (1 - 0.36 * k) * extra * (1 + wobble.reduce((sum, [f, p, w]) => sum + Math.sin(a * f + p + k * 1.3) * w, 0) + jag[i]); return [Math.cos(a) * r + shift[0], y, Math.sin(a) * r * 0.86 + shift[2]]
  })
  let below: Vec3[] | null = null, y0 = -0.6
  for (let l = 0; l < layers; l++) {
    const k = layers === 1 ? 0 : l / (layers - 1), y2 = y0 + thick[l] * unitHeight, y1 = y0 + (y2 - y0) * 0.8, jag = Array.from({ length: sides }, () => (random() - 0.5) * 0.12), hard = l % 2 === 0, shift: Vec3 = l === 0 ? [0, 0, 0] : [(random() - 0.5) * width * 0.07, 0, (random() - 0.5) * width * 0.07]
    const tone = shade(mix(color, hard ? [0.95, 0.88, 0.76] : [0.42, 0.34, 0.3], 0.14 + random() * 0.12), 0.94 + random() * 0.12), foot = outline(k, hard ? 1.03 : 0.95, y0, jag, shift), brow = outline(k, hard ? 1.05 : 0.93, y1, jag, shift), lip = outline(k, hard ? 0.975 : 0.89, y2, jag, shift)
    for (let i = 0; i < sides; i++) {
      const n = (i + 1) % sides, tint = shade(tone, 0.88 + random() * 0.24)
      if (below) { const over = Math.hypot(foot[i][0], foot[i][2]) > Math.hypot(below[i][0], below[i][2]); s.quad(foot[i], foot[n], below[n], below[i], shade(tone, over ? 0.55 : 1.1)) } else s.triangle([0, y0, 0], foot[i], foot[n], tone)
      s.quad(foot[i], brow[i], brow[n], foot[n], tint); s.quad(brow[i], lip[i], lip[n], brow[n], shade(tint, 1.14))
      if (l === layers - 1) s.triangle([shift[0], y2, shift[2]], lip[n], lip[i], shade(tone, 1.16 + random() * 0.06))
    }
    below = lip; y0 = y2
  }
  return s.mesh('cliff_strata', { roughness: 0.96 })
}

/** Measures and colours of a house; colours are 0 to 1 as seen on a screen. */
export interface BuildingPlan { floors: number; width: number; depth: number; floorHeight: number; wall: Vec3; roof: Vec3; roofKind: 'flat' | 'gable' | 'hip'; balconies: boolean }

/**
 * Builds a house from rules: foundation, floors with rows of windows, a door with steps, cornices and a roof.
 * The front looks towards +Z and the ground is y = 0.
 * @param plan - measures and colours
 * @param random - seeded source of numbers from 0 to 1
 * @returns a mesh with colours per corner
 */
export function buildHouse(plan: BuildingPlan, random: Random): MeshGeometryData {
  const { floors, width: w, depth: d, floorHeight: fh, wall, roof } = plan, s = new Shape(), trim = mix(wall, [1, 0.99, 0.95], 0.55), glass: Vec3 = [0.2, 0.31, 0.4], stone = mix(shade(wall, 0.62), [0.5, 0.49, 0.47], 0.5), wood: Vec3 = [0.4, 0.26, 0.16], top = floors * fh
  s.box([0, -0.3, 0], [w + 0.5, 1, d + 0.5], stone)
  for (let f = 0; f < floors; f++) s.box([0, f * fh + fh / 2 + 0.05, 0], [w, fh, d], shade(wall, f === 0 ? 0.93 : 1 - (f % 2) * 0.03))
  for (let f = 1; f < floors; f++) s.box([0, f * fh + 0.05, 0], [w + 0.24, 0.16, d + 0.24], trim)
  for (const [x, z] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) s.box([x * w / 2, top / 2 + 0.05, z * d / 2], [0.3, top, 0.3], trim)

  for (let side = 0; side < 4; side++) {
    // Each wall is planned as if it were the front, then turned into its place.
    const long = side % 2 === 0 ? w : d, out = (side % 2 === 0 ? d : w) / 2, turn = side * Math.PI / 2, bays = Math.max(1, Math.floor((long - 0.6) / 2.3)), bay = (long - 0.6) / bays, door = side === 0 ? Math.floor(bays / 2) : -1
    for (let f = 0; f < floors; f++) for (let b = 0; b < bays; b++) {
      const x = -long / 2 + 0.3 + bay * (b + 0.5), ground = f * fh + 0.05
      if (f === 0 && b === door) {
        const dh = Math.min(2.25, fh * 0.78), dw = Math.min(1.15, bay * 0.6)
        s.box([x, ground + dh / 2 + 0.15, out], [dw + 0.3, dh + 0.2, 0.2], trim, turn); s.box([x, ground + dh / 2 + 0.15, out + 0.07], [dw, dh, 0.14], wood, turn); s.box([x + dw * 0.34, ground + dh * 0.5 + 0.15, out + 0.16], [0.07, 0.07, 0.07], [0.85, 0.72, 0.36], turn)
        s.box([x, ground + dh + 0.42, out + 0.42], [dw + 0.9, 0.1, 0.9], roof, turn); for (let i = 0; i < 2; i++) s.box([x, 0.13 - i * 0.12, out + 0.42 + i * 0.32], [dw + 0.7 + i * 0.4, 0.14, 0.62], shade(stone, 1.12), turn)
        continue
      }
      const wh = fh * 0.46, ww = Math.min(1.3, bay * 0.56), y = ground + fh * 0.54, lit = random() < 0.16
      s.box([x, y, out], [ww + 0.22, wh + 0.22, 0.14], trim, turn); s.box([x, y, out + 0.05], [ww, wh, 0.08], lit ? [0.98, 0.83, 0.5] : shade(glass, 0.9 + random() * 0.3), turn)
      s.box([x, y, out + 0.07], [0.06, wh, 0.08], trim, turn); s.box([x, y + wh * 0.12, out + 0.07], [ww, 0.06, 0.08], trim, turn); s.box([x, y - wh / 2 - 0.13, out + 0.1], [ww + 0.42, 0.09, 0.3], shade(trim, 0.92), turn)
      if (plan.balconies && f > 0 && side % 2 === 0 && (b + f) % 2 === 0) {
        s.box([x, ground + 0.12, out + 0.5], [ww + 0.9, 0.14, 1], shade(stone, 1.15), turn); s.box([x, ground + 1.02, out + 0.96], [ww + 0.9, 0.07, 0.07], wood, turn)
        for (const e of [-1, 1]) s.box([x + e * (ww + 0.83) / 2, ground + 1.02, out + 0.5], [0.07, 0.07, 0.95], wood, turn)
        const posts = Math.max(3, Math.round((ww + 0.9) / 0.24)); for (let i = 0; i <= posts; i++) s.box([x - (ww + 0.83) / 2 + (ww + 0.83) * i / posts, ground + 0.6, out + 0.96], [0.045, 0.82, 0.045], shade(wood, 1.15), turn)
      }
    }
  }

  const y = top + 0.05
  if (plan.roofKind === 'flat') {
    s.box([0, y + 0.09, 0], [w + 0.6, 0.18, d + 0.6], trim); s.box([0, y + 0.2, 0], [w, 0.06, d], roof)
    for (const e of [-1, 1]) { s.box([0, y + 0.52, e * (d / 2 + 0.05)], [w + 0.3, 0.72, 0.18], shade(wall, 0.97)); s.box([e * (w / 2 + 0.05), y + 0.52, 0], [0.18, 0.72, d + 0.3], shade(wall, 0.97)); s.box([0, y + 0.91, e * (d / 2 + 0.05)], [w + 0.42, 0.08, 0.3], trim); s.box([e * (w / 2 + 0.05), y + 0.91, 0], [0.3, 0.08, d + 0.42], trim) }
    s.box([w * 0.22, y + 0.72, -d * 0.18], [Math.min(2, w * 0.28), 1.1, Math.min(1.8, d * 0.3)], shade(wall, 0.85))
  } else {
    // The ridge runs along the longer side; rows of tiles change their tone a little.
    const along = w >= d, a = (along ? w : d) / 2 + 0.45, b = (along ? d : w) / 2 + 0.5, rise = b * 0.78, inner = plan.roofKind === 'hip' ? Math.max(0.1, a - b * 0.95) : a, rows = Math.max(4, Math.round(b * 1.6))
    const at = (u: number, k: number, e: number): Vec3 => { const p = u * (a + (inner - a) * k), q = e * b * (1 - k); return along ? [p, y + rise * k, q] : [-q, y + rise * k, p] }
    for (const e of [-1, 1]) for (let i = 0; i < rows; i++) { const k0 = i / rows, k1 = (i + 1) / rows, tone = shade(roof, 0.86 + (i % 2) * 0.1 + random() * 0.08); if (e > 0) s.quad(at(-1, k0, e), at(1, k0, e), at(1, k1, e), at(-1, k1, e), tone); else s.quad(at(1, k0, e), at(-1, k0, e), at(-1, k1, e), at(1, k1, e), tone) }
    for (const u of [-1, 1]) for (let i = 0; i < rows; i++) { const k0 = i / rows, k1 = (i + 1) / rows, tone = plan.roofKind === 'hip' ? shade(roof, 0.8 + (i % 2) * 0.1) : wall; if (u > 0) s.quad(at(u, k0, 1), at(u, k0, -1), at(u, k1, -1), at(u, k1, 1), tone); else s.quad(at(u, k0, -1), at(u, k0, 1), at(u, k1, 1), at(u, k1, -1), tone) }
    s.quad(at(-1, 0, -1), at(1, 0, -1), at(1, 0, 1), at(-1, 0, 1), shade(trim, 0.8))
    const chimney = along ? [w * 0.24, y + rise * 0.86, -d * 0.16] : [d * 0.02, y + rise * 0.86, d * 0.2]; s.box(chimney as Vec3, [0.7, rise * 0.9, 0.7], mix(stone, [0.62, 0.36, 0.28], 0.6)); s.box([chimney[0], chimney[1] + rise * 0.47, chimney[2]], [0.86, 0.12, 0.86], stone)
  }
  return s.mesh('grammar_building', { roughness: 0.82 })
}
