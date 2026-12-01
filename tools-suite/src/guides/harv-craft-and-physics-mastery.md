# Master Visual Craft, 2D/3D Art, Physics, Vehicle AI, Interior Camera & 5M Context Guide
*(Distilled from Verdant Haven / `harv-main` 95%+ Craftsmanship + Forensic Real-Project Post-Mortems)*

> Apply this discipline to **EVERY game genre** (war, racing, combat, RPG, platformer, strategy, 2D cartoon, 3D open-world) — NEVER copy one game's theme; apply the **visual craft, natural color science, lighting calibration, physics rigor, and full vision verification** universally!

---

## 1. The 5M Context Expansion & Deep-Thinking Loop (Zero Forgetfulness Across Multi-Hour Builds)
Before writing code on any non-trivial game:
1. Call `context_loop(op="deep_think", ...)` covering all 6 mandatory axes:
   - `physics_invariants`, `visual_and_reflections`, `camera_and_cockpit`, `collision_and_slopes`, `controls_mobile_desktop`, `vision_verification_plan`.
2. After **every completed milestone** (world built, assets forged, vehicle/character physics done, UI wired, QA pass), call `context_loop(op="checkpoint", ...)` storing typed facts into shards (`architecture`, `decisions`, `assets`, `world_map`, `bugs_fixed`, `open_risks`, `evidence`).
3. Before modifying any subsystem in a long session, call `context_loop(op="recall", query="...")` (1K–2K token budget) instead of re-reading 80K tokens of raw history — letting ANY 128K–1M model operate coherently at **5M+ effective token scale** without forgetting a single coordinate, collider, asset size, or user constraint!

---

## 2. Verdant Haven (`harv-main`) 95%+ Visual Craft & Zero-Glare Reflection Rules

### 2.1 Physical Sky + PMREM IBL Calibration (No Artificial Reflections!)
- Build a continuous physical sky gradient (`uZenith`, `uHorizon`, `uGround`, astronomical sun/moon disc + halo + FBM clouds) and bake `scene.environment` from it via `PMREMGenerator` (Three.js) or `ProceduralSkyMaterial` + `WorldEnvironment` (Godot 4.7).
- **Mandatory Renderer Settings**:
  - Three.js: `antialias: true`, `pixelRatio = isSoftwareGL ? 1 : Math.min(devicePixelRatio, 1.5..2)`, `toneMapping = THREE.ACESFilmicToneMapping`, `toneMappingExposure = 0.98..1.05`, `outputColorSpace = THREE.SRGBColorSpace`, `PCFSoftShadowMap`.
  - Godot 4.7: `tonemap_mode = 2` (Filmic) or `3` (ACES), `directional_shadow_mode = 2` (PSSM), balanced `ambient_light_sky_contribution`.
- **STRICT `envMapIntensity` & `roughness` Material Law** (Prevents plastic/wet glare & zebra banding!):
  | Surface Category | Roughness | Metalness | `envMapIntensity` | Clearcoat |
  |---|---|---|---|---|
  | Asphalt / Road / Concrete / Cliff / Stone / Plaster / Grass / Sand | `0.82–0.96` | `0.00–0.05` | `0.24–0.38` | **`0.0`** (NEVER >0.15!) |
  | Weathered Timber / Bark / Brick / Terracotta Roof Tiles | `0.72–0.88` | `0.00` | `0.28–0.42` | `0.0` |
  | Characters / Cloth / Foliage / Stylized Cartoon Props | `0.58–0.82` | `0.00–0.12` | `0.42–0.52` | `0.0` |
  | Painted Car Clearcoat / Polished Brass / Steel | `0.18–0.34` | `0.55–0.90` | `0.65–0.85` | `0.65–0.90` (car paint ONLY) |
  | Natural Water / Glass | `0.06–0.16` | `0.00` | `0.65–0.85` | `0.80–1.0` |

