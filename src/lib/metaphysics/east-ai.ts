import {
  analyzeLiuYaoV2,
  buildLiuYaoV2System,
  type AdjudicationBundle,
} from '@/lib/kb-v2/liuyao';
import { discardReadingModelCompletion } from '@/lib/llm/reading-usage';
import {
  buildBaziEvidenceBundle,
  buildBaziSelectionMessages,
  normalizeBaziFocus,
  normalizeBaziLang,
  renderBaziEvidenceReport,
  renderLocalBaziFallback,
  validateBaziEvidenceSelection,
} from './bazi-evidence';
import { analyzeBaziPastEvents, retrieveBaziKnowledge } from '@/lib/kb/bazi/rules';
import { BaZiCalculationResult } from './bazi';
import {
  formatBaziPastExperiencesUserContext,
  getBaziPastExperiencesGuidance,
  getBaziPastExperiencesOfflineLimitNote,
  parseOptionalBaziPastExperiences,
} from './bazi-past-experiences';
import { IChingReading } from './iching';
import { getActiveLiuYaoSkill } from './skills/registry';
import { streamLLM } from '@/lib/llm/adapter';
import { retrieveKnowledge } from '@/lib/kb/retriever';
import { buildHexSnapshot } from '@/lib/kb/context-builder';
import { buildImagerySnapshot } from '@/lib/kb/concepts';
import {
  analyzeBaziV2,
  BAZI_V2_REFERENCE_RULES_EN,
  BAZI_V2_REFERENCE_RULES_ZH,
  buildBaziV2System,
  type BaziAdjudicationBundle,
} from '@/lib/kb-v2/bazi';
import {
  getBaziPrimaryScopedContract,
  getBaziPrimaryScopeMessage,
  isBaziQuestionBlockedBeforeModel,
  streamBaziScopedAnswer,
} from '@/lib/llm/bazi-scoped-question';
import { buildCeziInsightSnapshot } from '@/lib/kb/cezi';
import { retrieveMeihuaKnowledge } from '@/lib/kb/meihua';
import { retrieveQimenKnowledge } from '@/lib/kb/qimen/rules';
import { retrieveLiurenKnowledge } from '@/lib/kb/liuren/rules';
import { retrieveZiweiKnowledge } from '@/lib/kb/ziwei/rules';
import {
  EAST_OUTPUT_CONTRACT_EN,
  EAST_OUTPUT_CONTRACT_ZH,
  EAST_REFERENCE_RULES_EN,
  EAST_REFERENCE_RULES_ZH,
  type EastCanonBundle,
} from '@/lib/kb/east-canon';
import type { KnowledgeBundle } from '@/lib/kb/types';

export { buildHexSnapshot } from '@/lib/kb/context-builder';
export { buildCeziInsightSnapshot } from '@/lib/kb/cezi';

export interface CeziAiRequest {
  char: string;
  question: string;
  lang?: string;
  points_ref?: string;
}

export interface LiuYaoStreamOptions {
  onKnowledge?: (bundle: KnowledgeBundle) => void;
  onV2Bundle?: (bundle: AdjudicationBundle) => void;
}

export interface BaziStreamOptions {
  onV2Bundle?: (bundle: BaziAdjudicationBundle) => void;
  onScopeBlocked?: () => void;
}

export interface BaziAiRequest {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute?: number;
  gender: 'male' | 'female';
  sect?: 1 | 2;
  longitude?: number;
  timezoneOffset?: number;
  useTrueSolarTime?: boolean;
  birthPlace?: string;
  name?: string;
  focusArea?: 'career' | 'wealth' | 'love' | 'health' | 'general';
  question?: string;
  pastExperiences?: string;
  lang?: string;
  /** 积分扣分幂等键（/api/readings/consume 返回） */
  points_ref?: string;
}

export interface LiuYaoAiRequest {
  question: string;
  reading: IChingReading;
  lang?: string;
  /** 积分扣分幂等键（/api/readings/consume 返回） */
  points_ref?: string;
}

function getNearThreeYearsSummary(data: BaZiCalculationResult, isEn: boolean): string {
  const nowYear = new Date().getFullYear();
  const targetYears = [nowYear, nowYear + 1, nowYear + 2];
  const allLiuNian = (data.yun?.daYun ?? [])
    .filter((d) => !d.isXiaoYun)
    .flatMap((d) => (d.liuNian ?? []).map((ln) => ({ ...ln, dy: d.ganZhi })));

  const lines = targetYears.map((y) => {
    const found = allLiuNian.find((ln) => ln.year === y);
    if (!found) return isEn ? `- ${y}` : `- ${y}年`;
    return isEn
      ? `- ${y} (Age ${y - data.birthSolar.year}): ${found.ganZhi} (DaYun: ${found.dy})`
      : `- ${y}年（${y - data.birthSolar.year}周岁）：${found.ganZhi}流年（大运：${found.dy}）`;
  });
  return lines.join('\n');
}

/**
 * 构造八字 v2 精简 User Prompt（与 System 6 段式契约严格对齐）
 */
