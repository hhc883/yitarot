import { NextRequest } from 'next/server';
import { calculateBaZi } from '@/lib/metaphysics/bazi';
import { parseBaziBirthInput } from '@/lib/metaphysics/bazi-input';
import { parseOptionalBaziPastExperiences } from '@/lib/metaphysics/bazi-past-experiences';
import { streamBaziReading, BaziAiRequest } from '@/lib/metaphysics/east-ai';
import { auditBaziV2Report, type BaziAdjudicationBundle } from '@/lib/kb-v2/bazi';
import { verifyReadingSpend, pointsErrorResponse } from '@/lib/points/server';
import { createReadingUsageTracker } from '@/lib/llm/reading-usage';
import {
  BAZI_PRIMARY_QUESTION_MAX_CHARS,
  getBaziPrimaryScopeMessage,
  isBaziQuestionBlockedBeforeModel,
  parseOptionalBaziQuestion,
} from '@/lib/llm/bazi-scoped-question';

export async function POST(req: NextRequest) {
  try {
    let body: BaziAiRequest;
    try {
      const parsed = await req.json();
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        return new Response(JSON.stringify({ error: '请求体格式无效' }), {
          status: 400,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      body = parsed as BaziAiRequest;
    } catch {
      return new Response(JSON.stringify({ error: '请求体格式无效' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    const isEn = body.lang === 'en';
    const birth = parseBaziBirthInput(body);
    if (!birth) {
      const msg = isEn
        ? 'Invalid birth date or time parameters'
        : '出生日期时间参数无效';
      return new Response(JSON.stringify({ error: msg }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    const parsedQuestion = parseOptionalBaziQuestion(
      body.question,
      BAZI_PRIMARY_QUESTION_MAX_CHARS,
      isEn,
      { zh: '提问内容', en: 'Question' }
    );
    if (!parsedQuestion.ok) {
      return new Response(JSON.stringify({ error: parsedQuestion.error }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    const parsedPastExperiences = parseOptionalBaziPastExperiences(
      body.pastExperiences,
      isEn
    );
    if (!parsedPastExperiences.ok) {
      return new Response(JSON.stringify({ error: parsedPastExperiences.error }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    // 积分校验：确认本次测算已完成扣分（服务端二次防线）
    const spend = await verifyReadingSpend(body.points_ref);
    if (!spend.ok) return pointsErrorResponse(spend.status);

    const scopedQuestion = parsedQuestion.value;
    if (scopedQuestion && isBaziQuestionBlockedBeforeModel(scopedQuestion)) {
      const scopeMessage = getBaziPrimaryScopeMessage(isEn);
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

    const normalizedReq: BaziAiRequest = {
      ...body,
      year: birth.year,
      month: birth.month,
      day: birth.day,
      hour: birth.hour,
      minute: birth.minute,
      gender: birth.gender,
      sect: birth.sect,
      longitude: birth.longitude,
      timezoneOffset: birth.timezoneOffset,
      useTrueSolarTime: birth.useTrueSolarTime,
      birthPlace: birth.birthPlace,
      question: scopedQuestion,
      pastExperiences: parsedPastExperiences.value,
    };

    const v2Lang = isEn ? 'en' : 'zh';
    let v2Bundle: BaziAdjudicationBundle | null = null;
    let scopeBlocked = false;
    const tracker = createReadingUsageTracker(spend.userId, 'bazi', 'reading', req.signal);
    const encoder = new TextEncoder();
    const stream = new ReadableStream({
      async start(controller) {
        try {
          let fullReportText = '';
          for await (const chunk of tracker.track(
            streamBaziReading(baziData, normalizedReq, {
              onV2Bundle: (b) => {
                v2Bundle = b;
              },
              onScopeBlocked: () => {
                scopeBlocked = true;
              },
            })
          )) {
            fullReportText += chunk;
            const data = JSON.stringify({ text: chunk });
            controller.enqueue(encoder.encode(`data: ${data}\n\n`));
          }
          if (!scopeBlocked && v2Bundle) {
            const audit = auditBaziV2Report(fullReportText, v2Bundle, v2Lang);
            const relevantIssues = scopedQuestion
              ? audit.issues.filter((i) => i.type !== 'missing_section')
              : audit.issues;
            if (!audit.ok || relevantIssues.length > 0) {
              console.warn('[bazi-v2-guard]', relevantIssues);
            }
          }
          controller.enqueue(encoder.encode('data: [DONE]\n\n'));
          controller.close();
          if (!scopeBlocked) {
            tracker.complete();
          }
        } catch (err: unknown) {
          const errMsg = err instanceof Error ? err.message : '推演过程异常';
          controller.enqueue(
            encoder.encode(`data: ${JSON.stringify({ error: errMsg })}\n\n`)
          );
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
  } catch (err: unknown) {
    const errMsg = err instanceof Error ? err.message : '服务器内部错误';
    return new Response(JSON.stringify({ error: errMsg }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }
}
