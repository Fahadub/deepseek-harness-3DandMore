"""DSH 3D Asset X-Ray Inspector (Blender 4.5 headless).
Payload JSON path is passed after Blender's `--` separator: { "source": "<abs path>" }.
Returns exact bounds, dimensions, pivot floor offset, triangle/vertex counts,
armatures/bones, animations/actions, materials/textures, UVs, collision proxies,
and actionable game-readiness warnings.
"""
import bpy, json, sys, os, traceback
from mathutils import Vector

R = {"ok": False, "error": None}

try:
    payload = json.load(open(sys.argv[-1], encoding="utf-8"))
    src = payload["source"]
    ext = os.path.splitext(src)[1].lower()
    if ext == ".blend":
        bpy.ops.wm.open_mainfile(filepath=src)
    else:
        bpy.ops.wm.read_factory_settings(use_empty=True)
        if ext in (".glb", ".gltf"):
            bpy.ops.import_scene.gltf(filepath=src)
        elif ext == ".fbx":
            bpy.ops.import_scene.fbx(filepath=src)
        elif ext == ".obj":
            bpy.ops.wm.obj_import(filepath=src)
        elif ext == ".ply":
            bpy.ops.wm.ply_import(filepath=src)
        elif ext == ".stl":
            bpy.ops.wm.stl_import(filepath=src)
        else:
            raise ValueError("Unsupported 3D format: " + ext)

    bpy.context.view_layer.update()
    depsgraph = bpy.context.evaluated_depsgraph_get()
    all_objs = list(bpy.context.scene.objects)
    mesh_objs = [o for o in all_objs if o.type == "MESH"]
    armatures = [o for o in all_objs if o.type == "ARMATURE"]
    collision_meshes = [o.name for o in mesh_objs if o.name.endswith(("-col", "-convcol", "-colonly", "-convcolonly"))]
    visual_meshes = [o for o in mesh_objs if o.name not in collision_meshes]

    tris = 0
    verts = 0
    uv_report = []
    missing_uvs = []
    shape_keys = []
    non_uniform_scale = []
    all_pts = []

    for o in visual_meshes or mesh_objs:
        ev = o.evaluated_get(depsgraph)
        me = ev.to_mesh()
        try:
            me.calc_loop_triangles()
            tris += len(me.loop_triangles)
            verts += len(me.vertices)
        finally:
            ev.to_mesh_clear()
        uv_cnt = len(o.data.uv_layers)
        uv_report.append({"mesh": o.name, "uv_layers": uv_cnt})
        if uv_cnt == 0:
            missing_uvs.append(o.name)
        if o.data.shape_keys and o.data.shape_keys.key_blocks:
            shape_keys.append({"mesh": o.name, "keys": [k.name for k in o.data.shape_keys.key_blocks[:20]]})
        sx, sy, sz = (abs(o.scale.x), abs(o.scale.y), abs(o.scale.z))
        if max(sx, sy, sz) - min(sx, sy, sz) > 0.02:
            non_uniform_scale.append({"mesh": o.name, "scale": [round(sx, 4), round(sy, 4), round(sz, 4)]})
        for c in o.bound_box:
            all_pts.append(o.matrix_world @ Vector(c))

    if all_pts:
        lo = [min(p[i] for p in all_pts) for i in range(3)]
        hi = [max(p[i] for p in all_pts) for i in range(3)]
        size = [hi[i] - lo[i] for i in range(3)]
        bounds_m = {
            "min": [round(v, 4) for v in lo],
            "max": [round(v, 4) for v in hi],
            "size": [round(v, 4) for v in size],
            "max_dim": round(max(size), 4),
            "pivot_floor_offset_m": round(lo[2], 4),
        }
    else:
        bounds_m = None

    bone_names = []
    for arm in armatures:
        for b in arm.data.bones:
            if len(bone_names) < 60:
                bone_names.append(b.name)

    actions = []
    for act in bpy.data.actions:
        f0, f1 = act.frame_range
        actions.append({
            "name": act.name,
            "frame_start": round(float(f0), 2),
            "frame_end": round(float(f1), 2),
            "duration_s_24fps": round(max(0.0, float(f1 - f0)) / 24.0, 3),
        })

    materials = []
    missing_textures = []
    for mat in bpy.data.materials:
        info = {"name": mat.name, "textures": []}
        if mat.use_nodes and mat.node_tree:
            for node in mat.node_tree.nodes:
                if node.type == "BSDF_PRINCIPLED":
                    info["principled"] = True
                    m_in = node.inputs.get("Metallic")
                    r_in = node.inputs.get("Roughness")
                    if m_in is not None:
                        info["metallic"] = round(float(m_in.default_value), 3)
                    if r_in is not None:
                        info["roughness"] = round(float(r_in.default_value), 3)
                elif node.type == "TEX_IMAGE" and node.image:
                    img = node.image
                    packed = img.packed_file is not None
                    exists = packed or (img.filepath and os.path.isfile(bpy.path.abspath(img.filepath)))
                    info["textures"].append({"name": img.name, "size": list(img.size), "packed": packed})
                    if not exists:
                        missing_textures.append(img.name)
        materials.append(info)

    warnings = []
    if not mesh_objs:
        warnings.append("No mesh objects found in file.")
    if bounds_m:
        if abs(bounds_m["pivot_floor_offset_m"]) > 0.03:
            warnings.append(f"Pivot Z offset from floor is {bounds_m['pivot_floor_offset_m']}m — run asset_pipeline with origin_to_floor.")
        if bounds_m["max_dim"] < 0.05 or bounds_m["max_dim"] > 200:
            warnings.append(f"Unusual raw size ({bounds_m['max_dim']}m) — check metric scale with normalize_size.")
    if tris > 100_000:
        warnings.append(f"High triangle count ({tris:,} tris) — consider LOD or decimate for real-time web/mobile performance.")
    if missing_uvs:
        warnings.append("Meshes missing UV maps: " + ", ".join(missing_uvs[:10]))
    if missing_textures:
        warnings.append("Unpacked/missing textures: " + ", ".join(missing_textures[:10]))
    if armatures:
        warnings.append("Rigged armature detected — preserve skeleton/weights; avoid destructive decimate/apply_transforms.")
    if non_uniform_scale:
        warnings.append("Non-uniform object scale detected — apply_transforms recommended for static meshes.")

    R.update({
        "ok": True,
        "format": ext,
        "file_bytes": os.path.getsize(src),
        "mesh_count": len(mesh_objs),
        "visual_mesh_count": len(visual_meshes),
        "triangle_count": tris,
        "vertex_count": verts,
        "object_names": [o.name for o in all_objs[:80]],
        "bounds_m": bounds_m,
        "rigged": len(armatures) > 0,
        "armature_count": len(armatures),
        "bone_count": sum(len(a.data.bones) for a in armatures),
        "bone_names": bone_names,
        "animated": len(actions) > 0,
        "actions": actions,
        "shape_keys": shape_keys,
        "materials_count": len(materials),
        "materials": materials[:30],
        "uv_layers": uv_report[:30],
        "collision_meshes": collision_meshes,
        "warnings": warnings,
    })
except BaseException:
    R["error"] = traceback.format_exc(limit=10)[-5000:]

print("@@DSH_BEGIN@@")
print(json.dumps(R))
print("@@DSH_END@@")