export function buildBaziPrompt(data: BaZiCalculationResult, req: BaziAiRequest): string {
  const nowYear = new Date().getFullYear();
  const age = Math.max(0, nowYear - data.birthSolar.year);
  const focus = req.focusArea ?? 'general';
  const nearYears = getNearThreeYearsSummary(data, req.lang === 'en');
  const scopedQuestion = typeof req.question === 'string' ? req.question.trim() : '';
  const pastExperiences = typeof req.pastExperiences === 'string' ? req.pastExperiences.trim() : '';
  const pastExperiencesBlock = pastExperiences
    ? `\n\n${formatBaziPastExperiencesUserContext(pastExperiences, req.lang === 'en')}`
    : '';

  const tstInfoZh = data.trueSolarTime
    ? `真太阳时已校准：${data.trueSolarTime.formattedTrueSolar}${req.birthPlace ? `（出生地：${req.birthPlace}）` : ''}`
    : `出生公历：${data.birthSolar.year}年${data.birthSolar.month}月${data.birthSolar.day}日 ${String(data.birthSolar.hour).padStart(2, '0')}:${String(data.birthSolar.minute).padStart(2, '0')}`;

  const tstInfoEn = data.trueSolarTime
    ? `True Solar Time: ${data.trueSolarTime.formattedTrueSolar}${req.birthPlace ? ` (${req.birthPlace})` : ''}`
    : `Solar Birth: ${data.birthSolar.year}-${data.birthSolar.month}-${data.birthSolar.day} ${String(data.birthSolar.hour).padStart(2, '0')}:${String(data.birthSolar.minute).padStart(2, '0')}`;

  if (req.lang === 'en') {
    const header = `Querent: ${req.name || 'Querent'} | Gender: ${req.gender} | Age: ${age} | Focus Area: ${focus}
${tstInfoEn} | Lunar: ${data.lunarString}
Four Pillars: ${data.pillars.year.gan}${data.pillars.year.zhi} | ${data.pillars.month.gan}${data.pillars.month.zhi} | ${data.pillars.day.gan}${data.pillars.day.zhi} | ${data.pillars.hour.gan}${data.pillars.hour.zhi}
Next 3 Years:
${nearYears}`;

    if (scopedQuestion) {
      return `${header}${pastExperiencesBlock}

<user_question>
${scopedQuestion}
</user_question>

Answer <user_question> directly and concisely by strictly following the [BaZi V2 Focused Question Contract] and [BaZi V2 Reference & Anti-Hallucination Rules] in the system instruction. Do NOT output the 6 generic full-report headings.`;
    }

    return `${header}${pastExperiencesBlock}

Strictly follow the 6-section [BaZi V2 Output Contract] and [BaZi V2 Reference & Anti-Hallucination Rules] in the system instruction.`;
  }

  const headerZh = `求问者：${req.name || '求问者'}｜性别：${req.gender === 'male' ? '男（乾造）' : '女（坤造）'}｜周岁：${age}岁｜关注重点：${focus}
${tstInfoZh}｜农历：${data.lunarString}
四柱干支：${data.pillars.year.gan}${data.pillars.year.zhi}（${data.pillars.year.shiShen || ''}）｜${data.pillars.month.gan}${data.pillars.month.zhi}（${data.pillars.month.shiShen || ''}）｜${data.pillars.day.gan}${data.pillars.day.zhi}（日主）｜${data.pillars.hour.gan}${data.pillars.hour.zhi}（${data.pillars.hour.shiShen || ''}）
近三年流年干支：
${nearYears}`;

  if (scopedQuestion) {
    return `${headerZh}${pastExperiencesBlock}

<user_question>
${scopedQuestion}
</user_question>

请严格按照 System 中【八字 v2 聚焦提问输出契约】【选题范围与首行门控契约】与【引用与反幻觉铁律】，直接针对 <user_question> 作答，不要套用六段式通用报告标题。`;
  }

  return `${headerZh}${pastExperiencesBlock}

请严格按照 System 中【八字 v2 标准六段式输出契约】与【引用与反幻觉铁律】输出完整报告。`;
}

/**
 * 构造六爻占卦的 System & User Prompt
 */
export const LIUYAO_TABLE_RULE = `【铁律 · 六十四卦标准查表是唯一事实来源】
下列卦名、卦符、卦辞、大象传、上下卦均由爻线（自初爻至上爻，阳=1、阴=0；下三爻为下卦、上三爻为上卦）查标准六十四卦表得出。
1. 只能逐字引用；禁止自创、改写、音译或另起任何卦名（如「乾健生生卦」「坤厚柔化卦」等一切非标准名称）。
2. 禁止自行更换卦符、卦辞、大象传，禁止依据阴阳多寡或凭记忆重新推演卦名。
3. 若你记忆中的卦名与下表不一致，一律以下表为准。
4. 解读只可围绕求问之事与下表卦象展开，不得生成表中不存在的卦名、卦符或卦辞。`;

export const LIUYAO_TABLE_RULE_EN = `[HARD RULE · THE 64-HEXAGRAM LOOKUP TABLE IS THE SOLE SOURCE OF TRUTH]
The names, symbols, judgments, images and trigrams below come from a standard 64-hexagram lookup driven by the six lines (bottom to top, yang=1 / yin=0; lower trigram = first three lines, upper trigram = last three).
1. Quote them verbatim. Never invent, rename, or substitute any hexagram name (no made-up names such as "乾健生生卦").
2. Never change the symbol, judgment or image, and never re-derive a name from yin/yang counts or from memory.
3. If a name you remember disagrees with the table, the table always wins.
4. Interpret only the inquiry and the hexagrams listed below; do not generate any name, symbol or judgment absent from the table.`;

export function buildLiuYaoUserPrompt(req: LiuYaoAiRequest, lang?: 'zh' | 'en'): string {
  const isEn = (lang ?? req.lang) === 'en';
  if (isEn) {
    return `Inquiry: "${req.question}"\n\nPlease generate an I Ching oracle following the [Output Contract] and [Reference Rules].`;
  }
  return `求问者所决之事：“${req.question}”\n\n请按【输出契约】五节输出六爻神谕断语，严格执行【引用铁律】。`;
}

export function buildLiuYaoPrompt(req: LiuYaoAiRequest): string {
  return buildLiuYaoUserPrompt(req, req.lang === 'en' ? 'en' : 'zh');
}

/**
 * 本地智能八字 v2 解读引擎（离线/免 Key 降级保障，严格遵守 6 段式契约）
 */
