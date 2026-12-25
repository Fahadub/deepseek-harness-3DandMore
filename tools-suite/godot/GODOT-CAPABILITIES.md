# كتاب قدرات Godot 4.7 — للمbuild ألعاب كاملة بالمحرك المحلي

> المحرر الرسمي محمّل جاهز: `tools-suite/godot/Godot.exe` (نسخة محمولة 4.7.2-stable).
> العميل يملك المحرر ويفتح المشروع بنفسه للتحرير البشري (الاتجاهات والمقاسات قراره).
> **بروتوكول أول برومت لأي لعبة Godot**: اقرأ هذا الكتاب كاملًا → استكشف مجلد المشروع →
> اسأل العميل عن النوع (2D/3D) والأسلوب → ثم ابنِ هيكل مشروع كامل يفتح بالمحرر مباشرة بلا أخطاء.

## 1) هيكل المشروع (يجب أن يكتمل دائمًا)
```
<اللعبة>/
  project.godot        # إعدادات المشروع (config_version=5, اسم، أيقونات، input map)
  scenes/
    main.tscn          # المشهد الرئيسي (يُضبط في project.godot: run/main_scene)
    player.tscn, ui.tscn, ...
  scripts/
    player.gd, world.gd, ...
  assets/              # الصور/الأصوات/الخطوط — تُستورد تلقائيًا عند فتح المحرر
```
- `.tscn` نصي: `[gd_scene format=3 uid="..."]` + `[node name="..." type="..."]` + `[ext_resource path="res://..."]`.
- **لا تُرفق صور للنموذج أبدًا** (GLM لا يرى الصور) — ضع ملفات الصور في assets/ واكتب مسارات `res://` في الكود.

## 2) GDScript — الزبدة
```gdscript
extends CharacterBody2D            # أو Node3D / CharacterBody3D / RigidBody3D
const SPEED := 8.0                  # م/ث في 3D؛ بكسل/ث في 2D
@onready var sprite := $Sprite2D
func _ready(): pass                 # مرة عند الإدخال
func _physics_process(delta):       # فيزياء ثابتة 60Hz — الحركة هنا
  var dir := Input.get_vector("ui_left","ui_right","ui_up","ui_down")
  velocity = dir * SPEED; move_and_slide()
func _input(event):                 # أحداث لحظية (مفاتيح/لمس)
  if event.is_action_pressed("jump"): jump()
```
- إشارات (signals) للتفكيك: `signal died` → `died.emit()` → في مشهد آخر `player.died.connect(game_over)`.
- `Input.is_action_pressed("attack")` — عرّف الأكشنات في project.godot بقسم `[input]`.

## 3) المقاسات والأبعاد (الميزة البشرية)
- **3D: وحدة Godot = 1 متر حقيقي** — شخصية 1.8، باب 2.1، غرفة 3×4. اكتب الأرقام في تعليقات بجانب كل قيمة.
- 2D: بكسل (نافذة افتراضية 1152×648) — أرضية 64px للبلاطة شائعة.
- عرّف ثوابت الأبعاد أعلى الملف: `const LANE_W := 2.0  # عرض المسار متر` ليحررها العميل لاحقًا بسهولة.

## 4) عناصر جاهزة (استخدمها قبل أي إضافة خارجية)
- فيزياء: CharacterBody3D + move_and_slide، Area3D للالتقاط، RayCast3D للرؤية.
- 2D: TileMapLayer، AnimatedSprite2D، Camera2D مع limit.
- 3D: WorldEnvironment (Sky/الضباب)، DirectionalLight3D بظلال، NavigationAgent3D للمطاردة، GPUParticles3D.
- صوت: AudioStreamPlayer (SFX) و`AudioStreamPlayer` غير موضعي للموسيقى.
- واجهة عربية: Control + Label بـ `text` عربي مباشرة؛ الاتجاه RTL بخاصية `layout_direction=2`، وخط عربي في assets/fonts.

## 5) قواعد إلزامية (مطابقة لسياسات المحرك)
1. لغة واجهة اللعبة تتبع لغة الموقع تلقائياً (اقرأ ui_lang من أداة local_assets): ar=عربي كامل، en=إنجليزي كامل، zh=صيني كامل — ولغة رسائل العميل في الشات تتقدم عند اختلافها. ركّز كل النصوص في ملف واحد (مثل strings.gd أو i18n.json). بلا أيقونات جاهزة/إيموجي إلا بطلب صريح.
2. لا تشغّل المحرر من الأدوات — العميل (أو صفحة Godot في المركز عبر زر «افتح Godot») من يفتحه ويرى.
3. الحركة سريعة والأسهم+WASD دائمًا، بلا تلميحات تحكم على الشاشة.
4. اكتب مشروعًا **يفتح بلا أخطاء**: كل `res://` موجود فعلًا، وmain_scene صحيح.
5. التحقق الآلي إلزامي عبر أداة `godot_verify`: تستورد المشروع وتشغّل المشهد الرئيسي بعدد إطارات محدد وترفض أي `ERROR` أو `SCRIPT ERROR` حتى مع رمز خروج 0 — ثم اطلب من العميل فتح المحرر محليًا للتأكد البصري من الكاميرا والإضاءة والتجربة.

## 6) سير العمل المقترح للعبة كاملة
1. اسأل العميل: النوع والفكرة والأسلوب → خطة مختصرة بالأرقام (مشاهد/سكربتات/أصول وأحجامها بالمتر/بكسل).
2. ابنِ الهيكل كاملًا: project.godot → scenes → scripts → assets (استخدم مجسمات Tripo بصيغة GLB: Godot يستوردها تلقائيًا مع AnimationPlayer).
3. حرّك بالأرقام المقيسة ووثّقها بتعليقات عربية، ثم سلّم: «افتح Godot من زر المركز على مجلد المشروع».
4. ممنوع صور تُرجع إليك — ملفات فقط.

## 7) البيئة والتحكم الكامل — ترسانة Godot 4.7 المدمجة (كلها تحت يدك بلا إضافات)
- **WorldEnvironment/Environment**: سماء إجرائية (ProceduralSkyMaterial/PhysicalSkyMaterial)، ضباب (Fog + Height Fog)، توهج Glow، SSAO، SSIL، SDFGI (إضاءة عامة ديناميكية)، VoxelGI، Adjustments (سطوع/تباين/تشبع بعد المعالجة)، DOF، FSR/DLSS scaling.
- **الإضاءة**: DirectionalLight3D (شمس بظلال LOD) + Omni/Spot + ReflectionProbe + LightmapGI للخبز.
- **الجزيئات**: GPUParticles3D/2D (ثلج/حمم/غبار/شرر — sub-emitters وtrails) + CPUParticles للأجهزة الضعيفة. **قاعدة العميل: المؤثرات لا تغير إضاءة اللعبة**.
- **الأرضيات**: لا Terrain مدمج — البروتوكول المعتمد: MeshProcedural/ArrayMesh + ShaderMaterial، أو GridMap للبلاط ثلاثي الأبعاد؛ إضافة Terrain3D مفتوحة المصدر **بقرار العميل فقط**.
- **التحكم والفيزياء**: InputMap كامل، CharacterBody/Rigid/Area/RayCast/VehicleBody، NavigationAgent3D (مسارات مطاردة ذكية)، PhysicsMaterial (احتكاك/ارتداد)، MoveAndSlide مع floor_snap.
- **الصوت**: AudioStreamPlayer (2D/3D) + buses + effects (Reverb/EQ/Pitch) + AudioStreamGenerator للتوليد الإجرائي (أصوات الحجر والوحوش بلا ملفات).
- **الكاميرات**: Camera3D +平滑 damping + CameraAttributes (تعريض/عمق مجال) + shake برمجي.
- **UI عربي**: Control/Label/Button + layout_direction RTL + خطوط عربية + Theme مركزي.
- **التسجيل المرجعي**: كل أرقام البيئة/الإضاءة تُكتب في consts.gd بتعليقات عربية ليحررها العميل لاحقًا.
مصادر الأصول الخارجية: اعتمد المشاع الخالي من الحقوق (CC0) فقط، وسجّل المصدر والترخيص لكل أصل خارجي.

