"""DSH Multi-View 360 Studio & Diagnostic Turntable Renderer (Blender 4.5 headless).
Payload JSON after `--`:
  { "source": "<abs model path>", "out": "<abs png path>", "size": 512, "engine": "auto", "mode": "beauty_4" }

Modes:
  - beauty_4   (default): 2x2 studio sheet (Front, Right, Back, 3/4 Hero) with 3-point lighting.
  - ortho_6             : 3x2 zero-perspective ORTHOGRAPHIC 6-side blueprint (Front, Right, Back, Left, Top, Bottom).
  - wireframe           : 2x2 matte clay + dark wireframe overlay (Front, Right, Back, 3/4 Hero) showing polygon density & edge flow.
  - diagnostic          : 2x2 QA sheet of hero/front angle (Beauty, Wireframe, Normal Map Shader, Pure White-on-Black Silhouette Mask).
"""
import bpy, json, sys, os, math, traceback
from mathutils import Vector

R = {"ok": False, "error": None}


def setup_studio(center: Vector, radius: float, with_floor=True):
    world = bpy.data.worlds.new("DSH_TurntableWorld")
    bpy.context.scene.world = world
    world.use_nodes = True
    nt = world.node_tree
    bg = nt.nodes.get("Background")
    if bg:
        bg.inputs[0].default_value = (0.075, 0.085, 0.105, 1.0)
        bg.inputs[1].default_value = 1.15

    if with_floor:
        bpy.ops.mesh.primitive_plane_add(size=max(radius * 10.0, 6.0), location=(center.x, center.y, center.z - radius))
        floor = bpy.context.active_object
        floor.name = "DSH_StudioFloor"
        fmat = bpy.data.materials.new("DSH_FloorMat")
        fmat.use_nodes = True
        bsdf = fmat.node_tree.nodes.get("Principled BSDF")
        if bsdf:
            bsdf.inputs["Base Color"].default_value = (0.11, 0.12, 0.145, 1.0)
            bsdf.inputs["Roughness"].default_value = 0.85
        floor.data.materials.append(fmat)

    def add_light(name, energy, loc, color=(1.0, 1.0, 1.0), lsize=2.0):
        ldata = bpy.data.lights.new(name=name, type="AREA")
        ldata.energy = energy * max(radius * radius, 0.4)
        ldata.color = color
        ldata.size = lsize * max(radius, 0.5)
        lobj = bpy.data.objects.new(name, ldata)
        bpy.context.scene.collection.objects.link(lobj)
        lobj.location = center + Vector(loc) * radius
        direction = center - lobj.location
        lobj.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()

    add_light("KeyLight", 85.0, (2.2, -2.4, 2.2), (1.0, 0.97, 0.92), 1.8)
    add_light("FillLight", 40.0, (-2.6, -1.6, 1.2), (0.82, 0.90, 1.0), 2.5)
    add_light("RimLight", 60.0, (0.0, 2.8, 2.0), (0.95, 0.98, 1.0), 1.6)


def point_camera(cam, pos: Vector, target: Vector):
    cam.location = pos
    direction = target - pos
    if abs(direction.x) < 1e-6 and abs(direction.y) < 1e-6:
        # Pure top (looking -Z) or bottom (looking +Z) orthographic alignment
        cam.rotation_euler = (0.0, 0.0, 0.0) if direction.z < 0 else (math.pi, 0.0, 0.0)
    else:
        cam.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()


def make_flat_material(name, kind):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    if kind == "clay":
        bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
        bsdf.inputs["Base Color"].default_value = (0.72, 0.74, 0.78, 1.0)
        bsdf.inputs["Roughness"].default_value = 0.65
        nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    elif kind == "wire":
        em = nt.nodes.new("ShaderNodeEmission")
        em.inputs["Color"].default_value = (0.04, 0.06, 0.10, 1.0)
        em.inputs["Strength"].default_value = 1.0
        nt.links.new(em.outputs["Emission"], out.inputs["Surface"])
    elif kind == "normal":
        geom = nt.nodes.new("ShaderNodeNewGeometry")
        vmath = nt.nodes.new("ShaderNodeVectorMath")
        vmath.operation = "SCALE"
        vmath.inputs["Scale"].default_value = 0.5
        vadd = nt.nodes.new("ShaderNodeVectorMath")
        vadd.operation = "ADD"
        vadd.inputs[1].default_value = (0.5, 0.5, 0.5)
        em = nt.nodes.new("ShaderNodeEmission")
        em.inputs["Strength"].default_value = 1.0
        nt.links.new(geom.outputs["Normal"], vmath.inputs[0])
        nt.links.new(vmath.outputs["Vector"], vadd.inputs[0])
        nt.links.new(vadd.outputs["Vector"], em.inputs["Color"])
        nt.links.new(em.outputs["Emission"], out.inputs["Surface"])
    elif kind == "silhouette":
        em = nt.nodes.new("ShaderNodeEmission")
        em.inputs["Color"].default_value = (1.0, 1.0, 1.0, 1.0)
        em.inputs["Strength"].default_value = 1.0
        nt.links.new(em.outputs["Emission"], out.inputs["Surface"])
    return mat


