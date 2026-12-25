"""DSH Precision Mesh Retopology, Polygon-Budget & Hard-Surface Polish Engine (Blender 4.5 headless).
Payload JSON after `--`:
  {
    "source": "<abs path>", "out": "<abs .glb path>",
    "mode": "poly_budget | quad_remesh | hard_surface_polish | enforce_symmetry | clean_topology",
    "target_tris": 6000, "allow_subdivide": false,
    "voxel_size_m": null, "target_faces": 4000, "smooth_iters": 4,
    "bevel_m": 0.008, "bevel_segments": 2, "split_angle_deg": 35.0,
    "axis": "X", "merge_dist": 0.0005
  }
Never overwrites source; safely rejects rigged/animated meshes on destructive topology rebuilds.
Reports exact BEFORE vs AFTER triangles, quad %, N-gons, non-manifold edges, symmetry mm & bounds.
"""
import bpy, bmesh, json, math, os, sys, traceback
from mathutils import Vector
from mathutils.kdtree import KDTree

R = {"ok": False, "error": None}


def snapshot_metrics(meshes):
    bpy.context.view_layer.update()
    depsgraph = bpy.context.evaluated_depsgraph_get()
    tris = faces = quads = ngons = nm_edges = 0
    pts = []
    for o in meshes:
        ev = o.evaluated_get(depsgraph)
        me = ev.to_mesh()
        bm = bmesh.new()
        try:
            bm.from_mesh(me)
            me.calc_loop_triangles()
            tris += len(me.loop_triangles)
            faces += len(bm.faces)
            quads += sum(1 for f in bm.faces if len(f.verts) == 4)
            ngons += sum(1 for f in bm.faces if len(f.verts) > 4)
            nm_edges += sum(1 for e in bm.edges if not e.is_manifold and not e.is_boundary)
            mw = o.matrix_world
            for v in bm.verts:
                pts.append(mw @ v.co)
        finally:
            bm.free()
            ev.to_mesh_clear()
    if not pts:
        return {"triangles": 0, "quad_pct": 0.0, "ngons": 0, "non_manifold_edges": 0, "max_asymmetry_mm": 0.0, "size_m": [0, 0, 0]}
    lo = [min(p[i] for p in pts) for i in range(3)]
    hi = [max(p[i] for p in pts) for i in range(3)]
    cx = (lo[0] + hi[0]) * 0.5
    step = max(1, len(pts) // 12000)
    sub = pts[::step]
    kd = KDTree(len(sub))
    for i, p in enumerate(sub):
        kd.insert(p, i)
    kd.balance()
    max_asym = 0.0
    for p in sub:
        _c, _i, d = kd.find(Vector((2.0 * cx - p.x, p.y, p.z)))
        if d * 1000.0 > max_asym:
            max_asym = d * 1000.0
    return {
        "triangles": tris,
        "faces": faces,
        "quad_pct": round(100.0 * quads / max(faces, 1), 2),
        "ngons": ngons,
        "non_manifold_edges": nm_edges,
        "max_asymmetry_mm": round(max_asym, 3),
        "size_m": [round(hi[i] - lo[i], 4) for i in range(3)],
    }


def apply_clean_topology(meshes, merge_dist=0.0004, triangulate_ngons=True):
    for o in meshes:
        bm = bmesh.new()
        bm.from_mesh(o.data)
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=merge_dist)
        bmesh.ops.dissolve_degenerate(bm, edges=bm.edges, dist=1e-5)
        # Remove loose vertices
        loose = [v for v in bm.verts if len(v.link_edges) == 0]
        if loose:
            bmesh.ops.delete(bm, geom=loose, context="VERTS")
        # Fill small open holes (<= 8 sides)
        open_edges = [e for e in bm.edges if e.is_boundary]
        if open_edges:
            try:
                bmesh.ops.holes_fill(bm, edges=open_edges, sides=8)
            except Exception:
                pass
        if triangulate_ngons:
            ng = [f for f in bm.faces if len(f.verts) > 4]
            if ng:
                bmesh.ops.triangulate(bm, faces=ng, quad_method="BEAUTY", ngon_method="BEAUTY")
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        bm.to_mesh(o.data)
        bm.free()
        o.data.update()


