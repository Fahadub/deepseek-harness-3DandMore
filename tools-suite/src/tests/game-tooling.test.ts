import test from 'node:test'
import assert from 'node:assert/strict'
import { Script } from 'node:vm'
import { apply as injectUI } from '../ui-inject.ts'
import { buildGameGuide } from '../lib/game-build-guide.ts'
import { validateAssetOps, engineRunPassed } from '../lib/engine-contract.ts'
import { keyEvent, validatePlayActions, deliveryGate } from '../lib/playtest-contract.ts'
import { generateSfxWav, SFX_PRESETS } from '../lib/sfx-generate.ts'
import { auditGodotProject } from '../lib/godot-scene-audit.ts'
import { scaffoldGameProject } from '../lib/game-scaffold.ts'
import { buildWorldRealismPlan } from '../lib/world-realism-architect.ts'
import { auditSceneWorld } from '../lib/scene-world-audit.ts'
import { recordCheckpoint, recallContext, compressDigest, runDeepThinkGate, getLedgerStatus } from '../lib/context-memory-loop.ts'
import { runStudioPainter } from '../lib/studio-painter.ts'
import { auditPhysicsAndCamera } from '../lib/physics-camera-audit.ts'
import { runVisualEye } from '../lib/visual-eye.ts'
import { resolveSessionLogFile } from '../tool-guardian.ts'
import { apply as applyTeam } from '../tool-team.ts'
import { apply as applyAssets, setAssetsLinked, setAssetHidden, unhideAllAssets, deleteAssetFile, addFolder, removeFolder } from '../tool-assets.ts'
import { renderPage } from '../lib/web-pages.ts'
import { runCaptured } from '../tool-blender.ts'
import { mkdtemp, mkdir, readFile, writeFile, rm } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'

test('injected editor build-mode script parses, removes TTS/floating dock/duplicate Settings, and includes GLB gallery & engineering protocol', async () => {
  let hook: (html: string) => string = html => html
  injectUI({ effect: (fn: () => unknown) => fn(), webServer: { tapIndex: (fn: typeof hook) => { hook = fn; return () => {} } } } as any)
  const index = hook('<html><body></body></html>')
  assert.equal(hook(index), index, 'a page is changed only once')
  const web = (file: string): Promise<string> => readFile(new URL('../../web/' + file, import.meta.url), 'utf8')
  for (const file of ['chat.css', 'chat-modes.js', 'chat.js']) assert.ok(index.includes(`/tools/web/${file}`), file + ' must be loaded by the page')
  const html = index + await web('chat-modes.js') + await web('chat.js')
  assert.match(html, /game_build_guide/); assert.match(html, /godot_verify/); assert.match(html, /auto_animate/)
  assert.match(html, /tools-assets-modal/); assert.match(html, /dsh-assets-link-cb/)
  assert.match(html, /isNativeMoreMenu/)
  assert.match(html, /Build Mode — Choose Engine or 3D Pipeline/)
  assert.match(html, /构建模式 — 选择引擎或 3D 管线/)
  assert.match(html, /3D Assets — Link & GLB Gallery/)
  assert.match(html, /3D 资产 — 链接与 GLB 模型图库/)
  assert.match(html, /\/tools\/glb-viewer/)
  const viewerHtml = await renderPage('glb-viewer'), viewerScript = await web('model-view.js')
  assert.match(viewerHtml, /\/tools\/web\/glb-viewer\.js/)
  assert.match(viewerScript, /GLTFLoader/)
  assert.match(viewerScript, /ACESFilmicToneMapping/)
  assert.equal(html.includes('tools-tts'), false, 'TTS button must be removed')
  assert.equal(html.includes('استمع للرد'), false, 'Arabic TTS label must be removed')
  assert.equal(html.includes('tools-settings-chip'), false, 'Duplicate Settings chip must be removed')
  assert.equal(html.includes('id="tools-dock"'), false, 'Floating tools dock must be removed')
  const scripts = index.split('<script').slice(1).map(s => s.slice(s.indexOf('>') + 1, s.indexOf('</script>')))
  assert.ok(scripts.length > 0)
  for (const script of [...scripts, await web('chat-modes.js'), await web('chat.js')]) new Script(script)
})

