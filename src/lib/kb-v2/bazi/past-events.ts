import type { BaZiCalculationResult } from '@/lib/metaphysics/bazi';
import type { BaziElement, BaziFactSheet, PastEventCandidate } from './types';

const STEM_ELEMENT: Record<string, BaziElement> = {
  甲: '木', 乙: '木',
  丙: '火', 丁: '火',
  戊: '土', 己: '土',
  庚: '金', 辛: '金',
  壬: '水', 癸: '水',
};

const BRANCH_ELEMENT: Record<string, BaziElement> = {
  寅: '木', 卯: '木',
  巳: '火', 午: '火',
  辰: '土', 戌: '土', 丑: '土', 未: '土',
  申: '金', 酉: '金',
  亥: '水', 子: '水',
};

const ELEMENT_OVERCOMES: Record<BaziElement, BaziElement> = {
  木: '土',
  土: '水',
  水: '火',
  火: '金',
  金: '木',
};

const CHONG_MAP: Record<string, string> = {
  子: '午', 午: '子', 丑: '未', 未: '丑',
  寅: '申', 申: '寅', 卯: '酉', 酉: '卯',
  辰: '戌', 戌: '辰', 巳: '亥', 亥: '巳',
};

const LIU_HE_MAP: Record<string, string> = {
  子: '丑', 丑: '子', 寅: '亥', 亥: '寅',
  卯: '戌', 戌: '卯', 辰: '酉', 酉: '辰',
  巳: '申', 申: '巳', 午: '未', 未: '午',
};

const CHUAN_HAI_MAP: Record<string, string> = {
  子: '未', 未: '子', 丑: '午', 午: '丑',
  寅: '巳', 巳: '寅', 卯: '辰', 辰: '卯',
  申: '亥', 亥: '申', 酉: '戌', 戌: '酉',
};

const SAN_HE_GROUPS: Array<[string, string, string, BaziElement]> = [
  ['申', '子', '辰', '水'],
  ['亥', '卯', '未', '木'],
  ['寅', '午', '戌', '火'],
  ['巳', '酉', '丑', '金'],
];

const SAN_HUI_GROUPS: Array<[string, string, string, BaziElement]> = [
  ['寅', '卯', '辰', '木'],
  ['巳', '午', '未', '火'],
  ['申', '酉', '戌', '金'],
  ['亥', '子', '丑', '水'],
];

const SAN_XING_TRIPLETS: Array<[string, string, string]> = [
  ['寅', '巳', '申'],
  ['丑', '戌', '未'],
];

function isStemKe(a: string, b: string): boolean {
  const ea = STEM_ELEMENT[a];
  const eb = STEM_ELEMENT[b];
  if (!ea || !eb) return false;
  return ELEMENT_OVERCOMES[ea] === eb || ELEMENT_OVERCOMES[eb] === ea;
}

function getLifeStageZh(age: number): string {
  if (age <= 17) return '学业与原生家庭期';
  if (age <= 23) return '升学与初入社会期';
  if (age <= 35) return '事业立身与婚恋关键期';
  return '事业深耕与资产家庭期';
}

