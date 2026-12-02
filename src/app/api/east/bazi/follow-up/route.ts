import { NextRequest } from 'next/server';
import { getSupabaseUser } from '@/lib/supabase/server';
import { calculateBaZi, type BaZiCalculationResult } from '@/lib/metaphysics/bazi';
import { parseBaziBirthInput } from '@/lib/metaphysics/bazi-input';
import {
  formatBaziPastExperiencesUserContext,
  getBaziPastExperiencesGuidance,
  getBaziPastExperiencesOfflineLimitNote,
  parseOptionalBaziPastExperiences,
} from '@/lib/metaphysics/bazi-past-experiences';
import {
  analyzeBaziV2,
  BAZI_V2_REFERENCE_RULES_EN,
  BAZI_V2_REFERENCE_RULES_ZH,
  type BaziAdjudicationBundle,
} from '@/lib/kb-v2/bazi';
import { buildFollowUpMessages, type ConversationTurn } from '@/lib/llm/conversation';
import { streamLLM } from '@/lib/llm/adapter';
import {
  getBaziFollowUpScopeMessage,
  getBaziFollowUpScopePrompt,
} from '@/lib/llm/bazi-follow-up-scope';
import {
  BAZI_INITIAL_QUESTION_MAX_CHARS,
  hasBaziPromptMarker,
  isBaziQuestionBlockedBeforeModel,
  parseOptionalBaziQuestion,
  sanitizeUntrustedBaziQuestion,
  streamBaziScopedAnswer,
} from '@/lib/llm/bazi-scoped-question';
import { createReadingUsageTracker } from '@/lib/llm/reading-usage';

const MAX_QUESTION_CHARS = 1000;
const MAX_REPORT_CHARS = 3000;
const MAX_HISTORY_TURNS = 12;
const MAX_TURN_CHARS = 1200;
const FOLLOW_UP_BUDGET_CHARS = 8000;
const MAX_CONTEXT_CHARS = 24000;

interface BaziFollowUpBody {
  birth?: unknown;
  question?: unknown;
  initialQuestion?: unknown;
  pastExperiences?: unknown;
  report?: unknown;
  history?: unknown;
  lang?: unknown;
}