### 2.2 Real Post-Mortem Bugs You MUST NEVER Repeat
1. **NEVER put `clearcoat > 0.35` on road ribbons or place 900+ intensity SpotLights along low-poly asphalt rings** → creates giant ugly horizontal brown/black zebra stripes across the road! Use matte asphalt (`roughness: 0.84`, `clearcoat: 0.0`, smooth vertex normals, subtle roughnessMap variation) and balanced streetlight intensity (`50–180`).
2. **NEVER set `emissive: 0xffffff` + fragile `onBeforeCompile` shader patching on buildings** → if the shader patch breaks, every building turns into a glowing bright white block at night! Use `studio_painter(mode="building_facade")` to paint crisp `albedo.png` + `normal.png` + **strictly-masked `emissive.png`** (pure `#000000` on walls/roof, warm/cool interior window glow ONLY inside window panes).
3. **NEVER paint flat single-color boxes** → use 3-channel PBR triplets (`Albedo + Sobel Tangent Normal + Roughness`) from `studio_painter(mode="pbr_nature_surface")` with 6–8 harmonious natural tones, weathering, and mortar/grain micro-variation!
4. **NEVER downscale canvas resolution below native DPR / 720p** → prevents blurry pixelated graphics.
5. **NEVER allow HUD labels to overlap** (e.g. gear badge colliding with "km/h") → always separate layout containers with explicit gaps and verify BOTH desktop (1280×720) and mobile (390×844 / 844×390) screenshots!

---

## 3. Precision 2D Painting, Nature, Water, Mountains, Architecture & Cartoon Art (`studio_painter`)
Use `studio_painter` (100% offline 2× supersampled Pillow+NumPy engine) for:
- **Nature & Ground PBR Triplets**: `pbr_nature_surface` (`cobblestone`, `stone_masonry`, `clay_brick`, `oak_planks`, `roof_terracotta`, `roof_slate`, `plaster_timber`, `lush_grass`, `desert_sand`, `alpine_rock`, `asphalt_natural`, `bark`).
- **Water**: `water_pack` (`alpine_lake`, `ocean_deep`, `tropical_lagoon`, `crystal_river`, `night_harbor`) — rich depth gradient + subtle turquoise/navy hues + caustics + shoreline foam.
- **Mountains & Atmospheric Backdrops**: `landscape_scene` (`alpine_valley`, `coastal_bay`, `desert_dusk`, `rural_countryside`, `modern_skyline`, `moonlit_harbor`) — cool atmospheric perspective on far peaks, crisp snowlines & sunlit ridges, soft FBM clouds, reflective water.
- **Rural & Modern Architecture**: `building_facade` (`rural_cottage`, `mediterranean_villa`, `stone_citadel`, `modern_glass_tower`, `modern_apartment`, `market_shopfront`) — proper stone foundation plinths, timber beams/mullions, shuttered windows, strictly-masked night emissive.
- **Cartoon / Stylized 2D Sprites**: `cartoon_sprite` (`character_hero`, `character_npc`, `tree_stylized`, `house_cartoon`, `vehicle_side`, `vehicle_topdown`, `ui_badge`) — balanced 1:2.2 stylized proportions, clean dark ink outline, 3-step cel shading, grounded shadow.
- **Custom Composed Art**: `custom_canvas` — layered declarative vector + gradient composition for any bespoke 2D scene, icon, portrait, or HUD panel.

---

## 4. Natural Vehicle AI, Turning, Speed Spacing & Interior Cockpit Camera

### 4.1 Player Vehicle Handling & Speed-Coupled Camera
- **Low Center of Mass** (`y = -0.38..-0.45m` in Godot `VehicleBody3D` or low `cogHeight` in custom physics) so cars corner crisply without flipping.
- **Speed-Sensitive Ackermann Steering**: `maxSteer = baseSteer * lerp(1.0, 0.30, smoothstep(speed / topSpeed))` + smooth steering return rate so high-speed highway lane changes feel rock-solid while tight hairpins turn crisply.
- **True Slope Ascent & Descent Physics**:
  - In custom physics (Three.js / JS), ALWAYS project gravity along the vehicle pitch: `slopeForce = -mass * 9.81 * Math.sin(pitch)` so cars lose momentum climbing steep ramps and accelerate naturally downhill unless engine-braking/braking!
  - Align visual chassis `pitch` and `roll` smoothly to the 4-wheel surface normal (`atan2(frontY - rearY, wheelbase)`).
