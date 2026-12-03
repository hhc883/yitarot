import type { BaziAdjudicationBundle } from './adjudicator';

export interface BaziGuardIssue {
  type:
    | 'unknown_citation'
    | 'no_citation'
    | 'banned_phrase'
    | 'useful_god_contradiction'
    | 'override_contradiction'
    | 'missing_section';
  severity: 'error' | 'warn';
  detail: string;
}

export interface BaziGuardReport {
  ok: boolean; // 无 severity === 'error' 即为 true
  issues: BaziGuardIssue[];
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
  '顺势而为',
];

const ZH_SECTION_PATTERNS = [
  /^##\s*一、/m,
  /^##\s*二、/m,
  /^##\s*三、/m,
  /^##\s*四、/m,
  /^##\s*五、/m,
  /^##\s*六、/m,
];

const EN_SECTION_PATTERNS = [
  /^##\s*1\./m,
  /^##\s*2\./m,
  /^##\s*3\./m,
  /^##\s*4\./m,
  /^##\s*5\./m,
  /^##\s*6\./m,
];

/**
 * 八字 v2 强一致性审计器（纯代码正则 + 规则校验）
 */
export function auditBaziV2Report(
  text: string,
  bundle: BaziAdjudicationBundle,
  lang: 'zh' | 'en' = 'zh'
): BaziGuardReport {
  const issues: BaziGuardIssue[] = [];
  const allowedSet = new Set(bundle.allowedRefs);

  // 1. 引用编号提取与白名单校验
  const matches = text.match(/\[BZ-(?:C)?\d{2}\]/g) ?? [];
  const rawRefs = matches.map((m) => m.slice(1, -1));
  const uniqueRefs = Array.from(new Set(rawRefs));

  const unknownRefs = uniqueRefs.filter((r) => !allowedSet.has(r));
  if (unknownRefs.length > 0) {
    issues.push({
      type: 'unknown_citation',
      severity: 'error',
      detail: `存在未授权引用编号：${unknownRefs.join(', ')}`,
    });
  }

  // 2. 无引用漏报检查
  if (text.trim().length > 400 && bundle.allowedRefs.length > 0 && rawRefs.length === 0) {
    issues.push({
      type: 'no_citation',
      severity: 'error',
      detail: '报告正文超过 400 字但未引用任何知识库证据编号',
    });
  }

  // 3. 空话套话拦截
  let bannedHits = 0;
  for (const phrase of BANNED_PHRASES_ZH) {
    if (text.includes(phrase)) {
      bannedHits += 1;
      issues.push({
        type: 'banned_phrase',
        severity: 'error',
        detail: `命中禁用空话套话：「${phrase}」`,
      });
    }
  }

  // 4. 喜用神自相矛盾检测
  const mainFav = bundle.facts.usefulGods.favorableElements[0];
  const mainUnfav = bundle.facts.usefulGods.unfavorableElements[0];
  if (lang === 'zh' && mainFav && mainUnfav) {
    const favSet = new Set(bundle.facts.usefulGods.favorableElements);
    const unfavSet = new Set(bundle.facts.usefulGods.unfavorableElements);

    if (!favSet.has(mainUnfav)) {
      const unfavAsFavRe = new RegExp(`喜用(?:神)?[：:是为][^。\\n，；,;忌]{0,12}${mainUnfav}`);
      if (unfavAsFavRe.test(text)) {
        issues.push({
          type: 'useful_god_contradiction',
          severity: 'error',
          detail: `喜忌自相矛盾：主忌神「${mainUnfav}」被误判为喜用神`,
        });
      }
    }

    if (!unfavSet.has(mainFav)) {
      const favAsUnfavRe = new RegExp(`忌神[：:是为][^。\\n，；,;喜]{0,12}${mainFav}`);
      if (favAsUnfavRe.test(text)) {
        issues.push({
          type: 'useful_god_contradiction',
          severity: 'error',
          detail: `喜忌自相矛盾：主喜用「${mainFav}」被误判为忌神`,
        });
      }
    }
  }

  // 5. 最高优特例一致性检查
  const uniqueRefSet = new Set(uniqueRefs);
  const overrideRefs = bundle.matchedOverrides.map((o) => o.ref);
  const overrideHitCount = overrideRefs.filter((r) => uniqueRefSet.has(r)).length;
  if (overrideRefs.length > 0 && overrideHitCount === 0) {
    issues.push({
      type: 'override_contradiction',
      severity: 'warn',
      detail: `命中高优特例覆写 [${overrideRefs.join(', ')}]，但正文中未引用任何特例编号`,
    });
  }

  // 6. 六段式结构检查
  const sectionPatterns = lang === 'en' ? EN_SECTION_PATTERNS : ZH_SECTION_PATTERNS;
  const matchedSections = sectionPatterns.filter((re) => re.test(text)).length;
  if (matchedSections < 4) {
    issues.push({
      type: 'missing_section',
      severity: 'warn',
      detail: `六段式结构不完整（仅检测到 ${matchedSections}/6 个核心二级标题）`,
    });
  }

  const ok = !issues.some((i) => i.severity === 'error');

  return {
    ok,
    issues,
    metrics: {
      citationCount: rawRefs.length,
      uniqueCitations: uniqueRefs.length,
      bannedHits,
      overrideHitCount,
    },
  };
}
