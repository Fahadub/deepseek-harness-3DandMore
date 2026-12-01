"""DSH Blender 4.5 Automated Procedural Rigging & Multi-Clip NLA Animation Engine.
Modes:
  - humanoid: builds a 19-bone game-standard Humanoid Armature fitted to the mesh bounds,
    binds smooth distance-weighted vertex groups (100% reliable in headless mode without
    bone-heat failures), and generates looping NLA-stashed game clips:
    Idle, Walk, Run, Jump, Attack, Hit, Die.
  - prop: binds a root bone + pivot bone and generates NLA-stashed prop animations:
    door_open, chest_open, wheel_spin, hover_bob, turret_recoil, wing_flap, spin_collectible.
Exports a single glTF 2.0 .glb with NLA_TRACKS ready for Godot 4.7 AnimationPlayer and Three.js AnimationMixer.
"""
import bpy, json, math, os, sys, traceback
from mathutils import Vector, Euler

R = {"ok": False, "error": None}
FPS = 24


def world_bounds(meshes):
    pts = [o.matrix_world @ Vector(c) for o in meshes for c in o.bound_box]
    if not pts:
        return None
    lo = [min(p[i] for p in pts) for i in range(3)]
    hi = [max(p[i] for p in pts) for i in range(3)]
    return lo, hi, [hi[i] - lo[i] for i in range(3)]


def normalize_and_floor(meshes, target_height=None):
    b = world_bounds(meshes)
    if not b:
        return None
    lo, hi, sz = b
    cx = (lo[0] + hi[0]) * 0.5
    cy = (lo[1] + hi[1]) * 0.5
    scale = (target_height / max(sz[2], 1e-4)) if (target_height and target_height > 0) else 1.0
    for o in meshes:
        o.location.x = (o.location.x - cx) * scale
        o.location.y = (o.location.y - cy) * scale
        o.location.z = (o.location.z - lo[2]) * scale
        o.scale = (o.scale.x * scale, o.scale.y * scale, o.scale.z * scale)
    bpy.context.view_layer.update()
    bpy.ops.object.select_all(action="DESELECT")
    for o in meshes:
        o.select_set(True)
    bpy.context.view_layer.objects.active = meshes[0]
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    bpy.context.view_layer.update()
    return world_bounds(meshes)


def dist_point_to_segment(p, a, b):
    ab = b - a
    l2 = ab.length_squared
    if l2 < 1e-9:
        return (p - a).length
    t = max(0.0, min(1.0, (p - a).dot(ab) / l2))
    proj = a + ab * t
    return (p - proj).length


