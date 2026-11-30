'use client';

import React, { useId, useState } from 'react';
import { Send, RotateCcw, AlertCircle, MessageSquare, Loader2 } from 'lucide-react';
import { MarkdownView } from '@/components/common/MarkdownView';

export interface BaziFollowUpTurn {
  role: 'user' | 'assistant';
  text: string;
  timestamp?: string;
}

export interface BaziFollowUpProps {
  turns: BaziFollowUpTurn[];
  pendingQuestion: string | null;
  streamingReply: string;
  isPending: boolean;
  error: string | null;
  disabled?: boolean;
  lang?: string;
  onSubmit: (question: string) => void;
  onRetry: () => void;
}

export function BaziFollowUp({
  turns,
  pendingQuestion,
  streamingReply,
  isPending,
  error,
  disabled = false,
  lang = 'zh',
  onSubmit,
  onRetry,
}: BaziFollowUpProps) {
  const isEn = lang === 'en';
  const inputId = useId();
  const [input, setInput] = useState('');

  const submitQuestion = () => {
    const trimmed = input.trim();
    if (!trimmed || isPending || disabled) return;
    setInput('');
    onSubmit(trimmed);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    submitQuestion();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      submitQuestion();
    }
  };

  return (
    <section
      aria-label={isEn ? 'BaZi Follow-Up Questions' : '八字命理追问'}
      className="mt-6 pt-6 border-t border-[#E4E4E7]"
    >
      <div className="flex items-center justify-between gap-2 mb-4">
        <div className="flex items-center gap-2">
          <MessageSquare className="w-4 h-4 text-[#171717]" aria-hidden="true" />
          <h4 className="font-serif text-[15px] sm:text-[16px] font-normal text-[#171717]">
            {isEn ? 'Follow-Up Dialogue' : '命理追问与深度解析'}
          </h4>
        </div>
        <span className="text-[11px] text-[#52525B]">
          {isEn ? 'Sign-in required · Free follow-up' : '登录后免费追问 · 可随案例一并保存'}
        </span>
      </div>

      {(turns.length > 0 || isPending || (error && pendingQuestion)) && (
        <div className="space-y-3 mb-4" aria-live="polite">
          {turns.map((turn, idx) => (
            <div
              key={`${turn.role}-${idx}-${turn.timestamp ?? ''}`}
              className={
                turn.role === 'user'
                  ? 'ml-6 sm:ml-12 rounded-sm bg-[#F5F5F6] border border-[#E4E4E7] px-3.5 py-2.5 text-[13px] text-[#171717]'
                  : 'mr-2 sm:mr-6 rounded-sm bg-white border border-[#E4E4E7] px-4 py-3 text-[13px] text-[#171717]'
              }
            >
              <div className="text-[11px] font-medium text-[#52525B] mb-1">
                {turn.role === 'user'
                  ? (isEn ? 'You' : '你的追问')
                  : (isEn ? 'AI BaZi Master' : 'AI 命理师')}
              </div>
              {turn.role === 'user' ? (
                <p className="whitespace-pre-wrap leading-relaxed">{turn.text}</p>
              ) : (
                <MarkdownView
                  content={turn.text}
                  className="text-[13px] sm:text-[13.5px] leading-relaxed text-[#171717]"
                />
              )}
            </div>
          ))}

          {(isPending || (error && pendingQuestion)) && pendingQuestion && (
            <div className="ml-6 sm:ml-12 rounded-sm bg-[#F5F5F6] border border-[#E4E4E7] px-3.5 py-2.5 text-[13px] text-[#171717]">
              <div className="text-[11px] font-medium text-[#52525B] mb-1">
                {isEn ? 'You' : '你的追问'}
              </div>
              <p className="whitespace-pre-wrap leading-relaxed">{pendingQuestion}</p>
            </div>
          )}

          {isPending && (
            <div className="mr-2 sm:mr-6 rounded-sm bg-white border border-[#E4E4E7] px-4 py-3 text-[13px] text-[#171717]">
              <div className="flex items-center gap-1.5 text-[11px] font-medium text-[#52525B] mb-1.5">
                <Loader2 className="w-3.5 h-3.5 animate-spin text-[#171717]" aria-hidden="true" />
                <span>
                  {isEn ? 'AI BaZi Master is analyzing...' : 'AI 命理师正在推演解答...'}
                </span>
              </div>
              {streamingReply ? (
                <MarkdownView
                  content={streamingReply}
                  className="text-[13px] sm:text-[13.5px] leading-relaxed text-[#171717]"
                />
              ) : (
                <p className="text-[12px] text-[#52525B]">
                  {isEn ? 'Reading your natal chart and transit pillars...' : '正在结合原局十神与大运流年推演...'}
                </p>
              )}
            </div>
          )}
        </div>
      )}

      {error && (
        <div
          role="alert"
          aria-live="assertive"
          className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-sm border border-[#B84034]/30 bg-[#FEF2F2] px-3.5 py-2.5 text-[12px] text-[#B84034]"
        >
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </div>
          {pendingQuestion && (
            <button
              type="button"
              onClick={onRetry}
              disabled={isPending || disabled}
              className="inline-flex items-center gap-1 rounded-sm border border-[#B84034]/40 bg-white px-2.5 py-1 text-[11px] font-medium text-[#B84034] hover:bg-[#FEE2E2] transition-colors cursor-pointer disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#171717]"
            >
              <RotateCcw className="w-3 h-3" aria-hidden="true" />
              <span>{isEn ? 'Retry' : '重试'}</span>
            </button>
          )}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-2">
        <label htmlFor={inputId} className="sr-only">
          {isEn ? 'Ask a follow-up question about this BaZi chart' : '围绕当前八字排盘与报告继续追问'}
        </label>
        <div className="flex flex-col sm:flex-row gap-2">
          <textarea
            id={inputId}
            rows={2}
            maxLength={1000}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            disabled={isPending || disabled}
            placeholder={
              isEn
                ? 'Ask a follow-up about career timing, relationships, or specific Luck Pillars...'
                : '输入想追问的问题，例如：明年流年财运如何、适合往哪个方向发展？'
            }
            className="flex-1 min-h-[44px] px-3 py-2 rounded-sm bg-[#F5F5F6] border border-[#E4E4E7] text-[13px] text-[#171717] placeholder:text-[#71717A] transition-colors focus:bg-white focus:border-[#171717] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#171717] disabled:opacity-50 resize-y"
          />
          <button
            type="submit"
            disabled={isPending || disabled || !input.trim()}
            className="sm:self-end min-h-[44px] px-4 py-2 rounded-sm bg-[#171717] hover:bg-[#333333] text-white text-[13px] font-medium inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#171717]"
          >
            <Send className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{isEn ? 'Ask' : '追问'}</span>
          </button>
        </div>
      </form>
    </section>
  );
}
