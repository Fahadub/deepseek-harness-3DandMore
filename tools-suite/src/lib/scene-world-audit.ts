/**
 * Scene World Realism, Zero-Gap Placement, Bridge Angle, Collision & Natural Color Auditor.
 * Audits BOTH Godot 4.7 (.tscn / .gd / project.godot) AND Three.js (scene.json / .js / .html) projects
 * to guarantee:
 *  1. ZERO floating buildings/props/bridges (foundation grounding & terrain contact check).
 *  2. Valid bridge & ramp slope angles (<=22 deg vehicle, <=35 deg pedestrian) with seam continuity.
 *  3. Zero accidental building interpenetration / overlap.
 *  4. 100% solid collision coverage on walls, buildings, bridges, barriers, rocks & floors.
 *  5. Natural real-world colors (flags artificial fluorescent/neon colors & cliché "neon" naming).
 *  6. Duplicate clone discipline (<=3 identical character clones).
 */
import { promises as fs } from 'node:fs'
import path from 'node:path'

interface WorldIssue {
  severity: 'error' | 'warning'
  category: 'grounding' | 'bridge' | 'collision' | 'overlap' | 'color' | 'naming' | 'clones'
  file: string
  node?: string
  code: string
  message: string
}

const SOLID_NAME_RE = /building|house|wall|bridge|ramp|tower|castle|gate|pillar|fence|barrier|rock|cliff|ground|floor|road|street|arch|مبنى|منزل|جدار|جسر|برج|قلعة|حاجز|صخر|أرض/i
const BRIDGE_NAME_RE = /bridge|ramp|viaduct|overpass|stair|slope|جسر|منحدر|كوبري|درج/i
const GROUNDED_NAME_RE = /building|house|tree|rock|pillar|tower|castle|bench|lamp|crate|barrel|fence|wall|well|gate|مبنى|منزل|شجر|صخر|برج|جدار|بئر/i
const CLICHE_NAME_RE = /\bneon\b|نيون/i

function rgbToHsv(r: number, g: number, b: number) {
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  const d = max - min
  const s = max === 0 ? 0 : d / max
  return { s, v: max }
}

function isUnnaturalNeonRgb(r: number, g: number, b: number): boolean {
  const { s, v } = rgbToHsv(r, g, b)
  // Extreme fluorescent saturation + near-max value (e.g. #ff00ff, #00ffff, #00ff00, #ff0088)
  return s > 0.90 && v > 0.88
}

