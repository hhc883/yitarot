export interface BaziBirthInput {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  gender: 'male' | 'female';
  sect: 1 | 2;
  longitude?: number;
  timezoneOffset?: number;
  useTrueSolarTime?: boolean;
  birthPlace?: string;
}

export interface ParseBaziBirthInputOptions {
  /**
   * When true (default), missing (undefined) hour/minute/gender/sect
   * default to 12, 0, 'male', and 2 respectively for legacy callers.
   * Invalid supplied values are always rejected.
   */
  defaultMissing?: boolean;
}

const MIN_YEAR = 1900;
const MAX_YEAR = 2100;

function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

function getDaysInGregorianMonth(year: number, month: number): number {
  switch (month) {
    case 2:
      return isLeapYear(year) ? 29 : 28;
    case 4:
    case 6:
    case 9:
    case 11:
      return 30;
    default:
      return 31;
  }
}

function isIntInRange(value: unknown, min: number, max: number): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= min && value <= max;
}

export function parseBaziBirthInput(
  value: unknown,
  options?: ParseBaziBirthInputOptions
): BaziBirthInput | null {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return null;
  }

  const raw = value as Record<string, unknown>;
  const defaultMissing = options?.defaultMissing ?? true;

  const year = raw.year;
  const month = raw.month;
  const day = raw.day;

  if (!isIntInRange(year, MIN_YEAR, MAX_YEAR)) return null;
  if (!isIntInRange(month, 1, 12)) return null;
  if (!isIntInRange(day, 1, getDaysInGregorianMonth(year, month))) return null;

  let hour: number;
  if (raw.hour === undefined) {
    if (!defaultMissing) return null;
    hour = 12;
  } else if (isIntInRange(raw.hour, 0, 23)) {
    hour = raw.hour;
  } else {
    return null;
  }

  let minute: number;
  if (raw.minute === undefined) {
    if (!defaultMissing) return null;
    minute = 0;
  } else if (isIntInRange(raw.minute, 0, 59)) {
    minute = raw.minute;
  } else {
    return null;
  }

  let gender: 'male' | 'female';
  if (raw.gender === undefined) {
    if (!defaultMissing) return null;
    gender = 'male';
  } else if (raw.gender === 'male' || raw.gender === 'female') {
    gender = raw.gender;
  } else {
    return null;
  }

  let sect: 1 | 2;
  if (raw.sect === undefined) {
    if (!defaultMissing) return null;
    sect = 2;
  } else if (raw.sect === 1 || raw.sect === 2) {
    sect = raw.sect;
  } else {
    return null;
  }

  let longitude: number | undefined;
  if (raw.longitude !== undefined) {
    if (typeof raw.longitude !== 'number' || !Number.isFinite(raw.longitude) || raw.longitude < -180 || raw.longitude > 180) {
      return null;
    }
    longitude = raw.longitude;
  }

  let timezoneOffset: number | undefined;
  if (raw.timezoneOffset !== undefined) {
    if (typeof raw.timezoneOffset !== 'number' || !Number.isFinite(raw.timezoneOffset) || raw.timezoneOffset < -12 || raw.timezoneOffset > 14) {
      return null;
    }
    timezoneOffset = raw.timezoneOffset;
  }

  let useTrueSolarTime: boolean | undefined;
  if (raw.useTrueSolarTime !== undefined) {
    if (typeof raw.useTrueSolarTime !== 'boolean') {
      return null;
    }
    useTrueSolarTime = raw.useTrueSolarTime;
  }

  let birthPlace: string | undefined;
  if (raw.birthPlace !== undefined) {
    if (typeof raw.birthPlace !== 'string') {
      return null;
    }
    const trimmedPlace = raw.birthPlace.trim();
    if (trimmedPlace.length > 0) {
      birthPlace = trimmedPlace.slice(0, 80);
    }
  }

  return {
    year,
    month,
    day,
    hour,
    minute,
    gender,
    sect,
    ...(longitude !== undefined ? { longitude } : {}),
    ...(timezoneOffset !== undefined ? { timezoneOffset } : {}),
    ...(useTrueSolarTime !== undefined ? { useTrueSolarTime } : {}),
    ...(birthPlace !== undefined ? { birthPlace } : {}),
  };
}
