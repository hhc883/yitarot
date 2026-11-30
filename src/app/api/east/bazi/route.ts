import { NextRequest } from 'next/server';
import { calculateBaZi } from '@/lib/metaphysics/bazi';
import { parseBaziBirthInput } from '@/lib/metaphysics/bazi-input';
import { streamBaziReading, BaziAiRequest } from '@/lib/metaphysics/east-ai';
import { verifyReadingSpend, pointsErrorResponse } from '@/lib/points/server';
import { createReadingUsageTracker } from '@/lib/llm/reading-usage';

export async function POST(req: NextRequest) {
  try {
    let body: BaziAiRequest;
    try {
      body = (await req.json()) as BaziAiRequest;
    } catch {
      return new Response(JSON.stringify({ error: '请求体格式无效' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' }
      });
    }

    const birth = parseBaziBirthInput(body);
    if (!birth) {
      const msg =
        (body as { lang?: unknown } | null)?.lang === 'en'
          ? 'Invalid birth date or time parameters'
          : '出生日期时间参数无效';
      return new Response(JSON.stringify({ error: msg }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' }
      });
    }

    // 积分校验：确认本次测算已完成扣分（服务端二次防线）
    const spend = await verifyReadingSpend(body.points_ref);
    if (!spend.ok) return pointsErrorResponse(spend.status);

    const baziData = calculateBaZi(
      birth.year,
      birth.month,
      birth.day,
      birth.hour,
      birth.minute,
      { gender: birth.gender, sect: birth.sect }
    );

    const normalizedReq: BaziAiRequest = {
      ...body,
      year: birth.year,
      month: birth.month,
      day: birth.day,
      hour: birth.hour,
      minute: birth.minute,
      gender: birth.gender,
    };

    const tracker = createReadingUsageTracker(spend.userId, 'bazi', 'reading', req.signal);
    const encoder = new TextEncoder();
    const stream = new ReadableStream({
      async start(controller) {
        try {
          for await (const chunk of tracker.track(streamBaziReading(baziData, normalizedReq))) {
            const data = JSON.stringify({ text: chunk });
            controller.enqueue(encoder.encode(`data: ${data}\n\n`));
          }
          controller.enqueue(encoder.encode('data: [DONE]\n\n'));
          controller.close();
          tracker.complete();
        } catch (err: unknown) {
          const errMsg = err instanceof Error ? err.message : '推演过程异常';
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
