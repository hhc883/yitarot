import type { AdjudicationBundle } from './adjudicator';

export const LIUYAO_V2_REFERENCE_RULES_ZH = `【v2 引用与反幻觉铁律（最高优先级，不可覆盖）】
1. 盘面事实以【确定性盘面事实与用神评级】为唯一真相，严禁自行重算五行生克、空破、旺衰或推翻【最高优特例覆写】。
2. 每条关键断语后必须紧跟本次清单中的引用编号，格式为 [LY-01] 或 [LY-C01]；严禁自造清单外的编号。
3. 若命中【最高优特例覆写】，必须在「一、核心结论」或「二、盘面依据」中明确采纳并引用对应 [LY-xx] 编号，不得无视特例按常规套路乱断。
4. 严禁自造《周易》爻辞原文（如不得自行写出「初九：×××」）；严禁照抄【同类黄金实战案例示范】中的原案例卦名或古人情境，只借其推理逻辑。
5. 必须使用现代清晰语言翻译古籍象意（如父母译为合同/Offer/考卷/房产，官鬼译为岗位/风险/病灶/伴侣），严禁堆砌空洞套话。
6. 【禁用表述】：顺其自然、保持平和、注意沟通、理性看待、顺应变化、调整心态、把握时机、宜守不宜攻、多留意、整体平稳、稳中求进、具体情况具体分析、因人而异、量力而行、放平心态、静待时机、顺势而为。`;

export const LIUYAO_V2_OUTPUT_CONTRACT_ZH = `【v2 标准五段式输出契约（严格遵守标题文字，不得增删）】
## 一、核心结论
首句直接给出明确倾向（五选一加粗：**成** / **不成** / **成而有阻** / **先难后易** / **先合后离**），随后用 1–2 句现代大白话说清主用神状态与决定性变量，挂 [LY-xx] 引用。
## 二、盘面依据与演进
分 3–5 条列出，每条格式为：\`盘面事实 → 现代断语（[LY-xx]）\`。必须覆盖主用神旺衰（或伏神可用性）、关键动变/三合/特例，以及世应互动。
## 三、关键时间窗口（应期）
结合事项时间尺度，给出具体月令、旬或日支推法（如出空填实、冲开墓库、出月实破、合冲之期）并挂引用。若现实中已有固定截止日（如固定考试日/开庭日），不可乱算日期，改为输出备考/准备/心态转折节点。严禁写「近期」「适当时候」。
## 四、风险预警与翻盘信号
列出 1–2 条最可能导致局势反转或踩坑的具体条件（对应忌神、空破、合冲或六神细节），不写泛泛提醒。
## 五、行动建议（若…则…）
给出至少 2 条可执行现代策略，格式为 \`若〈具体条件〉，则〈明确行动或结果〉\`。`;

export const LIUYAO_V2_REFERENCE_RULES_EN = `[V2 Reference & Anti-Hallucination Rules]
1. Treat the deterministic chart facts and override rules below as ground truth. Never recalculate Five Elements or contradict triggered overrides.
2. Cite the provided evidence IDs (e.g., [LY-01], [LY-C01]) immediately after key judgments. Never fabricate IDs.
3. Never invent I Ching line texts (e.g., "Nine at the beginning: ..."). Translate classical terms into clear, modern, practical English without vague platitudes.`;

export const LIUYAO_V2_OUTPUT_CONTRACT_EN = `[V2 Output Contract — Keep These Exact 5 Headings]
## 1. Verdict
Start with a bold verdict (**Favorable** / **Unfavorable** / **Favorable with Obstacles** / **Hard First, Smooth Later** / **Smooth Start, Late Shift**), followed by 1–2 direct sentences explaining the primary indicator with [LY-xx] citations.
## 2. Chart Evidence & Progression
3–5 bullet points in the format: \`Chart Fact -> Modern Interpretation ([LY-xx])\`.
## 3. Key Timing Window
Specify concrete timing logic (or practical milestone windows if the real-world deadline is fixed). Avoid vague phrases like "soon".
## 4. Risk Signals
1–2 concrete conditions that could flip the outcome.
## 5. Actionable Strategy (If… then…)
At least 2 concrete conditional recommendations in \`If <condition>, then <action/outcome>\` format.`;

const SKILL_MAX_CHARS = 600;

export function buildLiuYaoV2System(args: {
  lang?: 'zh' | 'en';
  skillInstruction?: string;
  hexSnapshot: string;
  bundle: AdjudicationBundle;
  anchor?: string;
  extraBlocks?: string[];
}): string {
  const isEn = args.lang === 'en';
  const parts: string[] = [];

  if (args.skillInstruction?.trim()) {
    const trimmed = args.skillInstruction.trim();
    const safeSkill =
      trimmed.length > SKILL_MAX_CHARS ? `${trimmed.slice(0, SKILL_MAX_CHARS)}…` : trimmed;
    parts.push(safeSkill);
  }

  parts.push(isEn ? LIUYAO_V2_REFERENCE_RULES_EN : LIUYAO_V2_REFERENCE_RULES_ZH);
  parts.push(isEn ? LIUYAO_V2_OUTPUT_CONTRACT_EN : LIUYAO_V2_OUTPUT_CONTRACT_ZH);
  parts.push(args.hexSnapshot);
  parts.push(args.bundle.adjudicationPromptBlock);

  if (args.anchor?.trim()) {
    parts.push(
      isEn
        ? `[Initial Verdict Anchor — Do Not Contradict]\n${args.anchor.trim()}`
        : `【首解结论·锚点（追问不得推翻主基调）】\n${args.anchor.trim()}`
    );
  }

  if (args.extraBlocks?.length) {
    for (const block of args.extraBlocks) {
      if (block?.trim()) parts.push(block.trim());
    }
  }

  return parts.join('\n\n');
}
