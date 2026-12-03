import {
  normalizeIChingReading,
  type IChingReading,
} from '@/lib/metaphysics/iching';
import type {
  ElementName,
  LineNajiaDetail,
  SixRelativeName,
} from '@/lib/metaphysics/najia';
import {
  BRANCH_ELEMENT,
  isAdvance,
  isChong,
  isHe,
  isJue,
  isRetreat,
  isTomb,
  ke,
  monthState,
  sheng,
} from '@/lib/kb/wuxing';
import type {
  FactLineDetail,
  IntentRouteResult,
  LiuYaoFactSheet,
  PatternFlag,
  RelativeRole,
  SanHeBureau,
  SeasonStrength,
  StrengthRating,
  TransformKind,
  YongShenAssessment,
} from './types';

/** 六亲相生环：生我者父母，我生者子孙 */
const RELATIVE_SHENG_MAP: Record<SixRelativeName, SixRelativeName> = {
  父母: '兄弟',
  兄弟: '子孙',
  子孙: '妻财',
  妻财: '官鬼',
  官鬼: '父母',
};

/** 六亲相克环：克我者官鬼，我克者妻财 */
const RELATIVE_KE_MAP: Record<SixRelativeName, SixRelativeName> = {
  父母: '子孙',
  子孙: '官鬼',
  官鬼: '兄弟',
  兄弟: '妻财',
  妻财: '父母',
};

/** 三合局定义 */
const SAN_HE_GROUPS: Array<{
  branches: [string, string, string];
  resultElement: ElementName;
  nameZh: string;
}> = [
  { branches: ['申', '子', '辰'], resultElement: '水', nameZh: '申子辰合成水局' },
  { branches: ['亥', '卯', '未'], resultElement: '木', nameZh: '亥卯未合成木局' },
  { branches: ['寅', '午', '戌'], resultElement: '火', nameZh: '寅午戌合成火局' },
  { branches: ['巳', '酉', '丑'], resultElement: '金', nameZh: '巳酉丑合成金局' },
];

const LINE_POS_ZH = ['', '初爻', '二爻', '三爻', '四爻', '五爻', '上爻'];

/**
 * 根据主用神推导六亲在当前局中的角色
 */
function deriveRelativeRole(
  relative: SixRelativeName,
  primaryYongShen: SixRelativeName
): RelativeRole {
  if (relative === primaryYongShen) return '用神';

  // 生用神者为元神
  if (RELATIVE_SHENG_MAP[relative] === primaryYongShen) return '元神';

  // 克用神者为忌神
  if (RELATIVE_KE_MAP[relative] === primaryYongShen) return '忌神';

  // 克元神（即生忌神）者为仇神
  const yuanShen = (Object.keys(RELATIVE_SHENG_MAP) as SixRelativeName[]).find(
    (k) => RELATIVE_SHENG_MAP[k] === primaryYongShen
  );
  if (yuanShen && RELATIVE_KE_MAP[relative] === yuanShen) return '仇神';

  return '闲神';
}

/**
 * 解析旬空字符串为两支元组
 */
function parseXunKong(xunKongStr: string): [string, string] {
  const chars = Array.from(xunKongStr.trim());
  return [chars[0] || '', chars[1] || ''];
}

/**
 * 判定月令旺衰（含临月建）
 */
function deriveSeasonStrength(
  monthZhi: string,
  branch: string,
  element: ElementName
): SeasonStrength {
  if (branch === monthZhi) return '临';
  return monthState(monthZhi, element);
}

/**
 * 判定日辰与爻的关系
 */
function deriveDayRelation(
  dayZhi: string,
  dayEl: ElementName,
  lineBranch: string,
  lineEl: ElementName
): FactLineDetail['dayRelation'] {
  if (lineBranch === dayZhi) return '临';
  if (isChong(lineBranch, dayZhi)) return '冲';
  if (isHe(lineBranch, dayZhi)) return '合';
  if (sheng(dayEl, lineEl)) return '生';
  if (ke(dayEl, lineEl)) return '克';
  if (dayEl === lineEl) return '比';
  return '无';
}

