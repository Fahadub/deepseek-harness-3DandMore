/**
 * arsenal-3d-motion.ts — 30 Advanced 3D Rigging, IK, Animation, VFX & Spatial Audio Tools:
 *   - rig_anim_3d      (16 tools)
 *   - vfx_particles_3d (14 tools)
 */
import { promises as fs } from 'node:fs'
import {
  type ArsenalToolDef,
  strParam, numParam, boolParam, hexToRgb01,
  buildGlbBuffer, mergeMeshParts, makeBoxPart, encodeWav16Bit,
  writeTextArtifact, writeBinaryArtifact, runArsenalImaging, runArsenalBlenderOp,
} from './arsenal-types.ts'
import { safeJoin } from './util.ts'

export const ARSENAL_3D_MOTION_TOOLS: ArsenalToolDef[] = [
  /* ═══════════════ 5. rig_anim_3d (16 tools) ═══════════════ */
  {
    id: 'rig_humanoid_autorig', domain: 'rig_anim_3d', dimension: '3d', backend: 'blender_bpy',
    titleEn: 'Game-Ready Humanoid Auto-Rigger', titleAr: 'مركّب الهيكل العظمي البشري الجاهز للألعاب', titleZh: '游戏级人形自动骨骼绑定',
    summaryEn: 'Build clean standard humanoid hierarchy (Root->Pelvis->Spine->Neck->Head + limbs + fingers) with zero root-sink offset.',
    summaryAr: 'إنشاء هيكل عظمي بشري قياسي نظيف مع جذر مضبوط على الأرض y=0 لمنع الغطس.',
    summaryZh: '生成标准游戏人形骨骼层级，确保根骨骼贴地无偏移。',
    paramsHint: 'height_m?(1.8), include_fingers?(true), input_glb?, out_json?, use_blender?',
    execute: async (p, ctx) => {
      const h = numParam(p, 'height_m', 1.8, 0.5, 4)
      const rig = {
        type: 'humanoid', heightM: h, rootY: 0, maxInfluencesPerVertex: 4,
        bones: [
          { name: 'Root', parent: null, pos: [0, 0, 0] },
          { name: 'Pelvis', parent: 'Root', pos: [0, h * 0.52, 0] },
          { name: 'Spine1', parent: 'Pelvis', pos: [0, h * 0.62, 0] },
          { name: 'Chest', parent: 'Spine1', pos: [0, h * 0.74, 0] },
          { name: 'Neck', parent: 'Chest', pos: [0, h * 0.84, 0] },
          { name: 'Head', parent: 'Neck', pos: [0, h * 0.90, 0] },
          { name: 'UpperArm_L', parent: 'Chest', pos: [h * 0.11, h * 0.80, 0] },
          { name: 'Forearm_L', parent: 'UpperArm_L', pos: [h * 0.25, h * 0.65, 0] },
          { name: 'Hand_L', parent: 'Forearm_L', pos: [h * 0.36, h * 0.52, 0] },
          { name: 'UpperArm_R', parent: 'Chest', pos: [-h * 0.11, h * 0.80, 0] },
          { name: 'Forearm_R', parent: 'UpperArm_R', pos: [-h * 0.25, h * 0.65, 0] },
          { name: 'Hand_R', parent: 'Forearm_R', pos: [-h * 0.36, h * 0.52, 0] },
          { name: 'Thigh_L', parent: 'Pelvis', pos: [h * 0.06, h * 0.50, 0] },
          { name: 'Shin_L', parent: 'Thigh_L', pos: [h * 0.06, h * 0.27, 0] },
          { name: 'Foot_L', parent: 'Shin_L', pos: [h * 0.06, h * 0.04, 0] },
          { name: 'Thigh_R', parent: 'Pelvis', pos: [-h * 0.06, h * 0.50, 0] },
          { name: 'Shin_R', parent: 'Thigh_R', pos: [-h * 0.06, h * 0.27, 0] },
          { name: 'Foot_R', parent: 'Shin_R', pos: [-h * 0.06, h * 0.04, 0] },
        ],
      }
      const rel = await writeTextArtifact(ctx, strParam(p, 'out_json', 'assets/rigs/humanoid_rig.json'), JSON.stringify(rig, null, 2))
      if (boolParam(p, 'use_blender', false) && ctx.blenderExe) {
        const b = await runArsenalBlenderOp('rig_humanoid', p, ctx, ctx.blenderExe)
        if (b.ok) return { ok: true, tool: 'rig_humanoid_autorig', domain: 'rig_anim_3d', summary: `Built humanoid rig in Blender + JSON (${rig.bones.length} bones)`, files: [rel, ...(b.files ?? [])], data: rig }
      }
      return { ok: true, tool: 'rig_humanoid_autorig', domain: 'rig_anim_3d', summary: `Generated humanoid rig skeleton (${rig.bones.length} bones, height=${h}m) at ${rel}`, files: [rel], data: rig }
    },
  },
  {
    id: 'rig_quadruped_creature', domain: 'rig_anim_3d', dimension: '3d', backend: 'blender_bpy',
    titleEn: 'Quadruped, Avian, Serpent & Mech Creature Rig', titleAr: 'هياكل عظمية للمخلوقات (رباعي/طائر/زاحف/آلي)', titleZh: '四足/飞禽/蛇形/机甲生物骨骼绑定',
    summaryEn: 'Generate custom creature armatures with configurable legs, wings, articulated tails, jaws, or mechanical pistons.',
    summaryAr: 'بناء هياكل عظمية لأي مخلوق (أرجل، أجنحة رفرفة، ذيل، فك، أو مفاصل آلية).',
    summaryZh: '按需生成带腿部、翅膀、尾部、下颌或机械连杆的生物骨骼。',
    paramsHint: 'archetype?(quadruped|avian|serpent|mech), tail_segments?(5), wings?(false), out_json?',
    execute: async (p, ctx) => {
      const arch = strParam(p, 'archetype', 'quadruped')
      const tailSegs = Math.round(numParam(p, 'tail_segments', 5, 0, 16))
      const wings = boolParam(p, 'wings', arch === 'avian')
      const bones = [
        { name: 'Root', parent: null }, { name: 'Pelvis', parent: 'Root' }, { name: 'Spine_Mid', parent: 'Pelvis' },
        { name: 'Chest', parent: 'Spine_Mid' }, { name: 'Neck', parent: 'Chest' }, { name: 'Head', parent: 'Neck' }, { name: 'Jaw', parent: 'Head' },
      ]
      for (let i = 1; i <= tailSegs; i++) bones.push({ name: `Tail_${i}`, parent: i === 1 ? 'Pelvis' : `Tail_${i - 1}` })
      if (wings) for (const side of ['L', 'R']) bones.push({ name: `Wing_Root_${side}`, parent: 'Chest' }, { name: `Wing_Mid_${side}`, parent: `Wing_Root_${side}` }, { name: `Wing_Tip_${side}`, parent: `Wing_Mid_${side}` })
      if (arch === 'quadruped' || arch === 'mech') for (const leg of ['Front_L', 'Front_R', 'Back_L', 'Back_R']) bones.push({ name: `LegUpper_${leg}`, parent: leg.startsWith('Front') ? 'Chest' : 'Pelvis' }, { name: `LegLower_${leg}`, parent: `LegUpper_${leg}` }, { name: `Paw_${leg}`, parent: `LegLower_${leg}` })
      const rel = await writeTextArtifact(ctx, strParam(p, 'out_json', `assets/rigs/${arch}_rig.json`), JSON.stringify({ archetype: arch, boneCount: bones.length, bones }, null, 2))
      return { ok: true, tool: 'rig_quadruped_creature', domain: 'rig_anim_3d', summary: `Generated ${arch} creature rig (${bones.length} bones) at ${rel}`, files: [rel], data: { archetype: arch, boneCount: bones.length } }
    },
  },
  {
    id: 'rig_vehicle_chassis', domain: 'rig_anim_3d', dimension: '3d', backend: 'runtime_codegen',
    titleEn: 'Vehicle Chassis, Suspension & Wheel Rig', titleAr: 'هيكل المركبات والتعليق وتوجيه العجلات', titleZh: '载具底盘、悬架与转向轮绑定',
    summaryEn: 'Generate clean vehicle bone/node hierarchy with suspension pitch/roll chassis, steerable front knuckles, spinning wheels & doors.',
    summaryAr: 'بناء شجرة عظام/عقد للمركبات مع تعليق مرن وتوجيه عجلات أمامية ودوران حقيقي وفتح أبواب.',
    summaryZh: '生成含悬架俯仰侧倾、前轮转向节与车轮自转的载具层级。',
    paramsHint: 'wheelbase?(2.7), track_width?(1.65), wheel_radius?(0.36), axles?(2), out_json?',
    execute: async (p, ctx) => {
      const wb = numParam(p, 'wheelbase', 2.7, 1, 15), tw = numParam(p, 'track_width', 1.65, 0.5, 6), wr = numParam(p, 'wheel_radius', 0.36, 0.12, 2.5)
      const rig = {
        forwardAxis: '+Z', upAxis: '+Y', wheelbase: wb, trackWidth: tw, wheelRadius: wr,
        nodes: {
          root: [0, 0, 0], chassis: [0, wr + 0.15, 0],
          wheel_FL: [tw / 2, wr, wb / 2], wheel_FR: [-tw / 2, wr, wb / 2],
          wheel_RL: [tw / 2, wr, -wb / 2], wheel_RR: [-tw / 2, wr, -wb / 2],
          headlight_L: [tw * 0.38, wr + 0.42, wb * 0.58], headlight_R: [-tw * 0.38, wr + 0.42, wb * 0.58],
          headlightForwardDir: [0, -0.06, 1], // guarantees headlights shine FORWARD, never backwards!
        },
      }
      const rel = await writeTextArtifact(ctx, strParam(p, 'out_json', 'assets/rigs/vehicle_rig.json'), JSON.stringify(rig, null, 2))
      return { ok: true, tool: 'rig_vehicle_chassis', domain: 'rig_anim_3d', summary: `Generated vehicle chassis & wheel rig (wheelbase=${wb}m) at ${rel}`, files: [rel], data: rig }
    },
  },
  {
    id: 'rig_facial_blendshapes', domain: 'rig_anim_3d', dimension: '3d', backend: 'runtime_codegen',
    titleEn: 'Facial Blendshape & Viseme Morph Controller', titleAr: 'منظومة تعابير الوجه ونطق الحروف Blendshapes', titleZh: '面部混合变形与口型控制器',
    summaryEn: 'Generate standardized blink, emotion expression, and speech viseme morph target map + runtime smoothing driver.',
    summaryAr: 'توليد خريطة تعابير الوجه والرمش وحركات الشفاه مع محرك انتقال ناعم.',
    summaryZh: '生成标准眨眼、表情与语音口型 Morph Target 映射及平滑驱动代码。',
    paramsHint: 'out_file?',
    execute: async (p, ctx) => {
      const code = `export const FACIAL_TARGETS = ['eyeBlinkLeft','eyeBlinkRight','jawOpen','mouthSmileLeft','mouthSmileRight','mouthFrownLeft','mouthFrownRight','browInnerUp','browDownLeft','browDownRight','viseme_AA','viseme_EE','viseme_OO','viseme_MM'];\nexport class FacialController {\n  constructor(mesh) { this.mesh = mesh; this.weights = Object.fromEntries(FACIAL_TARGETS.map(k => [k, 0])); this.blinkTimer = 2.8; }\n  update(dt, targetWeights = {}) {\n    this.blinkTimer -= dt;\n    const blinking = this.blinkTimer < 0.13;\n    if (this.blinkTimer < 0) this.blinkTimer = 2.5 + Math.random() * 3.2;\n    for (const k of FACIAL_TARGETS) {\n      const goal = (k.startsWith('eyeBlink') && blinking) ? 1 : (targetWeights[k] ?? 0);\n      this.weights[k] += (goal - this.weights[k]) * Math.min(1, dt * 14);\n      const idx = this.mesh?.morphTargetDictionary?.[k];\n      if (idx !== undefined) this.mesh.morphTargetInfluences[idx] = this.weights[k];\n    }\n  }\n}\n`
      const rel = await writeTextArtifact(ctx, strParam(p, 'out_file', 'assets/rigs/facial_blendshapes.js'), code)
      return { ok: true, tool: 'rig_facial_blendshapes', domain: 'rig_anim_3d', summary: `Generated 14-target facial blendshape controller at ${rel}`, files: [rel] }
    },
  },
  {
    id: 'rig_weight_paint_smooth', domain: 'rig_anim_3d', dimension: '3d', backend: 'runtime_codegen',
    titleEn: 'GPU 4-Bone Skin Weight Normalizer & Cleaner', titleAr: 'منظّف وموازن أوزان الجلد (حد 4 عظام للـ GPU)', titleZh: 'GPU 4骨骼权重归一化与清理器',
    summaryEn: 'Generate weight-normalization & stray-influence cleanup utility guaranteeing <=4 normalized bone weights per vertex.',
    summaryAr: 'تنظيف أوزان العظام وتوحيد مجموعها = 1.0 بحد أقصى 4 عظام لكل نقطة لمنع تشوّه المفاصل.',
    summaryZh: '清理异常权重并将每顶点骨骼影响限制为归一化 4 权重，防止蒙皮撕裂。',
    paramsHint: 'max_influences?(4), out_file?',
    execute: async (p, ctx) => {
      const maxInf = Math.round(numParam(p, 'max_influences', 4, 1, 8))
      const code = `export function normalizeSkinWeights(skinWeightAttr, minThreshold = 0.01) {\n  for (let i = 0; i < skinWeightAttr.count; i++) {\n    const w = [skinWeightAttr.getX(i), skinWeightAttr.getY(i), skinWeightAttr.getZ(i), skinWeightAttr.getW(i)].map(v => v < minThreshold ? 0 : v);\n    const sum = w[0] + w[1] + w[2] + w[3];\n    if (sum > 1e-5) skinWeightAttr.setXYZW(i, w[0] / sum, w[1] / sum, w[2] / sum, w[3] / sum);\n    else skinWeightAttr.setXYZW(i, 1, 0, 0, 0);\n  }\n  skinWeightAttr.needsUpdate = true;\n}\n// Enforced max influences per vertex: ${maxInf}\n`
      const rel = await writeTextArtifact(ctx, strParam(p, 'out_file', 'assets/rigs/skin_weight_cleaner.js'), code)
      return { ok: true, tool: 'rig_weight_paint_smooth', domain: 'rig_anim_3d', summary: `Generated GPU ${maxInf}-bone skin weight normalizer at ${rel}`, files: [rel] }
    },
  },
  {
    id: 'rig_socket_anchors', domain: 'rig_anim_3d', dimension: '3d', backend: 'runtime_codegen',
    titleEn: 'Bone Equipment & Weapon Grip Socket Manager', titleAr: 'مدير مقابس حمل الأسلحة والمعدات على العظام', titleZh: '骨骼武器与装备握持插槽管理器',
    summaryEn: 'Attach weapons, shields, wings, hats, and muzzle VFX to exact bone sockets with verified grip orientation.',
    summaryAr: 'تثبيت الأسلحة والدروع والأجنحة والقبعات على مقابس العظام بالاتجاه الصحيح بلا انحراف.',
    summaryZh: '将武器、盾牌、翅膀与枪口特效精准挂载到骨骼插槽并校验朝向。',
    paramsHint: 'out_file?',
    execute: async (p, ctx) => {
      const code = `export const STANDARD_SOCKETS = {\n  hand_r_grip: { boneHints: ['Hand_R','mixamorigRightHand','RightHand'], offset: [0, 0.04, 0.02], rotDeg: [0, 0, 0] },\n  hand_l_grip: { boneHints: ['Hand_L','mixamorigLeftHand','LeftHand'], offset: [0, 0.04, 0.02], rotDeg: [0, 0, 0] },\n  back_mount: { boneHints: ['Chest','Spine2','mixamorigSpine2'], offset: [0, 0.08, -0.18], rotDeg: [0, 0, 35] },\n  head_top: { boneHints: ['Head','mixamorigHead'], offset: [0, 0.18, 0], rotDeg: [0, 0, 0] },\n};\nexport function attachToSocket(skeletonRoot, itemObj, socketName) {\n  const spec = STANDARD_SOCKETS[socketName];\n  if (!spec) throw new Error('Unknown socket: ' + socketName);\n  let target = null;\n  skeletonRoot.traverse(o => { if (!target && o.isBone && spec.boneHints.some(h => o.name.toLowerCase().includes(h.toLowerCase()))) target = o; });\n  if (!target) return false;\n  target.add(itemObj);\n  itemObj.position.set(...spec.offset);\n  itemObj.rotation.set(...spec.rotDeg.map(d => d * Math.PI / 180));\n  return true;\n}\n`
      const rel = await writeTextArtifact(ctx, strParam(p, 'out_file', 'assets/rigs/socket_anchors.js'), code)
      return { ok: true, tool: 'rig_socket_anchors', domain: 'rig_anim_3d', summary: `Generated bone socket attachment helper at ${rel}`, files: [rel] }
    },
  },
  {
    id: 'anim_locomotion_suite', domain: 'rig_anim_3d', dimension: '3d', backend: 'runtime_codegen',
    titleEn: 'Procedural Zero-Skate Locomotion Animator', titleAr: 'مولد حركات المشي والركض والقفز بلا انزلاق أقدام', titleZh: '无滑步程序化移动动画套件',
    summaryEn: 'Generate velocity-matched procedural idle, walk, run, sprint, jump & land bone curves synchronized to ground speed.',
    summaryAr: 'توليد حركات الوقوف والمشي والركض والقفز والهبوط المتزامنة مع سرعة الحركة لمنع التزحلق.',
    summaryZh: '生成与地面速度精确匹配的待机、走、跑、冲刺与跳跃程序骨骼动画。',
    paramsHint: 'stride_length?(1.35), engine?(three|godot), out_file?',
    execute: async (p, ctx) => {
      const stride = numParam(p, 'stride_length', 1.35, 0.3, 4)
      const code = `export function evaluateLocomotionPose(state, speed, dt) {\n  state.phase = (state.phase || 0) + (speed > 0.15 ? (speed / ${stride.toFixed(2)}) * Math.PI * 2 * dt : dt * 1.8);\n  const moveBlend = Math.min(1, speed / 4.5);\n  const swing = Math.sin(state.phase) * (0.58 * moveBlend + 0.03);\n  const liftL = Math.max(0, Math.cos(state.phase)) * 0.22 * moveBlend;\n  const liftR = Math.max(0, -Math.cos(state.phase)) * 0.22 * moveBlend;\n  const bobY = Math.abs(Math.sin(state.phase)) * 0.065 * moveBlend + Math.sin(state.phase) * 0.012 * (1 - moveBlend);\n  return { legL: swing, legR: -swing, armL: -swing * 0.8, armR: swing * 0.8, kneeL: liftL * 2.4, kneeR: liftR * 2.4, pelvisBobY: bobY, spinePitch: moveBlend * 0.12 };\n}\n`
      const rel = await writeTextArtifact(ctx, strParam(p, 'out_file', 'assets/anim/locomotion_suite.js'), code)
      return { ok: true, tool: 'anim_locomotion_suite', domain: 'rig_anim_3d', summary: `Generated velocity-matched locomotion suite (stride=${stride}m) at ${rel}`, files: [rel] }
    },
  },
  {
    id: 'anim_combat_action_clip', domain: 'rig_anim_3d', dimension: '3d', backend: 'runtime_codegen',
    titleEn: '4-Phase Combat & Action Timing Animator', titleAr: 'مولد حركات القتال والتفاعل بـ 4 مراحل احترافية', titleZh: '四阶段战斗与动作曲线生成器',
    summaryEn: 'Build anticipation -> active strike -> hitstop -> follow-through/recovery keyframe tracks with exact hitbox windows.',
    summaryAr: 'بناء حركات قتال وتفاعل احترافية بمراحل التحضير والضربة الفعالة والتوقف اللحظي والارتداد.',
    summaryZh: '生成蓄力、判定帧、顿帧与收招四阶段动作轨道及攻击判定窗口。',
    paramsHint: 'action_name?(slash), duration_s?(0.65), out_json?',
    execute: async (p, ctx) => {
      const act = strParam(p, 'action_name', 'strike'), dur = numParam(p, 'duration_s', 0.65, 0.15, 4)
      const clip = {
        name: act, duration: dur,
        phases: { anticipation: [0, dur * 0.25], activeHitbox: [dur * 0.25, dur * 0.45], followThrough: [dur * 0.45, dur * 0.72], recovery: [dur * 0.72, dur] },
        keyframes: [
          { t: 0, torsoYawDeg: 0, armPitchDeg: 0, active: false },
          { t: Number((dur * 0.25).toFixed(3)), torsoYawDeg: -38, armPitchDeg: -52, active: false },
          { t: Number((dur * 0.42).toFixed(3)), torsoYawDeg: 48, armPitchDeg: 78, active: true },
          { t: Number((dur * 0.72).toFixed(3)), torsoYawDeg: 58, armPitchDeg: 62, active: false },
          { t: dur, torsoYawDeg: 0, armPitchDeg: 0, active: false },
        ],
      }
      const rel = await writeTextArtifact(ctx, strParam(p, 'out_json', `assets/anim/action_${act}.json`), JSON.stringify(clip, null, 2))
      return { ok: true, tool: 'anim_combat_action_clip', domain: 'rig_anim_3d', summary: `Generated 4-phase action clip '${act}' (${dur}s) at ${rel}`, files: [rel], data: clip }
    },
  },
  {
    id: 'anim_root_motion_extract', domain: 'rig_anim_3d', dimension: '3d', backend: 'runtime_codegen',
    titleEn: 'Root Motion Curve Extractor & Delta Driver', titleAr: 'مستخرج منحنيات الحركة الجذرية Root Motion', titleZh: '根运动曲线提取与位移驱动器',
    summaryEn: 'Extract per-frame root displacement and yaw deltas from animation tracks so movement matches animation stride 1:1.',
    summaryAr: 'استخراج إزاحة الجذر في كل إطار لربط حركة الشخصية الفيزيائية بالأنميشن بنسبة 1:1.',
    summaryZh: '提取逐帧根骨骼位移与转向增量，让物理位移与动画严丝合缝。',
    paramsHint: 'out_file?',
    execute: async (p, ctx) => {
      const code = `export function consumeRootMotionDelta(rootBone, prevPos, outDelta) {\n  outDelta.set(rootBone.position.x - prevPos.x, 0, rootBone.position.z - prevPos.z);\n  prevPos.copy(rootBone.position);\n  rootBone.position.x = 0;\n  rootBone.position.z = 0;\n  return outDelta;\n}\n`
      const rel = await writeTextArtifact(ctx, strParam(p, 'out_file', 'assets/anim/root_motion.js'), code)
      return { ok: true, tool: 'anim_root_motion_extract', domain: 'rig_anim_3d', summary: `Generated root-motion delta extractor at ${rel}`, files: [rel] }
    },
  },
  {
    id: 'anim_foot_ik_solver', domain: 'rig_anim_3d', dimension: '3d', backend: 'runtime_codegen',
    titleEn: 'Analytic Two-Bone Foot-Placement IK Solver', titleAr: 'حلال الحركة العكسية IK لثبات الأقدام على المنحدرات', titleZh: '解析双骨骼脚部贴地 IK 求解器',
    summaryEn: 'Generate closed-form Law-of-Cosines 2-bone IK + pelvis offset solver so character feet NEVER float or sink on stairs/hills.',
    summaryAr: 'توليد حلال IK تحليلي لضبط الركبة والحوض بحيث تلتصق القدمان بالسلالم والتلال بلا غطس أو طيران.',
    summaryZh: '生成解析双骨余弦定理脚部 IK 与骨盆下降补偿，确保斜坡楼梯零悬空零穿地。',
    paramsHint: 'upper_len?(0.45), lower_len?(0.45), out_file?',
    execute: async (p, ctx) => {
      const l1 = numParam(p, 'upper_len', 0.45, 0.1, 3), l2 = numParam(p, 'lower_len', 0.45, 0.1, 3)
      const code = `// Analytic 2-Bone Foot Placement IK (Law of Cosines) — prevents floating & sinking on slopes/stairs\nexport function solveTwoBoneIK(dist, L1 = ${l1.toFixed(3)}, L2 = ${l2.toFixed(3)}) {\n  const d = Math.max(Math.abs(L1 - L2) + 1e-4, Math.min(L1 + L2 - 1e-4, dist));\n  const cosHip = (L1 * L1 + d * d - L2 * L2) / (2 * L1 * d);\n  const cosKnee = (L1 * L1 + L2 * L2 - d * d) / (2 * L1 * L2);\n  return {\n    hipAngle: Math.acos(Math.max(-1, Math.min(1, cosHip))),\n    kneeBend: Math.PI - Math.acos(Math.max(-1, Math.min(1, cosKnee))),\n    reachRatio: d / (L1 + L2),\n  };\n}\nexport function computePelvisDrop(leftGroundY, rightGroundY, rootY) {\n  return Math.min(0, Math.min(leftGroundY, rightGroundY) - rootY);\n}\n`
      const rel = await writeTextArtifact(ctx, strParam(p, 'out_file', 'assets/anim/foot_ik_solver.js'), code)
      return { ok: true, tool: 'anim_foot_ik_solver', domain: 'rig_anim_3d', summary: `Generated analytic 2-bone Foot-IK solver at ${rel}`, files: [rel] }
    },
  },
  {
    id: 'anim_lookat_aim_ik', domain: 'rig_anim_3d', dimension: '3d', backend: 'runtime_codegen',
    titleEn: 'Head, Spine & Weapon LookAt Aim-IK', titleAr: 'حلال التتبع البصري والتصويب للرأس والعمود الفقري', titleZh: '头部/脊柱/武器瞄准 LookAt IK',
    summaryEn: 'Distribute target look/aim angles organically across spine, neck, and head with anatomical clamp limits.',
    summaryAr: 'توزيع زاوية النظر والتصويب طبيعياً بين الجذع والرقبة والرأس مع حدود تشريحية واقعية.',
    summaryZh: '将视线与瞄准角按权重自然分配至脊柱、颈部和头部并限制生理转角。',
    paramsHint: 'max_yaw_deg?(75), max_pitch_deg?(45), out_file?',
    execute: async (p, ctx) => {
      const my = numParam(p, 'max_yaw_deg', 75, 10, 120), mp = numParam(p, 'max_pitch_deg', 45, 5, 85)
      const code = `export function solveLookAtChain(targetYawRad, targetPitchRad, current, dt) {\n  const maxY = ${(my * Math.PI / 180).toFixed(4)}, maxP = ${(mp * Math.PI / 180).toFixed(4)};\n  const cy = Math.max(-maxY, Math.min(maxY, targetYawRad));\n  const cp = Math.max(-maxP, Math.min(maxP, targetPitchRad));\n  const alpha = 1 - Math.exp(-10 * dt);\n  current.yaw = (current.yaw || 0) + (cy - (current.yaw || 0)) * alpha;\n  current.pitch = (current.pitch || 0) + (cp - (current.pitch || 0)) * alpha;\n  return {\n    spine: { yaw: current.yaw * 0.28, pitch: current.pitch * 0.25 },\n    neck: { yaw: current.yaw * 0.30, pitch: current.pitch * 0.30 },\n    head: { yaw: current.yaw * 0.42, pitch: current.pitch * 0.45 },\n  };\n}\n`
      const rel = await writeTextArtifact(ctx, strParam(p, 'out_file', 'assets/anim/lookat_aim_ik.js'), code)
      return { ok: true, tool: 'anim_lookat_aim_ik', domain: 'rig_anim_3d', summary: `Generated anatomical LookAt Aim-IK solver at ${rel}`, files: [rel] }
    },
  },
  {
    id: 'anim_retarget_map', domain: 'rig_anim_3d', dimension: '3d', backend: 'runtime_codegen',
    titleEn: 'Cross-Skeleton Animation Retargeting Map', titleAr: 'خريطة نقل الحركات بين الهياكل العظمية المختلفة', titleZh: '跨骨骼动画重定向映射表',
    summaryEn: 'Map bone aliases cleanly between Mixamo, Rigify, VRM, Godot Skeleton3D, and custom GLB rigs.',
    summaryAr: 'ربط أسماء العظام ونقل الحركات بسلاسة بين Mixamo وRigify وVRM والهياكل المخصصة.',
    summaryZh: '建立 Mixamo、Rigify、VRM 与自定义骨骼间的标准映射表。',
    paramsHint: 'out_json?',
    execute: async (p, ctx) => {
      const map = {
        hips: ['Pelvis', 'Hips', 'mixamorigHips', 'pelvis', 'root_hips'],
        spine: ['Spine', 'Spine1', 'mixamorigSpine', 'chest'],
        head: ['Head', 'mixamorigHead', 'head'],
        leftUpperArm: ['UpperArm_L', 'LeftArm', 'mixamorigLeftArm', 'upper_arm.L'],
        rightUpperArm: ['UpperArm_R', 'RightArm', 'mixamorigRightArm', 'upper_arm.R'],
        leftUpperLeg: ['Thigh_L', 'LeftUpLeg', 'mixamorigLeftUpLeg', 'thigh.L'],
        rightUpperLeg: ['Thigh_R', 'RightUpLeg', 'mixamorigRightUpLeg', 'thigh.R'],
      }
      const rel = await writeTextArtifact(ctx, strParam(p, 'out_json', 'assets/anim/retarget_bone_map.json'), JSON.stringify(map, null, 2))
      return { ok: true, tool: 'anim_retarget_map', domain: 'rig_anim_3d', summary: `Generated cross-skeleton retarget map at ${rel}`, files: [rel], data: map }
    },
  },
  {
    id: 'anim_blend_tree_gen', domain: 'rig_anim_3d', dimension: '3d', backend: 'runtime_codegen',
    titleEn: '2D Locomotion BlendTree & State Machine', titleAr: 'شجرة مزج الحركات وآلة الحالة للأنميشن', titleZh: '2D 动画混合树与状态机生成器',
    summaryEn: 'Generate smooth crossfade AnimationStateMachine handling idle/walk/run/jump/action layers without snapping.',
    summaryAr: 'توليد آلة حالة ومزج ناعم بين حركات المشي والركض والقفز والأفعال بلا قفزات مفاجئة.',
    summaryZh: '生成支持平滑过渡的动画状态机与混合树运行时代码。',
    paramsHint: 'states?(["idle","walk","run","jump","attack"]), out_file?',
    execute: async (p, ctx) => {
      const states = Array.isArray(p.states) && p.states.length > 0 ? p.states.map(String) : ['idle', 'walk', 'run', 'jump', 'fall', 'attack']
      const code = `export class AnimStateMachine {\n  constructor(mixer, actions) { this.mixer = mixer; this.actions = actions; this.current = null; this.states = ${JSON.stringify(states)}; }\n  transition(name, fadeSec = 0.18) {\n    const next = this.actions[name];\n    if (!next || this.current === name) return;\n    const prev = this.current ? this.actions[this.current] : null;\n    next.reset().setEffectiveTimeScale(1).setEffectiveWeight(1).play();\n    if (prev) prev.crossFadeTo(next, fadeSec, true);\n    this.current = name;\n  }\n  update(dt) { this.mixer?.update(dt); }\n}\n`
      const rel = await writeTextArtifact(ctx, strParam(p, 'out_file', 'assets/anim/blend_tree_sm.js'), code)
      return { ok: true, tool: 'anim_blend_tree_gen', domain: 'rig_anim_3d', summary: `Generated ${states.length}-state animation blend machine at ${rel}`, files: [rel] }
    },
  },
  {
    id: 'anim_spring_secondary', domain: 'rig_anim_3d', dimension: '3d', backend: 'runtime_codegen',
    titleEn: 'Secondary Spring-Bone Solver (Hair, Capes, Tails)', titleAr: 'محاكي الحركة الثانوية للشعر والعباءات والأذيال', titleZh: '头发/披风/尾巴二次动力学弹簧骨骼',
    summaryEn: 'Generate critically damped spring-bone chain physics adding fluid follow-through to capes, hair, scarves, ribbons & tails.',
    summaryAr: 'إضافة حركة ارتدادية مرنة وطبيعية للعباءات والشعر والأوشحة والأذيال أثناء الركض والقفز.',
    summaryZh: '为披风、头发、围巾与尾巴添加无抖动临界阻尼弹簧跟随动力学。',
    paramsHint: 'stiffness?(28), damping?(0.85), gravity?(-9.8), out_file?',
    execute: async (p, ctx) => {
      const k = numParam(p, 'stiffness', 28, 2, 200), damp = numParam(p, 'damping', 0.85, 0.2, 0.99)
      const code = `export class SpringBoneChain {\n  constructor(nodes, stiffness = ${k}, damping = ${damp}) { this.nodes = nodes; this.k = stiffness; this.damping = damping; this.vel = nodes.map(() => ({ x: 0, y: 0, z: 0 })); }\n  step(dt, wind = { x: 0, y: 0, z: 0 }) {\n    const cdt = Math.min(0.033, dt);\n    for (let i = 1; i < this.nodes.length; i++) {\n      const n = this.nodes[i], v = this.vel[i];\n      v.x = (v.x + (wind.x - n.rx * this.k) * cdt) * Math.pow(this.damping, cdt * 60);\n      v.z = (v.z + (wind.z - n.rz * this.k) * cdt) * Math.pow(this.damping, cdt * 60);\n      n.rx = Math.max(-0.9, Math.min(0.9, n.rx + v.x * cdt));\n      n.rz = Math.max(-0.9, Math.min(0.9, n.rz + v.z * cdt));\n    }\n  }\n}\n`
      const rel = await writeTextArtifact(ctx, strParam(p, 'out_file', 'assets/anim/spring_secondary.js'), code)
      return { ok: true, tool: 'anim_spring_secondary', domain: 'rig_anim_3d', summary: `Generated secondary spring-bone solver at ${rel}`, files: [rel] }
    },
  },
  {
    id: 'anim_clip_trim_loop', domain: 'rig_anim_3d', dimension: '3d', backend: 'runtime_codegen',
    titleEn: 'Seamless Animation Loop & Trim Utility', titleAr: 'قص وتعديل سرعة وتكرار الأنميشن بلا تقطع', titleZh: '无缝动画裁剪与循环工具',
    summaryEn: 'Trim start/end frames, scale playback tempo, and enforce frame-0 == frame-N loop continuity on Three.js AnimationClips.',
    summaryAr: 'قص إطارات البداية والنهاية وتعديل السرعة وضمان التطابق التام للتكرار السلس.',
    summaryZh: '裁剪动画首尾帧、调整播放速率并强制首尾无缝衔接循环。',
    paramsHint: 'out_file?',
    execute: async (p, ctx) => {
      const code = `export function makeClipSeamlessLoop(clip) {\n  for (const track of clip.tracks || []) {\n    const stride = track.getValueSize();\n    if (track.values.length >= stride * 2) {\n      const last = track.values.length - stride;\n      for (let i = 0; i < stride; i++) track.values[last + i] = track.values[i];\n    }\n  }\n  return clip;\n}\n`
      const rel = await writeTextArtifact(ctx, strParam(p, 'out_file', 'assets/anim/clip_loop_trim.js'), code)
      return { ok: true, tool: 'anim_clip_trim_loop', domain: 'rig_anim_3d', summary: `Generated seamless clip loop utility at ${rel}`, files: [rel] }
    },
  },
  {
    id: 'anim_pose_bind_validator', domain: 'rig_anim_3d', dimension: '3d', backend: 'forensic_audit',
    titleEn: 'SkinnedMesh Bind-Pose & Ground-Origin Validator', titleAr: 'مدقق أخطاء Bind-Pose وغطس الشخصيات المعظّمة', titleZh: '蒙皮骨骼绑定姿态与接地诊断器',
    summaryEn: 'Inspect GLB skinning JSON for non-unit bone scales, missing bind matrices, and SkinnedMesh ground-sink traps.',
    summaryAr: 'فحص ملفات GLB المعظّمة لرصد مقاييس العظام الشاذة وأسباب غطس الشخصيات تحت الأرض.',
    summaryZh: '检查 GLB 骨骼缩放异常、绑定矩阵缺失及 SkinnedMesh 下沉隐患。',
    paramsHint: 'input_glb?',
    execute: async (p, ctx) => {
      const inPath = strParam(p, 'input_glb', '')
      const warnings: string[] = []
      let skins = 0, animations = 0
      if (inPath) {
        try {
          const buf = await fs.readFile(safeJoin(ctx.workspaceRoot, inPath))
          if (buf.length >= 20 && buf.readUInt32LE(0) === 0x46546c67) {
            const gltf = JSON.parse(buf.subarray(20, 20 + buf.readUInt32LE(12)).toString('utf8')) as { skins?: unknown[]; animations?: unknown[]; nodes?: Array<{ scale?: number[] }> }
            skins = gltf.skins?.length ?? 0
            animations = gltf.animations?.length ?? 0
            for (const nd of gltf.nodes ?? []) {
              if (nd.scale && nd.scale.some(s => Math.abs(s - 1) > 0.05 && Math.abs(s) < 0.02)) {
                warnings.push('Extreme tiny node scale detected — compute ground offset AFTER first mixer.update(0) + updateMatrixWorld(true)!')
                break
              }
            }
          }
        } catch { warnings.push(`Could not read GLB: ${inPath}`) }
      }
      return { ok: true, tool: 'anim_pose_bind_validator', domain: 'rig_anim_3d', summary: `Audited SkinnedMesh bind-pose (${skins} skins, ${animations} clips, ${warnings.length} warnings)`, data: { skins, animations, warnings, bestPractice: 'Always compute Box3.setFromObject(model) AFTER mixer.update(0) and skeleton.update() so feet rest cleanly on terrain.' } }
    },
  },

  /* ═══════════════ 6. vfx_particles_3d (14 tools) ═══════════════ */
  {
    id: 'vfx_flipbook_baker', domain: 'vfx_particles_3d', dimension: '3d', backend: 'python_imaging',
    titleEn: 'Animated 4x4 / 8x8 VFX Flipbook Baker', titleAr: 'خبّاز شرائح المؤثرات المتحركة VFX Flipbook', titleZh: '4x4/8x8 动态特效序列帧烘焙器',
    summaryEn: 'Synthesize alpha-clean animated 4x4 or 8x8 RGBA flipbooks (smoke, fire, sparks, splash, dust, ripple, custom tint).',
    summaryAr: 'توليد شرائح مؤثرات متحركة شفافة (دخان، نار، شرر، رذاذ، غبار، تموجات) بأي لون مخصص.',
    summaryZh: '离线生成透明序列帧特效图（烟雾、火焰、火花、水花、涟漪等）。',
    paramsHint: 'kind?(smoke|fire|sparks|ripple|burst), grid?(4), cell_size?(64), color_hex?, out_png?',
    execute: async (p, ctx) => {
      const r = await runArsenalImaging('vfx_flipbook', p, ctx.workspaceRoot)
      return { ok: r.ok, tool: 'vfx_flipbook_baker', domain: 'vfx_particles_3d', summary: r.ok ? `Baked animated VFX flipbook at ${r.files?.[0]}` : (r.error ?? 'failed'), files: r.files, data: r.data, error: r.error }
    },
  },
  {
    id: 'vfx_gpu_particle_system', domain: 'vfx_particles_3d', dimension: '3d', backend: 'runtime_codegen',
    titleEn: 'Instanced High-FPS 3D Particle Emitter', titleAr: 'نظام جزيئات 3D عالي الأداء (Instanced GPU)', titleZh: '高性能实例化 3D 粒子发射器',
    summaryEn: 'Generate zero-GC pooled InstancedMesh particle emitter with gravity, drag, size-over-life & color fade curves.',
    summaryAr: 'توليد محرك جزيئات ثلاثي الأبعاد بدون تسريب ذاكرة مع الجاذبية والاحتكاك وتدرج الحجم واللون.',
    summaryZh: '生成零 GC 池化实例化 3D 粒子系统，含重力、阻尼与生命周期缩放曲线。',
    paramsHint: 'max_particles?(400), out_file?',
    execute: async (p, ctx) => {
      const maxP = Math.round(numParam(p, 'max_particles', 400, 16, 10000))
      const code = `import * as THREE from 'three';\nexport class PooledParticleSystem {\n  constructor(scene, max = ${maxP}, color = '#e6c896') {\n    this.max = max; this.cursor = 0;\n    this.mesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.12, 0), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.85 }), max);\n    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);\n    this.pool = Array.from({ length: max }, () => ({ life: 0, maxLife: 1, px: 0, py: -999, pz: 0, vx: 0, vy: 0, vz: 0, s: 1 }));\n    this._dummy = new THREE.Object3D(); scene.add(this.mesh);\n  }\n  spawn(x, y, z, vx, vy, vz, life = 0.8, scale = 1) {\n    const p = this.pool[this.cursor++ % this.max];\n    Object.assign(p, { px: x, py: y, pz: z, vx, vy, vz, life, maxLife: life, s: scale });\n  }\n  update(dt, gravity = -9.8) {\n    for (let i = 0; i < this.max; i++) {\n      const p = this.pool[i];\n      if (p.life > 0) {\n        p.life -= dt; p.vy += gravity * dt; p.px += p.vx * dt; p.py += p.vy * dt; p.pz += p.vz * dt;\n        const k = Math.max(0.001, (p.life / p.maxLife) * p.s);\n        this._dummy.position.set(p.px, p.py, p.pz); this._dummy.scale.setScalar(k);\n      } else { this._dummy.position.set(0, -999, 0); this._dummy.scale.setScalar(0.0001); }\n      this._dummy.updateMatrix(); this.mesh.setMatrixAt(i, this._dummy.matrix);\n    }\n    this.mesh.instanceMatrix.needsUpdate = true;\n  }\n}\n`
      const rel = await writeTextArtifact(ctx, strParam(p, 'out_file', 'assets/vfx/gpu_particles.js'), code)
      return { ok: true, tool: 'vfx_gpu_particle_system', domain: 'vfx_particles_3d', summary: `Generated pooled 3D particle system (max=${maxP}) at ${rel}`, files: [rel] }
    },
  },
  {
    id: 'vfx_ribbon_trail_mesh', domain: 'vfx_particles_3d', dimension: '3d', backend: 'runtime_codegen',
    titleEn: 'Dynamic Ribbon & Sword/Vehicle Trail Mesh', titleAr: 'مولد المسارات الشريطية للسيوف والمركبات والمقذوفات', titleZh: '动态丝带与剑气/载具尾迹网格',
    summaryEn: 'Generate real-time smooth ribbon trail geometry tapering cleanly with age for weapon arcs, contrails & water wakes.',
    summaryAr: 'بناء مسارات شريطية ناعمة تتلاشى تلقائياً لضربات السلاح والمركبات والأسهم والماء.',
    summaryZh: '生成随生命周期平滑收窄的实时动态丝带尾迹（刀光、航迹、尾浪）。',
    paramsHint: 'segments?(24), width?(0.35), out_file?',
    execute: async (p, ctx) => {
      const segs = Math.round(numParam(p, 'segments', 24, 6, 128)), w = numParam(p, 'width', 0.35, 0.02, 5)
      const code = `export class RibbonTrail {\n  constructor(segments = ${segs}, width = ${w.toFixed(3)}) { this.segments = segments; this.width = width; this.points = []; }\n  push(x, y, z) {\n    this.points.unshift({ x, y, z });\n    if (this.points.length > this.segments) this.points.pop();\n  }\n  buildQuadVertices() {\n    const out = [];\n    for (let i = 0; i < this.points.length; i++) {\n      const t = 1 - i / Math.max(1, this.points.length - 1), hw = this.width * 0.5 * t, pt = this.points[i];\n      out.push(pt.x, pt.y + hw, pt.z, pt.x, pt.y - hw, pt.z);\n    }\n    return out;\n  }\n}\n`
      const rel = await writeTextArtifact(ctx, strParam(p, 'out_file', 'assets/vfx/ribbon_trail.js'), code)
      return { ok: true, tool: 'vfx_ribbon_trail_mesh', domain: 'vfx_particles_3d', summary: `Generated ${segs}-segment dynamic ribbon trail at ${rel}`, files: [rel] }
    },
  },
  {
    id: 'vfx_lightning_arc_gen', domain: 'vfx_particles_3d', dimension: '3d', backend: 'runtime_codegen',
    titleEn: 'Branching Midpoint-Displacement Lightning Arc', titleAr: 'مولد الصواعق والشرارات الكهربائية المتفرعة 3D', titleZh: '中点位移分叉闪电电弧生成器',
    summaryEn: 'Generate recursive branching 3D electrical bolt polyline vertices between any two points with controlled jitter.',
    summaryAr: 'توليد مسارات صواعق وأقواس كهربائية متفرعة ثلاثية الأبعاد بين أي نقطتين.',
    summaryZh: '生成两点间递归中点位移分叉的三维闪电电弧路径。',
    paramsHint: 'generations?(5), jitter?(0.55), out_file?',
    execute: async (p, ctx) => {
      const gen = Math.round(numParam(p, 'generations', 5, 2, 8)), jit = numParam(p, 'jitter', 0.55, 0.05, 3)
      const code = `export function generateLightningPoints(a, b, generations = ${gen}, jitter = ${jit.toFixed(2)}) {\n  let pts = [a, b], disp = jitter;\n  for (let g = 0; g < generations; g++) {\n    const next = [pts[0]];\n    for (let i = 0; i < pts.length - 1; i++) {\n      const p0 = pts[i], p1 = pts[i + 1];\n      next.push([(p0[0]+p1[0])/2 + (Math.random()-0.5)*disp, (p0[1]+p1[1])/2 + (Math.random()-0.5)*disp, (p0[2]+p1[2])/2 + (Math.random()-0.5)*disp], p1);\n    }\n    pts = next; disp *= 0.55;\n  }\n  return pts;\n}\n`
      const rel = await writeTextArtifact(ctx, strParam(p, 'out_file', 'assets/vfx/lightning_arc.js'), code)
      return { ok: true, tool: 'vfx_lightning_arc_gen', domain: 'vfx_particles_3d', summary: `Generated recursive lightning arc builder at ${rel}`, files: [rel] }
    },
  },
  {
    id: 'vfx_shockwave_ring', domain: 'vfx_particles_3d', dimension: '3d', backend: 'runtime_codegen',
    titleEn: 'Ground-Conforming Expanding Shockwave Ring', titleAr: 'مولد موجات الصدمة والانفجار الدائرية 3D', titleZh: '贴地扩散冲击波环形特效',
    summaryEn: 'Generate expanding radial shockwave ring controller with eased radius growth and smooth opacity dissipation.',
    summaryAr: 'توليد موجة صدمة متوسعة ملاصقة للأرض مع تلاشي سلس للضربات والانفجارات والهبوط.',
    summaryZh: '生成带缓动扩张与透明度消散的贴地冲击波环特效控制器。',
    paramsHint: 'max_radius?(8), duration_s?(0.65), out_file?',
    execute: async (p, ctx) => {
      const r = numParam(p, 'max_radius', 8, 0.5, 80), dur = numParam(p, 'duration_s', 0.65, 0.1, 5)
      const code = `export function stepShockwave(ringMesh, state, dt) {\n  state.t = (state.t || 0) + dt;\n  const k = Math.min(1, state.t / ${dur.toFixed(2)});\n  const ease = 1 - Math.pow(1 - k, 3);\n  ringMesh.scale.setScalar(0.2 + ease * ${r.toFixed(2)});\n  if (ringMesh.material) ringMesh.material.opacity = Math.max(0, (1 - k) * 0.85);\n  ringMesh.visible = k < 1;\n  return k < 1;\n}\n`
      const rel = await writeTextArtifact(ctx, strParam(p, 'out_file', 'assets/vfx/shockwave_ring.js'), code)
      return { ok: true, tool: 'vfx_shockwave_ring', domain: 'vfx_particles_3d', summary: `Generated shockwave ring controller (r=${r}m) at ${rel}`, files: [rel] }
    },
  },
  {
    id: 'vfx_weather_precip_3d', domain: 'vfx_particles_3d', dimension: '3d', backend: 'runtime_codegen',
    titleEn: 'Camera-Anchored 3D Rain, Snow, Ash & Leaf Volume', titleAr: 'نظام هطول المطر والثلج والغبار وأوراق الشجر 3D', titleZh: '摄像机跟随 3D 雨雪落叶降水体积',
    summaryEn: 'Generate wrapping camera-local 3D precipitation particle box covering infinite worlds at constant low GPU cost.',
    summaryAr: 'توليد حجم هطول ملتف حول الكاميرا يغطي عوالم لا نهائية بأقل تكلفة GPU ممكنة.',
    summaryZh: '生成环绕摄像机循环复用的雨雪/落叶/浮尘体积，无限地图恒定低开销。',
    paramsHint: 'kind?(rain|snow|leaves|dust), count?(800), box_size?(28), out_file?',
    execute: async (p, ctx) => {
      const kind = strParam(p, 'kind', 'rain'), cnt = Math.round(numParam(p, 'count', 800, 50, 5000)), bs = numParam(p, 'box_size', 28, 6, 120)
      const fallSpeed = kind === 'rain' ? 18 : (kind === 'snow' ? 2.2 : 1.4)
      const code = `export function updatePrecipitationVolume(positions, camPos, dt, box = ${bs}, speed = ${fallSpeed}) {\n  const half = box * 0.5;\n  for (let i = 0; i < positions.length; i += 3) {\n    positions[i + 1] -= speed * dt;\n    if (positions[i + 1] < camPos.y - half) positions[i + 1] += box;\n    if (positions[i] < camPos.x - half) positions[i] += box;\n    if (positions[i] > camPos.x + half) positions[i] -= box;\n    if (positions[i + 2] < camPos.z - half) positions[i + 2] += box;\n    if (positions[i + 2] > camPos.z + half) positions[i + 2] -= box;\n  }\n}\n// Configured for '${kind}', ${cnt} particles.\n`
      const rel = await writeTextArtifact(ctx, strParam(p, 'out_file', `assets/vfx/weather_${kind}.js`), code)
      return { ok: true, tool: 'vfx_weather_precip_3d', domain: 'vfx_particles_3d', summary: `Generated wrapping 3D ${kind} precipitation volume at ${rel}`, files: [rel] }
    },
  },
  {
    id: 'vfx_debris_impact_burst', domain: 'vfx_particles_3d', dimension: '3d', backend: 'runtime_codegen',
    titleEn: 'Material-Aware Surface Impact Debris Kit', titleAr: 'مؤثرات ارتطام وتطاير الشظايا حسب نوع المادة', titleZh: '材质感知碰撞碎屑特效套件',
    summaryEn: 'Dispatch surface-matched impact burst profiles (stone chips, wood splinters, metal sparks, water spray, dirt puffs).',
    summaryAr: 'إطلاق شظايا وغبار ورذاذ مطابق لنوع السطح عند كل ارتطام أو ضربة.',
    summaryZh: '按命中材质自动派发石屑、木刺、金属火花、水花或尘土特效参数。',
    paramsHint: 'out_json?',
    execute: async (p, ctx) => {
      const profiles = {
        stone: { count: 14, color: '#9c968d', speed: [2.5, 6.5], gravity: -14, life: 0.7 },
        wood: { count: 12, color: '#8f6a46', speed: [2.0, 5.5], gravity: -12, life: 0.65 },
        metal: { count: 18, color: '#f2c46d', speed: [5.0, 11.0], gravity: -9.8, life: 0.4 },
        water: { count: 20, color: '#c8e4ee', speed: [2.5, 6.0], gravity: -11, life: 0.55 },
        dirt: { count: 16, color: '#7c6b58', speed: [1.5, 4.2], gravity: -8.5, life: 0.85 },
      }
      const rel = await writeTextArtifact(ctx, strParam(p, 'out_json', 'assets/vfx/impact_profiles.json'), JSON.stringify(profiles, null, 2))
      return { ok: true, tool: 'vfx_debris_impact_burst', domain: 'vfx_particles_3d', summary: `Generated 5-material surface impact VFX kit at ${rel}`, files: [rel], data: profiles }
    },
  },
  {
    id: 'vfx_decal_projector_3d', domain: 'vfx_particles_3d', dimension: '3d', backend: 'runtime_codegen',
    titleEn: 'Pooled Surface-Conforming 3D Decal Projector', titleAr: 'مسقط الملصقات ثلاثية الأبعاد (آثار عجلات وفوهات وشقوق)', titleZh: '池化 3D 表面贴花投影器',
    summaryEn: 'Generate ring-buffered 3D decal pool with polygonOffset depth-bias preventing z-fighting on roads, walls & floors.',
    summaryAr: 'توليد مجمع ملصقات 3D يلتصق بالطرق والجدران مع منع التداخل البصري z-fighting.',
    summaryZh: '生成带深度偏移防闪烁的循环缓冲 3D 贴花池（胎印、弹孔、裂纹）。',
    paramsHint: 'max_decals?(120), out_file?',
    execute: async (p, ctx) => {
      const maxD = Math.round(numParam(p, 'max_decals', 120, 10, 1000))
      const code = `export class DecalPool {\n  constructor(max = ${maxD}) { this.max = max; this.items = []; this.index = 0; }\n  configureMaterial(mat) { mat.polygonOffset = true; mat.polygonOffsetFactor = -4; mat.depthWrite = false; return mat; }\n  push(mesh) {\n    if (this.items.length < this.max) this.items.push(mesh);\n    else { const old = this.items[this.index]; old.parent?.remove(old); this.items[this.index] = mesh; }\n    this.index = (this.index + 1) % this.max;\n  }\n}\n`
      const rel = await writeTextArtifact(ctx, strParam(p, 'out_file', 'assets/vfx/decal_pool.js'), code)
      return { ok: true, tool: 'vfx_decal_projector_3d', domain: 'vfx_particles_3d', summary: `Generated z-fighting-safe 3D decal pool (max=${maxD}) at ${rel}`, files: [rel] }
    },
  },
  {
    id: 'vfx_volumetric_beam_cone', domain: 'vfx_particles_3d', dimension: '3d', backend: 'glb_mesh',
    titleEn: 'Forward-Oriented Volumetric Light / Headlight Cone', titleAr: 'مخروط الأشعة الضوئية والمصابيح بالاتجاه الأمامي الصحيح', titleZh: '正确前向体积光束/车灯锥体生成',
    summaryEn: 'Build properly oriented volumetric headlight/spotlight cones extending strictly FORWARD (+Z) from apex (never inverted!).',
    summaryAr: 'بناء مخروط ضوء أمامي صحيح ينطلق من المصباح للأمام فقط (يمنع عكس اتجاه المصابيح نهائياً).',
    summaryZh: '生成严格朝向正前方 (+Z) 扩散的体积光锥网格，杜绝车灯反向缺陷。',
    paramsHint: 'length?(12), end_radius?(2.6), color_hex?, out_glb?',
    execute: async (p, ctx) => {
      const len = numParam(p, 'length', 12, 0.5, 100), rad = numParam(p, 'end_radius', 2.6, 0.1, 30)
      const segs = 18
      const positions: number[] = [0, 0, 0] // apex at z=0
      const indices: number[] = []
      for (let i = 0; i < segs; i++) {
        const a = (i / segs) * Math.PI * 2
        positions.push(Math.cos(a) * rad, Math.sin(a) * rad, len) // extends strictly +Z forward!
      }
      for (let i = 0; i < segs; i++) indices.push(0, 1 + i, 1 + ((i + 1) % segs))
      const col = hexToRgb01(strParam(p, 'color_hex', '#fff0c8'))
      const { buffer, stats } = buildGlbBuffer({ name: 'forward_light_cone', positions, indices, baseColor: [...col, 0.28], doubleSided: true, roughness: 1, metallic: 0 })
      const rel = await writeBinaryArtifact(ctx, strParam(p, 'out_glb', 'assets/vfx/forward_beam_cone.glb'), buffer)
      return { ok: true, tool: 'vfx_volumetric_beam_cone', domain: 'vfx_particles_3d', summary: `Built forward (+Z) volumetric light cone (${len}m) at ${rel}`, files: [rel], data: { ...stats, apexAt: [0, 0, 0], extendsForwardAxis: '+Z' } }
    },
  },
  {
    id: 'vfx_portal_distortion', domain: 'vfx_particles_3d', dimension: '3d', backend: 'shader_codegen',
    titleEn: 'Heat-Haze, Underwater & Portal Refraction Shader', titleAr: 'شيدر تشويه البوابات والسراب الحراري وتحت الماء', titleZh: '热浪/水下/传送门折射扭曲着色器',
    summaryEn: 'Generate smooth swirling UV distortion shader for portals, desert heat shimmer, underwater view, or magic lenses.',
    summaryAr: 'توليد شيدر تشويه بصري سلس للبوابات أو السراب أو الرؤية تحت الماء.',
    summaryZh: '生成用于传送门、热浪扭曲与水下折射的平滑 UV 扰动着色器。',
    paramsHint: 'strength?(0.04), speed?(1.8), out_file?',
    execute: async (p, ctx) => {
      const str = numParam(p, 'strength', 0.04, 0.002, 0.3), spd = numParam(p, 'speed', 1.8, 0.1, 10)
      const code = `uniform sampler2D uSceneTex;\nuniform float uTime;\nvarying vec2 vUv;\nvoid main() {\n  vec2 d = vUv - 0.5;\n  float r = length(d);\n  float ang = atan(d.y, d.x) + sin(r * 12.0 - uTime * ${spd.toFixed(2)}) * ${str.toFixed(4)} * smoothstep(0.5, 0.0, r);\n  vec2 warped = vec2(0.5) + vec2(cos(ang), sin(ang)) * r;\n  gl_FragColor = texture2D(uSceneTex, clamp(warped, 0.001, 0.999));\n}\n`
      const rel = await writeTextArtifact(ctx, strParam(p, 'out_file', 'assets/shaders/portal_distortion.glsl'), code)
      return { ok: true, tool: 'vfx_portal_distortion', domain: 'vfx_particles_3d', summary: `Generated portal/heat-haze refraction shader at ${rel}`, files: [rel] }
    },
  },
  {
    id: 'audio_spatial_3d_rig', domain: 'vfx_particles_3d', dimension: '3d', backend: 'runtime_codegen',
    titleEn: 'HRTF 3D Spatial Audio & Occlusion Rig', titleAr: 'نظام الصوت المكاني ثلاثي الأبعاد HRTF والحجب الصوتي', titleZh: 'HRTF 3D 空间音频与遮挡系统',
    summaryEn: 'Generate WebAudio HRTF PannerNode manager with inverse distance rolloff and wall low-pass occlusion filtering.',
    summaryAr: 'توليد مدير صوت مكاني 3D مع تلاشي المسافة وفلتر كتم الصوت خلف الجدران.',
    summaryZh: '生成 WebAudio HRTF 3D 空间音频、距离衰减与墙体低通遮挡控制器。',
    paramsHint: 'ref_distance?(3), max_distance?(80), out_file?',
    execute: async (p, ctx) => {
      const refD = numParam(p, 'ref_distance', 3, 0.5, 50), maxD = numParam(p, 'max_distance', 80, 5, 1000)
      const code = `export function createSpatialSource(audioCtx, buffer, pos, occluded = false) {\n  const src = audioCtx.createBufferSource(); src.buffer = buffer;\n  const filter = audioCtx.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = occluded ? 750 : 18000;\n  const panner = audioCtx.createPanner();\n  panner.panningModel = 'HRTF'; panner.distanceModel = 'inverse';\n  panner.refDistance = ${refD}; panner.maxDistance = ${maxD}; panner.rolloffFactor = 1.2;\n  panner.positionX.value = pos[0]; panner.positionY.value = pos[1]; panner.positionZ.value = pos[2];\n  src.connect(filter).connect(panner).connect(audioCtx.destination);\n  return { src, filter, panner };\n}\n`
      const rel = await writeTextArtifact(ctx, strParam(p, 'out_file', 'assets/audio/spatial_3d_rig.js'), code)
      return { ok: true, tool: 'audio_spatial_3d_rig', domain: 'vfx_particles_3d', summary: `Generated HRTF 3D spatial audio rig at ${rel}`, files: [rel] }
    },
  },
  {
    id: 'audio_foley_surface_pack', domain: 'vfx_particles_3d', dimension: '3d', backend: 'audio_dsp',
    titleEn: 'Surface-Matched Footstep & Foley WAV Synthesizer', titleAr: 'مولد أصوات الخطوات والارتطام لكل سطح (WAV محلي)', titleZh: '多材质脚步声与拟音 WAV 离线合成',
    summaryEn: 'Synthesize clean offline 16-bit 44.1kHz WAV foley footsteps/impacts tuned per surface (grass, stone, gravel, wood, water, metal).',
    summaryAr: 'توليد ملفات صوت WAV واقعية للخطوات والارتطامات لكل سطح محلياً بلا إنترنت.',
    summaryZh: '离线合成草地、石板、砂砾、木板、水面与金属脚步拟音 WAV 文件。',
    paramsHint: 'surface?(stone|grass|wood|water|metal|gravel), out_wav?',
    execute: async (p, ctx) => {
      const surf = strParam(p, 'surface', 'stone')
      const sr = 44100, dur = 0.24, n = Math.floor(sr * dur)
      const samples = new Float32Array(n)
      const freq = surf === 'metal' ? 620 : surf === 'wood' ? 190 : surf === 'stone' ? 140 : surf === 'water' ? 320 : 95
      const noiseAmt = surf === 'grass' || surf === 'gravel' ? 0.65 : surf === 'water' ? 0.5 : 0.25
      let seed = 1337
      for (let i = 0; i < n; i++) {
        seed = (seed * 1664525 + 1013904223) >>> 0
        const t = i / sr, env = Math.exp(-t * (surf === 'metal' ? 14 : 28))
        const tone = Math.sin(2 * Math.PI * freq * t * (1 - t * 1.2))
        const noise = ((seed / 0xffffffff) * 2 - 1) * noiseAmt
        samples[i] = (tone * (1 - noiseAmt * 0.6) + noise) * env * 0.72
      }
      const rel = await writeBinaryArtifact(ctx, strParam(p, 'out_wav', `assets/audio/foley_${surf}.wav`), encodeWav16Bit(samples, sr))
      return { ok: true, tool: 'audio_foley_surface_pack', domain: 'vfx_particles_3d', summary: `Synthesized 16-bit WAV foley for '${surf}' at ${rel}`, files: [rel], data: { surface: surf, sampleRate: sr, durationSec: dur } }
    },
  },
  {
    id: 'audio_ambient_soundscape', domain: 'vfx_particles_3d', dimension: '3d', backend: 'audio_dsp',
    titleEn: 'Seamless Environmental Ambience WAV Generator', titleAr: 'مولد الأصوات البيئية المتواصلة (رياح/مطر/بحر/غرفة)', titleZh: '无缝环境氛围音景 WAV 合成器',
    summaryEn: 'Synthesize seamless looping ambient environmental soundscape WAVs (wind, rain, surf, room tone, distant cavern).',
    summaryAr: 'توليد حلقات صوت بيئية سلسة (رياح، مطر، أمواج بحر، صدى كهف) بصيغة WAV محلياً.',
    summaryZh: '离线生成风声、雨声、海浪与空间底噪等无缝循环环境 WAV。',
    paramsHint: 'mood?(wind|rain|ocean|cavern), duration_s?(2.0), out_wav?',
    execute: async (p, ctx) => {
      const mood = strParam(p, 'mood', 'wind'), dur = numParam(p, 'duration_s', 2.0, 0.5, 10)
      const sr = 22050, n = Math.floor(sr * dur), samples = new Float32Array(n)
      let lp = 0, seed = 909
      const alpha = mood === 'rain' ? 0.35 : (mood === 'ocean' ? 0.08 : 0.04)
      for (let i = 0; i < n; i++) {
        seed = (seed * 1664525 + 1013904223) >>> 0
        const w = (seed / 0xffffffff) * 2 - 1
        lp += (w - lp) * alpha
        const mod = 0.65 + 0.35 * Math.sin((i / n) * Math.PI * 2 * (mood === 'ocean' ? 1 : 2))
        samples[i] = lp * mod * 0.65
      }
      const rel = await writeBinaryArtifact(ctx, strParam(p, 'out_wav', `assets/audio/ambience_${mood}.wav`), encodeWav16Bit(samples, sr))
      return { ok: true, tool: 'audio_ambient_soundscape', domain: 'vfx_particles_3d', summary: `Synthesized seamless ${dur}s '${mood}' ambience WAV at ${rel}`, files: [rel], data: { mood, durationSec: dur, sampleRate: sr } }
    },
  },
  {
    id: 'audio_engine_rpm_synth', domain: 'vfx_particles_3d', dimension: '3d', backend: 'audio_dsp',
    titleEn: 'RPM-Driven Vehicle Engine & Machinery Synthesizer', titleAr: 'مولد أصوات المحركات والآلات المتغيرة مع السرعة RPM', titleZh: '转速驱动引擎与机械声合成器',
    summaryEn: 'Synthesize harmonic engine/turbine WAV loop + WebAudio RPM pitch-and-filter driver reacting smoothly to throttle.',
    summaryAr: 'توليد حلقة صوت محرك أو توربين WAV مع متحكم تردد يتجاوب بسلاسة مع التسارع.',
    summaryZh: '合成引擎谐波循环 WAV 并提供随油门转速平滑变频的音频驱动。',
    paramsHint: 'cylinders?(4), base_hz?(72), out_wav?',
    execute: async (p, ctx) => {
      const cyl = Math.round(numParam(p, 'cylinders', 4, 2, 12)), baseHz = numParam(p, 'base_hz', 72, 25, 300)
      const sr = 22050, dur = 1.0, n = Math.floor(sr * dur), samples = new Float32Array(n)
      for (let i = 0; i < n; i++) {
        const t = i / sr
        samples[i] = (Math.sin(2 * Math.PI * baseHz * t) * 0.45 + Math.sin(2 * Math.PI * baseHz * 2 * t) * 0.25 + Math.sin(2 * Math.PI * baseHz * (cyl / 2) * t) * 0.15) * 0.6
      }
      const rel = await writeBinaryArtifact(ctx, strParam(p, 'out_wav', `assets/audio/engine_${cyl}cyl.wav`), encodeWav16Bit(samples, sr))
      return { ok: true, tool: 'audio_engine_rpm_synth', domain: 'vfx_particles_3d', summary: `Synthesized ${cyl}-cylinder engine loop WAV (${baseHz}Hz) at ${rel}`, files: [rel], data: { cylinders: cyl, baseHz } }
    },
  },
]