def build_humanoid_rig(meshes, lo, hi, sz):
    H = max(sz[2], 0.2)
    W = max(sz[0], H * 0.28)
    arm_data = bpy.data.armatures.new("DSH_HumanoidRig")
    arm_obj = bpy.data.objects.new("Armature", arm_data)
    bpy.context.collection.objects.link(arm_obj)
    bpy.context.view_layer.objects.active = arm_obj
    bpy.ops.object.mode_set(mode="EDIT")
    eb = arm_data.edit_bones

    def add_bone(name, head, tail, parent=None, connected=False):
        b = eb.new(name)
        b.head = Vector(head)
        b.tail = Vector(tail)
        if parent is not None:
            b.parent = parent
            b.use_connect = connected
        return b

    hips_z = H * 0.52
    spine_z = H * 0.65
    chest_z = H * 0.78
    neck_z = H * 0.85
    head_z = H * 0.99
    sh_x = min(W * 0.22, H * 0.12)
    ua_x = min(W * 0.34, H * 0.18)
    la_x = min(W * 0.44, H * 0.25)
    ha_x = min(W * 0.50, H * 0.30)
    leg_x = min(W * 0.14, H * 0.085)

    hips = add_bone("Hips", (0, 0, hips_z), (0, 0, spine_z))
    spine = add_bone("Spine", (0, 0, spine_z), (0, 0, chest_z), hips, True)
    chest = add_bone("Chest", (0, 0, chest_z), (0, 0, neck_z), spine, True)
    neck = add_bone("Neck", (0, 0, neck_z), (0, 0, H * 0.90), chest, True)
    add_bone("Head", (0, 0, H * 0.90), (0, 0, head_z), neck, True)

    for side, sgn in (("L", 1.0), ("R", -1.0)):
        sh = add_bone(f"Shoulder.{side}", (sgn * sh_x * 0.35, 0, H * 0.80), (sgn * sh_x, 0, H * 0.80), chest, False)
        ua = add_bone(f"UpperArm.{side}", (sgn * sh_x, 0, H * 0.80), (sgn * ua_x, 0, H * 0.64), sh, True)
        la = add_bone(f"LowerArm.{side}", (sgn * ua_x, 0, H * 0.64), (sgn * la_x, 0, H * 0.50), ua, True)
        add_bone(f"Hand.{side}", (sgn * la_x, 0, H * 0.50), (sgn * ha_x, 0, H * 0.45), la, True)

        ul = add_bone(f"UpperLeg.{side}", (sgn * leg_x, 0, hips_z), (sgn * leg_x, 0, H * 0.27), hips, False)
        ll = add_bone(f"LowerLeg.{side}", (sgn * leg_x, 0, H * 0.27), (sgn * leg_x, 0, H * 0.06), ul, True)
        add_bone(f"Foot.{side}", (sgn * leg_x, 0, H * 0.06), (sgn * leg_x, -H * 0.09, 0.0), ll, True)

    bone_segs = [(b.name, b.head.copy(), b.tail.copy()) for b in eb]
    bpy.ops.object.mode_set(mode="OBJECT")

    # Smooth inverse-distance falloff weights (k=3 nearest bones per vertex)
    falloff = max(H * 0.04, 0.015)
    for o in meshes:
        o.vertex_groups.clear()
        vgs = {name: o.vertex_groups.new(name=name) for name, _, _ in bone_segs}
        for v in o.data.vertices:
            co = v.co
            dists = []
            for name, a, b in bone_segs:
                d = dist_point_to_segment(co, a, b)
                dists.append((d, name))
            dists.sort(key=lambda x: x[0])
            top = dists[:3]
            raw_w = [1.0 / ((d + falloff) ** 3) for d, _ in top]
            total = sum(raw_w) or 1.0
            for w, (_, name) in zip(raw_w, top):
                norm_w = w / total
                if norm_w > 0.01:
                    vgs[name].add([v.index], norm_w, "REPLACE")
        mod = o.modifiers.new("DSH_Armature", "ARMATURE")
        mod.object = arm_obj
        o.parent = arm_obj

    return arm_obj, H


def reset_pose(arm_obj):
    for pb in arm_obj.pose.bones:
        pb.rotation_mode = "XYZ"
        pb.location = (0.0, 0.0, 0.0)
        pb.rotation_euler = (0.0, 0.0, 0.0)
        pb.scale = (1.0, 1.0, 1.0)


def key_pose(arm_obj, frame, pose_dict):
    for bname, vals in pose_dict.items():
        pb = arm_obj.pose.bones.get(bname)
        if pb is None:
            continue
        if "loc" in vals:
            pb.location = vals["loc"]
            pb.keyframe_insert(data_path="location", frame=frame)
        if "rot" in vals:
            rx, ry, rz = vals["rot"]
            pb.rotation_euler = Euler((math.radians(rx), math.radians(ry), math.radians(rz)), "XYZ")
            pb.keyframe_insert(data_path="rotation_euler", frame=frame)


def stash_action(arm_obj, act, name):
    act.name = name
    if not arm_obj.animation_data:
        arm_obj.animation_data_create()
    track = arm_obj.animation_data.nla_tracks.new()
    track.name = name
    f0 = int(act.frame_range[0])
    strip = track.strips.new(name, f0, act)
    strip.name = name
    arm_obj.animation_data.action = None


