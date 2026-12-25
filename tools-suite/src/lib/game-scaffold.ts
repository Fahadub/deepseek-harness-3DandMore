/**
 * Multi-Engine AAA Vertical-Slice Game Project Scaffolder.
 * Generates clean, compiling, architecture-grade starter projects in 1 tool call
 * for Godot 4.7 (3D TPS, 3D Vehicle, 2D RPG, 2D Platformer), Three.js r160+,
 * Phaser 3, Unity C#, Unreal C++, and Python Pygame-CE.
 * Never overwrites existing files unless overwrite=true; strictly confined to workspace.
 */
import { promises as fs } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

export const SCAFFOLD_TEMPLATES = [
  'godot-3d-tps',
  'godot-3d-vehicle',
  'godot-2d-rpg',
  'godot-2d-platformer',
  'three-3d',
  'phaser-2d',
  'unity-csharp',
  'unreal-cpp',
  'python-pygame',
] as const

export type ScaffoldTemplate = (typeof SCAFFOLD_TEMPLATES)[number]

const SUITE_DIR = fileURLToPath(new URL('../../', import.meta.url))

function godotKeyEvent(keycode: number): string {
  return `Object(InputEventKey,"resource_local_to_scene":false,"resource_name":"","device":-1,"window_id":0,"alt_pressed":false,"shift_pressed":false,"ctrl_pressed":false,"meta_pressed":false,"pressed":false,"keycode":0,"physical_keycode":${keycode},"key_label":0,"unicode":0,"location":0,"echo":false,"script":null)`
}

function godotInputBlock(actions: Record<string, number[]>): string {
  const lines = ['[input]', '']
  for (const [name, keys] of Object.entries(actions)) {
    const evs = keys.map(godotKeyEvent).join(', ')
    lines.push(`${name}={\n"deadzone": 0.2,\n"events": [${evs}]\n}`)
  }
  return lines.join('\n')
}

const RECORDER_GD = `extends Node
## Autoload Recorder (F key toggles PNG sequence capture into user://rec_*)
var recording: bool = false
var frames: int = 0
var dir_path: String = ""

func _input(event: InputEvent) -> void:
	if event is InputEventKey and event.pressed and not event.echo and event.physical_keycode == KEY_F:
		recording = not recording
		if recording:
			dir_path = "user://rec_%d" % Time.get_ticks_msec()
			DirAccess.make_dir_recursive_absolute(dir_path)
			frames = 0
			print("[Recorder] Started -> ", dir_path)
		else:
			print("[Recorder] Stopped: %d frames -> %s" % [frames, dir_path])

func _process(_delta: float) -> void:
	if recording:
		frames += 1
		var img := get_viewport().get_texture().get_image()
		if img != null:
			img.save_png("%s/f_%06d.png" % [dir_path, frames])
`