test('guidance adapts engine, dimensions, platforms and never claims verification', () => {
  for (const engine of ['godot', 'three', 'blender', 'solarus', 'mixed', 'unity', 'unreal', 'babylon', 'phaser', 'python']) for (const dimension of ['2d','3d']) {
    const plan = buildGameGuide(engine, dimension, ['mobile', 'tablet', 'web'], 'puzzle')
    assert.equal(plan.genre, 'puzzle'); assert.equal(plan.dimension, dimension)
    assert.ok(plan.device_matrix.every(row => row.verified === false))
    assert.ok(plan.input.some(s => s.includes('pointer')))
    assert.equal(plan.genre_blueprint.detected, 'puzzle_tabletop')
    assert.ok(plan.resources && plan.resources.universal_architecture && plan.resources.blender_capabilities)
  }
  const racing = buildGameGuide('godot', '3d', ['desktop'], 'drift racing cars')
  assert.equal(racing.genre_blueprint.detected, 'racing_vehicle')
  const shooter = buildGameGuide('three', '3d', ['web'], 'tactical FPS shooter')
  assert.equal(shooter.genre_blueprint.detected, 'action_shooter')
  assert.throws(() => buildGameGuide('unknown', '3d', ['web']))
})

test('asset operations reject typos, NaN, destructive ordering and bad arguments', () => {
  for (const ops of [[{op:'typo'}], [{op:'rotate',args:{degrees:NaN}}], [{op:'normalize_size',args:{fit_m:0}}], [{op:'collision',args:{ratio:2}}], [{op:'collision'},{op:'rotate'}], [{op:'decimate',args:[]}], [{op:'collision',args:{suffix:'arbitrary'}}], [{op:'shade_smooth',args:{angle_deg:200}}], [{op:'merge_by_distance',args:{distance:0}}]]) assert.throws(() => validateAssetOps(ops))
  assert.equal(validateAssetOps([{op:'center_xy'},{op:'recalc_normals'},{op:'shade_smooth',args:{angle_deg:35}},{op:'merge_by_distance',args:{distance:0.0005}},{op:'pack_textures'},{op:'rotate',args:{axis:'Z',degrees:90}},{op:'collision',args:{suffix:'-convcol'}}]).length, 7)
})

test('Godot error logs fail even when exit code is zero', () => {
  assert.equal(engineRunPassed({code:0,timedOut:false,out:'SCRIPT ERROR: invalid access'}), false)
  assert.equal(engineRunPassed({code:0,timedOut:false,out:'ERROR: missing resource'}), false)
  assert.equal(engineRunPassed({code:0,timedOut:true,out:''}), false)
  assert.equal(engineRunPassed({code:0,timedOut:false,out:'ready'}), true)
})

test('keyboard and multi-touch contract validates trusted-event parameters', () => {
  assert.deepEqual(keyEvent('KeyW'), {code:'KeyW',key:'w',windowsVirtualKeyCode:87,nativeVirtualKeyCode:87})
  assert.equal(keyEvent('ArrowLeft').windowsVirtualKeyCode, 37)
  validatePlayActions([{type:'touch',phase:'start',points:[{id:1,x:10,y:10},{id:2,x:100,y:100}]},{type:'touch',phase:'end',points:[]}])
  assert.throws(() => validatePlayActions([{type:'key',key:'bad'}]))
  assert.throws(() => validatePlayActions([{type:'wait',ms:Infinity}]))
  assert.throws(() => validatePlayActions([{type:'touch',phase:'start',points:[]}]))
})

test('delivery gate never substitutes screenshot motion or score for behavior', () => {
  const base = { loaderHidden:true,consoleErrors:[],networkFails:[],avgFps:60,hudChecks:[],chaos:[] }
  assert.equal(deliveryGate(base).ok, false)
  assert.equal(deliveryGate({...base,hudChecks:[{ok:false}]}).ok, false)
  assert.equal(deliveryGate({...base,hudChecks:[{ok:true}]}).ok, true)
  assert.equal(deliveryGate({...base,hudChecks:[{ok:true}],chaos:[{verified:false}]}).ok, false)
  assert.equal(deliveryGate({...base,hudChecks:[{ok:true}],avgFps:1}).ok, false)
})

test('engine spawn errors are reported and timed-out processes are stopped', {timeout:15000}, async () => {
  const missing = await runCaptured('dsh-nonexistent-engine-for-test', [], {timeoutMs:1000})
  assert.equal(missing.code, -1)
  const timed = await runCaptured(process.execPath, ['-e','setInterval(()=>{},1000)'], {timeoutMs:100})
  assert.equal(timed.timedOut, true)
})

test('sfx_generate synthesizes valid 16-bit 44.1kHz PCM WAV files offline', async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'dsh-sfx-test-'))
  try {
    assert.ok(SFX_PRESETS.length >= 16)
    for (const preset of ['gunshot', 'footstep_stone', 'pickup_coin', 'explosion']) {
      const outAbs = path.join(root, `${preset}.wav`)
      const res = await generateSfxWav({ preset, outAbs })
      assert.equal(res.ok, true)
      const buf = await readFile(outAbs)
      assert.equal(buf.toString('ascii', 0, 4), 'RIFF')
      assert.equal(buf.toString('ascii', 8, 12), 'WAVE')
      assert.ok(buf.length > 4000, `${preset} wav too small: ${buf.length}`)
    }
    await assert.rejects(() => generateSfxWav({ preset: 'bad_sfx', outAbs: path.join(root, 'x.wav') }))
  } finally { await rm(root, { recursive: true, force: true }) }
})

