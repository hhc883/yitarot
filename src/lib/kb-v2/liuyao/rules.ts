import type { AtomRule } from './types';

/**
 * 六爻 v2 高纯度原子断法规则库
 * - Priority 80：主线断法规则（旺衰、动变、空破、飞伏、世应、独发乱动、反伏吟、三合局）
 * - Priority 60：应期硬推演规则（禁止模糊时间词）
 * 所有规则严格绑定 types.ts 中的 PatternFlag 枚举，供 adjudicator.ts 确定性硬匹配。
 */
export const LIUYAO_ATOM_RULES: AtomRule[] = [
  // ==========================================
  // 1. 旺衰与动静主权 (wangshuai, Priority 80)
  // ==========================================
  {
    id: 'ly.r.ws.01',
    priority: 80,
    module: 'wangshuai',
    triggerPatterns: ['all-quiet'],
    coreLogic: '六爻安静无动爻时，静爻之间不能互相生克，全凭月建与日辰定用神旺衰。用神得月日生扶旺相则成，休囚受克则不成。',
    modernGuidance: '事态目前处于平稳或停滞期，缺乏突发外部变量，成败完全取决于自身基本面与大环境趋势。',
    timingRule: '静卦应期多在用神临值之月日，或日辰冲起用神之时。',
    source: '增删卜易·动静生克章第十四',
  },
  {
    id: 'ly.r.ws.02',
    priority: 80,
    module: 'wangshuai',
    triggerPatterns: ['moving'],
    coreLogic: '神兆机于动，发动之爻能生克静爻，静爻不能生克动爻；变爻专一生克本位动爻，不跨位生克他爻。',
    modernGuidance: '盘面已有明确变化驱动力，重点锁定发动之爻所代表的现实人/事，它决定了局势走向。',
    source: '增删卜易·动变生克冲合章第十五',
  },
  {
    id: 'ly.r.ws.03',
    priority: 80,
    module: 'wangshuai',
    triggerPatterns: ['day-break'],
    coreLogic: '静爻在月令休囚无气，又遭日辰对冲，名为日破（冲散），形销骨散、彻底失力，若为用神则难成。',
    modernGuidance: '该环节基础薄弱且刚遭遇突发冲击，短期内难以靠自身恢复，宜果断止损或调整方案。',
    timingRule: '日破之爻若无旺相动爻生扶，多无复起之期。',
    source: '增删卜易·日辰章第十七',
  },
  {
    id: 'ly.r.ws.04',
    priority: 80,
    module: 'wangshuai',
    triggerPatterns: ['ru-mu'],
    coreLogic: '用神或世爻入日墓、月墓，主蒙蔽、受困、资金/机会被锁住，难展拳脚；若墓库受冲克破开，反得解脱。',
    modernGuidance: '当前处于信息不透明、流程卡壳、资金沉淀或心态低迷期，需等待外部破局信号。',
    timingRule: '应于冲开墓库之月日（金墓丑待未冲，木墓未待丑冲，火墓戌待辰冲，水土墓辰待戌冲）。',
    source: '增删卜易·生旺墓绝章第二十六',
  },

  // ==========================================
  // 2. 动变进退与回头生克 (dongbian, Priority 80)
  // ==========================================
  {
    id: 'ly.r.db.01',
    priority: 80,
    module: 'dongbian',
    triggerPatterns: ['hui-tou-sheng'],
    coreLogic: '用神或元神发动化回头生，变爻源源不断生助本爻，主后劲十足、越走越顺、长久获益。',
    modernGuidance: '事情启动后能获得持续的正向反馈、后续资源补给或关键人托底，越往后越有利。',
    timingRule: '应于变爻临值或生旺之月日。',
    source: '增删卜易·动变生克冲合章第十五',
  },
  {
    id: 'ly.r.db.02',
    priority: 80,
    module: 'dongbian',
    triggerPatterns: ['hui-tou-ke'],
    coreLogic: '用神或元神发动化回头克，主自我瓦解、内耗反噬或临门一脚被自身条件拖垮；若忌神化回头克则反主凶神受制为吉。',
    modernGuidance: '若是用神化回头克，警惕自己决策失误、内部倒戈或后期条件反悔导致前功尽弃。',
    timingRule: '应于变爻临值克制之月日。',
    source: '增删卜易·动变生克冲合章第十五',
  },
  {
    id: 'ly.r.db.03',
    priority: 80,
    module: 'dongbian',
    triggerPatterns: ['transform-advance'],
    coreLogic: '用神或元神动化进神（亥化子、寅化卯、巳化午、申化酉、丑化辰、辰化未、未化戌），如春木抽条，由微至著、步步高升。',
    modernGuidance: '势头呈阶梯式上升，前期可能起步慢，但后续进展、收益或评价会越来越高。',
    timingRule: '应于变出之进神地支当值或逢合之月日。',
    source: '增删卜易·进神退神章第二十九',
  },
  {
    id: 'ly.r.db.04',
    priority: 80,
    module: 'dongbian',
    triggerPatterns: ['transform-retreat'],
    coreLogic: '用神动化退神（子化亥、卯化寅、午化巳、酉化申、辰化丑、未化辰、戌化未），初起声势尚可，随后精力衰减、虎头蛇尾、规模缩水。',
    modernGuidance: '警惕高开低走、热度迅速消退、预算缩水或对方意愿逐步降低；若为忌神化退则阻力渐消。',
    timingRule: '退象多应于变出退神当值或受克之月日。',
    source: '增删卜易·进神退神章第二十九',
  },
  {
    id: 'ly.r.db.05',
    priority: 80,
    module: 'dongbian',
    triggerPatterns: ['hua-mu'],
    coreLogic: '用神发动化墓，主自投罗网、越动越受困，谋事陷入僵局或被隐藏掩盖。',
    modernGuidance: '主动推进反而容易把自己套牢，建议暂缓激进动作，先排查隐藏条款与退路。',
    timingRule: '须待冲开变爻墓库之月日方有转机。',
    source: '增删卜易·生旺墓绝章第二十六',
  },
  {
    id: 'ly.r.db.06',
    priority: 80,
    module: 'dongbian',
    triggerPatterns: ['hua-jue'],
    coreLogic: '用神发动化绝，生机断绝，若无日月或旺相动爻生扶，主中途夭折、难以为继。',
    modernGuidance: '当前路径存在硬性断层或资源枯竭风险，除非有强力外援托底，否则不宜孤注一掷。',
    timingRule: '凶应于绝地临值之期；若有救则应于长生之月日。',
    source: '增删卜易·生旺墓绝章第二十六',
  },
  {
    id: 'ly.r.db.07',
    priority: 80,
    module: 'dongbian',
    triggerPatterns: ['hua-kong'],
    coreLogic: '动爻化空（变爻落旬空），眼前声势虽起但暂时悬空未落袋；若本爻旺相，待变爻出空填实后仍可兑现。',
    modernGuidance: '目前多停留在口头承诺、意向阶段或账面浮盈，尚未真正落地，需盯紧后续兑现节点。',
    timingRule: '应于变爻出空填实或冲空之月日。',
    source: '增删卜易·旬空章第二十六',
  },

  // ==========================================
  // 3. 真假旬空与真假月破 (xunkong / month_break, Priority 80)
  // ==========================================
  {
    id: 'ly.r.xk.01',
    priority: 80,
    module: 'xunkong',
    triggerPatterns: ['xun-kong'],
    coreLogic: '旺不为空、动不为空、有日月动爻生扶者不为空（假空），目下虽未兑现，出空填实或冲空之时即可成事。',
    modernGuidance: '眼前的“没消息/没结果”只是时间未到或流程在走，并非彻底没戏，耐心等待关键日期落地。',
    timingRule: '应于出空填实（值日）或冲空之月日。',
    source: '增删卜易·旬空章第二十六',
  },
  {
    id: 'ly.r.xk.02',
    priority: 80,
    module: 'xunkong',
    triggerPatterns: ['vacuum-kong'],
    coreLogic: '春土、夏金、秋木、冬火落旬空，且休囚无气、无日月动爻生扶者为真空，到底无成。',
    modernGuidance: '此事缺乏实质根基与兑现条件，属于镜花水月或画饼，不建议继续投入沉没成本。',
    timingRule: '真空到底无应，不宜空等。',
    source: '增删卜易·旬空章第二十六 / 断易天机·空亡类',
  },
  {
    id: 'ly.r.mp.01',
    priority: 80,
    module: 'month_break',
    triggerPatterns: ['month-break'],
    coreLogic: '用神临月破，静而休囚无助者为真破，到底不成；若发动、临日辰或得旺相动爻生扶，则目下虽破，出月或实破、合破之日复有用。',
    modernGuidance: '本月处于明显逆风期或刚遭遇硬性否决/损耗；若有生扶则属“当下时机不对”，跨月后方有转机。',
    timingRule: '出月不破，亦应于实破（值日）或合破之月日。',
    source: '增删卜易·月破章第二十七',
  },

  // ==========================================
  // 4. 飞伏神与用神两现 (feifu, Priority 80)
  // ==========================================
  {
    id: 'ly.r.ff.01',
    priority: 80,
    module: 'feifu',
    triggerPatterns: ['yong-shen-bu-xian'],
    coreLogic: '用神不上卦须看伏神。伏神有用五条件：得日月生、得飞神生、得动爻生、飞神空破休囚、或日月动爻冲克飞神。飞克伏且伏休囚无救者，难得出透。',
    modernGuidance: '关键机会、核心人物或目标资源目前隐藏在幕后未公开露面；能否浮出水面取决于表面阻碍（飞神）是否被打破。',
    timingRule: '伏神可用者，应于伏神临值或冲克飞神之月日。',
    source: '增删卜易·飞伏神章第二十八 / 火珠林·出现伏藏',
  },
  {
    id: 'ly.r.ff.02',
    priority: 80,
    module: 'feifu',
    triggerPatterns: ['yong-shen-liang-xian'],
    coreLogic: '用神两现者，舍休囚取旺相、舍静爻取动爻、舍空破取完全；亦常主一事两头、双重选择或出现两个同类对象/机会。',
    modernGuidance: '现实中大概率面临二选一（如两个 Offer、两笔资金、两位候选人/情感对象），应优先押注更旺相或已发动的那一方。',
    source: '增删卜易·两现章第三十二',
  },

  // ==========================================
  // 5. 世应互动与六合六冲 (shiying, Priority 80)
  // ==========================================
  {
    id: 'ly.r.sy.01',
    priority: 80,
    module: 'shiying',
    triggerPatterns: ['shi-ying-he'],
    coreLogic: '世应相合，宾主欢畅、情投意合，合作、求职、婚恋、洽谈皆易达成共识。',
    modernGuidance: '你与对方（公司/伴侣/合作方）诉求高度契合，沟通阻力小，适合积极推进落地。',
    source: '增删卜易·六合章第十九 / 断易天机·世应类',
  },
  {
    id: 'ly.r.sy.02',
    priority: 80,
    module: 'shiying',
    triggerPatterns: ['shi-ying-chong'],
    coreLogic: '世应相冲，彼我立场相左、互设防备，合作难拢、感情多口舌分歧，谋事易遭对方抵触。',
    modernGuidance: '双方核心诉求存在直接冲突或信任裂痕，硬推极易谈崩，需先化解分歧或寻找中间人缓冲。',
    source: '增删卜易·六冲章第二十 / 断易天机·世应类',
  },
  {
    id: 'ly.r.sy.03',
    priority: 80,
    module: 'shiying',
    triggerPatterns: ['liu-he-gua'],
    coreLogic: '六合卦主和顺稳固、长久牵连；婚恋、求财、合作、入职大吉，唯诉讼纠纷主胶着拖延难了结。',
    modernGuidance: '关系与合作具备长期绑定属性，推进虽偏稳慢但根基牢靠；若为纠纷官司则需防长期拉锯战。',
    timingRule: '吉事多成于相合当值之期；纠纷须待逢冲解合之期。',
    source: '增删卜易·六合章第十九',
  },
  {
    id: 'ly.r.sy.04',
    priority: 80,
    module: 'shiying',
    triggerPatterns: ['liu-chong-gua'],
    excludedTopics: ['health'],
    coreLogic: '六冲卦主冲击散乱、节奏快、难持久；求谋合作、婚恋易生变散，唯官司纠纷、脱身避祸逢冲反主速散了结。',
    modernGuidance: '局势变化极快、稳定性差，不宜做重资产长期绑定；若想摆脱麻烦、解约或了结纠纷则是利好。',
    timingRule: '事态速断速决，多应于逢冲之月日。',
    source: '增删卜易·六冲章第二十',
  } as AtomRule,

  // ==========================================
  // 6. 独发乱动与反吟伏吟 (dufa_luandong / fanyin_fuyin, Priority 80)
  // ==========================================
  {
    id: 'ly.r.dl.01',
    priority: 80,
    module: 'dufa_luandong',
    triggerPatterns: ['single-moving'],
    coreLogic: '五爻安静唯有一爻独发，此独发之爻乃全卦神机枢纽，事情成败转折全系于此爻对用神与世爻的生克。',
    modernGuidance: '决定成败的变量非常集中，不要分散精力，死盯这一个核心抓手（对应独发爻的六亲象意）即可破局。',
    timingRule: '应于独发之爻临值或逢合之月日。',
    source: '增删卜易·独发章第三十一 / 火珠林·独发乱动',
  },
  {
    id: 'ly.r.dl.02',
    priority: 80,
    module: 'dufa_luandong',
    triggerPatterns: ['multi-moving'],
    coreLogic: '四爻以上乱动，主事绪纷扰、多方势力博弈、人心反复不定，须撇开枝节、直取用神与最旺动爻定大局。',
    modernGuidance: '当前局面变量过多、各方意见不一，极易陷入信息过载与反复横跳，切忌被次要噪音带偏节奏。',
    source: '断易天机·六爻俱动类 / 火珠林·独发乱动',
  },
  {
    id: 'ly.r.fy.01',
    priority: 80,
    module: 'fanyin_fuyin',
    triggerPatterns: ['fan-yin'],
    coreLogic: '卦爻反吟，主天翻地覆、去而复来、成而复败、多次反复；内反主内部动荡，外反主外部变卦。',
    modernGuidance: '事情绝不会一次走完流程，极易出现推倒重来、签而复改、分分合合或方案反复拉扯。',
    timingRule: '须待冲反平息、支神相合之月日方定局。',
    source: '增删卜易·反伏章第二十五',
  },
  {
    id: 'ly.r.fy.02',
    priority: 80,
    module: 'fanyin_fuyin',
    triggerPatterns: ['fu-yin'],
    coreLogic: '卦爻伏吟，地支全同不变，主呻吟停滞、想动动不了、愁肠百转、进度极度缓慢。',
    modernGuidance: '当前陷入僵持与内耗，双方都不愿先让步或受客观条件锁死，短期难见突破，需外力打破僵局。',
    timingRule: '应于冲开伏吟地支之月日。',
    source: '增删卜易·反伏章第二十五',
  },

  // ==========================================
  // 7. 三合局力量汇聚 (sanhe, Priority 80)
  // ==========================================
  {
    id: 'ly.r.sh.01',
    priority: 80,
    module: 'sanhe',
    triggerPatterns: ['san-he-ju'],
    coreLogic: '动爻与变爻或日月凑成三合局（申子辰水、亥卯未木、寅午戌火、巳酉丑金），合力极强：合局生用生世主众人托举大成，合局克用克世主多方围堵大凶。',
    modernGuidance: '此事已非单打独斗，背后有明显的团队协作、多方资本或系统性合力在推动（或形成联合阻力）。',
    timingRule: '三合局若缺一字待补，应于补齐三合之月日；已全则应于合化五行当旺之期。',
    source: '增删卜易·三合章 / 断易天机·金锁玄关',
  },

  // ==========================================
  // 8. 应期硬推演规则库 (yingqi, Priority 60)
  // ==========================================
  {
    id: 'ly.r.yq.01',
    priority: 60,
    module: 'yingqi',
    triggerPatterns: ['xun-kong'],
    coreLogic: '旬空应期：假空之爻应于出空填实（本支值日）或冲空之月日。',
    modernGuidance: '结合事件周期，以出空填实或对冲之日/月作为关键节点。',
    timingRule: '出空填实、冲空之期。',
    source: '增删卜易·各门类应期总注',
  },
  {
    id: 'ly.r.yq.02',
    priority: 60,
    module: 'yingqi',
    triggerPatterns: ['month-break'],
    coreLogic: '月破应期：当月难应，应于出月当令、实破（本支值日）或合破之月日。',
    modernGuidance: '跨过当前月令后阻力解除，重点关注下个节气月或合破日期。',
    timingRule: '出月、实破、合破之期。',
    source: '增删卜易·各门类应期总注',
  },
  {
    id: 'ly.r.yq.03',
    priority: 60,
    module: 'yingqi',
    triggerPatterns: ['dong-feng-he-zhu'],
    coreLogic: '动爻被日辰或他爻合住（贪合忘动），必待冲开合绊之月日方能释放行动效力。',
    modernGuidance: '当前被第三方、审批流程或前置条件卡住，解除绑定之日即兑现之时。',
    timingRule: '冲开合住之月日。',
    source: '增删卜易·各门类应期总注',
  },
  {
    id: 'ly.r.yq.04',
    priority: 60,
    module: 'yingqi',
    triggerPatterns: ['ru-mu', 'hua-mu'],
    coreLogic: '用神入墓或化墓者，必待冲开墓库之月日方能破库而出、见分晓。',
    modernGuidance: '被压制或隐藏的结果将在冲库时间窗内公开揭晓。',
    timingRule: '冲开墓库之月日。',
    source: '增删卜易·各门类应期总注',
  },
  {
    id: 'ly.r.yq.05',
    priority: 60,
    module: 'yingqi',
    triggerPatterns: ['yong-shen-bu-xian'],
    coreLogic: '用神伏藏有用者，应于伏神本支临值之期，或冲克压制飞神之月日。',
    modernGuidance: '幕后机会/资源浮出水面的节点对应冲去阻碍或伏神当令之期。',
    timingRule: '伏神值日或冲克飞神之月日。',
    source: '增删卜易·各门类应期总注',
  },
  {
    id: 'ly.r.yq.06',
    priority: 60,
    module: 'yingqi',
    triggerPatterns: ['all-quiet', 'single-moving'],
    coreLogic: '远事应年月，近事应日时；若现实中已有官方固定日期（如固定考试日、开庭日），不可机械另算日期，应将有利/不利干支日转化为备考、谈判或心态转折节点。',
    modernGuidance: '严格锚定现代现实时间框架输出可执行时间窗，严禁使用“近期、适当时候”等模糊表述。',
    timingRule: '结合事件时间尺度，精确到具体月令/旬/日支。',
    source: '增删卜易·各门类应期总注 / YiTatro v2 现代约束',
  },
];