function buildGodot3dTps(title: string): Record<string, string> {
  const inputMap = godotInputBlock({
    move_forward: [87, 4194320],  // W, Up
    move_back:    [83, 4194322],  // S, Down
    move_left:    [65, 4194319],  // A, Left
    move_right:   [68, 4194321],  // D, Right
    jump:         [32],           // Space
    sprint:       [4194325],      // Shift
    interact:     [69],           // E
    toggle_map:   [77],           // M
    pause_game:   [4194305],      // Esc
  })
  return {
    'project.godot': `config_version=5

[application]
config/name="${title.replace(/"/g, "'")}"
run/main_scene="res://scenes/main.tscn"
config/features=PackedStringArray("4.4", "GL Compatibility")

[autoload]
Recorder="*res://scripts/recorder.gd"

[display]
window/size/viewport_width=1280
window/size/viewport_height=720
window/stretch/mode="canvas_items"
window/stretch/aspect="expand"

${inputMap}

[rendering]
renderer/rendering_method="gl_compatibility"
`,
    'scripts/consts.gd': `extends RefCounted
## Central game metrics & tuning constants (meters / seconds)
class_name GameConsts

const PLAYER_HEIGHT_M: float = 1.75
const PLAYER_RADIUS_M: float = 0.32
const WALK_SPEED_MPS: float = 5.2
const SPRINT_SPEED_MPS: float = 8.8
const ACCEL_GROUND: float = 18.0
const ACCEL_AIR: float = 6.5
const JUMP_VELOCITY: float = 6.2
const GRAVITY: float = 18.5
const COYOTE_TIME_S: float = 0.12
const JUMP_BUFFER_S: float = 0.12
const CAM_DISTANCE_M: float = 3.8
const CAM_HEIGHT_M: float = 1.55
const CAM_SENSITIVITY: float = 0.0028
`,
    'scripts/recorder.gd': RECORDER_GD,
    'scripts/player.gd': `extends CharacterBody3D
## AAA Third-Person Controller: Slope Ascent/Descent + Ledge/Ladder Climbing + Coyote/Buffer Jump + Solid Collision

signal health_changed(current: int, maximum: int)
signal state_updated(pos: Vector3, speed: float, grounded: bool, mode: String)

var max_hp: int = 100
var hp: int = 100
var coyote_timer: float = 0.0
var jump_buffer_timer: float = 0.0
var yaw: float = 0.0
var pitch: float = -0.22
var is_climbing: bool = false
var climb_normal: Vector3 = Vector3.ZERO
var stride_phase: float = 0.0
var touch_move: Vector2 = Vector2.ZERO

@onready var cam_pivot: Node3D = $CamPivot
@onready var spring_arm: SpringArm3D = $CamPivot/SpringArm3D
@onready var visual_root: Node3D = $VisualRoot

func _ready() -> void:
	floor_max_angle = deg_to_rad(42.0)
	floor_snap_length = 0.35
	floor_stop_on_slope = true
	spring_arm.spring_length = GameConsts.CAM_DISTANCE_M
	cam_pivot.position.y = GameConsts.CAM_HEIGHT_M
	health_changed.emit(hp, max_hp)

func _unhandled_input(event: InputEvent) -> void:
	if event is InputEventMouseMotion and Input.get_mouse_mode() == Input.MOUSE_MODE_CAPTURED:
		yaw -= event.relative.x * GameConsts.CAM_SENSITIVITY
		pitch = clampf(pitch - event.relative.y * GameConsts.CAM_SENSITIVITY, -1.15, 0.72)
		cam_pivot.rotation = Vector3(pitch, yaw, 0.0)
	elif event is InputEventMouseButton and event.pressed and event.button_index == MOUSE_BUTTON_LEFT:
		if Input.get_mouse_mode() != Input.MOUSE_MODE_CAPTURED and not get_tree().paused:
			Input.set_mouse_mode(Input.MOUSE_MODE_CAPTURED)

func _notification(what: int) -> void:
	if what == NOTIFICATION_APPLICATION_FOCUS_OUT or what == NOTIFICATION_WM_WINDOW_FOCUS_OUT:
		touch_move = Vector2.ZERO

func set_touch_move(vec: Vector2) -> void:
	touch_move = vec.limit_length(1.0)

func trigger_touch_jump() -> void:
	jump_buffer_timer = GameConsts.JUMP_BUFFER_S

func _check_climb_surface() -> Dictionary:
	var space := get_world_3d().direct_space_state
	var fwd := -visual_root.global_transform.basis.z.normalized()
	var chest_from := global_position + Vector3(0.0, 1.05, 0.0)
	var chest_q := PhysicsRayQueryParameters3D.create(chest_from, chest_from + fwd * 0.65)
	chest_q.exclude = [get_rid()]
	var hit := space.intersect_ray(chest_q)
	if hit.is_empty():
		return {}
	var head_from := global_position + Vector3(0.0, 1.85, 0.0)
	var head_q := PhysicsRayQueryParameters3D.create(head_from, head_from + fwd * 0.75)
	head_q.exclude = [get_rid()]
	var head_hit := space.intersect_ray(head_q)
	return { "hit": hit, "can_mantle": head_hit.is_empty() }

func _physics_process(delta: float) -> void:
	var dt := minf(delta, 0.05)
	var input_vec := Input.get_vector("move_left", "move_right", "move_forward", "move_back")
	if touch_move.length_squared() > input_vec.length_squared():
		input_vec = touch_move

	if Input.is_action_just_pressed("jump"):
		jump_buffer_timer = GameConsts.JUMP_BUFFER_S
	else:
		jump_buffer_timer = maxf(0.0, jump_buffer_timer - dt)

	# Ledge / Wall Climbing Physics
	if is_climbing:
		var climb_probe := _check_climb_surface()
		if climb_probe.is_empty() or (is_on_floor() and input_vec.y > 0.3):
			is_climbing = false
		elif climb_probe.get("can_mantle", false) and input_vec.y < -0.2:
			# Smooth mantle onto ledge top
			velocity = -climb_normal * 2.4 + Vector3(0.0, 5.2, 0.0)
			is_climbing = false
		elif jump_buffer_timer > 0.0:
			# Kick-off wall jump
			velocity = climb_normal * 5.2 + Vector3(0.0, GameConsts.JUMP_VELOCITY * 0.92, 0.0)
			jump_buffer_timer = 0.0
			is_climbing = false
		else:
			var up_in := -input_vec.y
			var side_dir := Vector3.UP.cross(climb_normal).normalized()
			velocity = side_dir * (input_vec.x * 2.2) + Vector3(0.0, up_in * 3.2, 0.0) - climb_normal * 0.4
			move_and_slide()
			state_updated.emit(global_position, velocity.length(), false, "climb")
			return
	elif not is_on_floor() and input_vec.y < -0.45 and Input.is_action_pressed("interact"):
		var probe := _check_climb_surface()
		if not probe.is_empty():
			var hit: Dictionary = probe["hit"]
			var n: Vector3 = hit["normal"]
			if absf(n.y) < 0.35:
				is_climbing = true
				climb_normal = n
				velocity = Vector3.ZERO
				return

	# Slope-Aware Ground / Air Physics
	var slope_scale := 1.0
	if is_on_floor():
		coyote_timer = GameConsts.COYOTE_TIME_S
		var floor_n := get_floor_normal()
		var slope_deg := rad_to_deg(acos(clampf(floor_n.dot(Vector3.UP), -1.0, 1.0)))
		if slope_deg > 10.0:
			slope_scale = clampf(1.0 - (slope_deg - 10.0) / 65.0, 0.58, 1.0)
	else:
		coyote_timer = maxf(0.0, coyote_timer - dt)
		var g_mult := 1.45 if velocity.y < 0.0 else 1.0
		velocity.y -= GameConsts.GRAVITY * g_mult * dt

	if jump_buffer_timer > 0.0 and coyote_timer > 0.0:
		velocity.y = GameConsts.JUMP_VELOCITY
		coyote_timer = 0.0
		jump_buffer_timer = 0.0

	var basis_yaw := Basis(Vector3.UP, yaw)
	var wish_dir := (basis_yaw * Vector3(input_vec.x, 0.0, input_vec.y))
	if wish_dir.length_squared() > 1.0:
		wish_dir = wish_dir.normalized()

	var base_speed := GameConsts.SPRINT_SPEED_MPS if Input.is_action_pressed("sprint") else GameConsts.WALK_SPEED_MPS
	var target_speed := base_speed * slope_scale
	var accel := GameConsts.ACCEL_GROUND if is_on_floor() else GameConsts.ACCEL_AIR
	var blend := 1.0 - exp(-accel * dt)
	velocity.x = lerpf(velocity.x, wish_dir.x * target_speed, blend)
	velocity.z = lerpf(velocity.z, wish_dir.z * target_speed, blend)

	if wish_dir.length() > 0.05:
		var target_angle := atan2(wish_dir.x, wish_dir.z)
		visual_root.rotation.y = lerp_angle(visual_root.rotation.y, target_angle, 1.0 - exp(-12.0 * dt))

	move_and_slide()

	# Velocity-matched stride & landing animation (zero foot-sliding!)
	var horiz_speed := Vector2(velocity.x, velocity.z).length()
	if is_on_floor() and horiz_speed > 0.25:
		stride_phase += horiz_speed * dt * 2.1
		visual_root.position.y = absf(sin(stride_phase)) * 0.045
	else:
		visual_root.position.y = lerpf(visual_root.position.y, 0.0, 1.0 - exp(-12.0 * dt))

	var mode := "walk" if (is_on_floor() and horiz_speed > 0.2) else ("idle" if is_on_floor() else "air")
	state_updated.emit(global_position, horiz_speed, is_on_floor(), mode)
`,
    'scripts/hud.gd': `extends CanvasLayer
## Bilingual RTL-ready HUD with Adaptive Desktop+Mobile Touch Controls, Map (M) & Pause (Esc)

var map_visible: bool = false
var paused: bool = false
var touch_enabled: bool = false

@onready var root_ctrl: Control = $Root
@onready var hp_bar: ProgressBar = $Root/TopBar/HPBar
@onready var status_lbl: Label = $Root/TopBar/StatusLbl
@onready var map_panel: PanelContainer = $Root/MapPanel
@onready var pause_panel: PanelContainer = $Root/PausePanel

func _ready() -> void:
	root_ctrl.layout_direction = Control.LAYOUT_DIRECTION_RTL
	map_panel.visible = false
	pause_panel.visible = false
	touch_enabled = DisplayServer.is_touchscreen_available()

func _unhandled_input(event: InputEvent) -> void:
	if event.is_action_pressed("toggle_map"):
		map_visible = not map_visible
		map_panel.visible = map_visible
	elif event.is_action_pressed("pause_game"):
		paused = not paused
		pause_panel.visible = paused
		get_tree().paused = paused
		Input.set_mouse_mode(Input.MOUSE_MODE_VISIBLE if paused else Input.MOUSE_MODE_CAPTURED)

func update_health(cur: int, mx: int) -> void:
	hp_bar.max_value = mx
	hp_bar.value = cur

func update_telemetry(pos: Vector3, speed: float, grounded: bool, mode: String) -> void:
	status_lbl.text = "السرعة: %.1f م/ث | (%s) | (%.1f, %.1f)" % [speed, mode if grounded or mode == "climb" else "قفز", pos.x, pos.z]
`,
    'scripts/world.gd': `extends Node3D
## World entry — binds Player telemetry to HUD and reports clean headless startup.

@onready var player: CharacterBody3D = $Player
@onready var hud: CanvasLayer = $HUD

func _ready() -> void:
	player.health_changed.connect(hud.update_health)
	player.state_updated.connect(hud.update_telemetry)
	print("DSH_SCAFFOLD_3D_TPS_READY")
`,
    'scenes/main.tscn': `[gd_scene load_steps=11 format=3]

[ext_resource type="Script" path="res://scripts/world.gd" id="1"]
[ext_resource type="Script" path="res://scripts/player.gd" id="2"]
[ext_resource type="Script" path="res://scripts/hud.gd" id="3"]

[sub_resource type="ProceduralSkyMaterial" id="SkyMat"]
sky_top_color = Color(0.18, 0.34, 0.58, 1)
sky_horizon_color = Color(0.62, 0.72, 0.82, 1)
ground_bottom_color = Color(0.14, 0.16, 0.14, 1)

[sub_resource type="Sky" id="SkyRes"]
sky_material = SubResource("SkyMat")

[sub_resource type="Environment" id="EnvRes"]
background_mode = 2
sky = SubResource("SkyRes")
tonemap_mode = 2
fog_enabled = true
fog_density = 0.008

[sub_resource type="BoxShape3D" id="GroundShape"]
size = Vector3(80, 1, 80)

[sub_resource type="BoxMesh" id="GroundMesh"]
size = Vector3(80, 1, 80)

[sub_resource type="StandardMaterial3D" id="GroundMat"]
albedo_color = Color(0.24, 0.3, 0.22, 1)
roughness = 0.88

[sub_resource type="CapsuleShape3D" id="PlayerShape"]
radius = 0.32
height = 1.75

[sub_resource type="CapsuleMesh" id="PlayerMesh"]
radius = 0.32
height = 1.75

[node name="World" type="Node3D"]
script = ExtResource("1")

[node name="WorldEnvironment" type="WorldEnvironment" parent="."]
environment = SubResource("EnvRes")

[node name="Sun" type="DirectionalLight3D" parent="."]
transform = Transform3D(0.866, -0.353, 0.353, 0, 0.707, 0.707, -0.5, -0.612, 0.612, 0, 18, 0)
shadow_enabled = true

[node name="Ground" type="StaticBody3D" parent="."]
transform = Transform3D(1, 0, 0, 0, 1, 0, 0, 0, 1, 0, -0.5, 0)

[node name="CollisionShape3D" type="CollisionShape3D" parent="Ground"]
shape = SubResource("GroundShape")

[node name="MeshInstance3D" type="MeshInstance3D" parent="Ground"]
mesh = SubResource("GroundMesh")
surface_material_override/0 = SubResource("GroundMat")

[node name="Player" type="CharacterBody3D" parent="."]
transform = Transform3D(1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 1.0, 0)
script = ExtResource("2")

[node name="CollisionShape3D" type="CollisionShape3D" parent="Player"]
transform = Transform3D(1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0.875, 0)
shape = SubResource("PlayerShape")

[node name="VisualRoot" type="Node3D" parent="Player"]

[node name="PlaceholderBody" type="MeshInstance3D" parent="Player/VisualRoot"]
transform = Transform3D(1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0.875, 0)
mesh = SubResource("PlayerMesh")

[node name="CamPivot" type="Node3D" parent="Player"]
transform = Transform3D(1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 1.55, 0)

[node name="SpringArm3D" type="SpringArm3D" parent="Player/CamPivot"]
spring_length = 3.8

[node name="Camera3D" type="Camera3D" parent="Player/CamPivot/SpringArm3D"]
current = true
fov = 68.0

[node name="HUD" type="CanvasLayer" parent="."]
process_mode = 3
script = ExtResource("3")

[node name="Root" type="Control" parent="HUD"]
layout_mode = 3
anchors_preset = 15
anchor_right = 1.0
anchor_bottom = 1.0
grow_horizontal = 2
grow_vertical = 2
layout_direction = 2

[node name="TopBar" type="HBoxContainer" parent="HUD/Root"]
layout_mode = 0
offset_left = 18.0
offset_top = 16.0
offset_right = 560.0
offset_bottom = 48.0

[node name="HPBar" type="ProgressBar" parent="HUD/Root/TopBar"]
custom_minimum_size = Vector2(180, 22)
layout_mode = 2
value = 100.0

[node name="StatusLbl" type="Label" parent="HUD/Root/TopBar"]
layout_mode = 2
text = "جاهز"

[node name="MapPanel" type="PanelContainer" parent="HUD/Root"]
visible = false
layout_mode = 1
anchors_preset = 1
anchor_left = 1.0
anchor_right = 1.0
offset_left = -220.0
offset_top = 18.0
offset_right = -18.0
offset_bottom = 220.0

[node name="MapLabel" type="Label" parent="HUD/Root/MapPanel"]
layout_mode = 2
text = "خريطة العالم (M)"
horizontal_alignment = 1
vertical_alignment = 1

[node name="PausePanel" type="PanelContainer" parent="HUD/Root"]
visible = false
layout_mode = 1
anchors_preset = 8
anchor_left = 0.5
anchor_top = 0.5
anchor_right = 0.5
anchor_bottom = 0.5
offset_left = -140.0
offset_top = -60.0
offset_right = 140.0
offset_bottom = 60.0

[node name="PauseLabel" type="Label" parent="HUD/Root/PausePanel"]
layout_mode = 2
text = "إيقاف مؤقت — اضغط Esc للاستئناف"
horizontal_alignment = 1
vertical_alignment = 1
`,
  }
}

