'use client';

import React, { useId, useRef, useState } from 'react';
import { Calendar, ChevronLeft, ChevronRight, Clock } from 'lucide-react';
import { Solar } from 'lunar-typescript';

export interface BaziBirthDate {
  year: number;
  month: number;
  day: number;
}

export interface BaziBirthPickerProps {
  date: BaziBirthDate | null;
  hour: number | null;
  minute: number | null;
  onDateChange: (date: BaziBirthDate) => void;
  onHourChange: (n: number) => void;
  onMinuteChange: (n: number) => void;
  isEn: boolean;
}

const MIN_YEAR = 1900;
const MAX_YEAR = 2100;

const WEEKDAYS_ZH = [
  { short: '一', full: '星期一' },
  { short: '二', full: '星期二' },
  { short: '三', full: '星期三' },
  { short: '四', full: '星期四' },
  { short: '五', full: '星期五' },
  { short: '六', full: '星期六' },
  { short: '日', full: '星期日' },
];

const WEEKDAYS_EN = [
  { short: 'Mo', full: 'Monday' },
  { short: 'Tu', full: 'Tuesday' },
  { short: 'We', full: 'Wednesday' },
  { short: 'Th', full: 'Thursday' },
  { short: 'Fr', full: 'Friday' },
  { short: 'Sa', full: 'Saturday' },
  { short: 'Su', full: 'Sunday' },
];

const MONTHS_EN = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

const MONTHS_FULL_EN = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

const YEARS = Array.from({ length: MAX_YEAR - MIN_YEAR + 1 }, (_, i) => MIN_YEAR + i);
const MONTHS = Array.from({ length: 12 }, (_, i) => i + 1);
const HOURS = Array.from({ length: 24 }, (_, i) => i);
const MINUTES = Array.from({ length: 60 }, (_, i) => i);

function clampYear(year: number): number {
  return Math.min(MAX_YEAR, Math.max(MIN_YEAR, year));
}

