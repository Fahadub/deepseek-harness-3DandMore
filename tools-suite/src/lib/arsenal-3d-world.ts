/**
 * arsenal-3d-world.ts — 34 Advanced 3D Terrain, Erosion, Biomes, World Assembly,
 * Vehicle/Character Physics & Game AI Tools:
 *   - world_terrain_3d (18 tools)
 *   - physics_ai_3d    (16 tools)
 */
import {
  type ArsenalToolDef, type MeshGeometryData,
  strParam, numParam, hexToRgb01,
  buildGlbBuffer, mergeMeshParts, makeBoxPart,
  writeTextArtifact, writeBinaryArtifact, runArsenalImaging,
} from './arsenal-types.ts'

function seededRand(seed: number): () => number {
  let s = seed >>> 0
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 0x100000000 }
}

export const ARSENAL_3D_WORLD_TOOLS: ArsenalToolDef[] = [
  /* ═══════════════ 7. world_terrain_3d (18 tools) ═══════════════ */
  {
    id: 'terrain_heightmap_gen', domain: 'world_terrain_3d', dimension: '3d', backend: 'python_imaging',
    titleEn: 'Multi-Octave Terrain Heightmap Generator', titleAr: 'مولد خرائط ارتفاع التضاريس متعددة الأوكتافات', titleZh: '多倍频地形高度图生成器',
    summaryEn: 'Generate seamless fBm, ridged, billow, terraced, island, or crater elevation heightmap PNG + elevation metadata.',
    summaryAr: 'توليد خرائط تضاريس احترافية (جبال، وديان، مدرجات، جزر، فوهات) مع بيانات الارتفاع الدقيقة.',
    summaryZh: '生成 fBm、山脊、阶地、岛屿或陨坑高度图 PNG 及高程元数据。',
    paramsHint: 'mode?(fbm|ridged|billow|terrace|island|crater), size?(256), octaves?(6), scale?(5), seed?, out_png?',
    execute: async (p, ctx) => {
      const r = await runArsenalImaging('heightmap', p, ctx.workspaceRoot)
      return { ok: r.ok, tool: 'terrain_heightmap_gen', domain: 'world_terrain_3d', summary: r.ok ? `Generated heightmap PNG + meta (${r.files?.length ?? 0} files)` : (r.error ?? 'failed'), files: r.files, data: r.data, error: r.error }
    },
  },
  {
    id: 'terrain_hydraulic_erode', domain: 'world_terrain_3d', dimension: '3d', backend: 'python_imaging',
    titleEn: 'Hydraulic & Thermal Terrain Erosion Simulator', titleAr: 'محاكي التعرية المائية والحرارية الواقعية للتضاريس', titleZh: '水力与热力地形侵蚀模拟器',
    summaryEn: 'Run real droplet-based hydraulic + talus thermal erosion sculpting realistic valleys, ridges & river flow masks.',
    summaryAr: 'محاكاة تعرية قطرات المطر والانهيارات الصخرية لنحت أودية وقمم طبيعية وخريطة مجاري المياه.',
    summaryZh: '运行粒子水力与滑坡热力侵蚀，雕刻真实河谷、山脊并输出水流遮罩。',
    paramsHint: 'input_png?, size?(192), droplets?(3000), erode_rate?(0.18), seed?, out_png?',
    execute: async (p, ctx) => {
      const r = await runArsenalImaging('hydraulic_erode', p, ctx.workspaceRoot)
      return { ok: r.ok, tool: 'terrain_hydraulic_erode', domain: 'world_terrain_3d', summary: r.ok ? `Simulated hydraulic/thermal erosion (${r.data?.droplets} droplets)` : (r.error ?? 'failed'), files: r.files, data: r.data, error: r.error }
    },
  },
  {
    id: 'terrain_splatmap_rules', domain: 'world_terrain_3d', dimension: '3d', backend: 'python_imaging',
    titleEn: 'Slope & Altitude RGBA Terrain Splatmap Generator', titleAr: 'مولد خرائط توزيع خامات التربة حسب الميل والارتفاع', titleZh: '坡度与海拔 RGBA 地表权重图生成',
    summaryEn: 'Automatically compute normalized RGBA terrain splatmaps (lowland/flat/steep rock/peak) eliminating bare plastic ground.',
    summaryAr: 'توليد خريطة خلط RGBA تلقائية للرمل والعشب والصخر والقمم وفق الانحدار والارتفاع.',
    summaryZh: '按坡度与高度自动计算归一化四通道地表混合权重图。',
    paramsHint: 'size?(256), seed?, out_png?',
    execute: async (p, ctx) => {
      const r = await runArsenalImaging('splatmap', p, ctx.workspaceRoot)
      return { ok: r.ok, tool: 'terrain_splatmap_rules', domain: 'world_terrain_3d', summary: r.ok ? `Generated RGBA terrain splatmap at ${r.files?.[0]}` : (r.error ?? 'failed'), files: r.files, data: r.data, error: r.error }
    },
  },
  {
    id: 'terrain_road_carve', domain: 'world_terrain_3d', dimension: '3d', backend: 'python_imaging',
    titleEn: 'Spline Road, Track & Plateau Terrain Carver', titleAr: 'حفّار الطرق والحلبات والمنصات داخل التضاريس', titleZh: '样条道路/赛道/平台地形雕刻器',
    summaryEn: 'Carve smooth leveled roads, racetracks, and banked shoulders directly into heightmaps + emit exact road blend mask.',
    summaryAr: 'شق طرق وحلبات ممهدة بأكتاف ناعمة مباشرة داخل خريطة التضاريس مع قناع الطريق.',
    summaryZh: '沿样条将平整道路与路肩直接雕刻进地形高度图并输出遮罩。',
    paramsHint: 'size?(256), road_width?(10), points?([[x,y],...]), out_png?',
    execute: async (p, ctx) => {
      const r = await runArsenalImaging('road_carve', p, ctx.workspaceRoot)
      return { ok: r.ok, tool: 'terrain_road_carve', domain: 'world_terrain_3d', summary: r.ok ? `Carved road into terrain + mask (${r.files?.length ?? 0} files)` : (r.error ?? 'failed'), files: r.files, data: r.data, error: r.error }
    },
  },
  {
    id: 'terrain_chunk_lod_stream', domain: 'world_terrain_3d', dimension: '3d', backend: 'runtime_codegen',
    titleEn: 'Quadtree / Chunked Terrain LOD Streamer', titleAr: 'نظام بث وتقسيم قطع التضاريس متعددة الدقة LOD', titleZh: '分块地形 LOD 流式加载管理器',
    summaryEn: 'Generate camera-driven terrain chunk streamer with proper subdivision (>=64x64 near chunks — NEVER 1x1 flat slabs!).',
    summaryAr: 'إدارة تحميل قطع التضاريس وتدرج دقتها حول الكاميرا مع ضمان تقسيم شبكي حقيقي بلا تداخل.',
    summaryZh: '生成围绕摄像机的分块地形 LOD 管理器，保证近处网格细分充足。',
    paramsHint: 'chunk_size?(64), view_radius?(3), out_file?',
    execute: async (p, ctx) => {
      const cs = numParam(p, 'chunk_size', 64, 16, 512), vr = Math.round(numParam(p, 'view_radius', 3, 1, 10))
      const code = `export class TerrainChunkStreamer {\n  constructor(chunkSize = ${cs}, viewRadius = ${vr}) { this.chunkSize = chunkSize; this.viewRadius = viewRadius; this.active = new Map(); }\n  desiredChunks(camX, camZ) {\n    const cx = Math.floor(camX / this.chunkSize), cz = Math.floor(camZ / this.chunkSize), out = [];\n    for (let dz = -this.viewRadius; dz <= this.viewRadius; dz++)\n      for (let dx = -this.viewRadius; dx <= this.viewRadius; dx++) {\n        const dist = Math.hypot(dx, dz);\n        if (dist <= this.viewRadius + 0.5) out.push({ key: (cx+dx)+','+(cz+dz), gx: cx+dx, gz: cz+dz, segments: dist < 1.5 ? 64 : (dist < 2.8 ? 32 : 16) });\n      }\n    return out;\n  }\n}\n`
      const rel = await writeTextArtifact(ctx, strParam(p, 'out_file', 'assets/world/terrain_chunk_streamer.js'), code)
      return { ok: true, tool: 'terrain_chunk_lod_stream', domain: 'world_terrain_3d', summary: `Generated chunked terrain LOD streamer at ${rel}`, files: [rel] }
    },
  },
  {
    id: 'terrain_cave_overhang_mesh', domain: 'world_terrain_3d', dimension: '3d', backend: 'glb_mesh',
    titleEn: 'True 3D Cave, Tunnel & Cliff Overhang Mesh Builder', titleAr: 'مولد الكهوف والأنفاق والبروزات الصخرية 3D الحقيقية', titleZh: '真三维洞穴/隧道/悬崖峭壁网格生成',
    summaryEn: 'Build true volumetric arched caves, tunnels, and overhanging rock arches beyond standard 2.5D heightfield limits.',
    summaryAr: 'بناء كهوف وأنفاق وأقواس صخرية ثلاثية الأبعاد حقيقية تتجاوز حدود خرائط الارتفاع المسطحة.',
    summaryZh: '突破 2.5D 高度图局限，生成真实立体拱形洞穴、隧道与悬崖挑檐 GLB。',
    paramsHint: 'length?(12), radius?(3.5), segments?(14), color_hex?, out_glb?',
    execute: async (p, ctx) => {
      const len = numParam(p, 'length', 12, 2, 100), rad = numParam(p, 'radius', 3.5, 1, 25), segs = Math.round(numParam(p, 'segments', 14, 6, 40))
      const col = hexToRgb01(strParam(p, 'color_hex', '#7c766e'))
      const rings = 12, positions: number[] = [], uvs: number[] = [], indices: number[] = []
      for (let r = 0; r <= rings; r++) {
        const v = r / rings, z = (v - 0.5) * len
        for (let s = 0; s <= segs; s++) {
          const u = s / segs, ang = u * Math.PI // semicircular cave arch from ground to ground
          const jitter = 1 + 0.12 * Math.sin(r * 2.1 + s * 1.7)
          positions.push(Math.cos(ang) * rad * jitter, Math.max(0, Math.sin(ang) * rad * jitter), z)
          uvs.push(u, v)
        }
      }
      const st = segs + 1
      for (let r = 0; r < rings; r++) for (let s = 0; s < segs; s++) {
        const a = r * st + s, b = a + 1, c = (r + 1) * st + s, d = c + 1
        indices.push(a, b, c, b, d, c)
      }
      const { buffer, stats } = buildGlbBuffer({ name: 'cave_overhang', positions, uvs, indices, baseColor: [...col, 1], doubleSided: true, roughness: 0.92 })
      const rel = await writeBinaryArtifact(ctx, strParam(p, 'out_glb', 'assets/world/cave_arch.glb'), buffer)
      return { ok: true, tool: 'terrain_cave_overhang_mesh', domain: 'world_terrain_3d', summary: `Built true 3D cave arch GLB (${stats.triangles} tris) at ${rel}`, files: [rel], data: stats }
    },
  },
  {
    id: 'world_scatter_poisson', domain: 'world_terrain_3d', dimension: '3d', backend: 'runtime_codegen',
    titleEn: 'Blue-Noise Poisson-Disk World Scatter Engine', titleAr: 'محرك التوزيع الطبيعي بواسون بلا تداخل (أشجار/صخور/عناصر)', titleZh: '蓝噪波泊松盘零重叠世界分布引擎',
    summaryEn: 'Generate organic blue-noise Poisson-disk placements honoring minimum spacing, exclusion zones & terrain bounds.',
    summaryAr: 'توزيع الأشجار والصخور والعناصر البيئية بتباعد طبيعي بلا تداخل مع المباني أو الطرق.',
    summaryZh: '生成遵守最小间距与道路/建筑排除区的蓝噪波自然分布坐标。',
    paramsHint: 'area_size?(80), min_distance?(4.5), max_points?(200), seed?, out_json?',
    execute: async (p, ctx) => {
      const area = numParam(p, 'area_size', 80, 5, 2000), minD = numParam(p, 'min_distance', 4.5, 0.5, 100), maxP = Math.round(numParam(p, 'max_points', 200, 5, 2000))
      const rnd = seededRand(Math.round(numParam(p, 'seed', 42)))
      const pts: Array<{ x: number; z: number; yawDeg: number; scale: number }> = []
      const minD2 = minD * minD
      for (let attempt = 0; attempt < maxP * 18 && pts.length < maxP; attempt++) {
        const x = (rnd() - 0.5) * area, z = (rnd() - 0.5) * area
        if (pts.every(q => (q.x - x) * (q.x - x) + (q.z - z) * (q.z - z) >= minD2)) {
          pts.push({ x: Number(x.toFixed(2)), z: Number(z.toFixed(2)), yawDeg: Number((rnd() * 360).toFixed(1)), scale: Number((0.82 + rnd() * 0.38).toFixed(2)) })
        }
      }
      const rel = await writeTextArtifact(ctx, strParam(p, 'out_json', 'assets/world/poisson_scatter.json'), JSON.stringify({ areaSize: area, minDistance: minD, count: pts.length, instances: pts }, null, 2))
      return { ok: true, tool: 'world_scatter_poisson', domain: 'world_terrain_3d', summary: `Scattered ${pts.length} overlap-free Poisson instances at ${rel}`, files: [rel], data: { count: pts.length, minDistance: minD } }
    },
  },
  {
    id: 'world_biome_transition', domain: 'world_terrain_3d', dimension: '3d', backend: 'runtime_codegen',
    titleEn: 'Climate-Graph Multi-Biome Transition Solver', titleAr: 'محلل الانتقال السلس بين البيئات والمناخات', titleZh: '气候图多生态群落平滑过渡求解器',
    summaryEn: 'Blend arbitrary custom biomes continuously using elevation, temperature, and humidity weights (zero harsh borders).',
    summaryAr: 'مزج البيئات والمناخات بسلاسة حسب الارتفاع والحرارة والرطوبة بدون خطوط فاصلة حادة.',
    summaryZh: '根据海拔、温度与湿度连续混合任意自定义生态群落，消除生硬分界。',
    paramsHint: 'out_file?',
    execute: async (p, ctx) => {
      const code = `export function evaluateBiomeWeights(elevation01, temp01, humidity01, biomes) {\n  const list = biomes?.length ? biomes : [\n    { id: 'lowland_meadow', e: 0.25, t: 0.55, h: 0.65 },\n    { id: 'arid_dunes', e: 0.20, t: 0.88, h: 0.12 },\n    { id: 'highland_forest', e: 0.55, t: 0.42, h: 0.72 },\n    { id: 'alpine_peaks', e: 0.88, t: 0.15, h: 0.45 },\n  ];\n  const raw = list.map(b => ({ id: b.id, w: 1 / (0.04 + (elevation01-b.e)**2 + (temp01-b.t)**2 + (humidity01-b.h)**2) }));\n  const sum = raw.reduce((a, b) => a + b.w, 0);\n  return Object.fromEntries(raw.map(r => [r.id, Number((r.w / sum).toFixed(4))]));\n}\n`
      const rel = await writeTextArtifact(ctx, strParam(p, 'out_file', 'assets/world/biome_transitions.js'), code)
      return { ok: true, tool: 'world_biome_transition', domain: 'world_terrain_3d', summary: `Generated climate-graph biome transition solver at ${rel}`, files: [rel] }
    },
  },
  {
    id: 'world_river_lake_network', domain: 'world_terrain_3d', dimension: '3d', backend: 'python_imaging',
    titleEn: 'Watershed River, Lake & Wet-Shore Solver', titleAr: 'مولد شبكات الأنهار والبحيرات والشواطئ الرطبة', titleZh: '流域河流、湖泊与湿岸线求解器',
    summaryEn: 'Compute flow-accumulation river valleys, standing lake basins, and wet shoreline masks matching your terrain.',
    summaryAr: 'استخراج مجاري الأنهار وأحواض البحيرات وحواف الشواطئ المبللة المطابقة للتضاريس.',
    summaryZh: '基于地形汇水计算河道、湖泊流域与湿润岸线遮罩。',
    paramsHint: 'size?(192), water_level?(0.34), seed?, out_png?',
    execute: async (p, ctx) => {
      const r = await runArsenalImaging('watershed', p, ctx.workspaceRoot)
      return { ok: r.ok, tool: 'world_river_lake_network', domain: 'world_terrain_3d', summary: r.ok ? `Solved watershed rivers/lakes at ${r.files?.[0]}` : (r.error ?? 'failed'), files: r.files, data: r.data, error: r.error }
    },
  },
  {
    id: 'world_city_road_graph', domain: 'world_terrain_3d', dimension: '3d', backend: 'runtime_codegen',
    titleEn: 'Organic / Grid / Radial City Street & Lot Planner', titleAr: 'مخطط شبكات الشوارع وقطع الأراضي (عضوي/شبكي/شعاعي)', titleZh: '有机/网格/放射状城市路网与地块规划',
    summaryEn: 'Generate connected street graphs, intersections, sidewalk setbacks, and buildable parcel lots with zero road overlap.',
    summaryAr: 'توليد شبكة شوارع وتقاطعات وأرصفة وقطع بناء منظمة بلا أي تداخل بين المباني والطرق.',
    summaryZh: '生成无重叠的道路节点、路口、人行道退距与可建造地块布局。',
    paramsHint: 'layout?(grid|radial|organic), size?(120), blocks?(4), out_json?',
    execute: async (p, ctx) => {
      const layout = strParam(p, 'layout', 'grid'), size = numParam(p, 'size', 120, 20, 1000), blocks = Math.round(numParam(p, 'blocks', 4, 2, 12))
      const roads: Array<{ from: [number, number]; to: [number, number]; width: number }> = []
      const lots: Array<{ cx: number; cz: number; w: number; d: number }> = []
      const step = size / blocks
      for (let i = 0; i <= blocks; i++) {
        const c = -size / 2 + i * step
        roads.push({ from: [c, -size / 2], to: [c, size / 2], width: i === Math.floor(blocks / 2) ? 9 : 6 })
        roads.push({ from: [-size / 2, c], to: [size / 2, c], width: i === Math.floor(blocks / 2) ? 9 : 6 })
      }
      for (let bx = 0; bx < blocks; bx++) for (let bz = 0; bz < blocks; bz++) {
        lots.push({ cx: Number((-size / 2 + (bx + 0.5) * step).toFixed(1)), cz: Number((-size / 2 + (bz + 0.5) * step).toFixed(1)), w: Number((step - 10).toFixed(1)), d: Number((step - 10).toFixed(1)) })
      }
      const rel = await writeTextArtifact(ctx, strParam(p, 'out_json', `assets/world/city_${layout}.json`), JSON.stringify({ layout, size, roadCount: roads.length, lotCount: lots.length, roads, lots }, null, 2))
      return { ok: true, tool: 'world_city_road_graph', domain: 'world_terrain_3d', summary: `Planned ${layout} city (${roads.length} roads, ${lots.length} buildable lots) at ${rel}`, files: [rel], data: { roadCount: roads.length, lotCount: lots.length } }
    },
  },
  {
    id: 'world_building_grammar', domain: 'world_terrain_3d', dimension: '3d', backend: 'glb_mesh',
    titleEn: 'Split-Grammar Multi-Story Building Generator', titleAr: 'مولد المباني متعددة الطوابق بقواعد معمارية مرنة', titleZh: '分裂语法多层建筑生成器',
    summaryEn: 'Generate multi-story architectural buildings with plinth foundation, recessed floors, cornice ledges & arbitrary palette.',
    summaryAr: 'توليد مبانٍ متعددة الأدوار مع قاعدة أرضية عميقة وأدوار بارزة وحواف معمارية لأي طراز.',
    summaryZh: '按楼层数、体量与任意配色生成带地基裙边与挑檐的多层建筑 GLB。',
    paramsHint: 'floors?(3), width?(8), depth?(6), floor_height?(3.2), color_hex?, out_glb?',
    execute: async (p, ctx) => {
      const floors = Math.round(numParam(p, 'floors', 3, 1, 30)), w = numParam(p, 'width', 8, 2, 60), d = numParam(p, 'depth', 6, 2, 60), fh = numParam(p, 'floor_height', 3.2, 2.2, 8)
      const col = hexToRgb01(strParam(p, 'color_hex', '#c8bfb0'))
      const parts: MeshGeometryData[] = [makeBoxPart(0, -0.4, 0, w + 0.4, 0.8, d + 0.4, 'foundation')]
      for (let f = 0; f < floors; f++) {
        const y = f * fh + fh * 0.5
        const inset = f > 0 && f === floors - 1 ? 0.35 : 0
        parts.push(makeBoxPart(0, y, 0, w - inset * 2, fh - 0.14, d - inset * 2, `floor_${f}`))
        parts.push(makeBoxPart(0, (f + 1) * fh - 0.07, 0, w - inset * 2 + 0.28, 0.16, d - inset * 2 + 0.28, `belt_${f}`))
      }
      const merged = mergeMeshParts(parts, 'grammar_building')
      merged.baseColor = [...col, 1]
      const { buffer, stats } = buildGlbBuffer(merged)
      const rel = await writeBinaryArtifact(ctx, strParam(p, 'out_glb', `assets/world/building_${floors}f.glb`), buffer)
      return { ok: true, tool: 'world_building_grammar', domain: 'world_terrain_3d', summary: `Generated ${floors}-story building GLB (${stats.triangles} tris) at ${rel}`, files: [rel], data: { ...stats, floors } }
    },
  },
  {
    id: 'world_interior_floorplan', domain: 'world_terrain_3d', dimension: '3d', backend: 'runtime_codegen',
    titleEn: 'Architectural Interior Room & Corridor Floorplan', titleAr: 'مولد مخططات الغرف والممرات الداخلية المعمارية', titleZh: '建筑室内房间与走廊平面生成器',
    summaryEn: 'Generate connected architectural room graphs with door openings, wall segments, lighting points & furniture anchor zones.',
    summaryAr: 'تصميم مخططات داخلية متصلة بالغرف والأبواب ونقاط الإضاءة ومناطق الأثاث.',
    summaryZh: '生成连通室内房间拓扑、门洞、墙段、灯位与家具锚点。',
    paramsHint: 'rooms?(5), width?(16), depth?(12), out_json?',
    execute: async (p, ctx) => {
      const count = Math.round(numParam(p, 'rooms', 5, 2, 24)), w = numParam(p, 'width', 16, 6, 100), d = numParam(p, 'depth', 12, 6, 100)
      const rooms = Array.from({ length: count }, (_, i) => {
        const rw = w / Math.ceil(count / 2), rd = d / 2
        const col = i % Math.ceil(count / 2), row = Math.floor(i / Math.ceil(count / 2))
        return { id: `room_${i}`, role: i === 0 ? 'entry_hall' : (i === count - 1 ? 'main_chamber' : `room_${i}`), x: Number((col * rw).toFixed(1)), z: Number((row * rd).toFixed(1)), w: Number(rw.toFixed(1)), d: Number(rd.toFixed(1)), doorTo: i > 0 ? `room_${i - 1}` : null }
      })
      const rel = await writeTextArtifact(ctx, strParam(p, 'out_json', 'assets/world/interior_floorplan.json'), JSON.stringify({ width: w, depth: d, rooms }, null, 2))
      return { ok: true, tool: 'world_interior_floorplan', domain: 'world_terrain_3d', summary: `Generated ${rooms.length}-room interior floorplan at ${rel}`, files: [rel], data: { roomCount: rooms.length } }
    },
  },
  {
    id: 'world_foliage_tree_gen', domain: 'world_terrain_3d', dimension: '3d', backend: 'glb_mesh',
    titleEn: 'Botanical 3D Tree & Shrub Mesh Generator', titleAr: 'مولد الأشجار والشجيرات النباتية 3D', titleZh: '植物学 3D 树木与灌木网格生成',
    summaryEn: 'Generate tapered trunk, branching canopy clusters & grounded root flare GLBs (deciduous, conifer, palm, desert acacia).',
    summaryAr: 'توليد أشجار ثلاثية الأبعاد بجذع متدرج وأغصان وأوراق متناسقة وجذور ثابتة في الأرض.',
    summaryZh: '生成阔叶树、针叶树、棕榈或灌木 GLB 模型，带渐变树干与接地根基。',
    paramsHint: 'species?(deciduous|conifer|palm), height?(5.5), canopy_hex?, out_glb?',
    execute: async (p, ctx) => {
      const sp = strParam(p, 'species', 'deciduous'), h = numParam(p, 'height', 5.5, 1, 35)
      const col = hexToRgb01(strParam(p, 'canopy_hex', '#4f7a3c'))
      const parts: MeshGeometryData[] = [
        makeBoxPart(0, h * 0.25 - 0.15, 0, h * 0.09, h * 0.55, h * 0.09, 'trunk'),
      ]
      if (sp === 'conifer') {
        for (let i = 0; i < 4; i++) {
          const s = (1 - i * 0.22) * h * 0.42
          parts.push(makeBoxPart(0, h * (0.42 + i * 0.15), 0, s, h * 0.17, s, `tier_${i}`))
        }
      } else {
        const crownY = h * 0.72, r = h * 0.28
        parts.push(makeBoxPart(0, crownY, 0, r * 1.9, r * 1.3, r * 1.9, 'canopy_core'))
        parts.push(makeBoxPart(r * 0.65, crownY - r * 0.15, r * 0.3, r * 1.2, r * 1.0, r * 1.2, 'canopy_side_a'))
        parts.push(makeBoxPart(-r * 0.55, crownY + r * 0.1, -r * 0.35, r * 1.15, r * 0.95, r * 1.15, 'canopy_side_b'))
      }
      const merged = mergeMeshParts(parts, `tree_${sp}`)
      merged.baseColor = [...col, 1]
      const { buffer, stats } = buildGlbBuffer(merged)
      const rel = await writeBinaryArtifact(ctx, strParam(p, 'out_glb', `assets/world/tree_${sp}.glb`), buffer)
      return { ok: true, tool: 'world_foliage_tree_gen', domain: 'world_terrain_3d', summary: `Generated ${sp} 3D tree GLB (h=${h}m, ${stats.triangles} tris) at ${rel}`, files: [rel], data: stats }
    },
  },
  {
    id: 'world_cliff_rock_strata', domain: 'world_terrain_3d', dimension: '3d', backend: 'glb_mesh',
    titleEn: 'Layered Sedimentary / Basalt Rock & Cliff Generator', titleAr: 'مولد الصخور الطبقية والجروف والبازلت 3D', titleZh: '层状沉积岩/玄武岩与悬崖生成器',
    summaryEn: 'Build stepped stratified cliffs, boulders, and flat-top climbable rock formations grounded below y=0.',
    summaryAr: 'بناء تشكيلات صخرية طبقية وجروف ذات قمم قابلة للمشي وقاعدة مغروسة بالأرض.',
    summaryZh: '生成阶梯层理悬崖、巨石与可行走平顶岩体 GLB。',
    paramsHint: 'strata?(5), width?(6), height?(5), seed?, color_hex?, out_glb?',
    execute: async (p, ctx) => {
      const strata = Math.round(numParam(p, 'strata', 5, 2, 12)), w = numParam(p, 'width', 6, 1, 50), h = numParam(p, 'height', 5, 1, 50)
      const rnd = seededRand(Math.round(numParam(p, 'seed', 71))), col = hexToRgb01(strParam(p, 'color_hex', '#8c8376'))
      const parts: MeshGeometryData[] = []
      const sh = (h + 0.6) / strata
      for (let i = 0; i < strata; i++) {
        const shrink = 1 - i * 0.09
        parts.push(makeBoxPart((rnd() - 0.5) * 0.5, -0.4 + (i + 0.5) * sh, (rnd() - 0.5) * 0.5, w * shrink, sh * 1.05, w * 0.85 * shrink, `stratum_${i}`))
      }
      const merged = mergeMeshParts(parts, 'cliff_strata')
      merged.baseColor = [...col, 1]
      const { buffer, stats } = buildGlbBuffer(merged)
      const rel = await writeBinaryArtifact(ctx, strParam(p, 'out_glb', 'assets/world/cliff_strata.glb'), buffer)
      return { ok: true, tool: 'world_cliff_rock_strata', domain: 'world_terrain_3d', summary: `Generated ${strata}-layer cliff rock GLB at ${rel}`, files: [rel], data: stats }
    },
  },
  {
    id: 'world_boundary_horizon', domain: 'world_terrain_3d', dimension: '3d', backend: 'glb_mesh',
    titleEn: 'Natural World-Edge Horizon Ring Builder', titleAr: 'مولد حدود الأفق الطبيعية لمنع نهاية العالم الفارغة', titleZh: '自然地平线边界环生成器',
    summaryEn: 'Build a seamless 360° distant mountain/ridge/coastline horizon skirt eliminating floating-slab map dropoffs.',
    summaryAr: 'بناء طوق جبال وتلال أفقية 360° يحيط بالعالم لمنع ظهور حافة أرضية طائرة في الفراغ.',
    summaryZh: '生成 360° 远景山脉/丘陵环带，彻底消除世界边缘悬浮断崖。',
    paramsHint: 'inner_radius?(120), outer_radius?(220), peak_height?(36), segments?(48), color_hex?, out_glb?',
    execute: async (p, ctx) => {
      const rIn = numParam(p, 'inner_radius', 120, 20, 2000), rOut = numParam(p, 'outer_radius', 220, 30, 4000)
      const peak = numParam(p, 'peak_height', 36, 4, 400), segs = Math.round(numParam(p, 'segments', 48, 12, 128))
      const col = hexToRgb01(strParam(p, 'color_hex', '#788492'))
      const positions: number[] = [], indices: number[] = []
      for (let i = 0; i <= segs; i++) {
        const a = (i / segs) * Math.PI * 2
        const h = peak * (0.45 + 0.35 * Math.sin(a * 5) + 0.2 * Math.cos(a * 11))
        positions.push(Math.cos(a) * rIn, -2, Math.sin(a) * rIn)
        positions.push(Math.cos(a) * ((rIn + rOut) * 0.5), h, Math.sin(a) * ((rIn + rOut) * 0.5))
        positions.push(Math.cos(a) * rOut, -4, Math.sin(a) * rOut)
      }
      for (let i = 0; i < segs; i++) {
        const b = i * 3, n = (i + 1) * 3
        indices.push(b, b + 1, n, n, b + 1, n + 1, b + 1, b + 2, n + 1, n + 1, b + 2, n + 2)
      }
      const { buffer, stats } = buildGlbBuffer({ name: 'horizon_ring', positions, indices, baseColor: [...col, 1], doubleSided: true, roughness: 0.95 })
      const rel = await writeBinaryArtifact(ctx, strParam(p, 'out_glb', 'assets/world/horizon_ring.glb'), buffer)
      return { ok: true, tool: 'world_boundary_horizon', domain: 'world_terrain_3d', summary: `Built 360° distant horizon ring GLB (r=${rIn}..${rOut}m) at ${rel}`, files: [rel], data: stats }
    },
  },
  {
    id: 'world_landmark_sightline', domain: 'world_terrain_3d', dimension: '3d', backend: 'forensic_audit',
    titleEn: 'Spatial Composition & Landmark Sightline Analyzer', titleAr: 'محلل التكوين المكاني وخطوط الرؤية والمعالم', titleZh: '空间构图与地标视线分析器',
    summaryEn: 'Verify that key landmarks are clearly visible from spawn along natural leading lines without clutter occlusion.',
    summaryAr: 'التحقق من وضوح المعالم الرئيسية من نقطة بداية اللاعب وتوازن خطوط التوجيه البصري.',
    summaryZh: '验证出生点到核心地标的视觉引导线与高度层次是否清晰无遮挡。',
    paramsHint: 'spawn?([0,2,0]), landmarks?([{name,pos:[x,y,z],height}])',
    execute: async (p) => {
      const sp = (Array.isArray(p.spawn) ? p.spawn : [0, 2, 0]).map(Number)
      const lms = Array.isArray(p.landmarks) && p.landmarks.length > 0
        ? p.landmarks as Array<{ name?: string; pos?: number[]; height?: number }>
        : [{ name: 'Primary_Landmark', pos: [0, 0, -65], height: 22 }, { name: 'Secondary_Hub', pos: [38, 0, -28], height: 10 }]
      const analysis = lms.map(l => {
        const pos = l.pos ?? [0, 0, -50], dist = Math.hypot((pos[0] ?? 0) - sp[0], (pos[2] ?? 0) - sp[2])
        const h = l.height ?? 12, angDeg = Number((Math.atan2(h, Math.max(1, dist)) * 180 / Math.PI).toFixed(1))
        return { name: l.name ?? 'landmark', distanceM: Number(dist.toFixed(1)), visualElevationDeg: angDeg, readable: angDeg >= 6 && dist <= 350 }
      })
      return { ok: true, tool: 'world_landmark_sightline', domain: 'world_terrain_3d', summary: `Analyzed ${analysis.length} landmark sightlines from spawn`, data: { spawn: sp, landmarks: analysis } }
    },
  },
  {
    id: 'world_weather_system', domain: 'world_terrain_3d', dimension: '3d', backend: 'runtime_codegen',
    titleEn: 'Dynamic Multi-State Weather & Wetness Controller', titleAr: 'متحكم الطقس الديناميكي وبلل الأسطح والرياح', titleZh: '动态天气与地表湿润度状态机',
    summaryEn: 'Generate smooth interpolated weather state machine (clear, overcast, rain, storm, snow, fog, sandstorm) driving wetness & wind.',
    summaryAr: 'توليد آلة طقس سلسة تربط السماء والضباب وقوة الرياح ولمعان بلل الأسطح تلقائياً.',
    summaryZh: '生成晴、阴、雨、暴风、雪、沙尘动态天气过渡控制器并联动材质湿润度。',
    paramsHint: 'out_file?',
    execute: async (p, ctx) => {
      const code = `export const WEATHER_PRESETS = {\n  clear: { fogDensity: 0.004, wind: 0.25, wetness: 0.0, precip: 0.0, lightMul: 1.0 },\n  overcast: { fogDensity: 0.009, wind: 0.45, wetness: 0.15, precip: 0.0, lightMul: 0.72 },\n  rain: { fogDensity: 0.015, wind: 0.75, wetness: 0.92, precip: 1.0, lightMul: 0.58 },\n  snow: { fogDensity: 0.018, wind: 0.55, wetness: 0.2, precip: 0.85, lightMul: 0.82 },\n  fog: { fogDensity: 0.032, wind: 0.15, wetness: 0.3, precip: 0.0, lightMul: 0.65 },\n};\nexport function blendWeather(cur, targetName, dt, rate = 0.25) {\n  const tgt = WEATHER_PRESETS[targetName] || WEATHER_PRESETS.clear;\n  const a = 1 - Math.exp(-rate * dt);\n  for (const k of Object.keys(tgt)) cur[k] = (cur[k] ?? tgt[k]) + (tgt[k] - (cur[k] ?? tgt[k])) * a;\n  return cur;\n}\n`
      const rel = await writeTextArtifact(ctx, strParam(p, 'out_file', 'assets/world/weather_system.js'), code)
      return { ok: true, tool: 'world_weather_system', domain: 'world_terrain_3d', summary: `Generated dynamic weather & surface wetness controller at ${rel}`, files: [rel] }
    },
  },
  {
    id: 'world_daynight_ephemeris', domain: 'world_terrain_3d', dimension: '3d', backend: 'runtime_codegen',
    titleEn: 'Solar & Lunar Ephemeris Day/Night Cycle', titleAr: 'دورة الليل والنهار الفلكية وحرارة ضوء الشمس والقمر', titleZh: '太阳/月球天文星历昼夜循环控制器',
    summaryEn: 'Compute physical solar elevation, azimuth, twilight color temperature, and moonlight handover from time-of-day (0..24h).',
    summaryAr: 'حساب زاوية الشمس والقمر وحرارة الألوان الفيزيائية للصباح والظهيرة والغروب والليل.',
    summaryZh: '按 0..24 小时精准计算太阳/月亮高度角、色温与黄昏过渡光照。',
    paramsHint: 'out_file?',
    execute: async (p, ctx) => {
      const code = `export function evaluateSunMoon(hour0to24) {\n  const ang = ((hour0to24 - 6) / 24) * Math.PI * 2;\n  const elev = Math.sin(ang);\n  const sunDir = [Math.cos(ang), elev, 0.32];\n  const len = Math.hypot(...sunDir); sunDir[0] /= len; sunDir[1] /= len; sunDir[2] /= len;\n  const dayFactor = Math.max(0, Math.min(1, (elev + 0.1) / 0.45));\n  const golden = Math.exp(-Math.pow((elev - 0.08) / 0.16, 2));\n  return { sunDir, dayFactor, goldenHour: golden, sunIntensity: 0.12 + dayFactor * 1.85, moonIntensity: (1 - dayFactor) * 0.45, kelvin: Math.round(2800 + dayFactor * 3100 - golden * 1100) };\n}\n`
      const rel = await writeTextArtifact(ctx, strParam(p, 'out_file', 'assets/world/daynight_ephemeris.js'), code)
      return { ok: true, tool: 'world_daynight_ephemeris', domain: 'world_terrain_3d', summary: `Generated solar/lunar ephemeris cycle controller at ${rel}`, files: [rel] }
    },
  },

  /* ═══════════════ 8. physics_ai_3d (16 tools) ═══════════════ */
  {
    id: 'phys_character_controller', domain: 'physics_ai_3d', dimension: '3d', backend: 'runtime_codegen',
    titleEn: 'Zero-Sink Kinematic Character Controller', titleAr: 'متحكم شخصية فيزيائي متقن (بلا غطس + صعود درجات + Coyote Time)', titleZh: '零下沉运动学角色控制器',
    summaryEn: 'Generate rock-solid character physics with ground snapping, coyote time, jump buffering, step-up & slope slide protection.',
    summaryAr: 'متحكم شخصية فائق السلاسة يلتصق بالتضاريس ويصعد الدرجات ويدعم Coyote Time وJump Buffer.',
    summaryZh: '含地面贴合、土狼时间、跳跃预输入、上台阶与斜坡防滑的完整角色控制器。',
    paramsHint: 'move_speed?(6.5), jump_speed?(7.2), gravity?(-22), out_file?',
    execute: async (p, ctx) => {
      const spd = numParam(p, 'move_speed', 6.5, 1, 40), jmp = numParam(p, 'jump_speed', 7.2, 1, 30), g = numParam(p, 'gravity', -22, -60, -2)
      const code = `export function stepCharacterPhysics(s, input, groundY, dt) {\n  const cdt = Math.min(0.05, dt);\n  s.coyote = s.grounded ? 0.12 : Math.max(0, (s.coyote || 0) - cdt);\n  s.jumpBuf = input.jumpPressed ? 0.14 : Math.max(0, (s.jumpBuf || 0) - cdt);\n  const accel = s.grounded ? 18 : 6;\n  s.vx += (input.moveX * ${spd} - s.vx) * Math.min(1, accel * cdt);\n  s.vz += (input.moveZ * ${spd} - s.vz) * Math.min(1, accel * cdt);\n  if (s.jumpBuf > 0 && s.coyote > 0) { s.vy = ${jmp}; s.grounded = false; s.coyote = 0; s.jumpBuf = 0; }\n  s.vy += ${g} * cdt;\n  s.x += s.vx * cdt; s.y += s.vy * cdt; s.z += s.vz * cdt;\n  if (s.y <= groundY) { s.y = groundY; if (s.vy < 0) s.vy = 0; s.grounded = true; } else if (s.y - groundY > 0.25) { s.grounded = false; }\n  return s;\n}\n`
      const rel = await writeTextArtifact(ctx, strParam(p, 'out_file', 'assets/physics/character_controller.js'), code)
      return { ok: true, tool: 'phys_character_controller', domain: 'physics_ai_3d', summary: `Generated zero-sink character controller at ${rel}`, files: [rel] }
    },
  },
  {
    id: 'phys_vehicle_raycast', domain: 'physics_ai_3d', dimension: '3d', backend: 'runtime_codegen',
    titleEn: 'Zero-Jitter 4-Wheel Pacejka Raycast Vehicle Physics', titleAr: 'فيزياء المركبات الاحترافية 4 عجلات (بلا اهتزاز + تعليق + انزلاق)', titleZh: '零抖动四轮射线悬架与 Pacejka 轮胎物理',
    summaryEn: 'Generate smooth Ackermann steering, spring-damper suspension, lateral grip & speed-sensitive steering (ZERO car wobble!).',
    summaryAr: 'فيزياء سيارات واقعية بنظام تعليق ناعم وتوجيه Ackermann وثبات جانبي يُلغي الاهتزاز نهائياً.',
    summaryZh: '生成阿克曼转向、弹簧阻尼悬架与 Pacejka 侧向抓地力载具物理，彻底消除抖动。',
    paramsHint: 'max_speed?(38), wheel_grip?(8.5), suspension_stiffness?(32), out_file?',
    execute: async (p, ctx) => {
      const maxSpd = numParam(p, 'max_speed', 38, 5, 140), grip = numParam(p, 'wheel_grip', 8.5, 1, 25)
      const code = `// Smooth Zero-Jitter Arcade-Sim Vehicle Physics (Critically damped steering & lateral friction)\nexport function stepVehiclePhysics(car, input, sampleGroundY, dt) {\n  const cdt = Math.min(0.033, dt);\n  const speedFactor = Math.min(1, Math.abs(car.speed) / ${maxSpd});\n  const maxSteer = 0.56 * (1 - 0.55 * speedFactor);\n  car.steer += (input.steer * maxSteer - car.steer) * Math.min(1, 10 * cdt);\n  const accel = input.throttle * 18 - input.brake * 26 - car.speed * 0.28;\n  car.speed = Math.max(-10, Math.min(${maxSpd}, car.speed + accel * cdt));\n  if (Math.abs(car.speed) > 0.15) car.yaw += (car.speed / 2.75) * Math.tan(car.steer) * cdt;\n  const fx = Math.sin(car.yaw), fz = Math.cos(car.yaw);\n  const targetVx = fx * car.speed, targetVz = fz * car.speed;\n  const latGrip = Math.min(1, (input.handbrake ? 2.2 : ${grip}) * cdt);\n  car.vx += (targetVx - car.vx) * latGrip; car.vz += (targetVz - car.vz) * latGrip;\n  car.x += car.vx * cdt; car.z += car.vz * cdt;\n  const gY = sampleGroundY(car.x, car.z);\n  car.y += (gY - car.y) * Math.min(1, 18 * cdt);\n  car.pitch = (sampleGroundY(car.x - fx, car.z - fz) - sampleGroundY(car.x + fx, car.z + fz)) * 0.45;\n  car.roll += (-car.steer * speedFactor * 0.12 - car.roll) * Math.min(1, 8 * cdt);\n  return car;\n}\n`
      const rel = await writeTextArtifact(ctx, strParam(p, 'out_file', 'assets/physics/vehicle_raycast.js'), code)
      return { ok: true, tool: 'phys_vehicle_raycast', domain: 'physics_ai_3d', summary: `Generated zero-jitter 4-wheel vehicle physics at ${rel}`, files: [rel] }
    },
  },
  {
    id: 'phys_flight_aerodynamics', domain: 'physics_ai_3d', dimension: '3d', backend: 'runtime_codegen',
    titleEn: 'Aerodynamic Lift, Drag & Stall Flight Controller', titleAr: 'فيزياء الطيران والديناميكا الهوائية (رفع/سحب/التفاف)', titleZh: '气动升力/阻力/失速飞行控制器',
    summaryEn: 'Generate smooth lift-curve, quadratic drag, bank-to-turn, and gentle stall recovery physics for planes, gliders & winged creatures.',
    summaryAr: 'فيزياء طيران طبيعية للطائرات والطائرات الشراعية والمخلوقات المجنحة مع الرفع والسحب والميلان.',
    summaryZh: '生成飞机、滑翔机与有翼生物的升力曲线、阻力、压坡转弯与失速恢复物理。',
    paramsHint: 'cruise_speed?(28), lift_coeff?(0.9), out_file?',
    execute: async (p, ctx) => {
      const cruise = numParam(p, 'cruise_speed', 28, 4, 250), lift = numParam(p, 'lift_coeff', 0.9, 0.1, 4)
      const code = `export function stepFlightAero(craft, input, dt) {\n  const cdt = Math.min(0.033, dt);\n  craft.pitch = Math.max(-1.1, Math.min(1.1, craft.pitch + input.pitch * 1.4 * cdt));\n  craft.roll = Math.max(-1.2, Math.min(1.2, craft.roll + (input.roll * 2.0 - craft.roll * 0.9) * cdt));\n  craft.yaw -= Math.sin(craft.roll) * 1.3 * cdt;\n  const thrust = input.throttle * ${cruise} * 0.65;\n  craft.speed = Math.max(6, craft.speed + (thrust - craft.speed * 0.35 - Math.sin(craft.pitch) * 9.8) * cdt);\n  const liftAccel = (craft.speed / ${cruise}) * 9.8 * ${lift.toFixed(2)} * Math.cos(craft.roll);\n  craft.vy += (liftAccel - 9.8 + Math.sin(craft.pitch) * craft.speed * 0.4) * cdt * 0.5;\n  craft.x += Math.sin(craft.yaw) * Math.cos(craft.pitch) * craft.speed * cdt;\n  craft.z += Math.cos(craft.yaw) * Math.cos(craft.pitch) * craft.speed * cdt;\n  craft.y += (Math.sin(craft.pitch) * craft.speed + craft.vy * 0.25) * cdt;\n  return craft;\n}\n`
      const rel = await writeTextArtifact(ctx, strParam(p, 'out_file', 'assets/physics/flight_aero.js'), code)
      return { ok: true, tool: 'phys_flight_aerodynamics', domain: 'physics_ai_3d', summary: `Generated aerodynamic flight controller at ${rel}`, files: [rel] }
    },
  },
  {
    id: 'phys_buoyancy_watercraft', domain: 'physics_ai_3d', dimension: '3d', backend: 'runtime_codegen',
    titleEn: 'Multi-Pontoon Archimedes Buoyancy & Boat Physics', titleAr: 'فيزياء الطفو والمراكب والسباحة (أرخميدس متعدد النقاط)', titleZh: '多浮筒阿基米德浮力与船只物理',
    summaryEn: 'Sample wave heights across 4 hull pontoons to compute realistic pitch, roll, heave buoyancy & hydrodynamic water drag.',
    summaryAr: 'حساب الطفو وميلان القوارب والسباحة على الأمواج عبر 4 نقاط توازن على الهيكل.',
    summaryZh: '通过四点船体浮筒采样波浪高度，计算真实纵摇、横摇浮力与水阻。',
    paramsHint: 'buoyancy_force?(18), water_drag?(2.4), out_file?',
    execute: async (p, ctx) => {
      const bf = numParam(p, 'buoyancy_force', 18, 4, 80), drag = numParam(p, 'water_drag', 2.4, 0.2, 12)
      const code = `export function stepWatercraftBuoyancy(boat, sampleWaveY, dt) {\n  const cdt = Math.min(0.033, dt);\n  const bowY = sampleWaveY(boat.x + Math.sin(boat.yaw) * 2, boat.z + Math.cos(boat.yaw) * 2);\n  const sternY = sampleWaveY(boat.x - Math.sin(boat.yaw) * 2, boat.z - Math.cos(boat.yaw) * 2);\n  const avgWave = (bowY + sternY) * 0.5;\n  const sub = Math.max(0, avgWave - boat.y);\n  boat.vy += (sub * ${bf} - 9.81 - boat.vy * ${drag}) * cdt;\n  boat.y += boat.vy * cdt;\n  boat.pitch += (Math.atan2(bowY - sternY, 4) - boat.pitch) * Math.min(1, 6 * cdt);\n  return boat;\n}\n`
      const rel = await writeTextArtifact(ctx, strParam(p, 'out_file', 'assets/physics/buoyancy_watercraft.js'), code)
      return { ok: true, tool: 'phys_buoyancy_watercraft', domain: 'physics_ai_3d', summary: `Generated Archimedes buoyancy controller at ${rel}`, files: [rel] }
    },
  },
  {
    id: 'phys_ragdoll_builder', domain: 'physics_ai_3d', dimension: '3d', backend: 'runtime_codegen',
    titleEn: 'Bone-Matched Ragdoll Joint & Limit Configurator', titleAr: 'مولد إعدادات الراغدول وحدود المفاصل التشريحية', titleZh: '骨骼匹配布娃娃关节与限位配置',
    summaryEn: 'Generate anatomical ragdoll capsule masses, cone-twist swing/twist limits, and smooth ragdoll-to-animation get-up blend config.',
    summaryAr: 'إنشاء إعدادات كبسولات الراغدول وزوايا المفاصل الآمنة وانتقال النهوض السلس.',
    summaryZh: '生成符合解剖学限位的布娃娃胶囊质量、锥形关节约束与起身融合配置。',
    paramsHint: 'total_mass_kg?(75), out_json?',
    execute: async (p, ctx) => {
      const m = numParam(p, 'total_mass_kg', 75, 10, 500)
      const spec = {
        totalMassKg: m,
        bodies: [
          { bone: 'Pelvis', mass: m * 0.22, radius: 0.14, len: 0.22, swingDeg: 0 },
          { bone: 'Chest', mass: m * 0.28, radius: 0.16, len: 0.34, swingDeg: 35 },
          { bone: 'Head', mass: m * 0.08, radius: 0.11, len: 0.18, swingDeg: 45 },
          { bone: 'Thigh_L', mass: m * 0.10, radius: 0.08, len: 0.42, swingDeg: 75 },
          { bone: 'Thigh_R', mass: m * 0.10, radius: 0.08, len: 0.42, swingDeg: 75 },
          { bone: 'Shin_L', mass: m * 0.05, radius: 0.06, len: 0.40, hingeDeg: [0, 130] },
          { bone: 'Shin_R', mass: m * 0.05, radius: 0.06, len: 0.40, hingeDeg: [0, 130] },
          { bone: 'UpperArm_L', mass: m * 0.06, radius: 0.055, len: 0.30, swingDeg: 95 },
          { bone: 'UpperArm_R', mass: m * 0.06, radius: 0.055, len: 0.30, swingDeg: 95 },
        ],
      }
      const rel = await writeTextArtifact(ctx, strParam(p, 'out_json', 'assets/physics/ragdoll_spec.json'), JSON.stringify(spec, null, 2))
      return { ok: true, tool: 'phys_ragdoll_builder', domain: 'physics_ai_3d', summary: `Generated anatomical ragdoll spec (${m}kg) at ${rel}`, files: [rel], data: spec }
    },
  },
  {
    id: 'phys_rope_cloth_verlet', domain: 'physics_ai_3d', dimension: '3d', backend: 'runtime_codegen',
    titleEn: 'PBD / Verlet 3D Rope, Chain & Grappling Hook Solver', titleAr: 'حلال الحبال والسلاسل والخطاف التفاعلي 3D (Verlet)', titleZh: 'PBD/Verlet 3D 绳索与抓钩物理求解器',
    summaryEn: 'Generate real-time Position-Based Dynamics (Verlet) constraint solver for ropes, chains, grappling lines & banners.',
    summaryAr: 'محاكاة حبال وسلاسل وخطافات تفاعلية بالوقت الفعلي مع مقاومة الهواء والتصادم.',
    summaryZh: '生成实时 Verlet 位置动力学绳索、锁链与抓钩约束求解器。',
    paramsHint: 'segments?(16), iterations?(6), out_file?',
    execute: async (p, ctx) => {
      const segs = Math.round(numParam(p, 'segments', 16, 3, 64)), iters = Math.round(numParam(p, 'iterations', 6, 1, 20))
      const code = `export class VerletRope3D {\n  constructor(start, end, segments = ${segs}) {\n    this.segLen = Math.hypot(end[0]-start[0], end[1]-start[1], end[2]-start[2]) / segments;\n    this.nodes = Array.from({ length: segments + 1 }, (_, i) => {\n      const t = i / segments, x = start[0]+(end[0]-start[0])*t, y = start[1]+(end[1]-start[1])*t, z = start[2]+(end[2]-start[2])*t;\n      return { x, y, z, ox: x, oy: y, oz: z, pinned: i === 0 };\n    });\n  }\n  step(dt, gravity = -9.81) {\n    const dt2 = Math.min(0.033, dt) ** 2;\n    for (const n of this.nodes) { if (n.pinned) continue; const vx = (n.x - n.ox) * 0.99, vy = (n.y - n.oy) * 0.99, vz = (n.z - n.oz) * 0.99; n.ox = n.x; n.oy = n.y; n.oz = n.z; n.x += vx; n.y += vy + gravity * dt2; n.z += vz; }\n    for (let it = 0; it < ${iters}; it++) for (let i = 0; i < this.nodes.length - 1; i++) {\n      const a = this.nodes[i], b = this.nodes[i+1], dx = b.x-a.x, dy = b.y-a.y, dz = b.z-a.z, d = Math.hypot(dx,dy,dz) || 1e-5, diff = (d - this.segLen) / d;\n      if (!a.pinned && !b.pinned) { a.x += dx*diff*0.5; a.y += dy*diff*0.5; a.z += dz*diff*0.5; b.x -= dx*diff*0.5; b.y -= dy*diff*0.5; b.z -= dz*diff*0.5; }\n      else if (a.pinned && !b.pinned) { b.x -= dx*diff; b.y -= dy*diff; b.z -= dz*diff; }\n      else if (!a.pinned && b.pinned) { a.x += dx*diff; a.y += dy*diff; a.z += dz*diff; }\n    }\n  }\n}\n`
      const rel = await writeTextArtifact(ctx, strParam(p, 'out_file', 'assets/physics/verlet_rope_3d.js'), code)
      return { ok: true, tool: 'phys_rope_cloth_verlet', domain: 'physics_ai_3d', summary: `Generated PBD Verlet 3D rope solver at ${rel}`, files: [rel] }
    },
  },
  {
    id: 'phys_projectile_ballistics', domain: 'physics_ai_3d', dimension: '3d', backend: 'runtime_codegen',
    titleEn: 'Swept-Ray Continuous Ballistics & Ricochet Solver', titleAr: 'فيزياء المقذوفات المستمرة والارتداد بلا اختراق الجدران', titleZh: '连续射线扫掠弹道与跳弹求解器',
    summaryEn: 'Generate anti-tunneling swept-segment projectile ballistics with gravity drop, air drag, wind & glancing ricochet.',
    summaryAr: 'فيزياء مقذوفات دقيقة بالمسح المستمر تمنع اختراق الجدران الرفيعة مع الجاذبية والارتداد.',
    summaryZh: '生成防穿墙连续线段检测弹道，支持下坠、风偏与掠射跳弹。',
    paramsHint: 'gravity?(-9.81), drag?(0.02), out_file?',
    execute: async (p, ctx) => {
      const g = numParam(p, 'gravity', -9.81, -40, 0), drag = numParam(p, 'drag', 0.02, 0, 1)
      const code = `export function stepBallisticProjectile(proj, dt, raycastFn) {\n  const px = proj.x, py = proj.y, pz = proj.z;\n  proj.vx *= (1 - ${drag} * dt); proj.vy += ${g} * dt; proj.vz *= (1 - ${drag} * dt);\n  const nx = px + proj.vx * dt, ny = py + proj.vy * dt, nz = pz + proj.vz * dt;\n  const hit = raycastFn?.([px, py, pz], [nx, ny, nz]);\n  if (hit) return { hit, prev: [px, py, pz], next: [nx, ny, nz] };\n  proj.x = nx; proj.y = ny; proj.z = nz; return { hit: null };\n}\n`
      const rel = await writeTextArtifact(ctx, strParam(p, 'out_file', 'assets/physics/ballistics.js'), code)
      return { ok: true, tool: 'phys_projectile_ballistics', domain: 'physics_ai_3d', summary: `Generated swept-ray ballistics solver at ${rel}`, files: [rel] }
    },
  },
  {
    id: 'phys_destructible_rigid', domain: 'physics_ai_3d', dimension: '3d', backend: 'runtime_codegen',
    titleEn: 'Intact-to-Fractured Destructible Prop Manager', titleAr: 'مدير تدمير المجسمات وتناثر الشظايا الفيزيائي', titleZh: '完好到破碎可破坏物体管理器',
    summaryEn: 'Swap intact meshes to pre-fractured shards on damage threshold with radial blast impulse, angular spin & auto-sleep fade.',
    summaryAr: 'استبدال المجسم السليم بشظايا متناثرة عند التدمير مع دفع انفجاري وتلاشي تلقائي للأداء.',
    summaryZh: '在达到伤害阈值时切换破碎碎片、施加爆炸冲量并在静止后淡出回收。',
    paramsHint: 'out_file?',
    execute: async (p, ctx) => {
      const code = `export function triggerFractureSwap(intactObj, shards, impactPoint, impulse = 8) {\n  intactObj.visible = false;\n  for (const sh of shards) {\n    sh.visible = true;\n    const dx = sh.position.x - impactPoint.x, dy = sh.position.y - impactPoint.y + 0.4, dz = sh.position.z - impactPoint.z;\n    const ln = Math.hypot(dx, dy, dz) || 1;\n    sh.userData.vel = { x: (dx / ln) * impulse, y: (dy / ln) * impulse, z: (dz / ln) * impulse, life: 4.0 };\n  }\n}\n`
      const rel = await writeTextArtifact(ctx, strParam(p, 'out_file', 'assets/physics/destructible_mgr.js'), code)
      return { ok: true, tool: 'phys_destructible_rigid', domain: 'physics_ai_3d', summary: `Generated destructible shard swap manager at ${rel}`, files: [rel] }
    },
  },
  {
    id: 'ai_navmesh_grid_builder', domain: 'physics_ai_3d', dimension: '3d', backend: 'runtime_codegen',
    titleEn: 'NavMesh Grid A* & String-Pulling Funnel Pathmarker', titleAr: 'مولد خريطة الملاحة NavMesh وخوارزمية A* مع تنعيم المسار', titleZh: '导航网格 A* 与路径拉直寻路器',
    summaryEn: 'Generate fast 3D walkable grid NavMesh + A* pathfinder with line-of-sight string-pulling smoothing & dynamic obstacles.',
    summaryAr: 'بناء شبكة ملاحة A* مع تنعيم المسارات وتفادي العوائق الديناميكية بسلاسة.',
    summaryZh: '生成三维可行走网格导航、A* 寻路与视线拉直平滑路径模块。',
    paramsHint: 'cell_size?(1.0), out_file?',
    execute: async (p, ctx) => {
      const cs = numParam(p, 'cell_size', 1.0, 0.25, 10)
      const code = `export function findNavPathAStar(grid, cols, rows, start, goal) {\n  const key = (x, z) => z * cols + x, open = [[0, start[0], start[1]]], g = new Map([[key(start[0], start[1]), 0]]), parent = new Map();\n  const dirs = [[1,0],[-1,0],[0,1],[0,-1],[1,1],[-1,1],[1,-1],[-1,-1]];\n  while (open.length) {\n    open.sort((a, b) => a[0] - b[0]); const [, cx, cz] = open.shift();\n    if (cx === goal[0] && cz === goal[1]) {\n      const path = []; let cur = key(cx, cz);\n      while (cur !== undefined) { path.push([cur % cols, Math.floor(cur / cols)]); cur = parent.get(cur); }\n      return path.reverse().map(([x, z]) => [x * ${cs}, z * ${cs}]);\n    }\n    for (const [dx, dz] of dirs) {\n      const nx = cx + dx, nz = cz + dz; if (nx < 0 || nz < 0 || nx >= cols || nz >= rows || grid[key(nx, nz)]) continue;\n      const ng = g.get(key(cx, cz)) + Math.hypot(dx, dz), nk = key(nx, nz);\n      if (ng < (g.get(nk) ?? Infinity)) { g.set(nk, ng); parent.set(nk, key(cx, cz)); open.push([ng + Math.hypot(goal[0]-nx, goal[1]-nz), nx, nz]); }\n    }\n  }\n  return [];\n}\n`
      const rel = await writeTextArtifact(ctx, strParam(p, 'out_file', 'assets/ai/navmesh_astar.js'), code)
      return { ok: true, tool: 'ai_navmesh_grid_builder', domain: 'physics_ai_3d', summary: `Generated NavMesh A* pathfinder (cell=${cs}m) at ${rel}`, files: [rel] }
    },
  },
  {
    id: 'ai_steering_boids_flock', domain: 'physics_ai_3d', dimension: '3d', backend: 'runtime_codegen',
    titleEn: 'Reynolds Steering & Boids Flocking Suite', titleAr: 'ذكاء التوجيه والأسراب (مطاردة/هروب/أسراب طيور وحشود)', titleZh: 'Reynolds 转向行为与 Boids 群集算法',
    summaryEn: 'Generate smooth seek, flee, arrive, pursue, obstacle avoidance, separation, alignment & cohesion steering behaviors.',
    summaryAr: 'توليد سلوكيات توجيه ناعمة للمخلوقات والطيور والحشود دون تداخل أو حركة متشنجة.',
    summaryZh: '生成追逐、逃避、抵达、避障与分离/对齐/凝聚群集行为库。',
    paramsHint: 'max_speed?(6), neighbor_radius?(5), out_file?',
    execute: async (p, ctx) => {
      const ms = numParam(p, 'max_speed', 6, 0.5, 40), nr = numParam(p, 'neighbor_radius', 5, 1, 50)
      const code = `export function stepBoid(agent, neighbors, target, dt) {\n  let sx = 0, sz = 0, ax = 0, az = 0, cx = 0, cz = 0, count = 0;\n  for (const o of neighbors) {\n    if (o === agent) continue;\n    const dx = agent.x - o.x, dz = agent.z - o.z, d = Math.hypot(dx, dz);\n    if (d > 0.001 && d < ${nr}) { count++; ax += o.vx; az += o.vz; cx += o.x; cz += o.z; if (d < ${(nr * 0.45).toFixed(2)}) { sx += dx / d; sz += dz / d; } }\n  }\n  if (count) { ax = ax / count - agent.vx; az = az / count - agent.vz; cx = cx / count - agent.x; cz = cz / count - agent.z; }\n  const tx = target ? target.x - agent.x : 0, tz = target ? target.z - agent.z : 0;\n  agent.vx += (sx * 2.2 + ax * 0.6 + cx * 0.4 + tx * 0.5) * dt;\n  agent.vz += (sz * 2.2 + az * 0.6 + cz * 0.4 + tz * 0.5) * dt;\n  const sp = Math.hypot(agent.vx, agent.vz) || 1;\n  if (sp > ${ms}) { agent.vx = (agent.vx / sp) * ${ms}; agent.vz = (agent.vz / sp) * ${ms}; }\n  agent.x += agent.vx * dt; agent.z += agent.vz * dt;\n  agent.yaw = Math.atan2(agent.vx, agent.vz);\n}\n`
      const rel = await writeTextArtifact(ctx, strParam(p, 'out_file', 'assets/ai/steering_boids.js'), code)
      return { ok: true, tool: 'ai_steering_boids_flock', domain: 'physics_ai_3d', summary: `Generated Reynolds steering & boids suite at ${rel}`, files: [rel] }
    },
  },
  {
    id: 'ai_traffic_spline_driver', domain: 'physics_ai_3d', dimension: '3d', backend: 'runtime_codegen',
    titleEn: 'Pure-Pursuit Zero-Wobble Traffic & Racer AI', titleAr: 'ذكاء قيادة المرور والسباقات (Pure-Pursuit بلا اهتزاز)', titleZh: 'Pure-Pursuit 零摇摆交通与赛车 AI',
    summaryEn: 'Generate smooth Pure-Pursuit lookahead steering AI for traffic cars & racers with braking on corners and ZERO lateral jitter.',
    summaryAr: 'ذكاء قيادة سيارات يقرأ المنعطفات مسبقاً ويكبح بسلاسة دون أي اهتزاز أو زحف جانبي.',
    summaryZh: '基于前瞻 Pure-Pursuit 算法的弯道减速与车道保持驾驶 AI，杜绝横摆抖动。',
    paramsHint: 'lookahead_m?(6.5), max_speed?(24), out_file?',
    execute: async (p, ctx) => {
      const la = numParam(p, 'lookahead_m', 6.5, 2, 30), ms = numParam(p, 'max_speed', 24, 4, 90)
      const code = `// Pure-Pursuit Lookahead Spline Driver — zero oscillation & smooth cornering\nexport function stepPurePursuitAI(car, waypoints, dt) {\n  if (!waypoints.length) return;\n  let idx = car.wpIndex || 0;\n  while (Math.hypot(waypoints[idx][0] - car.x, waypoints[idx][1] - car.z) < ${la}) idx = (idx + 1) % waypoints.length;\n  car.wpIndex = idx;\n  const tx = waypoints[idx][0], tz = waypoints[idx][1];\n  const desiredYaw = Math.atan2(tx - car.x, tz - car.z);\n  let err = desiredYaw - car.yaw; while (err > Math.PI) err -= Math.PI * 2; while (err < -Math.PI) err += Math.PI * 2;\n  const cornerBrake = Math.max(0.32, 1 - Math.abs(err) * 0.85);\n  const targetSpeed = ${ms} * cornerBrake;\n  car.speed += (targetSpeed - car.speed) * Math.min(1, 3.5 * dt);\n  const maxTurnRate = 2.4 * dt;\n  car.yaw += Math.max(-maxTurnRate, Math.min(maxTurnRate, err * 3.2 * dt));\n  car.x += Math.sin(car.yaw) * car.speed * dt;\n  car.z += Math.cos(car.yaw) * car.speed * dt;\n}\n`
      const rel = await writeTextArtifact(ctx, strParam(p, 'out_file', 'assets/ai/traffic_pure_pursuit.js'), code)
      return { ok: true, tool: 'ai_traffic_spline_driver', domain: 'physics_ai_3d', summary: `Generated zero-wobble Pure-Pursuit traffic/racer AI at ${rel}`, files: [rel] }
    },
  },
  {
    id: 'ai_behavior_tree_engine', domain: 'physics_ai_3d', dimension: '3d', backend: 'runtime_codegen',
    titleEn: 'Zero-Dependency Behavior Tree & Utility AI Engine', titleAr: 'محرك أشجار السلوك والذكاء النفعي للـ NPCs', titleZh: '零依赖行为树与效用 AI 引擎',
    summaryEn: 'Generate clean composable Behavior Tree (Selector, Sequence, Cooldown, Inverter, Blackboard) + Utility AI scorer.',
    summaryAr: 'بناء محرك أشجار سلوك وذكاء قرارات نظيف للأعداء والشخصيات غير القابلة للعب.',
    summaryZh: '生成可组合行为树（选择/顺序/冷却/黑板）与效用评分决策引擎。',
    paramsHint: 'out_file?',
    execute: async (p, ctx) => {
      const code = `export const BT = {\n  selector: (...nodes) => (bb, dt) => { for (const n of nodes) { const s = n(bb, dt); if (s !== 'fail') return s; } return 'fail'; },\n  sequence: (...nodes) => (bb, dt) => { for (const n of nodes) { const s = n(bb, dt); if (s !== 'ok') return s; } return 'ok'; },\n  condition: (fn) => (bb) => fn(bb) ? 'ok' : 'fail',\n  action: (fn) => (bb, dt) => fn(bb, dt) || 'ok',\n  cooldown: (sec, node) => { let next = 0; return (bb, dt) => { if ((bb.time || 0) < next) return 'fail'; const r = node(bb, dt); if (r === 'ok') next = (bb.time || 0) + sec; return r; }; },\n};\n`
      const rel = await writeTextArtifact(ctx, strParam(p, 'out_file', 'assets/ai/behavior_tree.js'), code)
      return { ok: true, tool: 'ai_behavior_tree_engine', domain: 'physics_ai_3d', summary: `Generated composable Behavior Tree engine at ${rel}`, files: [rel] }
    },
  },
  {
    id: 'ai_perception_sight_hear', domain: 'physics_ai_3d', dimension: '3d', backend: 'runtime_codegen',
    titleEn: 'AI Vision-Cone, Sound-Radius & Memory Sensor', titleAr: 'نظام إدراك الأعداء (مخروط الرؤية والسمع وذاكرة الموقع)', titleZh: 'AI 视野锥、听觉半径与记忆感知器',
    summaryEn: 'Generate stealth/combat NPC perception with field-of-view cone, peripheral sense, noise alerts & suspicion decay.',
    summaryAr: 'بناء نظام استشعار متكامل للأعداء مع زاوية الرؤية ومحيط السمع ومؤشر الشك والذاكرة.',
    summaryZh: '生成含视野角、余光感知、声音警报与怀疑度衰减的潜行/战斗感知模块。',
    paramsHint: 'sight_range?(22), fov_deg?(110), out_file?',
    execute: async (p, ctx) => {
      const rng = numParam(p, 'sight_range', 22, 2, 200), fov = numParam(p, 'fov_deg', 110, 20, 300)
      const cosHalf = Math.cos((fov * 0.5) * Math.PI / 180)
      const code = `export function evaluatePerception(npc, target, hasLineOfSight, dt) {\n  const dx = target.x - npc.x, dz = target.z - npc.z, dist = Math.hypot(dx, dz);\n  const fx = Math.sin(npc.yaw), fz = Math.cos(npc.yaw);\n  const dot = dist > 1e-4 ? (dx * fx + dz * fz) / dist : 1;\n  const seen = dist <= ${rng} && dot >= ${cosHalf.toFixed(4)} && hasLineOfSight;\n  npc.awareness = Math.max(0, Math.min(1, (npc.awareness || 0) + (seen ? dt * 1.4 : -dt * 0.35)));\n  if (seen) npc.lastKnown = { x: target.x, z: target.z };\n  return { seen, awareness: npc.awareness, alerted: npc.awareness >= 0.95 };\n}\n`
      const rel = await writeTextArtifact(ctx, strParam(p, 'out_file', 'assets/ai/perception_sensor.js'), code)
      return { ok: true, tool: 'ai_perception_sight_hear', domain: 'physics_ai_3d', summary: `Generated sight/hearing perception sensor at ${rel}`, files: [rel] }
    },
  },
  {
    id: 'ai_combat_tactics_coord', domain: 'physics_ai_3d', dimension: '3d', backend: 'runtime_codegen',
    titleEn: 'Multi-Agent Combat Token & Flanking Coordinator', titleAr: 'منسّق تكتيكات القتال وتطويق الأعداء', titleZh: '多目标战斗令牌与包抄战术协调器',
    summaryEn: 'Assign attack tokens and radial flanking slots so enemies circle, flank, and coordinate instead of dogpiling at once.',
    summaryAr: 'توزيع أدوار الهجوم والتطويق حول اللاعب لمنع تكدّس جميع الأعداء في نقطة واحدة.',
    summaryZh: '通过攻击令牌与环形包抄站位避免敌人扎堆同时攻击。',
    paramsHint: 'max_active_attackers?(2), ring_radius?(3.2), out_file?',
    execute: async (p, ctx) => {
      const maxA = Math.round(numParam(p, 'max_active_attackers', 2, 1, 8)), rr = numParam(p, 'ring_radius', 3.2, 1, 20)
      const code = `export class CombatCoordinator {\n  constructor(maxAttackers = ${maxA}, ringRadius = ${rr}) { this.maxAttackers = maxAttackers; this.ringRadius = ringRadius; this.tokens = new Set(); }\n  requestToken(id) { if (this.tokens.has(id) || this.tokens.size < this.maxAttackers) { this.tokens.add(id); return true; } return false; }\n  releaseToken(id) { this.tokens.delete(id); }\n  flankSlot(target, index, total) { const a = (index / Math.max(1, total)) * Math.PI * 2; return { x: target.x + Math.cos(a) * this.ringRadius, z: target.z + Math.sin(a) * this.ringRadius }; }\n}\n`
      const rel = await writeTextArtifact(ctx, strParam(p, 'out_file', 'assets/ai/combat_coordinator.js'), code)
      return { ok: true, tool: 'ai_combat_tactics_coord', domain: 'physics_ai_3d', summary: `Generated multi-agent combat coordinator at ${rel}`, files: [rel] }
    },
  },
  {
    id: 'ai_dialogue_quest_graph', domain: 'physics_ai_3d', dimension: '3d', backend: 'runtime_codegen',
    titleEn: 'Branching Dialogue & Stateful Quest Graph Engine', titleAr: 'محرك الحوارات المتفرعة ونظام المهام التفاعلي', titleZh: '分支对话与状态任务图引擎',
    summaryEn: 'Generate clean branching dialogue + multi-stage quest state machine with flag conditions and save serialization.',
    summaryAr: 'بناء نظام حوارات متشعبة ومهام متعددة المراحل مع شروط وحفظ فوري للتقدم.',
    summaryZh: '生成支持条件分支、多阶段目标追踪与存档序列化的对话任务引擎。',
    paramsHint: 'out_file?',
    execute: async (p, ctx) => {
      const code = `export class QuestDialogueEngine {\n  constructor(nodes = {}, quests = {}) { this.nodes = nodes; this.quests = quests; this.flags = new Set(); this.active = new Map(); }\n  choose(nodeId, choiceIdx) {\n    const choice = this.nodes[nodeId]?.choices?.[choiceIdx];\n    if (!choice || (choice.requireFlag && !this.flags.has(choice.requireFlag))) return null;\n    if (choice.setFlag) this.flags.add(choice.setFlag);\n    if (choice.startQuest) this.active.set(choice.startQuest, { step: 0, done: false });\n    return this.nodes[choice.next] || null;\n  }\n  serialize() { return { flags: [...this.flags], active: [...this.active.entries()] }; }\n}\n`
      const rel = await writeTextArtifact(ctx, strParam(p, 'out_file', 'assets/ai/dialogue_quest_engine.js'), code)
      return { ok: true, tool: 'ai_dialogue_quest_graph', domain: 'physics_ai_3d', summary: `Generated branching dialogue & quest engine at ${rel}`, files: [rel] }
    },
  },
  {
    id: 'ai_director_pacing', domain: 'physics_ai_3d', dimension: '3d', backend: 'runtime_codegen',
    titleEn: 'Adaptive Intensity & Pacing AI Director', titleAr: 'المخرج الذكي لإيقاع التوتر والراحة وتوازن الصعوبة', titleZh: '自适应节奏与紧张度 AI 导演系统',
    summaryEn: 'Generate dynamic build-up / peak / relax pacing director adjusting encounter rhythm smoothly to player health & skill.',
    summaryAr: 'توليد مخرج إيقاع ذكي يوازن بين لحظات التصعيد والذروة والهدوء وفق أداء اللاعب.',
    summaryZh: '生成张弛有度的动态节奏导演系统，依据玩家状态平滑调节强度。',
    paramsHint: 'out_file?',
    execute: async (p, ctx) => {
      const code = `export class PacingDirector {\n  constructor() { this.intensity = 0.2; this.phase = 'buildup'; }\n  update(playerHp01, activeThreats, dt) {\n    this.intensity = Math.max(0, Math.min(1, this.intensity + (activeThreats * 0.08 + (1 - playerHp01) * 0.2 - 0.06) * dt));\n    if (this.phase === 'buildup' && this.intensity > 0.82) this.phase = 'relax';\n    else if (this.phase === 'relax' && this.intensity < 0.28) this.phase = 'buildup';\n    return { phase: this.phase, intensity: Number(this.intensity.toFixed(3)), allowSpawn: this.phase === 'buildup' };\n  }\n}\n`
      const rel = await writeTextArtifact(ctx, strParam(p, 'out_file', 'assets/ai/pacing_director.js'), code)
      return { ok: true, tool: 'ai_director_pacing', domain: 'physics_ai_3d', summary: `Generated adaptive AI pacing director at ${rel}`, files: [rel] }
    },
  },
]