test('game_scaffold and godot_scene_audit produce clean projects and catch broken refs/actions', async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'dsh-scaf-test-'))
  try {
    const gdir = path.join(root, 'tps')
    const made = await scaffoldGameProject({ template: 'godot-3d-tps', targetDirAbs: gdir, title: 'اختبار 3D' })
    assert.equal(made.ok, true)
    assert.ok(made.created_files.includes('project.godot'))
    const cleanAudit = await auditGodotProject(gdir)
    assert.equal(cleanAudit.ok, true, JSON.stringify(cleanAudit))
    assert.equal(cleanAudit.score_100, 100, JSON.stringify(cleanAudit))

    // Inject an undefined input action + Godot 3 move_and_slide bug and confirm audit catches both
    await writeFile(path.join(gdir, 'scripts/broken.gd'), 'extends CharacterBody3D\nfunc _physics_process(d):\n  if Input.is_action_pressed("missing_action"):\n    move_and_slide(velocity)\n', 'utf8')
    const badAudit = await auditGodotProject(gdir)
    assert.equal(badAudit.ok, false)
    assert.ok(badAudit.errors.some(e => e.code === 'UNDEFINED_INPUT_ACTION'))
    assert.ok(badAudit.errors.some(e => e.code === 'GODOT3_MOVE_AND_SLIDE'))

    // Verify three-3d scaffold bundles local three.module.js
    const tdir = path.join(root, 'web3d')
    const webMade = await scaffoldGameProject({ template: 'three-3d', targetDirAbs: tdir, title: 'Web 3D' })
    assert.equal(webMade.ok, true)
    assert.equal(webMade.local_three_bundled, true)
  } finally { await rm(root, { recursive: true, force: true }) }
})

test('world_realism_architect adapts nature/physics/colors/camera and enforces anti-neon policy', () => {
  const desert = buildWorldRealismPlan({ prompt: 'سباق سيارات في الصحراء والكثبان الرملية', engine: 'godot' })
  assert.equal(desert.biome, 'desert_dunes')
  assert.ok(desert.camera_blueprint.rig.includes('Chase'))
  assert.ok(desert.naming_and_identity_policy.forbidden_cliches.includes('Neon'))
  const snow = buildWorldRealismPlan({ prompt: 'snowy alpine mountain survival', engine: 'three' })
  assert.equal(snow.biome, 'alpine_snow')
  assert.notEqual(snow.natural_pbr_palette.fresh_snow.hex.toLowerCase(), '#ffffff')
  const village = buildWorldRealismPlan({ prompt: 'قرية تراثية جبلية', engine: 'godot' })
  assert.equal(village.biome, 'mediterranean_village')
})

test('scene_world_audit catches floating buildings, steep bridges, missing colliders, overlaps, and neon colors', async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'dsh-world-audit-'))
  try {
    // 1) Clean scaffolded Godot project passes with 100/100
    const cleanDir = path.join(root, 'clean')
    await scaffoldGameProject({ template: 'godot-3d-tps', targetDirAbs: cleanDir, title: 'وادي الصخور' })
    const cleanRes = await auditSceneWorld(cleanDir)
    assert.equal(cleanRes.ok, true, JSON.stringify(cleanRes))
    assert.equal(cleanRes.realism_score_100, 100, JSON.stringify(cleanRes))

    // 2) Defective Godot project triggers every realism & structural check
    const badDir = path.join(root, 'bad')
    await writeFile(path.join(root, 'tmp'), 'ok') // ensure dir exists
    await scaffoldGameProject({ template: 'godot-3d-tps', targetDirAbs: badDir, title: 'Neon Racer' })
    const badTscn = [
      '[gd_scene format=3]',
      '[sub_resource type="StandardMaterial3D" id="M1"]',
      'albedo_color = Color(1.0, 0.0, 0.95, 1.0)',
      '[node name="World" type="Node3D"]',
      '[node name="BuildingA" type="MeshInstance3D" parent="."]',
      'transform = Transform3D(1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 4.5, 0)',
      '[node name="BuildingB" type="MeshInstance3D" parent="."]',
      'transform = Transform3D(1, 0, 0, 0, 1, 0, 0, 0, 1, 0.5, 0.0, 0.2)',
      '[node name="SteepBridge" type="StaticBody3D" parent="."]',
      // ~45 degree tilt around X: yy = 0.707
      'transform = Transform3D(1, 0, 0, 0, 0.707, -0.707, 0, 0.707, 0.707, 10, 0, 0)',
    ].join('\n')
    await writeFile(path.join(badDir, 'scenes/main.tscn'), badTscn, 'utf8')
    const badRes = await auditSceneWorld(badDir)
    assert.equal(badRes.ok, false)
    assert.ok(badRes.errors.some(e => e.code === 'FLOATING_STRUCTURE'), JSON.stringify(badRes.errors))
    assert.ok(badRes.errors.some(e => e.code === 'MISSING_SOLID_COLLIDER'), JSON.stringify(badRes.errors))
    assert.ok(badRes.errors.some(e => e.code === 'BRIDGE_ANGLE_TOO_STEEP'), JSON.stringify(badRes.errors))
    assert.ok(badRes.errors.some(e => e.code === 'BUILDING_INTERPENETRATION'), JSON.stringify(badRes.errors))
    assert.ok(badRes.warnings.some(w => w.code === 'UNNATURAL_NEON_ALBEDO'), JSON.stringify(badRes.warnings))
    assert.ok(badRes.warnings.some(w => w.code === 'CLICHE_NEON_TITLE'), JSON.stringify(badRes.warnings))
  } finally { await rm(root, { recursive: true, force: true }) }
})

