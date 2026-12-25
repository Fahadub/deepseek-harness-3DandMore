/**
 * Universal Multi-Engine & Multi-Genre Game Architecture Guidance.
 * Equips ANY AI model with exact API mastery, genre blueprints, coordinate & physics rules,
 * Blender 4.5 / Godot 4.7 / Three.js / Solarus / Unity / Unreal / Babylon / Phaser / Python patterns.
 * Never defaults to one genre; never claims automated perfection.
 */
import { fileURLToPath } from 'node:url'

export const BUILD_PROTOCOL_TEXT = 'قاعدة العزل والحرية الإبداعية المنضبطة: (1) عند طلب لعبة جديدة أنشئ مجلداً جديداً نظيفاً وابدأ من الصفر واستعن بدليل `game_build_guide` لاختيار معمارية المحرك والنوع — يُمنع نسخ أو استكمال مشاريع قديمة إلا بطلب صريح بالاسم. (2) لديك حرية تصميم كاملة — الأنماط الجاهزة (`game_scaffold`) اختيارية؛ أما الأصول المحلية الجاهزة (`local_assets`) فيُمنع استخدامها على أي طلب إطلاقاً إلا عندما يذكرها المستخدم صراحةً في طلبه أو يفعّل ربط «أصول 3D» من قائمة المزيد (`More`)؛ وعند الربط تجاوز تماماً أي مجسم مخفي أو محذوف واختر 6–18 أصلاً متناسق الأسلوب فقط (يُمنع إغراق المشهد بأشكال بدائية متكررة أو نماذج متضاربة أسلوبياً أو غابات مخاريط سوداء). (3) منع غطس اللاعب وعيوب الأرضية: لا تعتمد على Box3 الابتدائي للشخصيات المسنّنة (SkinnedMesh) بل ثبّت القدمين بعد أول إطار أنيميشن (feetY === groundY)؛ يُمنع وضع PlaneGeometry(w,d,1,1) أو طرق/أسوار صلبة غير مقسّمة فوق تضاريس مائلة (قسّم كل <=2م وطابق كل رأس مع heightAt)؛ ويُمنع ضرب vertexColors داكنة بـ setColorAt على InstancedMesh (يُحوّل العشب لأعواد سوداء!). (4) الضوء والانعكاس والاتجاهات: تحقّق رياضياً من اتجاه مخاريط المصابيح (`dot(lightDir, forward) > 0.85` حتى لا ينعكس النور للخلف!)، استخدم `tangent × UP` لليمين (وليس `UP × tangent` الذي يقلب اللوحات العربية)، واجعل الأسفلت/الأرضيات مطفية (`clearcoat <= 0.15`, `roughness >= 0.80`) وبلا مبانٍ بيضاء متوهجة. (5) منع اهتزاز السيارات: استكمل وضعية العرض بالاستيفاء بين خطوات الفيزياء الثابتة (render interpolation)، اجعل `uSafe >= 2.0` عند السرعات المنخفضة، ولا تقلب `offsetBias` فجائياً (±side) أو تستخدم `(lat-prevLat)/dt` الخام في دوران الأعداء؛ والتزم بتباعد متناسب مع السرعة (`safeGap = base + speed*headway`) وكاميرا داخلية نظيفة (`near<=0.05` وزجاج شفاف وميل 3D). (6) انضباط المهام والرصيد: بحد أقصى 2–3 وكلاء فرعيين متوازين (<=20 خطوة لكل وكيل) دون تشغيل Chrome عشوائي داخل وكلاء الصوت/البيانات، واستخدم `fileURLToPath` دائماً على ويندوز (لمنع مجلدات `%20`)، واحفظ المراحل بـ `context_loop`. (7) الرؤية البرمجية الشاملة قبل التسليم: افحص دائماً بـ `physics_and_camera_audit` و`scene_world_audit` ثم التقط لقطات اللعب والأرضية والداخلية والجوال وافحصها بـ `visual_eye` (مع `scene_probe` للتحقق من عدم الغطس أو الاهتزاز أو انعكاس الضوء) و`game_playtest` أو `godot_verify`. يُمنع تسمية الألعاب باسم «نيون/Neon» ما لم يُطلب صراحة، ولا تلمس مشاريع أخرى.'

