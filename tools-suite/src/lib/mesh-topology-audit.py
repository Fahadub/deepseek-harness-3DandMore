"""DSH Mesh Topology, Symmetry & 3D Precision Caliper Auditor (Blender 4.5 headless).
Payload JSON after `--`:
  { "source": "<abs model path>", "symmetry_axis": "X", "slices": 10 }
Measures:
  - Face breakdown: Quads / Tris / N-gons counts & percentages, evaluated triangles & vertices
  - Structural defects: non-manifold edges, open boundary edges, loose vertices, zero-area faces, disconnected islands
  - Millimeter bilateral symmetry via Blender KDTree (max_asymmetry_mm, mean_asymmetry_mm, p95_asymmetry_mm, within_2mm_pct)
  - 10-slice 3D vertical caliper (width_x_m, depth_y_m, center_x_m at each height band 0..100%)
  - Surface area & polygon density (triangles per m^2)
  - Composite topology_score_100 + actionable fix recommendations
"""
import bpy, bmesh, json, math, os, sys, traceback
from collections import deque
from mathutils import Vector
from mathutils.kdtree import KDTree

R = {"ok": False, "error": None}


def count_islands(bm):
    visited = set()
    islands = 0
    for v in bm.verts:
        if v.index in visited:
            continue
        islands += 1
        q = deque([v])
        visited.add(v.index)
        while q:
            cur = q.popleft()
            for e in cur.link_edges:
                other = e.other_vert(cur)
                if other.index not in visited:
                    visited.add(other.index)
                    q.append(other)
    return islands


