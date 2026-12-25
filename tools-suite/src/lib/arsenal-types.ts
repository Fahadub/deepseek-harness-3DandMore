/**
 * arsenal-types.ts — Core contracts, binary glTF 2.0 (.glb) writer, 16-bit WAV DSP synth,
 * Python imaging / Blender headless runners, and the 55-core tool catalog for the
 * 250-Tool 3D/2D/Engineering Arsenal.
 *
 * Design philosophy: ZERO stylistic lock-in. Every tool accepts open creative parameters
 * (proportions, palettes, materials, lighting mood, genre physics, art technique) so the AI
 * can build ANY visual direction far beyond off-the-shelf templates.
 */
import { spawn } from 'node:child_process'
import { promises as fs } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { safeJoin } from './util.ts'

export type ArsenalDomainId =
  | 'mesh_forge_3d'
  | 'sculpt_retopo_3d'
  | 'uv_pbr_3d'
  | 'rig_anim_3d'
  | 'world_terrain_3d'
  | 'lighting_shader_3d'
  | 'vfx_particles_3d'
  | 'physics_ai_3d'
  | 'camera_cine_3d'
  | 'engine_opt_3d'
  | 'art_atlas_2d'
  | 'world_fx_2d'

export type ArsenalDimension = '3d' | '2d' | 'core'

export type ArsenalBackend =
  | 'glb_mesh'
  | 'blender_bpy'
  | 'python_imaging'
  | 'shader_codegen'
  | 'runtime_codegen'
  | 'audio_dsp'
  | 'svg_vector'
  | 'forensic_audit'
  | 'converter'

export interface ArsenalRunContext {
  workspaceRoot: string
  /** Optional override when invoked from tests or headless runners. */
  blenderExe?: string | null
}

export interface ArsenalResult {
  ok: boolean
  tool: string
  domain: ArsenalDomainId
  summary: string
  files?: string[]
  data?: Record<string, unknown>
  warnings?: string[]
  error?: string
}

export interface ArsenalToolDef {
  id: string
  domain: ArsenalDomainId
  dimension: '3d' | '2d'
  backend: ArsenalBackend
  titleEn: string
  titleAr: string
  titleZh: string
  summaryEn: string
  summaryAr: string
  summaryZh: string
  paramsHint: string
  execute: (params: Record<string, unknown>, ctx: ArsenalRunContext) => Promise<ArsenalResult>
}

export interface ArsenalDomainMeta {
  id: ArsenalDomainId
  dimension: '3d' | '2d'
  titleEn: string
  titleAr: string
  titleZh: string
  summaryEn: string
  summaryAr: string
  summaryZh: string
}

export interface CatalogEntry {
  id: string
  domain: string
  dimension: ArsenalDimension
  backend: string
  titleEn: string
  titleAr: string
  titleZh: string
  summaryEn: string
  summaryAr: string
  summaryZh: string
  paramsHint: string
  source: 'core' | 'arsenal'
}

