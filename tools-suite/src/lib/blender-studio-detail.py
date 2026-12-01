"""DSH Meshy/Tripo-Grade Studio Surface Detailing & AO/Curvature PBR Baker (Blender 4.5 headless).
Elevates procedural or base 3D models to sculpted Meshy AI / Tripo AI visual richness 100% offline:
  1) Clean normal recalc + optional organic micro-surface relief displacement (rock, bark, plaster, metal, cloth).
  2) Real C++ BVHTree 12-ray Hemisphere Ambient Occlusion (darkens crevices/joints naturally).
  3) Dihedral Curvature Cavity Dirt & Convex Edge-Wear baked into glTF COLOR_0 + packed PBR textures
     (Albedo sRGB + Roughness + Tangent Normal Map) with natural real-world luminance (zero plastic/neon).
Never overwrites source; safely preserves rigged skeletons by skipping destructive subsurf/displace.
"""
import bpy, bmesh, json, math, os, sys, traceback
from mathutils import Vector
from mathutils.bvhtree import BVHTree

try:
    import numpy as np
    HAS_NP = True
except Exception:
    HAS_NP = False

R = {"ok": False, "error": None}

STYLES = {
    "stone_carved":        {"c1": (0.46, 0.45, 0.42), "c2": (0.28, 0.27, 0.25), "rough": (0.74, 0.94), "metal": 0.0,  "disp": 0.012, "noise_scale": 0.18, "bump": 2.8, "wear": 0.16, "cavity": 0.40},
    "organic_sculpt":      {"c1": (0.58, 0.46, 0.37), "c2": (0.38, 0.29, 0.23), "rough": (0.56, 0.82), "metal": 0.0,  "disp": 0.005, "noise_scale": 0.12, "bump": 1.4, "wear": 0.10, "cavity": 0.34},
    "aged_wood":           {"c1": (0.37, 0.25, 0.15), "c2": (0.21, 0.13, 0.08), "rough": (0.68, 0.90), "metal": 0.0,  "disp": 0.006, "noise_scale": 0.14, "bump": 2.1, "wear": 0.14, "cavity": 0.36},
    "painted_metal":       {"c1": (0.34, 0.42, 0.48), "c2": (0.24, 0.29, 0.34), "rough": (0.26, 0.56), "metal": 0.72, "disp": 0.002, "noise_scale": 0.22, "bump": 1.1, "wear": 0.24, "cavity": 0.32},
    "weathered_armor":     {"c1": (0.52, 0.54, 0.56), "c2": (0.27, 0.26, 0.25), "rough": (0.24, 0.62), "metal": 0.86, "disp": 0.004, "noise_scale": 0.16, "bump": 1.9, "wear": 0.28, "cavity": 0.42},
    "desert_sandstone":    {"c1": (0.68, 0.54, 0.38), "c2": (0.48, 0.36, 0.24), "rough": (0.78, 0.94), "metal": 0.0,  "disp": 0.010, "noise_scale": 0.20, "bump": 2.4, "wear": 0.14, "cavity": 0.38},
    "foliage_bark":        {"c1": (0.29, 0.39, 0.20), "c2": (0.18, 0.26, 0.13), "rough": (0.74, 0.92), "metal": 0.0,  "disp": 0.009, "noise_scale": 0.14, "bump": 2.2, "wear": 0.10, "cavity": 0.35},
    "architecture_plaster":{"c1": (0.74, 0.71, 0.65), "c2": (0.56, 0.53, 0.48), "rough": (0.76, 0.93), "metal": 0.0,  "disp": 0.005, "noise_scale": 0.25, "bump": 1.6, "wear": 0.12, "cavity": 0.34},
    "ceramic_cloth":       {"c1": (0.50, 0.44, 0.38), "c2": (0.33, 0.29, 0.25), "rough": (0.72, 0.92), "metal": 0.0,  "disp": 0.004, "noise_scale": 0.10, "bump": 1.5, "wear": 0.08, "cavity": 0.30},
}

# 12 evenly distributed unit hemisphere ray directions for fast BVH AO
HEMI_RAYS = [
    Vector((0.0, 0.0, 1.0)),
    Vector((0.65, 0.0, 0.76)).normalized(),
    Vector((-0.65, 0.0, 0.76)).normalized(),
    Vector((0.0, 0.65, 0.76)).normalized(),
    Vector((0.0, -0.65, 0.76)).normalized(),
    Vector((0.55, 0.55, 0.62)).normalized(),
    Vector((-0.55, 0.55, 0.62)).normalized(),
    Vector((0.55, -0.55, 0.62)).normalized(),
    Vector((-0.55, -0.55, 0.62)).normalized(),
    Vector((0.88, 0.25, 0.40)).normalized(),
    Vector((-0.88, -0.25, 0.40)).normalized(),
    Vector((0.25, -0.88, 0.40)).normalized(),
]