def save_orig_materials(meshes):
    return {o.name: list(o.data.materials) for o in meshes}


def restore_materials(meshes, saved):
    for o in meshes:
        o.data.materials.clear()
        for m in saved.get(o.name, []):
            o.data.materials.append(m)


def apply_material(meshes, mat):
    for o in meshes:
        o.data.materials.clear()
        o.data.materials.append(mat)


def add_wire_overlays(meshes, wire_mat, radius):
    overlays = []
    thickness = max(0.0015, radius * 0.0045)
    for o in meshes:
        dup_data = o.data.copy()
        dup = bpy.data.objects.new(o.name + "__DSHWire", dup_data)
        dup.matrix_world = o.matrix_world.copy()
        bpy.context.scene.collection.objects.link(dup)
        dup.data.materials.clear()
        dup.data.materials.append(wire_mat)
        mod = dup.modifiers.new("DSH_Wire", "WIREFRAME")
        mod.thickness = thickness
        mod.use_replace = True
        mod.offset = 0.02
        overlays.append(dup)
    return overlays


def remove_objects(objs):
    for o in objs:
        data = o.data
        bpy.data.objects.remove(o, do_unlink=True)
        if data and data.users == 0:
            bpy.data.meshes.remove(data)


def stitch_grid(tile_paths, cols, rows, tile, out_png):
    out_w, out_h = tile * cols, tile * rows
    sheet = bpy.data.images.new("DSH_ContactSheet", width=out_w, height=out_h, alpha=True)
    buf = [0.0] * (out_w * out_h * 4)

    # Top-to-bottom, left-to-right into Blender's bottom-up pixel buffer
    for idx, tp in enumerate(tile_paths):
        r = idx // cols
        c = idx % cols
        ox = c * tile
        oy = (rows - 1 - r) * tile
        img = bpy.data.images.load(tp)
        px = list(img.pixels[:])
        for row in range(tile):
            src_start = row * tile * 4
            dst_start = ((oy + row) * out_w + ox) * 4
            buf[dst_start : dst_start + tile * 4] = px[src_start : src_start + tile * 4]
        bpy.data.images.remove(img)

    # Crisp 2px grid dividers
    div_col = [0.22, 0.25, 0.30, 1.0]
    for c in range(1, cols):
        gx = c * tile
        for y in range(out_h):
            for dx in (-1, 0):
                p = (y * out_w + (gx + dx)) * 4
                buf[p : p + 4] = div_col
    for r in range(1, rows):
        gy = r * tile
        for x in range(out_w):
            for dy in (-1, 0):
                p = ((gy + dy) * out_w + x) * 4
                buf[p : p + 4] = div_col

    sheet.pixels[:] = buf
    os.makedirs(os.path.dirname(out_png) or ".", exist_ok=True)
    sheet.filepath_raw = out_png
    sheet.file_format = "PNG"
    sheet.save()
    return out_w, out_h


