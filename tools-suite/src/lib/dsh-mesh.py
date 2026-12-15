"""dsh_mesh — Precision Clean-Topology 3D Modeling Toolkit (auto-loaded as `dsh` in blender_code).
Gives ANY AI model studio-grade Blender 4.5 bmesh primitives with clean quad edge loops,
exact metric proportions, hard-surface beveling, booleans, symmetry, PBR materials, and live measurements.
"""
import bpy, bmesh, math
from mathutils import Vector, Matrix
from mathutils.kdtree import KDTree


def _finalize_bmesh(name, bm, smooth=True, mat=None, split_angle_deg=38.0):
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(name + "_Mesh")
    bm.to_mesh(mesh)
    bm.free()
    if smooth:
        mesh.polygons.foreach_set("use_smooth", [True] * len(mesh.polygons))
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    if mat is not None:
        obj.data.materials.append(mat)
    if smooth and split_angle_deg is not None and split_angle_deg < 179.0:
        mod = obj.modifiers.new("DSH_SmoothAngle", "EDGE_SPLIT")
        mod.use_edge_angle = True
        mod.split_angle = math.radians(split_angle_deg)
    return obj


def _ring_points(section, default_segs=24):
    """Accept either a list of (x, y, z) 3D points OR a dict/tuple:
    dict: {"z": float, "rx": float, "ry": float, "cx": 0, "cy": 0, "segs": 24, "squareness": 0.0}
    tuple: (z, rx, ry) or (z, rx, ry, cx, cy)
    """
    if isinstance(section, dict):
        z = float(section.get("z", 0.0))
        rx = float(section.get("rx", section.get("r", 0.5)))
        ry = float(section.get("ry", rx))
        cx = float(section.get("cx", 0.0))
        cy = float(section.get("cy", 0.0))
        segs = int(section.get("segs", default_segs))
        sq = max(0.0, min(0.95, float(section.get("squareness", 0.0))))
        exp = 1.0 - sq * 0.72  # superellipse exponent: 1=ellipse, ~0.3=rounded rectangle
        pts = []
        for i in range(segs):
            a = 2.0 * math.pi * i / segs
            ca, sa = math.cos(a), math.sin(a)
            x = cx + math.copysign(abs(ca) ** exp, ca) * rx
            y = cy + math.copysign(abs(sa) ** exp, sa) * ry
            pts.append((x, y, z))
        return pts
    if isinstance(section, (tuple, list)) and len(section) >= 3 and isinstance(section[0], (int, float)):
        z, rx, ry = float(section[0]), float(section[1]), float(section[2])
        cx = float(section[3]) if len(section) > 3 else 0.0
        cy = float(section[4]) if len(section) > 4 else 0.0
        return _ring_points({"z": z, "rx": rx, "ry": ry, "cx": cx, "cy": cy, "segs": default_segs}, default_segs)
    return [tuple(map(float, p)) for p in section]


def loft_sections(name, sections, segments=24, closed_loop=False, cap_ends=True, smooth=True, mat=None):
    """Build a clean quad-topology mesh by lofting ordered cross-sections (organic limbs, hulls, shoes, bottles, chassis)."""
    if len(sections) < 2:
        raise ValueError("loft_sections requires at least 2 sections")
    rings = [_ring_points(s, segments) for s in sections]
    n = len(rings[0])
    if any(len(r) != n for r in rings):
        raise ValueError("All loft sections must have identical vertex counts")

    bm = bmesh.new()
    bm_rings = [[bm.verts.new(p) for p in ring] for ring in rings]
    ring_count = len(bm_rings)
    pairs = list(range(ring_count - 1)) + ([ring_count - 1] if closed_loop else [])
    for idx in pairs:
        r0 = bm_rings[idx]
        r1 = bm_rings[(idx + 1) % ring_count]
        for j in range(n):
            jn = (j + 1) % n
            try:
                bm.faces.new((r0[j], r0[jn], r1[jn], r1[j]))
            except ValueError:
                pass
    if cap_ends and not closed_loop:
        # Fan-cap with center vertex so end caps have clean triangle poles rather than giant N-gons
        for end_ring, flip in ((bm_rings[0], True), (bm_rings[-1], False)):
            ctr_co = sum((v.co for v in end_ring), Vector()) / float(n)
            ctr = bm.verts.new(ctr_co)
            for j in range(n):
                jn = (j + 1) % n
                tri = (end_ring[jn], end_ring[j], ctr) if flip else (end_ring[j], end_ring[jn], ctr)
                try:
                    bm.faces.new(tri)
                except ValueError:
                    pass
    return _finalize_bmesh(name, bm, smooth=smooth, mat=mat)


def lathe_profile(name, profile_rz, segments=32, cap_ends=True, smooth=True, mat=None):
    """Revolve a 2D (radius, z) profile around Z axis into a clean quad mesh (wheels, barrels, helmets, columns, engines)."""
    secs = []
    for r, z in profile_rz:
        rad = max(1e-4, float(r))
        secs.append({"z": float(z), "rx": rad, "ry": rad, "segs": segments})
    return loft_sections(name, secs, segments=segments, closed_loop=False, cap_ends=cap_ends, smooth=smooth, mat=mat)


