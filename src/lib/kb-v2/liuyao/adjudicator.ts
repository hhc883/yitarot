import type { SixBeastName, SixRelativeName } from '@/lib/metaphysics/najia';
import { LIUYAO_GOLDEN_CASES } from './cases';
import {
  SIX_BEASTS_MODERN_ONTOLOGY,
  SIX_RELATIVES_MODERN_ONTOLOGY,
  TOPIC_CONFIGS,
} from './ontology';
import { ADJUDICATION_POLICIES, LIUYAO_OVERRIDES } from './overrides';
import { LIUYAO_ATOM_RULES } from './rules';
import type { AtomRule, GoldenCase, LiuYaoFactSheet, OverrideRule, PatternFlag } from './types';

export interface CitedEvidence {
  ref: string; // 如 'LY-01', 'LY-02', 'LY-C01'
  kind: 'override' | 'rule' | 'case';
  id: string;
  priority: 100 | 80 | 60;
  title: string;
  coreLogic: string;
  modernGuidance: string;
  timingRule?: string;
  source: string;
}

export interface AdjudicationBundle {
  facts: LiuYaoFactSheet;
  matchedOverrides: CitedEvidence[];
  matchedRules: CitedEvidence[];
  matchedCases: CitedEvidence[];
  allEvidence: CitedEvidence[];
  allowedRefs: string[];
  ontologySlice: string;
  adjudicationPromptBlock: string;
}

const MODULE_LABELS: Record<AtomRule['module'], string> = {
  wangshuai: '旺衰动静',
  dongbian: '动变生克',
  xunkong: '真假旬空',
  month_break: '月破辨析',
  feifu: '飞伏两现',
  shiying: '世应冲合',
  dufa_luandong: '独发乱动',
  fanyin_fuyin: '反吟伏吟',
  sanhe: '三合局力',
  yingqi: '应期硬推',
};

function matchesTopicAndPattern(
  rule: Pick<OverrideRule | AtomRule, 'triggerPatterns' | 'requiredTopics' | 'excludedTopics'>,
  topic: LiuYaoFactSheet['route']['topic'],
  patternSet: Set<PatternFlag>
): number {
  if (rule.requiredTopics && !rule.requiredTopics.includes(topic)) {
    return 0;
  }
  if (rule.excludedTopics && rule.excludedTopics.includes(topic)) {
    return 0;
  }
  let hits = 0;
  for (const p of rule.triggerPatterns) {
    if (patternSet.has(p)) hits += 1;
  }
  return hits;
}

function buildOntologySlice(facts: LiuYaoFactSheet): string {
  const topic = facts.route.topic;
  const topicCfg = TOPIC_CONFIGS[topic];

  // 只提取主用神、发动/暗动之爻、世爻涉及的六亲与六神
  const focusRelatives = new Set<SixRelativeName>();
  const focusBeasts = new Set<SixBeastName>();

  focusRelatives.add(facts.yongShenAssessment.primaryRelative);
  focusRelatives.add(facts.shiLine.relative);
  focusBeasts.add(facts.shiLine.sixBeast);

  for (const line of facts.yongShenAssessment.selectedLines) {
    focusRelatives.add(line.relative);
    focusBeasts.add(line.sixBeast);
  }
  for (const line of facts.lines) {
    if (line.isMoving || line.isDarkMove) {
      focusRelatives.add(line.relative);
      focusBeasts.add(line.sixBeast);
    }
  }

  const lines: string[] = [];
  lines.push(`- 场景焦点（${topicCfg.labelZh}）：${topicCfg.analyticalFocusZh}`);
  lines.push('- 关键六亲现代映射：');
  for (const rel of focusRelatives) {
    const entry = SIX_RELATIVES_MODERN_ONTOLOGY[rel];
    const specific = entry.byTopic[topic] ?? entry.modernGeneral;
    lines.push(`  · ${rel}（${entry.coreArchetype}）：${specific}`);
  }
  lines.push('- 关键六神体感修饰（仅作细节补充，不独断吉凶）：');
  for (const beast of focusBeasts) {
    const entry = SIX_BEASTS_MODERN_ONTOLOGY[beast];
    lines.push(
      `  · ${beast}（${entry.natureZh}）：吉象主${entry.positiveModern}；凶象防${entry.negativeModern}`
    );
  }

  return lines.join('\n');
}