/**
 * 判定真空：春土、夏金、秋木、冬火，且休囚受克无生扶
 */
function checkVacuumKong(
  isXunKong: boolean,
  monthZhi: string,
  seasonStrength: SeasonStrength,
  dayRelation: FactLineDetail['dayRelation'],
  lineEl: ElementName,
  hasMovingSupport: boolean
): boolean {
  if (!isXunKong) return false;
  if (seasonStrength === '临' || seasonStrength === '旺' || seasonStrength === '相') {
    return false;
  }
  // 得日辰临/生/比或动爻生扶则非真空
  if (dayRelation === '临' || dayRelation === '生' || dayRelation === '比' || hasMovingSupport) {
    return false;
  }

  const isSpringEarth = ['寅', '卯', '辰'].includes(monthZhi) && lineEl === '土';
  const isSummerMetal = ['巳', '午', '未'].includes(monthZhi) && lineEl === '金';
  const isAutumnWood = ['申', '酉', '戌'].includes(monthZhi) && lineEl === '木';
  const isWinterFire = ['亥', '子', '丑'].includes(monthZhi) && lineEl === '火';

  return isSpringEarth || isSummerMetal || isAutumnWood || isWinterFire;
}

/**
 * 判定动爻化变关系
 */
function deriveTransformKind(
  fromBranch: string,
  fromEl: ElementName,
  toBranch: string,
  toEl: ElementName,
  xunKong: [string, string]
): TransformKind {
  if (isAdvance(fromBranch, toBranch)) return '化进神';
  if (isRetreat(fromBranch, toBranch)) return '化退神';
  if (sheng(toEl, fromEl)) return '回头生';
  if (ke(toEl, fromEl)) return '回头克';
  if (isTomb(fromEl, toBranch)) return '化墓';
  if (isJue(fromEl, toBranch)) return '化绝';
  if (xunKong.includes(toBranch)) return '化空';
  if (isChong(fromBranch, toBranch)) return '化冲';
  if (isHe(fromBranch, toBranch)) return '化合';
  return '比和';
}

/**
 * 判定合局或外部五行对目标爻的作用
 */
function deriveEffectOnTarget(
  sourceEl: ElementName,
  targetEl: ElementName
): '生' | '克' | '比和' | '泄' | '耗' {
  if (sourceEl === targetEl) return '比和';
  if (sheng(sourceEl, targetEl)) return '生';
  if (ke(sourceEl, targetEl)) return '克';
  if (sheng(targetEl, sourceEl)) return '泄';
  return '耗';
}

/**
 * 探测三合局
 */
function detectSanHeBureaus(
  lines: FactLineDetail[],
  monthZhi: string,
  dayZhi: string,
  yongShenEl: ElementName,
  shiEl: ElementName
): SanHeBureau[] {
  // 收集可用地支来源（明动爻、动爻变支、月建、日辰）
  const branchSources = new Map<string, string[]>();
  const movingBranchSet = new Set<string>();

  const addSource = (branch: string, label: string, isFromMovingLine: boolean) => {
    const list = branchSources.get(branch) ?? [];
    list.push(label);
    branchSources.set(branch, list);
    if (isFromMovingLine) movingBranchSet.add(branch);
  };

  for (const line of lines) {
    if (line.isMoving) {
      addSource(line.branch, `${LINE_POS_ZH[line.lineIndex]}${line.branch}`, true);
      if (line.transform) {
        addSource(
          line.transform.branch,
          `${LINE_POS_ZH[line.lineIndex]}变${line.transform.branch}`,
          true
        );
      }
    }
  }
  addSource(monthZhi, `月建${monthZhi}`, false);
  addSource(dayZhi, `日辰${dayZhi}`, false);

  const results: SanHeBureau[] = [];
  for (const grp of SAN_HE_GROUPS) {
    const [b1, b2, b3] = grp.branches;
    const s1 = branchSources.get(b1);
    const s2 = branchSources.get(b2);
    const s3 = branchSources.get(b3);
    if (!s1?.length || !s2?.length || !s3?.length) continue;

    // 必须至少包含 1 个卦中动爻（纯日月凑不算卦局）
    const hasMoving =
      movingBranchSet.has(b1) || movingBranchSet.has(b2) || movingBranchSet.has(b3);
    if (!hasMoving) continue;

    const effYong = deriveEffectOnTarget(grp.resultElement, yongShenEl);
    const effShi = deriveEffectOnTarget(grp.resultElement, shiEl);

    const mapYong = (e: ReturnType<typeof deriveEffectOnTarget>): SanHeBureau['effectOnYongShen'] => {
      if (e === '比和') return '比和';
      return `${e}用` as SanHeBureau['effectOnYongShen'];
    };
    const mapShi = (e: ReturnType<typeof deriveEffectOnTarget>): SanHeBureau['effectOnShi'] => {
      if (e === '比和') return '比和';
      return `${e}世` as SanHeBureau['effectOnShi'];
    };

    results.push({
      branches: grp.branches,
      resultElement: grp.resultElement,
      nameZh: grp.nameZh,
      sources: [s1[0], s2[0], s3[0]],
      effectOnYongShen: mapYong(effYong),
      effectOnShi: mapShi(effShi),
    });
  }

  return results;
}

