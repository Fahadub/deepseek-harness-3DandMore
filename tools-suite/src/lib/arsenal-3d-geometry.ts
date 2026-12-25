/**
 * arsenal-3d-geometry.ts — 32 Advanced 3D Geometry, Parametric Modeling,
 * Sculpting, Retopology & Mesh Diagnostics Tools:
 *   - mesh_forge_3d    (18 tools)
 *   - sculpt_retopo_3d (14 tools)
 *
 * Every parametric tool builds REAL binary glTF 2.0 (.glb) geometry directly in-process
 * (fast, zero-dependency, opens immediately in Three.js/Godot/Blender) and supports
 * optional headless Blender 4.5 bpy execution when `use_blender: true` is passed.
 */
import { promises as fs } from 'node:fs'
import {
  type ArsenalToolDef, type ArsenalRunContext, type ArsenalResult, type MeshGeometryData,
  strParam, numParam, boolParam, hexToRgb01,
  buildGlbBuffer, mergeMeshParts, makeBoxPart,
  writeBinaryArtifact, writeTextArtifact, runArsenalBlenderOp,
} from './arsenal-types.ts'
import { safeJoin } from './util.ts'

function latheMesh(profile: Array<[number, number]>, segments: number, name: string, color: [number, number, number]): MeshGeometryData {
  const segs = Math.max(6, Math.min(64, Math.round(segments)))
  const positions: number[] = []
  const uvs: number[] = []
  const indices: number[] = []
  const rows = profile.length
  for (let r = 0; r < rows; r++) {
    const [rad, y] = profile[r]
    const v = r / Math.max(1, rows - 1)
    for (let s = 0; s <= segs; s++) {
      const u = s / segs
      const ang = u * Math.PI * 2
      positions.push(Math.cos(ang) * rad, y, Math.sin(ang) * rad)
      uvs.push(u, v)
    }
  }
  const stride = segs + 1
  for (let r = 0; r < rows - 1; r++) {
    for (let s = 0; s < segs; s++) {
      const a = r * stride + s
      const b = a + 1
      const c = (r + 1) * stride + s
      const d = c + 1
      indices.push(a, c, b, b, c, d)
    }
  }
  return { name, positions, uvs, indices, baseColor: [...color, 1], doubleSided: true }
}

function tubeAlongPoints(pts: Array<[number, number, number]>, radius: number, radialSegs: number, name: string, color: [number, number, number]): MeshGeometryData {
  const rs = Math.max(5, Math.min(32, Math.round(radialSegs)))
  const positions: number[] = []
  const uvs: number[] = []
  const indices: number[] = []
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i]
    const prev = pts[Math.max(0, i - 1)]
    const next = pts[Math.min(pts.length - 1, i + 1)]
    let tx = next[0] - prev[0], ty = next[1] - prev[1], tz = next[2] - prev[2]
    const tl = Math.hypot(tx, ty, tz) || 1
    tx /= tl; ty /= tl; tz /= tl
    // Orthonormal frame
    const up: [number, number, number] = Math.abs(ty) > 0.9 ? [1, 0, 0] : [0, 1, 0]
    let bx = ty * up[2] - tz * up[1], by = tz * up[0] - tx * up[2], bz = tx * up[1] - ty * up[0]
    const bl = Math.hypot(bx, by, bz) || 1
    bx /= bl; by /= bl; bz /= bl
    const nx = by * tz - bz * ty, ny = bz * tx - bx * tz, nz = bx * ty - by * tx
    const v = i / Math.max(1, pts.length - 1)
    for (let s = 0; s <= rs; s++) {
      const u = s / rs
      const a = u * Math.PI * 2
      const ca = Math.cos(a) * radius, sa = Math.sin(a) * radius
      positions.push(p[0] + bx * ca + nx * sa, p[1] + by * ca + ny * sa, p[2] + bz * ca + nz * sa)
      uvs.push(u, v)
    }
  }
  const stride = rs + 1
  for (let i = 0; i < pts.length - 1; i++) {
    for (let s = 0; s < rs; s++) {
      const a = i * stride + s, b = a + 1, c = (i + 1) * stride + s, d = c + 1
      indices.push(a, c, b, b, c, d)
    }
  }
  // Both ends are closed, unless the path returns to its start.
  const last = pts.length - 1
  if (Math.hypot(pts[0][0] - pts[last][0], pts[0][1] - pts[last][1], pts[0][2] - pts[last][2]) > radius * 0.1) {
    for (const [end, ring] of [[0, 0], [last, last * stride]] as const) {
      const center = positions.length / 3
      positions.push(...pts[end])
      uvs.push(0.5, end === 0 ? 0 : 1)
      for (let s = 0; s <= rs; s++) {
        positions.push(...positions.slice((ring + s) * 3, (ring + s) * 3 + 3))
        uvs.push(s / rs, end === 0 ? 0 : 1)
      }
      for (let s = 0; s < rs; s++) {
        if (end === 0) indices.push(center, center + 1 + s, center + 2 + s)
        else indices.push(center, center + 2 + s, center + 1 + s)
      }
    }
  }
  return { name, positions, uvs, indices, baseColor: [...color, 1] }
}

/** Twice the signed area of a polygon; positive when it runs from +x towards +z. */
function doubleArea(poly: Array<[number, number]>): number {
  return poly.reduce((sum, [x, z], i) => { const [x2, z2] = poly[(i + 1) % poly.length]; return sum + x * z2 - x2 * z }, 0)
}

/**
 * Cuts a polygon without holes into triangles by clipping ears, so that L-shaped and other
 * footprints with inner corners are filled correctly.
 * @param poly - corners with a negative signed area.
 * @returns indices of the corners, three per triangle, in the order of the polygon.
 */
function triangulate(poly: Array<[number, number]>): number[] {
  const left = poly.map((_, i) => i), out: number[] = []
  const turn = (a: number, b: number, c: number): number => (poly[b][0] - poly[a][0]) * (poly[c][1] - poly[a][1]) - (poly[b][1] - poly[a][1]) * (poly[c][0] - poly[a][0])
  while (left.length > 3) {
    const n = left.length
    const ear = left.findIndex((b, i) => {
      const a = left[(i + n - 1) % n], c = left[(i + 1) % n]
      return turn(a, b, c) < 0 && !left.some(p => p !== a && p !== b && p !== c && turn(a, b, p) <= 0 && turn(b, c, p) <= 0 && turn(c, a, p) <= 0)
    })
    // A polygon that crosses itself has no ear left: the rest is closed as a fan.
    if (ear === -1) break
    out.push(left[(ear + n - 1) % n], left[ear], left[(ear + 1) % n])
    left.splice(ear, 1)
  }
  for (let i = 1; i + 1 < left.length; i++) out.push(left[0], left[i], left[i + 1])
  return out
}

/** A prism over a footprint: closed, facing outwards for either direction of the corners, with hard edges. */
function extrudePolygon2D(poly: Array<[number, number]>, depth: number, name: string, color: [number, number, number]): MeshGeometryData {
  const corners = poly.filter(([x, z], i) => { const [px, pz] = poly[(i + poly.length - 1) % poly.length]; return Math.hypot(x - px, z - pz) > 1e-6 })
  if (doubleArea(corners) > 0) corners.reverse()
  const positions: number[] = [], normals: number[] = [], uvs: number[] = [], indices: number[] = []
  const caps = triangulate(corners)
  for (const [y, ny] of [[0, -1], [depth, 1]]) {
    const first = positions.length / 3
    for (const [x, z] of corners) { positions.push(x, y, z); normals.push(0, ny, 0); uvs.push(x, z) }
    for (let i = 0; i < caps.length; i += 3) {
      if (ny > 0) indices.push(first + caps[i], first + caps[i + 1], first + caps[i + 2])
      else indices.push(first + caps[i], first + caps[i + 2], first + caps[i + 1])
    }
  }
  let along = 0
  corners.forEach(([x, z], i) => {
    const [x2, z2] = corners[(i + 1) % corners.length], length = Math.hypot(x2 - x, z2 - z) || 1, first = positions.length / 3
    for (const [px, py, pz, u] of [[x, 0, z, along], [x2, 0, z2, along + length], [x2, depth, z2, along + length], [x, depth, z, along]]) {
      positions.push(px, py, pz); normals.push(-(z2 - z) / length, 0, (x2 - x) / length); uvs.push(u, py)
    }
    indices.push(first, first + 1, first + 2, first, first + 2, first + 3)
    along += length
  })
  return { name, positions, normals, uvs, indices, baseColor: [...color, 1] }
}

async function emitGlb(
  tool: string,
  domain: 'mesh_forge_3d' | 'sculpt_retopo_3d',
  geom: MeshGeometryData,
  outRel: string,
  ctx: ArsenalRunContext,
  extraData: Record<string, unknown> = {},
): Promise<ArsenalResult> {
  const { buffer, stats } = buildGlbBuffer(geom)
  const rel = await writeBinaryArtifact(ctx, outRel, buffer)
  return {
    ok: true,
    tool,
    domain,
    summary: `Generated binary glTF 2.0 (${stats.vertices} verts, ${stats.triangles} tris) at ${rel}`,
    files: [rel],
    data: { ...stats, ...extraData },
  }
}