export const SUPPORTED_ENGINES = [
  'godot',
  'three',
  'blender',
  'solarus',
  'mixed',
  'unity',
  'unreal',
  'babylon',
  'phaser',
  'python',
] as const

function detectGenreBlueprint(genre: string) {
  const g = genre.trim().toLowerCase()
  if (!g) {
    return {
      detected: 'unspecified',
      note: 'Infer from the user prompt or ask clarifying questions; never default to a shooter.',
    }
  }
  if (/fps|tps|shoot|war|tactical|combat|zombie|gun|تصويب|حرب|زومبي|قتال/.test(g)) {
    return {
      detected: 'action_shooter',
      camera: 'First-person eye height (~1.65m) or SpringArm3D/swept over-shoulder TPS; clamp pitch, test wall occlusion.',
      controller: 'CharacterBody/Capsule with sprint/crouch/stamina, hitscan/projectile raycast + spread, recoil recovery, hitstop & stagger.',
      ai_and_spawning: 'NavMesh pathing + sight/hearing perception + disciplined off-screen/alley spawns with audio/visual telegraph before attack.',
      juice: 'Muzzle flash + directional hit marker + knockback/stagger + shell/dust particles + material footsteps + full tactical HUD.',
    }
  }
  if (/rac|car|driv|drift|vehicle|rally|سباق|سيار|تفحيط|قيادة/.test(g)) {
    return {
      detected: 'racing_vehicle',
      camera: 'Velocity-damped chase cam with speed-based FOV kick (60->78deg), optional hood/cockpit cam, drift look-ahead.',
      controller: 'Wheel-raycast / VehicleBody3D / Ackermann steering, tire grip slip curves, suspension spring-damper, drift handbrake, nitro.',
      ai_and_spawning: 'Spline/waypoint racing line with rubber-banding/overtake avoidance + checkpoint/lap validator (anti-shortcut).',
      juice: 'Tire skid marks + exhaust flame + engine pitch linked to RPM + speedometer/gear/lap/minimap HUD.',
    }
  }
  if (/rpg|zelda|quest|dungeon|adventure|fantasy|آر بي جي|مغامر|مهام|سيف|سولاروس/.test(g)) {
    return {
      detected: 'rpg_adventure',
      camera: 'Genre-fit top-down 2D/isometric or smooth third-person orbit with lock-on target framing and dialogue zoom.',
      controller: 'Responsive movement + dodge/roll i-frames + combo/skill cooldowns + interactable prompt (E) for NPCs/chests/doors.',
      ai_and_spawning: 'Zone encounters, patrol/aggro leash, boss phases with clear attack telegraphs; data-driven quests, inventory & shop JSON/Resource.',
      juice: 'Dialogue box with typewriter + SFX, floating damage numbers, loot drops, save/load slots, world map (M).',
    }
  }
  if (/platform|jump|parkour|metroid|runner|منصات|قفز|باركور|جري/.test(g)) {
    return {
      detected: 'platformer_parkour',
      camera: 'Look-ahead damped camera with vertical deadzone, landing settle, and readable silhouette contrast.',
      controller: 'Snappy ground/air acceleration, coyote time (0.10-0.14s), jump buffering (0.10-0.14s), variable jump height, asymmetric fall gravity (1.5x-2x).',
      ai_and_spawning: 'Predictable patrol hazards, moving platforms carrying rider velocity cleanly, generous checkpoints.',
      juice: 'Squash-and-stretch / dust puffs on jump & land, ledge forgiveness, clear telegraph on hazards.',
    }
  }
  if (/horror|surviv|stealth|escape|رعب|نجاة|تسلل|هروب/.test(g)) {
    return {
      detected: 'survival_horror',
      camera: 'Atmospheric FOV with flashlight cone (25-32deg), dark vignette, subtle breathing sway (optional/toggleable).',
      controller: 'Resource tension (stamina/battery/inventory slots), interactive doors/keys/notes, stealth sound radius.',
      ai_and_spawning: 'Patrol + investigate sound + chase + lose-sight search states; spatial 3D audio cues (HRTF / AudioStreamPlayer3D).',
      juice: 'Flickering lights, dynamic fog/shadow pools, diegetic tension cues, safe rooms / save points.',
    }
  }
  if (/strat|rts|tower|td|build|city|tycoon|sim|farm|استراتيج|بناء|مزرعة|محاكا|مدينة|دفاع/.test(g)) {
    return {
      detected: 'strategy_sim_builder',
      camera: 'RTS/Isometric/Orbital camera with edge/drag pan, clamped zoom, smooth pitch, and grid/terrain raycast picking.',
      controller: 'Selection box/click, ghost placement preview with valid/invalid tint, grid snapping, build/upgrade/sell economy.',
      ai_and_spawning: 'Wave director or agent job scheduler (gather -> haul -> build), flow-field/NavMesh pathing, InstancedMesh/MultiMesh for crowds.',
      juice: 'Clean resource top bar, tooltips, build pop animation, day/night economy cycle, save/load state.',
    }
  }
  if (/puzzle|chess|card|board|match|logic|لغز|ألغاز|شطرنج|ورق|بطاقات/.test(g)) {
    return {
      detected: 'puzzle_tabletop',
      camera: 'Crisp framed board/orthographic or subtle tilt perspective with zero unintended motion and clean hover highlights.',
      controller: 'Exact click/tap/drag hit-testing, undo/redo stack, deterministic rule engine separated completely from visuals.',
      ai_and_spawning: 'Minimax/heuristic AI opponent or verified solvable level progression + hint system.',
      juice: 'Tactile piece snap tween, valid-move indicators, soft click audio, win/loss/next-level flow.',
    }
  }
  if (/fight|brawl|sport|football|soccer|boxing|مصارع|كرة|رياضة|ملاكمة/.test(g)) {
    return {
      detected: 'fighting_sports',
      camera: 'Dynamic framing camera keeping both fighters/ball in view with smooth zoom bounds.',
      controller: 'Startup/active/recovery frame windows, hitbox vs hurtbox separation, input buffer, guard/parry or ball physics spin.',
      ai_and_spawning: 'Difficulty-scaled reactive AI with spacing, feints, and fair reaction delay.',
      juice: 'Hitstop freeze-frames (40-80ms), impact sparks, announcer/crowd SFX, round timer & scoreboard HUD.',
    }
  }
  return {
    detected: 'custom_interactive',
    camera: 'Tailor camera projection, framing, and collision specifically to the described game loop.',
    controller: 'Separate input actions, deterministic fixed-step simulation, and responsive visual feedback.',
    ai_and_spawning: 'Data-driven entities, clean state machines, and readable telegraphs.',
    juice: 'Cohesive lighting/palette, spatial/UI SFX, clear HUD, pause/restart, and verified win/loss loop.',
  }
}