export function generateLocalBaziReport(
  data: BaZiCalculationResult,
  lang: string = 'zh',
  customBundle?: BaziAdjudicationBundle,
  pastExperiences?: string
): string {
  const isEn = lang === 'en';
  const hasPastExperiences = typeof pastExperiences === 'string' && pastExperiences.trim().length > 0;
  const offlinePastNote = hasPastExperiences
    ? `\n\n> **${isEn ? 'Offline Limit' : '离线推演局限提示'}**：${getBaziPastExperiencesOfflineLimitNote(isEn)}`
    : '';
  const bundle = customBundle ?? analyzeBaziV2(data, { lang: isEn ? 'en' : 'zh' });
  const { facts, pastEvents, matchedOverrides, matchedRules, matchedCases, ontologySlice } = bundle;
  const favText = facts.usefulGods.favorableElements.join('、') || '水';
  const unfavText = facts.usefulGods.unfavorableElements.join('、') || '土';
  const primaryCite = bundle.allowedRefs[0] ? `[${bundle.allowedRefs[0]}]` : '';
  const secondaryCite = bundle.allowedRefs[1] ? `[${bundle.allowedRefs[1]}]` : primaryCite;
  const caseCite = matchedCases[0]?.ref ? `[${matchedCases[0].ref}]` : primaryCite;

  const nearYears = getNearThreeYearsSummary(data, isEn);

  if (isEn) {
    const pastEn =
      pastEvents.length > 0
        ? pastEvents
            .map(
              (e) =>
                `- \`${e.year} (Age ${e.age} · ${e.liuNianGanZhi}) -> ${e.triggers.join(', ')} (${e.polarity}) -> ${e.verifiableHintsEn}\``
            )
            .join('\n')
        : '- Smooth past annual progression without severe pillar clashes.';

    const ovEn =
      matchedOverrides.length > 0
        ? matchedOverrides.map((o) => `- ${o.title}: ${o.coreLogic} [${o.ref}]`).join('\n')
        : `- ${facts.pattern.mainPatternEn} (${facts.pattern.status}) ${primaryCite}`;

    const rulesEn =
      matchedRules.length > 0
        ? matchedRules.slice(0, 3).map((r) => `- ${r.coreLogic} [${r.ref}]`).join('\n')
        : `- ${facts.usefulGods.rationaleEn} ${primaryCite}`;

    return `## 1. Chart Identity & Core Pattern
${facts.strength.summaryEn} ${facts.tiaoHou.noteEn}
Locked **Favorable** elements: **${facts.usefulGods.favorableElements.join(', ')}**; **Unfavorable** elements: **${facts.usefulGods.unfavorableElements.join(', ')}** ${primaryCite}.
${ovEn}

## 2. Past-Event Verification
${pastEn}

## 3. Personality & Innate Talents
${data.dayMaster.essenceEn}
${rulesEn}

## 4. Career, Wealth & Relationships
${data.dayMaster.cosmicAdviceEn}
Spouse Palace (${facts.spousePalace.branch}) holds ${facts.spousePalace.mainTenGod} (${facts.spousePalace.isFavorable ? 'favorable' : 'challenging'})${facts.spousePalace.interactions.length ? `; dynamics: ${facts.spousePalace.interactions.join(', ')}` : ''} ${secondaryCite}.

## 5. Luck Cycle & 3-Year Forecast
${nearYears}

## 6. Actionable Strategy (If… then…)
- If facing major career or financial decisions, then prioritize ${facts.usefulGods.favorableElements[0] ?? 'balanced'} domains and structured execution ${caseCite}.
- If encountering high-pressure cycles in ${facts.usefulGods.unfavorableElements[0] ?? 'unfavorable'} years, then strengthen boundaries and avoid over-leveraging.
- If navigating relationship friction, then rely on clear, scheduled communication rather than impulsive reactions.${offlinePastNote}`;
  }

  const pastZh =
    pastEvents.length > 0
      ? pastEvents
          .map(
            (e) =>
              `- \`${e.year}年（${e.age}周岁·${e.liuNianGanZhi}）→ ${e.triggers.join('、')}（${e.polarity}）→ ${e.verifiableHintsZh}\``
          )
          .join('\n')
      : '- 过往岁运整体平稳推进，无剧烈反吟或天克地冲节点。';

  const ovZh =
    matchedOverrides.length > 0
      ? matchedOverrides.map((o) => `- **${o.title}**：${o.coreLogic} [${o.ref}]`).join('\n')
      : `- **${facts.pattern.mainPatternZh}（${facts.pattern.status}）**：${facts.usefulGods.rationaleZh} ${primaryCite}`;

  const rulesZh =
    matchedRules.length > 0
      ? matchedRules.slice(0, 3).map((r) => `- ${r.coreLogic}（${r.modernMapping}）[${r.ref}]`).join('\n')
      : `- ${facts.usefulGods.rationaleZh} ${primaryCite}`;

  return `## 一、命局定性与核心格局
${facts.strength.summaryZh} ${facts.tiaoHou.noteZh}
最终锁定**喜用神**为**${favText}**，**忌神**为**${unfavText}**${facts.usefulGods.conflictNoteZh ? `（${facts.usefulGods.conflictNoteZh}）` : ''} ${primaryCite}。
${ovZh}

## 二、前事验盘（关键过往年份复核）
${pastZh}

## 三、性格底色与天赋赛道
${data.dayMaster.essenceZh}
${rulesZh}

## 四、事业财富与婚恋关系
${ontologySlice}
夫妻宫（日支${facts.spousePalace.branch}）主星为**${facts.spousePalace.mainTenGod}**（${facts.spousePalace.isFavorable ? '为喜用' : '非喜用'}）${facts.spousePalace.interactions.length ? `，互动特征：${facts.spousePalace.interactions.join('、')}` : ''} ${secondaryCite}。

## 五、大运流年趋势（当前大运与近 3 年）
${nearYears}
结合喜用五行「${favText}」与忌神「${unfavText}」审视近三年流年干支生克，逢喜用生扶之年宜主动出击放大筹码，逢忌神重压之年重在守住现金流与主业护城河 ${caseCite}。

## 六、趋吉避凶与落地建议（若…则…）
- 若面临行业赛道或工作平台抉择，则优先向喜用五行「${favText}」对应的领域与岗位靠拢 ${primaryCite}。
- 若流年进入忌神「${unfavText}」主导的高压期，则严控高杠杆投机与盲目担保，把精力聚焦在确定性主业与健康作息上。
- 若亲密关系或合作中出现沟通摩擦，则用明确边界与书面契约取代情绪化内耗。${offlinePastNote}`;
}

/**
 * 本地八字 v2 聚焦提问离线兜底引擎（当大模型离线时直出：绝不伪装成六段式通用报告，明确说明依据与离线局限）
 */
