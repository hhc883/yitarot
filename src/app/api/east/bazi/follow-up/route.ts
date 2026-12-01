import { NextRequest } from 'next/server';
import { getSupabaseUser } from '@/lib/supabase/server';
import { calculateBaZi, type BaZiCalculationResult, type PillarData } from '@/lib/metaphysics/bazi';
import { parseBaziBirthInput, type BaziBirthInput } from '@/lib/metaphysics/bazi-input';
import { analyzeBaziPastEvents, retrieveBaziKnowledge } from '@/lib/kb/bazi/rules';
import { EAST_REFERENCE_RULES_EN, EAST_REFERENCE_RULES_ZH } from '@/lib/kb/east-canon';
import { buildFollowUpMessages, type ConversationTurn } from '@/lib/llm/conversation';
import { streamLLM } from '@/lib/llm/adapter';
import { createReadingUsageTracker } from '@/lib/llm/reading-usage';
import {
  getBaziFollowUpScopeMessage,
  getBaziFollowUpScopePrompt,
  isStandaloneWebTermQuestion,
  streamBaziFollowUpAnswer,
} from '@/lib/llm/bazi-follow-up-scope';

const MAX_QUESTION_CHARS = 1000;
const MAX_REPORT_CHARS = 3000;
const MAX_HISTORY_TURNS = 12;
const MAX_TURN_CHARS = 1200;
const FOLLOW_UP_BUDGET_CHARS = 8000;
const MAX_CONTEXT_CHARS = 24000;