test('context_loop: 5M lossless hierarchical checkpoints, BM25 recall, digest compression & 6-axis deep_think gate', async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'dsh-ctx-loop-'))
  try {
    // 1) Shallow reasoning must be flagged by deep_think gate
    const weak = await runDeepThinkGate(root, { goal: 'Build car game', genre: 'racing', engine: 'godot', physics_invariants: 'basic' })
    assert.equal(weak.ok, true)
    assert.equal(weak.passed, false)
    assert.ok(weak.missing_axes.length >= 4)

    // 2) Rigorous 6-axis reasoning passes gate and pins architecture + risks
    const strong = await runDeepThinkGate(root, {
      goal: 'Alpine Rally 3D with natural lighting, AI rivals, cockpit camera & mobile/desktop controls',
      genre: 'racing',
      engine: 'godot',
      physics_invariants: 'Fixed 60Hz VehicleBody3D with low CoM (-0.42), slope gravity uphill/downhill torque, speed-sensitive Ackermann steer, AI headway safeGap=6+speed*0.48.',
      visual_and_reflections: 'Natural alpine daylight palette, ACESFilmic tone mapping, matte asphalt roughness=0.86 envMapIntensity=0.30, zero clearcoat glare or white emissive walls.',
      camera_and_cockpit: 'Speed-scaled chase distance 5.4->7.6m & FOV 64->80; cockpit camera near=0.05m, transparent windshield, slope-aligned forward pitch.',
      collision_and_slopes: 'Solid CollisionShape3D on all cars, barriers, buildings, bridges (<=18 deg), zero penetration between vehicles or players.',
      controls_mobile_desktop: 'Desktop WASD/Arrows + C camera + blur reset; auto-adaptive mobile touch steering & gas/brake pedals with pointerId capture.',
      vision_verification_plan: 'Capture desktop race, mobile viewport, cockpit interior, AI cornering, slope climb & run render_audit + physics_and_camera_audit.',
      risks: ['AI yaw rail-snap overwrite', 'HUD text overlap on mobile'],
    })
    assert.equal(strong.passed, true, JSON.stringify(strong))
    assert.ok(strong.reasoning_depth_score >= 90)

    // 3) Multi-loop lossless checkpointing & BM25 topic recall
    const cp1 = await recordCheckpoint(root, {
      phase: 'world_and_vehicles',
      summary: 'Built Alpine valley roads, 3 stone bridges, player rally car with cockpit camera, and 4 AI rivals.',
      rawTokensAbsorbed: 120_000,
      facts: [
        { shard: 'world_map', key: 'bridge_north', summary: 'North stone arch bridge at z=-112m, width 5.2m, max slope 12 deg, solid parapets', tags: ['bridge', 'slope'], priority: 'critical' },
        { shard: 'bugs_fixed', key: 'ai_crabwalk', summary: 'Removed tangent yaw overwrite in ai_vehicle so rivals steer smoothly with speed headway', tags: ['ai', 'vehicle'], priority: 'high' },
        { shard: 'assets', key: 'rally_car_glb', summary: 'assets/cars/rally.glb 1.85x1.32x4.30m, 14200 tris, transparent windshield', tags: ['car', 'cockpit'], priority: 'high' },
      ],
      completed: ['Terrain', 'Bridges', 'AI vehicles'],
      nextActions: ['Run render_audit on cockpit view', 'Test mobile controls'],
    })
    assert.equal(cp1.ok, true)
    assert.ok(cp1.effective_context_multiplier >= 5, 'Expected >=5x compression: ' + JSON.stringify(cp1))

    const recalled = await recallContext(root, { query: 'bridge slope north arch', maxTokens: 600 })
    assert.equal(recalled.ok, true)
    assert.ok(recalled.facts.some(f => f.key === 'bridge_north'), JSON.stringify(recalled.facts))

    const digest = await compressDigest(root, 1200)
    assert.equal(digest.ok, true)
    assert.match(digest.digest, /bridge_north/)
    assert.match(digest.digest, /5M-CONTEXT LOSSLESS DIGEST/)

    const st = await getLedgerStatus(root)
    assert.equal(st.virtual_context_capacity_tokens, 5_000_000)
    assert.ok(st.total_facts >= 4)
  } finally { await rm(root, { recursive: true, force: true }) }
})

