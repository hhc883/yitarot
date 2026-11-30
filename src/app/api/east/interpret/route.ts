import { NextRequest } from 'next/server';
import { streamEastChartReading, type EastChartAiRequest } from '@/lib/metaphysics/east-ai';
import { verifyReadingSpend, pointsErrorResponse } from '@/lib/points/server';
import { createReadingUsageTracker } from '@/lib/llm/reading-usage';

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as EastChartAiRequest;

    if (!body.kind || !body.chartSummary) {
      return new Response(JSON.stringify({ error: '缺少排盘类型或盘面摘要数据' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    const spend = await verifyReadingSpend(body.points_ref);
    if (!spend.ok) return pointsErrorResponse(spend.status);

    const tracker = createReadingUsageTracker(spend.userId, body.kind, 'reading', req.signal);
    const encoder = new TextEncoder();
    const stream = new ReadableStream({
      async start(controller) {
        try {
          for await (const chunk of tracker.track(streamEastChartReading(body))) {
            const data = JSON.stringify({ text: chunk });
            controller.enqueue(encoder.encode(`data: ${data}\n\n`));
          }
          controller.enqueue(encoder.encode('data: [DONE]\n\n'));
          controller.close();
          tracker.complete();
        } catch (err: unknown) {
          const errMsg = err instanceof Error ? err.message : '推演过程异常';
          controller.enqueue(encoder.encode(`data: ${JSON.stringify({ error: errMsg })}\n\n`));
          controller.close();
        }
      },
    });

    return new Response(stream, {
      headers: {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache, no-transform',
        Connection: 'keep-alive',
      },
    });
  } catch (err: unknown) {
    const errMsg = err instanceof Error ? err.message : '服务器内部错误';
    return new Response(JSON.stringify({ error: errMsg }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }
}