export const ARSENAL_DOMAINS: readonly ArsenalDomainMeta[] = [
  {
    id: 'mesh_forge_3d', dimension: '3d',
    titleEn: '3D Mesh Forge & Parametric Modeling', titleAr: 'مصنع المجسمات 3D والنمذجة البارامترية', titleZh: '3D 参数化网格工坊',
    summaryEn: 'CSG booleans, bevels, subdivision, lathe, spline loft/sweep, extrusions, fracture, arches, stairs, doors/windows, catenary cables & kitbash assembly.',
    summaryAr: 'عمليات CSG، الشطف والتنعيم، الخراطة الدورانية، السحب على المنحنيات، الكسر التدميري، الجسور والسلالم والنوافذ والكابلات والتركيب المعياري.',
    summaryZh: '布尔运算、倒角细分、旋转/放样扫掠、建筑轮廓、破碎、桥梁楼梯、门窗与悬链线网格。',
  },
  {
    id: 'sculpt_retopo_3d', dimension: '3d',
    titleEn: '3D Sculpting, Retopology & Mesh Diagnostics', titleAr: 'النحت 3D وإعادة الطوبولوجيا وتشخيص الشبكات', titleZh: '3D 雕刻、重拓扑与网格诊断',
    summaryEn: 'Displacement sculpting, Taubin smoothing, cloth drape baking, edge wear, QuadriFlow retopo, shrinkwrap, FFD cage, weighted normals, vertex AO, colliders & silhouette QA.',
    summaryAr: 'النحت بالإزاحة، تنعيم يحفظ الحجم، محاكاة القماش، تقشير الحواف، إعادة الطوبولوجيا، القفص التشويهي، العموديات الموزونة، التصادم وتحليل السيليويت.',
    summaryZh: '置换雕刻、拉普拉斯平滑、布料垂坠烘焙、四边面重拓扑、权重法线、碰撞体与剪影分析。',
  },
  {
    id: 'uv_pbr_3d', dimension: '3d',
    titleEn: '3D UV Engineering & Procedural PBR Materials', titleAr: 'هندسة UV وخامات PBR الإجرائية 3D', titleZh: '3D UV 工程与程序化 PBR 材质',
    summaryEn: 'Smart unwrap, texel-density packing, trimsheets, UDIMs, lightmap UV2, curvature/AO baking, triplanar, seamless tiling, channel packing, decals, anisotropy & PBR audit.',
    summaryAr: 'فرد UV ذكي، تعبئة كثافة البكسل، شرائح الزخارف، UDIM، خرائط الإضاءة، خبز الانحناء، خامات ثلاثية الإسقاط، تبليط سلس، حزم القنوات وتدقيق PBR.',
    summaryZh: '智能展UV、纹素密度打包、装饰条UV、UDIM、光照贴图、三平面材质、无缝贴图与PBR审查。',
  },
  {
    id: 'rig_anim_3d', dimension: '3d',
    titleEn: '3D Skeleton Rigging, IK & Procedural Animation', titleAr: 'التعظيم 3D والحركة العكسية والأنميشن الإجرائي', titleZh: '3D 骨骼绑定、IK 与程序动画',
    summaryEn: 'Humanoid/creature/vehicle rigs, facial blendshapes, weight smoothing, sockets, locomotion & combat clips, root motion, foot/aim IK, retargeting, blend trees & spring physics.',
    summaryAr: 'هياكل البشر والمخلوقات والمركبات، تعابير الوجه، تنعيم الأوزان، المقابس، حركات المشي والقتال، IK للأقدام والتصويب، نقل الحركات وأشجار المزج.',
    summaryZh: '人形/生物/载具绑定、面部混合变形、权重优化、行走与战斗动画、脚部/瞄准IK、重定向与二次动力学。',
  },
  {
    id: 'world_terrain_3d', dimension: '3d',
    titleEn: '3D Terrain, Erosion, Biomes & World Assembly', titleAr: 'التضاريس 3D والتعرية والبيئات وبناء العوالم', titleZh: '3D 地形侵蚀、生态群落与世界构建',
    summaryEn: 'Multi-octave heightmaps, hydraulic/thermal erosion, splatmaps, road carving, chunk LOD streaming, SDF caves/overhangs, Poisson scatter, rivers, cities, buildings, trees & weather.',
    summaryAr: 'خرائط ارتفاع، تعرية مائية وحرارية، خرائط خلط التربة، شق الطرق، تدفق القطع، كهوف 3D حقيقية، توزيع بواسون، أنهار ومدن ومبانٍ وأشجار وطقس.',
    summaryZh: '高度图、水力热力侵蚀、地表权重图、道路雕刻、区块LOD、三维洞穴、泊松分布、河网城市建筑与天气。',
  },
  {
    id: 'lighting_shader_3d', dimension: '3d',
    titleEn: '3D Atmospheric Lighting, Shaders & Post-FX', titleAr: 'الإضاءة الجوية والشيدرات 3D وما بعد المعالجة', titleZh: '3D 大气光照、着色器与后处理',
    summaryEn: 'Procedural HDRI, 3-point rigs, volumetric fog, CSM cascades, GI probes, 3D LUTs, Gerstner water, wind foliage, NPR/toon/painterly, glass, snow tracks, dissolve, sky & shader validator.',
    summaryAr: 'خرائط HDRI إجرائية، إضاءة ثلاثية، ضباب حجمي، ظلال متدرجة، مجسات GI، ألوان LUT 3D، ماء جيرستنر، رياح النبات، شيدر كرتوني/رسمي، زجاج، سماء ومدقق شيدر.',
    summaryZh: '程序HDRI、三点布光、体积雾、级联阴影、GI探针、3D LUT、波浪水面、植被风动、风格化NPR与着色器校验。',
  },
  {
    id: 'vfx_particles_3d', dimension: '3d',
    titleEn: '3D VFX, Volumetric Effects & Spatial Audio', titleAr: 'المؤثرات البصرية 3D والصوت المكاني', titleZh: '3D 视觉特效与空间音频',
    summaryEn: 'Animated VFX flipbooks, GPU particles, ribbon trails, branching lightning, shockwaves, 3D weather precipitation, impact debris, decals, forward light beams & spatial WAV audio.',
    summaryAr: 'شرائح مؤثرات متحركة، جزيئات GPU، مسارات شريطية، برق متفرع، موجات صدمة، مطر وثلج 3D، شظايا وملصقات، أشعة ضوء وصوت مكاني WAV.',
    summaryZh: '序列帧特效烘焙、GPU粒子、拖尾丝带、闪电电弧、冲击波、3D降水、贴花、体积光束与空间音频合成。',
  },
  {
    id: 'physics_ai_3d', dimension: '3d',
    titleEn: '3D Vehicle/Character Physics & Game AI', titleAr: 'فيزياء الشخصيات والمركبات 3D والذكاء الاصطناعي', titleZh: '3D 载具/角色物理与游戏 AI',
    summaryEn: 'Kinematic character, 4-wheel Pacejka raycast vehicle, flight aero, buoyancy, ragdolls, Verlet ropes, swept ballistics, destructibles, NavMesh A* funnel, boids, traffic, BT & pacing.',
    summaryAr: 'تحكم شخصية متقن، فيزياء مركبات 4 عجلات بلا اهتزاز، طيران وطفو، راغدول، حبال، مقذوفات، تدمير، خرائط ملاحة NavMesh، أسراب ومرور وأشجار سلوك.',
    summaryZh: '角色控制器、四轮射线悬架载具、飞行气动、浮力、布娃娃、弹道、导航网格、群集、交通AI与行为树。',
  },
  {
    id: 'camera_cine_3d', dimension: '3d',
    titleEn: '3D Cinematography, Cameras & Responsive HUD', titleAr: 'التصوير السينمائي 3D والكاميرات والواجهات التفاعلية', titleZh: '3D 镜头美学、摄像机与交互 HUD',
    summaryEn: 'Spring-arm 3rd-person, safe-clip cockpit/FPS, isometric tactics, Bezier dolly rails, trauma shake/hitstop, DOF, split-screen, photo mode, world billboards, diegetic UI & mobile HUD.',
    summaryAr: 'كاميرا منظور ثالث بمانع اختراق، قمرة قيادة آمنة، منظور استراتيجي، مسار سينمائي، اهتزاز وعمق ميدان، شاشة منقسمة، وضع تصوير، خريطة مصغرة وتحكم لمس.',
    summaryZh: '第三人称弹簧臂、驾驶舱视角、等距策略镜头、贝塞尔轨道、震动顿帧、景深、分屏、拍照模式与移动端HUD。',
  },
  {
    id: 'engine_opt_3d', dimension: '3d',
    titleEn: '3D Optimization, Profiling & Cross-Engine Bridge', titleAr: 'تحسين الأداء 3D والتحويل بين المحركات', titleZh: '3D 性能优化与跨引擎转换',
    summaryEn: 'GLB analysis/optimization, InstancedMesh/MultiMesh batcher, octahedral impostors, drawcall & VRAM auditors, occlusion portals, object pools, web bundler, saves, Three↔Godot & FPS QA.',
    summaryAr: 'تحليل وتحسين GLB، دمج النسخ المتكررة، مجسمات بعيدة، فحص الـ Draw Calls وذاكرة VRAM، تجمعات الكائنات، حزم الويب، الحفظ السحابي والتحويل بين Three.js وGodot.',
    summaryZh: 'GLB优化、实例化合批、八面体公告板、绘制调用与显存审查、遮挡剔除、对象池、存档系统与Three↔Godot互转。',
  },
  {
    id: 'art_atlas_2d', dimension: '2d',
    titleEn: '2D Sprite Craft, Skeletal Rigs, Vector & Atlases', titleAr: 'صناعة السبرايت 2D والهياكل والفيكتور والأطالس', titleZh: '2D 精灵制作、骨骼动画、矢量与图集',
    summaryEn: 'MaxRects atlas packer, auto-slicer, 2D sprite normal maps, palette dithering, outlines/shadows, 2:1 isometric projection, 2D bone rigs, mesh deform, paperdoll, SVG, 9-slice, fonts & QC.',
    summaryAr: 'تجميع أطالس MaxRects، تقطيع تلقائي، خرائط عمودية للسبرايت 2D، لوحات ألوان، حدود وظلال، إسقاط أيزومتري، هياكل 2D، دمى متعددة الطبقات، فيكتور SVG، إطارات 9-slice وخطوط.',
    summaryZh: 'MaxRects图集打包、智能切图、2D精灵法线、调色板抖动、描边阴影、等距投影、2D骨骼、SVG矢量与9宫格UI。',
  },
  {
    id: 'world_fx_2d', dimension: '2d',
    titleEn: '2D Tilemaps, Raycast Lighting, Physics & Shaders', titleAr: 'خرائط البلاط 2D والإضاءة والفيزياء والشيدرات', titleZh: '2D 瓦片地图、2D 光照、物理与着色器',
    summaryEn: '16/47-tile Wang autotiling, BSP dungeons, jump-verified platformers, isometric worlds, 2D raycast shadows, tight platformer/topdown/water/rope physics, SDF/water/hit shaders, flow-field AI & chiptune.',
    summaryAr: 'بلاط تلقائي Wang 16/47، دهاليز BSP، مراحل منصات مقاسة القفز، عوالم أيزومترية، إضاءة وظلال 2D، فيزياء منصات وماء وحبال، شيدرات SDF وانعكاس، ملاحة Flow-Field وموسيقى 2D.',
    summaryZh: 'Wang自动瓦片、BSP地牢、跳跃校验关卡、2D射线阴影、平台/俯视角/水体物理、SDF着色器、流场寻路与芯片音乐。',
  },
] as const