export function generateLocalBaziScopedReport(
  data: BaZiCalculationResult,
  req: BaziAiRequest,
  customBundle?: BaziAdjudicationBundle
): string {
  const isEn = req.lang === 'en';
  const question = typeof req.question === 'string' ? req.question.trim() : '';
  const hasPastExperiences = typeof req.pastExperiences === 'string' && req.pastExperiences.trim().length > 0;
  if (!question) {
    return generateLocalBaziReport(data, isEn ? 'en' : 'zh', customBundle, req.pastExperiences);
  }
  const pastLimitSuffix = hasPastExperiences ? ` ${getBaziPastExperiencesOfflineLimitNote(isEn)}` : '';

  const bundle = customBundle ?? analyzeBaziV2(data, { focusArea: req.focusArea, lang: isEn ? 'en' : 'zh' });
  const { facts, matchedOverrides, matchedRules, matchedCases } = bundle;
  const topEvidence = matchedOverrides[0] ?? matchedRules[0] ?? matchedCases[0];
  const citeTag = topEvidence ? ` [${topEvidence.ref}]` : bundle.allowedRefs[0] ? ` [${bundle.allowedRefs[0]}]` : '';
  const nearYears = getNearThreeYearsSummary(data, isEn);

  if (isEn) {
    const fav = facts.usefulGods.favorableElements.join(', ') || 'Balanced';
    const unfav = facts.usefulGods.unfavorableElements.join(', ') || 'Excess';
    const qLower = question.toLowerCase();
    const focusedPoints: string[] = [];

    if (/love|marriage|spouse|relationship|partner/.test(qLower)) {
      focusedPoints.push(
        `- **Relationship Evidence**: Spouse Palace (${facts.spousePalace.branch}) holds **${facts.spousePalace.mainTenGod}** (${facts.spousePalace.isFavorable ? 'favorable' : 'challenging'})${facts.spousePalace.interactions.length ? `; interactions: ${facts.spousePalace.interactions.join(', ')}` : ''}.${citeTag}`
      );
    } else if (/wealth|money|invest|income|finance/.test(qLower)) {
      focusedPoints.push(
        `- **Wealth Evidence**: Prioritize **${fav}**-aligned income streams and avoid high-leverage risks during **${unfav}**-dominant cycles.${citeTag}`
      );
    } else if (/health|body|stress|sleep/.test(qLower)) {
      focusedPoints.push(
        `- **Health & Climate Evidence**: ${facts.tiaoHou.noteEn} Support balance via **${fav}**.${citeTag}`
      );
    } else if (/year|next|timing|when|cycle|202\d/.test(qLower)) {
      focusedPoints.push(`- **Near-Term Cycle Evidence**:\n${nearYears}${citeTag}`);
    } else {
      focusedPoints.push(
        `- **Chart & Direction Evidence**: **${facts.pattern.mainPatternEn}** (${facts.pattern.status}) favors **${fav}** roles and environments.${citeTag}`
      );
    }

    if (topEvidence) {
      focusedPoints.push(`- **Matched Canonical Rule**: ${topEvidence.coreLogic} [${topEvidence.ref}]`);
    }
    if (data.trueSolarTime) {
      focusedPoints.push(`- **True Solar Time**: ${data.trueSolarTime.formattedTrueSolar}`);
    }

    return `Focused answer for **"${question}"** (offline deterministic V2 summary):

- **Locked Chart Basis**: ${facts.fourPillarsText} | ${facts.strength.summaryEn} | Favorable: **${fav}** | Unfavorable: **${unfav}**
${focusedPoints.join('\n')}

> **Offline Provider Limit**: The AI model provider is currently offline or unavailable. This response only surfaces deterministic natal chart facts and matched V2 canonical evidence—it cannot perform open-ended synthesis, infer unmodeled external details, or replace a live model reading for nuanced sub-questions.${pastLimitSuffix}`;
  }

  const fav = facts.usefulGods.favorableElements.join('、') || '中和';
  const unfav = facts.usefulGods.unfavorableElements.join('、') || '偏枯';
  const focusedPoints: string[] = [];

  if (/(感情|婚姻|对象|恋爱|配偶|桃花|结婚|分手)/.test(question)) {
    focusedPoints.push(
      `- **婚恋盘面依据**：日支夫妻宫为「${facts.spousePalace.branch}」，主星**${facts.spousePalace.mainTenGod}**（${facts.spousePalace.isFavorable ? '为喜用' : '非喜用'}）${facts.spousePalace.interactions.length ? `，互动特征：${facts.spousePalace.interactions.join('、')}` : ''}。${citeTag}`
    );
  } else if (/(财|钱|投资|理财|副业|收入|买房)/.test(question)) {
    focusedPoints.push(
      `- **财富盘面依据**：以锁定喜用五行「**${fav}**」为主轴配置资源，逢忌神「**${unfav}**」重压期严控高杠杆与担保。${citeTag}`
    );
  } else if (/(健康|身体|睡眠|情绪|压力)/.test(question)) {
    focusedPoints.push(
      `- **调候与健康依据**：${facts.tiaoHou.noteZh}日常调养宜偏向喜用五行「**${fav}**」。${citeTag}`
    );
  } else if (/(今年|明年|后年|流年|大运|何时|什么时候|202\d)/.test(question)) {
    focusedPoints.push(`- **近三年岁运依据**：\n${nearYears}${citeTag}`);
  } else {
    focusedPoints.push(
      `- **格局与方向依据**：原局为**${facts.pattern.mainPatternZh}（${facts.pattern.status}）**，优先匹配喜用五行「**${fav}**」相关赛道，避开「**${unfav}**」消耗方向。${citeTag}`
    );
  }

  if (topEvidence) {
    focusedPoints.push(`- **命中经典断法**：${topEvidence.coreLogic}（${topEvidence.modernMapping}）[${topEvidence.ref}]`);
  }
  if (data.trueSolarTime) {
    focusedPoints.push(`- **真太阳时校准**：${data.trueSolarTime.formattedTrueSolar}`);
  }

  return `针对你的问题「**${question}**」，基于八字 v2 确定性盘面事实回复如下：

- **锁定盘面锚点**：${facts.fourPillarsText}｜${facts.strength.summaryZh}｜喜用：**${fav}**｜忌神：**${unfav}**
${focusedPoints.join('\n')}

> **离线推演局限提示**：当前大模型通道离线或受限，以上仅基于本地确定性排盘事实与已匹配的 v2 典籍证据作客观提取，无法进行开放式综合推演，也无法推断盘面模型之外的现实细节。${pastLimitSuffix}`;
}

/**
 * 本地六爻神谕解读引擎（增删卜易 · 卜筮全书 · 京氏易传理法直出）
 */
