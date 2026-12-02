import type { BaZiCalculationResult, WuXing } from '@/lib/metaphysics/bazi';
import type {
  BaziElement,
  BaziFactSheet,
  BaziPatternFlag,
  BaziTenGod,
  ChartInteraction,
  ElementScoreBreakdown,
  PatternProfile,
  PillarPosition,
  SpecialPatternType,
  StrengthLevel,
  StrengthProfile,
  TiaoHouProfile,
  UsefulGodDecision,
} from './types';

const WUXING_TO_ZH: Record<WuXing, BaziElement> = {
  Wood: '木',
  Fire: '火',
  Earth: '土',
  Metal: '金',
  Water: '水',
};

const STEM_ELEMENT: Record<string, BaziElement> = {
  甲: '木', 乙: '木',
  丙: '火', 丁: '火',
  戊: '土', 己: '土',
  庚: '金', 辛: '金',
  壬: '水', 癸: '水',
};

const STEM_POLARITY: Record<string, '阳' | '阴'> = {
  甲: '阳', 丙: '阳', 戊: '阳', 庚: '阳', 壬: '阳',
  乙: '阴', 丁: '阴', 己: '阴', 辛: '阴', 癸: '阴',
};

const BRANCH_ELEMENT: Record<string, BaziElement> = {
  寅: '木', 卯: '木',
  巳: '火', 午: '火',
  辰: '土', 戌: '土', 丑: '土', 未: '土',
  申: '金', 酉: '金',
  亥: '水', 子: '水',
};

const HIDE_GAN_FALLBACK: Record<string, string[]> = {
  子: ['癸'],
  丑: ['己', '癸', '辛'],
  寅: ['甲', '丙', '戊'],
  卯: ['乙'],
  辰: ['戊', '乙', '癸'],
  巳: ['丙', '庚', '戊'],
  午: ['丁', '己'],
  未: ['己', '丁', '乙'],
  申: ['庚', '壬', '戊'],
  酉: ['辛'],
  戌: ['戊', '辛', '丁'],
  亥: ['壬', '甲'],
};

const GENERATES: Record<BaziElement, BaziElement> = {
  木: '火',
  火: '土',
  土: '金',
  金: '水',
  水: '木',
};

const GENERATED_BY: Record<BaziElement, BaziElement> = {
  木: '水',
  火: '木',
  土: '火',
  金: '土',
  水: '金',
};

const OVERCOMES: Record<BaziElement, BaziElement> = {
  木: '土',
  土: '水',
  水: '火',
  火: '金',
  金: '木',
};

const OVERCOME_BY: Record<BaziElement, BaziElement> = {
  木: '金',
  金: '火',
  火: '水',
  水: '土',
  土: '木',
};

const ALL_ELEMENTS: BaziElement[] = ['木', '火', '土', '金', '水'];

const TEN_GOD_EN: Record<BaziTenGod, string> = {
  比肩: 'Friend',
  劫财: 'Rob Wealth',
  食神: 'Eating God',
  伤官: 'Hurting Officer',
  偏财: 'Indirect Wealth',
  正财: 'Direct Wealth',
  七杀: 'Seven Killings',
  正官: 'Direct Officer',
  偏印: 'Indirect Resource',
  正印: 'Direct Resource',
};

function calcTenGod(dayStem: string, targetStem: string): BaziTenGod {
  const dEl = STEM_ELEMENT[dayStem] ?? '木';
  const tEl = STEM_ELEMENT[targetStem] ?? '木';
  const samePol = STEM_POLARITY[dayStem] === STEM_POLARITY[targetStem];

  if (dEl === tEl) return samePol ? '比肩' : '劫财';
  if (GENERATES[dEl] === tEl) return samePol ? '食神' : '伤官';
  if (GENERATED_BY[dEl] === tEl) return samePol ? '偏印' : '正印';
  if (OVERCOMES[dEl] === tEl) return samePol ? '偏财' : '正财';
  return samePol ? '七杀' : '正官';
}

function getHiddenRatios(count: number): number[] {
  if (count <= 1) return [1.0];
  if (count === 2) return [0.7, 0.3];
  return [0.7, 0.2, 0.1];
}

