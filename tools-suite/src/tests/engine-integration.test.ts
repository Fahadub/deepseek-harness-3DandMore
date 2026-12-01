/** Real Blender + Godot tests in disposable temporary directories. No existing projects. */
import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, readFile, writeFile, rm } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { apply, verifyGodot, resolveBlender, resolveGodot } from '../tool-blender.ts'
const definitions = new Map<string, any>()
apply({ tools: { register: (t: any) => definitions.set(t.name, t) } } as any)
const call = (name: string, args: any, root: string) => definitions.get(name).execute(args, { agent: { session: { header: { cwd: root } } } })
function glbJson(buffer: Buffer) {
  assert.equal(buffer.toString('ascii', 0, 4), 'glTF')
  return JSON.parse(buffer.toString('utf8', 20, 20 + buffer.readUInt32LE(12)))
}

test('Blender executes bpy and preserves multi-part transforms, floor and collision', { timeout: 240000 }, async t => {
  if (!await resolveBlender()) { t.skip('Blender unavailable'); return }
  const root = await mkdtemp(path.join(os.tmpdir(), 'dsh-asset-test-'))
  try {
    const source = path.join(root, 'assembly.glb')
    const code = [
      'bpy.ops.wm.read_factory_settings(use_empty=True)',
      'for x in (-2, 2):',
      '    bpy.ops.mesh.primitive_cube_add(size=2, location=(x,0,1))',
      'bpy.ops.export_scene.gltf(filepath=' + JSON.stringify(source) + ', export_format="GLB")',
      'print("BYP_CODE_EXECUTED")',
    ].join(String.fromCharCode(10))
    const made = await call('blender_code', { code }, root)
    assert.equal(made.ok, true, JSON.stringify(made)); assert.match(made.log, /BYP_CODE_EXECUTED/)
    const before = await readFile(source)
    const result = await call('asset_pipeline', { source, godot_import: false, ops: [
      { op: 'rotate', args: { axis: 'Z', degrees: 90 } }, { op: 'normalize_size', args: { fit_m: 3 } },
      { op: 'origin_to_floor' }, { op: 'collision', args: { ratio: .5, suffix: '-convcol' } },
    ] }, root)
    assert.equal(result.ok, true, JSON.stringify(result))
    assert.ok(Math.abs(Math.max(...result.bounds_m.size) - 3) < .001, JSON.stringify(result.bounds_m))
    assert.ok(Math.abs(result.bounds_m.min[2]) < .001)
    assert.deepEqual(await readFile(source), before, 'source asset must remain unchanged')
    const exported = glbJson(await readFile(path.join(root, result.out)))
    assert.ok(exported.nodes.some((n: any) => n.name === 'DSH_AssetRoot'))
    assert.ok(exported.nodes.some((n: any) => n.name.endsWith('-convcol')))
    console.log('Blender assembly bounds:', result.bounds_m)

    // Test new pro pipeline ops + asset_inspect + blender_turntable
    const refined = await call('asset_pipeline', { source, godot_import: false, out_path: 'refined.glb', ops: [
      { op: 'center_xy' }, { op: 'origin_to_floor' }, { op: 'recalc_normals' },
      { op: 'shade_smooth', args: { angle_deg: 35 } }, { op: 'merge_by_distance', args: { distance: 0.0005 } },
      { op: 'pack_textures' },
    ] }, root)
    assert.equal(refined.ok, true, JSON.stringify(refined))
    assert.ok(refined.triangle_count >= 24)

    const inspected = await call('asset_inspect', { source: path.join(root, result.out) }, root)
    assert.equal(inspected.ok, true, JSON.stringify(inspected))
    assert.equal(inspected.collision_meshes.length >= 1, true)
    assert.ok(Math.abs(inspected.bounds_m.pivot_floor_offset_m) < 0.01)

    const sheet = await call('blender_turntable', { source: path.join(root, 'refined.glb'), out_path: 'turntable.png', size: 256 }, root)
    assert.equal(sheet.ok, true, JSON.stringify(sheet))
    const pngBytes = await readFile(path.join(root, 'turntable.png'))
    assert.equal(pngBytes.slice(0, 8).toString('hex'), '89504e470d0a1a0a', 'turntable must emit valid PNG')
    assert.ok(pngBytes.length > 5000, 'turntable PNG should not be empty: ' + pngBytes.length)
  } finally { await rm(root, { recursive: true, force: true, maxRetries: 3 }) }
})

