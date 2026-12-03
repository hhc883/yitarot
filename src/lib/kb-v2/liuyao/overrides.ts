import type { AdjudicationPolicy, OverrideRule } from './types';

/** 流派冲突裁决矩阵（代码层先裁决，禁止将古籍分歧甩给大模型） */
export const ADJUDICATION_POLICIES: AdjudicationPolicy[] = [
  {
    id: 'adj.01.element_over_shensha',
    conflictTopic: '五行生克 vs 神煞吉凶',
    rulingZh: '五行生克拥有 100% 吉凶一票否决权；神煞仅作象意与细节修饰。',
    promptInstructionZh:
      '断吉凶成败一律以用神、元神、忌神、仇神的五行生克与旺衰为准；青龙、驿马、贵人等神煞仅用于补充事件场景与细节质感，用神休囚受克时绝不可因见吉神而强断为吉。',
  },
  {
    id: 'adj.02.four_stages_primary',
    conflictTopic: '十二长生全宫 vs 生旺墓绝四态',
    rulingZh: '核心吉凶只用「长生、帝旺、墓、绝」四态（水土长生申/旺子/墓辰/绝巳），其余状态仅作婚恋/孕产等特定象意补充。',
    promptInstructionZh:
      '判定爻气盛衰只采信长生、帝旺、墓、绝四态及月令旺相休囚死，避免使用偏门十二宫杂说干扰主线。',
  },
  {
    id: 'adj.03.shi_yong_primary',
    conflictTopic: '世爻用神 vs 月卦身',
    rulingZh: '以世爻与用神为绝对主线；仅当世爻落空或占问事体是否已有端倪时，方参看伏神与辅助象意。',
    promptInstructionZh:
      '推演主线必须紧扣「世爻（求测人状态）+ 用神（所测之事）+ 应爻（对方/环境）」，禁止脱离世用去绕弯立论。',
  },
  {
    id: 'adj.04.modern_translation',
    conflictTopic: '古代科举官讼语境 vs 现代生活场景',
    rulingZh: '强制将古代六亲与断语映射为现代职场、考试、金融、感情与法律语义，禁用空洞套话。',
    promptInstructionZh:
      '必须使用现代清晰语言翻译盘面象意（如父母译为合同/Offer/考卷/房产，官鬼译为职位/考核/风险/伴侣），严禁堆砌「功名利禄、科举登第」等脱离现代语境的陈词。',
  },
];