/** The 55 existing first-class core tools (registered directly across tool-*.ts). */
export const CORE_55_CATALOG: readonly CatalogEntry[] = [
  { id: 'verify_project', domain: 'core_engineering', dimension: 'core', backend: 'audit', titleEn: 'Verify Project', titleAr: 'تحقق المشروع', titleZh: '项目校验', summaryEn: 'Run project build, lint, and test checks automatically.', summaryAr: 'تشغيل فحوصات البناء والاختبار للمشروع تلقائياً.', summaryZh: '自动执行项目构建与测试校验。', paramsHint: 'path?', source: 'core' },
  { id: 'security_scan', domain: 'core_engineering', dimension: 'core', backend: 'audit', titleEn: 'Security Scan', titleAr: 'فحص الأمان', titleZh: '安全扫描', summaryEn: 'Scan project files for leaked secrets and risky patterns.', summaryAr: 'فحص ملفات المشروع بحثاً عن الأسرار والثغرات.', summaryZh: '扫描泄露密钥与安全隐患。', paramsHint: 'path?', source: 'core' },
  { id: 'cleanup_project', domain: 'core_engineering', dimension: 'core', backend: 'audit', titleEn: 'Cleanup Project', titleAr: 'تنظيف المشروع', titleZh: '项目清理', summaryEn: 'Detect and clean temporary junk, unused files, and build debris.', summaryAr: 'رصد وتنظيف الملفات المؤقتة والمخلفات.', summaryZh: '清理临时文件与冗余构建产物。', paramsHint: 'dryRun?', source: 'core' },
  { id: 'project_stats', domain: 'core_engineering', dimension: 'core', backend: 'audit', titleEn: 'Project Stats', titleAr: 'إحصائيات المشروع', titleZh: '项目统计', summaryEn: 'Summarize file counts, languages, LOC, and asset sizes.', summaryAr: 'تلخيص عدد الملفات واللغات والأسطر وأحجام الأصول.', summaryZh: '统计文件数、代码行数与资产体积。', paramsHint: 'path?', source: 'core' },
  { id: 'stack_commands', domain: 'core_engineering', dimension: 'core', backend: 'audit', titleEn: 'Stack Commands', titleAr: 'أوامر البيئة', titleZh: '技术栈命令', summaryEn: 'Classify and suggest safe stack-specific CLI commands.', summaryAr: 'تصنيف واقتراح أوامر سطر الأوامر الآمنة للبيئة.', summaryZh: '识别并推荐技术栈常用命令。', paramsHint: 'query?', source: 'core' },
  { id: 'local_assets', domain: 'core_3d', dimension: '3d', backend: 'assets', titleEn: 'Local 3D Assets (Opt-In)', titleAr: 'أصول 3D المحلية (اختياري)', titleZh: '本地 3D 资产（按需启用）', summaryEn: 'Browse opt-in local GLB/image library (unlinked by default, skips hidden/deleted).', summaryAr: 'تصفح مكتبة GLB/الصور المحلية عند التفعيل الصريح مع تجاوز المخفي والمحذوف.', summaryZh: '按需访问本地 GLB/图像库（默认关闭，跳过已隐藏/删除项）。', paramsHint: 'action, query?', source: 'core' },
  { id: 'auto_continue', domain: 'core_engineering', dimension: 'core', backend: 'agent', titleEn: 'Auto Continue', titleAr: 'استمرار تلقائي', titleZh: '自动续跑', summaryEn: 'Track multi-step milestone continuation without stopping prematurely.', summaryAr: 'متابعة تنفيذ المراحل الطويلة حتى اكتمالها دون توقف مبكر.', summaryZh: '追踪多阶段任务持续推进。', paramsHint: 'action, status?', source: 'core' },
  { id: 'game_build_guide', domain: 'core_3d', dimension: '3d', backend: 'guide', titleEn: 'Universal Game Build Guide', titleAr: 'دليل هندسة الألعاب الشامل', titleZh: '通用游戏架构指南', summaryEn: 'Generate engine-specific engineering plan for Three.js, Godot, Blender, or 2D.', summaryAr: 'توليد خطة هندسية مخصصة لمحركات Three.js وGodot وBlender و2D.', summaryZh: '生成跨引擎游戏开发架构方案。', paramsHint: 'engine, genre, dimensions?', source: 'core' },
  { id: 'godot_verify', domain: 'core_3d', dimension: '3d', backend: 'godot', titleEn: 'Godot Headless Verify', titleAr: 'تحقق Godot بدون واجهة', titleZh: 'Godot 无头校验', summaryEn: 'Import and run Godot 4.7 project headlessly, rejecting any script/scene error.', summaryAr: 'استيراد وتشغيل مشروع Godot 4.7 ورفض أي خطأ سكربت أو مشهد.', summaryZh: '无头运行 Godot 4.7 并拦截任何脚本报错。', paramsHint: 'project_dir, frames?', source: 'core' },
  { id: 'blender_code', domain: 'core_3d', dimension: '3d', backend: 'blender', titleEn: 'Blender 4.5 Python Execution', titleAr: 'تنفيذ Python في Blender 4.5', titleZh: 'Blender 4.5 Python 执行', summaryEn: 'Execute arbitrary bpy Python scripts in headless Blender 4.5.', summaryAr: 'تنفيذ سكربتات Python/bpy مباشرة في Blender 4.5 بالخلفية.', summaryZh: '在无头 Blender 4.5 中运行 bpy 脚本。', paramsHint: 'code, timeout_sec?', source: 'core' },
  { id: 'asset_inspect', domain: 'core_3d', dimension: '3d', backend: 'blender', titleEn: 'X-Ray 3D Asset Inspector', titleAr: 'فاحص الأشعة لأصول 3D', titleZh: '3D 资产透视检查器', summaryEn: 'Inspect GLB/FBX/OBJ bounds, tris, bones, actions, UVs, and warnings.', summaryAr: 'فحص أبعاد ومثلثات وعظام وحركات وUVs وتحذيرات مجسمات 3D.', summaryZh: '检查 GLB/FBX 的边界、面数、骨骼、动画与 UV。', paramsHint: 'file_path', source: 'core' },
  { id: 'blender_turntable', domain: 'core_3d', dimension: '3d', backend: 'blender', titleEn: '360° Studio Turntable', titleAr: 'تصوير دائري 360° للاستوديو', titleZh: '360° 影棚转盘渲染', summaryEn: 'Render a 4-angle 2x2 studio contact sheet PNG of any 3D model.', summaryAr: 'رندر صورة فحص رباعية الزوايا 2×2 لأي مجسم ثلاثي الأبعاد.', summaryZh: '输出任意 3D 模型的 4 视角影棚检验图。', paramsHint: 'file_path, out_png', source: 'core' },
  { id: 'asset_pipeline', domain: 'core_3d', dimension: '3d', backend: 'blender', titleEn: '3D Asset Pipeline', titleAr: 'خط معالجة أصول 3D', titleZh: '3D 资产处理管线', summaryEn: 'Run ordered transform, floor, normal, smooth, decimate, and collider export ops.', summaryAr: 'تنفيذ عمليات ضبط المحور والأرضية والعموديات والتخفيف والتصادم بالتسلسل.', summaryZh: '按顺序执行归底、法线、减面与碰撞导出。', paramsHint: 'input, output, ops', source: 'core' },
  { id: 'blender_pbr_bake', domain: 'core_3d', dimension: '3d', backend: 'blender', titleEn: 'Blender PBR Baker', titleAr: 'خبز خامات PBR في Blender', titleZh: 'Blender PBR 贴图烘焙', summaryEn: 'Bake Albedo, Normal, Roughness, and AO textures cleanly onto UV maps.', summaryAr: 'خبز خرائط الألوان والعموديات والخشونة والظلال المحيطة على UV.', summaryZh: '将反照率、法线、粗糙度与 AO 烘焙到 UV。', paramsHint: 'input, out_dir, size?', source: 'core' },
  { id: 'blender_rig_animate', domain: 'core_3d', dimension: '3d', backend: 'blender', titleEn: 'Blender Rig & Animate', titleAr: 'تعظيم وتحريك Blender', titleZh: 'Blender 绑定与动画', summaryEn: 'Rig character/creature meshes and export GLB with built-in animations.', summaryAr: 'تركيب هيكل عظمي وحركات أساسية وتصديرها داخل GLB.', summaryZh: '自动骨骼绑定并导出带动画的 GLB。', paramsHint: 'input, output, clips?', source: 'core' },
  { id: 'blender_lod_pack', domain: 'core_3d', dimension: '3d', backend: 'blender', titleEn: 'Blender LOD Pack', titleAr: 'حزمة مستويات التفاصيل LOD', titleZh: 'Blender LOD 多级细节包', summaryEn: 'Generate LOD0/LOD1/LOD2 decimated GLB variants automatically.', summaryAr: 'توليد نسخ LOD0 وLOD1 وLOD2 مخففة تلقائياً للأداء العالي.', summaryZh: '自动生成 LOD0/LOD1/LOD2 减面模型。', paramsHint: 'input, out_dir, ratios?', source: 'core' },
  { id: 'game_scaffold', domain: 'core_3d', dimension: '3d', backend: 'scaffold', titleEn: 'Game Project Scaffold', titleAr: 'هيكل مشروع لعبة جاهز', titleZh: '游戏项目脚手架', summaryEn: 'Create clean production-ready Three.js or Godot starter templates.', summaryAr: 'إنشاء هيكل نظيف جاهز للعمل لمشاريع Three.js أو Godot.', summaryZh: '生成结构清晰的 Three.js 或 Godot 工程模板。', paramsHint: 'template, out_dir', source: 'core' },
  { id: 'godot_scene_audit', domain: 'core_3d', dimension: '3d', backend: 'audit', titleEn: 'Godot Scene Audit', titleAr: 'تدقيق مشاهد Godot', titleZh: 'Godot 场景审查', summaryEn: 'Audit Godot .tscn/.gd files for broken res:// refs and missing input actions.', summaryAr: 'فحص ملفات Godot لرصد المسارات المكسورة وأزرار التحكم المفقودة.', summaryZh: '检测 Godot 场景断链与缺失输入映射。', paramsHint: 'project_dir', source: 'core' },
  { id: 'sfx_generate', domain: 'core_engineering', dimension: 'core', backend: 'audio', titleEn: 'Offline WAV SFX Synthesizer', titleAr: 'توليد مؤثرات صوتية WAV محلياً', titleZh: '离线 WAV 音效合成器', summaryEn: 'Synthesize clean 16-bit 44.1kHz PCM WAV game sound effects offline.', summaryAr: 'توليد ملفات صوت WAV احترافية محلياً بلا إنترنت.', summaryZh: '离线合成 16-bit 44.1kHz 游戏音效。', paramsHint: 'preset, out_wav', source: 'core' },
  { id: 'mesh_topology_audit', domain: 'core_3d', dimension: '3d', backend: 'blender', titleEn: 'Mesh Topology Audit', titleAr: 'تدقيق طوبولوجيا الشبكة', titleZh: '网格拓扑审查', summaryEn: 'Detect non-manifold edges, ngons, zero-area faces, and UV distortion.', summaryAr: 'رصد الحواف غير المغلقة والمضلعات الشاذة وتشوهات UV.', summaryZh: '检测非流形边、多边面与 UV 畸变。', paramsHint: 'file_path', source: 'core' },
  { id: 'mesh_retopo_sculpt', domain: 'core_3d', dimension: '3d', backend: 'blender', titleEn: 'Mesh Retopo & Sculpt', titleAr: 'إعادة الطوبولوجيا والنحت', titleZh: '网格重拓扑与雕刻', summaryEn: 'Remesh, smooth, and detail-sculpt 3D meshes in headless Blender.', summaryAr: 'إعادة بناء الشبكة وتنعيمها وإضافة تفاصيل النحت في Blender.', summaryZh: '在无头 Blender 中执行重拓扑与雕刻细节。', paramsHint: 'input, output, ops', source: 'core' },
  { id: 'world_realism_architect', domain: 'core_3d', dimension: '3d', backend: 'guide', titleEn: 'World Realism Architect', titleAr: 'مهندس واقعية العوالم', titleZh: '世界写实架构师', summaryEn: 'Design natural biome lighting, materials, scale, physics, and camera specs.', summaryAr: 'تصميم إضاءة وخامات ومقاييس وفيزياء وكاميرا متناسقة بلا تكلف.', summaryZh: '规划自然生态光照、材质比例、物理与镜头参数。', paramsHint: 'biome, genre?', source: 'core' },
  { id: 'blender_studio_detail', domain: 'core_3d', dimension: '3d', backend: 'blender', titleEn: 'Blender Studio Detail', titleAr: 'تفاصيل الاستوديو في Blender', titleZh: 'Blender 影棚细节精修', summaryEn: 'Add bevels, panels, trims, and grounded craft details to 3D models.', summaryAr: 'إضافة شطفات وحواف وتفاصيل دقيقة لمجسمات 3D.', summaryZh: '为 3D 模型增添倒角、拼缝与精修细节。', paramsHint: 'input, output, profile?', source: 'core' },
  { id: 'scene_world_audit', domain: 'core_3d', dimension: '3d', backend: 'audit', titleEn: 'Scene World Audit', titleAr: 'تدقيق عالم المشهد', titleZh: '场景世界审查', summaryEn: 'Catch floating props, missing colliders, overlaps, steep ramps, and visual clashes.', summaryAr: 'رصد الأجسام الطائرة والتصادمات المفقودة والتداخلات والألوان الشاذة.', summaryZh: '捕获浮空物体、缺失碰撞、穿模与色彩冲突。', paramsHint: 'project_dir', source: 'core' },
  { id: 'studio_painter', domain: 'core_2d', dimension: '2d', backend: 'python_imaging', titleEn: 'Offline Studio Painter', titleAr: 'الرسام الدقيق المحلي', titleZh: '离线工作室画师', summaryEn: 'Paint PBR surfaces, water packs, landscapes, facades, cartoon sprites, and custom canvases.', summaryAr: 'رسم خامات PBR ومياه ومناظر وواجهات مباني وسبرايت ولوحات مخصصة محلياً.', summaryZh: '离线绘制 PBR 材质、水面、风景、立面与角色精灵。', paramsHint: 'mode, style, out', source: 'core' },
  { id: 'physics_and_camera_audit', domain: 'core_3d', dimension: '3d', backend: 'audit', titleEn: 'Forensic Physics & Camera Audit', titleAr: 'مدقق الفيزياء والكاميرا الجنائي', titleZh: '物理与镜头取证审查', summaryEn: 'Detect ground sinking, 1x1 slabs, black grass, backwards lights, car jitter, and cockpit clipping.', summaryAr: 'كشف غطس اللاعب والأرضيات المسطحة والعشب الأسود والأنوار المعكوسة واهتزاز السيارات.', summaryZh: '检测角色下沉、黑草、反向车灯、抖动与驾驶舱穿模。', paramsHint: 'project_dir', source: 'core' },
  { id: 'visual_eye', domain: 'core_3d', dimension: '3d', backend: 'python_imaging', titleEn: 'Visual Eye (5-Layer Offline Vision)', titleAr: 'العين البصرية (رؤية محلية بـ 5 طبقات)', titleZh: '离线五层视觉引擎', summaryEn: 'Give text-only models semantic spatial vision, ASCII sight, motion diff, and defect detection.', summaryAr: 'رؤية مكانية وتحليل حركة وكشف عيوب الصور محلياً للنماذج النصية بلا API.', summaryZh: '无需外部 API 的五层离线图像语义分析与缺陷检测。', paramsHint: 'image_path, context?', source: 'core' },
  { id: 'web_scrape', domain: 'core_engineering', dimension: 'core', backend: 'web', titleEn: 'Web Scrape', titleAr: 'قراءة صفحات الويب', titleZh: '网页抓取', summaryEn: 'Extract clean readable text and structure from web URLs.', summaryAr: 'استخراج النصوص والبيانات المنظمة من صفحات الويب.', summaryZh: '提取网页正文与结构信息。', paramsHint: 'url', source: 'core' },
  { id: 'web_search', domain: 'core_engineering', dimension: 'core', backend: 'web', titleEn: 'Web Search', titleAr: 'بحث الويب', titleZh: '网页搜索', summaryEn: 'Search the web for documentation, APIs, and references.', summaryAr: 'البحث في الويب عن التوثيق والمراجع التقنية.', summaryZh: '搜索技术文档与参考资料。', paramsHint: 'query', source: 'core' },
  { id: 'web_fill', domain: 'core_engineering', dimension: 'core', backend: 'web', titleEn: 'Web Browser Fill', titleAr: 'تعبئة نماذج الويب', titleZh: '网页表单交互', summaryEn: 'Interact with and fill inputs on live web pages.', summaryAr: 'التفاعل مع حقول وصفحات الويب الحية.', summaryZh: '在实时网页中执行表单交互。', paramsHint: 'url, actions', source: 'core' },
  { id: 'macos_control', domain: 'core_engineering', dimension: 'core', backend: 'os', titleEn: 'Desktop Automation Control', titleAr: 'تحكم سطح المكتب', titleZh: '桌面自动化控制', summaryEn: 'Desktop UI automation helper when running on macOS.', summaryAr: 'مساعد أتمتة واجهة سطح المكتب عند العمل على macOS.', summaryZh: 'macOS 桌面 UI 自动化辅助。', paramsHint: 'action', source: 'core' },
  { id: 'visualize', domain: 'core_engineering', dimension: 'core', backend: 'media', titleEn: 'Data & Diagram Visualize', titleAr: 'تصور البيانات والمخططات', titleZh: '数据可视化', summaryEn: 'Render charts, graphs, and visual diagnostics.', summaryAr: 'توليد الرسوم البيانية والمخططات التوضيحية.', summaryZh: '生成数据图表与诊断视图。', paramsHint: 'spec', source: 'core' },
  { id: 'media_info', domain: 'core_engineering', dimension: 'core', backend: 'media', titleEn: 'Media Inspector', titleAr: 'فاحص الوسائط', titleZh: '媒体信息检查', summaryEn: 'Inspect image, audio, and video resolution, codecs, and duration.', summaryAr: 'فحص أبعاد وترميز ومدة الصور والصوتيات والفيديو.', summaryZh: '检查图片、音频与视频元数据。', paramsHint: 'file_path', source: 'core' },
  { id: 'read_video_frames', domain: 'core_engineering', dimension: 'core', backend: 'media', titleEn: 'Read Video Frames', titleAr: 'استخراج إطارات الفيديو', titleZh: '视频抽帧', summaryEn: 'Extract keyframes from gameplay recordings for inspection.', summaryAr: 'استخراج لقطات من تسجيلات اللعب للفحص البصري.', summaryZh: '从实机录屏中提取关键帧。', paramsHint: 'video_path, fps?', source: 'core' },
  { id: 'vision_chat', domain: 'core_engineering', dimension: 'core', backend: 'media', titleEn: 'Vision Chat', titleAr: 'محادثة بصرية', titleZh: '视觉问答', summaryEn: 'Query a configured vision endpoint on an image.', summaryAr: 'استعلام نموذج رؤية مهيأ لتحليل صورة.', summaryZh: '调用视觉模型分析图片。', paramsHint: 'image_path, prompt', source: 'core' },
  { id: 'omni_asr', domain: 'core_engineering', dimension: 'core', backend: 'media', titleEn: 'Audio Transcription (ASR)', titleAr: 'تفريغ الصوت للنص', titleZh: '语音转文字', summaryEn: 'Transcribe audio files to text.', summaryAr: 'تحويل الملفات الصوتية إلى نص.', summaryZh: '将音频转写为文本。', paramsHint: 'audio_path', source: 'core' },
  { id: 'image_search', domain: 'core_2d', dimension: '2d', backend: 'media', titleEn: 'Local Image Search', titleAr: 'بحث الصور المحلي', titleZh: '本地图像检索', summaryEn: 'Search workspace images by name, dimensions, or visual traits.', summaryAr: 'البحث في صور مساحة العمل بالاسم والأبعاد والخصائص.', summaryZh: '按名称与尺寸检索工作区图像。', paramsHint: 'query', source: 'core' },
  { id: 'video_index', domain: 'core_engineering', dimension: 'core', backend: 'media', titleEn: 'Video Indexer', titleAr: 'فهرسة الفيديو', titleZh: '视频索引', summaryEn: 'Index video segments for quick frame lookup.', summaryAr: 'فهرسة مقاطع الفيديو للوصول السريع للإطارات.', summaryZh: '为视频片段建立帧索引。', paramsHint: 'video_path', source: 'core' },
  { id: 'video_search', domain: 'core_engineering', dimension: 'core', backend: 'media', titleEn: 'Video Search', titleAr: 'بحث الفيديو', titleZh: '视频检索', summaryEn: 'Search indexed video segments.', summaryAr: 'البحث داخل مقاطع الفيديو المفهرسة.', summaryZh: '检索已索引的视频片段。', paramsHint: 'query', source: 'core' },
  { id: 'image_generate', domain: 'core_2d', dimension: '2d', backend: 'media', titleEn: 'AI Image Generator', titleAr: 'توليد الصور بالذكاء الاصطناعي', titleZh: 'AI 图像生成', summaryEn: 'Generate images via configured image generation provider.', summaryAr: 'توليد صور عبر مزود الصور المهيأ.', summaryZh: '通过已配置服务生成图像。', paramsHint: 'prompt, out_path', source: 'core' },
  { id: 'memory', domain: 'core_engineering', dimension: 'core', backend: 'memory', titleEn: 'Persistent Memory', titleAr: 'الذاكرة الدائمة', titleZh: '持久记忆', summaryEn: 'Store and recall key/value facts across sessions.', summaryAr: 'حفظ واسترجاع الحقائق والقرارات عبر الجلسات.', summaryZh: '跨会话保存与召回关键信息。', paramsHint: 'action, key, value?', source: 'core' },
  { id: 'context_loop', domain: 'core_engineering', dimension: 'core', backend: 'memory', titleEn: '5M Lossless Context Loop', titleAr: 'توسيع السياق 1M→5M بلا فقد', titleZh: '5M 无损上下文循环', summaryEn: 'Expand 1M models to 5M effective context with hierarchical checkpoints, BM25 recall, and 6-axis deep think.', summaryAr: 'توسيع سياق النماذج إلى 5M مع نقاط حفظ هرمية واسترجاع BM25 وتفكير هندسي بـ 6 محاور.', summaryZh: '分层检查点、BM25 召回与六维深度思考，将 1M 扩展至 5M。', paramsHint: 'action, content?', source: 'core' },
  { id: 'game_playtest', domain: 'core_3d', dimension: '3d', backend: 'browser', titleEn: 'Automated Game Playtest', titleAr: 'اختبار اللعب التلقائي', titleZh: '自动化实机试玩', summaryEn: 'Launch playable web games in headless Chrome with real keyboard/touch input and state probes.', summaryAr: 'تشغيل الألعاب في Chrome حقيقي مع مدخلات لوحة مفاتيح ولمس وفحص الحالة.', summaryZh: '在无头 Chrome 中执行真实按键与触控试玩验证。', paramsHint: 'url, actions?', source: 'core' },
  { id: 'screenshot_verify', domain: 'core_3d', dimension: '3d', backend: 'browser', titleEn: 'Screenshot Capture & Verify', titleAr: 'التقاط وتحقق لقطة الشاشة', titleZh: '截图捕获与验证', summaryEn: 'Capture live browser screenshots of web apps and 3D scenes.', summaryAr: 'التقاط لقطات شاشة حية لتطبيقات الويب ومشاهد 3D.', summaryZh: '捕获实时网页与 3D 场景截图。', paramsHint: 'url, out_png', source: 'core' },
  { id: 'solarus_run', domain: 'core_2d', dimension: '2d', backend: 'solarus', titleEn: 'Solarus 2D RPG Runner', titleAr: 'مشغّل محرك Solarus 2D', titleZh: 'Solarus 2D 引擎运行', summaryEn: 'Run Solarus 2D action-RPG quests.', summaryAr: 'تشغيل ألعاب تقمص الأدوار ثنائية الأبعاد على Solarus.', summaryZh: '运行 Solarus 2D ARPG 项目。', paramsHint: 'quest_dir', source: 'core' },
  { id: 'solarus_edit', domain: 'core_2d', dimension: '2d', backend: 'solarus', titleEn: 'Solarus 2D Quest Editor', titleAr: 'محرر خرائط Solarus 2D', titleZh: 'Solarus 2D 关卡编辑', summaryEn: 'Edit Solarus maps, entities, and Lua scripts.', summaryAr: 'تعديل خرائط وكيانات وسكربتات Lua في Solarus.', summaryZh: '编辑 Solarus 地图实体与 Lua 脚本。', paramsHint: 'quest_dir, ops', source: 'core' },
  { id: 'solarus_verify', domain: 'core_2d', dimension: '2d', backend: 'solarus', titleEn: 'Solarus 2D Verifier', titleAr: 'مدقق مشاريع Solarus 2D', titleZh: 'Solarus 2D 校验', summaryEn: 'Verify Solarus quest resources and Lua scripts.', summaryAr: 'التحقق من موارد وسكربتات مشاريع Solarus 2D.', summaryZh: '校验 Solarus 资源与脚本完整性。', paramsHint: 'quest_dir', source: 'core' },
  { id: 'parallel_team', domain: 'core_engineering', dimension: 'core', backend: 'agent', titleEn: 'Parallel Specialist Team', titleAr: 'فريق الوكلاء المتوازي', titleZh: '并行专家团队', summaryEn: 'Dispatch up to 4 quota-safe specialist agents in parallel.', summaryAr: 'توزيع المهام على فريق متخصص (بحد آمن ≤4 لحماية الرصيد).', summaryZh: '并发调度最多 4 名专家子代理（配额保护）。', paramsHint: 'tasks', source: 'core' },
  { id: 'auto_agent', domain: 'core_engineering', dimension: 'core', backend: 'agent', titleEn: 'Autonomous Loop Agent', titleAr: 'الوكيل الذاتي المستمر', titleZh: '自主循环代理', summaryEn: 'Run bounded multi-round autonomous implementation loops.', summaryAr: 'تشغيل حلقات تطوير ذاتية منضبطة لعدة جولات.', summaryZh: '运行多轮受控自主开发循环。', paramsHint: 'objective, maxRounds?', source: 'core' },
  { id: 'auto_agent_stop', domain: 'core_engineering', dimension: 'core', backend: 'agent', titleEn: 'Stop Autonomous Agent', titleAr: 'إيقاف الوكيل الذاتي', titleZh: '停止自主代理', summaryEn: 'Gracefully stop a running autonomous agent loop.', summaryAr: 'إيقاف جولة الوكيل الذاتي النشط بأمان.', summaryZh: '安全终止正在运行的自主代理。', paramsHint: 'id', source: 'core' },
  { id: 'tripo_plan', domain: 'core_3d', dimension: '3d', backend: 'tripo', titleEn: 'Tripo 3D Asset Planner', titleAr: 'مخطط مجسمات Tripo 3D', titleZh: 'Tripo 3D 资产规划', summaryEn: 'Plan cohesive text/image-to-3D generation manifests for Tripo.', summaryAr: 'تخطيط قائمة مجسمات متناسقة لتوليدها عبر Tripo 3D.', summaryZh: '规划 Tripo 文本/图生 3D 清单。', paramsHint: 'assets', source: 'core' },
  { id: 'tripo_generate', domain: 'core_3d', dimension: '3d', backend: 'tripo', titleEn: 'Tripo 3D Generator', titleAr: 'توليد مجسمات Tripo 3D', titleZh: 'Tripo 3D 模型生成', summaryEn: 'Submit text or image-to-3D GLB generation tasks to Tripo API.', summaryAr: 'توليد مجسمات 3D بصيغة GLB عبر Tripo API.', summaryZh: '调用 Tripo API 生成 GLB 模型。', paramsHint: 'prompt, out_glb', source: 'core' },
  { id: 'tripo_status', domain: 'core_3d', dimension: '3d', backend: 'tripo', titleEn: 'Tripo Task Status', titleAr: 'حالة مهام Tripo 3D', titleZh: 'Tripo 任务状态', summaryEn: 'Poll and download completed Tripo 3D generation tasks.', summaryAr: 'متابعة وتحميل مجسمات Tripo المكتملة.', summaryZh: '查询并下载完成的 Tripo 3D 任务。', paramsHint: 'task_id', source: 'core' },
  { id: 'scene_audit', domain: 'core_3d', dimension: '3d', backend: 'audit', titleEn: '3D Scene Telemetry Audit', titleAr: 'تدقيق بيانات المشهد 3D', titleZh: '3D 场景遥测审查', summaryEn: 'Audit 3D scene graphs, bounds, scale coherence, and camera framing.', summaryAr: 'تدقيق شجرة المشهد 3D والأبعاد وتناسق المقاييس والكاميرا.', summaryZh: '审查 3D 场景层级、比例与取景。', paramsHint: 'scene_path', source: 'core' },
  { id: 'render_audit', domain: 'core_3d', dimension: '3d', backend: 'audit', titleEn: 'Render Exposure & Visual Audit', titleAr: 'تدقيق الرندر والتعريض البصري', titleZh: '渲染曝光与画质审查', summaryEn: 'Audit rendered frames for exposure blowouts, crushed blacks, and color balance.', summaryAr: 'فحص الإطارات المصورة لرصد السطوع المحروق والظلام المفرط وتوازن الألوان.', summaryZh: '检测过曝、死黑与画面色彩平衡问题。', paramsHint: 'image_path', source: 'core' },
] as const

