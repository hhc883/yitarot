import type { BaZiCalculationResult } from '@/lib/metaphysics/bazi';
import { adjudicateBazi, type BaziAdjudicationBundle } from './adjudicator';
import { buildBaziFactSheet } from './facts';
import type { BaziFocusArea } from './types';

export * from './types';
export * from './overrides';
export * from './ontology';
export * from './rules';
export * from './cases';
export { buildBaziFactSheet } from './facts';
export { analyzeBaziPastEventsV2 } from './past-events';
export {
  adjudicateBazi,
  matchBaziGoldenCases,
  type BaziAdjudicationBundle,
  type BaziCitedEvidence,
} from './adjudicator';
export {
  auditBaziV2Report,
  type BaziGuardIssue,
  type BaziGuardReport,
} from './guard';
export {
  buildBaziV2System,
  BAZI_V2_OUTPUT_CONTRACT_EN,
  BAZI_V2_OUTPUT_CONTRACT_ZH,
  BAZI_V2_REFERENCE_RULES_EN,
  BAZI_V2_REFERENCE_RULES_ZH,
} from './prompt';

/**
 * 八字 v2 神经符号知识库统一入口：
 * 排盘结果 → 确定性盘面事实 → 高准度前事验盘 + 规则裁决与证据包组装
 */
export function analyzeBaziV2(
  data: BaZiCalculationResult,
  opts?: { focusArea?: BaziFocusArea; referenceYear?: number; lang?: 'zh' | 'en' }
): BaziAdjudicationBundle {
  const facts = buildBaziFactSheet(data);
  return adjudicateBazi(data, facts, opts);
}