// 《穷通宝鉴》十天干 × 十二月令调候用神简表
const TIAOHOU_TABLE: Record<string, Record<string, { primary: string | null; secondary: string | null }>> = {
  甲: {
    寅: { primary: '丙', secondary: '癸' }, 卯: { primary: '庚', secondary: '丁' },
    辰: { primary: '庚', secondary: '丁' }, 巳: { primary: '癸', secondary: '庚' },
    午: { primary: '癸', secondary: '庚' }, 未: { primary: '癸', secondary: '庚' },
    申: { primary: '庚', secondary: '丁' }, 酉: { primary: '丁', secondary: '庚' },
    戌: { primary: '庚', secondary: '甲' }, 亥: { primary: '庚', secondary: '丁' },
    子: { primary: '丁', secondary: '丙' }, 丑: { primary: '丁', secondary: '丙' },
  },
  乙: {
    寅: { primary: '丙', secondary: '癸' }, 卯: { primary: '丙', secondary: '癸' },
    辰: { primary: '癸', secondary: '丙' }, 巳: { primary: '癸', secondary: null },
    午: { primary: '癸', secondary: '丙' }, 未: { primary: '癸', secondary: '丙' },
    申: { primary: '丙', secondary: '癸' }, 酉: { primary: '癸', secondary: '丙' },
    戌: { primary: '癸', secondary: '甲' }, 亥: { primary: '丙', secondary: '戊' },
    子: { primary: '丙', secondary: null }, 丑: { primary: '丙', secondary: null },
  },
  丙: {
    寅: { primary: '壬', secondary: '庚' }, 卯: { primary: '壬', secondary: '己' },
    辰: { primary: '壬', secondary: '甲' }, 巳: { primary: '壬', secondary: '癸' },
    午: { primary: '壬', secondary: '庚' }, 未: { primary: '壬', secondary: '庚' },
    申: { primary: '壬', secondary: '戊' }, 酉: { primary: '壬', secondary: '癸' },
    戌: { primary: '甲', secondary: '壬' }, 亥: { primary: '甲', secondary: '戊' },
    子: { primary: '壬', secondary: '甲' }, 丑: { primary: '壬', secondary: '甲' },
  },
  丁: {
    寅: { primary: '甲', secondary: '庚' }, 卯: { primary: '庚', secondary: '甲' },
    辰: { primary: '甲', secondary: '庚' }, 巳: { primary: '甲', secondary: '庚' },
    午: { primary: '壬', secondary: '庚' }, 未: { primary: '壬', secondary: '甲' },
    申: { primary: '甲', secondary: '庚' }, 酉: { primary: '甲', secondary: '丙' },
    戌: { primary: '甲', secondary: '庚' }, 亥: { primary: '甲', secondary: '庚' },
    子: { primary: '甲', secondary: '庚' }, 丑: { primary: '甲', secondary: '庚' },
  },
  戊: {
    寅: { primary: '丙', secondary: '甲' }, 卯: { primary: '丙', secondary: '甲' },
    辰: { primary: '甲', secondary: '丙' }, 巳: { primary: '甲', secondary: '癸' },
    午: { primary: '壬', secondary: '甲' }, 未: { primary: '癸', secondary: '甲' },
    申: { primary: '丙', secondary: '癸' }, 酉: { primary: '丙', secondary: '癸' },
    戌: { primary: '甲', secondary: '丙' }, 亥: { primary: '甲', secondary: '丙' },
    子: { primary: '丙', secondary: '甲' }, 丑: { primary: '丙', secondary: '甲' },
  },
  己: {
    寅: { primary: '丙', secondary: '甲' }, 卯: { primary: '甲', secondary: '癸' },
    辰: { primary: '丙', secondary: '癸' }, 巳: { primary: '癸', secondary: '丙' },
    午: { primary: '癸', secondary: '丙' }, 未: { primary: '癸', secondary: '丙' },
    申: { primary: '丙', secondary: '癸' }, 酉: { primary: '丙', secondary: '癸' },
    戌: { primary: '甲', secondary: '丙' }, 亥: { primary: '丙', secondary: '甲' },
    子: { primary: '丙', secondary: '甲' }, 丑: { primary: '丙', secondary: '甲' },
  },
  庚: {
    寅: { primary: '戊', secondary: '甲' }, 卯: { primary: '丁', secondary: '甲' },
    辰: { primary: '甲', secondary: '丁' }, 巳: { primary: '壬', secondary: '戊' },
    午: { primary: '壬', secondary: '癸' }, 未: { primary: '丁', secondary: '甲' },
    申: { primary: '丁', secondary: '甲' }, 酉: { primary: '丁', secondary: '甲' },
    戌: { primary: '甲', secondary: '壬' }, 亥: { primary: '丁', secondary: '丙' },
    子: { primary: '丁', secondary: '丙' }, 丑: { primary: '丙', secondary: '丁' },
  },
  辛: {
    寅: { primary: '己', secondary: '壬' }, 卯: { primary: '壬', secondary: '甲' },
    辰: { primary: '壬', secondary: '甲' }, 巳: { primary: '壬', secondary: '甲' },
    午: { primary: '壬', secondary: '癸' }, 未: { primary: '壬', secondary: '庚' },
    申: { primary: '壬', secondary: '甲' }, 酉: { primary: '壬', secondary: null },
    戌: { primary: '壬', secondary: '甲' }, 亥: { primary: '壬', secondary: '丙' },
    子: { primary: '丙', secondary: '壬' }, 丑: { primary: '丙', secondary: '壬' },
  },
  壬: {
    寅: { primary: '庚', secondary: '丙' }, 卯: { primary: '戊', secondary: '辛' },
    辰: { primary: '甲', secondary: '庚' }, 巳: { primary: '壬', secondary: '庚' },
    午: { primary: '癸', secondary: '庚' }, 未: { primary: '辛', secondary: '甲' },
    申: { primary: '戊', secondary: '丁' }, 酉: { primary: '甲', secondary: '庚' },
    戌: { primary: '甲', secondary: '丙' }, 亥: { primary: '戊', secondary: '丙' },
    子: { primary: '戊', secondary: '丙' }, 丑: { primary: '丙', secondary: '甲' },
  },
  癸: {
    寅: { primary: '辛', secondary: '丙' }, 卯: { primary: '庚', secondary: '辛' },
    辰: { primary: '丙', secondary: '辛' }, 巳: { primary: '辛', secondary: null },
    午: { primary: '庚', secondary: '辛' }, 未: { primary: '庚', secondary: '辛' },
    申: { primary: '丁', secondary: null }, 酉: { primary: '辛', secondary: '丙' },
    戌: { primary: '辛', secondary: '甲' }, 亥: { primary: '丙', secondary: '辛' },
    子: { primary: '丙', secondary: '辛' }, 丑: { primary: '丙', secondary: '丁' },
  },
};

const STEM_HE_PAIRS: Array<[string, string, BaziElement]> = [
  ['甲', '己', '土'],
  ['乙', '庚', '金'],
  ['丙', '辛', '水'],
  ['丁', '壬', '木'],
  ['戊', '癸', '火'],
];

const STEM_CHONG_PAIRS: Array<[string, string]> = [
  ['甲', '庚'],
  ['乙', '辛'],
  ['丙', '壬'],
  ['丁', '癸'],
];

const BRANCH_LIU_HE: Array<[string, string, BaziElement]> = [
  ['子', '丑', '土'],
  ['寅', '亥', '木'],
  ['卯', '戌', '火'],
  ['辰', '酉', '金'],
  ['巳', '申', '水'],
  ['午', '未', '火'],
];

const BRANCH_SAN_HE: Array<[string, string, string, BaziElement, string]> = [
  ['申', '子', '辰', '水', '子'],
  ['亥', '卯', '未', '木', '卯'],
  ['寅', '午', '戌', '火', '午'],
  ['巳', '酉', '丑', '金', '酉'],
];

const BRANCH_SAN_HUI: Array<[string, string, string, BaziElement]> = [
  ['寅', '卯', '辰', '木'],
  ['巳', '午', '未', '火'],
  ['申', '酉', '戌', '金'],
  ['亥', '子', '丑', '水'],
];

const BRANCH_LIU_CHONG: Array<[string, string]> = [
  ['子', '午'],
  ['丑', '未'],
  ['寅', '申'],
  ['卯', '酉'],
  ['辰', '戌'],
  ['巳', '亥'],
];

const BRANCH_CHUAN_HAI: Array<[string, string]> = [
  ['子', '未'],
  ['丑', '午'],
  ['寅', '巳'],
  ['卯', '辰'],
  ['申', '亥'],
  ['酉', '戌'],
];

const BRANCH_THREE_XING: Array<[string, string, string]> = [
  ['寅', '巳', '申'],
  ['丑', '戌', '未'],
];

const POS_ZH: Record<PillarPosition, string> = {
  year: '年',
  month: '月',
  day: '日',
  hour: '时',
};