/* ─────────────────────────── Shared File & Param Helpers ─────────────────────────── */

export function strParam(p: Record<string, unknown>, key: string, fallback = ''): string {
  const v = p[key]
  return typeof v === 'string' && v.trim() !== '' ? v.trim() : fallback
}

export function numParam(p: Record<string, unknown>, key: string, fallback: number, min = -1e9, max = 1e9): number {
  const raw = p[key]
  const n = typeof raw === 'number' ? raw : (typeof raw === 'string' && raw.trim() !== '' ? Number(raw) : NaN)
  if (!Number.isFinite(n)) return fallback
  return Math.max(min, Math.min(max, n))
}

export function boolParam(p: Record<string, unknown>, key: string, fallback: boolean): boolean {
  const v = p[key]
  if (typeof v === 'boolean') return v
  if (typeof v === 'string') return v === 'true' || v === '1'
  return fallback
}

export function hexToRgb01(hex: string, fallback: [number, number, number] = [0.68, 0.66, 0.62]): [number, number, number] {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim())
  if (!m) return fallback
  const n = parseInt(m[1], 16)
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]
}

export async function writeTextArtifact(ctx: ArsenalRunContext, relPath: string, content: string): Promise<string> {
  const abs = safeJoin(ctx.workspaceRoot, relPath)
  await fs.mkdir(path.dirname(abs), { recursive: true })
  await fs.writeFile(abs, content, 'utf8')
  return path.relative(ctx.workspaceRoot, abs).replace(/\\/g, '/')
}