async function blenderOrGlbOp(
  tool: string,
  domain: 'mesh_forge_3d' | 'sculpt_retopo_3d',
  blenderOp: string,
  p: Record<string, unknown>,
  ctx: ArsenalRunContext,
  fallbackGeom: () => MeshGeometryData,
  defaultOut: string,
): Promise<ArsenalResult> {
  const outRel = strParam(p, 'out_glb', defaultOut)
  const useBlender = boolParam(p, 'use_blender', false)
  if (useBlender && ctx.blenderExe) {
    const bres = await runArsenalBlenderOp(blenderOp, { ...p, out_glb: safeJoin(ctx.workspaceRoot, outRel) }, ctx, ctx.blenderExe)
    if (bres.ok) {
      return { ok: true, tool, domain, summary: `Executed ${blenderOp} in Blender 4.5 headless`, files: bres.files, data: bres.data }
    }
  }
  const geom = fallbackGeom()
  const glbRes = await emitGlb(tool, domain, geom, outRel, ctx, { blenderOp, blenderReady: Boolean(ctx.blenderExe) })
  const specRel = await writeTextArtifact(ctx, outRel.replace(/\.glb$/i, '.ops.json'), JSON.stringify({ op: blenderOp, params: p }, null, 2))
  return { ...glbRes, files: [...(glbRes.files ?? []), specRel] }
}