def build_humanoid_clips(arm_obj, H, clip_names):
    arm_obj.animation_data_create()
    built = []
    for clip in clip_names:
        c = clip.strip()
        key = c.lower()
        act = bpy.data.actions.new(c)
        arm_obj.animation_data.action = act
        reset_pose(arm_obj)

        if key == "idle":
            frames = 48
            for f in (1, 24, 48):
                up = (f == 24)
                key_pose(arm_obj, f, {
                    "Hips": {"loc": (0, 0, H * (0.008 if up else 0.0))},
                    "Chest": {"rot": (2.5 if up else 0.0, 0, 0)},
                    "Head": {"rot": (-1.5 if up else 0.0, 0, 0)},
                    "UpperArm.L": {"rot": (0, 0, -6 if up else -3)},
                    "UpperArm.R": {"rot": (0, 0, 6 if up else 3)},
                })
        elif key == "walk":
            frames = 24
            seq = [
                (1,   0.0,  28, -24,  10,  22, -18,  20, -10,  10,   5),
                (7,  0.025, 0,    0,  32,   4,   0,   0,  -5,   5,   0),
                (13,  0.0, -24,  28,  22,  10,  20, -18,  10, -10,  -5),
                (19, 0.025, 0,    0,   4,  32,   0,   0,   5,  -5,   0),
                (25,  0.0,  28, -24,  10,  22, -18,  20, -10,  10,   5),
            ]
            for f, bounce, ul, ur, ll, lr, al, ar, fal, far, tw in seq:
                key_pose(arm_obj, f, {
                    "Hips": {"loc": (0, 0, H * bounce), "rot": (0, 0, tw)},
                    "Chest": {"rot": (4, 0, -tw)},
                    "UpperLeg.L": {"rot": (ul, 0, 0)}, "UpperLeg.R": {"rot": (ur, 0, 0)},
                    "LowerLeg.L": {"rot": (-ll, 0, 0)}, "LowerLeg.R": {"rot": (-lr, 0, 0)},
                    "UpperArm.L": {"rot": (al, 0, -5)}, "UpperArm.R": {"rot": (ar, 0, 5)},
                    "LowerArm.L": {"rot": (max(0, fal), 0, 0)}, "LowerArm.R": {"rot": (max(0, far), 0, 0)},
                })
        elif key == "run":
            frames = 16
            seq = [
                (1,   0.04,  48, -42,  18,  55, -42,  46, 12),
                (5,   0.0,    0,   0,  62,  12,   0,   0,  0),
                (9,   0.04, -42,  48,  55,  18,  46, -42, -12),
                (13,  0.0,    0,   0,  12,  62,   0,   0,  0),
                (17,  0.04,  48, -42,  18,  55, -42,  46, 12),
            ]
            for f, bounce, ul, ur, ll, lr, al, ar, tw in seq:
                key_pose(arm_obj, f, {
                    "Hips": {"loc": (0, 0, H * bounce), "rot": (0, 0, tw)},
                    "Chest": {"rot": (12, 0, -tw)},
                    "UpperLeg.L": {"rot": (ul, 0, 0)}, "UpperLeg.R": {"rot": (ur, 0, 0)},
                    "LowerLeg.L": {"rot": (-ll, 0, 0)}, "LowerLeg.R": {"rot": (-lr, 0, 0)},
                    "UpperArm.L": {"rot": (al, 0, -6)}, "UpperArm.R": {"rot": (ar, 0, 6)},
                    "LowerArm.L": {"rot": (35, 0, 0)}, "LowerArm.R": {"rot": (35, 0, 0)},
                })
        elif key == "jump":
            frames = 24
            key_pose(arm_obj, 1,  {"Hips": {"loc": (0, 0, -H * 0.06)}, "UpperLeg.L": {"rot": (24, 0, 0)}, "UpperLeg.R": {"rot": (24, 0, 0)}, "LowerLeg.L": {"rot": (-44, 0, 0)}, "LowerLeg.R": {"rot": (-44, 0, 0)}})
            key_pose(arm_obj, 10, {"Hips": {"loc": (0, 0,  H * 0.22)}, "UpperLeg.L": {"rot": (18, 0, 0)}, "UpperLeg.R": {"rot": (-14, 0, 0)}, "UpperArm.L": {"rot": (-75, 0, -18)}, "UpperArm.R": {"rot": (-75, 0, 18)}})
            key_pose(arm_obj, 20, {"Hips": {"loc": (0, 0, -H * 0.04)}, "UpperLeg.L": {"rot": (18, 0, 0)}, "UpperLeg.R": {"rot": (18, 0, 0)}, "LowerLeg.L": {"rot": (-30, 0, 0)}, "LowerLeg.R": {"rot": (-30, 0, 0)}})
            key_pose(arm_obj, 25, {"Hips": {"loc": (0, 0, 0.0)},       "UpperLeg.L": {"rot": (0, 0, 0)},  "UpperLeg.R": {"rot": (0, 0, 0)},  "LowerLeg.L": {"rot": (0, 0, 0)},  "LowerLeg.R": {"rot": (0, 0, 0)}, "UpperArm.L": {"rot": (0, 0, 0)}, "UpperArm.R": {"rot": (0, 0, 0)}})
        elif key == "attack":
            frames = 20
            key_pose(arm_obj, 1,  {"Chest": {"rot": (0, 0, 0)},   "UpperArm.R": {"rot": (0, 0, 0)},    "LowerArm.R": {"rot": (0, 0, 0)}})
            key_pose(arm_obj, 6,  {"Chest": {"rot": (-6, 0, -24)}, "UpperArm.R": {"rot": (-110, 0, 22)}, "LowerArm.R": {"rot": (35, 0, 0)}})
            key_pose(arm_obj, 11, {"Chest": {"rot": (14, 0, 28)}, "UpperArm.R": {"rot": (55, 0, -12)},  "LowerArm.R": {"rot": (10, 0, 0)}})
            key_pose(arm_obj, 21, {"Chest": {"rot": (0, 0, 0)},   "UpperArm.R": {"rot": (0, 0, 0)},    "LowerArm.R": {"rot": (0, 0, 0)}})
        elif key == "hit":
            frames = 14
            key_pose(arm_obj, 1,  {"Chest": {"rot": (0, 0, 0)},   "Head": {"rot": (0, 0, 0)}})
            key_pose(arm_obj, 5,  {"Chest": {"rot": (-22, 0, 12)}, "Head": {"rot": (-18, 0, 0)}, "Hips": {"loc": (0, H * 0.05, 0)}})
            key_pose(arm_obj, 15, {"Chest": {"rot": (0, 0, 0)},   "Head": {"rot": (0, 0, 0)}, "Hips": {"loc": (0, 0, 0)}})
        elif key == "die":
            frames = 26
            key_pose(arm_obj, 1,  {"Hips": {"loc": (0, 0, 0),          "rot": (0, 0, 0)},   "UpperArm.L": {"rot": (0, 0, 0)},   "UpperArm.R": {"rot": (0, 0, 0)}})
            key_pose(arm_obj, 12, {"Hips": {"loc": (0, H * 0.14, -H * 0.20), "rot": (-42, 0, 8)}, "UpperArm.L": {"rot": (-35, 0, -35)}, "UpperArm.R": {"rot": (-35, 0, 35)}})
            key_pose(arm_obj, 26, {"Hips": {"loc": (0, H * 0.30, -H * 0.48), "rot": (-88, 0, 12)}, "UpperArm.L": {"rot": (-15, 0, -65)}, "UpperArm.R": {"rot": (-15, 0, 65)}})
        else:
            frames = 24
            key_pose(arm_obj, 1,  {"Hips": {"loc": (0, 0, 0)}})
            key_pose(arm_obj, 12, {"Hips": {"loc": (0, 0, H * 0.03)}})
            key_pose(arm_obj, 24, {"Hips": {"loc": (0, 0, 0)}})

        stash_action(arm_obj, act, c)
        built.append({"name": c, "frames": frames, "duration_s": round(frames / float(FPS), 3)})
    return built