function computeExtraShenSha(data: BaZiCalculationResult): Record<PillarPosition, string[]> {
  const dm = data.dayMaster.stem;
  const yearZhi = data.pillars.year.zhi;
  const dayZhi = data.pillars.day.zhi;

  const luMap: Record<string, string> = {
    甲: '寅', 乙: '卯', 丙: '巳', 戊: '巳', 丁: '午', 己: '午',
    庚: '申', 辛: '酉', 壬: '亥', 癸: '子',
  };
  const yangRenMap: Record<string, string> = {
    甲: '卯', 丙: '午', 戊: '午', 庚: '酉', 壬: '子',
  };
  const huaGaiMap: Record<string, string> = {
    寅: '戌', 午: '戌', 戌: '戌',
    申: '辰', 子: '辰', 辰: '辰',
    亥: '未', 卯: '未', 未: '未',
    巳: '丑', 酉: '丑', 丑: '丑',
  };

  const branches = [data.pillars.year.zhi, data.pillars.month.zhi, data.pillars.day.zhi, data.pillars.hour.zhi];
  const hasTianLuo = branches.includes('戌') && branches.includes('亥');
  const hasDiWang = branches.includes('辰') && branches.includes('巳');

  const result: Record<PillarPosition, string[]> = {
    year: [],
    month: [],
    day: [],
    hour: [],
  };

  const entries: Array<[PillarPosition, string]> = [
    ['year', data.pillars.year.zhi],
    ['month', data.pillars.month.zhi],
    ['day', data.pillars.day.zhi],
    ['hour', data.pillars.hour.zhi],
  ];

  for (const [pos, zhi] of entries) {
    const list: string[] = [];
    if (luMap[dm] === zhi) list.push('禄神');
    if (yangRenMap[dm] === zhi) list.push('羊刃');
    if (huaGaiMap[yearZhi] === zhi || huaGaiMap[dayZhi] === zhi) list.push('华盖');
    if (hasTianLuo && (zhi === '戌' || zhi === '亥')) list.push('天罗');
    if (hasDiWang && (zhi === '辰' || zhi === '巳')) list.push('地网');
    result[pos] = list;
  }

  return result;
}