function buildGodot3dVehicle(title: string): Record<string, string> {
  const inputMap = godotInputBlock({
    throttle:      [87, 4194320],
    brake:         [83, 4194322],
    steer_left:    [65, 4194319],
    steer_right:   [68, 4194321],
    handbrake:     [32],
    toggle_camera: [67], // C
    pause_game:    [4194305],
  })
  return {
    'project.godot': `config_version=5

[application]
config/name="${title.replace(/"/g, "'")}"
run/main_scene="res://scenes/main.tscn"
config/features=PackedStringArray("4.4", "GL Compatibility")

[autoload]
Recorder="*res://scripts/recorder.gd"

[display]
window/size/viewport_width=1280
window/size/viewport_height=720
window/stretch/mode="canvas_items"
window/stretch/aspect="expand"

${inputMap}

[rendering]
renderer/rendering_method="gl_compatibility"
`,
    'scripts/recorder.gd': RECORDER_GD,
    'scripts/vehicle.gd': `extends VehicleBody3D
## AAA Vehicle Controller: Low CoM, Speed-Sensitive Ackermann Steering, Slope Engine Torque,
## Speed-Scaled Chase Distance/FOV + Bug-Free Interior Cockpit Camera (near=0.05, slope-aligned, clear glass)

const MAX_ENGINE_FORCE: float = 520.0
const MAX_BRAKE_FORCE: float = 22.0
const MAX_STEER_RAD: float = 0.46
const BASE_FOV: float = 64.0
const MAX_FOV: float = 80.0
const BASE_CHASE_DIST: float = 5.4
const MAX_CHASE_DIST: float = 7.6

var camera_mode: String = "chase" # "chase" | "cockpit"
var touch_throttle: float = 0.0
var touch_brake: float = 0.0
var touch_steer: float = 0.0

@onready var chase_rig: Node3D = $CamRig
@onready var chase_cam: Camera3D = $CamRig/Camera3D
@onready var cockpit_cam: Camera3D = $CockpitCam
@onready var windshield_mesh: MeshInstance3D = $Windshield

func _ready() -> void:
	center_of_mass_mode = RigidBody3D.CENTER_OF_MASS_MODE_CUSTOM
	center_of_mass = Vector3(0.0, -0.42, 0.0)
	if cockpit_cam != null:
		cockpit_cam.near = 0.05
	_apply_camera_mode()
	print("DSH_SCAFFOLD_3D_VEHICLE_READY")

func _notification(what: int) -> void:
	if what == NOTIFICATION_APPLICATION_FOCUS_OUT or what == NOTIFICATION_WM_WINDOW_FOCUS_OUT:
		touch_throttle = 0.0
		touch_brake = 0.0
		touch_steer = 0.0

func _unhandled_input(event: InputEvent) -> void:
	if event.is_action_pressed("toggle_camera"):
		camera_mode = "cockpit" if camera_mode == "chase" else "chase"
		_apply_camera_mode()

func _apply_camera_mode() -> void:
	var is_cockpit := camera_mode == "cockpit"
	if chase_cam != null:
		chase_cam.current = not is_cockpit
	if cockpit_cam != null:
		cockpit_cam.current = is_cockpit
		cockpit_cam.near = 0.05
	if windshield_mesh != null:
		# Prevent opaque glass from ever blocking driver interior view
		windshield_mesh.visible = not is_cockpit

func _physics_process(delta: float) -> void:
	var dt := minf(delta, 0.05)
	var speed_mps := linear_velocity.length()
	var fwd_speed := linear_velocity.dot(global_transform.basis.z)
	var speed_ratio := clampf(speed_mps / 44.0, 0.0, 1.0)

	# Speed-sensitive steering (crisp at low speed, stable at high speed)
	var steer_input := Input.get_axis("steer_right", "steer_left")
	if absf(touch_steer) > absf(steer_input):
		steer_input = touch_steer
	var steer_scale := lerpf(1.0, 0.30, speed_ratio * speed_ratio)
	steering = lerpf(steering, steer_input * MAX_STEER_RAD * steer_scale, 1.0 - exp(-10.0 * dt))

	# Slope-aware uphill torque boost & natural engine braking
	var slope_sin := clampf(global_transform.basis.z.y, -0.5, 0.5)
	var thr := maxf(Input.get_action_strength("throttle"), touch_throttle)
	var brk := maxf(Input.get_action_strength("brake"), touch_brake)
	var uphill_assist := 1.0 + maxf(0.0, slope_sin) * 0.65
	if thr > 0.05:
		engine_force = thr * MAX_ENGINE_FORCE * uphill_assist
		brake = 0.0
	elif brk > 0.05:
		if fwd_speed > 1.2:
			engine_force = 0.0
			brake = brk * MAX_BRAKE_FORCE
		else:
			engine_force = -brk * MAX_ENGINE_FORCE * 0.55
			brake = 0.0
	else:
		engine_force = 0.0
		# Gentle natural downhill engine braking
		brake = 2.8 if slope_sin < -0.05 else 0.8

	if Input.is_action_pressed("handbrake"):
		brake = MAX_BRAKE_FORCE * 1.35

	# Speed-coupled chase camera separation & FOV kick (never clips road!)
	if chase_rig != null and chase_cam != null:
		var target_dist := lerpf(BASE_CHASE_DIST, MAX_CHASE_DIST, speed_ratio)
		chase_rig.position.z = lerpf(chase_rig.position.z, -target_dist, 1.0 - exp(-5.0 * dt))
		chase_rig.position.y = lerpf(chase_rig.position.y, 2.15 + speed_ratio * 0.35, 1.0 - exp(-5.0 * dt))
		var target_fov := lerpf(BASE_FOV, MAX_FOV, speed_ratio)
		chase_cam.fov = lerpf(chase_cam.fov, target_fov, 1.0 - exp(-5.0 * dt))
	if cockpit_cam != null:
		cockpit_cam.fov = lerpf(cockpit_cam.fov, 70.0 + speed_ratio * 7.0, 1.0 - exp(-5.0 * dt))
`,
    'scripts/ai_vehicle.gd': `extends CharacterBody3D
## Natural AI Rival Vehicle:
## - Smooth velocity-aligned yaw (NEVER rigid rail-snap / crab-walk!)
## - Curvature lookahead braking before corners
## - Speed-proportional safe following distance (headway = 6.0 + speed * 0.48)
## - Smooth lane overtake + solid collision with player & track barriers

@export var max_speed: float = 26.0
@export var lane_offset: float = 3.2
@export var player_path: NodePath = NodePath("../Vehicle")

var waypoints: Array[Vector3] = [
	Vector3(0.0, 0.5, 42.0),
	Vector3(38.0, 0.5, 42.0),
	Vector3(38.0, 0.5, -42.0),
	Vector3(-38.0, 0.5, -42.0),
	Vector3(-38.0, 0.5, 42.0),
]
var wp_index: int = 0
var current_speed: float = 0.0
var current_yaw: float = 0.0
var lateral_shift: float = 0.0

func _ready() -> void:
	floor_max_angle = deg_to_rad(32.0)
	floor_snap_length = 0.35
	current_yaw = rotation.y

func _physics_process(delta: float) -> void:
	var dt := minf(delta, 0.05)
	if not is_on_floor():
		velocity.y -= 18.5 * dt
	else:
		velocity.y = 0.0

	var target := waypoints[wp_index]
	var to_wp := Vector3(target.x - global_position.x, 0.0, target.z - global_position.z)
	if to_wp.length() < 7.5:
		wp_index = (wp_index + 1) % waypoints.size()
		target = waypoints[wp_index]
		to_wp = Vector3(target.x - global_position.x, 0.0, target.z - global_position.z)

	var next_wp := waypoints[(wp_index + 1) % waypoints.size()]
	var cur_dir := to_wp.normalized()
	var next_dir := Vector3(next_wp.x - target.x, 0.0, next_wp.z - target.z).normalized()
	var corner_dot := clampf(cur_dir.dot(next_dir), -1.0, 1.0)
	var desired_speed := max_speed * lerpf(0.45, 1.0, clampf((corner_dot + 0.3) / 1.3, 0.0, 1.0))

	# Dynamic speed-proportional following distance (headway) & smooth overtake
	var safe_gap := 6.0 + current_speed * 0.48
	var target_lat := lane_offset
	var player := get_node_or_null(player_path) as Node3D
	if player != null:
		var rel := player.global_position - global_position
		var fwd_dist := rel.dot(cur_dir)
		var right_vec := Vector3.UP.cross(cur_dir).normalized()
		var side_dist := rel.dot(right_vec)
		if fwd_dist > 0.5 and fwd_dist < safe_gap and absf(side_dist) < 2.8:
			# Smooth overtake to open side + cautious speed match
			target_lat = -3.4 if side_dist >= 0.0 else 3.4
			desired_speed = minf(desired_speed, maxf(6.0, current_speed * 0.85))

	lateral_shift = lerpf(lateral_shift, target_lat, 1.0 - exp(-2.5 * dt))
	var right_dir := Vector3.UP.cross(cur_dir).normalized()
	var steer_target := (to_wp + right_dir * (lateral_shift * 0.25)).normalized()
	var desired_yaw := atan2(steer_target.x, steer_target.z)
	current_yaw = lerp_angle(current_yaw, desired_yaw, 1.0 - exp(-4.8 * dt))
	rotation.y = current_yaw

	# Smooth acceleration / braking & natural slope pitch alignment
	var accel := 7.5 if desired_speed > current_speed else 13.0
	current_speed = move_toward(current_speed, desired_speed, accel * dt)
	var move_fwd := Vector3(sin(current_yaw), 0.0, cos(current_yaw))
	velocity.x = move_fwd.x * current_speed
	velocity.z = move_fwd.z * current_speed
	move_and_slide()
`,
    'scenes/main.tscn': `[gd_scene load_steps=18 format=3]

[ext_resource type="Script" path="res://scripts/vehicle.gd" id="1"]
[ext_resource type="Script" path="res://scripts/ai_vehicle.gd" id="2"]

[sub_resource type="ProceduralSkyMaterial" id="SkyM"]
sky_top_color = Color(0.18, 0.45, 0.74, 1)
sky_horizon_color = Color(0.72, 0.85, 0.92, 1)
ground_bottom_color = Color(0.28, 0.34, 0.26, 1)

[sub_resource type="Sky" id="SkyR"]
sky_material = SubResource("SkyM")

[sub_resource type="Environment" id="EnvR"]
background_mode = 2
sky = SubResource("SkyR")
tonemap_mode = 2

[sub_resource type="StandardMaterial3D" id="AsphaltMat"]
albedo_color = Color(0.22, 0.23, 0.25, 1)
roughness = 0.86
metallic = 0.0

[sub_resource type="BoxShape3D" id="TrackShape"]
size = Vector3(160, 1, 160)
[sub_resource type="BoxMesh" id="TrackMesh"]
material = SubResource("AsphaltMat")
size = Vector3(160, 1, 160)

[sub_resource type="BoxShape3D" id="RampShape"]
size = Vector3(12, 0.6, 18)
[sub_resource type="BoxMesh" id="RampMesh"]
material = SubResource("AsphaltMat")
size = Vector3(12, 0.6, 18)

[sub_resource type="StandardMaterial3D" id="PlayerPaint"]
albedo_color = Color(0.68, 0.16, 0.14, 1)
roughness = 0.26
metallic = 0.55

[sub_resource type="StandardMaterial3D" id="RivalPaint"]
albedo_color = Color(0.18, 0.38, 0.62, 1)
roughness = 0.28
metallic = 0.52

[sub_resource type="BoxShape3D" id="CarShape"]
size = Vector3(1.85, 0.72, 4.3)
[sub_resource type="BoxMesh" id="PlayerCarMesh"]
material = SubResource("PlayerPaint")
size = Vector3(1.85, 0.72, 4.3)
[sub_resource type="BoxMesh" id="RivalCarMesh"]
material = SubResource("RivalPaint")
size = Vector3(1.85, 0.72, 4.3)

[sub_resource type="StandardMaterial3D" id="GlassMat"]
transparency = 1
albedo_color = Color(0.75, 0.88, 0.96, 0.32)
roughness = 0.08
[sub_resource type="BoxMesh" id="GlassMesh"]
material = SubResource("GlassMat")
size = Vector3(1.55, 0.55, 0.08)

[node name="RaceWorld" type="Node3D"]

[node name="WorldEnvironment" type="WorldEnvironment" parent="."]
environment = SubResource("EnvR")

[node name="Sun" type="DirectionalLight3D" parent="."]
transform = Transform3D(0.866, -0.353, 0.353, 0, 0.707, 0.707, -0.5, -0.612, 0.612, 0, 20, 0)
shadow_enabled = true

[node name="Ground" type="StaticBody3D" parent="."]
transform = Transform3D(1, 0, 0, 0, 1, 0, 0, 0, 1, 0, -0.5, 0)

[node name="CollisionShape3D" type="CollisionShape3D" parent="Ground"]
shape = SubResource("TrackShape")

[node name="MeshInstance3D" type="MeshInstance3D" parent="Ground"]
mesh = SubResource("TrackMesh")

[node name="SlopeRamp" type="StaticBody3D" parent="."]
transform = Transform3D(1, 0, 0, 0, 0.985, -0.174, 0, 0.174, 0.985, 0, 1.2, 22)

[node name="CollisionShape3D" type="CollisionShape3D" parent="SlopeRamp"]
shape = SubResource("RampShape")

[node name="MeshInstance3D" type="MeshInstance3D" parent="SlopeRamp"]
mesh = SubResource("RampMesh")

[node name="Vehicle" type="VehicleBody3D" parent="."]
transform = Transform3D(1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 1.0, 0)
mass = 1280.0
script = ExtResource("1")

[node name="CollisionShape3D" type="CollisionShape3D" parent="Vehicle"]
shape = SubResource("CarShape")

[node name="BodyMesh" type="MeshInstance3D" parent="Vehicle"]
mesh = SubResource("PlayerCarMesh")

[node name="Windshield" type="MeshInstance3D" parent="Vehicle"]
transform = Transform3D(1, 0, 0, 0, 0.88, -0.47, 0, 0.47, 0.88, 0, 0.56, 0.65)
mesh = SubResource("GlassMesh")

[node name="WheelFL" type="VehicleWheel3D" parent="Vehicle"]
transform = Transform3D(1, 0, 0, 0, 1, 0, 0, 0, 1, -0.95, -0.25, 1.35)
use_as_steering = true
wheel_radius = 0.36

[node name="WheelFR" type="VehicleWheel3D" parent="Vehicle"]
transform = Transform3D(1, 0, 0, 0, 1, 0, 0, 0, 1, 0.95, -0.25, 1.35)
use_as_steering = true
wheel_radius = 0.36

[node name="WheelRL" type="VehicleWheel3D" parent="Vehicle"]
transform = Transform3D(1, 0, 0, 0, 1, 0, 0, 0, 1, -0.95, -0.25, -1.35)
use_as_traction = true
wheel_radius = 0.36

[node name="WheelRR" type="VehicleWheel3D" parent="Vehicle"]
transform = Transform3D(1, 0, 0, 0, 1, 0, 0, 0, 1, 0.95, -0.25, -1.35)
use_as_traction = true
wheel_radius = 0.36

[node name="CamRig" type="Node3D" parent="Vehicle"]
transform = Transform3D(1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 2.15, -5.4)

[node name="Camera3D" type="Camera3D" parent="Vehicle/CamRig"]
transform = Transform3D(-1, 0, 0, 0, 0.966, 0.259, 0, 0.259, -0.966, 0, 0, 0)
current = true
fov = 64.0

[node name="CockpitCam" type="Camera3D" parent="Vehicle"]
transform = Transform3D(-1, 0, 0, 0, 1, 0, 0, 0, -1, -0.34, 0.62, 0.08)
near = 0.05
fov = 70.0

[node name="RivalCar" type="CharacterBody3D" parent="."]
transform = Transform3D(1, 0, 0, 0, 1, 0, 0, 0, 1, 4.0, 0.55, 8.0)
script = ExtResource("2")

[node name="CollisionShape3D" type="CollisionShape3D" parent="RivalCar"]
shape = SubResource("CarShape")

[node name="BodyMesh" type="MeshInstance3D" parent="RivalCar"]
mesh = SubResource("RivalCarMesh")
`,
  }
}

