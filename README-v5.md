# DeepSeek Harness 3D & More (`0.2.1-rc.2` — Zero-Project Clean Edition)

<p align="center"><a href="docs/media/film.mp4"><img src="docs/media/film.webp" alt="Still models come alive, a landscape grows, a farm lives through a day" width="880"></a></p>

<p align="center"><a href="docs/media/film.mp4">Two-minute film with music / فيلم من دقيقتين بالموسيقى</a></p>

A clean, **0-project / 0-leftover** full-power AI Game & 3D Engineering Harness built on **DeepSeek Harness `0.2.1-rc.2`** (pre-built & ready from scratch) — bundling **250 Built-In 3D, 2D & Engineering Tools** (**55 core + 156 advanced 3D [80%] + 39 advanced 2D [20%]** across 12 style-agnostic workbenches + `studio_toolbox` atomic pipeline runner), **286 free GLB models + 848 images** (strictly opt-in with interactive 3D preview + Hide/Delete gallery), headless **Blender 4.5 + Godot 4.7.2 + Three.js + Solarus**, a **5-layer offline programmatic vision engine (`visual_eye`)**, **1M → 5M lossless context loop (`context_loop`)**, **offline PBR/2D painter (`studio_painter`)**, **forensic physics/camera/lighting auditing (`physics_and_camera_audit`)**, and **full live AR / EN / ZH UI localization**.

نسخة نظيفة تماماً (**0 مشاريع / 0 بقايا**) مبنية على نواة **DeepSeek Harness `0.2.1-rc.2`** (جاهزة ومبنية مسبقاً للتشغيل الفوري من الصفر) — تضم **250 أداة مدمجة لـ 3D و2D والهندسة** (**55 أداة نواة + 156 أداة 3D متقدمة [80%] + 39 أداة 2D متقدمة [20%]** عبر 12 ورشة متخصصة ومنسق خطوط `studio_toolbox` بلا أي قيود على أسلوب التصميم)، و**حزمة 286 مجسماً ثلاثي الأبعاد GLB + 848 صورة** (بسياسة ربط اختياري صارمة + معرض GLB كامل مع معاينة 3D تفاعلية والإخفاء والحذف)، ومحركات **Blender 4.5 + Godot 4.7.2 + Three.js + Solarus**، ومحرك **الرؤية البرمجية المحلية بـ 5 طبقات (`visual_eye`) بلا API خارجي**، و**توسيع السياق من 1M إلى 5M (`context_loop`)**، و**الرسام الدقيق (`studio_painter`)**، ومدقق الفيزياء والكاميرا والانعكاسات (`physics_and_camera_audit`)، و**ترجمة فورية كاملة للواجهة والأدوات بالعربية والإنجليزية والصينية (AR / EN / ZH)**.

---

## New in This Version / الجديد في هذه النسخة

- **Animation Studio (`/tools/animate`) / استوديو الحركة:** a still GLB goes in, a rigged one with up to 16 clips comes out: people, four-legged animals, birds, fish, dragons, snakes, insects and objects. The kind is seen from the shape, whatever the file is called, and feet do not slide on the ground. Several models can wait in a queue, and the agent does the same with the tool `auto_animate`. It is the [Auto Animator](tools-suite/animator/ABOUT.md) add-on, run by Blender without a window.
  <br>يدخل مجسم ساكن ويخرج بهيكل عظمي وحتى 16 حركة: بشر، حيوانات بأربع أرجل، طيور، أسماك، تنانين، ثعابين، حشرات، وأشياء. يمكن وضع عدة مجسمات في الطابور، والوكيل يفعل الشيء نفسه من المحادثة بالأداة `auto_animate`.
- **JS Studio you can play in (`/tools/studio`) / استوديو JS تلعب داخله:** models in real size, undo and redo, time of day, clouds, a hero you steer and creatures that wander; export the scene as a page or as Three.js code.
  <br>مجسمات بمقاسها الحقيقي، تراجع وإعادة، وقت اليوم، سحب، بطل تتحكم به ومخلوقات تتجول، وتصدير المشهد صفحةً جاهزة أو كود Three.js.
- **195 tools run from the page / 195 أداة تعمل من الصفحة:** fill in what you like, press one button and see the result in 3D. Trees, rock and houses are now real shapes with colours.
  <br>املأ ما تريد واضغط زرًا واحدًا وشاهد النتيجة مجسمة. الأشجار والصخور والبيوت صارت أشكالًا حقيقية ملوّنة.
- **Rebuilt Tools Hub (`/tools`) / مركز أدوات جديد:** pages in groups, search with `Ctrl K`, 286 models that move in their cards, preview of whole projects on computer, tablet and phone sizes, light and dark, and an amount of motion you choose.
  <br>صفحات مرتبة في مجموعات، بحث بـ `Ctrl K`، و286 مجسمًا يتحرك داخل بطاقته، ومعاينة المشاريع بمقاس الحاسوب واللوحي والهاتف، ومظهر فاتح وداكن، ومقدار حركة تختاره.

---

## Key Capabilities / أبرز القدرات