export async function writeBinaryArtifact(ctx: ArsenalRunContext, relPath: string, buf: Buffer): Promise<string> {
  const abs = safeJoin(ctx.workspaceRoot, relPath)
  await fs.mkdir(path.dirname(abs), { recursive: true })
  await fs.writeFile(abs, buf)
  return path.relative(ctx.workspaceRoot, abs).replace(/\\/g, '/')
}

/* ─────────────────────────── Pure-TS Binary glTF 2.0 (.glb) Writer ─────────────────────────── */

export interface MeshGeometryData {
  name: string
  positions: number[]       // flat xyz triples
  indices: number[]         // triangle vertex indices
  normals?: number[]        // auto-computed if omitted
  uvs?: number[]            // auto-generated planar/box if omitted
  colors?: number[]         // one rgb triple per vertex, 0..1 as seen on a screen; multiplied with baseColor
  baseColor?: [number, number, number, number] // 0..1 as seen on a screen, plus opacity
  metallic?: number
  roughness?: number
  doubleSided?: boolean
}

/** glTF stores colours as amounts of light, not as screen values. */
const toLight = (v: number): number => v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)

export function computeSmoothNormals(positions: number[], indices: number[]): number[] {
  const n = new Float32Array(positions.length)
  for (let i = 0; i + 2 < indices.length; i += 3) {
    const ia = indices[i] * 3, ib = indices[i + 1] * 3, ic = indices[i + 2] * 3
    const ax = positions[ia], ay = positions[ia + 1], az = positions[ia + 2]
    const bx = positions[ib], by = positions[ib + 1], bz = positions[ib + 2]
    const cx = positions[ic], cy = positions[ic + 1], cz = positions[ic + 2]
    const ux = bx - ax, uy = by - ay, uz = bz - az
    const vx = cx - ax, vy = cy - ay, vz = cz - az
    const nx = uy * vz - uz * vy
    const ny = uz * vx - ux * vz
    const nz = ux * vy - uy * vx
    n[ia] += nx; n[ia + 1] += ny; n[ia + 2] += nz
    n[ib] += nx; n[ib + 1] += ny; n[ib + 2] += nz
    n[ic] += nx; n[ic + 1] += ny; n[ic + 2] += nz
  }
  const out = new Array<number>(positions.length)
  for (let i = 0; i < positions.length; i += 3) {
    const len = Math.hypot(n[i], n[i + 1], n[i + 2]) || 1
    out[i] = n[i] / len
    out[i + 1] = n[i + 1] / len
    out[i + 2] = n[i + 2] / len
  }
  return out
}

