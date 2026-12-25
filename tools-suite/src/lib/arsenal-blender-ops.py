#!/usr/bin/env python3
"""
arsenal-blender-ops.py — Headless Blender 4.5 bpy backend for the DeepSeek Harness
250-Tool 3D Arsenal.

Invoked as:
  blender --background --factory-startup --python arsenal-blender-ops.py -- <payload.json>
Emits structured JSON between @@DSH_BEGIN@@ and @@DSH_END@@ markers.
"""
import json
import math
import os
import sys
import traceback

try:
    import bpy
    import bmesh
    from mathutils import Vector, Matrix
except ImportError:
    bpy = None


def emit(payload):
    print("@@DSH_BEGIN@@")
    print(json.dumps(payload))
    print("@@DSH_END@@")


def reset_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def load_or_create_mesh(req):
    in_file = req.get("input_glb") or req.get("input")
    if in_file and os.path.exists(in_file):
        ext = os.path.splitext(in_file)[1].lower()
        if ext in (".glb", ".gltf"):
            bpy.ops.import_scene.gltf(filepath=in_file)
        elif ext == ".obj":
            bpy.ops.wm.obj_import(filepath=in_file)
        elif ext == ".fbx":
            bpy.ops.import_scene.fbx(filepath=in_file)
    meshes = [o for o in bpy.context.scene.objects if o.type == "MESH"]
    if not meshes:
        bpy.ops.mesh.primitive_cube_add(size=2.0, location=(0, 0, 1.0))
        meshes = [bpy.context.active_object]
    bpy.context.view_layer.objects.active = meshes[0]
    for o in meshes:
        o.select_set(True)
    return meshes


def export_glb(out_path):
    os.makedirs(os.path.dirname(os.path.abspath(out_path)), exist_ok=True)
    bpy.ops.export_scene.gltf(filepath=out_path, export_format="GLB", export_apply=True)
    return out_path