function jsonError(error: string, status: number): Response {
  return new Response(JSON.stringify({ error }), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function hasPromptMarker(text: string): boolean {
  return hasBaziPromptMarker(text);
}

function sanitizeReport(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed || hasPromptMarker(trimmed)) return '';
  return trimmed.length > MAX_REPORT_CHARS ? `${trimmed.slice(0, MAX_REPORT_CHARS)}…` : trimmed;
}

function sanitizeHistory(raw: unknown): ConversationTurn[] {
  if (!Array.isArray(raw)) return [];
  const turns: ConversationTurn[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const entry = item as { role?: unknown; content?: unknown };
    if (entry.role !== 'user' && entry.role !== 'assistant') continue;
    if (typeof entry.content !== 'string') continue;
    const content = entry.content.trim();
    if (!content) continue;
    if (entry.role === 'assistant' && hasPromptMarker(content)) continue;
    const bounded = content.length > MAX_TURN_CHARS ? `${content.slice(0, MAX_TURN_CHARS)}…` : content;
    turns.push({ role: entry.role, content: bounded });
  }
  return turns.slice(-MAX_HISTORY_TURNS);
}

function getCurrentYearCycle(baziData: BaZiCalculationResult): { year: number; liuNian: string; daYun: string } {
  const nowYear = new Date().getFullYear();
  const daYunSteps = (baziData.yun?.daYun ?? []).filter((d) => !d.isXiaoYun);
  for (const dy of daYunSteps) {
    const ln = dy.liuNian?.find((item) => item.year === nowYear);
    if (ln) {
      return { year: nowYear, liuNian: ln.ganZhi, daYun: dy.ganZhi };
    }
  }
  return {
    year: nowYear,
    liuNian: baziData.yun?.currentYearGanZhi ?? '',
    daYun: daYunSteps[0]?.ganZhi ?? '',
  };
}

function generateLocalBaziFollowUp(
  baziData: BaZiCalculationResult,
  bundle: BaziAdjudicationBundle,
  question: string,
  isEn: boolean,
  initialQuestion?: string,
  pastExperiences?: string
): string {
  const hasPastExperiences = typeof pastExperiences === 'string' && pastExperiences.trim().length > 0;
  const pastLimitSuffix = hasPastExperiences ? ` ${getBaziPastExperiencesOfflineLimitNote(isEn)}` : '';
  const { facts, matchedOverrides, matchedRules, matchedCases } = bundle;
  const cycle = getCurrentYearCycle(baziData);
  const fav = facts.usefulGods.favorableElements.join(isEn ? ', ' : '、') || (isEn ? 'Balanced' : '中和');
  const unfav = facts.usefulGods.unfavorableElements.join(isEn ? ', ' : '、') || (isEn ? 'Excess' : '偏枯');
  const topEvidence = matchedOverrides[0] ?? matchedRules[0] ?? matchedCases[0];
  const citeTag = topEvidence ? ` [${topEvidence.ref}]` : '';
  const qLower = question.toLowerCase();

  if (isEn) {
    const focusLines: string[] = [];
    if (/love|marriage|spouse|relationship|partner/.test(qLower)) {
      focusLines.push(
        `- **Relationship Focus**: Your Spouse Palace (${facts.spousePalace.branch}) holds **${facts.spousePalace.mainTenGod}** (${facts.spousePalace.isFavorable ? 'favorable' : 'challenging'})${facts.spousePalace.interactions.length ? ` with dynamics: ${facts.spousePalace.interactions.join(', ')}` : ''}.${citeTag}`
      );
    } else if (/wealth|money|invest|income|finance/.test(qLower)) {
      focusLines.push(
        `- **Wealth Focus**: Anchor financial decisions on your favorable elements (**${fav}**); avoid high-leverage moves during **${unfav}**-heavy cycles.${citeTag}`
      );
    } else if (/health|body|stress|sleep/.test(qLower)) {
      focusLines.push(
        `- **Wellness Focus**: ${facts.tiaoHou.noteEn} Maintain routines aligned with **${fav}**.${citeTag}`
      );
    } else {
      focusLines.push(
        `- **Career & Direction**: Your **${facts.pattern.mainPatternEn}** (${facts.pattern.status}) performs best when leaning into **${fav}** industries and roles.${citeTag}`
      );
    }

    if (topEvidence) {
      focusLines.push(`- **Key Rule**: ${topEvidence.coreLogic} [${topEvidence.ref}]`);
    }

    const initialLine = initialQuestion ? `\n- **Initial Question**: "${initialQuestion}"` : '';

    return `Regarding your question **"${question}"**:${initialLine}

- **Anchored Chart Basis**: ${facts.strength.summaryEn} | Favorable: **${fav}** | Unfavorable: **${unfav}**
- **Current Cycle (${cycle.year})**: Annual Pillar **${cycle.liuNian || 'N/A'}** under DaYun **${cycle.daYun || 'N/A'}**
${focusLines.join('\n')}

> **Offline Provider Limit**: Generated by the local deterministic v2 engine because the AI model provider is unavailable. It can only surface locked natal chart facts and matched canonical rules, and cannot perform open-ended synthesis or infer unmodeled details.${pastLimitSuffix}`;
  }

  const focusLines: string[] = [];
  if (/(感情|婚姻|对象|恋爱|配偶|桃花|结婚|分手)/.test(question)) {
    focusLines.push(
      `- **婚恋与夫妻宫**：日支夫妻宫为「${facts.spousePalace.branch}」，主星**${facts.spousePalace.mainTenGod}**（${facts.spousePalace.isFavorable ? '为喜用，伴侣助力较强' : '非喜用，重在边界与沟通'}）${facts.spousePalace.interactions.length ? `，原局互动：${facts.spousePalace.interactions.join('、')}` : ''}。${citeTag}`
    );
  } else if (/(财|钱|投资|理财|副业|收入|买房)/.test(question)) {
    focusLines.push(
      `- **财富与进财节奏**：结合锁定喜用神「**${fav}**」与忌神「**${unfav}**」，逢喜用生扶之流年宜放大确定性主业与资产配置，逢忌神重压期严控高杠杆与熟人担保。${citeTag}`
    );
  } else if (/(健康|身体|睡眠|情绪|压力)/.test(question)) {
    focusLines.push(
      `- **健康与调候**：${facts.tiaoHou.noteZh}日常作息与情绪调节宜多向喜用五行「**${fav}**」靠拢。${citeTag}`
    );
  } else {
    focusLines.push(
      `- **事业与决策方向**：原局定格为**${facts.pattern.mainPatternZh}（${facts.pattern.status}）**，最适配喜用五行「**${fav}**」所对应的赛道与资源整合方式，避开「**${unfav}**」主导的消耗型方向。${citeTag}`
    );
  }

  if (topEvidence) {
    focusLines.push(`- **核心理法依据**：${topEvidence.coreLogic}（${topEvidence.modernMapping}）[${topEvidence.ref}]`);
  }

  const initialLineZh = initialQuestion ? `\n- **首问初始问题**：${initialQuestion}` : '';

  return `针对你的追问「**${question}**」，结合已锁定的八字 v2 盘面事实回复如下：${initialLineZh}

- **喜忌与格局锚点**：${facts.strength.summaryZh}｜格局：**${facts.pattern.mainPatternZh}（${facts.pattern.status}）**｜锁定喜用：**${fav}**｜忌神：**${unfav}**
- **当年岁运（${cycle.year}年）**：流年 **${cycle.liuNian || '—'}** / 当前大运 **${cycle.daYun || '—'}**
${focusLines.join('\n')}

> **离线推演局限提示**：当前大模型通道离线或受限，以上仅基于本地确定性引擎与已匹配的 v2 典籍证据作客观提取，无法进行开放式综合推演或推断盘面模型之外的细节。${pastLimitSuffix}`;
}

export async function POST(req: NextRequest) {
  let isEn = false;
  try {
    const user = await getSupabaseUser();
    if (!user) {
      return jsonError('unauthenticated', 401);
    }

    let body: BaziFollowUpBody;
    try {
      const parsed = await req.json();
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        return jsonError('Invalid request body', 400);
      }
      body = parsed as BaziFollowUpBody;
    } catch {
      return jsonError('Invalid JSON body', 400);
    }

    isEn = body.lang === 'en';

    if (typeof body.question !== 'string') {
      return jsonError(isEn ? 'Follow-up question must be a string' : '追问内容格式无效', 400);
    }
    const question = body.question.trim();
    if (!question) {
      return jsonError(isEn ? 'Follow-up question cannot be empty' : '追问内容不能为空', 400);
    }
    if (question.length > MAX_QUESTION_CHARS) {
      return jsonError(
        isEn ? `Follow-up question exceeds ${MAX_QUESTION_CHARS} characters` : `追问内容过长（最多 ${MAX_QUESTION_CHARS} 字）`,
        400
      );
    }

    const parsedInitialQuestion = parseOptionalBaziQuestion(
      body.initialQuestion,
      BAZI_INITIAL_QUESTION_MAX_CHARS,
      isEn,
      { zh: '初始问题', en: 'Initial question' }
    );
    if (!parsedInitialQuestion.ok) {
      return jsonError(parsedInitialQuestion.error, 400);
    }
    const initialQuestion = sanitizeUntrustedBaziQuestion(parsedInitialQuestion.value);

    const parsedPastExperiences = parseOptionalBaziPastExperiences(body.pastExperiences, isEn);
    if (!parsedPastExperiences.ok) {
      return jsonError(parsedPastExperiences.error, 400);
    }
    const pastExperiences = parsedPastExperiences.value;

    const birth = parseBaziBirthInput(body.birth, { defaultMissing: false });
    if (!birth) {
      return jsonError(isEn ? 'Invalid birth date or time parameters' : '出生日期时间参数无效', 400);
    }

    if (isBaziQuestionBlockedBeforeModel(question)) {
      const scopeMessage = getBaziFollowUpScopeMessage(isEn);
      const encoder = new TextEncoder();
      const stream = new ReadableStream({
        start(controller) {
          controller.enqueue(encoder.encode(`data: ${JSON.stringify({ text: scopeMessage })}\n\n`));
          controller.enqueue(encoder.encode('data: [DONE]\n\n'));
          controller.close();
        },
      });
      return new Response(stream, {
        headers: {
          'Content-Type': 'text/event-stream',
          'Cache-Control': 'no-cache, no-transform',
          'Connection': 'keep-alive',
        },
      });
    }

    const baziData = calculateBaZi(
      birth.year,
      birth.month,
      birth.day,
      birth.hour,
      birth.minute,
      {
        gender: birth.gender,
        sect: birth.sect,
        longitude: birth.longitude,
        timezoneOffset: birth.timezoneOffset,
        useTrueSolarTime: birth.useTrueSolarTime,
        birthPlace: birth.birthPlace,
      }
    );

    const v2Lang = isEn ? 'en' : 'zh';
    const v2Bundle = analyzeBaziV2(baziData, { lang: v2Lang });
    const { facts } = v2Bundle;

    const anchor = isEn
      ? `Day Master Strength: ${facts.strength.summaryEn} | Pattern: ${facts.pattern.mainPatternEn} (${facts.pattern.status}) | Favorable Elements: ${facts.usefulGods.favorableElements.join(', ')} | Unfavorable Elements: ${facts.usefulGods.unfavorableElements.join(', ')}`
      : `日主旺衰：${facts.strength.summaryZh}｜格局：${facts.pattern.mainPatternZh}（${facts.pattern.status}）｜锁定喜用五行：${facts.usefulGods.favorableElements.join('、')}｜锁定忌神五行：${facts.usefulGods.unfavorableElements.join('、')}`;

    const followUpInstruction = isEn
      ? `[Follow-Up Guidelines]
1. Answer the user's specific follow-up question directly and concisely in English.
2. Stay strictly consistent with the anchored Favorable/Unfavorable elements, pattern, and chart facts above. Cite [BZ-xx] or [BZ-Cxx] tags from the evidence block when applicable.
3. Never alter natal pillars, Ten Gods, or cycles.`
      : `【追问答疑准则】
1. 使用简体中文直接、聚焦地回答求问者的具体追问（无需重复输出完整六段式长文）。
2. 严禁推翻上方锁定的喜用五行、忌神五行与主格局，并尽量附带证据编号（如 [BZ-01]、[BZ-C01]）。
3. 若现有盘面与证据不足以支持某项细节，如实说明依据边界，严禁篡改原局四柱与岁运干支。`;

    const anchorBlock = isEn
      ? `[Initial Useful Gods & Pattern Anchor — Do Not Contradict]\n${anchor}`
      : `【首解喜忌与格局锚点（追问严禁改口喜用神与主基调）】\n${anchor}`;

    const systemInstruction = [
      isEn ? BAZI_V2_REFERENCE_RULES_EN : BAZI_V2_REFERENCE_RULES_ZH,
      v2Bundle.adjudicationPromptBlock,
      anchorBlock,
      followUpInstruction,
      ...(pastExperiences ? [getBaziPastExperiencesGuidance(isEn)] : []),
      getBaziFollowUpScopePrompt(isEn),
    ]
      .filter((block) => block.trim().length > 0)
      .join('\n\n');

    const cappedReport = sanitizeReport(body.report);
    const cleanedHistory = sanitizeHistory(body.history);
    const baseHistory: ConversationTurn[] = cappedReport
      ? [{ role: 'assistant', content: cappedReport }, ...cleanedHistory]
      : cleanedHistory;
    const alreadyHasInitial =
      Boolean(initialQuestion) &&
      !cappedReport &&
      baseHistory[0]?.role === 'user' &&
      baseHistory[0]?.content === initialQuestion;
    const historyForTrimming: ConversationTurn[] = alreadyHasInitial
      ? baseHistory.slice(1)
      : baseHistory;
    const pastExperiencesMessage = pastExperiences
      ? formatBaziPastExperiencesUserContext(pastExperiences, isEn)
      : undefined;
    const reservedChars =
      (initialQuestion?.length ?? 0) + (pastExperiencesMessage?.length ?? 0);
    const trimmedBudgetChars = Math.max(0, FOLLOW_UP_BUDGET_CHARS - reservedChars);

    const { messages: trimmedMessages } = buildFollowUpMessages({
      history: historyForTrimming,
      question,
      budgetChars: trimmedBudgetChars,
    });
    const messages = [
      ...(initialQuestion ? [{ role: 'user' as const, content: initialQuestion }] : []),
      ...(pastExperiencesMessage ? [{ role: 'user' as const, content: pastExperiencesMessage }] : []),
      ...trimmedMessages,
    ];

    const tracker = createReadingUsageTracker(user.id, 'bazi', 'follow_up', req.signal);
    const encoder = new TextEncoder();
    const stream = new ReadableStream({
      async start(controller) {
        try {
          let streamedFromLlm = false;
          let hasNonEmptyAcceptedText = false;
          let fallbackUsed = false;
          try {
            for await (const chunk of streamBaziScopedAnswer(
              tracker.track(
                streamLLM({
                  systemInstruction,
                  messages,
                  temperature: 0.7,
                  maxContextChars: MAX_CONTEXT_CHARS,
                })
              ),
              { allowedRefs: v2Bundle.allowedRefs }
            )) {
              if (!chunk) continue;
              streamedFromLlm = true;
              if (chunk.trim().length > 0) {
                hasNonEmptyAcceptedText = true;
              }
              controller.enqueue(encoder.encode(`data: ${JSON.stringify({ text: chunk })}\n\n`));
            }
          } catch (llmErr) {
            if (streamedFromLlm) throw llmErr;
            fallbackUsed = true;
            console.warn('[bazi-follow-up] streamLLM unavailable, falling back to local v2 engine:', llmErr);
            const fallbackText = generateLocalBaziFollowUp(
              baziData,
              v2Bundle,
              question,
              isEn,
              initialQuestion,
              pastExperiences
            );
            const parts = fallbackText.split(/(?<=\n|。|！|？|：|；|\*\*)/);
            for (const part of parts) {
              controller.enqueue(encoder.encode(`data: ${JSON.stringify({ text: part })}\n\n`));
              await new Promise((r) => setTimeout(r, 15));
            }
          }

          if (!fallbackUsed && !hasNonEmptyAcceptedText) {
            const scopeMessage = getBaziFollowUpScopeMessage(isEn);
            controller.enqueue(encoder.encode(`data: ${JSON.stringify({ text: scopeMessage })}\n\n`));
          }

          controller.enqueue(encoder.encode('data: [DONE]\n\n'));
          controller.close();
          if (hasNonEmptyAcceptedText) {
            tracker.complete();
          }
        } catch (err) {
          console.error('[bazi-follow-up-error]', err);
          const detail =
            process.env.NODE_ENV !== 'production' && err instanceof Error ? ` (${err.message})` : '';
          const errMsg = isEn
            ? `Follow-up analysis failed. Please try again later.${detail}`
            : `追问推演过程异常，请稍后重试${detail}`;
          controller.enqueue(encoder.encode(`data: ${JSON.stringify({ error: errMsg })}\n\n`));
          controller.close();
        }
      },
    });

    return new Response(stream, {
      headers: {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache, no-transform',
        'Connection': 'keep-alive',
      },
    });
  } catch (err) {
    console.error('[bazi-follow-up-error]', err);
    const detail =
      process.env.NODE_ENV !== 'production' && err instanceof Error ? ` (${err.message})` : '';
    return jsonError(
      isEn ? `Internal server error${detail}` : `服务器内部错误，请稍后重试${detail}`,
      500
    );
  }
}
