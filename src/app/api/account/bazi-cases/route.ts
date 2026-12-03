import { NextRequest } from 'next/server';
import { createSupabaseServerClient, getSupabaseUser } from '@/lib/supabase/server';
import { parseBaziBirthInput } from '@/lib/metaphysics/bazi-input';
import { BAZI_PAST_EXPERIENCES_MAX } from '@/lib/metaphysics/bazi-past-experiences';
import type { SavedReading } from '@/lib/storage/reading-history';

interface BaziCaseRow {
  id: string;
  user_id: string;
  title: string;
  question: string | null;
  summary: string;
  full_content: string;
  bazi_input: unknown;
  past_experiences: string | null;
  chat_history: unknown;
  created_at: string;
  updated_at: string;
}

const SELECT_COLUMNS =
  'id, user_id, title, question, summary, full_content, bazi_input, past_experiences, chat_history, created_at, updated_at';

function sanitizeChatHistory(
  raw: unknown
): NonNullable<SavedReading['chatHistory']> {
  if (!Array.isArray(raw)) return [];
  const turns: NonNullable<SavedReading['chatHistory']> = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const record = item as Record<string, unknown>;
    if (
      (record.role === 'user' || record.role === 'assistant') &&
      typeof record.text === 'string' &&
      record.text.trim().length > 0
    ) {
      turns.push({
        role: record.role,
        text: record.text,
        ...(typeof record.timestamp === 'string' ? { timestamp: record.timestamp } : {}),
      });
    }
  }
  return turns;
}

function mapBaziCaseRow(row: BaziCaseRow): SavedReading {
  const parsedInput = parseBaziBirthInput(row.bazi_input, { defaultMissing: false });
  const chatHistory = sanitizeChatHistory(row.chat_history);
  const pastExperiences =
    typeof row.past_experiences === 'string' && row.past_experiences.trim().length > 0
      ? row.past_experiences.trim()
      : undefined;

  return {
    id: row.id,
    type: 'bazi',
    title: row.title,
    ...(row.question ? { question: row.question } : {}),
    timestamp: row.updated_at || row.created_at,
    summary: row.summary || '',
    fullContent: row.full_content,
    ...(parsedInput ? { baziInput: parsedInput } : {}),
    ...(pastExperiences ? { pastExperiences } : {}),
    ...(chatHistory.length > 0 ? { chatHistory } : {}),
  };
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'private, no-store',
    },
  });
}

export async function GET(req: NextRequest) {
  const user = await getSupabaseUser();
  if (!user) {
    return jsonResponse({ error: 'unauthenticated' }, 401);
  }

  const { searchParams } = new URL(req.url);
  const caseId = searchParams.get('id')?.trim();
  const supabase = await createSupabaseServerClient();

  if (caseId) {
    const { data, error } = await supabase
      .from('bazi_cases')
      .select(SELECT_COLUMNS)
      .eq('id', caseId)
      .eq('user_id', user.id)
      .maybeSingle();

    if (error) {
      console.error('[api/account/bazi-cases] GET single failed', error.code ?? 'unknown');
      return jsonResponse({ error: 'load_failed' }, 500);
    }
    if (!data) {
      return jsonResponse({ error: 'case_not_found' }, 404);
    }

    return jsonResponse({ case: mapBaziCaseRow(data as BaziCaseRow) });
  }

  const { data, error } = await supabase
    .from('bazi_cases')
    .select(SELECT_COLUMNS)
    .eq('user_id', user.id)
    .order('updated_at', { ascending: false })
    .limit(100);

  if (error) {
    console.error('[api/account/bazi-cases] GET list failed', error.code ?? 'unknown');
    return jsonResponse({ error: 'load_failed' }, 500);
  }

  return jsonResponse({
    cases: ((data ?? []) as BaziCaseRow[]).map(mapBaziCaseRow),
  });
}

export async function POST(req: NextRequest) {
  const user = await getSupabaseUser();
  if (!user) {
    return jsonResponse({ error: 'unauthenticated' }, 401);
  }

  let body: Record<string, unknown>;
  try {
    const parsed = await req.json();
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return jsonResponse({ error: 'invalid_payload' }, 400);
    }
    body = parsed as Record<string, unknown>;
  } catch {
    return jsonResponse({ error: 'invalid_json' }, 400);
  }

  const title = typeof body.title === 'string' ? body.title.trim().slice(0, 120) : '';
  const fullContent = typeof body.fullContent === 'string' ? body.fullContent : '';
  if (!title || !fullContent.trim()) {
    return jsonResponse({ error: 'title_and_content_required' }, 400);
  }

  const rawId = typeof body.id === 'string' ? body.id.trim() : '';
  if (rawId.length > 128) {
    return jsonResponse({ error: 'invalid_id' }, 400);
  }
  const caseId = rawId || crypto.randomUUID();

  let baziInput = null;
  if (body.baziInput !== undefined && body.baziInput !== null) {
    baziInput = parseBaziBirthInput(body.baziInput, { defaultMissing: false });
    if (!baziInput) {
      return jsonResponse({ error: 'invalid_bazi_input' }, 400);
    }
  }

  let pastExperiences: string | null = null;
  if (body.pastExperiences !== undefined && body.pastExperiences !== null) {
    if (typeof body.pastExperiences !== 'string') {
      return jsonResponse({ error: 'invalid_past_experiences' }, 400);
    }
    const trimmed = body.pastExperiences.trim();
    if (trimmed.length > BAZI_PAST_EXPERIENCES_MAX) {
      return jsonResponse({ error: 'invalid_past_experiences' }, 400);
    }
    pastExperiences = trimmed.length > 0 ? trimmed : null;
  }

  const question =
    typeof body.question === 'string' && body.question.trim().length > 0
      ? body.question.trim().slice(0, 500)
      : null;
  const summary = typeof body.summary === 'string' ? body.summary.slice(0, 500) : '';
  const chatHistory = sanitizeChatHistory(body.chatHistory);
  const nowIso = new Date().toISOString();

  const supabase = await createSupabaseServerClient();

  const { data, error } = await supabase
    .from('bazi_cases')
    .upsert(
      {
        id: caseId,
        user_id: user.id,
        title,
        question,
        summary,
        full_content: fullContent,
        bazi_input: baziInput,
        past_experiences: pastExperiences,
        chat_history: chatHistory,
        updated_at: nowIso,
      },
      { onConflict: 'user_id,id' }
    )
    .select(SELECT_COLUMNS)
    .single();

  if (error || !data) {
    console.error('[api/account/bazi-cases] POST upsert failed', error?.code ?? 'unknown');
    return jsonResponse({ error: 'save_failed' }, 500);
  }

  return jsonResponse({ case: mapBaziCaseRow(data as BaziCaseRow) });
}

export async function DELETE(req: NextRequest) {
  const user = await getSupabaseUser();
  if (!user) {
    return jsonResponse({ error: 'unauthenticated' }, 401);
  }

  const { searchParams } = new URL(req.url);
  const caseId = searchParams.get('id')?.trim();
  if (!caseId) {
    return jsonResponse({ error: 'missing_id' }, 400);
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase
    .from('bazi_cases')
    .delete()
    .eq('id', caseId)
    .eq('user_id', user.id);

  if (error) {
    console.error('[api/account/bazi-cases] DELETE failed', error.code ?? 'unknown');
    return jsonResponse({ error: 'delete_failed' }, 500);
  }

  return jsonResponse({ ok: true, id: caseId });
}
