/**
 * Real sizes of common things, so that a house is not smaller than the farmer in front of it:
 * generated models often come one metre tall, others in centimetres. The last known word of
 * an English name counts ("wooden barrel"), in Arabic the first ("بيت المزرعة").
 */

/** Height in metres; words with an L are measured along their longest side. */
const WORDS = `
hero man woman lady boy girl person human character figure mannequin mannequiny soldier warrior knight guard guardian farmer zombie skeleton enemy player npc robot monkey:1.75 child kid:1.2 golem monster giant:2.6
cow bull ox:1.45 horse:1.65 donkey:1.2 camel:2.1 sheep goat:0.8 pig:0.7 dog wolf:0.65 fox:0.42 cat rabbit:0.28 bear lion tiger:1.15 deer:1.3 elephant:3.1 chicken hen rooster:0.42 duck goose:0.38 bird crow owl eagle:0.35 spider scorpion:0.3 frog turtle:0.18 dragon:3.4 fish:L0.45 shark:L3 snake lizard:L1.4 slime ghost:0.9
car buggy taxi:L4.3 truck van bus tractor:L6.2 bike bicycle motorcycle:1.1 plane helicopter:L11 boat:L5.5 ship:L22 train:L16 tank:L7 wagon:1.6 wheelbarrow:0.7 cart:1.1
house cottage home:5.8 church:13 castle:15 tower watchtower silo:9 barn warehouse:7 temple:8 shop store market:3.4 hut shack shacky cabin:3.4 gate:3 door doorway:2.2 stairs:2.4 bridge pier:L8 fence:1.15 wall:2.6 well:2.2 fountain:2.8 statue:2.6 watertank:4.5 city:L60
chair bench:0.92 table desk:0.76 sofa couch:0.85 bed bedframe:1 cabinet wardrobe bookshelf shelf:1.9 drawer:0.9 lamp:1.5 lantern:0.45 chandelier:0.8 stove oven:1 refrigerator fridge:1.8 vase pot:0.35 pan teacup cup spoon:0.12 clock watch:0.2
box crate:0.8 chest:0.62 barrel:0.95 toolbox:0.35 bottle can:0.26 basket bag:0.45
tree appletree:5.2 deadtree jungletree:6 trunk stump log:0.7 bush plant fern:0.8 grass foliage:0.35 flower:0.4 crops field:0.7 rock stone:0.7 boulder:1.5 cliff:9 waterfall:7 mushroom cactus:0.6
sword axe hammer sledgehammer shovel pickaxe plow bow spear:L1 knife dagger wrench saw handsaw pistol:L0.35 gun rifle sniper bazooka magnum:L0.9 shield:0.7 helmet:0.3
apple avocado orange potato tomato egg pomegranate bread:0.1 cake:0.18 coin heart amulet:0.12 campfire:0.5
بطل البطل رجل امرأة شخصية جندي محارب فارس حارس وصي الوصي مزارع زومبي عدو ليون مدرب مدرّب:1.75 بقرة ثور:1.45 حصان:1.65 خروف ماعز:0.8 كلب ذئب:0.65 ثعلب:0.42 قطة أرنب:0.28 أسد دب:1.15 دجاجة ديك:0.42 بطة:0.38 تنين:3.4 وحش غول:2.6 سمكة:L0.45 أفعى ثعبان:L1.4
بيت منزل:5.8 كنيسة:13 قلعة:15 برج صومعة:9 مخزن مستودع:7 معبد:8 سوق:3.4 كوخ:3.4 بوابة:3 باب:2.2 جسر:L8 سياج:1.15 جدار:2.6 بئر:2.2 نافورة:2.8 تمثال:2.6 حقل:0.7 شاهد:1.1 عرش:2.1 سيارة:L4.3 عربة:L4 شاحنة:L6.2 كرسي:0.92 طاولة:0.76 سرير:1 فانوس مصباح:0.45 صندوق:0.75 برميل:0.95 علبة:0.3 قارورة:0.26 شجرة:5.2 صخرة:0.9 سيف فأس:L1 مسدس ماغنوم:L0.35 قناصة بازوكة:L1.2 درع الدرع:0.7 خوذة:0.3`
const GROUP = { people: 1.75, creatures: 0.9, vehicles: 1.6, buildings: 5, furniture: 0.9, boxes: 0.7, nature: 1.2, gear: 0.6, food: 0.2, things: 0.6, tests: 1 }
const SIZES = new Map()
{ let words = []; for (const part of WORDS.split(/\s+/)) { const [word, size] = part.split(':'); if (!word) continue; words.push(word); if (size === undefined) continue; for (const w of words) if (!SIZES.has(w)) SIZES.set(w, { long: size[0] === 'L', metres: Number(size.replace('L', '')) }); words = [] } }

/**
 * The size a thing of this name has in reality.
 * @param {string} name file name
 * @param {string} [group] group of the gallery, used when no word is known
 * @returns {{ metres: number, long: boolean }} height, or length when `long`
 */
export function realSize(name, group) {
  const words = name.replace(/\.\w+$/, '').replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase().split(/[^\p{L}\p{M}]+/u).filter(Boolean), order = /[\u0600-\u06ff]/.test(name) ? words : words.reverse()
  for (const w of order) { const hit = SIZES.get(w) ?? (w.endsWith('s') ? SIZES.get(w.slice(0, -1)) : undefined) ?? (/^[a-z]{6,}$/.test(w) ? [...SIZES].find(([k]) => k.length > 3 && w.endsWith(k))?.[1] : undefined); if (hit) return hit }
  return { metres: GROUP[group] ?? 1, long: false }
}

/**
 * Factor that brings a model to its real size; 1 when its size is believable already.
 * @param {{ x: number, y: number, z: number }} size size of the model as it is
 */
export function scaleToReal(name, group, size) {
  const real = realSize(name, group), k = real.metres / Math.max(1e-6, real.long ? Math.max(size.x, size.y, size.z) : size.y)
  return k > 0.6 && k < 1.7 ? 1 : k
}