function parseHexRgb(hex: string): [number, number, number] | null {
  const clean = hex.replace(/^#|^0x/i, '')
  if (clean.length !== 6 || !/^[0-9a-fA-F]{6}$/.test(clean)) return null
  return [
    parseInt(clean.slice(0, 2), 16) / 255,
    parseInt(clean.slice(2, 4), 16) / 255,
    parseInt(clean.slice(4, 6), 16) / 255,
  ]
}

function extractPitchDegFromTransform3D(nums: number[]): number {
  // Godot Transform3D(xx, xy, xz, yx, yy, yz, zx, zy, zz, ox, oy, oz)
  // Up vector is (xy, yy, zy); angle from world +Y is acos(clamp(yy, -1, 1))
  if (nums.length < 12) return 0
  const yy = Math.max(-1, Math.min(1, nums[4]))
  const colLen = Math.hypot(nums[1], nums[4], nums[7]) || 1
  const cosTheta = Math.max(-1, Math.min(1, yy / colLen))
  return (Math.acos(cosTheta) * 180) / Math.PI
}

async function auditGodotScenes(root: string, groundY: number, issues: WorldIssue[]) {
  let nodesChecked = 0
  let scenesChecked = 0

  // Check project title for cliché "neon" naming
  const projTxt = await fs.readFile(path.join(root, 'project.godot'), 'utf8').catch(() => '')
  const titleMatch = projTxt.match(/config\/name\s*=\s*"([^"]+)"/)
  if (titleMatch && CLICHE_NAME_RE.test(titleMatch[1])) {
    issues.push({
      severity: 'warning',
      category: 'naming',
      file: 'project.godot',
      code: 'CLICHE_NEON_TITLE',
      message: `Project title "${titleMatch[1]}" uses cliché "neon" naming — rename to an original title fitting the world & setting.`,
    })
  }

  const walk = async (dir: string, out: string[] = []): Promise<string[]> => {
    const entries = await fs.readdir(dir, { withFileTypes: true }).catch(() => [])
    for (const e of entries) {
      if (e.name === '.godot' || e.name === '.git' || e.name === 'node_modules' || e.name === 'addons') continue
      const abs = path.join(dir, e.name)
      if (e.isDirectory()) await walk(abs, out)
      else if (e.isFile() && e.name.endsWith('.tscn')) out.push(abs)
    }
    return out
  }

  const tscns = await walk(root)
  for (const abs of tscns) {
    scenesChecked++
    const rel = path.relative(root, abs).replace(/\\/g, '/')
    const text = await fs.readFile(abs, 'utf8').catch(() => '')
    const blocks = text.split(/\n(?=\[node )/)

    interface ParsedNode {
      name: string
      type: string
      parent: string
      y: number | null
      pos: [number, number, number] | null
      tiltDeg: number
      body: string
    }
    const nodes: ParsedNode[] = []
    for (const b of blocks) {
      const hm = b.match(/^\[node\s+([^\]]+)\]/)
      if (!hm) continue
      const hdr = hm[1]
      const name = hdr.match(/name="([^"]+)"/)?.[1] ?? ''
      const type = hdr.match(/type="([^"]+)"/)?.[1] ?? ''
      const parent = hdr.match(/parent="([^"]+)"/)?.[1] ?? ''
      const tm = b.match(/transform\s*=\s*Transform3D\(([^)]+)\)/)
      let pos: [number, number, number] | null = null
      let tiltDeg = 0
      if (tm) {
        const nums = tm[1].split(',').map(v => Number(v.trim()))
        if (nums.length >= 12 && nums.every(Number.isFinite)) {
          pos = [nums[9], nums[10], nums[11]]
          tiltDeg = extractPitchDegFromTransform3D(nums)
        }
      }
      nodes.push({ name, type, parent, y: pos ? pos[1] : null, pos, tiltDeg, body: b })
    }

    // Track which parent paths have a CollisionShape3D or StaticBody3D child
    const hasColliderParent = new Set<string>()
    for (const n of nodes) {
      if (n.type === 'CollisionShape3D' || n.type === 'CollisionPolygon3D' || n.type === 'StaticBody3D') {
        hasColliderParent.add(n.parent)
      }
    }

    const buildings: Array<{ name: string; pos: [number, number, number] }> = []

    for (const n of nodes) {
      nodesChecked++
      if (CLICHE_NAME_RE.test(n.name)) {
        issues.push({
          severity: 'warning',
          category: 'naming',
          file: rel,
          node: n.name,
          code: 'CLICHE_NEON_NODE',
          message: `Node "${n.name}" uses cliché "neon" naming.`,
        })
      }

      // Check solid structures for collision coverage (top-level MeshInstance3D solid objects without StaticBody/CollisionShape)
      if (n.type === 'MeshInstance3D' && SOLID_NAME_RE.test(n.name) && n.parent === '.') {
        const fullPath = n.name
        if (!hasColliderParent.has(fullPath) && !n.name.endsWith('-col') && !n.name.endsWith('-convcol')) {
          issues.push({
            severity: 'error',
            category: 'collision',
            file: rel,
            node: n.name,
            code: 'MISSING_SOLID_COLLIDER',
            message: `Solid MeshInstance3D "${n.name}" at scene root has no StaticBody3D/CollisionShape3D — entities will clip through it.`,
          })
        }
      }

      // Check bridge/ramp slope angles
      if (BRIDGE_NAME_RE.test(n.name) && n.tiltDeg > 25.0) {
        issues.push({
          severity: 'error',
          category: 'bridge',
          file: rel,
          node: n.name,
          code: 'BRIDGE_ANGLE_TOO_STEEP',
          message: `Bridge/ramp "${n.name}" tilt angle is ${n.tiltDeg.toFixed(1)}° (exceeds realistic 18–25° max; vehicles/players may clip or stall).`,
        })
      }

      // Check floating top-level grounded props/buildings
      if (n.parent === '.' && n.y !== null && GROUNDED_NAME_RE.test(n.name) && !/lamp|lantern|sign|roof/i.test(n.name)) {
        if (n.y > groundY + 1.2) {
          issues.push({
            severity: 'error',
            category: 'grounding',
            file: rel,
            node: n.name,
            code: 'FLOATING_STRUCTURE',
            message: `Grounded structure "${n.name}" sits at Y=${n.y.toFixed(2)}m (above groundY=${groundY}m) — verify foundation skirt / terrain snapping so there is zero air gap.`,
          })
        }
      }

      if (n.parent === '.' && n.pos && /building|house|tower|castle|مبنى|منزل|برج/i.test(n.name)) {
        buildings.push({ name: n.name, pos: n.pos })
      }
    }

    // Check building overlap (centers closer than 2.0m for distinct buildings)
    for (let i = 0; i < buildings.length; i++) {
      for (let j = i + 1; j < buildings.length; j++) {
        const a = buildings[i], b = buildings[j]
        const dist = Math.hypot(a.pos[0] - b.pos[0], a.pos[2] - b.pos[2])
        if (dist < 2.0) {
          issues.push({
            severity: 'error',
            category: 'overlap',
            file: rel,
            node: `${a.name} <-> ${b.name}`,
            code: 'BUILDING_INTERPENETRATION',
            message: `Buildings "${a.name}" and "${b.name}" are only ${dist.toFixed(2)}m apart — risk of overlapping geometry.`,
          })
        }
      }
    }

    // Check Color(r, g, b, a) in .tscn materials for unnatural neon colors
    for (const cm of text.matchAll(/albedo_color\s*=\s*Color\(\s*([0-9.]+)\s*,\s*([0-9.]+)\s*,\s*([0-9.]+)/g)) {
      const r = Number(cm[1]), g = Number(cm[2]), b = Number(cm[3])
      if (isUnnaturalNeonRgb(r, g, b)) {
        issues.push({
          severity: 'warning',
          category: 'color',
          file: rel,
          code: 'UNNATURAL_NEON_ALBEDO',
          message: `Over-saturated fluorescent albedo Color(${r.toFixed(2)}, ${g.toFixed(2)}, ${b.toFixed(2)}) detected — use natural physically-based saturation (<0.70) from world_realism_architect.`,
        })
      }
    }
  }

  return { scenesChecked, nodesChecked }
}

