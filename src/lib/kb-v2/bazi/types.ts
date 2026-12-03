export type BaziElement = '木' | '火' | '土' | '金' | '水';

export type BaziTenGod =
  | '比肩'
  | '劫财'
  | '食神'
  | '伤官'
  | '偏财'
  | '正财'
  | '七杀'
  | '正官'
  | '偏印'
  | '正印';

export type PillarPosition = 'year' | 'month' | 'day' | 'hour';

export type StrengthLevel =
  | 'extreme_strong' // 极旺 / 专旺倾向
  | 'strong'         // 偏旺 / 身强
  | 'balanced'       // 中和
  | 'weak'           // 偏弱 / 身弱
  | 'extreme_weak';  // 极弱 / 从格倾向

export type SpecialPatternType =
  | 'none'
  | 'cong_cai'       // 从财格
  | 'cong_sha'       // 从杀/从官格
  | 'cong_er'        // 从儿格（从食伤）
  | 'cong_shi'       // 从势格（财官食伤并旺）
  | 'zhuan_wang'     // 专旺格（曲直/炎上/稼穑/从革/润下）
  | 'jia_cong';      // 假从格

export type BaziFocusArea = 'career' | 'wealth' | 'love' | 'health' | 'general';

export type BaziPatternFlag =
  // 旺衰与从格
  | 'extreme-strong'
  | 'body-strong'
  | 'body-balanced'
  | 'body-weak'
  | 'extreme-weak'
  | 'true-cong'
  | 'fake-cong'
  | 'zhuan-wang'
  // 调候
  | 'cold-chart-needs-fire'
  | 'hot-chart-needs-water'
  | 'dry-chart-needs-water'
  | 'damp-chart-needs-fire'
  | 'tiaohou-present'
  | 'tiaohou-missing'
  // 格局与十神组合（成格/破格/救应）
  | 'shang-guan-jian-guan'
  | 'shang-guan-jian-guan-resolved'
  | 'jin-shui-shang-guan'
  | 'shang-guan-pei-yin'
  | 'shi-shen-zhi-sha'
  | 'sha-yin-xiang-sheng'
  | 'xiao-shen-duo-shi'
  | 'xiao-shen-duo-shi-resolved'
  | 'guan-sha-hun-za'
  | 'bi-jie-duo-cai'
  | 'bi-jie-duo-cai-resolved'
  | 'cai-duo-shen-ruo'
  | 'yang-ren-jia-sha'
  | 'shi-shang-sheng-cai'
  | 'cai-guan-shuang-mei'
  | 'jian-lu-ge'
  | 'yue-ren-ge'
  // 干支刑冲合害与特殊象
  | 'stem-he-hua'
  | 'stem-he-ban'
  | 'branch-liu-chong'
  | 'branch-san-he'
  | 'branch-san-hui'
  | 'branch-san-xing'
  | 'branch-chuan-hai'
  | 'tan-he-wang-chong'
  | 'tomb-chong-open'
  | 'spouse-palace-chong'
  | 'spouse-palace-he'
  | 'spouse-palace-xing-hai'
  | 'month-pillar-chong'
  | 'xun-kong-key'
  | 'sui-yun-bing-lin';

export interface ElementScoreBreakdown {
  element: BaziElement;
  score: number;       // 加权总分
  percentage: number;  // 0-100 保留 1 位小数
  rootCount: number;   // 地支通根次数
  exposedCount: number;// 天干透出次数
}

export interface StrengthProfile {
  dayMasterStem: string;
  dayMasterElement: BaziElement;
  dayMasterPolarity: '阳' | '阴';
  deLing: boolean;                 // 得令（月令本气同我或生我）
  deLingStatus: '旺' | '相' | '休' | '囚' | '死';
  deDiScore: number;               // 得地通根分（本气/中气/余气加权）
  deShiScore: number;              // 得势透干帮扶分
  selfSupportRatio: number;        // 印比帮扶占比 0-100
  level: StrengthLevel;
  specialPattern: SpecialPatternType;
  isTrueCong: boolean;
  summaryZh: string;
  summaryEn: string;
}

export interface TiaoHouProfile {
  climate: '寒' | '暖' | '燥' | '湿' | '平和';
  urgent: boolean;                 // 亥子丑 / 巳午未 / 辰戌丑未燥湿极端月令为 true
  primaryGod: string | null;       // 第一调候天干（如 '丙'、'癸'）
  secondaryGod: string | null;     // 第二调候天干
  primaryElement: BaziElement | null;
  presentInChart: boolean;         // 原局是否自带调候药神
  noteZh: string;
  noteEn: string;
}