function buildAgeAlignedHints(
  age: number,
  polarity: PastEventCandidate['polarity'],
  affectedPalaces: string[],
  triggers: string[]
): { zh: string; en: string } {
  const hasMonth = affectedPalaces.includes('月柱（事业/平台宫）');
  const hasDay = affectedPalaces.includes('日柱（夫妻/自身宫）');
  const hasDaYunSwitch = triggers.includes('大运交脱换运');

  if (age <= 17) {
    const partsZh: string[] = [];
    const partsEn: string[] = [];
    if (polarity === '偏吉/突破') {
      partsZh.push('学业表现或考试升学迎来正向突破，家庭环境整体稳定向上');
      partsEn.push('Academic progress or school transition with supportive family surroundings');
    } else if (polarity === '偏凶/承压') {
      partsZh.push('学业压力骤增、情绪波动或需留意学习节奏与日常磕碰健康');
      partsEn.push('Heightened study pressure, emotional fluctuation, or minor health/safety attention');
    } else {
      partsZh.push('学业转折（如升学/转学/分班）或家庭居住环境出现较明显调整');
      partsEn.push('Academic transition (school change/advancement) or family/living environment shift');
    }
    if (hasDaYunSwitch) {
      partsZh.push('正值大运交脱，心智与成长环境进入新阶段');
    }
    return { zh: partsZh.join('；'), en: partsEn.join('; ') };
  }

  if (age <= 23) {
    const partsZh: string[] = [];
    const partsEn: string[] = [];
    if (hasMonth || hasDaYunSwitch) {
      partsZh.push('高考/考研/留学或毕业求职、离家独立等人生赛道切换节点');
      partsEn.push('Major academic milestone (entrance exams/graduation), first job, or leaving home');
    }
    if (hasDay) {
      partsZh.push('情感启蒙、重要同窗/伴侣关系变化或居住地迁移');
      partsEn.push('Early relationship milestone or relocation');
    }
    if (partsZh.length === 0) {
      partsZh.push(
        polarity === '偏吉/突破'
          ? '学业进阶、技能考证或初入职场获得关键起步机会'
          : '学业与初入社会的适应承压期，须防方向摇摆'
      );
      partsEn.push(
        polarity === '偏吉/突破'
          ? 'Academic advancement or promising early career start'
          : 'Adjustment pressure during school-to-work transition'
      );
    }
    return { zh: partsZh.join('；'), en: partsEn.join('; ') };
  }

  if (age <= 35) {
    const partsZh: string[] = [];
    const partsEn: string[] = [];
    if (hasMonth) {
      partsZh.push(
        polarity === '偏吉/突破'
          ? '职场晋升、核心平台跃迁或主动创业打开新局面'
          : '职场跳槽、岗位重组或行业赛道切换带来的适应压力'
      );
      partsEn.push(
        polarity === '偏吉/突破'
          ? 'Career promotion, platform upgrade, or business breakthrough'
          : 'Job change, restructuring, or career pivot pressure'
      );
    }
    if (hasDay) {
      partsZh.push(
        polarity === '偏吉/突破'
          ? '恋爱定局、步入婚姻或置业安家等人生大事落地'
          : '亲密关系磨合/分合抉择、居住搬迁或合作关系变动'
      );
      partsEn.push(
        polarity === '偏吉/突破'
          ? 'Relationship commitment, marriage, or home purchase milestone'
          : 'Relationship turbulence, breakup/reconciliation, or relocation'
      );
    }
    if (partsZh.length === 0) {
      partsZh.push(
        polarity === '偏吉/突破'
          ? '收入跃迁、关键贵人引荐或事业阶段性收获'
          : '现金流承压、精力透支或重大决策前的反复权衡'
      );
      partsEn.push(
        polarity === '偏吉/突破'
          ? 'Income growth or pivotal mentor support'
          : 'Financial pressure or demanding career crossroads'
      );
    }
    return { zh: partsZh.join('；'), en: partsEn.join('; ') };
  }

  // 36岁及以上
  const partsZh: string[] = [];
  const partsEn: string[] = [];
  if (hasMonth) {
    partsZh.push(
      polarity === '偏吉/突破'
        ? '职级/事业平台进一步稳固或资源整合迈上新台阶'
        : '职位/合作平台变动、组织调整或主业转型压力'
    );
    partsEn.push(
      polarity === '偏吉/突破'
        ? 'Leadership consolidation or strategic resource expansion'
        : 'Platform restructuring or career transition pressure'
    );
  }
  if (hasDay) {
    partsZh.push('家庭关系重心调整、置业资产配置变动或配偶健康/事务操心');
    partsEn.push('Family dynamics shift, property/asset adjustment, or spouse-related matters');
  }
  if (partsZh.length === 0) {
    partsZh.push(
      polarity === '偏吉/突破'
        ? '长期积累迎集中兑现，资产或声望稳步提升'
        : '投资与资产波动、长辈事务或自身精力健康管理关键年'
    );
    partsEn.push(
      polarity === '偏吉/突破'
        ? 'Compounded asset or reputation gains'
        : 'Asset volatility, elder family duties, or health management year'
    );
  }
  return { zh: partsZh.join('；'), en: partsEn.join('; ') };
}

