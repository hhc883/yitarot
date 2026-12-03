import type { BaZiCalculationResult } from '@/lib/metaphysics/bazi';
import { BAZI_GOLDEN_CASES } from './cases';
import { ELEMENT_ONTOLOGY, TEN_GOD_ONTOLOGY } from './ontology';
import { BAZI_OVERRIDES } from './overrides';
import { analyzeBaziPastEventsV2 } from './past-events';
import { BAZI_ATOM_RULES } from './rules';
import type {
  BaziElement,
  BaziFactSheet,
  BaziFocusArea,
  BaziTenGod,
  PastEventCandidate,
} from './types';

export interface BaziCitedEvidence {
  ref: string; // 如 'BZ-01', 'BZ-02'
  kind: 'override' | 'rule' | 'case';
  id: string;
  priority: 100 | 80 | 60;
  title: string;
  coreLogic: string;
  modernMapping: string;
  source: string;
}

export interface BaziAdjudicationBundle {
  facts: BaziFactSheet;
  focusArea: BaziFocusArea;
  pastEvents: PastEventCandidate[];
  matchedOverrides: BaziCitedEvidence[];
  matchedRules: BaziCitedEvidence[];
  matchedCases: BaziCitedEvidence[]; // BZ-V2-03 接入案例库
  allEvidence: BaziCitedEvidence[];
  allowedRefs: string[];
  ontologySlice: string;
  adjudicationPromptBlock: string;
}

const TEN_GOD_TO_ELEMENT_RELATION: Record<BaziTenGod, 'same' | 'output' | 'wealth' | 'officer' | 'resource'> = {
  比肩: 'same',
  劫财: 'same',
  食神: 'output',
  伤官: 'output',
  偏财: 'wealth',
  正财: 'wealth',
  七杀: 'officer',
  正官: 'officer',
  偏印: 'resource',
  正印: 'resource',
};

const GENERATES: Record<BaziElement, BaziElement> = {
  木: '火', 火: '土', 土: '金', 金: '水', 水: '木',
};
const GENERATED_BY: Record<BaziElement, BaziElement> = {
  木: '水', 火: '木', 土: '火', 金: '土', 水: '金',
};
const OVERCOMES: Record<BaziElement, BaziElement> = {
  木: '土', 土: '水', 水: '火', 火: '金', 金: '木',
};
const OVERCOME_BY: Record<BaziElement, BaziElement> = {
  木: '金', 金: '火', 火: '水', 水: '土', 土: '木',
};

function getTenGodElement(dmElement: BaziElement, tg: BaziTenGod): BaziElement {
  const rel = TEN_GOD_TO_ELEMENT_RELATION[tg];
  if (rel === 'same') return dmElement;
  if (rel === 'output') return GENERATES[dmElement];
  if (rel === 'wealth') return OVERCOMES[dmElement];
  if (rel === 'officer') return OVERCOME_BY[dmElement];
  return GENERATED_BY[dmElement];
}

function buildOntologySlice(facts: BaziFactSheet, isEn: boolean): string {
  const dmElement = facts.strength.dayMasterElement;
  const favSet = new Set(facts.usefulGods.favorableElements);
  const unfavSet = new Set(facts.usefulGods.unfavorableElements);

  // 仅取占比最高的 2 个十神 + 月令十神 + 夫妻宫十神（去重后最多 4 个）
  const topTwo = (Object.entries(facts.tenGodCounts) as Array<[BaziTenGod, number]>)
    .filter(([, count]) => count > 0)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 2)
    .map(([tg]) => tg);

  const selectedTgs = Array.from(
    new Set<BaziTenGod>([
      ...topTwo,
      facts.pattern.monthCommanderTenGod,
      facts.spousePalace.mainTenGod,
    ])
  ).slice(0, 4);

  const tgLines = selectedTgs.map((tg) => {
    const onto = TEN_GOD_ONTOLOGY[tg];
    const tgEl = getTenGodElement(dmElement, tg);
    const isFav = favSet.has(tgEl);
    const isUnfav = unfavSet.has(tgEl);
    const roleTag = isFav ? (isEn ? 'Favorable' : '喜用') : isUnfav ? (isEn ? 'Unfavorable' : '忌神') : (isEn ? 'Neutral' : '闲神');
    const meaning = isFav
      ? onto.asFavorableZh
      : isUnfav
        ? onto.asUnfavorableZh
        : `${onto.asFavorableZh}；亦需留意：${onto.asUnfavorableZh}`;
    return `- ${tg}（${tgEl} · ${roleTag}）：${onto.coreArchetypeZh}｜现代映射：${meaning}｜赛道：${onto.careerTracksZh}｜关系：${onto.relationshipZh}`;
  });

  const favElLines = facts.usefulGods.favorableElements.map((el) => {
    const eOnto = ELEMENT_ONTOLOGY[el];
    return `- 喜用五行「${el}」：适配行业[${eOnto.modernIndustriesZh}]｜调养建议[${eOnto.lifestyleTipsZh}]`;
  });

  return [...tgLines, ...favElLines].join('\n');
}

