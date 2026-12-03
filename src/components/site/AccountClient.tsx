'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { CONTAINER } from './constants';
import { UserAvatar } from './UserAvatar';
import { useUser } from '@/lib/auth/use-user';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';
import { PAID_READINGS_ENABLED, READING_COST } from '@/lib/points/constants';
import { parseBaziBirthInput } from '@/lib/metaphysics/bazi-input';
import { getSavedReadings, deleteSavedReading, type SavedReading } from '@/lib/storage/reading-history';
import {
  deleteAccountBaziCase,
  listAccountBaziCases,
  mergeSavedReadings,
} from '@/lib/storage/account-bazi-cases';
import { MarkdownView } from '@/components/common/MarkdownView';
import { ChevronDown, ChevronUp, Copy, Check, Trash2, MessageSquare, BookOpen, Gift, Loader2, CreditCard, Folder, AlertCircle, RotateCw } from 'lucide-react';

interface LedgerEntry {
  id: number;
  kind: string;
  amount: number;
  balance_after: number;
  ref_id: string | null;
  created_at: string;
}

const KIND_LABELS: Record<string, [string, string]> = {
  signup_bonus: ['注册奖励', 'Signup bonus'],
  daily_claim: ['每日领取', 'Daily claim'],
  purchase: ['购买积分', 'Purchase'],
  reading_spend: ['测算消费', 'Reading'],
  refund: ['积分退还', 'Refund'],
  expire: ['积分过期', 'Expired']
};

const CASE_TYPE_LABELS: Record<SavedReading['type'], { zh: string; en: string }> = {
  tarot: { zh: '塔罗牌阵', en: 'Tarot' },
  liuyao: { zh: '纳甲六爻', en: 'I Ching' },
  liuyao_vision: { zh: '识图六爻', en: 'Vision I Ching' },
  bazi: { zh: '八字命理', en: 'BaZi' },
  meihua: { zh: '梅花易数', en: 'Meihua' },
  qimen: { zh: '奇门遁甲', en: 'Qimen' },
  liuren: { zh: '大六壬', en: 'Liu Ren' },
  ziwei: { zh: '紫微斗数', en: 'Zi Wei' }
};

const CASE_FOLDERS: Array<{
  id: string;
  zh: string;
  en: string;
  types: SavedReading['type'][];
  showItemTypeBadge?: boolean;
}> = [
  { id: 'liuyao', zh: '六爻', en: 'Liu Yao', types: ['liuyao', 'liuyao_vision'], showItemTypeBadge: true },
  { id: 'bazi', zh: '八字', en: 'BaZi', types: ['bazi'] },
  { id: 'tarot', zh: '塔罗', en: 'Tarot', types: ['tarot'] },
  { id: 'meihua', zh: '梅花易数', en: 'Meihua', types: ['meihua'] },
  { id: 'qimen', zh: '奇门遁甲', en: 'Qimen', types: ['qimen'] },
  { id: 'liuren', zh: '大六壬', en: 'Liu Ren', types: ['liuren'] },
  { id: 'ziwei', zh: '紫微斗数', en: 'Zi Wei', types: ['ziwei'] }
];

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function getCaseRoute(item: SavedReading, lang: string): string | null {
  if (item.type === 'tarot' && item.cards?.length) {
    return `/${lang}/reading?session_id=${encodeURIComponent(item.id)}`;
  }
  if (item.type === 'liuyao' && (item.liuyaoReading || UUID_RE.test(item.id))) {
    return `/${lang}/east/liuyao?session_id=${encodeURIComponent(item.id)}`;
  }
  if (item.type === 'bazi' && parseBaziBirthInput(item.baziInput, { defaultMissing: false })) {
    return `/${lang}/east/bazi?session_id=${encodeURIComponent(item.id)}`;
  }
  return null;
}

