'use client';

import React, { useMemo, useState } from 'react';
import { Bookmark, BookmarkCheck, AlertCircle } from 'lucide-react';
import { saveReading, type ReadingCaseDraft } from '@/lib/storage/reading-history';

export interface SaveCaseButtonProps {
  reading: ReadingCaseDraft;
  lang?: string;
  disabled?: boolean;
  initialId?: string;
}

export function SaveCaseButton({
  reading,
  lang = 'zh',
  disabled = false,
  initialId,
}: SaveCaseButtonProps) {
  const isEn = lang === 'en';
  const fingerprint = useMemo(() => JSON.stringify(reading), [reading]);

  const [savedId, setSavedId] = useState<string | null>(() => initialId || null);
  const [savedFingerprint, setSavedFingerprint] = useState<string | null>(() =>
    initialId ? fingerprint : null
  );
  const [storageError, setStorageError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string>('');

  const isSaved = Boolean(savedId);
  const hasChanges = isSaved && savedFingerprint !== fingerprint;
  const isUpToDate = isSaved && !hasChanges;

  const buttonLabel = !isSaved
    ? (isEn ? 'Save case' : '保存案例')
    : hasChanges
      ? (isEn ? 'Update case' : '更新案例')
      : (isEn ? 'Case saved' : '已保存');

  const handleSave = () => {
    if (disabled) return;
    setStorageError(null);

    try {
      const entry = saveReading({
        ...reading,
        id: savedId ?? undefined,
      });
      setSavedId(entry.id);
      setSavedFingerprint(fingerprint);
      setStatusMessage(
        isSaved
          ? (isEn ? 'Case updated in local storage.' : '案例已更新到本地存储。')
          : (isEn ? 'Case saved to local storage.' : '案例已保存到本地存储。')
      );
    } catch {
      setStorageError(
        isEn
          ? 'Could not save to local storage. Click to retry.'
          : '本地存储写入失败，请点击重试。'
      );
      setStatusMessage('');
    }
  };

  return (
    <div className="inline-flex flex-col items-start gap-1">
      <button
        type="button"
        onClick={handleSave}
        disabled={disabled}
        aria-pressed={isUpToDate}
        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors border cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#171717] ${
          isUpToDate && !storageError
            ? 'bg-[#F5F5F6] text-[#171717] border-[#E4E4E7] hover:bg-[#E4E4E7]/60'
            : 'bg-white hover:bg-[#F5F5F6] text-[#171717] border-[#8A8A91]'
        }`}
      >
        {isUpToDate && !storageError ? (
          <BookmarkCheck className="w-3.5 h-3.5 text-[#171717]" aria-hidden="true" />
        ) : (
          <Bookmark className="w-3.5 h-3.5 text-[#171717]" aria-hidden="true" />
        )}
        <span>{buttonLabel}</span>
      </button>

      <span className="sr-only" role="status" aria-live="polite">
        {statusMessage}
      </span>

      {storageError && (
        <span
          role="alert"
          aria-live="assertive"
          className="inline-flex items-center gap-1 text-[11px] text-[#B84034]"
        >
          <AlertCircle className="w-3 h-3 shrink-0" aria-hidden="true" />
          <span>{storageError}</span>
        </span>
      )}
    </div>
  );
}