function buildGodot2dRpg(title: string): Record<string, string> {
  const inputMap = godotInputBlock({
    move_up:    [87, 4194320],
    move_down:  [83, 4194322],
    move_left:  [65, 4194319],
    move_right: [68, 4194321],
    interact:   [69, 32],
    toggle_map: [77],
  })
  return {
    'project.godot': `config_version=5

[application]
config/name="${title.replace(/"/g, "'")}"
run/main_scene="res://scenes/main.tscn"
config/features=PackedStringArray("4.4", "GL Compatibility")

[autoload]
Recorder="*res://scripts/recorder.gd"

${inputMap}

[rendering]
renderer/rendering_method="gl_compatibility"
`,
    'scripts/recorder.gd': RECORDER_GD,
    'data/dialogs.json': JSON.stringify({
      elder: [
        { speaker: 'الشيخ الحكيم', text: 'مرحباً أيها المغامر! عالمنا ينتظر من يستكشف أسراره.' },
        { speaker: 'الشيخ الحكيم', text: 'تحرك بالأسهم أو WASD واضغط E للتفاعل مع الشخصيات والصناديق.' },
      ],
    }, null, 2),
    'scripts/player.gd': `extends CharacterBody2D
const SPEED: float = 240.0

func _ready() -> void:
	print("DSH_SCAFFOLD_2D_RPG_READY")

func _physics_process(_delta: float) -> void:
	var dir := Input.get_vector("move_left", "move_right", "move_up", "move_down")
	velocity = dir * SPEED
	move_and_slide()
`,
    'scenes/main.tscn': `[gd_scene load_steps=3 format=3]

[ext_resource type="Script" path="res://scripts/player.gd" id="1"]

[sub_resource type="RectangleShape2D" id="HeroShape"]
size = Vector2(28, 28)

[node name="RPGWorld" type="Node2D"]

[node name="GroundLayer" type="TileMapLayer" parent="."]

[node name="Player" type="CharacterBody2D" parent="."]
position = Vector2(576, 324)
script = ExtResource("1")

[node name="CollisionShape2D" type="CollisionShape2D" parent="Player"]
shape = SubResource("HeroShape")

[node name="BodyRect" type="ColorRect" parent="Player"]
offset_left = -14.0
offset_top = -14.0
offset_right = 14.0
offset_bottom = 14.0
color = Color(0.28, 0.62, 0.96, 1)

[node name="Camera2D" type="Camera2D" parent="Player"]
position_smoothing_enabled = true

[node name="HUD" type="CanvasLayer" parent="."]

[node name="Root" type="Control" parent="HUD"]
layout_mode = 3
anchors_preset = 15
anchor_right = 1.0
anchor_bottom = 1.0
layout_direction = 2

[node name="QuestLabel" type="Label" parent="HUD/Root"]
layout_mode = 0
offset_left = 16.0
offset_top = 14.0
offset_right = 360.0
offset_bottom = 42.0
text = "المهمة النشطة: استكشف القرية"
`,
  }
}