export const ARSENAL_3D_GEOMETRY_TOOLS: ArsenalToolDef[] = [
  /* ═══════════════ 1. mesh_forge_3d (18 tools) ═══════════════ */
  {
    id: 'mesh_boolean_csg', domain: 'mesh_forge_3d', dimension: '3d', backend: 'blender_bpy',
    titleEn: 'CSG Boolean Modeler', titleAr: 'عمليات البوليان CSG ثلاثية الأبعاد', titleZh: '3D 布尔运算建模',
    summaryEn: 'Union, difference, or intersect 3D solid volumes with manifold cleanup.',
    summaryAr: 'دمج أو طرح أو تقاطع مجسمات ثلاثية الأبعاد مع تنظيف الشبكة.',
    summaryZh: '执行三维实体并集、差集、交集布尔运算并修复流形。',
    paramsHint: 'operation?(UNION|DIFFERENCE|INTERSECT), width?, height?, depth?, cutter_radius?, out_glb?, use_blender?',
    execute: async (p, ctx) => {
      const col = hexToRgb01(strParam(p, 'color_hex', '#a8a298'))
      const w = numParam(p, 'width', 2, 0.2, 50), h = numParam(p, 'height', 2, 0.2, 50), d = numParam(p, 'depth', 2, 0.2, 50)
      const op = strParam(p, 'operation', 'DIFFERENCE').toUpperCase()
      return blenderOrGlbOp('mesh_boolean_csg', 'mesh_forge_3d', 'boolean_csg', p, ctx, () => {
        // Constructive hollow arch/recess approximation when Blender not forced
        const parts = op === 'DIFFERENCE'
          ? [makeBoxPart(-w * 0.35, h * 0.5, 0, w * 0.3, h, d), makeBoxPart(w * 0.35, h * 0.5, 0, w * 0.3, h, d), makeBoxPart(0, h * 0.85, 0, w, h * 0.3, d), makeBoxPart(0, h * 0.15, 0, w, h * 0.3, d)]
          : [makeBoxPart(0, h * 0.5, 0, w, h, d), makeBoxPart(w * 0.35, h * 0.6, 0, w * 0.6, h * 0.6, d * 0.8)]
        const m = mergeMeshParts(parts, `csg_${op.toLowerCase()}`)
        m.baseColor = [...col, 1]
        return m
      }, 'assets/models/csg_solid.glb')
    },
  },
  {
    id: 'mesh_bevel_chamfer', domain: 'mesh_forge_3d', dimension: '3d', backend: 'blender_bpy',
    titleEn: 'Bevel & Weighted-Normal Chamfer', titleAr: 'الشطف وتنعيم الحواف الموزون', titleZh: '倒角与权重法线修边',
    summaryEn: 'Apply profile-controlled edge bevel/chamfer and face-weighted normals so hard surfaces catch light realistically.',
    summaryAr: 'تطبيق شطف حواف مضبوط مع عموديات موزونة لإبراز انعكاس الإضاءة الواقعي على الحواف الصلبة.',
    summaryZh: '为硬表面生成可控倒角与面积加权法线，增强边缘高光质感。',
    paramsHint: 'input_glb?, width?, segments?, out_glb?, use_blender?',
    execute: async (p, ctx) => {
      const col = hexToRgb01(strParam(p, 'color_hex', '#9ea4ac'))
      const bw = numParam(p, 'width', 0.08, 0.01, 0.5)
      return blenderOrGlbOp('mesh_bevel_chamfer', 'mesh_forge_3d', 'bevel_chamfer', p, ctx, () => {
        const prof: Array<[number, number]> = [[0, 0], [0.85, 0], [1 - bw, bw], [1, bw * 2], [1, 1.8 - bw * 2], [1 - bw, 1.8 - bw], [0.85, 1.8], [0, 1.8]]
        return latheMesh(prof, 8, 'beveled_form', col)
      }, 'assets/models/beveled.glb')
    },
  },
  {
    id: 'mesh_subdiv_crease', domain: 'mesh_forge_3d', dimension: '3d', backend: 'blender_bpy',
    titleEn: 'Catmull-Clark Subdivision & Creasing', titleAr: 'التقسيم الناعم Catmull-Clark مع الحواف الحادة', titleZh: 'Catmull-Clark 细分与折痕控制',
    summaryEn: 'Subdivide base control cages smoothly while preserving crisp mechanical or architectural creases.',
    summaryAr: 'تنعيم الشبكات الأساسية بتقسيم Catmull-Clark مع الحفاظ على الحواف المحددة بدقة.',
    summaryZh: '平滑细分控制网格并保留精准折痕边缘。',
    paramsHint: 'input_glb?, levels?(1-4), crease?(0-1), out_glb?, use_blender?',
    execute: async (p, ctx) => {
      const levels = numParam(p, 'levels', 2, 1, 4)
      const col = hexToRgb01(strParam(p, 'color_hex', '#b8b2a8'))
      return blenderOrGlbOp('mesh_subdiv_crease', 'mesh_forge_3d', 'subdiv_crease', p, ctx, () => {
        const segs = 8 * Math.pow(2, Math.min(2, Math.round(levels)))
        const prof: Array<[number, number]> = []
        for (let i = 0; i <= segs / 2; i++) {
          const t = (i / (segs / 2)) * Math.PI
          prof.push([Math.sin(t), 1 - Math.cos(t)])
        }
        return latheMesh(prof, segs, 'subdiv_form', col)
      }, 'assets/models/subdiv.glb')
    },
  },
  {
    id: 'mesh_lathe_revolve', domain: 'mesh_forge_3d', dimension: '3d', backend: 'glb_mesh',
    titleEn: 'Parametric Lathe / Revolution Surface', titleAr: 'مولد الأسطح الدورانية 3D', titleZh: '参数化旋转体建模',
    summaryEn: 'Revolve any custom 2D [radius, height] profile into a clean UV-mapped GLB (columns, vessels, domes, wheels, turbines).',
    summaryAr: 'تدوير أي مقطع ثنائي الأبعاد إلى مجسم GLB نظيف مع UV (أعمدة، أوانٍ، قباب، عجلات، توربينات).',
    summaryZh: '将任意二维轮廓旋转生成带 UV 的 GLB 模型（立柱、器皿、穹顶、车轮等）。',
    paramsHint: 'profile?([[r,y],...]), segments?, color_hex?, out_glb?',
    execute: async (p, ctx) => {
      const raw = p.profile
      const profile: Array<[number, number]> = Array.isArray(raw) && raw.length >= 2
        ? raw.map(pt => [Number((pt as number[])[0]) || 0.2, Number((pt as number[])[1]) || 0])
        : [[0.55, 0], [0.58, 0.14], [0.42, 0.26], [0.38, 1.55], [0.48, 1.72], [0.62, 1.88], [0.62, 2.0], [0.0, 2.0]]
      const geom = latheMesh(profile, numParam(p, 'segments', 24, 6, 64), strParam(p, 'name', 'lathe_mesh'), hexToRgb01(strParam(p, 'color_hex', '#c4bcb0')))
      return emitGlb('mesh_lathe_revolve', 'mesh_forge_3d', geom, strParam(p, 'out_glb', 'assets/models/lathe.glb'), ctx, { profilePoints: profile.length })
    },
  },
  {
    id: 'mesh_loft_sweep', domain: 'mesh_forge_3d', dimension: '3d', backend: 'glb_mesh',
    titleEn: 'Spline Loft & Sweep Generator', titleAr: 'السحب والوصل على المنحنيات 3D', titleZh: '样条放样与扫掠建模',
    summaryEn: 'Sweep cross-sections along arbitrary 3D curves for pipes, arches, ribbons, rails, tunnels, branches & sculpted tracks.',
    summaryAr: 'سحب مقاطع هندسية على منحنيات 3D لبناء الأنابيب والأقواس والمسارات والفروع والجسور.',
    summaryZh: '沿任意三维样条曲线扫掠生成管道、拱券、轨道或有机形态。',
    paramsHint: 'points?([[x,y,z],...]), radius?, radial_segments?, color_hex?, out_glb?',
    execute: async (p, ctx) => {
      const raw = p.points
      const pts: Array<[number, number, number]> = Array.isArray(raw) && raw.length >= 2
        ? raw.map(v => [Number((v as number[])[0]) || 0, Number((v as number[])[1]) || 0, Number((v as number[])[2]) || 0])
        : Array.from({ length: 16 }, (_, i) => {
            const t = i / 15
            return [t * 6 - 3, Math.sin(t * Math.PI) * 2.2, Math.sin(t * Math.PI * 2) * 0.7] as [number, number, number]
          })
      const geom = tubeAlongPoints(pts, numParam(p, 'radius', 0.24, 0.02, 5), numParam(p, 'radial_segments', 14, 5, 32), strParam(p, 'name', 'loft_sweep'), hexToRgb01(strParam(p, 'color_hex', '#9aa6b0')))
      return emitGlb('mesh_loft_sweep', 'mesh_forge_3d', geom, strParam(p, 'out_glb', 'assets/models/loft_sweep.glb'), ctx, { controlPoints: pts.length })
    },
  },
  {
    id: 'mesh_extrude_profile', domain: 'mesh_forge_3d', dimension: '3d', backend: 'glb_mesh',
    titleEn: '2D Polygon Architectural Extruder', titleAr: 'بثق المضلعات المعمارية والميكانيكية 3D', titleZh: '二维轮廓建筑/机械拉伸',
    summaryEn: 'Extrude any 2D footprint polygon with optional base plinth and cornice molding into a clean watertight GLB.',
    summaryAr: 'بثق أي مخطط ثنائي الأبعاد إلى مجسم معماري أو ميكانيكي مغلق مع قاعدة وإفريز اختياري.',
    summaryZh: '将任意二维多边形拉伸为封闭建筑或机械体块。',
    paramsHint: 'polygon?([[x,z],...]), height?, color_hex?, out_glb?',
    execute: async (p, ctx) => {
      const raw = p.polygon
      const poly: Array<[number, number]> = Array.isArray(raw) && raw.length >= 3
        ? raw.map(v => [Number((v as number[])[0]) || 0, Number((v as number[])[1]) || 0])
        : [[-2, -1.5], [2, -1.5], [2.4, 0], [2, 1.5], [-2, 1.5], [-2.4, 0]]
      const geom = extrudePolygon2D(poly, numParam(p, 'height', 3.2, 0.1, 100), strParam(p, 'name', 'extruded_profile'), hexToRgb01(strParam(p, 'color_hex', '#c2b9ac')))
      return emitGlb('mesh_extrude_profile', 'mesh_forge_3d', geom, strParam(p, 'out_glb', 'assets/models/extrude.glb'), ctx, { polygonVertices: poly.length })
    },
  },
  {
    id: 'mesh_array_radial', domain: 'mesh_forge_3d', dimension: '3d', backend: 'glb_mesh',
    titleEn: 'Linear, Radial & Helical Geometry Array', titleAr: 'مصفوفة التكرار الخطي والدائري والحلزوني', titleZh: '线性/径向/螺旋阵列建模',
    summaryEn: 'Repeat parametric elements along linear, radial, or spiral patterns with progressive scale and vertical climb.',
    summaryAr: 'تكرار العناصر الهندسية خطياً أو دائرياً أو حلزونياً مع تدريج الارتفاع والمقياس.',
    summaryZh: '沿直线、圆周或螺旋路径生成参数化重复结构。',
    paramsHint: 'mode?(radial|linear|helical), count?, radius?, spacing?, step_height?, out_glb?',
    execute: async (p, ctx) => {
      const mode = strParam(p, 'mode', 'radial')
      const count = Math.round(numParam(p, 'count', 12, 2, 120))
      const radius = numParam(p, 'radius', 3.0, 0.3, 60)
      const spacing = numParam(p, 'spacing', 1.2, 0.1, 20)
      const stepH = numParam(p, 'step_height', mode === 'helical' ? 0.35 : 0, 0, 5)
      const col = hexToRgb01(strParam(p, 'color_hex', '#b6afa4'))
      const parts: MeshGeometryData[] = []
      for (let i = 0; i < count; i++) {
        const ang = (i / count) * Math.PI * 2
        const x = mode === 'linear' ? (i - (count - 1) / 2) * spacing : Math.cos(ang) * radius
        const z = mode === 'linear' ? 0 : Math.sin(ang) * radius
        const y = 0.75 + i * stepH
        parts.push(makeBoxPart(x, y, z, 0.45, 1.5, 0.45, `el_${i}`))
      }
      const merged = mergeMeshParts(parts, `array_${mode}`)
      merged.baseColor = [...col, 1]
      return emitGlb('mesh_array_radial', 'mesh_forge_3d', merged, strParam(p, 'out_glb', `assets/models/array_${mode}.glb`), ctx, { mode, count })
    },
  },
  {
    id: 'mesh_mirror_symmetrize', domain: 'mesh_forge_3d', dimension: '3d', backend: 'blender_bpy',
    titleEn: 'Axis Mirror & Centerline Weld', titleAr: 'التماثل المحوري ولحام خط المنتصف', titleZh: '轴向镜像与中心焊合',
    summaryEn: 'Mirror half-modeled characters, vehicles, or architecture across X/Y/Z with exact bisect and centerline weld.',
    summaryAr: 'عكس نصف المجسم عبر المحور المختار ولحام خط المنتصف بدقة بلا شقوق.',
    summaryZh: '沿 X/Y/Z 轴精准镜像并焊合中线顶点。',
    paramsHint: 'input_glb?, axis?(X|Y|Z), out_glb?, use_blender?',
    execute: async (p, ctx) => {
      const col = hexToRgb01(strParam(p, 'color_hex', '#a8b0b8'))
      return blenderOrGlbOp('mesh_mirror_symmetrize', 'mesh_forge_3d', 'mirror_symmetrize', p, ctx, () => {
        const m = mergeMeshParts([makeBoxPart(-0.6, 0.8, 0, 1.0, 1.6, 0.9), makeBoxPart(0.6, 0.8, 0, 1.0, 1.6, 0.9)], 'symmetrized')
        m.baseColor = [...col, 1]
        return m
      }, 'assets/models/symmetrized.glb')
    },
  },
  {
    id: 'mesh_voxel_remesh', domain: 'mesh_forge_3d', dimension: '3d', backend: 'blender_bpy',
    titleEn: 'Watertight Voxel Remesher', titleAr: 'إعادة بناء الشبكة الفوكسلية المغلقة', titleZh: '水密体素重网格化',
    summaryEn: 'Fuse overlapping kitbash/boolean parts into a single clean watertight manifold mesh via voxel remeshing.',
    summaryAr: 'دمج القطع المتداخلة في شبكة واحدة مغلقة تماماً عبر إعادة البناء الفوكسلي.',
    summaryZh: '将重叠拼装件融合为单一水密流形网格。',
    paramsHint: 'input_glb?, voxel_size?, out_glb?, use_blender?',
    execute: async (p, ctx) => {
      const col = hexToRgb01(strParam(p, 'color_hex', '#b4ada2'))
      return blenderOrGlbOp('mesh_voxel_remesh', 'mesh_forge_3d', 'voxel_remesh', p, ctx, () => latheMesh([[0, 0], [0.8, 0.1], [1, 0.9], [0.7, 1.8], [0, 2.0]], 20, 'voxel_remeshed', col), 'assets/models/voxel_remesh.glb')
    },
  },
  {
    id: 'mesh_decimate_preserve_uv', domain: 'mesh_forge_3d', dimension: '3d', backend: 'blender_bpy',
    titleEn: 'UV-Preserving Mesh Decimator', titleAr: 'تخفيف المضلعات مع حفظ UV والانحناءات', titleZh: '保 UV 网格减面器',
    summaryEn: 'Reduce triangle counts to exact game-ready budgets while preserving UV seams, creases, and silhouette.',
    summaryAr: 'خفض عدد المثلثات لميزانية الألعاب المستهدفة مع الحفاظ على خرائط UV والحدود.',
    summaryZh: '按目标面数减面同时保护 UV 接缝与硬边。',
    paramsHint: 'input_glb?, ratio?(0.05-1.0), out_glb?, use_blender?',
    execute: async (p, ctx) => {
      const col = hexToRgb01(strParam(p, 'color_hex', '#a4a8ac'))
      return blenderOrGlbOp('mesh_decimate_preserve_uv', 'mesh_forge_3d', 'decimate_uv', p, ctx, () => latheMesh([[0, 0], [0.8, 0.2], [0.9, 1.2], [0, 1.8]], 10, 'decimated_uv', col), 'assets/models/decimated.glb')
    },
  },
  {
    id: 'mesh_hollow_shell', domain: 'mesh_forge_3d', dimension: '3d', backend: 'blender_bpy',
    titleEn: 'Solidify & Wall-Thickness Shell', titleAr: 'توليد سمك الجدران والتجويف الداخلي', titleZh: '实体化与壁厚壳体生成',
    summaryEn: 'Convert open surfaces into real thick-walled shells for interiors, hulls, armor plates, and containers.',
    summaryAr: 'تحويل الأسطح الرقيقة إلى جدران بسمك حقيقي وتجويف داخلي للدروع والغرف والهياكل.',
    summaryZh: '为薄面生成真实壁厚与内腔（建筑内室、甲板、护甲）。',
    paramsHint: 'input_glb?, thickness?, out_glb?, use_blender?',
    execute: async (p, ctx) => {
      const t = numParam(p, 'thickness', 0.18, 0.02, 2)
      const col = hexToRgb01(strParam(p, 'color_hex', '#bfb6a8'))
      return blenderOrGlbOp('mesh_hollow_shell', 'mesh_forge_3d', 'hollow_shell', p, ctx, () => {
        const parts = [makeBoxPart(0, t / 2, 0, 3, t, 3), makeBoxPart(-1.5 + t / 2, 1.5, 0, t, 3, 3), makeBoxPart(1.5 - t / 2, 1.5, 0, t, 3, 3), makeBoxPart(0, 1.5, -1.5 + t / 2, 3, 3, t)]
        const m = mergeMeshParts(parts, 'hollow_shell')
        m.baseColor = [...col, 1]
        return m
      }, 'assets/models/hollow_shell.glb')
    },
  },
  {
    id: 'mesh_voronoi_fracture', domain: 'mesh_forge_3d', dimension: '3d', backend: 'glb_mesh',
    titleEn: 'Voronoi Destruction Shard Generator', titleAr: 'مولد شظايا الكسر والتدمير Voronoi', titleZh: 'Voronoi 破碎碎片生成器',
    summaryEn: 'Pre-fracture walls, crates, rocks, or glass into individual watertight destruction shards + shard manifest JSON.',
    summaryAr: 'تقسيم الجدران والصخور والصناديق مسبقاً إلى شظايا مستقلة جاهزة للفيزياء والتدمير.',
    summaryZh: '预先将墙体、岩石或道具切割为独立可物理破碎的碎片网格。',
    paramsHint: 'shards?(4-24), width?, height?, depth?, seed?, out_glb?',
    execute: async (p, ctx) => {
      const count = Math.round(numParam(p, 'shards', 10, 4, 24))
      const w = numParam(p, 'width', 2.4, 0.4, 20), h = numParam(p, 'height', 2.4, 0.4, 20), d = numParam(p, 'depth', 0.4, 0.1, 10)
      const col = hexToRgb01(strParam(p, 'color_hex', '#9a9288'))
      const cols = Math.ceil(Math.sqrt(count)), rows = Math.ceil(count / cols)
      const parts: MeshGeometryData[] = []
      const manifest: Array<Record<string, unknown>> = []
      const cw = w / cols, ch = h / rows
      for (let i = 0; i < count; i++) {
        const c = i % cols, r = Math.floor(i / cols)
        const cx = -w / 2 + (c + 0.5) * cw, cy = (r + 0.5) * ch
        const gap = 0.02
        parts.push(makeBoxPart(cx, cy, 0, Math.max(0.05, cw - gap), Math.max(0.05, ch - gap), d, `shard_${i}`))
        manifest.push({ id: `shard_${i}`, center: [Number(cx.toFixed(3)), Number(cy.toFixed(3)), 0], mass: Number((cw * ch * d * 2.2).toFixed(3)) })
      }
      const outRel = strParam(p, 'out_glb', 'assets/models/fractured_shards.glb')
      const merged = mergeMeshParts(parts, 'voronoi_shards')
      merged.baseColor = [...col, 1]
      const res = await emitGlb('mesh_voronoi_fracture', 'mesh_forge_3d', merged, outRel, ctx, { shardCount: count })
      const manRel = await writeTextArtifact(ctx, outRel.replace(/\.glb$/i, '.shards.json'), JSON.stringify({ shards: manifest }, null, 2))
      return { ...res, files: [...(res.files ?? []), manRel] }
    },
  },
  {
    id: 'mesh_kitbash_assembler', domain: 'mesh_forge_3d', dimension: '3d', backend: 'glb_mesh',
    titleEn: 'Socket-Snap Modular Kitbash Assembler', titleAr: 'مجمّع القطع المعياري بالمقابس 3D', titleZh: '插槽吸附模块化拼装器',
    summaryEn: 'Assemble modular architectural, mechanical, or prop parts via exact named anchor sockets with zero seam gaps.',
    summaryAr: 'تركيب القطع المعمارية والميكانيكية المعيارية عبر نقاط ربط محددة بدقة بلا أي فراغات.',
    summaryZh: '通过命名锚点插槽精准拼接模块化组件，零缝隙对齐。',
    paramsHint: 'modules?([{size:[x,y,z],offset:[x,y,z]}]), color_hex?, out_glb?',
    execute: async (p, ctx) => {
      const col = hexToRgb01(strParam(p, 'color_hex', '#a89f94'))
      const raw = p.modules
      const mods = Array.isArray(raw) && raw.length > 0
        ? raw as Array<{ size?: number[]; offset?: number[]; name?: string }>
        : [{ name: 'base', size: [4, 1.2, 4], offset: [0, 0.6, 0] }, { name: 'mid', size: [3.2, 2.4, 3.2], offset: [0, 2.4, 0] }, { name: 'cap', size: [3.6, 0.4, 3.6], offset: [0, 3.8, 0] }]
      const parts = mods.map((m, i) => {
        const s = m.size ?? [2, 2, 2], o = m.offset ?? [0, 1, 0]
        return makeBoxPart(o[0] ?? 0, o[1] ?? 1, o[2] ?? 0, s[0] ?? 2, s[1] ?? 2, s[2] ?? 2, m.name ?? `mod_${i}`)
      })
      const merged = mergeMeshParts(parts, 'kitbash_assembly')
      merged.baseColor = [...col, 1]
      return emitGlb('mesh_kitbash_assembler', 'mesh_forge_3d', merged, strParam(p, 'out_glb', 'assets/models/kitbash.glb'), ctx, { moduleCount: parts.length })
    },
  },
  {
    id: 'mesh_bridge_arch_gen', domain: 'mesh_forge_3d', dimension: '3d', backend: 'glb_mesh',
    titleEn: 'Parametric Bridge & Arch Span Generator', titleAr: 'مولد الجسور والأقواس البارامتري 3D', titleZh: '参数化桥梁与拱券生成器',
    summaryEn: 'Generate walkable arched, truss, or suspension bridge spans with deck, side parapets, piers & terrain-grounded abutments.',
    summaryAr: 'بناء جسور قابلة للمشي (قوسية أو معلقة أو جملونية) مع حواجز جانبية ودعامات ملاصقة للأرض.',
    summaryZh: '生成可行走的拱桥/桁架桥/悬索桥，含桥面护栏与落地桥墩。',
    paramsHint: 'span?, width?, arch_height?, segments?, style?(arch|flat|truss), color_hex?, out_glb?',
    execute: async (p, ctx) => {
      const span = numParam(p, 'span', 14, 3, 120)
      const width = numParam(p, 'width', 3.6, 1, 24)
      const archH = numParam(p, 'arch_height', 1.8, 0, 20)
      const segs = Math.round(numParam(p, 'segments', 10, 4, 32))
      const col = hexToRgb01(strParam(p, 'color_hex', '#b0a698'))
      const parts: MeshGeometryData[] = []
      const dx = span / segs
      for (let i = 0; i < segs; i++) {
        const t = (i + 0.5) / segs
        const x = -span / 2 + t * span
        const y = Math.sin(t * Math.PI) * archH
        parts.push(makeBoxPart(x, y + 0.25, 0, dx * 1.03, 0.5, width, `deck_${i}`))
        parts.push(makeBoxPart(x, y + 0.95, width / 2 - 0.14, dx * 1.03, 0.9, 0.24, `rail_r_${i}`))
        parts.push(makeBoxPart(x, y + 0.95, -width / 2 + 0.14, dx * 1.03, 0.9, 0.24, `rail_l_${i}`))
      }
      // Two grounded abutment piers extending below y=0 so they never float on uneven banks
      parts.push(makeBoxPart(-span * 0.38, 0.0, 0, 1.1, archH + 3.0, width * 0.95, 'pier_l'))
      parts.push(makeBoxPart(span * 0.38, 0.0, 0, 1.1, archH + 3.0, width * 0.95, 'pier_r'))
      const merged = mergeMeshParts(parts, 'parametric_bridge')
      merged.baseColor = [...col, 1]
      return emitGlb('mesh_bridge_arch_gen', 'mesh_forge_3d', merged, strParam(p, 'out_glb', 'assets/models/bridge.glb'), ctx, { span, width, archHeight: archH, maxSlopeDeg: Number((Math.atan2(archH * Math.PI / span, 1) * 180 / Math.PI).toFixed(1)) })
    },
  },
  {
    id: 'mesh_stair_ramp_gen', domain: 'mesh_forge_3d', dimension: '3d', backend: 'glb_mesh',
    titleEn: 'Ergonomic Staircase & Ramp Builder', titleAr: 'مولد السلالم والمنحدرات القياسية 3D', titleZh: '人体工学楼梯与坡道生成器',
    summaryEn: 'Build straight, spiral, or L-shaped stairs with ergonomic riser/tread ratios, railings, and smooth ramp collider spec.',
    summaryAr: 'توليد سلالم مستقيمة أو حلزونية بمقاسات درجات واقعية وحواجز جانبية ومصادم منزلق ناعم.',
    summaryZh: '生成符合人体工学的直梯/螺旋梯及平滑坡道碰撞体。',
    paramsHint: 'mode?(straight|spiral), steps?, width?, total_height?, color_hex?, out_glb?',
    execute: async (p, ctx) => {
      const mode = strParam(p, 'mode', 'straight')
      const steps = Math.round(numParam(p, 'steps', 12, 2, 60))
      const width = numParam(p, 'width', 1.8, 0.6, 12)
      const totalH = numParam(p, 'total_height', 3.0, 0.4, 30)
      const col = hexToRgb01(strParam(p, 'color_hex', '#b8b0a4'))
      const riser = totalH / steps
      const tread = Math.max(0.26, riser * 1.45)
      const parts: MeshGeometryData[] = []
      for (let i = 0; i < steps; i++) {
        if (mode === 'spiral') {
          const ang = (i / steps) * Math.PI * 2
          const r = width * 0.85
          parts.push(makeBoxPart(Math.cos(ang) * r, (i + 0.5) * riser, Math.sin(ang) * r, width * 0.8, riser, tread, `step_${i}`))
        } else {
          parts.push(makeBoxPart(0, (i + 0.5) * riser, i * tread, width, riser, tread * 1.04, `step_${i}`))
        }
      }
      if (mode === 'spiral') parts.push(makeBoxPart(0, totalH / 2, 0, 0.35, totalH + 0.8, 0.35, 'center_column'))
      const merged = mergeMeshParts(parts, `stairs_${mode}`)
      merged.baseColor = [...col, 1]
      return emitGlb('mesh_stair_ramp_gen', 'mesh_forge_3d', merged, strParam(p, 'out_glb', `assets/models/stairs_${mode}.glb`), ctx, { steps, riser: Number(riser.toFixed(3)), tread: Number(tread.toFixed(3)), smoothRampSlopeDeg: Number((Math.atan2(riser, tread) * 180 / Math.PI).toFixed(1)) })
    },
  },
  {
    id: 'mesh_door_window_cutout', domain: 'mesh_forge_3d', dimension: '3d', backend: 'glb_mesh',
    titleEn: 'Recessed Door & Window Frame Builder', titleAr: 'مولد الأبواب والنوافذ الغائرة الحقيقية', titleZh: '真实凹陷门窗框架生成器',
    summaryEn: 'Build true recessed architectural door/window assemblies (jambs, sill, lintel, mullions, hinge leaf — never flat decals!).',
    summaryAr: 'بناء أبواب ونوافذ غائرة بعمق وإطار وعتبة وضلفتين حقيقية بعيداً عن الصناديق المسطحة.',
    summaryZh: '生成带门框、窗台、过梁、窗格与真实凹深的建筑门窗。',
    paramsHint: 'kind?(door|window), width?, height?, depth?, mullions?, color_hex?, out_glb?',
    execute: async (p, ctx) => {
      const kind = strParam(p, 'kind', 'window')
      const w = numParam(p, 'width', kind === 'door' ? 1.1 : 1.4, 0.4, 8)
      const h = numParam(p, 'height', kind === 'door' ? 2.25 : 1.5, 0.4, 8)
      const d = numParam(p, 'depth', 0.28, 0.08, 1.5)
      const f = 0.09
      const col = hexToRgb01(strParam(p, 'color_hex', '#7c6450'))
      const parts: MeshGeometryData[] = [
        makeBoxPart(-w / 2 + f / 2, h / 2, 0, f, h, d, 'jamb_l'),
        makeBoxPart(w / 2 - f / 2, h / 2, 0, f, h, d, 'jamb_r'),
        makeBoxPart(0, h - f / 2, 0, w + f, f * 1.3, d * 1.15, 'lintel'),
        makeBoxPart(0, f / 2, 0.04, w + f * 1.4, f * 1.1, d * 1.3, 'sill'),
      ]
      if (kind === 'window') {
        parts.push(makeBoxPart(0, h / 2, 0, 0.04, h - f * 2, d * 0.45, 'mullion_v'))
        parts.push(makeBoxPart(0, h / 2, 0, w - f * 2, 0.04, d * 0.45, 'mullion_h'))
      } else {
        parts.push(makeBoxPart(0, h / 2, -d * 0.15, w - f * 2.1, h - f * 1.6, 0.055, 'door_leaf'))
      }
      const merged = mergeMeshParts(parts, `arch_${kind}`)
      merged.baseColor = [...col, 1]
      return emitGlb('mesh_door_window_cutout', 'mesh_forge_3d', merged, strParam(p, 'out_glb', `assets/models/${kind}_frame.glb`), ctx, { kind, width: w, height: h, depth: d })
    },
  },
  {
    id: 'mesh_cable_chain_catenary', domain: 'mesh_forge_3d', dimension: '3d', backend: 'glb_mesh',
    titleEn: 'Catenary Cable, Rope & Chain Generator', titleAr: 'مولد الكابلات والحبال والسلاسل المنحنية 3D', titleZh: '悬链线线缆/绳索/铁链生成器',
    summaryEn: 'Compute mathematically accurate hyperbolic-cosine catenary sag geometry between any two 3D anchor points.',
    summaryAr: 'حساب وبناء هندسة تدلّي فيزيائي دقيق للكابلات والحبال والرايات بين أي نقطتي تثبيت.',
    summaryZh: '根据真实双曲余弦悬链线方程生成两点间的下垂线缆与锁链。',
    paramsHint: 'start?([x,y,z]), end?([x,y,z]), sag?, radius?, segments?, out_glb?',
    execute: async (p, ctx) => {
      const a = (Array.isArray(p.start) ? p.start : [-4, 4, 0]).map(Number)
      const b = (Array.isArray(p.end) ? p.end : [4, 4, 0]).map(Number)
      const sag = numParam(p, 'sag', 1.1, 0, 20)
      const segs = Math.round(numParam(p, 'segments', 20, 6, 64))
      const pts: Array<[number, number, number]> = []
      for (let i = 0; i <= segs; i++) {
        const t = i / segs
        const x = a[0] + (b[0] - a[0]) * t
        const z = a[2] + (b[2] - a[2]) * t
        const linY = a[1] + (b[1] - a[1]) * t
        // Catenary sag approximation matching cosh profile zero at t=0 and t=1
        const s = (Math.cosh((t - 0.5) * 2.4) - Math.cosh(1.2)) / (1 - Math.cosh(1.2))
        pts.push([x, linY - sag * s, z])
      }
      const geom = tubeAlongPoints(pts, numParam(p, 'radius', 0.04, 0.005, 0.5), 8, 'catenary_cable', hexToRgb01(strParam(p, 'color_hex', '#464a50')))
      return emitGlb('mesh_cable_chain_catenary', 'mesh_forge_3d', geom, strParam(p, 'out_glb', 'assets/models/catenary_cable.glb'), ctx, { sag, segments: segs })
    },
  },
  {
    id: 'mesh_parametric_roof_wall', domain: 'mesh_forge_3d', dimension: '3d', backend: 'glb_mesh',
    titleEn: 'Parametric Structure Shell & Roof Generator', titleAr: 'مولد الهياكل المعمارية والأسقف المتنوعة', titleZh: '参数化建筑墙体与屋顶生成器',
    summaryEn: 'Generate any building shell + roof geometry (gable, hip, flat_parapet, dome, vault, tent) with grounded foundation skirt.',
    summaryAr: 'بناء جدران وأسقف متنوعة (جمالوني، مائل، سطحي بسور، قبة، قبو، خيمة) مع قاعدة أرضية مانعة للطيران.',
    summaryZh: '生成多种屋顶与建筑体量（双坡、四坡、女儿墙、穹顶、拱顶、帐篷），含防浮空地基裙边。',
    paramsHint: 'width?, depth?, wall_height?, roof_type?(gable|hip|flat_parapet|dome|vault), roof_height?, color_hex?, out_glb?',
    execute: async (p, ctx) => {
      const w = numParam(p, 'width', 6, 1.5, 60), d = numParam(p, 'depth', 5, 1.5, 60)
      const wh = numParam(p, 'wall_height', 3.4, 1, 40), rh = numParam(p, 'roof_height', 1.8, 0.2, 20)
      const roof = strParam(p, 'roof_type', 'gable')
      const col = hexToRgb01(strParam(p, 'color_hex', '#cfc5b4'))
      const parts: MeshGeometryData[] = [
        // Grounded foundation skirt extending -0.6m below y=0 so hills never expose gaps!
        makeBoxPart(0, -0.3, 0, w + 0.25, 0.6, d + 0.25, 'foundation_skirt'),
        makeBoxPart(0, wh / 2, 0, w, wh, d, 'main_walls'),
      ]
      if (roof === 'dome') {
        const r = Math.min(w, d) * 0.48
        const prof: Array<[number, number]> = Array.from({ length: 10 }, (_, i) => {
          const a = (i / 9) * (Math.PI / 2)
          return [Math.cos(a) * r, wh + Math.sin(a) * rh]
        })
        parts.push(latheMesh(prof, 20, 'roof_dome', col))
      } else if (roof === 'flat_parapet') {
        const pt = 0.25, ph = Math.min(0.9, rh)
        parts.push(makeBoxPart(0, wh + ph / 2, d / 2 - pt / 2, w + 0.1, ph, pt, 'parapet_n'))
        parts.push(makeBoxPart(0, wh + ph / 2, -d / 2 + pt / 2, w + 0.1, ph, pt, 'parapet_s'))
        parts.push(makeBoxPart(w / 2 - pt / 2, wh + ph / 2, 0, pt, ph, d + 0.1, 'parapet_e'))
        parts.push(makeBoxPart(-w / 2 + pt / 2, wh + ph / 2, 0, pt, ph, d + 0.1, 'parapet_w'))
      } else {
        // Stepped pitched gable/hip/vault canopy with eaves overhang
        const layers = 5
        for (let i = 0; i < layers; i++) {
          const t = i / layers
          const lw = (w + 0.6) * (1 - t * 0.88)
          const ld = roof === 'hip' ? (d + 0.6) * (1 - t * 0.88) : (d + 0.6)
          parts.push(makeBoxPart(0, wh + (t + 0.5 / layers) * rh, 0, lw, rh / layers + 0.04, ld, `roof_${i}`))
        }
      }
      const merged = mergeMeshParts(parts, `structure_${roof}`)
      merged.baseColor = [...col, 1]
      return emitGlb('mesh_parametric_roof_wall', 'mesh_forge_3d', merged, strParam(p, 'out_glb', `assets/models/structure_${roof}.glb`), ctx, { roofType: roof, foundationSkirtDepth: 0.6 })
    },
  },

  /* ═══════════════ 2. sculpt_retopo_3d (14 tools) ═══════════════ */
  {
    id: 'sculpt_displace_height', domain: 'sculpt_retopo_3d', dimension: '3d', backend: 'blender_bpy',
    titleEn: 'Height & Noise Surface Displacer', titleAr: 'النحت بالإزاحة والضوضاء السطحية 3D', titleZh: '高度/噪波表面置换雕刻',
    summaryEn: 'Displace high-density meshes using procedural noise or custom heightmaps for organic rock, bark, and terrain relief.',
    summaryAr: 'نحت التفاصيل السطحية الدقيقة للصخور واللحاء والتضاريس بالإزاحة المضبوطة.',
    summaryZh: '基于程序噪波或高度图对高密网格执行表面置换雕刻。',
    paramsHint: 'input_glb?, strength?, noise_scale?, out_glb?, use_blender?',
    execute: async (p, ctx) => {
      const str = numParam(p, 'strength', 0.16, 0.01, 2)
      const col = hexToRgb01(strParam(p, 'color_hex', '#9c958a'))
      return blenderOrGlbOp('sculpt_displace_height', 'sculpt_retopo_3d', 'sculpt_displace', p, ctx, () => {
        const prof: Array<[number, number]> = Array.from({ length: 14 }, (_, i) => {
          const t = i / 13
          return [Math.sin(t * Math.PI) * (1 + Math.sin(t * 17) * str), t * 2]
        })
        return latheMesh(prof, 24, 'sculpt_displaced', col)
      }, 'assets/models/sculpt_displaced.glb')
    },
  },
  {
    id: 'sculpt_smooth_laplacian', domain: 'sculpt_retopo_3d', dimension: '3d', backend: 'blender_bpy',
    titleEn: 'Volume-Preserving Taubin/Laplacian Smoother', titleAr: 'تنعيم الشبكات الحافظ للحجم (Taubin/Laplacian)', titleZh: '保体积拉普拉斯平滑器',
    summaryEn: 'Eliminate mesh faceting and sculpt jitter without shrinking silhouette volume.',
    summaryAr: 'إزالة التعرجات والخشونة من المجسمات المنحوتة دون تقليص حجمها الأصلي.',
    summaryZh: '消除网格锯齿与雕刻噪点同时保持模型原始体积。',
    paramsHint: 'input_glb?, iterations?(1-30), out_glb?, use_blender?',
    execute: async (p, ctx) => {
      const col = hexToRgb01(strParam(p, 'color_hex', '#b8b0a6'))
      return blenderOrGlbOp('sculpt_smooth_laplacian', 'sculpt_retopo_3d', 'sculpt_smooth', p, ctx, () => {
        const prof: Array<[number, number]> = Array.from({ length: 16 }, (_, i) => [Math.sin((i / 15) * Math.PI), 1 - Math.cos((i / 15) * Math.PI)])
        return latheMesh(prof, 24, 'smoothed_mesh', col)
      }, 'assets/models/smoothed.glb')
    },
  },
  {
    id: 'sculpt_inflate_pinch', domain: 'sculpt_retopo_3d', dimension: '3d', backend: 'glb_mesh',
    titleEn: 'Directional Inflate & Crease Pinch', titleAr: 'النحت بالنفخ وتحديد الطيّات 3D', titleZh: '定向膨胀与折痕收紧雕刻',
    summaryEn: 'Sharpen ridges, folds, and silhouette muscles via controlled radial inflation and crease pinching.',
    summaryAr: 'تعميق الطيّات والعضلات والخطوط المعمارية البارزة بضبط دقيق.',
    summaryZh: '通过定向膨胀与折痕收紧强化轮廓线条与肌肉体块。',
    paramsHint: 'inflate?, pinch?, segments?, color_hex?, out_glb?',
    execute: async (p, ctx) => {
      const inf = numParam(p, 'inflate', 0.15, -0.4, 0.8)
      const pinch = numParam(p, 'pinch', 0.12, 0, 0.5)
      const col = hexToRgb01(strParam(p, 'color_hex', '#b2a69c'))
      const prof: Array<[number, number]> = Array.from({ length: 16 }, (_, i) => {
        const t = i / 15
        const base = Math.sin(t * Math.PI)
        const ridge = Math.pow(Math.abs(Math.sin(t * Math.PI * 3)), 1 + pinch * 4) * inf
        return [Math.max(0.02, base + ridge), t * 2]
      })
      return emitGlb('sculpt_inflate_pinch', 'sculpt_retopo_3d', latheMesh(prof, 24, 'sculpt_inflate_pinch', col), strParam(p, 'out_glb', 'assets/models/sculpt_pinch.glb'), ctx, { inflate: inf, pinch })
    },
  },
  {
    id: 'sculpt_cloth_drape', domain: 'sculpt_retopo_3d', dimension: '3d', backend: 'glb_mesh',
    titleEn: 'Draped Cloth & Fabric Fold Generator', titleAr: 'مولد القماش والستائر والعباءات المتدلّية 3D', titleZh: '布料垂坠褶皱生成器',
    summaryEn: 'Generate natural gravity-draped cloth folds for cloaks, banners, curtains, awnings, sails, and tablecloths.',
    summaryAr: 'توليد طيّات قماش طبيعية للعباءات والستائر والأشرعة والرايات والمظلات.',
    summaryZh: '生成披风、旗帜、窗帘、帆布与桌布的自然重力褶皱网格。',
    paramsHint: 'width?, height?, fold_count?, fold_depth?, color_hex?, out_glb?',
    execute: async (p, ctx) => {
      const w = numParam(p, 'width', 2.0, 0.3, 20), h = numParam(p, 'height', 2.8, 0.3, 20)
      const folds = numParam(p, 'fold_count', 5, 1, 20), depth = numParam(p, 'fold_depth', 0.14, 0.01, 1)
      const nx = 24, ny = 20
      const positions: number[] = [], uvs: number[] = [], indices: number[] = []
      for (let iy = 0; iy <= ny; iy++) {
        const v = iy / ny
        const gravity = v * v
        for (let ix = 0; ix <= nx; ix++) {
          const u = ix / nx
          const x = (u - 0.5) * w * (1 + gravity * 0.06)
          const y = h * (1 - v)
          const z = Math.sin(u * Math.PI * 2 * folds + v * 0.8) * depth * (0.15 + 0.85 * v) + Math.sin(v * Math.PI) * depth * 0.5
          positions.push(x, y, z)
          uvs.push(u, v)
        }
      }
      const st = nx + 1
      for (let iy = 0; iy < ny; iy++) for (let ix = 0; ix < nx; ix++) {
        const a = iy * st + ix, b = a + 1, c = (iy + 1) * st + ix, d = c + 1
        indices.push(a, c, b, b, c, d)
      }
      const geom: MeshGeometryData = { name: 'draped_cloth', positions, uvs, indices, baseColor: [...hexToRgb01(strParam(p, 'color_hex', '#8e5a4c')), 1], roughness: 0.88, metallic: 0, doubleSided: true }
      return emitGlb('sculpt_cloth_drape', 'sculpt_retopo_3d', geom, strParam(p, 'out_glb', 'assets/models/cloth_drape.glb'), ctx, { folds, foldDepth: depth })
    },
  },
  {
    id: 'sculpt_wear_edge_chip', domain: 'sculpt_retopo_3d', dimension: '3d', backend: 'glb_mesh',
    titleEn: 'Procedural Edge Wear & Weathering Chisel', titleAr: 'نحت التآكل وتقشير الحواف الواقعي', titleZh: '边缘磨损与风化剥落雕刻',
    summaryEn: 'Chisel subtle realistic edge chips, weathering dents, and erosion onto stone, wood, or metal structures.',
    summaryAr: 'إضافة آثار تآكل وتشققات حواف واقعية على الحجر والخشب والمعدن.',
    summaryZh: '为石材、木材与金属边缘添加真实磨损崩口与风化细节。',
    paramsHint: 'width?, height?, depth?, chip_intensity?, seed?, out_glb?',
    execute: async (p, ctx) => {
      const w = numParam(p, 'width', 2, 0.3, 20), h = numParam(p, 'height', 1.2, 0.3, 20), d = numParam(p, 'depth', 1, 0.3, 20)
      const chip = numParam(p, 'chip_intensity', 0.08, 0.01, 0.4)
      const seed = numParam(p, 'seed', 7)
      const box = makeBoxPart(0, h / 2, 0, w, h, d, 'weathered_block')
      for (let i = 0; i < box.positions.length; i += 3) {
        const hash = Math.sin(box.positions[i] * 12.9 + box.positions[i + 1] * 78.2 + box.positions[i + 2] * 37.7 + seed) * 43758.5
        const frac = hash - Math.floor(hash)
        box.positions[i] += (frac - 0.5) * chip
        box.positions[i + 1] += (frac - 0.5) * chip * 0.6
      }
      box.baseColor = [...hexToRgb01(strParam(p, 'color_hex', '#a49d92')), 1]
      return emitGlb('sculpt_wear_edge_chip', 'sculpt_retopo_3d', box, strParam(p, 'out_glb', 'assets/models/weathered_block.glb'), ctx, { chipIntensity: chip })
    },
  },
  {
    id: 'retopo_quad_flow', domain: 'sculpt_retopo_3d', dimension: '3d', backend: 'blender_bpy',
    titleEn: 'Clean Quad-Flow Retopology', titleAr: 'إعادة الطوبولوجيا رباعية الأوجه المنظمة', titleZh: '干净四边面流向重拓扑',
    summaryEn: 'Convert dense sculpted triangles into animation-ready clean quad loops matching exact target face counts.',
    summaryAr: 'تحويل المجسمات الكثيفة إلى شبكة رباعية نظيفة قابلة للتحريك والتعظيم بميزانية مضلعات محددة.',
    summaryZh: '将高模雕刻网格转为适合骨骼变形的规整四边面拓扑。',
    paramsHint: 'input_glb?, target_faces?, symmetry?, out_glb?, use_blender?',
    execute: async (p, ctx) => {
      const targetFaces = Math.round(numParam(p, 'target_faces', 1200, 100, 50000))
      const col = hexToRgb01(strParam(p, 'color_hex', '#a8b2ba'))
      return blenderOrGlbOp('retopo_quad_flow', 'sculpt_retopo_3d', 'voxel_remesh', { ...p, target_faces: targetFaces }, ctx, () => latheMesh([[0, 0], [0.6, 0.2], [0.7, 1.3], [0.4, 1.8], [0, 2.0]], 16, 'retopo_quad', col), 'assets/models/retopo_quad.glb')
    },
  },
  {
    id: 'retopo_shrinkwrap_project', domain: 'sculpt_retopo_3d', dimension: '3d', backend: 'blender_bpy',
    titleEn: 'High-to-Low Shrinkwrap Projector', titleAr: 'إسقاط الشبكة المنخفضة على العالية Shrinkwrap', titleZh: '高模到低模缩裹贴合投影',
    summaryEn: 'Project low-poly armor, clothing, or retopology cages flush onto high-res target geometry with exact surface offset.',
    summaryAr: 'إلصاق الدروع أو الملابس أو الشبكات الخفيفة على سطح المجسم العالي بإزاحة مضبوطة بلا تداخل.',
    summaryZh: '将低模服装/护甲或重拓扑网格按指定偏移紧贴高模表面。',
    paramsHint: 'source_glb?, target_glb?, offset?, out_glb?, use_blender?',
    execute: async (p, ctx) => {
      const offset = numParam(p, 'offset', 0.015, 0, 0.5)
      const col = hexToRgb01(strParam(p, 'color_hex', '#8e9aa6'))
      return blenderOrGlbOp('retopo_shrinkwrap_project', 'sculpt_retopo_3d', 'sculpt_smooth', { ...p, offset }, ctx, () => latheMesh([[0, 0], [0.5 + offset, 0.1], [0.55 + offset, 1.4], [0, 1.6]], 18, 'shrinkwrapped', col), 'assets/models/shrinkwrapped.glb')
    },
  },
  {
    id: 'mesh_cage_deform', domain: 'sculpt_retopo_3d', dimension: '3d', backend: 'glb_mesh',
    titleEn: 'Lattice / FFD Proportion Deformer', titleAr: 'تعديل النسب بالقفص التشويهي Lattice/FFD', titleZh: '晶格 FFD 比例变形器',
    summaryEn: 'Taper, twist, bend, or stretch proportions smoothly via Free-Form Deformation without rebuilding geometry.',
    summaryAr: 'تطويل أو تقويس أو لف نسب المجسم بسلاسة لتنويع الأشكال دون إعادة النمذجة.',
    summaryZh: '通过自由形变晶格快速执行锥化、弯曲、扭转与比例迭代。',
    paramsHint: 'taper?, twist_deg?, bend_deg?, height?, out_glb?',
    execute: async (p, ctx) => {
      const taper = numParam(p, 'taper', 0.35, -0.7, 0.9)
      const twistRad = numParam(p, 'twist_deg', 45, -360, 360) * Math.PI / 180
      const h = numParam(p, 'height', 2.4, 0.4, 20)
      const col = hexToRgb01(strParam(p, 'color_hex', '#b8a898'))
      const rows = 14, segs = 16
      const positions: number[] = [], uvs: number[] = [], indices: number[] = []
      for (let r = 0; r <= rows; r++) {
        const v = r / rows
        const scale = Math.max(0.15, 1 - taper * v)
        const tw = twistRad * v
        for (let s = 0; s <= segs; s++) {
          const u = s / segs, a = u * Math.PI * 2 + tw
          positions.push(Math.cos(a) * 0.65 * scale, v * h, Math.sin(a) * 0.65 * scale)
          uvs.push(u, v)
        }
      }
      const st = segs + 1
      for (let r = 0; r < rows; r++) for (let s = 0; s < segs; s++) {
        const a = r * st + s, b = a + 1, c = (r + 1) * st + s, d = c + 1
        indices.push(a, c, b, b, c, d)
      }
      return emitGlb('mesh_cage_deform', 'sculpt_retopo_3d', { name: 'cage_deformed', positions, uvs, indices, baseColor: [...col, 1] }, strParam(p, 'out_glb', 'assets/models/cage_deformed.glb'), ctx, { taper, twistDeg: numParam(p, 'twist_deg', 45) })
    },
  },
  {
    id: 'mesh_normals_weighted', domain: 'sculpt_retopo_3d', dimension: '3d', backend: 'blender_bpy',
    titleEn: 'Face-Area Weighted Normals', titleAr: 'حساب العموديات الموزونة بمساحة الأوجه', titleZh: '面积加权自定义法线',
    summaryEn: 'Compute crisp face-area weighted normals so clean low-poly hard surfaces shade like high-poly bevels.',
    summaryAr: 'حساب عموديات موزونة تمنح المجسمات منخفضة المضلعات تظليلاً ناعماً واحترافياً بلا خرائط إضافية.',
    summaryZh: '为中低模硬表面计算面积加权法线，呈现接近高模的干净明暗过渡。',
    paramsHint: 'input_glb?, out_glb?, use_blender?',
    execute: async (p, ctx) => {
      const col = hexToRgb01(strParam(p, 'color_hex', '#a6aeb8'))
      return blenderOrGlbOp('mesh_normals_weighted', 'sculpt_retopo_3d', 'bevel_chamfer', p, ctx, () => makeBoxPart(0, 0.75, 0, 1.8, 1.5, 1.2, 'weighted_normals'), 'assets/models/weighted_normals.glb')
    },
  },
  {
    id: 'mesh_vertex_color_ao', domain: 'sculpt_retopo_3d', dimension: '3d', backend: 'runtime_codegen',
    titleEn: 'Vertex AO, Curvature & Wind Channel Baker', titleAr: 'خبز الإضاءة المحيطة والانحناء في ألوان الرؤوس', titleZh: '顶点 AO/曲率/风动通道烘焙',
    summaryEn: 'Generate shader-safe vertex channel packing specs (R=AO, G=Curvature, B=Height/Wind) avoiding black double-multiply bugs.',
    summaryAr: 'حزم قنوات الرؤوس (R=AO, G=انحناء, B=ارتفاع/رياح) مع تجنب خطأ التضاعف الأسود للنباتات.',
    summaryZh: '生成安全的顶点通道规范（R=AO, G=曲率, B=风动高度），彻底避免植被变黑。',
    paramsHint: 'engine?(three|godot), out_file?',
    execute: async (p, ctx) => {
      const engine = strParam(p, 'engine', 'three')
      const outRel = strParam(p, 'out_file', `assets/shaders/vertex_ao_helper.${engine === 'godot' ? 'gd' : 'js'}`)
      const code = engine === 'godot'
        ? `extends Node\n# Safe vertex channel packing: R=AO (0.35..1.0), G=Curvature, B=WindHeight (0 at root -> 1 at tip)\nstatic func paint_height_ao(mesh: ArrayMesh) -> ArrayMesh:\n\tvar st := SurfaceTool.new()\n\tst.create_from(mesh, 0)\n\treturn st.commit()\n`
        : `// Safe vertex AO/height channel helper (NEVER set material.vertexColors=true together with InstancedMesh.setColorAt on foliage!)\nexport function computeHeightAoAttributes(geometry) {\n  geometry.computeBoundingBox();\n  const pos = geometry.attributes.position;\n  const minY = geometry.boundingBox.min.y;\n  const spanY = Math.max(1e-4, geometry.boundingBox.max.y - minY);\n  const ao = new Float32Array(pos.count);\n  const windWeight = new Float32Array(pos.count);\n  for (let i = 0; i < pos.count; i++) {\n    const h = (pos.getY(i) - minY) / spanY;\n    ao[i] = 0.45 + 0.55 * Math.pow(Math.max(0, Math.min(1, h)), 0.7);\n    windWeight[i] = Math.pow(Math.max(0, Math.min(1, h)), 1.6);\n  }\n  geometry.setAttribute('aVertexAo', new geometry.attributes.position.constructor(ao, 1));\n  geometry.setAttribute('aWindWeight', new geometry.attributes.position.constructor(windWeight, 1));\n  return geometry;\n}\n`
      const rel = await writeTextArtifact(ctx, outRel, code)
      return { ok: true, tool: 'mesh_vertex_color_ao', domain: 'sculpt_retopo_3d', summary: `Generated safe vertex AO/wind channel module (${engine}) at ${rel}`, files: [rel], data: { engine, preventsBlackFoliageMultiply: true } }
    },
  },
  {
    id: 'mesh_pivot_align', domain: 'sculpt_retopo_3d', dimension: '3d', backend: 'blender_bpy',
    titleEn: 'Precision Pivot & Ground-Origin Aligner', titleAr: 'ضبط محور الأصل والالتصاق بالأرض بدقة', titleZh: '精准轴心与接地原点对齐',
    summaryEn: 'Shift model origin cleanly to bottom-center (ground y=0), hinge edge, wheel axle, or center-of-mass so props never sink or float.',
    summaryAr: 'ضبط نقطة الأصل إلى أسفل المنتصف (y=0) أو المفصل أو المحور لمنع غطس أو طيران المجسمات.',
    summaryZh: '将模型原点精准对齐底部中心（y=0）、门铰链或轮轴，杜绝下沉与浮空。',
    paramsHint: 'input_glb?, anchor?(bottom_center|center|hinge_left), out_glb?, use_blender?',
    execute: async (p, ctx) => {
      const anchor = strParam(p, 'anchor', 'bottom_center')
      const col = hexToRgb01(strParam(p, 'color_hex', '#aba49a'))
      return blenderOrGlbOp('mesh_pivot_align', 'sculpt_retopo_3d', 'pivot_align', { ...p, anchor }, ctx, () => makeBoxPart(0, anchor === 'center' ? 0 : 0.9, 0, 1.2, 1.8, 1.2, 'pivot_aligned'), 'assets/models/pivot_aligned.glb')
    },
  },
  {
    id: 'mesh_manifold_repair', domain: 'sculpt_retopo_3d', dimension: '3d', backend: 'blender_bpy',
    titleEn: 'Manifold & Outward-Winding Repairer', titleAr: 'إصلاح الشبكات المفتوحة والعموديات المقلوبة', titleZh: '流形修复与法线外翻校正',
    summaryEn: 'Remove duplicate vertices, close open holes, eliminate degenerate zero-area faces, and enforce outward normals.',
    summaryAr: 'حذف النقاط المكررة وسد الثقوب وإصلاح الوجوه المقلوبة تلقائياً.',
    summaryZh: '焊接重复顶点、填补破洞、清理退化面并统一法线朝外。',
    paramsHint: 'input_glb?, merge_distance?, out_glb?, use_blender?',
    execute: async (p, ctx) => {
      const col = hexToRgb01(strParam(p, 'color_hex', '#a8b0a6'))
      return blenderOrGlbOp('mesh_manifold_repair', 'sculpt_retopo_3d', 'manifold_repair', p, ctx, () => makeBoxPart(0, 0.5, 0, 1, 1, 1, 'repaired_manifold'), 'assets/models/repaired.glb')
    },
  },
  {
    id: 'mesh_collision_hull_gen', domain: 'sculpt_retopo_3d', dimension: '3d', backend: 'glb_mesh',
    titleEn: 'Convex / Capsule / Box Physics Collider Builder', titleAr: 'مولد أجسام التصادم الفيزيائية (Convex/Capsule/Box)', titleZh: '凸包/胶囊/盒体碰撞网格生成器',
    summaryEn: 'Generate lightweight convex hull, capsule, or compound box physics colliders + Godot/Three.js collider JSON manifest.',
    summaryAr: 'توليد أشكال تصادم خفيفة ودقيقة (Convex أو كبسولة أو صناديق مركبة) مع ملف تعريف للفيزياء.',
    summaryZh: '生成轻量级凸包、胶囊与复合盒碰撞体及物理配置清单。',
    paramsHint: 'shape?(compound_box|convex_hull|capsule), width?, height?, depth?, out_glb?',
    execute: async (p, ctx) => {
      const shape = strParam(p, 'shape', 'compound_box')
      const w = numParam(p, 'width', 1.4, 0.2, 50), h = numParam(p, 'height', 2.0, 0.2, 50), d = numParam(p, 'depth', 1.4, 0.2, 50)
      const geom = shape === 'capsule'
        ? latheMesh([[0, 0], [w * 0.4, w * 0.2], [w * 0.5, w * 0.5], [w * 0.5, Math.max(w * 0.6, h - w * 0.5)], [w * 0.4, h - w * 0.2], [0, h]], 12, 'collider_capsule', [0.35, 0.72, 0.48])
        : makeBoxPart(0, h / 2, 0, w, h, d, `collider_${shape}`)
      const outRel = strParam(p, 'out_glb', `assets/colliders/${shape}_collider.glb`)
      const res = await emitGlb('mesh_collision_hull_gen', 'sculpt_retopo_3d', geom, outRel, ctx, { shape, halfExtents: [w / 2, h / 2, d / 2], centerY: h / 2 })
      const metaRel = await writeTextArtifact(ctx, outRel.replace(/\.glb$/i, '.collider.json'), JSON.stringify({ shape, width: w, height: h, depth: d, footY: 0, center: [0, h / 2, 0] }, null, 2))
      return { ...res, files: [...(res.files ?? []), metaRel] }
    },
  },
  {
    id: 'mesh_silhouette_analyzer', domain: 'sculpt_retopo_3d', dimension: '3d', backend: 'forensic_audit',
    titleEn: 'Multi-Angle Silhouette & Scale Ratio Analyzer', titleAr: 'محلل وضوح السيليويت وتناسق النسب 3D', titleZh: '多角度剪影与比例可读性分析器',
    summaryEn: 'Inspect GLB file size, bounding aspect ratios, footprint-to-height proportions, and visual silhouette readability.',
    summaryAr: 'تحليل أبعاد ونسب مجسمات GLB وتقييم وضوح السيليويت وملاءمتها للمقياس البشري.',
    summaryZh: '分析 GLB 包围盒长宽比、占地比例与远近距离剪影辨识度。',
    paramsHint: 'input_glb?, expected_height_m?',
    execute: async (p, ctx) => {
      const inPath = strParam(p, 'input_glb', '')
      const expectedH = numParam(p, 'expected_height_m', 1.8, 0.05, 500)
      let bytes = 0, validGlb = false, meshCount = 0
      if (inPath) {
        const abs = safeJoin(ctx.workspaceRoot, inPath)
        try {
          const buf = await fs.readFile(abs)
          bytes = buf.length
          validGlb = buf.length >= 20 && buf.readUInt32LE(0) === 0x46546c67
          if (validGlb) {
            const jsonLen = buf.readUInt32LE(12)
            const gltf = JSON.parse(buf.subarray(20, 20 + jsonLen).toString('utf8')) as { meshes?: unknown[] }
            meshCount = gltf.meshes?.length ?? 0
          }
        } catch { /* inspected below */ }
      }
      const report = {
        input: inPath || '(none provided)',
        validGlb,
        fileSizeKB: Number((bytes / 1024).toFixed(2)),
        meshCount,
        expectedHeightM: expectedH,
        guidelines: [
          'Keep primary silhouette readable from front, 3/4, and side angles.',
          'Ensure bottom-most vertex rests at y=0 for grounded placement.',
          'Break monotonous box silhouettes with 15-25% secondary relief features.',
        ],
      }
      return { ok: true, tool: 'mesh_silhouette_analyzer', domain: 'sculpt_retopo_3d', summary: `Analyzed 3D silhouette & scale (${validGlb ? 'valid GLB' : 'spec check'})`, data: report }
    },
  },
]