def run_op(req):
    op = req.get("op", "")
    out_glb = req.get("out_glb") or req.get("output") or os.path.join(os.getcwd(), "arsenal_out.glb")
    reset_scene()
    meshes = load_or_create_mesh(req)
    obj = meshes[0]

    if op == "boolean_csg":
        mode = str(req.get("operation", "DIFFERENCE")).upper()
        bpy.ops.mesh.primitive_cylinder_add(radius=float(req.get("cutter_radius", 0.55)), depth=float(req.get("cutter_depth", 3.0)), location=(0, 0, 1.0))
        cutter = bpy.context.active_object
        mod = obj.modifiers.new("CSG", "BOOLEAN")
        mod.operation = mode if mode in ("UNION", "DIFFERENCE", "INTERSECT") else "DIFFERENCE"
        mod.object = cutter
        bpy.context.view_layer.objects.active = obj
        bpy.ops.object.modifier_apply(modifier=mod.name)
        bpy.data.objects.remove(cutter, do_unlink=True)
    elif op == "bevel_chamfer":
        mod = obj.modifiers.new("Bevel", "BEVEL")
        mod.width = float(req.get("width", 0.06))
        mod.segments = max(1, min(8, int(req.get("segments", 3))))
        bpy.ops.object.modifier_apply(modifier=mod.name)
        wn = obj.modifiers.new("WN", "WEIGHTED_NORMAL")
        bpy.ops.object.modifier_apply(modifier=wn.name)
    elif op == "subdiv_crease":
        mod = obj.modifiers.new("Subdiv", "SUBSURF")
        mod.levels = max(1, min(4, int(req.get("levels", 2))))
        mod.render_levels = mod.levels
        bpy.ops.object.modifier_apply(modifier=mod.name)
    elif op == "voxel_remesh":
        mod = obj.modifiers.new("Remesh", "REMESH")
        mod.mode = "VOXEL"
        mod.voxel_size = max(0.01, float(req.get("voxel_size", 0.08)))
        bpy.ops.object.modifier_apply(modifier=mod.name)
    elif op == "decimate_uv":
        mod = obj.modifiers.new("Decimate", "DECIMATE")
        mod.ratio = max(0.05, min(1.0, float(req.get("ratio", 0.5))))
        bpy.ops.object.modifier_apply(modifier=mod.name)
    elif op == "hollow_shell":
        mod = obj.modifiers.new("Solidify", "SOLIDIFY")
        mod.thickness = float(req.get("thickness", 0.12))
        bpy.ops.object.modifier_apply(modifier=mod.name)
    elif op == "mirror_symmetrize":
        mod = obj.modifiers.new("Mirror", "MIRROR")
        axis = str(req.get("axis", "X")).upper()
        mod.use_axis = (axis == "X", axis == "Y", axis == "Z")
        mod.use_bisect_axis = mod.use_axis
        bpy.ops.object.modifier_apply(modifier=mod.name)
    elif op == "sculpt_smooth":
        mod = obj.modifiers.new("Smooth", "CORRECTIVE_SMOOTH")
        mod.iterations = max(1, min(30, int(req.get("iterations", 8))))
        bpy.ops.object.modifier_apply(modifier=mod.name)
    elif op == "sculpt_displace":
        tex = bpy.data.textures.new("ArsenalDisplace", type="CLOUDS")
        tex.noise_scale = float(req.get("noise_scale", 0.45))
        mod = obj.modifiers.new("Displace", "DISPLACE")
        mod.texture = tex
        mod.strength = float(req.get("strength", 0.18))
        bpy.ops.object.modifier_apply(modifier=mod.name)
    elif op == "uv_smart_unwrap":
        bpy.ops.object.mode_set(mode="EDIT")
        bpy.ops.mesh.select_all(action="SELECT")
        bpy.ops.uv.smart_project(angle_limit=math.radians(float(req.get("angle_deg", 66.0))), island_margin=float(req.get("margin", 0.02)))
        bpy.ops.object.mode_set(mode="OBJECT")
    elif op == "uv_lightmap":
        if len(obj.data.uv_layers) < 2:
            obj.data.uv_layers.new(name="UVMap_Lightmap")
        obj.data.uv_layers.active_index = 1
        bpy.ops.object.mode_set(mode="EDIT")
        bpy.ops.mesh.select_all(action="SELECT")
        bpy.ops.uv.lightmap_pack(PREF_MARGIN_DIV=0.1)
        bpy.ops.object.mode_set(mode="OBJECT")
    elif op == "pivot_align":
        bbox = [obj.matrix_world @ Vector(corner) for corner in obj.bound_box]
        min_z = min(v.z for v in bbox)
        cx = sum(v.x for v in bbox) / 8.0
        cy = sum(v.y for v in bbox) / 8.0
        for v in obj.data.vertices:
            v.co.x -= cx
            v.co.y -= cy
            v.co.z -= min_z
        obj.location = (0, 0, 0)
    elif op == "manifold_repair":
        bm = bmesh.new()
        bm.from_mesh(obj.data)
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        bm.to_mesh(obj.data)
        bm.free()
    elif op in ("rig_humanoid", "rig_creature", "rig_vehicle"):
        arm_data = bpy.data.armatures.new(f"{op}_Armature")
        arm_obj = bpy.data.objects.new(f"{op}_Rig", arm_data)
        bpy.context.collection.objects.link(arm_obj)
        bpy.context.view_layer.objects.active = arm_obj
        bpy.ops.object.mode_set(mode="EDIT")
        bones = [("Root", (0, 0, 0), (0, 0, 0.25)), ("Pelvis", (0, 0, 0.9), (0, 0, 1.05)), ("Spine", (0, 0, 1.05), (0, 0, 1.45)), ("Head", (0, 0, 1.45), (0, 0, 1.75))]
        prev = None
        for bname, head, tail in bones:
            b = arm_data.edit_bones.new(bname)
            b.head = head
            b.tail = tail
            if prev:
                b.parent = prev
            prev = b
        bpy.ops.object.mode_set(mode="OBJECT")

    saved = export_glb(out_glb)
    tris = sum(max(0, len(p.vertices) - 2) for o in bpy.context.scene.objects if o.type == "MESH" for p in o.data.polygons)
    return {"ok": True, "files": [saved], "data": {"op": op, "triangles": tris, "objects": len(bpy.context.scene.objects)}}


def main():
    if bpy is None:
        emit({"ok": False, "error": "Must be executed inside Blender (--background --python)"})
        return
    try:
        idx = sys.argv.index("--")
        spec_path = sys.argv[idx + 1]
    except Exception:
        emit({"ok": False, "error": "Missing -- <payload.json> argument"})
        return
    try:
        with open(spec_path, "r", encoding="utf-8") as f:
            req = json.load(f)
        emit(run_op(req))
    except Exception as e:
        emit({"ok": False, "error": str(e), "trace": traceback.format_exc()[-500:]})


if __name__ == "__main__":
    main()