function analyzeInteractions(data: BaZiCalculationResult): {
  interactions: ChartInteraction[];
  heBranches: Set<PillarPosition>;
  chongBranches: Set<PillarPosition>;
  xingHaiBranches: Set<PillarPosition>;
  hasTanHeWangChong: boolean;
  hasTombChongOpen: boolean;
  hasMonthChong: boolean;
  spouseInteractions: string[];
  hasStemHeHua: boolean;
  hasStemHeBan: boolean;
  hasSanHe: boolean;
  hasSanHui: boolean;
  hasLiuChong: boolean;
  hasSanXing: boolean;
  hasChuanHai: boolean;
} {
  const pillars: Array<{ pos: PillarPosition; gan: string; zhi: string }> = [
    { pos: 'year', gan: data.pillars.year.gan, zhi: data.pillars.year.zhi },
    { pos: 'month', gan: data.pillars.month.gan, zhi: data.pillars.month.zhi },
    { pos: 'day', gan: data.pillars.day.gan, zhi: data.pillars.day.zhi },
    { pos: 'hour', gan: data.pillars.hour.gan, zhi: data.pillars.hour.zhi },
  ];

  const monthEl = BRANCH_ELEMENT[data.pillars.month.zhi] ?? '土';
  const interactions: ChartInteraction[] = [];
  const heBranches = new Set<PillarPosition>();
  const chongBranches = new Set<PillarPosition>();
  const xingHaiBranches = new Set<PillarPosition>();
  const spouseInteractions: string[] = [];

  let hasStemHeHua = false;
  let hasStemHeBan = false;
  let hasSanHe = false;
  let hasSanHui = false;
  let hasLiuChong = false;
  let hasSanXing = false;
  let hasChuanHai = false;
  let hasTanHeWangChong = false;
  let hasTombChongOpen = false;
  let hasMonthChong = false;

  // 1. 相邻天干五合 & 四冲
  for (let i = 0; i < pillars.length - 1; i++) {
    const a = pillars[i];
    const b = pillars[i + 1];
    for (const [s1, s2, resEl] of STEM_HE_PAIRS) {
      if ((a.gan === s1 && b.gan === s2) || (a.gan === s2 && b.gan === s1)) {
        const hua = monthEl === resEl || GENERATES[monthEl] === resEl;
        if (hua) hasStemHeHua = true;
        else hasStemHeBan = true;
        interactions.push({
          kind: 'stem_he',
          positions: [a.pos, b.pos],
          chars: [a.gan, b.gan],
          resultElement: resEl,
          status: hua ? '合化成功' : '合绊',
          descriptionZh: `${POS_ZH[a.pos]}干${a.gan}与${POS_ZH[b.pos]}干${b.gan}合${hua ? `化${resEl}` : '而不化（合绊）'}`,
        });
      }
    }
    for (const [s1, s2] of STEM_CHONG_PAIRS) {
      if ((a.gan === s1 && b.gan === s2) || (a.gan === s2 && b.gan === s1)) {
        interactions.push({
          kind: 'stem_chong',
          positions: [a.pos, b.pos],
          chars: [a.gan, b.gan],
          status: '有效',
          descriptionZh: `${POS_ZH[a.pos]}干${a.gan}与${POS_ZH[b.pos]}干${b.gan}相冲`,
        });
      }
    }
  }

  // 2. 地支三会
  const zhiList = pillars.map((p) => p.zhi);
  for (const [z1, z2, z3, resEl] of BRANCH_SAN_HUI) {
    if (zhiList.includes(z1) && zhiList.includes(z2) && zhiList.includes(z3)) {
      hasSanHui = true;
      const positions = pillars.filter((p) => p.zhi === z1 || p.zhi === z2 || p.zhi === z3).map((p) => p.pos);
      positions.forEach((pos) => heBranches.add(pos));
      const desc = `${z1}${z2}${z3}三会${resEl}局`;
      interactions.push({
        kind: 'branch_san_hui',
        positions,
        chars: [z1, z2, z3],
        resultElement: resEl,
        status: '合化成功',
        descriptionZh: desc,
      });
      if (positions.includes('day')) spouseInteractions.push(desc);
    }
  }

  // 3. 地支三合 & 半三合
  for (const [z1, z2, z3, resEl, center] of BRANCH_SAN_HE) {
    const has1 = zhiList.includes(z1);
    const has2 = zhiList.includes(z2);
    const has3 = zhiList.includes(z3);
    if (has1 && has2 && has3) {
      hasSanHe = true;
      const positions = pillars.filter((p) => p.zhi === z1 || p.zhi === z2 || p.zhi === z3).map((p) => p.pos);
      positions.forEach((pos) => heBranches.add(pos));
      const desc = `${z1}${z2}${z3}三合${resEl}局`;
      interactions.push({
        kind: 'branch_san_he',
        positions,
        chars: [z1, z2, z3],
        resultElement: resEl,
        status: '合化成功',
        descriptionZh: desc,
      });
      if (positions.includes('day')) spouseInteractions.push(desc);
    } else if (zhiList.includes(center)) {
      // 检查相邻半三合
      for (let i = 0; i < pillars.length - 1; i++) {
        const a = pillars[i];
        const b = pillars[i + 1];
        const pair = [a.zhi, b.zhi];
        if (pair.includes(center) && (pair.includes(z1) || pair.includes(z3)) && a.zhi !== b.zhi) {
          heBranches.add(a.pos);
          heBranches.add(b.pos);
          const desc = `${a.zhi}${b.zhi}半合${resEl}`;
          interactions.push({
            kind: 'branch_ban_he',
            positions: [a.pos, b.pos],
            chars: [a.zhi, b.zhi],
            resultElement: resEl,
            status: '有效',
            descriptionZh: desc,
          });
          if (a.pos === 'day' || b.pos === 'day') spouseInteractions.push(desc);
        }
      }
    }
  }

  // 4. 地支六合（重点检测相邻柱）
  for (let i = 0; i < pillars.length - 1; i++) {
    const a = pillars[i];
    const b = pillars[i + 1];
    for (const [z1, z2, resEl] of BRANCH_LIU_HE) {
      if ((a.zhi === z1 && b.zhi === z2) || (a.zhi === z2 && b.zhi === z1)) {
        heBranches.add(a.pos);
        heBranches.add(b.pos);
        const desc = `${POS_ZH[a.pos]}支${a.zhi}与${POS_ZH[b.pos]}支${b.zhi}六合（${resEl}）`;
        interactions.push({
          kind: 'branch_liu_he',
          positions: [a.pos, b.pos],
          chars: [a.zhi, b.zhi],
          resultElement: resEl,
          status: '有效',
          descriptionZh: desc,
        });
        if (a.pos === 'day' || b.pos === 'day') spouseInteractions.push(desc);
      }
    }
  }

  // 5. 地支六冲（判定是否被邻支合局触发“贪合忘冲”）
  for (let i = 0; i < pillars.length; i++) {
    for (let j = i + 1; j < pillars.length; j++) {
      const a = pillars[i];
      const b = pillars[j];
      for (const [z1, z2] of BRANCH_LIU_CHONG) {
        if ((a.zhi === z1 && b.zhi === z2) || (a.zhi === z2 && b.zhi === z1)) {
          hasLiuChong = true;
          chongBranches.add(a.pos);
          chongBranches.add(b.pos);
          if (a.pos === 'month' || b.pos === 'month') hasMonthChong = true;
          if ((z1 === '辰' && z2 === '戌') || (z1 === '丑' && z2 === '未')) {
            hasTombChongOpen = true;
          }
          const isMitigated = heBranches.has(a.pos) || heBranches.has(b.pos);
          if (isMitigated) hasTanHeWangChong = true;
          const status = isMitigated ? '贪合忘冲' : j - i >= 2 ? '遥冲力微' : '有效';
          const desc = `${POS_ZH[a.pos]}支${a.zhi}与${POS_ZH[b.pos]}支${b.zhi}相冲${isMitigated ? '（贪合忘冲减力）' : ''}`;
          interactions.push({
            kind: 'branch_liu_chong',
            positions: [a.pos, b.pos],
            chars: [a.zhi, b.zhi],
            status,
            descriptionZh: desc,
          });
          if (a.pos === 'day' || b.pos === 'day') spouseInteractions.push(desc);
        }
      }
    }
  }

  // 6. 地支三刑（含子卯相刑、自刑）
  for (const [x1, x2, x3] of BRANCH_THREE_XING) {
    if (zhiList.includes(x1) && zhiList.includes(x2) && zhiList.includes(x3)) {
      hasSanXing = true;
      const positions = pillars.filter((p) => p.zhi === x1 || p.zhi === x2 || p.zhi === x3).map((p) => p.pos);
      positions.forEach((pos) => xingHaiBranches.add(pos));
      const desc = `${x1}${x2}${x3}三刑`;
      interactions.push({
        kind: 'branch_san_xing',
        positions,
        chars: [x1, x2, x3],
        status: '有效',
        descriptionZh: desc,
      });
      if (positions.includes('day')) spouseInteractions.push(desc);
    }
  }
  for (let i = 0; i < pillars.length; i++) {
    for (let j = i + 1; j < pillars.length; j++) {
      const a = pillars[i];
      const b = pillars[j];
      if ((a.zhi === '子' && b.zhi === '卯') || (a.zhi === '卯' && b.zhi === '子')) {
        hasSanXing = true;
        xingHaiBranches.add(a.pos);
        xingHaiBranches.add(b.pos);
        const desc = `${POS_ZH[a.pos]}支${a.zhi}与${POS_ZH[b.pos]}支${b.zhi}相刑`;
        interactions.push({
          kind: 'branch_san_xing',
          positions: [a.pos, b.pos],
          chars: [a.zhi, b.zhi],
          status: '有效',
          descriptionZh: desc,
        });
        if (a.pos === 'day' || b.pos === 'day') spouseInteractions.push(desc);
      } else if (a.zhi === b.zhi && ['辰', '午', '酉', '亥'].includes(a.zhi)) {
        hasSanXing = true;
        xingHaiBranches.add(a.pos);
        xingHaiBranches.add(b.pos);
        const desc = `${POS_ZH[a.pos]}支与${POS_ZH[b.pos]}支${a.zhi}${b.zhi}自刑`;
        interactions.push({
          kind: 'branch_san_xing',
          positions: [a.pos, b.pos],
          chars: [a.zhi, b.zhi],
          status: '有效',
          descriptionZh: desc,
        });
        if (a.pos === 'day' || b.pos === 'day') spouseInteractions.push(desc);
      }

      // 7. 六穿害
      for (const [h1, h2] of BRANCH_CHUAN_HAI) {
        if ((a.zhi === h1 && b.zhi === h2) || (a.zhi === h2 && b.zhi === h1)) {
          hasChuanHai = true;
          xingHaiBranches.add(a.pos);
          xingHaiBranches.add(b.pos);
          const desc = `${POS_ZH[a.pos]}支${a.zhi}与${POS_ZH[b.pos]}支${b.zhi}相害`;
          interactions.push({
            kind: 'branch_chuan_hai',
            positions: [a.pos, b.pos],
            chars: [a.zhi, b.zhi],
            status: '有效',
            descriptionZh: desc,
          });
          if (a.pos === 'day' || b.pos === 'day') spouseInteractions.push(desc);
        }
      }
    }
  }

  return {
    interactions,
    heBranches,
    chongBranches,
    xingHaiBranches,
    hasTanHeWangChong,
    hasTombChongOpen,
    hasMonthChong,
    spouseInteractions,
    hasStemHeHua,
    hasStemHeBan,
    hasSanHe,
    hasSanHui,
    hasLiuChong,
    hasSanXing,
    hasChuanHai,
  };
}

