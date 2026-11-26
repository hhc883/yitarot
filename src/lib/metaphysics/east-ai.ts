import { BaZiCalculationResult } from './bazi';
import { IChingReading } from './iching';
import { getActiveLiuYaoSkill } from './skills/registry';
import { streamLLM } from '@/lib/llm/adapter';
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
import { retrieveKnowledge } from '@/lib/kb/retriever';
import { buildKnowledgeBlock, buildHexSnapshot, buildLiuYaoSystem } from '@/lib/kb/context-builder';
import { buildImagerySnapshot } from '@/lib/kb/concepts';
import { buildCeziInsightSnapshot } from '@/lib/kb/cezi';
import { analyzeBaziPastEvents, retrieveBaziKnowledge } from '@/lib/kb/bazi/rules';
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
}

export interface BaziAiRequest {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute?: number;
  gender: 'male' | 'female';
  name?: string;
  focusArea?: 'career' | 'wealth' | 'love' | 'health' | 'general';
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

/**
 * 构造八字深度推演的 System & User Prompt
 */
export function buildBaziPrompt(data: BaZiCalculationResult, req: BaziAiRequest): string {
  const past = analyzeBaziPastEvents(data);
  const daYunText =
    past.pastDaYunSummary.length > 0 ? past.pastDaYunSummary.join('\n') : '暂无大运序列';
  const pastEventsText =
    past.keyPastEvents.length > 0
      ? past.keyPastEvents
          .map(
            (e) =>
              `- ${e.year}年（${e.age}岁，${e.liuNianGanZhi}年 / ${e.daYunGanZhi}运，流年${e.tenGod}，触发：${e.triggers.join('、')}）：${e.eventHintZh}`
          )
          .join('\n')
      : '- 过往岁运整体平稳，无剧烈天克地冲年份，可结合大运十神交替节点断事。';

  if (req.lang === 'en') {
    const pastEn =
      past.keyPastEvents.length > 0
        ? past.keyPastEvents
            .map(
              (e) =>
                `- ${e.year} (Age ${e.age}, ${e.liuNianGanZhi} / ${e.daYunGanZhi} DaYun, ${e.triggers.join(', ')}): ${e.eventHintEn}`
            )
            .join('\n')
        : '- Smooth past annual transitions without severe pillar clashes.';
    return `You are a master of classical Zi Ping BaZi metaphysics and modern Jungian archetypal psychology (YiTatro Architecture).
Querent: ${req.name || 'Querent'}, Gender: ${req.gender}, Current Age: ~${past.currentAge}
Solar Birth: ${data.birthSolar.year}-${data.birthSolar.month}-${data.birthSolar.day} ${data.birthSolar.hour}:00, Lunar: ${data.lunarString}
【Four Pillars】:
- Year Pillar: ${data.pillars.year.gan}${data.pillars.year.zhi} (${data.pillars.year.shiShen || ''}, ${data.pillars.year.naYin})
- Month Pillar: ${data.pillars.month.gan}${data.pillars.month.zhi} (${data.pillars.month.shiShen || ''}, ${data.pillars.month.naYin})
- Day Pillar: ${data.pillars.day.gan}${data.pillars.day.zhi} (Day Master, ${data.pillars.day.naYin})
- Hour Pillar: ${data.pillars.hour.gan}${data.pillars.hour.zhi} (${data.pillars.hour.shiShen || ''}, ${data.pillars.hour.naYin})

【Day Master】: ${data.dayMaster.nameEn} (${data.dayMaster.archetypeEn})
【Five Elements Distribution】:
${data.fiveElements.map(e => `- ${e.element}: ${e.count} (${e.percentage}%) - ${e.status}`).join('\n')}
【Precomputed Past Key Years (for Retrodictive Verification)】:
${pastEn}

Please write an objective, profound 【AI BaZi Holographic Insight】 in English. Start with concrete past-event verification using the precomputed years above so the user can verify accuracy, with markdown headings:
# 🔍 Past-Event Verification (Retrodiction)
# 🌟 Day Master Essence & Archetype
# ⚖️ Five Elements Synergy & Balance
# 💼 Career & Wealth Trajectory
# ❤️ Romance & Relational Harmony
# 🧭 Timing & Action Strategy`;
  }

  return `你是一位兼具正统子平八字命理精髓与实证验盘功底的资深命理宗师（YiTatro 全息推演架构）。
求问者：${req.name || '求问者'}，性别：${req.gender === 'male' ? '男（乾造）' : '女（坤造）'}，当前虚岁：约 ${past.currentAge} 岁
公历出生：${data.birthSolar.year}年${data.birthSolar.month}月${data.birthSolar.day}日${data.birthSolar.hour}时，农历：${data.lunarString}
【四柱八字（含十神与纳音）】：
- 年柱：${data.pillars.year.gan}${data.pillars.year.zhi}（${data.pillars.year.shiShen || ''}，${data.pillars.year.naYin}）
- 月柱：${data.pillars.month.gan}${data.pillars.month.zhi}（${data.pillars.month.shiShen || ''}，${data.pillars.month.naYin}）
- 日柱：${data.pillars.day.gan}${data.pillars.day.zhi}（日主，${data.pillars.day.naYin}）
- 时柱：${data.pillars.hour.gan}${data.pillars.hour.zhi}（${data.pillars.hour.shiShen || ''}，${data.pillars.hour.naYin}）

【日主元神】：${data.dayMaster.nameZh}（${data.dayMaster.archetypeZh}）
【五行分布】：
${data.fiveElements.map(e => `- ${e.elementZh}：${e.count}个 (${e.percentage}%) - ${e.statusZh}`).join('\n')}

【已行大运轨迹】：
${daYunText}

【系统预计算 · 过往关键流年触发节点（前事验盘唯一事实依据）】：
${pastEventsText}

请为求问者撰写一份有血有肉、可核验过往经历的【AI 命理全息蓝图】，**必须严格按以下标题输出，并把「前事验盘」放在第一节**：
# 🔍 前事验盘（过往经历核验）
（严格依据上面【已行大运轨迹】与【过往关键流年触发节点】，逐条点出 3~5 个具体年份/年龄段发生过的典型事件倾向，例如学业升迁、离乡变动、换工作、情感分合、破财或压力高峰，并附上典籍引用编号，提示求问者对照核验是否吻合）
# 🌟 原局元神与性格底色
# ⚖️ 五行生克与能量调候
# 💼 事业发展与财富格局
# ❤️ 情感姻缘与相处之道
# 🧭 近期岁运走势与破局策略`;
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
 * 本地智能八字解读引擎（离线/免 Key 降级保障）
 */
export function generateLocalBaziReport(
  data: BaZiCalculationResult,
  lang: string = 'zh',
  bundle?: EastCanonBundle
): string {
  const dm = data.dayMaster;
  const dominantElement = data.fiveElements.reduce((prev, curr) => (curr.percentage > prev.percentage ? curr : prev));
  const lackingElement = data.fiveElements.reduce((prev, curr) => (curr.percentage < prev.percentage ? curr : prev));
  const kb = bundle ?? retrieveBaziKnowledge(data);
  const past = analyzeBaziPastEvents(data);
  const pastSectionZh =
    past.keyPastEvents.length > 0
      ? `### 🔍 前事验盘（过往经历核验）\n以下根据你的大运与原局冲合节点反推过往关键年份，**供你对照核验命盘准确度**：\n${past.keyPastEvents
          .map(
            (e) =>
              `- **${e.year} 年（${e.age} 岁 · ${e.liuNianGanZhi}年 / ${e.daYunGanZhi}运）**〔${e.triggers.join('、')}〕：${e.eventHintZh}。`
          )
          .join('\n')}\n\n---\n\n`
      : '';
  const pastSectionEn =
    past.keyPastEvents.length > 0
      ? `### 🔍 Past-Event Verification\nKey past turning-point years deduced from your DaYun and natal pillar clashes for accuracy verification:\n${past.keyPastEvents
          .map(
            (e) =>
              `- **${e.year} (Age ${e.age}, ${e.liuNianGanZhi} / ${e.daYunGanZhi})** [${e.triggers.join(', ')}]: ${e.eventHintEn}.`
          )
          .join('\n')}\n\n---\n\n`
      : '';
  const topRefs = kb.hits.slice(0, 3);
  const canonSectionZh =
    topRefs.length > 0
      ? `\n\n---\n\n### 📜 典籍依据与应期\n${topRefs
          .map(
            (h) =>
              `- **〔${h.entry.source.book}·${h.entry.source.chapter}〕**：${h.entry.text}（[${h.ref}]）`
          )
          .join('\n')}`
      : '';
  const canonSectionEn =
    topRefs.length > 0
      ? `\n\n---\n\n### 📜 Canonical Evidence\n${topRefs
          .map((h) => `- **${h.entry.source.book} (${h.entry.source.chapter})**: ${h.entry.text} ([${h.ref}])`)
          .join('\n')}`
      : '';

  if (lang === 'en') {
    return `${pastSectionEn}### 🌟 Day Master Essence & Archetype
Your Day Pillar Heavenly Stem is **【${dm.nameEn}】**, classically recognized as the archetype of “${dm.archetypeEn}”.
${dm.essenceEn}
You possess innate insight, strategic vision, and methodical perseverance.

---

### ⚖️ Five Elements Synergy & Balance
In your natal chart, **【${dominantElement.element}】** energy holds prime prominence (~${dominantElement.percentage}%), while **【${lackingElement.element}】** remains latent.
- **Dynamic Balance**: When five elements circulate freely, decisions flow with composure. Dominant energies require constructive release; latent energies benefit from mindful cultivation.
- **Harmony Recommendation**: Integrate habits, environments, and routines aligned with ${lackingElement.element}.

---

### 💼 Career Trajectory & Genius Zone
${dm.cosmicAdviceEn}
You excel in fields requiring strategic depth, intellectual moat, or autonomous mastery over core milestones. Avoid environments paralyzed by cosmetic bureaucracy.

---

### 🪙 Wealth Blueprint & Financial Timing
Wealth roots in sustainable production and disciplined constraints. For you, prosperity follows a **"compounding value curve"**—protect foundational assets and deepen your skill moats rather than pursuing high-frequency speculation.

---

### ❤️ Romance & Relational Harmony
In intimate partnerships, you value mental alignment and respected boundaries. Cultivating warmth and vulnerable authenticity provides enduring emotional security.

---

### 🧭 Action Strategy & Cosmic Balance
- 💡 **Harmonization**: ${data.elementRecommendationsEn}
- 🌿 **Mindset**: Align with natural rhythm; clarity emerges from inner stillness.${canonSectionEn}`;
  }

  return `${pastSectionZh}### 🌟 原局元神与性格底色
你的日柱天干为**【${dm.nameZh}】**，在古典命理中被称为“${dm.archetypeZh}”。
${dm.essenceZh}
你天生具有深厚的领悟力与稳健的步调，但在面对突如其来的变化时，有时容易陷入过度思虑。

---

### ⚖️ 五行生克与能量调候
原局中，你的五行以**【${dominantElement.elementZh}】**气场最为旺盛（占比约 ${dominantElement.percentage}%），而**【${lackingElement.elementZh}】**能量相对潜藏。
- **生克动态**：五行流通顺畅则诸事从容，旺者宜泄宜化，弱者需培需扶。
- **调候重点**：在日常生活与职业规划中，注重补充【${lackingElement.elementZh}】属性的思维方式与生活习惯。

---

### 💼 事业发展与天赋赛道
${dm.cosmicAdviceZh}
在职业发展上，你适合需要深度专研、战略谋划或独立把控核心环节的领域。尽量避免在流于形式、琐碎内耗的环境中空转，专注打磨你的不可替代性。

---

### 🪙 财富格局与进财指南
财星依附于食伤生发或官杀约束。对于你而言，财富属于**“长线复利型”**，宜守正出奇，重视资产的稳固与技能护城河，避免盲目追逐高杠杆短期投机。

---

### ❤️ 情感姻缘与相处之道
在亲密关系中，你注重精神层面的同频与彼此尊重的界限。学会适度放下防备与理智审视，用柔软的温度给予伴侣安全感，将收获相濡以沫的良缘。

---

### 🧭 后天补运与破局策略
- 💡 **调和建议**：${data.elementRecommendationsZh}
- 🌿 **心性修炼**：顺应自然节律，知止而有定，定而后能安。${canonSectionZh}`;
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
 * 流式输出适配器
 */
export async function* streamLiuYaoReading(
  req: LiuYaoAiRequest,
  options?: LiuYaoStreamOptions
): AsyncGenerator<string, void, unknown> {
  const activeSkill = getActiveLiuYaoSkill();
  const bundle = retrieveKnowledge({ question: req.question, reading: req.reading, lang: req.lang === 'en' ? 'en' : 'zh' });
  const { block } = buildKnowledgeBlock(bundle);
  options?.onKnowledge?.(bundle);

  const systemInstruction = buildLiuYaoSystem({
    lang: req.lang === 'en' ? 'en' : 'zh',
    skillInstruction: activeSkill.systemInstruction,
    snapshot: buildHexSnapshot(req.reading, req.lang === 'en' ? 'en' : 'zh'),
    block,
    yongShenNote: `用神判定：${bundle.yongShen.reason}`,
    imageryNote: req.lang === 'en' ? undefined : buildImagerySnapshot(req.reading, bundle.yongShen.primary),
  });
  const userPrompt = buildLiuYaoUserPrompt(req, req.lang === 'en' ? 'en' : 'zh');

  try {
    yield* streamLLM({
      systemInstruction,
      messages: [{ role: 'user', content: userPrompt }],
      maxContextChars: 24000,
    });
    return;
  } catch (err) {
    console.warn('大模型调用受限，切换内置引擎:', err);
  }

  // 本地专家引擎流式输出
  const fullText = generateLocalLiuYaoReport(req, bundle);
  const parts = fullText.split(/(?<=\n|。|！|？|：|；|\*\*)/);
  for (const p of parts) {
    yield p;
    await new Promise(r => setTimeout(r, 25));
  }
}

const BAZI_SELECTION_MAX_CHARS = 2000;

/**
 * 八字命理流式输出适配器（模型仅筛选已核验盘面证据 ID，全文由服务端确定性渲染）
 */
export async function* streamBaziReading(data: BaZiCalculationResult, req: BaziAiRequest): AsyncGenerator<string, void, unknown> {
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

