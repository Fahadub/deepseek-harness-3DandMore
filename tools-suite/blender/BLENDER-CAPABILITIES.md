# كتاب قدرات Blender 4.5 الاحترافي — Blender 4.5 Engineering Bible (bpy / bmesh / GLB)

> المحرك المدمج جاهز للعمل الصامت (headless): `tools-suite/blender/blender.exe` (Blender 4.5.x).
> هذا الدليل المرجعي مُصمّم ليتمكّن **أي نموذج ذكاء اصطناعي** من بناء مجسمات ومشاهد وريغ وأنيميشن ومواد PBR جاهزة للألعاب بدقة استوديو ومن أول محاولة بدون أخطاء API قديمة.

---

## 1) التغييرات الحرجة في Blender 4.5 API (مقارنةً بـ Blender 3.x) — اقرأ قبل كتابة سطر واحد

أكثر أخطاء النماذج شيوعاً تأتي من استدعاء خصائص محذوفة من Blender 3.x. التزم بقواعد 4.5 التالية:

1. **محرك الرندر EEVEE**:
   - استخدم `scene.render.engine = 'BLENDER_EEVEE_NEXT'` (وليس `'BLENDER_EEVEE'` الذي أُزيل في 4.2+).
   - عند الحاجة لظلال/انعكاسات واقعية بدون GPU استخدم `'CYCLES'` مع `scene.cycles.device = 'CPU'` و`scene.cycles.use_denoising = False` (سريع في الرأس الصامت).
2. **لا وجود لـ `mesh.use_auto_smooth` في 4.1+**:
   - أُزيل `mesh.use_auto_smooth` و`mesh.auto_smooth_angle` نهائياً.
   - البديل الصحيح في 4.5:
     - `bpy.ops.object.shade_smooth()` أو `mesh.polygons.foreach_set('use_smooth', [True]*len(mesh.polygons))`
     - للحواف الحادة (hard-surface): أضف معدّل `EDGE_SPLIT` (`mod = obj.modifiers.new("SmoothAngle", 'EDGE_SPLIT'); mod.split_angle = math.radians(35); mod.use_edge_angle = True`) أو استخدم `asset_pipeline` بعملية `shade_smooth`.
3. **منافذ `Principled BSDF` في Blender 4.x**:
   - `"Subsurface"` أصبحت `"Subsurface Weight"` و`"Subsurface Scale"`.
   - `"Specular"` أصبحت `"Specular IOR Level"`.
   - `"Emission"` أصبحت `"Emission Color"` + `"Emission Strength"` (اضبط القوة > 0 ليظهر التوهج).
   - `"Transmission"` أصبحت `"Transmission Weight"`.
   - `"Clearcoat"` أصبحت `"Coat Weight"` و`"Coat Roughness"`.
   - `"Sheen"` أصبحت `"Sheen Weight"` و`"Sheen Roughness"`.
4. **مصفوفات وتحديث المشهد**:
   - استدعِ `bpy.context.view_layer.update()` بعد تغيير `location`/`rotation`/`scale` قبل قراءة `obj.matrix_world` أو `obj.bound_box`.
   - ضرب المصفوفات في Blender 2.8–4.5 هو العامل `@` (وليس `*`): `world_pt = obj.matrix_world @ Vector(corner)`.
5. **تصدير glTF / GLB (`bpy.ops.export_scene.gltf`)**:
   - `export_format='GLB'`, `export_yup=True`, `export_apply=False` (طبّق التحويلات بوعي أو احفظ الهيكل العظمي أولاً)، `export_materials='EXPORT'`, `export_texcoords=True`, `export_normals=True`, `export_animations=True`.
   - لا تستخدم معاملات ملغاة مثل `export_colors` القديمة في 4.x (تمت استبدالها بـ `export_attributes=True`).

---

## 2) دورة العمل الهندسية الكاملة في هذا الهارنس (Build → Inspect → Render → Pipeline)

1. **`blender_code`**: بناء المجسم بـ `bpy`/`bmesh` مع مواد PBR وUV وإضاءة أو ريغ وتصدير GLB داخل مساحة العمل.
2. **`asset_inspect`**: فحص X-Ray رقمي للملف الناتج بدون فتح الواجهة — يعيد:
   - الأبعاد بالمتر (`bounds_m`: العرض × العمق × الارتفاع)، ارتفاع القاعدة عن الصفر (`pivot_floor_offset_m`)،
   - عدد المثلثات والرؤوس (`triangles`, `vertices`)،
   - الهيكل العظمي والعظام (`armatures`, `bones`)، ومقاطع الأنيميشن (`actions` + `duration_s`)،
   - المواد PBR والقوام والـ UVs ومجسمات التصادم (`-col`/`-convcol`)،
   - قائمة تحذيرات الجاهزية (`warnings`: مقياس غير مطبق، مثلثات عالية، نقص UVs، تطفو فوق الأرض).