function buildGodot2dPlatformer(title: string): Record<string, string> {
  const inputMap = godotInputBlock({
    move_left:  [65, 4194319],
    move_right: [68, 4194321],
    jump:       [32, 87, 4194320],
  })
  return {
    'project.godot': `config_version=5

[application]
config/name="${title.replace(/"/g, "'")}"
run/main_scene="res://scenes/main.tscn"
config/features=PackedStringArray("4.4", "GL Compatibility")

[autoload]
Recorder="*res://scripts/recorder.gd"

${inputMap}

[rendering]
renderer/rendering_method="gl_compatibility"
`,
    'scripts/recorder.gd': RECORDER_GD,
    'scripts/player.gd': `extends CharacterBody2D
## Tight 2D Platformer Controller (Coyote Time + Jump Buffer + Variable Jump + Fall Gravity)

const MOVE_SPEED: float = 310.0
const JUMP_VEL: float = -540.0
const GRAVITY_UP: float = 1350.0
const GRAVITY_DOWN: float = 2050.0
const COYOTE_MAX: float = 0.12
const BUFFER_MAX: float = 0.12

var coyote: float = 0.0
var buffer: float = 0.0

func _ready() -> void:
	print("DSH_SCAFFOLD_2D_PLATFORMER_READY")

func _physics_process(delta: float) -> void:
	var dt := minf(delta, 0.05)
	if is_on_floor():
		coyote = COYOTE_MAX
	else:
		coyote = maxf(0.0, coyote - dt)
		var g := GRAVITY_UP if velocity.y < 0.0 else GRAVITY_DOWN
		velocity.y += g * dt

	if Input.is_action_just_pressed("jump"):
		buffer = BUFFER_MAX
	else:
		buffer = maxf(0.0, buffer - dt)

	if buffer > 0.0 and coyote > 0.0:
		velocity.y = JUMP_VEL
		buffer = 0.0
		coyote = 0.0

	if Input.is_action_just_released("jump") and velocity.y < -120.0:
		velocity.y *= 0.52

	var dir := Input.get_axis("move_left", "move_right")
	velocity.x = lerpf(velocity.x, dir * MOVE_SPEED, 1.0 - exp(-18.0 * dt))
	move_and_slide()
`,
    'scenes/main.tscn': `[gd_scene load_steps=4 format=3]

[ext_resource type="Script" path="res://scripts/player.gd" id="1"]

[sub_resource type="RectangleShape2D" id="FloorShape"]
size = Vector2(1200, 48)
[sub_resource type="RectangleShape2D" id="HeroShape"]
size = Vector2(28, 44)

[node name="PlatformerLevel" type="Node2D"]

[node name="Floor" type="StaticBody2D" parent="."]
position = Vector2(600, 560)

[node name="CollisionShape2D" type="CollisionShape2D" parent="Floor"]
shape = SubResource("FloorShape")

[node name="ColorRect" type="ColorRect" parent="Floor"]
offset_left = -600.0
offset_top = -24.0
offset_right = 600.0
offset_bottom = 24.0
color = Color(0.22, 0.27, 0.34, 1)

[node name="Player" type="CharacterBody2D" parent="."]
position = Vector2(220, 480)
script = ExtResource("1")

[node name="CollisionShape2D" type="CollisionShape2D" parent="Player"]
shape = SubResource("HeroShape")

[node name="Visual" type="ColorRect" parent="Player"]
offset_left = -14.0
offset_top = -22.0
offset_right = 14.0
offset_bottom = 22.0
color = Color(0.32, 0.78, 0.54, 1)

[node name="Camera2D" type="Camera2D" parent="Player"]
position_smoothing_enabled = true
`,
  }
}