function clampMonth(month: number): number {
  return Math.min(12, Math.max(1, month));
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function getDaysInMonth(year: number, month: number): number {
  return new Date(year, month, 0).getDate();
}

function getFirstDayMondayIndex(year: number, month: number): number {
  return (new Date(year, month - 1, 1).getDay() + 6) % 7;
}

function getLunarSubLabel(
  year: number,
  month: number,
  day: number
): { text: string; isJieQi: boolean } | null {
  try {
    const lunar = Solar.fromYmd(year, month, day).getLunar();
    const jieQi = lunar.getJieQi();
    if (jieQi) {
      return { text: jieQi, isJieQi: true };
    }
    const text =
      lunar.getDay() === 1
        ? `${lunar.getMonthInChinese()}月`
        : lunar.getDayInChinese();
    return { text, isJieQi: false };
  } catch {
    return null;
  }
}

function getDaypartLabel(hour: number, isEn: boolean): string {
  if (isEn) {
    if (hour === 0) return 'Midnight (AM)';
    if (hour <= 4) return 'Late Night (AM)';
    if (hour <= 11) return 'Morning (AM)';
    if (hour === 12) return 'Noon (PM)';
    if (hour <= 17) return 'Afternoon (PM)';
    if (hour <= 21) return 'Evening (PM)';
    return 'Night (PM)';
  }

  if (hour === 23) return '晚子时 · 夜间';
  if (hour === 0) return '早子时 · 凌晨';
  if (hour <= 2) return '丑时 · 凌晨';
  if (hour <= 4) return '寅时 · 凌晨';
  if (hour <= 6) return '卯时 · 清晨';
  if (hour <= 8) return '辰时 · 早晨';
  if (hour <= 10) return '巳时 · 上午';
  if (hour <= 12) return '午时 · 中午';
  if (hour <= 14) return '未时 · 下午';
  if (hour <= 16) return '申时 · 下午';
  if (hour <= 18) return '酉时 · 傍晚';
  if (hour <= 20) return '戌时 · 晚上';
  return '亥时 · 夜间';
}

export function BaziBirthPicker({
  date,
  hour,
  minute,
  onDateChange,
  onHourChange,
  onMinuteChange,
  isEn,
}: BaziBirthPickerProps) {
  const baseId = useId();
  const yearSelectId = `${baseId}-year`;
  const monthSelectId = `${baseId}-month`;
  const hourSelectId = `${baseId}-hour`;
  const minuteSelectId = `${baseId}-minute`;

  const [viewYear, setViewYear] = useState<number>(() =>
    date ? clampYear(date.year) : 2000
  );
  const [viewMonth, setViewMonth] = useState<number>(() =>
    date ? clampMonth(date.month) : 1
  );
  const [prevPropYear, setPrevPropYear] = useState<number | null>(
    date ? date.year : null
  );
  const [prevPropMonth, setPrevPropMonth] = useState<number | null>(
    date ? date.month : null
  );
  const [focusedDay, setFocusedDay] = useState<number>(() =>
    date ? date.day : 1
  );

  const dayButtonRefs = useRef<Record<number, HTMLButtonElement | null>>({});

  // Sync calendar view only when controlled `date` prop changes to a new year/month.
  const propYear = date ? date.year : null;
  const propMonth = date ? date.month : null;
  if (propYear !== prevPropYear || propMonth !== prevPropMonth) {
    setPrevPropYear(propYear);
    setPrevPropMonth(propMonth);
    if (date) {
      const nextY = clampYear(date.year);
      const nextM = clampMonth(date.month);
      setViewYear(nextY);
      setViewMonth(nextM);
      setFocusedDay(Math.min(date.day, getDaysInMonth(nextY, nextM)));
    }
  }

  const daysInMonth = getDaysInMonth(viewYear, viewMonth);
  const firstDayDow = getFirstDayMondayIndex(viewYear, viewMonth);
  const activeFocusedDay = Math.min(Math.max(1, focusedDay), daysInMonth);

  const isAtMinMonth = viewYear <= MIN_YEAR && viewMonth <= 1;
  const isAtMaxMonth = viewYear >= MAX_YEAR && viewMonth >= 12;

  const focusDayButton = (targetDay: number) => {
    queueMicrotask(() => {
      dayButtonRefs.current[targetDay]?.focus();
    });
  };

  const navigateViewMonth = (nextYear: number, nextMonth: number, targetDay?: number) => {
    const clampedY = clampYear(nextYear);
    const clampedM = clampMonth(nextMonth);
    const maxD = getDaysInMonth(clampedY, clampedM);
    const nextFocused = Math.min(Math.max(1, targetDay ?? activeFocusedDay), maxD);
    setViewYear(clampedY);
    setViewMonth(clampedM);
    setFocusedDay(nextFocused);
    if (targetDay !== undefined) {
      focusDayButton(nextFocused);
    }
  };

  const handlePrevMonth = () => {
    if (isAtMinMonth) return;
    if (viewMonth === 1) {
      navigateViewMonth(viewYear - 1, 12);
    } else {
      navigateViewMonth(viewYear, viewMonth - 1);
    }
  };

  const handleNextMonth = () => {
    if (isAtMaxMonth) return;
    if (viewMonth === 12) {
      navigateViewMonth(viewYear + 1, 1);
    } else {
      navigateViewMonth(viewYear, viewMonth + 1);
    }
  };

  const moveFocusByDays = (delta: number, currentDay: number) => {
    const target = currentDay + delta;
    if (target >= 1 && target <= daysInMonth) {
      setFocusedDay(target);
      focusDayButton(target);
      return;
    }

    if (target < 1) {
      if (isAtMinMonth) return;
      const prevY = viewMonth === 1 ? viewYear - 1 : viewYear;
      const prevM = viewMonth === 1 ? 12 : viewMonth - 1;
      const prevMax = getDaysInMonth(prevY, prevM);
      const nextDay = Math.max(1, prevMax + target);
      navigateViewMonth(prevY, prevM, nextDay);
      return;
    }

    if (isAtMaxMonth) return;
    const nextY = viewMonth === 12 ? viewYear + 1 : viewYear;
    const nextM = viewMonth === 12 ? 1 : viewMonth + 1;
    const nextMax = getDaysInMonth(nextY, nextM);
    const nextDay = Math.min(nextMax, target - daysInMonth);
    navigateViewMonth(nextY, nextM, nextDay);
  };

  const handleDayKeyDown = (
    e: React.KeyboardEvent<HTMLButtonElement>,
    dayNum: number,
    colIndex: number
  ) => {
    switch (e.key) {
      case 'ArrowLeft':
        e.preventDefault();
        moveFocusByDays(-1, dayNum);
        break;
      case 'ArrowRight':
        e.preventDefault();
        moveFocusByDays(1, dayNum);
        break;
      case 'ArrowUp':
        e.preventDefault();
        moveFocusByDays(-7, dayNum);
        break;
      case 'ArrowDown':
        e.preventDefault();
        moveFocusByDays(7, dayNum);
        break;
      case 'Home': {
        e.preventDefault();
        const rowStart = Math.max(1, dayNum - colIndex);
        setFocusedDay(rowStart);
        focusDayButton(rowStart);
        break;
      }
      case 'End': {
        e.preventDefault();
        const rowEnd = Math.min(daysInMonth, dayNum + (6 - colIndex));
        setFocusedDay(rowEnd);
        focusDayButton(rowEnd);
        break;
      }
      case 'PageUp': {
        e.preventDefault();
        if (isAtMinMonth) return;
        const prevY = viewMonth === 1 ? viewYear - 1 : viewYear;
        const prevM = viewMonth === 1 ? 12 : viewMonth - 1;
        navigateViewMonth(prevY, prevM, dayNum);
        break;
      }
      case 'PageDown': {
        e.preventDefault();
        if (isAtMaxMonth) return;
        const nextY = viewMonth === 12 ? viewYear + 1 : viewYear;
        const nextM = viewMonth === 12 ? 1 : viewMonth + 1;
        navigateViewMonth(nextY, nextM, dayNum);
        break;
      }
      default:
        break;
    }
  };

  // Build 6-or-fewer complete weeks for clean ARIA grid rows.
  const totalCells = firstDayDow + daysInMonth;
  const rowCount = Math.ceil(totalCells / 7);
  const weeks: Array<Array<number | null>> = Array.from(
    { length: rowCount },
    (_, rowIdx) =>
      Array.from({ length: 7 }, (_, colIdx) => {
        const cellIdx = rowIdx * 7 + colIdx;
        const dayNum = cellIdx - firstDayDow + 1;
        return dayNum >= 1 && dayNum <= daysInMonth ? dayNum : null;
      })
  );

  const weekdays = isEn ? WEEKDAYS_EN : WEEKDAYS_ZH;
  const selectedDateLabel = date
    ? isEn
      ? `${date.year}-${pad2(date.month)}-${pad2(date.day)}`
      : `${date.year}年${pad2(date.month)}月${pad2(date.day)}日`
    : isEn
      ? 'Select birth date'
      : '请选择出生日期';

  const hasHour = hour !== null;
  const hasMinute = minute !== null;
  const daypartText = hasHour ? getDaypartLabel(hour, isEn) : null;
  const formattedTime =
    hasHour && hasMinute
      ? `${pad2(hour)}:${pad2(minute)}`
      : hasHour
        ? `${pad2(hour)}:--`
        : hasMinute
          ? `--:${pad2(minute)}`
          : null;

  return (
    <div className="w-full max-w-full min-w-0 rounded-xl border border-[#E4E4E7] bg-white p-3 sm:p-4 space-y-3.5 text-[#171717]">
      {/* Selected Date Summary */}
      <div className="flex items-center justify-between gap-2 min-w-0 pb-2.5 border-b border-[#F4F4F5]">
        <div className="flex items-center gap-2 min-w-0">
          <Calendar className="w-4 h-4 shrink-0 text-[#52525B]" aria-hidden="true" />
          <span className="text-xs font-medium text-[#52525B] shrink-0">
            {isEn ? 'Birth Date' : '出生日期'}
          </span>
        </div>
        <span
          className={`text-xs font-mono tabular-nums truncate ${
            date ? 'font-medium text-[#171717]' : 'text-[#71717A]'
          }`}
        >
          {selectedDateLabel}
        </span>
      </div>

      {/* Calendar Navigation Header (view only until a day is chosen) */}
      <div className="flex items-center justify-between gap-1.5 min-w-0">
        <button
          type="button"
          onClick={handlePrevMonth}
          disabled={isAtMinMonth}
          aria-label={isEn ? 'Previous month' : '上个月'}
          className="p-1.5 rounded-md border border-transparent hover:bg-[#F5F5F6] text-[#52525B] disabled:opacity-30 disabled:pointer-events-none shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#171717]"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>

        <div className="flex items-center justify-center gap-1.5 min-w-0 flex-1">
          <label htmlFor={yearSelectId} className="sr-only">
            {isEn ? 'Year' : '年份'}
          </label>
          <select
            id={yearSelectId}
            value={viewYear}
            aria-label={isEn ? 'Year' : '年份'}
            onChange={(e) => {
              const nextY = clampYear(Number(e.target.value));
              navigateViewMonth(nextY, viewMonth);
            }}
            className="min-w-0 rounded-md border border-[#E4E4E7] bg-[#F5F5F6] px-2 py-1 text-xs font-medium text-[#171717] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#171717]"
          >
            {YEARS.map((y) => (
              <option key={y} value={y}>
                {isEn ? y : `${y}年`}
              </option>
            ))}
          </select>

          <label htmlFor={monthSelectId} className="sr-only">
            {isEn ? 'Month' : '月份'}
          </label>
          <select
            id={monthSelectId}
            value={viewMonth}
            aria-label={isEn ? 'Month' : '月份'}
            onChange={(e) => {
              const nextM = clampMonth(Number(e.target.value));
              navigateViewMonth(viewYear, nextM);
            }}
            className="min-w-0 rounded-md border border-[#E4E4E7] bg-[#F5F5F6] px-2 py-1 text-xs font-medium text-[#171717] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#171717]"
          >
            {MONTHS.map((m) => (
              <option key={m} value={m}>
                {isEn ? MONTHS_EN[m - 1] : `${m}月`}
              </option>
            ))}
          </select>
        </div>

        <button
          type="button"
          onClick={handleNextMonth}
          disabled={isAtMaxMonth}
          aria-label={isEn ? 'Next month' : '下个月'}
          className="p-1.5 rounded-md border border-transparent hover:bg-[#F5F5F6] text-[#52525B] disabled:opacity-30 disabled:pointer-events-none shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#171717]"
        >
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>

      {/* Primary Month Calendar Grid */}
      <div
        role="grid"
        aria-label={
          isEn
            ? `${MONTHS_FULL_EN[viewMonth - 1]} ${viewYear}`
            : `${viewYear}年${viewMonth}月`
        }
        className="w-full min-w-0 space-y-1"
      >
        <div
          role="row"
          className="grid grid-cols-7 gap-1 text-center text-[11px] text-[#71717A] pb-1 border-b border-[#F4F4F5]"
        >
          {weekdays.map((w) => (
            <div
              key={w.short}
              role="columnheader"
              aria-label={w.full}
              className="min-w-0 py-0.5 font-medium"
            >
              {w.short}
            </div>
          ))}
        </div>

        <div className="space-y-1">
          {weeks.map((week, rowIdx) => (
            <div key={rowIdx} role="row" className="grid grid-cols-7 gap-1">
              {week.map((dayNum, colIdx) => {
                if (dayNum === null) {
                  return <div key={`empty-${rowIdx}-${colIdx}`} role="gridcell" aria-disabled="true" />;
                }

                const isSelected =
                  date !== null &&
                  date.year === viewYear &&
                  date.month === viewMonth &&
                  date.day === dayNum;
                const isTabTarget = dayNum === activeFocusedDay;
                const lunarInfo = !isEn
                  ? getLunarSubLabel(viewYear, viewMonth, dayNum)
                  : null;

                return (
                  <div
                    key={dayNum}
                    role="gridcell"
                    aria-selected={isSelected}
                    className="min-w-0"
                  >
                    <button
                      ref={(el) => {
                        dayButtonRefs.current[dayNum] = el;
                      }}
                      type="button"
                      tabIndex={isTabTarget ? 0 : -1}
                      aria-pressed={isSelected}
                      aria-label={
                        isEn
                          ? `${MONTHS_FULL_EN[viewMonth - 1]} ${dayNum}, ${viewYear}`
                          : `${viewYear}年${viewMonth}月${dayNum}日`
                      }
                      onClick={() => {
                        setFocusedDay(dayNum);
                        onDateChange({
                          year: viewYear,
                          month: viewMonth,
                          day: dayNum,
                        });
                      }}
                      onKeyDown={(e) => handleDayKeyDown(e, dayNum, colIdx)}
                      className={`w-full min-w-0 flex flex-col items-center justify-center rounded-lg py-1.5 px-0.5 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#171717] ${
                        isSelected
                          ? 'bg-[#171717] text-white'
                          : 'hover:bg-[#F5F5F6] text-[#171717]'
                      }`}
                    >
                      <span className="text-xs font-medium leading-tight tabular-nums">
                        {dayNum}
                      </span>
                      {lunarInfo && (
                        <span
                          className={`text-[9px] leading-tight mt-0.5 max-w-full truncate ${
                            isSelected
                              ? 'text-neutral-300'
                              : lunarInfo.isJieQi
                                ? 'text-red-600 font-medium'
                                : 'text-[#71717A]'
                          }`}
                        >
                          {lunarInfo.text}
                        </span>
                      )}
                    </button>
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      </div>

      {/* Separate Always-Visible Native 24h Hour & Minute Selects */}
      <div className="pt-3 border-t border-[#F4F4F5] space-y-2">
        <div className="flex items-center justify-between gap-2 min-w-0">
          <div className="flex items-center gap-1.5 min-w-0">
            <Clock className="w-3.5 h-3.5 shrink-0 text-[#52525B]" aria-hidden="true" />
            <span className="text-xs font-medium text-[#52525B] truncate">
              {isEn ? 'Birth Time (24h)' : '出生时间（24小时制）'}
            </span>
          </div>
          {daypartText && (
            <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-[#F5F5F6] border border-[#E4E4E7] text-[#171717] shrink-0">
              {formattedTime ? `${formattedTime} · ${daypartText}` : daypartText}
            </span>
          )}
        </div>

        <div className="grid grid-cols-2 gap-2.5 min-w-0">
          <div className="min-w-0 space-y-1">
            <label
              htmlFor={hourSelectId}
              className="block text-[11px] font-medium text-[#71717A]"
            >
              {isEn ? 'Hour (00–23)' : '时（00–23）'}
            </label>
            <select
              id={hourSelectId}
              value={hour === null ? '' : String(hour)}
              aria-label={isEn ? 'Hour (00-23)' : '出生小时（00-23）'}
              onChange={(e) => {
                if (e.target.value === '') return;
                onHourChange(Number(e.target.value));
              }}
              className="w-full min-w-0 rounded-md border border-[#E4E4E7] bg-[#F5F5F6] px-2.5 py-2 text-xs font-mono tabular-nums text-[#171717] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#171717]"
            >
              <option value="">{isEn ? '--' : '未选'}</option>
              {HOURS.map((h) => (
                <option key={h} value={h}>
                  {pad2(h)}
                </option>
              ))}
            </select>
          </div>

          <div className="min-w-0 space-y-1">
            <label
              htmlFor={minuteSelectId}
              className="block text-[11px] font-medium text-[#71717A]"
            >
              {isEn ? 'Minute (00–59)' : '分（00–59）'}
            </label>
            <select
              id={minuteSelectId}
              value={minute === null ? '' : String(minute)}
              aria-label={isEn ? 'Minute (00-59)' : '出生分钟（00-59）'}
              onChange={(e) => {
                if (e.target.value === '') return;
                onMinuteChange(Number(e.target.value));
              }}
              className="w-full min-w-0 rounded-md border border-[#E4E4E7] bg-[#F5F5F6] px-2.5 py-2 text-xs font-mono tabular-nums text-[#171717] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#171717]"
            >
              <option value="">{isEn ? '--' : '未选'}</option>
              {MINUTES.map((m) => (
                <option key={m} value={m}>
                  {pad2(m)}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>
    </div>
  );
}
