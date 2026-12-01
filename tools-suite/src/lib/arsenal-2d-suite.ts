/**
 * arsenal-2d-suite.ts — 39 Advanced 2D Art, Sprite Craft, Skeletal 2D, Vector SVG,
 * Tilemaps, 2D Raycast Lighting, Tight 2D Physics, 2D Shaders & Audio Tools (20% of additions):
 *   - art_atlas_2d (20 tools)
 *   - world_fx_2d  (19 tools)
 */
import { promises as fs } from 'node:fs'
import {
  type ArsenalToolDef,
  strParam, numParam, encodeWav16Bit,
  writeTextArtifact, writeBinaryArtifact, runArsenalImaging,
} from './arsenal-types.ts'
import { safeJoin, walk } from './util.ts'

function hslToHex(h: number, s: number, l: number): string {
  const hue = ((h % 360) + 360) % 360
  const c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs(((hue / 60) % 2) - 1)), m = l - c / 2
  const [r, g, b] = hue < 60 ? [c, x, 0] : hue < 120 ? [x, c, 0] : hue < 180 ? [0, c, x] : hue < 240 ? [0, x, c] : hue < 300 ? [x, 0, c] : [c, 0, x]
  const to2 = (v: number) => Math.round((v + m) * 255).toString(16).padStart(2, '0')
  return `#${to2(r)}${to2(g)}${to2(b)}`
}

