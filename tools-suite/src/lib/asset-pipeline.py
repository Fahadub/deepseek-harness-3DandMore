"""DSH static + rig-aware asset pipeline (Blender 4.5 headless).
Payload JSON supplied after Blender's `--` separator.
Preserves hierarchy. Whole-asset operations use an identity export root and a
transform child; no per-mesh scaling that tears multi-part assemblies apart.
"""
import bpy, bmesh, json, sys, os, traceback
from math import radians
from mathutils import Vector, Matrix

R = {"ok": False, "log": [], "error": None, "ops_applied": [], "objects": 0}

def meshes():
    return [o for o in bpy.context.scene.objects if o.type == "MESH" and not o.get("dsh_collision")]

def bounds(objects):
    bpy.context.view_layer.update()
    pts = [o.matrix_world @ Vector(c) for o in objects for c in o.bound_box]
    return Vector(tuple(min(p[i] for p in pts) for i in range(3))), Vector(tuple(max(p[i] for p in pts) for i in range(3)))

def activate(objects):
    bpy.ops.object.select_all(action="DESELECT")
    for o in objects:
        o.hide_set(False)
        o.select_set(True)
    bpy.context.view_layer.objects.active = objects[0]

try:
    payload = json.load(open(sys.argv[-1], encoding="utf-8"))
    src, out, ops = payload["source"], payload["out"], payload.get("ops", [])
    bpy.ops.wm.read_factory_settings(use_empty=True)
    ext = os.path.splitext(src)[1].lower()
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
        raise ValueError("Unsupported source format: " + ext)
    if not meshes():
        raise ValueError("No meshes imported")
    imported = list(bpy.context.scene.objects)
    rigged = any(o.type == "ARMATURE" for o in imported)
    animated = any(o.animation_data and (o.animation_data.action or o.animation_data.nla_tracks) for o in imported)
    R.update(objects=len(meshes()), rigged=rigged, animated=animated)
    destructive = {"apply_transforms", "decimate", "collision", "merge_by_distance"}
    if (rigged or animated) and any(op["op"] in destructive for op in ops):
        raise ValueError("Rigged/animated asset: destructive mesh operations require a rig-aware Blender workflow. Keep bones, skin weights and actions intact; use blender_code explicitly.")
    asset_root = bpy.data.objects.new("DSH_AssetRoot", None)
    content = bpy.data.objects.new("DSH_Transform", None)
    bpy.context.scene.collection.objects.link(asset_root)
    bpy.context.scene.collection.objects.link(content)
    content.parent = asset_root
    for o in imported:
        if o.parent is None:
            world = o.matrix_world.copy()
            o.parent = content
            o.matrix_world = world
    bpy.context.view_layer.update()
    for op in ops:
        name, args = op["op"], op.get("args", {})
        if name == "apply_transforms":
            for o in meshes():
                activate([o])
                bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
        elif name == "origin_to_floor":
            lo, hi = bounds(meshes())
            pivot = Vector(((lo.x + hi.x) / 2, (lo.y + hi.y) / 2, lo.z))
            content.matrix_world = Matrix.Translation(-pivot) @ content.matrix_world
        elif name == "center_xy":
            lo, hi = bounds(meshes())
            pivot = Vector(((lo.x + hi.x) / 2, (lo.y + hi.y) / 2, 0.0))
            content.matrix_world = Matrix.Translation(-pivot) @ content.matrix_world
        elif name == "rotate":
            content.matrix_world = Matrix.Rotation(radians(float(args.get("degrees", 90))), 4, str(args.get("axis", "X")).upper()) @ content.matrix_world
        elif name == "normalize_size":
            lo, hi = bounds(meshes())
            size = max(hi - lo)
            if size <= 1e-8:
                raise ValueError("Cannot normalize a zero-size asset")
            content.matrix_world = Matrix.Scale(float(args.get("fit_m", 2)) / size, 4) @ content.matrix_world
        elif name == "recalc_normals":
            for o in meshes():
                bm = bmesh.new()
                bm.from_mesh(o.data)
                bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
                bm.to_mesh(o.data)
                bm.free()
                o.data.update()
            R["log"].append("Recalculated outward normals on all meshes")
        elif name == "shade_smooth":
            angle_rad = radians(float(args.get("angle_deg", 35.0)))
            for o in meshes():
                me = o.data
                if hasattr(me, "polygons"):
                    for poly in me.polygons:
                        poly.use_smooth = True
                # Blender 4.1+ uses sharp-edge marking or smooth_by_angle cleanly without removed use_auto_smooth
                bm = bmesh.new()
                bm.from_mesh(me)
                for edge in bm.edges:
                    if len(edge.link_faces) == 2:
                        edge.smooth = edge.calc_face_angle(0.0) <= angle_rad
                bm.to_mesh(me)
                bm.free()
                me.update()
            R["log"].append(f"Applied smooth shading with sharp angle threshold {args.get('angle_deg', 35)} deg")
        elif name == "merge_by_distance":
            dist = float(args.get("distance", 0.0005))
            removed_total = 0
            for o in meshes():
                if o.data.shape_keys:
                    raise ValueError("merge_by_distance would damage shape keys; use a shape-key-aware workflow")
                bm = bmesh.new()
                bm.from_mesh(o.data)
                before_v = len(bm.verts)
                bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=dist)
                removed_total += max(0, before_v - len(bm.verts))
                bm.to_mesh(o.data)
                bm.free()
                o.data.update()
            R["log"].append(f"Merged {removed_total} duplicate vertices within {dist}m")
        elif name == "pack_textures":
            try:
                bpy.ops.file.pack_all()
                R["log"].append("Packed external textures into blend data for embedded GLB export")
            except Exception as exc:
                R["log"].append("pack_textures warning: " + str(exc))
        elif name == "decimate":
            for o in meshes():
                if o.data.shape_keys:
                    raise ValueError("Decimation would damage shape keys; use a shape-key-aware workflow")
                activate([o])
                mod = o.modifiers.new("DSH_Decimate", "DECIMATE")
                mod.ratio = float(args.get("ratio", .5))
                bpy.ops.object.modifier_apply(modifier=mod.name)
        elif name == "collision":
            copies = []
            depsgraph = bpy.context.evaluated_depsgraph_get()
            for o in meshes():
                data = bpy.data.meshes.new_from_object(o.evaluated_get(depsgraph))
                dup = bpy.data.objects.new("DSH_CollisionPart", data)
                bpy.context.scene.collection.objects.link(dup)
                dup.matrix_world = o.matrix_world.copy()
                copies.append(dup)
            activate(copies)
            bpy.ops.object.join()
            proxy = bpy.context.view_layer.objects.active
            proxy.name = os.path.splitext(os.path.basename(out))[0] + str(args.get("suffix", "-col"))
            proxy["dsh_collision"] = True
            world = proxy.matrix_world.copy()
            proxy.parent = asset_root
            proxy.matrix_world = world
            mod = proxy.modifiers.new("DSH_CollisionDecimate", "DECIMATE")
            mod.ratio = float(args.get("ratio", .25))
            bpy.ops.object.modifier_apply(modifier=mod.name)
            R["log"].append("Collision proxy: " + proxy.name)
        else:
            raise ValueError("Unknown operation: " + name)
        bpy.context.view_layer.update()
        R["ops_applied"].append(name)

    lo, hi = bounds(meshes())
    R["bounds_m"] = {"min": list(lo), "max": list(hi), "size": list(hi - lo)}
    # Compute final triangle count and actions summary
    depsgraph = bpy.context.evaluated_depsgraph_get()
    tri_total = 0
    for o in meshes():
        ev = o.evaluated_get(depsgraph)
        me = ev.to_mesh()
        try:
            me.calc_loop_triangles()
            tri_total += len(me.loop_triangles)
        finally:
            ev.to_mesh_clear()
    R["triangle_count"] = tri_total
    R["materials_count"] = len(bpy.data.materials)
    R["actions"] = [a.name for a in bpy.data.actions]

    activate(list(bpy.context.scene.objects))
    os.makedirs(os.path.dirname(out) or ".", exist_ok=True)
    bpy.ops.export_scene.gltf(filepath=out, export_format="GLB", use_selection=True, export_animations=True)
    if not os.path.isfile(out) or os.path.getsize(out) < 20:
        raise ValueError("GLB export missing or empty")
    R["ok"] = True
    R["log"].append("Exported hierarchy, mesh, armature and animation selections")
except BaseException:
    R["error"] = traceback.format_exc(limit=10)[-5000:]
print("@@DSH_BEGIN@@")
print(json.dumps(R))
print("@@DSH_END@@")
