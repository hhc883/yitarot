'use client';

import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';
import {
  calculateBaZi,
  BaZiCalculationResult,
  ELEMENT_COLORS,
  STEMS_MAP,
  BRANCHES_MAP,
  getShiShen,
  SHISHEN_SHORT,
} from '@/lib/metaphysics/bazi';
import { parseBaziBirthInput, type BaziBirthInput } from '@/lib/metaphysics/bazi-input';
import { BAZI_CITY_PRESETS } from '@/lib/metaphysics/bazi-cities';
import { BAZI_PAST_EXPERIENCES_MAX } from '@/lib/metaphysics/bazi-past-experiences';
import { Sparkles, Compass, RotateCcw, Trash2, AlertCircle, Clock } from 'lucide-react';
import { usePointsGate } from '@/components/site/PointsGateProvider';
import { useUser } from '@/lib/auth/use-user';
import { MarkdownView } from '@/components/common/MarkdownView';
import { SaveCaseButton } from '@/components/common/SaveCaseButton';
import { getSavedReadings, type ReadingCaseDraft, type SavedReading } from '@/lib/storage/reading-history';
import { getAccountBaziCase } from '@/lib/storage/account-bazi-cases';
import { BaziBirthPicker } from './BaziBirthPicker';
import { BaziFollowUp, type BaziFollowUpTurn } from './BaziFollowUp';
import {
  BAZI_PRIMARY_QUESTION_MAX,
  areBirthInputsEqual,
  buildRawBirthInput,
  clearBaziTabDraft,
  createEmptyFormState,
  loadBaziTabDraft,
  parseDateFromForm,
  parseHourFromForm,
  parseMinuteFromForm,
  resolveCityIdFromBirthInput,
  saveBaziTabDraft,
  type BaziBirthFormState,
  type BaziReportDraftSnapshot,
  type BaziTabDraft,
} from './bazi-draft';

gsap.registerPlugin(useGSAP);

const DRAFT_FLUSH_INTERVAL_MS = 750;
const SAVED_SNAPSHOT_KEY_PREFIX = 'yitarot:bazi:saved_snapshot:v1';

interface SavedBaziSnapshot {
  caseId: string;
  title: string;
  fullContent: string;
  question: string;
  pastExperiences?: string;
  chatHistory: BaziFollowUpTurn[];
}

function getSavedSnapshotStorageKey(userId: string | null | undefined): string {
  const scope = userId ? `user:${userId}` : 'guest';
  return `${SAVED_SNAPSHOT_KEY_PREFIX}:${scope}`;
}

function loadSavedBaziSnapshot(userId: string | null | undefined): SavedBaziSnapshot | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.sessionStorage.getItem(getSavedSnapshotStorageKey(userId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SavedBaziSnapshot>;
    if (!parsed || typeof parsed.caseId !== 'string' || typeof parsed.fullContent !== 'string') {
      return null;
    }
    const pastExperiences =
      typeof parsed.pastExperiences === 'string'
        ? parsed.pastExperiences.trim().slice(0, BAZI_PAST_EXPERIENCES_MAX)
        : '';
    return {
      caseId: parsed.caseId,
      title: typeof parsed.title === 'string' ? parsed.title : '',
      fullContent: parsed.fullContent,
      question: typeof parsed.question === 'string' ? parsed.question : '',
      ...(pastExperiences ? { pastExperiences } : {}),
      chatHistory: Array.isArray(parsed.chatHistory) ? parsed.chatHistory : [],
    };
  } catch {
    return null;
  }
}

function saveSavedBaziSnapshot(
  userId: string | null | undefined,
  snapshot: SavedBaziSnapshot
): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.setItem(getSavedSnapshotStorageKey(userId), JSON.stringify(snapshot));
  } catch {
    // ignore storage errors
  }
}

function clearSavedBaziSnapshot(userId: string | null | undefined): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.removeItem(getSavedSnapshotStorageKey(userId));
  } catch {
    // ignore
  }
}