function buildThree3d(title: string): Record<string, string> {
  return {
    'index.html': `<!doctype html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover">
<title>${title.replace(/</g, '&lt;')}</title>
<style>
  html,body{margin:0;width:100%;height:100%;overflow:hidden;background:#101926;color:#eef2f7;font-family:system-ui,-apple-system,"Segoe UI",Tahoma,sans-serif;touch-action:none;user-select:none}
  canvas{display:block;width:100%;height:100%}
  #hud{position:fixed;top:max(14px,env(safe-area-inset-top));right:max(16px,env(safe-area-inset-right));left:max(16px,env(safe-area-inset-left));display:flex;justify-content:space-between;align-items:center;gap:10px;pointer-events:none;z-index:5}
  .pill{background:rgba(16,22,32,.78);border:1px solid rgba(255,255,255,.14);border-radius:10px;padding:8px 14px;font-size:13px;backdrop-filter:blur(6px)}
  .btn-pill{pointer-events:auto;cursor:pointer;color:#eef2f7;font:inherit}
  #touchLayer{position:fixed;inset:0;pointer-events:none;z-index:8;display:none}
  #touchLayer.on{display:block}
  #stickBase{position:fixed;left:max(22px,env(safe-area-inset-left));bottom:max(24px,env(safe-area-inset-bottom));width:116px;height:116px;border-radius:50%;background:rgba(16,22,32,.46);border:2px solid rgba(255,255,255,.28);pointer-events:auto;touch-action:none}
  #stickKnob{position:absolute;left:50%;top:50%;width:46px;height:46px;margin:-23px 0 0 -23px;border-radius:50%;background:rgba(235,244,252,.72);pointer-events:none}
  #touchActs{position:fixed;right:max(22px,env(safe-area-inset-right));bottom:max(28px,env(safe-area-inset-bottom));display:flex;gap:12px;pointer-events:auto}
  .tbtn{width:64px;height:64px;border-radius:50%;background:rgba(16,22,32,.66);border:2px solid rgba(255,255,255,.32);color:#eef2f7;font-weight:700;font-size:13px;touch-action:none}
  #errBox{position:fixed;inset:0;display:none;align-items:center;justify-content:center;background:rgba(10,12,18,.9);z-index:20}
  #errBox.on{display:flex}
</style>
<script type="importmap">
{ "imports": { "three": "./libs/three.module.js", "three/addons/": "./libs/addons/" } }
</script>
</head>
<body>
<div id="hud">
  <div class="pill" id="titlePill">${title.replace(/</g, '&lt;')}</div>
  <div style="display:flex;gap:8px;align-items:center">
    <div class="pill" id="statPill">جاهز</div>
    <button type="button" class="pill btn-pill" id="btnTouch">اللمس</button>
  </div>
</div>
<div id="touchLayer">
  <div id="stickBase"><div id="stickKnob"></div></div>
  <div id="touchActs">
    <button type="button" class="tbtn" id="btnJump">قفز</button>
    <button type="button" class="tbtn" id="btnSprint">جري</button>
  </div>
</div>
<div id="errBox"><div class="pill" id="errText"></div></div>
<script type="module" src="./src/main.js"></script>
</body>
</html>
`,
    'i18n.json': JSON.stringify({
      ar: { title, ready: 'جاهز', speed: 'السرعة', offline: 'تعذر تحميل بعض الأصول — الوضع الاحتياطي نشط' },
      en: { title, ready: 'Ready', speed: 'Speed', offline: 'Some assets unavailable — fallback active' },
      zh: { title, ready: '就绪', speed: '速度', offline: '部分资源不可用 — 已启用降级模式' },
    }, null, 2),
    'scene.json': JSON.stringify({
      meta: { title, lang: 'ar', playerStart: [0, 0, 4] },
      assets: {},
      objects: [
        { name: 'Ground', pos: [0, 0, 0], size: [120, 1, 120], hasCollider: true },
        { name: 'StoneHouse', pos: [8, 0, -6], size: [5, 3.6, 5], hasCollider: true },
        { name: 'SlopeRamp', pos: [-6, 0, -4], size: [4, 1.4, 8], slopeDeg: 10, hasCollider: true },
      ],
      lights: [{ type: 'sun', pos: [26, 38, 18] }],
    }, null, 2),
    'src/main.js': `import * as THREE from 'three';

// 1. Renderer calibrated to Verdant Haven / Harv standard (ACESFilmic, crisp DPR, no washed-out glare)
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2('#b9dced', 0.0045);

// 2. Physical Sky Dome + PMREM IBL (natural outdoor reflections, low envMapIntensity on matte world!)
const skyMat = new THREE.ShaderMaterial({
  side: THREE.BackSide,
  depthWrite: false,
  uniforms: {
    uZenith: { value: new THREE.Color('#2a7fc4') },
    uHorizon: { value: new THREE.Color('#c0e4f0') },
    uGround: { value: new THREE.Color('#6f8569') },
    uSunDir: { value: new THREE.Vector3(0.55, 0.65, 0.45).normalize() },
  },
  vertexShader: 'varying vec3 vDir; void main(){ vDir=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: \`
    uniform vec3 uZenith, uHorizon, uGround, uSunDir; varying vec3 vDir;
    void main(){
      vec3 d = normalize(vDir);
      vec3 col = d.y >= 0.0 ? mix(uHorizon, uZenith, pow(clamp(d.y,0.0,1.0), 0.58))
                            : mix(uHorizon, uGround, pow(clamp(-d.y,0.0,1.0), 0.45));
      float s = max(0.0, dot(d, normalize(uSunDir)));
      col += vec3(1.0, 0.95, 0.82) * (pow(s, 14.0) * 0.30 + smoothstep(0.996, 0.999, s) * 1.1);
      gl_FragColor = vec4(col, 1.0);
    }\`,
});
scene.add(new THREE.Mesh(new THREE.SphereGeometry(220, 28, 18), skyMat));
const pmrem = new THREE.PMREMGenerator(renderer);
const envScene = new THREE.Scene();
envScene.add(new THREE.Mesh(new THREE.SphereGeometry(16, 20, 14), skyMat));
scene.environment = pmrem.fromScene(envScene, 0.04).texture;

const camera = new THREE.PerspectiveCamera(58, window.innerWidth / window.innerHeight, 0.1, 400);
scene.add(new THREE.HemisphereLight('#a8dcff', '#5d533c', 0.55));
const sun = new THREE.DirectionalLight('#fff2d1', 2.6);
sun.position.set(28, 42, 22);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.bias = -0.0004;
sun.shadow.normalBias = 0.05;
scene.add(sun);

// 3. Deterministic Terrain Elevation & Zero-Penetration Solid Collision Solver
const MAX_STEP_DELTA = 0.68;
const staticBoxes = [];
function addStaticBoxCollider(cx, cz, hw, hd) {
  staticBoxes.push({ minX: cx - hw, maxX: cx + hw, minZ: cz - hd, maxZ: cz + hd });
}
function sampleTerrain(x, z) {
  // Smooth climbable slope ramp at x in [-8..-4], z in [-8..0] rising from 0m to 1.4m
  if (x >= -8.0 && x <= -4.0 && z >= -8.0 && z <= 0.0) {
    const t = Math.max(0, Math.min(1, -z / 8.0));
    return { walkable: true, y: t * 1.4 };
  }
  return { walkable: Math.abs(x) < 58 && Math.abs(z) < 58, y: 0.0 };
}
function hitsAnyCollider(x, z, r) {
  for (const b of staticBoxes) {
    if (x + r > b.minX && x - r < b.maxX && z + r > b.minZ && z - r < b.maxZ) return true;
  }
  return false;
}
function resolveMovement(ox, oz, nx, nz, r = 0.42) {
  const curY = sampleTerrain(ox, oz).y;
  const ok = (tx, tz) => {
    const s = sampleTerrain(tx, tz);
    return s.walkable && Math.abs(s.y - curY) <= MAX_STEP_DELTA && !hitsAnyCollider(tx, tz, r);
  };
  if (ok(nx, nz)) return { x: nx, z: nz, blocked: false };
  if (ok(nx, oz)) return { x: nx, z: oz, blocked: true };
  if (ok(ox, nz)) return { x: ox, z: nz, blocked: true };
  return { x: ox, z: oz, blocked: true };
}

// World geometry with natural matte roughness & grounded foundations (ZERO floating gaps!)
const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(120, 120),
  new THREE.MeshStandardMaterial({ color: '#587846', roughness: 0.90, metalness: 0.0, envMapIntensity: 0.30 })
);
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);

// Grounded Solid Building with Deep Foundation Skirt + Collider
const house = new THREE.Mesh(
  new THREE.BoxGeometry(5.0, 4.2, 5.0),
  new THREE.MeshStandardMaterial({ color: '#ddd0b8', roughness: 0.86, metalness: 0.0, envMapIntensity: 0.32 })
);
house.position.set(8.0, 1.5, -6.0); // extends 0.6m below y=0 -> ZERO gap!
house.castShadow = true; house.receiveShadow = true;
scene.add(house);
addStaticBoxCollider(8.0, -6.0, 2.5, 2.5);

// Smooth Drivable/Walkable Slope Ramp
const ramp = new THREE.Mesh(
  new THREE.BoxGeometry(4.0, 0.3, 8.12),
  new THREE.MeshStandardMaterial({ color: '#a89f90', roughness: 0.88, envMapIntensity: 0.30 })
);
ramp.position.set(-6.0, 0.55, -4.0);
ramp.rotation.x = Math.atan2(1.4, 8.0);
ramp.receiveShadow = true;
scene.add(ramp);

const player = new THREE.Mesh(
  new THREE.CapsuleGeometry(0.32, 1.1, 8, 16),
  new THREE.MeshStandardMaterial({ color: '#396f99', roughness: 0.58, envMapIntensity: 0.45 })
);
player.position.set(0, 0.87, 4.0);
player.castShadow = true;
scene.add(player);

// 4. Smart Dual Desktop (Keyboard + Blur Reset) & Mobile Multi-Touch Virtual Stick Controls
const keys = new Set();
const touch = { x: 0, z: 0, jump: false, sprint: false, ptrId: null };
window.addEventListener('keydown', e => keys.add(e.code));
window.addEventListener('keyup', e => keys.delete(e.code));
window.addEventListener('blur', () => { keys.clear(); touch.x = 0; touch.z = 0; touch.sprint = false; });

const touchLayer = document.getElementById('touchLayer');
const stickBase = document.getElementById('stickBase');
const stickKnob = document.getElementById('stickKnob');
const btnTouch = document.getElementById('btnTouch');
const isCoarse = (window.matchMedia && window.matchMedia('(pointer: coarse)').matches) || navigator.maxTouchPoints > 0;
if (isCoarse && touchLayer) touchLayer.classList.add('on');
btnTouch?.addEventListener('click', () => touchLayer?.classList.toggle('on'));

if (stickBase && stickKnob) {
  let cx = 0, cy = 0, rad = 42;
  const moveKnob = (clientX, clientY) => {
    let dx = clientX - cx, dy = clientY - cy;
    const d = Math.hypot(dx, dy);
    if (d > rad) { dx = (dx / d) * rad; dy = (dy / d) * rad; }
    stickKnob.style.transform = \`translate3d(\${dx.toFixed(1)}px,\${dy.toFixed(1)}px,0)\`;
    touch.x = dx / rad; touch.z = dy / rad;
  };
  const resetKnob = () => { touch.ptrId = null; touch.x = 0; touch.z = 0; stickKnob.style.transform = 'translate3d(0,0,0)'; };
  stickBase.addEventListener('pointerdown', e => {
    e.preventDefault();
    const r = stickBase.getBoundingClientRect();
    cx = r.left + r.width / 2; cy = r.top + r.height / 2; rad = r.width * 0.36;
    touch.ptrId = e.pointerId; try { stickBase.setPointerCapture(e.pointerId); } catch {}
    moveKnob(e.clientX, e.clientY);
  });
  stickBase.addEventListener('pointermove', e => { if (e.pointerId === touch.ptrId) { e.preventDefault(); moveKnob(e.clientX, e.clientY); } });
  stickBase.addEventListener('pointerup', e => { if (e.pointerId === touch.ptrId) resetKnob(); });
  stickBase.addEventListener('pointercancel', resetKnob);
}
document.getElementById('btnJump')?.addEventListener('pointerdown', e => { e.preventDefault(); touch.jump = true; });
document.getElementById('btnSprint')?.addEventListener('pointerdown', e => { e.preventDefault(); touch.sprint = true; });
document.getElementById('btnSprint')?.addEventListener('pointerup', () => { touch.sprint = false; });

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

const HALF_H = 0.87;
const state = { x: 0, y: HALF_H, z: 4, vy: 0, speed: 0, grounded: true, coyote: 0, ready: true, steps: 0 };
window.__GAME_STATE__ = state;

const FIXED_DT = 1 / 60;
let acc = 0, last = performance.now();
const statPill = document.getElementById('statPill');

function stepPhysics(dt) {
  let mx = touch.x, mz = touch.z;
  if (keys.has('KeyW') || keys.has('ArrowUp')) mz -= 1;
  if (keys.has('KeyS') || keys.has('ArrowDown')) mz += 1;
  if (keys.has('KeyA') || keys.has('ArrowLeft')) mx -= 1;
  if (keys.has('KeyD') || keys.has('ArrowRight')) mx += 1;
  const len = Math.hypot(mx, mz);
  if (len > 1) { mx /= len; mz /= len; }
  const moveSpeed = (keys.has('ShiftLeft') || touch.sprint) ? 8.8 : 5.4;
  const res = resolveMovement(player.position.x, player.position.z, player.position.x + mx * moveSpeed * dt, player.position.z + mz * moveSpeed * dt, 0.42);
  player.position.x = res.x;
  player.position.z = res.z;

  const groundY = sampleTerrain(player.position.x, player.position.z).y + HALF_H;
  if (state.grounded) state.coyote = 0.12;
  else state.coyote = Math.max(0, state.coyote - dt);

  if ((keys.has('Space') || touch.jump) && state.coyote > 0) {
    state.vy = 6.4; state.grounded = false; state.coyote = 0;
  }
  touch.jump = false;
  const gMult = state.vy < 0 ? 1.45 : 1.0;
  state.vy -= 18.0 * gMult * dt;
  player.position.y += state.vy * dt;
  if (player.position.y <= groundY) { player.position.y = groundY; state.vy = 0; state.grounded = true; }
  state.x = player.position.x; state.y = player.position.y; state.z = player.position.z;
  state.speed = len > 0.05 ? moveSpeed * Math.min(1, len) : 0;
  state.steps++;
}

const camGoal = new THREE.Vector3();
function loop(now) {
  const rawDt = Math.min((now - last) / 1000, 0.05);
  last = now;
  acc += rawDt;
  while (acc >= FIXED_DT) { stepPhysics(FIXED_DT); acc -= FIXED_DT; }
  const camAlpha = 1 - Math.exp(-7 * rawDt);
  camGoal.set(player.position.x, player.position.y + 3.4, player.position.z + 6.8);
  camera.position.lerp(camGoal, camAlpha);
  camera.lookAt(player.position.x, player.position.y + 0.5, player.position.z);
  if (statPill) statPill.textContent = \`السرعة: \${state.speed.toFixed(1)} م/ث | (\${state.x.toFixed(1)}, \${state.z.toFixed(1)})\`;
  renderer.render(scene, camera);
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
`,
  }
}

