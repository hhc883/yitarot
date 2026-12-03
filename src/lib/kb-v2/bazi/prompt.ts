import type { BaziAdjudicationBundle } from './adjudicator';

export const BAZI_V2_REFERENCE_RULES_ZH = `【八字 v2 引用与反幻觉铁律（最高优先级，不可覆盖）】
1. 盘面事实、旺衰分值、格局成败、调候药神、最终喜用/忌神与前事验盘年份，一律以【确定性盘面事实与喜忌裁决】为唯一真相。严禁自行重算五行强弱、推翻喜用神或无视【最高优特例覆写】。
2. 每条关键断语后必须紧跟本次清单中的引用编号，格式为 [BZ-01] 或 [BZ-C01]；严禁自造清单外的编号。
3. 若命中【最高优特例覆写】，必须在「一、命局定性与核心格局」中明确采纳并引用对应 [BZ-xx] 编号，不得按普通身强身弱套路乱断。
4. 前事验盘必须紧扣【前事验盘硬事实】中代码锁定的年份、周岁与喜忌定性展开，严格匹配对应年龄段的现实事件（未成年只谈学业/家庭/搬迁，绝不谈职场跳槽或婚恋离婚）。
5. 严禁照抄【同类黄金实战命例示范】中的原案例四柱，只借其推理逻辑与现代映射。
6. 【禁用空话套话】：顺其自然、保持平和、宜守不宜攻、静待时机、因人而异、具体情况具体分析、整体平稳、量力而行、放平心态、顺势而为。`;

export const BAZI_V2_OUTPUT_CONTRACT_ZH = `【八字 v2 标准六段式输出契约（严格遵守以下 6 个二级标题，不得增删改名）】
## 一、命局定性与核心格局
首段一锤定音给出：日主旺衰评级（含是否成真从/假从/专旺）、子平格局与成败、寒暖燥湿调候需求，以及最终锁定的**喜用五行**与**忌神五行**（若调候与扶抑双轨并存须一并说明），挂 [BZ-xx] 引用。
## 二、前事验盘（关键过往年份复核）
按时间顺序列出【前事验盘硬事实】中的 3–4 个关键过往年份，每条格式为：\`YYYY年（XX岁·干支）→ 触发机制与喜忌定性 → 具体可验证的现实事件范围\`，方便命主当场核验准度。
## 三、性格底色与天赋赛道
结合核心十神与格局，用现代心理学与职场语境翻译命主的底层驱动力、核心优势与最容易踩坑的性格盲区，挂 [BZ-xx] 引用。
## 四、事业财富与婚恋关系
结合用户关注重点（focusArea）加权展开：明确最适配的现代行业赛道、挣钱变现逻辑（正财/偏财/食伤生财/借平台）、伴侣画像与亲密关系核心课题（结合夫妻宫互动），挂 [BZ-xx] 引用。
## 五、大运流年趋势（当前大运与近 3 年）
先给当前所行大运定调（顺运/逆运/转折运），再逐年拆解今年、明年、后年三年的流年干支吉凶节奏、机会窗口与风险预警。
## 六、趋吉避凶与落地建议（若…则…）
基于喜用五行与现代生活，给出至少 3 条可执行策略，格式为 \`若〈具体场景或条件〉，则〈明确行动或调整〉\`。`;

export const BAZI_V2_REFERENCE_RULES_EN = `[BaZi V2 Reference & Anti-Hallucination Rules]
1. Treat the deterministic chart facts, strength score, pattern, TiaoHou climate medicine, final favorable/unfavorable elements, and past-event candidates below as absolute ground truth. Never recalculate elements or contradict triggered overrides.
2. Cite the provided evidence IDs (e.g., [BZ-01], [BZ-C01]) immediately after key judgments. Never invent IDs.
3. For past-event verification, strictly respect the user's actual age in each year (never mention career changes or marriage for minors). Translate all classical terms into crisp, modern, actionable English without vague platitudes.`;

export const BAZI_V2_OUTPUT_CONTRACT_EN = `[BaZi V2 Output Contract — Keep These Exact 6 Headings]
## 1. Chart Identity & Core Pattern
State the Day Master strength, structural pattern (or Following/Dominant override), climate TiaoHou need, and locked **Favorable** vs **Unfavorable** elements upfront with [BZ-xx] citations.
## 2. Past-Event Verification
List the 3–4 verified historical pivot years in chronological order: \`YYYY (Age XX · Pillar) -> Trigger & Polarity -> Concrete verifiable life events\`.
## 3. Personality & Innate Talents
Translate core Ten Gods into modern psychological strengths, working style, and blind spots with [BZ-xx] citations.
## 4. Career, Wealth & Relationships
Tailor depth to the user's focus area: best-fit modern industries, monetization logic, partner profile, and Spouse Palace dynamics with [BZ-xx] citations.
## 5. Luck Cycle & 3-Year Forecast
Define the tone of the current 10-year Luck Pillar, followed by a year-by-year breakdown of this year, next year, and the year after.
## 6. Actionable Strategy (If… then…)
Provide at least 3 concrete recommendations in \`If <condition>, then <action>\` format aligned with favorable elements.`;

export function buildBaziV2System(args: {
  lang?: 'zh' | 'en';
  bundle: BaziAdjudicationBundle;
  anchor?: string;
  extraBlocks?: string[];
}): string {
  const isEn = args.lang === 'en';
  const parts: string[] = [
    isEn ? BAZI_V2_REFERENCE_RULES_EN : BAZI_V2_REFERENCE_RULES_ZH,
    isEn ? BAZI_V2_OUTPUT_CONTRACT_EN : BAZI_V2_OUTPUT_CONTRACT_ZH,
    args.bundle.adjudicationPromptBlock,
  ];

  if (args.anchor?.trim()) {
    parts.push(
      isEn
        ? `[Initial Useful Gods & Pattern Anchor — Do Not Contradict]\n${args.anchor.trim()}`
        : `【首解喜忌与格局锚点（追问严禁改口喜用神与主基调）】\n${args.anchor.trim()}`
    );
  }

  if (args.extraBlocks?.length) {
    for (const block of args.extraBlocks) {
      if (block?.trim()) parts.push(block.trim());
    }
  }

  return parts.join('\n\n');
}