export function generateLocalLiuYaoReport(req: LiuYaoAiRequest, customBundle?: KnowledgeBundle): string {
  const { question, reading, lang } = req;
  const n = reading.najia;

  const bundle = customBundle || retrieveKnowledge({ question, reading, lang: lang === 'en' ? 'en' : 'zh' });
  const facts = bundle.facts;
  const yongShenName = bundle.yongShen.primary.join('、') || '用神';

  if (lang === 'en') {
    const topHits = bundle.hits.slice(0, 5);
    const primaryRef = topHits[0] ? `[${topHits[0].ref}]` : '[KB-01]';
    let verdict = 'Attainable';
    if (facts.conditions.has('month-break') || facts.conditions.has('hui-tou-ke') || facts.conditions.has('hua-jue')) {
      verdict = 'Unattainable';
    } else if (facts.conditions.has('xun-kong') || facts.conditions.has('hua-mu') || facts.conditions.has('transform-retreat') || facts.conditions.has('liu-chong-gua')) {
      verdict = 'Attainable with obstacles';
    }

    const evidenceList = topHits.map(h => `- Condition: ${h.reason} -> Judgment: "${h.entry.text.slice(0, 80)}..." ([${h.ref}])`).join('\n');

    return `## 1. Verdict
**${verdict}**. Regarding inquiry "${question}", the primary focus falls on ${yongShenName}. (${primaryRef})

## 2. Evidence
${evidenceList}

## 3. Timing
${topHits[0]?.entry.timing || 'Decided by Day Void clearance (Xun Kong) or Clashing day as documented in canons.'} (${primaryRef})

## 4. Risk Factors
If hostile branches clash or conquer the primary focus line, the affirmative verdict risks reversal.

## 5. If... Then...
- If future solar/lunar dates generate support for ${yongShenName}, then the enterprise prospers;
- If adverse clashing emerges, then restraint preserves vitality.`;
  }

  // 中文模式：严格遵循输出契约与引用规范
  const topHits = bundle.hits.slice(0, 6);
  const ruleHits = topHits.filter(h => h.entry.kind === 'rule');
  const primaryHit = ruleHits[0] || topHits[0];
  const primaryRef = primaryHit ? `[${primaryHit.ref}]` : '[KB-01]';

  // 严格判定结论
  let verdict: '成' | '不成' | '成而有阻' = '成';
  let verdictReason = '用神得日月生扶，气数纯旺';

  if (facts.conditions.has('month-break') || facts.conditions.has('hui-tou-ke') || facts.conditions.has('hua-jue')) {
    verdict = '不成';
    verdictReason = facts.conditions.has('month-break') ? '用神休囚而临月破，根基已伤' : '动化回头克，外助反成内祸';
  } else if (facts.conditions.has('xun-kong') || facts.conditions.has('hua-mu') || facts.conditions.has('transform-retreat') || facts.conditions.has('liu-chong-gua')) {
    verdict = '成而有阻';
    verdictReason = facts.conditions.has('xun-kong') ? '用神虽旺而入旬空，出空方能成事' : '卦逢六冲或动化退神，先难而后易';
  } else if (facts.conditions.has('hui-tou-sheng') || facts.conditions.has('transform-advance') || facts.conditions.has('dark-move') || facts.conditions.has('liu-he-gua')) {
    verdict = '成';
    verdictReason = facts.conditions.has('hui-tou-sheng') ? '动爻化回头生，自内发秀' : '爻临动旺化进神，势如破竹';
  }

  // 依据清单（至少三条，挂引用）
  const evidenceLines: string[] = [];
  for (const h of topHits) {
    if (evidenceLines.length >= 4) break;
    const bookTitle = h.entry.source.book || '增删卜易';
    const chap = h.entry.source.chapter ? `·${h.entry.source.chapter}` : '';
    const cleanText = h.entry.text.length > 70 ? h.entry.text.slice(0, 70) + '…' : h.entry.text;
    evidenceLines.push(`- 盘面条达：${h.reason} → 【${bookTitle}${chap}】：“${cleanText}”（[${h.ref}]）`);
  }
  if (evidenceLines.length < 3 && topHits.length > 0) {
    for (const h of topHits) {
      if (!evidenceLines.some(l => l.includes(`[${h.ref}]`))) {
        evidenceLines.push(`- 盘面机括：${h.reason} → 断语：“${h.entry.text.slice(0, 60)}”（[${h.ref}]）`);
      }
      if (evidenceLines.length >= 3) break;
    }
  }

  // 应期推法
  let timingText = '';
  const timingRule = topHits.find(h => h.entry.timing);
  if (timingRule && timingRule.entry.timing) {
    timingText = `以用神生旺墓绝与冲合之律定之：${timingRule.entry.timing}。（[${timingRule.ref}]）`;
  } else if (facts.conditions.has('xun-kong') && n) {
    timingText = `用神落旬空（${n.timeInfo.xunKong}），以出空逢值、逢冲之日断，过旬即见分晓。（${primaryRef}）`;
  } else if (facts.conditions.has('month-break')) {
    timingText = `用神逢月破，出月逢值逢合之月日方得实破应验。（${primaryRef}）`;
  } else {
    timingText = `动而逢合以冲开之日断，静爻逢值逢生以生旺之月日为期。（${primaryRef}）`;
  }

  // 风险信号
  let riskText = '';
  if (facts.conditions.has('hui-tou-ke')) {
    riskText = '若变爻克绝之支在日辰再次加临发动，则凶势不可解。';
  } else if (facts.conditions.has('month-break')) {
    riskText = '若出月后仍逢日辰重克，则彻底化为真破无救。';
  } else {
    riskText = '若占后日辰遇相刑相冲之煞克制用神，则事生翻覆。';
  }

  // 象意与天道消息快照
  const imagery = buildImagerySnapshot(reading, bundle.yongShen.primary);

  return `## 一、结论
**${verdict}**。占问「${question}」，以${bundle.yongShen.reason}。今盘面用神【${yongShenName}】${verdictReason}。（${primaryRef}）

## 二、依据
${evidenceLines.join('\n')}

## 三、应期
${timingText}

## 四、风险信号
${riskText}

## 五、若…则…
- 若出空或逢合之日生扶用神，则事成定局；
- 若遇忌神生旺克制用神，则中途多生枝节阻遏。

---

${imagery}`;
}

/**
 * 基于 kb-v2 确定性事实与裁决证据包的本地五段式兜底报告
 */
