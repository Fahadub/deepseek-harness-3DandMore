"""DSH Blender 4.5 Automatic 3-Tier LOD + Collision + Manifest Packager.
Takes any 3D model, preserves original untouched, normalizes scale/pivot/normals/smoothing,
and exports LOD0.glb, LOD1.glb, LOD2.glb, collider.glb (static assets), plus manifest.json
with exact triangle counts, metric bounds, and Godot 4.7 / Three.js LOD switch distances.
"""
import bpy, bmesh, json, math, os, sys, traceback
from mathutils import Vector

R = {"ok": False, "error": None}


def count_tris(meshes):
    depsgraph = bpy.context.evaluated_depsgraph_get()
    total = 0
    for o in meshes:
        ev = o.evaluated_get(depsgraph)
        me = ev.to_mesh()
        try:
            me.calc_loop_triangles()
            total += len(me.loop_triangles)
        finally:
            ev.to_mesh_clear()
    return total


def scene_bounds(meshes):
    pts = [o.matrix_world @ Vector(c) for o in meshes for c in o.bound_box]
    if not pts:
        return None
    lo = [min(p[i] for p in pts) for i in range(3)]
    hi = [max(p[i] for p in pts) for i in range(3)]
    sz = [hi[i] - lo[i] for i in range(3)]
    return {"min": [round(v, 4) for v in lo], "max": [round(v, 4) for v in hi], "size": [round(v, 4) for v in sz]}


def export_glb(path):
    bpy.ops.export_scene.gltf(
        filepath=path,
        export_format="GLB",
        export_yup=True,
        export_materials="EXPORT",
        export_texcoords=True,
        export_normals=True,
        export_animations=True,
    )


def import_source(src):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    ext = os.path.splitext(src)[1].lower()
    if ext == ".blend":
        bpy.ops.wm.open_mainfile(filepath=src)
    elif ext in (".glb", ".gltf"):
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


def prepare_base(fit_m, angle_deg):
    all_objs = list(bpy.context.scene.objects)
    meshes = [o for o in all_objs if o.type == "MESH"]
    rigged = any(o.type == "ARMATURE" for o in all_objs) or len(bpy.data.actions) > 0
    if not meshes:
        raise ValueError("No mesh objects found in source")

    root = bpy.data.objects.new("DSH_LODRoot", None)
    bpy.context.collection.objects.link(root)
    for o in [x for x in all_objs if x.parent is None]:
        wm = o.matrix_world.copy()
        o.parent = root
        o.matrix_world = wm
    bpy.context.view_layer.update()

    b = scene_bounds(meshes)
    if fit_m and fit_m > 0:
        md = max(b["size"])
        if md > 1e-6:
            f = fit_m / md
            root.scale = (root.scale.x * f, root.scale.y * f, root.scale.z * f)
            bpy.context.view_layer.update()
            b = scene_bounds(meshes)

    cx = (b["min"][0] + b["max"][0]) * 0.5
    cy = (b["min"][1] + b["max"][1]) * 0.5
    root.location.x -= cx
    root.location.y -= cy
    root.location.z -= b["min"][2]
    bpy.context.view_layer.update()

    if not rigged:
        for o in meshes:
            bm = bmesh.new()
            bm.from_mesh(o.data)
            bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
            bm.to_mesh(o.data)
            bm.free()
            o.data.polygons.foreach_set("use_smooth", [True] * len(o.data.polygons))
            o.data.update()
            if angle_deg < 179.0:
                mod = o.modifiers.new("DSH_EdgeSplit", "EDGE_SPLIT")
                mod.use_edge_angle = True
                mod.split_angle = math.radians(angle_deg)
                bpy.context.view_layer.objects.active = o
                bpy.ops.object.modifier_apply(modifier=mod.name)

    try:
        bpy.ops.file.pack_all()
    except Exception:
        pass
    bpy.context.view_layer.update()
    return meshes, rigged, scene_bounds(meshes)


def decimate_all(meshes, ratio):
    for o in meshes:
        mod = o.modifiers.new("DSH_Decimate", "DECIMATE")
        mod.ratio = max(0.05, min(0.95, float(ratio)))
        bpy.context.view_layer.objects.active = o
        bpy.ops.object.modifier_apply(modifier=mod.name)
    bpy.context.view_layer.update()