def build_prop_rig_and_clips(meshes, lo, hi, sz, clip_names):
    arm_data = bpy.data.armatures.new("DSH_PropRig")
    arm_obj = bpy.data.objects.new("PropArmature", arm_data)
    bpy.context.collection.objects.link(arm_obj)
    bpy.context.view_layer.objects.active = arm_obj
    bpy.ops.object.mode_set(mode="EDIT")
    root = arm_data.edit_bones.new("Root")
    root.head = Vector((0, 0, 0))
    root.tail = Vector((0, 0, max(0.25, sz[2] * 0.5)))
    bpy.ops.object.mode_set(mode="OBJECT")

    for o in meshes:
        o.vertex_groups.clear()
        vg = o.vertex_groups.new(name="Root")
        vg.add(list(range(len(o.data.vertices))), 1.0, "REPLACE")
        mod = o.modifiers.new("DSH_Armature", "ARMATURE")
        mod.object = arm_obj
        o.parent = arm_obj

    arm_obj.animation_data_create()
    built = []
    for clip in clip_names:
        c = clip.strip()
        key = c.lower()
        act = bpy.data.actions.new(c)
        arm_obj.animation_data.action = act
        reset_pose(arm_obj)
        if key == "door_open":
            frames = 24
            key_pose(arm_obj, 1, {"Root": {"rot": (0, 0, 0)}})
            key_pose(arm_obj, 24, {"Root": {"rot": (0, 0, 95)}})
        elif key == "chest_open":
            frames = 20
            key_pose(arm_obj, 1, {"Root": {"rot": (0, 0, 0)}})
            key_pose(arm_obj, 20, {"Root": {"rot": (-105, 0, 0)}})
        elif key == "wheel_spin":
            frames = 24
            for f, deg in ((1, 0), (7, 90), (13, 180), (19, 270), (25, 360)):
                key_pose(arm_obj, f, {"Root": {"rot": (deg, 0, 0)}})
        elif key == "spin_collectible":
            frames = 36
            for f, deg, dz in ((1, 0, 0.0), (10, 90, 0.06), (19, 180, 0.0), (28, 270, 0.06), (37, 360, 0.0)):
                key_pose(arm_obj, f, {"Root": {"loc": (0, 0, dz), "rot": (0, 0, deg)}})
        elif key == "turret_recoil":
            frames = 12
            key_pose(arm_obj, 1, {"Root": {"loc": (0, 0, 0)}})
            key_pose(arm_obj, 3, {"Root": {"loc": (0, 0.14, 0)}})
            key_pose(arm_obj, 12, {"Root": {"loc": (0, 0, 0)}})
        elif key == "wing_flap":
            frames = 16
            for f, deg in ((1, 25), (9, -35), (17, 25)):
                key_pose(arm_obj, f, {"Root": {"rot": (0, deg, 0)}})
        else:  # hover_bob
            frames = 36
            for f, dz in ((1, 0.0), (18, max(0.05, sz[2] * 0.12)), (36, 0.0)):
                key_pose(arm_obj, f, {"Root": {"loc": (0, 0, dz)}})
        stash_action(arm_obj, act, c)
        built.append({"name": c, "frames": frames, "duration_s": round(frames / float(FPS), 3)})
    return arm_obj, built


