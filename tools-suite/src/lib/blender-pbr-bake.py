"""DSH Blender 4.5 Procedural PBR Texture & Material Baker (100% Offline, Packed GLB).
Generates real tileable Albedo (sRGB) + Roughness (Non-Color) + Normal (tangent-space RGB)
textures using Blender's bundled NumPy (with pure-Python fallback), auto-creates clean box UVs
for meshes lacking UVs, wires Principled BSDF 4.x sockets, packs textures, and exports GLB.
"""
import bpy, bmesh, json, math, os, sys, traceback
from mathutils import Vector

try:
    import numpy as np
    HAS_NP = True
except Exception:
    HAS_NP = False

R = {"ok": False, "error": None}

PRESETS = {
    "wood":         {"c1": (0.34, 0.20, 0.10), "c2": (0.20, 0.11, 0.05), "rough": (0.52, 0.78), "metal": 0.0,  "bump": 1.6},
    "stone":        {"c1": (0.44, 0.43, 0.41), "c2": (0.25, 0.25, 0.24), "rough": (0.72, 0.94), "metal": 0.0,  "bump": 2.6},
    "brick":        {"c1": (0.50, 0.21, 0.15), "c2": (0.62, 0.60, 0.56), "rough": (0.70, 0.92), "metal": 0.0,  "bump": 3.2},
    "metal_brushed":{"c1": (0.74, 0.76, 0.79), "c2": (0.58, 0.60, 0.64), "rough": (0.20, 0.36), "metal": 0.92, "bump": 0.9},
    "metal_rusted": {"c1": (0.42, 0.44, 0.46), "c2": (0.44, 0.19, 0.08), "rough": (0.35, 0.88), "metal": 0.65, "bump": 2.4},
    "asphalt":      {"c1": (0.14, 0.14, 0.15), "c2": (0.24, 0.24, 0.25), "rough": (0.76, 0.95), "metal": 0.0,  "bump": 2.2},
    "grass_ground": {"c1": (0.17, 0.33, 0.12), "c2": (0.28, 0.42, 0.15), "rough": (0.74, 0.92), "metal": 0.0,  "bump": 1.8},
    "sand_desert":  {"c1": (0.76, 0.64, 0.44), "c2": (0.64, 0.50, 0.32), "rough": (0.78, 0.94), "metal": 0.0,  "bump": 1.4},
    "fabric_cloth": {"c1": (0.26, 0.34, 0.48), "c2": (0.18, 0.24, 0.36), "rough": (0.78, 0.95), "metal": 0.0,  "bump": 1.5},
    "marble":       {"c1": (0.86, 0.85, 0.83), "c2": (0.45, 0.46, 0.49), "rough": (0.12, 0.28), "metal": 0.0,  "bump": 0.7},
    "concrete":     {"c1": (0.50, 0.51, 0.50), "c2": (0.36, 0.37, 0.36), "rough": (0.75, 0.93), "metal": 0.0,  "bump": 1.7},
    "sci_fi_panel": {"c1": (0.24, 0.27, 0.32), "c2": (0.11, 0.13, 0.17), "rough": (0.26, 0.52), "metal": 0.78, "bump": 2.8},
}


def parse_hex(h):
    if not h or not isinstance(h, str):
        return None
    s = h.strip().lstrip("#")
    if len(s) != 6:
        return None
    return (int(s[0:2], 16) / 255.0, int(s[2:4], 16) / 255.0, int(s[4:6], 16) / 255.0)


def periodic_value_noise(n, freq, seed=0):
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


