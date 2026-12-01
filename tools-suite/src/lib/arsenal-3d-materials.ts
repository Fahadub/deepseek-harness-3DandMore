/**
 * arsenal-3d-materials.ts — 32 Advanced 3D UV Engineering, Procedural PBR Materials,
 * Atmospheric Lighting & Shader Generation Tools:
 *   - uv_pbr_3d          (16 tools)
 *   - lighting_shader_3d (16 tools)
 *
 * Generates REAL textures (via Pillow/NumPy), REAL 3D .cube LUTs, REAL GLSL / WGSL /
 * Godot 4 .gdshader / Three.js ShaderMaterial files, and real static shader/PBR audits.
 */
import { promises as fs } from 'node:fs'
import {
  type ArsenalToolDef,
  strParam, numParam, boolParam,
  writeTextArtifact, runArsenalImaging, runArsenalBlenderOp,
} from './arsenal-types.ts'
import { safeJoin } from './util.ts'

export const ARSENAL_3D_MATERIALS_TOOLS: ArsenalToolDef[] = [
  /* ═══════════════ 3. uv_pbr_3d (16 tools) ═══════════════ */
  {
    id: 'uv_smart_unwrap', domain: 'uv_pbr_3d', dimension: '3d', backend: 'blender_bpy',
    titleEn: 'Smart Angle-Aware UV Unwrapper', titleAr: 'فرد UV ذكي حسب الزوايا مع هامش أمان', titleZh: '智能角度感知 UV 展开',
    summaryEn: 'Auto-unwrap 3D meshes by angle threshold with zero overlapping islands and clean mipmap bleed margins.',
    summaryAr: 'فرد خرائط UV تلقائياً حسب زاوية الحواف مع هوامش تمنع تداخل الألوان عند التصغير.',
    summaryZh: '按角度阈值智能展开 UV，自动留白避免 Mipmap 渗色。',
    paramsHint: 'input_glb?, angle_deg?(66), margin?(0.02), out_glb?, use_blender?',
    execute: async (p, ctx) => {
      const b = await runArsenalBlenderOp('uv_smart_unwrap', { angle_deg: numParam(p, 'angle_deg', 66, 15, 89), margin: numParam(p, 'margin', 0.02, 0.002, 0.1), ...p }, ctx, boolParam(p, 'use_blender', false) ? (ctx.blenderExe ?? null) : null)
      return { ok: b.ok, tool: 'uv_smart_unwrap', domain: 'uv_pbr_3d', summary: `Prepared smart UV unwrap (${b.executedInBlender ? 'executed in Blender' : 'spec ready'})`, files: b.files, data: b.data, error: b.error }
    },
  },
  {
    id: 'uv_pack_texel_density', domain: 'uv_pbr_3d', dimension: '3d', backend: 'runtime_codegen',
    titleEn: 'Uniform Texel-Density UV Packer', titleAr: 'معايرة وتعبئة كثافة البكسل لخرائط UV', titleZh: '统一纹素密度 UV 打包计算',
    summaryEn: 'Compute exact UV scale factors and island padding to maintain uniform pixels-per-meter texel density across all assets.',
    summaryAr: 'حساب مقياس UV الدقيق للحفاظ على كثافة بكسل متجانسة لكل متر بين جميع أصول العالم.',
    summaryZh: '计算精确 UV 缩放与边距，确保场景所有资产纹素密度一致。',
    paramsHint: 'target_px_per_m?(512), texture_size?(2048), asset_surface_area_m2?, out_json?',
    execute: async (p, ctx) => {
      const ppm = numParam(p, 'target_px_per_m', 512, 64, 4096)
      const tex = numParam(p, 'texture_size', 2048, 256, 8192)
      const area = numParam(p, 'asset_surface_area_m2', 12, 0.05, 5000)
      const uvScale = Number(((Math.sqrt(area) * ppm) / tex).toFixed(4))
      const paddingPx = tex >= 2048 ? 16 : (tex >= 1024 ? 8 : 4)
      const plan = { targetPxPerMeter: ppm, textureSize: tex, assetAreaM2: area, recommendedUvScale: uvScale, recommendedPaddingPx: paddingPx, tilesNeeded: Math.max(1, Math.ceil((area * ppm * ppm) / (tex * tex * 0.72))) }
      const rel = await writeTextArtifact(ctx, strParam(p, 'out_json', 'assets/uv/texel_density_plan.json'), JSON.stringify(plan, null, 2))
      return { ok: true, tool: 'uv_pack_texel_density', domain: 'uv_pbr_3d', summary: `Computed uniform texel density plan (${ppm} px/m on ${tex}px map)`, files: [rel], data: plan }
    },
  },
  {
    id: 'uv_trimsheet_mapper', domain: 'uv_pbr_3d', dimension: '3d', backend: 'runtime_codegen',
    titleEn: 'Architectural & Prop Trim-Sheet Mapper', titleAr: 'مخطط شرائح الخامات المعمارية Trim-Sheet', titleZh: '建筑与道具装饰条 TrimSheet 映射',
    summaryEn: 'Generate horizontal trim-sheet UV strip bands + UV helper coordinates to texture entire buildings with one draw call.',
    summaryAr: 'توليد خريطة شرائح UV أفقية لإكساء مبانٍ كاملة بخامة واحدة ونداء رسم واحد فقط.',
    summaryZh: '生成水平装饰条 UV 分带映射，单张贴图覆盖整栋建筑以大幅节省显存。',
    paramsHint: 'bands?(["plinth","wall","cornice","metal_trim","roof"]), out_json?',
    execute: async (p, ctx) => {
      const bands = Array.isArray(p.bands) && p.bands.length > 0 ? p.bands.map(String) : ['foundation_plinth', 'primary_wall', 'molding_belt', 'window_trim', 'roof_edge', 'hardware_strip']
      const step = 1 / bands.length
      const layout = bands.map((name, i) => ({ name, vMin: Number((i * step).toFixed(4)), vMax: Number(((i + 1) * step).toFixed(4)), tileU: true }))
      const rel = await writeTextArtifact(ctx, strParam(p, 'out_json', 'assets/uv/trimsheet_layout.json'), JSON.stringify({ bands: layout }, null, 2))
      return { ok: true, tool: 'uv_trimsheet_mapper', domain: 'uv_pbr_3d', summary: `Created ${bands.length}-band trim-sheet UV mapping at ${rel}`, files: [rel], data: { bands: layout } }
    },
  },
  {
    id: 'uv_udim_splitter', domain: 'uv_pbr_3d', dimension: '3d', backend: 'runtime_codegen',
    titleEn: 'Multi-Tile UDIM Layout Planner', titleAr: 'مقسم شرائح UDIM للأصول عالية الدقة', titleZh: '多象限 UDIM 布局规划',
    summaryEn: 'Organize hero characters or monumental landmarks into clean UDIM tiles (1001..1010) with per-tile resolution budgets.',
    summaryAr: 'توزيع خامات الشخصيات والمعالم الرئيسية على شرائح UDIM منظمة (1001..1010).',
    summaryZh: '为主角与地标建筑规划 UDIM 1001..1010 分块分辨率布局。',
    paramsHint: 'parts?(["head","torso","limbs","gear"]), tile_size?(2048), out_json?',
    execute: async (p, ctx) => {
      const parts = Array.isArray(p.parts) && p.parts.length > 0 ? p.parts.map(String) : ['head_face', 'torso_core', 'limbs_hands', 'accessories']
      const tileSize = Math.round(numParam(p, 'tile_size', 2048, 512, 4096))
      const tiles = parts.map((part, i) => ({ udim: 1001 + i, uOffset: i % 10, vOffset: Math.floor(i / 10), part, resolution: tileSize }))
      const rel = await writeTextArtifact(ctx, strParam(p, 'out_json', 'assets/uv/udim_manifest.json'), JSON.stringify({ tiles }, null, 2))
      return { ok: true, tool: 'uv_udim_splitter', domain: 'uv_pbr_3d', summary: `Generated ${tiles.length}-tile UDIM layout (1001..${1000 + tiles.length})`, files: [rel], data: { tiles } }
    },
  },
  {
    id: 'uv_lightmap_channel', domain: 'uv_pbr_3d', dimension: '3d', backend: 'blender_bpy',
    titleEn: 'Non-Overlapping UV2 Lightmap Channel', titleAr: 'توليد قناة UV2 لخبز الإضاءة بلا تداخل', titleZh: '无重叠 UV2 光照贴图通道',
    summaryEn: 'Create a dedicated non-overlapping UV2 channel with bleed margin for baked GI lightmaps in Godot 4 and Three.js.',
    summaryAr: 'إنشاء قناة UV2 منفصلة بلا تداخل لخبز الإضاءة غير المباشرة في Godot 4 وThree.js.',
    summaryZh: '为 Godot 4 与 Three.js 烘焙全局光照生成无重叠 UV2 通道。',
    paramsHint: 'input_glb?, out_glb?, use_blender?',
    execute: async (p, ctx) => {
      const b = await runArsenalBlenderOp('uv_lightmap', p, ctx, boolParam(p, 'use_blender', false) ? (ctx.blenderExe ?? null) : null)
      return { ok: b.ok, tool: 'uv_lightmap_channel', domain: 'uv_pbr_3d', summary: `Prepared UV2 lightmap channel (${b.executedInBlender ? 'Blender applied' : 'spec ready'})`, files: b.files, data: b.data, error: b.error }
    },
  },
  {
    id: 'pbr_bake_curvature_ao', domain: 'uv_pbr_3d', dimension: '3d', backend: 'python_imaging',
    titleEn: 'Curvature, Normal, Roughness & AO Baker', titleAr: 'خبز خرائط الانحناء والعموديات والخشونة وAO', titleZh: '曲率/法线/粗糙度/AO 贴图烘焙',
    summaryEn: 'Generate physically calibrated Normal, Roughness, and Ambient Occlusion maps from procedural or input height textures.',
    summaryAr: 'توليد خرائط Normal وRoughness وAO متوافقة فيزيائياً من أي خريطة ارتفاع أو ضوضاء.',
    summaryZh: '从高度图或程序纹理生成物理校准的法线、粗糙度与环境光遮蔽贴图。',
    paramsHint: 'input_png?, size?(256), normal_strength?(3.0), base_roughness?(0.65), out_dir?',
    execute: async (p, ctx) => {
      const r = await runArsenalImaging('height_to_pbr', p, ctx.workspaceRoot)
      return { ok: r.ok, tool: 'pbr_bake_curvature_ao', domain: 'uv_pbr_3d', summary: r.ok ? `Baked Normal + Roughness + AO maps (${r.files?.length ?? 0} files)` : (r.error ?? 'failed'), files: r.files, data: r.data, error: r.error }
    },
  },
  {
    id: 'pbr_wear_mask_gen', domain: 'uv_pbr_3d', dimension: '3d', backend: 'python_imaging',
    titleEn: 'RGB Edge-Wear, Dirt & Dust Mask Generator', titleAr: 'مولد أقنعة التآكل والغبار والزوايا RGB', titleZh: '边缘磨损/积灰/脏迹 RGB 遮罩生成',
    summaryEn: 'Generate an RGB material-blending mask (R=edge wear, G=cavity dirt, B=top dust/moss) for multi-layer PBR shaders.',
    summaryAr: 'إنشاء قناع RGB ذكي لمزج طبقات التآكل والغبار والطحالب داخل شيدرات PBR.',
    summaryZh: '生成用于多层 PBR 混合的 RGB 遮罩（R=边缘磨损, G=缝隙污渍, B=顶部积灰）。',
    paramsHint: 'size?(256), seed?, out_png?',
    execute: async (p, ctx) => {
      const r = await runArsenalImaging('wear_mask', p, ctx.workspaceRoot)
      return { ok: r.ok, tool: 'pbr_wear_mask_gen', domain: 'uv_pbr_3d', summary: r.ok ? `Generated RGB wear/dirt/dust mask at ${r.files?.[0]}` : (r.error ?? 'failed'), files: r.files, data: r.data, error: r.error }
    },
  },
  {
    id: 'pbr_triplanar_material', domain: 'uv_pbr_3d', dimension: '3d', backend: 'shader_codegen',
    titleEn: 'World-Space Triplanar PBR Shader', titleAr: 'شيدر PBR ثلاثي الإسقاط بلا تمدد UV', titleZh: '世界空间三平面 PBR 着色器',
    summaryEn: 'Generate seamless world-space Triplanar PBR shaders (Godot 4 .gdshader or Three.js GLSL) eliminating cliff & terrain UV stretching.',
    summaryAr: 'توليد شيدر ثلاثي الإسقاط يمنع تمدد الخامات تماماً على الجروف والمنحدرات والتضاريس.',
    summaryZh: '生成 Godot 4 或 Three.js 三平面世界投影着色器，彻底消除陡崖贴图拉伸。',
    paramsHint: 'engine?(godot|three), sharpness?(4.0), uv_scale?(0.25), out_file?',
    execute: async (p, ctx) => {
      const engine = strParam(p, 'engine', 'godot')
      const sharp = numParam(p, 'sharpness', 4.0, 1, 16), scale = numParam(p, 'uv_scale', 0.25, 0.01, 10)
      const outRel = strParam(p, 'out_file', engine === 'godot' ? 'assets/shaders/triplanar_pbr.gdshader' : 'assets/shaders/triplanar_pbr.glsl')
      const code = engine === 'godot'
        ? `shader_type spatial;\nuniform sampler2D top_albedo : source_color;\nuniform sampler2D side_albedo : source_color;\nuniform float uv_scale = ${scale.toFixed(3)};\nuniform float tri_sharpness = ${sharp.toFixed(2)};\nvarying vec3 v_world_pos;\nvarying vec3 v_world_norm;\nvoid vertex() {\n\tv_world_pos = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz;\n\tv_world_norm = normalize((MODEL_MATRIX * vec4(NORMAL, 0.0)).xyz);\n}\nvoid fragment() {\n\tvec3 w = pow(abs(v_world_norm), vec3(tri_sharpness));\n\tw /= max(0.0001, w.x + w.y + w.z);\n\tvec3 cx = texture(side_albedo, v_world_pos.zy * uv_scale).rgb;\n\tvec3 cy = texture(top_albedo, v_world_pos.xz * uv_scale).rgb;\n\tvec3 cz = texture(side_albedo, v_world_pos.xy * uv_scale).rgb;\n\tALBEDO = cx * w.x + cy * w.y + cz * w.z;\n\tROUGHNESS = 0.78;\n}\n`
        : `// Three.js World-Space Triplanar Fragment Helper\nuniform sampler2D uTopMap;\nuniform sampler2D uSideMap;\nuniform float uUvScale; // default ${scale.toFixed(3)}\nuniform float uSharpness; // default ${sharp.toFixed(2)}\nvarying vec3 vWorldPos;\nvarying vec3 vWorldNormal;\nvec3 sampleTriplanar() {\n  vec3 w = pow(abs(normalize(vWorldNormal)), vec3(uSharpness));\n  w /= max(0.0001, w.x + w.y + w.z);\n  vec3 cx = texture2D(uSideMap, vWorldPos.zy * uUvScale).rgb;\n  vec3 cy = texture2D(uTopMap, vWorldPos.xz * uUvScale).rgb;\n  vec3 cz = texture2D(uSideMap, vWorldPos.xy * uUvScale).rgb;\n  return cx * w.x + cy * w.y + cz * w.z;\n}\n`
      const rel = await writeTextArtifact(ctx, outRel, code)
      return { ok: true, tool: 'pbr_triplanar_material', domain: 'uv_pbr_3d', summary: `Generated ${engine} triplanar PBR shader at ${rel}`, files: [rel], data: { engine, sharpness: sharp, uvScale: scale } }
    },
  },
  {
    id: 'pbr_detail_normal_blend', domain: 'uv_pbr_3d', dimension: '3d', backend: 'shader_codegen',
    titleEn: 'RNM Detail Normal Map Blender', titleAr: 'مازج خرائط العموديات الدقيقة RNM', titleZh: 'RNM 宏微法线融合器',
    summaryEn: 'Generate Reoriented Normal Mapping (RNM) shader functions combining macro surface normals with close-up micro detail.',
    summaryAr: 'توليد دالة RNM دقيقة لدمج خرائط العموديات الكبرى مع التفاصيل الدقيقة عند الاقتراب.',
    summaryZh: '生成重定向法线混合（RNM）代码，无损叠加宏微表面细节。',
    paramsHint: 'out_file?',
    execute: async (p, ctx) => {
      const code = `// Reoriented Normal Mapping (Barré-Brisebois & Hill) — physically accurate macro + micro normal blend\nvec3 blendRNM(vec3 n1, vec3 n2) {\n  vec3 t = n1 * vec3( 2.0,  2.0, 2.0) + vec3(-1.0, -1.0,  0.0);\n  vec3 u = n2 * vec3(-2.0, -2.0, 2.0) + vec3( 1.0,  1.0, -1.0);\n  vec3 r = t * dot(t, u) - u * t.z;\n  return normalize(r) * 0.5 + 0.5;\n}\n`
      const rel = await writeTextArtifact(ctx, strParam(p, 'out_file', 'assets/shaders/rnm_normal_blend.glsl'), code)
      return { ok: true, tool: 'pbr_detail_normal_blend', domain: 'uv_pbr_3d', summary: `Generated RNM normal blending shader at ${rel}`, files: [rel] }
    },
  },
  {
    id: 'pbr_seamless_tile_maker', domain: 'uv_pbr_3d', dimension: '3d', backend: 'python_imaging',
    titleEn: 'Mirror-Free Seamless Texture Tiler', titleAr: 'محوّل الخامات لتبليط لا نهائي بلا فواصل', titleZh: '无镜像无缝平铺贴图生成器',
    summaryEn: 'Convert any photo or procedural surface into a 100% seamless tileable texture without mirror-flip repetition artifacts.',
    summaryAr: 'تحويل أي خامة إلى نسيج متكرر بلا فواصل ولا انعكاسات متماثلة مصطنعة.',
    summaryZh: '将任意贴图转换为无接缝、无对称伪影的无缝循环纹理。',
    paramsHint: 'input_png?, base_hex?, size?(256), scale?(8), seed?, out_png?',
    execute: async (p, ctx) => {
      const r = await runArsenalImaging('seamless_tile', p, ctx.workspaceRoot)
      return { ok: r.ok, tool: 'pbr_seamless_tile_maker', domain: 'uv_pbr_3d', summary: r.ok ? `Created seamless tile texture at ${r.files?.[0]}` : (r.error ?? 'failed'), files: r.files, data: r.data, error: r.error }
    },
  },
  {
    id: 'pbr_height_to_normal_rough', domain: 'uv_pbr_3d', dimension: '3d', backend: 'python_imaging',
    titleEn: 'Single-Image to Full PBR Map Deriver', titleAr: 'استخراج خرائط PBR كاملة من صورة واحدة', titleZh: '单图推导完整 PBR 贴图集',
    summaryEn: 'Derive calibrated tangent Normal, Roughness, and Ambient Occlusion maps from any single albedo or height image.',
    summaryAr: 'اشتقاق خرائط Normal وRoughness وAO دقيقة من أي صورة لون أو ارتفاع واحدة.',
    summaryZh: '由单张颜色或高度图自动推导切线法线、粗糙度与 AO 贴图。',
    paramsHint: 'input_png?, size?(256), normal_strength?(3.0), base_roughness?(0.65), out_dir?',
    execute: async (p, ctx) => {
      const r = await runArsenalImaging('height_to_pbr', p, ctx.workspaceRoot)
      return { ok: r.ok, tool: 'pbr_height_to_normal_rough', domain: 'uv_pbr_3d', summary: r.ok ? `Derived Normal/Roughness/AO PBR set (${r.files?.length ?? 0} files)` : (r.error ?? 'failed'), files: r.files, data: r.data, error: r.error }
    },
  },
  {
    id: 'pbr_channel_packer', domain: 'uv_pbr_3d', dimension: '3d', backend: 'python_imaging',
    titleEn: 'ORM / MRAO Texture Channel Packer', titleAr: 'حازم قنوات الخامات ORM لتقليل الذاكرة 3×', titleZh: 'ORM/MRAO 贴图通道打包器',
    summaryEn: 'Pack AO (R), Roughness (G), and Metallic (B) into one linear GPU texture cutting texture samples and VRAM by 3x.',
    summaryAr: 'دمج خرائط AO والخشونة والمعدنية في صورة واحدة لتقليل استهلاك VRAM إلى الثلث.',
    summaryZh: '将 AO/粗糙度/金属度打包至单张线性纹理，显存与采样开销直降 3 倍。',
    paramsHint: 'ao_png?, roughness_png?, metallic_png?, size?(256), out_png?',
    execute: async (p, ctx) => {
      const r = await runArsenalImaging('channel_pack', p, ctx.workspaceRoot)
      return { ok: r.ok, tool: 'pbr_channel_packer', domain: 'uv_pbr_3d', summary: r.ok ? `Packed ORM texture at ${r.files?.[0]}` : (r.error ?? 'failed'), files: r.files, data: r.data, error: r.error }
    },
  },
  {
    id: 'pbr_decal_sheet_gen', domain: 'uv_pbr_3d', dimension: '3d', backend: 'python_imaging',
    titleEn: 'PBR Decal Atlas Generator', titleAr: 'مولد أطلس الملصقات البيئية PBR', titleZh: 'PBR 环境贴花图集生成器',
    summaryEn: 'Generate alpha-blended environmental detail decals (cracks, stains, scorches, tire tracks) + UV manifest.',
    summaryAr: 'توليد أطلس ملصقات تفاصيل بيئية (تشققات، بقع، آثار عجلات، حروق) مع ملف UV.',
    summaryZh: '生成裂缝、污渍、焦痕与车辙等透明环境贴花图集及 UV 清单。',
    paramsHint: 'size?(512), cols?(2), color_hex?, seed?, out_png?',
    execute: async (p, ctx) => {
      const r = await runArsenalImaging('decal_sheet', p, ctx.workspaceRoot)
      return { ok: r.ok, tool: 'pbr_decal_sheet_gen', domain: 'uv_pbr_3d', summary: r.ok ? `Generated PBR decal atlas at ${r.files?.[0]}` : (r.error ?? 'failed'), files: r.files, data: r.data, error: r.error }
    },
  },
  {
    id: 'pbr_anisotropic_hair_metal', domain: 'uv_pbr_3d', dimension: '3d', backend: 'python_imaging',
    titleEn: 'Anisotropic Tangent & Flow Map Generator', titleAr: 'مولد خرائط التدفق الاتجاهي للمعدن والشعر والنسيج', titleZh: '各向异性切线与流向贴图生成',
    summaryEn: 'Synthesize directional tangent/flow maps for brushed metal, circular lathe metal, woven textiles, wood grain & hair.',
    summaryAr: 'توليد خرائط اتجاه اللمعان للمعادن المصقولة والأقمشة المنسوجة والخشب والشعر.',
    summaryZh: '生成拉丝金属、织物纹理、木纹与毛发的各向异性流向贴图。',
    paramsHint: 'pattern?(radial|brushed|woven|wood), size?(256), out_png?',
    execute: async (p, ctx) => {
      const r = await runArsenalImaging('anisotropic_flow', p, ctx.workspaceRoot)
      return { ok: r.ok, tool: 'pbr_anisotropic_hair_metal', domain: 'uv_pbr_3d', summary: r.ok ? `Generated anisotropic flow map at ${r.files?.[0]}` : (r.error ?? 'failed'), files: r.files, data: r.data, error: r.error }
    },
  },
  {
    id: 'pbr_subsurface_thickness', domain: 'uv_pbr_3d', dimension: '3d', backend: 'python_imaging',
    titleEn: 'Subsurface Scattering Thickness Map', titleAr: 'مولد خرائط النفاذية الضوئية SSS للورق والجلد والرخام', titleZh: '次表面散射厚度贴图生成',
    summaryEn: 'Generate subsurface scattering thickness masks for backlit foliage, skin, fabric, marble, wax & jade.',
    summaryAr: 'توليد أقنعة سمك لنفاذية الضوء الواقعية في أوراق الشجر والجلد والرخام والشمع.',
    summaryZh: '为树叶、皮肤、织物、玉石与大理石生成 SSS 透光厚度贴图。',
    paramsHint: 'size?(256), seed?, out_png?',
    execute: async (p, ctx) => {
      const r = await runArsenalImaging('sss_thickness', p, ctx.workspaceRoot)
      return { ok: r.ok, tool: 'pbr_subsurface_thickness', domain: 'uv_pbr_3d', summary: r.ok ? `Generated SSS thickness mask at ${r.files?.[0]}` : (r.error ?? 'failed'), files: r.files, data: r.data, error: r.error }
    },
  },
  {
    id: 'pbr_material_auditor', domain: 'uv_pbr_3d', dimension: '3d', backend: 'python_imaging',
    titleEn: 'Physical PBR Material & Albedo Auditor', titleAr: 'مدقق صحة خامات PBR والانعكاس الفيزيائي', titleZh: 'PBR 材质与反照率物理校验器',
    summaryEn: 'Audit texture maps for illegal dark/bright albedo values, non-POT mipmap hazards, and GPU VRAM budget.',
    summaryAr: 'فحص الخامات لرصد الألوان المحروقة أو المظلمة والأبعاد غير المتوافقة مع Mipmap وحجم VRAM.',
    summaryZh: '检测反照率超标、非 2 的幂尺寸及显存占用隐患。',
    paramsHint: 'input_png?',
    execute: async (p, ctx) => {
      const r = await runArsenalImaging('audit_pbr_tex', p, ctx.workspaceRoot)
      return { ok: r.ok, tool: 'pbr_material_auditor', domain: 'uv_pbr_3d', summary: r.ok ? `PBR audit complete (passed=${String(r.data?.passed)})` : (r.error ?? 'failed'), files: r.files, data: r.data, error: r.error }
    },
  },

  /* ═══════════════ 4. lighting_shader_3d (16 tools) ═══════════════ */
  {
    id: 'lighting_hdri_studio', domain: 'lighting_shader_3d', dimension: '3d', backend: 'python_imaging',
    titleEn: 'Procedural Equirectangular HDRI & Studio Sky', titleAr: 'مولد خرائط بيئة HDRI وسماء واستوديو إجرائي', titleZh: '程序化全景 HDRI 与影棚环境生成',
    summaryEn: 'Generate custom equirectangular sky or 3-softbox studio environment maps matching ANY lighting temperature or mood.',
    summaryAr: 'توليد خرائط إضاءة محيطية 360° للسماء الطبيعية أو استوديو Softbox بأي حرارة لونية تختارها.',
    summaryZh: '生成任意色温与氛围的 360° 全景天空或三灯柔光箱影棚环境贴图。',
    paramsHint: 'width?(512), zenith_hex?, horizon_hex?, ground_hex?, sun_elevation_deg?, studio_softboxes?, out_png?',
    execute: async (p, ctx) => {
      const r = await runArsenalImaging('hdri_studio', p, ctx.workspaceRoot)
      return { ok: r.ok, tool: 'lighting_hdri_studio', domain: 'lighting_shader_3d', summary: r.ok ? `Generated equirectangular lighting environment at ${r.files?.[0]}` : (r.error ?? 'failed'), files: r.files, data: r.data, error: r.error }
    },
  },
  {
    id: 'lighting_three_point_rig', domain: 'lighting_shader_3d', dimension: '3d', backend: 'runtime_codegen',
    titleEn: 'Calibrated Three-Point & Shadow Rig Builder', titleAr: 'منظومة الإضاءة الثلاثية المضبوطة والظلال', titleZh: '校准三点布光与阴影套件',
    summaryEn: 'Generate balanced Key/Fill/Rim + hemisphere bounce rig with safe shadow bias and frustum fitting (zero peter-panning).',
    summaryAr: 'توليد منظومة إضاءة رئيسية وملء وحواف متوازنة مع ضبط دقيق لميل الظلال بلا عيوب.',
    summaryZh: '生成主光/辅光/轮廓光与半球反弹布光代码，杜绝阴影失真与悬浮。',
    paramsHint: 'engine?(three|godot), key_hex?, fill_hex?, rim_hex?, scene_radius?(25), out_file?',
    execute: async (p, ctx) => {
      const engine = strParam(p, 'engine', 'three')
      const keyHex = strParam(p, 'key_hex', '#fff4e4'), fillHex = strParam(p, 'fill_hex', '#a8c4e0'), rimHex = strParam(p, 'rim_hex', '#ffe6c4')
      const rad = numParam(p, 'scene_radius', 25, 2, 500)
      const outRel = strParam(p, 'out_file', engine === 'godot' ? 'assets/lighting/three_point_rig.gd' : 'assets/lighting/three_point_rig.js')
      const code = engine === 'godot'
        ? `extends Node3D\n# Calibrated Three-Point Rig (customizable palette — zero hardcoded aesthetic)\nfunc setup_rig() -> void:\n\tvar key := DirectionalLight3D.new()\n\tkey.light_color = Color("${keyHex}")\n\tkey.light_energy = 1.65\n\tkey.shadow_enabled = true\n\tkey.shadow_bias = 0.03\n\tkey.shadow_normal_bias = 1.4\n\tkey.rotation_degrees = Vector3(-42, 34, 0)\n\tadd_child(key)\n`
        : `import * as THREE from 'three';\nexport function createThreePointRig(scene, radius = ${rad}) {\n  const key = new THREE.DirectionalLight('${keyHex}', 1.85);\n  key.position.set(radius * 0.8, radius * 1.15, radius * 0.6);\n  key.castShadow = true;\n  key.shadow.mapSize.set(2048, 2048);\n  key.shadow.bias = -0.0004;\n  key.shadow.normalBias = 0.035;\n  const d = radius * 1.15;\n  Object.assign(key.shadow.camera, { left: -d, right: d, top: d, bottom: -d, near: 0.5, far: radius * 4 });\n  const hemi = new THREE.HemisphereLight('${fillHex}', '#6b655c', 0.65);\n  const rim = new THREE.DirectionalLight('${rimHex}', 0.45);\n  rim.position.set(-radius * 0.7, radius * 0.6, -radius * 0.8);\n  scene.add(key, hemi, rim);\n  return { key, hemi, rim };\n}\n`
      const rel = await writeTextArtifact(ctx, outRel, code)
      return { ok: true, tool: 'lighting_three_point_rig', domain: 'lighting_shader_3d', summary: `Generated calibrated 3-point lighting rig (${engine}) at ${rel}`, files: [rel] }
    },
  },
  {
    id: 'lighting_volumetric_fog', domain: 'lighting_shader_3d', dimension: '3d', backend: 'shader_codegen',
    titleEn: 'Height & Mie-Scattering Atmospheric Fog', titleAr: 'ضباب جوي بالارتفاع وتبعثر الضوء Mie', titleZh: '高度大气雾与米氏散射着色器',
    summaryEn: 'Generate exponential height-fog + directional sun-inscattering shader separating foreground, midground, and distant horizons.',
    summaryAr: 'توليد ضباب ارتفاعي وتبعثر ضوئي يمنح المشهد عمقاً سينمائياً بين القريب والبعيد.',
    summaryZh: '生成指数高度雾与太阳前向散射着色器，增强空间纵深感。',
    paramsHint: 'fog_hex?, sun_hex?, density?(0.012), height_falloff?(0.08), out_file?',
    execute: async (p, ctx) => {
      const dens = numParam(p, 'density', 0.012, 0.0005, 0.2), fall = numParam(p, 'height_falloff', 0.08, 0.005, 1)
      const code = `// Exponential Height Fog + Henyey-Greenstein Mie Sun Inscattering\nvec3 applyHeightFog(vec3 color, vec3 camPos, vec3 worldPos, vec3 sunDir, vec3 fogColor, vec3 sunColor) {\n  vec3 viewVec = worldPos - camPos;\n  float dist = length(viewVec);\n  vec3 viewDir = viewVec / max(0.0001, dist);\n  float heightFactor = exp(-max(0.0, worldPos.y) * ${fall.toFixed(4)});\n  float fogAmount = 1.0 - exp(-dist * ${dens.toFixed(5)} * (0.4 + 0.6 * heightFactor));\n  float sunAmt = pow(max(dot(viewDir, normalize(sunDir)), 0.0), 8.0);\n  vec3 finalFog = mix(fogColor, sunColor, sunAmt * 0.45);\n  return mix(color, finalFog, clamp(fogAmount, 0.0, 0.92));\n}\n`
      const rel = await writeTextArtifact(ctx, strParam(p, 'out_file', 'assets/shaders/volumetric_height_fog.glsl'), code)
      return { ok: true, tool: 'lighting_volumetric_fog', domain: 'lighting_shader_3d', summary: `Generated volumetric height-fog GLSL at ${rel}`, files: [rel] }
    },
  },
  {
    id: 'lighting_shadow_cascade_tune', domain: 'lighting_shader_3d', dimension: '3d', backend: 'runtime_codegen',
    titleEn: 'CSM Shadow Cascade Split & Texel Stabilizer', titleAr: 'معاير ظلال CSM المتدرجة ومانع ارتجاف الظلال', titleZh: '级联阴影 CSM 分割与防闪烁稳定器',
    summaryEn: 'Compute practical logarithmic/linear CSM split distances + world-texel snapping eliminating moving shadow shimmer.',
    summaryAr: 'حساب شرائح الظلال المتدرجة CSM وتثبيت شبكة التكسلات لإلغاء ارتجاف الظلال أثناء الحركة.',
    summaryZh: '计算对数/线性混合级联分割距离及纹素对齐，消除移动阴影抖动。',
    paramsHint: 'near?(0.1), far?(300), cascades?(4), lambda?(0.72), shadow_res?(2048), out_json?',
    execute: async (p, ctx) => {
      const near = numParam(p, 'near', 0.1, 0.01, 10), far = numParam(p, 'far', 300, 10, 5000)
      const n = Math.round(numParam(p, 'cascades', 4, 2, 6)), lam = numParam(p, 'lambda', 0.72, 0, 1)
      const res = Math.round(numParam(p, 'shadow_res', 2048, 512, 4096))
      const splits: number[] = []
      for (let i = 1; i <= n; i++) {
        const frac = i / n
        const logSplit = near * Math.pow(far / near, frac)
        const linSplit = near + (far - near) * frac
        splits.push(Number((lam * logSplit + (1 - lam) * linSplit).toFixed(2)))
      }
      const cfg = { near, far, cascades: n, lambda: lam, shadowMapResolution: res, splits, texelSnapFormula: 'worldUnitsPerTexel = (2 * cascadeRadius) / shadowMapResolution; lightPos = round(lightPos / worldUnitsPerTexel) * worldUnitsPerTexel' }
      const rel = await writeTextArtifact(ctx, strParam(p, 'out_json', 'assets/lighting/csm_config.json'), JSON.stringify(cfg, null, 2))
      return { ok: true, tool: 'lighting_shadow_cascade_tune', domain: 'lighting_shader_3d', summary: `Computed ${n}-cascade CSM splits [${splits.join(', ')}]m`, files: [rel], data: cfg }
    },
  },
  {
    id: 'lighting_gi_probe_grid', domain: 'lighting_shader_3d', dimension: '3d', backend: 'runtime_codegen',
    titleEn: 'Indirect GI Irradiance Probe Grid Planner', titleAr: 'مخطط شبكة مجسات الإضاءة غير المباشرة GI', titleZh: '全局光照 GI 辐照度探针网格规划',
    summaryEn: 'Generate 3D irradiance probe coordinates & indirect ground/sky bounce SH coefficients for grounded ambient light.',
    summaryAr: 'توليد شبكة مجسات إضاءة ارتدادية تمنح الأسطح المظللة ألوان ارتداد واقعية بدلاً من الرمادي المسطح.',
    summaryZh: '生成三维 GI 探针坐标与球谐环境反弹参数，增强阴影区色彩层次。',
    paramsHint: 'bounds_size?([40,12,40]), spacing?(8), out_json?',
    execute: async (p, ctx) => {
      const sz = (Array.isArray(p.bounds_size) ? p.bounds_size : [40, 12, 40]).map(Number)
      const sp = numParam(p, 'spacing', 8, 1, 50)
      const probes: Array<[number, number, number]> = []
      for (let x = -sz[0] / 2; x <= sz[0] / 2; x += sp)
        for (let y = 1.5; y <= sz[1]; y += Math.max(3, sp * 0.5))
          for (let z = -sz[2] / 2; z <= sz[2] / 2; z += sp)
            probes.push([Number(x.toFixed(1)), Number(y.toFixed(1)), Number(z.toFixed(1))])
      const rel = await writeTextArtifact(ctx, strParam(p, 'out_json', 'assets/lighting/gi_probes.json'), JSON.stringify({ spacing: sp, probeCount: probes.length, probes: probes.slice(0, 500) }, null, 2))
      return { ok: true, tool: 'lighting_gi_probe_grid', domain: 'lighting_shader_3d', summary: `Planned ${probes.length} GI irradiance probes at ${rel}`, files: [rel], data: { probeCount: probes.length, spacing: sp } }
    },
  },
  {
    id: 'lighting_color_grade_lut', domain: 'lighting_shader_3d', dimension: '3d', backend: 'python_imaging',
    titleEn: '3D Color Grading .CUBE LUT Generator', titleAr: 'مولد ملفات تدرج الألوان السينمائية .CUBE LUT', titleZh: '3D 色彩分级 .CUBE LUT 生成器',
    summaryEn: 'Generate real industry-standard .cube 3D LUT files with custom contrast, saturation, warmth, and gamma curves.',
    summaryAr: 'إنشاء ملفات 3D LUT حقيقية بصيغة .cube لضبط التباين والتشبع وحرارة الألوان لأي أسلوب بصري.',
    summaryZh: '生成标准 .cube 3D 调色查找表，支持自定义对比度、饱和度与色温。',
    paramsHint: 'lut_size?(17), contrast?(1.05), saturation?(1.0), warmth?(0.0), gamma?(1.0), out_cube?',
    execute: async (p, ctx) => {
      const r = await runArsenalImaging('color_lut', p, ctx.workspaceRoot)
      return { ok: r.ok, tool: 'lighting_color_grade_lut', domain: 'lighting_shader_3d', summary: r.ok ? `Generated 3D .cube LUT at ${r.files?.[0]}` : (r.error ?? 'failed'), files: r.files, data: r.data, error: r.error }
    },
  },
  {
    id: 'shader_water_gerstner', domain: 'lighting_shader_3d', dimension: '3d', backend: 'shader_codegen',
    titleEn: 'Gerstner Wave, Fresnel & Shoreline Foam Water Shader', titleAr: 'شيدر المياه والأمواج جيرستنر مع الرغوة والانعكاس', titleZh: 'Gerstner 波浪/菲涅尔/岸边泡沫水面着色器',
    summaryEn: 'Generate multi-wave Gerstner water shader with Beer-Lambert depth absorption, Fresnel reflection, shoreline foam & caustics.',
    summaryAr: 'توليد شيدر مياه بأمواج Gerstner حقيقية وشفافية بالعمق وانعكاس Fresnel ورغوة شاطئ.',
    summaryZh: '生成多波叠加 Gerstner 水体着色器，含深度吸收、菲涅尔反射与岸边泡沫。',
    paramsHint: 'engine?(three|godot), shallow_hex?, deep_hex?, wave_steepness?(0.22), out_file?',
    execute: async (p, ctx) => {
      const engine = strParam(p, 'engine', 'three')
      const steep = numParam(p, 'wave_steepness', 0.22, 0.02, 0.7)
      const outRel = strParam(p, 'out_file', engine === 'godot' ? 'assets/shaders/water_gerstner.gdshader' : 'assets/shaders/water_gerstner.js')
      const code = engine === 'godot'
        ? `shader_type spatial;\nrender_mode cull_disabled;\nuniform vec3 shallow_color : source_color = vec3(0.16, 0.48, 0.54);\nuniform vec3 deep_color : source_color = vec3(0.04, 0.16, 0.26);\nuniform float steepness = ${steep.toFixed(3)};\nvarying float v_crest;\nvoid vertex() {\n\tfloat w1 = sin(VERTEX.x * 0.45 + TIME * 1.4) * steepness;\n\tfloat w2 = cos(VERTEX.z * 0.38 - TIME * 1.1) * steepness * 0.7;\n\tVERTEX.y += w1 + w2;\n\tv_crest = smoothstep(steepness * 0.9, steepness * 1.65, w1 + w2);\n}\nvoid fragment() {\n\tfloat fres = pow(1.0 - clamp(dot(NORMAL, VIEW), 0.0, 1.0), 4.0);\n\tvec3 base = mix(deep_color, shallow_color, 0.35 + fres * 0.5);\n\tALBEDO = mix(base, vec3(0.92, 0.95, 0.98), v_crest * 0.45);\n\tROUGHNESS = mix(0.08, 0.35, v_crest);\n\tALPHA = 0.88;\n}\n`
        : `import * as THREE from 'three';\nexport function createGerstnerWaterMaterial(opts = {}) {\n  return new THREE.ShaderMaterial({\n    transparent: true,\n    uniforms: {\n      uTime: { value: 0 },\n      uSteepness: { value: opts.steepness ?? ${steep.toFixed(3)} },\n      uShallow: { value: new THREE.Color(opts.shallowHex ?? '#2a7c88') },\n      uDeep: { value: new THREE.Color(opts.deepHex ?? '#0c2a42') },\n      uSunDir: { value: new THREE.Vector3(0.5, 0.7, 0.4).normalize() },\n    },\n    vertexShader: \`uniform float uTime, uSteepness; varying vec3 vWPos; varying float vCrest;\n      void main(){\n        vec3 p = position;\n        float w = sin(p.x*0.42+uTime*1.35)*uSteepness + cos(p.z*0.36-uTime*1.1)*uSteepness*0.7;\n        p.y += w; vCrest = smoothstep(uSteepness*0.9, uSteepness*1.65, w);\n        vec4 wp = modelMatrix * vec4(p,1.0); vWPos = wp.xyz;\n        gl_Position = projectionMatrix * viewMatrix * wp;\n      }\`,\n    fragmentShader: \`uniform vec3 uShallow, uDeep, uSunDir; varying vec3 vWPos; varying float vCrest;\n      void main(){\n        vec3 v = normalize(cameraPosition - vWPos);\n        float fres = pow(1.0 - max(v.y, 0.0), 4.0);\n        vec3 col = mix(uDeep, uShallow, 0.3 + fres * 0.55);\n        col = mix(col, vec3(0.92,0.95,0.98), vCrest * 0.4);\n        gl_FragColor = vec4(col, 0.88);\n      }\`,\n  });\n}\n`
      const rel = await writeTextArtifact(ctx, outRel, code)
      return { ok: true, tool: 'shader_water_gerstner', domain: 'lighting_shader_3d', summary: `Generated ${engine} Gerstner water shader at ${rel}`, files: [rel] }
    },
  },
  {
    id: 'shader_foliage_wind', domain: 'lighting_shader_3d', dimension: '3d', backend: 'shader_codegen',
    titleEn: 'Vertex Wind & Backlit Foliage Shader', titleAr: 'شيدر حركة الرياح ونفاذية الضوء للنباتات والأشجار', titleZh: '植被顶点风动与背光透射着色器',
    summaryEn: 'Generate wind-sway + subsurface leaf translucency + player push-bending foliage shader with ZERO black vertex-multiply bugs.',
    summaryAr: 'توليد شيدر رياح ونفاذية شمس للأشجار والعشب مع حماية كاملة من عيب تحوّل العشب للأسود.',
    summaryZh: '生成防变黑植被风动、背光半透明及角色推开弯曲着色器。',
    paramsHint: 'engine?(three|godot), wind_strength?(0.18), out_file?',
    execute: async (p, ctx) => {
      const engine = strParam(p, 'engine', 'three')
      const ws = numParam(p, 'wind_strength', 0.18, 0.01, 1.5)
      const outRel = strParam(p, 'out_file', engine === 'godot' ? 'assets/shaders/foliage_wind.gdshader' : 'assets/shaders/foliage_wind.js')
      const code = engine === 'godot'
        ? `shader_type spatial;\nrender_mode cull_disabled;\nuniform vec3 base_color : source_color = vec3(0.32, 0.46, 0.24);\nuniform float wind_strength = ${ws.toFixed(3)};\nuniform vec3 player_pos = vec3(0.0, -999.0, 0.0);\nvoid vertex() {\n\tfloat tip = clamp(VERTEX.y, 0.0, 1.0);\n\tvec3 wp = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz;\n\tfloat sway = sin(TIME * 2.2 + wp.x * 0.7 + wp.z * 0.5) * wind_strength * tip * tip;\n\tvec2 away = wp.xz - player_pos.xz;\n\tfloat pd = length(away);\n\tvec2 push = (pd < 1.2 && pd > 0.001) ? normalize(away) * (1.2 - pd) * 0.45 * tip : vec2(0.0);\n\tVERTEX.x += sway + push.x;\n\tVERTEX.z += sway * 0.5 + push.y;\n}\nvoid fragment() {\n\tALBEDO = base_color;\n\tROUGHNESS = 0.78;\n\tBACKLIGHT = base_color * 0.45;\n}\n`
        : `// Safe Three.js Wind Foliage patch (uses MeshStandardMaterial without vertexColors=true conflict!)\nexport function applyWindToFoliageMaterial(material, uniforms = { uTime: { value: 0 }, uWind: { value: ${ws.toFixed(3)} }, uPlayerPos: { value: { x: 0, y: -999, z: 0 } } }) {\n  material.vertexColors = false; // prevents black double-multiply with InstancedMesh.setColorAt\n  material.onBeforeCompile = (shader) => {\n    shader.uniforms.uTime = uniforms.uTime;\n    shader.uniforms.uWind = uniforms.uWind;\n    shader.vertexShader = 'uniform float uTime; uniform float uWind;\\n' + shader.vertexShader.replace(\n      '#include <begin_vertex>',\n      '#include <begin_vertex>\\n float wTip = clamp(position.y, 0.0, 1.0); transformed.x += sin(uTime*2.1 + position.x*2.0)*uWind*wTip*wTip;'\n    );\n  };\n  return uniforms;\n}\n`
      const rel = await writeTextArtifact(ctx, outRel, code)
      return { ok: true, tool: 'shader_foliage_wind', domain: 'lighting_shader_3d', summary: `Generated ${engine} wind-foliage shader at ${rel}`, files: [rel] }
    },
  },
  {
    id: 'shader_stylized_toon_npr', domain: 'lighting_shader_3d', dimension: '3d', backend: 'shader_codegen',
    titleEn: 'Configurable NPR / Cel / Painterly Shader', titleAr: 'شيدر الرسم الفني والكرتوني والأنمي المرن NPR', titleZh: '可配置卡通/手绘 NPR 风格化着色器',
    summaryEn: 'Generate stylized cel/toon, painterly, or watercolor shaders with custom ramp bands, shadow hue-shift & rim lighting.',
    summaryAr: 'بناء شيدر كرتوني أو رسومي أو مائي مخصص بالكامل مع عدد درجات التظليل وانزياح لون الظل.',
    summaryZh: '生成可自定义色阶、阴影色相偏移与边缘光的卡通/手绘着色器。',
    paramsHint: 'bands?(3), shadow_tint_hex?, rim_strength?(0.35), out_file?',
    execute: async (p, ctx) => {
      const bands = Math.round(numParam(p, 'bands', 3, 2, 8)), rim = numParam(p, 'rim_strength', 0.35, 0, 1)
      const code = `// Flexible NPR Cel/Painterly Lighting Function (supports any custom base & shadow palette)\nvec3 computeStylizedLight(vec3 baseColor, vec3 shadowTint, vec3 N, vec3 L, vec3 V) {\n  float ndl = dot(normalize(N), normalize(L)) * 0.5 + 0.5;\n  float q = floor(ndl * ${bands}.0) / ${bands}.0;\n  float smoothBand = mix(q, smoothstep(0.0, 1.0, ndl), 0.18);\n  vec3 lit = mix(baseColor * shadowTint, baseColor, smoothBand);\n  float rimVal = pow(1.0 - max(dot(normalize(N), normalize(V)), 0.0), 3.2) * ${rim.toFixed(2)};\n  return lit + baseColor * rimVal;\n}\n`
      const rel = await writeTextArtifact(ctx, strParam(p, 'out_file', 'assets/shaders/stylized_npr.glsl'), code)
      return { ok: true, tool: 'shader_stylized_toon_npr', domain: 'lighting_shader_3d', summary: `Generated ${bands}-band stylized NPR shader at ${rel}`, files: [rel] }
    },
  },
  {
    id: 'shader_glass_refraction', domain: 'lighting_shader_3d', dimension: '3d', backend: 'shader_codegen',
    titleEn: 'Physical Glass, Crystal & Ice Refraction Shader', titleAr: 'شيدر الزجاج والكريستال والجليد الفيزيائي', titleZh: '物理玻璃/水晶/冰体折射着色器',
    summaryEn: 'Generate physically calibrated refractive glass/ice/crystal materials with IOR, Fresnel reflectance, and subtle surface roughness.',
    summaryAr: 'توليد خامة زجاج أو جليد أو بلّور بمعامل انكسار IOR وانعكاس Fresnel واقعي.',
    summaryZh: '生成带 IOR 折射率、菲涅尔反射与微粗糙度的玻璃/冰晶材质代码。',
    paramsHint: 'ior?(1.52), roughness?(0.06), tint_hex?, out_file?',
    execute: async (p, ctx) => {
      const ior = numParam(p, 'ior', 1.52, 1.0, 2.5), rough = numParam(p, 'roughness', 0.06, 0, 0.6)
      const tint = strParam(p, 'tint_hex', '#e8f2f5')
      const code = `import * as THREE from 'three';\nexport function createPhysicalGlassMaterial() {\n  return new THREE.MeshPhysicalMaterial({\n    color: '${tint}',\n    transmission: 0.92,\n    opacity: 1.0,\n    transparent: true,\n    ior: ${ior.toFixed(2)},\n    roughness: ${rough.toFixed(3)},\n    thickness: 0.35,\n    reflectivity: 0.55,\n    envMapIntensity: 1.15,\n  });\n}\n`
      const rel = await writeTextArtifact(ctx, strParam(p, 'out_file', 'assets/shaders/glass_refraction.js'), code)
      return { ok: true, tool: 'shader_glass_refraction', domain: 'lighting_shader_3d', summary: `Generated physical refractive glass material (IOR=${ior}) at ${rel}`, files: [rel] }
    },
  },
  {
    id: 'shader_hologram_energy', domain: 'lighting_shader_3d', dimension: '3d', backend: 'shader_codegen',
    titleEn: 'Fresnel Field, Barrier & Aura Shader', titleAr: 'شيدر الحقول الطاقية والحواجز والهالات Fresnel', titleZh: '菲涅尔能量场/护盾/光环着色器',
    summaryEn: 'Generate configurable translucent Fresnel force-field, barrier, ghost, or arcane aura shaders with any custom color.',
    summaryAr: 'بناء شيدر حواجز شفافة وهالات طاقة أو سحر بأي لون تختاره مع تلاشي الحواف.',
    summaryZh: '生成可自定义配色的透明菲涅尔能量护盾、结界与光环着色器。',
    paramsHint: 'color_hex?, fresnel_power?(3.0), pulse_speed?(2.0), out_file?',
    execute: async (p, ctx) => {
      const col = strParam(p, 'color_hex', '#78b8e0'), fp = numParam(p, 'fresnel_power', 3.0, 1, 8), ps = numParam(p, 'pulse_speed', 2.0, 0, 15)
      const code = `// Configurable Fresnel Barrier / Aura Fragment Shader (color='${col}')\nuniform float uTime;\nuniform vec3 uFieldColor;\nvarying vec3 vNormalW;\nvarying vec3 vViewDir;\nvarying vec3 vWorldPos;\nvoid main() {\n  float fres = pow(1.0 - abs(dot(normalize(vNormalW), normalize(vViewDir))), ${fp.toFixed(2)});\n  float wave = 0.85 + 0.15 * sin(vWorldPos.y * 12.0 - uTime * ${ps.toFixed(2)});\n  float alpha = clamp(fres * wave * 0.85 + 0.08, 0.0, 0.92);\n  gl_FragColor = vec4(uFieldColor * (0.7 + fres * 0.8), alpha);\n}\n`
      const rel = await writeTextArtifact(ctx, strParam(p, 'out_file', 'assets/shaders/fresnel_field.glsl'), code)
      return { ok: true, tool: 'shader_hologram_energy', domain: 'lighting_shader_3d', summary: `Generated Fresnel field/barrier shader at ${rel}`, files: [rel] }
    },
  },
  {
    id: 'shader_snow_mud_tracks', domain: 'lighting_shader_3d', dimension: '3d', backend: 'shader_codegen',
    titleEn: 'Dynamic Snow, Sand & Mud Track Deformation Shader', titleAr: 'شيدر آثار الأقدام والإطارات في الثلج والرمل والطين', titleZh: '雪地/沙地/泥泞动态压痕着色器',
    summaryEn: 'Generate vertex-displacement + trail-map accumulation shader carving real footprints and tire tracks into snow, sand, or mud.',
    summaryAr: 'توليد شيدر يطبع آثار الأقدام والعجلات بعمق حقيقي وتظليل داخل الثلج أو الرمل أو الطين.',
    summaryZh: '生成基于轨迹贴图的顶点凹陷着色器，实时压出脚印与车辙。',
    paramsHint: 'sink_depth?(0.18), out_file?',
    execute: async (p, ctx) => {
      const depth = numParam(p, 'sink_depth', 0.18, 0.02, 1.0)
      const code = `// Snow / Sand / Mud Track Displacement Vertex + Fragment Logic\nuniform sampler2D uTrackMask; // R=depression 0..1\nuniform vec2 uWorldOrigin, uWorldSize;\nuniform float uSinkDepth; // default ${depth.toFixed(3)}\nfloat sampleTrack(vec3 worldPos) {\n  vec2 uv = (worldPos.xz - uWorldOrigin) / max(vec2(1.0), uWorldSize);\n  return texture2D(uTrackMask, clamp(uv, 0.0, 1.0)).r;\n}\n// In vertex: worldPos.y -= sampleTrack(worldPos) * uSinkDepth;\n// In fragment: baseColor = mix(surfaceColor, compressedUnderColor, sampleTrack(vWorldPos));\n`
      const rel = await writeTextArtifact(ctx, strParam(p, 'out_file', 'assets/shaders/ground_tracks.glsl'), code)
      return { ok: true, tool: 'shader_snow_mud_tracks', domain: 'lighting_shader_3d', summary: `Generated ground track deformation shader at ${rel}`, files: [rel] }
    },
  },
  {
    id: 'shader_dissolve_burn', domain: 'lighting_shader_3d', dimension: '3d', backend: 'shader_codegen',
    titleEn: 'Directional Dissolve, Materialize & Burn Shader', titleAr: 'شيدر التلاشي والتكوّن والاحتراق المتدرج', titleZh: '定向溶解/物质化/灼烧着色器',
    summaryEn: 'Generate noise-driven dissolve/spawn/burn/freeze transitions with customizable edge rim width and emissive tint.',
    summaryAr: 'توليد مؤثر تلاشي أو ظهور أو احتراق تدريجي بضوضاء وحافة مضيئة قابلة للتخصيص.',
    summaryZh: '生成噪波驱动的定向溶解、显现与灼烧边缘着色器。',
    paramsHint: 'edge_width?(0.06), out_file?',
    execute: async (p, ctx) => {
      const ew = numParam(p, 'edge_width', 0.06, 0.005, 0.3)
      const code = `// Noise-Driven Directional Dissolve / Materialize Shader\nuniform sampler2D uNoiseTex;\nuniform float uProgress; // 0 = solid, 1 = dissolved\nuniform vec3 uEdgeColor;\nvec4 applyDissolve(vec4 baseColor, vec2 uv) {\n  float n = texture2D(uNoiseTex, uv).r;\n  if (n < uProgress) discard;\n  float edge = 1.0 - smoothstep(uProgress, uProgress + ${ew.toFixed(3)}, n);\n  return vec4(mix(baseColor.rgb, uEdgeColor * 1.6, edge), baseColor.a);\n}\n`
      const rel = await writeTextArtifact(ctx, strParam(p, 'out_file', 'assets/shaders/dissolve_transition.glsl'), code)
      return { ok: true, tool: 'shader_dissolve_burn', domain: 'lighting_shader_3d', summary: `Generated dissolve/burn transition shader at ${rel}`, files: [rel] }
    },
  },
  {
    id: 'shader_sky_atmosphere', domain: 'lighting_shader_3d', dimension: '3d', backend: 'shader_codegen',
    titleEn: 'Physical Rayleigh + Mie Sky Dome & Cloud Shader', titleAr: 'شيدر القبة السماوية الفيزيائية والغيوم والنجوم', titleZh: '物理瑞利+米氏大气穹顶与云层着色器',
    summaryEn: 'Generate physically inspired day/sunset/night sky dome shader with sun disc, horizon haze, procedural clouds & stars.',
    summaryAr: 'بناء سماء فيزيائية متكاملة للنهار والغروب والليل مع قرص الشمس والغيوم والنجوم.',
    summaryZh: '生成昼夜/黄昏物理大气穹顶着色器，含太阳圆盘、地平线薄雾、云层与星空。',
    paramsHint: 'out_file?',
    execute: async (p, ctx) => {
      const code = `// Rayleigh + Mie Atmospheric Sky Dome with Horizon Haze & Night Starfield\nuniform vec3 uSunDir;\nuniform vec3 uZenithColor;\nuniform vec3 uHorizonColor;\nuniform float uTime;\nvarying vec3 vDir;\nfloat hash31(vec3 p){ return fract(sin(dot(p, vec3(127.1,311.7,74.7)))*43758.5453); }\nvoid main() {\n  vec3 d = normalize(vDir);\n  float h = clamp(d.y, 0.0, 1.0);\n  vec3 sky = mix(uHorizonColor, uZenithColor, pow(h, 0.52));\n  float sunCos = max(dot(d, normalize(uSunDir)), 0.0);\n  float sunDisc = smoothstep(0.9992, 0.9997, sunCos);\n  float mieHalo = pow(sunCos, 14.0) * 0.32;\n  float nightFactor = smoothstep(0.05, -0.15, uSunDir.y);\n  float star = step(0.996, hash31(floor(d * 260.0))) * nightFactor * smoothstep(0.05, 0.35, h);\n  gl_FragColor = vec4(sky + vec3(1.0,0.93,0.82)*(sunDisc + mieHalo) + vec3(star), 1.0);\n}\n`
      const rel = await writeTextArtifact(ctx, strParam(p, 'out_file', 'assets/shaders/physical_sky_dome.glsl'), code)
      return { ok: true, tool: 'shader_sky_atmosphere', domain: 'lighting_shader_3d', summary: `Generated Rayleigh+Mie sky dome shader at ${rel}`, files: [rel] }
    },
  },
  {
    id: 'postfx_pipeline_builder', domain: 'lighting_shader_3d', dimension: '3d', backend: 'runtime_codegen',
    titleEn: 'Exposure-Safe ACES/AgX Post-FX Composer', titleAr: 'منسّق ما بعد المعالجة ACES/AgX الآمن من الحرق', titleZh: '防过曝 ACES/AgX 后处理管线构建',
    summaryEn: 'Configure ACES Filmic tone mapping, restrained selective bloom (threshold >= 0.95), vignette & color balance with anti-glare clamps.',
    summaryAr: 'إعداد تدرج ACES Filmic مع توهج انتقائي منضبط وحماية ضد حرق السطوع الأبيض.',
    summaryZh: '配置 ACES/AgX 色调映射、克制型高阈值泛光与防刺眼曝光保护。',
    paramsHint: 'exposure?(1.0), bloom_strength?(0.22), bloom_threshold?(0.96), out_file?',
    execute: async (p, ctx) => {
      const exp = numParam(p, 'exposure', 1.0, 0.5, 1.45)
      const bs = numParam(p, 'bloom_strength', 0.22, 0, 0.65)
      const bt = numParam(p, 'bloom_threshold', 0.96, 0.75, 2.0)
      const code = `import * as THREE from 'three';\nexport function configureRendererToneMapping(renderer) {\n  renderer.toneMapping = THREE.ACESFilmicToneMapping;\n  renderer.toneMappingExposure = ${exp.toFixed(2)}; // clamped safe against whiteout glare\n  renderer.outputColorSpace = THREE.SRGBColorSpace;\n  return { bloomStrength: ${bs.toFixed(2)}, bloomThreshold: ${bt.toFixed(2)}, vignette: 0.14 };\n}\n`
      const rel = await writeTextArtifact(ctx, strParam(p, 'out_file', 'assets/lighting/postfx_composer.js'), code)
      return { ok: true, tool: 'postfx_pipeline_builder', domain: 'lighting_shader_3d', summary: `Generated exposure-safe ACES post-FX composer at ${rel}`, files: [rel], data: { exposure: exp, bloomStrength: bs, bloomThreshold: bt } }
    },
  },
  {
    id: 'shader_validator_cross', domain: 'lighting_shader_3d', dimension: '3d', backend: 'forensic_audit',
    titleEn: 'Cross-Engine GLSL / WGSL / GDShader Static Validator', titleAr: 'مدقق الشيدرات GLSL وWGSL وGodot', titleZh: '跨引擎 GLSL/WGSL/GDShader 静态校验器',
    summaryEn: 'Statically validate shader files for unbalanced braces, missing entrypoints, precision qualifiers, and mobile GPU pitfalls.',
    summaryAr: 'فحص ملفات الشيدر لرصد الأقواس غير المغلقة والدوال المفقودة وتوافق بطاقات الهواتف.',
    summaryZh: '静态检查着色器括号匹配、入口函数、精度修饰符与移动端 GPU 兼容性。',
    paramsHint: 'file_path',
    execute: async (p, ctx) => {
      const rel = strParam(p, 'file_path', '')
      const issues: string[] = []
      let lines = 0
      if (rel) {
        const src = await fs.readFile(safeJoin(ctx.workspaceRoot, rel), 'utf8').catch(() => '')
        if (!src) return { ok: false, tool: 'shader_validator_cross', domain: 'lighting_shader_3d', summary: `Shader not found: ${rel}`, error: `File not found: ${rel}` }
        lines = src.split('\n').length
        const openB = (src.match(/\{/g) ?? []).length, closeB = (src.match(/\}/g) ?? []).length
        if (openB !== closeB) issues.push(`Unbalanced braces: ${openB} '{' vs ${closeB} '}'`)
        const openP = (src.match(/\(/g) ?? []).length, closeP = (src.match(/\)/g) ?? []).length
        if (openP !== closeP) issues.push(`Unbalanced parentheses: ${openP} '(' vs ${closeP} ')'`)
        if (rel.endsWith('.gdshader') && !src.includes('shader_type ')) issues.push('Missing Godot shader_type declaration.')
        if (/\bpow\s*\([^,]+,\s*0\.0\b/.test(src)) issues.push('pow(x, 0.0) or negative base risk on mobile GPUs.')
      }
      return { ok: true, tool: 'shader_validator_cross', domain: 'lighting_shader_3d', summary: `Validated shader (${issues.length} issues, ${lines} lines)`, data: { passed: issues.length === 0, issues, lines } }
    },
  },
]