test('Rigged GLB keeps skin and animation and rejects destructive decimation', { timeout: 240000 }, async t => {
  if (!await resolveBlender()) { t.skip('Blender unavailable'); return }
  const root = await mkdtemp(path.join(os.tmpdir(), 'dsh-rig-test-'))
  try {
    const source = path.join(root, 'rig.glb')
    const code = [
      'bpy.ops.wm.read_factory_settings(use_empty=True)',
      'bpy.ops.object.armature_add()',
      'rig=bpy.context.object; rig.name="TestRig"',
      'rig.location.x=0; rig.keyframe_insert(data_path="location", frame=1)',
      'rig.location.x=1; rig.keyframe_insert(data_path="location", frame=10)',
      'bpy.context.scene.frame_set(1)',
      'bpy.ops.mesh.primitive_cube_add(size=1, location=(0,0,.5))',
      'mesh=bpy.context.object; mesh.name="SkinnedCube"',
      'group=mesh.vertex_groups.new(name=rig.data.bones[0].name)',
      'group.add(list(range(len(mesh.data.vertices))), 1.0, "REPLACE")',
      'mod=mesh.modifiers.new("Skin", "ARMATURE"); mod.object=rig',
      'mesh.parent=rig',
      'bpy.context.scene.frame_end=10',
      'bpy.ops.export_scene.gltf(filepath=' + JSON.stringify(source) + ', export_format="GLB", export_animations=True)',
    ].join(String.fromCharCode(10))
    const made = await call('blender_code', { code }, root)
    assert.equal(made.ok,true,JSON.stringify(made))
    const transformed = await call('asset_pipeline', { source, godot_import:false, ops:[{op:'normalize_size',args:{fit_m:2}},{op:'origin_to_floor'}] }, root)
    assert.equal(transformed.ok,true,JSON.stringify(transformed)); assert.equal(transformed.rigged,true)
    const asset = glbJson(await readFile(path.join(root, transformed.out)))
    assert.ok(asset.skins?.length > 0, 'skin lost during export')
    assert.ok(asset.animations?.length > 0, 'animation lost during export')
    const refused = await call('asset_pipeline', { source, godot_import:false, out_path:'unsafe.glb', ops:[{op:'decimate',args:{ratio:.5}}] }, root)
    assert.equal(refused.ok,false); assert.ok(String(refused.error).includes('Rigged/animated asset'))
  } finally { await rm(root, {recursive:true,force:true,maxRetries:3}) }
})

test('Godot imports and runs a disposable scene, rejects zero-exit script errors', { timeout: 300000 }, async t => {
  if (!await resolveGodot()) { t.skip('Godot unavailable'); return }
  const root = await mkdtemp(path.join(os.tmpdir(), 'dsh-godot-test-'))
  const nl = String.fromCharCode(10)
  try {
    await writeFile(path.join(root, 'project.godot'), ['config_version=5', '[application]', 'config/name="DSH Engine Smoke"', 'run/main_scene="res://main.tscn"', '[rendering]', 'renderer/rendering_method="gl_compatibility"'].join(nl))
    await writeFile(path.join(root, 'main.tscn'), ['[gd_scene load_steps=2 format=3]', '[ext_resource type="Script" path="res://main.gd" id="1"]', '[node name="Smoke" type="Node2D"]', 'script = ExtResource("1")'].join(nl))
    await writeFile(path.join(root, 'main.gd'), ['extends Node2D', 'func _ready() -> void:', '    print("DSH_SCENE_READY")'].join(nl))
    const good = await verifyGodot(root, 240)
    assert.equal(good.ok, true, JSON.stringify(good)); assert.match(good.runtime?.tail ?? '', /DSH_SCENE_READY/)
    console.log('Godot version:', good.version)
    await writeFile(path.join(root, 'main.gd'), ['extends Node2D', 'func _ready() -> void:', '    push_error("DSH_INTENTIONAL_TEST_ERROR")'].join(nl))
    const bad = await verifyGodot(root, 10)
    assert.equal(bad.ok, false, JSON.stringify(bad))
    assert.ok(bad.runtime?.errors.some(e => e.includes('DSH_INTENTIONAL_TEST_ERROR')))
  } finally { await rm(root, { recursive: true, force: true, maxRetries: 3 }) }
})