function getEngineNotes(engine: string): string[] {
  switch (engine) {
    case 'godot':
      return [
        'Detect installed Godot 4.x version (4.7.2 portable in tools-suite/godot) and choose Forward+ or gl_compatibility appropriately.',
        'Godot 4.7 API: use TileMapLayer (NOT deprecated TileMap), CharacterBody2D/3D velocity + move_and_slide() in _physics_process, typed GDScript (:=) or C#.',
        'Write valid .tscn format=3 files with real res:// paths, InputMap actions in project.godot, and Arabic RTL UI (layout_direction = 2).',
        'Use AnimationTree (AnimationNodeStateMachine) + Skeleton3D for rigged characters, SpringArm3D for third-person camera occlusion, NavigationAgent3D for AI, MultiMeshInstance3D for dense foliage/props.',
        'For C# Godot projects, ensure .csproj targets Godot.NET.Sdk and matches installed Mono/dotnet SDK; otherwise default to typed GDScript for zero-friction opening.',
        'Run asset_inspect before importing GLBs; fix pivots/normals/collision (-col / -convcol) via asset_pipeline; then run godot_verify (import + >=240 frames) AND inspect the real viewport/controls.',
      ]
    case 'three':
      return [
        'Three.js is a renderer, not a physics engine. Pair with local Rapier3D (libs/physics/rapier3d-compat.mjs) or clean AABB/capsule/BVH collision as the game requires.',
        'Modern Three.js API (r160+): use renderer.outputColorSpace = THREE.SRGBColorSpace (NOT sRGBEncoding), ACESFilmicToneMapping, RoomEnvironment + PMREMGenerator, physical light intensities.',
        'For rigged GLB clones, ALWAYS use SkeletonUtils.clone(gltf.scene) (standard .clone() breaks skinning!). Use InstancedMesh for repeated static props/foliage.',
        'Use local pinned imports via importmap from tools-suite/three; await GLTFLoader/DRACOLoader with visible error & retry UI; dispose geometries/materials/textures on scene transitions.',
        'Use a fixed-step physics accumulator (clamping dt <= 0.05s on tab switch) and update camera aspect + renderer.setSize on resize; cap DPR <= 2 by budget.',
        'Verify with asset_inspect + blender_turntable for 3D models, scene_audit for placement, and game_playtest with explicit hud_checks state assertions across requested devices.',
      ]
    case 'blender':
      return [
        'Blender 4.5 API rules (CRITICAL): EEVEE engine is "BLENDER_EEVEE_NEXT" (NOT "BLENDER_EEVEE"); mesh.calc_normals() and mesh.use_auto_smooth were REMOVED in 4.1+ (use bmesh.ops.recalc_face_normals + edge sharp flags/smooth shading).',
        'Principled BSDF 4.x socket names: "Base Color", "Metallic", "Roughness", "IOR", "Alpha", "Normal", "Subsurface Weight", "Specular IOR Level", "Coat Weight", "Transmission Weight", "Emission Color", "Emission Strength".',
        'Use bpy + bmesh in factory-startup headless sessions with explicit active object/selection and absolute output paths.',
        'A finished but still character, animal or creature gets its skeleton and up to 16 tested clips from auto_animate; it faces +Z, stands on the ground and reports which clips loop. Use blender_rig_animate for doors, chests, wheels and turrets.',
        'For rigged characters/creatures: name bones cleanly (Hips/Spine/Head/LeftArm...), parent with ARMATURE deform, stash every Animation Action into NLA tracks so glTF exports ALL clips cleanly.',
        'Use whole-asset root transforms; preserve skins/weights/morph targets; run asset_inspect + blender_turntable (4-angle 360° contact sheet) and compare visually before delivery.',
      ]
    case 'solarus':
      return [
        'Solarus 2D Action-RPG (Lua): follow tools-suite/godot/SOLARUS-CAPABILITIES.md strictly — quest.dat + data/scripts/main.lua + data/maps/ + data/sprites/ + data/tilesets/.',
        'Keep game states, dialogs (dialogs.dat), enemies, items, and HUD modular in Lua under data/scripts/.',
        'Validate with solarus_verify before launching solarus_run or solarus_edit.',
      ]
    case 'mixed':
      return [
        'Unified 3D Pipeline: Author/fix all 3D models ONCE in Blender 4.5 -> inspect with asset_inspect -> verify 360° with blender_turntable -> normalize via asset_pipeline -> share identical clean .glb files in both Godot 4.7 and Three.js.',
        'Use Three.js for instant web previews, showcases, configurators, or lightweight browser builds; use Godot 4.7 for full desktop/native 3D/2D games.',
        'Keep shared JSON manifests (dimensions, spawn points, stats, dialogue, localization) engine-agnostic so both runtimes stay in sync.',
      ]
    case 'unity':
      return [
        'Unity C# (URP/HDRP): separate Input System (InputActionAsset) from FixedUpdate physics and Update presentation/Animator.',
        'Coordinate system: Left-handed Y-up (1 unit = 1m); export Blender assets as GLB (glTFast) or FBX with Forward=-Z, Up=Y, Apply Unit & Transform cleanly.',
        'Use ScriptableObjects for weapons/items/enemies/levels, Cinemachine for cameras, NavMeshSurface for AI, and object pooling for projectiles/VFX.',
      ]
    case 'unreal':
      return [
        'Unreal Engine 5 (C++ / Blueprints): 1 Unreal Unit = 1 cm (Z-up, left-handed); scale Blender meter assets x100 or set unit scale 0.01 on FBX/glTF export.',
        'Use Enhanced Input System, CharacterMovementComponent / Chaos Vehicles, Gameplay Ability System (GAS) or modular ActorComponents, Behavior Trees + EQS for AI.',
        'Optimize with Nanite (static opaque), Lumen lighting budgets, Niagara VFX, and clean UPROPERTY/UFUNCTION reflection.',
      ]
    case 'babylon':
      return [
        'Babylon.js (JS/TS): Right/Left-handed configurable (set scene.useRightHandedSystem = true for direct glTF parity); pair with Havok Physics plugin for rigid bodies.',
        'Use PBRMetallicRoughnessMaterial, ThinInstances for repeated geometry, AssetContainer for clean level loading/disposal, and DefaultRenderingPipeline for bloom/FXAA/ACES.',
      ]
    case 'phaser':
      return [
        'Phaser 3 / HTML5 Canvas 2D (JS/TS): split BootScene, PreloadScene, GameScene, and UIScene (parallel HUD scene); use Arcade Physics or Matter.js.',
        'Use Tiled JSON tilemaps, texture atlases, object pools (Phaser.GameObjects.Group), fixed-step timers, and responsive Scale.FIT / RESIZE with touch controls.',
      ]
    case 'python':
      return [
        'Python Game Engines (Pygame-CE / Ursina / Panda3D): enforce fixed timestep dt clamping, decouple entity simulation from rendering, and load GLB/OBJ/PNG via relative asset paths.',
        'In Ursina/Panda3D use clean Entity hierarchies, raycast/box colliders, FirstPersonController or custom smoothed Camera rigs, and verified keyboard/mouse/window resize handling.',
      ]
    default:
      return ['Select the requested engine cleanly and verify build, runtime, input, and visual output.']
  }
}

