import { NextRequest } from 'next/server';
import { verifyReadingSpend, pointsErrorResponse } from '@/lib/points/server';
import { normalizeIChingReading, IChingReading } from '@/lib/metaphysics/iching';
import { getActiveLiuYaoSkill } from '@/lib/metaphysics/skills/registry';
import { streamLLM } from '@/lib/llm/adapter';
import { createSupabaseServerClient, getSupabaseUser } from '@/lib/supabase/server';
import { retrieveKnowledge } from '@/lib/kb/retriever';
import { buildKnowledgeBlock, buildHexSnapshot, buildLiuYaoSystem } from '@/lib/kb/context-builder';
import { buildImagerySnapshot } from '@/lib/kb/concepts';
import { buildFollowUpMessages, ConversationTurn } from '@/lib/llm/conversation';
import { auditLiuYaoReport } from '@/lib/kb/guard';
import { createReadingUsageTracker } from '@/lib/llm/reading-usage';

interface FollowUpRequest {
  question: string;
  reading: IChingReading;
  first_report?: string;
  previous_messages?: Array<{ role: 'user' | 'assistant'; content: string }>;
  session_id?: string;
  points_ref?: string;
  lang?: 'zh' | 'en';
}

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function sanitizeFirstReport(raw?: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (
    trimmed.includes('【引用铁律】') ||
    trimmed.includes('【输出契约】') ||
    trimmed.includes('[Reference Rules]')
  ) {
    return '';
  }
  return trimmed.length > 8000 ? trimmed.slice(0, 8000) : trimmed;
}