- **Speed-Coupled Chase Camera**: Smoothly expand chase distance (`baseDist + speedRatio * 2.2m`) and FOV (`62° -> 78°`) as speed rises, keeping camera clearance strictly above road height (`y >= roadY + 1.35m`).

### 4.2 Natural AI / Enemy Vehicles (ZERO Crab-Walking or Ghosting!)
- **NEVER overwrite smoothed AI `yaw` with rigid track tangent!** Compute smooth steering heading `targetYaw = tangentYaw + atan2(lateralVel, max(speed, 4.0))`, damp `yaw` smoothly toward `targetYaw`, rotate front visual wheels by `steerAngle`, and lean body `roll` proportional to `speed * yawRate`.
- **Speed-Proportional Safe Following Distance (Headway)**:
  - `safeGap = minGap + speed * headwaySeconds` (e.g. `6.0 + speed * 0.48` meters — ~18m at 90 km/h, ~36m at 220 km/h!).
  - When another vehicle is ahead within `safeGap` in the same lane: either execute a **smooth yaw-angled overtake** into a clear lane OR smoothly **match/brake to their speed** (never teleport sideways or ram blindly!).
- **Curvature Lookahead Braking**: Sample curvature `12m + speed * 0.9s` ahead and smoothly decelerate BEFORE apexes so enemy cars corner like real drivers.
- **Solid Vehicle-to-Vehicle & Barrier Collision**: Resolve 3D OBB/capsule separation + relative-velocity restitution impulse between player and every AI car so vehicles NEVER ghost through each other!

### 4.3 Bug-Free Interior / Cockpit Camera
1. **Near Clip Plane**: Set `camera.near = 0.05..0.08` in cockpit mode so the steering wheel, A-pillars, and dashboard never slice open.
2. **Exact Driver Eye Anchor**: Mount at true interior eye position (`x = ±0.35m` left/right-hand drive, `y = seatEyeY`, `z = driverZ`) transformed by the **vehicle's full 3D orientation (yaw + pitch + damped roll)** — NEVER hardcode a flat horizontal `lookTarget.y`! On hills/bridges, the cockpit look target MUST follow the car's forward pitched vector so the driver always sees the road ahead.
3. **Clear Transparent Windshield**: Make exterior windshield glass `transparent: true, opacity: 0.18..0.28, depthWrite: false` (or hide interior-occluding outer shell roof/headrest meshes in cockpit mode) so the driver NEVER stares into an opaque black/grey polygon wall!
4. **Always verify Cockpit View with a real screenshot + `render_audit`** before delivery!

---

## 5. Zero-Penetration Solid Collision, On-Foot Slopes, Climbing, Jumping & Locomotion Animation
- **100% Solid World & Entity Collision**:
  - Every building, wall, fence, bridge parapet, rock, tree trunk, vehicle, player, and NPC MUST have a solid collider (Godot `StaticBody3D`/`CharacterBody3D`/`RigidBody3D` on matching collision layers; Three.js `collision.js` AABB + Circle + Line-Segment + Ring-Wall solver with **wall-sliding** + `ejectIfTrapped()` anti-trap safety + entity-vs-entity capsule separation!).
- **On-Foot & Vehicle Slope Ascent / Descent**:
  - Godot `CharacterBody3D`: set `floor_max_angle = deg_to_rad(42)`, `floor_snap_length = 0.35`, `floor_stop_on_slope = true`; scale uphill walk speed by `clamp(1.0 - slopeDeg / 75.0, 0.55, 1.0)` and apply downward slide on slopes steeper than `floor_max_angle`.
  - Three.js deterministic terrain (`sampleTerrain(x, z)`): enforce `MAX_STEP_DELTA = 0.68m` vertical cliff/ledge guard so players cannot walk up sheer walls or drop off terraces without stairs/ramps/bridges!
