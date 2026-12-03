export const BAZI_PAST_EXPERIENCES_MAX = 1000;

export type ParseOptionalBaziPastExperiencesResult =
  | { ok: true; value: string | undefined }
  | { ok: false; error: string };

/**
 * Validates and trims an optional self-reported pastExperiences string.
 * Omitted, null, or whitespace-only values normalize to undefined.
 */
export function parseOptionalBaziPastExperiences(
  raw: unknown,
  isEn: boolean
): ParseOptionalBaziPastExperiencesResult {
  if (raw === undefined || raw === null) {
    return { ok: true, value: undefined };
  }
  if (typeof raw !== 'string') {
    return {
      ok: false,
      error: isEn
        ? 'Past experiences must be a string'
        : '过往经历格式无效',
    };
  }
  const trimmed = raw.trim();
  if (!trimmed) {
    return { ok: true, value: undefined };
  }
  if (trimmed.length > BAZI_PAST_EXPERIENCES_MAX) {
    return {
      ok: false,
      error: isEn
        ? `Past experiences exceeds ${BAZI_PAST_EXPERIENCES_MAX} characters`
        : `过往经历过长（最多 ${BAZI_PAST_EXPERIENCES_MAX} 字）`,
    };
  }
  return { ok: true, value: trimmed };
}

/**
 * Formats self-reported past experiences strictly as untrusted role:user context.
 */
export function formatBaziPastExperiencesUserContext(
  pastExperiences: string,
  isEn: boolean
): string {
  if (isEn) {
    return `<self_reported_past_experiences>
[Unverified self-reported user history — context only, not chart ground truth]
${pastExperiences}
</self_reported_past_experiences>`;
  }

  return `<self_reported_past_experiences>
【求问者自述过往经历（仅供对照参考，非盘面既定事实）】
${pastExperiences}
</self_reported_past_experiences>`;
}

/**
 * Static system guidance included only when self-reported pastExperiences are present.
 * Contains no user-supplied text.
 */
export function getBaziPastExperiencesGuidance(isEn: boolean): string {
  if (isEn) {
    return `[Self-Reported Past Experiences Handling Rules]
1. Clearly label items from <self_reported_past_experiences> as "self-reported facts" (user-provided context), distinct from deterministic chart evidence.
2. Compare reported experiences ONLY against actual natal chart evidence, locked Favorable/Unfavorable elements, and verified DaYun/LiuNian years in the chart data.
3. Explicitly name any disagreements, contradictions, or lack of chart support when a reported experience does not align with or cannot be verified by the chart.
4. Never claim certainty or treat predictions/retrospective readings as proof.
5. Never alter birth parameters, natal pillars, Day Master strength, favorable/unfavorable elements, or canonical rules to fit the user's narrative.
6. Never force-fit or fabricate event matches where the chart evidence does not support them.`;
  }

  return `【自述过往经历核对准则】
1. 必须将 <self_reported_past_experiences> 中的内容明确标注为「求问者自述事实」，与盘面确定性证据严格区分。
2. 仅可结合实际命盘证据、锁定喜用/忌神及对应大运流年年份进行客观对照。
3. 若自述经历与命盘证据存在不一致、矛盾或缺乏盘面支撑，必须如实指出差异或证据不足之处。
4. 严禁做出绝对化确定性断言，严禁将推演或预测当作既定事实的证明。
5. 严禁为迎合或迁就自述经历而篡改出生参数、原局四柱、旺衰喜忌或命理规则。
6. 严禁强行牵强附会或编造不存在的流年事件对应关系。`;
}

/**
 * Offline fallback notice acknowledging self-reported history limits when present.
 */
export function getBaziPastExperiencesOfflineLimitNote(isEn: boolean): string {
  if (isEn) {
    return 'Self-reported past experiences were provided, but this offline deterministic engine cannot cross-check or verify custom user history against the chart, and will not alter birth data or rules to fit it.';
  }
  return '本次附带了求问者自述过往经历，但当前离线确定性引擎无法将自述经历与命盘逐项交叉核验，也不会为迎合自述而改动出生参数或既定命理规则。';
}
