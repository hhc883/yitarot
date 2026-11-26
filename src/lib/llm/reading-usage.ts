import 'server-only';
import { AsyncLocalStorage } from 'node:async_hooks';
import { after } from 'next/server';
import { getSupabaseAdminClient } from '@/lib/supabase/admin';

// Server-only module: uses node:async_hooks, next/server after(), and Supabase admin client.

const KNOWN_MODULES = new Set([
  'tarot',
  'bazi',
  'liuyao',
  'meihua',
  'qimen',
  'liuren',
  'ziwei',
]);

interface ReadingUsageContext {
  providerCompleted: boolean;
}

const readingUsageStorage = new AsyncLocalStorage<ReadingUsageContext>();

function normalizeModule(module: unknown): string | null {
  if (typeof module !== 'string') return null;
  return KNOWN_MODULES.has(module) ? module : null;
}

/**
 * Marks the current request's LLM provider stream as having completed normally.
 * Called by provider adapters inside the AsyncLocalStorage context established by track().
 */
export function markReadingModelComplete(): void {
  const ctx = readingUsageStorage.getStore();
  if (ctx) {
    ctx.providerCompleted = true;
  }
}

/**
 * Clears provider completion when model output fails validation or falls back locally.
 */
export function discardReadingModelCompletion(): void {
  const ctx = readingUsageStorage.getStore();
  if (ctx) {
    ctx.providerCompleted = false;
  }
}

export interface ReadingUsageTracker {
  track(chunks: AsyncIterable<string>): AsyncGenerator<string>;
  complete(): void;
}

/**
 * Creates a per-request reading usage tracker and synchronously registers a Next.js after()
 * callback to record 1 row in ai_reading_usage when provider completion, stream close,
 * and a non-aborted request signal are all satisfied.
 */
export function createReadingUsageTracker(
  userId: string,
  module: unknown,
  kind: 'reading' | 'follow_up',
  signal: AbortSignal
): ReadingUsageTracker {
  const ctx: ReadingUsageContext = { providerCompleted: false };
  const normalizedModule = normalizeModule(module);
  let streamCompleted = false;

  if (normalizedModule && userId) {
    after(async () => {
      if (!ctx.providerCompleted || !streamCompleted || signal.aborted) {
        return;
      }

      try {
        const admin = getSupabaseAdminClient();
        if (!admin) {
          return;
        }

        const { error } = await admin.from('ai_reading_usage').insert({
          user_id: userId,
          module: normalizedModule,
          kind,
          completed_at: new Date().toISOString(),
        });
        if (error) {
          console.error('[reading-usage] insert failed', error.code ?? 'UNKNOWN');
        }
      } catch (err: unknown) {
        const code =
          err &&
          typeof err === 'object' &&
          'code' in err &&
          typeof (err as { code?: unknown }).code === 'string'
            ? (err as { code: string }).code
            : 'UNKNOWN';
        console.error('[reading-usage] insert error', code);
      }
    });
  }

  async function* track(chunks: AsyncIterable<string>): AsyncGenerator<string> {
    const iterator = chunks[Symbol.asyncIterator]();
    let finished = false;
    try {
      while (true) {
        const result = await readingUsageStorage.run(ctx, () => iterator.next());
        if (result.done) {
          finished = true;
          break;
        }
        yield result.value;
      }
    } finally {
      if (!finished && typeof iterator.return === 'function') {
        await readingUsageStorage.run(ctx, () => iterator.return!());
      }
    }
  }

  function complete(): void {
    streamCompleted = true;
  }

  return { track, complete };
}