def symmetric_part(obj, axis="X", merge_dist=0.0005):
    """Bisect mesh on +axis side, mirror across 0, and weld centerline for guaranteed 0.0mm bilateral symmetry."""
    ax = axis.upper()
    idx = 1 if ax == "Y" else 0
    normal = Vector((1, 0, 0)) if idx == 0 else Vector((0, 1, 0))
    bpy.context.view_layer.update()
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    bmesh.ops.bisect_plane(
        bm,
        geom=list(bm.verts) + list(bm.edges) + list(bm.faces),
        plane_co=Vector((0, 0, 0)),
        plane_no=normal,
        clear_inner=True,
        clear_outer=False,
    )
    bm.to_mesh(obj.data)
    bm.free()
    obj.data.update()

    mod = obj.modifiers.new("DSH_SymMirror", "MIRROR")
    mod.use_axis[0] = (idx == 0)
    mod.use_axis[1] = (idx == 1)
    mod.use_axis[2] = False
    mod.use_clip = True
    mod.merge_threshold = merge_dist
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.modifier_apply(modifier=mod.name)

    bm = bmesh.new()
    bm.from_mesh(obj.data)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=merge_dist)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(obj.data)
    bm.free()
    obj.data.update()
    return obj


def boolean_cut(target_obj, cutter_obj, operation="DIFFERENCE", delete_cutter=True):
    """Clean Blender 4.5 EXACT boolean cut with automatic cleanup and normal recalc."""
    mod = target_obj.modifiers.new("DSH_Bool", "BOOLEAN")
    mod.operation = operation.upper()
    mod.solver = "EXACT"
    mod.object = cutter_obj
    bpy.context.view_layer.objects.active = target_obj
    bpy.ops.object.modifier_apply(modifier=mod.name)
    if delete_cutter:
        cdata = cutter_obj.data
        bpy.data.objects.remove(cutter_obj, do_unlink=True)
        if cdata and cdata.users == 0:
            bpy.data.meshes.remove(cdata)
    bm = bmesh.new()
    bm.from_mesh(target_obj.data)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(target_obj.data)
    bm.free()
    target_obj.data.update()
    return target_obj


def bevel_hard_edges(obj, width=0.008, segments=2, angle_deg=35.0):
    """Bevel sharp hard-surface edges by angle threshold so edges catch realistic studio/game specular light."""
    mod = obj.modifiers.new("DSH_Bevel", "BEVEL")
    mod.width = float(width)
    mod.segments = max(1, int(segments))
    mod.limit_method = "ANGLE"
    mod.angle_limit = math.radians(float(angle_deg))
    mod.use_clamp_overlap = True
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.modifier_apply(modifier=mod.name)
    return obj


def make_pbr(name, color=(0.7, 0.7, 0.7, 1.0), metallic=0.0, roughness=0.5, emission=None, emission_strength=0.0):
    """Create a Blender 4.5 glTF-compatible Principled BSDF material in one line."""
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    rgba = tuple(color) if len(color) == 4 else (color[0], color[1], color[2], 1.0)
    bsdf.inputs["Base Color"].default_value = rgba
    bsdf.inputs["Metallic"].default_value = float(metallic)
    bsdf.inputs["Roughness"].default_value = float(roughness)
    if emission is not None and emission_strength > 0:
        e_rgba = tuple(emission) if len(emission) == 4 else (emission[0], emission[1], emission[2], 1.0)
        bsdf.inputs["Emission Color"].default_value = e_rgba
        bsdf.inputs["Emission Strength"].default_value = float(emission_strength)
    return mat


def measure(objs=None):
    """Measure exact bounds (meters), polygon breakdown, and X-symmetry right inside blender_code."""
    bpy.context.view_layer.update()
    if objs is None:
        targets = [o for o in bpy.context.scene.objects if o.type == "MESH"]
    elif isinstance(objs, (list, tuple)):
        targets = list(objs)
    else:
        targets = [objs]
    depsgraph = bpy.context.evaluated_depsgraph_get()
    pts = []
    tris = quads = ngons = 0
    for o in targets:
        ev = o.evaluated_get(depsgraph)
        me = ev.to_mesh()
        try:
            me.calc_loop_triangles()
            tris += len(me.loop_triangles)
            quads += sum(1 for p in me.polygons if len(p.vertices) == 4)
            ngons += sum(1 for p in me.polygons if len(p.vertices) > 4)
            mw = o.matrix_world
            for v in me.vertices:
                pts.append(mw @ v.co)
        finally:
            ev.to_mesh_clear()
    if not pts:
        return {"triangles": 0, "size_m": [0, 0, 0]}
    lo = [min(p[i] for p in pts) for i in range(3)]
    hi = [max(p[i] for p in pts) for i in range(3)]
    cx = (lo[0] + hi[0]) * 0.5
    kd = KDTree(len(pts))
    for i, p in enumerate(pts):
        kd.insert(p, i)
    kd.balance()
    max_asym_mm = 0.0
    for p in pts[::max(1, len(pts) // 8000)]:
        _c, _i, d = kd.find(Vector((2.0 * cx - p.x, p.y, p.z)))
        if d * 1000.0 > max_asym_mm:
            max_asym_mm = d * 1000.0
    return {
        "min_m": [round(v, 4) for v in lo],
        "max_m": [round(v, 4) for v in hi],
        "size_m": [round(hi[i] - lo[i], 4) for i in range(3)],
        "triangles": tris,
        "quads": quads,
        "ngons": ngons,
        "max_asymmetry_mm": round(max_asym_mm, 3),
    }