export function generateLocalLiuYaoV2Report(
  req: LiuYaoAiRequest,
  bundle: AdjudicationBundle
): string {
  const { question, lang } = req;
  const { facts, matchedOverrides, matchedRules, allEvidence, ontologySlice } = bundle;
  const primaryRef = allEvidence[0] ? `[${allEvidence[0].ref}]` : '';
  const yong = facts.yongShenAssessment;
  const isEn = lang === 'en';

  if (isEn) {
    let verdict = 'Favorable';
    if (yong.rating === 'critical_weak') verdict = 'Unfavorable';
    else if (yong.rating === 'weak') verdict = 'Favorable with Obstacles';
    else if (facts.patterns.includes('he-to-chong')) verdict = 'Smooth Start, Late Shift';
    else if (facts.patterns.includes('chong-to-he') || facts.patterns.includes('tan-sheng-wang-ke')) {
      verdict = 'Hard First, Smooth Later';
    }

    const bullets = allEvidence.slice(0, 4).map(
      (ev) => `- ${ev.title} -> ${ev.modernGuidance} ([${ev.ref}])`
    );

    return `## 1. Verdict
**${verdict}**. For "${question}" (${facts.route.topicLabelZh}), ${yong.summaryZh} ${primaryRef}

## 2. Chart Evidence & Progression
${bullets.join('\n')}

## 3. Key Timing Window
${allEvidence.find((e) => e.timingRule)?.timingRule ?? 'Monitor the day/month when the primary indicator fills void or meets support.'} ${primaryRef}

## 4. Risk Signals
Watch for adverse clashes or conquering branches targeting ${yong.primaryRelative}.

## 5. Actionable Strategy (If… then…)
- If key conditions align with ${yong.primaryRelative} support, then advance decisively;
- If blocking patterns intensify, then adjust approach before committing resources.`;
  }

  let verdict: '成' | '不成' | '成而有阻' | '先难后易' | '先合后离' = '成';
  if (facts.patterns.includes('he-to-chong')) {
    verdict = '先合后离';
  } else if (
    facts.patterns.includes('tan-sheng-wang-ke') ||
    facts.patterns.includes('ke-chu-feng-sheng') ||
    facts.patterns.includes('chong-to-he')
  ) {
    verdict = '先难后易';
  } else if (yong.rating === 'critical_weak') {
    verdict = '不成';
  } else if (yong.rating === 'weak' || facts.patterns.includes('xun-kong')) {
    verdict = '成而有阻';
  }

  const evidenceBullets: string[] = [];
  for (const ov of matchedOverrides.slice(0, 2)) {
    evidenceBullets.push(`- 触发最高优特例「${ov.title}」 → ${ov.modernGuidance}（[${ov.ref}]）`);
  }
  for (const r of matchedRules.slice(0, 4 - evidenceBullets.length)) {
    evidenceBullets.push(`- ${r.title} → ${r.modernGuidance}（[${r.ref}]）`);
  }
  if (evidenceBullets.length === 0) {
    evidenceBullets.push(`- 主用神${yong.primaryRelative}综合评级 ${yong.rating} → ${yong.summaryZh}`);
  }

  const timingRule =
    allEvidence.find((e) => e.timingRule)?.timingRule ??
    '以用神临值、出空填实或冲开墓库之月日为关键节点。';

  const riskLine =
    facts.patternNotes[0] ??
    `重点关注${yong.primaryRelative}是否遭遇月破、日克或忌神发动冲克；世应关系当前为「${facts.shiYingRelation}」。`;

  return `## 一、核心结论
**${verdict}**。针对「${question}」（${facts.route.topicLabelZh}），${yong.summaryZh}${primaryRef}

## 二、盘面依据与演进
${evidenceBullets.join('\n')}

## 三、关键时间窗口（应期）
${timingRule}${primaryRef}

## 四、风险预警与翻盘信号
${riskLine}${primaryRef}

## 五、行动建议（若…则…）
- 若在关键时间窗口内主用神得生扶或阻碍解除，则按计划推进落地；
- 若出现忌神当令或关键条件受阻信号，则先控风险、补齐短板后再行决策。

---

${ontologySlice}`;
}

/**
 * 流式输出适配器
 */
export async function* streamLiuYaoReading(
  req: LiuYaoAiRequest,
  options?: LiuYaoStreamOptions
): AsyncGenerator<string, void, unknown> {
  const activeSkill = getActiveLiuYaoSkill();
  const lang = req.lang === 'en' ? 'en' : 'zh';
  const v2Bundle = analyzeLiuYaoV2(req.question, req.reading);
  options?.onV2Bundle?.(v2Bundle);

  const systemInstruction = buildLiuYaoV2System({
    lang,
    skillInstruction: activeSkill.systemInstruction,
    hexSnapshot: buildHexSnapshot(req.reading, lang),
    bundle: v2Bundle,
  });
  const userPrompt = buildLiuYaoUserPrompt(req, lang);

  try {
    yield* streamLLM({
      systemInstruction,
      messages: [{ role: 'user', content: userPrompt }],
      maxContextChars: 24000,
    });
    return;
  } catch (err) {
    console.warn('大模型调用受限，切换内置 v2 引擎:', err);
  }

  // 本地 v2 专家引擎流式输出
  const fullText = generateLocalLiuYaoV2Report(req, v2Bundle);
  const parts = fullText.split(/(?<=\n|。|！|？|：|；|\*\*)/);
  for (const p of parts) {
    yield p;
    await new Promise(r => setTimeout(r, 25));
  }
}

/**
 * 八字命理 v2 流式输出适配器
 */
const BAZI_SELECTION_MAX_CHARS = 2000;

/**
 * 八字命理流式输出适配器（模型仅筛选已核验盘面证据 ID，全文由服务端确定性渲染）
 */
async function* streamVerifiedBaziOverview(data: BaZiCalculationResult, req: BaziAiRequest): AsyncGenerator<string, void, unknown> {
  const focus = normalizeBaziFocus(req.focusArea);
  const lang = normalizeBaziLang(req.lang);
  const evidenceBundle = buildBaziEvidenceBundle(data);
  const { systemInstruction, userPrompt } = buildBaziSelectionMessages(evidenceBundle, focus, lang);

  let rawSelection = '';
  let overLimit = false;
  let selectionValid = false;
  let selectedRefs: string[] = [];

  try {
    for await (const chunk of streamLLM({
      systemInstruction,
      messages: [{ role: 'user', content: userPrompt }],
      temperature: 0.1,
      maxContextChars: 12000,
    })) {
      if (rawSelection.length + chunk.length > BAZI_SELECTION_MAX_CHARS) {
        overLimit = true;
        break;
      }
      rawSelection += chunk;
    }

    if (overLimit) {
      discardReadingModelCompletion();
    } else {
      const validation = validateBaziEvidenceSelection(rawSelection, evidenceBundle.idSet);
      if (validation.ok) {
        selectionValid = true;
        selectedRefs = validation.refs;
      } else {
        discardReadingModelCompletion();
      }
    }
  } catch (err) {
    discardReadingModelCompletion();
    console.warn('八字证据筛选模型调用受限，切换本地确定性循证降级报告:', err);
  }

  const baseReport = selectionValid
    ? renderBaziEvidenceReport(data, {
        lang,
        focusArea: focus,
        selectedRefs,
        mode: 'ai-selected',
        bundle: evidenceBundle,
      })
    : renderLocalBaziFallback(data, {
        lang,
        focusArea: focus,
      });

  const canonBundle = retrieveBaziKnowledge(data, focus);
  const topRefs = canonBundle.hits.slice(0, 3);
  const sourcesSection =
    topRefs.length > 0
      ? lang === 'en'
        ? `\n\n---\n\n### 5. Canonical Reference Sources\n${topRefs
            .map(
              (h) =>
                `- **[${h.ref}] ${h.entry.source.book} · ${h.entry.source.chapter}**`
            )
            .join('\n')}`
        : `\n\n---\n\n### 五、经典文献参考来源\n${topRefs
            .map(
              (h) =>
                `- **[${h.ref}]《${h.entry.source.book}·${h.entry.source.chapter}》**：${h.entry.text}`
            )
            .join('\n')}`
      : '';

  const past = analyzeBaziPastEvents(data);
  const timelineHeadingNum = topRefs.length > 0 ? (lang === 'en' ? '6' : '六') : lang === 'en' ? '5' : '五';
  const timelineItems =
    past.keyPastEvents.length > 0
      ? past.keyPastEvents
          .map((e) =>
            lang === 'en'
              ? `- **${e.year} (Age ${e.age}, ${e.liuNianGanZhi} / ${e.daYunGanZhi})** — Triggers: ${e.triggers.join(', ')} *(candidate for review)*`
              : `- **${e.year} 年（${e.age} 岁 · ${e.liuNianGanZhi}年 / ${e.daYunGanZhi}运）** — 盘面触发：${e.triggers.join('、')} *（待核验候选）*`
          )
          .join('\n')
      : lang === 'en'
        ? '- No major branch-clash trigger years flagged in the computed DaYun/annual sequence.'
        : '- 已行大运流年序列中未检出显著地支冲克触发节点。';

  const timelineSection =
    lang === 'en'
      ? `\n\n---\n\n### ${timelineHeadingNum}. Chart-Trigger Timeline (Candidates for Review)\nThe following past annual trigger nodes are derived from chart/DaYun branch interactions and listed strictly as **candidates for your review** (not confirmed or speculative events):\n${timelineItems}`
      : `\n\n---\n\n### ${timelineHeadingNum}、盘面岁运触发时间线（待核验候选节点）\n以下过往流年由原局与大运干支冲合规则计算得出，仅作**待您对照核验的候选节点**（非既定或臆测事件）：\n${timelineItems}`;

  const fullReport = `${baseReport}${sourcesSection}${timelineSection}`;
  if (fullReport) {
    yield fullReport;
  }
}