def parse_hex(h):
    if not h or not isinstance(h, str):
        return None
    s = h.strip().lstrip("#")
    if len(s) != 6:
        return None
    return (int(s[0:2], 16) / 255.0, int(s[2:4], 16) / 255.0, int(s[4:6], 16) / 255.0)


def periodic_noise(n, freq, seed=0):
    rng = np.random.default_rng(seed)
    grid = rng.random((freq, freq), dtype=np.float32)
    coords = np.linspace(0.0, float(freq), n, endpoint=False, dtype=np.float32)
    ix = np.floor(coords).astype(np.int32)
    fx = coords - ix
    sx = fx * fx * (3.0 - 2.0 * fx)
    ix0 = ix % freq
    ix1 = (ix + 1) % freq
    g00 = grid[ix0[:, None], ix0[None, :]]
    g10 = grid[ix1[:, None], ix0[None, :]]
    g01 = grid[ix0[:, None], ix1[None, :]]
    g11 = grid[ix1[:, None], ix1[None, :]]
    top = g00 * (1.0 - sx[None, :]) + g01 * sx[None, :]
    bot = g10 * (1.0 - sx[None, :]) + g11 * sx[None, :]
    return top * (1.0 - sx[:, None]) + bot * sx[:, None]


def fbm_map(n, base_freq=8, octaves=4, seed=17):
    acc = np.zeros((n, n), dtype=np.float32)
    amp = 0.5
    norm = 0.0
    for o in range(octaves):
        f = max(2, min(n // 2, base_freq * (2 ** o)))
        acc += amp * periodic_noise(n, f, seed + o * 29)
        norm += amp
        amp *= 0.5
    return acc / max(norm, 1e-6)


def make_packed_image(name, size, flat_rgba, cs="sRGB"):
    img = bpy.data.images.new(name, width=size, height=size, alpha=True)
    img.pixels.foreach_set(flat_rgba)
    try:
        img.colorspace_settings.name = cs
    except Exception:
        pass
    img.pack()
    return img


def build_detailed_pbr_material(name, style_key, res=512, tint=None, vcol_name="DSH_AO_Curvature"):
    cfg = STYLES[style_key]
    n_lo = fbm_map(res, 6, 4, 21)
    n_md = fbm_map(res, 18, 3, 53)
    n_hi = fbm_map(res, 42, 2, 97)
    height = np.clip(0.45 * n_lo + 0.35 * n_md + 0.20 * n_hi, 0.0, 1.0)

    c1 = np.array(cfg["c1"], dtype=np.float32)
    c2 = np.array(cfg["c2"], dtype=np.float32)
    if tint is not None:
        t = np.array(tint, dtype=np.float32)
        # Keep natural physically-based albedo range (never clipped neon)
        t = np.clip(t, 0.04, 0.84)
        c1 = np.clip(c1 * 0.25 + t * 0.75, 0.04, 0.84)
        c2 = np.clip(c1 * 0.64, 0.03, 0.72)

    albedo = np.empty((res, res, 4), dtype=np.float32)
    for ch in range(3):
        albedo[:, :, ch] = np.clip(c1[ch] * (1.0 - height) + c2[ch] * height, 0.03, 0.86)
    albedo[:, :, 3] = 1.0

    r_lo, r_hi = cfg["rough"]
    r_val = np.clip(r_lo + (r_hi - r_lo) * (0.6 * (1.0 - height) + 0.4 * n_hi), 0.06, 0.97)
    rough = np.empty((res, res, 4), dtype=np.float32)
    rough[:, :, 0] = r_val
    rough[:, :, 1] = r_val
    rough[:, :, 2] = r_val
    rough[:, :, 3] = 1.0

    bump = float(cfg["bump"])
    dx = (np.roll(height, -1, axis=1) - np.roll(height, 1, axis=1)) * 0.5 * bump
    dy = (np.roll(height, -1, axis=0) - np.roll(height, 1, axis=0)) * 0.5 * bump
    nx, ny, nz = -dx, -dy, np.ones_like(height)
    inv = 1.0 / np.sqrt(nx * nx + ny * ny + nz * nz + 1e-8)
    normal = np.empty((res, res, 4), dtype=np.float32)
    normal[:, :, 0] = np.clip(nx * inv * 0.5 + 0.5, 0.0, 1.0)
    normal[:, :, 1] = np.clip(ny * inv * 0.5 + 0.5, 0.0, 1.0)
    normal[:, :, 2] = np.clip(nz * inv * 0.5 + 0.5, 0.0, 1.0)
    normal[:, :, 3] = 1.0

    img_a = make_packed_image(f"{name}_Albedo", res, albedo.ravel(), "sRGB")
    img_r = make_packed_image(f"{name}_Rough", res, rough.ravel(), "Non-Color")
    img_n = make_packed_image(f"{name}_Norm", res, normal.ravel(), "Non-Color")

    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])

    n_a = nt.nodes.new("ShaderNodeTexImage")
    n_a.image = img_a

    # Multiply baked Vertex AO + Curvature Cavity/Wear directly with Albedo (glTF 2.0 COLOR_0 native!)
    vcol = nt.nodes.new("ShaderNodeVertexColor")
    vcol.layer_name = vcol_name
    mix = nt.nodes.new("ShaderNodeMix")
    mix.data_type = "RGBA"
    mix.blend_type = "MULTIPLY"
    mix.inputs["Factor"].default_value = 1.0
    nt.links.new(n_a.outputs["Color"], mix.inputs[6])   # A
    nt.links.new(vcol.outputs["Color"], mix.inputs[7])  # B
    nt.links.new(mix.outputs[2], bsdf.inputs["Base Color"])

    n_r = nt.nodes.new("ShaderNodeTexImage")
    n_r.image = img_r
    nt.links.new(n_r.outputs["Color"], bsdf.inputs["Roughness"])

    n_n = nt.nodes.new("ShaderNodeTexImage")
    n_n.image = img_n
    nmap = nt.nodes.new("ShaderNodeNormalMap")
    nmap.inputs["Strength"].default_value = 0.9
    nt.links.new(n_n.outputs["Color"], nmap.inputs["Color"])
    nt.links.new(nmap.outputs["Normal"], bsdf.inputs["Normal"])

    bsdf.inputs["Metallic"].default_value = float(cfg["metal"])
    return mat