function formatFactSection(facts: LiuYaoFactSheet): string {
  const { timeInfo, hexInfo, route, yongShenAssessment, shiLine, yingLine, sanHeBureaus, patternNotes } =
    facts;
  const out: string[] = [];

  out.push(
    `- 问事路由：${route.topicLabelZh}（${route.topic}，置信度 ${route.confidence}，时间尺度 ${route.timeScale}）｜主用神：${route.primaryYongShen.join('、')}｜路由依据：${route.reason}`
  );
  out.push(
    `- 时空参数：${timeInfo.yearGanZhi}年 ${timeInfo.monthZhi}月 ${timeInfo.dayGan}${timeInfo.dayZhi}日（旬空：${timeInfo.xunKong.join('')}）`
  );
  out.push(
    `- 卦象结构：${hexInfo.primaryName}（${hexInfo.palace}宫${hexInfo.palaceElement} · ${hexInfo.generationName}）${
      hexInfo.transformedName ? ` → 变 ${hexInfo.transformedName}` : '（六爻安静）'
    }`
  );
  out.push(
    `- 世应状态：世爻第${shiLine.lineIndex}爻[${shiLine.relative}${shiLine.branch}${shiLine.element}/${shiLine.sixBeast}，月${shiLine.seasonStrength}、日${shiLine.dayRelation}]；应爻第${yingLine.lineIndex}爻[${yingLine.relative}${yingLine.branch}${yingLine.element}/${yingLine.sixBeast}]；世应关系：${facts.shiYingRelation}`
  );
  out.push(
    `- 主用神评估（${yongShenAssessment.rating}）：${yongShenAssessment.summaryZh}`
  );

  if (yongShenAssessment.hiddenFuShen) {
    const hf = yongShenAssessment.hiddenFuShen;
    out.push(
      `- 伏神明细：${hf.fuShen.relative}${hf.fuShen.branch}${hf.fuShen.element}伏于第${hf.lineIndex}爻下（${hf.fuShen.flyToFuRelation}，可用性：${
        hf.isUsable ? '可用' : '难出'
      }，依据：${hf.usabilityReasons.join('、')}）`
    );
  }

  const movingLines = facts.lines.filter((l) => l.isMoving || l.isDarkMove);
  if (movingLines.length > 0) {
    const mvDesc = movingLines
      .map((l) => {
        const tag = l.isMoving ? '明动' : '暗动';
        const trans = l.transform
          ? `→变${l.transform.branch}${l.transform.element}(${l.transform.relative} · ${l.transform.kind})`
          : '';
        return `第${l.lineIndex}爻${l.relative}${l.branch}${l.element}[${l.role}·${tag}${trans}]`;
      })
      .join('；');
    out.push(`- 动变明细：${mvDesc}`);
  }

  if (sanHeBureaus.length > 0) {
    for (const sh of sanHeBureaus) {
      out.push(
        `- 三合局：${sh.nameZh}（来源：${sh.sources.join(' + ')}），对主用神${sh.effectOnYongShen}，对世爻${sh.effectOnShi}`
      );
    }
  }

  if (patternNotes.length > 0) {
    out.push(`- 复合格局提示：${patternNotes.join('；')}`);
  }

  return out.join('\n');
}

/**
 * 确定性黄金案例召回
 */
export function matchGoldenCases(
  facts: LiuYaoFactSheet,
  maxCases = 2
): GoldenCase[] {
  const patternSet = new Set<PatternFlag>(facts.patterns);
  const topic = facts.route.topic;
  const primaryRel = facts.yongShenAssessment.primaryRelative;

  const scored = LIUYAO_GOLDEN_CASES.filter(
    (c) => c.topic === topic || c.primaryYongShen === primaryRel
  )
    .map((c) => {
      let score = 0;
      if (c.topic === topic) score += 10;
      if (c.primaryYongShen === primaryRel) score += 5;
      for (const p of c.triggerPatterns) {
        if (patternSet.has(p)) score += 6;
      }
      return { item: c, score };
    })
    .filter((x) => x.score >= 10)
    .sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      return a.item.id.localeCompare(b.item.id);
    });

  return scored.slice(0, maxCases).map((x) => x.item);
}

/**
 * 神经符号规则评估与冲突裁决器
 */
