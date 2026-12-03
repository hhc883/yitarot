import { NextRequest } from 'next/server';
import { streamLiuYaoReading, LiuYaoAiRequest } from '@/lib/metaphysics/east-ai';
import { normalizeIChingReading } from '@/lib/metaphysics/iching';
import { verifyReadingSpend, pointsErrorResponse } from '@/lib/points/server';
import { auditLiuYaoV2Report, type AdjudicationBundle } from '@/lib/kb-v2/liuyao';
import { createReadingUsageTracker } from '@/lib/llm/reading-usage';

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as LiuYaoAiRequest;

    if (!body.question || !body.reading) {
      return new Response(JSON.stringify({ error: '缺少问题或卦象数据' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' }
      });
    }

    // 积分校验：确认本次测算已完成扣分（服务端二次防线）
    const spend = await verifyReadingSpend(body.points_ref);
    if (!spend.ok) return pointsErrorResponse(spend.status);

    // 以爻线查表结果为准：客户端传来的卦名 / 卦符 / 卦辞一律丢弃，按 6 条爻线重建
    let request: LiuYaoAiRequest;
    try {
      request = { ...body, reading: normalizeIChingReading(body.reading) };
    } catch {
      return new Response(JSON.stringify({ error: '卦象爻线数据无效' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' }
      });
    }

    const tracker = createReadingUsageTracker(spend.userId, 'liuyao', 'reading', req.signal);
    const encoder = new TextEncoder();
    let fullReportText = '';

    const stream = new ReadableStream({
      async start(controller) {
        try {
          let v2Bundle: AdjudicationBundle | undefined;

          for await (const chunk of tracker.track(
            streamLiuYaoReading(request, {
              onV2Bundle: (b) => {
                v2Bundle = b;
              }
            })
          )) {
            fullReportText += chunk;
            const data = JSON.stringify({ text: chunk });
            controller.enqueue(encoder.encode(`data: ${data}\n\n`));
          }

          // 流结束后审计
          if (v2Bundle) {
            const lang = request.lang === 'en' ? 'en' : 'zh';
            const audit = auditLiuYaoV2Report(fullReportText, v2Bundle, lang);
            if (!audit.ok || audit.issues.some((i) => i.severity === 'warn')) {
              console.warn('[liuyao-v2-guard]', {
                route: v2Bundle.facts.route.topic,
                issues: audit.issues,
              });
            }
          }

          controller.enqueue(encoder.encode('data: [DONE]\n\n'));
          controller.close();
          tracker.complete();
        } catch (err: unknown) {
          const errMsg = err instanceof Error ? err.message : '解卦过程异常';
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