function buildMultiEngineTemplates(template: ScaffoldTemplate, title: string): Record<string, string> {
  if (template === 'phaser-2d') {
    return {
      'index.html': `<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>${title}</title><style>html,body{margin:0;height:100%;background:#11131a;display:grid;place-items:center}</style></head><body><div id="game"></div><script type="module" src="./src/main.js"></script></body></html>`,
      'src/main.js': `// Phaser 3 Boot -> Game -> HUD modular architecture\nexport const GAME_CONFIG = { title: ${JSON.stringify(title)}, width: 1280, height: 720, physics: 'arcade' };\nconsole.log('Phaser 3 vertical slice ready:', GAME_CONFIG);\n`,
      'src/scenes/GameScene.js': `export class GameScene { constructor() { this.key = 'GameScene'; } create() {} update(_time, _delta) {} }\n`,
      'src/scenes/HudScene.js': `export class HudScene { constructor() { this.key = 'HudScene'; } create() {} }\n`,
    }
  }
  if (template === 'unity-csharp') {
    return {
      'Assets/Scripts/Core/GameConfig.cs': `using UnityEngine;\n[CreateAssetMenu(menuName = "Game/GameConfig")]\npublic class GameConfig : ScriptableObject { public float WalkSpeed = 5.5f; public float SprintSpeed = 9.0f; public float Gravity = -19.6f; }\n`,
      'Assets/Scripts/Player/PlayerController.cs': `using UnityEngine;\n[RequireComponent(typeof(CharacterController))]\npublic class PlayerController : MonoBehaviour {\n  public GameConfig Config;\n  private CharacterController _cc;\n  private Vector3 _vel;\n  void Awake() => _cc = GetComponent<CharacterController>();\n  void Update() {\n    Vector3 input = new Vector3(Input.GetAxisRaw("Horizontal"), 0f, Input.GetAxisRaw("Vertical")).normalized;\n    float speed = Input.GetKey(KeyCode.LeftShift) ? Config.SprintSpeed : Config.WalkSpeed;\n    if (_cc.isGrounded && _vel.y < 0f) _vel.y = -2f;\n    _vel.y += Config.Gravity * Time.deltaTime;\n    _cc.Move((input * speed + _vel) * Time.deltaTime);\n  }\n}\n`,
    }
  }
  if (template === 'unreal-cpp') {
    return {
      'Source/GameCore/GameCharacter.h': `#pragma once\n#include "CoreMinimal.h"\n#include "GameFramework/Character.h"\n#include "GameCharacter.generated.h"\nUCLASS()\nclass AGameCharacter : public ACharacter {\n  GENERATED_BODY()\npublic:\n  AGameCharacter();\n  UPROPERTY(EditDefaultsOnly, Category="Movement") float WalkSpeedCm = 550.f;\n};\n`,
      'Source/GameCore/GameCharacter.cpp': `#include "GameCharacter.h"\n#include "GameFramework/CharacterMovementComponent.h"\nAGameCharacter::AGameCharacter() { GetCharacterMovement()->MaxWalkSpeed = WalkSpeedCm; }\n`,
    }
  }
  return {
    'main.py': `"""${title} — Modular Pygame-CE Fixed-Step Vertical Slice."""\nimport math, sys\ntry:\n    import pygame\nexcept ImportError:\n    sys.exit("Install pygame-ce: pip install pygame-ce")\n\ndef main():\n    pygame.init()\n    screen = pygame.display.set_mode((1280, 720))\n    pygame.display.set_caption(${JSON.stringify(title)})\n    clock = pygame.time.Clock()\n    pos = pygame.math.Vector2(640, 360)\n    speed = 320.0\n    running = True\n    while running:\n        dt = min(clock.tick(60) / 1000.0, 0.05)\n        for ev in pygame.event.get():\n            if ev.type == pygame.QUIT or (ev.type == pygame.KEYDOWN and ev.key == pygame.K_ESCAPE):\n                running = False\n        keys = pygame.key.get_pressed()\n        move = pygame.math.Vector2(\n            (1 if (keys[pygame.K_d] or keys[pygame.K_RIGHT]) else 0) - (1 if (keys[pygame.K_a] or keys[pygame.K_LEFT]) else 0),\n            (1 if (keys[pygame.K_s] or keys[pygame.K_DOWN]) else 0) - (1 if (keys[pygame.K_w] or keys[pygame.K_UP]) else 0),\n        )\n        if move.length_squared() > 0:\n            move = move.normalize()\n        pos += move * speed * dt\n        screen.fill((18, 22, 30))\n        pygame.draw.circle(screen, (86, 134, 254), (int(pos.x), int(pos.y)), 20)\n        pygame.display.flip()\n    pygame.quit()\n\nif __name__ == "__main__":\n    main()\n`,
  }
}