3. **`blender_turntable`**: رندر ورقة تواصل 2×2 بدقة استوديو (أمام / يمين / خلف / ثلاثي-أرباع) بإضاءة ثلاثية النقاط وتأطير تلقائي للتحقق البصري من 360° وتكرار التحسين.
4. **`asset_pipeline`**: معالجة غير إتلافية تحفظ المصدر الأصلي وتخرج GLB جاهزاً للمحرك عبر العمليات المتاحة:
   - `apply_transforms` — تصفير الدوران والمقياس مع الحفاظ على الموضع.
   - `rotate {axis, degrees}` — تصحيح اتجاه المقدمة (`+Y` أو `-Y` في Blender → `+Z` في المحركات).
   - `normalize_size {fit_m}` — تطبيع أكبر بُعد إلى المقاس البشري الصحيح بالمتر.
   - `center_xy` — توسيط الأصل أفقياً (X/Y) حول نقطة الأصل.
   - `origin_to_floor` — تثبيت أدنى نقطة تماماً على `Z=0` (أرضية `Y=0` بعد تصدير glTF).
   - `merge_by_distance {distance}` — لحام الرؤوس المكررة (للمجسمات الثابتة).
   - `recalc_normals` — توحيد اتجاه الوجوه للخارج (يصلح الأسطح الشفافة/المقلوبة).
   - `shade_smooth {angle_deg}` — تنعيم احترافي يحفظ الحواف الحادة.
   - `decimate {ratio}` — تقليل المثلثات لـ LOD (للمجسمات الثابتة فقط؛ مرفوض تلقائياً على المجسمات المجهزة بعظام).
   - `pack_textures` — تضمين كل الصور الخارجية داخل GLB.
   - `collision {ratio, suffix}` — يجب أن تكون الأخيرة: تضيف شبكة تصادم `-col` أو `-convcol` (Godot).

---

## 3) نمذجة نظيفة بـ `bmesh` (سريعة، دقيقة، بلا أعطال سياق)

استخدام `bmesh` أسرع 10× وأكثر موثوقية من `bpy.ops.mesh.*` في الوضع الصامت (لا يعتمد على `context.active_object` ولا على وضع Edit Mode):

```python
import bpy, bmesh, math
from mathutils import Matrix, Vector

bpy.ops.wm.read_factory_settings(use_empty=True)

def make_mesh(name, build_fn, mat=None):
    mesh = bpy.data.meshes.new(name + "_Mesh")
    bm = bmesh.new()
    build_fn(bm)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()
    mesh.polygons.foreach_set("use_smooth", [True] * len(mesh.polygons))
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    if mat:
        obj.data.materials.append(mat)
    return obj

# مثال: عمود مع قاعدة مشطوفة (Bevel) بـ bmesh
def build_pillar(bm):
    bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=24, radius1=0.45, radius2=0.38, depth=3.0, matrix=Matrix.Translation((0, 0, 1.5)))
    bmesh.ops.bevel(bm, geom=list(bm.edges), offset=0.02, segments=2, affect='EDGES', clamp_overlap=True)
```

### قواعد النمذجة الهندسية للـ Hard-Surface والعضوي:
- **السماكة الحقيقية**: لا تترك جدراناً أو قماشاً بسماكة صفرية؛ أضف `SOLIDIFY` (0.015–0.15م) أو ابنِ الحجم المغلق.
- **الحواف المشطوفة (Bevel)**: لا توجد زاوية 90° حادة في الواقع؛ أضف شطفاً طفيفاً (`0.004–0.02م`) ليلتقط الضوء ويظهر واقعياً في Godot وThree.js.
- **التجميع تحت جذر واحد (Asset Root)**: اربط كل القطع الفرعية تحت `Empty` باسم واضح (`AssetRoot`) ليصبح التحجيم والتحريك والتصادم موحداً.
- **الـ UV الإجباري للقوام**: استخدم `Smart UV Project` أو `Cube Project` في وضع Edit أو أنشئ طبقة UV بـ `bm.loops.layers.uv.verify()` قبل تصدير GLB لأي مجسم يحمل خامة صورة.

---

## 4) مواد PBR متوافقة 100% مع glTF / Godot 4.7 / Three.js

تصدير glTF 2.0 يقرأ مباشرة مداخل `Principled BSDF` التالية (و**لا** يصدّر العقد الإجرائية مثل `Noise Texture` ما لم تُخبَز إلى صورة أو تُبسّط):

