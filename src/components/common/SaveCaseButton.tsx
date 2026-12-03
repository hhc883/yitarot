'use client';

import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  Bookmark,
  BookmarkCheck,
  AlertCircle,
  CheckCircle2,
  Folder,
  Loader2,
  X,
} from 'lucide-react';
import { useUser } from '@/lib/auth/use-user';
import {
  saveReading,
  type ReadingCaseDraft,
} from '@/lib/storage/reading-history';
import {
  createBaziCaseId,
  saveAccountBaziCase,
} from '@/lib/storage/account-bazi-cases';

export interface SaveCaseButtonProps {
  reading: ReadingCaseDraft;
  lang?: string;
  disabled?: boolean;
  hasUnsavedChanges?: boolean;
  initialId?: string;
  initialTitle?: string;
  suggestedName?: string;
  onSaved?: (id: string, title: string) => void;
}

export function SaveCaseButton({
  reading,
  lang = 'zh',
  disabled = false,
  hasUnsavedChanges,
  initialId,
  initialTitle,
  suggestedName,
  onSaved,
}: SaveCaseButtonProps) {
  const isEn = lang === 'en';
  const isBazi = reading.type === 'bazi';
  const { user, loading: authLoading } = useUser();

  const fingerprint = useMemo(() => JSON.stringify(reading), [reading]);

  const [savedId, setSavedId] = useState<string | null>(() => initialId || null);
  const [savedTitle, setSavedTitle] = useState<string | null>(
    () => initialTitle || null
  );
  const [savedFingerprint, setSavedFingerprint] = useState<string | null>(() =>
    initialId ? fingerprint : null
  );
  const [pendingCaseId, setPendingCaseId] = useState<string | null>(
    () => initialId || null
  );

  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [nameInput, setNameInput] = useState('');
  const [dialogError, setDialogError] = useState<string | null>(null);
  const [cloudSaveFailed, setCloudSaveFailed] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [storageError, setStorageError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string>('');

  const inputRef = useRef<HTMLInputElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const dialogRef = useRef<HTMLDivElement | null>(null);

  const dialogTitleId = useId();
  const dialogDescId = useId();
  const nameInputId = useId();
  const dialogErrorId = useId();

  const isSaved = Boolean(savedId);
  const hasChanges =
    isSaved &&
    (hasUnsavedChanges !== undefined
      ? hasUnsavedChanges
      : savedFingerprint !== fingerprint);
  const isUpToDate = isSaved && !hasChanges;
  const isAuthResolving = isBazi && authLoading;

  const buttonLabel = !isSaved
    ? isEn
      ? 'Save case'
      : '保存案例'
    : hasChanges
      ? isEn
        ? 'Update case'
        : '更新案例'
      : isEn
        ? 'Case saved'
        : '已保存';

  useEffect(() => {
    if (!isDialogOpen) return;
    const raf = window.requestAnimationFrame(() => {
      inputRef.current?.focus();
      inputRef.current?.select();
    });
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isSaving) {
        e.preventDefault();
        setIsDialogOpen(false);
        setDialogError(null);
        setCloudSaveFailed(false);
        window.requestAnimationFrame(() => {
          triggerRef.current?.focus();
        });
        return;
      }

      if (e.key === 'Tab') {
        const container = dialogRef.current;
        if (!container) return;
        const focusables = Array.from(
          container.querySelectorAll<HTMLElement>(
            'button:not(:disabled), [href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])'
          )
        );
        if (focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        const active = document.activeElement as HTMLElement | null;

        if (e.shiftKey) {
          if (!active || active === first || !container.contains(active)) {
            e.preventDefault();
            last.focus();
          }
        } else if (!active || active === last || !container.contains(active)) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isDialogOpen, isSaving]);

  const handleLegacySave = () => {
    setStorageError(null);
    try {
      const entry = saveReading({
        ...reading,
        id: savedId ?? undefined,
      });
      setSavedId(entry.id);
      setSavedTitle(entry.title);
      setSavedFingerprint(fingerprint);
      setStatusMessage(
        isSaved
          ? isEn
            ? 'Case updated in local storage.'
            : '案例已更新到本地存储。'
          : isEn
            ? 'Case saved to local storage.'
            : '案例已保存到本地存储。'
      );
      onSaved?.(entry.id, entry.title);
    } catch {
      setStorageError(
        isEn
          ? 'Could not save to local storage. Click to retry.'
          : '本地存储写入失败，请点击重试。'
      );
      setStatusMessage('');
    }
  };

  const openBaziNameDialog = () => {
    const defaultName = isSaved
      ? savedTitle || initialTitle || reading.title || suggestedName || ''
      : suggestedName || initialTitle || reading.title || '';
    setNameInput(defaultName);
    setDialogError(null);
    setCloudSaveFailed(false);
    setIsDialogOpen(true);
  };

  const handleTriggerClick = () => {
    if (disabled || isSaving || isAuthResolving) return;
    if (!isBazi) {
      handleLegacySave();
      return;
    }
    openBaziNameDialog();
  };

  const handleCancelDialog = () => {
    if (isSaving) return;
    setIsDialogOpen(false);
    setDialogError(null);
    setCloudSaveFailed(false);
    window.requestAnimationFrame(() => {
      triggerRef.current?.focus();
    });
  };

  const handleConfirmBaziSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSaving || disabled || authLoading) return;

    const trimmedTitle = nameInput.trim();
    if (!trimmedTitle) {
      setDialogError(
        isEn ? 'Please enter a case name.' : '请输入案例名称。'
      );
      setCloudSaveFailed(false);
      inputRef.current?.focus();
      return;
    }

    const targetId = savedId ?? pendingCaseId ?? createBaziCaseId();

    setDialogError(null);
    setStorageError(null);
    setPendingCaseId(targetId);

    const payload: ReadingCaseDraft & { id: string } = {
      ...reading,
      id: targetId,
      title: trimmedTitle,
    };

    if (!user) {
      try {
        saveReading(payload);
      } catch {
        setDialogError(
          isEn
            ? 'Could not write to local storage. Please try again.'
            : '本地存储写入失败，请重试。'
        );
        return;
      }

      setSavedId(targetId);
      setSavedTitle(trimmedTitle);
      setSavedFingerprint(fingerprint);
      setCloudSaveFailed(false);
      setIsDialogOpen(false);
      setStatusMessage(
        isSaved
          ? isEn
            ? `Updated "${trimmedTitle}" in My cases / BaZi (local).`
            : `已更新「${trimmedTitle}」到我的案例 / 八字（本地）。`
          : isEn
            ? `Saved "${trimmedTitle}" to My cases / BaZi (local).`
            : `已保存「${trimmedTitle}」到我的案例 / 八字（本地）。`
      );
      onSaved?.(targetId, trimmedTitle);
      window.requestAnimationFrame(() => {
        triggerRef.current?.focus();
      });
      return;
    }

    setIsSaving(true);
    setCloudSaveFailed(false);
    try {
      const cloudCase = await saveAccountBaziCase(payload);
      setSavedId(cloudCase.id);
      setSavedTitle(cloudCase.title);
      setSavedFingerprint(fingerprint);
      setPendingCaseId(cloudCase.id);
      setCloudSaveFailed(false);
      setIsDialogOpen(false);
      setStatusMessage(
        isSaved
          ? isEn
            ? `Updated "${cloudCase.title}" in My cases / BaZi.`
            : `已更新「${cloudCase.title}」到我的案例 / 八字。`
          : isEn
            ? `Saved "${cloudCase.title}" to My cases / BaZi.`
            : `已保存「${cloudCase.title}」到我的案例 / 八字。`
      );
      onSaved?.(cloudCase.id, cloudCase.title);
      window.requestAnimationFrame(() => {
        triggerRef.current?.focus();
      });
    } catch {
      setCloudSaveFailed(true);
      setDialogError(
        isEn
          ? 'Cloud save failed. Click Retry to try again with the same case ID.'
          : '云端保存失败，请点击重试（将保持原案例 ID）。'
      );
      setStatusMessage('');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="inline-flex flex-col items-start gap-1">
      <button
        ref={triggerRef}
        type="button"
        onClick={handleTriggerClick}
        disabled={disabled || isSaving || isAuthResolving}
        aria-pressed={isUpToDate && !storageError}
        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors border cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#171717] ${
          isUpToDate && !storageError
            ? 'bg-[#F5F5F6] text-[#171717] border-[#E4E4E7] hover:bg-[#E4E4E7]/60'
            : 'bg-white hover:bg-[#F5F5F6] text-[#171717] border-[#8A8A91]'
        }`}
      >
        {isSaving ? (
          <Loader2 className="w-3.5 h-3.5 animate-spin text-[#171717]" aria-hidden="true" />
        ) : isUpToDate && !storageError ? (
          <BookmarkCheck className="w-3.5 h-3.5 text-[#171717]" aria-hidden="true" />
        ) : (
          <Bookmark className="w-3.5 h-3.5 text-[#171717]" aria-hidden="true" />
        )}
        <span>{buttonLabel}</span>
      </button>

      {statusMessage && !storageError && (
        <span
          role="status"
          aria-live="polite"
          className="inline-flex items-center gap-1 text-[11px] text-[#52525B]"
        >
          <CheckCircle2 className="w-3 h-3 shrink-0 text-[#171717]" aria-hidden="true" />
          <span>{statusMessage}</span>
        </span>
      )}

      {!statusMessage && (
        <span className="sr-only" role="status" aria-live="polite">
          {statusMessage}
        </span>
      )}

      {storageError && (
        <div
          role="alert"
          aria-live="assertive"
          className="inline-flex flex-wrap items-center gap-1.5 text-[11px] text-[#B84034]"
        >
          <AlertCircle className="w-3 h-3 shrink-0" aria-hidden="true" />
          <span>{storageError}</span>
        </div>
      )}

      {isDialogOpen && (
        <div
          className="fixed inset-0 z-[130] flex items-center justify-center bg-black/40 px-4"
          onClick={handleCancelDialog}
          role="dialog"
          aria-modal="true"
          aria-labelledby={dialogTitleId}
          aria-describedby={dialogDescId}
        >
          <div
            ref={dialogRef}
            className="w-full max-w-[420px] rounded-2xl border border-[#E4E4E7] bg-white p-6 text-left shadow-lg"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="inline-flex items-center gap-1.5 rounded-full border border-[#E4E4E7] bg-[#F5F5F6] px-2.5 py-0.5 text-[11px] font-medium text-[#52525B]">
                  <Folder className="w-3 h-3" aria-hidden="true" />
                  <span>{isEn ? 'My cases / BaZi' : '我的案例 / 八字'}</span>
                </div>
                <h2
                  id={dialogTitleId}
                  className="mt-2.5 font-serif text-[18px] font-medium text-[#171717]"
                >
                  {isSaved
                    ? isEn
                      ? 'Update BaZi case'
                      : '更新八字案例'
                    : isEn
                      ? 'Save BaZi case'
                      : '保存八字案例'}
                </h2>
              </div>

              <button
                type="button"
                onClick={handleCancelDialog}
                disabled={isSaving}
                aria-label={isEn ? 'Close dialog' : '关闭弹窗'}
                className="-mr-1 -mt-1 flex h-8 w-8 items-center justify-center rounded-full text-[#52525B] transition-colors hover:bg-[#F5F5F6] hover:text-[#171717] cursor-pointer disabled:opacity-40"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <p id={dialogDescId} className="mt-1.5 text-xs leading-relaxed text-[#52525B]">
              {user
                ? isEn
                  ? 'Give this chart reading a clear name so you can find and reopen it across devices.'
                  : '为这份八字档案命名，保存后可在「我的案例 / 八字」中跨设备查看与继续追问。'
                : isEn
                  ? 'Give this chart reading a clear name to save it to your local browser cases.'
                  : '为这份八字档案命名，保存后可在「我的案例 / 八字」中查看与恢复。'}
            </p>

            <form onSubmit={handleConfirmBaziSave} className="mt-4 space-y-4">
              <div>
                <label
                  htmlFor={nameInputId}
                  className="block text-xs font-medium text-[#171717] mb-1.5"
                >
                  {isEn ? 'Case name' : '案例名称'}
                </label>
                <input
                  ref={inputRef}
                  id={nameInputId}
                  type="text"
                  maxLength={120}
                  value={nameInput}
                  aria-invalid={Boolean(dialogError)}
                  aria-describedby={dialogError ? dialogErrorId : undefined}
                  onChange={(e) => {
                    setNameInput(e.target.value);
                    if (dialogError) setDialogError(null);
                    if (cloudSaveFailed) setCloudSaveFailed(false);
                  }}
                  placeholder={
                    isEn ? 'e.g. Alex 1996 Career Chart' : '例如：张三 1996 事业命盘'
                  }
                  disabled={isSaving}
                  className="w-full rounded-lg border border-[#D4D4D8] bg-white px-3 py-2 text-sm text-[#171717] placeholder:text-[#A1A1AA] focus:border-[#171717] focus:outline-none disabled:opacity-50"
                />
                {dialogError && (
                  <p
                    id={dialogErrorId}
                    role="alert"
                    className="mt-1.5 flex items-center gap-1 text-[11px] text-[#B84034]"
                  >
                    <AlertCircle className="w-3 h-3 shrink-0" aria-hidden="true" />
                    <span>{dialogError}</span>
                  </p>
                )}
              </div>

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={handleCancelDialog}
                  disabled={isSaving}
                  className="h-9 rounded-lg border border-[#E4E4E7] bg-white px-4 text-xs font-medium text-[#52525B] transition-colors hover:bg-[#F5F5F6] hover:text-[#171717] cursor-pointer disabled:opacity-40"
                >
                  {isEn ? 'Cancel' : '取消'}
                </button>
                <button
                  type="submit"
                  disabled={isSaving || authLoading}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#171717] px-4 text-xs font-medium text-white transition-opacity hover:opacity-85 cursor-pointer disabled:opacity-50"
                >
                  {isSaving && <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />}
                  <span>
                    {isSaving
                      ? isEn
                        ? 'Saving…'
                        : '保存中…'
                      : cloudSaveFailed
                        ? isEn
                          ? 'Retry'
                          : '重试'
                        : isSaved
                          ? isEn
                            ? 'Update'
                            : '确认更新'
                          : isEn
                            ? 'Save'
                            : '确认保存'}
                  </span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