try:
    P = json.load(open(sys.argv[-1], encoding="utf-8"))
    src = P["source"]
    out_dir = P["out_dir"]
    base_name = P.get("base_name") or os.path.splitext(os.path.basename(src))[0]
    fit_m = P.get("fit_m")
    angle_deg = float(P.get("angle_deg", 38.0))
    ratio_lod1 = float(P.get("ratio_lod1", 0.45))
    ratio_lod2 = float(P.get("ratio_lod2", 0.18))
    col_ratio = float(P.get("collider_ratio", 0.20))
    col_suffix = str(P.get("collider_suffix", "-convcol"))
    if col_suffix not in ("-col", "-convcol", "-colonly", "-convcolonly"):
        raise ValueError("collider_suffix must be -col, -convcol, -colonly, or -convcolonly")

    os.makedirs(out_dir, exist_ok=True)
    import_source(src)
    meshes, rigged, bounds = prepare_base(float(fit_m) if fit_m else None, angle_deg)

    lod0_path = os.path.join(out_dir, f"{base_name}_LOD0.glb")
    export_glb(lod0_path)
    t0 = count_tris(meshes)
    tiers = [{"tier": "LOD0", "file": os.path.basename(lod0_path), "triangles": t0, "bytes": os.path.getsize(lod0_path), "max_distance_m": 18}]
    collider_info = None

    if not rigged:
        # LOD1
        import_source(src)
        m1, _, _ = prepare_base(float(fit_m) if fit_m else None, angle_deg)
        decimate_all(m1, ratio_lod1)
        lod1_path = os.path.join(out_dir, f"{base_name}_LOD1.glb")
        export_glb(lod1_path)
        tiers.append({"tier": "LOD1", "file": os.path.basename(lod1_path), "triangles": count_tris(m1), "bytes": os.path.getsize(lod1_path), "max_distance_m": 42})

        # LOD2
        import_source(src)
        m2, _, _ = prepare_base(float(fit_m) if fit_m else None, angle_deg)
        decimate_all(m2, ratio_lod2)
        lod2_path = os.path.join(out_dir, f"{base_name}_LOD2.glb")
        export_glb(lod2_path)
        tiers.append({"tier": "LOD2", "file": os.path.basename(lod2_path), "triangles": count_tris(m2), "bytes": os.path.getsize(lod2_path), "max_distance_m": 95})

        # Dedicated Collider Proxy
        import_source(src)
        mc, _, _ = prepare_base(float(fit_m) if fit_m else None, 180.0)
        decimate_all(mc, col_ratio)
        for o in mc:
            o.data.materials.clear()
            if not o.name.endswith(col_suffix):
                o.name = o.name + col_suffix
        col_path = os.path.join(out_dir, f"{base_name}_collider.glb")
        export_glb(col_path)
        collider_info = {"file": os.path.basename(col_path), "suffix": col_suffix, "triangles": count_tris(mc), "bytes": os.path.getsize(col_path)}

    manifest = {
        "asset": base_name,
        "rigged": rigged,
        "bounds_m": bounds,
        "tiers": tiers,
        "collider": collider_info,
        "godot_visibility_ranges": [
            {"tier": t["tier"], "begin": 0 if i == 0 else tiers[i - 1]["max_distance_m"], "end": t["max_distance_m"]}
            for i, t in enumerate(tiers)
        ],
        "three_lod_distances": [0 if i == 0 else tiers[i - 1]["max_distance_m"] for i in range(len(tiers))],
        "note": "Rigged asset preserved safely at LOD0 without destructive decimation." if rigged else "Full 3-tier LOD pack + collision proxy generated.",
    }
    manifest_path = os.path.join(out_dir, "manifest.json")
    with open(manifest_path, "w", encoding="utf-8") as mf:
        json.dump(manifest, mf, indent=2)

    R.update({"ok": True, "manifest": manifest, "manifest_path": manifest_path})
except BaseException:
    R["error"] = traceback.format_exc(limit=10)[-5000:]

print("@@DSH_BEGIN@@")
print(json.dumps(R))
print("@@DSH_END@@")