- **المقبول تلقائياً في glTF**:
  - `Base Color` (لون ثابت أو `Image Texture` بـ sRGB)
  - `Metallic` (قيمة 0..1 أو خريطة قناة B من ORM)
  - `Roughness` (قيمة 0..1 أو خريطة قناة G من ORM)
  - `Normal` (`Image Texture` بـ `Non-Color` → عقدة `Normal Map` → `Normal`)
  - `Emission Color` + `Emission Strength`
  - `Alpha` + `mat.blend_method` / الشفافية
- **توليد خريطة إجرائية داخلية بدون ملفات خارجية (Procedural Pixel Image)**:
  إذا أردت خامة خشب/حجر/معدن متماسكة تظهر في Godot وThree.js بدون Baking ثقيل، ارسم مصفوفة RGBA بـ Python مباشرة في `bpy.data.images.new("Albedo", width=512, height=512)` ثم `img.pixels = flat_rgba` ثم `img.pack()` وربطها بعقدة `ShaderNodeTexImage`! تعمل هذه الحيلة في 0.1 ثانية وتُصدّر مضمنة 100% داخل GLB.

```python
def make_pbr_mat(name, base_color=(0.7, 0.7, 0.7, 1.0), metallic=0.0, roughness=0.5, emission=None, emission_strength=0.0):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = base_color
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = roughness
    if emission is not None and emission_strength > 0:
        bsdf.inputs["Emission Color"].default_value = emission
        bsdf.inputs["Emission Strength"].default_value = emission_strength
    return mat
```

---

## 5) الريغ والهيكل العظمي والأنيميشن متعدد المقاطع (Godot & Three.js Ready)

1. **مقياس موحد**: يجب أن يكون مقياس الـ Armature والـ Mesh يساوي `(1, 1, 1)` تماماً قبل الربط والتصدير.
2. **اصطلاح أسماء العظام البشري (Humanoid Bone Naming)**:
   `Hips` → `Spine` → `Chest` → `Neck` → `Head`, `Shoulder.L/.R` → `UpperArm.L/.R` → `LowerArm.L/.R` → `Hand.L/.R`, `UpperLeg.L/.R` → `LowerLeg.L/.R` → `Foot.L/.R` → `Toe.L/.R`.
3. **تصدير عدة حركات في ملف GLB واحد (Idle, Walk, Run, Attack, Die)**:
   - أنشئ `Action` لكل حركة واضبط مفاتيحها (`keyframe_insert` على `pose.bones[name].rotation_quaternion` أو `rotation_euler` / `location`).
   - **خطوة إلزامية في Blender 4.5**: احفظ كل `Action` كـ **NLA Track** (`track = rig.animation_data.nla_tracks.new(); track.name = act.name; track.strips.new(act.name, int(act.frame_range[0]), act)`), مع `export_animation_mode='NLA_TRACKS'` أو `'ACTIONS'`.
   - اجعل أول إطار وآخر إطار متطابقين في الحركات الدورية (`Idle`, `Walk`, `Run`) لتجنب القفزة (loop seam).
4. **اتجاه المقدمة**:
   - في Blender صمّم الشخصية تواجه **`-Y`** (حتى تصبح **`+Z`** أو **`-Z`** منظماً حسب المحرك عند تفعيل `export_yup=True`).
   - سجّل `facingOffset` في تقرير التسليم أو `scene.json`.

---

## 6) التصادم والـ LOD وميزانية المثلثات للألعاب

| فئة الأصل | ميزانية المثلثات (Desktop) | ميزانية المثلثات (Mobile/Web) | نوع التصادم |
|---|---:|---:|---|
| عنصر صغير (عملة/سلاح/أداة) | 300 – 2,500 | 150 – 1,000 | Box / Convex (`-convcol`) |
| شخصية بطل / NPC | 6,000 – 25,000 | 2,500 – 8,000 | Capsule في المحرك |
| مركبة / طائرة | 8,000 – 30,000 | 3,000 – 10,000 | Convex مركب (`-convcol`) |
| مبنى / بيئة ثابتة | 2,000 – 20,000 | 1,000 – 8,000 | Static Trimesh (`-col`) |
| شجرة / نبات متكرر | 400 – 2,500 | 150 – 800 | Cylinder/Capsule على الجذع |