interface BaziFollowUpBody {
  birth?: unknown;
  question?: unknown;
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
  return (
    text.includes('【引用铁律】') ||
    text.includes('【输出契约】') ||
    text.includes('[Reference Rules]') ||
    text.includes('<knowledge_base>')
  );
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

function formatPillarLine(label: string, pillar: PillarData): string {
  const hidden =
    pillar.hideGan && pillar.hideGan.length > 0
      ? pillar.hideGan
          .map((g, i) => `${g}${pillar.shiShenZhi?.[i] ? `(${pillar.shiShenZhi[i]})` : ''}`)
          .join(' ')
      : '';
  const xk = pillar.xunKong ? `, XunKong: ${pillar.xunKong}` : '';
  return `- ${label}: ${pillar.gan}${pillar.zhi} | TenGod: ${pillar.shiShen || '-'} | NaYin: ${pillar.naYin}${hidden ? ` | Hidden: ${hidden}` : ''}${xk}`;
}

function buildTrustedChartSummary(
  data: BaZiCalculationResult,
  birth: BaziBirthInput,
  isEn: boolean
): string {
  const past = analyzeBaziPastEvents(data);
  const daYunSteps = (data.yun?.daYun ?? [])
    .filter((d) => !d.isXiaoYun)
    .slice(0, 8)
    .map((d) => `${d.startYear}-${d.endYear} (${d.startAge}-${d.endAge}): ${d.ganZhi}`)
    .join('; ');

  const notableEvents =
    past.keyPastEvents.length > 0
      ? past.keyPastEvents
          .map((e) =>
            isEn
              ? `- ${e.year} (Age ${e.age}, ${e.liuNianGanZhi} / ${e.daYunGanZhi}, ${e.tenGod}): ${e.triggers.join(', ')}`
              : `- ${e.year}年（${e.age}岁，${e.liuNianGanZhi}/${e.daYunGanZhi}，${e.tenGod}）：${e.triggers.join('、')}`
          )
          .join('\n')
      : isEn
        ? '- No severe pillar clashes in past annual cycles.'
        : '- 过往流年无剧烈冲克节点。';

  const elementsLine = data.fiveElements
    .map((e) =>
      isEn
        ? `${e.element}: ${e.count} (${e.percentage}%, ${e.status})`
        : `${e.elementZh}: ${e.count} (${e.percentage}%, ${e.statusZh})`
    )
    .join(' | ');

  if (isEn) {
    return `[Trusted Computed BaZi Chart]
- Gender: ${birth.gender}, ZiHour Sect: ${birth.sect}, Solar: ${data.birthSolar.year}-${data.birthSolar.month}-${data.birthSolar.day} ${String(data.birthSolar.hour).padStart(2, '0')}:${String(data.birthSolar.minute).padStart(2, '0')}, Lunar: ${data.lunarString}
- Day Master: ${data.dayMaster.nameEn} (${data.dayMaster.archetypeEn})
- Five Elements: ${elementsLine}
[Four Pillars & Ten Gods]
${formatPillarLine('Year', data.pillars.year)}
${formatPillarLine('Month', data.pillars.month)}
${formatPillarLine('Day', data.pillars.day)}
${formatPillarLine('Hour', data.pillars.hour)}
[Notable Cycles]
- DaYun Sequence: ${daYunSteps || 'Unavailable'}
- Current Age (~): ${past.currentAge}
- Key Annual Triggers:
${notableEvents}`;
  }

  return `【系统可信排盘事实】
- 性别：${birth.gender === 'male' ? '男（乾造）' : '女（坤造）'}，子时流派：${birth.sect === 1 ? '1（23点换日柱）' : '2（区分早晚子时）'}，公历：${data.birthSolar.year}-${data.birthSolar.month}-${data.birthSolar.day} ${String(data.birthSolar.hour).padStart(2, '0')}:${String(data.birthSolar.minute).padStart(2, '0')}，农历：${data.lunarString}
- 日主元神：${data.dayMaster.nameZh}（${data.dayMaster.archetypeZh}）
- 五行分布：${elementsLine}
【四柱与十神】
${formatPillarLine('年柱', data.pillars.year)}
${formatPillarLine('月柱', data.pillars.month)}
${formatPillarLine('日柱', data.pillars.day)}
${formatPillarLine('时柱', data.pillars.hour)}
【大运与关键流年节点】
- 大运序列：${daYunSteps || '暂无'}
- 当前虚岁：约 ${past.currentAge} 岁
- 关键流年触发：
${notableEvents}`;
}

function buildBaziFollowUpSystem(
  data: BaZiCalculationResult,
  birth: BaziBirthInput,
  kbBlock: string,
  isEn: boolean
): string {
  const chartSummary = buildTrustedChartSummary(data, birth, isEn);

  if (isEn) {
    return `You are a master of classical Zi Ping BaZi metaphysics grounded in canonical texts (Qiong Tong Bao Jian, Zi Ping Zhen Quan, Di Tian Sui, Yuan Hai Zi Ping).

${EAST_REFERENCE_RULES_EN}

${getBaziFollowUpScopePrompt(true)}

[Follow-Up Guidelines]
1. Answer the user's specific follow-up question directly in English.
2. Ground your analysis in the actual computed chart facts (Four Pillars, Ten Gods, Five Elements, DaYun/LiuNian cycles) below and ONLY cite reference IDs present in the [Knowledge Base] below.
3. If the chart or [Knowledge Base] lacks sufficient evidence for a specific detail or exact timing, state that limitation honestly instead of fabricating rules or citations.
4. Never alter the natal pillars, Ten Gods, or cycles.

${chartSummary}

${kbBlock}`;
  }

  return `你是一位精通《穷通宝鉴》《子平真栓》《滴天髓》《渊海子平》的正统子平八字命理宗师（YiTatro 全息推演架构）。

${EAST_REFERENCE_RULES_ZH}

${getBaziFollowUpScopePrompt(false)}

【追问答疑准则】
1. 使用简体中文直接、聚焦地回答求问者的具体追问。
2. 紧扣下方【系统可信排盘事实】中的真实四柱干支、十神配置、五行分布与大运流年节点展开推演，且仅可引用下方【知识库】中实际提供的编号（如 [BZ-01]）。
3. 若现有盘面信息或【知识库】条文不足以支持某项具体细节或精确断期，请如实说明依据不足，严禁编造典籍原文或虚构引用编号。
4. 严禁篡改原局四柱、十神与岁运干支。

${chartSummary}

${kbBlock}`;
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

    const birth = parseBaziBirthInput(body.birth, { defaultMissing: false });
    if (!birth) {
      return jsonError(isEn ? 'Invalid birth date or time parameters' : '出生日期时间参数无效', 400);
    }

    const encoder = new TextEncoder();
    const sseHeaders = {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache, no-transform',
      'Connection': 'keep-alive',
    };
    const sendText = (controller: ReadableStreamDefaultController<Uint8Array>, text: string) => {
      controller.enqueue(encoder.encode(`data: ${JSON.stringify({ text })}\n\n`));
    };

    if (isStandaloneWebTermQuestion(question)) {
      const redirectStream = new ReadableStream<Uint8Array>({
        start(controller) {
          sendText(controller, getBaziFollowUpScopeMessage(isEn));
          controller.enqueue(encoder.encode('data: [DONE]\n\n'));
          controller.close();
        },
      });
      return new Response(redirectStream, { headers: sseHeaders });
    }

    const baziData = calculateBaZi(
      birth.year,
      birth.month,
      birth.day,
      birth.hour,
      birth.minute,
      { gender: birth.gender, sect: birth.sect }
    );

    const bundle = retrieveBaziKnowledge(baziData, question);
    const systemInstruction = buildBaziFollowUpSystem(baziData, birth, bundle.block, isEn);

    const cappedReport = sanitizeReport(body.report);
    const cleanedHistory = sanitizeHistory(body.history);
    const effectiveHistory: ConversationTurn[] = cappedReport
      ? [{ role: 'assistant', content: cappedReport }, ...cleanedHistory]
      : cleanedHistory;

    const { messages } = buildFollowUpMessages({
      history: effectiveHistory,
      question,
      budgetChars: FOLLOW_UP_BUDGET_CHARS,
    });

    const tracker = createReadingUsageTracker(user.id, 'bazi', 'follow_up', req.signal);

    const stream = new ReadableStream<Uint8Array>({
      async start(controller) {
        try {
          let hasAcceptedText = false;

          for await (const chunk of streamBaziFollowUpAnswer(
            tracker.track(
              streamLLM({
                systemInstruction,
                messages,
                temperature: 0.7,
                maxContextChars: MAX_CONTEXT_CHARS,
              })
            )
          )) {
            hasAcceptedText = true;
            sendText(controller, chunk);
          }

          if (hasAcceptedText) {
            controller.enqueue(encoder.encode('data: [DONE]\n\n'));
            controller.close();
            tracker.complete();
            return;
          }

          sendText(controller, getBaziFollowUpScopeMessage(isEn));
          controller.enqueue(encoder.encode('data: [DONE]\n\n'));
          controller.close();
        } catch {
          const errMsg = isEn ? 'Follow-up analysis failed. Please try again later.' : '追问推演过程异常，请稍后重试';
          controller.enqueue(encoder.encode(`data: ${JSON.stringify({ error: errMsg })}\n\n`));
          controller.close();
        }
      },
    });

    return new Response(stream, { headers: sseHeaders });
  } catch {
    return jsonError(isEn ? 'Internal server error' : '服务器内部错误，请稍后重试', 500);
  }
}