- **Climbing (Ladders & Ledges)**:
  - Cast forward chest + overhead raycasts to detect climbable walls/ladders/ledges.
  - In `CLIMB` state: disable gravity, lock horizontal offset cleanly to surface normal (`0.38m` standoff), map Forward/Up input to vertical ascent (`climb_speed = 3.2 m/s`), trigger smooth **mantle-up** when overhead ray clears the ledge, and allow Jump to kick-off cleanly!
- **Jump Ergonomics**: Coyote time (`0.12s`), Jump buffer (`0.12s`), variable jump cut on early release, asymmetric heavier fall gravity (`1.35×–1.6×` rise gravity).
- **Zero Foot-Sliding Animation**: Drive walk/run/climb animation playback rate proportionally from horizontal/vertical displacement speed (`anim_speed = horiz_speed / ref_stride_speed`) and blend idle/walk/run/jump/fall/climb/land transitions cleanly!

---

## 6. Smart Desktop + Mobile Controls & Anti-Blindness Full Vision Protocol
- **Smart Cross-Device Input**:
  - Desktop: WASD + Arrow keys + Mouse look/click + Gamepad + visible key prompts.
  - Mobile/Tablet: Auto-detect `(pointer: coarse)` / touch screens (`navigator.maxTouchPoints > 0`) AND provide a 1-click toggle on desktop. Use **independent `pointerId` multi-touch capture** so left movement/steering and right camera/pedals work simultaneously!
  - Genre-fit mobile layout: Dual translucent sticks + action arc (TPS/RPG/Adventure); Left steer buttons/slider + Right Gas/Brake/Handbrake/Camera pedals (Vehicles); Left D-pad + Right Jump/Attack/Climb (2D Platformer).
  - **ALWAYS reset all held inputs on `window.blur` and `pointercancel`** — zero stuck keys or runaway cars!
- **Full Vision Verification Gate (Curing "انعدام الرؤية")**:
  - Never ship after checking only 1 menu screenshot! Before delivery you MUST run:
    1. `scene_world_audit` (grounding, bridges, overlaps, colliders, natural colors)
    2. `physics_and_camera_audit` (reflections, AI yaw/headway, cockpit camera, slopes/climbing/collision, mobile+desktop controls)
    3. `godot_scene_audit` + `godot_verify` (Godot) OR `game_playtest` (Web/Three.js)
    4. Capture & run **`visual_eye`** (5-layer local programmatic vision: 6×4 semantic color grid + 44×18 ASCII spatial map + defect detectors + `scene_probe` grounding/light/jitter fusion) alongside `render_audit` on **EVERY critical angle**: Desktop gameplay, Ground/Terrain feet contact close-up, Mobile viewport, Interior/Cockpit view (for vehicles), AI enemy movement close-up, Slope/Bridge traversal, and HUD readability!

---

## 7. Real-World Failure Prevention Laws (Creative Freedom + Zero-Defect Engineering)

> **Design Freedom First**: Preset templates (`game_scaffold`) and ready-made packs (`local_assets`) are **OPTIONAL unless explicitly requested**. You are encouraged to invent fresh art directions, world layouts, and mechanics — while strictly obeying these 7 unbreakable engineering laws!

### 7.1 Zero Ground-Sinking & Zero Clipping Slabs
- **Rigged `SkinnedMesh` Grounding Law**: NEVER ground an animated GLB using static bind-pose `Box3.setFromObject()` BEFORE `AnimationMixer` runs! Bind-pose boxes ignore root/Hips bone animation offsets and routinely sink characters waist/chest-deep into the floor! ALWAYS run `mixer.update(0); skeleton.update();`, compute true post-pose world feet Y (or sample foot/toe bone world Y), offset the visual wrapper so `feetWorldY === 0`, and assert `Math.abs(feetWorldY - groundY) < 0.08` at runtime!
- **Terrain-Conforming Overlays Law**: NEVER place an unsubdivided `PlaneGeometry(w, d, 1, 1)` (fields, plazas, roads) or a single 15m horizontal `BoxGeometry` beam/fence over rolling terrain! Subdivide every road/field/path mesh every `<= 2.0m` and displace every vertex to `terrain.heightAt(wx, wz) + 0.03` (or flatten the terrain zone 100% with `weight = 1.0`).