function extractAnchor(report: string): string {
  if (!report) return '';
  const match = report.match(/##\s*一、结论([\s\S]*?)(?=##|$)/);
  if (match && match[1].trim()) {
    const text = match[1].trim();
    return text.length > 400 ? text.slice(0, 400) + '…' : text;
  }
  const enMatch = report.match(/##\s*1\.\s*Verdict([\s\S]*?)(?=##|$)/i);
  if (enMatch && enMatch[1].trim()) {
    const text = enMatch[1].trim();
    return text.length > 400 ? text.slice(0, 400) + '…' : text;
  }
  return report.length > 1200 ? report.slice(0, 1200) + '…' : report;
}

function sanitizeClientHistory(raw: unknown): ConversationTurn[] {
  if (!Array.isArray(raw)) return [];
  const result: ConversationTurn[] = [];
  for (const m of raw) {
    if (!m || typeof m !== 'object') continue;
    const item = m as { role?: unknown; content?: unknown };
    if (typeof item.content !== 'string') continue;
    const content = item.content.trim();
    if (!content) continue;
    if (item.role !== 'user' && item.role !== 'assistant') continue;
    if (
      item.role === 'assistant' &&
      (content.includes('【引用铁律】') ||
        content.includes('【输出契约】') ||
        content.includes('[Reference Rules]'))
    ) {
      continue;
    }
    const truncated = content.length > 1200 ? content.slice(0, 1200) + '…' : content;
    result.push({ role: item.role, content: truncated });
  }
  return result.slice(-8);
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as FollowUpRequest;
    const { question, reading: rawReading, first_report, previous_messages = [], session_id, points_ref, lang = 'zh' } = body;

    if (!question || !rawReading) {
      return new Response(JSON.stringify({ error: '缺少追问问题或卦象数据' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' }
      });
    }

    // 1. 积分校验：每次追问需消耗 2 积分（服务端二次校验）
    const spend = await verifyReadingSpend(points_ref);
    if (!spend.ok) return pointsErrorResponse(spend.status);

    // 2. 规范化卦象爻线
    const reading = normalizeIChingReading(rawReading);
    const activeSkill = getActiveLiuYaoSkill();
    const p = reading.primaryHexagram;
    const t = reading.transformedHexagram;

    // 3. 仅从可信历史云端会话只读查询首解系统锚点；客户端 first_report 不进入高权限系统提示词
    let anchor = '';
    let history: ConversationTurn[] = sanitizeClientHistory(previous_messages);

    if (session_id && UUID_REGEX.test(session_id)) {
      const user = await getSupabaseUser();
      if (user) {
        const supabase = await createSupabaseServerClient();
        const [{ data: sessionRow }, { data: msgRows }] = await Promise.all([
          supabase
            .from('liuyao_sessions')
            .select('reading_snapshot')
            .eq('id', session_id)
            .eq('user_id', user.id)
            .maybeSingle(),
          !history.length
            ? supabase
                .from('liuyao_messages')
                .select('role,content')
                .eq('session_id', session_id)
                .eq('user_id', user.id)
                .order('created_at', { ascending: true })
                .limit(40)
            : Promise.resolve({ data: null })
        ]);
        const snapshot = sessionRow?.reading_snapshot as { ai_report?: string } | null;
        anchor = extractAnchor(sanitizeFirstReport(snapshot?.ai_report ?? ''));
        if (!history.length) {
          history = (msgRows ?? []).filter(r => r.role === 'user' || r.role === 'assistant');
        }
      }
    }

    // 4. 客户端传入的 first_report 仅经清洗截断后作为前置 assistant 对话历史传入，不写入 system anchor
    const clientReportSummary = !anchor ? extractAnchor(sanitizeFirstReport(first_report)) : '';
    const effectiveHistory: ConversationTurn[] = clientReportSummary
      ? [{ role: 'assistant', content: clientReportSummary }, ...history]
      : history;

    // 5. 知识库检索（与首解同一套）
    const bundle = retrieveKnowledge({
      question,
      reading,
      lang: lang === 'en' ? 'en' : 'zh'
    });
    const { block } = buildKnowledgeBlock(bundle);

    // 6. messages：预算 8000 字符
    const { messages: llmMessages } = buildFollowUpMessages({
      history: effectiveHistory,
      question,
      budgetChars: 8000
    });

    // 7. 追问心法与提示词
    const followUpRule = activeSkill.followUpInstruction
      ? activeSkill.followUpInstruction
          .replace('{{PRIMARY_HEX}}', p.nameZh)
          .replace('{{TRANSFORMED_HEX}}', t ? t.nameZh : '纯静无变')
      : `【追问答疑宗纲】
你正在针对此卦解答求问者的进一步追问。
1. 严禁更换原卦象数理与卦名，严禁另起新卦；
2. 紧扣原卦之动爻与用神在月日生克下的演进态势，直接犀利切中问题核心；
3. 给出切实的具体时间窗（如应期月日、出空之时）或行动抉择指引。`;

    const langInstruction = lang === 'en' ? 'Please respond fluently in English.' : '请使用地道典雅的中文易学风格作答。';

    // 8. 组装 System Instruction
    const systemInstruction = buildLiuYaoSystem({
      lang: lang === 'en' ? 'en' : 'zh',
      skillInstruction: activeSkill.systemInstruction,
      snapshot: buildHexSnapshot(reading, lang),
      block,
      yongShenNote: `用神判定：${bundle.yongShen.reason}`,
      imageryNote: lang === 'en' ? undefined : buildImagerySnapshot(reading, bundle.yongShen.primary),
      anchor,
      extraPrompt: `${followUpRule}\n\n${langInstruction}`
    });

    const tracker = createReadingUsageTracker(spend.userId, 'liuyao', 'follow_up', req.signal);
    const encoder = new TextEncoder();
    let fullResponseText = '';

    const stream = new ReadableStream({
      async start(controller) {
        try {
          for await (const chunk of tracker.track(
            streamLLM({
              systemInstruction,
              messages: llmMessages,
              temperature: 0.7,
              maxContextChars: 24000
            })
          )) {
            fullResponseText += chunk;
            const data = JSON.stringify({ text: chunk });
            controller.enqueue(encoder.encode(`data: ${data}\n\n`));
          }

          // 流结束后审计
          if (bundle) {
            const audit = auditLiuYaoReport(fullResponseText, {
              allowedRefs: bundle.hits.map(h => h.ref),
              reading,
              lang: lang === 'en' ? 'en' : 'zh'
            });
            if (!audit.ok) {
              console.warn('[liuyao-guard][follow-up]', audit.issues);
            }
          }

          controller.enqueue(encoder.encode('data: [DONE]\n\n'));
          controller.close();
          tracker.complete();
        } catch (err: unknown) {
          const errMsg = err instanceof Error ? err.message : '追问解卦异常';
          controller.enqueue(
            encoder.encode(`data: ${JSON.stringify({ error: errMsg })}\n\n`)
          );
          controller.close();
        }
      }
    });

    return new Response(stream, {
      headers: {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache, no-transform',
        'Connection': 'keep-alive'
      }
    });
  } catch (err: unknown) {
    const errMsg = err instanceof Error ? err.message : '服务器内部错误';
    return new Response(JSON.stringify({ error: errMsg }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' }
    });
  }
}