/** 8 条最高优特例覆写规则（Priority 100：命中即推翻常规生克定式） */
export const LIUYAO_OVERRIDES: OverrideRule[] = [
  {
    id: 'ly.ov.01',
    nameZh: '病占逢冲反转律（近病愈、久病危）',
    priority: 100,
    triggerPatterns: ['liu-chong-gua'],
    requiredTopics: ['health'],
    verdictEffect: {
      polarity: 'context_dependent',
      overrideBaseVerdict: true,
      instructionZh:
        '【最高优特例】健康就医遇六冲卦，不可一概按“六冲主散”断凶：若是突发急病、短期不适（近病），逢冲主病气冲散、快速康复（吉）；若是长期慢性病、重病（久病），逢冲主元气涣散、病情恶化（凶）。必须向用户明确区分这两种情况。',
    },
    coreLogic: '《增删卜易·六冲章》：近病逢冲即愈，久病逢冲必死。神气因冲而荡散，新邪易散而久虚难支。',
    modernGuidance: '结合病程长短分条件给出判断：急性期/短期症状是好转信号，长期基础病则需警惕指标波动并及时复查。',
    timingRule: '近病应在用神/子孙逢冲之日好转；久病防在用神受冲克之月日。',
    source: '增删卜易·六冲章第二十',
  },
  {
    id: 'ly.ov.02',
    nameZh: '忌神逢空破墓绝反吉律',
    priority: 100,
    triggerPatterns: ['ji-shen-kong-po-mu'],
    verdictEffect: {
      polarity: 'positive',
      overrideBaseVerdict: true,
      instructionZh:
        '【最高优特例】本局忌神（或病占/讼占中的官鬼）恰好落入旬空、月破、入墓或化绝，属于“凶神自困/避空”，不仅不伤用神，反而说明阻力、对手或风险自我消解，整体以吉论。',
    },
    coreLogic: '《增删卜易·元神忌神衰旺章》：忌神临月破、旬空、入墓、化绝者，如恶犬锁笼、破矢难穿鲁缟，无力伤及用神。',
    modernGuidance: '竞争对手主动退出、监管/审查风险自动解除、或导致问题的外部阻碍暂时失效，可放心推进。',
    timingRule: '忌神空破期间一切顺遂，唯须防忌神出空、出月或冲开墓库之期再起小波澜。',
    source: '增删卜易·元神忌神衰旺章第十',
  },
  {
    id: 'ly.ov.03',
    nameZh: '贪生忘克通关化解律',
    priority: 100,
    triggerPatterns: ['tan-sheng-wang-ke'],
    verdictEffect: {
      polarity: 'positive',
      overrideBaseVerdict: true,
      instructionZh:
        '【最高优特例】盘面虽有忌神发动，但元神同时发动，形成“忌神生元神 → 元神生用神”的连续相生通关链（贪生忘克）。忌神非但不克用神，反而转化为生助用神的源头，断为先难后易、借力成事。',
    },
    coreLogic: '《断易天机·碎金赋》：兄动克财，子动能解（兄贪生子、子生财）；父动克子，兄动通关。五行贪生而忘克，反凶为吉。',
    modernGuidance: '原本的阻力、竞争或规则限制，通过引入中间桥梁、新方案或第三方资源（元神）转化为助攻。',
    timingRule: '应于元神（通关之爻）临值或逢生旺之月日。',
    source: '断易天机·碎金赋 / 增删卜易·克处逢生章第十三',
  },
  {
    id: 'ly.ov.04',
    nameZh: '助鬼伤身陷阱律（子财同动反凶）',
    priority: 100,
    triggerPatterns: ['zhu-gui-shang-shen'],
    verdictEffect: {
      polarity: 'negative',
      overrideBaseVerdict: true,
      instructionZh:
        '【最高优特例】本局官鬼克世，且妻财与子孙同时发动！常规认为子孙能克官鬼解救，但因妻财同动，变成“子孙生妻财 → 妻财生官鬼”的连环助鬼链，解神反成祸源，切不可误判为有救。',
    },
    coreLogic: '《断易天机·助鬼伤身》：独发子孙方可制鬼；若妻财同动，则子孙贪生妻财、妻财转生官鬼，衰鬼变旺，其祸愈烈。',
    modernGuidance: '警惕“花钱消灾却越花越糟”或“用错误手段应对压力反而扩大风险”，切忌盲目砸钱或激进操作。',
    timingRule: '须待日辰或流月冲克去妻财之期，子孙方能直接制鬼。',
    source: '断易天机·卷一·助鬼伤身',
  },
  {
    id: 'ly.ov.05',
    nameZh: '绝处逢生反转律',
    priority: 100,
    triggerPatterns: ['ke-chu-feng-sheng'],
    verdictEffect: {
      polarity: 'positive',
      overrideBaseVerdict: true,
      instructionZh:
        '【最高优特例】用神虽在月日处于受克或绝地（表面看似无望），但卦中得旺相动爻生扶（绝处逢生），主表面山穷水尽、实则暗藏贵人或转机，断为先抑后扬、绝地反击。',
    },
    coreLogic: '《断易天机·绝处逢生》：用爻遇绝本无用，若得生扶之爻发动相生，如寒谷回春、死灰复燃，求财求谋反主后劲绵长。',
    modernGuidance: '不要被眼前的糟糕数据或表面拒绝吓退，关键资源或贵人会在最吃紧的节点介入托底。',
    timingRule: '应于生扶用神之动爻临值，或用神长生、帝旺之月日。',
    source: '断易天机·卷一·绝处逢生 / 增删卜易·克处逢生章第十三',
  },
  {
    id: 'ly.ov.06',
    nameZh: '合处逢冲与冲中逢合转折律',
    priority: 100,
    triggerPatterns: ['he-to-chong', 'chong-to-he'],
    verdictEffect: {
      polarity: 'context_dependent',
      overrideBaseVerdict: true,
      instructionZh:
        '【最高优特例】本局出现卦象合冲大反转：若是「六合变六冲」，主先合后离、前期顺利但临门一脚生变（唯诉讼、疾病反主灾散病愈）；若是「六冲变六合」，主先散后聚、前期波折磨合但最终握手成交。',
    },
    coreLogic: '《增删卜易·六合章/六冲章》：合处逢冲，事将成而变（讼病喜之）；冲中逢合，散而复聚、先难后易。',
    modernGuidance: '合变冲须盯紧签约、入职、官宣前的最后变量，防煮熟的鸭子飞了；冲变合则需耐住前期冷场与分歧，后程会逐步收拢。',
    timingRule: '合变冲防在变卦冲克之月日；冲变合成于变卦相合之月日。',
    source: '增删卜易·六合章第十九 / 断易天机·合处逢冲',
  },
  {
    id: 'ly.ov.07',
    nameZh: '随鬼入墓滞塞律',
    priority: 100,
    triggerPatterns: ['sui-gui-ru-mu'],
    verdictEffect: {
      polarity: 'negative',
      overrideBaseVerdict: true,
      instructionZh:
        '【最高优特例】世爻或主用神随官鬼同入日辰或动爻墓库（随鬼入墓），主当事人陷入困局、信息闭塞、有劲使不出，百占皆忌（健康尤须谨慎），须待冲开墓库方能脱困。',
    },
    coreLogic: '《断易天机·随官入墓》：世随鬼入墓，昏沉受困、百谋难展；非日辰动爻冲破墓库，难以自拔。',
    modernGuidance: '当前处于被动受制或精力透支状态，不宜强行拍板重大决策，先止损休整、等待外部破局时机。',
    timingRule: '必须等到冲开墓库之月日（如入辰墓待戌日、入丑墓待未日）方见转机。',
    source: '断易天机·卷一·随官入墓 / 增删卜易·随鬼入墓章第三十',
  },
  {
    id: 'ly.ov.08',
    nameZh: '暗动潜发与动逢合绊律',
    priority: 100,
    triggerPatterns: ['dark-move', 'dong-feng-he-zhu'],
    verdictEffect: {
      polarity: 'context_dependent',
      overrideBaseVerdict: false,
      instructionZh:
        '【关键修正】注意盘面中的「暗动」或「动逢合住」：旺相静爻被日辰冲起为暗动，等同明动，代表暗中已有人在推动或酝酿变化；动爻被日月合住则为合绊，力量暂时被锁住，须待冲开之日才兑现。',
    },
    coreLogic: '《增删卜易·暗动章/日辰章》：静爻旺相日冲为暗动，福来不知、祸来未觉；动爻逢合为合住，待冲开之期方行。',
    modernGuidance: '暗动提示幕后已有动作或隐藏变量（暗中相助或暗中竞争）；合绊则提示事情虽已启动但卡在审批、排队或第三方绑定中。',
    timingRule: '暗动应期极快（多在当日或合暗动之日）；动逢合绊须待冲开合神之月日。',
    source: '增删卜易·暗动章第二十二 / 日辰章第十七',
  },
];