function formatDateTime(iso: string): string {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function AccountClient({ lang = 'zh' }: { lang?: string }) {
  const isEn = lang === 'en';
  const router = useRouter();
  const supabase = useMemo(() => createSupabaseBrowserClient(), []);
  const { loading, user, balance, dailyClaimed, refresh } = useUser();
  const currentUserId = user?.id ?? null;

  const [ledgerState, setLedgerState] = useState<{
    userId: string | null;
    entries: LedgerEntry[] | null;
  }>({ userId: null, entries: null });
  const [claiming, setClaiming] = useState(false);
  const [claimError, setClaimError] = useState('');
  const [localReadings, setLocalReadings] = useState<SavedReading[]>(() =>
    typeof window !== 'undefined' ? getSavedReadings() : []
  );
  const [cloudLiuyaoState, setCloudLiuyaoState] = useState<{
    userId: string | null;
    cases: SavedReading[];
  }>({ userId: null, cases: [] });
  const [cloudBaziState, setCloudBaziState] = useState<{
    userId: string | null;
    cases: SavedReading[];
    error: string | null;
  }>({ userId: null, cases: [], error: null });
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [deleteRetryState, setDeleteRetryState] = useState<{
    userId: string | null;
    item: SavedReading;
  } | null>(null);
  const [expandedReadingId, setExpandedReadingId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const ledger = currentUserId && ledgerState.userId === currentUserId ? ledgerState.entries : null;
  const activeCloudLiuyaoCases = useMemo(
    () => (currentUserId && cloudLiuyaoState.userId === currentUserId ? cloudLiuyaoState.cases : []),
    [currentUserId, cloudLiuyaoState]
  );
  const activeCloudBaziCases = useMemo(
    () => (currentUserId && cloudBaziState.userId === currentUserId ? cloudBaziState.cases : []),
    [currentUserId, cloudBaziState]
  );
  const baziCloudError =
    currentUserId && cloudBaziState.userId === currentUserId ? cloudBaziState.error : null;
  const deleteRetryItem =
    currentUserId && deleteRetryState?.userId === currentUserId ? deleteRetryState.item : null;

  const cloudBaziIds = useMemo(
    () => new Set(activeCloudBaziCases.map((c) => c.id)),
    [activeCloudBaziCases]
  );

  const savedReadings = useMemo(
    () => mergeSavedReadings(localReadings, [...activeCloudLiuyaoCases, ...activeCloudBaziCases]),
    [localReadings, activeCloudLiuyaoCases, activeCloudBaziCases]
  );

  const groupedFolders = useMemo(() => {
    const sorted = [...savedReadings].sort(
      (a, b) => (new Date(b.timestamp).getTime() || 0) - (new Date(a.timestamp).getTime() || 0)
    );
    const knownTypes = new Set(CASE_FOLDERS.flatMap((folder) => folder.types));
    const folders = CASE_FOLDERS.flatMap((folder) => {
      const items = sorted.filter((item) => folder.types.includes(item.type));
      return items.length
        ? [{
            id: folder.id,
            zh: folder.zh,
            en: folder.en,
            showItemTypeBadge: Boolean(folder.showItemTypeBadge),
            items
          }]
        : [];
    });
    const otherItems = sorted.filter((item) => !knownTypes.has(item.type));
    if (otherItems.length) {
      folders.push({
        id: 'other',
        zh: '其他',
        en: 'Other',
        showItemTypeBadge: true,
        items: otherItems
      });
    }
    return folders;
  }, [savedReadings]);

  // 卡密兑换状态
  const [redeemCode, setRedeemCode] = useState('');
  const [redeeming, setRedeeming] = useState(false);
  const [redeemSuccess, setRedeemSuccess] = useState('');
  const [redeemError, setRedeemError] = useState('');

  useEffect(() => {
    if (!currentUserId) return;
    let cancelled = false;
    // 若已登录，同步拉取云端保存的六爻会话，合并去重
    fetch('/api/east/liuyao/sessions', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (cancelled) return;
        if (data?.sessions && Array.isArray(data.sessions)) {
          const cloudReadings: SavedReading[] = data.sessions.map((s: {
            id: string;
            question: string;
            created_at: string;
            reading_snapshot?: {
              primaryHexagram?: { nameEn?: string; nameZh?: string };
              transformedHexagram?: { nameZh?: string };
              ai_report?: string;
            };
          }) => ({
            id: s.id,
            type: 'liuyao',
            title: isEn
              ? `【${s.reading_snapshot?.primaryHexagram?.nameEn || 'I Ching'}】Reading`
              : `【${s.reading_snapshot?.primaryHexagram?.nameZh || '纳甲六爻'}】神谕`,
            question: s.question,
            timestamp: s.created_at,
            summary: s.reading_snapshot?.ai_report?.slice(0, 140) || (isEn ? 'I Ching divination' : '纳甲六爻神谕'),
            fullContent: s.reading_snapshot?.ai_report || '',
            hexagram: {
              primary: s.reading_snapshot?.primaryHexagram?.nameZh || '',
              transformed: s.reading_snapshot?.transformedHexagram?.nameZh || undefined
            }
          }));

          setCloudLiuyaoState({ userId: currentUserId, cases: cloudReadings });
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [currentUserId, isEn]);

  const loadCloudBaziCases = useCallback(async () => {
    if (!currentUserId) return;
    setCloudBaziState((prev) => ({
      userId: currentUserId,
      cases: prev.userId === currentUserId ? prev.cases : [],
      error: null,
    }));
    try {
      const cloudCases = await listAccountBaziCases();
      setCloudBaziState({ userId: currentUserId, cases: cloudCases, error: null });
    } catch {
      setCloudBaziState((prev) => ({
        userId: currentUserId,
        cases: prev.userId === currentUserId ? prev.cases : [],
        error: isEn
          ? 'Could not load cloud BaZi cases. Retry to sync.'
          : '云端八字案例加载失败，请点击重试。',
      }));
    }
  }, [currentUserId, isEn]);

  useEffect(() => {
    if (!currentUserId) return;
    let cancelled = false;
    void listAccountBaziCases()
      .then((cloudCases) => {
        if (cancelled) return;
        setCloudBaziState({ userId: currentUserId, cases: cloudCases, error: null });
      })
      .catch(() => {
        if (cancelled) return;
        setCloudBaziState({
          userId: currentUserId,
          cases: [],
          error: isEn
            ? 'Could not load cloud BaZi cases. Retry to sync.'
            : '云端八字案例加载失败，请点击重试。',
        });
      });
    return () => {
      cancelled = true;
    };
  }, [currentUserId, isEn]);

  const handleCopySaved = (reading: SavedReading) => {
    let full = isEn ? `【YiTarot · Divination Record】\n` : `【YiTarot · 测算档案】\n`;
    full += `${isEn ? 'Title' : '标题'}：${reading.title}\n`;
    if (reading.question) full += `${isEn ? 'Inquiry' : '事项'}：${reading.question}\n`;
    if (reading.cards?.length) {
      full += `${isEn ? 'Spread' : '牌阵'}：${reading.cards.map(c => `${c.position} - ${c.name}${c.isReversed ? ' (逆位)' : ''}`).join('; ')}\n`;
    }
    if (reading.hexagram) {
      full += `${isEn ? 'Hexagram' : '卦象'}：本卦 ${reading.hexagram.primary}${reading.hexagram.transformed ? ` -> 变卦 ${reading.hexagram.transformed}` : ''}\n`;
    }
    full += `\n【${isEn ? 'Report' : '解读正文'}】\n${reading.fullContent}\n`;
    if (reading.chatHistory?.length) {
      full += `\n【${isEn ? 'Follow-up Dialogues' : '追问对话'}】\n`;
      reading.chatHistory.forEach(m => {
        full += `${m.role === 'user' ? (isEn ? 'Q: ' : '问：') : (isEn ? 'A: ' : '答：')}${m.text}\n`;
      });
    }
    navigator.clipboard.writeText(full);
    setCopiedId(reading.id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleDeleteSaved = async (item: SavedReading) => {
    if (deletingId) return;
    if (currentUserId) {
      setCloudBaziState((prev) =>
        prev.userId === currentUserId ? { ...prev, error: null } : prev
      );
    }
    setDeleteRetryState(null);

    if (item.type === 'bazi' && cloudBaziIds.has(item.id)) {
      setDeletingId(item.id);
      try {
        await deleteAccountBaziCase(item.id);
        deleteSavedReading(item.id);
        setLocalReadings((prev) => prev.filter((r) => r.id !== item.id));
        setCloudBaziState((prev) =>
          prev.userId === currentUserId
            ? { ...prev, cases: prev.cases.filter((r) => r.id !== item.id), error: null }
            : prev
        );
        if (expandedReadingId === item.id) setExpandedReadingId(null);
      } catch {
        setDeleteRetryState({ userId: currentUserId, item });
        setCloudBaziState((prev) => ({
          userId: currentUserId,
          cases: prev.userId === currentUserId ? prev.cases : [],
          error: isEn
            ? `Failed to delete "${item.title}" from cloud. Click Retry to try again.`
            : `从云端删除「${item.title}」失败，请点击重试。`,
        }));
      } finally {
        setDeletingId(null);
      }
      return;
    }

    deleteSavedReading(item.id);
    setLocalReadings((prev) => prev.filter((r) => r.id !== item.id));
    setCloudLiuyaoState((prev) =>
      prev.userId === currentUserId
        ? { ...prev, cases: prev.cases.filter((r) => r.id !== item.id) }
        : prev
    );
    if (expandedReadingId === item.id) setExpandedReadingId(null);
  };

  // 未登录 → 登录页
  useEffect(() => {
    if (!loading && !user) {
      router.replace(`/${lang}/login`);
    }
  }, [loading, user, router, lang]);

  const loadLedger = useCallback(async () => {
    try {
      const res = await fetch('/api/points/ledger', { cache: 'no-store' });
      if (res.status === 401) return null;
      const data = (await res.json()) as { entries: LedgerEntry[] };
      return data.entries ?? [];
    } catch {
      return [];
    }
  }, []);

  useEffect(() => {
    if (!currentUserId) return;
    let cancelled = false;
    void loadLedger().then((entries) => {
      if (!cancelled && entries !== null) {
        setLedgerState({ userId: currentUserId, entries });
      }
    });
    return () => {
      cancelled = true;
    };
  }, [currentUserId, loadLedger]);

  const handleClaim = async () => {
    if (claiming || dailyClaimed) return;
    setClaiming(true);
    setClaimError('');
    try {
      const res = await fetch('/api/points/daily-claim', { method: 'POST' });
      if (res.status === 401) {
        router.replace(`/${lang}/login`);
        return;
      }
      const data = (await res.json()) as { status?: string; message?: string };
      if (data.status === 'ok') {
        await refresh();
        const entries = await loadLedger();
        if (entries !== null && currentUserId) {
          setLedgerState({ userId: currentUserId, entries });
        }
      } else if (data.status === 'already_claimed') {
        await refresh();
      } else {
        setClaimError(isEn ? 'Claim failed, please retry.' : '领取失败，请稍后重试。');
      }
    } catch {
      setClaimError(isEn ? 'Claim failed, please retry.' : '领取失败，请稍后重试。');
    } finally {
      setClaiming(false);
    }
  };

  const handleRedeem = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = redeemCode.trim().toUpperCase();
    if (!clean) return;

    setRedeeming(true);
    setRedeemError('');
    setRedeemSuccess('');

    try {
      const res = await fetch('/api/points/redeem', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: clean })
      });
      const data = await res.json();
      if (data.ok) {
        setRedeemSuccess(
          isEn
            ? `+${data.pointsAdded} points added! New balance: ◆ ${data.newBalance}`
            : `✓ 成功充值 +${data.pointsAdded} 积分！当前余额：◆ ${data.newBalance}`
        );
        setRedeemCode('');
        await refresh();
        const entries = await loadLedger();
        if (entries !== null && currentUserId) {
          setLedgerState({ userId: currentUserId, entries });
        }
      } else {
        setRedeemError(data.message || (isEn ? 'Redemption failed' : '兑换失败，请检查卡密'));
      }
    } catch {
      setRedeemError(isEn ? 'Network error' : '网络异常，请重试');
    } finally {
      setRedeeming(false);
    }
  };

  const handleSignOut = async () => {
    setCloudLiuyaoState({ userId: null, cases: [] });
    setCloudBaziState({ userId: null, cases: [], error: null });
    setDeleteRetryState(null);
    setLedgerState({ userId: null, entries: null });
    await supabase.auth.signOut();
    router.replace(`/${lang}`);
    router.refresh();
  };

  if (loading || !user) {
    return (
      <div className={`${CONTAINER} flex min-h-[60svh] items-center justify-center py-24`}>
        <p className="text-[13px] text-whisper">{isEn ? 'Loading…' : '加载中…'}</p>
      </div>
    );
  }

  return (
    <div className={`${CONTAINER} pb-24 pt-16 lg:pt-24`}>
      {/* 用户信息 + 退出 */}
      <div className="mkt-rise flex items-center justify-between gap-6">
        <div className="flex items-center gap-4">
          <UserAvatar user={user} size={56} />
          <div className="min-w-0">
            <p className="truncate text-[15px] font-medium text-ink">{user.display_name || user.email}</p>
            <p className="mt-0.5 truncate text-[12.5px] text-whisper">{user.email}</p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleSignOut}
          className="shrink-0 rounded-full border border-line px-4 py-2 text-[12.5px] text-soft transition-colors hover:border-ink/25 hover:text-ink"
        >
          {isEn ? 'Sign out' : '退出登录'}
        </button>
      </div>

      {/* 余额大数字 + 充值入口 */}
      <div className="mkt-rise mkt-rise-1 mt-12 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[12px] tracking-[0.14em] text-whisper">
            {isEn ? 'CURRENT BALANCE' : '当前积分'}
          </p>
          <p className="mt-2 font-serif text-[56px] leading-none text-ink tabular-nums lg:text-[64px]">
            {balance}
          </p>
        </div>
        {PAID_READINGS_ENABLED ? (
          <Link
            href={`/${lang}/pricing`}
            className="inline-flex h-11 items-center justify-center gap-2 rounded-full bg-ink px-6 text-[13px] font-medium text-white transition-opacity hover:opacity-85 sm:w-auto"
          >
            <CreditCard className="h-3.5 w-3.5" />
            <span>{isEn ? 'Buy points' : '购买充值积分'}</span>
          </Link>
        ) : null}
      </div>

      {/* 每日领取 */}
      {PAID_READINGS_ENABLED ? (
        <div className="mkt-rise mkt-rise-2 mt-8 rounded-[14px] border border-line bg-white p-6 sm:p-8">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-[16px] font-semibold text-ink">
                {isEn ? 'Daily claim' : '每日领取'}
              </h2>
              <p className="mt-1.5 text-[13px] text-soft">
                {isEn
                  ? `Claim ${READING_COST} free points today, resets at midnight (UTC+8).`
                  : `今日可领 ${READING_COST} 积分，北京时间每日 00:00 重置。`}
              </p>
              {claimError ? <p className="mt-1.5 text-[12px] text-[#B84034]">{claimError}</p> : null}
            </div>

            <button
              type="button"
              onClick={handleClaim}
              disabled={claiming || dailyClaimed}
              className={`inline-flex h-11 shrink-0 items-center justify-center rounded-full px-6 text-[13px] transition-opacity sm:w-auto ${
                dailyClaimed
                  ? 'cursor-default bg-mist text-whisper'
                  : 'bg-ink text-white hover:opacity-80 disabled:opacity-50'
              }`}
            >
              {dailyClaimed
                ? isEn
                  ? 'Claimed today'
                  : '今日已领取'
                : claiming
                  ? isEn
                    ? 'Claiming…'
                    : '领取中…'
                  : isEn
                    ? `Claim ${READING_COST} points`
                    : `领取今日 ${READING_COST} 积分`}
            </button>
          </div>
        </div>
      ) : null}

      {/* 卡密兑换区 */}
      <div className="mkt-rise mkt-rise-2 mt-6 rounded-[14px] border border-line bg-white p-6 sm:p-8">
        <div className="flex items-center gap-2">
          <Gift className="h-4 w-4 text-ink" />
          <h2 className="text-[16px] font-semibold text-ink">
            {PAID_READINGS_ENABLED
              ? isEn
                ? 'Redeem code'
                : '卡密 / 礼品兑换码充值'
              : isEn
                ? 'Redeem existing code'
                : '已有兑换码兑换'}
          </h2>
        </div>
        <p className="mt-1.5 text-[13px] text-soft">
          {PAID_READINGS_ENABLED
            ? isEn
              ? 'Enter your 16-character code to add points to your account instantly.'
              : '输入已获得的官方兑换码，为当前账户增加积分。'
            : isEn
              ? 'Enter an already-issued code to add it to your existing balance.'
              : '如有已发放的官方兑换码，仍可在此输入兑换并计入账户余额。'}
        </p>

        <form onSubmit={handleRedeem} className="mt-4 flex flex-col gap-3 sm:flex-row max-w-[600px]">
          <input
            type="text"
            value={redeemCode}
            onChange={(e) => setRedeemCode(e.target.value.toUpperCase())}
            placeholder={isEn ? 'Enter redemption code (YITA...)' : '请输入卡密兑换码 (如 YITA...)'}
            className="h-10 flex-1 rounded-full border border-line bg-mist/30 px-4 font-mono text-[13px] text-ink placeholder:text-whisper focus:border-ink focus:bg-white focus:outline-none"
          />
          <button
            type="submit"
            disabled={redeeming || !redeemCode.trim()}
            className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-full bg-ink px-6 text-[13px] font-medium text-white transition-opacity hover:opacity-85 disabled:opacity-40"
          >
            {redeeming ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin text-white" />
            ) : (
              <span>{isEn ? 'Redeem' : '立即兑换'}</span>
            )}
          </button>
        </form>

        {redeemSuccess ? (
          <p className="mt-2.5 text-[12.5px] font-medium text-emerald-700">{redeemSuccess}</p>
        ) : null}
        {redeemError ? (
          <p className="mt-2.5 text-[12.5px] font-medium text-red-600">{redeemError}</p>
        ) : null}
      </div>

      {/* 我的案例 */}
      <div className="mkt-rise mkt-rise-3 mt-12">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-[16px] font-semibold text-ink">
              {isEn ? 'My cases' : '我的案例'}
            </h2>
            <p className="mt-1 text-[12.5px] text-whisper">
              {isEn
                ? 'Review your saved Tarot, I Ching, BaZi, and Eastern divination cases.'
                : '回顾你手动保存的塔罗、六爻、八字与东方术数推演案例。'}
            </p>
          </div>
          <span className="text-[12px] font-mono text-soft tabular-nums">
            {savedReadings.length} {isEn ? 'records' : '条档案'}
          </span>
        </div>

        <div className="mt-4 border-t border-line">
          {baziCloudError && (
            <div
              role="alert"
              className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-red-200 bg-red-50/50 px-3.5 py-2.5 text-xs text-red-700"
            >
              <div className="flex items-center gap-1.5">
                <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{baziCloudError}</span>
              </div>
              <button
                type="button"
                onClick={() => {
                  if (deleteRetryItem) {
                    void handleDeleteSaved(deleteRetryItem);
                  } else {
                    void loadCloudBaziCases();
                  }
                }}
                disabled={Boolean(deletingId)}
                className="inline-flex items-center gap-1 rounded border border-red-300 bg-white px-2.5 py-1 text-[11px] font-medium text-red-700 hover:bg-red-50 cursor-pointer disabled:opacity-50"
              >
                <RotateCw className={`h-3 w-3 ${deletingId ? 'animate-spin' : ''}`} aria-hidden="true" />
                <span>{isEn ? 'Retry' : '重试'}</span>
              </button>
            </div>
          )}
          {savedReadings.length === 0 ? (
            <div className="py-10 text-center text-[13px] text-whisper">
              <BookOpen className="mx-auto mb-2 h-5 w-5 text-whisper" />
              <p>{isEn ? 'No saved cases yet. Save a completed reading to view it here.' : '暂无保存的案例。完成测算后点击「保存案例」即可在此查看。'}</p>
            </div>
          ) : (
            <div className="divide-y divide-line">
              {groupedFolders.map((folder) => (
                <details key={folder.id} className="group">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-3 py-3.5 text-left transition-colors hover:bg-mist/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink [&::-webkit-details-marker]:hidden">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <Folder className="h-4 w-4 shrink-0 text-soft" />
                      <span className="truncate text-[14px] font-medium text-ink">
                        {isEn ? folder.en : folder.zh}
                      </span>
                    </div>
                    <div className="flex shrink-0 items-center gap-2.5">
                      <span className="rounded-full bg-mist px-2.5 py-0.5 font-mono text-[11.5px] text-soft tabular-nums">
                        {folder.items.length}
                      </span>
                      <ChevronDown className="h-4 w-4 text-whisper transition-transform duration-200 group-open:rotate-180" />
                    </div>
                  </summary>

                  <div className="divide-y divide-line border-t border-line/70 pl-3 sm:pl-6">
                    {folder.items.map((item) => {
                      const isExpanded = expandedReadingId === item.id;
                      const isCopied = copiedId === item.id;
                      const typeLabel = CASE_TYPE_LABELS[item.type]?.[isEn ? 'en' : 'zh'] ?? item.type;
                      const caseRoute = getCaseRoute(item, lang);
                      return (
                        <div key={item.id} className="py-4 transition-colors">
                          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-2">
                                {folder.showItemTypeBadge && (
                                  <span className="inline-block rounded-full bg-mist px-2.5 py-0.5 text-[11px] font-medium text-ink">
                                    {typeLabel}
                                  </span>
                                )}
                                <h3 className="truncate font-serif text-[15px] font-medium text-ink">
                                  {item.title}
                                </h3>
                              </div>
                              {item.question && (
                                <p className="mt-1 truncate text-[12.5px] text-soft">
                                  {isEn ? 'Inquiry: ' : '事项：'}{item.question}
                                </p>
                              )}
                              <p className="mt-1 text-[11px] font-mono text-whisper">
                                {formatDateTime(item.timestamp)}
                              </p>
                            </div>

                            <div className="flex flex-wrap items-center gap-1.5 sm:shrink-0 sm:pt-0.5">
                              {caseRoute && (
                                <Link
                                  href={caseRoute}
                                  title={isEn ? 'Resume and continue follow-up' : '打开此卦例/牌例继续提问'}
                                  className="flex h-8 items-center gap-1 rounded-full border border-ink bg-ink text-white px-3 text-[12px] font-medium transition-opacity hover:opacity-85"
                                >
                                  <MessageSquare className="h-3 w-3" />
                                  <span className="hidden sm:inline">
                                    {isEn ? 'Resume' : '继续提问'}
                                  </span>
                                </Link>
                              )}
                              <button
                                type="button"
                                onClick={() => handleCopySaved(item)}
                                title={isEn ? 'Copy full record' : '复制完整档案'}
                                className="flex h-8 items-center gap-1 rounded-full border border-line px-3 text-[12px] text-soft transition-colors hover:border-ink/30 hover:text-ink cursor-pointer"
                              >
                                {isCopied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                                <span className="hidden sm:inline">{isCopied ? (isEn ? 'Copied' : '已复制') : (isEn ? 'Copy' : '复制')}</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => void handleDeleteSaved(item)}
                                disabled={deletingId === item.id}
                                title={isEn ? 'Delete record' : '删除此记录'}
                                className="flex h-8 w-8 items-center justify-center rounded-full border border-line text-whisper transition-colors hover:border-red-300 hover:text-red-600 cursor-pointer disabled:opacity-40"
                              >
                                {deletingId === item.id ? (
                                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                ) : (
                                  <Trash2 className="h-3.5 w-3.5" />
                                )}
                              </button>
                              <button
                                type="button"
                                onClick={() => setExpandedReadingId(isExpanded ? null : item.id)}
                                className="flex h-8 items-center gap-1 rounded-full bg-ink px-3 text-[12px] text-white transition-opacity hover:opacity-80 cursor-pointer"
                              >
                                <span>{isExpanded ? (isEn ? 'Collapse' : '收起') : (isEn ? 'View' : '查看完整报告')}</span>
                                {isExpanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                              </button>
                            </div>
                          </div>

                          {isExpanded && (
                            <div className="mt-4 rounded-xl border border-line bg-mist/30 p-5 animate-in fade-in space-y-4">
                              <MarkdownView content={item.fullContent} className="text-[13px] sm:text-[13.5px] leading-relaxed text-ink" />

                              {item.chatHistory && item.chatHistory.length > 0 && (
                                <div className="border-t border-line pt-4 space-y-3">
                                  <h4 className="flex items-center gap-1.5 font-serif text-[13px] font-semibold text-ink">
                                    <MessageSquare className="h-3.5 w-3.5" />
                                    <span>{isEn ? 'Follow-up Dialogues' : '追问与问答记录'}</span>
                                  </h4>
                                  <div className="space-y-2.5">
                                    {item.chatHistory.map((m, idx) => (
                                      <div
                                        key={idx}
                                        className={`rounded-lg p-3 text-xs leading-relaxed ${
                                          m.role === 'user' ? 'bg-white border border-line text-ink font-medium' : 'bg-mist/80 text-soft'
                                        }`}
                                      >
                                        <span className="font-semibold text-ink mr-1.5">{m.role === 'user' ? (isEn ? 'Q: ' : '问：') : (isEn ? 'A: ' : '答：')}</span>
                                        <MarkdownView content={m.text} className="inline text-xs" />
                                      </div>
                                    ))}
                                  </div>
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </details>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* 积分流水 */}
      <div className="mkt-rise mkt-rise-3 mt-12">
        <h2 className="text-[16px] font-semibold text-ink">{isEn ? 'Points history' : '积分流水'}</h2>

        <div className="mt-4 border-t border-line">
          {ledger === null ? (
            <p className="py-8 text-[13px] text-whisper">{isEn ? 'Loading…' : '加载中…'}</p>
          ) : ledger.length === 0 ? (
            <p className="py-8 text-[13px] text-whisper">
              {isEn ? 'No point records yet.' : '暂无积分记录。'}
            </p>
          ) : (
            <ul>
              {ledger.map((entry) => {
                const label = KIND_LABELS[entry.kind]?.[isEn ? 1 : 0] ?? entry.kind;
                const positive = entry.amount > 0;
                return (
                  <li
                    key={entry.id}
                    className="flex items-center justify-between gap-4 border-b border-line py-4"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-[13.5px] text-ink">{label}</p>
                      <p className="mt-0.5 text-[11.5px] text-whisper">{formatDateTime(entry.created_at)}</p>
                    </div>

                    <div className="shrink-0 text-right">
                      <p
                        className={`text-[14px] tabular-nums ${positive ? 'text-ink' : 'text-soft'}`}
                      >
                        {positive ? `+${entry.amount}` : `−${Math.abs(entry.amount)}`}
                      </p>
                      <p className="mt-0.5 text-[11.5px] text-whisper tabular-nums">
                        {isEn ? 'Balance' : '余额'} {entry.balance_after}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