## 8) الجسر الحي — ديب سيك داخل المحرر (إضافة addons/dsh_bridge)
- إضافة مدمجة (منصبة في مشروع الهروب + قالبها في tools-suite/godot/addons/) تضيف لوحة «ديب سيك» في المحرر: دردشة عربية ترسل الأوامر لنفس جلسة هارنس (نفس الوكيل والسياق من البابين).
- آلية الاتصال: POST /api/session.prompt (وضع queue) على 3030 + استطلاع /tools/api/bridge/last كل 3 ثوانٍ لجلب ردود الوكيل + /tools/api/bridge/session لاكتشاف جلسة المشروع تلقائيًا.
- التجسد الحي: الإضافة تراقب ملفات scripts/ وscenes/ كل ثانيتين، وعند أي تغيير من الوكيل تستدعي filesystem.scan فيتحدث المحرر أمام عينيك فورًا.
- ملاحظة تشفير الجلسات (لاكتشافها): فك ترميز ~XXXX→حرف و '-'→'/' مع تجاهل النقطتين في المقارنة (النقطتان تضيعان في ترميز dsh).

## 9) قائمة الصقل الإلزامية — لا تُسلَّم لعبة بدونها (فحص بشري خارق للتفاصيل)

1. **لا شيء يطفو في السماء**: كل مبنى/شجرة/ديكور يُثبَّت على `terrain_math.ground_at(x,z)` (أو ما يعادلها) عند الوضع — وبعد البناء شغّل فحصاً آلياً يمسح كل المواضع ويثبت أي قطعة فوق الأرض أو تحتها (تسامح ≤ 0.05م).
2. **تصادم مضمون لكل شيء صلب**: كل مبنى وجدار وبروplist له CollisionShape3D أو شبكة `-col`؛ اختبر بالمشي ضد كل جدار — لا عبور عبر الهندسة أبداً.
3. **كاميرا بشرية**: تحكم ماوس للاتجاه (pointer captured + pitch/yaw)، حساسية مضبوطة، تصادم كاميرا (لا تخترق الجدران)، اهتزاز عند الإصابة/الانفجار، وتقريب عند التصويب.
4. **أنميشن إلزامي للقتال**: للعدو واللاعب: هجوم (ضربة/طلقة + خروج السلاح/سحبه)، إصابة (stagger)، موت (سقوط)، وموت اللاعب. بلا أنميشن موت/هجوم = غير مسلَّم.
5. **الأبواب تُفتح فعلياً**: إن كان في GLB عقدة باب مسماة فأدرها على مفصلة بتحرك tween؛ وإلا فأنشئ باباً بديلاً بمفصلة عند مدخل كل مبنى قابل للدخول — مع صوت + إغلاق تلقائي.
6. **تفاعل حي بكل شيء لامع**: أبواب، صناديق تُفتح، مصابيح تُشعل، كراسي تُجلس، NPC حوارات — كل شيء قابل للتفاعل يظهر مؤشر «E» عند الاقتراب.
7. **تفاصيل الحياة**: أصوات خطى حسب المادة، غبار/شرر عند الإصابة، دخان مداخن، طيور/فراشات، أضواء تشتعل تلقائياً ليلاً.
8. **ممنوع تكرار الأصول المتطابقة**: لا تضع النموذج نفسه منسوخاً مرات عدة في العالم (مثال واقعي: بائع تفاح متكرر ×N = خطأ؛ بائع واحد يكفي). التنويع عند الحاجة يكون بمعايير واقعية فقط (موضع/ميلان/تدرّج لون بسيط/مقاس ضمن الحقيقة) — ولا تكرار أبداً إلا إن طلبت اللعبة ذلك صراحة أو أمر العميل. قبل التسليم: امسح العالم وعدّ النسخ المتطابقة لكل مجسم؛ أي مجسم مكرر بلا مبرر درامي = أزله أو نوّعه.
9. **خريطة إلزامية لكل لعبة (زر M)**: كل لعبة تُسلَّم بخريطة حقيقية تُفتح وتُغلق بمفتاح **M** (خفية افتراضياً): خريطة كاملة/مصغّرة مرسومة من بيانات العالم الفعلية (مناطق، طرق، مياه، معالم) + سهم/أيقونة اللاعب باتجاهه + علامات الأهداف. يجب أن تعمل من أول ضغطة M بلا أخطاء.
10. **واقعية المرتفعات والماء**: عند قمة جبل/هضبة/تل — التصادم والجاذبية يمنعان «القفز اللانهائي» أو الطفو المتكرر؛ الحواف شديدة الانحدار تُمشي واقعياً (زحف/انزلاق) أو تُمنع. أي مسطح مائي قابل للدخول = نظام سباحة كامل (غطس/طفو/سرعة أبطأ/صوت وأوكسجين إن لزم) — لا مشي على الماء ولا غرق فوري بلا منطق.
11. **خطة واقعية قبل البناء**: قبل تطبيق أي سيناريو (سباحة، مركبة، طقس، تفجير…) تخيّله كما في الواقع واكتب خطة قصيرة (فيزياء/قياس/صوت/تفاعل) لكل مجسم ولكل قطعة أرضية تؤثر عليه — ثم نفّذ. لا شيء «يُركَّب» بلا تخيل مسبق لشكله الواقعي.
12. **أنميشن الحركة إلزامية — لا انزلاق**: كل كائن يتحرك (لاعب/زومبي/حيوان/NPC/مركبة) يمشي بأقدام فعلية: أنميشن مشي/عدو من GLB أو حركة إجرائية (procedural) للأرجل والجسم. مجسم ينزلق على الأرض بلا خطوات = خطأ قاتل يمنع التسليم مهما كان العذر.
13. **حد تكرار الشخصية الواحدة ≤ 3**: نفس مجسم الشخصية/المخلوق لا يظهر أكثر من 3 نسخ في نفس المنطقة أو المشهد (الزومبي خاصة). لا نسخ مطابقة مكدسة في مكان واحد — التنويع بتبديل أصل آخر أو تعديل واقعي (لون/ثياب/جروح/مقاس ضمن الحقيقة).
14. **ظهور الأعداء المدروس (Spawn discipline)**: العدو يظهر بشكل مفاجئ من أماكن منطقية — خلف المباني، من الأزقة، من نقاط محددة مسبقاً — لا «يولد» في العراء أمام اللاعب. وعند ظهوره لا يهاجم مباشرة: مهلة إنذار قصيرة تمنح اللاعب فرصة هروب حقيقية (هدير/صوت تنبيه/ظهور تدريجي) ثم يبدأ التهديد. ظهور فوري + هجوم فوري معاً = خطأ تصميم يمنع التسليم.
15. **الأعداء يتأثرون بالإصابات**: كل ضربة ناجحة تُظهر رد فعل فورياً — stagger/ارتداد للخلف، وميض/أثر إصابة أو دم، صوت إصابة، ورقم ضرر عند الاقتضاء. عدو يمتص الطلقات بلا أي رد فعل بصري أو صوتي = غير مقبول إطلاقاً.
16. **أصوات واقعية**: كل الأصوات (طلقات/زومبي/بيئة/خطى/صرخات) واقعية ومقنعة ومتسقة مع نوع اللعبة — من مصادر واقعية أو توليد مُراجَع بالاستماع. ممنوع أصوات إلكترونية/كرتونية مبهمة تخالف جوهر اللعبة.
17. **HUD كامل حسب نوع اللعبة**: لا تُسلَّم لعبة بلا واجهة لاعب كاملة احترافية: شريط صحة (+درع إن لزم)، ذخيرة/طاقة/مؤشرات النوع، بوصلة/أهداف، قائمة إيقاف، شاشة موت/إعادة — وبتصميم جميل متسق مع أجواء اللعبة. أرقام عائمة بلا تصميم = ليست HUD.
18. **الشاشة تملأ العرض تلقائياً**: عند التشغيل تُضبط أبعاد اللعبة تلقائياً لتناسب حجم الشاشة كاملة (ملء شاشة أو stretch صحيح بنسبة أبعاد سليمة) — لا جزء مقطوع من المشهد ولا HUD خارج حدود الشاشة، ويُختبر ذلك على أكثر من حجم شاشة قبل التسليم.
19. **الانتقال بين المناطق/المدن مترابط**: أي انتقال لمدينة/منطقة أخرى منطقي ومتقن (بوابة/طريق/تحميل قصير بشاشة انتقال) وبمستوى تفصيل يعادل المنطقة الأولى — لا مناطق فقيرة مفككة تكسر الإحساس بعالم واحد واقعي.
20. **مخطط تصميم كامل قبل البناء (إلزامي)**: قبل كتابة أي كود لعبة جديدة: اكتب مخطط تصميم كاملاً — النوع، الميكانيكا، HUD، الأعداء وسلوكهم وظهورهم، الأصوات، المناطق والانتقالات، أساسيات كل لعبة (صحة/حفظ/قائمة/تعليمات)، ومعايير قبول قابلة للفحص — ثم ابنِ وفق المخطط بجدية وصرامة احترافية. لعبة بلا مخطط مسبق = مخالفة تمنع التسليم.