export function buildGameGuide(engine: string, dimension: string, platforms: string[], genre = '') {
  if (!(SUPPORTED_ENGINES as readonly string[]).includes(engine)) {
    throw new Error('engine must be one of: ' + SUPPORTED_ENGINES.join(', '))
  }
  if (!['2d', '3d'].includes(dimension)) throw new Error('dimension must be 2d or 3d')
  if (!Array.isArray(platforms) || platforms.length === 0 || platforms.some(p => !['desktop', 'mobile', 'tablet', 'web'].includes(p))) {
    throw new Error('Choose target platforms: desktop, mobile, tablet, web')
  }
  const touch = platforms.some(p => p === 'mobile' || p === 'tablet')
  const capabilitiesMap: Record<string, string | null> = {
    godot: fileURLToPath(new URL('../../godot/GODOT-CAPABILITIES.md', import.meta.url)),
    three: fileURLToPath(new URL('../../three/CAPABILITIES.md', import.meta.url)),
    blender: fileURLToPath(new URL('../../blender/BLENDER-CAPABILITIES.md', import.meta.url)),
    solarus: fileURLToPath(new URL('../../godot/SOLARUS-CAPABILITIES.md', import.meta.url)),
    mixed: fileURLToPath(new URL('../../godot/GODOT-CAPABILITIES.md', import.meta.url)),
  }
  const resources: Record<string, string | null> = {
    engineering: fileURLToPath(new URL('../guides/game-engineering.md', import.meta.url)),
    universal_architecture: fileURLToPath(new URL('../guides/universal-game-architecture.md', import.meta.url)),
    nature_physics_color_camera: fileURLToPath(new URL('../guides/nature-physics-color-camera.md', import.meta.url)),
    harv_craft_and_physics: fileURLToPath(new URL('../guides/harv-craft-and-physics-mastery.md', import.meta.url)),
    blender_capabilities: fileURLToPath(new URL('../../blender/BLENDER-CAPABILITIES.md', import.meta.url)),
    capabilities: capabilitiesMap[engine] ?? null,
  }
  if (engine === 'mixed') {
    resources.three_capabilities = fileURLToPath(new URL('../../three/CAPABILITIES.md', import.meta.url))
  }

  return {
    engine,
    dimension,
    platforms: [...new Set(platforms)],
    genre: genre || 'Not specified — infer from the request or ask; do not default to a shooter',
    genre_blueprint: detectGenreBlueprint(genre),
    status: 'planning guidance, not implementation or certification',
    resources,
    preserve: [
      'CLEAN-SLATE ISOLATION: On any new game/project request, ALWAYS build fresh from scratch in a new folder — NEVER inspect, copy, reuse, or continue code/files from sibling or Desktop prior projects (even with similar topics/names) unless the user explicitly names that existing folder and asks to edit it.',
      'Do not change other projects or delete assets to hide performance problems.',
      'Respect client feature removals, art direction, reference approval and local-first assets.',
      'Choose camera, controls, movement model and units for this game; human-scale characters are not universal.',
    ],
    architecture: [
      'Separate input intent, fixed-step physics, animation state, camera presentation, audio, save/load, and UI.',
      'Define input actions, collision layers/masks, coordinate axes, units, art palette, and acceptance tests before coding.',
      'Build a minimal playable vertical slice with real world/content first; expand scale only after validation.',
      'Inspect every imported or generated 3D model with asset_inspect before placement; verify multi-angle visuals via blender_turntable.',
    ],
    physics: [
      'Fixed physics step with bounded catch-up; clamp huge elapsed time after tab resume.',
      'Normalize diagonal movement; apply velocity in units/second. Do not multiply displacement by delta twice.',
      'One motion authority per body: physics velocity OR root motion, never competing position writes.',
      'Test floor contact, slopes, steps, corners, spawn clearance, high-speed tunneling and camera obstruction.',
      'Concave triangle collision (-col) is for static level geometry; moving bodies need primitive or convex (-convcol) shapes.',
    ],
    animation_camera: [
      'Preserve skeleton hierarchy, rest pose, weights, actions, morph targets and animation names on export.',
      'Choose acceleration, braking, turn rate and animation blending for the requested character/vehicle/style.',
      'Drive locomotion blend from measured velocity; prevent foot sliding by matching clip speed and controller speed.',
      'Apply yaw/pitch limits only to camera models that need them; avoid roll, bob and shake unless requested.',
      'Use frame-rate independent smoothing: weight = 1 - exp(-response * dt); test occlusion and FOV/aspect changes.',
    ],
    input: touch
      ? [
          'Use action-based keyboard/gamepad and touch adapters, not separate game logic.',
          'Track independent pointer/touch IDs for move and look. Handle pointercancel, focus loss, pause and touch release.',
          'Test multi-touch, dead zones, safe areas, orientation changes and large usable controls; pointer lock is desktop-only.',
          'Provide sensitivity and inverted-look options when relevant; do not assume a virtual joystick suits every genre.',
        ]
      : [
          'Use remappable actions and focus/pause release. Verify keyboard and optional gamepad bindings.',
          'Choose cursor, drag, pointer lock or direct touch according to the game, not a fixed template.',
        ],
    engine_notes: getEngineNotes(engine),
    acceptance: [
      'Log engine/library versions, selected scope and controls.',
      'Verify travel distance and stopping at multiple render rates; compare against expected units/second.',
      'Assert gameplay state changes from real input (movement, turn, interaction or another genre-appropriate action), not screenshot bytes.',
      'Verify camera-visible content, collision, reset/respawn and at least one failure path.',
      'Record physical-device performance separately from software-rendered browser emulation.',
    ],
    device_matrix: platforms.map(platform => ({
      platform,
      required:
        platform === 'web'
          ? 'Browser export, HTTP serving, WebGL/renderer support, audio unlock, focus recovery, CORS and asset failure handling'
          : platform === 'desktop'
            ? 'Keyboard/mouse, optional gamepad, resize, pause/resume and intended graphics budget'
            : 'Touch/multi-touch, orientation, safe area, UI scale, memory budget and a real representative device',
      verified: false,
    })),
    gates:
      engine === 'godot'
        ? ['asset_inspect', 'godot_verify', 'real viewport/input test', 'export + device test for each requested target']
        : engine === 'three' || engine === 'babylon' || engine === 'phaser'
          ? ['asset_inspect (for 3D)', 'game_playtest with explicit hud_checks/state expressions and device profile', 'real device performance + touch test']
          : engine === 'blender'
            ? ['blender_code', 'auto_animate (still characters and creatures)', 'asset_inspect', 'blender_turntable (4-angle visual QA)', 'asset_pipeline or rig-aware export', 'target-engine re-import check']
            : engine === 'solarus'
              ? ['solarus_verify', 'solarus_run interactive test']
              : ['asset_inspect', 'engine runtime verification', 'input/physics/visual acceptance check'],
    limitations: [
      'No tool can certify arbitrary commands or human-quality art/animation at 100%.',
      'Native mobile exports require the relevant SDKs, signing and installed templates; browser emulation is not hardware testing.',
    ],
  }
}