function formatLocalDateYmd(date = new Date()): string {
  const target = Number.isNaN(date.getTime()) ? new Date() : date;
  const y = target.getFullYear();
  const m = String(target.getMonth() + 1).padStart(2, '0');
  const d = String(target.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function truncateQuestionTitle(question: string, maxLen = 28): string {
  const normalized = question.replace(/\s+/g, ' ').trim();
  if (!normalized) return '';
  return normalized.length > maxLen ? `${normalized.slice(0, maxLen)}…` : normalized;
}

const SHISHEN_EN_MAP: Record<string, string> = {
  比肩: 'Friend',
  劫财: 'Rob Wealth',
  食神: 'Eating God',
  伤官: 'Hurting Officer',
  偏财: 'Indirect Wealth',
  正财: 'Direct Wealth',
  七杀: 'Seven Killings',
  正官: 'Direct Officer',
  偏印: 'Indirect Seal',
  正印: 'Direct Seal',
  元男: 'Day Master (M)',
  元女: 'Day Master (F)',
};

const SHISHEN_SHORT_EN_MAP: Record<string, string> = {
  比: 'F',
  劫: 'RW',
  食: 'EG',
  伤: 'HO',
  才: 'IW',
  财: 'DW',
  杀: '7K',
  官: 'DO',
  枭: 'IS',
  印: 'DS',
};

const CHANG_SHENG_EN_MAP: Record<string, string> = {
  长生: 'Birth',
  沐浴: 'Bath',
  冠带: 'Crown',
  临官: 'Prosperous',
  帝旺: 'Peak',
  衰: 'Decline',
  病: 'Sickness',
  死: 'Death',
  墓: 'Tomb',
  绝: 'Extinction',
  胎: 'Conception',
  养: 'Nurture',
};

const NAYIN_EN_MAP: Record<string, string> = {
  海中金: 'Sea Gold',
  炉中火: 'Furnace Fire',
  大林木: 'Forest Wood',
  路旁土: 'Roadside Earth',
  剑锋金: 'Sword Gold',
  山头火: 'Mountain Fire',
  涧下水: 'Stream Water',
  城头土: 'Wall Earth',
  白蜡金: 'Wax Gold',
  杨柳木: 'Willow Wood',
  泉中水: 'Spring Water',
  屋上土: 'Roof Earth',
  霹雳火: 'Thunder Fire',
  松柏木: 'Pine Wood',
  长流水: 'River Water',
  沙中金: 'Sand Gold',
  山下火: 'Foothill Fire',
  平地木: 'Plain Wood',
  壁上土: 'Mural Earth',
  金箔金: 'Foil Gold',
  覆灯火: 'Lamp Fire',
  天河水: 'Milky Way Water',
  大驿土: 'Post Road Earth',
  钗钏金: 'Hairpin Gold',
  桑柘木: 'Mulberry Wood',
  大溪水: 'Brook Water',
  沙中土: 'Desert Earth',
  天上火: 'Sky Fire',
  石榴木: 'Pomegranate Wood',
  大海水: 'Ocean Water',
};

const SHENSHA_EN_MAP: Record<string, string> = {
  天乙贵人: 'Tianyi Noble',
  天德贵人: 'Tiande Noble',
  德秀贵人: 'Dexiu Noble',
  文昌贵人: 'Wenchang Star',
  天厨贵人: 'Tianchu Star',
  福星贵人: 'Fuxing Noble',
  太极贵人: 'Taiji Noble',
  国印贵人: 'Guoyin Noble',
  将星: 'General Star',
  红艳: 'Hongyan',
  桃花: 'Peach Blossom',
  劫煞: 'Robbery Sha',
  灾煞: 'Calamity Sha',
  日马: 'Travel Horse',
  亡神: 'Lost Spirit',
  金舆: 'Golden Carriage',
  十恶大败: 'Ten Evils',
  孤鸾煞: 'Solitary Star',
};

const LIUYUE_TERM_EN_MAP: Record<string, string> = {
  立春: 'Lichun',
  惊蛰: 'Jingzhe',
  清明: 'Qingming',
  立夏: 'Lixia',
  芒种: 'Mangzhong',
  小暑: 'Xiaoshu',
  立秋: 'Liqiu',
  白露: 'Bailu',
  寒露: 'Hanlu',
  立冬: 'Lidong',
  大雪: 'Daxue',
  小寒: 'Xiaohan',
};

function formatGanZhiEn(gz: string | undefined): string {
  if (!gz) return '—';
  if (gz.length < 2) return STEMS_MAP[gz]?.pinyin ?? BRANCHES_MAP[gz]?.pinyin ?? gz;
  const g = STEMS_MAP[gz[0]]?.pinyin ?? gz[0];
  const z = BRANCHES_MAP[gz[1]]?.pinyin ?? gz[1];
  return `${g} ${z}`;
}

function formatBranchPairEn(pair: string | undefined): string {
  if (!pair) return '—';
  return Array.from(pair)
    .map((ch) => BRANCHES_MAP[ch]?.pinyin ?? ch)
    .join(' ');
}

function computeBaZiFromInput(input: BaziBirthInput): BaZiCalculationResult {
  return calculateBaZi(
    input.year,
    input.month,
    input.day,
    input.hour,
    input.minute,
    {
      gender: input.gender,
      sect: input.sect,
      longitude: input.longitude,
      timezoneOffset: input.timezoneOffset,
      useTrueSolarTime: input.useTrueSolarTime,
      birthPlace: input.birthPlace,
    }
  );
}

function isBirthSummaryQuestion(text: string | undefined): boolean {
  if (!text) return false;
  return text.startsWith('Birth: ') || text.startsWith('出生公历：');
}

function isDraftEffectivelyEmpty(draft: BaziTabDraft): boolean {
  const f = draft.form;
  return (
    !draft.sourceSessionId &&
    !draft.calculatedBirthInput &&
    !draft.aiReport &&
    !draft.activeReportPastExperiences &&
    !draft.reportInterrupted &&
    !draft.reportError &&
    !draft.reportDraftBase &&
    draft.followUpTurns.length === 0 &&
    !draft.pendingQuestion &&
    !draft.streamingReply &&
    !draft.followUpError &&
    !draft.savedCaseId &&
    !draft.savedCaseTitle &&
    !f.primaryQuestion &&
    !f.pastExperiences &&
    !f.yearText &&
    !f.monthText &&
    !f.dayText &&
    !f.hourText &&
    !f.minuteText &&
    f.gender === 'male' &&
    f.sect === 2 &&
    !f.selectedCityId
  );
}

export function BaziChartGsap({ lang = 'zh' }: { lang?: string }) {
  const isEn = lang === 'en';
  const containerRef = useRef<HTMLDivElement>(null);
  const chartBarsRef = useRef<HTMLDivElement>(null);
  const pillarsRef = useRef<HTMLDivElement>(null);

  const pointsGate = usePointsGate();
  const { loading: userLoading, user } = useUser();
  const accountUserId = user?.id ?? null;

  // 表单状态（默认空日期时间，主问题选填置顶）
  const [form, setForm] = useState<BaziBirthFormState>(createEmptyFormState);
  const [formError, setFormError] = useState<string | null>(null);

  // 已排盘的原始生辰快照与计算结果
  const [calculatedBirthInput, setCalculatedBirthInput] = useState<BaziBirthInput | null>(null);
  const [baziResult, setBaziResult] = useState<BaZiCalculationResult | null>(null);
  const [selectedDaYunIdx, setSelectedDaYunIdx] = useState(0);
  const [selectedLiuNianIdx, setSelectedLiuNianIdx] = useState(0);

  // AI 报告与追问状态
  const [aiReport, setAiReport] = useState<string>('');
  const [activeReportQuestion, setActiveReportQuestion] = useState<string>('');
  const [activeReportPastExperiences, setActiveReportPastExperiences] = useState<string>('');
  const [reportInterrupted, setReportInterrupted] = useState<boolean>(false);
  const [reportError, setReportError] = useState<string | null>(null);
  const [reportDraftBase, setReportDraftBase] = useState<BaziReportDraftSnapshot | null>(null);
  const [chartCreatedDate, setChartCreatedDate] = useState<string>('');
  const [savedCaseId, setSavedCaseId] = useState<string | undefined>(undefined);
  const [savedCaseTitle, setSavedCaseTitle] = useState<string | undefined>(undefined);
  const [savedSnapshot, setSavedSnapshot] = useState<SavedBaziSnapshot | null>(null);
  const [sourceSessionId, setSourceSessionId] = useState<string | undefined>(undefined);
  const [sessionLoadNotice, setSessionLoadNotice] = useState<string | null>(null);

  const [followUpTurns, setFollowUpTurns] = useState<BaziFollowUpTurn[]>([]);
  const [pendingQuestion, setPendingQuestion] = useState<string | null>(null);
  const [streamingReply, setStreamingReply] = useState<string>('');
  const [followUpError, setFollowUpError] = useState<string | null>(null);
  const [isFollowUpPending, setIsFollowUpPending] = useState<boolean>(false);
  const [reportKey, setReportKey] = useState<number>(0);
  const [isGeneratingAi, setIsGeneratingAi] = useState<boolean>(false);
  const [isHydrated, setIsHydrated] = useState<boolean>(false);

  const primaryQuestionRef = useRef<HTMLTextAreaElement | null>(null);
  const pastExperiencesRef = useRef<HTMLTextAreaElement | null>(null);

  const chartEpochRef = useRef(0);
  const scopeEpochRef = useRef(0);
  const lastAccountScopeRef = useRef<string | undefined>(undefined);
  const hydratedScopeRef = useRef<string | null>(null);
  const aiAbortRef = useRef<AbortController | null>(null);
  const followUpAbortRef = useRef<AbortController | null>(null);
  const scrollYRef = useRef<number>(0);
  const draftTimerRef = useRef<number | null>(null);
  const isGeneratingAiRef = useRef(false);
  const isFollowUpPendingRef = useRef(false);
  const isChartDirtyRef = useRef(false);
  const pendingScrollRestoreRef = useRef<number | null>(null);

  useEffect(() => {
    isGeneratingAiRef.current = isGeneratingAi;
  }, [isGeneratingAi]);

  useEffect(() => {
    isFollowUpPendingRef.current = isFollowUpPending;
  }, [isFollowUpPending]);

  const abortActiveStreams = useCallback(() => {
    aiAbortRef.current?.abort();
    followUpAbortRef.current?.abort();
    aiAbortRef.current = null;
    followUpAbortRef.current = null;
    chartEpochRef.current += 1;
    isGeneratingAiRef.current = false;
    isFollowUpPendingRef.current = false;
    setIsGeneratingAi(false);
    setIsFollowUpPending(false);
  }, []);

  useEffect(() => {
    return () => {
      aiAbortRef.current?.abort();
      followUpAbortRef.current?.abort();
      if (draftTimerRef.current !== null) {
        window.clearTimeout(draftTimerRef.current);
      }
    };
  }, []);

  // 从表单推导日历选择器所需结构
  const pickerDate = useMemo(() => parseDateFromForm(form), [form]);
  const pickerHour = useMemo(() => parseHourFromForm(form.hourText), [form.hourText]);
  const pickerMinute = useMemo(() => parseMinuteFromForm(form.minuteText), [form.minuteText]);

  // 当前表单的原始生辰输入（用于脏检查，绝不从真太阳时修正结果反推）
  const currentFormBirthInput = useMemo<BaziBirthInput | null>(() => {
    if (!pickerDate || pickerHour === null) return null;
    const min = form.minuteText.trim() === '' ? 0 : pickerMinute;
    if (min === null) return null;
    return buildRawBirthInput({
      year: pickerDate.year,
      month: pickerDate.month,
      day: pickerDate.day,
      hour: pickerHour,
      minute: min,
      gender: form.gender,
      sect: form.sect,
      cityId: form.selectedCityId,
      isEn,
    });
  }, [pickerDate, pickerHour, pickerMinute, form.minuteText, form.gender, form.sect, form.selectedCityId, isEn]);

  // 仅出生/排盘参数变更会标记为脏并失效解读/保存操作；修改主问题会复用当前命盘
  const isChartDirty = Boolean(
    baziResult &&
      calculatedBirthInput &&
      (!currentFormBirthInput || !areBirthInputsEqual(currentFormBirthInput, calculatedBirthInput))
  );

  useLayoutEffect(() => {
    isChartDirtyRef.current = isChartDirty;
  }, [isChartDirty]);

  // 如果正在生成或追问时用户修改了生辰/排盘参数，立即中止旧流避免错配
  const updateBirthField = useCallback(
    (updater: (prev: BaziBirthFormState) => BaziBirthFormState) => {
      if (isGeneratingAiRef.current || isFollowUpPendingRef.current) {
        abortActiveStreams();
      }
      if (baziResult && calculatedBirthInput) {
        isChartDirtyRef.current = true;
      }
      setFormError(null);
      setForm(updater);
    },
    [abortActiveStreams, baziResult, calculatedBirthInput]
  );

  const buildBaziCaseDraft = useCallback(
    (
      birthInput: BaziBirthInput,
      content: string,
      chatHistory: BaziFollowUpTurn[],
      overrides?: {
        title?: string;
        question?: string;
        userQuestion?: string;
        pastExperiences?: string;
        summary?: string;
      }
    ): ReadingCaseDraft => {
      const fallbackBirthQuestion = isEn
        ? `Birth: ${birthInput.year}-${birthInput.month}-${birthInput.day} ${String(birthInput.hour).padStart(2, '0')}:${String(birthInput.minute).padStart(2, '0')} (${birthInput.gender}, sect ${birthInput.sect})`
        : `出生公历：${birthInput.year}年${birthInput.month}月${birthInput.day}日 ${String(birthInput.hour).padStart(2, '0')}:${String(birthInput.minute).padStart(2, '0')}（${birthInput.gender === 'male' ? '乾造' : '坤造'}）`;

      const resolvedQuestion = overrides?.userQuestion?.trim()
        ? overrides.userQuestion.trim()
        : overrides?.question?.trim() || fallbackBirthQuestion;
      const resolvedPastExperiences = overrides?.pastExperiences
        ?.trim()
        .slice(0, BAZI_PAST_EXPERIENCES_MAX);

      const shortQuestion = overrides?.userQuestion?.trim()
        ? truncateQuestionTitle(overrides.userQuestion)
        : overrides?.question && !isBirthSummaryQuestion(overrides.question)
          ? truncateQuestionTitle(overrides.question)
          : '';
      const fallbackDateTitle = chartCreatedDate
        ? isEn
          ? `BaZi · ${chartCreatedDate}`
          : `八字 · ${chartCreatedDate}`
        : isEn
          ? 'BaZi'
          : '八字';

      return {
        type: 'bazi',
        title: overrides?.title ?? (shortQuestion || fallbackDateTitle),
        question: resolvedQuestion,
        ...(resolvedPastExperiences ? { pastExperiences: resolvedPastExperiences } : {}),
        summary: overrides?.summary ?? `${content.slice(0, 140)}...`,
        fullContent: content,
        baziInput: birthInput,
        ...(chatHistory.length > 0 ? { chatHistory } : {}),
      };
    },
    [isEn, chartCreatedDate]
  );

  const suggestedCaseName = useMemo(() => {
    if (savedCaseTitle) return savedCaseTitle;
    if (!baziResult) return undefined;
    const rawQ =
      reportDraftBase?.userQuestion ||
      activeReportQuestion ||
      (reportDraftBase?.question && !isBirthSummaryQuestion(reportDraftBase.question)
        ? reportDraftBase.question
        : '');
    const shortQ = truncateQuestionTitle(rawQ);
    if (shortQ) return shortQ;
    return chartCreatedDate
      ? isEn
        ? `BaZi · ${chartCreatedDate}`
        : `八字 · ${chartCreatedDate}`
      : isEn
        ? 'BaZi'
        : '八字';
  }, [savedCaseTitle, baziResult, reportDraftBase, activeReportQuestion, chartCreatedDate, isEn]);

  const completedCase: ReadingCaseDraft | null = useMemo(() => {
    if (!reportDraftBase || !baziResult) return null;
    return buildBaziCaseDraft(
      reportDraftBase.birthInput,
      reportDraftBase.report,
      followUpTurns,
      {
        title: savedCaseTitle ?? reportDraftBase.title,
        question: reportDraftBase.question,
        userQuestion: reportDraftBase.userQuestion,
        pastExperiences: reportDraftBase.pastExperiences,
        summary: reportDraftBase.summary,
      }
    );
  }, [reportDraftBase, baziResult, followUpTurns, savedCaseTitle, buildBaziCaseDraft]);

  const hasUnsavedChanges = useMemo(() => {
    if (!completedCase || !savedCaseId || !savedSnapshot || savedSnapshot.caseId !== savedCaseId) {
      return false;
    }
    return (
      savedSnapshot.fullContent !== completedCase.fullContent ||
      JSON.stringify(savedSnapshot.chatHistory) !== JSON.stringify(followUpTurns) ||
      (Boolean(savedCaseTitle) && savedSnapshot.title !== savedCaseTitle)
    );
  }, [completedCase, savedCaseId, savedSnapshot, followUpTurns, savedCaseTitle]);

  const buildDraftSnapshot = useCallback(
    (forUnload = false): BaziTabDraft => {
      const reportStillStreaming = forUnload && isGeneratingAiRef.current;
      const followUpStillStreaming = forUnload && isFollowUpPendingRef.current;

      return {
        version: 2,
        ...(sourceSessionId ? { sourceSessionId } : {}),
        form,
        calculatedBirthInput,
        selectedDaYunIdx,
        selectedLiuNianIdx,
        aiReport,
        ...(activeReportPastExperiences ? { activeReportPastExperiences } : {}),
        reportInterrupted: reportInterrupted || reportStillStreaming,
        reportError: reportStillStreaming
          ? isEn
            ? 'Report generation was interrupted. Click Retry to generate again.'
            : '报告生成已中断，点击重试可重新推演。'
          : reportError,
        reportDraftBase,
        followUpTurns,
        pendingQuestion,
        streamingReply,
        followUpInterrupted: followUpStillStreaming,
        followUpError: followUpStillStreaming
          ? isEn
            ? 'Follow-up stream was interrupted. Click Retry to continue.'
            : '追问响应已中断，点击重试继续解答。'
          : followUpError,
        ...(savedCaseId ? { savedCaseId } : {}),
        ...(savedCaseTitle ? { savedCaseTitle } : {}),
        scrollY: typeof window !== 'undefined' ? window.scrollY : scrollYRef.current,
        updatedAt: Date.now(),
      };
    },
    [
      sourceSessionId,
      form,
      calculatedBirthInput,
      selectedDaYunIdx,
      selectedLiuNianIdx,
      aiReport,
      activeReportPastExperiences,
      reportInterrupted,
      reportError,
      reportDraftBase,
      followUpTurns,
      pendingQuestion,
      streamingReply,
      followUpError,
      savedCaseId,
      savedCaseTitle,
      isEn,
    ]
  );

  const latestDraftBuilderRef = useRef<(forUnload?: boolean) => BaziTabDraft>(buildDraftSnapshot);
  useEffect(() => {
    latestDraftBuilderRef.current = buildDraftSnapshot;
  }, [buildDraftSnapshot]);

  const flushDraftNow = useCallback(
    (forUnload = false) => {
      const scopeKey = accountUserId ?? 'guest';
      if (userLoading || !isHydrated || hydratedScopeRef.current !== scopeKey) return;
      if (draftTimerRef.current !== null) {
        window.clearTimeout(draftTimerRef.current);
        draftTimerRef.current = null;
      }
      const snapshot = latestDraftBuilderRef.current(forUnload);
      if (isDraftEffectivelyEmpty(snapshot)) {
        clearBaziTabDraft(accountUserId);
        return;
      }
      saveBaziTabDraft(accountUserId, snapshot);
    },
    [accountUserId, isHydrated, userLoading]
  );

  // 节流写入 sessionStorage，避免每个流式 token 同步写入
  useEffect(() => {
    const scopeKey = accountUserId ?? 'guest';
    if (userLoading || !isHydrated || hydratedScopeRef.current !== scopeKey) {
      if (draftTimerRef.current !== null) {
        window.clearTimeout(draftTimerRef.current);
        draftTimerRef.current = null;
      }
      return;
    }
    if (draftTimerRef.current !== null) return;
    const scheduledAccountUserId = accountUserId;
    const scheduledScopeKey = scopeKey;
    draftTimerRef.current = window.setTimeout(() => {
      draftTimerRef.current = null;
      if (hydratedScopeRef.current !== scheduledScopeKey) return;
      const snapshot = latestDraftBuilderRef.current(false);
      if (isDraftEffectivelyEmpty(snapshot)) {
        clearBaziTabDraft(scheduledAccountUserId);
        return;
      }
      saveBaziTabDraft(scheduledAccountUserId, snapshot);
    }, DRAFT_FLUSH_INTERVAL_MS);
  }, [
    userLoading,
    isHydrated,
    accountUserId,
    form,
    calculatedBirthInput,
    selectedDaYunIdx,
    selectedLiuNianIdx,
    aiReport,
    activeReportPastExperiences,
    reportInterrupted,
    reportError,
    reportDraftBase,
    followUpTurns,
    pendingQuestion,
    streamingReply,
    followUpError,
    savedCaseId,
    savedCaseTitle,
    sourceSessionId,
  ]);

  // pagehide / visibilitychange 时立即落盘最新草稿（含中断的流式内容与滚动位置）
  useEffect(() => {
    if (!isHydrated) return;
    const handleScroll = () => {
      scrollYRef.current = window.scrollY;
    };
    const handlePageHide = () => {
      flushDraftNow(true);
    };
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        flushDraftNow(true);
      }
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    window.addEventListener('pagehide', handlePageHide);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      window.removeEventListener('scroll', handleScroll);
      window.removeEventListener('pagehide', handlePageHide);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [isHydrated, flushDraftNow]);

  // 恢复保存案例到页面状态
  const applySavedCaseToState = useCallback(
    (saved: SavedReading, parsedInput: BaziBirthInput, fromSessionId?: string) => {
      const restoredResult = computeBaZiFromInput(parsedInput);
      const restoredTurns: BaziFollowUpTurn[] = Array.isArray(saved.chatHistory)
        ? saved.chatHistory.filter(
            (item): item is BaziFollowUpTurn =>
              Boolean(item) &&
              (item.role === 'user' || item.role === 'assistant') &&
              typeof item.text === 'string' &&
              item.text.trim().length > 0
          )
        : [];
      const userQuestion =
        saved.question && !isBirthSummaryQuestion(saved.question)
          ? saved.question.slice(0, BAZI_PRIMARY_QUESTION_MAX)
          : '';
      const savedPastExperiences =
        typeof saved.pastExperiences === 'string'
          ? saved.pastExperiences.trim().slice(0, BAZI_PAST_EXPERIENCES_MAX)
          : '';
      const cityId = resolveCityIdFromBirthInput(parsedInput);

      chartEpochRef.current += 1;
      isChartDirtyRef.current = false;
      setForm({
        primaryQuestion: userQuestion,
        pastExperiences: savedPastExperiences,
        yearText: String(parsedInput.year),
        monthText: String(parsedInput.month),
        dayText: String(parsedInput.day),
        hourText: String(parsedInput.hour),
        minuteText: String(parsedInput.minute).padStart(2, '0'),
        gender: parsedInput.gender,
        sect: parsedInput.sect,
        selectedCityId: cityId,
      });
      setFormError(null);
      setCalculatedBirthInput(parsedInput);
      setBaziResult(restoredResult);
      setSelectedDaYunIdx(0);
      setSelectedLiuNianIdx(0);
      setAiReport(saved.fullContent);
      setActiveReportQuestion(userQuestion);
      setActiveReportPastExperiences(savedPastExperiences);
      setReportInterrupted(false);
      setReportError(null);
      setFollowUpTurns(restoredTurns);
      setSavedCaseId(saved.id);
      setSavedCaseTitle(saved.title);
      const snap: SavedBaziSnapshot = {
        caseId: saved.id,
        title: saved.title,
        fullContent: saved.fullContent,
        question: saved.question ?? '',
        ...(savedPastExperiences ? { pastExperiences: savedPastExperiences } : {}),
        chatHistory: restoredTurns,
      };
      setSavedSnapshot(snap);
      saveSavedBaziSnapshot(accountUserId, snap);
      const parsedTimestamp = saved.timestamp ? new Date(saved.timestamp) : null;
      setChartCreatedDate(
        parsedTimestamp && !Number.isNaN(parsedTimestamp.getTime())
          ? formatLocalDateYmd(parsedTimestamp)
          : formatLocalDateYmd()
      );
      setSourceSessionId(fromSessionId);
      setSessionLoadNotice(null);
      setReportDraftBase({
        birthInput: parsedInput,
        report: saved.fullContent,
        title: saved.title,
        question: saved.question,
        ...(userQuestion ? { userQuestion } : {}),
        ...(savedPastExperiences ? { pastExperiences: savedPastExperiences } : {}),
        summary: saved.summary,
      });
      setPendingQuestion(null);
      setStreamingReply('');
      setFollowUpError(null);
      setIsFollowUpPending(false);
      setIsGeneratingAi(false);
      setReportKey((k) => k + 1);
    },
    [accountUserId]
  );

  // 恢复标签页草稿
  const applyDraftToState = useCallback(
    (draft: BaziTabDraft) => {
      chartEpochRef.current += 1;
      isChartDirtyRef.current = false;
      setForm(draft.form);
      setFormError(null);
      setCalculatedBirthInput(draft.calculatedBirthInput);
      setBaziResult(draft.calculatedBirthInput ? computeBaZiFromInput(draft.calculatedBirthInput) : null);
      setSelectedDaYunIdx(draft.selectedDaYunIdx);
      setSelectedLiuNianIdx(draft.selectedLiuNianIdx);
      setAiReport(draft.aiReport);
      setActiveReportQuestion(
        draft.reportDraftBase?.userQuestion ??
          (draft.aiReport || draft.reportInterrupted || draft.reportError
            ? draft.form.primaryQuestion.trim()
            : '')
      );
      setActiveReportPastExperiences(
        draft.reportDraftBase
          ? (draft.reportDraftBase.pastExperiences ?? '')
          : (draft.activeReportPastExperiences ?? '')
      );
      setReportInterrupted(draft.reportInterrupted);
      setReportError(
        draft.reportError ??
          (draft.reportInterrupted
            ? isEn
              ? 'Report generation was interrupted. Click Retry to generate again.'
              : '报告生成已中断，点击重试可重新推演。'
            : null)
      );
      setReportDraftBase(draft.reportDraftBase);
      setChartCreatedDate(
        draft.updatedAt ? formatLocalDateYmd(new Date(draft.updatedAt)) : formatLocalDateYmd()
      );
      setFollowUpTurns(draft.followUpTurns);
      setPendingQuestion(draft.pendingQuestion);
      setStreamingReply(draft.streamingReply);
      setFollowUpError(
        draft.followUpError ??
          (draft.followUpInterrupted && draft.pendingQuestion
            ? isEn
              ? 'Follow-up stream was interrupted. Click Retry to continue.'
              : '追问响应已中断，点击重试继续解答。'
            : null)
      );
      isFollowUpPendingRef.current = false;
      isGeneratingAiRef.current = false;
      setIsFollowUpPending(false);
      setIsGeneratingAi(false);
      setSavedCaseId(draft.savedCaseId);
      setSavedCaseTitle(draft.savedCaseTitle);

      if (draft.savedCaseId && draft.reportDraftBase) {
        const persistedSnap = loadSavedBaziSnapshot(accountUserId);
        let resolvedSnap: SavedBaziSnapshot | null =
          persistedSnap && persistedSnap.caseId === draft.savedCaseId ? persistedSnap : null;

        if (!resolvedSnap) {
          const localMatch = getSavedReadings().find(
            (r) => r.id === draft.savedCaseId && r.type === 'bazi'
          );
          if (localMatch && localMatch.fullContent) {
            const localPastExperiences =
              typeof localMatch.pastExperiences === 'string'
                ? localMatch.pastExperiences.trim().slice(0, BAZI_PAST_EXPERIENCES_MAX)
                : '';
            resolvedSnap = {
              caseId: localMatch.id,
              title: localMatch.title,
              fullContent: localMatch.fullContent,
              question: localMatch.question ?? '',
              ...(localPastExperiences ? { pastExperiences: localPastExperiences } : {}),
              chatHistory: Array.isArray(localMatch.chatHistory) ? localMatch.chatHistory : [],
            };
          } else if (draft.followUpTurns.length > 0) {
            resolvedSnap = {
              caseId: draft.savedCaseId,
              title: draft.savedCaseTitle ?? draft.reportDraftBase.title ?? '',
              fullContent: draft.reportDraftBase.report,
              question: draft.reportDraftBase.question ?? '',
              ...(draft.reportDraftBase.pastExperiences
                ? { pastExperiences: draft.reportDraftBase.pastExperiences }
                : {}),
              chatHistory: [],
            };
          }
        }

        setSavedSnapshot(resolvedSnap);
      } else {
        setSavedSnapshot(null);
      }

      setSourceSessionId(draft.sourceSessionId);
      setSessionLoadNotice(null);
      setReportKey((k) => k + 1);

      if (draft.scrollY > 0) {
        pendingScrollRestoreRef.current = draft.scrollY;
      }
    },
    [isEn, accountUserId]
  );

  const resetAllToEmpty = useCallback(() => {
    abortActiveStreams();
    isChartDirtyRef.current = false;
    pendingScrollRestoreRef.current = null;
    setForm(createEmptyFormState());
    setFormError(null);
    setCalculatedBirthInput(null);
    setBaziResult(null);
    setSelectedDaYunIdx(0);
    setSelectedLiuNianIdx(0);
    setAiReport('');
    setActiveReportQuestion('');
    setActiveReportPastExperiences('');
    setReportInterrupted(false);
    setReportError(null);
    setReportDraftBase(null);
    setChartCreatedDate('');
    setSavedCaseId(undefined);
    setSavedCaseTitle(undefined);
    setSavedSnapshot(null);
    setSourceSessionId(undefined);
    setSessionLoadNotice(null);
    setFollowUpTurns([]);
    setPendingQuestion(null);
    setStreamingReply('');
    setFollowUpError(null);
    setReportKey((k) => k + 1);
  }, [abortActiveStreams]);

  // 等待登录态解析完成后，按账号隔离初始化（session_id 优先检查同链接标签页草稿，避免刷新重复请求）
  useEffect(() => {
    if (userLoading) return;
    const scopeKey = accountUserId ?? 'guest';
    if (lastAccountScopeRef.current === scopeKey) return;
    const isAccountSwitch = lastAccountScopeRef.current !== undefined;

    let cancelled = false;
    const currentScopeEpoch = ++scopeEpochRef.current;

    if (isAccountSwitch) {
      if (draftTimerRef.current !== null) {
        window.clearTimeout(draftTimerRef.current);
        draftTimerRef.current = null;
      }
      hydratedScopeRef.current = null;
      setIsHydrated(false);
      resetAllToEmpty();
    }

    const rawSessionId = new URLSearchParams(window.location.search).get('session_id')?.trim() || '';
    const existingDraft = loadBaziTabDraft(accountUserId);

    const commitScopeHydration = () => {
      lastAccountScopeRef.current = scopeKey;
      hydratedScopeRef.current = scopeKey;
      setIsHydrated(true);
    };

    // 若 URL 带 session_id 且当前标签页草稿已对应同一案例（含未保存追问/滚动/中断状态），直接恢复，不重新请求
    if (
      rawSessionId &&
      existingDraft &&
      (existingDraft.sourceSessionId === rawSessionId || existingDraft.savedCaseId === rawSessionId)
    ) {
      queueMicrotask(() => {
        if (cancelled || scopeEpochRef.current !== currentScopeEpoch) return;
        applyDraftToState(existingDraft);
        commitScopeHydration();
      });
      return () => {
        cancelled = true;
      };
    }

    if (rawSessionId) {
      const localSaved = getSavedReadings().find((r) => r.id === rawSessionId && r.type === 'bazi');
      const localParsed = localSaved
        ? parseBaziBirthInput(localSaved.baziInput, { defaultMissing: false })
        : null;

      if (localSaved && localParsed && localSaved.fullContent) {
        queueMicrotask(() => {
          if (cancelled || scopeEpochRef.current !== currentScopeEpoch) return;
          applySavedCaseToState(localSaved, localParsed, rawSessionId);
          commitScopeHydration();
        });
        return () => {
          cancelled = true;
        };
      }

      // 本地未命中时尝试从账号远端案例读取（延后到微任务，避免 StrictMode 首次挂载产生重复网络请求）
      queueMicrotask(() => {
        if (cancelled || scopeEpochRef.current !== currentScopeEpoch) return;
        void (async () => {
          try {
            const remoteSaved = await getAccountBaziCase(rawSessionId);
            if (cancelled || scopeEpochRef.current !== currentScopeEpoch) return;
            const remoteParsed = remoteSaved
              ? parseBaziBirthInput(remoteSaved.baziInput, { defaultMissing: false })
              : null;
            if (remoteSaved && remoteParsed && remoteSaved.fullContent) {
              applySavedCaseToState(remoteSaved, remoteParsed, rawSessionId);
              commitScopeHydration();
              return;
            }
          } catch {
            // ignore remote fetch error, show notice below
          }
          if (cancelled || scopeEpochRef.current !== currentScopeEpoch) return;
          if (isAccountSwitch) {
            resetAllToEmpty();
          }
          setSessionLoadNotice(
            isEn
              ? 'The linked BaZi case was not found or is unavailable in this account.'
              : '未找到该链接对应的八字案例，或当前账号无权访问。'
          );
          commitScopeHydration();
        })();
      });

      return () => {
        cancelled = true;
      };
    }

    // 无 session_id：恢复本账号标签页草稿，或保持空初始态
    queueMicrotask(() => {
      if (cancelled || scopeEpochRef.current !== currentScopeEpoch) return;
      if (existingDraft) {
        applyDraftToState(existingDraft);
      } else if (isAccountSwitch) {
        resetAllToEmpty();
      }
      commitScopeHydration();
    });

    return () => {
      cancelled = true;
    };
  }, [
    userLoading,
    accountUserId,
    isEn,
    abortActiveStreams,
    applyDraftToState,
    applySavedCaseToState,
    resetAllToEmpty,
  ]);

  // 在命盘与报告渲染后恢复滚动位置
  useEffect(() => {
    if (!isHydrated || pendingScrollRestoreRef.current === null) return;
    const targetY = pendingScrollRestoreRef.current;
    pendingScrollRestoreRef.current = null;
    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        window.scrollTo(0, targetY);
      });
    });
  }, [isHydrated, baziResult, aiReport]);

  const resetReportAndFollowUp = useCallback(() => {
    abortActiveStreams();
    setAiReport('');
    setActiveReportQuestion('');
    setActiveReportPastExperiences('');
    setReportInterrupted(false);
    setReportError(null);
    setReportDraftBase(null);
    setSavedCaseId(undefined);
    setSavedCaseTitle(undefined);
    setSavedSnapshot(null);
    clearSavedBaziSnapshot(accountUserId);
    setSourceSessionId(undefined);
    setSessionLoadNotice(null);
    setFollowUpTurns([]);
    setPendingQuestion(null);
    setStreamingReply('');
    setFollowUpError(null);
    setReportKey((k) => k + 1);
  }, [abortActiveStreams, accountUserId]);

  const applyChartCalculation = useCallback(
    (
      y: number,
      m: number,
      d: number,
      h: number,
      min: number,
      nextGender: 'male' | 'female',
      nextSect: 1 | 2,
      nextCityId: string
    ) => {
      resetReportAndFollowUp();
      isChartDirtyRef.current = false;
      const rawSnapshot = buildRawBirthInput({
        year: y,
        month: m,
        day: d,
        hour: h,
        minute: min,
        gender: nextGender,
        sect: nextSect,
        cityId: nextCityId,
        isEn,
      });
      const res = computeBaZiFromInput(rawSnapshot);
      setForm((prev) => ({
        ...prev,
        yearText: String(y),
        monthText: String(m),
        dayText: String(d),
        hourText: String(h),
        minuteText: String(min).padStart(2, '0'),
        gender: nextGender,
        sect: nextSect,
        selectedCityId: nextCityId,
      }));
      setFormError(null);
      setCalculatedBirthInput(rawSnapshot);
      setBaziResult(res);
      setChartCreatedDate(formatLocalDateYmd());
      setSelectedDaYunIdx(0);
      setSelectedLiuNianIdx(0);
    },
    [resetReportAndFollowUp, isEn]
  );

  // 显式排盘 / 重新排盘
  const handleCalculate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!pickerDate || pickerHour === null) {
      setFormError(
        isEn
          ? 'Please select a valid birth date (year, month, day) and hour (0–23).'
          : '请先选择完整的出生公历日期与时辰（0-23点）。'
      );
      return;
    }
    const min = form.minuteText.trim() === '' ? 0 : pickerMinute;
    if (min === null) {
      setFormError(
        isEn
          ? 'Please select a valid minute (0–59).'
          : '请选择有效的分钟数（0-59）。'
      );
      return;
    }
    applyChartCalculation(
      pickerDate.year,
      pickerDate.month,
      pickerDate.day,
      pickerHour,
      min,
      form.gender,
      form.sect,
      form.selectedCityId
    );
  };

  // 填入当前时间（含分钟）并立即排盘
  const handleUseCurrentTime = () => {
    const now = new Date();
    applyChartCalculation(
      now.getFullYear(),
      now.getMonth() + 1,
      now.getDate(),
      now.getHours(),
      now.getMinutes(),
      form.gender,
      form.sect,
      form.selectedCityId
    );
  };

  // 显式清空：中止请求、重置全部状态、清除当前账号的 sessionStorage 草稿与 URL session_id
  const handleExplicitClear = () => {
    if (draftTimerRef.current !== null) {
      window.clearTimeout(draftTimerRef.current);
      draftTimerRef.current = null;
    }
    resetAllToEmpty();
    clearBaziTabDraft(accountUserId);
    clearSavedBaziSnapshot(accountUserId);
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      if (url.searchParams.has('session_id')) {
        url.searchParams.delete('session_id');
        window.history.replaceState(null, '', url.pathname + url.search + url.hash);
      }
    }
  };

  // GSAP 动画：四柱与五行能量条动态伸展
  useGSAP(
    () => {
      if (!baziResult) return;
      if (chartBarsRef.current) {
        const bars = chartBarsRef.current.querySelectorAll('.wuxing-bar');
        gsap.fromTo(
          bars,
          { scaleX: 0, transformOrigin: 'left center' },
          { scaleX: 1, stagger: 0.1, duration: 0.8, ease: 'power3.out' }
        );
      }

      if (pillarsRef.current) {
        const pillarBoxes = pillarsRef.current.querySelectorAll('.pillar-box');
        gsap.fromTo(
          pillarBoxes,
          { y: 25, autoAlpha: 0 },
          { y: 0, autoAlpha: 1, stagger: 0.08, duration: 0.6, ease: 'back.out(1.5)' }
        );
      }
    },
    { dependencies: [baziResult], scope: containerRef }
  );

  // 生成 AI 命理全息报告
  const handleGenerateAiReport = async () => {
    if (
      !baziResult ||
      !calculatedBirthInput ||
      isChartDirty ||
      isChartDirtyRef.current ||
      isGeneratingAi ||
      isGeneratingAiRef.current ||
      isFollowUpPending ||
      isFollowUpPendingRef.current
    ) {
      return;
    }

    // 同步加锁，防止快速双击在 await pointsGate.consume 期间重复扣点与发请求
    isGeneratingAiRef.current = true;
    setIsGeneratingAi(true);

    const startEpoch = chartEpochRef.current;
    const birthSnapshot = calculatedBirthInput;
    const trimmedQuestion = form.primaryQuestion.trim().slice(0, BAZI_PRIMARY_QUESTION_MAX);
    const trimmedPastExperiences = form.pastExperiences
      .trim()
      .slice(0, BAZI_PAST_EXPERIENCES_MAX);

    let controller: AbortController | null = null;
    try {
      const consumed = await pointsGate.consume('bazi');
      if (!consumed.ok || chartEpochRef.current !== startEpoch || isChartDirtyRef.current) {
        return;
      }

      aiAbortRef.current?.abort();
      followUpAbortRef.current?.abort();
      controller = new AbortController();
      aiAbortRef.current = controller;

      setAiReport('');
      setActiveReportQuestion(trimmedQuestion);
      setActiveReportPastExperiences(trimmedPastExperiences);
      setReportInterrupted(false);
      setReportError(null);
      setReportDraftBase(null);
      setSavedCaseId(undefined);
      setSavedCaseTitle(undefined);
      setSavedSnapshot(null);
      clearSavedBaziSnapshot(accountUserId);
      setSourceSessionId(undefined);
      setFollowUpTurns([]);
      setPendingQuestion(null);
      setStreamingReply('');
      setFollowUpError(null);
      isFollowUpPendingRef.current = false;
      setIsFollowUpPending(false);

      const response = await fetch('/api/east/bazi', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          year: birthSnapshot.year,
          month: birthSnapshot.month,
          day: birthSnapshot.day,
          hour: birthSnapshot.hour,
          minute: birthSnapshot.minute,
          gender: birthSnapshot.gender,
          sect: birthSnapshot.sect,
          ...(birthSnapshot.longitude !== undefined
            ? {
                longitude: birthSnapshot.longitude,
                timezoneOffset: birthSnapshot.timezoneOffset,
                useTrueSolarTime: birthSnapshot.useTrueSolarTime,
                birthPlace: birthSnapshot.birthPlace,
              }
            : {}),
          ...(trimmedQuestion ? { question: trimmedQuestion } : {}),
          ...(trimmedPastExperiences ? { pastExperiences: trimmedPastExperiences } : {}),
          lang,
          points_ref: consumed.ref_id,
        }),
      });

      if (response.status === 401 || response.status === 402) {
        return;
      }

      if (!response.ok || !response.body) {
        let serverError: string | null = null;
        try {
          const payload = (await response.json()) as { error?: string };
          if (payload?.error) serverError = payload.error;
        } catch {
          // ignore
        }
        throw new Error(
          serverError || (isEn ? 'BaZi AI reading failed. Please retry.' : 'AI 命理推演服务暂不可用，请重试。')
        );
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let fullText = '';
      let sawDone = false;
      let streamError: string | null = null;

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (controller.signal.aborted || chartEpochRef.current !== startEpoch || isChartDirtyRef.current) return;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';

        for (const line of lines) {
          if (line.startsWith('data: ')) {
            const jsonStr = line.slice(6).trim();
            if (jsonStr === '[DONE]') {
              sawDone = true;
              break;
            }
            let data: { text?: string; error?: string } | null = null;
            try {
              data = JSON.parse(jsonStr);
            } catch {
              // ignore malformed SSE line
            }
            if (data?.error) {
              streamError = String(data.error);
              break;
            }
            if (data?.text) {
              fullText += data.text;
              setAiReport((prev) => prev + data.text);
            }
          }
        }

        if (streamError || sawDone) break;
      }

      if (controller.signal.aborted || chartEpochRef.current !== startEpoch || isChartDirtyRef.current) return;

      if (streamError || !sawDone || fullText.trim().length === 0) {
        throw new Error(
          streamError ||
            (isEn
              ? 'Report stream was interrupted before completion. Please retry.'
              : 'AI 解读流式输出意外中断，请点击重试。')
        );
      }

      setReportInterrupted(false);
      setReportError(null);
      setReportDraftBase({
        birthInput: birthSnapshot,
        report: fullText,
        ...(trimmedQuestion ? { userQuestion: trimmedQuestion, question: trimmedQuestion } : {}),
        ...(trimmedPastExperiences ? { pastExperiences: trimmedPastExperiences } : {}),
      });
      setReportKey((k) => k + 1);
    } catch (err: unknown) {
      if (
        controller?.signal.aborted ||
        chartEpochRef.current !== startEpoch ||
        isChartDirtyRef.current ||
        (err instanceof Error && err.name === 'AbortError')
      ) {
        return;
      }
      setReportInterrupted(true);
      setReportError(
        err instanceof Error && err.message
          ? err.message
          : isEn
            ? 'Report generation failed. Please retry.'
            : '报告推演失败，请点击重试。'
      );
    } finally {
      if (controller === null || aiAbortRef.current === controller) {
        if (aiAbortRef.current === controller) {
          aiAbortRef.current = null;
        }
        if (chartEpochRef.current === startEpoch) {
          isGeneratingAiRef.current = false;
          setIsGeneratingAi(false);
        }
      }
    }
  };

  // 追问提交
  const handleFollowUpSubmit = async (question: string) => {
    const trimmed = question.trim();
    if (
      !trimmed ||
      !reportDraftBase ||
      isChartDirty ||
      isChartDirtyRef.current ||
      isGeneratingAi ||
      isGeneratingAiRef.current ||
      isFollowUpPending ||
      isFollowUpPendingRef.current
    ) {
      return;
    }

    isFollowUpPendingRef.current = true;
    setIsFollowUpPending(true);
    const requestEpoch = chartEpochRef.current;
    followUpAbortRef.current?.abort();
    const controller = new AbortController();
    followUpAbortRef.current = controller;

    setPendingQuestion(trimmed);
    setStreamingReply('');
    setFollowUpError(null);

    try {
      const response = await fetch('/api/east/bazi/follow-up', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          birth: reportDraftBase.birthInput,
          question: trimmed,
          ...(reportDraftBase.userQuestion ? { initialQuestion: reportDraftBase.userQuestion } : {}),
          ...(reportDraftBase.pastExperiences
            ? { pastExperiences: reportDraftBase.pastExperiences }
            : {}),
          report: reportDraftBase.report,
          history: followUpTurns.slice(-12).map((turn) => ({
            role: turn.role,
            content: turn.text,
          })),
          lang,
        }),
      });

      if (!response.ok) {
        if (response.status === 401) {
          throw new Error(
            isEn ? 'Please sign in to ask follow-up questions.' : '请先登录后再进行命理追问。'
          );
        }
        let serverError: string | null = null;
        try {
          const payload = (await response.json()) as { error?: string };
          if (payload?.error) serverError = payload.error;
        } catch {
          // ignore
        }
        throw new Error(
          serverError || (isEn ? 'Follow-up request failed. Please retry.' : '追问请求失败，请重试。')
        );
      }

      if (!response.body) {
        throw new Error(isEn ? 'Empty response stream.' : '未收到追问响应流。');
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let fullText = '';
      let sawDone = false;
      let streamError: string | null = null;

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (controller.signal.aborted || chartEpochRef.current !== requestEpoch || isChartDirtyRef.current) return;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';

        for (const line of lines) {
          if (line.startsWith('data: ')) {
            const jsonStr = line.slice(6).trim();
            if (jsonStr === '[DONE]') {
              sawDone = true;
              break;
            }
            let data: { text?: string; error?: string } | null = null;
            try {
              data = JSON.parse(jsonStr);
            } catch {
              // ignore
            }
            if (data?.error) {
              streamError = String(data.error);
              break;
            }
            if (data?.text) {
              fullText += data.text;
              setStreamingReply((prev) => prev + data.text);
            }
          }
        }

        if (streamError || sawDone) break;
      }

      if (controller.signal.aborted || chartEpochRef.current !== requestEpoch || isChartDirtyRef.current) return;

      if (streamError || !sawDone || fullText.trim().length === 0) {
        throw new Error(
          streamError ||
            (isEn ? 'Incomplete follow-up response. Please retry.' : '追问响应未完成，请重试。')
        );
      }

      const nowIso = new Date().toISOString();
      setFollowUpTurns((prev) => [
        ...prev,
        { role: 'user', text: trimmed, timestamp: nowIso },
        { role: 'assistant', text: fullText, timestamp: nowIso },
      ]);
      setPendingQuestion(null);
      setStreamingReply('');
      setFollowUpError(null);
    } catch (err: unknown) {
      if (
        controller.signal.aborted ||
        chartEpochRef.current !== requestEpoch ||
        isChartDirtyRef.current ||
        (err instanceof Error && err.name === 'AbortError')
      ) {
        return;
      }
      setFollowUpError(
        err instanceof Error && err.message
          ? err.message
          : isEn
            ? 'Follow-up request failed. Please retry.'
            : '追问请求失败，请重试。'
      );
    } finally {
      if (followUpAbortRef.current === controller) {
        followUpAbortRef.current = null;
        if (chartEpochRef.current === requestEpoch) {
          isFollowUpPendingRef.current = false;
          setIsFollowUpPending(false);
        }
      }
    }
  };

  const handleFollowUpRetry = () => {
    if (!pendingQuestion || isFollowUpPending || isGeneratingAi || isChartDirty) return;
    void handleFollowUpSubmit(pendingQuestion);
  };

  const draftQuestion = form.primaryQuestion.trim();
  const reportQuestion = (activeReportQuestion || reportDraftBase?.userQuestion || '').trim();
  const draftPastExperiences = form.pastExperiences.trim();
  const reportPastExperiences = (
    activeReportPastExperiences ||
    reportDraftBase?.pastExperiences ||
    ''
  ).trim();
  const hasReportContext = Boolean(aiReport || isGeneratingAi || reportError || reportDraftBase);
  const isQuestionEditedSinceReport = hasReportContext && draftQuestion !== reportQuestion;
  const isPastExperiencesEditedSinceReport =
    hasReportContext && draftPastExperiences !== reportPastExperiences;
  const resolvedBirthPlace = useMemo(() => {
    if (!calculatedBirthInput) return '';
    const matchedCityId = resolveCityIdFromBirthInput(calculatedBirthInput);
    if (matchedCityId) {
      const city = BAZI_CITY_PRESETS.find((c) => c.id === matchedCityId);
      if (city) return isEn ? city.nameEn : city.nameZh;
    }
    return calculatedBirthInput.birthPlace ?? '';
  }, [calculatedBirthInput, isEn]);

  return (
    <div ref={containerRef} className="w-full max-w-4xl mx-auto flex flex-col items-center">
      {sessionLoadNotice && (
        <div
          role="status"
          className="w-full mb-4 flex items-center gap-2 rounded-sm border border-[#E4E4E7] bg-[#F5F5F6] px-4 py-2.5 text-[12px] text-[#52525B]"
        >
          <AlertCircle className="w-4 h-4 shrink-0 text-[#171717]" aria-hidden="true" />
          <span>{sessionLoadNotice}</span>
        </div>
      )}

      {/* 出生信息与咨询问题输入表单 */}
      <div className="w-full rounded-sm bg-white border border-[#E4E4E7] p-5 sm:p-6 mb-8">
        <div className="flex items-center justify-between mb-4 flex-wrap gap-2">
          <h2 className="font-serif text-[16px] sm:text-[17px] font-normal text-[#171717]">
            {isEn ? 'Birth Details & Question' : '生辰八字与测算问题'}
          </h2>
          <div className="flex items-center gap-2 flex-wrap">
            {baziResult && (
              <span className="text-[12px] text-[#52525B]">
                {isEn
                  ? `Zodiac: ${baziResult.zodiacSignEn} · Day Master: ${baziResult.dayMaster.nameEn}`
                  : `农历：${baziResult.lunarString} · 生肖【${baziResult.zodiacSignZh}】`}
              </span>
            )}
            <button
              type="button"
              onClick={handleExplicitClear}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-sm border border-[#E4E4E7] bg-white hover:bg-[#F5F5F6] text-[11px] text-[#52525B] hover:text-[#171717] transition-colors cursor-pointer"
            >
              <Trash2 className="w-3 h-3" aria-hidden="true" />
              <span>{isEn ? 'Clear' : '清空'}</span>
            </button>
          </div>
        </div>

        <form onSubmit={handleCalculate} className="space-y-4">
          {/* 第一字段：主测算问题（选填，最多 500 字，修改可复用当前排盘） */}
          <div>
            <div className="flex items-center justify-between gap-2 mb-1">
              <label htmlFor="bazi-primary-question" className="block text-[11px] font-medium text-[#52525B]">
                {isEn ? 'Primary Question (Optional)' : '想重点测算的问题（选填）'}
              </label>
              <span className="text-[11px] font-mono tabular-nums text-[#71717A]">
                {form.primaryQuestion.length}/{BAZI_PRIMARY_QUESTION_MAX}
              </span>
            </div>
            <textarea
              ref={primaryQuestionRef}
              id="bazi-primary-question"
              rows={2}
              maxLength={BAZI_PRIMARY_QUESTION_MAX}
              value={form.primaryQuestion}
              onChange={(e) => {
                const nextVal = e.target.value.slice(0, BAZI_PRIMARY_QUESTION_MAX);
                setForm((prev) => ({ ...prev, primaryQuestion: nextVal }));
              }}
              placeholder={
                isEn
                  ? 'Optional: focus your AI reading on career, wealth, relationship timing, or a specific decision (edits reuse the current chart).'
                  : '选填：可写下你想重点咨询的方向，如事业转型、财运节奏、婚恋时机等（修改问题可直接复用当前命盘）。'
              }
              className="w-full min-h-[44px] px-3 py-2 rounded-sm bg-[#F5F5F6] border border-[#E4E4E7] text-[13px] text-[#171717] placeholder:text-[#71717A] transition-colors focus:bg-white focus:border-[#171717] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#171717] resize-y"
            />
          </div>

          {/* 第二字段：自述过往经历（选填，最多 1000 UTF-16 字符，修改可复用当前排盘） */}
          <div>
            <div className="flex items-center justify-between gap-2 mb-1">
              <label htmlFor="bazi-past-experiences" className="block text-[11px] font-medium text-[#52525B]">
                {isEn ? 'Past Experiences (Optional)' : '过往经历参考（选填）'}
              </label>
              <span className="text-[11px] font-mono tabular-nums text-[#71717A]">
                {form.pastExperiences.length}/{BAZI_PAST_EXPERIENCES_MAX}
              </span>
            </div>
            <textarea
              ref={pastExperiencesRef}
              id="bazi-past-experiences"
              rows={2}
              maxLength={BAZI_PAST_EXPERIENCES_MAX}
              value={form.pastExperiences}
              onChange={(e) => {
                const nextVal = e.target.value.slice(0, BAZI_PAST_EXPERIENCES_MAX);
                setForm((prev) => ({ ...prev, pastExperiences: nextVal }));
              }}
              placeholder={
                isEn
                  ? 'Optional: e.g. changed jobs in 2021, relocated in 2023 (years optional; edits reuse the current chart).'
                  : '选填：如 2021年换了工作、2023年换城市发展（年份可选；修改可复用当前命盘）。'
              }
              className="w-full min-h-[44px] px-3 py-2 rounded-sm bg-[#F5F5F6] border border-[#E4E4E7] text-[13px] text-[#171717] placeholder:text-[#71717A] transition-colors focus:bg-white focus:border-[#171717] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#171717] resize-y"
            />
            <p className="mt-1 text-[11px] text-[#71717A]">
              {isEn
                ? 'Used for this reading only unless manually saved as a case. Self-reported context for reference; no guaranteed accuracy.'
                : '仅用于本次推演参考，除非手动保存为案例，否则不会留存；自述经历仅供辅助参考，不保证准确度。'}
            </p>
            {isPastExperiencesEditedSinceReport && (
              <p className="mt-1 text-[11px] text-[#52525B]">
                {isEn
                  ? 'Edited since the current report: your chart is reused, while existing results, saved cases, and follow-ups remain tied to the original reported experiences until you generate a new reading.'
                  : '已于当前报告后修改：当前命盘可直接复用，但已有报告、保存案例与追问仍绑定原报告提交的过往经历，重新生成解读后生效。'}
              </p>
            )}
          </div>

          {/* 日历选择器（唯一日期时间输入）+ 一键当前时间 */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-medium text-[#52525B]">
                {isEn ? 'Birth Date & Time:' : '出生公历时间：'}
              </span>
              <BaziBirthPicker
                date={pickerDate}
                hour={pickerHour}
                minute={pickerMinute}
                onDateChange={(nextDate) => {
                  updateBirthField((prev) => ({
                    ...prev,
                    yearText: String(nextDate.year),
                    monthText: String(nextDate.month),
                    dayText: String(nextDate.day),
                  }));
                }}
                onHourChange={(n) => {
                  updateBirthField((prev) => ({ ...prev, hourText: String(n) }));
                }}
                onMinuteChange={(n) => {
                  updateBirthField((prev) => ({ ...prev, minuteText: String(n).padStart(2, '0') }));
                }}
                isEn={isEn}
              />
            </div>

            <button
              type="button"
              onClick={handleUseCurrentTime}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-sm border border-[#E4E4E7] bg-white hover:bg-[#F5F5F6] text-[11px] text-[#171717] transition-colors cursor-pointer"
            >
              <Clock className="w-3 h-3 text-[#52525B]" aria-hidden="true" />
              <span>{isEn ? 'Use Current Time' : '填入当前时间'}</span>
            </button>
          </div>

          {/* 性别 + 早晚子时流派 + 出生地真太阳时 */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-1.5 text-[12px] text-[#52525B]">
                <span>{isEn ? 'Gender:' : '性别：'}</span>
                <button
                  type="button"
                  onClick={() => updateBirthField((prev) => ({ ...prev, gender: 'male' }))}
                  className={`px-2.5 py-1 rounded-sm text-[11px] font-medium border transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#171717] ${
                    form.gender === 'male'
                      ? 'bg-[#171717] text-white border-[#171717]'
                      : 'bg-[#F5F5F6] text-[#52525B] border-[#E4E4E7] hover:text-[#171717]'
                  }`}
                >
                  {isEn ? 'Male' : '乾造'}
                </button>
                <button
                  type="button"
                  onClick={() => updateBirthField((prev) => ({ ...prev, gender: 'female' }))}
                  className={`px-2.5 py-1 rounded-sm text-[11px] font-medium border transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#171717] ${
                    form.gender === 'female'
                      ? 'bg-[#171717] text-white border-[#171717]'
                      : 'bg-[#F5F5F6] text-[#52525B] border-[#E4E4E7] hover:text-[#171717]'
                  }`}
                >
                  {isEn ? 'Female' : '坤造'}
                </button>
              </div>

              <div className="flex items-center gap-1.5 text-[12px] text-[#52525B]">
                <span>{isEn ? 'Late Zi (23:00):' : '早晚子时：'}</span>
                {([
                  [2, isEn ? 'Split (Keep Day)' : '区分早晚子时'],
                  [1, isEn ? 'Rollover at 23:00' : '23点换日柱'],
                ] as const).map(([val, label]) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => updateBirthField((prev) => ({ ...prev, sect: val }))}
                    className={`px-2.5 py-1 rounded-sm text-[11px] font-medium border transition-colors cursor-pointer ${
                      form.sect === val
                        ? 'bg-[#171717] text-white border-[#171717]'
                        : 'bg-[#F5F5F6] text-[#52525B] border-[#E4E4E7] hover:text-[#171717]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-2 text-[12px] text-[#52525B]">
              <label htmlFor="bazi-city-select" className="shrink-0">
                {isEn ? 'Birthplace (True Solar):' : '出生地（真太阳时校准）：'}
              </label>
              <select
                id="bazi-city-select"
                value={form.selectedCityId}
                onChange={(e) => {
                  const nextCity = e.target.value;
                  updateBirthField((prev) => ({ ...prev, selectedCityId: nextCity }));
                }}
                className="min-h-[30px] px-2 py-1 rounded-sm bg-[#F5F5F6] border border-[#E4E4E7] text-[11px] text-[#171717] focus:bg-white focus:border-[#171717]"
              >
                <option value="">
                  {isEn ? 'Default (Beijing Time 120°E)' : '不校准（北京时间东经120°）'}
                </option>
                {BAZI_CITY_PRESETS.map((city) => (
                  <option key={city.id} value={city.id}>
                    {isEn ? `${city.nameEn} (${city.longitude}°)` : `${city.nameZh}（${city.longitude}°）`}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {formError && (
            <div
              role="alert"
              className="flex items-center gap-2 rounded-sm border border-[#B84034]/30 bg-[#FEF2F2] px-3 py-2 text-[12px] text-[#B84034]"
            >
              <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{formError}</span>
            </div>
          )}

          {isChartDirty && (
            <div
              role="status"
              className="flex items-center gap-2 rounded-sm border border-[#D4D4D8] bg-[#F5F5F6] px-3 py-2 text-[12px] text-[#171717]"
            >
              <AlertCircle className="w-4 h-4 shrink-0 text-[#52525B]" aria-hidden="true" />
              <span>
                {isEn
                  ? 'Birth details changed. Click "Recalculate BaZi Chart" below to update the chart before generating or saving.'
                  : '生辰或排盘参数已修改，请点击下方「重新排盘」更新命盘后再进行 AI 解读或保存。'}
              </span>
            </div>
          )}

          <div className="pt-1">
            <button
              type="submit"
              className="w-full min-h-[44px] rounded-sm bg-[#171717] hover:bg-[#333333] text-white text-[14px] font-medium tracking-wide transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#171717]"
            >
              <span>
                {baziResult && isChartDirty
                  ? isEn
                    ? 'Recalculate BaZi Chart'
                    : '重新排盘'
                  : isEn
                    ? 'Calculate BaZi Chart'
                    : '开始排盘'}
              </span>
            </button>
          </div>
        </form>
      </div>

      {/* 未排盘时的引导空态 */}
      {!baziResult && (
        <div className="w-full rounded-sm bg-white border border-[#E4E4E7] p-8 text-center text-[13px] text-[#52525B]">
          {isEn
            ? 'Select your birth date and time above, then click "Calculate BaZi Chart" to reveal your Four Pillars, Five Elements, and Luck Cycles.'
            : '请在上方选择出生公历年月日与时间，点击「开始排盘」即可生成四柱命盘、五行能量分布与大运流年。'}
        </div>
      )}

      {/* 四柱八字专业排盘表 */}
      {baziResult && calculatedBirthInput && (
        <>
          <div
            ref={pillarsRef}
            className={`w-full rounded-xl bg-white border border-zinc-200 overflow-hidden mb-6 shadow-xs transition-opacity ${
              isChartDirty ? 'opacity-65' : ''
            }`}
          >
            <div className="px-4 py-2.5 bg-zinc-50 border-b border-zinc-200 flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-700">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <span>
                  {isEn
                    ? `Birth Clock: ${calculatedBirthInput.year}-${String(calculatedBirthInput.month).padStart(2, '0')}-${String(calculatedBirthInput.day).padStart(2, '0')} ${String(calculatedBirthInput.hour).padStart(2, '0')}:${String(calculatedBirthInput.minute).padStart(2, '0')} · Zodiac: ${baziResult.zodiacSignEn}`
                    : `公历 ${calculatedBirthInput.year}年${String(calculatedBirthInput.month).padStart(2, '0')}月${String(calculatedBirthInput.day).padStart(2, '0')}日 ${String(calculatedBirthInput.hour).padStart(2, '0')}:${String(calculatedBirthInput.minute).padStart(2, '0')} (${baziResult.lunarString.split(' ').slice(2).join('')})`}
                </span>
                {baziResult.trueSolarTime && (
                  <span className="text-[11px] text-zinc-500">
                    {isEn
                      ? `True Solar: ${baziResult.trueSolarTime.formattedTrueSolar}${resolvedBirthPlace ? ` · ${resolvedBirthPlace}` : ''}`
                      : `真太阳时：${baziResult.trueSolarTime.formattedTrueSolar}${resolvedBirthPlace ? ` · ${resolvedBirthPlace}` : ''}`}
                  </span>
                )}
              </div>
              <span className="text-zinc-500">
                {isEn
                  ? `${calculatedBirthInput.gender === 'male' ? 'Male' : 'Female'} · ${calculatedBirthInput.sect === 2 ? 'Split Late Zi' : '23:00 Day Rollover'}`
                  : `${calculatedBirthInput.gender === 'male' ? '乾造' : '坤造'} · ${calculatedBirthInput.sect === 2 ? '区分早晚子时' : '23点换日柱'}`}
              </span>
            </div>

            {(() => {
              const cols = [
                baziResult.pillars.year,
                baziResult.pillars.month,
                baziResult.pillars.day,
                baziResult.pillars.hour,
                ...(baziResult.extraPillars?.xiaoYun ? [baziResult.extraPillars.xiaoYun] : []),
                ...(baziResult.extraPillars?.liuNian ? [baziResult.extraPillars.liuNian] : []),
              ];
              const headers = isEn
                ? [
                    'Year',
                    'Month',
                    'Day',
                    'Hour',
                    ...(baziResult.extraPillars?.xiaoYun ? ['Minor'] : []),
                    ...(baziResult.extraPillars?.liuNian ? ['Annual'] : []),
                  ]
                : [
                    '年柱',
                    '月柱',
                    '日柱',
                    '时柱',
                    ...(baziResult.extraPillars?.xiaoYun ? ['小运'] : []),
                    ...(baziResult.extraPillars?.liuNian ? ['流年'] : []),
                  ];
              const dayGan = baziResult.pillars.day.gan;

              return (
                <div className="overflow-x-auto">
                  <table className="w-full text-center border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-zinc-100 text-zinc-500">
                        <th className="py-2 px-2 font-normal w-16 text-left pl-3"></th>
                        {headers.map((h, i) => (
                          <th
                            key={h}
                            className={`py-2 px-2 font-normal ${i === 2 ? 'font-medium text-zinc-900' : ''} ${i === 4 ? 'border-l border-zinc-100' : ''}`}
                          >
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-100">
                      <tr>
                        <td className="py-1.5 px-2 text-left pl-3 text-zinc-400">
                          {isEn ? 'Ten God' : '主星'}
                        </td>
                        {cols.map((p, i) => (
                          <td
                            key={i}
                            className={`py-1.5 px-2 text-zinc-700 font-medium ${i === 4 ? 'border-l border-zinc-100' : ''}`}
                          >
                            {p.shiShen ? (isEn ? (SHISHEN_EN_MAP[p.shiShen] ?? p.shiShen) : p.shiShen) : '—'}
                          </td>
                        ))}
                      </tr>
                      <tr>
                        <td className="py-2 px-2 text-left pl-3 text-zinc-400">
                          {isEn
                            ? calculatedBirthInput.gender === 'male'
                              ? 'Male'
                              : 'Female'
                            : calculatedBirthInput.gender === 'male'
                              ? '乾造'
                              : '坤造'}
                        </td>
                        {cols.map((p, i) => (
                          <td
                            key={i}
                            className={`pillar-box py-2 px-2 ${i === 4 ? 'border-l border-zinc-100' : ''}`}
                          >
                            <div
                              className="text-2xl sm:text-3xl font-serif font-medium"
                              style={{ color: ELEMENT_COLORS[p.ganInfo.element] }}
                            >
                              {isEn ? p.ganInfo.pinyin : p.gan}
                            </div>
                            <div
                              className="text-2xl sm:text-3xl font-serif font-medium mt-0.5"
                              style={{ color: ELEMENT_COLORS[p.zhiInfo.element] }}
                            >
                              {isEn ? p.zhiInfo.pinyin : p.zhi}
                            </div>
                          </td>
                        ))}
                      </tr>
                      <tr>
                        <td className="py-2 px-2 text-left pl-3 text-zinc-400">
                          {isEn ? 'Hidden' : '藏干'}
                        </td>
                        {cols.map((p, i) => (
                          <td
                            key={i}
                            className={`py-2 px-2 align-top ${i === 4 ? 'border-l border-zinc-100' : ''}`}
                          >
                            {(p.hideGan || []).map((hg, hi) => {
                              const hiddenGod = p.shiShenZhi?.[hi] || '';
                              return (
                                <div key={hi} className="text-[11px] leading-5">
                                  <span
                                    className="font-medium"
                                    style={{ color: ELEMENT_COLORS[STEMS_MAP[hg]?.element ?? 'Earth'] }}
                                  >
                                    {isEn ? (STEMS_MAP[hg]?.pinyin ?? hg) : hg}
                                  </span>
                                  {hiddenGod && (
                                    <span className="text-zinc-500 ml-0.5">
                                      {isEn ? (SHISHEN_EN_MAP[hiddenGod] ?? hiddenGod) : hiddenGod}
                                    </span>
                                  )}
                                </div>
                              );
                            })}
                          </td>
                        ))}
                      </tr>
                      <tr>
                        <td className="py-1.5 px-2 text-left pl-3 text-zinc-400">
                          {isEn ? 'Void' : '空亡'}
                        </td>
                        {cols.map((p, i) => (
                          <td
                            key={i}
                            className={`py-1.5 px-2 text-zinc-600 ${i === 4 ? 'border-l border-zinc-100' : ''}`}
                          >
                            {p.xunKong ? (isEn ? formatBranchPairEn(p.xunKong) : p.xunKong) : '—'}
                          </td>
                        ))}
                      </tr>
                      <tr>
                        <td className="py-1.5 px-2 text-left pl-3 text-zinc-400">
                          {isEn ? 'Stage' : '星运'}
                        </td>
                        {cols.map((p, i) => (
                          <td
                            key={i}
                            className={`py-1.5 px-2 text-zinc-700 ${i === 4 ? 'border-l border-zinc-100' : ''}`}
                          >
                            {p.xingYun ? (isEn ? (CHANG_SHENG_EN_MAP[p.xingYun] ?? p.xingYun) : p.xingYun) : '—'}
                          </td>
                        ))}
                      </tr>
                      <tr>
                        <td className="py-1.5 px-2 text-left pl-3 text-zinc-400">
                          {isEn ? 'Self' : '自坐'}
                        </td>
                        {cols.map((p, i) => (
                          <td
                            key={i}
                            className={`py-1.5 px-2 text-zinc-600 ${i === 4 ? 'border-l border-zinc-100' : ''}`}
                          >
                            {p.ziZuo ? (isEn ? (CHANG_SHENG_EN_MAP[p.ziZuo] ?? p.ziZuo) : p.ziZuo) : '—'}
                          </td>
                        ))}
                      </tr>
                      <tr>
                        <td className="py-1.5 px-2 text-left pl-3 text-zinc-400">
                          {isEn ? 'NaYin' : '纳音'}
                        </td>
                        {cols.map((p, i) => (
                          <td
                            key={i}
                            className={`py-1.5 px-2 text-zinc-600 ${i === 4 ? 'border-l border-zinc-100' : ''}`}
                          >
                            {p.naYin ? (isEn ? (NAYIN_EN_MAP[p.naYin] ?? p.naYin) : p.naYin) : '—'}
                          </td>
                        ))}
                      </tr>
                      <tr>
                        <td className="py-2 px-2 text-left pl-3 text-zinc-400 align-top">
                          {isEn ? 'Stars' : '神煞'}
                        </td>
                        {cols.map((p, i) => (
                          <td
                            key={i}
                            className={`py-2 px-1 align-top text-[11px] leading-5 text-zinc-600 ${i === 4 ? 'border-l border-zinc-100' : ''}`}
                          >
                            {p.shenSha && p.shenSha.length > 0
                              ? p.shenSha.map((s) => (
                                  <div key={s}>{isEn ? (SHENSHA_EN_MAP[s] ?? s) : s}</div>
                                ))
                              : '—'}
                          </td>
                        ))}
                      </tr>
                    </tbody>
                  </table>

                  {/* 胎元 / 胎息 / 命宫 / 身宫 */}
                  <div className="px-4 py-2.5 bg-zinc-50/70 border-t border-zinc-200 flex flex-wrap justify-between gap-3 text-xs text-zinc-700">
                    <span>
                      {isEn
                        ? `Fetal Origin: ${formatGanZhiEn(baziResult.taiYuan)}`
                        : `胎元:${baziResult.taiYuan}`}
                    </span>
                    <span>
                      {isEn
                        ? `Conception: ${formatGanZhiEn(baziResult.taiXi)}`
                        : `胎息:${baziResult.taiXi}`}
                    </span>
                    <span>
                      {isEn
                        ? `Life Palace: ${formatGanZhiEn(baziResult.mingGong)}`
                        : `命宫:${baziResult.mingGong}`}
                    </span>
                    <span>
                      {isEn
                        ? `Body Palace: ${formatGanZhiEn(baziResult.shenGong)}`
                        : `身宫:${baziResult.shenGong}`}
                    </span>
                  </div>

                  {/* 起运 + 司令 + 大运 / 流年 / 流月 三层联动 */}
                  {baziResult.yun &&
                    (() => {
                      const activeDy = baziResult.yun.daYun[selectedDaYunIdx] ?? baziResult.yun.daYun[0];
                      const activeLn = activeDy?.liuNian[selectedLiuNianIdx] ?? activeDy?.liuNian[0];
                      const renderGzBadge = (gz: string) => {
                        const g = gz[0];
                        const z = gz[1];
                        const gEl = STEMS_MAP[g]?.element ?? 'Earth';
                        const zEl = BRANCHES_MAP[z]?.element ?? 'Earth';
                        const gShortZh = SHISHEN_SHORT[getShiShen(dayGan, g)] ?? '';
                        const gShort = isEn ? (SHISHEN_SHORT_EN_MAP[gShortZh] ?? gShortZh) : gShortZh;
                        const zMain =
                          z === '子'
                            ? '癸'
                            : z === '丑'
                              ? '己'
                              : z === '寅'
                                ? '甲'
                                : z === '卯'
                                  ? '乙'
                                  : z === '辰'
                                    ? '戊'
                                    : z === '巳'
                                      ? '丙'
                                      : z === '午'
                                        ? '丁'
                                        : z === '未'
                                          ? '己'
                                          : z === '申'
                                            ? '庚'
                                            : z === '酉'
                                              ? '辛'
                                              : z === '戌'
                                                ? '戊'
                                                : '壬';
                        const zShortZh = SHISHEN_SHORT[getShiShen(dayGan, zMain)] ?? '';
                        const zShort = isEn ? (SHISHEN_SHORT_EN_MAP[zShortZh] ?? zShortZh) : zShortZh;
                        return (
                          <div className="mt-1 space-y-0.5 leading-tight">
                            <div className="flex items-baseline justify-center gap-0.5">
                              <span
                                className="font-serif text-sm font-semibold"
                                style={{ color: ELEMENT_COLORS[gEl] }}
                              >
                                {isEn ? (STEMS_MAP[g]?.pinyin ?? g) : g}
                              </span>
                              <span className="text-[9px] text-zinc-400">{gShort}</span>
                            </div>
                            <div className="flex items-baseline justify-center gap-0.5">
                              <span
                                className="font-serif text-sm font-semibold"
                                style={{ color: ELEMENT_COLORS[zEl] }}
                              >
                                {isEn ? (BRANCHES_MAP[z]?.pinyin ?? z) : z}
                              </span>
                              <span className="text-[9px] text-zinc-400">{zShort}</span>
                            </div>
                          </div>
                        );
                      };

                      return (
                        <div className="p-4 border-t border-zinc-200 space-y-3">
                          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-600">
                            <span>
                              {isEn
                                ? `Luck Start: ${baziResult.yun.startYear}y ${baziResult.yun.startMonth}m ${baziResult.yun.startDay}d after birth (${baziResult.yun.startDate})`
                                : `起运 出生${baziResult.yun.startYear}年${baziResult.yun.startMonth}个月${baziResult.yun.startDay}天 时间 ${baziResult.yun.startDate}`}
                            </span>
                            {baziResult.siLing && (
                              <span>
                                {isEn ? 'Month Commander: ' : '司令：'}
                                <strong
                                  style={{
                                    color:
                                      ELEMENT_COLORS[STEMS_MAP[baziResult.siLing]?.element ?? 'Water'],
                                  }}
                                >
                                  {isEn
                                    ? `${STEMS_MAP[baziResult.siLing]?.pinyin ?? baziResult.siLing} (${STEMS_MAP[baziResult.siLing]?.nameEn ?? ''})`
                                    : baziResult.siLing}
                                </strong>
                              </span>
                            )}
                          </div>

                          {/* 大运行 */}
                          <div className="flex items-stretch gap-1 overflow-x-auto pb-1">
                            <div className="w-8 shrink-0 flex items-center justify-center text-[11px] text-zinc-500 leading-tight text-center">
                              {isEn ? 'Luck' : <>大<br />运</>}
                            </div>
                            {baziResult.yun.daYun.map((dy, idx) => {
                              const active = selectedDaYunIdx === idx;
                              return (
                                <button
                                  key={dy.index}
                                  type="button"
                                  onClick={() => {
                                    setSelectedDaYunIdx(idx);
                                    setSelectedLiuNianIdx(0);
                                  }}
                                  className={`min-w-13 rounded-md border px-1.5 py-1.5 text-center transition-colors cursor-pointer ${
                                    active
                                      ? 'border-zinc-900 bg-zinc-100'
                                      : 'border-zinc-200 bg-white hover:border-zinc-400'
                                  }`}
                                >
                                  <div className="text-[10px] text-zinc-500">{dy.startYear}</div>
                                  <div className="text-[10px] text-zinc-500">
                                    {dy.startAge}
                                    {isEn ? 'y' : '岁'}
                                  </div>
                                  {dy.isXiaoYun ? (
                                    <div className="mt-1 font-serif text-sm text-zinc-800 leading-tight">
                                      {isEn ? 'Minor' : <>小<br />运</>}
                                    </div>
                                  ) : (
                                    renderGzBadge(dy.ganZhi)
                                  )}
                                </button>
                              );
                            })}
                          </div>

                          {/* 流年行 */}
                          {activeDy?.liuNian && (
                            <div className="flex items-stretch gap-1 overflow-x-auto pb-1 border-t border-zinc-100 pt-2">
                              <div className="w-8 shrink-0 flex items-center justify-center text-[11px] text-zinc-500 leading-tight text-center">
                                {isEn ? 'Year' : <>流<br />年</>}
                              </div>
                              {activeDy.liuNian.map((ln, idx) => {
                                const active = selectedLiuNianIdx === idx;
                                return (
                                  <button
                                    key={ln.year}
                                    type="button"
                                    onClick={() => setSelectedLiuNianIdx(idx)}
                                    className={`min-w-13 rounded-md border px-1.5 py-1.5 text-center transition-colors cursor-pointer ${
                                      active
                                        ? 'border-zinc-900 bg-zinc-100'
                                        : 'border-zinc-200 bg-white hover:border-zinc-400'
                                    }`}
                                  >
                                    <div className="text-[10px] text-zinc-500">{ln.year}</div>
                                    <div className="text-[10px] text-zinc-500">
                                      {ln.age}
                                      {isEn ? 'y' : '岁'}
                                    </div>
                                    {renderGzBadge(ln.ganZhi)}
                                    {ln.xiaoYunGanZhi && (
                                      <div className="mt-1 text-[10px] text-zinc-400">
                                        {isEn ? formatGanZhiEn(ln.xiaoYunGanZhi) : ln.xiaoYunGanZhi}
                                      </div>
                                    )}
                                  </button>
                                );
                              })}
                            </div>
                          )}

                          {/* 流月行 */}
                          {activeLn?.liuYue && (
                            <div className="flex items-stretch gap-1 overflow-x-auto pb-1 border-t border-zinc-100 pt-2">
                              <div className="w-8 shrink-0 flex items-center justify-center text-[11px] text-zinc-500 leading-tight text-center">
                                {isEn ? 'Month' : <>流<br />月</>}
                              </div>
                              {activeLn.liuYue.map((ly) => (
                                <div
                                  key={ly.termName}
                                  className="min-w-12 rounded-md border border-zinc-100 bg-zinc-50/50 px-1 py-1.5 text-center"
                                >
                                  <div className="text-[10px] text-zinc-500">
                                    {isEn ? (LIUYUE_TERM_EN_MAP[ly.termName] ?? ly.termName) : ly.termName}
                                  </div>
                                  <div className="text-[10px] text-zinc-400">{ly.termDate}</div>
                                  {renderGzBadge(ly.ganZhi)}
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      );
                    })()}
                </div>
              );
            })()}
          </div>

          {/* 五行能量雷达与平衡进度 (GSAP 动态拉伸) */}
          <div
            className={`w-full rounded-sm bg-white border border-[#E4E4E7] p-5 sm:p-6 mb-8 transition-opacity ${
              isChartDirty ? 'opacity-65' : ''
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2 mb-6">
              <div className="flex items-center gap-2">
                <Compass className="w-4 h-4 text-[#171717]" aria-hidden="true" />
                <h2 className="font-serif text-[17px] sm:text-[18px] font-normal text-[#171717]">
                  {isEn ? 'Five Elements Energy Balance' : '原局五行气场能量分布'}
                </h2>
              </div>
              <span className="text-[12px] text-[#52525B]">
                {isEn ? 'Relative 100% distribution' : '总计 100% 相对生克比例'}
              </span>
            </div>

            <div ref={chartBarsRef} className="space-y-3">
              {baziResult.fiveElements.map((el, i) => (
                <div key={i} className="flex items-center gap-2 sm:gap-3 text-xs">
                  <span className="w-16 sm:w-20 font-medium text-[#171717] shrink-0 text-left">
                    {isEn ? el.element : el.elementZh} ({el.count})
                  </span>
                  <div className="flex-1 h-3 bg-[#F5F5F6] border border-[#E4E4E7] rounded-sm overflow-hidden p-0.5">
                    <div
                      className="wuxing-bar h-full rounded-sm transition-all"
                      style={{
                        width: `${el.percentage}%`,
                        backgroundColor: ELEMENT_COLORS[el.element] || '#059669',
                      }}
                    />
                  </div>
                  <span className="w-10 text-right font-mono text-[12px] text-[#52525B] shrink-0">
                    {el.percentage}%
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* AI 命理全息蓝图报告 */}
          <div className="w-full rounded-sm bg-white border border-[#E4E4E7] p-5 sm:p-6 text-left">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-6">
              <div>
                <span className="inline-block px-2 py-0.5 rounded-sm text-[11px] font-medium bg-[#F5F5F6] text-[#52525B] border border-[#E4E4E7] uppercase tracking-wider">
                  {isEn ? 'AI Analysis' : 'AI 命理分析'}
                </span>
                <h3 className="font-serif text-[18px] sm:text-[20px] font-normal text-[#171717] mt-1.5">
                  {isEn ? 'AI BaZi Holographic Insight' : 'AI 命理全息洞察报告'}
                </h3>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {completedCase && !isGeneratingAi && !isChartDirty && (
                  <SaveCaseButton
                    key={reportKey}
                    reading={completedCase}
                    lang={lang}
                    disabled={isGeneratingAi || isFollowUpPending || isChartDirty}
                    hasUnsavedChanges={hasUnsavedChanges}
                    initialId={savedCaseId}
                    initialTitle={savedCaseTitle}
                    suggestedName={suggestedCaseName}
                    onSaved={(id: string, title: string) => {
                      setSavedCaseId(id);
                      setSavedCaseTitle(title);
                      const snap: SavedBaziSnapshot = {
                        caseId: id,
                        title,
                        fullContent: completedCase.fullContent,
                        question: completedCase.question ?? '',
                        ...(completedCase.pastExperiences
                          ? { pastExperiences: completedCase.pastExperiences }
                          : {}),
                        chatHistory: followUpTurns,
                      };
                      setSavedSnapshot(snap);
                      saveSavedBaziSnapshot(accountUserId, snap);
                    }}
                  />
                )}
                <button
                  type="button"
                  onClick={handleGenerateAiReport}
                  disabled={isGeneratingAi || isFollowUpPending || isChartDirty}
                  className="min-h-[40px] px-5 py-2 rounded-sm bg-[#171717] hover:bg-[#333333] text-white text-[13px] font-medium flex items-center gap-2 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#171717]"
                >
                  <Sparkles className="w-3.5 h-3.5 text-white" aria-hidden="true" />
                  <span>
                    {isEn
                      ? isGeneratingAi
                        ? 'Analyzing BaZi Stems & Branches...'
                        : draftQuestion
                          ? 'Read My Question'
                          : 'Comprehensive Reading'
                      : isGeneratingAi
                        ? 'AI 正在推演干支生克...'
                        : draftQuestion
                          ? '解读我的问题'
                          : '综合解读'}
                  </span>
                </button>
              </div>
            </div>

            {/* 当前测算问题展示（生成前亦展示；若在旧报告后修改过问题，清晰区分下一问与当前报告问题） */}
            {(isQuestionEditedSinceReport || draftQuestion || (hasReportContext && reportQuestion)) && (
              <div className="mb-4 rounded-sm bg-[#F5F5F6] border border-[#E4E4E7] px-3.5 py-2.5 space-y-2">
                {isQuestionEditedSinceReport ? (
                  <>
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-0.5">
                        <span className="text-[11px] font-medium text-[#171717]">
                          {isEn ? 'Next Question (Pending New Reading)' : '当前测算问题（待生成新解读）'}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            primaryQuestionRef.current?.focus();
                            primaryQuestionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                          }}
                          className="text-[11px] text-[#52525B] hover:text-[#171717] underline underline-offset-2 cursor-pointer"
                        >
                          {isEn ? 'Change question' : '修改问题'}
                        </button>
                      </div>
                      <p className="text-[13px] text-[#171717] whitespace-pre-wrap">
                        {draftQuestion ||
                          (isEn
                            ? 'Comprehensive reading (no specific question)'
                            : '综合解读（未指定具体问题）')}
                      </p>
                    </div>
                    <div className="pt-2 border-t border-[#E4E4E7]">
                      <div className="text-[11px] font-medium text-[#52525B] mb-0.5">
                        {isEn ? 'Existing Report Question' : '当前报告对应问题'}
                      </div>
                      <p className="text-[12px] text-[#52525B] whitespace-pre-wrap">
                        {reportQuestion ||
                          (isEn
                            ? 'Comprehensive reading (no specific question)'
                            : '综合解读（未指定具体问题）')}
                      </p>
                    </div>
                  </>
                ) : (
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-0.5">
                      <span className="text-[11px] font-medium text-[#52525B]">
                        {isEn ? 'Current Question' : '当前测算问题'}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          primaryQuestionRef.current?.focus();
                          primaryQuestionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                        }}
                        className="text-[11px] text-[#52525B] hover:text-[#171717] underline underline-offset-2 cursor-pointer"
                      >
                        {isEn ? 'Change question' : '修改问题'}
                      </button>
                    </div>
                    <p className="text-[13px] text-[#171717] whitespace-pre-wrap">
                      {draftQuestion || reportQuestion}
                    </p>
                  </div>
                )}
              </div>
            )}

            {/* 过往经历参考展示（若在旧报告后修改过经历，清晰区分待生成与原报告绑定经历） */}
            {(isPastExperiencesEditedSinceReport ||
              draftPastExperiences ||
              (hasReportContext && reportPastExperiences)) && (
              <div className="mb-4 rounded-sm bg-[#F5F5F6] border border-[#E4E4E7] px-3.5 py-2.5 space-y-2">
                {isPastExperiencesEditedSinceReport ? (
                  <>
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-0.5">
                        <span className="text-[11px] font-medium text-[#171717]">
                          {isEn
                            ? 'Next Reading Past Experiences (Pending New Reading)'
                            : '当前填写的过往经历（待生成新解读）'}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            pastExperiencesRef.current?.focus();
                            pastExperiencesRef.current?.scrollIntoView({
                              behavior: 'smooth',
                              block: 'center',
                            });
                          }}
                          className="text-[11px] text-[#52525B] hover:text-[#171717] underline underline-offset-2 cursor-pointer"
                        >
                          {isEn ? 'Edit experiences' : '修改经历'}
                        </button>
                      </div>
                      <p className="text-[13px] text-[#171717] whitespace-pre-wrap">
                        {draftPastExperiences ||
                          (isEn ? 'None (cleared for next reading)' : '未填写（下次解读将不附带过往经历）')}
                      </p>
                      <p className="mt-1 text-[11px] text-[#71717A]">
                        {isEn
                          ? 'Existing results, saved cases, and follow-ups remain tied to the original reported experiences below.'
                          : '已有报告、手动保存的案例与追问仍绑定下方原报告提交的过往经历。'}
                      </p>
                    </div>
                    <div className="pt-2 border-t border-[#E4E4E7]">
                      <div className="text-[11px] font-medium text-[#52525B] mb-0.5">
                        {isEn ? 'Original Reported Experiences (Bound to Report)' : '当前报告对应过往经历'}
                      </div>
                      <p className="text-[12px] text-[#52525B] whitespace-pre-wrap">
                        {reportPastExperiences ||
                          (isEn ? 'None provided for this report' : '本次报告未附带过往经历')}
                      </p>
                    </div>
                  </>
                ) : (
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-0.5">
                      <span className="text-[11px] font-medium text-[#52525B]">
                        {isEn ? 'Self-Reported Past Experiences' : '过往经历参考'}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          pastExperiencesRef.current?.focus();
                          pastExperiencesRef.current?.scrollIntoView({
                            behavior: 'smooth',
                            block: 'center',
                          });
                        }}
                        className="text-[11px] text-[#52525B] hover:text-[#171717] underline underline-offset-2 cursor-pointer"
                      >
                        {isEn ? 'Edit experiences' : '修改经历'}
                      </button>
                    </div>
                    <p className="text-[13px] text-[#171717] whitespace-pre-wrap">
                      {draftPastExperiences || reportPastExperiences}
                    </p>
                  </div>
                )}
              </div>
            )}

            {/* 报告流中断或错误提示 + 重试 */}
            {reportError && !isGeneratingAi && (
              <div
                role="alert"
                className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-sm border border-[#B84034]/30 bg-[#FEF2F2] px-3.5 py-2.5 text-[12px] text-[#B84034]"
              >
                <div className="flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{reportError}</span>
                </div>
                <button
                  type="button"
                  onClick={handleGenerateAiReport}
                  disabled={isChartDirty || isFollowUpPending}
                  className="inline-flex items-center gap-1 rounded-sm border border-[#B84034]/40 bg-white px-2.5 py-1 text-[11px] font-medium text-[#B84034] hover:bg-[#FEE2E2] transition-colors cursor-pointer disabled:opacity-50"
                >
                  <RotateCcw className="w-3 h-3" aria-hidden="true" />
                  <span>{isEn ? 'Retry' : '重试'}</span>
                </button>
              </div>
            )}

            {aiReport ? (
              <div className="border-t border-[#E4E4E7] pt-6 animate-in fade-in">
                {reportInterrupted && !isGeneratingAi && (
                  <div className="mb-3 text-[11px] text-[#71717A]">
                    {isEn
                      ? 'Showing partial output from the interrupted stream:'
                      : '以下为中断前已接收的部分报告内容：'}
                  </div>
                )}
                <MarkdownView
                  content={aiReport}
                  className="text-[13px] sm:text-[14px] leading-relaxed text-[#171717]"
                />

                {completedCase && !isGeneratingAi && !isChartDirty && !isFollowUpPending && followUpError && streamingReply && (
                  <div className="mt-4 rounded-sm border border-[#E4E4E7] bg-[#F5F5F6] p-3.5 text-[12px] text-[#52525B]">
                    <div className="font-medium text-[#171717] mb-1">
                      {isEn ? 'Partial follow-up reply before interruption:' : '中断前已接收的部分追问回复：'}
                    </div>
                    <MarkdownView
                      content={streamingReply}
                      className="text-[13px] leading-relaxed text-[#171717]"
                    />
                  </div>
                )}

                {completedCase && !isGeneratingAi && !isChartDirty && (
                  <BaziFollowUp
                    turns={followUpTurns}
                    pendingQuestion={pendingQuestion}
                    streamingReply={streamingReply}
                    isPending={isFollowUpPending}
                    error={followUpError}
                    disabled={isGeneratingAi || isChartDirty}
                    lang={lang}
                    onSubmit={handleFollowUpSubmit}
                    onRetry={handleFollowUpRetry}
                  />
                )}
              </div>
            ) : (
              <div className="py-8 text-center text-[13px] text-[#52525B] border-t border-[#E4E4E7]">
                {isGeneratingAi
                  ? isEn
                    ? 'AI is analyzing your BaZi chart...'
                    : 'AI 正在推演您的八字命盘，请稍候...'
                  : isEn
                    ? 'Click the button above to generate AI insights covering career trajectory, wealth affinity, romance harmony, and constitutional balance.'
                    : '点击上方按钮，让 AI 依据你八字的十神与五行原局，生成事业、财富、姻缘与开运指导。'}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
