# كتاب قدرات Solarus 2D — بناء ألعاب Zelda-like

> المحرك مثبت في tools-suite/solarus/ (نسخة 2.1.3 محمولة).
> المشروع يرسل أوامر ويستقبل نتائج — رخصة المحرر MIT محفوظة.
> متخصص في: ألعاب مغامرات علوية (top-down) بأسلوب Zelda — خرائط، ألغاز، استكشاف.

## 1) البنية
```
<quest>/
  data/
    maps/          ← خرائط .dat (نصية)
    sprites/       ← سبرايتس .dat
    tilesets/      ← مجموعات بلاطات
    scripts/       ← منطق Lua
    dialogs/       ← حوارات NPC
    items/         ← عناصر (سيوف، قلوب، مفاتيح)
    enemies/       ← أعداء
    fonts/ + sounds/ + music/
  quest.dat       ← إعدادات المشروع
```

## 2) تشغيل واختبار (سطر الأوامر)
```bash
# تشغيل اللعبة
tools-suite/solarus/solarus-run.exe -quest-path=C:/path/to/quest

# فحص بلا نافذة (headless غير مدعوم رسمياً — استخدم timeout)
timeout 10 solarus-run.exe -quest-path=...
```

## 3) الخرائط
```lua
-- map.dat (نصي)
map{
  id = "dungeon_1",
  width = 320, height = 240,
  tileset = "dungeon",
  -- بلاطات وأرضيات
  tile{x=16, y=32, layer=0, pattern="floor_16"}
  -- جدران
  tile{x=0, y=0, layer=0, pattern="wall_top"}
  -- كيانات
  destination{name="from_outside", x=160, y=200}
  npc{name="elder", x=100, y=100, sprite="npc/elder", direction=3}
  chest{x=200, y=150, sprite="chest", treasure{name="sword", variant=1}}
  enemy{x=250, y=100, breed="octorok", tier=1}
  door{name="door_1", x=160, y=48, sprite="door_closed", opening_method="interaction_if_savegame_variable", savegame_variable="has_key_1"}
}
```

## 4) السكربت (Lua)
```lua
-- scripts/map/dungeon_1.lua
local map = ...
local game = map:get_game()

function map:on_started()
  game:set_value("dungeon_visited", true)
end

function map:on_opening_finished()
  if not game:get_value("got_sword") then
    game:start_dialog("dungeon.elder_intro")
  end
end

-- باب مقفول بمفتاح
function door_1:onOpened()
  sol.audio.play_sound("door_open")
end
```

## 5) العناصر (Items)
```lua
-- items/sword.lua
local item = ...
function item:on_using()
  local map = self:get_map()
  local hero = map:get_hero()
  hero:start_attack()
  self:set_finished()
end
function item:on_obtaining(variant, savegame_variable)
  self:get_game():set_ability("sword", variant)
end
```

## 6) الأعداء
```lua
-- enemies/octorok.lua
local enemy = ...
enemy:set_life(2)
enemy:set_damage(2)
function enemy:on_restarted()
  local m = sol.movement.create("random")
  m:set_speed(32)
  m:start(self)
end
```

## 7) الحوارات
```lua
-- dialogs/dungeon.lua
dialog{
  id = "dungeon.elder_intro",
  text = "أهلاً بك أيها البطل! خذ هذا السيف لتبدأ رحلتك.",
  next = "dungeon.elder_quest"
}
dialog{
  id = "dungeon.elder_quest",
  text = "ابحث عن المفتاح الذهبي في الغرفة الشرقية.",
  question = true, answer1 = "سأفعل", answer2 = "لا الآن"
}
```

## 8) أنماط Zelda الأساسية
- **غرف متصلة**: كل خريطة = غرفة، أبواب تربطها
- **ألغاز**: مفاتيح ↔ أبواب، مفاتيح أرضية ↔ منصات، أوعية ↔ قنابل
- **زعيم (Boss)**: عدو بطور هجوم + ضعف قابل للاكتشاف + نقطة ضعف
- **قلوب الصحة**: 3 قلوب أساسية + قلوب إضافية من صناديق الكنز
- **حفظ**: `game:save()` + `game:load()`

# Solarus 2D Capabilities (English)

Solarus v2.1.3 portable at tools-suite/solarus/ — GPL engine invoked as separate
process (MIT-safe). Specialized in Zelda-like top-down action-adventure games.

Structure: quests contain maps (.dat), sprites, tilesets, Lua scripts, items,
enemies, dialogs, sounds. Run: `solarus-run.exe -quest-path=<path>`.

Core patterns: interconnected rooms, key-door puzzles, switches-platforms,
bosses with discoverable weaknesses, heart health system, save/load.
Lua API for all game logic. Items grant abilities (sword → attack ability).
Enemies use movement patterns (random, path, target).