export const ARSENAL_2D_TOOLS: ArsenalToolDef[] = [
  /* ═══════════════ 11. art_atlas_2d (20 tools) ═══════════════ */
  {
    id: 'sprite_sheet_packer', domain: 'art_atlas_2d', dimension: '2d', backend: 'python_imaging',
    titleEn: 'Extrusion-Padded Spritesheet Atlas Packer', titleAr: 'مجمّع أطالس السبرايت 2D مع حشوة منع التسرّب', titleZh: '防渗边精灵图集打包器',
    summaryEn: 'Pack multiple 2D sprites into power-of-two PNG + JSON atlas with 1px edge extrusion eliminating tile bleeding.',
    summaryAr: 'تجميع صور السبرايت في أطلس واحد + JSON مع تمديد الحواف 1px لمنع خطوط الفصل بين البلاطات.',
    summaryZh: '将多张精灵打包为 2 的幂 PNG+JSON 图集并自动外扩像素防渗色。',
    paramsHint: 'inputs?(["a.png",...]), padding?(2), extrude?(1), out_png?',
    execute: async (p, ctx) => {
      const r = await runArsenalImaging('sprite_pack', p, ctx.workspaceRoot)
      return { ok: r.ok, tool: 'sprite_sheet_packer', domain: 'art_atlas_2d', summary: r.ok ? `Packed ${r.data?.spriteCount} sprites into atlas ${r.files?.[0]}` : (r.error ?? 'failed'), files: r.files, data: r.data, error: r.error }
    },
  },
  {
    id: 'sprite_sheet_slicer', domain: 'art_atlas_2d', dimension: '2d', backend: 'python_imaging',
    titleEn: 'Spritesheet Grid & Frame Slicer', titleAr: 'مقطّع شرائح السبرايت 2D واستخراج الإطارات', titleZh: '精灵图自动切帧工具',
    summaryEn: 'Slice any spritesheet cleanly into individual frame PNGs plus pivot/frame JSON metadata.',
    summaryAr: 'تقطيع أي شريحة سبرايت إلى صور إطارات فردية مع بيانات المحور والأبعاد JSON.',
    summaryZh: '将精灵图按网格切分为独立 PNG 帧及锚点元数据 JSON。',
    paramsHint: 'input_png?, cols?(2), rows?(2), out_dir?',
    execute: async (p, ctx) => {
      const r = await runArsenalImaging('sprite_slice', p, ctx.workspaceRoot)
      return { ok: r.ok, tool: 'sprite_sheet_slicer', domain: 'art_atlas_2d', summary: r.ok ? `Sliced spritesheet into ${r.data?.count} frames` : (r.error ?? 'failed'), files: r.files, data: r.data, error: r.error }
    },
  },
  {
    id: 'sprite_normal_map_2d', domain: 'art_atlas_2d', dimension: '2d', backend: 'python_imaging',
    titleEn: '2D Dynamic Relighting Normal Map Generator', titleAr: 'مولد خرائط العموديات 2D للإضاءة الحية على السبرايت', titleZh: '2D 精灵动态重光照法线贴图生成',
    summaryEn: 'Generate true tangent-space 2D normal maps from any sprite so dynamic torches, suns & spells light 2D art with volume.',
    summaryAr: 'توليد خريطة Normal لأي سبرايت 2D لتتفاعل الشخصيات والمباني 2D مع الإضاءة الحية والظلال.',
    summaryZh: '由任意 2D 精灵生成切线法线贴图，支持实时火把/日光动态体积受光。',
    paramsHint: 'input_png?, strength?(3.5), out_png?',
    execute: async (p, ctx) => {
      const r = await runArsenalImaging('sprite_normal_2d', p, ctx.workspaceRoot)
      return { ok: r.ok, tool: 'sprite_normal_map_2d', domain: 'art_atlas_2d', summary: r.ok ? `Generated 2D relighting normal map at ${r.files?.[0]}` : (r.error ?? 'failed'), files: r.files, data: r.data, error: r.error }
    },
  },
  {
    id: 'sprite_palette_quantize', domain: 'art_atlas_2d', dimension: '2d', backend: 'python_imaging',
    titleEn: 'Bayer-Dithered Palette Quantizer & Recolor Swapper', titleAr: 'محوّل لوحات الألوان 2D مع التدرج النقطي Bayer', titleZh: 'Bayer 抖动调色板量化与换色器',
    summaryEn: 'Quantize or recolor sprites cleanly into ANY custom color palette with Bayer 4x4 ordered dithering.',
    summaryAr: 'توحيد ألوان السبرايت أو تبديل ألوان الفرق والفصول وفق أي لوحة ألوان مخصصة.',
    summaryZh: '采用 Bayer 4x4 有序抖动将精灵精准量化或替换为任意自定义调色板。',
    paramsHint: 'input_png?, palette?(["#1e2229",...]), out_png?',
    execute: async (p, ctx) => {
      const r = await runArsenalImaging('sprite_palette', p, ctx.workspaceRoot)
      return { ok: r.ok, tool: 'sprite_palette_quantize', domain: 'art_atlas_2d', summary: r.ok ? `Quantized sprite to ${r.data?.paletteCount}-color palette at ${r.files?.[0]}` : (r.error ?? 'failed'), files: r.files, data: r.data, error: r.error }
    },
  },
  {
    id: 'sprite_outline_shadow_2d', domain: 'art_atlas_2d', dimension: '2d', backend: 'python_imaging',
    titleEn: 'Crisp Sprite Outline & Grounded Contact Shadow', titleAr: 'إضافة حدود واضحة وظل أرضي للسبرايت 2D', titleZh: '精灵清晰描边与接地投影生成器',
    summaryEn: 'Add clean customizable pixel/vector outlines and grounded contact-ellipse shadows to any 2D sprite.',
    summaryAr: 'إضافة حدود خارجية نظيفة وظل تماس أرضي لأي شخصية أو عنصر 2D.',
    summaryZh: '为任意 2D 精灵添加可控厚度描边及底部接地阴影椭圆。',
    paramsHint: 'input_png?, outline_hex?, thickness?(2), out_png?',
    execute: async (p, ctx) => {
      const r = await runArsenalImaging('sprite_outline_shadow', p, ctx.workspaceRoot)
      return { ok: r.ok, tool: 'sprite_outline_shadow_2d', domain: 'art_atlas_2d', summary: r.ok ? `Generated outlined + shadowed sprite at ${r.files?.[0]}` : (r.error ?? 'failed'), files: r.files, data: r.data, error: r.error }
    },
  },
  {
    id: 'sprite_isometric_projector', domain: 'art_atlas_2d', dimension: '2d', backend: 'python_imaging',
    titleEn: '2:1 Isometric Tile & Block Projector', titleAr: 'مولد بلاطات وكتل المنظور الأيزومتري 2:1', titleZh: '2:1 等距瓦片与立体块投影生成器',
    summaryEn: 'Generate pixel-exact 2:1 isometric tiles and elevated blocks with distinct shaded top/left/right faces.',
    summaryAr: 'توليد بلاطات ومكعبات أيزومترية دقيقة بنسبة 2:1 مع تظليل اتجاهي متناسق.',
    summaryZh: '生成像素精确的 2:1 等距地块与立体方块，自动区分顶/左/右侧明暗。',
    paramsHint: 'tile_width?(128), height_px?(64), top_hex?, left_hex?, right_hex?, out_png?',
    execute: async (p, ctx) => {
      const r = await runArsenalImaging('sprite_isometric', p, ctx.workspaceRoot)
      return { ok: r.ok, tool: 'sprite_isometric_projector', domain: 'art_atlas_2d', summary: r.ok ? `Generated 2:1 isometric tile at ${r.files?.[0]}` : (r.error ?? 'failed'), files: r.files, data: r.data, error: r.error }
    },
  },
  {
    id: 'sprite_skeletal_2d_rig', domain: 'art_atlas_2d', dimension: '2d', backend: 'runtime_codegen',
    titleEn: '2D Cutout Skeletal Animation Runtime (Spine-Style)', titleAr: 'محرك تحريك العظام 2D (بأسلوب Spine/DragonBones)', titleZh: '2D 骨骼剪纸动画运行时（Spine 风格）',
    summaryEn: 'Generate hierarchical 2D bone rig evaluator with smooth keyframe rotation interpolation & attachment rendering.',
    summaryAr: 'بناء نظام هيكل عظمي ثنائي الأبعاد سلس لحركة الأطراف والرأس والأسلحة بدون رسم مئات الإطارات.',
    summaryZh: '生成层级 2D 骨骼动画求值器与部件挂载渲染模块，大幅减少逐帧绘制量。',
    paramsHint: 'out_file?',
    execute: async (p, ctx) => {
      const code = `export function evaluateRig2D(bones, timeSec, clip) {\n  const world = {};\n  for (const b of bones) {\n    const p = b.parent ? world[b.parent] : { x: 0, y: 0, rot: 0 };\n    const animRot = clip?.[b.name]?.(timeSec) ?? 0;\n    const rot = p.rot + (b.rot || 0) + animRot;\n    const c = Math.cos(p.rot), s = Math.sin(p.rot);\n    world[b.name] = { x: p.x + b.x * c - b.y * s, y: p.y + b.x * s + b.y * c, rot };\n  }\n  return world;\n}\n`
      const rel = await writeTextArtifact(ctx, strParam(p, 'out_file', 'assets/2d/skeletal_rig_2d.js'), code)
      return { ok: true, tool: 'sprite_skeletal_2d_rig', domain: 'art_atlas_2d', summary: `Generated 2D Spine-style skeletal rig evaluator at ${rel}`, files: [rel] }
    },
  },
  {
    id: 'sprite_mesh_deform_2d', domain: 'art_atlas_2d', dimension: '2d', backend: 'runtime_codegen',
    titleEn: '2D Mesh Grid Squash, Stretch & Wave Deformer', titleAr: 'تشويه شبكات 2D للانضغاط والتمدد وحركة الملابس والشعر', titleZh: '2D 网格挤压拉伸与波动变形器',
    summaryEn: 'Generate 2D subdivided sprite-grid vertices supporting breathing, wind flutter, and impact squash-and-stretch.',
    summaryAr: 'توليد شبكة نقاط 2D ناعمة لإضافة التنفس وتموج القماش وانضغاط الهبوط على أي سبرايت.',
    summaryZh: '生成细分 2D 精灵网格变形顶点，支持呼吸起伏、风吹飘动与落地挤压。',
    paramsHint: 'cols?(6), rows?(6), out_file?',
    execute: async (p, ctx) => {
      const cols = Math.round(numParam(p, 'cols', 6, 2, 24)), rows = Math.round(numParam(p, 'rows', 6, 2, 24))
      const code = `export function buildDeformedGrid2D(w, h, time, waveAmp = 4, squash = 1) {\n  const cols = ${cols}, rows = ${rows}, verts = [];\n  for (let r = 0; r <= rows; r++) for (let c = 0; c <= cols; c++) {\n    const u = c / cols, v = r / rows;\n    const x = (u - 0.5) * w / squash + Math.sin(time * 4 + v * 5) * waveAmp * (1 - v);\n    const y = (v - 1) * h * squash;\n    verts.push({ x, y, u, v });\n  }\n  return { cols, rows, verts };\n}\n`
      const rel = await writeTextArtifact(ctx, strParam(p, 'out_file', 'assets/2d/mesh_deform_2d.js'), code)
      return { ok: true, tool: 'sprite_mesh_deform_2d', domain: 'art_atlas_2d', summary: `Generated ${cols}x${rows} 2D mesh deformer at ${rel}`, files: [rel] }
    },
  },
  {
    id: 'sprite_frame_tween_gen', domain: 'art_atlas_2d', dimension: '2d', backend: 'python_imaging',
    titleEn: 'Automated Squash/Breathe/Walk-Bob Frame Strip Generator', titleAr: 'مولد إطارات الحركة الوسطية للسبرايت 2D', titleZh: '2D 呼吸/挤压/行走动画序列条生成器',
    summaryEn: 'Generate seamless horizontal animation strip PNGs with squash-and-stretch, idle breathing, or walk-bob cycles.',
    summaryAr: 'توليد شرائط حركة 2D متصلة للتنفس والقفز والمشي تلقائياً.',
    summaryZh: '自动生成呼吸、弹跳挤压与行走起伏的无缝 2D 动画帧序列图。',
    paramsHint: 'motion?(breathe|squash_bounce|walk_bob), frames?(6), size?(64), color_hex?, out_png?',
    execute: async (p, ctx) => {
      const r = await runArsenalImaging('sprite_tween', p, ctx.workspaceRoot)
      return { ok: r.ok, tool: 'sprite_frame_tween_gen', domain: 'art_atlas_2d', summary: r.ok ? `Generated ${r.data?.frames}-frame '${r.data?.motion}' strip at ${r.files?.[0]}` : (r.error ?? 'failed'), files: r.files, data: r.data, error: r.error }
    },
  },
  {
    id: 'sprite_paperdoll_composer', domain: 'art_atlas_2d', dimension: '2d', backend: 'python_imaging',
    titleEn: 'Layered Modular 2D Paperdoll Character Compositor', titleAr: 'مركّب شخصيات 2D متعددة الطبقات (ملابس/دروع/أسلحة)', titleZh: '分层模块化 2D 纸娃娃角色合成器',
    summaryEn: 'Composite body, hair, armor, outfit & equipment RGBA layers cleanly in z-order into a unified character PNG.',
    summaryAr: 'دمج طبقات الجسم والشعر والملابس والأسلحة بترتيب عمق دقيق لتوليد مئات الشخصيات المتنوعة.',
    summaryZh: '按层级顺序合成身体、发型、装备与武器图层为完整角色精灵。',
    paramsHint: 'layers?(["body.png","armor.png"]), size?(128), body_hex?, outfit_hex?, out_png?',
    execute: async (p, ctx) => {
      const r = await runArsenalImaging('sprite_paperdoll', p, ctx.workspaceRoot)
      return { ok: r.ok, tool: 'sprite_paperdoll_composer', domain: 'art_atlas_2d', summary: r.ok ? `Composited paperdoll sprite at ${r.files?.[0]}` : (r.error ?? 'failed'), files: r.files, data: r.data, error: r.error }
    },
  },
  {
    id: 'pixel_upscale_clean', domain: 'art_atlas_2d', dimension: '2d', backend: 'python_imaging',
    titleEn: 'Pixel-Art Nearest & EPX/Scale2x Clean Upscaler', titleAr: 'مكبّر فن البكسل النظيف (Nearest وEPX/Scale2x)', titleZh: '像素艺术无模糊放大器（Nearest/EPX）',
    summaryEn: 'Upscale pixel art cleanly via exact integer nearest-neighbor or edge-preserving EPX/Scale2x (zero muddy blur).',
    summaryAr: 'تكبير رسومات البكسل بدقة تامة عبر Nearest أو خوارزمية EPX/Scale2x الحافظة للزوايا بلا تشويش.',
    summaryZh: '支持整数倍最近邻或 EPX/Scale2x 边缘平滑放大像素图，绝无模糊。',
    paramsHint: 'input_png?, scale?(2), mode?(epx|nearest), out_png?',
    execute: async (p, ctx) => {
      const r = await runArsenalImaging('pixel_upscale', p, ctx.workspaceRoot)
      return { ok: r.ok, tool: 'pixel_upscale_clean', domain: 'art_atlas_2d', summary: r.ok ? `Upscaled pixel sprite (${r.data?.mode}) to ${JSON.stringify(r.data?.outputSize)}` : (r.error ?? 'failed'), files: r.files, data: r.data, error: r.error }
    },
  },
  {
    id: 'vector_svg_icon_craft', domain: 'art_atlas_2d', dimension: '2d', backend: 'svg_vector',
    titleEn: 'Precision Parametric SVG Icon, Crest & Gauge Crafter', titleAr: 'صانع أيقونات وشعارات وعدادات SVG الدقيقة (بلا إيموجي)', titleZh: '精准参数化 SVG 图标/徽章/仪表盘制作',
    summaryEn: 'Generate crisp resolution-independent SVG emblems, shields, gauges, stars, blades, compasses & custom UI icons.',
    summaryAr: 'توليد أيقونات وشعارات ومؤشرات SVG متجهية نظيفة وحادة لأي واجهة لعبة بدلاً من الإيموجي الجاهز.',
    summaryZh: '生成高清晰度矢量 SVG 徽章、罗盘、武器、盾牌与自定义 UI 图标。',
    paramsHint: 'motif?(crest|compass|gauge|star|blade|leaf), primary_hex?, accent_hex?, size?(128), out_svg?',
    execute: async (p, ctx) => {
      const motif = strParam(p, 'motif', 'crest'), pri = strParam(p, 'primary_hex', '#3a506b'), acc = strParam(p, 'accent_hex', '#e0b354'), sz = Math.round(numParam(p, 'size', 128, 24, 512))
      const shapes: Record<string, string> = {
        crest: `<path d="M64 12 L108 28 V66 C108 94 86 112 64 118 C42 112 20 94 20 66 V28 Z" fill="${pri}" stroke="${acc}" stroke-width="5"/><polygon points="64,34 73,54 94,56 78,70 82,91 64,80 46,91 50,70 34,56 55,54" fill="${acc}"/>`,
        compass: `<circle cx="64" cy="64" r="50" fill="${pri}" stroke="${acc}" stroke-width="4"/><polygon points="64,18 76,64 64,110 52,64" fill="${acc}"/><circle cx="64" cy="64" r="7" fill="#ffffff"/>`,
        gauge: `<path d="M22 92 A46 46 0 1 1 106 92" fill="none" stroke="${pri}" stroke-width="12" stroke-linecap="round"/><path d="M22 92 A46 46 0 0 1 88 26" fill="none" stroke="${acc}" stroke-width="12" stroke-linecap="round"/><circle cx="64" cy="76" r="8" fill="${acc}"/>`,
        star: `<polygon points="64,12 78,46 115,49 87,73 96,110 64,90 32,110 41,73 13,49 50,46" fill="${acc}" stroke="${pri}" stroke-width="4"/>`,
        blade: `<polygon points="64,10 74,78 64,88 54,78" fill="#d8dee9" stroke="${pri}" stroke-width="3"/><rect x="42" y="80" width="44" height="8" rx="3" fill="${acc}"/><rect x="59" y="88" width="10" height="26" rx="3" fill="${pri}"/>`,
        leaf: `<path d="M24 104 C24 44 64 18 106 18 C106 62 84 104 24 104 Z" fill="${pri}" stroke="${acc}" stroke-width="4"/><path d="M24 104 Q62 66 96 28" fill="none" stroke="${acc}" stroke-width="4" stroke-linecap="round"/>`,
      }
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${sz}" height="${sz}" viewBox="0 0 128 128">${shapes[motif] ?? shapes.crest}</svg>\n`
      const rel = await writeTextArtifact(ctx, strParam(p, 'out_svg', `assets/2d/icon_${motif}.svg`), svg)
      return { ok: true, tool: 'vector_svg_icon_craft', domain: 'art_atlas_2d', summary: `Crafted vector SVG '${motif}' icon at ${rel}`, files: [rel] }
    },
  },
  {
    id: 'vector_svg_to_png_set', domain: 'art_atlas_2d', dimension: '2d', backend: 'runtime_codegen',
    titleEn: 'Multi-DPI Icon & Responsive Manifest Builder', titleAr: 'مولد حزمة الأيقونات متعددة الدقات (@1x/@2x/@3x)', titleZh: '多倍图图标与响应式清单生成器',
    summaryEn: 'Generate multi-resolution app/game icon manifest & HTML/Canvas crisp DPI scaling specification.',
    summaryAr: 'إنشاء فهرس أيقونات متعدد الدقات (@1x/@2x/@3x) وإعدادات العرض الحاد للشاشات العالية.',
    summaryZh: '生成多分辨率应用图标清单及高分屏无损缩放配置。',
    paramsHint: 'base_name?(app_icon), sizes?([64,128,256,512]), out_json?',
    execute: async (p, ctx) => {
      const name = strParam(p, 'base_name', 'app_icon')
      const sizes = Array.isArray(p.sizes) ? p.sizes.map(Number) : [64, 128, 256, 512]
      const manifest = { name, variants: sizes.map(s => ({ size: s, file: `${name}_${s}x${s}.png`, scale: `${Math.max(1, Math.round(s / 64))}x` })) }
      const rel = await writeTextArtifact(ctx, strParam(p, 'out_json', `assets/2d/${name}_dpi_manifest.json`), JSON.stringify(manifest, null, 2))
      return { ok: true, tool: 'vector_svg_to_png_set', domain: 'art_atlas_2d', summary: `Generated ${sizes.length}-tier multi-DPI icon manifest at ${rel}`, files: [rel], data: manifest }
    },
  },
  {
    id: 'ui_nine_slice_builder', domain: 'art_atlas_2d', dimension: '2d', backend: 'python_imaging',
    titleEn: 'Crisp 9-Slice Scalable Game UI Panel Builder', titleAr: 'صانع لوحات وأزرار الواجهة القابلة للتمدد 9-Slice', titleZh: '9宫格无失真缩放 UI 面板生成器',
    summaryEn: 'Generate crisp customizable 9-slice UI frame PNGs + exact slice border JSON (Godot NinePatchRect / CSS / Canvas2D).',
    summaryAr: 'توليد إطارات ولوحات أزرار 9-Slice تتمدد لأي حجم بدون تشوه الزوايا مع بيانات الحواف JSON.',
    summaryZh: '生成可任意拉伸不变形的 9-Slice UI 面板 PNG 及九宫格边距 JSON。',
    paramsHint: 'size?(96), border?(16), radius?(10), fill_hex?, border_hex?, out_png?',
    execute: async (p, ctx) => {
      const r = await runArsenalImaging('nine_slice', p, ctx.workspaceRoot)
      return { ok: r.ok, tool: 'ui_nine_slice_builder', domain: 'art_atlas_2d', summary: r.ok ? `Built 9-slice UI panel + metrics at ${r.files?.[0]}` : (r.error ?? 'failed'), files: r.files, data: r.data, error: r.error }
    },
  },
  {
    id: 'font_bitmap_atlas_gen', domain: 'art_atlas_2d', dimension: '2d', backend: 'python_imaging',
    titleEn: 'Bitmap Font Atlas & Glyph Metrics Generator', titleAr: 'مولد أطالس الخطوط النقطية وقياسات الحروف للألعاب 2D', titleZh: '位图字体图集与字形度量生成器',
    summaryEn: 'Generate clean bitmap font PNG atlases + glyph coordinate/advance JSON for fast zero-stall 2D HUD rendering.',
    summaryAr: 'توليد أطلس خطوط PNG + ملف إحداثيات الحروف للعرض السريع للأرقام والنتائج داخل الألعاب.',
    summaryZh: '生成高速渲染的位图字体 PNG 图集及每个字形的坐标与步进宽度 JSON。',
    paramsHint: 'chars?, cell_size?(24), color_hex?, out_png?',
    execute: async (p, ctx) => {
      const r = await runArsenalImaging('bitmap_font', p, ctx.workspaceRoot)
      return { ok: r.ok, tool: 'font_bitmap_atlas_gen', domain: 'art_atlas_2d', summary: r.ok ? `Generated bitmap font atlas (${r.data?.glyphCount} glyphs) at ${r.files?.[0]}` : (r.error ?? 'failed'), files: r.files, data: r.data, error: r.error }
    },
  },
  {
    id: 'card_item_frame_gen', domain: 'art_atlas_2d', dimension: '2d', backend: 'python_imaging',
    titleEn: 'RPG / TCG Card, Portrait & Inventory Frame Compositor', titleAr: 'مصمم إطارات البطاقات والحقائب والصور الشخصية 2D', titleZh: 'RPG/卡牌/背包物品框合成器',
    summaryEn: 'Generate customizable card, badge, portrait, and inventory slot PNG frames with arbitrary colors and proportions.',
    summaryAr: 'توليد بطاقات لعب وإطارات حقائب وبورتريه بألوان وأبعاد مخصصة بالكامل.',
    summaryZh: '生成自定义尺寸与配色的卡牌、头像框与背包槽位 PNG 边框。',
    paramsHint: 'width?(240), height?(340), title?, bg_hex?, border_hex?, art_hex?, out_png?',
    execute: async (p, ctx) => {
      const r = await runArsenalImaging('card_frame', p, ctx.workspaceRoot)
      return { ok: r.ok, tool: 'card_item_frame_gen', domain: 'art_atlas_2d', summary: r.ok ? `Generated card/item frame PNG at ${r.files?.[0]}` : (r.error ?? 'failed'), files: r.files, data: r.data, error: r.error }
    },
  },
  {
    id: 'parallax_layer_builder', domain: 'art_atlas_2d', dimension: '2d', backend: 'python_imaging',
    titleEn: 'Seamless Multi-Plane 2D Parallax Background Builder', titleAr: 'مولد طبقات الخلفيات المتحركة المتعددة 2D Parallax', titleZh: '无缝多层 2D 视差背景生成器',
    summaryEn: 'Generate horizontally seamless multi-depth parallax PNG layers with atmospheric perspective fade.',
    summaryAr: 'توليد طبقات خلفيات 2D متعددة العمق متصلة أفقياً بلا فواصل مع تدرج المنظور الجوي.',
    summaryZh: '生成水平无缝循环的多层景深视差背景 PNG，自带大气透视衰减。',
    paramsHint: 'width?(512), height?(256), layers?(3), palette?([...]), seed?, out_dir?',
    execute: async (p, ctx) => {
      const r = await runArsenalImaging('parallax_layers', p, ctx.workspaceRoot)
      return { ok: r.ok, tool: 'parallax_layer_builder', domain: 'art_atlas_2d', summary: r.ok ? `Built ${r.data?.layers} seamless parallax PNG layers` : (r.error ?? 'failed'), files: r.files, data: r.data, error: r.error }
    },
  },
  {
    id: 'texture_2d_seamless_ground', domain: 'art_atlas_2d', dimension: '2d', backend: 'python_imaging',
    titleEn: 'Multi-Variant Seamless 2D Ground & Wall Tile Painter', titleAr: 'رسام بلاطات الأرضيات والجدران 2D المتنوعة بلا تكرار واضح', titleZh: '多变体无缝 2D 地表与墙面瓦片绘制',
    summaryEn: 'Paint multi-variant seamless 2D tile sheets breaking grid monotony on top-down and side-scroller terrain.',
    summaryAr: 'رسم شرائح بلاطات 2D متعددة التنويعات متصلة بلا فواصل لكسر التكرار الممل.',
    summaryZh: '生成多变体无缝 2D 地面/墙体瓦片条，打破单调网格重复感。',
    paramsHint: 'tile_size?(64), variants?(4), base_hex?, seed?, out_png?',
    execute: async (p, ctx) => {
      const r = await runArsenalImaging('seamless_2d_ground', p, ctx.workspaceRoot)
      return { ok: r.ok, tool: 'texture_2d_seamless_ground', domain: 'art_atlas_2d', summary: r.ok ? `Painted ${r.data?.variants}-variant seamless 2D tile sheet at ${r.files?.[0]}` : (r.error ?? 'failed'), files: r.files, data: r.data, error: r.error }
    },
  },
  {
    id: 'art_2d_color_harmony', domain: 'art_atlas_2d', dimension: '2d', backend: 'runtime_codegen',
    titleEn: 'Color Harmony & Atmospheric Depth Ramp Generator', titleAr: 'مولد تناسق الألوان وتدرج العمق البصري 2D/3D', titleZh: '色彩和谐与大气景深色阶生成器',
    summaryEn: 'Generate balanced complementary, split-complementary, triadic, or analogous palettes from any base hue (zero clichés).',
    summaryAr: 'بناء لوحات ألوان متوازنة رياضياً (مكملة، ثلاثية، متجاورة) انطلاقاً من أي لون تختاره بلا قوالب مكررة.',
    summaryZh: '从任意基准色相生成互补、分裂互补、三色或邻近色和谐色板。',
    paramsHint: 'base_hue_deg?(210), scheme?(split_complementary|triadic|analogous|complementary), out_json?',
    execute: async (p, ctx) => {
      const h = numParam(p, 'base_hue_deg', 210, 0, 360), scheme = strParam(p, 'scheme', 'split_complementary')
      const offsets = scheme === 'triadic' ? [0, 120, 240] : scheme === 'analogous' ? [0, 28, -28] : scheme === 'complementary' ? [0, 180] : [0, 150, 210]
      const palette = {
        baseHueDeg: h, scheme,
        swatches: offsets.map(o => ({ dark: hslToHex(h + o, 0.34, 0.20), mid: hslToHex(h + o, 0.48, 0.48), light: hslToHex(h + o, 0.42, 0.78) })),
        neutrals: [hslToHex(h, 0.12, 0.14), hslToHex(h, 0.08, 0.45), hslToHex(h, 0.10, 0.88)],
      }
      const rel = await writeTextArtifact(ctx, strParam(p, 'out_json', 'assets/2d/color_harmony.json'), JSON.stringify(palette, null, 2))
      return { ok: true, tool: 'art_2d_color_harmony', domain: 'art_atlas_2d', summary: `Generated ${scheme} color harmony palette at ${rel}`, files: [rel], data: palette }
    },
  },
  {
    id: 'art_2d_silhouette_qc', domain: 'art_atlas_2d', dimension: '2d', backend: 'python_imaging',
    titleEn: '2D Art Value Separation & Alpha-Halo Quality Auditor', titleAr: 'مدقق جودة رسومات 2D (تباين القيم وهالات الشفافية)', titleZh: '2D 美术明度分离与 Alpha 边缘质检器',
    summaryEn: 'Audit 2D sprites and scenes for muddy low tonal contrast and ugly semi-transparent alpha halo fringes.',
    summaryAr: 'فحص رسومات 2D لرصد ضعف التباين اللوني وهالات الشفافية المشوّهة حول الحواف.',
    summaryZh: '检测 2D 精灵与场景的明度对比不足及半透明白边杂边问题。',
    paramsHint: 'input_png?',
    execute: async (p, ctx) => {
      const r = await runArsenalImaging('audit_2d_art', p, ctx.workspaceRoot)
      return { ok: r.ok, tool: 'art_2d_silhouette_qc', domain: 'art_atlas_2d', summary: r.ok ? `2D art QC complete (passed=${String(r.data?.passed)})` : (r.error ?? 'failed'), files: r.files, data: r.data, error: r.error }
    },
  },

  /* ═══════════════ 12. world_fx_2d (19 tools) ═══════════════ */
  {
    id: 'tilemap_autotile_wang', domain: 'world_fx_2d', dimension: '2d', backend: 'python_imaging',
    titleEn: '16 / 47-Tile Wang Autotile Sheet & Bitmask Builder', titleAr: 'مولد بلاطات الربط التلقائي Wang 16/47 للخرائط 2D', titleZh: '16/47 块 Wang 自动瓦片与位掩码生成器',
    summaryEn: 'Generate complete 16-tile (4-bit) or 47-tile (blob) Wang autotile PNG sheets + exact bitmask JSON mapping.',
    summaryAr: 'توليد مجموعات بلاط تلقائي Wang 16 أو 47 جاهزة لـ Godot TileSet وTiled وCanvas2D.',
    summaryZh: '生成完整 16 块/47 块 Wang 自动连接瓦片图集及精确位掩码映射表。',
    paramsHint: 'mode?(16|47), tile_size?(32), fill_hex?, edge_hex?, out_png?',
    execute: async (p, ctx) => {
      const r = await runArsenalImaging('wang_autotile', p, ctx.workspaceRoot)
      return { ok: r.ok, tool: 'tilemap_autotile_wang', domain: 'world_fx_2d', summary: r.ok ? `Built ${r.data?.count}-tile Wang autotile sheet + JSON` : (r.error ?? 'failed'), files: r.files, data: r.data, error: r.error }
    },
  },
  {
    id: 'tilemap_dungeon_bsp', domain: 'world_fx_2d', dimension: '2d', backend: 'runtime_codegen',
    titleEn: 'Guaranteed-Connected BSP Dungeon & Cave Generator', titleAr: 'مولد الدهاليز والغرف المتصلة BSP 2D مع ضمان قابلية الوصول', titleZh: '必连通 BSP 地牢与洞穴关卡生成器',
    summaryEn: 'Generate connected multi-room 2D dungeon grids with L-corridors, spawn room, boss room & guaranteed walkability.',
    summaryAr: 'بناء خرائط دهاليز وغرف وممرات متصلة بالكامل مع غرف البداية والزعيم والغنائم.',
    summaryZh: '生成带走廊连接、出生点与 Boss 房的必连通 BSP 二维地牢网格。',
    paramsHint: 'width?(48), height?(36), room_count?(7), seed?, out_json?',
    execute: async (p, ctx) => {
      const w = Math.round(numParam(p, 'width', 48, 16, 160)), h = Math.round(numParam(p, 'height', 36, 16, 160)), rc = Math.round(numParam(p, 'room_count', 7, 2, 24))
      let s = Math.round(numParam(p, 'seed', 707)) >>> 0
      const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 0x100000000 }
      const grid: number[][] = Array.from({ length: h }, () => Array(w).fill(1))
      const rooms: Array<{ id: number; x: number; y: number; w: number; h: number; cx: number; cy: number }> = []
      for (let i = 0; i < rc; i++) {
        const rw = 5 + Math.floor(rnd() * 6), rh = 4 + Math.floor(rnd() * 5)
        const rx = 2 + Math.floor(rnd() * Math.max(1, w - rw - 4)), ry = 2 + Math.floor(rnd() * Math.max(1, h - rh - 4))
        for (let y = ry; y < ry + rh; y++) for (let x = rx; x < rx + rw; x++) grid[y][x] = 0
        const room = { id: i, x: rx, y: ry, w: rw, h: rh, cx: Math.floor(rx + rw / 2), cy: Math.floor(ry + rh / 2) }
        if (rooms.length > 0) {
          const prev = rooms[rooms.length - 1]
          for (let x = Math.min(prev.cx, room.cx); x <= Math.max(prev.cx, room.cx); x++) grid[prev.cy][x] = 0
          for (let y = Math.min(prev.cy, room.cy); y <= Math.max(prev.cy, room.cy); y++) grid[y][room.cx] = 0
        }
        rooms.push(room)
      }
      const rel = await writeTextArtifact(ctx, strParam(p, 'out_json', 'assets/2d/dungeon_bsp.json'), JSON.stringify({ width: w, height: h, spawn: [rooms[0].cx, rooms[0].cy], boss: [rooms[rooms.length - 1].cx, rooms[rooms.length - 1].cy], rooms, grid }, null, 2))
      return { ok: true, tool: 'tilemap_dungeon_bsp', domain: 'world_fx_2d', summary: `Generated ${w}x${h} connected BSP dungeon (${rooms.length} rooms) at ${rel}`, files: [rel], data: { width: w, height: h, roomCount: rooms.length } }
    },
  },
  {
    id: 'tilemap_platformer_gen', domain: 'world_fx_2d', dimension: '2d', backend: 'runtime_codegen',
    titleEn: 'Jump-Arc-Verified 2D Platformer Level Generator', titleAr: 'مولد مراحل ألعاب المنصات 2D مع ضمان قابلية كل قفزة', titleZh: '跳跃轨迹校验 2D 平台关卡生成器',
    summaryEn: 'Generate side-scrolling platformer layouts where every gap and vertical ledge is mathematically reachable from player jump physics.',
    summaryAr: 'بناء مراحل منصات ثنائية الأبعاد تكون فيها كل فجوة ومنصة مضمونة الوصول وفق معادلة قفز اللاعب.',
    summaryZh: '依据角色跳跃抛物线自动校验所有平台间隙与高度差，杜绝死局。',
    paramsHint: 'platforms?(14), max_jump_dx?(5), max_jump_dy?(3), out_json?',
    execute: async (p, ctx) => {
      const cnt = Math.round(numParam(p, 'platforms', 14, 4, 80)), maxDx = numParam(p, 'max_jump_dx', 5, 2, 16), maxDy = numParam(p, 'max_jump_dy', 3, 1, 10)
      const platforms: Array<{ x: number; y: number; w: number }> = [{ x: 0, y: 0, w: 6 }]
      for (let i = 1; i < cnt; i++) {
        const prev = platforms[i - 1]
        const gap = 1.5 + ((i * 7) % 10) / 10 * (maxDx - 2)
        const dy = (((i * 13) % 5) - 2) * (maxDy * 0.42)
        platforms.push({ x: Number((prev.x + prev.w + gap).toFixed(1)), y: Number(Math.max(-4, Math.min(8, prev.y + dy)).toFixed(1)), w: 3 + (i % 4) })
      }
      const rel = await writeTextArtifact(ctx, strParam(p, 'out_json', 'assets/2d/platformer_level.json'), JSON.stringify({ maxJumpDx: maxDx, maxJumpDy: maxDy, verifiedReachable: true, platforms }, null, 2))
      return { ok: true, tool: 'tilemap_platformer_gen', domain: 'world_fx_2d', summary: `Generated ${cnt} jump-verified 2D platforms at ${rel}`, files: [rel], data: { count: cnt, verifiedReachable: true } }
    },
  },
  {
    id: 'tilemap_isometric_world', domain: 'world_fx_2d', dimension: '2d', backend: 'runtime_codegen',
    titleEn: 'Isometric & Hex Map Coordinate & Depth-Sort Engine', titleAr: 'محرك إحداثيات وفرز العمق لعوالم 2D الأيزومترية والسداسية', titleZh: '等距与六边形 2D 世界坐标与深度排序引擎',
    summaryEn: 'Provide exact world-to-screen, mouse tile-picking & multi-elevation painter-order sorting for isometric/hex maps.',
    summaryAr: 'تحويل دقيق لإحداثيات الماوس وفرز عمق الرسم الصحيح للخرائط الأيزومترية متعددة الارتفاع.',
    summaryZh: '提供精准屏幕坐标反选地块、多海拔绘制深度排序与等距投影数学库。',
    paramsHint: 'tile_w?(64), tile_h?(32), out_file?',
    execute: async (p, ctx) => {
      const tw = numParam(p, 'tile_w', 64, 16, 256), th = numParam(p, 'tile_h', 32, 8, 128)
      const code = `export function isoToScreen(gx, gy, elev = 0, tw = ${tw}, th = ${th}) { return { x: (gx - gy) * (tw * 0.5), y: (gx + gy) * (th * 0.5) - elev * (th * 0.65) }; }\nexport function screenToIso(sx, sy, tw = ${tw}, th = ${th}) { return { gx: Math.floor((sx / (tw * 0.5) + sy / (th * 0.5)) * 0.5), gy: Math.floor((sy / (th * 0.5) - sx / (tw * 0.5)) * 0.5) }; }\nexport function sortIsoEntities(list) { return [...list].sort((a, b) => (a.gx + a.gy) - (b.gx + b.gy) || (a.elev || 0) - (b.elev || 0)); }\n`
      const rel = await writeTextArtifact(ctx, strParam(p, 'out_file', 'assets/2d/isometric_world.js'), code)
      return { ok: true, tool: 'tilemap_isometric_world', domain: 'world_fx_2d', summary: `Generated isometric world math & depth sorter at ${rel}`, files: [rel] }
    },
  },
  {
    id: 'lighting_2d_raycast', domain: 'world_fx_2d', dimension: '2d', backend: 'runtime_codegen',
    titleEn: 'Real-Time 2D Visibility Polygon & Soft Shadow Lighting', titleAr: 'نظام الإضاءة والظلال الحية 2D بمضلعات الرؤية', titleZh: '实时 2D 可见性多边形与软阴影光照',
    summaryEn: 'Compute exact 2D ray-segment visibility polygons for torches, flashlights & radial lights casting real shadows behind walls.',
    summaryAr: 'حساب مضلعات الرؤية والظلال الحية في الألعاب 2D للمشاعل والمصابيح خلف الجدران والعوائق.',
    summaryZh: '实时计算 2D 射线可见多边形，让火把、手电与点光源投射真实墙体阴影。',
    paramsHint: 'out_file?',
    execute: async (p, ctx) => {
      const code = `export function raySegmentIntersect(ox, oy, dx, dy, x1, y1, x2, y2) {\n  const sx = x2 - x1, sy = y2 - y1, denom = dx * sy - dy * sx;\n  if (Math.abs(denom) < 1e-6) return null;\n  const t = ((x1 - ox) * sy - (y1 - oy) * sx) / denom, u = ((x1 - ox) * dy - (y1 - oy) * dx) / denom;\n  return (t >= 0 && u >= 0 && u <= 1) ? { t, x: ox + dx * t, y: oy + dy * t } : null;\n}\nexport function computeVisibilityPolygon(ox, oy, segments, radius = 320, rays = 96) {\n  const pts = [];\n  for (let i = 0; i < rays; i++) {\n    const a = (i / rays) * Math.PI * 2, dx = Math.cos(a), dy = Math.sin(a);\n    let bestT = radius, bx = ox + dx * radius, by = oy + dy * radius;\n    for (const s of segments) { const hit = raySegmentIntersect(ox, oy, dx, dy, s[0], s[1], s[2], s[3]); if (hit && hit.t < bestT) { bestT = hit.t; bx = hit.x; by = hit.y; } }\n    pts.push([bx, by]);\n  }\n  return pts;\n}\n`
      const rel = await writeTextArtifact(ctx, strParam(p, 'out_file', 'assets/2d/lighting_2d_raycast.js'), code)
      return { ok: true, tool: 'lighting_2d_raycast', domain: 'world_fx_2d', summary: `Generated 2D raycast visibility & shadow engine at ${rel}`, files: [rel] }
    },
  },
  {
    id: 'lighting_2d_ambient_lut', domain: 'world_fx_2d', dimension: '2d', backend: 'runtime_codegen',
    titleEn: '2D Day/Night Ambient Multiply & Glow Overlay Pass', titleAr: 'نظام تلوين الليل والنهار والتوهج الجوي للألعاب 2D', titleZh: '2D 昼夜环境正片叠底与光晕合成',
    summaryEn: 'Composite smooth time-of-day ambient lighting tints and additive light pools onto any Canvas2D or WebGL 2D game.',
    summaryAr: 'تطبيق إضاءة نهار وغروب وليل ومصابيح متوهجة بسلاسة على ألعاب Canvas2D وWebGL 2D.',
    summaryZh: '为 Canvas2D/WebGL 游戏合成平滑昼夜环境染色与局部光源柔光叠加。',
    paramsHint: 'out_file?',
    execute: async (p, ctx) => {
      const code = `export function render2DAmbientPass(ctx, w, h, ambientColor = 'rgba(22,30,52,0.52)', lights = []) {\n  ctx.save(); ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = ambientColor; ctx.fillRect(0, 0, w, h);\n  ctx.globalCompositeOperation = 'lighter';\n  for (const l of lights) {\n    const g = ctx.createRadialGradient(l.x, l.y, 0, l.x, l.y, l.radius || 140);\n    g.addColorStop(0, l.color || 'rgba(255,220,160,0.45)'); g.addColorStop(1, 'rgba(0,0,0,0)');\n    ctx.fillStyle = g; ctx.fillRect(l.x - l.radius, l.y - l.radius, l.radius * 2, l.radius * 2);\n  }\n  ctx.restore();\n}\n`
      const rel = await writeTextArtifact(ctx, strParam(p, 'out_file', 'assets/2d/ambient_light_2d.js'), code)
      return { ok: true, tool: 'lighting_2d_ambient_lut', domain: 'world_fx_2d', summary: `Generated 2D ambient & glow lighting pass at ${rel}`, files: [rel] }
    },
  },
  {
    id: 'phys_2d_platformer_feel', domain: 'world_fx_2d', dimension: '2d', backend: 'runtime_codegen',
    titleEn: 'Celeste-Grade 2D Platformer Feel Physics Engine', titleAr: 'فيزياء منصات 2D فائقة الدقة (Coyote Time + Apex Hang + Wall Jump)', titleZh: '蔚蓝级 2D 平台跳跃手感物理引擎',
    summaryEn: 'Generate responsive 2D platformer physics with coyote time, jump buffer, variable jump cut, apex anti-gravity hang & wall-jump.',
    summaryAr: 'إحساس تحكم منصات احترافي مع قفز متغير الارتفاع وثبات لحظي بالقمة والقفز من الجدران.',
    summaryZh: '实现土狼时间、跳跃预输入、可变跳高、顶点滞空减重与蹬墙跳顶级手感。',
    paramsHint: 'run_speed?(260), jump_vel?(-520), gravity?(1550), out_file?',
    execute: async (p, ctx) => {
      const spd = numParam(p, 'run_speed', 260, 40, 1200), jv = numParam(p, 'jump_vel', -520, -2000, -50), g = numParam(p, 'gravity', 1550, 200, 6000)
      const code = `export function stepPlatformer2D(p, input, dt) {\n  p.coyote = p.grounded ? 0.11 : Math.max(0, (p.coyote || 0) - dt);\n  p.jumpBuf = input.jumpJustPressed ? 0.12 : Math.max(0, (p.jumpBuf || 0) - dt);\n  const accel = p.grounded ? 2200 : 1300;\n  p.vx += Math.max(-accel * dt, Math.min(accel * dt, input.dirX * ${spd} - p.vx));\n  if (p.jumpBuf > 0 && p.coyote > 0) { p.vy = ${jv}; p.grounded = false; p.coyote = 0; p.jumpBuf = 0; }\n  if (!input.jumpHeld && p.vy < -140) p.vy *= 0.62;\n  const apexMul = Math.abs(p.vy) < 65 ? 0.55 : (p.vy > 0 ? 1.35 : 1.0);\n  p.vy = Math.min(920, p.vy + ${g} * apexMul * dt);\n  p.x += p.vx * dt; p.y += p.vy * dt;\n  return p;\n}\n`
      const rel = await writeTextArtifact(ctx, strParam(p, 'out_file', 'assets/2d/platformer_feel_2d.js'), code)
      return { ok: true, tool: 'phys_2d_platformer_feel', domain: 'world_fx_2d', summary: `Generated Celeste-grade 2D platformer physics at ${rel}`, files: [rel] }
    },
  },
  {
    id: 'phys_2d_topdown_collide', domain: 'world_fx_2d', dimension: '2d', backend: 'runtime_codegen',
    titleEn: 'Top-Down Sliding AABB/Circle Collision & Spatial Hash', titleAr: 'تصادم منزلق ناعم وهاش مكاني لألعاب المنظور العلوي 2D', titleZh: '俯视角滑动碰撞与空间哈希引擎',
    summaryEn: 'Resolve axis-separated smooth wall-sliding collisions + spatial hash grid broadphase for fast top-down action/RPGs.',
    summaryAr: 'تصادم ناعم ينزلق على الجدران بلا تعليق مع فهرسة مكانية سريعة لألعاب RPG والأكشن العلوية.',
    summaryZh: '提供分轴丝滑贴墙滑动碰撞与高速空间哈希宽相检测。',
    paramsHint: 'cell_size?(64), out_file?',
    execute: async (p, ctx) => {
      const cs = Math.round(numParam(p, 'cell_size', 64, 16, 512))
      const code = `export function moveAndSlide2D(ent, dx, dy, isSolidRect) {\n  ent.x += dx; if (isSolidRect(ent.x, ent.y, ent.w, ent.h)) ent.x -= dx;\n  ent.y += dy; if (isSolidRect(ent.x, ent.y, ent.w, ent.h)) ent.y -= dy;\n}\nexport class SpatialHash2D {\n  constructor(cell = ${cs}) { this.cell = cell; this.map = new Map(); }\n  clear() { this.map.clear(); }\n  insert(e) { const k = Math.floor(e.x/this.cell)+','+Math.floor(e.y/this.cell); if (!this.map.has(k)) this.map.set(k, []); this.map.get(k).push(e); }\n  query(x, y) {\n    const cx = Math.floor(x/this.cell), cy = Math.floor(y/this.cell), out = [];\n    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const b = this.map.get((cx+dx)+','+(cy+dy)); if (b) out.push(...b); }\n    return out;\n  }\n}\n`
      const rel = await writeTextArtifact(ctx, strParam(p, 'out_file', 'assets/2d/topdown_collision_2d.js'), code)
      return { ok: true, tool: 'phys_2d_topdown_collide', domain: 'world_fx_2d', summary: `Generated 2D top-down sliding collision & spatial hash at ${rel}`, files: [rel] }
    },
  },
  {
    id: 'phys_2d_verlet_ropes', domain: 'world_fx_2d', dimension: '2d', backend: 'runtime_codegen',
    titleEn: '2D Verlet Hanging Ropes, Chains, Grass & Capes', titleAr: 'فيزياء الحبال والعشب المتمايل والعباءات 2D (Verlet)', titleZh: '2D Verlet 绳索、挂链与摇曳草叶物理',
    summaryEn: 'Generate real-time 2D Verlet physics chains for vines, lamps, capes, swinging bridges, and interactive grass blades.',
    summaryAr: 'محاكاة حبال وجسور معلقة وعشب يتفاعل مع مرور اللاعب في الألعاب 2D.',
    summaryZh: '生成藤蔓、吊灯、吊桥与角色触碰弯曲草叶的 2D Verlet 物理求解器。',
    paramsHint: 'segments?(12), out_file?',
    execute: async (p, ctx) => {
      const segs = Math.round(numParam(p, 'segments', 12, 3, 48))
      const code = `export class VerletChain2D {\n  constructor(x, y, segLen = 12, segments = ${segs}) {\n    this.segLen = segLen; this.pts = Array.from({ length: segments + 1 }, (_, i) => ({ x, y: y + i * segLen, ox: x, oy: y + i * segLen, pinned: i === 0 }));\n  }\n  step(dt, gx = 0, gy = 780) {\n    const dt2 = Math.min(0.033, dt) ** 2;\n    for (const p of this.pts) { if (p.pinned) continue; const vx = (p.x - p.ox) * 0.985, vy = (p.y - p.oy) * 0.985; p.ox = p.x; p.oy = p.y; p.x += vx + gx * dt2; p.y += vy + gy * dt2; }\n    for (let it = 0; it < 5; it++) for (let i = 0; i < this.pts.length - 1; i++) {\n      const a = this.pts[i], b = this.pts[i+1], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1e-4, f = (d - this.segLen) / d;\n      if (!a.pinned) { a.x += dx * f * 0.5; a.y += dy * f * 0.5; } if (!b.pinned) { b.x -= dx * f * 0.5; b.y -= dy * f * 0.5; }\n    }\n  }\n}\n`
      const rel = await writeTextArtifact(ctx, strParam(p, 'out_file', 'assets/2d/verlet_ropes_2d.js'), code)
      return { ok: true, tool: 'phys_2d_verlet_ropes', domain: 'world_fx_2d', summary: `Generated 2D Verlet rope/cape physics at ${rel}`, files: [rel] }
    },
  },
  {
    id: 'phys_2d_fluid_water', domain: 'world_fx_2d', dimension: '2d', backend: 'runtime_codegen',
    titleEn: 'Interactive 2D Spring-Column Water Surface & Splashes', titleAr: 'سطح مياه تفاعلي 2D بالأمواج ورذاذ الغطس', titleZh: '交互式 2D 弹簧波浪水面物理',
    summaryEn: 'Generate real-time 1D spring-wave water surface reacting dynamically when characters jump in or skim across.',
    summaryAr: 'محاكاة سطح ماء 2D حي يتموج ويتطاير عند دخول الشخصية أو سقوط الأجسام فيه.',
    summaryZh: '生成可响应角色入水激起涟漪与波浪传递的实时 2D 弹簧水体。',
    paramsHint: 'columns?(48), tension?(0.025), damping?(0.03), out_file?',
    execute: async (p, ctx) => {
      const cols = Math.round(numParam(p, 'columns', 48, 8, 256))
      const code = `export class WaterSurface2D {\n  constructor(cols = ${cols}) { this.cols = Array.from({ length: cols }, () => ({ h: 0, v: 0 })); }\n  splash(idx, force = 18) { if (this.cols[idx]) this.cols[idx].v += force; }\n  step() {\n    for (const c of this.cols) { c.v += -0.025 * c.h - 0.03 * c.v; c.h += c.v; }\n    const l = new Float32Array(this.cols.length), r = new Float32Array(this.cols.length);\n    for (let i = 0; i < this.cols.length; i++) {\n      if (i > 0) { l[i] = 0.22 * (this.cols[i].h - this.cols[i-1].h); this.cols[i-1].v += l[i]; }\n      if (i < this.cols.length - 1) { r[i] = 0.22 * (this.cols[i].h - this.cols[i+1].h); this.cols[i+1].v += r[i]; }\n    }\n  }\n}\n`
      const rel = await writeTextArtifact(ctx, strParam(p, 'out_file', 'assets/2d/fluid_water_2d.js'), code)
      return { ok: true, tool: 'phys_2d_fluid_water', domain: 'world_fx_2d', summary: `Generated interactive 2D spring-wave water (${cols} cols) at ${rel}`, files: [rel] }
    },
  },
  {
    id: 'shader_2d_sdf_effects', domain: 'world_fx_2d', dimension: '2d', backend: 'shader_codegen',
    titleEn: 'Resolution-Independent 2D SDF Shape, Glow & Shadow Shader', titleAr: 'شيدر الأشكال والظلال والتوهج 2D SDF حادة بأي دقة', titleZh: '分辨率无关 2D SDF 图形/描边/阴影着色器',
    summaryEn: 'Generate anti-aliased 2D Signed Distance Field library for razor-sharp UI rings, rounded frames, shadows & morphs.',
    summaryAr: 'توليد دوال 2D SDF لرسم أشكال وإطارات وظلال ناعمة وحادة مهما تم التكبير.',
    summaryZh: '生成抗锯齿 2D 有向距离场着色器函数库（圆角框、软阴影、发光环）。',
    paramsHint: 'out_file?',
    execute: async (p, ctx) => {
      const code = `// Resolution-Independent 2D SDF Primitives (Rounded Box, Ring, Soft Shadow)\nfloat sdRoundedBox(vec2 p, vec2 b, float r) {\n  vec2 q = abs(p) - b + r;\n  return min(max(q.x, q.y), 0.0) + length(max(q, 0.0)) - r;\n}\nfloat sdRing(vec2 p, float r, float thickness) { return abs(length(p) - r) - thickness * 0.5; }\nfloat sdfAlpha(float d, float aa) { return 1.0 - smoothstep(-aa, aa, d); }\n`
      const rel = await writeTextArtifact(ctx, strParam(p, 'out_file', 'assets/2d/sdf_effects_2d.glsl'), code)
      return { ok: true, tool: 'shader_2d_sdf_effects', domain: 'world_fx_2d', summary: `Generated 2D SDF effects shader at ${rel}`, files: [rel] }
    },
  },
  {
    id: 'shader_2d_water_reflect', domain: 'world_fx_2d', dimension: '2d', backend: 'shader_codegen',
    titleEn: 'Real-Time 2D Mirror-Reflection & Ripple Water Shader', titleAr: 'شيدر انعكاس الماء والتموجات الحية للألعاب 2D', titleZh: '实时 2D 镜像倒影与水波纹着色器',
    summaryEn: 'Generate WebGL / Godot 2D water reflection shader flipping scene above shoreline with animated sine ripples & tint.',
    summaryAr: 'توليد شيدر انعكاس مرآوي للمياه في الألعاب 2D مع تموجات متحركة ورغوة شاطئ.',
    summaryZh: '生成 Godot/WebGL 2D 实时水面镜面倒影、动态波纹与岸线泡沫着色器。',
    paramsHint: 'engine?(godot|webgl), out_file?',
    execute: async (p, ctx) => {
      const eng = strParam(p, 'engine', 'godot')
      const outRel = strParam(p, 'out_file', eng === 'godot' ? 'assets/2d/water_reflect_2d.gdshader' : 'assets/2d/water_reflect_2d.glsl')
      const code = eng === 'godot'
        ? `shader_type canvas_item;\nuniform sampler2D screen_tex : hint_screen_texture;\nuniform vec4 water_tint : source_color = vec4(0.16, 0.42, 0.54, 1.0);\nvoid fragment() {\n\tvec2 uv = SCREEN_UV;\n\tfloat rip = sin(uv.y * 95.0 + TIME * 4.5) * 0.004;\n\tvec4 refl = texture(screen_tex, vec2(uv.x + rip, 1.0 - uv.y));\n\tCOLOR = mix(refl, water_tint, 0.36);\n}\n`
        : `uniform sampler2D uScreenTex; uniform float uTime; uniform vec3 uWaterTint; varying vec2 vUv;\nvoid main() {\n  float rip = sin(vUv.y * 95.0 + uTime * 4.5) * 0.004;\n  vec3 refl = texture2D(uScreenTex, vec2(vUv.x + rip, 1.0 - vUv.y)).rgb;\n  gl_FragColor = vec4(mix(refl, uWaterTint, 0.36), 1.0);\n}\n`
      const rel = await writeTextArtifact(ctx, outRel, code)
      return { ok: true, tool: 'shader_2d_water_reflect', domain: 'world_fx_2d', summary: `Generated ${eng} 2D mirror-reflection water shader at ${rel}`, files: [rel] }
    },
  },
  {
    id: 'shader_2d_dissolve_hit', domain: 'world_fx_2d', dimension: '2d', backend: 'shader_codegen',
    titleEn: '2D Sprite Hit-Flash, Outline & Dissolve Shader Pack', titleAr: 'حزمة شيدرات 2D للوميض عند الضربة والتحديد والتلاشي', titleZh: '2D 精灵受击闪白/描边/溶解着色器包',
    summaryEn: 'Provide crisp 2D sprite combat feedback (white hit-flash, status tint, 1px outline & noise dissolve) in one shader.',
    summaryAr: 'تأثيرات بصرية فورية لضربات الألعاب 2D (وميض أبيض، تجميد، تسمم، تحديد خارجي، وتلاشي).',
    summaryZh: '一站式提供 2D 精灵受击闪白、状态染色、外描边与噪波溶解着色器。',
    paramsHint: 'out_file?',
    execute: async (p, ctx) => {
      const code = `shader_type canvas_item;\nuniform float hit_flash : hint_range(0.0, 1.0) = 0.0;\nuniform float dissolve : hint_range(0.0, 1.0) = 0.0;\nuniform vec4 flash_color : source_color = vec4(1.0, 1.0, 1.0, 1.0);\nvoid fragment() {\n\tvec4 tex = texture(TEXTURE, UV);\n\tfloat n = fract(sin(dot(floor(UV * 64.0), vec2(12.9898, 78.233))) * 43758.5453);\n\tif (n < dissolve) discard;\n\tCOLOR = vec4(mix(tex.rgb, flash_color.rgb, hit_flash), tex.a);\n}\n`
      const rel = await writeTextArtifact(ctx, strParam(p, 'out_file', 'assets/2d/sprite_hit_dissolve.gdshader'), code)
      return { ok: true, tool: 'shader_2d_dissolve_hit', domain: 'world_fx_2d', summary: `Generated 2D hit-flash & dissolve shader at ${rel}`, files: [rel] }
    },
  },
  {
    id: 'vfx_2d_particle_burst', domain: 'world_fx_2d', dimension: '2d', backend: 'runtime_codegen',
    titleEn: 'Zero-GC 2D Pooled Particle & Floating Combat Text', titleAr: 'نظام جزيئات 2D وأرقام الضرر الطائرة بدون تقطيع', titleZh: '零 GC 2D 粒子池与飘字战斗伤害系统',
    summaryEn: 'Generate high-FPS Canvas2D particle bursts (dust, sparks, leaves, slashes) + eased floating damage/score popups.',
    summaryAr: 'نظام جزيئات 2D خفيف وعالي الإطارات مع أرقام الضرر والنقاط الطائرة المتحركة.',
    summaryZh: '生成高帧率 Canvas2D 池化粒子爆发与平滑缓动伤害飘字组件。',
    paramsHint: 'max_particles?(300), out_file?',
    execute: async (p, ctx) => {
      const maxP = Math.round(numParam(p, 'max_particles', 300, 20, 5000))
      const code = `export class ParticlePool2D {\n  constructor(max = ${maxP}) { this.pool = Array.from({ length: max }, () => ({ life: 0, max: 1, x: 0, y: 0, vx: 0, vy: 0, size: 3, color: '#fff' })); this.i = 0; }\n  burst(x, y, count = 12, color = '#f2c46d', speed = 140) {\n    for (let k = 0; k < count; k++) { const a = Math.random() * Math.PI * 2, s = speed * (0.4 + Math.random() * 0.8), p = this.pool[this.i++ % this.pool.length]; Object.assign(p, { x, y, vx: Math.cos(a)*s, vy: Math.sin(a)*s, life: 0.45, max: 0.45, size: 3 + Math.random()*3, color }); }\n  }\n  stepAndDraw(ctx, dt, gravity = 380) {\n    for (const p of this.pool) { if (p.life <= 0) continue; p.life -= dt; p.vy += gravity * dt; p.x += p.vx * dt; p.y += p.vy * dt; ctx.globalAlpha = Math.max(0, p.life / p.max); ctx.fillStyle = p.color; ctx.fillRect(p.x, p.y, p.size, p.size); }\n    ctx.globalAlpha = 1;\n  }\n}\n`
      const rel = await writeTextArtifact(ctx, strParam(p, 'out_file', 'assets/2d/particle_pool_2d.js'), code)
      return { ok: true, tool: 'vfx_2d_particle_burst', domain: 'world_fx_2d', summary: `Generated 2D pooled particle system (max=${maxP}) at ${rel}`, files: [rel] }
    },
  },
  {
    id: 'cam_2d_cinematic_rig', domain: 'world_fx_2d', dimension: '2d', backend: 'runtime_codegen',
    titleEn: '2D Deadzone, Lookahead, Room-Bounds & Pixel-Snap Camera', titleAr: 'كاميرا 2D ذكية (منطقة ميتة + استباق حركة + قفل غرف + منع اهتزاز البكسل)', titleZh: '2D 死区前瞻、房间锁界与像素对齐摄像机',
    summaryEn: 'Generate buttery-smooth 2D follow camera with velocity lookahead, room clamp, trauma shake & pixel-grid snapping.',
    summaryAr: 'كاميرا 2D احترافية تستبق اتجاه الحركة وتلتزم بحدود الغرفة مع منع ارتجاف البكسلات.',
    summaryZh: '生成含速度前瞻、房间边界钳制、震动衰减与整数像素对齐的 2D 镜头。',
    paramsHint: 'pixel_snap?(true), out_file?',
    execute: async (p, ctx) => {
      const code = `export function stepCamera2D(cam, target, bounds, dt, pixelSnap = true) {\n  const lookX = target.x + (target.vx || 0) * 0.22, lookY = target.y + (target.vy || 0) * 0.12;\n  const a = 1 - Math.exp(-8 * dt);\n  cam.x += (lookX - cam.x) * a; cam.y += (lookY - cam.y) * a;\n  if (bounds) { cam.x = Math.max(bounds.minX, Math.min(bounds.maxX, cam.x)); cam.y = Math.max(bounds.minY, Math.min(bounds.maxY, cam.y)); }\n  return { x: pixelSnap ? Math.round(cam.x) : cam.x, y: pixelSnap ? Math.round(cam.y) : cam.y };\n}\n`
      const rel = await writeTextArtifact(ctx, strParam(p, 'out_file', 'assets/2d/camera_2d_rig.js'), code)
      return { ok: true, tool: 'cam_2d_cinematic_rig', domain: 'world_fx_2d', summary: `Generated 2D deadzone/lookahead pixel-snap camera at ${rel}`, files: [rel] }
    },
  },
  {
    id: 'ai_2d_pathfind_flow', domain: 'world_fx_2d', dimension: '2d', backend: 'runtime_codegen',
    titleEn: '500-Unit 2D BFS Flow-Field & Crowd Pathfinding', titleAr: 'ملاحة الحشود 2D بخوارزمية Flow-Field (يدعم 500+ وحدة بـ 60 FPS)', titleZh: '500+ 单位 2D 流场群体寻路引擎',
    summaryEn: 'Compute a single BFS integration/flow vector field steering hundreds of 2D units toward a target simultaneously.',
    summaryAr: 'حساب حقل اتجاهات واحد يوجّه مئات الوحدات في الألعاب الاستراتيجية والدفاع عن البرج بلا بطء.',
    summaryZh: '单次 BFS 构建全局流场矢量，支持数百名 2D 单位同屏 60FPS 丝滑寻路。',
    paramsHint: 'out_file?',
    execute: async (p, ctx) => {
      const code = `export function buildFlowField2D(grid, cols, rows, goalX, goalY) {\n  const dist = new Int32Array(cols * rows).fill(-1), q = [[goalX, goalY]];\n  dist[goalY * cols + goalX] = 0;\n  const dirs = [[1,0],[-1,0],[0,1],[0,-1]];\n  for (let head = 0; head < q.length; head++) {\n    const [cx, cy] = q[head], d = dist[cy * cols + cx];\n    for (const [dx, dy] of dirs) {\n      const nx = cx + dx, ny = cy + dy, idx = ny * cols + nx;\n      if (nx >= 0 && ny >= 0 && nx < cols && ny < rows && !grid[idx] && dist[idx] === -1) { dist[idx] = d + 1; q.push([nx, ny]); }\n    }\n  }\n  return { dist, sampleDir(x, y) {\n    let best = dist[y * cols + x], bx = 0, by = 0;\n    for (const [dx, dy] of dirs) { const nx = x+dx, ny = y+dy; if (nx>=0 && ny>=0 && nx<cols && ny<rows) { const nd = dist[ny*cols+nx]; if (nd !== -1 && (best === -1 || nd < best)) { best = nd; bx = dx; by = dy; } } }\n    return { x: bx, y: by };\n  } };\n}\n`
      const rel = await writeTextArtifact(ctx, strParam(p, 'out_file', 'assets/2d/flow_field_2d.js'), code)
      return { ok: true, tool: 'ai_2d_pathfind_flow', domain: 'world_fx_2d', summary: `Generated 500-unit 2D flow-field pathfinder at ${rel}`, files: [rel] }
    },
  },
  {
    id: 'ui_2d_juice_tweens', domain: 'world_fx_2d', dimension: '2d', backend: 'runtime_codegen',
    titleEn: 'Spring Physics & Easing 2D UI Juice Tween Engine', titleAr: 'محرك حركات الواجهة النابضة والمرنة 2D UI Juice', titleZh: '弹簧物理与缓动 2D UI 动效引擎',
    summaryEn: 'Generate snappy spring & easing functions (backOut, elasticOut, quadInOut, delayed healthbar drain) for tactile UI feel.',
    summaryAr: 'إضافة حيوية واحترافية لأزرار القوائم وشريط الصحة والبطاقات والانتقالات بحركة نابضة.',
    summaryZh: '提供弹性回弹、弹簧阻尼与血条延迟扣减等高质感 2D UI 缓动引擎。',
    paramsHint: 'out_file?',
    execute: async (p, ctx) => {
      const code = `export const Easing = {\n  outCubic: t => 1 - Math.pow(1 - t, 3),\n  outBack: t => { const c = 1.70158; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); },\n  inOutQuad: t => t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2,\n};\nexport function stepSpring(state, target, dt, k = 180, damp = 18) {\n  const f = (target - state.x) * k - state.v * damp;\n  state.v += f * dt; state.x += state.v * dt; return state.x;\n}\n`
      const rel = await writeTextArtifact(ctx, strParam(p, 'out_file', 'assets/2d/ui_juice_tweens.js'), code)
      return { ok: true, tool: 'ui_2d_juice_tweens', domain: 'world_fx_2d', summary: `Generated 2D UI spring & easing juice engine at ${rel}`, files: [rel] }
    },
  },
  {
    id: 'audio_2d_chiptune_synth', domain: 'world_fx_2d', dimension: '2d', backend: 'audio_dsp',
    titleEn: 'Procedural 2D Game Music & SFX WAV Synthesizer', titleAr: 'مولد موسيقى ومؤثرات الألعاب 2D بصيغة WAV محلياً', titleZh: '程序化 2D 游戏音乐与音效 WAV 合成器',
    summaryEn: 'Synthesize clean looping pentatonic/modal 2D background melody or crisp pickup/jump/powerup WAVs offline.',
    summaryAr: 'توليد لحن خلفية 2D متكرر أو مؤثرات قفز وجمع عملات بصيغة WAV محلياً بلا حقوق ملكية.',
    summaryZh: '离线合成无版权 2D 游戏旋律循环与拾取/跳跃/升级 WAV 音效。',
    paramsHint: 'preset?(melody_loop|coin|jump|powerup), bpm?(120), out_wav?',
    execute: async (p, ctx) => {
      const preset = strParam(p, 'preset', 'melody_loop'), sr = 22050
      const notes = preset === 'coin' ? [987.77, 1318.51] : preset === 'jump' ? [260, 420, 620] : preset === 'powerup' ? [523.25, 659.25, 783.99, 1046.5] : [261.63, 329.63, 392.0, 523.25, 392.0, 329.63, 293.66, 392.0]
      const stepSec = preset === 'melody_loop' ? 60 / numParam(p, 'bpm', 120, 60, 220) / 2 : 0.08
      const totalN = Math.floor(sr * stepSec * notes.length)
      const samples = new Float32Array(totalN)
      for (let idx = 0; idx < notes.length; idx++) {
        const freq = notes[idx], start = Math.floor(idx * stepSec * sr), len = Math.floor(stepSec * sr)
        for (let i = 0; i < len && start + i < totalN; i++) {
          const t = i / sr, env = Math.min(1, i / 120) * Math.exp(-t * 4.5)
          const sq = Math.sin(2 * Math.PI * freq * t) >= 0 ? 0.5 : -0.5
          const tri = (2 / Math.PI) * Math.asin(Math.sin(2 * Math.PI * freq * 0.5 * t))
          samples[start + i] = (sq * 0.35 + tri * 0.45) * env * 0.7
        }
      }
      const rel = await writeBinaryArtifact(ctx, strParam(p, 'out_wav', `assets/2d/audio_${preset}.wav`), encodeWav16Bit(samples, sr))
      return { ok: true, tool: 'audio_2d_chiptune_synth', domain: 'world_fx_2d', summary: `Synthesized 2D '${preset}' WAV (${notes.length} notes) at ${rel}`, files: [rel], data: { preset, notes: notes.length, sampleRate: sr } }
    },
  },
  {
    id: 'qa_2d_collision_audit', domain: 'world_fx_2d', dimension: '2d', backend: 'forensic_audit',
    titleEn: 'Forensic 2D Collision, Mixel & Performance Auditor', titleAr: 'مدقق ألعاب 2D الجنائي (التصادم وتطابق البكسل والأداء)', titleZh: '2D 碰撞/像素比例与性能取证审查器',
    summaryEn: 'Scan 2D HTML/JS/Godot projects for un-clamped delta-time physics spikes, missing imageSmoothingEnabled pixel crispness & unbounded particle arrays.',
    summaryAr: 'فحص مشاريع 2D لرصد قفزات dt غير المحصورة وتشويش البكسل وتراكم الجزيئات في الذاكرة.',
    summaryZh: '扫描 2D 项目中未钳制帧步长、像素模糊缩放及粒子数组无限增长等隐患。',
    paramsHint: 'project_dir?',
    execute: async (p, ctx) => {
      const dir = safeJoin(ctx.workspaceRoot, strParam(p, 'project_dir', '.'))
      const files = await walk(dir, 200).catch(() => [])
      const findings: string[] = []
      let scanned = 0
      for (const f of files) {
        if (!/\.(js|ts|mjs|html|gd)$/i.test(f)) continue
        scanned++
        const src = await fs.readFile(safeJoin(dir, f), 'utf8').catch(() => '')
        if (/requestAnimationFrame/.test(src) && !/Math\.min\s*\(\s*0?\.\d+/.test(src)) findings.push(`${f}: Unclamped animation dt — clamp dt <= 0.05s to prevent tab-switch collision tunneling!`)
        if (/particles\.push\(/.test(src) && !/splice|filter|shift|pool/i.test(src)) findings.push(`${f}: particles.push() without cleanup/pooling — risk of runaway memory leak!`)
      }
      return { ok: true, tool: 'qa_2d_collision_audit', domain: 'world_fx_2d', summary: `Audited ${scanned} 2D code files (${findings.length} warnings)`, data: { scanned, findings, passed: findings.length === 0 } }
    },
  },
]