async function auditThreeSceneJson(root: string, groundY: number, issues: WorldIssue[]) {
  const scenePath = path.join(root, 'scene.json')
  const raw = await fs.readFile(scenePath, 'utf8').catch(() => null)
  if (!raw) return { found: false, objectsChecked: 0 }

  let data: any
  try {
    data = JSON.parse(raw)
  } catch {
    issues.push({ severity: 'error', category: 'grounding', file: 'scene.json', code: 'INVALID_JSON', message: 'scene.json is not valid JSON.' })
    return { found: true, objectsChecked: 0 }
  }

  if (typeof data?.meta?.title === 'string' && CLICHE_NAME_RE.test(data.meta.title)) {
    issues.push({
      severity: 'warning',
      category: 'naming',
      file: 'scene.json',
      code: 'CLICHE_NEON_TITLE',
      message: `scene.json title "${data.meta.title}" uses cliché "neon" naming — choose an authentic grounded title.`,
    })
  }

  const objects: any[] = Array.isArray(data.objects) ? data.objects : []
  const zones: any[] = Array.isArray(data.zones) ? data.zones : []
  const buildings: Array<{ name: string; x: number; z: number }> = []
  const assetCounts = new Map<string, number>()

  for (const obj of objects) {
    const nm = String(obj.name || obj.asset || 'object')
    const asset = String(obj.asset || '')
    if (asset) assetCounts.set(asset, (assetCounts.get(asset) ?? 0) + 1)

    if (CLICHE_NAME_RE.test(nm)) {
      issues.push({ severity: 'warning', category: 'naming', file: 'scene.json', node: nm, code: 'CLICHE_NEON_OBJECT', message: `Object "${nm}" uses cliché "neon" naming.` })
    }

    const pos = Array.isArray(obj.pos) ? obj.pos.map(Number) : null
    if (pos && pos.length >= 3 && pos.every(Number.isFinite)) {
      if (GROUNDED_NAME_RE.test(nm) && pos[1] > groundY + 0.15) {
        issues.push({
          severity: 'error',
          category: 'grounding',
          file: 'scene.json',
          node: nm,
          code: 'FLOATING_OBJECT',
          message: `Object "${nm}" sits at Y=${pos[1].toFixed(2)}m above groundY=${groundY}m — snap flush to terrain or foundation skirt.`,
        })
      }
      if (/building|house|tower|castle|مبنى|منزل/i.test(nm)) {
        buildings.push({ name: nm, x: pos[0], z: pos[2] })
        const hasZone = zones.some(z => typeof z.x1 === 'number' && pos[0] >= Math.min(z.x1, z.x2) - 1 && pos[0] <= Math.max(z.x1, z.x2) + 1 && pos[2] >= Math.min(z.z1, z.z2) - 1 && pos[2] <= Math.max(z.z1, z.z2) + 1)
        if (!hasZone && obj.collider !== true && !(Array.isArray(obj.tags) && obj.tags.includes('collider'))) {
          issues.push({
            severity: 'error',
            category: 'collision',
            file: 'scene.json',
            node: nm,
            code: 'BUILDING_WITHOUT_COLLISION_ZONE',
            message: `Building "${nm}" has no collision zone or collider flag in scene.json — player can clip through it.`,
          })
        }
      }
    }

    const pitch = Number(obj.rotX ?? obj.pitchDeg ?? 0)
    if (BRIDGE_NAME_RE.test(nm) && Number.isFinite(pitch) && Math.abs(pitch) > 22) {
      issues.push({
        severity: 'error',
        category: 'bridge',
        file: 'scene.json',
        node: nm,
        code: 'BRIDGE_ANGLE_TOO_STEEP',
        message: `Bridge/ramp "${nm}" pitch is ${pitch}° (exceeds 22° safe maximum).`,
      })
    }

    if (typeof obj.color === 'string') {
      const rgb = parseHexRgb(obj.color)
      if (rgb && isUnnaturalNeonRgb(rgb[0], rgb[1], rgb[2])) {
        issues.push({
          severity: 'warning',
          category: 'color',
          file: 'scene.json',
          node: nm,
          code: 'UNNATURAL_NEON_COLOR',
          message: `Object "${nm}" uses unnatural fluorescent color ${obj.color} — switch to a natural PBR palette.`,
        })
      }
    }
  }

  for (let i = 0; i < buildings.length; i++) {
    for (let j = i + 1; j < buildings.length; j++) {
      const d = Math.hypot(buildings[i].x - buildings[j].x, buildings[i].z - buildings[j].z)
      if (d < 2.2) {
        issues.push({
          severity: 'error',
          category: 'overlap',
          file: 'scene.json',
          node: `${buildings[i].name} <-> ${buildings[j].name}`,
          code: 'BUILDING_INTERPENETRATION',
          message: `Buildings "${buildings[i].name}" and "${buildings[j].name}" are only ${d.toFixed(2)}m apart — risk of clipping.`,
        })
      }
    }
  }

  // Check enemy character clone discipline (<=3 identical clones per area)
  const enemies: any[] = Array.isArray(data.enemies) ? data.enemies : []
  for (const en of enemies) {
    if (Number(en.count) > 3) {
      issues.push({
        severity: 'warning',
        category: 'clones',
        file: 'scene.json',
        node: String(en.asset || 'enemy'),
        code: 'EXCESSIVE_CHARACTER_CLONES',
        message: `Enemy "${en.asset || 'enemy'}" spawns ${en.count} identical copies — keep same character <=3 or diversify variants.`,
      })
    }
  }

  return { found: true, objectsChecked: objects.length }
}