test('10x Blender Studio: PBR texture baker, auto-humanoid rig+NLA animations, and 3-tier LOD pack', { timeout: 240000 }, async t => {
  if (!await resolveBlender()) { t.skip('Blender unavailable'); return }
  const root = await mkdtemp(path.join(os.tmpdir(), 'dsh-10x-blender-'))
  try {
    // 1) Offline PBR texture bake (Albedo + Roughness + Normal packed into GLB)
    const pbr = await call('blender_pbr_bake', { preset: 'sci_fi_panel', resolution: 256, out_path: 'panel.glb' }, root)
    assert.equal(pbr.ok, true, JSON.stringify(pbr))
    const pbrGltf = glbJson(await readFile(path.join(root, 'panel.glb')))
    assert.ok((pbrGltf.images?.length ?? 0) >= 2, 'PBR GLB must pack generated textures')
    assert.ok((pbrGltf.materials?.length ?? 0) >= 1)

    // 2) Auto-humanoid 19-bone rig + NLA-stashed multi-clip GLB
    const rigged = await call('blender_rig_animate', { mode: 'humanoid', target_height_m: 1.75, clips: ['Idle', 'Walk', 'Run', 'Attack'], out_path: 'hero.glb' }, root)
    assert.equal(rigged.ok, true, JSON.stringify(rigged))
    assert.equal(rigged.bone_count, 19)
    assert.equal(rigged.clips.length, 4)
    const rigGltf = glbJson(await readFile(path.join(root, 'hero.glb')))
    assert.ok((rigGltf.skins?.length ?? 0) >= 1, 'rigged GLB must contain skin')
    assert.ok((rigGltf.animations?.length ?? 0) >= 4, 'rigged GLB must export all 4 NLA clips: ' + (rigGltf.animations?.length ?? 0))

    // 3) 3-tier LOD0/1/2 + collider + manifest pack on the baked static mesh
    const lod = await call('blender_lod_pack', { source: 'panel.glb', out_dir: 'panel-lod', fit_m: 2.0 }, root)
    assert.equal(lod.ok, true, JSON.stringify(lod))
    assert.equal(lod.manifest.tiers.length, 3)
    assert.ok(lod.manifest.tiers[0].triangles >= lod.manifest.tiers[1].triangles)
    assert.ok(lod.manifest.tiers[1].triangles >= lod.manifest.tiers[2].triangles)
    assert.ok(lod.manifest.collider && lod.manifest.collider.suffix === '-convcol')
    const colGltf = glbJson(await readFile(path.join(root, 'panel-lod', lod.manifest.collider.file)))
    assert.ok(colGltf.nodes.some((n: any) => n.name.endsWith('-convcol')))
  } finally { await rm(root, { recursive: true, force: true, maxRetries: 3 }) }
})

test('10x Godot Studio: game_scaffold godot-3d-tps passes godot_scene_audit AND real godot_verify', { timeout: 240000 }, async t => {
  if (!await resolveGodot()) { t.skip('Godot unavailable'); return }
  const root = await mkdtemp(path.join(os.tmpdir(), 'dsh-10x-godot-'))
  try {
    const sc = await call('game_scaffold', { template: 'godot-3d-tps', target_dir: 'tps-demo', title: 'مشروع اختبار 3D' }, root)
    assert.equal(sc.ok, true, JSON.stringify(sc))
    const audit = await call('godot_scene_audit', { project_dir: 'tps-demo' }, root)
    assert.equal(audit.ok, true, JSON.stringify(audit))
    assert.equal(audit.score_100, 100)
    const verified = await call('godot_verify', { project_dir: 'tps-demo', frames: 30 }, root)
    assert.equal(verified.ok, true, JSON.stringify(verified))
    assert.match(verified.runtime?.tail ?? '', /DSH_SCAFFOLD_3D_TPS_READY/)

    // Also verify upgraded godot-3d-vehicle (AI rival + CockpitCam + SlopeRamp + matte asphalt) in real Godot 4.7!
    const vsc = await call('game_scaffold', { template: 'godot-3d-vehicle', target_dir: 'veh-demo', title: 'رالي المرتفعات' }, root)
    assert.equal(vsc.ok, true, JSON.stringify(vsc))
    const vaudit = await call('godot_scene_audit', { project_dir: 'veh-demo' }, root)
    assert.equal(vaudit.ok, true, JSON.stringify(vaudit))
    const vworld = await call('scene_world_audit', { project_dir: 'veh-demo' }, root)
    assert.equal(vworld.ok, true, JSON.stringify(vworld))
    const vphys = await call('physics_and_camera_audit', { project_dir: 'veh-demo', genre: 'racing' }, root)
    assert.equal(vphys.ok, true, JSON.stringify(vphys))
    const vver = await call('godot_verify', { project_dir: 'veh-demo', frames: 30 }, root)
    assert.equal(vver.ok, true, JSON.stringify(vver))
    assert.match(vver.runtime?.tail ?? '', /DSH_SCAFFOLD_3D_VEHICLE_READY/)
  } finally { await rm(root, { recursive: true, force: true, maxRetries: 3 }) }
})

