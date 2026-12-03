import type {
  ElementName,
  SixBeastName,
  SixRelativeName,
  PalaceName,
} from '@/lib/metaphysics/najia';

/** 现代高频问事场景分类 */
export type ModernTopicKey =
  | 'career'     // 职场 / 事业 / 求职 / 升迁
  | 'exam'       // 考试 / 考公 / 考研 / 证照
  | 'finance'    // 求财 / 投资 / 副业 / 合作 / 回款
  | 'love'       // 婚恋 / 感情 / 暧昧 / 复合
  | 'health'     // 健康 / 疾病 / 就医 / 手术
  | 'lawsuit'    // 诉讼 / 仲裁 / 纠纷 / 维权
  | 'lost_found' // 寻物 / 寻人 / 宠物走失
  | 'property'   // 房产 / 买房 / 租房 / 搬家 / 装修
  | 'general';   // 综合决策 / 其他未归类事项

/** 事项时间尺度 */
export type TimeScale = 'short_term' | 'medium_term' | 'long_term';

/** 求测人角色 */
export type InquirerRole = 'self' | 'male' | 'female' | 'proxy';

/** 意图与用神路由结果 */
export interface IntentRouteResult {
  topic: ModernTopicKey;
  topicLabelZh: string;
  primaryYongShen: SixRelativeName[];
  secondaryYongShen: SixRelativeName[];
  timeScale: TimeScale;
  reason: string;
  confidence: 'high' | 'medium' | 'low';
}

/** 六亲在当前局中的生克角色 */
export type RelativeRole = '用神' | '元神' | '忌神' | '仇神' | '闲神';

/** 月令旺衰六态 */
export type SeasonStrength = '临' | '旺' | '相' | '休' | '囚' | '死';

/** 用神综合强弱评级 */
export type StrengthRating = 'strong' | 'balanced' | 'weak' | 'critical_weak';

/** 动爻化变关系 */
export type TransformKind =
  | '回头生'
  | '回头克'
  | '化进神'
  | '化退神'
  | '化墓'
  | '化绝'
  | '化空'
  | '化冲'
  | '化合'
  | '比和';

/** 飞伏神生克关系 */
export type FuShenRelation = '飞生伏' | '飞克伏' | '伏生飞' | '伏克飞' | '比和';

/** 伏神结构 */
export interface FuShenInfo {
  relative: SixRelativeName;
  branch: string;
  element: ElementName;
  flyToFuRelation: FuShenRelation;
}

/** 单爻确定性事实 */
export interface FactLineDetail {
  lineIndex: number; // 1..6
  lineNameZh: string;
  relative: SixRelativeName;
  role: RelativeRole;
  branch: string;
  element: ElementName;
  sixBeast: SixBeastName;
  isYang: boolean;
  isShi: boolean;
  isYing: boolean;
  isMoving: boolean;
  seasonStrength: SeasonStrength;
  dayRelation: '临' | '生' | '克' | '比' | '冲' | '合' | '无';
  isMonthBreak: boolean;      // 月破（月支冲本爻）
  isDayBreak: boolean;        // 日破（休囚静爻被日支冲）
  isDarkMove: boolean;        // 暗动（旺相静爻被日支冲）
  isXunKong: boolean;         // 旬空
  isVacuumKong: boolean;      // 真空（春土、夏金、秋木、冬火且休囚受克无救）
  isTombInDay: boolean;       // 入日墓
  isTombInMonth: boolean;     // 入月墓
  isCombinedByDay: boolean;   // 动爻被日合绊 / 静爻被日合起
  isCombinedByMonth: boolean; // 被月建合
  fuShen?: FuShenInfo;
  transform?: {
    branch: string;
    element: ElementName;
    relative: SixRelativeName;
    kind: TransformKind;
  };
}

/** 三合局探测结果 */
export interface SanHeBureau {
  branches: [string, string, string];
  resultElement: ElementName;
  nameZh: string;
  sources: string[]; // 如 ['初爻子', '三爻申', '日辰辰']
  effectOnYongShen: '生用' | '克用' | '比和' | '泄用' | '耗用';
  effectOnShi: '生世' | '克世' | '比和' | '泄世' | '耗世';
}