def symmetry_metrics(world_pts, center_val, axis_idx=0):
    n = len(world_pts)
    if n == 0:
        return {"axis": "X" if axis_idx == 0 else "Y", "samples": 0, "max_asymmetry_mm": 0.0, "mean_asymmetry_mm": 0.0, "p95_asymmetry_mm": 0.0, "within_2mm_pct": 100.0}
    step = max(1, n // 25000)
    pts = world_pts[::step]
    kd = KDTree(len(pts))
    for i, p in enumerate(pts):
        kd.insert(p, i)
    kd.balance()
    errs_mm = []
    for p in pts:
        mir = p.copy()
        mir[axis_idx] = 2.0 * center_val - mir[axis_idx]
        _co, _idx, dist = kd.find(mir)
        errs_mm.append(dist * 1000.0)
    errs_mm.sort()
    m = len(errs_mm)
    p95 = errs_mm[min(m - 1, int(m * 0.95))]
    within_2 = sum(1 for e in errs_mm if e <= 2.0) / float(m) * 100.0
    return {
        "axis": "X" if axis_idx == 0 else "Y",
        "samples": m,
        "max_asymmetry_mm": round(errs_mm[-1], 3),
        "mean_asymmetry_mm": round(sum(errs_mm) / float(m), 3),
        "p95_asymmetry_mm": round(p95, 3),
        "within_2mm_pct": round(within_2, 2),
    }


def vertical_caliper(world_pts, z_min, z_max, num_slices=10):
    height = max(z_max - z_min, 1e-6)
    slices = []
    for i in range(num_slices):
        f0 = i / float(num_slices)
        f1 = (i + 1) / float(num_slices)
        z0 = z_min + height * f0
        z1 = z_min + height * f1
        band = [p for p in world_pts if z0 <= p.z <= (z1 + (1e-5 if i == num_slices - 1 else 0.0))]
        if not band:
            slices.append({"band_pct": f"{int(f0*100)}-{int(f1*100)}%", "verts": 0, "width_x_m": 0.0, "depth_y_m": 0.0, "center_x_m": 0.0})
        else:
            xs = [p.x for p in band]
            ys = [p.y for p in band]
            slices.append({
                "band_pct": f"{int(f0*100)}-{int(f1*100)}%",
                "verts": len(band),
                "width_x_m": round(max(xs) - min(xs), 4),
                "depth_y_m": round(max(ys) - min(ys), 4),
                "center_x_m": round((min(xs) + max(xs)) * 0.5, 4),
            })
    return slices


try:
    P = json.load(open(sys.argv[-1], encoding="utf-8"))
    src = P["source"]
    sym_axis = str(P.get("symmetry_axis", "X")).upper().strip()
    axis_idx = 1 if sym_axis == "Y" else 0
    num_slices = max(4, min(20, int(P.get("slices", 10))))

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
    meshes = [o for o in bpy.context.scene.objects if o.type == "MESH" and not o.name.endswith(("-col", "-convcol", "-colonly", "-convcolonly"))]
    if not meshes:
        raise ValueError("No visual meshes found to audit")

    total_tris = 0
    total_verts = 0
    total_edges = 0
    total_faces = 0
    quads = 0
    tris_f = 0
    ngons = 0
    non_manifold_edges = 0
    open_boundary_edges = 0
    loose_verts = 0
    zero_area_faces = 0
    total_islands = 0
    total_area_m2 = 0.0
    world_pts = []
    per_mesh = []

    for o in meshes:
        ev = o.evaluated_get(depsgraph)
        me = ev.to_mesh()
        bm = bmesh.new()
        try:
            bm.from_mesh(me)
            bm.verts.ensure_lookup_table()
            bm.edges.ensure_lookup_table()
            bm.faces.ensure_lookup_table()
            me.calc_loop_triangles()
            m_tris = len(me.loop_triangles)
            m_verts = len(bm.verts)
            m_edges = len(bm.edges)
            m_faces = len(bm.faces)

            m_quads = sum(1 for f in bm.faces if len(f.verts) == 4)
            m_trisf = sum(1 for f in bm.faces if len(f.verts) == 3)
            m_ngons = sum(1 for f in bm.faces if len(f.verts) > 4)
            m_nm = sum(1 for e in bm.edges if not e.is_manifold and not e.is_boundary)
            m_open = sum(1 for e in bm.edges if e.is_boundary)
            m_loose = sum(1 for v in bm.verts if len(v.link_edges) == 0)
            m_zero = sum(1 for f in bm.faces if f.calc_area() < 1e-8)
            m_islands = count_islands(bm)

            mw = o.matrix_world
            # Approximate world surface area using world scale determinant^(2/3)
            scale_area = abs(mw.determinant()) ** (2.0 / 3.0) if abs(mw.determinant()) > 1e-12 else 1.0
            m_area = sum(f.calc_area() for f in bm.faces) * scale_area

            for v in bm.verts:
                world_pts.append(mw @ v.co)

            total_tris += m_tris
            total_verts += m_verts
            total_edges += m_edges
            total_faces += m_faces
            quads += m_quads
            tris_f += m_trisf
            ngons += m_ngons
            non_manifold_edges += m_nm
            open_boundary_edges += m_open
            loose_verts += m_loose
            zero_area_faces += m_zero
            total_islands += m_islands
            total_area_m2 += m_area

            per_mesh.append({
                "name": o.name,
                "triangles": m_tris,
                "faces": m_faces,
                "quad_pct": round(100.0 * m_quads / max(m_faces, 1), 1),
                "ngons": m_ngons,
                "non_manifold_edges": m_nm,
                "open_boundary_edges": m_open,
                "islands": m_islands,
                "area_m2": round(m_area, 4),
            })
        finally:
            bm.free()
            ev.to_mesh_clear()

    xs = [p.x for p in world_pts]
    ys = [p.y for p in world_pts]
    zs = [p.z for p in world_pts]
    lo = [min(xs), min(ys), min(zs)]
    hi = [max(xs), max(ys), max(zs)]
    sz = [hi[i] - lo[i] for i in range(3)]
    center_val = (lo[axis_idx] + hi[axis_idx]) * 0.5

    sym = symmetry_metrics(world_pts, center_val, axis_idx)
    caliper = vertical_caliper(world_pts, lo[2], hi[2], num_slices)
    quad_pct = round(100.0 * quads / max(total_faces, 1), 2)
    tri_pct = round(100.0 * tris_f / max(total_faces, 1), 2)
    ngon_pct = round(100.0 * ngons / max(total_faces, 1), 2)
    density = round(total_tris / max(total_area_m2, 1e-4), 1)

    issues = []
    penalty = 0
    if non_manifold_edges > 0:
        issues.append(f"Found {non_manifold_edges} non-manifold edges — run mesh_retopo_sculpt(mode='clean_topology').")
        penalty += min(25, 8 + non_manifold_edges // 4)
    if ngons > 0:
        issues.append(f"Found {ngons} N-gons ({ngon_pct}%) — clean_topology or hard_surface_polish will eliminate shading artifacts.")
        penalty += min(18, int(ngon_pct * 0.6) + 4)
    if zero_area_faces > 0:
        issues.append(f"Found {zero_area_faces} degenerate zero-area faces — run clean_topology.")
        penalty += min(12, 4 + zero_area_faces // 5)
    if loose_verts > 0:
        issues.append(f"Found {loose_verts} loose vertices — run clean_topology.")
        penalty += 5
    if open_boundary_edges > 0:
        issues.append(f"Mesh is not watertight ({open_boundary_edges} open boundary edges) — verify if intentional or fill holes.")
        penalty += min(10, 3 + open_boundary_edges // 20)
    if total_tris > 65000:
        issues.append(f"High real-time polygon count ({total_tris:,} tris) — run mesh_retopo_sculpt(mode='poly_budget', target_tris=15000) or blender_lod_pack.")
        penalty += 10
    if sym["max_asymmetry_mm"] > 5.0 and sym["within_2mm_pct"] < 90.0:
        issues.append(f"Bilateral {sym['axis']}-symmetry deviation: max {sym['max_asymmetry_mm']}mm ({sym['within_2mm_pct']}% within 2mm) — if object should be symmetric, run enforce_symmetry.")

    score = max(0, 100 - penalty)

    R.update({
        "ok": True,
        "format": ext,
        "gltf_triangulated": ext in (".glb", ".gltf"),
        "topology_score_100": score,
        "counts": {
            "meshes": len(meshes),
            "triangles": total_tris,
            "vertices": total_verts,
            "edges": total_edges,
            "faces": total_faces,
            "quads": quads,
            "tris_faces": tris_f,
            "ngons": ngons,
            "quad_pct": quad_pct,
            "tri_pct": tri_pct,
            "ngon_pct": ngon_pct,
        },
        "defects": {
            "non_manifold_edges": non_manifold_edges,
            "open_boundary_edges": open_boundary_edges,
            "loose_vertices": loose_verts,
            "zero_area_faces": zero_area_faces,
            "disconnected_islands": total_islands,
            "watertight": (non_manifold_edges == 0 and open_boundary_edges == 0),
        },
        "density": {
            "surface_area_m2": round(total_area_m2, 4),
            "avg_tris_per_m2": density,
        },
        "bounds_m": {
            "min": [round(v, 4) for v in lo],
            "max": [round(v, 4) for v in hi],
            "size": [round(v, 4) for v in sz],
        },
        "symmetry": sym,
        "caliper_slices_m": caliper,
        "per_mesh": per_mesh[:40],
        "recommendations": issues if issues else ["Clean manifold topology with solid polygon structure."],
    })
except BaseException:
    R["error"] = traceback.format_exc(limit=10)[-5000:]

print("@@DSH_BEGIN@@")
print(json.dumps(R))
print("@@DSH_END@@")