## 9) Mandatory Polish Checklist (English) — no game ships without it

1. **Nothing floats**: every building/tree/prop snaps to `ground_at(x,z)`; run a post-build sweep that re-grounds any piece off by >0.05m.
2. **Guaranteed collision**: every solid has CollisionShape3D / `-col` mesh; walk-test every wall — no clipping through geometry ever.
3. **Human camera**: mouse look (pointer captured, pitch/yaw), tuned sensitivity, camera collision (never through walls), shake on hits/explosions, zoom on aim.
4. **Mandatory combat animations** for player AND enemies: attack (swing/shoot + draw/holster), hit stagger, and death fall. No death/attack anim = not deliverable.
5. **Doors actually open**: rotate named GLB door nodes on a hinge via tween; otherwise add a hinged proxy door at every enterable building — with sound + auto-close.
6. **Living interaction**: doors, openable chests, lamps, sittable chairs, NPC dialogs — anything interactive shows an «E» prompt when near.
7. **Life details**: material-keyed footsteps, hit dust/sparks, chimney smoke, birds/butterflies, lights that auto-turn-on at night.
8. **No sliding — walk animations mandatory**: every moving entity (player/zombie/animal/NPC/vehicle) walks with real leg motion (GLB animation or procedural). A model gliding across the ground without steps is a fatal error that blocks delivery — no exceptions.
9. **Same character ≤ 3 instances per area** (zombies especially): never stacks of identical clones; diversify by swapping assets or realistic variation (color/clothes/wounds/lifelike scale).
10. **Disciplined enemy spawns**: enemies appear suddenly but from logical points — behind buildings, alleys, pre-marked spots — never spawning in the open in front of the player. On appearance they never attack instantly: a short warning window (growl/alert sound/gradual reveal) gives the player a real chance to escape before the threat engages. Instant spawn + instant attack = design failure, blocks delivery.
11. **Enemies react to hits**: every landed hit shows immediate feedback — stagger/knockback, hit flash/blood decal, hit sound, damage numbers where fitting. An enemy absorbing bullets with zero visual/audio reaction is unacceptable.
12. **Realistic audio**: gunfire/zombies/ambient/footsteps/screams are realistic, convincing, and genre-consistent — from real sources or reviewed generation; vague electronic/cartoonish placeholders are forbidden.
13. **Full genre-appropriate HUD**: no game ships without a complete professional HUD: health bar (+armor), ammo/energy meters, objectives/compass, pause menu, death/restart screen — beautifully designed and consistent with the game's atmosphere. Floating bare numbers are not a HUD.
14. **Auto-fitting display**: on launch the game auto-fits the whole screen (fullscreen or correct stretch/aspect ratio) — no cropped scene parts, no HUD outside screen bounds; verify across multiple screen sizes before delivery.
15. **Coherent area/city transitions**: travel between cities/regions is logical and polished (gate/road + short transition screen) with detail level matching the first area — no impoverished disconnected zones that break the single realistic world.
16. **Full design doc before building (mandatory)**: before writing any game code, write a complete design plan — genre, mechanics, HUD, enemies & their behavior/spawning, audio, regions & transitions, per-game essentials (health/save/menu/help), and testable acceptance criteria — then build strictly to plan with professional rigor. A game without a pre-approved blueprint is a violation that blocks delivery.


---

# Godot 4.7 Capabilities Book (English Edition) — building complete games with the local engine

> The official editor ships ready at `tools-suite/godot/Godot.exe` (portable 4.7.2-stable, auto-downloaded by the launcher).
> The client owns the editor and opens the project personally for human editing (orientations and sizes are their call).
> **First-prompt protocol for any Godot game:** read this whole book → explore the project folder →
> ask the client about genre (2D/3D) and style → then build a complete project structure that opens in the editor with zero errors.