### 7.2 Zero Inverted Lights, Backwards Beams, or Mirrored Signs
- **Right-Hand-Rule Light Proof**: In Three.js (`+Y` up), `ConeGeometry` apex is at `+Y` and base at `-Y`. After `translate(0, -L/2, 0)`:
  - For **`-Z` forward** vehicles: `rotateX(+Math.PI / 2)` maps `-Y -> -Z` (FORWARD!). Using `rotateX(-Math.PI / 2)` maps `-Y -> +Z` (**BACKWARDS through the windshield!**).
  - For **`+Z` forward** vehicles: `rotateX(-Math.PI / 2)` maps `-Y -> +Z` (FORWARD!).
  - ALWAYS mathematically verify `dot(lightWorldForward, vehicleWorldForward) > 0.85` and pass `light_forward_dot` to `visual_eye(scene_probe=...)`!
- **Handedness Right-Vector Law**: In right-handed Y-up coordinates, `cross(tangent, WORLD_UP)` is **driver-right**; `cross(WORLD_UP, tangent)` is **driver-left** (using it as right mirrors every Arabic/English banner & road sign backwards!).

### 7.3 Zero Vehicle & AI Movement Jitter / Shaking
- **Fixed-Step Render Interpolation**: When stepping physics at `1/120s`, ALWAYS store `(prevX, prevZ, prevYaw)` and render at `lerp(prev, curr, accumulator / fixedDt)` — writing raw uninterpolated physics state directly to `mesh.position` causes visible micro-stutter/shaking!
- **Low-Speed Pacejka Stability**: Keep slip-angle denominator `uSafe >= 2.0 m/s` and blend smoothly to kinematic Ackermann steering below `3.0 m/s` so stopped/slow cars NEVER tremble left-right!
- **Smooth AI Lane-Change Physics**: NEVER flip `offsetBias = lateral > 0 ? -2.6 : +2.6` instantaneously on a single frame and NEVER feed noisy raw `(lateral - prevLat) / dt` into `targetYaw`! Damp `_latVel` smoothly (`1 - exp(-6*dt)`), use overtake hysteresis (`>= 1.2s`), and orient the car nose strictly along `atan2(tangent.x * speed + right.x * _latVel, tangent.z * speed + right.z * _latVel)`.

### 7.4 Curated Art Cohesion & Anti-Primitive-Spam Law
- **One Cohesive Visual Style**: Never mix cartoon mascot GLBs with gritty realistic PBR assets, and never dump 30–40 uncurated pack models into one game. Pick 6–18 stylistically matched models OR craft bespoke cohesive assets via Blender (`blender_code` + `blender_studio_detail`) & `studio_painter`.
- **No Double-Color Multiply Blackout**: NEVER combine dark baked `vertexColors: true` with dark `InstancedMesh.setColorAt(...)` on grass/foliage — linear multiplication (`0.06 * 0.10 = 0.006`) turns 20,000 grass blades into 20,000 pitch-black sticks! Keep vertex gradients neutral (`#888 -> #fff`) when using `setColorAt()`, and taper grass blades organically instead of flat rectangles.
- **No Disjointed Primitives or Bare Cone Forests**: Overlap procedural body parts (`torso`, `pelvis`, `limbs`, `roofs`) by `>= 4cm` (never leave hollow air gaps at the waist, never flip skirt `CylinderGeometry(topR > bottomR)`!), and compose organic multi-cluster tree canopies instead of spamming raw identical dark cones.

### 7.5 Quota, Subagent & Windows Path Hygiene
- **Max 2–3 Focused Subagents**: Never fan out 6–12 parallel subagents (drains API balance / triggers `HTTP 402 Insufficient Balance`). Cap each specialist to `<= 20` tool calls, never run throwaway Chrome scripts inside audio/data subagents (run ONE unified `game_playtest` + `visual_eye` QA pass at the end), and checkpoint with `context_loop`!
- **Windows Path Law**: Always use `fileURLToPath(new URL(..., import.meta.url))` in Node scripts — never `.pathname` directly (prevents corrupt `%20` folders like `Ox%20Alpha`).
