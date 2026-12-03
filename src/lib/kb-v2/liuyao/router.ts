import type { SixRelativeName } from '@/lib/metaphysics/najia';
import { TOPIC_CONFIGS } from './ontology';
import type { IntentRouteResult, ModernTopicKey, TimeScale } from './types';

const SHORT_TERM_HINTS = ['今天', '明天', '后天', '本周', '这周', '这次', '近期', '马上', '几天'];
const LONG_TERM_HINTS = ['今年', '明年', '未来', '长期', '一生', '婚姻', '买房', '创业', '定居'];

const MALE_LOVE_HINTS = ['追女生', '追她', '女友', '女朋友', '老婆', '妻子', '太太'];
const FEMALE_LOVE_HINTS = ['男友', '男朋友', '老公', '丈夫', '追他'];

const LOST_DOC_HINTS = ['身份证', '护照', '证件', '合同', '文件', '执照', '证书', '驾驶证', '毕业证'];
const LOST_PET_HINTS = ['猫', '狗', '宠物', '猫咪', '小狗'];

/** 现代同义词补充映射（增强路由覆盖率，不改动 ontology.ts 原字典） */
const EXTRA_TOPIC_KEYWORDS: Partial<Record<ModernTopicKey, string[]>> = {
  property: ['二手房', '新房', '学区房', '商品房', '自住', '房贷', '首付', '交房'],
};

function inferTimeScale(normalizedQ: string, fallback: TimeScale): TimeScale {
  if (SHORT_TERM_HINTS.some((kw) => normalizedQ.includes(kw))) {
    return 'short_term';
  }
  if (LONG_TERM_HINTS.some((kw) => normalizedQ.includes(kw))) {
    return 'long_term';
  }
  return fallback;
}

/**
 * 现代问事场景与用神路由器（纯确定性加权打分）
 */
export function routeLiuYaoIntent(
  question: string,
  opts?: { gender?: 'male' | 'female'; isProxy?: boolean }
): IntentRouteResult {
  const cleaned = (question || '').trim();
  const normalizedQ = cleaned.toLowerCase();

  let bestTopic: ModernTopicKey = 'general';
  let bestScore = 0;
  let bestHits = 0;

  const candidateKeys = (Object.keys(TOPIC_CONFIGS) as ModernTopicKey[]).filter(
    (k) => k !== 'general'
  );

  for (const key of candidateKeys) {
    const cfg = TOPIC_CONFIGS[key];
    const allKeywords = [...cfg.keywords, ...(EXTRA_TOPIC_KEYWORDS[key] ?? [])];
    let score = 0;
    let hits = 0;
    for (const kw of allKeywords) {
      const kwLower = kw.toLowerCase();
      if (normalizedQ.includes(kwLower)) {
        hits += 1;
        // 多字精确词权重高于单字词
        score += kwLower.length >= 2 ? kwLower.length * 2 : 1;
      }
    }
    if (score > bestScore) {
      bestScore = score;
      bestHits = hits;
      bestTopic = key;
    }
  }

  const cfg = TOPIC_CONFIGS[bestTopic];
  let primaryYongShen: SixRelativeName[] = [...cfg.primaryYongShen];
  const secondaryYongShen: SixRelativeName[] = [...cfg.secondaryYongShen];
  let reason = cfg.routeReasonZh;

  // 细分用神修正
  if (bestTopic === 'love') {
    const hasMaleHint =
      MALE_LOVE_HINTS.some((h) => normalizedQ.includes(h)) || /追.{0,3}女/.test(normalizedQ);
    const hasFemaleHint =
      FEMALE_LOVE_HINTS.some((h) => normalizedQ.includes(h)) || /追.{0,3}男/.test(normalizedQ);

    if (opts?.gender === 'male' || (hasMaleHint && !hasFemaleHint)) {
      primaryYongShen = ['妻财'];
      reason = '男占婚恋感情（或问女方），以妻财为女方主用神，结合世应互动判双向态度。';
    } else if (opts?.gender === 'female' || (hasFemaleHint && !hasMaleHint)) {
      primaryYongShen = ['官鬼'];
      reason = '女占婚恋感情（或问男方），以官鬼为男方主用神，结合世应互动判双向态度。';
    } else {
      primaryYongShen = ['妻财', '官鬼'];
      reason = '测婚恋感情（未明言性别），财官并看：男占重妻财、女占重官鬼，结合世应互动判双向态度。';
    }
  } else if (bestTopic === 'lost_found') {
    if (LOST_DOC_HINTS.some((h) => normalizedQ.includes(h))) {
      primaryYongShen = ['父母'];
      reason = '寻物涉及证件/合同/文书，以父母为主用神，兼看官鬼判是否被盗或遗落处。';
    } else if (LOST_PET_HINTS.some((h) => normalizedQ.includes(h))) {
      primaryYongShen = ['子孙'];
      reason = '寻宠物走失，以子孙为主用神，兼看子孙旺衰与动静定去向。';
    }
  }

  if (opts?.isProxy) {
    reason = `[代占] ${reason}`;
  }

  const timeScale = inferTimeScale(normalizedQ, cfg.defaultTimeScale);
  const confidence: IntentRouteResult['confidence'] =
    bestTopic === 'general'
      ? 'low'
      : bestScore >= 4 || bestHits >= 2
      ? 'high'
      : 'medium';

  return {
    topic: bestTopic,
    topicLabelZh: cfg.labelZh,
    primaryYongShen,
    secondaryYongShen,
    timeScale,
    reason,
    confidence,
  };
}
