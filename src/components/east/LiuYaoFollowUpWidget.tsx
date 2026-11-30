'use client';

import React, { useState, useRef, useEffect } from 'react';
import { Sparkles, Send, ShieldCheck, User } from 'lucide-react';
import { IChingReading } from '@/lib/metaphysics/iching';
import { usePointsGate } from '@/components/site/PointsGateProvider';
import { PAID_READINGS_ENABLED } from '@/lib/points/constants';
import { MarkdownView } from '@/components/common/MarkdownView';
import { SaveCaseButton } from '@/components/common/SaveCaseButton';
import type { SavedReading } from '@/lib/storage/reading-history';

interface MessageItem {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  isError?: boolean;
}

interface LiuYaoFollowUpWidgetProps {
  reading: IChingReading;
  initialQuestion: string;
  firstReport?: string;
  isReportReady?: boolean;
  savedCaseId?: string;
  sessionId?: string;
  initialMessages?: MessageItem[];
  lang?: 'zh' | 'en';
}

export function LiuYaoFollowUpWidget({
  reading,
  initialQuestion,
  firstReport = '',
  isReportReady = false,
  savedCaseId,
  sessionId,
  initialMessages = [],
  lang = 'zh'
}: LiuYaoFollowUpWidgetProps) {
  const isEn = lang === 'en';
  const pointsGate = usePointsGate();

  const [inputQuestion, setInputQuestion] = useState('');
  const [messages, setMessages] = useState<MessageItem[]>(initialMessages);
  const [prevInitial, setPrevInitial] = useState(initialMessages);
  if (initialMessages !== prevInitial) {
    setPrevInitial(initialMessages);
    setMessages(initialMessages || []);
  }
  const [isAnswering, setIsAnswering] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  // 自动滚动到底部
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isAnswering]);

  const handleSendFollowUp = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const query = inputQuestion.trim();
    if (!query || isAnswering) return;

    setErrorMsg(null);

    // 1. 积分扣减（追问固定 2 积分）
    let pointsRef: string | undefined;
    if (pointsGate) {
      const consumed = await pointsGate.consume('liuyao_followup');
      if (!consumed.ok) return;
      pointsRef = consumed.ref_id;
    }

    const userMessageId = `msg-${Date.now()}`;
    const botMessageId = `bot-${Date.now()}`;
    const nowTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

    const previousMessagesPayload = messages
      .filter(m => !m.isError && m.content.trim().length > 0)
      .map(m => ({ role: m.role, content: m.content }));

    // 添加用户消息
    const updatedMessages: MessageItem[] = [
      ...messages,
      { id: userMessageId, role: 'user', content: query, timestamp: nowTime }
    ];
    setMessages(updatedMessages);
    setInputQuestion('');
    setIsAnswering(true);

    // 预置 AI 占位消息
    setMessages(prev => [
      ...prev,
      { id: botMessageId, role: 'assistant', content: '', timestamp: nowTime }
    ]);

    abortControllerRef.current = new AbortController();

    try {
      const res = await fetch('/api/east/liuyao/follow-up', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question: query,
          reading,
          first_report: firstReport,
          previous_messages: previousMessagesPayload,
          session_id: sessionId,
          points_ref: pointsRef,
          lang
        }),
        signal: abortControllerRef.current.signal
      });

      if (!res.ok) {
        const errorData = await res.json().catch(() => ({}));
        throw new Error(errorData.error || (isEn ? 'Follow-up query failed' : '追问解卦请求失败'));
      }

      const reader = res.body?.getReader();
      if (!reader) throw new Error('No readable stream available');

      const decoder = new TextDecoder();
      let buffer = '';
      let streamDone = false;

      const processEvent = (ev: string) => {
        const line = ev.trim();
        if (!line.startsWith('data: ')) return;
        const raw = line.slice(6).trim();
        if (raw === '[DONE]') {
          streamDone = true;
          return;
        }
        let parsed: { text?: string; error?: string } | null = null;
        try {
          parsed = JSON.parse(raw);
        } catch {
          // 忽略单个 chunk 的解析异常
        }
        if (parsed?.error) {
          throw new Error(parsed.error);
        }
        if (parsed?.text) {
          const chunkText = parsed.text;
          setMessages(prev =>
            prev.map(msg =>
              msg.id === botMessageId
                ? { ...msg, content: msg.content + chunkText }
                : msg
            )
          );
        }
      };

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n\n');
        buffer = lines.pop() || '';

        for (const line of lines) {
          processEvent(line);
        }
      }

      buffer += decoder.decode();
      if (buffer.trim()) {
        for (const line of buffer.split('\n\n')) {
          processEvent(line);
        }
      }

      if (!streamDone) {
        throw new Error(isEn ? 'Stream interrupted before completion' : '流式响应意外中断，未完成解卦');
      }
    } catch (err: unknown) {
      if ((err as Error)?.name === 'AbortError') return;
      const errText = err instanceof Error ? err.message : String(err);
      setErrorMsg(errText);
      setMessages(prev =>
        prev.map(m => {
          if (m.id === userMessageId) {
            return { ...m, isError: true };
          }
          if (m.id === botMessageId) {
            return { ...m, content: (isEn ? 'Query interrupted: ' : '解卦受阻：') + errText, isError: true };
          }
          return m;
        })
      );
    } finally {
      setIsAnswering(false);
    }
  };

  const cleanReport = firstReport.trim();
  const caseDraft: Omit<SavedReading, 'id' | 'timestamp'> & { liuyaoReading?: IChingReading } = {
    type: 'liuyao',
    title: isEn
      ? `【${reading.primaryHexagram.nameEn}】I Ching Reading`
      : `【${reading.primaryHexagram.nameZh}】六爻神谕`,
    question: initialQuestion,
    summary: cleanReport.slice(0, 140) + (cleanReport.length > 140 ? '...' : ''),
    fullContent: firstReport,
    hexagram: {
      primary: isEn ? reading.primaryHexagram.nameEn : reading.primaryHexagram.nameZh,
      transformed: reading.transformedHexagram
        ? (isEn ? reading.transformedHexagram.nameEn : reading.transformedHexagram.nameZh)
        : undefined
    },
    liuyaoReading: reading,
    chatHistory: messages
      .filter(m => !m.isError && m.content.trim().length > 0)
      .map(m => ({
        role: m.role,
        text: m.content,
        timestamp: m.timestamp
      }))
  };

  return (
    <div className="w-full mt-6 rounded-3xl bg-[#FAFAFA] border border-[#E4E4E7] p-5 sm:p-7 space-y-5">
      {/* 头部标题与显式保存按钮 */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pb-4 border-b border-[#E4E4E7]">
        <div className="flex items-center gap-2">
          <span className="p-1.5 rounded-lg bg-[#171717] text-white">
            <Sparkles size={16} />
          </span>
          <div>
            <h4 className="font-serif font-bold text-sm sm:text-base text-[#171717]">
              {isEn ? 'Follow-up on This Hexagram' : '针对此卦继续叩问'}
            </h4>
            <p className="text-[11px] text-[#71717A] mt-0.5">
              {initialQuestion ? `原叩问：“${initialQuestion}” · ` : ''}
              {isEn
                ? `Grounded in ${reading.primaryHexagram.nameZh}`
                : `紧扣【${reading.primaryHexagram.nameZh}】原卦用神与动爻演进答疑`}
            </p>
          </div>
        </div>

        {/* 积分/免费标签与显式保存 */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1 text-[11px] font-mono bg-white border border-[#E4E4E7] text-[#52525B] px-2.5 py-1 rounded-full shadow-2xs">
            <span>
              {PAID_READINGS_ENABLED
                ? isEn
                  ? '2 pts per inquiry'
                  : '每次追问 2 积分'
                : isEn
                  ? 'Free follow-up'
                  : '免费追问'}
            </span>
          </span>
          {isReportReady && (cleanReport || Boolean(savedCaseId || sessionId)) && (
            <SaveCaseButton
              reading={caseDraft}
              lang={lang}
              disabled={isAnswering}
              initialId={savedCaseId}
            />
          )}
        </div>
      </div>

      {/* 消息对话气泡流 */}
      {messages.length > 0 && (
        <div className="space-y-4 max-h-[480px] overflow-y-auto pr-1">
          {messages.map(msg => (
            <div
              key={msg.id}
              className={`flex gap-3 ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              {msg.role === 'assistant' && (
                <div className="w-7 h-7 rounded-full bg-[#171717] text-white flex items-center justify-center shrink-0 text-[11px] font-serif font-bold">
                  {isEn ? 'Yi' : '易'}
                </div>
              )}

              <div
                className={`max-w-[85%] sm:max-w-[78%] rounded-2xl p-4 text-xs sm:text-[13px] leading-relaxed ${
                  msg.role === 'user'
                    ? 'bg-[#171717] text-white rounded-br-xs'
                    : 'bg-white border border-[#E4E4E7] text-[#171717] rounded-bl-xs shadow-2xs'
                }`}
              >
                {msg.role === 'assistant' ? (
                  msg.content ? (
                    <MarkdownView content={msg.content} className="text-xs sm:text-[13px]" />
                  ) : (
                    <span className="flex items-center gap-1.5 text-[#71717A]">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#71717A] animate-pulse" />
                      <span>{isEn ? 'Synthesizing line changes & essence...' : '依卦象深层推演中...'}</span>
                    </span>
                  )
                ) : (
                  <p className="whitespace-pre-wrap">{msg.content}</p>
                )}
                <div
                  className={`mt-1.5 text-[9px] font-mono text-right ${
                    msg.role === 'user' ? 'text-white/60' : 'text-[#A1A1AA]'
                  }`}
                >
                  {msg.timestamp}
                </div>
              </div>

              {msg.role === 'user' && (
                <div className="w-7 h-7 rounded-full bg-[#F4F4F5] border border-[#E4E4E7] text-[#52525B] flex items-center justify-center shrink-0 text-xs">
                  <User size={14} />
                </div>
              )}
            </div>
          ))}
          <div ref={messagesEndRef} />
        </div>
      )}

      {/* 快捷追问灵感预设 */}
      {messages.length === 0 && (
        <div className="p-3.5 rounded-2xl bg-white border border-[#E4E4E7] space-y-2">
          <span className="text-[11px] font-serif font-medium text-[#71717A] flex items-center gap-1">
            <ShieldCheck size={13} />
            <span>{isEn ? 'You can ask deeper questions regarding this hexagram:' : '你可以围绕原卦继续深入探讨：'}</span>
          </span>
          <div className="flex flex-wrap gap-1.5">
            {(isEn
              ? [
                  'Which upcoming lunar month holds the most favorable timing?',
                  'What hidden obstacles or unseen factors should I watch out for?',
                  'What is the likelihood of reconciliation or breakthrough?',
                  'How will the dynamics evolve if I choose to remain patient?'
                ]
              : [
                  '具体到农历哪个月份最有利？',
                  '我和对方复合/合作的几率大吗？',
                  '这件事有什么隐藏的暗礁需要提防？',
                  '如果我选择按兵不动，局势会如何变化？'
                ]
            ).map(preset => (
              <button
                key={preset}
                type="button"
                onClick={() => setInputQuestion(preset)}
                className="text-[11px] font-serif bg-[#FAFAFA] hover:bg-[#F4F4F5] text-[#171717] px-2.5 py-1 rounded-lg border border-[#E4E4E7] transition-colors cursor-pointer"
              >
                {preset}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* 错误提示 */}
      {errorMsg && (
        <div className="p-2.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-600">
          {errorMsg}
        </div>
      )}

      {/* 输入与发送栏 */}
      <form onSubmit={handleSendFollowUp} className="flex items-center gap-2">
        <div className="relative flex-1">
          <input
            type="text"
            value={inputQuestion}
            onChange={e => setInputQuestion(e.target.value)}
            placeholder={
              isEn
                ? 'Ask a specific follow-up about this hexagram...'
                : PAID_READINGS_ENABLED
                  ? '追问卦象细节（每次扣 2 积分）...'
                  : '针对此卦继续追问细节...'
            }
            disabled={isAnswering}
            className="w-full h-11 pl-4 pr-10 text-xs sm:text-sm bg-white border border-[#E4E4E7] rounded-2xl text-[#171717] placeholder:text-[#A1A1AA] focus:outline-none focus:border-[#171717] transition-all"
          />
        </div>

        <button
          type="submit"
          disabled={!inputQuestion.trim() || isAnswering}
          className="h-11 px-5 rounded-2xl bg-[#171717] hover:bg-[#333333] text-white text-xs sm:text-sm font-medium flex items-center gap-1.5 transition-all disabled:opacity-40 cursor-pointer shadow-sm shrink-0"
        >
          <Send size={14} />
          <span>
            {isAnswering
              ? isEn
                ? 'Thinking...'
                : '推演中...'
              : PAID_READINGS_ENABLED
                ? isEn
                  ? 'Ask (-2)'
                  : '追问 (-2)'
                : isEn
                  ? 'Ask'
                  : '追问'}
          </span>
        </button>
      </form>
    </div>
  );
}