export function computeAutoUVs(positions: number[]): number[] {
  const uvs: number[] = []
  for (let i = 0; i < positions.length; i += 3) {
    uvs.push(positions[i] * 0.5 + 0.5, positions[i + 2] * 0.5 + positions[i + 1] * 0.25 + 0.5)
  }
  return uvs
}

export function mergeMeshParts(parts: MeshGeometryData[], name = 'merged'): MeshGeometryData {
  const positions: number[] = []
  const normals: number[] = []
  const uvs: number[] = []
  const indices: number[] = []
  const colors: number[] | undefined = parts.some(part => part.colors) ? [] : undefined
  let vOffset = 0
  for (const part of parts) {
    if (colors) for (let i = 0; i < part.positions.length; i++) colors.push(part.colors?.[i] ?? 1)
    const pNorm = part.normals && part.normals.length === part.positions.length
      ? part.normals : computeSmoothNormals(part.positions, part.indices)
    const pUv = part.uvs && part.uvs.length === (part.positions.length / 3) * 2
      ? part.uvs : computeAutoUVs(part.positions)
    for (let i = 0; i < part.positions.length; i++) positions.push(part.positions[i])
    for (let i = 0; i < pNorm.length; i++) normals.push(pNorm[i])
    for (let i = 0; i < pUv.length; i++) uvs.push(pUv[i])
    for (let i = 0; i < part.indices.length; i++) indices.push(part.indices[i] + vOffset)
    vOffset += part.positions.length / 3
  }
  const first = parts[0]
  return {
    name,
    positions,
    normals,
    uvs,
    indices,
    ...(colors ? { colors } : {}),
    baseColor: first?.baseColor ?? [0.72, 0.70, 0.66, 1],
    metallic: first?.metallic ?? 0.08,
    roughness: first?.roughness ?? 0.68,
    doubleSided: first?.doubleSided ?? false,
  }
}