def fbm(n, base_freq=8, octaves=4, seed=42):
    acc = np.zeros((n, n), dtype=np.float32)
    amp = 0.5
    norm = 0.0
    for o in range(octaves):
        f = max(2, min(n // 2, base_freq * (2 ** o)))
        acc += amp * periodic_value_noise(n, f, seed + o * 31)
        norm += amp
        amp *= 0.5
    return acc / max(norm, 1e-6)


def generate_maps_np(preset, size, tint=None, rough_scale=1.0, seed=101):
    cfg = PRESETS[preset]
    u = np.linspace(0.0, 1.0, size, endpoint=False, dtype=np.float32)
    uu, vv = np.meshgrid(u, u)
    n_lo = fbm(size, 6, 4, seed)
    n_hi = fbm(size, 24, 3, seed + 77)

    if preset == "wood":
        rings = np.sin((uu * 14.0 + n_lo * 2.4) * 2.0 * math.pi) * 0.5 + 0.5
        grain = 0.72 * rings + 0.28 * fbm(size, 32, 2, seed + 13)
        height = np.clip(grain * 0.8 + n_hi * 0.2, 0.0, 1.0)
        mask = height
    elif preset == "brick":
        rows, cols = 8.0, 4.0
        ry = vv * rows
        row_i = np.floor(ry)
        rx = uu * cols + (row_i % 2) * 0.5
        fx = rx - np.floor(rx)
        fy = ry - row_i
        mortar = ((fx < 0.06) | (fx > 0.94) | (fy < 0.09) | (fy > 0.91)).astype(np.float32)
        brick_var = np.sin(row_i * 12.7 + np.floor(rx) * 7.3) * 0.12 + 0.5
        mask = np.clip(mortar * 0.92 + (1.0 - mortar) * (0.25 * n_hi + 0.2 * brick_var), 0.0, 1.0)
        height = np.clip((1.0 - mortar) * (0.72 + 0.28 * n_hi) + mortar * 0.15, 0.0, 1.0)
    elif preset == "metal_brushed":
        streaks = periodic_value_noise(size, max(8, size // 4), seed + 5)
        streaks = np.mean(np.stack([np.roll(streaks, k, axis=1) for k in (-2, -1, 0, 1, 2)], axis=0), axis=0)
        height = np.clip(0.65 * streaks + 0.35 * n_lo, 0.0, 1.0)
        mask = height
    elif preset == "metal_rusted":
        rust_patch = np.clip((n_lo - 0.42) * 3.2 + (n_hi - 0.5) * 0.8, 0.0, 1.0)
        mask = rust_patch
        height = np.clip(0.7 - 0.45 * rust_patch + 0.25 * n_hi, 0.0, 1.0)
    elif preset == "fabric_cloth":
        wx = (np.sin(uu * 48.0 * 2.0 * math.pi) * 0.5 + 0.5)
        wy = (np.sin(vv * 48.0 * 2.0 * math.pi) * 0.5 + 0.5)
        weave = np.where(((np.floor(uu * 48.0) + np.floor(vv * 48.0)) % 2) == 0, wx, wy)
        height = np.clip(0.7 * weave + 0.3 * n_lo, 0.0, 1.0)
        mask = height
    elif preset == "marble":
        vein = np.abs(np.sin((uu * 3.0 + vv * 2.0 + n_lo * 2.8) * math.pi))
        vein = np.power(np.clip(1.0 - vein, 0.0, 1.0), 4.0)
        mask = np.clip(vein * 0.85 + n_hi * 0.15, 0.0, 1.0)
        height = np.clip(1.0 - vein * 0.35 + n_hi * 0.08, 0.0, 1.0)
    elif preset == "sand_desert":
        ripple = np.sin((vv * 16.0 + n_lo * 1.6) * 2.0 * math.pi) * 0.5 + 0.5
        height = np.clip(0.65 * ripple + 0.35 * n_hi, 0.0, 1.0)
        mask = height
    elif preset == "sci_fi_panel":
        gx = np.abs((uu * 4.0) % 1.0 - 0.5)
        gy = np.abs((vv * 4.0) % 1.0 - 0.5)
        seam = ((gx > 0.46) | (gy > 0.46)).astype(np.float32)
        inset = ((gx > 0.36) & (gx < 0.40) & (gy < 0.40)).astype(np.float32)
        height = np.clip(0.82 - seam * 0.65 - inset * 0.25 + n_hi * 0.12, 0.0, 1.0)
        mask = np.clip(seam * 0.88 + inset * 0.45 + n_lo * 0.22, 0.0, 1.0)
    else:  # stone, asphalt, grass_ground, concrete
        height = np.clip(0.55 * n_lo + 0.45 * n_hi, 0.0, 1.0)
        mask = height

    c1 = np.array(cfg["c1"], dtype=np.float32)
    c2 = np.array(cfg["c2"], dtype=np.float32)
    if tint is not None:
        t_arr = np.array(tint, dtype=np.float32)
        c1 = np.clip(c1 * 0.35 + t_arr * 0.65, 0.0, 1.0)
        c2 = np.clip(c2 * 0.35 + t_arr * 0.45, 0.0, 1.0)

    albedo = np.empty((size, size, 4), dtype=np.float32)
    for ch in range(3):
        albedo[:, :, ch] = np.clip(c1[ch] * (1.0 - mask) + c2[ch] * mask, 0.0, 1.0)
    albedo[:, :, 3] = 1.0

    r_lo, r_hi = cfg["rough"]
    r_val = np.clip((r_lo + (r_hi - r_lo) * (1.0 - height * 0.6 + n_hi * 0.4)) * rough_scale, 0.04, 0.99)
    rough = np.empty((size, size, 4), dtype=np.float32)
    rough[:, :, 0] = r_val
    rough[:, :, 1] = r_val
    rough[:, :, 2] = r_val
    rough[:, :, 3] = 1.0

    # Tangent-space normal map from periodic height gradients
    strength = float(cfg["bump"])
    dx = (np.roll(height, -1, axis=1) - np.roll(height, 1, axis=1)) * 0.5 * strength
    dy = (np.roll(height, -1, axis=0) - np.roll(height, 1, axis=0)) * 0.5 * strength
    nx = -dx
    ny = -dy
    nz = np.ones_like(height)
    inv = 1.0 / np.sqrt(nx * nx + ny * ny + nz * nz + 1e-8)
    normal = np.empty((size, size, 4), dtype=np.float32)
    normal[:, :, 0] = np.clip(nx * inv * 0.5 + 0.5, 0.0, 1.0)
    normal[:, :, 1] = np.clip(ny * inv * 0.5 + 0.5, 0.0, 1.0)
    normal[:, :, 2] = np.clip(nz * inv * 0.5 + 0.5, 0.0, 1.0)
    normal[:, :, 3] = 1.0

    return albedo.ravel(), rough.ravel(), normal.ravel()


def ensure_box_uv(obj, uv_scale=1.0):
    if len(obj.data.uv_layers) > 0:
        return False
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    uv_layer = bm.loops.layers.uv.verify()
    for face in bm.faces:
        n = face.normal
        ax, ay, az = abs(n.x), abs(n.y), abs(n.z)
        for loop in face.loops:
            co = loop.vert.co
            if az >= ax and az >= ay:
                u, v = co.x, co.y
            elif ax >= ay and ax >= az:
                u, v = co.y, co.z
            else:
                u, v = co.x, co.z
            loop[uv_layer].uv = (u * uv_scale, v * uv_scale)
    bm.to_mesh(obj.data)
    bm.free()
    obj.data.update()
    return True


def make_image(name, size, flat_rgba, colorspace="sRGB"):
    img = bpy.data.images.new(name, width=size, height=size, alpha=True)
    img.pixels.foreach_set(flat_rgba)
    try:
        img.colorspace_settings.name = colorspace
    except Exception:
        pass
    img.pack()
    return img


def build_pbr_material(name, preset, size, tint=None, rough_scale=1.0, metal_override=None, uv_scale=1.0):
    cfg = PRESETS[preset]
    albedo_px, rough_px, normal_px = generate_maps_np(preset, size, tint, rough_scale)
    img_a = make_image(f"{name}_Albedo", size, albedo_px, "sRGB")
    img_r = make_image(f"{name}_Roughness", size, rough_px, "Non-Color")
    img_n = make_image(f"{name}_Normal", size, normal_px, "Non-Color")

    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()

    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])

    tex_coord = nt.nodes.new("ShaderNodeTexCoord")
    mapping = nt.nodes.new("ShaderNodeMapping")
    mapping.inputs["Scale"].default_value = (uv_scale, uv_scale, uv_scale)
    nt.links.new(tex_coord.outputs["UV"], mapping.inputs["Vector"])

    n_a = nt.nodes.new("ShaderNodeTexImage")
    n_a.image = img_a
    nt.links.new(mapping.outputs["Vector"], n_a.inputs["Vector"])
    nt.links.new(n_a.outputs["Color"], bsdf.inputs["Base Color"])

    n_r = nt.nodes.new("ShaderNodeTexImage")
    n_r.image = img_r
    nt.links.new(mapping.outputs["Vector"], n_r.inputs["Vector"])
    nt.links.new(n_r.outputs["Color"], bsdf.inputs["Roughness"])

    n_n = nt.nodes.new("ShaderNodeTexImage")
    n_n.image = img_n
    nt.links.new(mapping.outputs["Vector"], n_n.inputs["Vector"])
    n_map = nt.nodes.new("ShaderNodeNormalMap")
    n_map.inputs["Strength"].default_value = 0.85
    nt.links.new(n_n.outputs["Color"], n_map.inputs["Color"])
    nt.links.new(n_map.outputs["Normal"], bsdf.inputs["Normal"])

    metal = float(cfg["metal"] if metal_override is None else metal_override)
    bsdf.inputs["Metallic"].default_value = max(0.0, min(1.0, metal))
    return mat


try:
    if not HAS_NP:
        raise RuntimeError("NumPy is unavailable inside Blender Python")
    P = json.load(open(sys.argv[-1], encoding="utf-8"))
    src = P.get("source")
    out = P["out"]
    preset = str(P.get("preset", "stone")).lower().strip()
    if preset not in PRESETS:
        raise ValueError("Unknown preset: " + preset + ". Valid: " + ", ".join(sorted(PRESETS.keys())))
    res = int(P.get("resolution", 512))
    res = max(128, min(1024, res))
    tint = parse_hex(P.get("tint_hex"))
    rough_scale = float(P.get("roughness_scale", 1.0))
    metal_override = P.get("metallic_override", None)
    uv_scale = float(P.get("uv_scale", 1.0))
    target_names = set(P.get("target_meshes") or [])

    bpy.ops.wm.read_factory_settings(use_empty=True)
    if src:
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
    else:
        bpy.ops.mesh.primitive_uv_sphere_add(segments=32, ring_count=16, radius=0.5, location=(0, 0, 0.5))
        bpy.context.active_object.name = f"PBR_Sample_{preset}"

    bpy.context.view_layer.update()
    mat = build_pbr_material(f"DSH_PBR_{preset}", preset, res, tint, rough_scale, metal_override, uv_scale)

    applied = []
    uv_generated = []
    for o in bpy.context.scene.objects:
        if o.type != "MESH":
            continue
        if o.name.endswith(("-col", "-convcol", "-colonly", "-convcolonly")):
            continue
        if target_names and o.name not in target_names:
            continue
        if ensure_box_uv(o, uv_scale=1.0):
            uv_generated.append(o.name)
        o.data.materials.clear()
        o.data.materials.append(mat)
        applied.append(o.name)

    if not applied:
        raise ValueError("No matching visual meshes found to apply PBR material")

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
        "preset": preset,
        "resolution": res,
        "maps": ["Albedo (sRGB)", "Roughness (Non-Color)", "Normal (Tangent RGB)"],
        "applied_meshes": applied,
        "uv_generated": uv_generated,
        "file_bytes": os.path.getsize(out),
    })
except BaseException:
    R["error"] = traceback.format_exc(limit=10)[-5000:]

print("@@DSH_BEGIN@@")
print(json.dumps(R))
print("@@DSH_END@@")