/**
 * 确定性黄金硬案例召回
 */
export function matchBaziGoldenCases(
  facts: BaziFactSheet,
  maxCases = 2
): BaziCitedEvidence[] {
  const flagSet = new Set(facts.flags);
  const favSet = new Set(facts.usefulGods.favorableElements);

  const scored = BAZI_GOLDEN_CASES.map((c) => {
    let score = 0;
    for (const f of c.flags) {
      if (flagSet.has(f)) score += 8;
    }
    if (c.dayMasterElement === facts.strength.dayMasterElement) {
      score += 3;
    }
    for (const u of c.usefulGods) {
      if (favSet.has(u)) score += 2;
    }
    return { item: c, score };
  })
    .filter((x) => x.score >= 8)
    .sort((a, b) => b.score - a.score || a.item.id.localeCompare(b.item.id))
    .slice(0, maxCases);

  return scored.map(({ item }, idx) => ({
    ref: `BZ-C${String(idx + 1).padStart(2, '0')}`,
    kind: 'case' as const,
    id: item.id,
    priority: 80 as const,
    title: item.titleZh,
    coreLogic: `${item.patternSummaryZh} 核心断语：${item.keyJudgmentsZh.join(' ')}`,
    modernMapping: `前事印证：${item.pastVerificationZh}｜防漂移提示：${item.antiDriftNoteZh}`,
    source: `实战黄金案例 (${item.id})`,
  }));
}

/**
 * 八字 v2 神经符号裁决与证据包组装器
 */