export function makeBoxPart(
  cx: number, cy: number, cz: number,
  sx: number, sy: number, sz: number,
  name = 'box',
): MeshGeometryData {
  const hx = sx / 2, hy = sy / 2, hz = sz / 2
  const faces: Array<{ n: [number, number, number]; v: Array<[number, number, number]> }> = [
    { n: [0, 0, 1], v: [[-hx, -hy, hz], [hx, -hy, hz], [hx, hy, hz], [-hx, hy, hz]] },
    { n: [0, 0, -1], v: [[hx, -hy, -hz], [-hx, -hy, -hz], [-hx, hy, -hz], [hx, hy, -hz]] },
    { n: [1, 0, 0], v: [[hx, -hy, hz], [hx, -hy, -hz], [hx, hy, -hz], [hx, hy, hz]] },
    { n: [-1, 0, 0], v: [[-hx, -hy, -hz], [-hx, -hy, hz], [-hx, hy, hz], [-hx, hy, -hz]] },
    { n: [0, 1, 0], v: [[-hx, hy, hz], [hx, hy, hz], [hx, hy, -hz], [-hx, hy, -hz]] },
    { n: [0, -1, 0], v: [[-hx, -hy, -hz], [hx, -hy, -hz], [hx, -hy, hz], [-hx, -hy, hz]] },
  ]
  const positions: number[] = [], normals: number[] = [], uvs: number[] = [], indices: number[] = []
  let base = 0
  for (const f of faces) {
    for (const [vx, vy, vz] of f.v) {
      positions.push(cx + vx, cy + vy, cz + vz)
      normals.push(f.n[0], f.n[1], f.n[2])
    }
    uvs.push(0, 0, 1, 0, 1, 1, 0, 1)
    indices.push(base, base + 1, base + 2, base, base + 2, base + 3)
    base += 4
  }
  return { name, positions, normals, uvs, indices }
}

/** Build a spec-compliant glTF 2.0 binary (.glb) buffer directly in TypeScript. */
export function buildGlbBuffer(geom: MeshGeometryData): { buffer: Buffer; stats: { vertices: number; triangles: number; bounds: { min: number[]; max: number[]; size: number[] } } } {
  const posArr = new Float32Array(geom.positions)
  const normArr = new Float32Array(
    geom.normals && geom.normals.length === geom.positions.length
      ? geom.normals : computeSmoothNormals(geom.positions, geom.indices),
  )
  const uvArr = new Float32Array(
    geom.uvs && geom.uvs.length === (geom.positions.length / 3) * 2
      ? geom.uvs : computeAutoUVs(geom.positions),
  )
  const idxArr = new Uint32Array(geom.indices)
  const colArr = new Float32Array(geom.colors && geom.colors.length === geom.positions.length ? geom.colors.map(toLight) : [])
  const [red, green, blue, opacity] = geom.baseColor ?? [0.72, 0.70, 0.66, 1]

  let minX = Infinity, minY = Infinity, minZ = Infinity
  let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity
  for (let i = 0; i < posArr.length; i += 3) {
    if (posArr[i] < minX) minX = posArr[i]
    if (posArr[i + 1] < minY) minY = posArr[i + 1]
    if (posArr[i + 2] < minZ) minZ = posArr[i + 2]
    if (posArr[i] > maxX) maxX = posArr[i]
    if (posArr[i + 1] > maxY) maxY = posArr[i + 1]
    if (posArr[i + 2] > maxZ) maxZ = posArr[i + 2]
  }
  if (!Number.isFinite(minX)) { minX = minY = minZ = 0; maxX = maxY = maxZ = 0 }

  const posBytes = Buffer.from(posArr.buffer, posArr.byteOffset, posArr.byteLength)
  const normBytes = Buffer.from(normArr.buffer, normArr.byteOffset, normArr.byteLength)
  const uvBytes = Buffer.from(uvArr.buffer, uvArr.byteOffset, uvArr.byteLength)
  const idxBytes = Buffer.from(idxArr.buffer, idxArr.byteOffset, idxArr.byteLength)
  const colBytes = Buffer.from(colArr.buffer, colArr.byteOffset, colArr.byteLength)

  const pad4 = (buf: Buffer, byte = 0): Buffer => {
    const rem = buf.length % 4
    return rem === 0 ? buf : Buffer.concat([buf, Buffer.alloc(4 - rem, byte)])
  }

  const posOff = 0
  const normOff = posBytes.length
  const uvOff = normOff + normBytes.length
  const idxOff = uvOff + uvBytes.length
  const colOff = idxOff + idxBytes.length
  const binChunk = pad4(Buffer.concat([posBytes, normBytes, uvBytes, idxBytes, colBytes]), 0)

  const gltf = {
    asset: { version: '2.0', generator: 'DeepSeek-Harness-3D-Arsenal-250' },
    scene: 0,
    scenes: [{ nodes: [0] }],
    nodes: [{ mesh: 0, name: geom.name || 'ArsenalMesh' }],
    materials: [{
      name: `${geom.name || 'Arsenal'}_Mat`,
      doubleSided: geom.doubleSided ?? false,
      ...(opacity < 1 ? { alphaMode: 'BLEND' } : {}),
      pbrMetallicRoughness: {
        baseColorFactor: [toLight(red), toLight(green), toLight(blue), opacity],
        metallicFactor: geom.metallic ?? 0.08,
        roughnessFactor: geom.roughness ?? 0.68,
      },
    }],
    meshes: [{
      name: geom.name || 'ArsenalMesh',
      primitives: [{
        attributes: { POSITION: 0, NORMAL: 1, TEXCOORD_0: 2, ...(colArr.length > 0 ? { COLOR_0: 4 } : {}) },
        indices: 3,
        material: 0,
      }],
    }],
    buffers: [{ byteLength: binChunk.length }],
    bufferViews: [
      { buffer: 0, byteOffset: posOff, byteLength: posBytes.length, target: 34962 },
      { buffer: 0, byteOffset: normOff, byteLength: normBytes.length, target: 34962 },
      { buffer: 0, byteOffset: uvOff, byteLength: uvBytes.length, target: 34962 },
      { buffer: 0, byteOffset: idxOff, byteLength: idxBytes.length, target: 34963 },
      ...(colArr.length > 0 ? [{ buffer: 0, byteOffset: colOff, byteLength: colBytes.length, target: 34962 }] : []),
    ],
    accessors: [
      { bufferView: 0, componentType: 5126, count: posArr.length / 3, type: 'VEC3', min: [minX, minY, minZ], max: [maxX, maxY, maxZ] },
      { bufferView: 1, componentType: 5126, count: normArr.length / 3, type: 'VEC3' },
      { bufferView: 2, componentType: 5126, count: uvArr.length / 2, type: 'VEC2' },
      { bufferView: 3, componentType: 5125, count: idxArr.length, type: 'SCALAR' },
      ...(colArr.length > 0 ? [{ bufferView: 4, componentType: 5126, count: colArr.length / 3, type: 'VEC3' }] : []),
    ],
  }

  const jsonChunk = pad4(Buffer.from(JSON.stringify(gltf), 'utf8'), 0x20)
  const totalLen = 12 + 8 + jsonChunk.length + 8 + binChunk.length
  const header = Buffer.alloc(12)
  header.writeUInt32LE(0x46546c67, 0) // 'glTF'
  header.writeUInt32LE(2, 4)          // version 2
  header.writeUInt32LE(totalLen, 8)

  const jsonHdr = Buffer.alloc(8)
  jsonHdr.writeUInt32LE(jsonChunk.length, 0)
  jsonHdr.writeUInt32LE(0x4e4f534a, 4) // 'JSON'

  const binHdr = Buffer.alloc(8)
  binHdr.writeUInt32LE(binChunk.length, 0)
  binHdr.writeUInt32LE(0x004e4942, 4) // 'BIN\0'

  return {
    buffer: Buffer.concat([header, jsonHdr, jsonChunk, binHdr, binChunk]),
    stats: {
      vertices: posArr.length / 3,
      triangles: idxArr.length / 3,
      bounds: {
        min: [Number(minX.toFixed(4)), Number(minY.toFixed(4)), Number(minZ.toFixed(4))],
        max: [Number(maxX.toFixed(4)), Number(maxY.toFixed(4)), Number(maxZ.toFixed(4))],
        size: [Number((maxX - minX).toFixed(4)), Number((maxY - minY).toFixed(4)), Number((maxZ - minZ).toFixed(4))],
      },
    },
  }
}

