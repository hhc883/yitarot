'use client';

import { BAZI_CITY_PRESETS } from '@/lib/metaphysics/bazi-cities';
import { parseBaziBirthInput, type BaziBirthInput } from '@/lib/metaphysics/bazi-input';
import { BAZI_PAST_EXPERIENCES_MAX } from '@/lib/metaphysics/bazi-past-experiences';
import type { BaziFollowUpTurn } from './BaziFollowUp';

export const BAZI_PRIMARY_QUESTION_MAX = 500;
const DRAFT_KEY_PREFIX = 'yitarot:bazi:tab_draft:v2';

export interface BaziBirthFormState {
  primaryQuestion: string;
  pastExperiences: string;
  yearText: string;
  monthText: string;
  dayText: string;
  hourText: string;
  minuteText: string;
  gender: 'male' | 'female';
  sect: 1 | 2;
  selectedCityId: string;
}

export interface BaziReportDraftSnapshot {
  birthInput: BaziBirthInput;
  report: string;
  title?: string;
  question?: string;
  userQuestion?: string;
  pastExperiences?: string;
  summary?: string;
}

export interface BaziTabDraft {
  version: 2;
  sourceSessionId?: string;
  form: BaziBirthFormState;
  calculatedBirthInput: BaziBirthInput | null;
  selectedDaYunIdx: number;
  selectedLiuNianIdx: number;
  aiReport: string;
  activeReportPastExperiences?: string;
  reportInterrupted: boolean;
  reportError: string | null;
  reportDraftBase: BaziReportDraftSnapshot | null;
  followUpTurns: BaziFollowUpTurn[];
  pendingQuestion: string | null;
  streamingReply: string;
  followUpError: string | null;
  followUpInterrupted: boolean;
  savedCaseId?: string;
  savedCaseTitle?: string;
  scrollY: number;
  updatedAt: number;
}

export function getBaziDraftStorageKey(userId: string | null | undefined): string {
  const scope = userId ? `user:${userId}` : 'guest';
  return `${DRAFT_KEY_PREFIX}:${scope}`;
}

export function isValidGregorianDate(year: number, month: number, day: number): boolean {
  if (!Number.isInteger(year) || year < 1900 || year > 2100) return false;
  if (!Number.isInteger(month) || month < 1 || month > 12) return false;
  if (!Number.isInteger(day) || day < 1 || day > 31) return false;
  const maxDay = new Date(year, month, 0).getDate();
  return day <= maxDay;
}

export function parseDateFromForm(form: Pick<BaziBirthFormState, 'yearText' | 'monthText' | 'dayText'>): {
  year: number;
  month: number;
  day: number;
} | null {
  if (!form.yearText.trim() || !form.monthText.trim() || !form.dayText.trim()) {
    return null;
  }
  const year = Number(form.yearText);
  const month = Number(form.monthText);
  const day = Number(form.dayText);
  if (!isValidGregorianDate(year, month, day)) return null;
  return { year, month, day };
}

export function parseHourFromForm(hourText: string): number | null {
  const trimmed = hourText.trim();
  if (!trimmed) return null;
  const n = Number(trimmed);
  if (!Number.isInteger(n) || n < 0 || n > 23) return null;
  return n;
}

export function parseMinuteFromForm(minuteText: string): number | null {
  const trimmed = minuteText.trim();
  if (!trimmed) return null;
  const n = Number(trimmed);
  if (!Number.isInteger(n) || n < 0 || n > 59) return null;
  return n;
}

export function buildRawBirthInput(params: {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  gender: 'male' | 'female';
  sect: 1 | 2;
  cityId: string;
  isEn: boolean;
}): BaziBirthInput {
  const city = BAZI_CITY_PRESETS.find((c) => c.id === params.cityId);
  return {
    year: params.year,
    month: params.month,
    day: params.day,
    hour: params.hour,
    minute: params.minute,
    gender: params.gender,
    sect: params.sect,
    ...(city
      ? {
          longitude: city.longitude,
          timezoneOffset: city.timezoneOffset,
          useTrueSolarTime: true,
          birthPlace: params.isEn ? city.nameEn : city.nameZh,
        }
      : {}),
  };
}

export function resolveCityIdFromBirthInput(input: BaziBirthInput | null): string {
  if (!input || input.longitude === undefined) return '';
  const matched = BAZI_CITY_PRESETS.find((c) => Math.abs(c.longitude - input.longitude!) < 0.05);
  return matched?.id ?? '';
}

export function areBirthInputsEqual(a: BaziBirthInput | null, b: BaziBirthInput | null): boolean {
  if (!a || !b) return false;
  return (
    a.year === b.year &&
    a.month === b.month &&
    a.day === b.day &&
    a.hour === b.hour &&
    a.minute === b.minute &&
    a.gender === b.gender &&
    a.sect === b.sect &&
    Boolean(a.useTrueSolarTime) === Boolean(b.useTrueSolarTime) &&
    (a.longitude ?? null) === (b.longitude ?? null) &&
    (a.timezoneOffset ?? null) === (b.timezoneOffset ?? null)
  );
}

export function createEmptyFormState(): BaziBirthFormState {
  return {
    primaryQuestion: '',
    pastExperiences: '',
    yearText: '',
    monthText: '',
    dayText: '',
    hourText: '',
    minuteText: '',
    gender: 'male',
    sect: 2,
    selectedCityId: '',
  };
}

function sanitizeTurns(raw: unknown): BaziFollowUpTurn[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter(
    (item): item is BaziFollowUpTurn =>
      Boolean(item) &&
      typeof item === 'object' &&
      ((item as BaziFollowUpTurn).role === 'user' || (item as BaziFollowUpTurn).role === 'assistant') &&
      typeof (item as BaziFollowUpTurn).text === 'string' &&
      (item as BaziFollowUpTurn).text.trim().length > 0
  );
}