test('studio_painter: paints Harv-grade PBR surface triplet, water pack, landscape, masked building facade, cartoon sprite & custom canvas', async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'dsh-painter-test-'))
  try {
    // 1) PBR Nature Surface (Albedo + Normal + Roughness)
    const pbr = await runStudioPainter({ mode: 'pbr_nature_surface', style: 'cobblestone', outAbs: path.join(root, 'tex/cobble.png'), size: 256 }, root)
    assert.equal(pbr.ok, true, JSON.stringify(pbr))
    const pbrFiles = pbr.files as Record<string, string>
    assert.ok(pbrFiles.albedo && pbrFiles.normal && pbrFiles.roughness)
    assert.ok((await readFile(path.join(root, pbrFiles.normal))).byteLength > 200)
    assert.ok(((pbr.qa as Record<string, number>).harmony_score_100 ?? 0) >= 80)

    // 2) Water Pack (Alpine Lake turquoise)
    const wat = await runStudioPainter({ mode: 'water_pack', style: 'alpine_lake', outAbs: path.join(root, 'tex/lake.png'), size: 256 }, root)
    assert.equal(wat.ok, true, JSON.stringify(wat))

    // 3) Landscape Scene (Alpine Valley with atmospheric mountains & snow caps)
    const land = await runStudioPainter({ mode: 'landscape_scene', style: 'alpine_valley', outAbs: path.join(root, 'art/valley.png'), width: 512, height: 288 }, root)
    assert.equal(land.ok, true, JSON.stringify(land))
    assert.equal((land.qa as Record<string, number>).neon_pixel_pct, 0)

    // 4) Building Facade (Modern glass tower with strictly masked emissive)
    const fac = await runStudioPainter({ mode: 'building_facade', style: 'modern_glass_tower', outAbs: path.join(root, 'tex/tower.png'), size: 256 }, root)
    assert.equal(fac.ok, true, JSON.stringify(fac))
    assert.ok((fac.files as Record<string, string>).emissive)

    // 5) Cel-Shaded Cartoon Sprite + Custom Canvas
    const spr = await runStudioPainter({ mode: 'cartoon_sprite', style: 'character_hero', outAbs: path.join(root, 'sprites/hero.png'), size: 256 }, root)
    assert.equal(spr.ok, true, JSON.stringify(spr))
    assert.ok(((spr.qa as Record<string, number>).alpha_coverage_pct ?? 0) > 15)

    const cust = await runStudioPainter({
      mode: 'custom_canvas',
      outAbs: path.join(root, 'art/custom.png'),
      width: 320,
      height: 180,
      canvasSpec: {
        bg_color: '#2a7fc4',
        layers: [
          { type: 'sky_gradient', top: '#2a7fc4', bottom: '#bce6f2', y0: 0, y1: 0.7 },
          { type: 'mountain_range', base_y: 0.75, amp: 0.25, fill: '#5c7d96' },
          { type: 'rounded_rect', x: 0.35, y: 0.55, w: 0.3, h: 0.3, radius: 6, fill: '#ddd0b8', stroke: '#3a2b20' },
        ],
      },
    }, root)
    assert.equal(cust.ok, true, JSON.stringify(cust))
  } finally { await rm(root, { recursive: true, force: true }) }
})