- **قاعدة Godot 4 للتصادم التلقائي عند استيراد GLB**:
  - `-col` = `StaticBody3D` + `ConcavePolygonShape3D` (ممتاز للمباني والتضاريس الثابتة).
  - `-convcol` = `StaticBody3D` + `ConvexPolygonShape3D` (أسرع وأكثر استقراراً للصناديق والصخور والمركبات).
  - `-colonly` / `-convcolonly` = شبكة تصادم غير مرئية (الأفضل للدقة مع الحفاظ على شبكة العرض عالية التفاصيل).

---

## 7) Quick English Reference (Blender 4.5 Rules for Any AI Model)

- Always start headless scripts with `bpy.ops.wm.read_factory_settings(use_empty=True)`.
- Engine: `'BLENDER_EEVEE_NEXT'` (Blender 4.2+ removed `'BLENDER_EEVEE'`) or `'CYCLES'` CPU fallback.
- Never access `mesh.use_auto_smooth` (removed in 4.1+). Use `foreach_set('use_smooth', ...)` + `EDGE_SPLIT` modifier or `asset_pipeline`'s `shade_smooth` op.
- Blender 4.x Principled BSDF sockets: `"Base Color"`, `"Metallic"`, `"Roughness"`, `"IOR"`, `"Alpha"`, `"Normal"`, `"Subsurface Weight"`, `"Specular IOR Level"`, `"Coat Weight"`, `"Transmission Weight"`, `"Emission Color"`, `"Emission Strength"`.
- Always run `asset_inspect` after export to verify meters, floor alignment (`pivot_floor_offset_m == 0`), triangle budget, UVs, armatures, and actions.
- Always run `blender_turntable` to visually inspect all 4 angles (`front`, `right`, `back`, `hero_3q`) before shipping a hero model.

---

## 8) ترسانة أدوات Blender 10x الجاهزة بضغطة واحدة (Studio Automation Tools)

1. **`blender_pbr_bake`**: توليد 3 خرائط PBR حقيقية قابلة للتكرار (`Albedo sRGB + Roughness + Tangent Normal Map`) ومضمنة داخل GLB لـ 12 مادة احترافية (`wood`, `stone`, `brick`, `metal_brushed`, `metal_rusted`, `asphalt`, `grass_ground`, `sand_desert`, `fabric_cloth`, `marble`, `concrete`, `sci_fi_panel`) مع توليد Box UVs تلقائياً عند غيابها — تعمل 100% بلا إنترنت وتظهر فائقة الواقعية في Godot 4.7 وThree.js!
2. **`blender_rig_animate`**:
   - وضع `humanoid`: يبني تلقائياً هيكلاً عظمياً بـ **19 عظمة قياسية** مطابقة لمقاسات أي شخصية ثابتة + أوزان ناعمة مضمونة بلا أخطاء `bone heat` + **7 حركات NLA دورية** (`Idle`, `Walk`, `Run`, `Jump`, `Attack`, `Hit`, `Die`) مصدرة في GLB واحد جاهز لـ `AnimationTree` و`AnimationMixer`.
   - وضع `prop`: يحرك الأبواب والصناديق والعجلات والأجنحة والمدافع والعملات (`door_open`, `chest_open`, `wheel_spin`, `hover_bob`, `turret_recoil`, `wing_flap`, `spin_collectible`).
3. **`auto_animate`** (إضافة Auto Animator داخل `tools-suite/animator`): يحوّل **أي مجسم ساكن جاهز** إلى مجسم متحرك.
   - يعرف النوع من الشكل نفسه، والاسم مجرد تلميح (إنسان، حيوان رباعي، طائر، تنين، حشرة طائرة، ثعبان، سمكة، عنكبوت، كتلة لينة، غرض)، ويلائم الهيكل مع الجسم الحقيقي بوضعيات T وA والذراعين المثنيتين وحتى مجسم مصنوع وهو يركض، ويصنع حتى **16 حركة** (وقوف، مشي، ركض، قفز، كلام، تلويح، رقص، عمل، صيد، هجوم، سقوط…).
   - القدم لا تنزلق في المشي والجري إذا تحرك المجسم بسرعة الحركة المكتوبة في الملف (`speed`).
   - يفحص كل حركة: تمزق الجلد وتداخل الأعضاء والتصاق القدم بالأرض؛ الحركة التي لا تنجح تُخفَّف أو تُستبعد.
   - المجسم الثقيل يصبح نسخة خفيفة للألعاب، والخفيف يحتفظ بشبكته وخاماته. الناتج ينظر إلى ‎+Z‎ ويقف على الأرض، والملف الأصلي لا يتغير.
   - **أيهما تختار؟** للكائنات والشخصيات الجاهزة: `auto_animate`. للأبواب والصناديق والعجلات والمدافع: `blender_rig_animate` بوضع `prop`.