def apply_poly_budget(meshes, target_tris, allow_subdivide=False):
    cur = snapshot_metrics(meshes)["triangles"]
    if cur <= 0:
        return
    # Optional controlled subdivision if mesh is too coarse and caller allowed it
    if cur < target_tris * 0.85 and allow_subdivide:
        while cur < target_tris * 0.95 and cur < 400000:
            for o in meshes:
                mod = o.modifiers.new("DSH_Subsurf", "SUBSURF")
                mod.levels = 1
                mod.render_levels = 1
                bpy.context.view_layer.objects.active = o
                bpy.ops.object.modifier_apply(modifier=mod.name)
            cur = snapshot_metrics(meshes)["triangles"]
            if cur >= target_tris:
                break

    if cur <= target_tris:
        return

    # 2-pass adaptive decimation so resulting evaluated triangle count lands tightly on target_tris
    for _pass in range(2):
        cur = snapshot_metrics(meshes)["triangles"]
        if cur <= target_tris * 1.03:
            break
        ratio = max(0.04, min(0.98, float(target_tris) / float(max(cur, 1))))
        for o in meshes:
            mod = o.modifiers.new("DSH_BudgetDecimate", "DECIMATE")
            mod.decimate_type = "COLLAPSE"
            mod.ratio = ratio
            if len(o.data.uv_layers) > 0:
                mod.delimit = {"UV"}
            bpy.context.view_layer.objects.active = o
            bpy.ops.object.modifier_apply(modifier=mod.name)
        bpy.context.view_layer.update()


def apply_quad_remesh(meshes, voxel_size_m=None, target_faces=4000, smooth_iters=4):
    for o in meshes:
        # Compute surface-area driven voxel size if not explicitly supplied
        bm = bmesh.new()
        bm.from_mesh(o.data)
        mw = o.matrix_world
        scale_area = abs(mw.determinant()) ** (2.0 / 3.0) if abs(mw.determinant()) > 1e-12 else 1.0
        area = max(sum(f.calc_area() for f in bm.faces) * scale_area, 1e-4)
        bm.free()

        vs = float(voxel_size_m) if (voxel_size_m and voxel_size_m > 0) else math.sqrt(area / max(float(target_faces), 200.0))
        vs = max(0.002, min(0.5, vs))

        # Apply object scale before voxel remesh so voxel_size_m is true world meters
        bpy.ops.object.select_all(action="DESELECT")
        o.select_set(True)
        bpy.context.view_layer.objects.active = o
        bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)

        mod = o.modifiers.new("DSH_VoxelRemesh", "REMESH")
        mod.mode = "VOXEL"
        mod.voxel_size = vs
        mod.use_smooth_shade = True
        bpy.ops.object.modifier_apply(modifier=mod.name)

        if smooth_iters > 0:
            sm = o.modifiers.new("DSH_Smooth", "SMOOTH")
            sm.factor = 0.45
            sm.iterations = min(20, int(smooth_iters))
            bpy.ops.object.modifier_apply(modifier=sm.name)


def apply_hard_surface_polish(meshes, bevel_m=0.008, bevel_segments=2, split_angle_deg=35.0):
    apply_clean_topology(meshes, triangulate_ngons=True)
    for o in meshes:
        bpy.ops.object.select_all(action="DESELECT")
        o.select_set(True)
        bpy.context.view_layer.objects.active = o
        bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)

        if bevel_m > 0:
            bev = o.modifiers.new("DSH_HSBevel", "BEVEL")
            bev.width = float(bevel_m)
            bev.segments = max(1, min(6, int(bevel_segments)))
            bev.limit_method = "ANGLE"
            bev.angle_limit = math.radians(float(split_angle_deg))
            bev.use_clamp_overlap = True
            bpy.ops.object.modifier_apply(modifier=bev.name)

        o.data.polygons.foreach_set("use_smooth", [True] * len(o.data.polygons))
        o.data.update()
        try:
            wn = o.modifiers.new("DSH_WeightedNormal", "WEIGHTED_NORMAL")
            wn.keep_sharp = True
            bpy.ops.object.modifier_apply(modifier=wn.name)
        except Exception:
            pass
        if split_angle_deg < 179.0:
            es = o.modifiers.new("DSH_EdgeSplit", "EDGE_SPLIT")
            es.use_edge_angle = True
            es.split_angle = math.radians(float(split_angle_deg))
            bpy.ops.object.modifier_apply(modifier=es.name)