test('physics_and_camera_audit: catches real reflection, AI crab-walk, cockpit & mobile bugs, and passes upgraded scaffolds', async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'dsh-physcam-'))
  try {
    // 1) Upgraded Three.js & Godot Vehicle scaffolds pass with ZERO errors
    const threeDir = path.join(root, 'three-ok')
    await scaffoldGameProject({ template: 'three-3d', targetDirAbs: threeDir, title: 'وادي الألب' })
    const threeAudit = await auditPhysicsAndCamera(threeDir)
    assert.equal(threeAudit.ok, true, JSON.stringify(threeAudit))
    assert.equal(threeAudit.detected.has_mobile_touch_controls, true)
    assert.equal(threeAudit.detected.has_aces_tonemapping, true)

    const vehDir = path.join(root, 'veh-ok')
    await scaffoldGameProject({ template: 'godot-3d-vehicle', targetDirAbs: vehDir, title: 'سباق المرتفعات' })
    const vehAudit = await auditPhysicsAndCamera(vehDir, { genre: 'racing' })
    assert.equal(vehAudit.ok, true, JSON.stringify(vehAudit))
    assert.equal(vehAudit.detected.has_cockpit_camera, true)
    assert.equal(vehAudit.detected.has_ai_vehicle, true)

    // 2) Intentionally defective project reproducing night-supra-race bugs MUST trigger every check!
    const badDir = path.join(root, 'bad-race')
    await mkdir(path.join(badDir, 'src'), { recursive: true })
    await writeFile(path.join(badDir, 'src/road.js'), `
      import * as THREE from 'three';
      export const asphaltMat = new THREE.MeshPhysicalMaterial({ clearcoat: 0.55, roughness: 0.4, envMapIntensity: 0.85 });
      const spot = new THREE.SpotLight(0xffb066, 0, 52); spot.intensity = 980;
    `)
    await writeFile(path.join(badDir, 'src/city.js'), `
      const mat = new THREE.MeshStandardMaterial({ emissive: 0xffffff, emissiveIntensity: 1.0 });
      mat.onBeforeCompile = (s) => {};
    `)
    await writeFile(path.join(badDir, 'src/aiDriver.js'), `
      export class AIDriver {
        update(dt) { this.yaw += 0.1 * dt; this._updateTransform(); }
        _updateTransform() { this.yaw = Math.atan2(frame.tangent.x, frame.tangent.z); }
      }
    `)
    await writeFile(path.join(badDir, 'src/camera.js'), `
      const cam = new THREE.PerspectiveCamera(60, 1.7, 0.5, 500);
      function cockpit(car) { this._lookTarget.y = car.bodyY + 0.55; }
    `)
    await writeFile(path.join(badDir, 'src/input.js'), `
      window.addEventListener('keydown', () => {});
    `)
    const badAudit = await auditPhysicsAndCamera(badDir, { genre: 'racing' })
    assert.equal(badAudit.ok, false)
    const codes = new Set(badAudit.issues.map(i => i.code))
    for (const reqCode of [
      'ROAD_CLEARCOAT_GLARE',
      'WHITE_EMISSIVE_SHADER_RISK',
      'EXTREME_SPOTLIGHT_BANDING',
      'AI_YAW_OVERWRITE_CRABWALK',
      'COCKPIT_IGNORES_SLOPE_PITCH',
      'COCKPIT_NEAR_CLIP_TOO_LARGE',
      'MISSING_MOBILE_TOUCH_CONTROLS',
      'MISSING_BLUR_INPUT_RESET',
    ]) {
      assert.ok(codes.has(reqCode), `Expected ${reqCode} in ${JSON.stringify([...codes])}`)
    }
  } finally { await rm(root, { recursive: true, force: true }) }
})