export function adjudicateLiuYao(facts: LiuYaoFactSheet): AdjudicationBundle {
  const patternSet = new Set<PatternFlag>(facts.patterns);
  const topic = facts.route.topic;

  // 1. Priority 100 特例覆写匹配
  const rawOverrides = LIUYAO_OVERRIDES.filter(
    (ov) => matchesTopicAndPattern(ov, topic, patternSet) > 0
  );

  // 2. Priority 80 & 60 原子规则匹配与排序
  const scoredRules = LIUYAO_ATOM_RULES.map((rule) => ({
    rule,
    hits: matchesTopicAndPattern(rule, topic, patternSet),
  }))
    .filter((item) => item.hits > 0)
    .sort((a, b) => {
      if (b.rule.priority !== a.rule.priority) {
        return b.rule.priority - a.rule.priority;
      }
      return b.hits - a.hits;
    });

  const mainRules = scoredRules.filter((x) => x.rule.priority === 80).slice(0, 6);
  const timingRules = scoredRules.filter((x) => x.rule.priority === 60).slice(0, 3);
  const selectedRawRules = [...mainRules, ...timingRules].map((x) => x.rule);

  // 3. 黄金硬案例精准召回
  const rawCases = matchGoldenCases(facts, 2);

  // 4. 统一分配确定性编号 [LY-01], [LY-02]... 与案例 [LY-C01], [LY-C02]...
  let counter = 0;
  const nextRef = () => {
    counter += 1;
    return `LY-${String(counter).padStart(2, '0')}`;
  };

  const matchedOverrides: CitedEvidence[] = rawOverrides.map((ov) => ({
    ref: nextRef(),
    kind: 'override',
    id: ov.id,
    priority: ov.priority,
    title: ov.nameZh,
    coreLogic: `${ov.verdictEffect.instructionZh} ${ov.coreLogic}`,
    modernGuidance: ov.modernGuidance,
    timingRule: ov.timingRule,
    source: ov.source,
  }));

  const matchedRules: CitedEvidence[] = selectedRawRules.map((r) => ({
    ref: nextRef(),
    kind: 'rule',
    id: r.id,
    priority: r.priority,
    title: `${MODULE_LABELS[r.module]}（${r.id}）`,
    coreLogic: r.coreLogic,
    modernGuidance: r.modernGuidance,
    timingRule: r.timingRule,
    source: r.source,
  }));

  const matchedCases: CitedEvidence[] = rawCases.map((c, idx) => ({
    ref: `LY-C${String(idx + 1).padStart(2, '0')}`,
    kind: 'case',
    id: c.id,
    priority: 80,
    title: `${c.titleZh}（结论：${c.verdict}）`,
    coreLogic: `盘面：${c.chartSummary} 推理链：${c.reasoningChain}`,
    modernGuidance: c.modernTakeaway,
    timingRule: c.timing,
    source: c.source,
  }));

  const allEvidence: CitedEvidence[] = [...matchedOverrides, ...matchedRules, ...matchedCases];
  const allowedRefs = allEvidence.map((e) => e.ref);
  const ontologySlice = buildOntologySlice(facts);

  // 5. 拼装 adjudicationPromptBlock
  const sec1 = formatFactSection(facts);

  const policyLines = ADJUDICATION_POLICIES.map(
    (p) => `- [${p.conflictTopic}] ${p.rulingZh}`
  ).join('\n');
  const overrideLines =
    matchedOverrides.length > 0
      ? matchedOverrides
          .map(
            (ov) =>
              `- [${ov.ref}] **${ov.title}**（Priority 100）：${ov.coreLogic}\n  现代指引：${ov.modernGuidance}${
                ov.timingRule ? `\n  应期准则：${ov.timingRule}` : ''
              }（来源：${ov.source}）`
          )
          .join('\n')
      : '- 本局未触发最高优特例覆写，按常规五行生克与主线规则断局。';

  const ruleLines =
    matchedRules.length > 0
      ? matchedRules
          .map(
            (r) =>
              `- [${r.ref}] **${r.title}**（Priority ${r.priority}）：${r.coreLogic}\n  现代指引：${r.modernGuidance}${
                r.timingRule ? `\n  应期准则：${r.timingRule}` : ''
              }（来源：${r.source}）`
          )
          .join('\n')
      : '- 无额外匹配规则。';

  const caseLines =
    matchedCases.length > 0
      ? matchedCases
          .map(
            (c) =>
              `- [${c.ref}] **${c.title}**\n  ${c.coreLogic}\n  应期验证：${c.timingRule}\n  现代迁移：${c.modernGuidance}（来源：${c.source}）`
          )
          .join('\n')
      : '- 无直接同类高分案例。';

  const adjudicationPromptBlock = `<liuyao_v2_facts_and_evidence>
【一、确定性盘面事实与用神评级】
${sec1}

【二、最高优特例覆写与流派裁决】
流派裁决红线：
${policyLines}
命中的最高优特例：
${overrideLines}

【三、命中的典籍断法与应期规则】
${ruleLines}

【四、现代场景象意切片】
${ontologySlice}

【五、同类黄金实战案例示范（供推理对齐，严禁照抄原案例卦名）】
${caseLines}
</liuyao_v2_facts_and_evidence>`;

  return {
    facts,
    matchedOverrides,
    matchedRules,
    matchedCases,
    allEvidence,
    allowedRefs,
    ontologySlice,
    adjudicationPromptBlock,
  };
}