def create_template_humanoid():
    parts = [
        ("Torso", (0, 0, 1.16), (0.34, 0.22, 0.50)),
        ("Head",  (0, 0, 1.62), (0.20, 0.22, 0.24)),
        ("ArmL",  (0.28, 0, 1.10), (0.12, 0.12, 0.56)),
        ("ArmR",  (-0.28, 0, 1.10), (0.12, 0.12, 0.56)),
        ("LegL",  (0.11, 0, 0.45), (0.14, 0.16, 0.90)),
        ("LegR",  (-0.11, 0, 0.45), (0.14, 0.16, 0.90)),
    ]
    created = []
    for name, loc, dim in parts:
        bpy.ops.mesh.primitive_cube_add(size=1.0, location=loc)
        o = bpy.context.active_object
        o.name = name
        o.scale = dim
        created.append(o)
    bpy.ops.object.select_all(action="DESELECT")
    for o in created:
        o.select_set(True)
    bpy.context.view_layer.objects.active = created[0]
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    bpy.ops.object.join()
    hero = bpy.context.active_object
    hero.name = "DSH_Humanoid"
    return [hero]


try:
    P = json.load(open(sys.argv[-1], encoding="utf-8"))
    src = P.get("source")
    out = P["out"]
    mode = str(P.get("mode", "humanoid")).lower().strip()
    if mode not in ("humanoid", "prop"):
        raise ValueError("mode must be 'humanoid' or 'prop'")
    target_height = P.get("target_height_m")
    clips = P.get("clips")
    if not clips:
        clips = ["Idle", "Walk", "Run", "Jump", "Attack", "Hit", "Die"] if mode == "humanoid" else ["hover_bob"]

    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.scene.render.fps = FPS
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
        create_template_humanoid()

    bpy.context.view_layer.update()
    meshes = [o for o in bpy.context.scene.objects if o.type == "MESH" and not o.name.endswith(("-col", "-convcol", "-colonly", "-convcolonly"))]
    if not meshes:
        raise ValueError("No visual meshes found to rig")

    b = normalize_and_floor(meshes, float(target_height) if target_height else None)
    lo, hi, sz = b
    if mode == "humanoid":
        arm_obj, H = build_humanoid_rig(meshes, lo, hi, sz)
        built_clips = build_humanoid_clips(arm_obj, H, clips)
    else:
        arm_obj, built_clips = build_prop_rig_and_clips(meshes, lo, hi, sz, clips)

    os.makedirs(os.path.dirname(out), exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=out,
        export_format="GLB",
        export_yup=True,
        export_skins=True,
        export_animations=True,
        export_animation_mode="NLA_TRACKS",
        export_nla_strips=True,
        export_materials="EXPORT",
    )
    R.update({
        "ok": True,
        "mode": mode,
        "armature": arm_obj.name,
        "bone_count": len(arm_obj.data.bones),
        "bones": [b.name for b in arm_obj.data.bones],
        "clips": built_clips,
        "height_m": round(sz[2], 4),
        "file_bytes": os.path.getsize(out),
    })
except BaseException:
    R["error"] = traceback.format_exc(limit=10)[-5000:]

print("@@DSH_BEGIN@@")
print(json.dumps(R))
print("@@DSH_END@@")