export function adjudicateBazi(
  data: BaZiCalculationResult,
  facts: BaziFactSheet,
  opts?: { focusArea?: BaziFocusArea; referenceYear?: number; lang?: 'zh' | 'en' }
): BaziAdjudicationBundle {
  const focusArea: BaziFocusArea = opts?.focusArea ?? 'general';
  const isEn = opts?.lang === 'en';
  const flagSet = new Set(facts.flags);

  // 1. Priority 100 特例匹配
  const rawOverrides = BAZI_OVERRIDES.filter(
    (ov) =>
      ov.requiredFlags.every((f) => flagSet.has(f)) &&
      !(ov.excludedFlags ?? []).some((f) => flagSet.has(f))
  );

  // 2. Priority 80 / 60 规则匹配
  const rawMatchedRules = BAZI_ATOM_RULES.filter((rule) => {
    const reqOk = !rule.requiredFlags || rule.requiredFlags.every((f) => flagSet.has(f));
    const anyOk = !rule.anyFlags || rule.anyFlags.some((f) => flagSet.has(f));
    return reqOk && anyOk;
  });

  rawMatchedRules.sort((a, b) => {
    if (b.priority !== a.priority) return b.priority - a.priority;
    const aFocus = a.focusAreas?.includes(focusArea) ? 1 : 0;
    const bFocus = b.focusAreas?.includes(focusArea) ? 1 : 0;
    if (bFocus !== aFocus) return bFocus - aFocus;
    return a.id.localeCompare(b.id);
  });

  const p80Rules = rawMatchedRules.filter((r) => r.priority === 80).slice(0, 6);
  const p60Rules = rawMatchedRules.filter((r) => r.priority === 60).slice(0, 3);
  const pickedRules = [...p80Rules, ...p60Rules];

  // 3. 统一编号 BZ-01, BZ-02...
  let seq = 1;
  const nextRef = () => `BZ-${String(seq++).padStart(2, '0')}`;

  const matchedOverrides: BaziCitedEvidence[] = rawOverrides.map((ov) => ({
    ref: nextRef(),
    kind: 'override',
    id: ov.id,
    priority: 100,
    title: isEn ? ov.titleEn : ov.titleZh,
    coreLogic: isEn ? ov.verdictEn : ov.verdictZh,
    modernMapping: ov.antiMistakeZh,
    source: '子平特例覆写律 (Priority 100)',
  }));

  const matchedRules: BaziCitedEvidence[] = pickedRules.map((r) => ({
    ref: nextRef(),
    kind: 'rule',
    id: r.id,
    priority: r.priority,
    title: r.source,
    coreLogic: isEn ? r.ruleEn : r.ruleZh,
    modernMapping: r.modernMappingZh,
    source: r.source,
  }));

  const matchedCases = matchBaziGoldenCases(facts, 2);
  const allEvidence: BaziCitedEvidence[] = [...matchedOverrides, ...matchedRules, ...matchedCases];
  const allowedRefs = allEvidence.map((e) => e.ref);

  // 4. 高准度前事验盘
  const pastEvents = analyzeBaziPastEventsV2(data, facts, opts?.referenceYear);

  // 5. 按需象意切片
  const ontologySlice = buildOntologySlice(facts, isEn);

  // 6. 组装 Prompt Block
  const tstLine = data.trueSolarTime
    ? `- 真太阳时校准：钟表 ${data.trueSolarTime.formattedClock} → 真太阳时 ${data.trueSolarTime.formattedTrueSolar}（总修正 ${data.trueSolarTime.totalOffsetMinutes} 分钟，含夏令时 ${data.trueSolarTime.dstOffsetMinutes} 分）`
    : `- 排盘时间：公历 ${data.birthSolar.year}-${String(data.birthSolar.month).padStart(2, '0')}-${String(data.birthSolar.day).padStart(2, '0')} ${String(data.birthSolar.hour).padStart(2, '0')}:${String(data.birthSolar.minute).padStart(2, '0')}`;

  const elementsLine = facts.elementScores
    .map((e) => `${e.element}:${e.percentage}%(根${e.rootCount}/透${e.exposedCount})`)
    .join(' | ');

  const interactionsLine =
    facts.interactions.length > 0
      ? facts.interactions.map((i) => i.descriptionZh).join('；')
      : '原局干支无剧烈刑冲合害';

  const shenShaLine = (['year', 'month', 'day', 'hour'] as const)
    .map((pos) => {
      const merged = [
        ...(data.pillars[pos].shenSha ?? []),
        ...(facts.extraShenSha[pos] ?? []),
      ];
      return `${pos === 'year' ? '年' : pos === 'month' ? '月' : pos === 'day' ? '日' : '时'}[${Array.from(new Set(merged)).join('、') || '无'}]`;
    })
    .join(' ');

  const pastLines =
    pastEvents.length > 0
      ? pastEvents
          .map(
            (e) =>
              `- ${e.year}年（${e.age}周岁 · ${e.lifeStageZh} · ${e.liuNianGanZhi}年/${e.daYunGanZhi}运 · ${e.polarity}）：触发[${e.triggers.join('、')}]${e.reducedByHe ? '〔贪合减力〕' : ''} → ${isEn ? e.verifiableHintsEn : e.verifiableHintsZh}`
          )
          .join('\n')
      : '- 过往岁运无高强度冲克节点，整体呈渐进平稳演变。';

  const overrideLines =
    matchedOverrides.length > 0
      ? matchedOverrides
          .map((o) => `[${o.ref}] ${o.title}：${o.coreLogic}（防错铁律：${o.modernMapping}）`)
          .join('\n')
      : '- 未触发特殊破格/从格覆写，按常规格局与扶抑调候规则推演。';

  const ruleLines =
    matchedRules.length > 0
      ? matchedRules
          .map((r) => `[${r.ref}]〔${r.source}〕${r.coreLogic} → 现代落地：${r.modernMapping}`)
          .join('\n')
      : '- 按基础日主五行与十神平衡推演。';

  const caseLines =
    matchedCases.length > 0
      ? matchedCases
          .map((c) => `[${c.ref}] ${c.title}：${c.coreLogic}（${c.modernMapping}）`)
          .join('\n')
      : '- 暂无高度重合的黄金示范案例，严格按上方特例与原子规则推演。';

  const adjudicationPromptBlock = `<bazi_v2_facts_and_evidence>
【一、确定性盘面事实与喜忌裁决】
- 性别与四柱：${facts.gender === 'male' ? '乾造（男）' : '坤造（女）'} | ${facts.fourPillarsText}
${tstLine}
- 藏干加权五行：${elementsLine}
- 日主旺衰：${facts.strength.summaryZh}
- 子平格局：${facts.pattern.mainPatternZh}（${facts.pattern.status}${facts.pattern.brokenReasons.length ? `；破因：${facts.pattern.brokenReasons.join('、')}` : ''}${facts.pattern.rescueReasons.length ? `；救应：${facts.pattern.rescueReasons.join('、')}` : ''}）
- 穷通调候：${facts.tiaoHou.noteZh}
- 最终喜用/忌神：喜用[${facts.usefulGods.favorableElements.join('、')}] | 忌神[${facts.usefulGods.unfavorableElements.join('、')}] | 调候药神[${facts.usefulGods.tiaoHouElement ?? '无'}]${facts.usefulGods.conflictNoteZh ? ` | 双轨提示：${facts.usefulGods.conflictNoteZh}` : ''}
- 干支作用：${interactionsLine}
- 夫妻宫（日支${facts.spousePalace.branch}）：主星${facts.spousePalace.mainTenGod}（${facts.spousePalace.isFavorable ? '为喜用' : '非喜用'}）${facts.spousePalace.interactions.length ? `，互动[${facts.spousePalace.interactions.join('、')}]` : ''}
- 四柱神煞：${shenShaLine}

【二、前事验盘硬事实（代码已锁定周岁与喜忌）】
${pastLines}

【三、最高优特例覆写（Priority 100，严禁违背）】
${overrideLines}

【四、命中的原子断法规则】
${ruleLines}

【五、现代场景十神与五行象意切片】
${ontologySlice}

【六、同类黄金实战命例示范（供推理对齐，严禁照抄原案例四柱）】
${caseLines}
</bazi_v2_facts_and_evidence>`;

  return {
    facts,
    focusArea,
    pastEvents,
    matchedOverrides,
    matchedRules,
    matchedCases,
    allEvidence,
    allowedRefs,
    ontologySlice,
    adjudicationPromptBlock,
  };
}