def ensure_box_uv(obj):
    if len(obj.data.uv_layers) > 0:
        return False
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    uv = bm.loops.layers.uv.verify()
    for f in bm.faces:
        n = f.normal
        ax, ay, az = abs(n.x), abs(n.y), abs(n.z)
        for loop in f.loops:
            co = loop.vert.co
            if az >= ax and az >= ay:
                loop[uv].uv = (co.x, co.y)
            elif ax >= ay and ax >= az:
                loop[uv].uv = (co.y, co.z)
            else:
                loop[uv].uv = (co.x, co.z)
    bm.to_mesh(obj.data)
    bm.free()
    obj.data.update()
    return True


def bake_ao_and_curvature_vcol(obj, cavity_strength=0.38, wear_strength=0.16, layer_name="DSH_AO_Curvature"):
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    bm.verts.ensure_lookup_table()
    bm.normal_update()

    # Compute bounding radius for ray AO reach
    pts = [v.co for v in bm.verts]
    if not pts:
        bm.free()
        return {"ao_min": 1.0, "ao_mean": 1.0}
    lo = Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts)))
    hi = Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
    ao_dist = max((hi - lo).length * 0.22, 0.08)
    eps = max(ao_dist * 0.005, 1e-4)

    bvh = BVHTree.FromBMesh(bm)
    color_layer = bm.loops.layers.color.get(layer_name) or bm.loops.layers.color.new(layer_name)

    vert_shade = {}
    ao_vals = []
    for v in bm.verts:
        n = v.normal.normalized() if v.normal.length > 1e-6 else Vector((0, 0, 1))
        # Build tangent frame around vertex normal
        ref = Vector((0, 0, 1)) if abs(n.z) < 0.9 else Vector((1, 0, 0))
        t1 = n.cross(ref).normalized()
        t2 = n.cross(t1).normalized()

        hits = 0
        origin = v.co + n * eps
        for rd in HEMI_RAYS:
            world_dir = (t1 * rd.x + t2 * rd.y + n * rd.z).normalized()
            hit_loc, _hn, _idx, dist = bvh.ray_cast(origin, world_dir, ao_dist)
            if hit_loc is not None and dist is not None:
                hits += 1
        ao = 1.0 - (hits / float(len(HEMI_RAYS))) * cavity_strength
        ao_vals.append(ao)

        # Signed dihedral curvature: negative=crevice, positive=convex ridge
        angles = []
        for e in v.link_edges:
            if len(e.link_faces) == 2:
                try:
                    angles.append(e.calc_face_angle_signed(0.0))
                except Exception:
                    pass
        curv = (sum(angles) / float(len(angles))) if angles else 0.0
        # Convex edge wear lightens edges subtly; concave crevices darken subtly
        curv_delta = max(-cavity_strength * 0.55, min(wear_strength, curv * 0.25))
        shade = max(0.32, min(1.0, ao + curv_delta))
        vert_shade[v.index] = (shade, shade * 0.99, shade * 0.98, 1.0)

    for f in bm.faces:
        for loop in f.loops:
            loop[color_layer] = vert_shade.get(loop.vert.index, (1.0, 1.0, 1.0, 1.0))

    bm.to_mesh(obj.data)
    bm.free()
    obj.data.update()
    # Set active color attribute so glTF exporter emits COLOR_0
    if hasattr(obj.data, "color_attributes") and layer_name in obj.data.color_attributes:
        obj.data.color_attributes.active_color = obj.data.color_attributes[layer_name]
    return {"ao_min": round(min(ao_vals), 3), "ao_mean": round(sum(ao_vals) / max(len(ao_vals), 1), 3)}