/**
 * 八字 v2 高准度前事验盘引擎（100% 确定性）
 */
export function analyzeBaziPastEventsV2(
  data: BaZiCalculationResult,
  facts: BaziFactSheet,
  referenceYear = new Date().getFullYear()
): PastEventCandidate[] {
  const birthYear = data.birthSolar.year;
  const daYunSteps = (data.yun?.daYun ?? []).filter((d) => !d.isXiaoYun);

  const yearPillar = `${data.pillars.year.gan}${data.pillars.year.zhi}`;
  const monthPillar = `${data.pillars.month.gan}${data.pillars.month.zhi}`;
  const dayPillar = `${data.pillars.day.gan}${data.pillars.day.zhi}`;
  const hourPillar = `${data.pillars.hour.gan}${data.pillars.hour.zhi}`;
  const natalBranches = [
    data.pillars.year.zhi,
    data.pillars.month.zhi,
    data.pillars.day.zhi,
    data.pillars.hour.zhi,
  ];

  const favSet = new Set(facts.usefulGods.favorableElements);
  const unfavSet = new Set(facts.usefulGods.unfavorableElements);

  const candidates: PastEventCandidate[] = [];

  for (const dy of daYunSteps) {
    const dyGan = dy.ganZhi[0] ?? '';
    const dyZhi = dy.ganZhi[1] ?? '';
    const liuNianList = dy.liuNian ?? [];

    for (let idx = 0; idx < liuNianList.length; idx++) {
      const ln = liuNianList[idx];
      if (ln.year < birthYear + 6 || ln.year > referenceYear) continue;

      const age = ln.year - birthYear;
      const lnGan = ln.ganZhi[0] ?? '';
      const lnZhi = ln.ganZhi[1] ?? '';
      const lnGanEl = STEM_ELEMENT[lnGan];
      const lnZhiEl = BRANCH_ELEMENT[lnZhi];

      let score = 0;
      let clashScore = 0;
      const triggers: string[] = [];
      const palaceSet = new Set<string>();
      let hasSevereNegativeTrigger = false;

      // 1. 大运交脱换运年（大运第 1 年或最后 1 年）
      if (idx === 0 || idx === liuNianList.length - 1 || ln.year === dy.startYear || ln.year === dy.endYear) {
        score += 4;
        triggers.push('大运交脱换运');
      }

      // 2. 天克地冲（反吟）月柱或日柱
      const fanYinMonth = isStemKe(lnGan, data.pillars.month.gan) && CHONG_MAP[lnZhi] === data.pillars.month.zhi;
      const fanYinDay = isStemKe(lnGan, data.pillars.day.gan) && CHONG_MAP[lnZhi] === data.pillars.day.zhi;
      if (fanYinMonth) {
        score += 6;
        triggers.push('天克地冲月柱');
        palaceSet.add('月柱（事业/平台宫）');
        hasSevereNegativeTrigger = true;
      }
      if (fanYinDay) {
        score += 6;
        triggers.push('天克地冲日柱');
        palaceSet.add('日柱（夫妻/自身宫）');
        hasSevereNegativeTrigger = true;
      }

      // 3. 岁运并临 / 伏吟月日柱
      if (ln.ganZhi === dy.ganZhi) {
        score += 5;
        triggers.push('岁运并临');
      }
      if (ln.ganZhi === monthPillar) {
        score += 4.5;
        triggers.push('伏吟月柱');
        palaceSet.add('月柱（事业/平台宫）');
      }
      if (ln.ganZhi === dayPillar) {
        score += 4.5;
        triggers.push('伏吟日柱');
        palaceSet.add('日柱（夫妻/自身宫）');
      }

      // 4. 地支六冲原局（非反吟柱单独计入 clashScore，支持贪合忘冲减半）
      if (!fanYinDay && CHONG_MAP[lnZhi] === data.pillars.day.zhi) {
        clashScore += 4;
        triggers.push('流年冲日支');
        palaceSet.add('日柱（夫妻/自身宫）');
      }
      if (!fanYinMonth && CHONG_MAP[lnZhi] === data.pillars.month.zhi) {
        clashScore += 4;
        triggers.push('流年冲月支');
        palaceSet.add('月柱（事业/平台宫）');
      }
      if (CHONG_MAP[lnZhi] === data.pillars.year.zhi) {
        clashScore += 2;
        triggers.push('流年冲年支');
        palaceSet.add('年柱（原生家庭宫）');
      }
      if (CHONG_MAP[lnZhi] === data.pillars.hour.zhi && hourPillar !== dayPillar && yearPillar !== hourPillar) {
        clashScore += 2;
        triggers.push('流年冲时支');
        palaceSet.add('时柱（子女/归宿宫）');
      }

      // 贪合忘冲检测：流年支同时与大运支或原局其他支成六合
      let reducedByHe = false;
      const hasClash = clashScore > 0 || fanYinDay || fanYinMonth;
      if (hasClash) {
        const heTarget = LIU_HE_MAP[lnZhi];
        const canHeWithDyOrNatal = heTarget === dyZhi || natalBranches.includes(heTarget);
        if (canHeWithDyOrNatal) {
          reducedByHe = true;
          if (clashScore > 0) {
            clashScore = clashScore * 0.5;
          }
          triggers.push('贪合忘冲（冲击减缓）');
        } else if (clashScore >= 4) {
          hasSevereNegativeTrigger = true;
        }
      }
      score += clashScore;

      // 5. 三合 / 三会 / 六合引动
      const combinedSet = new Set([...natalBranches, dyZhi, lnZhi]);
      const natalSet = new Set(natalBranches);
      for (const [z1, z2, z3, resEl] of SAN_HE_GROUPS) {
        if ([z1, z2, z3].includes(lnZhi) && combinedSet.has(z1) && combinedSet.has(z2) && combinedSet.has(z3)) {
          const alreadyComplete = natalSet.has(z1) && natalSet.has(z2) && natalSet.has(z3);
          if (!alreadyComplete) {
            score += 4;
            triggers.push(`三合${resEl}局引动`);
            break;
          }
        }
      }
      for (const [z1, z2, z3, resEl] of SAN_HUI_GROUPS) {
        if ([z1, z2, z3].includes(lnZhi) && combinedSet.has(z1) && combinedSet.has(z2) && combinedSet.has(z3)) {
          const alreadyComplete = natalSet.has(z1) && natalSet.has(z2) && natalSet.has(z3);
          if (!alreadyComplete) {
            score += 4;
            triggers.push(`三会${resEl}局引动`);
            break;
          }
        }
      }
      if (LIU_HE_MAP[lnZhi] === data.pillars.day.zhi) {
        score += 3;
        triggers.push('六合日支夫妻宫');
        palaceSet.add('日柱（夫妻/自身宫）');
      }
      if (LIU_HE_MAP[lnZhi] === data.pillars.month.zhi) {
        score += 3;
        triggers.push('六合月支事业宫');
        palaceSet.add('月柱（事业/平台宫）');
      }

      // 6. 三刑 / 六穿害成局
      let triggeredXingHai = false;
      for (const [x1, x2, x3] of SAN_XING_TRIPLETS) {
        if ([x1, x2, x3].includes(lnZhi) && combinedSet.has(x1) && combinedSet.has(x2) && combinedSet.has(x3)) {
          const alreadyComplete = natalSet.has(x1) && natalSet.has(x2) && natalSet.has(x3);
          if (!alreadyComplete) {
            score += 3.5;
            triggers.push(`岁运引动${x1}${x2}${x3}三刑`);
            triggeredXingHai = true;
            hasSevereNegativeTrigger = true;
            break;
          }
        }
      }
      if (!triggeredXingHai && ((lnZhi === '子' && natalSet.has('卯')) || (lnZhi === '卯' && natalSet.has('子')))) {
        score += 3.5;
        triggers.push('流年引动子卯相刑');
        hasSevereNegativeTrigger = true;
      }
      if (CHUAN_HAI_MAP[lnZhi] === data.pillars.day.zhi) {
        score += 3.5;
        triggers.push('流年穿害日支夫妻宫');
        palaceSet.add('日柱（夫妻/自身宫）');
        hasSevereNegativeTrigger = true;
      } else if (CHUAN_HAI_MAP[lnZhi] === data.pillars.month.zhi) {
        score += 3.5;
        triggers.push('流年穿害月支事业宫');
        palaceSet.add('月柱（事业/平台宫）');
        hasSevereNegativeTrigger = true;
      }

      // 7. 干支一气喜用 / 忌神共振
      if (lnGanEl && lnZhiEl && lnGanEl === lnZhiEl) {
        if (favSet.has(lnGanEl)) {
          score += 3;
          triggers.push(`干支一气喜用（${lnGanEl}）共振`);
        } else if (unfavSet.has(lnGanEl)) {
          score += 3;
          triggers.push(`干支一气忌神（${lnGanEl}）共振`);
          hasSevereNegativeTrigger = true;
        }
      }

      if (score < 4 || triggers.length === 0) continue;

      // 喜忌定性
      const ganFav = lnGanEl ? favSet.has(lnGanEl) : false;
      const zhiFav = lnZhiEl ? favSet.has(lnZhiEl) : false;
      const ganUnfav = lnGanEl ? unfavSet.has(lnGanEl) : false;
      const zhiUnfav = lnZhiEl ? unfavSet.has(lnZhiEl) : false;

      let polarity: PastEventCandidate['polarity'] = '吉凶参半/重大转折';
      if ((ganFav && zhiFav && !hasSevereNegativeTrigger) || ((ganFav || zhiFav) && !ganUnfav && !zhiUnfav && !hasSevereNegativeTrigger)) {
        polarity = '偏吉/突破';
      } else if ((ganUnfav && zhiUnfav) || ((ganUnfav || zhiUnfav) && !ganFav && !zhiFav && hasSevereNegativeTrigger)) {
        polarity = '偏凶/承压';
      }

      // 避免 dyGan 未使用告警，附加参考
      if (dyGan && triggers.includes('大运交脱换运') && polarity !== '偏凶/承压') {
        polarity = '吉凶参半/重大转折';
      }

      const affectedPalaces = Array.from(palaceSet);
      const lifeStageZh = getLifeStageZh(age);
      const hints = buildAgeAlignedHints(age, polarity, affectedPalaces, triggers);

      candidates.push({
        year: ln.year,
        age,
        lifeStageZh,
        daYunGanZhi: dy.ganZhi,
        liuNianGanZhi: ln.ganZhi,
        score: Math.round(score * 10) / 10,
        polarity,
        triggers,
        affectedPalaces,
        reducedByHe,
        verifiableHintsZh: hints.zh,
        verifiableHintsEn: hints.en,
      });
    }
  }

  // 精选 3-4 个高分且时间间隔 >= 2 年的节点（近 12 年记忆清晰度加权 +1.5）
  candidates.sort((a, b) => {
    const rankA = a.score + (referenceYear - a.year <= 12 ? 1.5 : 0);
    const rankB = b.score + (referenceYear - b.year <= 12 ? 1.5 : 0);
    return rankB - rankA || b.year - a.year;
  });

  const selected: PastEventCandidate[] = [];
  for (const c of candidates) {
    if (selected.length >= 4) break;
    if (selected.some((s) => Math.abs(s.year - c.year) < 2)) continue;
    selected.push(c);
  }

  selected.sort((a, b) => a.year - b.year);
  return selected;
}