- **250 Built-In 3D, 2D & Engineering Tools (Zero Design Lock-In):** Expanded from 55 to **250 real executable tools** (**156 new 3D tools [80%]** across 10 specialized 3D workbenches + **39 new 2D tools [20%]** across 2 specialized 2D workbenches + **55 core tools**). Includes an instant binary glTF 2.0 (`.glb`) parametric forge, hydraulic/thermal terrain erosion, Gerstner water & wind shaders, analytic 2-bone Foot-IK & zero-jitter Pacejka vehicle physics, spatial WAV foley/ambience synthesis, MaxRects 2D atlases, 2D dynamic normal maps, 16/47-tile Wang autotiling, 2D raycast shadows, and atomic multi-tool pipeline chaining (`studio_toolbox`) — kept API-safe under the 128-tool cap for every LLM provider.

- **Clean UI inside `More / المزيد / 更多` (Zero Clutter, Zero Duplicates) + Live AR/EN/ZH Localization:** Removed TTS ("استمع للرد"), removed floating dock buttons, and removed duplicate Settings — workspace tools (`3D Assets (GLB Gallery)`, `Build Mode`, `Tools Hub`) live cleanly inside the native `More` menu matching its order and theme tokens, and switch live between English, Arabic, and Chinese.
- **In-App Notifications — Bell Inside Settings (Zero Floating Clutter):** Completion, permission, and stop notifications with a soft WebAudio chime and dismissible RTL toasts. The bell / test / sound control lives inside the Settings header and never floats over the main UI.
- **Strict Opt-In 3D Assets + Standalone 3D GLB Viewer + Full Gallery (Hide & Delete):** The AI **never** uses ready-made local assets on normal prompts unless you explicitly ask for them OR turn ON **Link Assets with AI** inside `More → 3D Assets`. Every GLB opens in a fast local Three.js ACES 3D viewer (`/tools/glb-viewer`, Tools Hub gallery, and 3D Studio) with **Hide** and **Delete** controls — hidden or deleted models are automatically skipped by the AI.
- **`visual_eye` (5-Layer Offline Programmatic Vision — Zero External APIs):** Gives text-only models spatial `6×4` semantic vision, `44×18` color/luma ASCII sight, motion-diff comparison, and forensic defect detection (player sinking below ground, backwards headlight beams, car jitter, blown-out glare, black grass sticks, flat terrain-clipping slabs, mobile HUD overlap) in `<200ms` on laptop CPUs.
- **5M Context Loop + 6-Axis Deep Think (`context_loop`):** Lossless hierarchical checkpoints + BM25 topic recall + pre-build engineering reasoning gate.
- **Offline Studio Painter (`studio_painter`) & World Realism Architect (`world_realism_architect`):** Natural PBR materials (Albedo + Normal + Roughness), water packs, landscapes, architectural facades, cel-shaded sprites, and 10 natural biomes with zero cliché neon bias.
- **Forensic Physics, Lighting & Camera Auditor (`physics_and_camera_audit` + `scene_world_audit`):** Automatically catches `SkinnedMesh` bind-pose ground sinking, unsubdivided `1×1` terrain slabs, `vertexColors × instanceColor` black foliage, inverted headlight cones, AI car steering jitter, cockpit near-clip/pitch bugs, and Windows `%20` path bugs.
- **Quota-Protected Parallel Team & Guardian v4 (`parallel_team` + `tool-guardian`):** Safe `<= 4` concurrent specialist cap + `session.v4.jsonl.zstd` diagnostics + HTTP 402 quota recovery playbooks.

---

## Quick Start / التشغيل السريع

**EN:** Double-click **`START.bat`** (or `تشغيل-الهارنس-v5.bat`). First run on a fresh checkout: installs dependencies, generates local config, auto-downloads Godot 4.7.2 (~180MB) + Blender 4.5 LTS (~350MB) once, then starts on port **3060**. Requirements: Node.js 22+ and pnpm.

**macOS / Linux:** run `./START.sh`; install Blender and Godot yourself. — شغّل `./START.sh`، وثبّت Blender وGodot بنفسك.

**AR:** انقر مرتين على **`START.bat`** (أو `تشغيل-الهارنس-v5.bat`). أول تشغيل لنسخة نظيفة: يثبّت المكتبات، يولّد الإعداد المحلي، وينزّل تلقائياً Godot 4.7.2 (~180MB) وBlender 4.5 LTS (~350MB) لمرة واحدة فقط — ثم يشغّل الخادم على المنفذ **3060** ويفتح المتصفح تلقائياً. المتطلبات: Node.js 22+ وpnpm فقط.

| | EN | AR |
|---|---|---|
| Main UI | http://127.0.0.1:3060 | الواجهة الرئيسة |
| Tools Hub | http://127.0.0.1:3060/tools | مركز الأدوات |
| Animation Studio | http://127.0.0.1:3060/tools/animate | استوديو الحركة |
| JS Studio | http://127.0.0.1:3060/tools/studio | استوديو JS |
| Godot Studio | http://127.0.0.1:3060/tools/godot | استوديو Godot |

---

## Zero-Project Guarantee / ضمان البداية من الصفر

This repository ships with **zero user game projects**, **zero session logs**, **zero saved API keys/secrets**, and **local assets unlinked by default (`linked: false`)** — ready to clone and build cleanly from scratch.

---

## License / الترخيص

MIT for the harness code. Blender (GPL) and Godot (MIT) are invoked as external programs — no GPL code included. The bundled free CC0/CC-BY asset pack is provided for opt-in use.