def apply_enforce_symmetry(meshes, axis="X", merge_dist=0.0005):
    ax = axis.upper()
    idx = 1 if ax == "Y" else 0
    normal = Vector((1, 0, 0)) if idx == 0 else Vector((0, 1, 0))

    # Compute collective world center on symmetry axis
    pts = [o.matrix_world @ Vector(c) for o in meshes for c in o.bound_box]
    lo = min(p[idx] for p in pts)
    hi = max(p[idx] for p in pts)
    ctr = (lo + hi) * 0.5

    for o in meshes:
        bpy.ops.object.select_all(action="DESELECT")
        o.select_set(True)
        bpy.context.view_layer.objects.active = o
        # Shift so symmetry axis sits at world 0, apply transforms, bisect + mirror
        if idx == 0:
            o.location.x -= ctr
        else:
            o.location.y -= ctr
        bpy.context.view_layer.update()
        bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)

        bm = bmesh.new()
        bm.from_mesh(o.data)
        bmesh.ops.bisect_plane(
            bm,
            geom=list(bm.verts) + list(bm.edges) + list(bm.faces),
            plane_co=Vector((0, 0, 0)),
            plane_no=normal,
            clear_inner=True,
            clear_outer=False,
        )
        bm.to_mesh(o.data)
        bm.free()
        o.data.update()

        mir = o.modifiers.new("DSH_Mirror", "MIRROR")
        mir.use_axis[0] = (idx == 0)
        mir.use_axis[1] = (idx == 1)
        mir.use_axis[2] = False
        mir.use_clip = True
        mir.merge_threshold = float(merge_dist)
        bpy.ops.object.modifier_apply(modifier=mir.name)

    apply_clean_topology(meshes, merge_dist=float(merge_dist), triangulate_ngons=False)


try:
    P = json.load(open(sys.argv[-1], encoding="utf-8"))
    src = P["source"]
    out = P["out"]
    mode = str(P.get("mode", "clean_topology")).lower().strip()
    valid_modes = ("poly_budget", "quad_remesh", "hard_surface_polish", "enforce_symmetry", "clean_topology")
    if mode not in valid_modes:
        raise ValueError("Invalid mode: " + mode + ". Valid: " + ", ".join(valid_modes))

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
    all_objs = list(bpy.context.scene.objects)
    rigged = any(o.type == "ARMATURE" for o in all_objs) or len(bpy.data.actions) > 0
    if rigged:
        raise ValueError("Rigged/animated asset detected — destructive retopology/remesh would break skin weights and bone bindings. Run retopo BEFORE blender_rig_animate.")

    meshes = [o for o in all_objs if o.type == "MESH" and not o.name.endswith(("-col", "-convcol", "-colonly", "-convcolonly"))]
    if not meshes:
        raise ValueError("No visual meshes found to process")

    before = snapshot_metrics(meshes)

    if mode == "poly_budget":
        target = int(P.get("target_tris", 5000))
        if target < 12 or target > 500000:
            raise ValueError("target_tris must be between 12 and 500000")
        apply_poly_budget(meshes, target, bool(P.get("allow_subdivide", False)))
    elif mode == "quad_remesh":
        apply_quad_remesh(
            meshes,
            P.get("voxel_size_m"),
            int(P.get("target_faces", 4000)),
            int(P.get("smooth_iters", 4)),
        )
    elif mode == "hard_surface_polish":
        apply_hard_surface_polish(
            meshes,
            float(P.get("bevel_m", 0.008)),
            int(P.get("bevel_segments", 2)),
            float(P.get("split_angle_deg", 35.0)),
        )
    elif mode == "enforce_symmetry":
        apply_enforce_symmetry(meshes, str(P.get("axis", "X")), float(P.get("merge_dist", 0.0005)))
    elif mode == "clean_topology":
        apply_clean_topology(meshes, float(P.get("merge_dist", 0.0004)), True)

    after = snapshot_metrics(meshes)
    try:
        bpy.ops.file.pack_all()
    except Exception:
        pass

    os.makedirs(os.path.dirname(out), exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=out,
        export_format="GLB",
        export_yup=True,
        export_materials="EXPORT",
        export_texcoords=True,
        export_normals=True,
        export_animations=True,
    )
    R.update({
        "ok": True,
        "mode": mode,
        "before": before,
        "after": after,
        "file_bytes": os.path.getsize(out),
    })
except BaseException:
    R["error"] = traceback.format_exc(limit=10)[-5000:]

print("@@DSH_BEGIN@@")
print(json.dumps(R))
print("@@DSH_END@@")
