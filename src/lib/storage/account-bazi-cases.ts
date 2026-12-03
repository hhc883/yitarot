import type { ReadingCaseDraft, SavedReading } from '@/lib/storage/reading-history';

const BAZI_CASES_ENDPOINT = '/api/account/bazi-cases';

export class AccountBaziCaseError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'AccountBaziCaseError';
    this.status = status;
  }
}

export function createBaziCaseId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `bazi_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}

export function mergeSavedReadings(
  localCases: SavedReading[],
  cloudCases: SavedReading[]
): SavedReading[] {
  const byId = new Map<string, SavedReading>();
  for (const item of localCases) {
    byId.set(item.id, item);
  }
  for (const item of cloudCases) {
    byId.set(item.id, item);
  }
  return Array.from(byId.values()).sort(
    (a, b) => (new Date(b.timestamp).getTime() || 0) - (new Date(a.timestamp).getTime() || 0)
  );
}

/**
 * Fetch a single signed-in user's BaZi case from cloud storage by id.
 * Returns null if unauthenticated, not found, or unavailable.
 */
export async function getAccountBaziCase(id: string): Promise<SavedReading | null> {
  const cleanId = id.trim();
  if (!cleanId) return null;

  try {
    const res = await fetch(`${BAZI_CASES_ENDPOINT}?id=${encodeURIComponent(cleanId)}`, {
      cache: 'no-store',
    });
    if (!res.ok) {
      return null;
    }
    const data = (await res.json()) as { case?: SavedReading | null };
    return data.case ?? null;
  } catch {
    return null;
  }
}

/**
 * List all cloud-saved BaZi cases for the current signed-in user.
 * Returns an empty array when unauthenticated (401).
 */
export async function listAccountBaziCases(): Promise<SavedReading[]> {
  const res = await fetch(BAZI_CASES_ENDPOINT, { cache: 'no-store' });
  if (res.status === 401) {
    return [];
  }
  if (!res.ok) {
    const data = (await res.json().catch(() => ({}))) as { error?: string };
    throw new AccountBaziCaseError(data.error || 'Failed to load cloud BaZi cases', res.status);
  }
  const data = (await res.json()) as { cases?: SavedReading[] };
  return Array.isArray(data.cases) ? data.cases : [];
}

/**
 * Manually save or update a BaZi case in the signed-in user's cloud storage.
 * Passing the same `id` updates the existing case without creating duplicates.
 */
export async function saveAccountBaziCase(
  reading: ReadingCaseDraft & { id?: string }
): Promise<SavedReading> {
  const res = await fetch(BAZI_CASES_ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(reading),
  });

  if (!res.ok) {
    const data = (await res.json().catch(() => ({}))) as { error?: string };
    throw new AccountBaziCaseError(data.error || 'Failed to save cloud BaZi case', res.status);
  }

  const data = (await res.json()) as { case?: SavedReading };
  if (!data.case) {
    throw new AccountBaziCaseError('Invalid cloud save response', 500);
  }
  return data.case;
}

/**
 * Delete a cloud-saved BaZi case by id for the current signed-in user.
 */
export async function deleteAccountBaziCase(id: string): Promise<void> {
  const cleanId = id.trim();
  if (!cleanId) return;

  const res = await fetch(`${BAZI_CASES_ENDPOINT}?id=${encodeURIComponent(cleanId)}`, {
    method: 'DELETE',
  });

  if (!res.ok && res.status !== 404) {
    const data = (await res.json().catch(() => ({}))) as { error?: string };
    throw new AccountBaziCaseError(data.error || 'Failed to delete cloud BaZi case', res.status);
  }
}
