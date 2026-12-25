/**
 * Sorts models into groups by the words in their file names, so that the galleries can be
 * filtered and the agent can ask for "creatures" instead of guessing names.
 *
 * In English the thing itself is the last word ("wooden table", "temple gate"), in Arabic
 * the first ("بيت المزرعة", "عرش الوصي"); the search follows that order.
 */

/** Groups in the order in which the pages list them. */
export const MODEL_GROUPS = ['people', 'creatures', 'vehicles', 'gear', 'buildings', 'furniture', 'boxes', 'nature', 'food', 'things', 'tests'] as const
export type ModelGroup = typeof MODEL_GROUPS[number]

const WORDS: Record<Exclude<ModelGroup, 'things'>, string> = {
  tests: 'test testgrid compare spheres skeletons multitest attenuation dispersion mirrortest cube paint shader directional rough fibre morph uvs suzanne',
  people: 'hero man woman lady girl boy guy person people human humanoid character figure mannequin mannequiny player npc soldier warrior knight guard guardian farmer villager worker zombie skeleton brainstem robot mech pirate ninja wizard witch king queen child kid enemy boss trainer '
    + 'بطل البطل رجل امرأة بنت فتاة ولد طفل شخص شخصية لاعب جندي محارب فارس حارس الحارس وصي الوصي مزارع عامل زومبي عدو ليون مدرب مدرّب روبوت قرصان ساحر ملك ملكة 人 男 女 角色 人物 英雄 士兵 僵尸 机器人',
  creatures: 'cow bull ox sheep goat lamb pig horse donkey camel dog cat fox wolf bear lion tiger deer rabbit monkey elephant mouse rat chicken hen rooster duck goose bird eagle owl crow parrot fish shark whale dolphin snake lizard turtle frog crocodile dragon spider scorpion crab ant bee butterfly insect monster golem slime ghost dinosaur unicorn creature animal '
    + 'بقرة ثور خروف ماعز حصان جمل كلب قطة ثعلب ذئب دب أسد نمر غزال أرنب قرد فيل دجاجة ديك بطة طائر نسر سمكة قرش أفعى ثعبان سلحفاة ضفدع تنين عنكبوت عقرب نحلة وحش غول حيوان 牛 羊 马 狗 猫 狐 狼 熊 狮 虎 鹿 兔 猴 鸡 鸭 鸟 鱼 蛇 龙 蜘蛛 怪物 动物',
  vehicles: 'car truck van bus taxi bike bicycle motorcycle train plane airplane aircraft helicopter drone boat ship submarine rocket spaceship tractor buggy tank wagon '
    + 'سيارة شاحنة حافلة دراجة قطار طائرة مروحية قارب سفينة صاروخ جرار دبابة عربة 车 汽车 卡车 飞机 船 火车 坦克',
  gear: 'sword axe knife dagger bow spear shield gun rifle pistol sniper bazooka magnum weapon hammer sledgehammer wrench saw handsaw plow shovel pickaxe drill tool helmet armor armour ammo wheelbarrow '
    + 'سيف فأس سكين خنجر قوس رمح درع الدرع مسدس بندقية قناصة بازوكة ماغنوم سلاح مطرقة مفتاح منشار محراث مجرفة خوذة 剑 斧 刀 弓 枪 盾 锤 头盔 工具 武器',
  buildings: 'house home church castle tower watchtower temple barn silo shop store market warehouse shack shacky hut cabin city building gate stairs doorway door bridge pier fence wall well watertank fountain statue silo '
    + 'بيت منزل كنيسة قلعة برج معبد مخزن مستودع سوق كوخ مدينة مبنى بوابة باب جسر رصيف سياج جدار بئر صومعة نافورة تمثال 房 屋 塔 城堡 桥 门 墙 井 仓库 市场 建筑',
  furniture: 'chair table sofa couch bed bench desk shelf bookshelf cabinet drawer wardrobe lamp lantern chandelier candle holder stove oven refrigerator fridge vase pot pan pouf teacup cup dish spoon plate mirror clock watch rug wicker daybed frame '
    + 'كرسي طاولة أريكة سرير مقعد مكتب رف خزانة مصباح فانوس شمعدان موقد فرن ثلاجة مزهرية إبريق عرش مرآة ساعة سجادة 椅 桌 沙发 床 灯 柜 架 炉 花瓶',
  boxes: 'box boxes crate chest barrel barrels container toolbox basket bag bottle can '
    + 'صندوق برميل حاوية سلة حقيبة قارورة علبة 箱 桶 袋 瓶 宝箱',
  nature: 'tree trees appletree jungletree deadtree trunk stump log roots bush plant grass fern flower foliage crops field rock rocks stone boulder cliff mountain waterfall iceplant gazania ursinia bermuda leaf mushroom cactus island terrain '
    + 'شجرة شجيرة نبتة عشب زهرة وردة صخرة صخور حجر جبل شلال حقل جذع غصن فطر صبار جزيرة 树 花 草 石 山 植物 蘑菇',
  food: 'apple avocado pomegranate potato banana orange bread cheese cake pizza burger carrot tomato egg fruit vegetable meat olives food '
    + 'تفاحة رمان بطاطس بطاطا موز برتقال خبز جبن كعكة بيتزا جزر طماطم بيضة فاكهة خضار لحم طعام 苹果 香蕉 面包 蛋糕 水果 食物',
}

const GROUP_OF = new Map<string, ModelGroup>()
for (const [group, words] of Object.entries(WORDS)) for (const w of words.split(' ')) if (!GROUP_OF.has(w)) GROUP_OF.set(w, group as ModelGroup)

/** Longer words that are looked for at the end of a run-together name such as "appletree" or "stonehouse". */
const INSIDE = [...GROUP_OF.keys()].filter(w => /^[a-z]{4,}$/.test(w)).sort((a, b) => b.length - a.length)
const ARABIC = /[\u0600-\u06ff]/
const CHINESE = /[\u4e00-\u9fff]/

function groupOfWord(word: string): ModelGroup | undefined {
  const exact = GROUP_OF.get(word) ?? (word.endsWith('s') ? GROUP_OF.get(word.slice(0, -1)) : undefined)
  if (exact !== undefined || !/^[a-z]+$/.test(word)) return exact
  const end = INSIDE.find(w => word.endsWith(w))
  return end === undefined ? undefined : GROUP_OF.get(end)
}

/**
 * Finds the group of a model.
 * @param fileName - name of the file, with or without its ending.
 * @returns the group; `things` when no word of the name is known.
 */
export function groupOf(fileName: string): ModelGroup {
  const plain = fileName.normalize('NFC').replace(/\.[a-z0-9]{2,5}$/i, '')
  if (CHINESE.test(plain)) {
    for (const [word, group] of GROUP_OF) if (CHINESE.test(word) && plain.includes(word)) return group
  }
  const words = plain.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/([A-Z])([A-Z][a-z])/g, '$1 $2').toLowerCase().split(/[^\p{L}\p{M}]+/u).filter(w => w.length > 1)
  if (words.some(w => GROUP_OF.get(w) === 'tests')) return 'tests'
  const order = ARABIC.test(plain) ? words : words.reverse()
  for (const w of order) {
    const group = groupOfWord(w)
    if (group !== undefined) return group
  }
  return 'things'
}
