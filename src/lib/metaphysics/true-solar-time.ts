export interface TrueSolarTimeInput {
  year: number;
  month: number; // 1-12
  day: number;
  hour: number;
  minute: number;
  longitude: number;        // 东经为正，西经为负（如北京 116.4，成都 104.07，乌鲁木齐 87.62）
  timezoneOffset?: number;  // 相对 UTC 小时数，默认 8（东八区）
  autoChinaDst?: boolean;   // 默认 true，自动识别并扣除 1986-1991 中国夏令时 60 分钟
}

export interface TrueSolarTimeResult {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  longitudeOffsetMinutes: number; // (longitude - timezoneOffset * 15) * 4
  equationOfTimeMinutes: number;  // 天文均时差 EoT（Spencer 公式，精度 < 1 分钟）
  dstOffsetMinutes: number;       // 中国 1986-1991 夏令时扣除分钟（0 或 -60）
  totalOffsetMinutes: number;
  formattedClock: string;         // YYYY-MM-DD HH:mm
  formattedTrueSolar: string;     // YYYY-MM-DD HH:mm
}

// 中国夏令时历史区间表（起止均为当地 02:00）
const CHINA_DST_RANGES: Record<number, { start: [number, number]; end: [number, number] }> = {
  1986: { start: [5, 4], end: [9, 14] },
  1987: { start: [4, 12], end: [9, 13] },
  1988: { start: [4, 10], end: [9, 11] },
  1989: { start: [4, 16], end: [9, 17] },
  1990: { start: [4, 15], end: [9, 16] },
  1991: { start: [4, 14], end: [9, 15] },
};

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function formatDateTime(y: number, m: number, d: number, h: number, min: number): string {
  return `${y}-${pad2(m)}-${pad2(d)} ${pad2(h)}:${pad2(min)}`;
}

function getChinaDstOffsetMinutes(
  year: number,
  month: number,
  day: number,
  hour: number,
  minute: number,
  timezoneOffset: number,
  autoChinaDst: boolean
): number {
  if (!autoChinaDst || timezoneOffset !== 8) return 0;
  const range = CHINA_DST_RANGES[year];
  if (!range) return 0;

  const clockMs = Date.UTC(year, month - 1, day, hour, minute);
  const startMs = Date.UTC(year, range.start[0] - 1, range.start[1], 2, 0);
  const endMs = Date.UTC(year, range.end[0] - 1, range.end[1], 2, 0);

  return clockMs >= startMs && clockMs < endMs ? -60 : 0;
}

/**
 * 纯数学真太阳时转换（经度时差 + 天文均时差 EoT + 1986-1991 中国夏令时修正）
 */
export function convertToTrueSolarTime(input: TrueSolarTimeInput): TrueSolarTimeResult {
  const timezoneOffset = input.timezoneOffset ?? 8;
  const autoChinaDst = input.autoChinaDst ?? true;

  const clockMs = Date.UTC(input.year, input.month - 1, input.day, input.hour, input.minute);
  const yearStartMs = Date.UTC(input.year, 0, 1);
  const dayOfYear = Math.floor((clockMs - yearStartMs) / 86_400_000) + 1;

  // Spencer 公式计算均时差 EoT（分钟）
  const b = (2 * Math.PI * (dayOfYear - 81)) / 365;
  const eotRaw = 9.87 * Math.sin(2 * b) - 7.53 * Math.cos(b) - 1.5 * Math.sin(b);

  const lonOffsetRaw = (input.longitude - timezoneOffset * 15) * 4;
  const dstOffsetMinutes = getChinaDstOffsetMinutes(
    input.year,
    input.month,
    input.day,
    input.hour,
    input.minute,
    timezoneOffset,
    autoChinaDst
  );

  const totalOffsetRaw = dstOffsetMinutes + lonOffsetRaw + eotRaw;
  const roundedTrueSolarMinutes = Math.round(clockMs / 60_000 + totalOffsetRaw);
  const trueSolarDate = new Date(roundedTrueSolarMinutes * 60_000);

  const year = trueSolarDate.getUTCFullYear();
  const month = trueSolarDate.getUTCMonth() + 1;
  const day = trueSolarDate.getUTCDate();
  const hour = trueSolarDate.getUTCHours();
  const minute = trueSolarDate.getUTCMinutes();

  const round2 = (v: number) => Math.round(v * 100) / 100;

  return {
    year,
    month,
    day,
    hour,
    minute,
    longitudeOffsetMinutes: round2(lonOffsetRaw),
    equationOfTimeMinutes: round2(eotRaw),
    dstOffsetMinutes,
    totalOffsetMinutes: round2(totalOffsetRaw),
    formattedClock: formatDateTime(input.year, input.month, input.day, input.hour, input.minute),
    formattedTrueSolar: formatDateTime(year, month, day, hour, minute),
  };
}