export interface PatternProfile {
  mainPatternZh: string;           // 如「正官格」「七杀格」「食神格」「建禄格」「从财格」
  mainPatternEn: string;
  monthCommanderTenGod: BaziTenGod;
  status: '成格' | '破格' | '成而有瑕' | '救应成格' | '从格/专旺';
  brokenReasons: string[];
  rescueReasons: string[];
}

export interface ChartInteraction {
  kind:
    | 'stem_he'
    | 'stem_chong'
    | 'branch_liu_he'
    | 'branch_san_he'
    | 'branch_ban_he'
    | 'branch_san_hui'
    | 'branch_liu_chong'
    | 'branch_san_xing'
    | 'branch_chuan_hai'
    | 'branch_po';
  positions: PillarPosition[];
  chars: string[];
  resultElement?: BaziElement;
  status: '有效' | '合绊' | '贪合忘冲' | '遥冲力微' | '合化成功';
  descriptionZh: string;
}

export interface UsefulGodDecision {
  favorableElements: BaziElement[];      // 喜用五行（按优先级排序）
  unfavorableElements: BaziElement[];    // 忌神五行
  neutralElements: BaziElement[];        // 闲神五行
  tiaoHouElement: BaziElement | null;    // 独立标注调候药神
  conflictNoteZh: string | null;         // 调候与扶抑冲突时的双轨说明
  rationaleZh: string;
  rationaleEn: string;
}

export interface BaziFactSheet {
  gender: 'male' | 'female';
  dayMaster: string;
  fourPillarsText: string;               // 如「甲子 丙寅 戊辰 壬子」
  elementScores: ElementScoreBreakdown[];
  strength: StrengthProfile;
  tiaoHou: TiaoHouProfile;
  pattern: PatternProfile;
  usefulGods: UsefulGodDecision;
  interactions: ChartInteraction[];
  extraShenSha: Record<PillarPosition, string[]>; // 补齐 禄神/羊刃/华盖/天罗地网
  flags: BaziPatternFlag[];
  tenGodCounts: Record<BaziTenGod, number>;
  spousePalace: {
    branch: string;
    mainTenGod: BaziTenGod;
    isFavorable: boolean;
    interactions: string[];
  };
  summaryZh: string;
  summaryEn: string;
}

export interface BaziOverrideRule {
  id: string;
  titleZh: string;
  titleEn: string;
  priority: 100;
  requiredFlags: BaziPatternFlag[];
  excludedFlags?: BaziPatternFlag[];
  verdictZh: string;
  verdictEn: string;
  antiMistakeZh: string;
}

export interface BaziAtomRule {
  id: string;
  category: 'character' | 'career' | 'wealth' | 'love' | 'health' | 'luck' | 'pattern';
  priority: 80 | 60;
  requiredFlags?: BaziPatternFlag[];
  anyFlags?: BaziPatternFlag[];
  focusAreas?: BaziFocusArea[];
  source: string;
  ruleZh: string;
  ruleEn: string;
  modernMappingZh: string;
}

export interface PastEventCandidate {
  year: number;
  age: number;                  // 实际周岁
  lifeStageZh: string;          // 如「学业成长期」「职场与婚恋探索期」
  daYunGanZhi: string;
  liuNianGanZhi: string;
  score: number;
  polarity: '偏吉/突破' | '偏凶/承压' | '吉凶参半/重大转折';
  triggers: string[];           // 命中机制（如「天克地冲日柱」「大运交脱」「三合成局」）
  affectedPalaces: string[];    // 涉及宫位（月柱事业/日柱婚恋等）
  reducedByHe: boolean;         // 是否触发贪合忘冲减力
  verifiableHintsZh: string;    // 结合周岁+喜忌+宫位的可验证现代事件范围
  verifiableHintsEn: string;
}

export interface BaziGoldenCase {
  id: string;
  titleZh: string;
  gender: 'male' | 'female';
  fourPillars: string;
  dayMasterElement: BaziElement;
  flags: BaziPatternFlag[];
  usefulGods: BaziElement[];
  patternSummaryZh: string;
  keyJudgmentsZh: string[];
  pastVerificationZh: string;
  antiDriftNoteZh: string;
}
