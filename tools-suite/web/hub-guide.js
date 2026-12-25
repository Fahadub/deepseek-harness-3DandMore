/** Tools Hub, part 6: five example clients that show how a vague wish becomes a complete prompt. */
var GUIDE_DATA = {
  ar: {
    title: 'كتيب تعليمات 3D', sub: 'خمسة عملاء افتراضيين — انظر كيف يتحول طلب عام إلى برومبت احترافي كامل قبل أن تطلبه من الوكيل',
    req: 'طلب العميل', why: 'لماذا ينجح هذا البرومبت', copy: 'نسخ البرومبت', copied: 'نُسخ البرومبت',
    f_game: 'اللعبة', f_bible: 'الأسلوب الموحد', f_count: 'العدد المقترح', f_assets: 'أمثلة أصول', f_note: 'قاعدة التكرار والواقعية', sep: '، ',
    examples: [
      { t: 'عميل 1: لعبة سيارات — سباق الجبل الساحلي', c: '«أبغى لعبة سباق سيارات درفت على طريق جبلي ساحلي وقت الغروب، سيارات رياضية معدلة»',
        game: 'سباق دريفت واقعي على طريق جبلي مطل على البحر وقت الغروب الذهبي',
        bible: 'واقعية طبيعية وقت الغروب: أسفلت جبلي رمادي داكن، حواجز حجرية ومعدنية، شمس غروب دافئة، سيارات رياضية معدلة، دخان إطارات واقعي',
        count: '20', assets: ['سيارة_رياضية_معدلة', 'سيارة_كلاسيك_رياضية', 'حاجز_طريق_خرساني', 'جسر_ساحلي', 'عمود_إنارة_دافئ', 'إطار_متهالك', 'منصة_بداية', 'لافتة_منعطف'],
        note: 'السيارات تتكرر بألوان مختلفة للمباريات والحواجز تتكرر طبيعياً — منصة البداية فريدة لا تتكرر',
        w: ['الأسلوب الموحد يُلزم كل مجسم بنفس العالم البصري قبل أي توليد', 'أسماء محددة ووصف ملموس لكل أصل بدل كلمة عامة مثل «سيارات»', 'بيان ما يتكرر وما لا يتكرر يمنع تناسخ العناصر الفريدة'] },
      { t: 'عميل 2: لعبة مزرعة — حصاد ودواجن', c: '«لعبة مزرعة هادئة أزرع وأحلب وأبيع في سوق صغير»',
        game: 'مزرعة ريفية نهارية دافئة: زراعة وتربية دواجن وبيع في سوق قريب',
        bible: 'كرتوني low-poly دافئ بألوان مشبعة ناعمة، طابع ودود مريح، إضاءة نهارية ناعمة',
        count: '15', assets: ['بيت_مزرعة', 'حقل_قمح', 'دجاجة', 'بقرة', 'خروف', 'بئر_ماء', 'عربة_قش', 'شجرة_تفاح', 'كشك_سوق_خشبي'],
        note: 'الدواجن تتكرر عند الشراء والبيت والسوق عنصران فريدان — التكرار بمنطق اللعب لا عشوائياً',
        w: ['العدد 15 مناسب لنطاق لعبة صغيرة — لا تطلب 50 مجسماً للعبة بسيطة', 'كل أصل له دور في اللعب (بيض/حليب/قمح) لا مجرد ديكور', 'الطابع الودود المتسق يجعل النتيجة النهائية عالماً واحداً لا خليطاً'] },
      { t: 'عميل 3: لعبة طائرة حربية — اشتباك جوي', c: '«لعبة طائرات حربية قتال جوي فوق البحر بصواريخ ورادارات»',
        game: 'اشتباك جوي فوق جزر وأسطول بحري: مراوغة وصواريخ وإنذار رادار',
        bible: 'شبه واقعي عسكري: معدن عاكس مصقول، سماء غروب برتقالية تتحول رمادية، شارات تنكتيكية',
        count: '20', assets: ['مقاتلة_نفاثة', 'حاملة_طائرات', 'مدمرة_عسكرية', 'رادار_دوار', 'صاروخ_جوي', 'برج_مراقبة_بحري', 'جزيرة_صخرية', 'سحابة_دخان'],
        note: 'نموذجان للمقاتلة (صديقة/معادية) والسفن تتكرر كأسطول — الحاملة فريدة كمشهد مركزي',
        w: ['وصف المادة والإضاءة في الأسلوب يجعل المعدن يبدو معدناً فعلاً', 'تحديد البطل والمشهد المركزي (الحاملة) يوجه توزيع الميزانية', 'فصل نموذج العدو عن الصديق يمنع تكراراً مربكاً بصرياً'] },
      { t: 'عميل 4: لعبة رعب صعبة — نجاة بقرية مهجورة', c: '«لعبة رعب صعبة مثل رزدنت إيفل: قرية قديمة ليلاً وزومبي وأسلحة نادرة»',
        game: 'نجاة ورعب بقرية أوروبية قديمة مهجورة ليلاً: ذخيرة شحيحة وأعداء قرويون متحولون',
        bible: 'رعب واقعي: حجر قديم متآكل، ضباب كثيف يحد الرؤية، قمر أزرق باهت، فوانيس برتقالية متقادمة، خامات PBR داكنة',
        count: '25', assets: ['كنيسة_متداعية', 'منزل_حجري_مهجور', 'زومبي_قروي_ضخم', 'زومبي_نحيل_سريع', 'ماغنوم', 'قناصة', 'فانوس_معلق', 'بوابة_حديدية_صدئة', 'شاهد_قبر'],
        note: 'أنواع الزومبي الثلاثة تتكرر كأعداء بمبرر واضح — الكنيسة والبوابة فريدان كمعالم',
        w: ['لعبة الرعب تحتاج عدداً أكبر (25) لتنويع البيئة والأعداء والأسلحة معاً', 'الإضاءة جزء من الأسلوب هنا: الضباب والقمر يصنعان الرعب قبل المجسمات', 'شح الذخيرة قرارات لعب تُذكر في البرومبت لا تُترك لاحقاً'] },
      { t: 'عميل 5: لعبة صعبة — حصار قلعة', c: '«لعبة صعبة أدافع فيها عن قلعتي ضد موجات الغزاة بمنجنيق وسلالم»',
        game: 'دفاع استراتيجي صعب عن قلعة ضد موجات محاصِرين: منجنيق وسلالم وأبراج رماية',
        bible: 'قرون وسطى واقعية: حجر رمادي بداكن، أخضر حقول باهت، رايات حمراء بالية، طقس مغبر',
        count: '20', assets: ['قلعة_حجرية_كبيرة', 'برج_رماية', 'منجنيق', 'محاصر_بدرع_كامل', 'حصان_مدرع', 'سلم_حصار_خشبي', 'راية_حمراء_بالية', 'عربة_حطب_مشتعل'],
        note: 'المحاصرون يتكررون كموجات (أساس اللعب) — القلعة فريدة والمنجنيق اثنان كحد أقصى',
        w: ['«موجات أعداء» تحدد مسبقاً أي العناصر ستتكرر برمجياً وبأي مبرر', 'الطقس والغبار في الأسلوب يخدم صعوبة اللعبة ورؤيتها المحدودة', 'تحديد سقف التكرار (منجنيق اثنان) يمنع ازدحاماً غير واقعي'] }
    ]
  },
  en: {
    title: '3D Prompt Guide', sub: 'Five imaginary clients — watch a vague request become a full professional prompt before you ask the agent',
    req: 'Client request', why: 'Why this prompt works', copy: 'Copy prompt', copied: 'Prompt copied',
    f_game: 'Game', f_bible: 'Unified style bible', f_count: 'Suggested count', f_assets: 'Sample assets', f_note: 'Repetition & realism rule', sep: ', ',
    examples: [
      { t: 'Client 1: Car game — coastal mountain rally', c: '"I want a sunset mountain-pass drift racing game with tuned sports cars"',
        game: 'Golden-hour drift racing along a coastal mountain highway',
        bible: 'Golden-hour realism: dark weathered mountain asphalt, stone & steel guardrails, warm low sun, tuned sports cars, realistic tire smoke',
        count: '20', assets: ['tuned_sports_car', 'classic_rally_car', 'concrete_barrier', 'coastal_bridge', 'warm_street_lamp', 'worn_tire', 'start_podium', 'turn_warning_sign'],
        note: 'Cars repeat with different colors for races and barriers repeat naturally — the start podium is unique',
        w: ['One style bible locks every asset into the same visual world before generation', 'Concrete named assets beat a generic word like "cars"', 'Stating what repeats and what is unique prevents cloned landmarks'] },
      { t: 'Client 2: Farm game — harvest & fowl', c: '"A calm farm game where I plant, milk, and sell at a small market"',
        game: 'Warm daytime rural farm: cropping, raising fowl, and selling at a nearby market',
        bible: 'Friendly low-poly cartoon with soft saturated colors, cozy mood, gentle daylight',
        count: '15', assets: ['farmhouse', 'wheat_field', 'chicken', 'cow', 'sheep', 'water_well', 'hay_cart', 'apple_tree', 'wooden_market_stall'],
        note: 'Fowl repeat when purchased; the house and market are unique — repetition follows gameplay logic',
        w: ['15 fits a small game — do not request 50 assets for a simple scope', 'Every asset has a gameplay role (eggs/milk/wheat), not mere decoration', 'A consistent cozy mood yields one coherent world, not a mix'] },
      { t: 'Client 3: Warplane game — dogfight', c: '"A warplane combat game over the sea with missiles and radars"',
        game: 'Aerial dogfight over islands and a naval fleet: evasion, missiles, radar warnings',
        bible: 'Semi-realistic military: polished reflective metal, sunset sky turning grey, tactical markings',
        count: '20', assets: ['jet_fighter', 'aircraft_carrier', 'navy_destroyer', 'rotating_radar', 'air_missile', 'naval_watchtower', 'rocky_island', 'smoke_cloud'],
        note: 'Two fighter variants (friendly/hostile) and ships repeat as a fleet — the carrier is the unique centerpiece',
        w: ['Material and lighting wording makes metal actually look like metal', 'Naming the centerpiece (carrier) directs the budget split', 'Separating enemy from friendly models avoids visual confusion'] },
      { t: 'Client 4: Hard horror — abandoned village', c: '"A hard horror game like Resident Evil: old village at night, zombies, rare weapons"',
        game: 'Survival horror in an abandoned old European village at night: scarce ammo and transformed villagers',
        bible: 'Realistic horror: weathered old stone, thick view-limiting fog, pale blue moonlight, aged orange lanterns, dark PBR materials',
        count: '25', assets: ['crumbling_church', 'abandoned_stone_house', 'bulky_villager_zombie', 'thin_fast_zombie', 'magnum', 'sniper_rifle', 'hanging_lantern', 'rusted_iron_gate', 'tombstone'],
        note: 'The three zombie types repeat as enemies with clear justification — the church and gate are unique landmarks',
        w: ['Horror needs a bigger count (25) to vary environment, enemies, and weapons together', 'Lighting is part of the style: fog and moonlight create dread before models do', 'Scarcity decisions belong in the prompt, not later'] },
      { t: 'Client 5: Hard game — castle siege', c: '"A hard game defending my castle against waves of invaders with catapults and ladders"',
        game: 'Hard strategic castle defense against waves of besiegers: catapults, ladders, and archer towers',
        bible: 'Realistic medieval: dark grey stone, muted field greens, tattered red banners, dusty weather',
        count: '20', assets: ['large_stone_castle', 'archer_tower', 'catapult', 'armored_besieger', 'armored_horse', 'wooden_siege_ladder', 'tattered_red_banner', 'burning_hay_cart'],
        note: 'Besiegers repeat in waves (core gameplay) — the castle is unique; catapults capped at two',
        w: ['"Enemy waves" pre-declares which elements repeat programmatically and why', 'Dust and weather serve difficulty and limited visibility', 'Capping repetition (max two catapults) prevents unrealistic clutter'] }
    ]
  },
  zh: {
    title: '3D 提示词指南', sub: '五位虚拟客户 — 看模糊需求如何变成完整的专业提示词，再去向代理提出',
    req: '客户需求', why: '这条提示词为何出色', copy: '复制提示词', copied: '已复制',
    f_game: '游戏', f_bible: '统一风格基准', f_count: '建议数量', f_assets: '示例资产', f_note: '重复与写实规则', sep: '、',
    examples: [
      { t: '客户 1：汽车游戏 — 海岸山路拉力', c: '“我想要日落海岸山路漂移赛车游戏，改装跑车”',
        game: '金色日落海岸山路公路的写实漂移竞速',
        bible: '黄昏写实：深灰风化沥青、石质与金属护栏、温暖低角度夕阳、改装跑车、真实轮胎烟雾',
        count: '20', assets: ['改装跑车', '经典拉力车', '水泥护栏', '海岸大桥', '暖光路灯', '磨损轮胎', '发车台', '弯道警示牌'],
        note: '赛车按颜色重复、护栏自然重复 — 发车台唯一不重复',
        w: ['统一风格基准让每个资产生成前就锁定同一视觉世界', '具体命名的资产胜过「汽车」这类泛词', '写明什么重复、什么唯一，避免地标被克隆'] },
      { t: '客户 2：农场游戏 — 种植与家禽', c: '“想要安静的农场游戏，种植挤奶去小集市卖”',
        game: '白日暖色乡村农场：种植、养禽、在附近集市出售',
        bible: '友好低多边形卡通、柔和饱和色、温馨氛围、柔和日光',
        count: '15', assets: ['农舍', '麦田', '母鸡', '奶牛', '绵羊', '水井', '干草车', '苹果树', '木集市摊'],
        note: '家禽购买时重复；农舍与集市唯一 — 重复遵循玩法逻辑',
        w: ['15 适合小型游戏 — 简单规模别要 50 个资产', '每个资产都有玩法作用（蛋/奶/麦）而非纯装饰', '一致的氛围让成品是一个世界而非混搭'] },
      { t: '客户 3：战机游戏 — 空战', c: '“海上的战机格斗游戏，有导弹和雷达”',
        game: '群岛与舰队上空的空战：规避、导弹、雷达告警',
        bible: '半写实军事：抛光反光金属、转为灰暗的落日天空、战术标识',
        count: '20', assets: ['喷气战机', '航空母舰', '驱逐舰', '旋转雷达', '空空导弹', '海军瞭望塔', '岩石岛', '烟云'],
        note: '战机两版（敌/我），舰船编队重复 — 航母为唯一核心',
        w: ['材质与光照措辞让金属真正像金属', '点明核心（航母）指导预算分配', '敌我模型分离避免视觉混淆'] },
      { t: '客户 4：高难度恐怖 — 废弃村庄', c: '“像生化危机的高难恐怖游戏：夜晚老村庄、僵尸、稀有武器”',
        game: '夜间废弃欧洲老村庄的生存恐怖：弹药稀缺、变异村民',
        bible: '写实恐怖：风化石材、限制视野的浓雾、苍白蓝月光、老旧橙灯笼、暗色 PBR',
        count: '25', assets: ['破败教堂', '废弃石屋', '壮硕村民僵尸', '瘦弱疾速僵尸', '马格南', '狙击枪', '吊灯笼', '锈铁门', '墓碑'],
        note: '三类僵尸作为敌人合理重复 — 教堂与大门为唯一地标',
        w: ['恐怖需要更大数量（25）同时丰富环境、敌人与武器', '光照属于风格：雾与月光先于模型制造恐惧', '稀缺性决策写进提示词而非事后'] },
      { t: '客户 5：高难度 — 攻城战', c: '“守护城堡对抗一波波攻城者的高难游戏，有投石机和云梯”',
        game: '艰难的守城战略：抵御投石机、云梯与箭塔下的一波波围攻',
        bible: '写实中世纪：深灰石材、暗淡田绿、破旧红旗、扬尘天气',
        count: '20', assets: ['大型石堡', '箭塔', '投石机', '重甲攻城兵', '披甲战马', '木制云梯', '破旧红旗', '燃烧干草车'],
        note: '攻城者按波次重复（核心玩法）— 城堡唯一；投石机至多两台',
        w: ['“波次敌人”预先声明哪些元素以程序化方式重复及理由', '尘土与天气服务难度与受限视野', '给重复设上限（投石机两台）防止不真实堆砌'] }
    ]
  }
};
/* ---------------------------------------------------------------- the prompt guide */
function guideText(ex, L) {
  return [L.f_game + ': ' + ex.game, L.f_bible + ': ' + ex.bible, L.f_count + ': ' + ex.count, L.f_assets + ': ' + ex.assets.join(L.sep), L.f_note + ': ' + ex.note].join('\n');
}
function openGuide() {
  var L = GUIDE_DATA[lang] || GUIDE_DATA.ar, body = openModal(L.title, '<p class="hint"></p>', 'wide'); body.dataset.raw = ''; body.firstChild.textContent = L.sub;
  L.examples.forEach(function (ex) {
    var card = make('<div class="card"><div class="row tight"><h3></h3><span class="spacer"></span><button type="button" class="ui-btn small">' + icon('copy') + '<span></span></button></div><p class="hint"><b></b> <span></span></p><pre class="code"></pre><p class="hint" style="margin:8px 0 0"><b></b></p><ul style="margin:4px 0 0;padding-inline-start:22px"></ul></div>'), text = guideText(ex, L), b = card.querySelectorAll('b');
    card.querySelector('h3').textContent = ex.t; card.querySelector('button span').textContent = L.copy; card.querySelector('button').onclick = function () { copy(text, L.copied); };
    b[0].textContent = L.req + ':'; card.querySelector('.hint span').textContent = ex.c; card.querySelector('pre').textContent = text; b[1].textContent = L.why + ':';
    ex.w.forEach(function (w) { var li = document.createElement('li'); li.className = 'hint'; li.style.margin = '3px 0'; li.textContent = w; card.querySelector('ul').appendChild(li); }); body.appendChild(card);
  });
}
on('#guideOpen', 'click', openGuide);