try:
    payload = json.load(open(sys.argv[-1], encoding="utf-8"))
    src = payload["source"]
    out_png = payload["out"]
    tile = max(256, min(1024, int(payload.get("size", 512))))
    req_engine = str(payload.get("engine", "auto")).lower()
    mode = str(payload.get("mode", "beauty_4")).lower().strip()
    if mode not in ("beauty_4", "ortho_6", "wireframe", "diagnostic"):
        raise ValueError("Invalid mode: " + mode + ". Valid: beauty_4, ortho_6, wireframe, diagnostic")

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
            raise ValueError("Unsupported format: " + ext)

    bpy.context.view_layer.update()
    meshes = [o for o in bpy.context.scene.objects if o.type == "MESH" and not o.name.endswith(("-col", "-convcol", "-colonly", "-convcolonly"))]
    if not meshes:
        raise ValueError("No visible meshes to render")

    pts = [o.matrix_world @ Vector(c) for o in meshes for c in o.bound_box]
    lo = Vector(tuple(min(p[i] for p in pts) for i in range(3)))
    hi = Vector(tuple(max(p[i] for p in pts) for i in range(3)))
    size = hi - lo
    center = (lo + hi) * 0.5
    radius = max(size.length * 0.5, 0.05)
    max_dim = max(size.x, size.y, size.z, 0.1)

    for o in list(bpy.context.scene.objects):
        if o.type in ("CAMERA", "LIGHT"):
            bpy.data.objects.remove(o, do_unlink=True)

    setup_studio(center, radius, with_floor=(mode in ("beauty_4", "wireframe")))
    fl = bpy.data.objects.get("DSH_StudioFloor")
    if fl:
        fl.location.z = lo.z - 0.002

    cam_data = bpy.data.cameras.new("DSH_Cam")
    cam_data.lens = 50.0
    cam_data.clip_start = max(radius * 0.01, 0.005)
    cam_data.clip_end = max(radius * 80.0, 200.0)
    cam = bpy.data.objects.new("DSH_Cam", cam_data)
    bpy.context.scene.collection.objects.link(cam)
    bpy.context.scene.camera = cam

    scene = bpy.context.scene
    scene.render.resolution_x = tile
    scene.render.resolution_y = tile
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = "PNG"
    scene.view_settings.view_transform = "AgX" if "AgX" in [i.identifier for i in scene.view_settings.bl_rna.properties["view_transform"].enum_items] else "Filmic"

    def configure_engine(choice):
        if choice == "cycles":
            scene.render.engine = "CYCLES"
            scene.cycles.device = "CPU"
            scene.cycles.samples = 20
            scene.cycles.use_denoising = False
            return "CYCLES"
        avail = {i.identifier for i in scene.render.bl_rna.properties["engine"].enum_items}
        if "BLENDER_EEVEE_NEXT" in avail:
            scene.render.engine = "BLENDER_EEVEE_NEXT"
            scene.eevee.taa_render_samples = 16
            return "BLENDER_EEVEE_NEXT"
        if "BLENDER_EEVEE" in avail:
            scene.render.engine = "BLENDER_EEVEE"
            return "BLENDER_EEVEE"
        scene.render.engine = "CYCLES"
        scene.cycles.device = "CPU"
        scene.cycles.samples = 20
        return "CYCLES"

    used_engine = configure_engine("cycles" if req_engine == "cycles" else "eevee")
    dist = radius * 3.1
    tmp_dir = os.path.dirname(sys.argv[-1])

    def render_to(tp):
        global used_engine
        scene.render.filepath = tp
        try:
            bpy.ops.render.render(write_still=True)
        except Exception:
            if used_engine != "CYCLES":
                used_engine = configure_engine("cycles")
                bpy.ops.render.render(write_still=True)
            else:
                raise

    tile_paths = []
    if mode == "ortho_6":
        cam_data.type = "ORTHO"
        cam_data.ortho_scale = max_dim * 1.32
        views = [
            ("front",  Vector((0.0, -dist, 0.0))),
            ("right",  Vector((dist, 0.0, 0.0))),
            ("back",   Vector((0.0, dist, 0.0))),
            ("left",   Vector((-dist, 0.0, 0.0))),
            ("top",    Vector((0.0, 0.0, dist))),
            ("bottom", Vector((0.0, 0.0, -dist))),
        ]
        for vname, offset in views:
            point_camera(cam, center + offset, center)
            tp = os.path.join(tmp_dir, f"view_{vname}.png")
            render_to(tp)
            tile_paths.append(tp)
        out_w, out_h = stitch_grid(tile_paths, 3, 2, tile, out_png)
        layout = {"row1": ["front", "right", "back"], "row2": ["left", "top", "bottom"]}
        views_list = [v[0] for v in views]

    elif mode == "wireframe":
        clay_mat = make_flat_material("DSH_ClayMat", "clay")
        wire_mat = make_flat_material("DSH_WireMat", "wire")
        apply_material(meshes, clay_mat)
        overlays = add_wire_overlays(meshes, wire_mat, radius)
        views = [
            ("front", Vector((0.0, -dist, radius * 0.25))),
            ("right", Vector((dist, 0.0, radius * 0.25))),
            ("back", Vector((0.0, dist, radius * 0.25))),
            ("hero_3q", Vector((dist * 0.72, -dist * 0.72, dist * 0.48))),
        ]
        for vname, offset in views:
            point_camera(cam, center + offset, center)
            tp = os.path.join(tmp_dir, f"view_{vname}.png")
            render_to(tp)
            tile_paths.append(tp)
        remove_objects(overlays)
        out_w, out_h = stitch_grid(tile_paths, 2, 2, tile, out_png)
        layout = {"top_left": "front_wire", "top_right": "right_wire", "bottom_left": "back_wire", "bottom_right": "hero_3q_wire"}
        views_list = [v[0] for v in views]

    elif mode == "diagnostic":
        # Top-Left: Beauty | Top-Right: Clay+Wireframe | Bottom-Left: Normal Map | Bottom-Right: Silhouette Mask
        saved = save_orig_materials(meshes)
        clay_mat = make_flat_material("DSH_ClayMat", "clay")
        wire_mat = make_flat_material("DSH_WireMat", "wire")
        norm_mat = make_flat_material("DSH_NormMat", "normal")
        sil_mat = make_flat_material("DSH_SilMat", "silhouette")
        cam_data.type = "ORTHO"
        cam_data.ortho_scale = max_dim * 1.32
        point_camera(cam, center + Vector((0.0, -dist, 0.0)), center)

        # 1. Beauty
        tp1 = os.path.join(tmp_dir, "diag_beauty.png")
        render_to(tp1)
        # 2. Wireframe
        apply_material(meshes, clay_mat)
        overlays = add_wire_overlays(meshes, wire_mat, radius)
        tp2 = os.path.join(tmp_dir, "diag_wire.png")
        render_to(tp2)
        remove_objects(overlays)
        # 3. Normals
        bg = scene.world.node_tree.nodes.get("Background")
        orig_bg = tuple(bg.inputs[0].default_value) if bg else (0.075, 0.085, 0.105, 1.0)
        apply_material(meshes, norm_mat)
        tp3 = os.path.join(tmp_dir, "diag_normal.png")
        render_to(tp3)
        # 4. Pure White-on-Black Silhouette Mask
        if bg:
            bg.inputs[0].default_value = (0.0, 0.0, 0.0, 1.0)
            bg.inputs[1].default_value = 0.0
        apply_material(meshes, sil_mat)
        tp4 = os.path.join(tmp_dir, "diag_silhouette.png")
        render_to(tp4)
        if bg:
            bg.inputs[0].default_value = orig_bg
        restore_materials(meshes, saved)

        tile_paths = [tp1, tp2, tp3, tp4]
        out_w, out_h = stitch_grid(tile_paths, 2, 2, tile, out_png)
        layout = {"top_left": "beauty_ortho", "top_right": "wireframe_ortho", "bottom_left": "world_normals", "bottom_right": "silhouette_mask"}
        views_list = ["beauty_ortho", "wireframe_ortho", "world_normals", "silhouette_mask"]

    else:  # beauty_4 (default)
        views = [
            ("front", Vector((0.0, -dist, radius * 0.25))),
            ("right", Vector((dist, 0.0, radius * 0.25))),
            ("back", Vector((0.0, dist, radius * 0.25))),
            ("hero_3q", Vector((dist * 0.72, -dist * 0.72, dist * 0.48))),
        ]
        for vname, offset in views:
            point_camera(cam, center + offset, center)
            tp = os.path.join(tmp_dir, f"view_{vname}.png")
            render_to(tp)
            tile_paths.append(tp)
        out_w, out_h = stitch_grid(tile_paths, 2, 2, tile, out_png)
        layout = {"top_left": "front", "top_right": "right_side", "bottom_left": "back", "bottom_right": "hero_3_quarter"}
        views_list = [v[0] for v in views]

    R.update({
        "ok": True,
        "mode": mode,
        "views": views_list,
        "engine_used": used_engine,
        "sheet_size": [out_w, out_h],
        "bounds_m": {"min": [round(v, 4) for v in lo], "max": [round(v, 4) for v in hi], "size": [round(v, 4) for v in size]},
        "layout": layout,
    })
except BaseException:
    R["error"] = traceback.format_exc(limit=10)[-5000:]

print("@@DSH_BEGIN@@")
print(json.dumps(R))
print("@@DSH_END@@")
