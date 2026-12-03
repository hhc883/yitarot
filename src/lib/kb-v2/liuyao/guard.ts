import type { AdjudicationBundle } from './adjudicator';

export interface V2GuardIssue {
  type:
    | 'unknown_citation'
    | 'no_citation'
    | 'banned_phrase'
    | 'fabricated_line_text'
    | 'override_contradiction';
  severity: 'error' | 'warn';
  detail: string;
}

export interface V2GuardReport {
  ok: boolean; // 无 severity === 'error' 即为 true
  issues: V2GuardIssue[];
  metrics: {
    citationCount: number;
    uniqueCitations: number;
    bannedHits: number;
    overrideHitCount: number;
  };
}

const BANNED_PHRASES_ZH = [
  '顺其自然',
  '保持平和',
  '宜守不宜攻',
  '静待时机',
  '因人而异',
  '具体情况具体分析',
  '整体平稳',
  '量力而行',
  '放平心态',
  '一切随缘',
  '切勿急躁',
];

const BANNED_PHRASES_EN = [
  'go with the flow',
  'it depends on the situation',
  'stay positive and wait',
  'everything happens for a reason',
];

const CITATION_REGEX = /\[LY-(?:C)?\d{2}\]/g;
const FABRICATED_LINE_REGEX =
  /(初九|初六|九二|六二|九三|六三|九四|六四|九五|六五|上九|上六)[：:]\s*([^\n。]{2,36})/g;

/**
 * 六爻 v2 强一致性与反幻觉审计器
 */
export function auditLiuYaoV2Report(
  text: string,
  bundle: AdjudicationBundle,
  lang: 'zh' | 'en' = 'zh'
): V2GuardReport {
  const issues: V2GuardIssue[] = [];
  const allowedSet = new Set(bundle.allowedRefs);

  // 1. 提取并校验所有 [LY-xx] / [LY-Cxx] 引用编号
  const rawMatches = text.match(CITATION_REGEX) ?? [];
  const extractedRefs = rawMatches.map((m) => m.slice(1, -1));
  const uniqueRefSet = new Set(extractedRefs);

  for (const ref of uniqueRefSet) {
    if (!allowedSet.has(ref)) {
      issues.push({
        type: 'unknown_citation',
        severity: 'error',
        detail: `检测到越界引用编号 [${ref}]，不在允许列表 [${bundle.allowedRefs.join(', ')}] 中。`,
      });
    }
  }

  // 2. 无引用漏报检查
  if (lang === 'zh' && text.trim().length > 400 && bundle.allowedRefs.length > 0 && extractedRefs.length === 0) {
    issues.push({
      type: 'no_citation',
      severity: 'error',
      detail: '中文长报告未引用任何 [LY-xx] / [LY-Cxx] 证据编号。',
    });
  }

  // 3. 空话套话拦截
  const lowerText = text.toLowerCase();
  const bannedList = lang === 'zh' ? BANNED_PHRASES_ZH : BANNED_PHRASES_EN;
  let bannedHits = 0;
  for (const phrase of bannedList) {
    if (lowerText.includes(phrase.toLowerCase())) {
      bannedHits += 1;
      issues.push({
        type: 'banned_phrase',
        severity: 'error',
        detail: `检测到禁用空话套话：「${phrase}」。`,
      });
    }
  }

  // 4. 禁止自造爻辞
  const fabricatedMatches = Array.from(text.matchAll(FABRICATED_LINE_REGEX));
  for (const m of fabricatedMatches) {
    issues.push({
      type: 'fabricated_line_text',
      severity: 'error',
      detail: `疑似编造传统爻辞格式：「${m[0]}」。`,
    });
  }

  // 5. 特例覆写一致性检查
  let overrideHitCount = 0;
  if (bundle.matchedOverrides.length > 0) {
    for (const ov of bundle.matchedOverrides) {
      if (uniqueRefSet.has(ov.ref)) {
        overrideHitCount += 1;
      }
    }
    if (overrideHitCount === 0) {
      const expected = bundle.matchedOverrides.map((o) => `[${o.ref}]`).join('、');
      issues.push({
        type: 'override_contradiction',
        severity: 'warn',
        detail: `本局触发了最高优特例覆写 ${expected}，但报告正文未引用任何命中的特例编号。`,
      });
    }
  }

  const ok = !issues.some((i) => i.severity === 'error');

  return {
    ok,
    issues,
    metrics: {
      citationCount: extractedRefs.length,
      uniqueCitations: uniqueRefSet.size,
      bannedHits,
      overrideHitCount,
    },
  };
}