4. **`blender_lod_pack`**: يولّد من أي مجسم حزمة إنتاج كاملة بضغطة واحدة: `LOD0.glb` + `LOD1.glb` + `LOD2.glb` + `collider.glb` (`-convcol`/`-col`) + `manifest.json` بمسافات التبديل الجاهزة لـ Godot `visibility_range` وThree.js `THREE.LOD` (ويحفظ المجسمات المجهزة بعظام بأمان على LOD0).

---

## 9) حلقة الرؤية وبناء الهيكل وضبط المضلعات والدقة المغلقة (Vision + Topology + Poly-Precision Loop)

للوصول إلى **دقة مليمترية وهياكل رباعية (Quads) نظيفة وميزانية مضلعات مضبوطة** لكل مجسم:

1. **مكتبة `dsh` المدمجة تلقائياً داخل `blender_code`** (متاحة مباشرة دون import إضافي):
   - `dsh.loft_sections(name, sections, segments=24, cap_ends=True, smooth=True, mat=None)`: بناء هياكل عضوية/مصنّعة (سيارات، أحذية، أطراف، أجسام) من مقاطع عرضية برباعيات Quads نظيفة.
   - `dsh.lathe_profile(name, profile_rz, segments=32)`: دوران مقاطع متماثلة (عجلات، أعمدة، خوذ، فوهات، أوانٍ).
   - `dsh.symmetric_part(obj, axis='X')`: قص ومرآة ولحام منتصف بتناظر `0.0mm`.
   - `dsh.boolean_cut(target, cutter, operation='DIFFERENCE')`: قص Hard-Surface دقيق بـ `EXACT` مع تنظيف تلقائي.
   - `dsh.bevel_hard_edges(obj, width=0.008, segments=2, angle_deg=35)`: شطف الحواف الحادة فقط لالتقاط الإضاءة بواقعية.
   - `dsh.measure(obj)`: قياس فوري للأبعاد بالمتر والمثلثات والرباعيات والـ N-gons والتناظر بالمليمتر.
2. **الأشعة المقطعية للهيكل `mesh_topology_audit`**:
   - تقيس `quad_pct`, `tri_pct`, `ngon_pct`, الحواف غير المتماسكة `non_manifold_edges`, الجزر المنفصلة (الأجزاء الطافية)، خطأ التناظر عبر `KDTree` بالمليمتر (`max_asymmetry_mm`), و**10 شرائح قياس مقطعية** (`caliper_slices_m`) من 0% إلى 100% ارتفاع.
3. **ضبط المضلعات وصقل الهيكل `mesh_retopo_sculpt`**:
   - `poly_budget {target_tris}`: يصل لعدد المثلثات المستهدف بدقة مع حماية UVs.
   - `quad_remesh {target_faces | voxel_size_m}`: إعادة بناء سطح متجانس + تنعيم.
   - `hard_surface_polish {bevel_m, split_angle_deg}`: شطف حواف + `Weighted Normals` + تنظيف `N-gons`.
   - `enforce_symmetry {axis}`: فرض تناظر ثنائي `<0.1mm`.
   - `clean_topology`: إزالة الرؤوس السائبة والمضاعفة والوجوه الصفرية وسد الثقوب الصغيرة وتثليث `N-gons`.
4. **الرؤية التشخيصية ومطابقة المرجع**:
   - `blender_turntable`: وضع `ortho_6` (6 جهات متعامدة بلا تشويه منظوري)، `wireframe` (كشف تدفق المضلعات)، `diagnostic` (`Beauty + Wireframe + World Normals + Silhouette Mask`).
   - `render_audit(mode="shape_match", image=<رندر>, compare_with=<مرجع>)`: يقيس `silhouette_iou_pct`, `contour_f1_pct`, `aspect_delta_pct`, توزيع الكتلة في الأثلاث الثلاثة، التناظر، ويعيد توجيهات تصحيح رقمية فورية!
5. **الاقتراب من دقة Meshy AI وTripo AI (`blender_studio_detail`)**:
   - يحوّل المجسم الإجرائي إلى مجسم غني بالتفاصيل: إزاحة سطحية دقيقة (`micro_relief`) + حساب **Ambient Occlusion** حقيقي بـ 12 شعاع `BVHTree` + **Curvature Cavity Dirt & Edge-Wear** مخبوزة في `COLOR_0` ومضروبة مع خامات PBR طبيعية مضمنة (`stone_carved`, `organic_sculpt`, `aged_wood`, `painted_metal`, `weathered_armor`, `desert_sandstone`, `foliage_bark`, `architecture_plaster`, `ceramic_cloth`).