/** 确定性盘面格局与条件枚举 */
export type PatternFlag =
  | 'month-break'          // 用神或关键爻临月破
  | 'day-break'            // 用神或关键爻临日破
  | 'xun-kong'             // 用神或关键爻旬空
  | 'vacuum-kong'          // 用神真空
  | 'dark-move'            // 卦中有暗动之爻
  | 'moving'               // 卦中有动爻
  | 'all-quiet'            // 六爻安静
  | 'single-moving'        // 一爻独发
  | 'multi-moving'         // 多爻乱动（>= 4爻动）
  | 'transform-advance'    // 化进神
  | 'transform-retreat'    // 化退神
  | 'hui-tou-sheng'        // 化回头生
  | 'hui-tou-ke'           // 化回头克
  | 'hua-mu'               // 动而化墓
  | 'hua-jue'              // 动而化绝
  | 'hua-kong'             // 动而化空
  | 'ru-mu'                // 入日墓或月墓
  | 'sui-gui-ru-mu'        // 世爻或用神随官鬼入墓
  | 'liu-chong-gua'        // 本卦为六冲卦
  | 'liu-he-gua'           // 本卦为六合卦
  | 'chong-to-he'          // 六冲变六合
  | 'he-to-chong'          // 六合变六冲
  | 'fan-yin'              // 卦或爻反吟
  | 'fu-yin'               // 卦或爻伏吟
  | 'shi-ying-chong'       // 世应相冲
  | 'shi-ying-he'          // 世应相合
  | 'yong-shen-bu-xian'    // 主用神不上卦（需看伏神）
  | 'yong-shen-liang-xian' // 主用神两现或多现
  | 'tan-sheng-wang-ke'    // 贪生忘克（忌神与元神同动，忌生元、元生用）
  | 'ke-chu-feng-sheng'    // 克处逢生（用神受克但有动爻生用或制忌）
  | 'zhu-gui-shang-shen'   // 助鬼伤身陷阱（官鬼克世且妻财与子孙同动，子生财、财生鬼）
  | 'san-he-ju'            // 构成三合局
  | 'dong-feng-he-zhu'     // 动爻被日月合住
  | 'ji-shen-kong-po-mu';  // 忌神逢空、月破、入墓或化绝

/** 主用神综合评估 */
export interface YongShenAssessment {
  primaryRelative: SixRelativeName;
  appearsInChart: boolean;
  selectedLines: FactLineDetail[];
  hiddenFuShen?: {
    lineIndex: number;
    fuShen: FuShenInfo;
    isUsable: boolean;
    usabilityReasons: string[];
  };
  rating: StrengthRating;
  summaryZh: string;
}

/** 确定性盘面事实总表（由 facts.ts 纯代码输出） */
export interface LiuYaoFactSheet {
  timeInfo: {
    yearGanZhi: string;
    monthZhi: string;
    dayGan: string;
    dayZhi: string;
    xunKong: [string, string];
  };
  hexInfo: {
    primaryName: string;
    transformedName: string | null;
    palace: PalaceName;
    palaceElement: ElementName;
    generationName: string;
    shiIndex: number; // 1..6
    yingIndex: number; // 1..6
    movingCount: number;
    movingIndices: number[];
  };
  route: IntentRouteResult;
  lines: FactLineDetail[];
  yongShenAssessment: YongShenAssessment;
  shiLine: FactLineDetail;
  yingLine: FactLineDetail;
  shiYingRelation: '世生应' | '应生世' | '世克应' | '应克世' | '比和' | '相冲' | '相合';
  sanHeBureaus: SanHeBureau[];
  patterns: PatternFlag[];
  patternNotes: string[];
}

/** 最高优特例覆写规则 */
export interface OverrideRule {
  id: string;
  nameZh: string;
  priority: 100;
  triggerPatterns: PatternFlag[];
  requiredTopics?: ModernTopicKey[];
  excludedTopics?: ModernTopicKey[];
  verdictEffect: {
    polarity: 'positive' | 'negative' | 'mixed' | 'context_dependent';
    overrideBaseVerdict: boolean;
    instructionZh: string;
  };
  coreLogic: string;
  modernGuidance: string;
  timingRule: string;
  source: string;
}

/** 原子断法规则（Step 3 注入用） */
export interface AtomRule {
  id: string;
  priority: 80 | 60;
  module:
    | 'wangshuai'
    | 'dongbian'
    | 'xunkong'
    | 'month_break'
    | 'feifu'
    | 'shiying'
    | 'dufa_luandong'
    | 'fanyin_fuyin'
    | 'sanhe'
    | 'yingqi';
  triggerPatterns: PatternFlag[];
  requiredTopics?: ModernTopicKey[];
  excludedTopics?: ModernTopicKey[];
  coreLogic: string;
  modernGuidance: string;
  timingRule?: string;
  source: string;
}

/** 流派冲突裁决原则 */
export interface AdjudicationPolicy {
  id: string;
  conflictTopic: string;
  rulingZh: string;
  promptInstructionZh: string;
}

/** 结构化黄金实战硬案例（仅收具备完整盘面、推理链与验证反馈的案例） */
export interface GoldenCase {
  id: string;
  titleZh: string;
  topic: ModernTopicKey;
  primaryYongShen: SixRelativeName;
  chartSummary: string;          // 时空干支、本变卦与动爻
  triggerPatterns: PatternFlag[]; // 核心盘面格局标签（用于硬过滤与打分）
  reasoningChain: string;        // 标准思维链推演示范
  verdict: '成' | '不成' | '成而有阻' | '吉' | '凶' | '先难后易' | '先合后离';
  timing: string;                // 应期推法与验证结果
  modernTakeaway: string;        // 现代解卦迁移要点
  source: string;
}