## 1) Project structure (must always be complete)
```
<game>/
  project.godot        # project settings (config_version=5, name, icons, input map)
  scenes/
    main.tscn          # main scene (set in project.godot: run/main_scene)
    player.tscn, ui.tscn, ...
  scripts/
    player.gd, world.gd, ...
  assets/              # images/sounds/fonts — auto-imported when the editor opens
```
- `.tscn` is text: `[gd_scene format=3 uid="..."]` + `[node name="..." type="..."]` + `[ext_resource path="res://..."]`.
- **Never attach images for the model to see** (GLM can't see images) — put image files in assets/ and write `res://` paths in code.

## 2) GDScript — the essentials
```gdscript
extends CharacterBody2D            # or Node3D / CharacterBody3D / RigidBody3D
const SPEED := 8.0                  # m/s in 3D; px/s in 2D
@onready var sprite := $Sprite2D
func _ready(): pass                 # once on entry
func _physics_process(delta):       # fixed 60Hz physics — movement goes here
  var dir := Input.get_vector("ui_left","ui_right","ui_up","ui_down")
  velocity = dir * SPEED; move_and_slide()
func _input(event):                 # instantaneous events (keys/touch)
  if event.is_action_pressed("jump"): jump()
```
- Signals for decoupling: `signal died` → `died.emit()` → in another scene `player.died.connect(game_over)`.
- `Input.is_action_pressed("attack")` — define actions in project.godot under `[input]`.

## 3) Sizes and dimensions (the human edge)
- **3D: one Godot unit = 1 real meter** — a character 1.8, a door 2.1, a room 3×4. Write the numbers in comments next to every value.
- 2D: pixels (default window 1152×648) — a 64px ground tile is common.
- Define dimension constants at the top of the file: `const LANE_W := 2.0  # lane width in meters` so the client can tweak later easily.

## 4) Ready-made elements (use before any external addon)
- Physics: CharacterBody3D + move_and_slide, Area3D for pickups, RayCast3D for sight.
- 2D: TileMapLayer, AnimatedSprite2D, Camera2D with limit.
- 3D: WorldEnvironment (Sky/Fog), DirectionalLight3D with shadows, NavigationAgent3D for chasing, GPUParticles3D.
- Audio: AudioStreamPlayer (SFX) and a non-positional `AudioStreamPlayer` for music.
- Arabic UI: Control + Label with Arabic `text` directly; RTL via `layout_direction=2`, and an Arabic font in assets/fonts.

## 5) Mandatory rules (matching engine policies)
1. Game UI language follows the site language automatically (read ui_lang from the local_assets tool): ar = full Arabic, en = full English, zh = full Chinese — the client's chat language takes precedence when different. Centralize strings in one file (strings.gd / i18n.json). No stock icons/emoji unless explicitly requested.
2. Never launch the editor from tools — the client (or the hub's Godot page via "Open Godot") opens and sees it.
3. Fast movement with arrows+WASD always, no on-screen control hints.
4. Write a project that **opens with zero errors**: every `res://` actually exists, main_scene is correct.
5. Automated verification is mandatory via `godot_verify`: it imports the project and runs the actual main scene for bounded frames, rejecting any `ERROR` or `SCRIPT ERROR` even on exit code 0 — then ask the client to open the editor locally for visual confirmation of camera, lighting, and game feel.

## 6) Suggested workflow for a complete game
1. Ask the client: genre, idea, style → a short numbered plan (scenes/scripts/assets with sizes in meters/pixels).
2. Build the full structure: project.godot → scenes → scripts → assets (use Tripo models as GLB: Godot auto-imports them with AnimationPlayer).
3. Animate with measured numbers documented in Arabic comments, then hand off: "Open Godot from the hub button on the project folder".
4. No images back to you — files only.

## 7) Environment & full control — the built-in Godot 4.7 arsenal (all at hand, no addons)
- **WorldEnvironment/Environment**: procedural skies (ProceduralSkyMaterial/PhysicalSkyMaterial), fog (Fog + Height Fog), Glow, SSAO, SSIL, SDFGI (dynamic global illumination), VoxelGI, Adjustments (post brightness/contrast/saturation), DOF, FSR/DLSS scaling.
- **Lighting**: DirectionalLight3D (sun with LOD shadows) + Omni/Spot + ReflectionProbe + LightmapGI for baking.
- **Particles**: GPUParticles3D/2D (snow/lava/dust/sparks — sub-emitters & trails) + CPUParticles for weak devices. **Client rule: effects never change the game's lighting.**
- **Terrain**: no built-in Terrain — approved protocol: MeshProcedural/ArrayMesh + ShaderMaterial, or GridMap for 3D tiling; the open-source Terrain3D addon **only by the client's decision**.
- **Control & physics**: full InputMap, CharacterBody/Rigid/Area/RayCast/VehicleBody, NavigationAgent3D (smart chase paths), PhysicsMaterial (friction/bounce), MoveAndSlide with floor_snap.
- **Audio**: AudioStreamPlayer (2D/3D) + buses + effects (Reverb/EQ/Pitch) + AudioStreamGenerator for procedural sound (stone & monster sounds with no files).
- **Cameras**: Camera3D + smooth damping + CameraAttributes (exposure/DOF) + programmatic shake.
- **Arabic UI**: Control/Label/Button + RTL layout_direction + Arabic fonts + central Theme.
- **Reference recording**: every environment/lighting number goes into consts.gd with Arabic comments so the client can edit later.
- External asset sources: use royalty-free (CC0) only, and record source + license for every external asset.

## 8) The live bridge — DeepSeek inside the editor (addons/dsh_bridge)
- A bundled addon (installed in the harness project + template in tools-suite/godot/addons/) that adds a "DeepSeek" panel in the editor: an Arabic chat that sends commands to the same harness session (same agent and context from both doors).
- Connection: POST /api/session.prompt (queue mode) on this harness port + polling /tools/api/bridge/last every 3 seconds to fetch agent replies + /tools/api/bridge/session to auto-discover the project's session.
- Live embodiment: the addon watches scripts/ and scenes/ every two seconds; on any agent change it calls filesystem.scan and the editor updates before your eyes.
- Session-name decoding note (for discovery): decode ~XXXX→char and '-'→'/' while ignoring the drive colon in comparison (the colon is lost in dsh encoding).

## 10) عقد الإتقان الشامل — البيئة والحركة والمهارات (إلزامي حسب الطلب)

1. **أرض مطابقة بلا فجوات**: كل مبنى/شجرة/ديكور يلتصق بالتضاريس تماماً (تل/مستوٍ/صخري) — صفر فجوات وصفر طيران في السماء؛ والتضاريس تُرسم متساوية متطابقة مع مواضع الأصول.
2. **لا أرض عارية**: الأرضية تُغطى دائماً بعشب ونباتات وصخور صغيرة متناسقة (تُبنى أصلياً بـ Blender/إجرائياً، أو من `local_assets` فقط عند تفعيل ربط الأصول أو طلب المستخدم صراحةً) — لا فراغ قبيح.
3. **مهارات بأنميشن كامل**: كل مهارة لها أنميشن + مؤثرات (نار، برق، سحر، ظلام، ضوء، جليد...) بجزيئات + إضاءة ديناميكية + صوت — حسب الطلب.
4. **حركة متقنة**: قفز، وطيران قابل للتفعيل عند الطلب مع **أجنحة تُبنى/تُركب للشخصية** بأنميشن رفرفة.
5. **سياسة الشخصية والأصول الجاهزة (Opt-In صارم)**: **يُمنع** استخدام `local_assets` في أي طلب إلا إذا ذكرها المستخدم صراحةً أو فعّل ربط «أصول 3D» من قائمة المزيد (`More`)؛ وعند الربط تجاوز أي مجسم مخفي أو محذوف. ويُمنع استخدام المجسم الأزرق الافتراضي كشخصية رئيسية — ابنِ شخصية مجهزة بـ `blender_code` + `auto_animate` (أو `blender_rig_animate`) أو اختر شخصية منسجمة عند الربط.
6. **عالم حي كامل حسب الطلب**: سماء وغيوم وشمس، ليل بنجوم وقمر، ثلج، بحر/ماء بموجات، نبات متنوع، وتضاريس متنوعة (تلال/سهول/صخور).

## 10) Total-Mastery Contract — world, movement & skills (mandatory on request) (English)

1. **Gapless ground**: every building/prop conforms EXACTLY to terrain (hill/flat/rocky) — zero gaps, nothing floating; terrain heightfield matches placements perfectly.
2. **No bare ground**: always cover terrain with cohesive grass/foliage/small rocks (crafted originally via Blender/procedural/studio_painter, or from `local_assets` ONLY when Assets Link is ON or explicitly requested).
3. **Skills with full animation**: every skill gets animation + VFX (fire, lightning, magic, darkness, light, ice...) with particles + dynamic light + sound — as requested.
4. **Mastered movement**: jump; optional flight with **wings built/attached to the character** including flap animation.
5. **Strict Opt-In Local Assets & Character policy**: NEVER use `local_assets` unless the user explicitly requests ready-made assets or turns ON the 3D Assets link in `More` (and skip all hidden/deleted GLBs). NEVER use the default blue mannequin as the hero — craft a rigged hero via `blender_code` + `auto_animate` (or `blender_rig_animate`) or pick an approved visible hero when linked.
6. **A living world on request**: sky with clouds and sun, starry night, snow, sea/waves, varied vegetation, varied terrain (hills/plains/rocks).

## 11) الواقعية أولاً + إتقان حمل السلاح والطيران (إلزامي)

1. **لا تضف ميزة لم تُطلب**: الواقعية هي الافتراض — لا طيران ولا أسلحة ولا مهارات إلا بطلب العميل الصريح. عند الشك: اسأل.
2. **حمل السلاح الواقعي**: كل سلاح له وضعان — (أ) مُعلّق على الظهر/الحزام بزاوية طبيعية عند السير، (ب) في اليد بقبضة صحيحة عند السحب/القتال فقط. **يُمنع اختراق السلاح لجسد الشخصية** — اضبط موضع اليد (grip) والدوران لكل سلاح، وافحصه بصرياً من كل الزوايا.
3. **الطيران بلا أجنحة ممنوع**: لا يُفعّل طيران إلا إذا كانت الشخصية تحمل أجنحة مبنية/مركبة بأنميشن رفرفة؛ وإلا فلن يكون هناك طيران أصلاً.
4. **طبيعية البيئة**: الغطاء النباتي والصخور تُوزَّع بعاكس عشوائي (دوران/مقياس/انحراف موضع) — لا صفوف ولا زوايا موحدة؛ وبكثافات متفاوتة طبيعياً (أكثر قرب الماء، أقل على الصخر).

## 11) Realism-first + weapon & flight mastery (English, mandatory)

1. **No unrequested features**: realism is the default — no flight/weapons/skills unless explicitly requested. When unsure, ask.
2. **Realistic weapon carry**: every weapon has two poses — (a) holstered on back/belt at a natural angle while walking, (b) correct hand grip only when drawn/combat. NEVER let a weapon clip through the body — tune grip position+rotation per weapon and visually verify from all angles.
3. **No wings, no flight**: flight is only enabled when the character actually wears built/attached wings with flap animation; otherwise there is no flight at all.
4. **Natural environment**: scatter foliage/rocks with randomized rotation/scale/offset jitter — no rows or uniform angles; density varies naturally (denser near water, sparser on rock).

## 12) قانون التنوع والإبداع — ممنوع تكرار نفس اللعبة (إلزامي)

1. **دوران الشخصيات**: قبل البناء، جرد كل الشخصيات المجهزة (rigged) في local_assets — **يُمنع استخدام بطل اللعبة السابقة مرة أخرى**؛ اختر بطلاً مختلفاً يناسب الاتجاه الفني واذكر لماذا اخترته. (سيزارمان ليس البطل الوحيد في المكتبة!)
2. **السلاح بطلب صريح فقط**: لا سلاح إطلاقاً (فأس/سيف/بندقية...) ما لم يسمّيه العميل في طلبه حرفياً. الافتراضي: بلا سلاح أو قدرة نوعية تناسب النوع — وعند الشك اقترح واسأل.
3. **فكرة جديدة كل مرة**: كل لعبة جديدة يجب أن تختلف جوهرياً عن كل الألعاب السابقة في نفس مساحة العمل (النوع/البيئة/الميكانيكا الأساسية) — قبل البناء اعرض على العميل 2-3 مفاهيم متمايزة باختصار وانتظر اختياره، إلا إن قال «فاجئني» أو «أكمل نفس اللعبة».
4. **ذاكرة التنوع**: قبل الت pitches اقرأ أسماء الألعاب السابقة في مساحة العمل وتجنب صيغتها.

## 12) Variety & Originality Law (English, mandatory)

1. **Hero rotation**: inventory ALL rigged characters in local_assets first — NEVER reuse the previous game's hero; pick a different one fitting the art direction and say why. (CesiumMan is not the only hero in the library!)
2. **Weapons by explicit request ONLY**: no weapon at all (axe/sword/rifle...) unless the client literally names it. Default: unarmed or a genre-appropriate ability — when unsure, propose and ask.
3. **A fresh idea every time**: each new game must differ fundamentally from every previous game in the same workspace (genre/setting/core mechanic) — before building, pitch 2-3 distinct concepts briefly and wait for the client's pick, unless they said "surprise me" or "continue the same game".
4. **Variety memory**: before pitching, list the workspace's previous game names and avoid their formulas.

## 13) عزل المشاريع — لا تستكشف غير مساحتك (إلزامي)

**يُمنع** على الوكيل استعراض أو الإشارة إلى أي مشروع/مساحة عمل أخرى غير المساحة المفتوحة في جلسته الحالية — إلا إذا:
- أعطى العميل المسار صراحةً، أو
- طلب العميل البحث في كل المشاريع، أو
- كان العمل يتطلب ذلك (مثل نسخ ملف من مشروع قديم بطلب صريح).

عند الحاجة لملف من مشروع آخر: اسأل العميل عن المسار أولاً ولا تلجأ للتخمين أو فحص مساحات العمل الأخرى من تلقاء نفسك.

## 13) Project Isolation (English, mandatory)

The agent must NOT browse or reference any workspace/project other than the one open in the current session — UNLESS the client explicitly gives the path, asks to search all projects, or the task requires it by explicit request. When needing a file from another project: ask the client for the path first. Never scan other workspaces on your own.

## 14) بناء ألعاب 2D RPG — دفتر الأنماط (إلزامي عند وضع rpg2d)

### الخريطة
- استخدم `TileMapLayer` مع tileset 16×16 أو 32×32 بكسل — ارسم الأرضية والجدران والعناصر في طبقات منفصلة.
- عرّف `TileSet` بأشكال تصادم للجدران والماء والمنحدرات.
- الكاميرا: `Camera2D` مع `limit_smoothed` وحدود الخريطة.

### الشخصيات
- اللاعب: `CharacterBody2D` + `AnimatedSprite2D` (idle/walk 4 اتجاهات × 4 إطارات).
- NPC: نفس البنية + منطقة `Area2D` للاقتراب + حوار.
- الأعداء: أنماط حركة (دوري/مطاردة/هجوم) + HP + أنيميشن موت.

### القتال (دورى — Turn-based)
- مشهد منفصل للمعركة: قائمة أوامر (هجوم/سحر/عنصر/هروب) + شريط صحة/مانا.
- الأضرار: معادلة بسيطة (هجوم - دفاع) مع عشوائية ±15%.

### الحوارات
- مربع حوار أسفل الشاشة: نص + صورة متحدث + اختيارات (نعم/لا/أسئلة).
- بيانات الحوار في JSON: `{npc_id: [{text, choices, next}]}`.

### المهام والقوائم
- قائمة مهام: `{id, title, desc, state: locked/active/done}` — تُحدّث عبر إشارات.
- الحقيبة: شبكة عناصر + وصف + استخدام/إسقاط.
- المتجر: قائمة بيع/شراء بأسعار — عملة ذهبية.

### الحفظ
- `localStorage` (للويب) أو `FileAccess` (لـGodot): موضع اللاعب + الحقيبة + المهام + صحة الأعداء.

### السبرايتس
- ابحث في local_assets عن .png/.gif — أو ولّد برمجياً: `16×16` بكسل آرت بألوان محدودة.
- كل سبرايت: `SpriteFrames` مع `Animation` لكل حالة (idle/walk/attack/die).

## 14) 2D RPG Building Patterns (English)

Map: TileMapLayer + TileSet collision shapes, layered ground/walls/objects.
Characters: CharacterBody2D + AnimatedSprite2D (4-direction × 4-frame). NPC with Area2D trigger + dialog. Enemies with patrol/chase/attack patterns.
Combat: Turn-based — separate battle scene with command menu (attack/magic/item/flee) + HP/MP bars. Damage: (atk - def) ± 15%.
Dialogs: bottom text box with speaker portrait + branching choices. Data in JSON.
Quests/Inventory/Shop: quest list with states, item grid with descriptions, buy/sell shop with gold.
Save: localStorage (web) or FileAccess (Godot).
Sprites: search local_assets for .png, or generate procedural pixel art 16×16.

## 15) الدقة الصفرية + البحث عن GLB قبل التصميم + تصوير داخل اللعبة (إلزامي)

### 1. الدقة الصفرية (Zero-Tolerance)
**حتى 0.01% خطأ ممنوع.** كل عنصر فيزيائي (مضمار، جدار، جسر، أرضية) يجب أن يكون:
- **بلا فجوات** — حواف المضمار/الطريق متصلة تماماً بلا انقطاع أو فراغ
- **بلا تداخل خاطئ** — المجسمات لا تخترق بعضها بشكل غير مقصود
- **مطابقة تامة** — الأرضيات والأسطح مصفوفة بدقة على التضاريس
- **اختبار إلزامي**: بعد البناء، شغّل فحص «SETTLE» — أي عنصر يتحرك أكثر من 0.001م = فشل
- **في السباقات**: المضمار متصل من البداية للنهاية بلا فجوة، والحواجز مثبتة صح

### 2. البحث عن GLB قبل التصميم (Asset-First Design)
قبل أي تصميم يدوي:
1. ابحث في local_assets عن GLB مطابق للفكرة (مضمار، سيارة، مبنى، شخصية)
2. إن وُجد → استخدمه وعدّله عبر asset_pipeline
3. إن لم يوجد → **اعرض على العميل خيارين**:
   - (أ) أبحث عن GLB مجاني من الإنترنت (Khronos/Sketchfab) وأبني عليه
   - (ب) أصمم من الصفر procedural
   - **انتظر اختيار العميل** ثم نفّذ

### 3. تصوير فيديو داخل اللعبة (زر F)
كل لعبة MUST تحتوي على:
```gdscript
# recorder.gd — Autoload: زر F لتصوير/إيقاف الفيديو
extends Node
var recording := false
var frames := 0
var dir := ""
func _input(event):
    if event is InputEventKey and event.pressed and event.keycode == KEY_F:
        recording = !recording
        if recording:
            dir = "user://rec_%d" % Time.get_ticks_msec()
            DirAccess.make_dir_recursive_absolute(dir)
            frames = 0
        else:
            print("Recording stopped: %d frames → " % frames, dir)
func _process(delta):
    if recording:
        frames += 1
        var img = get_viewport().get_texture().get_image()
        img.save_png(dir + "/f_%06d.png" % frames)
```
- الصور تُجمع لاحقاً بـ ffmpeg أو عبر أداة المحرر
- زر **F** = بدء/إيقاف التسجيل (يظهر مؤشر REC على الشاشة)
- يعمل مع أو بدون صوت

## 15) Zero-Tolerance Precision + Asset-First Design + In-Game Recording (English)

### 1. Zero-Tolerance
**Even 0.01% error is forbidden.** Every physical element (track, wall, bridge, floor) must have:
- **Zero gaps** — track/road edges fully connected, no breaks
- **Zero incorrect overlaps** — no unintentional mesh intersection
- **Perfect alignment** — surfaces precisely matched to terrain
- **Mandatory test**: run SETTLE check after build — any element moving >0.001m = fail
- **Racing**: track fully connected start-to-finish, barriers correctly placed

### 2. Asset-First Design
Before any manual design:
1. Search local_assets for matching GLB (track, car, building, character)
2. If found → use it, modify via asset_pipeline
3. If not → **present two options to client**: (a) search free GLB online, (b) design from scratch
   **Wait for client choice** then execute

### 3. In-Game Video Recording (F key)
Every game MUST include:
```gdscript
# recorder.gd — Autoload: F key to start/stop recording
extends Node
var recording := false
var frames := 0
var dir := ""
func _input(event):
    if event is InputEventKey and event.pressed and event.keycode == KEY_F:
        recording = !recording
        if recording:
            dir = "user://rec_%d" % Time.get_ticks_msec()
            DirAccess.make_dir_recursive_absolute(dir)
            frames = 0
        else:
            print("Recording stopped: %d frames → " % frames, dir)
func _process(delta):
    if recording:
        frames += 1
        var img = get_viewport().get_texture().get_image()
        img.save_png(dir + "/f_%06d.png" % frames)
```
- Frames combined later via ffmpeg or harness tool
- **F key** = toggle recording (show REC indicator on screen)
- Works with or without audio

## 13-B) عزل داخل نفس مساحة العمل — ممنوع رؤية المشاريع السابقة (إلزامي صارم)

**حتى داخل نفس مساحة العمل**: يُمنع على الوكيل قراءة أو فتح أو استعراض أو الإشارة إلى أي مجلد لعبة سابقة — حتى لو كانت في نفس المساحة.

**القاعدة الذهبية:** كل لعبة جديدة تُبنى من الصفر بناءً على وصف العميل فقط (ولا تُستخدم أصول `local_assets` إلا عند طلب العميل صراحةً أو تفعيل ربط «أصول 3D» من قائمة المزيد). **لا تفتح أبداً** مجلدات مثل:
- duskfall-vale, hollow-creek, oasis-gp, ramal-al-athar, sniper-valley
- أي مجلد يحتوي على project.godot أو index.html سابقة

**لماذا:** حتى لا تتشوه الفكرة أو تُقلّد التصاميم السابقة. كل لعبة فريدة بذاتها.

**الاستثناء الوحيد:** طلب العميل صراحةً «انظر مشروع كذا» أو «انسخ من مشروع كذا».

**البدل الصحيح:** عند الحاجة لفهم أسلوب ما، اسأل العميل أو اقرأ GODOT-CAPABILITIES.md — لا المشاريع القديمة.

## 13-B) Within-workspace isolation (English, mandatory)

Even WITHIN the same workspace: the agent must NOT read, open, browse, or reference any previous game project folder. Every new game is built from scratch based ONLY on the client's description (and `local_assets` ONLY when the client explicitly asks for ready-made assets or turns ON the 3D Assets link in More). Never open folders containing previous project.godot or index.html files. This prevents design contamination and imitation. The ONLY exception: client explicitly asks to look at or copy from a specific project. When needing style guidance, ask the client or read GODOT-CAPABILITIES.md — not old projects.

## 16) الدقة المتناهية في بناء مجسم من صورة أو وصف — قواعد إلزامية

عند بناء أي مجسم ثلاثي الأبعاد من صورة أو وصف نصي (عبر blender_code أو غيره):

1. **تخيّل 360° كاملة قبل البناء**: قبل أي نمذجة اكتب وصفاً لكل جهة من الجهات الست (أمام/خلف/يمين/يسار/أعلى/أسفل). ممنوع بناء ~180 درجة ثم «تخمين» البقية — الجهات غير المرئية تُستنتج بمنطق نوع الكائن الواقعي (نقشة مداس، بطانة، قواعد تثبيت، خياطة…) وتُبنى كاملة لا تُترك فارغة.
2. **التناظر يُحدد بنوع المجسم لا قسراً**: الأجسام متناظرة الجانبين (حذاء/سيارة/طائرة/أثاث…) = الجهة اليمنى تطابق اليسرى من منتصف المجسم — تحقق رقمياً بمقارنة مرآة (نسخة معكوسة + قياس الفروق). الأجسام غير المتناظرة (شخصية بيد مرفوعة/سلاح بجهة واحدة/جناح على جهة وحشية فقط) = اذكر اللامتناظر صراحة في الخطة ونمذجه بأمانة. قرار التناظر يُكتب في الخطة قبل التنفيذ.
3. **الأبعاد النسبية بالأرقام**: كل عنصر بنسبته من الوصف (طول الجناح مقابل الطوق، سماكة النعل مقابل الارتفاع…) — قِس رقمياً بعد البناء وطابِق؛ لا تقدير بالعين.
4. **حلقات تحسين تكرارية إلزامية**: بناء أولي → رندر الجهات (أمام/جانب/خلف/أعلى) → مقارنة بنداً بنداً مع الوصف/الصورة → تصحيح → إعادة الرندر. كرّر حتى تطابق مرتفع فعلي. **التسليم من المحاولة الأولى ممنوع** — النموذج الأولي مسودة دائماً.
5. **الرؤية إن توفرت**: إن وُجدت أداة رؤية/تحليل صور فاستخدمها لتحليل الصورة الأصلية من زوايا متعددة ولتقييم رندراتك مقابلها بين كل حلقة تحسين. إن لم تتوفر اعتمد وصفاً بصرياً خارجياً مفصلاً وأعد قراءته بين الحلقات.
6. **العقلية المطلوبة**: ذكاء + جهد — حلّل، خطط، قِس، صحح. الدقة المتناهية ليست «محاولة أفضل» بل معيار قبول: لا يُسلَّم مجسم قبل أن يصمد أمام التدقيق البصري والرقمي معاً.
7. **التحقق المتقاطع من هوية الصورة قبل البناء (إلزامي)**: عند تحليل صورة لاستخراج وصف، استخدم مطالبة **محايدة** لا تلمّح لأي هوية («صف بالضبط ما تراه: نوع الشخصية/العصر/كل قطعة ملابس وسلاح بجانبها») — ثم أعد الاستخراج مرة ثانية مستقلة. إن اختلفت المرة الثانية مع الأولى في الهوية (نوع الشخصية، العصر، وجود سلاح، نوع الملابس) فتوقف وأعد التحليل من الصفر: وصفٌ واحد مهماً بلغ تفصيله قد يكون هلوسة كاملة. **درس واقعي**: صورة رجل حديث بجاكيت بني يحمل مسدساً وُصفت خطأً بأنها «بطل أنمي بلحية وعباءة» — فبُنيت عشرة مجسمات «مطابقة 75%» لوصف خاطئ، وصفر % للصورة الحقيقية. قاعدة: الدقة أمام الصورة، لا أمام الوصف.

## 16) Ultra-Precision Modeling from image/description — mandatory rules (English)

1. **Imagine the full 360° before building**: write down all six sides (front/back/left/right/top/bottom) BEFORE modeling. Never build ~180° and improvise the rest — hidden sides are inferred from the object type's real-world logic (tread patterns, linings, mounts, seams) and built completely, never left blank.
2. **Symmetry by object type, never forced**: bilaterally symmetric objects (shoe/car/plane/furniture) = the right side mirrors the left across the midline — verify numerically with a mirror comparison (flipped copy + measured deltas). Asymmetric objects (character with a raised arm/one-sided weapon/lateral-only wing) = state the asymmetry explicitly in the plan and model it faithfully. The symmetry decision is written in the plan before execution.
3. **Numeric relative proportions**: every element matches its described ratio (wing length vs collar, sole thickness vs height…) — measure numerically after building and match; no eyeballing.
4. **Mandatory iterative refinement loops**: first build → render the sides (front/side/back/top) → compare item-by-item against the description/image → refine → re-render. Repeat until a genuinely high match. **Never deliver the first pass** — the first model is always a draft.
5. **Vision when available**: if a vision/image-analysis tool exists, use it to study the source image from multiple angles and to grade your own renders between refinement loops; otherwise rely on a detailed external visual description and re-read it between loops.
6. **Required mindset**: intelligence + effort — analyze, plan, measure, correct. Ultra-precision is not "try harder" folklore; it is the acceptance bar: no model ships until it survives both visual and numeric scrutiny.
7. **Cross-verify the image identity BEFORE building (mandatory)**: when analyzing a source image, use a NEUTRAL prompt with zero identity hints ("describe exactly what you see: character type/era/every clothing item and weapon") — then extract a second time independently. If the two extractions disagree on identity (character genre, era, presence of a weapon, clothing type), STOP and re-analyze from scratch: one description, however detailed, can be a complete hallucination. **Real-world lesson**: an image of a modern man in a brown jacket holding a handgun was misread as "bearded anime hero with cape" — ten models were then built scoring "75% match" against the WRONG description and 0% against the actual image. Rule: fidelity is measured against the IMAGE, not the description.

## 16-B) عشر طرق مختلفة لبناء مجسم من صورة/وصف — اختر الأعمق لكل حالة (إلزامي)

لكل صورة/وصف: حلّل نوع المجسم أولاً ثم اختر الطريقة الأنسب — وعند الشك نافس طريقتين (A/B) على نفس المجسم وقارن النتائج رقمياً وأبلغ العميل بالأعمق:

1. **البارامتري التصاعدي (Parametric Bottom-Up)**: فكّك المجسم إلى قطع بارامترية (دالة رقمية لكل قطعة) وجمّعها بترتيب الطبقات. يتفوق على: الأجسام المصنّعة hard-surface (أحذية/آلات/مباني/أسلحة).
2. **النحت التنازلي (Subtractive Sculpting)**: ابدأ بكتلة صلبة أكبر من الهدف ثم قصّ وانحت تدريجياً: blockout خشن ← قص رئيسي ← تنعيم ← تفاصيل، مع قياس رقمي بعد كل خطوة. يتفوق على: العضوي (وجوه/صخور/تماثيل/مخلوقات).
3. **المقاطع المُقادة (Cross-Section Lofting)**: ارسم مقاطع 2D عند 5-9 محطات مفتاحية على المحور بأبعاد من الوصف ونسّق بينها (loft/skin)، ثم فاخص السيلويت الناتج مقابل كل جهة. يتفوق على: البروفايلات الممتدة (سيارات/قوارب/أطراف/جذوع).
4. **خريطة العمق والإزاحة (Depth-Displacement 2.5D→3D)**: عامل الصورة خريطةَ ارتفاعات: ابثق سيلويت المقدمة وأزِح التفاصيل بتدرج رمادي ثم أكمل الجهات الخلفية بمنطق الكائن. يتفوق على: النقوش البارزة والشعارات والوجوه الضحلة.
5. **شبكة البروفايلات المتقاطعة (Model-Sheet Cage)**: ارسم منحنيات سيلويت الجهات (أمامي+جانبي+خلفي كحد أدنى) كورقة تصميم أنمي ثم اشبكها تقاطعياً في قفص ثلاثي واملأه skin. يتفوق على: الشخصيات الكرتونية/الأنمي — طريقة الاستوديوهات التقليدية.
6. **العقد الهندسية الإجرائية (Procedural Geometry Nodes)**: ابنِ بعقد هندسية غير إتلافية وبمنزلقات بارامترية للنسب — حلقات التحسين تصبح تعديل منزلق لا إعادة نمذجة. يتفوق على: ما يحتاج تعديلاً مكثفاً متكرراً.
7. **التشريح والهيكل أولاً (Rig/Anatomy-First)**: للشخصيات: هيكل عظمي بنسب رقمية ← كتل عضلية ← سطح ← ملابس ← ثم اضبط الوضعية على الرِغ لتطابق وضعية الوصف (طبيعية لا منحوتة جامدة). يتفوق على: الشخصيات الموضعية (بطل واقف/مقاتل).
8. **البناء الطبقي (Onion-Layer Build)**: نفّذ طبقات الوصف حرفياً (بشرة ← داخلية ← خارجية ← إكسسوارات) كل طبقة mesh مستقل بسماكة حقيقية، وتحقق من كل طبقة قبل التالية. يتفوق على: الشخصيات الملبسة والمعدات المتعددة الطبقات.
9. **النمذجة الصندوقية بحلقات الحواف (Box Modeling + Edge Loops)**: صندوق ← حلقات حواف ← دفع/سحب رؤوس نحو أهداف رقمية، خطوة لكل جهة من الجهات الست. يتفوق على: الأجسام المركبة متوسطة التعقيد.
10. **الحلقة المغلقة بالمقارنة العكسية (Closed-Loop Reverse-Verification)**: رندر ← قِس الفروقات رقمياً (سيلويت/بكسلات/إحصاءات أشعة) مقابل مرجع الوصف ← حوّل الفروق إلى تصحيحات نمذجة مباشرة ← كرر حتى الانغلاق. مضاعِف يُطبق فوق أي طريقة أعلاه لرفع الدقة إلى أقصاها — ويشمل التهجين (مخرج أداة توليد كأساس يُنقّح ببلندر).

**قاعدة الاختيار السريعة:** جسم مصنّع → 1/3/9 · عضوي/شخصية → 2/5/7/8 · تعديل مكثف → 6 · دقة قصوى → 10 فوق أي طريقة. دوّن في تقريرك أي طريقة استخدمت ولماذا.

## 16-B) Ten distinct image→3D construction methods (English, mandatory)

Analyze the object type FIRST, then pick the deepest-fitting method — when in doubt, A/B two methods on the same object and report the numeric winner:

1. **Parametric Bottom-Up** — decompose into parametric parts (a numeric function per part), assemble in layer order. Wins: hard-surface man-made objects (shoes/machines/buildings/weapons).
2. **Subtractive Sculpting** — solid block larger than target, cut/sculpt down progressively (rough blockout → major cuts → smoothing → detail) with measurement after each step. Wins: organic (faces/rocks/statues/creatures).
3. **Cross-Section Lofting** — 5-9 keyed 2D sections with described dimensions, loft/skin them, then silhouette-check every side. Wins: extended profiles (cars/hulls/limbs/torsos).
4. **Depth-Displacement (2.5D→3D)** — treat the image as a height map: extrude the front silhouette + grayscale displacement, complete the back by object-type logic. Wins: reliefs, emblems, shallow faces.
5. **Model-Sheet Cage** — draw the side silhouettes (front+side+rear minimum) as an anime model sheet, cross-weave them into a 3D cage, skin it. Wins: cartoon/anime characters — the classic studio method.
6. **Procedural Geometry Nodes** — non-destructive node graph with parameter sliders for every ratio; refinement becomes slider-tweaks, not re-modeling. Wins: anything needing heavy iterative adjustment.
7. **Rig/Anatomy-First** — for characters: skeleton with numeric proportions → muscle volumes → surface → clothing → pose the rig to the described stance (natural, not frozen). Wins: posed characters.
8. **Onion-Layer Build** — execute the description's layers literally (skin → inner → outer → accessories), each a real-thickness mesh verified before the next. Wins: clothed characters and layered equipment.
9. **Box Modeling + Edge Loops** — box → edge loops → push/pull vertices toward numeric targets, one pass per side of the six. Wins: mid-complexity composite objects.
10. **Closed-Loop Reverse-Verification** — render → numerically diff (silhouette/pixels/ray stats) against the reference → convert deltas into direct modeling corrections → iterate to closure. A multiplier over any method above for maximum fidelity — includes hybrid (generator-tool output as a base refined in Blender).

**Quick chooser:** man-made → 1/3/9 · organic/character → 2/5/7/8 · heavy iteration → 6 · max fidelity → 10 layered on anything. Always record in your report WHICH method you used and why.
