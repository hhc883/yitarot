import { NextRequest } from 'next/server';
import { streamTarotReading } from '@/lib/tarot/ai-interpreter';
import { normalizeTarotReadRequest, TarotValidationError } from '@/lib/tarot/normalize';
import { verifyReadingSpend, pointsErrorResponse } from '@/lib/points/server';
import { createReadingUsageTracker } from '@/lib/llm/reading-usage';

export async function POST(req: NextRequest) {
  try {
    let rawBody: unknown;
    try {
      rawBody = await req.json();
    } catch {
      return new Response(JSON.stringify({ error: '请求体 JSON 格式无效' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' }
      });
    }

    // 积分校验前先完成服务端参数规范化与严格校验
    let normalized;
    try {
      normalized = normalizeTarotReadRequest(rawBody);
    } catch (err: unknown) {
      const msg =
        err instanceof TarotValidationError ? err.message : '请求参数无效';
      return new Response(JSON.stringify({ error: msg }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' }
      });
    }

    // 积分校验：确认本次测算已完成扣分（服务端二次防线）
    const spend = await verifyReadingSpend(normalized.points_ref);
    if (!spend.ok) return pointsErrorResponse(spend.status);

    const tracker = createReadingUsageTracker(spend.userId, 'tarot', 'reading', req.signal);
    const encoder = new TextEncoder();
    const stream = new ReadableStream({
      async start(controller) {
        try {
          for await (const chunk of tracker.track(streamTarotReading(normalized))) {
            const data = JSON.stringify({ text: chunk });
            controller.enqueue(encoder.encode(`data: ${data}\n\n`));
          }
          controller.enqueue(encoder.encode('data: [DONE]\n\n'));
          controller.close();
          tracker.complete();
        } catch (err: unknown) {
          const errMsg = err instanceof Error ? err.message : '解读过程异常';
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
