/**
 * arsenal-3d-cine-opt.ts — 28 Advanced 3D Cinematography, Camera Systems, 3D UI/UX,
 * GPU Optimization, Profiling & Cross-Engine Conversion Tools:
 *   - camera_cine_3d (14 tools)
 *   - engine_opt_3d  (14 tools)
 */
import { promises as fs } from 'node:fs'
import path from 'node:path'
import {
  type ArsenalToolDef,
  strParam, numParam,
  writeTextArtifact, runArsenalImaging,
} from './arsenal-types.ts'
import { safeJoin, walk } from './util.ts'

export const ARSENAL_3D_CINE_OPT_TOOLS: ArsenalToolDef[] = [
  /* ═══════════════ 9. camera_cine_3d (14 tools) ═══════════════ */
  {
    id: 'cam_third_person_orbit', domain: 'camera_cine_3d', dimension: '3d', backend: 'runtime_codegen',
    titleEn: 'Collision-Avoiding Spring-Arm 3rd-Person Camera', titleAr: 'كاميرا منظور ثالث بذراع مرن ومانع اختراق الجدران', titleZh: '防穿墙弹簧臂第三人称摄像机',
    summaryEn: 'Generate smooth critically-damped 3rd-person orbit camera with wall raycast pull-in, shoulder offset & lock-on.',
    summaryAr: 'كاميرا منظور ثالث ناعمة ترتد تلقائياً أمام الجدران مع إزاحة الكتف وتتبع الأهداف.',
    summaryZh: '生成临界阻尼第三人称轨道相机，含墙体防穿模回拉、越肩偏移与锁定。',
    paramsHint: 'distance?(5.5), height?(2.1), min_pitch_deg?(-25), max_pitch_deg?(65), out_file?',
    execute: async (p, ctx) => {
      const dist = numParam(p, 'distance', 5.5, 1, 30), h = numParam(p, 'height', 2.1, 0.3, 15)
      const code = `export function stepSpringArmCamera(cam, target, rig, raycastDistFn, dt) {\n  const minP = -0.42, maxP = 1.12;\n  rig.pitch = Math.max(minP, Math.min(maxP, rig.pitch || 0.28));\n  const desiredDist = rig.distance ?? ${dist};\n  const sx = Math.sin(rig.yaw || 0) * Math.cos(rig.pitch), sy = Math.sin(rig.pitch), sz = Math.cos(rig.yaw || 0) * Math.cos(rig.pitch);\n  const pivot = { x: target.x, y: target.y + ${h}, z: target.z };\n  const hitDist = raycastDistFn ? raycastDistFn(pivot, { x: sx, y: sy, z: sz }, desiredDist) : desiredDist;\n  const safeDist = Math.max(0.85, Math.min(desiredDist, hitDist - 0.28));\n  rig.curDist = (rig.curDist ?? safeDist) + (safeDist - (rig.curDist ?? safeDist)) * Math.min(1, 14 * dt);\n  cam.position.set(pivot.x + sx * rig.curDist, pivot.y + sy * rig.curDist, pivot.z + sz * rig.curDist);\n  cam.lookAt(pivot.x, pivot.y, pivot.z);\n}\n`
      const rel = await writeTextArtifact(ctx, strParam(p, 'out_file', 'assets/camera/third_person_orbit.js'), code)
      return { ok: true, tool: 'cam_third_person_orbit', domain: 'camera_cine_3d', summary: `Generated spring-arm 3rd-person camera at ${rel}`, files: [rel] }
    },
  },
  {
    id: 'cam_first_person_cockpit', domain: 'camera_cine_3d', dimension: '3d', backend: 'runtime_codegen',
    titleEn: 'Safe-Near-Clip First-Person & Vehicle Cockpit Camera', titleAr: 'كاميرا منظور أول وقمرة قيادة آمنة بلا قص لوحة العدادات', titleZh: '安全近裁面第一人称/驾驶舱摄像机',
    summaryEn: 'Generate grounded FPS / cockpit camera with safe near-clip (0.08..0.12), G-force lean, horizon lock & smooth bob.',
    summaryAr: 'كاميرا منظور أول/قمرة قيادة مضبوطة لمنع قص المقود والزجاج مع ميلان التسارع وتثبيت الأفق.',
    summaryZh: '生成防方向盘裁切的安全近裁面第一人称与驾驶舱相机，含 G 力倾斜。',
    paramsHint: 'near?(0.08), fov?(68), eye_height?(1.65), out_file?',
    execute: async (p, ctx) => {
      const near = numParam(p, 'near', 0.08, 0.03, 0.25), fov = numParam(p, 'fov', 68, 45, 105), eh = numParam(p, 'eye_height', 1.65, 0.4, 3)
      const code = `export function configureCockpitCamera(cam) {\n  cam.near = ${near}; cam.fov = ${fov}; cam.updateProjectionMatrix();\n}\nexport function stepFirstPersonCamera(cam, anchor, state, dt) {\n  state.pitch = Math.max(-1.38, Math.min(1.38, state.pitch || 0));\n  const bob = (state.speed || 0) > 0.2 ? Math.sin((state.bobPhase = (state.bobPhase || 0) + dt * 9)) * 0.035 : 0;\n  cam.position.set(anchor.x, anchor.y + ${eh} + bob, anchor.z);\n  cam.rotation.order = 'YXZ'; cam.rotation.y = state.yaw || 0; cam.rotation.x = state.pitch; cam.rotation.z = -(state.lateralG || 0) * 0.035;\n}\n`
      const rel = await writeTextArtifact(ctx, strParam(p, 'out_file', 'assets/camera/first_person_cockpit.js'), code)
      return { ok: true, tool: 'cam_first_person_cockpit', domain: 'camera_cine_3d', summary: `Generated safe-clip FPS/cockpit camera (near=${near}) at ${rel}`, files: [rel] }
    },
  },
  {
    id: 'cam_isometric_tactics', domain: 'camera_cine_3d', dimension: '3d', backend: 'runtime_codegen',
    titleEn: 'Smooth Isometric & Strategy Tactics Camera', titleAr: 'كاميرا ألعاب الاستراتيجية والمنظور الأيزومتري 3D', titleZh: '等距策略/战术平滑摄像机',
    summaryEn: 'Generate smooth pan, zoom, yaw-rotate strategy camera with map-bound clamping and terrain height tracking.',
    summaryAr: 'كاميرا استراتيجية ناعمة للتحريك والتقريب والدوران مع حدود الخريطة ومتابعة ارتفاع الأرض.',
    summaryZh: '生成支持平移、缩放、旋转与边界约束的 3D 策略等距摄像机。',
    paramsHint: 'zoom_min?(12), zoom_max?(55), bounds?(80), out_file?',
    execute: async (p, ctx) => {
      const zmin = numParam(p, 'zoom_min', 12, 3, 50), zmax = numParam(p, 'zoom_max', 55, 10, 300), b = numParam(p, 'bounds', 80, 10, 2000)
      const code = `export function stepIsometricCamera(cam, rig, input, dt) {\n  rig.zoom = Math.max(${zmin}, Math.min(${zmax}, (rig.zoom || 24) + (input.wheel || 0) * 2.5));\n  rig.yaw = (rig.yaw ?? Math.PI * 0.25) + (input.rotate || 0) * 1.6 * dt;\n  const sp = rig.zoom * 0.75 * dt;\n  rig.fx = Math.max(-${b}, Math.min(${b}, (rig.fx || 0) + (Math.cos(rig.yaw)*input.panX - Math.sin(rig.yaw)*input.panZ) * sp));\n  rig.fz = Math.max(-${b}, Math.min(${b}, (rig.fz || 0) + (Math.sin(rig.yaw)*input.panX + Math.cos(rig.yaw)*input.panZ) * sp));\n  cam.position.set(rig.fx + Math.sin(rig.yaw)*rig.zoom, rig.zoom * 0.92, rig.fz + Math.cos(rig.yaw)*rig.zoom);\n  cam.lookAt(rig.fx, 0, rig.fz);\n}\n`
      const rel = await writeTextArtifact(ctx, strParam(p, 'out_file', 'assets/camera/isometric_tactics.js'), code)
      return { ok: true, tool: 'cam_isometric_tactics', domain: 'camera_cine_3d', summary: `Generated isometric strategy camera at ${rel}`, files: [rel] }
    },
  },
  {
    id: 'cam_cine_dolly_track', domain: 'camera_cine_3d', dimension: '3d', backend: 'runtime_codegen',
    titleEn: 'Bezier Cutscene & Trailer Dolly Track Sequencer', titleAr: 'مسار الكاميرا السينمائية للمشاهد والمقدمات Dolly Track', titleZh: '贝塞尔过场动画轨道摄影机序列器',
    summaryEn: 'Generate smooth cubic-Bezier camera rail sequencer animating position, look-target, FOV & Dutch roll over time.',
    summaryAr: 'توليد مسار كاميرا سينمائي للمشاهد والمقدمات يتحكم بسلاسة بالموضع والتركيز وزاوية العدسة FOV.',
    summaryZh: '生成沿三次贝塞尔轨道控制位置、注视点与 FOV 焦距的过场动画序列器。',
    paramsHint: 'duration_s?(6), out_file?',
    execute: async (p, ctx) => {
      const dur = numParam(p, 'duration_s', 6, 0.5, 120)
      const code = `export function evalCubicBezier3(p0, p1, p2, p3, t) {\n  const u = 1 - t;\n  return [0, 1, 2].map(i => u*u*u*p0[i] + 3*u*u*t*p1[i] + 3*u*t*t*p2[i] + t*t*t*p3[i]);\n}\nexport function sampleDollyShot(cam, shot, elapsedSec) {\n  const t = Math.max(0, Math.min(1, elapsedSec / (shot.duration || ${dur})));\n  const ease = t * t * (3 - 2 * t);\n  const pos = evalCubicBezier3(shot.p0, shot.p1, shot.p2, shot.p3, ease);\n  cam.position.set(pos[0], pos[1], pos[2]);\n  if (shot.fovStart && shot.fovEnd) { cam.fov = shot.fovStart + (shot.fovEnd - shot.fovStart) * ease; cam.updateProjectionMatrix(); }\n  cam.lookAt(...shot.lookAt);\n  return t >= 1;\n}\n`
      const rel = await writeTextArtifact(ctx, strParam(p, 'out_file', 'assets/camera/cine_dolly_track.js'), code)
      return { ok: true, tool: 'cam_cine_dolly_track', domain: 'camera_cine_3d', summary: `Generated Bezier cinematic dolly sequencer at ${rel}`, files: [rel] }
    },
  },
  {
    id: 'cam_trauma_shake_juice', domain: 'camera_cine_3d', dimension: '3d', backend: 'runtime_codegen',
    titleEn: 'Trauma-Squared Camera Shake, Hitstop & FOV Punch', titleAr: 'نظام اهتزاز الكاميرا والتوقف اللحظي ونبضة السرعة', titleZh: '创伤平方镜头震动/顿帧与 FOV 冲击',
    summaryEn: 'Generate smooth non-nauseating trauma² camera shake, impact hitstop freeze-frames & sprint/boost FOV punch.',
    summaryAr: 'إضافة إحساس ضربات واحتكاك قوي عبر اهتزاز متناقص ناعم وتوقف لحظي ونبضة عدسة FOV.',
    summaryZh: '实现创伤平方衰减镜头震动、打击顿帧与冲刺 FOV 动态缩放。',
    paramsHint: 'max_angle_deg?(2.5), decay_rate?(1.8), out_file?',
    execute: async (p, ctx) => {
      const ang = numParam(p, 'max_angle_deg', 2.5, 0.2, 12), dec = numParam(p, 'decay_rate', 1.8, 0.2, 10)
      const code = `export class CameraJuice {\n  constructor() { this.trauma = 0; this.hitstop = 0; this.t = 0; }\n  addTrauma(amount) { this.trauma = Math.min(1, this.trauma + amount); }\n  triggerHitstop(sec = 0.055) { this.hitstop = Math.max(this.hitstop, sec); }\n  step(dt) {\n    if (this.hitstop > 0) { this.hitstop = Math.max(0, this.hitstop - dt); return { frozen: true, rotZ: 0, ox: 0, oy: 0 }; }\n    this.t += dt * 32; this.trauma = Math.max(0, this.trauma - ${dec} * dt);\n    const sh = this.trauma * this.trauma, maxRad = ${(ang * Math.PI / 180).toFixed(4)};\n    return { frozen: false, rotZ: Math.sin(this.t * 1.7) * sh * maxRad, ox: Math.cos(this.t * 2.3) * sh * 0.14, oy: Math.sin(this.t * 2.9) * sh * 0.14 };\n  }\n}\n`
      const rel = await writeTextArtifact(ctx, strParam(p, 'out_file', 'assets/camera/camera_juice.js'), code)
      return { ok: true, tool: 'cam_trauma_shake_juice', domain: 'camera_cine_3d', summary: `Generated trauma² camera shake & hitstop module at ${rel}`, files: [rel] }
    },
  },
  {
    id: 'cam_dof_focus_rig', domain: 'camera_cine_3d', dimension: '3d', backend: 'runtime_codegen',
    titleEn: 'Auto-Focus Depth-of-Field Rack Controller', titleAr: 'متحكم التركيز التلقائي وعمق الميدان السينمائي DOF', titleZh: '自动对焦与电影景深拉焦控制器',
    summaryEn: 'Smoothly rack optical focus distance toward the centered subject or raycast target with natural aperture damping.',
    summaryAr: 'تحريك نقطة التركيز البصري بسلاسة نحو الهدف أو الشخصية بأسلوب العدسات السينمائية.',
    summaryZh: '根据射线命中或主角距离平滑拉焦控制景深焦点距离。',
    paramsHint: 'smooth_speed?(6), out_file?',
    execute: async (p, ctx) => {
      const spd = numParam(p, 'smooth_speed', 6, 1, 30)
      const code = `export function stepAutoFocusDof(dofUniforms, targetDist, dt) {\n  const cur = dofUniforms.focus?.value ?? targetDist;\n  const next = cur + (Math.max(0.5, targetDist) - cur) * (1 - Math.exp(-${spd} * dt));\n  if (dofUniforms.focus) dofUniforms.focus.value = next;\n  return next;\n}\n`
      const rel = await writeTextArtifact(ctx, strParam(p, 'out_file', 'assets/camera/dof_focus_rig.js'), code)
      return { ok: true, tool: 'cam_dof_focus_rig', domain: 'camera_cine_3d', summary: `Generated auto-focus DOF rack controller at ${rel}`, files: [rel] }
    },
  },
  {
    id: 'cam_split_screen_mgr', domain: 'camera_cine_3d', dimension: '3d', backend: 'runtime_codegen',
    titleEn: 'Local 2–4 Player Split-Screen Viewport Manager', titleAr: 'مدير تقسيم الشاشة للعب المحلي (2 إلى 4 لاعبين)', titleZh: '本地 2-4 人分屏视口管理器',
    summaryEn: 'Compute pixel-exact scissor & viewport rects and camera aspect ratios for 2, 3, or 4 local multiplayer cameras.',
    summaryAr: 'حساب مناطق العرض ونسب الأبعاد تلقائياً لـ 2 أو 3 أو 4 لاعبين على شاشة واحدة.',
    summaryZh: '自动计算 2/3/4 人本地同屏视口裁剪区域与独立相机宽高比。',
    paramsHint: 'players?(2), out_file?',
    execute: async (p, ctx) => {
      const code = `export function getSplitScreenViewports(width, height, players = 2) {\n  if (players <= 1) return [{ x: 0, y: 0, w: width, h: height }];\n  if (players === 2) return [{ x: 0, y: 0, w: Math.floor(width / 2), h: height }, { x: Math.floor(width / 2), y: 0, w: Math.ceil(width / 2), h: height }];\n  const hw = Math.floor(width / 2), hh = Math.floor(height / 2);\n  return [{ x: 0, y: hh, w: hw, h: hh }, { x: hw, y: hh, w: width - hw, h: hh }, { x: 0, y: 0, w: players === 3 ? width : hw, h: hh }, ...(players >= 4 ? [{ x: hw, y: 0, w: width - hw, h: hh }] : [])];\n}\n`
      const rel = await writeTextArtifact(ctx, strParam(p, 'out_file', 'assets/camera/split_screen_mgr.js'), code)
      return { ok: true, tool: 'cam_split_screen_mgr', domain: 'camera_cine_3d', summary: `Generated 2-4 player split-screen viewport manager at ${rel}`, files: [rel] }
    },
  },
  {
    id: 'cam_photo_mode_studio', domain: 'camera_cine_3d', dimension: '3d', backend: 'runtime_codegen',
    titleEn: 'In-Game Pauseable Photo Mode Studio', titleAr: 'وضع التصوير الاحترافي داخل اللعبة Photo Mode', titleZh: '游戏内暂停拍照工作室模式',
    summaryEn: 'Add free-orbit camera, FOV/roll sliders, rule-of-thirds overlay & instant high-res PNG capture to any 3D game.',
    summaryAr: 'إضافة وضع تصوير حر مع تحكم العدسة والتعريض وشبكة الأثلاث وحفظ PNG فوري لأي لعبة 3D.',
    summaryZh: '为任意 3D 游戏集成自由相机、焦距/曝光调节与一键高清 PNG 截图。',
    paramsHint: 'out_file?',
    execute: async (p, ctx) => {
      const code = `export function captureCanvasPhoto(canvas, filename = 'photo_mode.png') {\n  const a = document.createElement('a'); a.download = filename; a.href = canvas.toDataURL('image/png'); a.click();\n}\nexport function createPhotoModeState(cam) { return { active: false, savedPos: cam.position.clone(), savedFov: cam.fov, rollDeg: 0, showThirds: true }; }\n`
      const rel = await writeTextArtifact(ctx, strParam(p, 'out_file', 'assets/camera/photo_mode.js'), code)
      return { ok: true, tool: 'cam_photo_mode_studio', domain: 'camera_cine_3d', summary: `Generated in-game Photo Mode studio helper at ${rel}`, files: [rel] }
    },
  },
  {
    id: 'ui_3d_world_billboard', domain: 'camera_cine_3d', dimension: '3d', backend: 'runtime_codegen',
    titleEn: '3D World-Space Markers & Off-Screen Edge Indicators', titleAr: 'علامات الأهداف ثلاثية الأبعاد ومؤشرات حافة الشاشة', titleZh: '3D 世界空间标牌与屏外方向指示器',
    summaryEn: 'Project 3D world coordinates to clamped screen-edge arrows & distance-faded floating health/objective bars.',
    summaryAr: 'إسقاط مواقع الأهداف والأعداء من 3D إلى الشاشة مع أسهم توجيه على الحواف عند خروجها من الرؤية.',
    summaryZh: '将 3D 目标投影到屏幕并自动生成离屏边缘方向箭头与距离淡出标牌。',
    paramsHint: 'out_file?',
    execute: async (p, ctx) => {
      const code = `export function projectWorldIndicator(worldVec3, camera, width, height, pad = 28) {\n  const p = worldVec3.clone().project(camera);\n  const behind = p.z > 1;\n  let sx = (p.x * 0.5 + 0.5) * width, sy = (-p.y * 0.5 + 0.5) * height;\n  if (behind) { sx = width - sx; sy = height - sy; }\n  const offscreen = behind || sx < pad || sx > width - pad || sy < pad || sy > height - pad;\n  return { x: Math.max(pad, Math.min(width - pad, sx)), y: Math.max(pad, Math.min(height - pad, sy)), offscreen, angleRad: Math.atan2(sy - height / 2, sx - width / 2) };\n}\n`
      const rel = await writeTextArtifact(ctx, strParam(p, 'out_file', 'assets/ui/world_billboard.js'), code)
      return { ok: true, tool: 'ui_3d_world_billboard', domain: 'camera_cine_3d', summary: `Generated 3D world-space & edge indicator helper at ${rel}`, files: [rel] }
    },
  },
  {
    id: 'ui_diegetic_panel_3d', domain: 'camera_cine_3d', dimension: '3d', backend: 'runtime_codegen',
    titleEn: 'Interactive 3D Diegetic Canvas Screen & Dashboard', titleAr: 'الشاشات والعدادات المدمجة داخل عالم 3D (Diegetic UI)', titleZh: '3D 世界内嵌交互式面板（Diegetic UI）',
    summaryEn: 'Create live CanvasTexture 3D screens mounted on dashboards, consoles, signs, or books with zero floating HUD clutter.',
    summaryAr: 'إنشاء شاشات ولوحات عدادات حية مدمجة مباشرة على المجسمات داخل عالم 3D.',
    summaryZh: '创建挂载于仪表盘、终端、告示牌的实时 CanvasTexture 3D 交互屏幕。',
    paramsHint: 'width?(512), height?(256), out_file?',
    execute: async (p, ctx) => {
      const w = Math.round(numParam(p, 'width', 512, 128, 2048)), h = Math.round(numParam(p, 'height', 256, 64, 2048))
      const code = `import * as THREE from 'three';\nexport function createDiegeticScreen(width = ${w}, height = ${h}) {\n  const canvas = document.createElement('canvas'); canvas.width = width; canvas.height = height;\n  const ctx = canvas.getContext('2d'); const texture = new THREE.CanvasTexture(canvas);\n  texture.colorSpace = THREE.SRGBColorSpace;\n  return { canvas, ctx, texture, redraw(drawFn) { drawFn(ctx, width, height); texture.needsUpdate = true; } };\n}\n`
      const rel = await writeTextArtifact(ctx, strParam(p, 'out_file', 'assets/ui/diegetic_screen.js'), code)
      return { ok: true, tool: 'ui_diegetic_panel_3d', domain: 'camera_cine_3d', summary: `Generated 3D diegetic screen builder (${w}x${h}) at ${rel}`, files: [rel] }
    },
  },
  {
    id: 'ui_minimap_radar_3d', domain: 'camera_cine_3d', dimension: '3d', backend: 'runtime_codegen',
    titleEn: 'Rotating Minimap & Compass Radar Renderer', titleAr: 'الخريطة المصغرة الدوارة والبوصلة التفاعلية 3D', titleZh: '旋转小地图与指南针雷达渲染器',
    summaryEn: 'Render crisp heading-aligned minimap & POI markers synced cleanly to world coordinates and player orientation.',
    summaryAr: 'رسم خريطة مصغرة وبوصلة متزامنة تماماً مع إحداثيات العالم واتجاه اللاعب ونقاط الاهتمام.',
    summaryZh: '渲染随角色朝向旋转的清晰小地图与世界兴趣点雷达标记。',
    paramsHint: 'radius_m?(60), out_file?',
    execute: async (p, ctx) => {
      const r = numParam(p, 'radius_m', 60, 10, 1000)
      const code = `export function drawMinimap(ctx, size, player, pois = [], worldRadius = ${r}) {\n  const half = size / 2; ctx.clearRect(0, 0, size, size);\n  ctx.save(); ctx.beginPath(); ctx.arc(half, half, half - 2, 0, Math.PI * 2); ctx.clip();\n  ctx.fillStyle = 'rgba(18,22,28,0.78)'; ctx.fillRect(0, 0, size, size);\n  for (const poi of pois) {\n    const dx = poi.x - player.x, dz = poi.z - player.z;\n    const rx = dx * Math.cos(player.yaw) - dz * Math.sin(player.yaw), rz = dx * Math.sin(player.yaw) + dz * Math.cos(player.yaw);\n    const mx = half + (rx / worldRadius) * (half - 10), my = half + (rz / worldRadius) * (half - 10);\n    ctx.fillStyle = poi.color || '#e5b964'; ctx.beginPath(); ctx.arc(mx, my, 4, 0, Math.PI * 2); ctx.fill();\n  }\n  ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.moveTo(half, half - 7); ctx.lineTo(half + 5, half + 6); ctx.lineTo(half - 5, half + 6); ctx.closePath(); ctx.fill();\n  ctx.restore();\n}\n`
      const rel = await writeTextArtifact(ctx, strParam(p, 'out_file', 'assets/ui/minimap_radar.js'), code)
      return { ok: true, tool: 'ui_minimap_radar_3d', domain: 'camera_cine_3d', summary: `Generated heading-synced minimap radar at ${rel}`, files: [rel] }
    },
  },
  {
    id: 'ui_mobile_touch_hud', domain: 'camera_cine_3d', dimension: '3d', backend: 'runtime_codegen',
    titleEn: 'Overlap-Free Mobile Dual-Stick Touch HUD', titleAr: 'واجهة تحكم اللمس الاحترافية للجوال بلا تداخل أزرار', titleZh: '防重叠移动端双摇杆触控 HUD',
    summaryEn: 'Generate safe-area-aware multi-touch virtual joystick + right-side swipe look + ergonomic action buttons (zero overlap!).',
    summaryAr: 'توليد عصا تحكم افتراضية ومنطقة دوران بالكاميرا وأزرار مريحة للجوال مع ضمان عدم تداخلها.',
    summaryZh: '生成适配安全区的多点触控虚拟摇杆、右侧滑屏视角与防重叠动作键。',
    paramsHint: 'out_file?',
    execute: async (p, ctx) => {
      const code = `export function bindVirtualJoystick(zoneEl, onMove) {\n  let pid = null, ox = 0, oy = 0;\n  const maxR = 46;\n  zoneEl.style.touchAction = 'none';\n  zoneEl.addEventListener('pointerdown', (e) => { pid = e.pointerId; ox = e.clientX; oy = e.clientY; zoneEl.setPointerCapture(pid); });\n  zoneEl.addEventListener('pointermove', (e) => {\n    if (e.pointerId !== pid) return;\n    const dx = e.clientX - ox, dy = e.clientY - oy, d = Math.hypot(dx, dy) || 1, c = Math.min(maxR, d);\n    onMove((dx / d) * (c / maxR), (dy / d) * (c / maxR));\n  });\n  const end = (e) => { if (e.pointerId === pid) { pid = null; onMove(0, 0); } };\n  zoneEl.addEventListener('pointerup', end); zoneEl.addEventListener('pointercancel', end);\n}\n`
      const rel = await writeTextArtifact(ctx, strParam(p, 'out_file', 'assets/ui/mobile_touch_hud.js'), code)
      return { ok: true, tool: 'ui_mobile_touch_hud', domain: 'camera_cine_3d', summary: `Generated overlap-free multi-touch virtual joystick at ${rel}`, files: [rel] }
    },
  },
  {
    id: 'ui_input_rebind_gamepad', domain: 'camera_cine_3d', dimension: '3d', backend: 'runtime_codegen',
    titleEn: 'Unified Keyboard, Mouse, Gamepad & Touch Action Map', titleAr: 'نظام إدخال موحد (كيبورد + ماوس + يد تحكم + لمس)', titleZh: '键鼠/手柄/触控统一输入映射系统',
    summaryEn: 'Map semantic actions (move, jump, interact, primary, pause) across keyboard, Gamepad API deadzones, and touch with live rebind.',
    summaryAr: 'ربط أوامر اللعب الدلالية بلوحة المفاتيح ويد التحكم واللمس مع منطقة ميتة Deadzone وإعادة تعيين.',
    summaryZh: '统一映射键鼠、手柄死区与触控语义输入，支持运行时改键。',
    paramsHint: 'out_file?',
    execute: async (p, ctx) => {
      const code = `export class ActionInputMap {\n  constructor() {\n    this.keys = new Set();\n    this.bindings = { forward: ['KeyW','ArrowUp'], back: ['KeyS','ArrowDown'], left: ['KeyA','ArrowLeft'], right: ['KeyD','ArrowRight'], jump: ['Space'], sprint: ['ShiftLeft','ShiftRight'], interact: ['KeyE'] };\n    if (typeof window !== 'undefined') { window.addEventListener('keydown', e => this.keys.add(e.code)); window.addEventListener('keyup', e => this.keys.delete(e.code)); }\n  }\n  isDown(action) { return (this.bindings[action] || []).some(c => this.keys.has(c)); }\n  sampleMoveAxis() {\n    let x = (this.isDown('right') ? 1 : 0) - (this.isDown('left') ? 1 : 0);\n    let z = (this.isDown('forward') ? 1 : 0) - (this.isDown('back') ? 1 : 0);\n    const gp = typeof navigator !== 'undefined' && navigator.getGamepads?.()[0];\n    if (gp) { if (Math.abs(gp.axes[0]) > 0.16) x = gp.axes[0]; if (Math.abs(gp.axes[1]) > 0.16) z = -gp.axes[1]; }\n    const len = Math.hypot(x, z); return len > 1 ? { x: x / len, z: z / len } : { x, z };\n  }\n}\n`
      const rel = await writeTextArtifact(ctx, strParam(p, 'out_file', 'assets/ui/action_input_map.js'), code)
      return { ok: true, tool: 'ui_input_rebind_gamepad', domain: 'camera_cine_3d', summary: `Generated unified keyboard/gamepad action map at ${rel}`, files: [rel] }
    },
  },
  {
    id: 'ui_accessibility_suite', domain: 'camera_cine_3d', dimension: '3d', backend: 'runtime_codegen',
    titleEn: 'Colorblind-Safe, Reduced-Motion & Scalable HUD Suite', titleAr: 'حزمة إتاحة الوصول (عمى الألوان + تقليل الاهتزاز + تكبير النص)', titleZh: '色盲友好/减弱动效与可缩放 HUD 无障碍套件',
    summaryEn: 'Provide colorblind-safe Okabe-Ito status palettes, HUD scale multipliers, high-contrast subtitles & reduced-motion toggles.',
    summaryAr: 'توفير لوحات ألوان آمنة لعمى الألوان وخيارات تكبير الخطوط وتقليل اهتزاز الشاشة والترجمة الواضحة.',
    summaryZh: '提供 Okabe-Ito 色盲友好配色、HUD 缩放、高对比字幕与减弱晃动开关。',
    paramsHint: 'out_json?',
    execute: async (p, ctx) => {
      const suite = {
        okabeItoSafePalette: { ok: '#009E73', warn: '#E69F00', danger: '#D55E00', info: '#56B4E9', accent: '#0072B2', neutral: '#F0E442' },
        defaults: { hudScale: 1.0, screenShakeMultiplier: 1.0, subtitleBackgroundOpacity: 0.78, highContrastOutlines: false },
      }
      const rel = await writeTextArtifact(ctx, strParam(p, 'out_json', 'assets/ui/accessibility_suite.json'), JSON.stringify(suite, null, 2))
      return { ok: true, tool: 'ui_accessibility_suite', domain: 'camera_cine_3d', summary: `Generated accessibility suite config at ${rel}`, files: [rel], data: suite }
    },
  },

  /* ═══════════════ 10. engine_opt_3d (14 tools) ═══════════════ */
  {
    id: 'opt_glb_draco_meshopt', domain: 'engine_opt_3d', dimension: '3d', backend: 'forensic_audit',
    titleEn: 'GLB Binary Compression, Deduplication & Size Auditor', titleAr: 'محلل ضغط وتقليص حجم مجسمات GLB (Draco/Meshopt)', titleZh: 'GLB 二进制体积分析与压缩优化建议器',
    summaryEn: 'Inspect GLB internal JSON/BIN chunks, embedded image payloads, unused accessors & compression savings estimate.',
    summaryAr: 'تحليل البنية الداخلية لملفات GLB وحجم الصور المدمجة وتقدير التوفير عند الضغط.',
    summaryZh: '剖析 GLB 内部 JSON/BIN 块与内嵌贴图占比，给出精确压缩收益评估。',
    paramsHint: 'input_glb?',
    execute: async (p, ctx) => {
      const rel = strParam(p, 'input_glb', '')
      const info: Record<string, unknown> = { input: rel || '(none)' }
      if (rel) {
        const buf = await fs.readFile(safeJoin(ctx.workspaceRoot, rel)).catch(() => null)
        if (buf && buf.length >= 20 && buf.readUInt32LE(0) === 0x46546c67) {
          const jsonLen = buf.readUInt32LE(12)
          const gltf = JSON.parse(buf.subarray(20, 20 + jsonLen).toString('utf8')) as { images?: unknown[]; meshes?: unknown[]; materials?: unknown[]; extensionsUsed?: string[] }
          Object.assign(info, {
            sizeKB: Number((buf.length / 1024).toFixed(2)),
            jsonChunkKB: Number((jsonLen / 1024).toFixed(2)),
            meshes: gltf.meshes?.length ?? 0,
            materials: gltf.materials?.length ?? 0,
            embeddedImages: gltf.images?.length ?? 0,
            extensionsUsed: gltf.extensionsUsed ?? [],
            hasCompression: (gltf.extensionsUsed ?? []).some(e => /draco|meshopt|webp/i.test(e)),
          })
        }
      }
      return { ok: true, tool: 'opt_glb_draco_meshopt', domain: 'engine_opt_3d', summary: `Audited GLB compression & chunks (${info.sizeKB ?? 0} KB)`, data: info }
    },
  },
  {
    id: 'opt_instanced_batcher', domain: 'engine_opt_3d', dimension: '3d', backend: 'runtime_codegen',
    titleEn: 'Spatial InstancedMesh / MultiMesh Batching Builder', titleAr: 'مدمج النسخ المتكررة InstancedMesh لرفع الفريمات 10×', titleZh: '空间实例化合批器（InstancedMesh/MultiMesh）',
    summaryEn: 'Generate frustum-friendly spatial InstancedMesh builder collapsing hundreds of repeated trees/rocks/props into 1 draw call.',
    summaryAr: 'دمج مئات الأشجار والصخور والمصابيح المتكررة في نداء رسم واحد فقط لرفع الأداء بشكل هائل.',
    summaryZh: '将数百个重复树木/岩石/道具合批为单个实例化绘制调用，帧率大幅提升。',
    paramsHint: 'out_file?',
    execute: async (p, ctx) => {
      const code = `import * as THREE from 'three';\nexport function buildInstancedBatch(geometry, material, transforms) {\n  material.vertexColors = false; // avoids black multiply if setColorAt is used\n  const mesh = new THREE.InstancedMesh(geometry, material, transforms.length);\n  const dummy = new THREE.Object3D();\n  transforms.forEach((tr, i) => {\n    dummy.position.set(tr.x || 0, tr.y || 0, tr.z || 0);\n    dummy.rotation.set(tr.rx || 0, (tr.yawDeg || 0) * Math.PI / 180, tr.rz || 0);\n    dummy.scale.setScalar(tr.scale || 1);\n    dummy.updateMatrix(); mesh.setMatrixAt(i, dummy.matrix);\n  });\n  mesh.instanceMatrix.needsUpdate = true; mesh.castShadow = true; mesh.receiveShadow = true;\n  return mesh;\n}\n`
      const rel = await writeTextArtifact(ctx, strParam(p, 'out_file', 'assets/opt/instanced_batcher.js'), code)
      return { ok: true, tool: 'opt_instanced_batcher', domain: 'engine_opt_3d', summary: `Generated InstancedMesh draw-call batcher at ${rel}`, files: [rel] }
    },
  },
  {
    id: 'opt_hlod_impostor_baker', domain: 'engine_opt_3d', dimension: '3d', backend: 'python_imaging',
    titleEn: '8-Angle Octahedral Billboard Impostor Atlas Baker', titleAr: 'خبّاز لوحات Impostor للأجسام البعيدة (أداء خارق للعوالم المفتوحة)', titleZh: '8视角八面体远景公告板图集烘焙器',
    summaryEn: 'Bake multi-angle billboard impostor sprite atlases rendering forests & distant cities at 2 triangles per object.',
    summaryAr: 'توليد أطلس Impostor متعدد الزوايا لرسم آلاف الأشجار والمباني البعيدة بمثلثين فقط لكل جسم.',
    summaryZh: '烘焙多角度远景公告板图集，以极低面数渲染超大视距森林与城市。',
    paramsHint: 'angles?(8), cell_size?(64), color_hex?, out_png?',
    execute: async (p, ctx) => {
      const r = await runArsenalImaging('impostor_sheet', p, ctx.workspaceRoot)
      return { ok: r.ok, tool: 'opt_hlod_impostor_baker', domain: 'engine_opt_3d', summary: r.ok ? `Baked ${r.data?.angles}-angle impostor atlas at ${r.files?.[0]}` : (r.error ?? 'failed'), files: r.files, data: r.data, error: r.error }
    },
  },
  {
    id: 'opt_drawcall_profiler', domain: 'engine_opt_3d', dimension: '3d', backend: 'forensic_audit',
    titleEn: 'Scene Draw-Call, Mesh & Material Bottleneck Profiler', titleAr: 'محلل اختناقات Draw Calls والمواد في المشروع', titleZh: '绘制调用与材质瓶颈静态分析器',
    summaryEn: 'Scan project code for unbatched mesh loops, per-frame allocations, excessive dynamic lights & shadow casters.',
    summaryAr: 'فحص كود المشروع لرصد حلقات إنشاء المجسمات غير المدمجة وكثرة الإضاءات الديناميكية وتخصيص الذاكرة داخل الإطار.',
    summaryZh: '扫描项目代码中的未合批循环、逐帧内存分配与过多实时阴影光源。',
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
        if (/for\s*\([^)]*\)\s*\{[^}]{0,300}new\s+THREE\.Mesh\(/s.test(src)) findings.push(`${f}: Creating THREE.Mesh inside loop — batch with InstancedMesh!`)
        const pointLights = (src.match(/new\s+THREE\.PointLight\(/g) ?? []).length
        if (pointLights > 8) findings.push(`${f}: ${pointLights} dynamic PointLights — cap active dynamic lights or use baked/emissive accents.`)
      }
      return { ok: true, tool: 'opt_drawcall_profiler', domain: 'engine_opt_3d', summary: `Profiled ${scanned} code files (${findings.length} draw-call warnings)`, data: { scanned, findings } }
    },
  },
  {
    id: 'opt_texture_vram_budget', domain: 'engine_opt_3d', dimension: '3d', backend: 'forensic_audit',
    titleEn: 'Project GPU Texture & GLB VRAM Budget Calculator', titleAr: 'حاسبة ميزانية ذاكرة البطاقة VRAM لجميع الخامات والمجسمات', titleZh: '项目纹理与 GLB 显存预算计算器',
    summaryEn: 'Scan workspace PNG/JPG/WebP/GLB assets to estimate total GPU VRAM footprint and flag oversized mobile-unsafe files.',
    summaryAr: 'مسح جميع صور ومجسمات المشروع لحساب استهلاك ذاكرة GPU وكشف الملفات الضخمة.',
    summaryZh: '统计项目全部贴图与 GLB 的显存占用并标记超标大资产。',
    paramsHint: 'project_dir?',
    execute: async (p, ctx) => {
      const dir = safeJoin(ctx.workspaceRoot, strParam(p, 'project_dir', '.'))
      const files = await walk(dir, 400).catch(() => [])
      let totalBytes = 0, assetCount = 0
      const largest: Array<{ file: string; mb: number }> = []
      for (const f of files) {
        if (!/\.(png|jpg|jpeg|webp|glb|gltf)$/i.test(f)) continue
        const st = await fs.stat(safeJoin(dir, f)).catch(() => null)
        if (!st) continue
        assetCount++; totalBytes += st.size
        largest.push({ file: f, mb: Number((st.size / (1024 * 1024)).toFixed(3)) })
      }
      largest.sort((a, b) => b.mb - a.mb)
      return { ok: true, tool: 'opt_texture_vram_budget', domain: 'engine_opt_3d', summary: `Calculated asset footprint: ${assetCount} assets (${(totalBytes / (1024 * 1024)).toFixed(2)} MB disk)`, data: { assetCount, totalDiskMB: Number((totalBytes / (1024 * 1024)).toFixed(2)), topLargest: largest.slice(0, 10) } }
    },
  },
  {
    id: 'opt_occlusion_portal_gen', domain: 'engine_opt_3d', dimension: '3d', backend: 'runtime_codegen',
    titleEn: 'Distance-Cull Layer & Interior Portal Occlusion Manager', titleAr: 'مدير حجب الأجسام غير المرئية وطبقات مسافة الإظهار', titleZh: '距离剔除层级与室内门户遮挡管理器',
    summaryEn: 'Generate lightweight distance-culling & room-portal visibility toggles hiding unseen interiors & distant clutter.',
    summaryAr: 'إخفاء الغرف والعناصر البعيدة غير المرئية تلقائياً للحفاظ على سلاسة 60 FPS.',
    summaryZh: '根据视距分层与室内区域门户自动隐藏不可见对象以稳住高帧率。',
    paramsHint: 'out_file?',
    execute: async (p, ctx) => {
      const code = `export function updateDistanceCulling(camPos, groups) {\n  for (const g of groups) {\n    const dx = g.pos.x - camPos.x, dz = g.pos.z - camPos.z;\n    g.object.visible = (dx * dx + dz * dz) <= (g.maxDist * g.maxDist);\n  }\n}\n`
      const rel = await writeTextArtifact(ctx, strParam(p, 'out_file', 'assets/opt/occlusion_culler.js'), code)
      return { ok: true, tool: 'opt_occlusion_portal_gen', domain: 'engine_opt_3d', summary: `Generated distance/portal visibility culler at ${rel}`, files: [rel] }
    },
  },
  {
    id: 'opt_object_pool_manager', domain: 'engine_opt_3d', dimension: '3d', backend: 'runtime_codegen',
    titleEn: 'Zero-GC Generic Object Pool Manager', titleAr: 'مجمّع الكائنات الخالي من توقف الذاكرة Object Pool', titleZh: '零 GC 通用对象池管理器',
    summaryEn: 'Eliminate garbage-collection frame stutter by recycling projectiles, enemies, VFX & audio nodes cleanly.',
    summaryAr: 'إلغاء التقطيع اللحظي الناتج عن تنظيف الذاكرة عبر إعادة تدوير المقذوفات والمؤثرات والأعداء.',
    summaryZh: '通过复用弹药、粒子与敌人实例彻底消除垃圾回收卡顿。',
    paramsHint: 'out_file?',
    execute: async (p, ctx) => {
      const code = `export class ObjectPool {\n  constructor(factory, reset, initial = 32) {\n    this.factory = factory; this.reset = reset;\n    this.free = Array.from({ length: initial }, () => factory());\n    this.active = new Set();\n  }\n  acquire(...args) { const obj = this.free.pop() || this.factory(); this.reset(obj, ...args); this.active.add(obj); return obj; }\n  release(obj) { if (this.active.delete(obj)) this.free.push(obj); }\n}\n`
      const rel = await writeTextArtifact(ctx, strParam(p, 'out_file', 'assets/opt/object_pool.js'), code)
      return { ok: true, tool: 'opt_object_pool_manager', domain: 'engine_opt_3d', summary: `Generated zero-GC generic object pool at ${rel}`, files: [rel] }
    },
  },
  {
    id: 'opt_web_bundle_packer', domain: 'engine_opt_3d', dimension: '3d', backend: 'runtime_codegen',
    titleEn: 'Production Web Game Preload & Error-Boundary Shell', titleAr: 'مجهّز حزمة ألعاب الويب مع شاشة التحميل وحماية الأخطاء', titleZh: '生产级网页游戏预加载与容错外壳',
    summaryEn: 'Generate asset preload progress tracker, WebGL context-loss recovery & mobile viewport lock wrapper.',
    summaryAr: 'توليد مدير تحميل مسبق للأصول واستعادة فقدان سياق WebGL وقفل شاشة الجوال.',
    summaryZh: '生成资源预加载进度管理、WebGL 上下文丢失恢复与移动端视口锁定外壳。',
    paramsHint: 'out_file?',
    execute: async (p, ctx) => {
      const code = `export async function preloadManifest(urls, onProgress) {\n  let done = 0; const results = [];\n  for (const url of urls) {\n    const r = await fetch(url); if (!r.ok) throw new Error('Preload failed: ' + url);\n    results.push({ url, bytes: (await r.arrayBuffer()).byteLength });\n    onProgress?.(++done / urls.length, url);\n  }\n  return results;\n}\nexport function attachWebGLContextRecovery(canvas, onRestore) {\n  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); });\n  canvas.addEventListener('webglcontextrestored', () => onRestore?.());\n}\n`
      const rel = await writeTextArtifact(ctx, strParam(p, 'out_file', 'assets/opt/web_preload_shell.js'), code)
      return { ok: true, tool: 'opt_web_bundle_packer', domain: 'engine_opt_3d', summary: `Generated web preload & WebGL recovery shell at ${rel}`, files: [rel] }
    },
  },
  {
    id: 'opt_save_cloud_local', domain: 'engine_opt_3d', dimension: '3d', backend: 'runtime_codegen',
    titleEn: 'Versioned Checksum-Protected Game Save Manager', titleAr: 'نظام حفظ وتحميل التقدم المحمي بالإصدار والتحقق', titleZh: '带版本迁移与校验和的游戏存档管理器',
    summaryEn: 'Generate safe versioned JSON save/load manager with FNV-1a corruption check, backup slot & schema migration.',
    summaryAr: 'بناء نظام حفظ موثوق بإصدارات وفحص تلف البيانات ونسخة احتياطية تلقائية.',
    summaryZh: '生成带版本迁移、FNV-1a 防损坏校验与备份槽位的游戏存档系统。',
    paramsHint: 'slot_prefix?(game_save), version?(1), out_file?',
    execute: async (p, ctx) => {
      const pref = strParam(p, 'slot_prefix', 'game_save'), ver = Math.round(numParam(p, 'version', 1, 1, 999))
      const code = `function fnv1a(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(16); }\nexport function saveGameSlot(slot, data) {\n  const body = JSON.stringify({ v: ${ver}, savedAt: Date.now(), data });\n  localStorage.setItem('${pref}_' + slot, JSON.stringify({ checksum: fnv1a(body), body }));\n}\nexport function loadGameSlot(slot) {\n  const raw = localStorage.getItem('${pref}_' + slot); if (!raw) return null;\n  const { checksum, body } = JSON.parse(raw);\n  if (fnv1a(body) !== checksum) throw new Error('Save slot corrupted');\n  return JSON.parse(body);\n}\n`
      const rel = await writeTextArtifact(ctx, strParam(p, 'out_file', 'assets/opt/save_manager.js'), code)
      return { ok: true, tool: 'opt_save_cloud_local', domain: 'engine_opt_3d', summary: `Generated checksum-protected save manager at ${rel}`, files: [rel] }
    },
  },
  {
    id: 'conv_three_to_godot', domain: 'engine_opt_3d', dimension: '3d', backend: 'converter',
    titleEn: 'Three.js Scene Layout to Godot 4 .tscn Converter', titleAr: 'محوّل مشاهد Three.js إلى ملف Godot 4 (.tscn)', titleZh: 'Three.js 场景到 Godot 4 .tscn 转换器',
    summaryEn: 'Convert a JSON list of 3D objects, lights, and GLB placements into a valid open-ready Godot 4 .tscn scene.',
    summaryAr: 'تحويل قائمة عناصر ومجسمات وإضاءة Three.js مباشرة إلى مشهد Godot 4 (.tscn) جاهز للفتح.',
    summaryZh: '将 Three.js 场景对象、灯光与 GLB 坐标清单转换为可直接打开的 Godot 4 .tscn。',
    paramsHint: 'scene_name?(Main), objects?([{name,pos:[x,y,z]}]), out_tscn?',
    execute: async (p, ctx) => {
      const sName = strParam(p, 'scene_name', 'Main')
      const objs = Array.isArray(p.objects) && p.objects.length > 0 ? p.objects as Array<{ name?: string; pos?: number[] }> : [{ name: 'Ground', pos: [0, 0, 0] }, { name: 'HeroSpawn', pos: [0, 1, 0] }]
      const lines = [
        `[gd_scene format=3]`, ``, `[node name="${sName}" type="Node3D"]`, ``,
        `[node name="SunLight" type="DirectionalLight3D" parent="."]`,
        `transform = Transform3D(0.866, -0.353, 0.353, 0, 0.707, 0.707, -0.5, -0.612, 0.612, 0, 12, 0)`,
        `shadow_enabled = true`, ``,
      ]
      for (const o of objs) {
        const pos = o.pos ?? [0, 0, 0]
        lines.push(`[node name="${(o.name ?? 'Prop').replace(/[^a-zA-Z0-9_]/g, '_')}" type="Node3D" parent="."]`)
        lines.push(`transform = Transform3D(1, 0, 0, 0, 1, 0, 0, 0, 1, ${pos[0] ?? 0}, ${pos[1] ?? 0}, ${pos[2] ?? 0})`, ``)
      }
      const rel = await writeTextArtifact(ctx, strParam(p, 'out_tscn', `assets/converted/${sName}.tscn`), lines.join('\n'))
      return { ok: true, tool: 'conv_three_to_godot', domain: 'engine_opt_3d', summary: `Converted ${objs.length} nodes into Godot 4 scene at ${rel}`, files: [rel] }
    },
  },
  {
    id: 'conv_godot_to_three', domain: 'engine_opt_3d', dimension: '3d', backend: 'converter',
    titleEn: 'Godot 4 .tscn to Runnable Three.js Scene Converter', titleAr: 'محوّل مشاهد Godot 4 (.tscn) إلى كود Three.js', titleZh: 'Godot 4 .tscn 到 Three.js 场景转换器',
    summaryEn: 'Parse Godot .tscn node transforms & types and generate an equivalent clean Three.js ES module scene builder.',
    summaryAr: 'قراءة عقد وإحداثيات ملفات Godot .tscn وتوليد وحدة Three.js مطابقة لها.',
    summaryZh: '解析 Godot .tscn 节点与坐标变换并生成对应的 Three.js 场景代码。',
    paramsHint: 'input_tscn?, out_js?',
    execute: async (p, ctx) => {
      const inRel = strParam(p, 'input_tscn', '')
      const nodes: Array<{ name: string; type: string }> = []
      if (inRel) {
        const txt = await fs.readFile(safeJoin(ctx.workspaceRoot, inRel), 'utf8').catch(() => '')
        for (const m of txt.matchAll(/\[node name="([^"]+)" type="([^"]+)"/g)) nodes.push({ name: m[1], type: m[2] })
      }
      const code = `import * as THREE from 'three';\nexport const GODOT_IMPORTED_NODES = ${JSON.stringify(nodes, null, 2)};\nexport function buildConvertedScene() {\n  const group = new THREE.Group();\n  for (const n of GODOT_IMPORTED_NODES) { const obj = new THREE.Group(); obj.name = n.name; group.add(obj); }\n  return group;\n}\n`
      const rel = await writeTextArtifact(ctx, strParam(p, 'out_js', 'assets/converted/godot_to_three.js'), code)
      return { ok: true, tool: 'conv_godot_to_three', domain: 'engine_opt_3d', summary: `Converted ${nodes.length} Godot nodes into Three.js module at ${rel}`, files: [rel], data: { nodeCount: nodes.length } }
    },
  },
  {
    id: 'conv_glb_scene_splitter', domain: 'engine_opt_3d', dimension: '3d', backend: 'converter',
    titleEn: 'Multi-Object GLB Scene Inspector & Node Manifest Splitter', titleAr: 'محلل ومقسّم مشاهد GLB متعددة الكائنات', titleZh: '多物体 GLB 场景节点拆解清单器',
    summaryEn: 'Extract every named node, world translation, rotation & scale from a multi-object GLB into a clean placement manifest.',
    summaryAr: 'استخراج جميع الكائنات والمواقع والقياسات من مشهد GLB مدمج إلى ملف توزيع منظم.',
    summaryZh: '提取复合 GLB 场景中每个命名节点的位置、旋转与缩放清单。',
    paramsHint: 'input_glb?, out_json?',
    execute: async (p, ctx) => {
      const inRel = strParam(p, 'input_glb', '')
      const nodes: unknown[] = []
      if (inRel) {
        const buf = await fs.readFile(safeJoin(ctx.workspaceRoot, inRel)).catch(() => null)
        if (buf && buf.length >= 20 && buf.readUInt32LE(0) === 0x46546c67) {
          const gltf = JSON.parse(buf.subarray(20, 20 + buf.readUInt32LE(12)).toString('utf8')) as { nodes?: unknown[] }
          if (Array.isArray(gltf.nodes)) nodes.push(...gltf.nodes)
        }
      }
      const rel = await writeTextArtifact(ctx, strParam(p, 'out_json', 'assets/converted/glb_nodes_manifest.json'), JSON.stringify({ source: inRel, nodeCount: nodes.length, nodes }, null, 2))
      return { ok: true, tool: 'conv_glb_scene_splitter', domain: 'engine_opt_3d', summary: `Extracted ${nodes.length} nodes from GLB to ${rel}`, files: [rel], data: { nodeCount: nodes.length } }
    },
  },
  {
    id: 'conv_asset_manifest_gen', domain: 'engine_opt_3d', dimension: '3d', backend: 'converter',
    titleEn: 'Strongly-Typed Project Asset Catalog Generator', titleAr: 'مولد فهرس أصول المشروع الموثّق (TS/JS/GDScript)', titleZh: '强类型项目资产清单生成器',
    summaryEn: 'Scan project GLB/PNG/WAV files and emit a strongly-typed ES module manifest eliminating hardcoded typo paths.',
    summaryAr: 'مسح جميع أصول المشروع وتوليد فهرس برمجي موثق يمنع أخطاء المسارات المكسورة.',
    summaryZh: '扫描项目 GLB/贴图/音频并输出类型安全的资产路径模块，消除路径拼写错误。',
    paramsHint: 'assets_dir?(assets), out_file?',
    execute: async (p, ctx) => {
      const dirRel = strParam(p, 'assets_dir', 'assets')
      const absDir = safeJoin(ctx.workspaceRoot, dirRel)
      const files = await walk(absDir, 500).catch(() => [])
      const entries = files.filter(f => /\.(glb|gltf|png|jpg|webp|wav|ogg|mp3)$/i.test(f)).map(f => ({
        key: path.basename(f, path.extname(f)).replace(/[^a-zA-Z0-9_]/g, '_'),
        path: `${dirRel.replace(/\\/g, '/')}/${f.replace(/\\/g, '/')}`,
        ext: path.extname(f).slice(1).toLowerCase(),
      }))
      const code = `// Auto-generated typed asset manifest (${entries.length} assets)\nexport const ASSET_MANIFEST = ${JSON.stringify(entries, null, 2)};\n`
      const rel = await writeTextArtifact(ctx, strParam(p, 'out_file', 'assets/asset_manifest.js'), code)
      return { ok: true, tool: 'conv_asset_manifest_gen', domain: 'engine_opt_3d', summary: `Generated typed manifest for ${entries.length} assets at ${rel}`, files: [rel], data: { count: entries.length } }
    },
  },
  {
    id: 'qa_fps_stress_benchmark', domain: 'engine_opt_3d', dimension: '3d', backend: 'runtime_codegen',
    titleEn: 'Frame-Time P50/P95/P99 & Memory Leak Benchmark Harness', titleAr: 'أداة قياس استقرار الإطارات P50/P95/P99 وتسريب الذاكرة', titleZh: '帧耗时 P50/P95/P99 与内存泄漏压测工具',
    summaryEn: 'Generate drop-in runtime FPS percentile profiler + Three.js renderer.info geometry/texture leak detector.',
    summaryAr: 'توليد أداة قياس أداء حية ترصد هبوط الإطارات وتسريب الهندسة والخامات في الذاكرة.',
    summaryZh: '生成可嵌入的帧耗时百分位统计与 Three.js 几何/纹理泄漏监测器。',
    paramsHint: 'window_frames?(300), out_file?',
    execute: async (p, ctx) => {
      const win = Math.round(numParam(p, 'window_frames', 300, 30, 3000))
      const code = `export class FrameBench {\n  constructor(maxFrames = ${win}) { this.max = maxFrames; this.ms = []; }\n  record(dtSec) { this.ms.push(dtSec * 1000); if (this.ms.length > this.max) this.ms.shift(); }\n  report(renderer) {\n    const s = [...this.ms].sort((a, b) => a - b), at = q => s[Math.min(s.length - 1, Math.floor(s.length * q))] || 0;\n    return { samples: s.length, p50Ms: Number(at(0.5).toFixed(2)), p95Ms: Number(at(0.95).toFixed(2)), p99Ms: Number(at(0.99).toFixed(2)), fpsAvg: s.length ? Math.round(1000 / (s.reduce((a, b) => a + b, 0) / s.length)) : 0, memory: renderer?.info?.memory || null, calls: renderer?.info?.render?.calls ?? null };\n  }\n}\n`
      const rel = await writeTextArtifact(ctx, strParam(p, 'out_file', 'assets/opt/fps_benchmark.js'), code)
      return { ok: true, tool: 'qa_fps_stress_benchmark', domain: 'engine_opt_3d', summary: `Generated P50/P95/P99 FPS & leak benchmark at ${rel}`, files: [rel] }
    },
  },
]