export async function* streamBaziReading(
  data: BaZiCalculationResult,
  req: BaziAiRequest,
  options?: BaziStreamOptions
): AsyncGenerator<string, void, unknown> {
  const v2Lang = req.lang === 'en' ? 'en' : 'zh';
  const isEn = v2Lang === 'en';
  const scopedQuestion = typeof req.question === 'string' ? req.question.trim() : '';
  const parsedPast = parseOptionalBaziPastExperiences(req.pastExperiences, isEn);
  if (!parsedPast.ok) {
    throw new Error(parsedPast.error);
  }
  const pastExperiences = parsedPast.value;
  if (!scopedQuestion && !pastExperiences) {
    yield* streamVerifiedBaziOverview(data, req);
    return;
  }

  if (scopedQuestion && isBaziQuestionBlockedBeforeModel(scopedQuestion)) {
    options?.onScopeBlocked?.();
    yield getBaziPrimaryScopeMessage(isEn);
    return;
  }

  const bundle = analyzeBaziV2(data, { focusArea: req.focusArea, lang: v2Lang });
  options?.onV2Bundle?.(bundle);

  const normalizedReq: BaziAiRequest = {
    ...req,
    question: scopedQuestion || undefined,
    pastExperiences,
  };
  const userPrompt = buildBaziPrompt(data, normalizedReq);

  if (scopedQuestion) {
    const systemInstruction = [
      isEn ? BAZI_V2_REFERENCE_RULES_EN : BAZI_V2_REFERENCE_RULES_ZH,
      getBaziPrimaryScopedContract(isEn),
      ...(pastExperiences ? [getBaziPastExperiencesGuidance(isEn)] : []),
      bundle.adjudicationPromptBlock,
    ].join('\n\n');

    let streamedAccepted = false;
    let fallbackUsed = false;
    try {
      for await (const chunk of streamBaziScopedAnswer(
        streamLLM({
          systemInstruction,
          messages: [{ role: 'user', content: userPrompt }],
          maxContextChars: 24000,
        }),
        { allowedRefs: bundle.allowedRefs }
      )) {
        if (!chunk) continue;
        if (chunk.trim().length > 0) {
          streamedAccepted = true;
        }
        yield chunk;
      }
    } catch (err) {
      if (streamedAccepted) throw err;
      fallbackUsed = true;
      console.warn('大模型（DeepSeek/Gemini）调用受限，平滑切换至内置八字 v2 聚焦离线引擎:', err);
      const fullText = generateLocalBaziScopedReport(data, normalizedReq, bundle);
      const parts = fullText.split(/(?<=\n|。|！|？|：|；|\*\*)/);
      for (const p of parts) {
        yield p;
        await new Promise((r) => setTimeout(r, 20));
      }
    }

    if (!fallbackUsed && !streamedAccepted) {
      options?.onScopeBlocked?.();
      yield getBaziPrimaryScopeMessage(isEn);
    }
    return;
  }

  const systemInstruction = buildBaziV2System({
    lang: v2Lang,
    bundle,
    extraBlocks: pastExperiences ? [getBaziPastExperiencesGuidance(isEn)] : undefined,
  });

  try {
    yield* streamLLM({
      systemInstruction,
      messages: [{ role: 'user', content: userPrompt }],
      maxContextChars: 24000,
    });
    return;
  } catch (err) {
    console.warn('大模型（DeepSeek/Gemini）调用受限，平滑切换至内置八字 v2 命理引擎:', err);
  }

  // 本地专家引擎流式输出
  const fullText = generateLocalBaziReport(data, v2Lang, bundle, pastExperiences);
  const parts = fullText.split(/(?<=\n|。|！|？|：|；|\*\*)/);
  for (const p of parts) {
    yield p;
    await new Promise(r => setTimeout(r, 20));
  }
}

/**
 * 构造测字心易全息推演 Prompt（《测字秘牒》清·程省）
 */
export function buildCeziPrompt(req: CeziAiRequest): { systemInstruction: string; userPrompt: string } {
  const snapshot = buildCeziInsightSnapshot(req.char, req.question);
  const systemInstruction = req.lang === 'en'
    ? 'You are an imperial Chinese character divination master grounded in Qing Dynasty maestro Cheng Sheng\'s "Ce Zi Mi Die" (测字秘牒). Analyze character strokes, radicals, anatomy, and homophones without vague modern clichés.'
    : `你是一位精通清代相字宗师程省《测字秘牒》的正统测字心易大师（YiTatro 象数推演架构）。
你的职责是依据求测者所写所指之「单字」，深究其装头、接脚、穿心、包笼、偏旁五行、字画骨骼（头心身足）与程省经典占验，做出直断事体成败吉凶与应期的确切断语。不得使用「顺其自然」「保持平和」等禁用空话。`;

  const userPrompt = req.lang === 'en'
    ? `Querent asks about: "${req.question}" with character "${req.char}".\n\n${snapshot}\n\nPlease provide a clear structural dissection, astrological/elemental mapping, historical case resonance, and definite timing.`
    : `求测事项：「${req.question}」\n所占之字：「${req.char}」\n\n${snapshot}\n\n请按《测字秘牒》之法，详陈字形骨骼结构分析、五行六神体用、吉凶断语与精准应期。`;

  return { systemInstruction, userPrompt };
}

