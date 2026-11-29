'use client';

import React, { useState, useRef, useEffect } from 'react';
import { Sparkles, Copy, Check, AlertCircle } from 'lucide-react';
import { usePointsGate } from '@/components/site/PointsGateProvider';
import { MarkdownView } from '@/components/common/MarkdownView';
import { SaveCaseButton } from '@/components/common/SaveCaseButton';
import type { EastChartKind } from '@/lib/metaphysics/east-ai';
import type { ReadingCaseDraft } from '@/lib/storage/reading-history';

interface EastAiReadingPanelProps {
  kind: EastChartKind;
  titleZh: string;
  titleEn: string;
  question?: string;
  chartSummary: string;
  localFallback?: string;
  spendType?: 'liuyao' | 'bazi';
  lang?: string;
  /** 盘面变化标识（变化时自动清空旧报告） */
  resetKey?: string;
}

export function EastAiReadingPanel(props: EastAiReadingPanelProps) {
  return <EastAiReadingPanelInner key={props.resetKey} {...props} />;
}

function EastAiReadingPanelInner({
  kind,
  titleZh,
  titleEn,
  question,
  chartSummary,
  localFallback,
  spendType = 'liuyao',
  lang = 'zh',
}: EastAiReadingPanelProps) {
  const isEn = lang === 'en';
  const pointsGate = usePointsGate();
  const [aiReport, setAiReport] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [copied, setCopied] = useState(false);
  const [completedCase, setCompletedCase] = useState<ReadingCaseDraft | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [reportKey, setReportKey] = useState(0);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const handleCopy = () => {
    if (!aiReport) return;
    navigator.clipboard.writeText(aiReport);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const buildCaseDraft = (
    reportText: string,
    titleSnapshot: string,
    questionSnapshot: string | undefined,
    chartSummarySnapshot: string
  ): ReadingCaseDraft => {
    const summaryBlock = chartSummarySnapshot.trim();
    const fullContent = summaryBlock
      ? (isEn
          ? `### Chart Summary\n\n${summaryBlock}\n\n### AI Interpretation\n\n${reportText}`
          : `### 盘面摘要\n\n${summaryBlock}\n\n### AI 解盘报告\n\n${reportText}`)
      : reportText;

    return {
      type: kind,
      title: titleSnapshot,
      question: questionSnapshot,
      summary: reportText.slice(0, 140) + '...',
      fullContent,
    };
  };

  const handleGenerate = async () => {
    const consumed = await pointsGate.consume(spendType);
    if (!consumed.ok) return;

    const titleSnapshot = isEn ? titleEn : titleZh;
    const questionSnapshot = question?.trim() || undefined;
    const chartSummarySnapshot = chartSummary;

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setIsGenerating(true);
    setAiReport('');
    setCompletedCase(null);
    setErrorMsg(null);

    try {
      const response = await fetch('/api/east/interpret', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          kind,
          question: questionSnapshot,
          chartSummary: chartSummarySnapshot,
          localFallback,
          lang,
          points_ref: consumed.ref_id,
        }),
      });

      if (response.ok && response.body) {
        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';
        let accumulated = '';
        let sawDone = false;
        let streamError: string | null = null;

        while (true) {
          const { done, value } = await reader.read();
          if (done || controller.signal.aborted) break;
          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split('\n');
          buffer = lines.pop() ?? '';

          for (const line of lines) {
            if (line.startsWith('data: ')) {
              const dataStr = line.slice(6).trim();
              if (dataStr === '[DONE]') {
                sawDone = true;
                break;
              }
              let parsed: { text?: string; error?: string } | null = null;
              try {
                parsed = JSON.parse(dataStr);
              } catch {
                // ignore partial SSE chunk
              }
              if (parsed?.error) {
                streamError = String(parsed.error);
                break;
              }
              if (parsed?.text) {
                accumulated += parsed.text;
                setAiReport((prev) => prev + parsed.text);
              }
            }
          }

          if (streamError || sawDone) break;
        }

        if (!controller.signal.aborted) {
          if (streamError || !sawDone || accumulated.trim().length === 0) {
            throw new Error(streamError || 'Incomplete AI reading stream');
          }
          setCompletedCase(
            buildCaseDraft(accumulated, titleSnapshot, questionSnapshot, chartSummarySnapshot)
          );
          setReportKey((k) => k + 1);
        }
      } else if (!response.ok) {
        setErrorMsg(isEn ? 'Failed to generate AI reading. Please retry.' : 'AI 解盘生成失败，请稍后重试。');
      }
    } catch (err) {
      if (controller.signal.aborted) return;
      console.error('East AI reading error:', err);
      if (localFallback) {
        setAiReport(localFallback);
        setCompletedCase(
          buildCaseDraft(localFallback, titleSnapshot, questionSnapshot, chartSummarySnapshot)
        );
        setReportKey((k) => k + 1);
      } else {
        setErrorMsg(isEn ? 'Failed to generate AI reading. Please retry.' : 'AI 解盘生成失败，请稍后重试。');
      }
    } finally {
      if (!controller.signal.aborted) {
        setIsGenerating(false);
      }
    }
  };

  return (
    <section className="w-full mt-6 rounded-2xl bg-white border border-zinc-200 p-5 sm:p-6 text-left space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-zinc-200">
        <div>
          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-zinc-100 text-zinc-600 border border-zinc-200">
            {isEn ? 'AI Holographic Reading' : 'AI 深度盘面解析'}
          </span>
          <h3 className="font-serif text-lg font-semibold text-zinc-900 mt-1">
            {isEn ? titleEn : titleZh}
          </h3>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {completedCase && !isGenerating && !errorMsg && (
            <SaveCaseButton key={reportKey} reading={completedCase} lang={lang} />
          )}
          {aiReport && (
            <button
              type="button"
              onClick={handleCopy}
              className="px-3.5 py-2 rounded-full border border-zinc-300 hover:bg-zinc-50 text-zinc-800 text-xs font-medium flex items-center gap-1.5 cursor-pointer"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? (isEn ? 'Copied' : '已复制') : (isEn ? 'Copy Report' : '复制报告')}</span>
            </button>
          )}
          <button
            type="button"
            onClick={handleGenerate}
            disabled={isGenerating}
            className="px-5 py-2 rounded-full bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>
              {isGenerating
                ? (isEn ? 'Analyzing...' : 'AI 正在推演解读...')
                : (isEn ? 'Generate AI Reading' : '让 AI 深度解盘')}
            </span>
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="p-3 rounded-lg bg-red-50/50 border border-red-200 text-xs text-red-700 flex items-center gap-2">
          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {aiReport ? (
        <MarkdownView content={aiReport} className="text-xs sm:text-sm leading-relaxed text-zinc-800" />
      ) : (
        <div className="py-4 text-center text-xs text-zinc-500">
          {isEn
            ? 'Chart is ready. Click the button above to generate a deep AI interpretation.'
            : '盘面已排定，点击上方按钮即可调用 AI 结合当前格局进行深度解盘。'}
        </div>
      )}
    </section>
  );
}