/**
 * 确定性八字盘面事实引擎（0% AI 参与）
 */
export function buildBaziFactSheet(data: BaZiCalculationResult): BaziFactSheet {
  const gender: 'male' | 'female' = data.yun?.gender === 'female' ? 'female' : 'male';
  const dmStem = data.dayMaster.stem;
  const dmElement = WUXING_TO_ZH[data.dayMaster.element] ?? STEM_ELEMENT[dmStem] ?? '木';
  const dmPolarity = STEM_POLARITY[dmStem] ?? '阳';
  const resourceElement = GENERATED_BY[dmElement];
  const outputElement = GENERATES[dmElement];
  const wealthElement = OVERCOMES[dmElement];
  const officerElement = OVERCOME_BY[dmElement];

  const fourPillarsText = `${data.pillars.year.gan}${data.pillars.year.zhi} ${data.pillars.month.gan}${data.pillars.month.zhi} ${data.pillars.day.gan}${data.pillars.day.zhi} ${data.pillars.hour.gan}${data.pillars.hour.zhi}`;

  // 1. 藏干加权五行分（总计 100 分）
  const rawScore: Record<BaziElement, number> = { 木: 0, 火: 0, 土: 0, 金: 0, 水: 0 };
  const rootCount: Record<BaziElement, number> = { 木: 0, 火: 0, 土: 0, 金: 0, 水: 0 };
  const exposedCount: Record<BaziElement, number> = { 木: 0, 火: 0, 土: 0, 金: 0, 水: 0 };

  const stemEntries: Array<{ stem: string; weight: number }> = [
    { stem: data.pillars.year.gan, weight: 6 },
    { stem: data.pillars.month.gan, weight: 12 },
    { stem: data.pillars.hour.gan, weight: 10 },
  ];
  for (const s of [data.pillars.year.gan, data.pillars.month.gan, data.pillars.day.gan, data.pillars.hour.gan]) {
    const el = STEM_ELEMENT[s];
    if (el) exposedCount[el] += 1;
  }
  for (const { stem, weight } of stemEntries) {
    const el = STEM_ELEMENT[stem];
    if (el) rawScore[el] += weight;
  }

  const branchEntries: Array<{ pos: PillarPosition; zhi: string; hideGan: string[]; weight: number }> = [
    { pos: 'year', zhi: data.pillars.year.zhi, hideGan: data.pillars.year.hideGan ?? HIDE_GAN_FALLBACK[data.pillars.year.zhi] ?? [], weight: 6 },
    { pos: 'month', zhi: data.pillars.month.zhi, hideGan: data.pillars.month.hideGan ?? HIDE_GAN_FALLBACK[data.pillars.month.zhi] ?? [], weight: 40 },
    { pos: 'day', zhi: data.pillars.day.zhi, hideGan: data.pillars.day.hideGan ?? HIDE_GAN_FALLBACK[data.pillars.day.zhi] ?? [], weight: 16 },
    { pos: 'hour', zhi: data.pillars.hour.zhi, hideGan: data.pillars.hour.hideGan ?? HIDE_GAN_FALLBACK[data.pillars.hour.zhi] ?? [], weight: 10 },
  ];

  let hasDmMainOrMidRoot = false;
  let hasResourceMainRoot = false;
  let anyDmRootCount = 0;
  let deDiScore = 0;

  for (const br of branchEntries) {
    const hg = br.hideGan.length > 0 ? br.hideGan : HIDE_GAN_FALLBACK[br.zhi] ?? [];
    const ratios = getHiddenRatios(hg.length);
    const seenInBranch = new Set<BaziElement>();

    hg.forEach((stem, idx) => {
      const el = STEM_ELEMENT[stem];
      if (!el) return;
      const pts = br.weight * (ratios[idx] ?? 0);
      rawScore[el] += pts;
      if (!seenInBranch.has(el)) {
        rootCount[el] += 1;
        seenInBranch.add(el);
      }
      if (el === dmElement || el === resourceElement) {
        deDiScore += pts;
      }
      if (el === dmElement) {
        anyDmRootCount += 1;
        if (idx <= 1) hasDmMainOrMidRoot = true;
      }
      if (el === resourceElement && idx === 0) {
        hasResourceMainRoot = true;
      }
    });
  }

  let deShiScore = 0;
  for (const { stem, weight } of stemEntries) {
    const el = STEM_ELEMENT[stem];
    if (el === dmElement || el === resourceElement) {
      deShiScore += weight;
    }
  }

  const elementScores: ElementScoreBreakdown[] = ALL_ELEMENTS.map((el) => ({
    element: el,
    score: Math.round(rawScore[el] * 10) / 10,
    percentage: Math.round(rawScore[el] * 10) / 10,
    rootCount: rootCount[el],
    exposedCount: exposedCount[el],
  }));

  const selfSupportRatio = Math.round((rawScore[dmElement] + rawScore[resourceElement]) * 10) / 10;

  // 月令旺相休囚死
  const monthZhi = data.pillars.month.zhi;
  const monthEl = BRANCH_ELEMENT[monthZhi] ?? '土';
  let deLingStatus: StrengthProfile['deLingStatus'] = '休';
  if (monthEl === dmElement) deLingStatus = '旺';
  else if (monthEl === resourceElement) deLingStatus = '相';
  else if (monthEl === outputElement) deLingStatus = '休';
  else if (monthEl === officerElement) deLingStatus = '囚';
  else deLingStatus = '死';
  const deLing = deLingStatus === '旺' || deLingStatus === '相';

  const keXieRatio = rawScore[outputElement] + rawScore[wealthElement] + rawScore[officerElement];
  let level: StrengthLevel;
  if (selfSupportRatio >= 72 && keXieRatio < 20) level = 'extreme_strong';
  else if (selfSupportRatio >= 53) level = 'strong';
  else if (selfSupportRatio >= 44) level = 'balanced';
  else if (selfSupportRatio >= 22) level = 'weak';
  else level = 'extreme_weak';

  // 统计非日主十神个数
  const tenGodCounts: Record<BaziTenGod, number> = {
    比肩: 0, 劫财: 0, 食神: 0, 伤官: 0, 偏财: 0,
    正财: 0, 七杀: 0, 正官: 0, 偏印: 0, 正印: 0,
  };
  const nonDmStems = [data.pillars.year.gan, data.pillars.month.gan, data.pillars.hour.gan];
  for (const s of nonDmStems) {
    tenGodCounts[calcTenGod(dmStem, s)] += 1;
  }
  for (const br of branchEntries) {
    const mainStem = (br.hideGan[0] ?? HIDE_GAN_FALLBACK[br.zhi]?.[0]) || '甲';
    tenGodCounts[calcTenGod(dmStem, mainStem)] += 1;
  }

  const exposedSupportCount = nonDmStems.filter((s) => {
    const el = STEM_ELEMENT[s];
    return el === dmElement || el === resourceElement;
  }).length;
  const hasAnySupportRoot = hasDmMainOrMidRoot || hasResourceMainRoot;

  // 干支作用图谱
  const inter = analyzeInteractions(data);

  // L1 特殊格局判定
  let specialPattern: SpecialPatternType = 'none';
  let isTrueCong = false;

  const canFormTrueCong =
    !deLing &&
    !hasDmMainOrMidRoot &&
    !hasResourceMainRoot &&
    selfSupportRatio <= 18 &&
    (exposedSupportCount === 0 || (exposedSupportCount === 1 && anyDmRootCount === 0 && rootCount[resourceElement] === 0));

  if (canFormTrueCong) {
    isTrueCong = true;
    const wScore = rawScore[wealthElement];
    const oScore = rawScore[officerElement];
    const eScore = rawScore[outputElement];
    const maxNonSupport = Math.max(wScore, oScore, eScore);
    if (wScore === maxNonSupport && wScore >= 40) specialPattern = 'cong_cai';
    else if (oScore === maxNonSupport && oScore >= 40) specialPattern = 'cong_sha';
    else if (eScore === maxNonSupport && eScore >= 40) specialPattern = 'cong_er';
    else specialPattern = 'cong_shi';
  } else if (!deLing && selfSupportRatio <= 24 && !hasAnySupportRoot) {
    specialPattern = 'jia_cong';
  } else if (
    selfSupportRatio >= 78 &&
    (deLing || inter.hasSanHe || inter.hasSanHui) &&
    rootCount[officerElement] === 0
  ) {
    specialPattern = 'zhuan_wang';
  }

  const strength: StrengthProfile = {
    dayMasterStem: dmStem,
    dayMasterElement: dmElement,
    dayMasterPolarity: dmPolarity,
    deLing,
    deLingStatus,
    deDiScore: Math.round(deDiScore * 10) / 10,
    deShiScore: Math.round(deShiScore * 10) / 10,
    selfSupportRatio,
    level,
    specialPattern,
    isTrueCong,
    summaryZh: `日主${dmStem}${dmElement}生于${monthZhi}月（${deLingStatus}，${deLing ? '得令' : '失令'}），印比帮扶占比 ${selfSupportRatio}%，定性为「${
      isTrueCong ? '真从格' : specialPattern === 'jia_cong' ? '假从格' : specialPattern === 'zhuan_wang' ? '专旺格' : level === 'extreme_strong' ? '极旺' : level === 'strong' ? '身强' : level === 'balanced' ? '中和' : level === 'weak' ? '身弱' : '极弱'
    }」。`,
    summaryEn: `Day Master ${dmStem} (${dmElement}) born in ${monthZhi} month (${deLing ? 'seasonally supported' : 'out of season'}), self-support ${selfSupportRatio}%, strength: ${level}${specialPattern !== 'none' ? ` (${specialPattern})` : ''}.`,
  };

  // 2. 《穷通宝鉴》调候查表 (L2)
  const thEntry = TIAOHOU_TABLE[dmStem]?.[monthZhi] ?? { primary: null, secondary: null };
  let climate: TiaoHouProfile['climate'] = '平和';
  let urgent = false;
  if (['亥', '子', '丑'].includes(monthZhi)) {
    climate = '寒';
    urgent = true;
  } else if (['巳', '午'].includes(monthZhi)) {
    climate = '暖';
    urgent = true;
  } else if (monthZhi === '未' || monthZhi === '戌') {
    climate = '燥';
    urgent = true;
  } else if (monthZhi === '辰') {
    climate = '湿';
    urgent = false;
  }

  const allChartStems = new Set<string>([
    data.pillars.year.gan,
    data.pillars.month.gan,
    data.pillars.day.gan,
    data.pillars.hour.gan,
    ...branchEntries.flatMap((b) => (b.hideGan.length > 0 ? b.hideGan : HIDE_GAN_FALLBACK[b.zhi] ?? [])),
  ]);

  const primaryElement = thEntry.primary ? STEM_ELEMENT[thEntry.primary] : null;
  const presentInChart = Boolean(
    (thEntry.primary && allChartStems.has(thEntry.primary)) ||
    (thEntry.secondary && allChartStems.has(thEntry.secondary))
  );

  const tiaoHou: TiaoHouProfile = {
    climate,
    urgent,
    primaryGod: thEntry.primary,
    secondaryGod: thEntry.secondary,
    primaryElement,
    presentInChart,
    noteZh: urgent
      ? `生于${monthZhi}月气候偏${climate}，急需${thEntry.primary ?? ''}${thEntry.secondary ? `（辅${thEntry.secondary}）` : ''}调候；原局${presentInChart ? '已见调候药神' : '暂缺第一调候药神'}。`
      : `生于${monthZhi}月气候${climate}，以格局扶抑为主，兼参${thEntry.primary ?? '中和'}。`,
    noteEn: `Born in ${monthZhi} (${climate} climate${urgent ? ', urgent TiaoHou' : ''}); primary TiaoHou stem: ${thEntry.primary ?? 'none'} (${presentInChart ? 'present' : 'missing'}).`,
  };

  // 3. 补齐核心神煞
  const extraShenSha = computeExtraShenSha(data);

  // 4. 标志位与子平十格判定 (L3)
  const flags = new Set<BaziPatternFlag>();
  if (level === 'extreme_strong') flags.add('extreme-strong');
  else if (level === 'strong') flags.add('body-strong');
  else if (level === 'balanced') flags.add('body-balanced');
  else if (level === 'weak') flags.add('body-weak');
  else flags.add('extreme-weak');

  if (isTrueCong) flags.add('true-cong');
  if (specialPattern === 'jia_cong') flags.add('fake-cong');
  if (specialPattern === 'zhuan_wang') flags.add('zhuan-wang');

  if (climate === '寒' && primaryElement === '火') flags.add('cold-chart-needs-fire');
  if ((climate === '暖' || climate === '燥') && primaryElement === '水') {
    flags.add(climate === '燥' ? 'dry-chart-needs-water' : 'hot-chart-needs-water');
  }
  if (climate === '湿' && primaryElement === '火') flags.add('damp-chart-needs-fire');
  flags.add(presentInChart ? 'tiaohou-present' : 'tiaohou-missing');

  if (inter.hasStemHeHua) flags.add('stem-he-hua');
  if (inter.hasStemHeBan) flags.add('stem-he-ban');
  if (inter.hasLiuChong) flags.add('branch-liu-chong');
  if (inter.hasSanHe) flags.add('branch-san-he');
  if (inter.hasSanHui) flags.add('branch-san-hui');
  if (inter.hasSanXing) flags.add('branch-san-xing');
  if (inter.hasChuanHai) flags.add('branch-chuan-hai');
  if (inter.hasTanHeWangChong) flags.add('tan-he-wang-chong');
  if (inter.hasTombChongOpen) flags.add('tomb-chong-open');
  if (inter.chongBranches.has('day')) flags.add('spouse-palace-chong');
  if (inter.heBranches.has('day')) flags.add('spouse-palace-he');
  if (inter.xingHaiBranches.has('day')) flags.add('spouse-palace-xing-hai');
  if (inter.hasMonthChong) flags.add('month-pillar-chong');

  // 十神组合判定
  const hasExposed = (tg: BaziTenGod) => nonDmStems.some((s) => calcTenGod(dmStem, s) === tg);
  const totalCount = (tg: BaziTenGod) => tenGodCounts[tg];

  const hasShangGuan = totalCount('伤官') > 0;
  const hasZhengGuan = totalCount('正官') > 0;
  const hasShiShen = totalCount('食神') > 0;
  const hasPianYin = totalCount('偏印') > 0;
  const hasQiSha = totalCount('七杀') > 0;
  const hasZhengYin = totalCount('正印') > 0;
  const hasAnyCai = totalCount('正财') + totalCount('偏财') > 0;
  const hasAnyYin = hasZhengYin || hasPianYin;
  const hasAnyShiShang = hasShiShen || hasShangGuan;

  const isJinShuiShangGuan =
    (dmStem === '庚' || dmStem === '辛') && ['亥', '子'].includes(monthZhi) && hasShangGuan;
  if (isJinShuiShangGuan) flags.add('jin-shui-shang-guan');

  if (hasShangGuan && hasZhengGuan && (hasExposed('伤官') || hasExposed('正官'))) {
    flags.add('shang-guan-jian-guan');
    const fireOfficerInWinterMetal = isJinShuiShangGuan && (rawScore['火'] > 0 || hasExposed('正官') || hasExposed('七杀'));
    if (fireOfficerInWinterMetal || hasExposed('正财') || hasExposed('偏财') || hasExposed('正印') || hasExposed('偏印')) {
      flags.add('shang-guan-jian-guan-resolved');
    }
  }

  if (hasShangGuan && hasAnyYin && (hasExposed('伤官') || hasExposed('正印'))) {
    flags.add('shang-guan-pei-yin');
  }
  if (hasShiShen && hasQiSha) flags.add('shi-shen-zhi-sha');
  if (hasQiSha && hasAnyYin) flags.add('sha-yin-xiang-sheng');
  if (hasZhengGuan && hasQiSha && (hasExposed('正官') || hasExposed('七杀'))) flags.add('guan-sha-hun-za');
  if (hasAnyShiShang && hasAnyCai) flags.add('shi-shang-sheng-cai');
  if (hasAnyCai && (hasZhengGuan || hasQiSha)) flags.add('cai-guan-shuang-mei');

  if (hasPianYin && hasShiShen) {
    flags.add('xiao-shen-duo-shi');
    if (hasExposed('正财') || hasExposed('偏财') || rawScore[wealthElement] >= 20) {
      flags.add('xiao-shen-duo-shi-resolved');
    }
  }

  const biJieCount = totalCount('比肩') + totalCount('劫财');
  if (biJieCount >= 2 && hasAnyCai) {
    flags.add('bi-jie-duo-cai');
    if (hasExposed('食神') || hasExposed('伤官') || rawScore[outputElement] >= 18) {
      flags.add('bi-jie-duo-cai-resolved');
    }
  }

  if (!isTrueCong && specialPattern !== 'jia_cong' && (level === 'weak' || level === 'extreme_weak') && rawScore[wealthElement] >= 35) {
    flags.add('cai-duo-shen-ruo');
  }

  const allExtraShenSha = Object.values(extraShenSha).flat();
  if (dmPolarity === '阳' && allExtraShenSha.includes('羊刃') && hasQiSha) {
    flags.add('yang-ren-jia-sha');
  }

  // 月令定格
  const monthHide = data.pillars.month.hideGan ?? HIDE_GAN_FALLBACK[monthZhi] ?? ['甲'];
  const monthCommanderTenGod = calcTenGod(dmStem, monthHide[0]);
  let mainPatternZh = `${monthCommanderTenGod}格`;
  let mainPatternEn = `${TEN_GOD_EN[monthCommanderTenGod]} Pattern`;
  let patternStatus: PatternProfile['status'] = '成格';
  const brokenReasons: string[] = [];
  const rescueReasons: string[] = [];

  if (specialPattern !== 'none') {
    const spMap: Record<Exclude<SpecialPatternType, 'none'>, [string, string]> = {
      cong_cai: ['从财格', 'Following Wealth Pattern'],
      cong_sha: ['从杀格', 'Following Seven Killings Pattern'],
      cong_er: ['从儿格', 'Following Output Pattern'],
      cong_shi: ['从势格', 'Following Dominant Force Pattern'],
      zhuan_wang: ['专旺格', 'Dominant Single-Element Pattern'],
      jia_cong: ['假从格', 'Pseudo-Following Pattern'],
    };
    [mainPatternZh, mainPatternEn] = spMap[specialPattern];
    patternStatus = '从格/专旺';
  } else if (monthCommanderTenGod === '比肩') {
    mainPatternZh = '建禄格';
    mainPatternEn = 'Month Lu (Companion) Pattern';
    flags.add('jian-lu-ge');
  } else if (monthCommanderTenGod === '劫财') {
    mainPatternZh = dmPolarity === '阳' ? '月刃格' : '月劫格';
    mainPatternEn = dmPolarity === '阳' ? 'Yang Blade Pattern' : 'Month Rob-Wealth Pattern';
    if (dmPolarity === '阳') flags.add('yue-ren-ge');
  } else {
    const exposedFromMonth = monthHide.find((s) => nonDmStems.includes(s));
    const chosenStem = exposedFromMonth ?? monthHide[0];
    const chosenTg = calcTenGod(dmStem, chosenStem);
    mainPatternZh = `${chosenTg}格`;
    mainPatternEn = `${TEN_GOD_EN[chosenTg]} Pattern`;
  }

  if (flags.has('shang-guan-jian-guan')) {
    if (flags.has('shang-guan-jian-guan-resolved')) {
      rescueReasons.push('伤官见官得财通关/印制或属金水伤官见火官，化破为成');
    } else {
      brokenReasons.push('伤官克正官且无财印救应');
    }
  }
  if (flags.has('xiao-shen-duo-shi')) {
    if (flags.has('xiao-shen-duo-shi-resolved')) {
      rescueReasons.push('枭神夺食得财星制枭护食');
    } else {
      brokenReasons.push('偏印克食神而缺财星制化');
    }
  }
  if (inter.hasMonthChong && !flags.has('tan-he-wang-chong')) {
    brokenReasons.push('月令提纲受冲');
  }
  if (specialPattern === 'none') {
    if (brokenReasons.length > 0 && rescueReasons.length > 0) patternStatus = '救应成格';
    else if (brokenReasons.length > 0) patternStatus = '破格';
    else if (rescueReasons.length > 0) patternStatus = '成而有瑕';
  }

  const pattern: PatternProfile = {
    mainPatternZh,
    mainPatternEn,
    monthCommanderTenGod,
    status: patternStatus,
    brokenReasons,
    rescueReasons,
  };

  // 5. 喜用/忌神裁决 (L1 -> L2 -> L3)
  let favorableElements: BaziElement[] = [];
  let unfavorableElements: BaziElement[] = [];
  let conflictNoteZh: string | null = null;
  let rationaleZh = '';
  let rationaleEn = '';

  if (isTrueCong || specialPattern === 'jia_cong') {
    const nonSupport = ([outputElement, wealthElement, officerElement] as BaziElement[]).sort(
      (a, b) => rawScore[b] - rawScore[a]
    );
    favorableElements = nonSupport.slice(0, 2);
    unfavorableElements = [dmElement, resourceElement];
    rationaleZh = `${isTrueCong ? '真从格' : '假从格'}顺从局中最旺之势，取 ${favorableElements.join('、')} 为喜用，忌 ${unfavorableElements.join('、')} 逆势助身。`;
    rationaleEn = `Following pattern favors dominant ${favorableElements.join(', ')} and avoids supporting ${unfavorableElements.join(', ')}.`;
  } else if (specialPattern === 'zhuan_wang') {
    favorableElements = [dmElement, resourceElement, outputElement];
    unfavorableElements = [officerElement];
    rationaleZh = `专旺格宜顺势生扶与秀气吐泄（${favorableElements.join('、')}），切忌孤弱官杀（${officerElement}）犯旺。`;
    rationaleEn = `Dominant pattern favors ${favorableElements.join(', ')} and avoids clashing ${officerElement}.`;
  } else if (level === 'strong' || level === 'extreme_strong') {
    favorableElements = [outputElement, wealthElement, officerElement];
    unfavorableElements = [dmElement, resourceElement];
    if (tiaoHou.urgent && primaryElement && !favorableElements.includes(primaryElement)) {
      conflictNoteZh = `扶抑主取泄耗克（${favorableElements.join('、')}），但生于${monthZhi}月气候偏${climate}，调候急需「${primaryElement}」暖润救局，宜双轨并用。`;
    } else if (tiaoHou.urgent && primaryElement && favorableElements.includes(primaryElement)) {
      favorableElements = [primaryElement, ...favorableElements.filter((e) => e !== primaryElement)];
    }
    rationaleZh = `日主${level === 'extreme_strong' ? '极旺' : '身强'}，宜泄耗克制以求中和，首取 ${favorableElements.slice(0, 2).join('、')} 为喜用。`;
    rationaleEn = `Strong Day Master benefits from channeling and balance via ${favorableElements.slice(0, 2).join(', ')}.`;
  } else if (level === 'weak' || level === 'extreme_weak') {
    favorableElements = [resourceElement, dmElement];
    unfavorableElements = [officerElement, wealthElement, outputElement];
    if (tiaoHou.urgent && primaryElement && !favorableElements.includes(primaryElement)) {
      conflictNoteZh = `扶抑主取印比生扶（${favorableElements.join('、')}），但生于${monthZhi}月气候偏${climate}，调候亦需「${primaryElement}」配合。`;
    } else if (tiaoHou.urgent && primaryElement && favorableElements.includes(primaryElement)) {
      favorableElements = [primaryElement, ...favorableElements.filter((e) => e !== primaryElement)];
    }
    rationaleZh = `日主${level === 'extreme_weak' ? '极弱（尚有余根未从）' : '身弱'}，宜生扶培元，取 ${favorableElements.join('、')} 为喜用。`;
    rationaleEn = `Weak Day Master benefits from support via ${favorableElements.join(', ')}.`;
  } else {
    const sortedWeakest = [...ALL_ELEMENTS].sort((a, b) => rawScore[a] - rawScore[b]);
    favorableElements = sortedWeakest.slice(0, 2);
    if (tiaoHou.urgent && primaryElement && !favorableElements.includes(primaryElement)) {
      favorableElements = [primaryElement, favorableElements[0]];
    }
    unfavorableElements = sortedWeakest.slice(-2).reverse();
    rationaleZh = `日主中和，重在五行流通与调候平衡，优先补益 ${favorableElements.join('、')}。`;
    rationaleEn = `Balanced chart favors circulation and supplementing ${favorableElements.join(', ')}.`;
  }

  const neutralElements = ALL_ELEMENTS.filter(
    (e) => !favorableElements.includes(e) && !unfavorableElements.includes(e)
  );

  const usefulGods: UsefulGodDecision = {
    favorableElements,
    unfavorableElements,
    neutralElements,
    tiaoHouElement: primaryElement,
    conflictNoteZh,
    rationaleZh,
    rationaleEn,
  };

  // 6. 夫妻宫状态
  const dayZhi = data.pillars.day.zhi;
  const dayHide = data.pillars.day.hideGan ?? HIDE_GAN_FALLBACK[dayZhi] ?? ['甲'];
  const spouseMainTenGod = calcTenGod(dmStem, dayHide[0]);
  const spouseEl = BRANCH_ELEMENT[dayZhi] ?? '土';

  const flagList = Array.from(flags);

  return {
    gender,
    dayMaster: dmStem,
    fourPillarsText,
    elementScores,
    strength,
    tiaoHou,
    pattern,
    usefulGods,
    interactions: inter.interactions,
    extraShenSha,
    flags: flagList,
    tenGodCounts,
    spousePalace: {
      branch: dayZhi,
      mainTenGod: spouseMainTenGod,
      isFavorable: favorableElements.includes(spouseEl),
      interactions: inter.spouseInteractions,
    },
    summaryZh: `${fourPillarsText}｜${mainPatternZh}（${patternStatus}）｜${strength.summaryZh} 喜用：${favorableElements.join('、')}；忌：${unfavorableElements.join('、')}。`,
    summaryEn: `${fourPillarsText} | ${mainPatternEn} (${patternStatus}) | Favorable: ${favorableElements.join(', ')}; Unfavorable: ${unfavorableElements.join(', ')}.`,
  };
}