/**
 * 测字断相心易流式输出适配器
 */
export async function* streamCeziReading(req: CeziAiRequest): AsyncGenerator<string, void, unknown> {
  const { systemInstruction, userPrompt } = buildCeziPrompt(req);

  try {
    yield* streamLLM({
      systemInstruction,
      messages: [{ role: 'user', content: userPrompt }]
    });
    return;
  } catch (err) {
    console.warn('大模型调用受限，切换内置测字析字引擎:', err);
  }

  const snapshot = buildCeziInsightSnapshot(req.char, req.question);
  const fallback = `## 一、字理本源
所书「${req.char}」字，按《测字秘牒》相字之法，字具象形与骨骼之体。

## 二、程省断法渊薮
${snapshot}

## 三、吉凶与应期指归
凡问「${req.question}」，字意与生克相合，事机当顺遂而成，切忌犹豫不决；应期以所带五行与冲合之日月定局。`;

  const parts = fallback.split(/(?<=\n|。|！|？|：|；|\*\*)/);
  for (const p of parts) {
    yield p;
    await new Promise(r => setTimeout(r, 20));
  }
}

export type EastChartKind = 'meihua' | 'qimen' | 'liuren' | 'ziwei';

export interface EastChartAiRequest {
  kind: EastChartKind;
  question?: string;
  chartSummary: string;
  localFallback?: string;
  lang?: string;
  points_ref?: string;
}

const EAST_KIND_SYSTEM_PROMPTS: Record<EastChartKind, { zh: string; en: string }> = {
  meihua: {
    zh: '你是一位精通邵雍《梅花易数》的易学宗师（YiTatro 全息推演架构）。严格依据传入的本卦、互卦、变卦、错综卦与体用五行生克断事，给出清晰、务实、有针对性的吉凶判断、应期与行动策略。',
    en: 'You are a master of Shao Yong\'s Plum Blossom Yi (Meihua Yishu). Ground your analysis strictly in the provided Primary, Nuclear, Transformed, Opposite, and Reverse hexagrams and Body-Application Five Elements dynamics.',
  },
  qimen: {
    zh: '你是一位精通奇门遁甲（时家转盘/飞盘拆补法）的实战宗师（YiTatro 全息推演架构）。严格依据传入的局数、节气、值符、值使、九宫星门神干格局、空亡与马星进行吉凶分析、方位抉择与行动建议。',
    en: 'You are a master of Qimen Dunjia. Analyze strictly from the provided Dun bureau, solar term, Zhifu, Zhishi, nine-palace stars/gates/deities/stems, void, and horse star.',
  },
  liuren: {
    zh: '你是一位精通大六壬（《大六壬指南》《毕法赋》）的实战宗师（YiTatro 全息推演架构）。严格依据传入的月将、昼夜贵人、天地盘、四课、九宗门三传、十二天将与旬空进行深度断课，直指事态起因、过程转折与最终结果。',
    en: 'You are a master of Da Liu Ren. Analyze strictly from the provided Monthly General, GuiRen, Four Lessons, Nine ZongMen Three Transmissions, Twelve Generals, and Void.',
  },
  ziwei: {
    zh: '你是一位精通紫微斗数（三合派与四化飞星）的资深命理宗师（YiTatro 全息推演架构）。严格依据传入的命宫、身宫、五行局、命主身主、十二宫星曜庙旺与生年/运限四化进行命格、事业、财运、感情与大限剖析。',
    en: 'You are a master of Zi Wei Dou Shu. Analyze strictly from the provided Life/Body palaces, Five Elements Bureau, star brightness, and Four Transformations.',
  },
};

const EAST_KNOWLEDGE_RETRIEVERS: Record<
  EastChartKind,
  (chartSummary: string, question?: string) => EastCanonBundle
> = {
  meihua: retrieveMeihuaKnowledge,
  qimen: retrieveQimenKnowledge,
  liuren: retrieveLiurenKnowledge,
  ziwei: retrieveZiweiKnowledge,
};

export async function* streamEastChartReading(req: EastChartAiRequest): AsyncGenerator<string, void, unknown> {
  const isEn = req.lang === 'en';
  const baseSys = EAST_KIND_SYSTEM_PROMPTS[req.kind]?.[isEn ? 'en' : 'zh'] ?? EAST_KIND_SYSTEM_PROMPTS.meihua.zh;
  const bundle = EAST_KNOWLEDGE_RETRIEVERS[req.kind](req.chartSummary, req.question);
  const sys = isEn
    ? `${baseSys}\n\n${EAST_REFERENCE_RULES_EN}\n\n${EAST_OUTPUT_CONTRACT_EN}\n\n${bundle.block}`
    : `${baseSys}\n\n${EAST_REFERENCE_RULES_ZH}\n\n${EAST_OUTPUT_CONTRACT_ZH}\n\n${bundle.block}`;

  const userPrompt = isEn
    ? `${req.question ? `Inquiry: "${req.question}"\n\n` : ''}Chart Data:\n${req.chartSummary}\n\nStrictly follow the Output Contract and Reference Rules above.`
    : `${req.question ? `求问事项：「${req.question}」\n\n` : ''}排盘数据：\n${req.chartSummary}\n\n请严格遵循上述【输出契约】与【引用铁律】，依据【知识库】与盘面数据逐条推演。`;

  try {
    yield* streamLLM({
      systemInstruction: sys,
      messages: [{ role: 'user', content: userPrompt }],
      maxContextChars: 24000,
    });
    return;
  } catch (err) {
    console.warn(`大模型调用受限，切换内置 ${req.kind} 本地解读:`, err);
  }

  const canonEvidence = bundle.hits
    .slice(0, 4)
    .map(
      (h) =>
        `- **〔${h.entry.source.book}·${h.entry.source.chapter}〕**：${h.entry.text}（[${h.ref}]）`
    )
    .join('\n');

  const fallbackText = isEn
    ? `## 1. Core Verdict\n${req.localFallback || 'Chart generated cleanly; evaluate key structure and timing below.'}\n\n## 2. Canonical Evidence\n${bundle.hits
        .slice(0, 4)
        .map((h) => `- ${h.entry.source.book} (${h.entry.source.chapter}): ${h.entry.text} ([${h.ref}])`)
        .join('\n')}`
    : `## 一、核心定局\n${req.localFallback || '当前已基于本地排盘引擎完成定局推演。'}\n\n## 二、典籍依据\n${canonEvidence}\n\n## 三、盘面快照\n${req.chartSummary}`;
  const parts = fallbackText.split(/(?<=\n|。|！|？|：|；|\*\*)/);
  for (const p of parts) {
    yield p;
    await new Promise((r) => setTimeout(r, 20));
  }
}