test('physics_and_camera_audit: catches SkinnedMesh sinking, 1x1 terrain slabs, double-multiplied black grass, waist gap, backwards lights, jitter & %20 URL bug', async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'dsh-forensic-'))
  try {
    await mkdir(path.join(root, 'src'), { recursive: true })
    await writeFile(path.join(root, 'src/assets.js'), `
      export function groundAsset(root) {
        const box = new THREE.Box3().setFromObject(root);
        root.position.y -= box.min.y;
        root.traverse(n => { if (n.isSkinnedMesh) n.castShadow = true; });
        const mixer = new THREE.AnimationMixer(root);
        return mixer;
      }
    `)
    await writeFile(path.join(root, 'src/world.js'), `
      const h = terrainHeight(10, 20);
      const plaza = new THREE.PlaneGeometry(40, 30);
      plaza.rotateX(-Math.PI / 2);
      const mesh = new THREE.Mesh(plaza, mat);
      mesh.position.set(10, h + 0.05, 20);
    `)
    await writeFile(path.join(root, 'src/grass.js'), `
      const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 });
      const inst = new THREE.InstancedMesh(bladeGeo, mat, 10000);
      inst.setColorAt(0, new THREE.Color('#4f6a38'));
    `)
    await writeFile(path.join(root, 'src/character.js'), `
      const torso = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.34, 0.24), mat);
      torso.position.y = 0.34;
      const pelvis = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.16, 0.22), mat);
      pelvis.position.y = 0.04;
    `)
    await writeFile(path.join(root, 'src/CarController.js'), `
      export class CarController {
        constructor() {
          const coneGeo = new THREE.ConeGeometry(2.4, 27, 16, 1, true);
          coneGeo.translate(0, -13.5, 0);
          coneGeo.rotateX(-Math.PI / 2);
          this.cone = new THREE.Mesh(coneGeo, mat);
          this.spot.target.position.set(0, 0.2, -30);
          this.group = new THREE.Group();
        }
        fixedUpdate(dt) { this.st.z -= this.st.speed * dt; }
        update(dt) { const st = this.st; this.group.position.set(st.x, st.y, st.z); }
      }
    `)
    await writeFile(path.join(root, 'src/VehiclePhysics.js'), `
      export class VehiclePhysics {
        step(dt, vx, vy, steer) {
          const uSafe = Math.max(Math.abs(vx), 0.75);
          return Math.atan2(vy, uSafe) - steer;
        }
      }
    `)
    await writeFile(path.join(root, 'src/rivals.js'), `
      export function updateRival(r, dt) {
        const side = r.lateral >= 0 ? -1 : 1;
        r.offsetBias = side * 2.6;
        const latVel = (r.lateral - prevLat) / dt;
        r.yaw = Math.atan2(latVel, r.speed);
      }
    `)
    await writeFile(path.join(root, 'src/loader.js'), `
      const dir = new URL('./assets', import.meta.url).pathname;
    `)

    const audit = await auditPhysicsAndCamera(root, { genre: 'racing' })
    assert.equal(audit.ok, false)
    const codes = new Set(audit.issues.map(i => i.code))
    for (const reqCode of [
      'SKINNED_MESH_GROUNDING_TRAP',
      'RIGID_FLAT_PLANE_ON_TERRAIN',
      'DOUBLE_COLOR_MULTIPLY_BLACKOUT',
      'DISJOINT_PROCEDURAL_BODY_GAP',
      'INVERTED_HEADLIGHT_CONE_DIRECTION',
      'AI_OFFSET_FLIP_JITTER',
      'UNINTERPOLATED_FIXED_STEP_JITTER',
      'LOW_SPEED_TIRE_JITTER_RISK',
      'WINDOWS_URL_PATHNAME_ENCODING_BUG',
    ]) {
      assert.ok(codes.has(reqCode), `Expected ${reqCode} in ${JSON.stringify([...codes])}`)
    }
  } finally { await rm(root, { recursive: true, force: true }) }
})

test('visual_eye: 5-layer offline programmatic vision analyzes real PNG and catches 3D scene_probe defects with zero external APIs', async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'dsh-viseye-'))
  try {
    const imgAbs = path.join(root, 'valley.png')
    const painted = await runStudioPainter({ mode: 'landscape_scene', style: 'alpine_valley', outAbs: imgAbs, width: 512, height: 288 }, root)
    assert.equal(painted.ok, true)

    // 1) Clean natural scene passes with 6x4 semantic grid (24 zones) + 44x18 ASCII vision map
    const clean = await runVisualEye({ imageAbs: imgAbs, context: 'terrain' }) as any
    assert.equal(clean.ok, true, JSON.stringify(clean))
    assert.equal(clean.summary.errors, 0, JSON.stringify(clean.issues))
    assert.ok(Array.isArray(clean.semantic_grid_6x4) && clean.semantic_grid_6x4.length === 24)
    assert.ok(Array.isArray(clean.ascii_vision?.color_map) && clean.ascii_vision.color_map.length === 18)
    assert.ok(Array.isArray(clean.ascii_vision?.luma_map) && clean.ascii_vision.luma_map.length === 18)
    assert.ok(clean.visual_score_100 >= 85)

    // 2) Scene probe fusion catches sinking, inverted lights, rival jitter, mobile HUD overlap & GLB spam
    const probed = await runVisualEye({
      imageAbs: imgAbs,
      context: 'gameplay',
      sceneProbe: {
        ground_y: 4.0,
        player_feet_y: 3.1,
        light_forward_dot: -0.96,
        yaw_rates: [0.45, -0.5, 0.42, -0.48, 0.52, -0.44],
        mobile_overlaps: ['minimap<->brake'],
        glb_count: 42,
      },
    }) as any
    assert.equal(probed.ok, false)
    assert.equal(probed.summary.verdict, 'FAIL_VISUAL_DEFECTS')
    assert.ok(probed.summary.errors >= 4)
    const codes = new Set((probed.issues as Array<{ code: string }>).map(d => d.code))
    for (const c of ['PLAYER_SUNK_BELOW_GROUND', 'INVERTED_LIGHT_DIRECTION', 'VEHICLE_MOVEMENT_JITTER', 'MOBILE_HUD_OVERLAP', 'ASSET_LIBRARY_OVER_DUMP']) {
      assert.ok(codes.has(c), `Expected ${c} in ${JSON.stringify([...codes])}`)
    }
  } finally { await rm(root, { recursive: true, force: true }) }
})