/* ─────────────────────────── 16-bit 44.1kHz PCM WAV Synthesizer ─────────────────────────── */

export function encodeWav16Bit(samples: Float32Array, sampleRate = 44100): Buffer {
  const numBytes = samples.length * 2
  const buf = Buffer.alloc(44 + numBytes)
  buf.write('RIFF', 0)
  buf.writeUInt32LE(36 + numBytes, 4)
  buf.write('WAVE', 8)
  buf.write('fmt ', 12)
  buf.writeUInt32LE(16, 16)
  buf.writeUInt16LE(1, 20)
  buf.writeUInt16LE(1, 22)
  buf.writeUInt32LE(sampleRate, 24)
  buf.writeUInt32LE(sampleRate * 2, 28)
  buf.writeUInt16LE(2, 32)
  buf.writeUInt16LE(16, 34)
  buf.write('data', 36)
  buf.writeUInt32LE(numBytes, 40)
  for (let i = 0; i < samples.length; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]))
    buf.writeInt16LE(Math.round(s * 32767), 44 + i * 2)
  }
  return buf
}

/* ─────────────────────────── Python Imaging & Blender Runners ─────────────────────────── */

const IMAGING_SCRIPT = fileURLToPath(new URL('./arsenal-imaging.py', import.meta.url))
const BLENDER_OPS_SCRIPT = fileURLToPath(new URL('./arsenal-blender-ops.py', import.meta.url))

function pythonCandidates(): Array<{ exe: string; pre: string[] }> {
  const out: Array<{ exe: string; pre: string[] }> = []
  for (const envVar of [process.env.DSH_PYTHON, process.env.PYTHON_PATH]) {
    if (envVar && envVar.trim()) out.push({ exe: envVar.trim(), pre: [] })
  }
  out.push({ exe: 'python', pre: [] }, { exe: 'python3', pre: [] })
  if (process.platform === 'win32') out.push({ exe: 'py', pre: ['-3'] })
  return out
}

function runSubprocess(exe: string, args: string[], timeoutMs: number): Promise<{ code: number | null; stdout: string; stderr: string }> {
  return new Promise((resolve) => {
    const child = spawn(exe, args, { windowsHide: true })
    let stdout = '', stderr = ''
    child.stdout.on('data', (d: Buffer) => { if (stdout.length < 800_000) stdout += d.toString() })
    child.stderr.on('data', (d: Buffer) => { if (stderr.length < 200_000) stderr += d.toString() })
    const timer = setTimeout(() => child.kill(), timeoutMs)
    child.on('error', (err) => { clearTimeout(timer); resolve({ code: -1, stdout, stderr: String(err) }) })
    child.on('close', (code) => { clearTimeout(timer); resolve({ code, stdout, stderr }) })
  })
}

export async function runArsenalImaging(
  op: string,
  payload: Record<string, unknown>,
  workspaceRoot: string,
): Promise<{ ok: boolean; files?: string[]; data?: Record<string, unknown>; error?: string }> {
  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'dsh-arsenal-img-'))
  const reqFile = path.join(tmpDir, 'req.json')
  try {
    await fs.writeFile(reqFile, JSON.stringify({ op, workspace: workspaceRoot, ...payload }), 'utf8')
    let lastErr = 'Python 3 + Pillow/NumPy not available'
    for (const cand of pythonCandidates()) {
      const res = await runSubprocess(cand.exe, [...cand.pre, IMAGING_SCRIPT, reqFile], 60_000)
      const trimmed = res.stdout.trim()
      const jsonLine = trimmed.split(/\r?\n/).reverse().find(l => l.trim().startsWith('{'))
      if (jsonLine) {
        try {
          const parsed = JSON.parse(jsonLine.trim()) as { ok?: boolean; files?: string[]; data?: Record<string, unknown>; error?: string }
          if (typeof parsed.ok === 'boolean') {
            const relFiles = Array.isArray(parsed.files)
              ? parsed.files.map(f => path.isAbsolute(f) ? path.relative(workspaceRoot, f).replace(/\\/g, '/') : f.replace(/\\/g, '/'))
              : []
            return { ok: parsed.ok, files: relFiles, data: parsed.data, error: parsed.error }
          }
        } catch {
          lastErr = (res.stderr || trimmed).slice(0, 400)
        }
      } else {
        lastErr = (res.stderr || trimmed || `exit ${res.code}`).slice(0, 400)
      }
    }
    return { ok: false, error: lastErr }
  } finally {
    await fs.rm(tmpDir, { recursive: true, force: true }).catch(() => {})
  }
}

export function getBlenderOpsScriptPath(): string {
  return BLENDER_OPS_SCRIPT
}

export async function runArsenalBlenderOp(
  op: string,
  payload: Record<string, unknown>,
  ctx: ArsenalRunContext,
  blenderExe: string | null,
): Promise<{ ok: boolean; executedInBlender: boolean; scriptPath?: string; files?: string[]; data?: Record<string, unknown>; error?: string }> {
  const outRel = strParam(payload, 'out_script', `.dsh-arsenal/blender/${op}_${Date.now().toString(36)}.json`)
  const specRel = await writeTextArtifact(ctx, outRel, JSON.stringify({ op, ...payload }, null, 2))
  if (!blenderExe) {
    return {
      ok: true,
      executedInBlender: false,
      scriptPath: specRel,
      files: [specRel],
      data: {
        op,
        runner: BLENDER_OPS_SCRIPT,
        payloadFile: specRel,
        note: 'Blender payload generated & validated; pass use_blender=true with Blender 4.5 installed to execute directly.',
      },
    }
  }
  const absSpec = safeJoin(ctx.workspaceRoot, specRel)
  const res = await runSubprocess(blenderExe, ['--background', '--factory-startup', '--python', BLENDER_OPS_SCRIPT, '--', absSpec], 120_000)
  const i = res.stdout.lastIndexOf('@@DSH_BEGIN@@')
  const j = res.stdout.lastIndexOf('@@DSH_END@@')
  if (i !== -1 && j > i) {
    try {
      const parsed = JSON.parse(res.stdout.slice(i + 13, j).trim()) as { ok: boolean; files?: string[]; data?: Record<string, unknown>; error?: string }
      const relFiles = (parsed.files ?? []).map(f => path.isAbsolute(f) ? path.relative(ctx.workspaceRoot, f).replace(/\\/g, '/') : f.replace(/\\/g, '/'))
      return { ok: Boolean(parsed.ok), executedInBlender: true, scriptPath: specRel, files: relFiles, data: parsed.data, error: parsed.error }
    } catch (e) {
      return { ok: false, executedInBlender: true, error: `Invalid JSON from Blender: ${String(e)}` }
    }
  }
  return { ok: false, executedInBlender: true, error: (res.stderr || res.stdout || `exit ${res.code}`).slice(-600) }
}
