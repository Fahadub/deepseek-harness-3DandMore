# Game engineering: implement, measure, verify

This supplements existing engine capability policies. It is not a fixed genre template, an automatic game generator, or a promise of human-level execution of every request.

## 1. Scope and architecture

- Identify the requested game loop, art direction, dimensions, camera model, movement model, input devices, target platforms and acceptance criteria. Ask only when a missing decision changes architecture.
- A puzzle, vehicle simulation, platformer, strategy game, RPG and first-person game do not share one controller or camera. No default hero, gun, enemy type, world size or visual style.
- Never alter other projects. Preserve original assets, client exclusions and removed features. Local assets first; follow image/reference approval and generation budgets.
- Use a minimal playable slice with real content and observable state before increasing map size or adding effects. A file existing on disk is not evidence it is loaded or visible.
- Split input intent, physics, animation, camera, UI, persistence and loading. Keep input action names centralized.

## 2. Coordinates, physics and asset integrity

- Record units and axes. Blender is Z-up; glTF/Godot/Three typically use Y-up. Import/export conversion already handles these axes: do not blindly rotate the asset twice.
- A multi-part asset needs a stable common root. Scale translations as well as mesh dimensions. Validate whole-asset world bounds after export and re-import, not only Blender object.scale.
- Use fixed physics ticks. Bound accumulated time after pause/tab restoration. Move by velocity in units/second; avoid duplicate delta multiplication and competing physics/transform updates.
- Test diagonal normalization, floor contact, step/slope behavior, spawn clearance, wall sliding, high-speed tunneling, dynamic collision and respawn.
- Godot CharacterBody movement belongs in _physics_process: update velocity then move_and_slide. RigidBody movement follows its physics API, not forced world-position updates. In Three.js, choose a physics/collision layer appropriate to the game; the renderer itself does not provide one.
- Concave triangle colliders are for static geometry. Moving physics bodies need supported convex/primitive shapes. The asset pipeline collision operation must run last. -col and -convcol are import conventions, not proof that layers/masks or gameplay collision are correct.
- Preserve armatures, weights, hierarchy, action names, morph targets and animations. Generic destructive operations on rigged assets are refused; use a deliberate rig-aware Blender workflow and re-import test.

## 3. Movement, animation and camera quality

- Natural motion requires tuning appropriate to the subject: acceleration, braking, turning radius/rate, stance changes, landing response, clip transitions and foot contact. Do not inject human gait into vehicles or abstract games.
- Select exactly one motion authority: controller velocity OR authored root motion. Drive blend parameters from measured velocity and contact state. Match animation cycle speed to travel to avoid foot sliding.
- Use frame-rate-independent interpolation: weight = 1 - exp(-response * delta). Test travel/turn results at multiple render rates while physics settings remain fixed.
- Match camera projection and behavior to the genre. For orbit/third-person cameras, test occlusion, near plane, pitch limits and fast turns; consider SpringArm3D or a swept shape. For 2D/strategy cameras, test bounds, zoom limits and drag behavior.
- Camera shake, bob, motion blur and pointer lock are optional, not universal. Respect comfort and client requests. Update aspect/projection on resize and orientation change.

## 4. Desktop, mobile, tablet, web

- Input adapters produce the same game actions. Track independent touch IDs for simultaneous move/look or multi-touch gestures. Handle pointercancel, key-up, focus loss, pause, touch release and orientation changes.
- Test dead zones, sensitivity, control reachability and safe-area insets. Choose tap/drag/direct manipulation or virtual sticks according to the game; do not assume every touch game needs sticks.
- Pointer lock and keyboard-only menus are not mobile control solutions. Audio and pointer lock require valid user activation in browsers.
- Establish explicit memory, geometry, texture, draw-call, resolution and frame-time budgets by device. Use measured optimizations, LOD/culling/instancing where suitable, and owned-resource disposal. Do not delete client assets to make a benchmark pass.
- Native Android/iOS exports require installed SDKs/templates and platform-specific signing. Browser emulation cannot certify hardware thermals, memory limits, touch feel, store packaging or native exports.
- Web delivery must test renderer/WebGL support, resize, CORS/headers, asset paths, decoders, loading failures, offline/slow behavior and pause/resume.

## 5. Evidence gates

1. game_build_guide: return a plan for the actual engine/dimensions/platforms/genre (supports godot, three, blender, solarus, mixed, unity, unreal, babylon, phaser, python); all device rows start unverified. Consult `src/guides/universal-game-architecture.md` and `blender/BLENDER-CAPABILITIES.md` alongside engine capability books.
2. Blender: execute `blender_code` (Blender 4.5 API), then inspect the output numerically with `asset_inspect` (bounds, floor offset, triangles, rig/actions, materials, UVs, collision proxies) and visually across 4 angles with `blender_turntable` before running `asset_pipeline`. Keep source files unchanged. Pipeline outputs are new .glb files inside the active workspace.
3. Godot: godot_verify imports and runs the actual main scene with a frame upper bound. It rejects ERROR/SCRIPT ERROR logs even when exit status is zero. It can update .godot imports and executes project scripts; use only the intended project.
4. Godot headless success does not prove visible terrain, an active camera, correct animation, collision or input. Inspect the real viewport and exercise representative controls and failure paths before declaring delivery.
5. Web: game_playtest uses trusted keyboard/mouse/touch events and desktop/mobile/tablet profiles. Supply hud_checks expressions for real gameplay state transitions (they need not be visible HUD text). A screenshot changing, a timer ticking, or a score alone is not proof of correct movement.
6. If chaos is requested, provide failure_expr that checks usable offline behavior or clear recoverable feedback after reload under the fault. ready_expr can provide application-specific readiness; do not hide loaders to manufacture a pass.
7. The reported browser requestAnimationFrame cadence is not engine-render FPS or a real-device performance prediction. Measure real devices separately.
8. Record what ran, engine/library versions, state assertions, failure cases and untested platforms. Never claim universal 100% correctness.

## Tool compatibility changes

- asset_pipeline supports `apply_transforms`, `origin_to_floor`, `center_xy`, `rotate`, `normalize_size`, `decimate`, `recalc_normals`, `shade_smooth`, `merge_by_distance`, `pack_textures`, and `collision` (must be last). It rejects unknown ops, invalid numeric ranges, source overwrite, out-of-workspace outputs, and rigged/animated destructive ops (`decimate`, `merge_by_distance`).
- `asset_inspect` and `blender_turntable` execute `src/lib/asset-inspect.py` and `src/lib/blender-turntable.py` inside Blender 4.5 headless without modifying source assets.
- game_playtest now requires passing explicit behavior checks; old calls without hud_checks do not certify delivery. movementRatio is retained for compatibility but means sampled visual change only, and does not earn movement points.
- Include `src/lib/asset-pipeline.py`, `src/lib/asset-inspect.py`, and `src/lib/blender-turntable.py` when distributing the tools suite.