test('guardian resolves v4 session logs and parallel_team enforces <=4 quota-protection cap', async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'dsh-guard-team-'))
  try {
    // 1) resolveSessionLogFile prefers session.v4.jsonl.zstd and falls back to session.jsonl.zstd
    const dV4 = path.join(root, 's-v4')
    await mkdir(dV4, { recursive: true })
    await writeFile(path.join(dV4, 'session.v4.jsonl.zstd'), 'stub-v4')
    const rV4 = await resolveSessionLogFile(dV4)
    assert.ok(rV4 && rV4.path.endsWith('session.v4.jsonl.zstd'))

    const dLegacy = path.join(root, 's-legacy')
    await mkdir(dLegacy, { recursive: true })
    await writeFile(path.join(dLegacy, 'session.jsonl.zstd'), 'stub-legacy')
    const rLegacy = await resolveSessionLogFile(dLegacy)
    assert.ok(rLegacy && rLegacy.path.endsWith('session.jsonl.zstd'))

    // 2) parallel_team blocks launching >4 specialists (preventing 12-agent HTTP 402 quota wipeouts)
    const reg: any[] = []
    applyTeam({ tools: { register: (t: any) => { reg.push(t); return () => {} } } } as any)
    const pt = reg.find(t => t.name === 'parallel_team')
    assert.ok(pt)
    await assert.rejects(
      () => pt.execute({
        objective: 'Build huge game',
        tasks: [
          { role: 'frontend', task: 'a' },
          { role: 'backend', task: 'b' },
          { role: 'gameengine', task: 'c' },
          { role: 'testing', task: 'd' },
          { role: 'security', task: 'e' },
        ],
      }, {}),
      /capped at 4 concurrent specialists/i,
    )
  } finally { await rm(root, { recursive: true, force: true }) }
})

test('local_assets enforces strict opt-in (unlinked by default), skips hidden GLBs, and safely deletes inside registered folders', async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'dsh-assets-optin-'))
  const prevToolsDir = process.env.DSH_TOOLS_DIR
  process.env.DSH_TOOLS_DIR = path.join(root, '.tools-state')
  const packDir = path.join(root, 'custom-pack')
  try {
    await mkdir(packDir, { recursive: true })
    const glbA = path.join(packDir, 'hero_knight.glb')
    const glbB = path.join(packDir, 'skip_box.glb')
    await writeFile(glbA, Buffer.from('glTF-stub-A'))
    await writeFile(glbB, Buffer.from('glTF-stub-B'))
    await addFolder(packDir)

    const reg: any[] = []
    applyAssets({ tools: { register: (t: any) => { reg.push(t); return () => {} } } } as any)
    const la = reg.find(t => t.name === 'local_assets')
    assert.ok(la)

    // 1) Default state: unlinked -> AI gets allowed=false and empty folders!
    const denied = await la.execute({ query: 'hero' })
    assert.equal(denied.linked, false)
    assert.equal(denied.allowed, false)
    assert.deepEqual(denied.folders, [])

    // 2) Explicitly requested by user -> allowed even when unlinked
    const explicit = await la.execute({ query: 'hero_knight', user_explicitly_requested: true })
    assert.equal(explicit.allowed, true)
    assert.ok(explicit.folders.some((f: any) => f.matches.some((m: any) => m.name === 'hero_knight.glb')))

    // 3) Linked ON + Hide glbB -> AI sees glbA and SKIPS hidden glbB!
    await setAssetsLinked(true)
    await setAssetHidden(glbB, true)
    const linkedRes = await la.execute({ kind: 'model' })
    assert.equal(linkedRes.linked, true)
    assert.equal(linkedRes.allowed, true)
    const names = linkedRes.folders.flatMap((f: any) => f.matches.map((m: any) => m.name))
    assert.ok(names.includes('hero_knight.glb'))
    assert.equal(names.includes('skip_box.glb'), false, 'Hidden GLB must be excluded from AI')

    // 4) Delete glbB inside registered folder succeeds; outside path is blocked!
    await unhideAllAssets()
    const delRes = await deleteAssetFile(glbB)
    assert.equal(delRes.ok, true)
    await assert.rejects(() => deleteAssetFile(path.join(root, 'outside.glb')), /خارج مجلدات الأصول/)
    await removeFolder(packDir)
  } finally {
    if (prevToolsDir === undefined) delete process.env.DSH_TOOLS_DIR
    else process.env.DSH_TOOLS_DIR = prevToolsDir
    await rm(root, { recursive: true, force: true })
  }
})