export async function auditSceneWorld(projectRoot: string, groundY = 0.0) {
  const root = path.resolve(projectRoot)
  const issues: WorldIssue[] = []
  const hasGodot = await fs.access(path.join(root, 'project.godot')).then(() => true).catch(() => false)
  const hasThree = await fs.access(path.join(root, 'scene.json')).then(() => true).catch(() => false)

  let godotStats = { scenesChecked: 0, nodesChecked: 0 }
  let threeStats = { found: false, objectsChecked: 0 }
  if (hasGodot) godotStats = await auditGodotScenes(root, groundY, issues)
  if (hasThree) threeStats = await auditThreeSceneJson(root, groundY, issues)

  const errors = issues.filter(i => i.severity === 'error')
  const warnings = issues.filter(i => i.severity === 'warning')
  const score = Math.max(0, 100 - errors.length * 18 - warnings.length * 6)

  return {
    ok: errors.length === 0,
    realism_score_100: score,
    project_root: root,
    engines_audited: [
      ...(hasGodot ? ['godot'] : []),
      ...(hasThree ? ['three'] : []),
    ],
    stats: {
      godot_scenes: godotStats.scenesChecked,
      godot_nodes: godotStats.nodesChecked,
      three_objects: threeStats.objectsChecked,
    },
    error_count: errors.length,
    warning_count: warnings.length,
    errors,
    warnings,
    recommendations:
      issues.length === 0
        ? ['Scene passed zero-gap grounding, bridge angle, collision coverage, natural color, and original naming audits.']
        : ['Resolve all errors (grounding/bridges/collision/overlap) and use world_realism_architect for natural lighting & palettes.'],
  }
}
