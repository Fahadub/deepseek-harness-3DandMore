/** Names of animation clips, kinds of model and groups of the gallery in the three languages of the suite. */

const CLIPS = {
  Idle: ['وقوف', 'Idle', '待机'], Walk: ['مشي', 'Walk', '行走'], Trot: ['هرولة', 'Trot', '小跑'], Run: ['ركض', 'Run', '奔跑'], Jump: ['قفز', 'Jump', '跳跃'],
  Talk: ['كلام', 'Talk', '交谈'], Wave: ['تلويح', 'Wave', '挥手'], Look: ['التفات', 'Look', '张望'], Dance: ['رقص', 'Dance', '跳舞'], Cheer: ['فرح', 'Cheer', '欢呼'],
  Work: ['عمل', 'Work', '劳作'], Gather: ['جمع', 'Gather', '采集'], Fish: ['صيد', 'Fish', '钓鱼'], Cast: ['رمي', 'Cast', '抛竿'], Hit: ['إصابة', 'Hit', '受击'],
  Die: ['سقوط', 'Die', '倒下'], Attack: ['هجوم', 'Attack', '攻击'], Eat: ['أكل', 'Eat', '进食'], Peck: ['نقر', 'Peck', '啄食'], WingFlap: ['رفرفة', 'Wing flap', '振翅'],
  Fly: ['طيران', 'Fly', '飞行'], Hover: ['تحليق', 'Hover', '悬停'], Slither: ['زحف', 'Slither', '蜿蜒'], Swim: ['سباحة', 'Swim', '游动'], Bounce: ['ارتداد', 'Bounce', '弹动'],
  Float: ['طفو', 'Float', '漂浮'], Spin: ['دوران', 'Spin', '旋转'], Shake: ['اهتزاز', 'Shake', '晃动'], Pop: ['نبضة', 'Pop', '弹出'], Hop: ['وثب', 'Hop', '蹦跳'],
}
const KINDS = {
  auto: ['تلقائي', 'Auto', '自动'], humanoid: ['إنسان', 'Person', '人形'], quadruped: ['حيوان رباعي', 'Four legs', '四足动物'], bird: ['طائر', 'Bird', '鸟类'],
  winged: ['مجنّح', 'Dragon', '带翼生物'], flyer: ['حشرة طائرة', 'Flyer', '飞虫'], serpent: ['ثعبان', 'Snake', '蛇类'], fish: ['سمكة', 'Fish', '鱼类'],
  multileg: ['عنكبوت', 'Many legs', '多足'], blob: ['كتلة لينة', 'Slime', '软体'], prop: ['غرض', 'Object', '道具'],
}
const GROUPS = {
  people: ['شخصيات', 'People', '人物'], creatures: ['كائنات', 'Creatures', '生物'], vehicles: ['مركبات', 'Vehicles', '载具'], gear: ['عتاد وأدوات', 'Gear', '装备'],
  buildings: ['مبانٍ', 'Buildings', '建筑'], furniture: ['أثاث وإنارة', 'Furniture', '家具'], boxes: ['صناديق', 'Crates', '箱桶'], nature: ['طبيعة', 'Nature', '自然'],
  food: ['طعام', 'Food', '食物'], things: ['متنوعة', 'Other', '其他'], tests: ['نماذج اختبار', 'Test models', '测试模型'],
}
/** Groups in the order of the galleries. */
export const GROUP_ORDER = Object.keys(GROUPS)
const at = lang => lang === 'en' ? 1 : lang === 'zh' ? 2 : 0

/** Readable name of a clip; names that are not known come back without file-like prefixes. */
export function clipLabel(name, lang) {
  const plain = String(name).split(/[:|/]/).pop().trim() || String(name)
  const key = Object.keys(CLIPS).find(k => k.toLowerCase() === plain.toLowerCase())
  return key === undefined ? plain.replaceAll('_', ' ') : CLIPS[key][at(lang)]
}

/** Readable name of a kind of model. */
export function kindLabel(kind, lang) {
  return KINDS[kind]?.[at(lang)] ?? kind
}

/** Readable name of a group of the gallery. */
export function groupLabel(group, lang) {
  return GROUPS[group]?.[at(lang)] ?? group
}

/** Clips that a game plays once; used when a file does not say so itself. */
export function playsOnce(name) {
  return /(^|[^a-z])(jump|hit|hurt|die|death|dead|fall|attack|punch|kick|shoot|cast|dive|land|dash)/i.test(String(name).split(/[:|/]/).pop())
}