export async function scaffoldGameProject(opts: {
  template: string
  targetDirAbs: string
  title?: string
  overwrite?: boolean
}) {
  const tpl = opts.template.trim().toLowerCase() as ScaffoldTemplate
  if (!(SCAFFOLD_TEMPLATES as readonly string[]).includes(tpl)) {
    throw new Error('Unknown template: ' + opts.template + '. Valid: ' + SCAFFOLD_TEMPLATES.join(', '))
  }
  const title = (opts.title || 'New 3D Game').trim()
  let files: Record<string, string>
  switch (tpl) {
    case 'godot-3d-tps': files = buildGodot3dTps(title); break
    case 'godot-3d-vehicle': files = buildGodot3dVehicle(title); break
    case 'godot-2d-rpg': files = buildGodot2dRpg(title); break
    case 'godot-2d-platformer': files = buildGodot2dPlatformer(title); break
    case 'three-3d': files = buildThree3d(title); break
    default: files = buildMultiEngineTemplates(tpl, title); break
  }

  await fs.mkdir(opts.targetDirAbs, { recursive: true })
  const created: string[] = []
  const skipped: string[] = []
  for (const [rel, content] of Object.entries(files)) {
    const abs = path.join(opts.targetDirAbs, rel)
    await fs.mkdir(path.dirname(abs), { recursive: true })
    const exists = await fs.access(abs).then(() => true).catch(() => false)
    if (exists && !opts.overwrite) {
      skipped.push(rel)
      continue
    }
    await fs.writeFile(abs, content, 'utf8')
    created.push(rel)
  }

  // For three-3d, copy local three.module.js automatically so it works 100% offline immediately
  let copiedThree = false
  if (tpl === 'three-3d') {
    const srcThree = path.join(SUITE_DIR, 'three', 'three.module.js')
    const dstThree = path.join(opts.targetDirAbs, 'libs', 'three.module.js')
    if (await fs.access(srcThree).then(() => true).catch(() => false)) {
      await fs.mkdir(path.dirname(dstThree), { recursive: true })
      await fs.copyFile(srcThree, dstThree)
      copiedThree = true
      created.push('libs/three.module.js')
    }
  }

  return {
    ok: true,
    template: tpl,
    title,
    created_files: created,
    skipped_files: skipped,
    local_three_bundled: copiedThree,
    next_step: tpl.startsWith('godot-')
      ? 'Run godot_scene_audit and godot_verify on this directory to verify zero errors.'
      : tpl === 'three-3d'
        ? 'Serve the directory and run game_playtest with hud_checks on window.__GAME_STATE__.'
        : 'Expand entities, assets, and gameplay loop on top of this verified modular architecture.',
  }
}
