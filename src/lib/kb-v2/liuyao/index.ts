import type { IChingReading } from '@/lib/metaphysics/iching';
import { adjudicateLiuYao, type AdjudicationBundle } from './adjudicator';
import { buildLiuYaoFactSheet } from './facts';
import { routeLiuYaoIntent } from './router';

export * from './types';
export * from './ontology';
export * from './overrides';
export * from './rules';
export * from './cases';
export { buildLiuYaoFactSheet } from './facts';
export { routeLiuYaoIntent } from './router';
export {
  adjudicateLiuYao,
  matchGoldenCases,
  type AdjudicationBundle,
  type CitedEvidence,
} from './adjudicator';
export {
  auditLiuYaoV2Report,
  type V2GuardIssue,
  type V2GuardReport,
} from './guard';
export {
  buildLiuYaoV2System,
  LIUYAO_V2_OUTPUT_CONTRACT_EN,
  LIUYAO_V2_OUTPUT_CONTRACT_ZH,
  LIUYAO_V2_REFERENCE_RULES_EN,
  LIUYAO_V2_REFERENCE_RULES_ZH,
} from './prompt';

/**
 * 六爻 v2 神经符号知识库统一入口：
 * 提问 + 盘面 → 现代意图路由 → 确定性盘面事实 → 冲突裁决与证据包组装
 */
export function analyzeLiuYaoV2(
  question: string,
  reading: IChingReading,
  opts?: { gender?: 'male' | 'female'; isProxy?: boolean }
): AdjudicationBundle {
  const route = routeLiuYaoIntent(question, opts);
  const facts = buildLiuYaoFactSheet(reading, route);
  return adjudicateLiuYao(facts);
}