try:
    if not HAS_NP:
        raise RuntimeError("NumPy unavailable inside Blender Python")
    P = json.load(open(sys.argv[-1], encoding="utf-8"))
    src = P["source"]
    out = P["out"]
    style = str(P.get("style", "stone_carved")).lower().strip()
    if style not in STYLES:
        raise ValueError("Unknown style: " + style + ". Valid: " + ", ".join(sorted(STYLES.keys())))
    detail_level = str(P.get("detail_level", "medium")).lower().strip()
    res = max(256, min(1024, int(P.get("resolution", 512))))
    tint = parse_hex(P.get("tint_hex"))
    micro_relief = bool(P.get("micro_relief", True))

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
    meshes = [o for o in all_objs if o.type == "MESH" and not o.name.endswith(("-col", "-convcol", "-colonly", "-convcolonly"))]
    if not meshes:
        raise ValueError("No visual meshes found")

    cfg = STYLES[style]
    mat = build_detailed_pbr_material(f"DSH_Detail_{style}", style, res=res, tint=tint)

    disp_tex = None
    if micro_relief and not rigged and detail_level != "none":
        disp_tex = bpy.data.textures.new("DSH_MicroRelief", type="CLOUDS")
        disp_tex.noise_scale = float(cfg["noise_scale"])
        disp_tex.noise_depth = 3

    processed = []
    ao_summary = []
    mult = {"subtle": 0.5, "medium": 1.0, "high": 1.6}.get(detail_level, 1.0)

    for o in meshes:
        bm = bmesh.new()
        bm.from_mesh(o.data)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        bm.to_mesh(o.data)
        bm.free()
        o.data.polygons.foreach_set("use_smooth", [True] * len(o.data.polygons))
        o.data.update()

        if not rigged and micro_relief and disp_tex is not None:
            # Optional gentle subdivision if mesh is very low-poly so micro-relief has resolution
            if len(o.data.polygons) < 1200 and detail_level in ("medium", "high"):
                sub = o.modifiers.new("DSH_DetailSubsurf", "SUBSURF")
                sub.levels = 1
                sub.render_levels = 1
                bpy.context.view_layer.objects.active = o
                bpy.ops.object.modifier_apply(modifier=sub.name)
            disp = o.modifiers.new("DSH_MicroDisplace", "DISPLACE")
            disp.texture = disp_tex
            disp.strength = float(cfg["disp"]) * mult
            disp.mid_level = 0.5
            bpy.context.view_layer.objects.active = o
            bpy.ops.object.modifier_apply(modifier=disp.name)

        ensure_box_uv(o)
        ao_info = bake_ao_and_curvature_vcol(o, cavity_strength=float(cfg["cavity"]), wear_strength=float(cfg["wear"]))
        ao_summary.append({"mesh": o.name, **ao_info})
        o.data.materials.clear()
        o.data.materials.append(mat)
        processed.append(o.name)

    os.makedirs(os.path.dirname(out), exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=out,
        export_format="GLB",
        export_yup=True,
        export_materials="EXPORT",
        export_texcoords=True,
        export_normals=True,
        export_attributes=True,
        export_animations=True,
    )
    R.update({
        "ok": True,
        "style": style,
        "detail_level": detail_level,
        "resolution": res,
        "rigged_preserved": rigged,
        "micro_relief_applied": bool(micro_relief and not rigged),
        "ao_curvature_baked": True,
        "processed_meshes": processed,
        "ao_stats": ao_summary[:20],
        "file_bytes": os.path.getsize(out),
    })
except BaseException:
    R["error"] = traceback.format_exc(limit=10)[-5000:]

print("@@DSH_BEGIN@@")
print(json.dumps(R))
print("@@DSH_END@@")