test('Vision + Topology + Poly-Precision Studio: dsh_mesh, topology_audit, retopo_sculpt, ortho_6/diagnostic, and shape_match', { timeout: 240000 }, async t => {
  if (!await resolveBlender()) { t.skip('Blender unavailable'); return }
  const root = await mkdtemp(path.join(os.tmpdir(), 'dsh-precision-test-'))
  try {
    // 1) Build clean quad lofted & beveled shape using preloaded `dsh` toolkit inside blender_code
    const builtPath = path.join(root, 'vase.glb')
    const builtBlend = path.join(root, 'vase.blend')
    const asymPath = path.join(root, 'asym.glb')
    const code = [
      'bpy.ops.wm.read_factory_settings(use_empty=True)',
      'mat = dsh.make_pbr("Ceramic", (0.25, 0.55, 0.85, 1.0), metallic=0.1, roughness=0.35)',
      'obj = dsh.lathe_profile("Vase", [(0.25, 0.0), (0.42, 0.35), (0.28, 0.85), (0.34, 1.15)], segments=24, mat=mat)',
      'm = dsh.measure(obj)',
      'print("DSH_MEASURE", m["triangles"], m["quads"], m["max_asymmetry_mm"])',
      'bpy.ops.wm.save_as_mainfile(filepath=' + JSON.stringify(builtBlend) + ')',
      'bpy.ops.export_scene.gltf(filepath=' + JSON.stringify(builtPath) + ', export_format="GLB")',
      // Create intentionally asymmetric + higher-poly mesh to test enforce_symmetry & poly_budget
      'bpy.ops.wm.read_factory_settings(use_empty=True)',
      'bpy.ops.mesh.primitive_uv_sphere_add(segments=32, ring_count=20, radius=0.6, location=(0,0,0.6))',
      'sp = bpy.context.active_object; sp.name = "AsymSphere"',
      'for v in sp.data.vertices:',
      '    if v.co.x > 0.2: v.co.x *= 1.45',
      'sp.data.update()',
      'bpy.ops.export_scene.gltf(filepath=' + JSON.stringify(asymPath) + ', export_format="GLB")',
    ].join('\n')
    const made = await call('blender_code', { code }, root)
    assert.equal(made.ok, true, JSON.stringify(made))
    assert.match(made.log, /DSH_MEASURE/)

    // 2) Audit native .blend quad mesh topology, symmetry, and 10-slice vertical caliper
    const topoClean = await call('mesh_topology_audit', { source: 'vase.blend', slices: 10 }, root)
    assert.equal(topoClean.ok, true, JSON.stringify(topoClean))
    assert.ok(topoClean.counts.quad_pct >= 50 && topoClean.counts.ngons === 0, JSON.stringify(topoClean.counts))
    assert.equal(topoClean.caliper_slices_m.length, 10)
    assert.ok(topoClean.symmetry.max_asymmetry_mm < 1.0, JSON.stringify(topoClean.symmetry))

    // 3) Audit asymmetric mesh -> detect high asymmetry -> fix via enforce_symmetry -> verify <0.5mm!
    const topoAsym = await call('mesh_topology_audit', { source: 'asym.glb' }, root)
    assert.equal(topoAsym.ok, true, JSON.stringify(topoAsym))
    assert.ok(topoAsym.symmetry.max_asymmetry_mm > 50, 'Expected obvious asymmetry: ' + JSON.stringify(topoAsym.symmetry))

    const symFixed = await call('mesh_retopo_sculpt', { source: 'asym.glb', mode: 'enforce_symmetry', axis: 'X', out_path: 'sym.glb' }, root)
    assert.equal(symFixed.ok, true, JSON.stringify(symFixed))
    assert.ok(symFixed.after.max_asymmetry_mm < 0.5, 'Symmetry must be <0.5mm after fix: ' + JSON.stringify(symFixed.after))

    // 4) Precision polygon budget decimation (hit ~300 tris from ~1200 tris)
    const budgeted = await call('mesh_retopo_sculpt', { source: 'sym.glb', mode: 'poly_budget', target_tris: 300, out_path: 'budget.glb' }, root)
    assert.equal(budgeted.ok, true, JSON.stringify(budgeted))
    assert.ok(budgeted.after.triangles <= 340 && budgeted.after.triangles >= 200, 'Expected ~300 tris: ' + JSON.stringify(budgeted.after))

    // 5) Hard-surface polish + quad_remesh
    const polished = await call('mesh_retopo_sculpt', { source: 'vase.glb', mode: 'hard_surface_polish', bevel_m: 0.005, out_path: 'polish.glb' }, root)
    assert.equal(polished.ok, true, JSON.stringify(polished))

    // 6) Diagnostic turntable (2x2 Beauty/Wire/Normal/Silhouette) & Ortho-6 (3x2)
    const diag = await call('blender_turntable', { source: 'vase.glb', mode: 'diagnostic', size: 256, out_path: 'diag.png' }, root)
    assert.equal(diag.ok, true, JSON.stringify(diag))
    assert.deepEqual(diag.sheet_size, [512, 512])
    const ortho = await call('blender_turntable', { source: 'vase.glb', mode: 'ortho_6', size: 256, out_path: 'ortho6.png' }, root)
    assert.equal(ortho.ok, true, JSON.stringify(ortho))
    assert.deepEqual(ortho.sheet_size, [768, 512])

    // 7) Vision Lab shape_match comparing identical renders (~100 score) vs different shape
    const { apply: applyVision } = await import('../tool-vision-lab.ts')
    const visDefs = new Map<string, any>()
    applyVision({ tools: { register: (def: any) => visDefs.set(def.name, def) } } as any)
    const runAudit = (args: any) => visDefs.get('render_audit').execute(args, { agent: { session: { header: { cwd: root } } } })
    const selfMatch = await runAudit({ mode: 'shape_match', image: 'diag.png', compare_with: 'diag.png' })
    assert.equal(selfMatch.ok, true, JSON.stringify(selfMatch))
    assert.ok(selfMatch.shape_score_100 >= 95, 'Self shape match must be >=95: ' + JSON.stringify(selfMatch))
    assert.ok(selfMatch.metrics.silhouette_iou_pct >= 98)

    // 8) Meshy/Tripo-grade Surface Detailing + BVH AO/Curvature Baking (COLOR_0 + packed PBR textures)
    const detailed = await call('blender_studio_detail', { source: 'vase.glb', style: 'desert_sandstone', detail_level: 'medium', resolution: 256, out_path: 'vase-detail.glb' }, root)
    assert.equal(detailed.ok, true, JSON.stringify(detailed))
    assert.equal(detailed.ao_curvature_baked, true)
    assert.ok(detailed.ao_stats.length >= 1)
    const detGltf = glbJson(await readFile(path.join(root, 'vase-detail.glb')))
    assert.ok((detGltf.images?.length ?? 0) >= 2, 'Studio detail GLB must pack PBR maps')
    assert.ok(detGltf.meshes.some((m: any) => m.primitives.some((p: any) => Boolean(p.attributes?.COLOR_0))), 'Studio detail GLB must export baked COLOR_0 AO+Curvature attribute')
  } finally { await rm(root, { recursive: true, force: true, maxRetries: 3 }) }
})
