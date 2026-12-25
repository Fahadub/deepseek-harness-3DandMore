/**
 * Chat page: the build modes with the instruction that each one sends to the agent, in the
 * three languages. Names of engines and tools stay as they are.
 */
window.__DSH_BUILD_MODES = {
  ar: {
    three: {
      name: "three.js",
      title: "بناء بـ three.js",
      desc: "لعبة ويب 3D كاملة بالمكتبة المحلية — تعمل بالمتصفح فوراً، مع فيزياء دقيقة وتدقيق تلقائي عبر physics_and_camera_audit وvisual_eye وgame_playtest",
      prompt: "MODE-READY: وضع three.js مُفعّل — لا تبدأ البناء الآن — ابنِ اللعبة كتطبيق ويب كامل بمكتبة three.js المحلية (انسخ الإضافات المطلوبة فقط من tools-suite/three واتبع كتاب CAPABILITIES.md وuniversal-game-architecture.md). تتوفر لديك ترسانة 250 أداة مرنة بلا قيود تصميم عبر studio_toolbox وورش 3D/2D الـ12 (156 أداة 3D + 39 أداة 2D). لا تستخدم الأصول الجاهزة (local_assets) إلا إذا طلبها المستخدم صراحةً أو فعّل «ربط الأصول 3D» من قائمة المزيد؛ افحص المجسمات بـ asset_inspect وتحقق بـ physics_and_camera_audit وvisual_eye وgame_playtest. الشخصيات والكائنات الساكنة حرّكها بأداة auto_animate ثم شغّل حركاتها كما يذكر حقل usage.",
    },
    godot: {
      name: "Godot 4.7",
      title: "بناء بـ Godot 4.7",
      desc: "مشروع لعبة كامل 2D/3D بـ GDScript أو C# يفتح بالمحرر بلا أخطاء — وفق كتاب GODOT-CAPABILITIES مع التحقق عبر godot_verify",
      prompt: "MODE-READY: وضع Godot 4.7 مُفعّل — لا تبدأ البناء الآن — ابنِ مشروع Godot 4.x كاملاً يفتح بالمحرر بلا أخطاء وفق كتاب GODOT-CAPABILITIES وuniversal-game-architecture.md (هيكل project.godot/scenes/scripts/assets، GDScript أو C#، مقاسات مترية واقعية، واجهة عربية RTL). لا تستخدم الأصول الجاهزة (local_assets) إلا إذا طلبها المستخدم صراحةً أو فعّل «ربط الأصول 3D» من قائمة المزيد؛ وتحقق عبر godot_verify. الشخصيات والكائنات الساكنة حرّكها بأداة auto_animate ثم شغّل حركاتها كما يذكر حقل usage.",
    },
    blender: {
      name: "Blender 4.5",
      title: "نمذجة وتجهيز بـ Blender 4.5",
      desc: "بناء مجسمات 3D احترافية، خامات PBR، هياكل عظمية وحركة (Rig/NLA)، فحص عبر asset_inspect وتصوير 360° عبر blender_turntable",
      prompt: "MODE-READY: وضع Blender 4.5 مُفعّل — لا تبدأ البناء الآن — اتبع كتاب tools-suite/blender/BLENDER-CAPABILITIES.md بدقة (توافق API 4.5: BLENDER_EEVEE_NEXT ومقابس Principled BSDF الحديثة). ابنِ المجسمات أو الهياكل العظمية بـ blender_code، افحص الأبعاد والـUVs والمواد بـ asset_inspect، صوّر 4 زوايا بـ blender_turntable لمراجعة الجودة بصرياً قبل التصدير النظيف إلى GLB. الشخصيات والكائنات الساكنة حرّكها بأداة auto_animate ثم شغّل حركاتها كما يذكر حقل usage.",
    },
    mixed: {
      name: "Blender + Godot + three.js",
      title: "مزج المحركين معاً (Blender + Godot + three.js)",
      desc: "معاينة وواجهة ويب بـ three.js + لعبة كاملة بـ Godot — بنفس الأصول الموحدة المفحوصة والمعالجة بـ Blender",
      prompt: "MODE-READY: وضع المزيج مُفعّل — لا تبدأ البناء الآن — three.js + Godot + Blender: قرّر لكل مكوّن الأنسب: المعاينة والواجهات والعارض الفوري بـ three.js، واللعبة الفعلية مشروع Godot كامل، مع أصول موحدة مفحوصة بـ asset_inspect ومعالجة بـ asset_pipeline في Blender. لا تستخدم الأصول الجاهزة إلا إذا طلبها المستخدم أو فعّل ربط الأصول. انتظر وصف اللعبة من العميل. الشخصيات والكائنات الساكنة حرّكها بأداة auto_animate ثم شغّل حركاتها كما يذكر حقل usage.",
    },
    rpg2d: {
      name: "2D / RPG (Godot 2D / Solarus Lua)",
      title: "بناء لعبة 2D / RPG (Godot 2D أو Solarus Lua)",
      desc: "خرائط بلاطات TileMapLayer، شخصيات متحركة، حوارات NPC، نظام قتال ومهام وحقيبة ومتاجر بـ Godot 2D أو Solarus Lua",
      prompt: "MODE-READY: وضع 2D / RPG مُفعّل — لا تبدأ البناء الآن — ابنِ لعبة 2D/RPG كاملة بـ Godot 2D (TileMapLayer، AnimatedSprite2D، حوارات NPC، قتال، مهام، حقيبة، حفظ) أو Solarus Lua (SOLARUS-CAPABILITIES.md) حسب الطلب، بواجهة عربية RTL ودون استخدام الأصول الجاهزة إلا بطلب صريح أو عند تفعيل ربط الأصول.",
    },
    off: {
      name: "",
      title: "إلغاء وضع البناء (الوضع الذكي الشامل)",
      desc: "يختار الوكيل المحرك واللغة الأنسب تلقائياً (Godot / three.js / Blender / Solarus / Unity / Unreal / Phaser / Python)",
      prompt: "أُلغي وضع البناء المحدد — عد لاختيار المحرك واللغة الأنسب تلقائياً حسب طلبي في كل مرة.",
    },
  },
  en: {
    three: {
      name: "three.js",
      title: "Build with three.js",
      desc: "Complete 3D web game using the local bundled three.js — runs instantly in browser with accurate physics and automated checks via physics_and_camera_audit, visual_eye & game_playtest",
      prompt: "MODE-READY: three.js mode active — do NOT start building yet — build the game as a full web app with local bundled three.js (copy only needed addons from tools-suite/three and follow CAPABILITIES.md & universal-game-architecture.md). You have 250 style-agnostic 3D/2D/Engineering tools via studio_toolbox & the 12 workbenches (156 3D + 39 2D). Do NOT use local_assets unless the user explicitly asks or enables the 3D Assets link in More; inspect meshes with asset_inspect and verify via physics_and_camera_audit, visual_eye & game_playtest. Give still characters and creatures a skeleton and clips with auto_animate, then play them as its usage field says.",
    },
    godot: {
      name: "Godot 4.7",
      title: "Build with Godot 4.7",
      desc: "Complete 2D/3D Godot 4.x project in GDScript or C# that opens cleanly in the editor — follows GODOT-CAPABILITIES and verifies via godot_verify",
      prompt: "MODE-READY: Godot 4.7 mode active — do NOT start building yet — build a complete error-free Godot 4.x project following GODOT-CAPABILITIES & universal-game-architecture.md (project.godot/scenes/scripts/assets, GDScript or C#, realistic metric scale). Do NOT use local_assets unless the user explicitly asks or enables the 3D Assets link in More; verify via godot_verify. Give still characters and creatures a skeleton and clips with auto_animate, then play them as its usage field says.",
    },
    blender: {
      name: "Blender 4.5",
      title: "Model & Rig with Blender 4.5",
      desc: "Craft detailed 3D models, PBR materials, and Rig/NLA animations — inspect with asset_inspect and render 360° views with blender_turntable",
      prompt: "MODE-READY: Blender 4.5 mode active — do NOT start building yet — follow tools-suite/blender/BLENDER-CAPABILITIES.md strictly (Blender 4.5 API: BLENDER_EEVEE_NEXT and modern Principled BSDF sockets). Build meshes/rigs with blender_code, inspect dimensions/UVs/materials with asset_inspect, and verify 4 views with blender_turntable before exporting clean GLB. Give still characters and creatures a skeleton and clips with auto_animate, then play them as its usage field says.",
    },
    mixed: {
      name: "Blender + Godot + three.js",
      title: "Hybrid Pipeline (Blender + Godot + three.js)",
      desc: "Web preview & UI in three.js + full game in Godot — sharing unified GLB assets inspected and processed in Blender",
      prompt: "MODE-READY: Hybrid mode active — do NOT start building yet — three.js + Godot + Blender: use three.js for live web preview/UI and Godot for the full game, sharing unified assets checked with asset_inspect and processed with asset_pipeline in Blender. Do NOT use ready-made local_assets unless requested or linked. Wait for the game description. Give still characters and creatures a skeleton and clips with auto_animate, then play them as its usage field says.",
    },
    rpg2d: {
      name: "2D / RPG (Godot 2D / Solarus Lua)",
      title: "Build 2D / RPG (Godot 2D or Solarus Lua)",
      desc: "TileMapLayer worlds, AnimatedSprite2D characters, NPC dialogue, combat, quests, inventory & shops built with Godot 2D or Solarus Lua",
      prompt: "MODE-READY: 2D / RPG mode active — do NOT start building yet — build a complete 2D/RPG with Godot 2D (TileMapLayer, AnimatedSprite2D, NPC dialogue, combat, quests, inventory, save) or Solarus Lua (SOLARUS-CAPABILITIES.md). Do NOT use local_assets unless explicitly requested or linked.",
    },
    off: {
      name: "",
      title: "Disable Build Mode (Smart Auto Mode)",
      desc: "Agent automatically selects the best engine and language (Godot / three.js / Blender / Solarus / Unity / Unreal / Phaser / Python)",
      prompt: "Build Mode disabled — automatically choose the best engine and language for each request.",
    },
  },
  zh: {
    three: {
      name: "three.js",
      title: "使用 three.js 构建",
      desc: "使用本地内置 three.js 构建完整 3D 网页游戏 — 浏览器即刻运行，具备精确物理，并通过 physics_and_camera_audit、visual_eye 与 game_playtest 自动检验",
      prompt: "MODE-READY: 已启用 three.js 模式 — 请先等待需求不要立刻构建 — 使用本地内置 three.js 构建完整网页 3D 游戏（仅从 tools-suite/three 复制所需模块，遵循 CAPABILITIES.md 与 universal-game-architecture.md）。可通过 studio_toolbox 及 12 个工作台自由调用 250 项无风格束缚的 3D/2D 工具（156 项 3D + 39 项 2D）。除非用户明确要求或在「更多」中启用 3D 资产链接，否则不要使用 local_assets；使用 asset_inspect 检查模型并通过 physics_and_camera_audit、visual_eye 和 game_playtest 验证。 静态角色与生物请用 auto_animate 生成骨架与动画，并按其 usage 字段播放。",
    },
    godot: {
      name: "Godot 4.7",
      title: "使用 Godot 4.7 构建",
      desc: "使用 GDScript 或 C# 构建完整 2D/3D Godot 4.x 项目，编辑器零报错打开 — 遵循 GODOT-CAPABILITIES 并通过 godot_verify 验证",
      prompt: "MODE-READY: 已启用 Godot 4.7 模式 — 请先等待需求不要立刻构建 — 遵循 GODOT-CAPABILITIES 与 universal-game-architecture.md 构建完整无报错的 Godot 4.x 项目（project.godot/scenes/scripts/assets、GDScript 或 C#、真实公制比例）。除非用户明确要求或启用 3D 资产链接，否则不要使用 local_assets；通过 godot_verify 验证。 静态角色与生物请用 auto_animate 生成骨架与动画，并按其 usage 字段播放。",
    },
    blender: {
      name: "Blender 4.5",
      title: "使用 Blender 4.5 建模与绑定",
      desc: "打造专业 3D 模型、PBR 材质与 Rig/NLA 骨骼动画 — 通过 asset_inspect 检测并用 blender_turntable 渲染 360° 视图",
      prompt: "MODE-READY: 已启用 Blender 4.5 模式 — 请先等待需求不要立刻构建 — 严格遵循 tools-suite/blender/BLENDER-CAPABILITIES.md（Blender 4.5 API：BLENDER_EEVEE_NEXT 与新版 Principled BSDF 接口）。使用 blender_code 建模绑定，用 asset_inspect 检查尺寸/UV/材质，用 blender_turntable 渲染四视图核验后再导出干净的 GLB。 静态角色与生物请用 auto_animate 生成骨架与动画，并按其 usage 字段播放。",
    },
    mixed: {
      name: "Blender + Godot + three.js",
      title: "混合引擎管线（Blender + Godot + three.js）",
      desc: "three.js 负责网页预览与界面 + Godot 构建完整游戏 — 共用经 Blender 检测与处理的统一 GLB 资产",
      prompt: "MODE-READY: 已启用混合模式 — 请先等待需求不要立刻构建 — three.js + Godot + Blender：three.js 负责网页预览与界面，Godot 构建完整游戏，共用经 asset_inspect 与 asset_pipeline 在 Blender 中处理的统一资产。除非明确要求或启用资产链接，否则不要使用现成 local_assets。 静态角色与生物请用 auto_animate 生成骨架与动画，并按其 usage 字段播放。",
    },
    rpg2d: {
      name: "2D / RPG (Godot 2D / Solarus Lua)",
      title: "构建 2D / RPG 游戏（Godot 2D 或 Solarus Lua）",
      desc: "使用 Godot 2D 或 Solarus Lua 构建 TileMapLayer 地图、AnimatedSprite2D 角色、NPC 对话、战斗、任务、背包与商店系统",
      prompt: "MODE-READY: 已启用 2D / RPG 模式 — 请先等待需求不要立刻构建 — 使用 Godot 2D（TileMapLayer、AnimatedSprite2D、NPC 对话、战斗、任务、背包、存档）或 Solarus Lua（SOLARUS-CAPABILITIES.md）构建完整 2D/RPG 游戏。除非明确要求或启用资产链接，否则不要使用 local_assets。",
    },
    off: {
      name: "",
      title: "关闭构建模式（智能自动模式）",
      desc: "由代理根据需求自动选择最合适的引擎与语言（Godot / three.js / Blender / Solarus / Unity / Unreal / Phaser / Python）",
      prompt: "已关闭指定构建模式 — 请根据每次需求自动选择最合适的引擎与语言。",
    },
  },
};
