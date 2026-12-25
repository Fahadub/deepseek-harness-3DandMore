# المرجع الشامل لهندسة وبناء جميع أنواع الألعاب والمحركات — Universal Game Architecture Guide (#1 Harness)

> هذا الدليل الموحّد يمنح **أي نموذج ذكاء اصطناعي** داخل الهارنس إتقاناً عملياً كاملاً لبناء ألعاب احترافية بجميع المحركات ولغات البرمجة (Godot 4.7 GDScript/C# · Three.js JS/TS/GLSL · Blender 4.5 Python/bpy · Solarus Lua · Unity C# · Unreal C++ · Babylon.js · Phaser 3 · Python Pygame/Ursina/Panda3D) ولكل أنواع الألعاب.

---

## 1) البنية المعمارية الموحدة لأي لعبة احترافية (Engine-Agnostic Architecture)

كل لعبة عالمية — بغض النظر عن المحرك أو اللغة — تُبنى بفصل واضح إلى 7 طبقات نظيفة (لا تخلط المنطق بالعرض والإدخال في ملف واحد متضخم):

1. **`Core / State Machine`**: دورة اللعبة (`BOOT → MENU → PLAYING → PAUSED → VICTORY / GAMEOVER`)، الساعة الزمنية الثابتة، إدارة الأحداث (`EventBus` / `Signals`).
2. **`Input Adapter`**: تحويل أوامر لوحة المفاتيح + الفأرة + اللمس + يد التحكم إلى أفعال موحدة (`move_vec`, `look_delta`, `jump`, `primary`, `secondary`, `interact`, `pause`, `map`).
3. **`Simulation / Physics`**: خطوة فيزيائية ثابتة (`fixed_dt = 1/60`) مع حد أقصى لتراكم الوقت (`max_frame_dt = 0.05s`) لمنع القفزات بعد تعليق المتصفح أو إيقاف الإطار.
4. **`Entity / World Systems`**: متحكم اللاعب، الذكاء الاصطناعي للأعداء، المركبات، التفاعل مع البيئة، نظام الضرر والمخزون والمهام.
5. **`Animation & Rigging`**: حالة واحدة تتحكم بالحركة (Velocity أو Root Motion — ليس كلاهما)، مزج انتقالات ناعم (`crossfade / blend 0.12–0.25s`)، مطابقة سرعة دورة المشي مع السرعة الحقيقية لمنع انزلاق القدم.
6. **`Rendering, Camera, VFX & Audio`**: إضاءة متوازنة (Key + Fill/Sky + Rim)، كاميرا بدون اختراق جدران، مؤثرات بصرية وصوت مكاني متجاوب.
7. **`HUD, Menus, i18n & Persistence`**: واجهة نظيفة متجاوبة لجميع الشاشات (مع دعم RTL للعربية)، حفظ/استئناف، قائمة إعدادات، ومعايير قبول قابلة للقياس.

---

## 2) خريطة إتقان المحركات واللغات (Multi-Engine Mastery Matrix)

### A. Godot 4.7 (GDScript 2.0 & C#/.NET) — *متوفر محلياً مع `godot_verify`*
- **الإحداثيات**: Right-handed Y-up (`-Z` أمامي، `+Y` علوي، `1 unit = 1 meter`).
- **الأدوات الإلزامية**: `game_build_guide(engine="godot")` → بناء مشروع نظيف بـ `config_version=5` → `godot_verify` (يختبر الاستيراد والتشغيل ويرفض أي `SCRIPT ERROR` أو `ERROR`).
- **قواعد GDScript الاحترافية**:
  - استخدم الأنواع الصريحة (`var speed: float = 8.0`, `func take_damage(amount: int) -> void:`) لتسريع الأداء وكشف الأخطاء مبكراً.
  - استخدم `CharacterBody3D`/`2D` داخل `_physics_process(delta)` مع `move_and_slide()`، و`SpringArm3D` لمنع اختراق الكاميرا للجدران.
  - استخدم `AnimationTree` (`AnimationNodeStateMachine` + `BlendSpace1D/2D`) لدمج Idle/Walk/Run/Jump/Attack بسلاسة.
  - استخدم `NavigationRegion3D` + `NavigationAgent3D` لذكاء الأعداء، و`MultiMeshInstance3D` للغابات والعشب والحشود.
  - الشيدرز: `GDShader` (`shader_type spatial;` للماء المتحرك والعشب والذوبان وخطوط التحديد).
  - C# (.NET): عند طلب C#، التزم بـ `PascalCase` لأسماء الدوال (`_PhysicsProcess(double delta)`), `[Export]`, `[Signal] delegate void ...EventHandler()`.

### B. Three.js / WebGL / WebGPU (JS / TS / GLSL) — *متوفر محلياً مع `game_playtest`*
- **الإحداثيات**: Right-handed Y-up (`1 unit = 1 meter`).
- **إعدادات العرض القياسية (r160+)**:
  - `renderer.outputColorSpace = THREE.SRGBColorSpace`
  - `renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05`
  - `renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5))`
  - `renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap`
- **قاعدة النسخ الحرجة للشخصيات المجهزة (Rigged GLB)**:
  - استنساخ شخصية بعظام بـ `gltf.scene.clone()` يكسر الـ `SkinnedMesh`! استخدم دائماً `SkeletonUtils.clone(gltf.scene)` من `three/addons/utils/SkeletonUtils.js`.
- **الفيزياء والتنقل**: استخدم Rapier المدمج (`rapier3d-compat.mjs`) للأجسام الصلبة والتصادم الدقيق، و`three-pathfinding` لـ NavMesh، و`InstancedMesh` لكل جسم متكرر.
- **التحقق**: شغّل `game_playtest` مع `hud_checks` حقيقية تثبت تحوّل حالة اللعب، واختبار `chaos` للفشل الجميل.

### C. Blender 4.5 (Python `bpy` / `bmesh`) — *متوفر محلياً مع `blender_code`, `asset_inspect`, `blender_turntable`, `asset_pipeline`*
- اقرأ `tools-suite/blender/BLENDER-CAPABILITIES.md` كاملاً.
- التزم بسلسلة الجودة: `blender_code` → `asset_inspect` (تحقق رقمي) → `blender_turntable` (تحقق بصري 4 زوايا) → `asset_pipeline` (تنظيف + أصل أرضي + تصادم).

### D. Solarus (Lua 2D Action-RPG) — *متوفر محلياً في `tools-suite/solarus/`*
- بنية `data/`: `quest.dat`, `project_db.dat`, `scripts/game_manager.lua`, `maps/*.dat` + `maps/*.lua`, `sprites/`, `enemies/`, `items/`.
- استخدم `sol.timer.start`, `map:on_started()`, `hero:freeze()` / `unfreeze()`, وحوارات `dialogs.dat` بترميز UTF-8.

### E. Unity (C#), Unreal Engine 5 (C++ / Blueprints), Babylon.js, Phaser 3, Python (Pygame / Ursina / Panda3D)
عندما يطلب العميل أي محرك خارجي من هذه المحركات، التزم بأفضل ممارساته الأصيلة (ولا تخلط اصطلاحات محرك بآخر):
- **Unity (C#)**: Left-handed Y-up؛ `FixedUpdate` للفيزياء (`Rigidbody.linearVelocity` في Unity 6 / `velocity` في 2022)، `Update` للإدخال والكاميرا، `InputSystem`، `ScriptableObject` للبيانات، Object Pooling، `CharacterController` أو `NavMeshAgent`، تجنب تخصيصات GC داخل `Update`.
- **Unreal Engine 5 (C++)**: Left-handed Z-up (`1 unit = 1 cm`؛ ارتفاع الشخصية ~180cm)؛ `UPROPERTY`/`UFUNCTION`، Enhanced Input (`UInputAction`, `UInputMappingContext`), `ACharacter` + `UCharacterMovementComponent`, Gameplay Ability System أو DataAssets، `USpringArmComponent` + `UCameraComponent`.
- **Babylon.js (TS/JS)**: Left-handed Y-up افتراضياً (`scene.useRightHandedSystem = true` لمطابقة glTF مباشرة)، `HavokPhysics`، `ThinInstances`، `PBRMaterial`، `DefaultRenderingPipeline`.
- **Phaser 3 (2D Web JS/TS)**: دورة مشاهد `BootScene → PreloadScene → MenuScene → GameScene → HUDScene`، فيزياء `Arcade` للسرعة أو `Matter` للأجسام المركبة، `Tilemap` + `ObjectPool` + `Fixed Timestep`.
- **Python (Pygame-CE / Ursina / Panda3D)**:
  - *Pygame-CE*: حلقة `dt = clock.tick(60) / 1000.0`، فصل `Entity`/`Level`/`Camera`/`UI`، استخدام `pygame.math.Vector2` و`pygame.sprite.Group` و`FRect` لدقة الفاصلة العائمة.
  - *Ursina / Panda3D*: كاميرا + إضاءة اتجاهية + تصادم `box`/`mesh`، و`time.dt` في كل `update()`.

---

## 3) أتقن «إحساس اللعب» (Game Feel & Juice) حسب النوع

الفرق بين نموذج أولي جامد ولعبة عالمية هو التفاصيل الميكانيكية الدقيقة:

| النوع (Genre) | القواعد الذهبية للإحساس الاحترافي |
|---|---|
| **Platformer / Parkour** | **Coyote Time** (0.10–0.14ث بعد مغادرة الحافة) · **Jump Buffer** (0.10–0.14ث قبل الهبوط) · **Variable Jump Height** (تقليص السرعة الصاعدة عند إفلات زر القفز) · جاذبية هبوط أقوى بـ 1.3–1.6× من الصعود · Squash/Stretch أو غبار هبوط. |
| **Action / Shooter (FPS/TPS)** | تسارع/فرملة سريعة الاستجابة · كاميرا كتف بـ SpringArm بدون اختراق · **Hitstop** قصير (30–60ms للضربات القوية) · **Hit Confirm** (وميض + ارتداد Stagger + صوت + جسيمات + رقم ضرر) · ارتداد سلاح ناعم قابل للتحكم (Recoil Recovery). |
| **Racing / Vehicle** | مركز ثقل منخفض يمنع الانقلاب غير الواقعي · توجيه يقل زاويته مع ارتفاع السرعة (Speed-sensitive Steering) · عزم انزلاق خلفي مضبوط (Drift grip curve) · كاميرا تتأخر بنعومة + توسّع طفيف لـ FOV مع السرعة · صوت محرك يتغير تردده (Pitch) مع RPM. |
| **RPG / Adventure (2D & 3D)** | فصل البيانات عن الكود (JSON/Resource للأسلحة والمهام والحوارات والأعداء) · قتال بإشارات واضحة (Telegraph قبل ضربة العدو + نافذة تفادي/صد) · خريطة (زر M) + سجل مهام + حفظ آمن للحالة. |
| **Survival / Horror** | إضاءة موجهة بحساب (كشاف + ظلال ناعمة + ضباب مسافة) · صوت مكاني ينذر قبل الرؤية · ندرة موارد متوازنة · ظهور أعداء منطقي من مناطق مظلمة مع إنذار مسبق. |
| **Strategy / RTS / Builder** | شبكة بناء دقيقة (Grid Snapping + معاينة شفافة أخضر/أحمر للتثبيت) · تحديد فردي ومربع سحب (Box Select) · كاميرا علوية/إيزومترية بحدود خريطة وتكبير ناعم · حلقة اقتصادية واضحة ومقروءة فوراً في الـ HUD. |
| **Puzzle / Board / Tabletop** | قواعد حتمية 100% (Deterministic) · تراجع فوري (Undo Stack) + إعادة سريعة بدون تحميل · تغذية راجعة بصرية وصوتية فورية لكل خطوة صحيحة أو مرفوضة · تدرّج صعوبة مصمّم لا عشوائي. |
| **Fighting / Sports** | إطارات واضحة للهجوم (Startup → Active → Recovery) · صندوق ضرب وصندوق أذى مستقلان (Hitbox / Hurtbox) · إدخال مخزّن للحركات (Input Buffer) · كاميرا ديناميكية تحفظ كلا المتنافسين داخل الإطار. |

---

## 4) رياضيات أساسية تمنع أشهر 8 أخطاء في ألعاب الـ 3D

1. **تطبيع الحركة القطرية**: إذا كان `move.length() > 1.0` فطبّعه (`move.normalized()`) حتى لا يمشي اللاعب أسرع بـ 41% قطرياً.
2. **التنعيم المستقل عن معدل الإطارات (Frame-Rate Independent Damping)**:
   - خطأ شائع: `pos = lerp(pos, target, 0.1)` (يتغير حسب 30/60/144 FPS!).
   - الصحيح دائماً: `t = 1.0 - exp(-speed * delta); pos = lerp(pos, target, t)`.
3. **الدوران الأقصر للزاوية (Shortest Angle Lerp)**: استخدم `lerp_angle` أو `Quaternion.slerp` — لا تطرح زوايا أويلر مباشرة فتدور الشخصية 350° فجأة عند عبور `±π`.
4. **ثبات الفيزياء بعد إيقاف التبويب**: قيّد `delta = min(raw_delta, 0.05)` دائماً.
5. **محاذاة الأرضية (Zero Floating)**: قِس أدنى نقطة للمجسم (`bounds.min.y`) وثبّته على ارتفاع التضاريس `ground_at(x, z)` مع هامش خطأ `<= 0.02م`.
6. **توجيه الشخصية والمجسمات**: تحقّق من محور المقدمة الفعلي بعد التصدير؛ دوّر الشخصية نحو متجه سرعتها الأفقية (`atan2(vx, vz)` أو `look_at` على المستوى الأفقي فقط).
7. **تفادي النفق (Anti-Tunneling)**: للمقذوفات السريعة، استخدم `RayCast` من الموضع السابق إلى الموضع الجديد (`prev_pos → next_pos`) بدلاً من فحص التصادم النقطي فقط.
8. **عدم تسريب الذاكرة (Resource Disposal)**: عند إعادة المرحلة أو حذف عدو في Three.js حرّر `geometry.dispose()` و`material.dispose()` (إلا المشتركة)، وفي Godot استخدم `queue_free()` وتجنب الإشارات المعلقة.

---

## 5) الإضاءة، البصريات، والصوت الاحترافي (Visual & Audio Polish)

- **قاعدة الإضاءة الثلاثية للمشاهد 3D**:
  1. **Key Light** (شمس/قمر `DirectionalLight` بزاوية 35–55° وظلال ناعمة)،
  2. **Sky / Hemisphere Fill** (لون سماء بارد من الأعلى + ارتداد أرضي دافئ من الأسفل لمنع الظلال السوداء الميتة)،
  3. **Atmosphere & Depth** (ضباب مسافة خفيف + Tone Mapping مثل `ACESFilmic` + انعكاسات بيئية PMREM/Sky).
- **ممنوع الألوان المصطنعة المفرطة التشبّع أو تسمية «نيون» افتراضياً**: التزم بفيزياء ألوان الطبيعة (انظر `src/guides/nature-physics-color-camera.md` وأداة `world_realism_architect`) — حافظ على تشبّع طبيعي للأرضيات والمباني (`0.15–0.48`)، وتجنّب تسمية أي لعبة بـ «نيون/Neon» إلا بطلب صريح من العميل.
- **الصوت**: كل فعل رئيسي (خطوة، قفز، هبوط، ضربة، إصابة، فتح باب، التقاط، فوز/خسارة) يحتاج صوتاً مناسباً مع تنويع بسيط في النغمة (`pitch = random(0.92, 1.08)`) لمنع التكرار الممل.

---

## 6) قائمة تسليم صارمة (Zero-Defect Shipping Gate)

قبل إعلان اكتمال أي لعبة أو مجسم:
- [ ] **المقياس والمحاذاة**: كل أصل تم فحصه بـ `asset_inspect` (أو قياس Bounds)؛ لا شيء يطفو ولا يخترق الأرض.
- [ ] **المرئية 360°**: كل مجسم مخصص تم فحصه بـ `blender_turntable`؛ والمشهد تم التأكد من كاميرته وإضاءته.
- [ ] **التحقق البرمجي**: `godot_verify` مرّ بـ `ok: true` وصفر أخطاء (أو `game_playtest` مرّ بـ `hud_checks` وصفر `consoleErrors`).
- [ ] **عزل المشاريع**: لم تُمسّ أو تُقرأ أي مشاريع سابقة منجزة بدون طلب صريح.
- [ ] **سجل شفاف**: وثّق ما تم اختباره فعلياً، وإصدار المحرك، وما لم يُختبر (مثل تصدير هاتف حقيقي).

---

## 7) خط الإنتاج المتكامل 10x داخل الهارنس (12-Tool AAA Studio Workflow)

لأي لعبة أو أصل 3D جديد، استخدم هذه السلسلة الذهبية لتحقيق جودة استوديو بـ 10× سرعة وموثوقية:
1. **التخطيط**: `game_build_guide` (مخطط هندسي مخصص للمحرك والنوع والمنصات).
2. **البذرة المعمارية الجاهزة**: `game_scaffold` (يولّد مشروعاً نظيفاً قابلاً للتشغيل فوراً لـ `godot-3d-tps` / `godot-3d-vehicle` / `godot-2d-rpg` / `godot-2d-platformer` / `three-3d` / `phaser-2d` / `unity-csharp` / `unreal-cpp` / `python-pygame`).
3. **إنتاج وتجهيز الأصول 3D**:
   - `local_assets` أولاً ← ثم `blender_code` (مع مكتبة `dsh` المدمجة لبناء هياكل `loft_sections`/`lathe_profile`/`bevel_hard_edges`/`symmetric_part`) ← `mesh_topology_audit` (تدقيق Quads/N-gons والتناظر بالمليمتر و10 شرائح قياس) ← `mesh_retopo_sculpt` (`poly_budget`/`quad_remesh`/`hard_surface_polish`/`enforce_symmetry`/`clean_topology`) ← `blender_pbr_bake` لخامات PBR المضمنة ← `auto_animate` لكل شخصية أو كائن ساكن (هيكل ملائم للجسم وحتى 16 حركة مفحوصة) أو `blender_rig_animate` للأبواب والآلات ← `blender_lod_pack` ← `asset_inspect` + `blender_turntable(mode="ortho_6"|"wireframe"|"diagnostic")` + `render_audit(mode="shape_match")` + `asset_pipeline`.
4. **الصوت الفوري بلا إنترنت**: `sfx_generate` (توليد ملفات WAV 44.1kHz فورية للخطى والطلقات والسيوف والانفجارات والأبواب والعملات والرياح والمحركات والواجهة).
5. **بوابات الجودة الصارمة**:
   - Godot: `godot_scene_audit` (تدقيق ساكن فوري لكل `res://` و`InputMap` وAPI 4.7) ← ثم `godot_verify` (استيراد وتشغيل حقيقي).
   - Web / Three.js: `scene_audit` ← ثم `game_playtest` بـ `hud_checks` حقيقية على `window.__GAME_STATE__`.