export function loadBaziTabDraft(userId: string | null | undefined): BaziTabDraft | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.sessionStorage.getItem(getBaziDraftStorageKey(userId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<BaziTabDraft>;
    if (!parsed || parsed.version !== 2 || !parsed.form || typeof parsed.form !== 'object') {
      return null;
    }

    const f = parsed.form as Partial<BaziBirthFormState>;
    const form: BaziBirthFormState = {
      primaryQuestion:
        typeof f.primaryQuestion === 'string'
          ? f.primaryQuestion.slice(0, BAZI_PRIMARY_QUESTION_MAX)
          : '',
      pastExperiences:
        typeof f.pastExperiences === 'string'
          ? f.pastExperiences.slice(0, BAZI_PAST_EXPERIENCES_MAX)
          : '',
      yearText: typeof f.yearText === 'string' ? f.yearText : '',
      monthText: typeof f.monthText === 'string' ? f.monthText : '',
      dayText: typeof f.dayText === 'string' ? f.dayText : '',
      hourText: typeof f.hourText === 'string' ? f.hourText : '',
      minuteText: typeof f.minuteText === 'string' ? f.minuteText : '',
      gender: f.gender === 'female' ? 'female' : 'male',
      sect: f.sect === 1 ? 1 : 2,
      selectedCityId: typeof f.selectedCityId === 'string' ? f.selectedCityId : '',
    };

    const calculatedBirthInput = parsed.calculatedBirthInput
      ? parseBaziBirthInput(parsed.calculatedBirthInput, { defaultMissing: false })
      : null;

    let reportDraftBase: BaziReportDraftSnapshot | null = null;
    if (parsed.reportDraftBase && typeof parsed.reportDraftBase === 'object') {
      const base = parsed.reportDraftBase as Partial<BaziReportDraftSnapshot>;
      const baseBirth = parseBaziBirthInput(base.birthInput, { defaultMissing: false });
      if (baseBirth && typeof base.report === 'string' && base.report.trim().length > 0) {
        const basePastExperiences =
          typeof base.pastExperiences === 'string'
            ? base.pastExperiences.trim().slice(0, BAZI_PAST_EXPERIENCES_MAX)
            : '';
        reportDraftBase = {
          birthInput: baseBirth,
          report: base.report,
          ...(typeof base.title === 'string' ? { title: base.title } : {}),
          ...(typeof base.question === 'string' ? { question: base.question } : {}),
          ...(typeof base.userQuestion === 'string' ? { userQuestion: base.userQuestion } : {}),
          ...(basePastExperiences ? { pastExperiences: basePastExperiences } : {}),
          ...(typeof base.summary === 'string' ? { summary: base.summary } : {}),
        };
      }
    }

    const activeReportPastExperiences =
      typeof parsed.activeReportPastExperiences === 'string'
        ? parsed.activeReportPastExperiences.trim().slice(0, BAZI_PAST_EXPERIENCES_MAX)
        : '';

    return {
      version: 2,
      ...(typeof parsed.sourceSessionId === 'string' && parsed.sourceSessionId
        ? { sourceSessionId: parsed.sourceSessionId }
        : {}),
      form,
      calculatedBirthInput,
      selectedDaYunIdx:
        typeof parsed.selectedDaYunIdx === 'number' && parsed.selectedDaYunIdx >= 0
          ? parsed.selectedDaYunIdx
          : 0,
      selectedLiuNianIdx:
        typeof parsed.selectedLiuNianIdx === 'number' && parsed.selectedLiuNianIdx >= 0
          ? parsed.selectedLiuNianIdx
          : 0,
      aiReport: typeof parsed.aiReport === 'string' ? parsed.aiReport : '',
      ...(activeReportPastExperiences ? { activeReportPastExperiences } : {}),
      reportInterrupted: Boolean(parsed.reportInterrupted),
      reportError: typeof parsed.reportError === 'string' ? parsed.reportError : null,
      reportDraftBase,
      followUpTurns: sanitizeTurns(parsed.followUpTurns),
      pendingQuestion: typeof parsed.pendingQuestion === 'string' ? parsed.pendingQuestion : null,
      streamingReply: typeof parsed.streamingReply === 'string' ? parsed.streamingReply : '',
      followUpError: typeof parsed.followUpError === 'string' ? parsed.followUpError : null,
      followUpInterrupted: Boolean(parsed.followUpInterrupted),
      ...(typeof parsed.savedCaseId === 'string' && parsed.savedCaseId
        ? { savedCaseId: parsed.savedCaseId }
        : {}),
      ...(typeof parsed.savedCaseTitle === 'string' && parsed.savedCaseTitle
        ? { savedCaseTitle: parsed.savedCaseTitle }
        : {}),
      scrollY: typeof parsed.scrollY === 'number' && parsed.scrollY >= 0 ? parsed.scrollY : 0,
      updatedAt: typeof parsed.updatedAt === 'number' ? parsed.updatedAt : Date.now(),
    };
  } catch {
    return null;
  }
}

export function saveBaziTabDraft(
  userId: string | null | undefined,
  draft: BaziTabDraft
): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.setItem(getBaziDraftStorageKey(userId), JSON.stringify(draft));
  } catch {
    // Ignore quota or private mode errors
  }
}

export function clearBaziTabDraft(userId: string | null | undefined): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.removeItem(getBaziDraftStorageKey(userId));
  } catch {
    // ignore
  }
}