/**
 * 确定性盘面事实引擎（0% AI 参与）
 */
export function buildLiuYaoFactSheet(
  reading: IChingReading,
  route: IntentRouteResult
): LiuYaoFactSheet {
  const normalized = reading.najia ? reading : normalizeIChingReading(reading);
  const najia = normalized.najia!;
  const { timeInfo } = najia;
  const monthZhi = timeInfo.monthZhi;
  const dayZhi = timeInfo.dayZhi;
  const dayGan = timeInfo.dayGan;
  const dayEl = BRANCH_ELEMENT[dayZhi] ?? '土';
  const xunKong = parseXunKong(timeInfo.xunKong);

  // 1. 确定有效主用神（支持双主用神按盘面出现情况择优）
  const presentRelatives = new Set(najia.lines.map((l) => l.relative));
  const effectivePrimaryRelative: SixRelativeName =
    route.primaryYongShen.find((r) => presentRelatives.has(r)) ??
    route.primaryYongShen[0] ??
    '官鬼';

  // 先粗算动爻集合，用于真空判定时的生扶检查
  const movingLinesRaw = najia.lines.filter((l) => l.isChanging);

  // 2. 构建每爻确定性事实
  const buildFactLine = (line: LineNajiaDetail): FactLineDetail => {
    const role = deriveRelativeRole(line.relative, effectivePrimaryRelative);
    const seasonStrength = deriveSeasonStrength(monthZhi, line.branch, line.element);
    const dayRelation = deriveDayRelation(dayZhi, dayEl, line.branch, line.element);
    const isMonthBreak = isChong(line.branch, monthZhi);
    const isChongByDay = isChong(line.branch, dayZhi);
    const isProsperous =
      seasonStrength === '临' || seasonStrength === '旺' || seasonStrength === '相';
    const isDayBreak = !line.isChanging && isChongByDay && !isProsperous;
    const isDarkMove = !line.isChanging && isChongByDay && isProsperous;
    const isXunKong = xunKong.includes(line.branch);

    // 是否有其他动爻生扶（或回头生）
    const hasOtherMovingSupport = movingLinesRaw.some(
      (m) => m.lineIndex !== line.lineIndex && sheng(m.element, line.element)
    );
    const hasSelfTransformSupport =
      line.isChanging &&
      line.transformed !== undefined &&
      sheng(line.transformed.element, line.element);

    const isVacuumKong = checkVacuumKong(
      isXunKong,
      monthZhi,
      seasonStrength,
      dayRelation,
      line.element,
      hasOtherMovingSupport || hasSelfTransformSupport
    );

    const isTombInDay = isTomb(line.element, dayZhi);
    const isTombInMonth = isTomb(line.element, monthZhi);
    const isCombinedByDay = isHe(line.branch, dayZhi);
    const isCombinedByMonth = isHe(line.branch, monthZhi);

    const fuShen =
      line.fuShen && line.fuShen.isMissing
        ? {
            relative: line.fuShen.relative,
            branch: line.fuShen.branch,
            element: line.fuShen.element,
            flyToFuRelation: line.fuShen.flyToFuRelation,
          }
        : undefined;

    const transform =
      line.isChanging && line.transformed
        ? {
            branch: line.transformed.branch,
            element: line.transformed.element,
            relative: line.transformed.relative,
            kind: deriveTransformKind(
              line.branch,
              line.element,
              line.transformed.branch,
              line.transformed.element,
              xunKong
            ),
          }
        : undefined;

    return {
      lineIndex: line.lineIndex,
      lineNameZh: line.lineNameZh,
      relative: line.relative,
      role,
      branch: line.branch,
      element: line.element,
      sixBeast: line.sixBeast,
      isYang: line.isYang,
      isShi: line.isShi,
      isYing: line.isYing,
      isMoving: line.isChanging,
      seasonStrength,
      dayRelation,
      isMonthBreak,
      isDayBreak,
      isDarkMove,
      isXunKong,
      isVacuumKong,
      isTombInDay,
      isTombInMonth,
      isCombinedByDay,
      isCombinedByMonth,
      fuShen,
      transform,
    };
  };

  const lines = najia.lines.map(buildFactLine);
  const shiLine = lines.find((l) => l.isShi) ?? lines[0];
  const yingLine = lines.find((l) => l.isYing) ?? lines[3];

  // 3. 世应关系
  let shiYingRelation: LiuYaoFactSheet['shiYingRelation'] = '比和';
  if (isChong(shiLine.branch, yingLine.branch)) {
    shiYingRelation = '相冲';
  } else if (isHe(shiLine.branch, yingLine.branch)) {
    shiYingRelation = '相合';
  } else if (sheng(shiLine.element, yingLine.element)) {
    shiYingRelation = '世生应';
  } else if (sheng(yingLine.element, shiLine.element)) {
    shiYingRelation = '应生世';
  } else if (ke(shiLine.element, yingLine.element)) {
    shiYingRelation = '世克应';
  } else if (ke(yingLine.element, shiLine.element)) {
    shiYingRelation = '应克世';
  }

  // 4. 主用神选取与伏神评估
  const selectedLines = lines.filter((l) => l.relative === effectivePrimaryRelative);
  const appearsInChart = selectedLines.length > 0;

  let hiddenFuShen: YongShenAssessment['hiddenFuShen'];
  if (!appearsInChart) {
    const hostLine = lines.find((l) => l.fuShen?.relative === effectivePrimaryRelative);
    if (hostLine && hostLine.fuShen) {
      const fu = hostLine.fuShen;
      const fuSeason = deriveSeasonStrength(monthZhi, fu.branch, fu.element);
      const fuDayRel = deriveDayRelation(dayZhi, dayEl, fu.branch, fu.element);
      const usabilityReasons: string[] = [];

      if (fuSeason === '临' || fuSeason === '旺' || fuSeason === '相') {
        usabilityReasons.push(`伏神得月令${fuSeason}`);
      }
      if (fuDayRel === '临' || fuDayRel === '生' || fuDayRel === '比' || fuDayRel === '冲') {
        usabilityReasons.push(
          fuDayRel === '冲' ? '日辰冲开飞神引拔伏神' : `伏神得日辰${fuDayRel}扶`
        );
      }
      if (fu.flyToFuRelation === '飞生伏' || fu.flyToFuRelation === '比和') {
        usabilityReasons.push(fu.flyToFuRelation);
      }
      const movingSupportsFu = lines.some(
        (l) =>
          (l.isMoving || l.isDarkMove) &&
          (sheng(l.element, fu.element) || ke(l.element, hostLine.element) || isChong(l.branch, hostLine.branch))
      );
      if (movingSupportsFu) {
        usabilityReasons.push('卦中有动爻生扶伏神或冲克飞神');
      }
      if (
        (hostLine.isXunKong || hostLine.isMonthBreak || hostLine.isTombInDay) &&
        (fuSeason === '临' || fuSeason === '旺' || fuSeason === '相' || fuDayRel === '生' || fuDayRel === '临')
      ) {
        usabilityReasons.push('飞神逢空破墓绝，伏神易出');
      }

      const isBroken = isChong(fu.branch, monthZhi);
      const isUsable = usabilityReasons.length > 0 && !isBroken;
      if (isBroken) {
        usabilityReasons.push('伏神临月破受损');
      }
      if (usabilityReasons.length === 0) {
        usabilityReasons.push('伏神休囚无助且飞神未受制，暂难引出');
      }

      hiddenFuShen = {
        lineIndex: hostLine.lineIndex,
        fuShen: fu,
        isUsable,
        usabilityReasons,
      };
    }
  }

  // 主用神代表五行（用于三合局评估）
  const yongShenEl: ElementName =
    selectedLines[0]?.element ?? hiddenFuShen?.fuShen.element ?? shiLine.element;

  // 5. 三合局探测
  const sanHeBureaus = detectSanHeBureaus(lines, monthZhi, dayZhi, yongShenEl, shiLine.element);

  // 6. 自动探测 PatternFlag[]
  const patternSet = new Set<PatternFlag>();
  const patternNotes: string[] = [];

  const movingIndices = lines.filter((l) => l.isMoving).map((l) => l.lineIndex);
  const movingCount = movingIndices.length;

  if (movingCount === 0) patternSet.add('all-quiet');
  else {
    patternSet.add('moving');
    if (movingCount === 1) patternSet.add('single-moving');
    if (movingCount >= 4) patternSet.add('multi-moving');
  }

  // 本变卦六合六冲
  const primaryTag = najia.hexTag;
  const transformedTag = najia.transformedChart?.hexTag;
  if (primaryTag === '六冲') patternSet.add('liu-chong-gua');
  if (primaryTag === '六合') patternSet.add('liu-he-gua');
  if (primaryTag === '六冲' && transformedTag === '六合') patternSet.add('chong-to-he');
  if (primaryTag === '六合' && transformedTag === '六冲') patternSet.add('he-to-chong');

  // 反吟 / 伏吟
  const hasFanYinLine = lines.some(
    (l) => l.isMoving && l.transform && isChong(l.branch, l.transform.branch)
  );
  const hasFuYinLine = lines.some(
    (l) => l.isMoving && l.transform && l.branch === l.transform.branch
  );
  if (hasFanYinLine) patternSet.add('fan-yin');
  if (hasFuYinLine) patternSet.add('fu-yin');

  // 世应冲合
  if (shiYingRelation === '相冲') patternSet.add('shi-ying-chong');
  if (shiYingRelation === '相合') patternSet.add('shi-ying-he');

  // 暗动与三合局
  if (lines.some((l) => l.isDarkMove)) patternSet.add('dark-move');
  if (sanHeBureaus.length > 0) patternSet.add('san-he-ju');

  // 用神出现情况
  if (!appearsInChart) patternSet.add('yong-shen-bu-xian');
  if (selectedLines.length >= 2) patternSet.add('yong-shen-liang-xian');

  // 主用神与元神的状态标志
  const keyLines = lines.filter((l) => l.role === '用神' || l.role === '元神');
  for (const kl of keyLines) {
    if (kl.isMonthBreak) patternSet.add('month-break');
    if (kl.isDayBreak) patternSet.add('day-break');
    if (kl.isXunKong) patternSet.add('xun-kong');
    if (kl.role === '用神' && kl.isVacuumKong) patternSet.add('vacuum-kong');
    if (kl.role === '用神' && (kl.isTombInDay || kl.isTombInMonth)) patternSet.add('ru-mu');
  }

  // 动爻化变标志
  for (const l of lines) {
    if (!l.isMoving || !l.transform) continue;
    if (l.isCombinedByDay || l.isCombinedByMonth) {
      patternSet.add('dong-feng-he-zhu');
    }
    const tBranch = l.transform.branch;
    const tEl = l.transform.element;
    if (isAdvance(l.branch, tBranch)) patternSet.add('transform-advance');
    if (isRetreat(l.branch, tBranch)) patternSet.add('transform-retreat');
    if (sheng(tEl, l.element)) patternSet.add('hui-tou-sheng');
    if (ke(tEl, l.element)) patternSet.add('hui-tou-ke');
    if (isTomb(l.element, tBranch)) patternSet.add('hua-mu');
    if (isJue(l.element, tBranch)) patternSet.add('hua-jue');
    if (xunKong.includes(tBranch)) patternSet.add('hua-kong');
  }

  // 复合高阶格局探测
  const activeLines = lines.filter((l) => l.isMoving || l.isDarkMove);
  const jiMoving = activeLines.filter((l) => l.role === '忌神');
  const yuanMoving = activeLines.filter((l) => l.role === '元神');

  // 贪生忘克：忌神与元神同动
  if (jiMoving.length > 0 && yuanMoving.length > 0) {
    patternSet.add('tan-sheng-wang-ke');
    patternNotes.push('忌神与元神同动，形成贪生忘克通关链');
  }

  // 克处逢生：用神受克/临绝/月破，但有旺相动爻生扶或有动爻克制忌神
  const yongIsPressured = selectedLines.some(
    (l) =>
      l.isMonthBreak ||
      l.isDayBreak ||
      isJue(l.element, monthZhi) ||
      isJue(l.element, dayZhi) ||
      l.dayRelation === '克' ||
      ke(BRANCH_ELEMENT[monthZhi], l.element) ||
      jiMoving.length > 0
  );
  const hasProsperousSupport = activeLines.some(
    (l) =>
      sheng(l.element, yongShenEl) &&
      (l.seasonStrength === '临' ||
        l.seasonStrength === '旺' ||
        l.seasonStrength === '相' ||
        l.dayRelation === '生' ||
        l.dayRelation === '临' ||
        l.dayRelation === '比')
  );
  const hasJiCounter =
    jiMoving.length > 0 &&
    activeLines.some((l) => jiMoving.some((j) => ke(l.element, j.element)));

  if (yongIsPressured && (hasProsperousSupport || hasJiCounter)) {
    patternSet.add('ke-chu-feng-sheng');
    patternNotes.push('用神虽处受克或绝破之地，但得动爻生扶或制忌，构成克处逢生');
  }

  // 助鬼伤身：官鬼克世，且妻财与子孙同时发动
  const guanKeShi = lines.some(
    (l) =>
      l.relative === '官鬼' &&
      ke(l.element, shiLine.element) &&
      (l.isMoving ||
        l.isDarkMove ||
        l.seasonStrength === '临' ||
        l.seasonStrength === '旺' ||
        l.dayRelation === '临')
  );
  const caiMoving = lines.some((l) => l.relative === '妻财' && l.isMoving);
  const ziMoving = lines.some((l) => l.relative === '子孙' && l.isMoving);
  if (guanKeShi && caiMoving && ziMoving) {
    patternSet.add('zhu-gui-shang-shen');
    patternNotes.push('官鬼克世且妻财与子孙同动，子生财、财生鬼，构成助鬼伤身');
  }

  // 随鬼入墓：世爻或用神属官鬼/与官鬼同五行，且入日/月/动墓
  const guanEl = lines.find((l) => l.relative === '官鬼')?.element;
  const checkSuiGuiMu = (l: FactLineDetail) =>
    (l.relative === '官鬼' || (guanEl !== undefined && l.element === guanEl)) &&
    (l.isTombInDay ||
      l.isTombInMonth ||
      (l.isMoving && l.transform && isTomb(l.element, l.transform.branch)));
  if (checkSuiGuiMu(shiLine) || selectedLines.some(checkSuiGuiMu)) {
    patternSet.add('sui-gui-ru-mu');
    patternNotes.push('世爻或主用神随官鬼入墓');
  }

  // 忌神逢空、月破、入墓或化绝
  const targetJiLines = lines.filter(
    (l) =>
      l.role === '忌神' ||
      ((route.topic === 'health' || route.topic === 'lawsuit') && l.relative === '官鬼')
  );
  if (
    targetJiLines.some(
      (l) =>
        l.isXunKong ||
        l.isMonthBreak ||
        l.isTombInDay ||
        l.isTombInMonth ||
        (l.isMoving && l.transform && isJue(l.element, l.transform.branch))
    )
  ) {
    patternSet.add('ji-shen-kong-po-mu');
    patternNotes.push('忌神（或病讼官鬼）逢空、月破、入墓或化绝，克害之力受困');
  }

  // 7. 主用神综合强弱评级
  let score = 0;
  let summaryZh = '';

  if (!appearsInChart) {
    if (hiddenFuShen?.isUsable) {
      score = 0;
      summaryZh = `主用神${effectivePrimaryRelative}不上卦，伏于${LINE_POS_ZH[hiddenFuShen.lineIndex]}之下，${hiddenFuShen.usabilityReasons.join('、')}，尚可引拔为用。`;
    } else {
      score = -3;
      summaryZh = `主用神${effectivePrimaryRelative}不上卦，伏神亦难引出，根基偏弱。`;
    }
  } else {
    const main = selectedLines[0];
    if (main.seasonStrength === '临' || main.seasonStrength === '旺') score += 2;
    else if (main.seasonStrength === '相') score += 1;
    else if (main.seasonStrength === '休') score -= 1;
    else score -= 2;

    if (main.dayRelation === '临' || main.dayRelation === '生' || main.dayRelation === '比') {
      score += 1;
    } else if (main.dayRelation === '克') {
      score -= 1;
    }

    if (main.isMonthBreak || main.isDayBreak || main.isVacuumKong) score -= 2;
    if (main.transform?.kind === '回头生' || main.transform?.kind === '化进神') score += 1;
    if (
      main.transform?.kind === '回头克' ||
      main.transform?.kind === '化退神' ||
      main.transform?.kind === '化绝'
    ) {
      score -= 2;
    }
    if (patternSet.has('tan-sheng-wang-ke') || patternSet.has('ke-chu-feng-sheng')) {
      score += 1;
    }

    const stateDesc = `月令${main.seasonStrength}${main.dayRelation !== '无' ? `、日辰${main.dayRelation}` : ''}`;
    summaryZh = `主用神${effectivePrimaryRelative}持${main.branch}${main.element}（${stateDesc}）${
      selectedLines.length > 1 ? '，卦中多现' : ''
    }${main.isMonthBreak ? '，临月破' : ''}${main.isVacuumKong ? '，临真空' : ''}${
      main.transform ? `，动而${main.transform.kind}` : ''
    }。`;
  }

  let rating: StrengthRating = 'balanced';
  if (score >= 2) rating = 'strong';
  else if (score >= 0) rating = 'balanced';
  else if (score >= -2) rating = 'weak';
  else rating = 'critical_weak';

  const yongShenAssessment: YongShenAssessment = {
    primaryRelative: effectivePrimaryRelative,
    appearsInChart,
    selectedLines,
    hiddenFuShen,
    rating,
    summaryZh,
  };

  return {
    timeInfo: {
      yearGanZhi: timeInfo.yearGanzhi,
      monthZhi,
      dayGan,
      dayZhi,
      xunKong,
    },
    hexInfo: {
      primaryName: normalized.primaryHexagram.nameZh,
      transformedName: normalized.transformedHexagram?.nameZh ?? null,
      palace: najia.palace,
      palaceElement: najia.palaceElement,
      generationName: najia.generationName,
      shiIndex: najia.shiIndex,
      yingIndex: najia.yingIndex,
      movingCount,
      movingIndices,
    },
    route,
    lines,
    yongShenAssessment,
    shiLine,
    yingLine,
    shiYingRelation,
    sanHeBureaus,
    patterns: Array.from(patternSet),
    patternNotes,
  };
}
