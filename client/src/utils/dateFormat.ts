import dayjs from "dayjs";
import duration from "dayjs/plugin/duration";

dayjs.extend(duration);

export const convertToISOFormat = (
  dateStr: string,
  timeStr: string
): string | null => {
  // Check for invalid inputs
  if (!dateStr || !timeStr) {
    console.warn("Invalid date or time:", { dateStr, timeStr });
    return null;
  }

  // Normalize date format (handles both "DD-MM-YYYY" and "DD/MM/YYYY")
  const normalizedDateStr = dateStr.replace(/\//g, "-");
  const dateParts = normalizedDateStr.split("-");

  if (dateParts.length !== 3) {
    console.error("Invalid date format:", dateStr);
    return null;
  }

  const [day, month, year] = dateParts.map(Number);
  if (isNaN(day) || isNaN(month) || isNaN(year)) {
    console.error("Invalid date values:", dateStr);
    return null;
  }

  const formattedDate = `${year}-${String(month).padStart(2, "0")}-${String(
    day
  ).padStart(2, "0")}`;

  // Validate and format the time
  const timeParts = timeStr.match(/(\d+):(\d+)\s?(AM|PM)?/i);
  if (!timeParts) {
    console.error("Invalid time format:", timeStr);
    return null;
  }

  let hours = parseInt(timeParts[1], 10);
  const minutes = timeParts[2];
  const period = timeParts[3]?.toUpperCase(); // Optional AM/PM

  // Convert 12-hour format to 24-hour format if needed
  if (period === "PM" && hours !== 12) {
    hours += 12;
  } else if (period === "AM" && hours === 12) {
    hours = 0;
  }

  const formattedTime = `${String(hours).padStart(2, "0")}:${minutes}:00`;

  return `${formattedDate}T${formattedTime}`;
};

export const DEFAULT_DISPLAY_DATE_FORMAT = 'DD MMM YYYY';

const DATE_ONLY_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

type DisplayDateParts = { date: Date; timeZone?: string };

// A plain 'YYYY-MM-DD' string is a calendar day, not a moment in time.
// Read it as UTC noon and format it in UTC so the timezone option never
// moves it to another day.
const parseDisplayDate = (
  value: string | Date | null | undefined,
  timeZone?: string,
): DisplayDateParts | null => {
  if (!value) return null;
  if (typeof value === 'string') {
    const dateOnly = value.trim().match(DATE_ONLY_RE);
    if (dateOnly) {
      const [, year, month, day] = dateOnly;
      const parsed = new Date(Date.UTC(Number(year), Number(month) - 1, Number(day), 12));
      return Number.isNaN(parsed.getTime()) ? null : { date: parsed, timeZone: 'UTC' };
    }
  }
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : { date, timeZone };
};

// Shared workspace date formatter. dateFormat follows the Unit Settings
// pattern (for example 'DD MMM YYYY', 'DD-MM-YYYY', 'YYYY-MM-DD').
// A plain 'YYYY-MM-DD' string is read verbatim (no timezone shift).
// Datetime strings and Date objects use the optional workspace timezone.
// Returns '' when the value is missing or not a valid date.
export const formatWorkspaceDate = (
  value: string | Date | null | undefined,
  dateFormat: string = DEFAULT_DISPLAY_DATE_FORMAT,
  timeZone?: string,
): string => {
  const parsed = parseDisplayDate(value, timeZone);
  if (!parsed) return '';
  const { date } = parsed;

  const tzOption = parsed.timeZone ? { timeZone: parsed.timeZone } : {};
  const parts = new Intl.DateTimeFormat('en-GB', {
    year: 'numeric',
    month: 'numeric',
    day: '2-digit',
    ...tzOption,
  }).formatToParts(date);
  const pick = (type: string) => parts.find((part) => part.type === type)?.value || '';

  const year = pick('year');
  const month = Number(pick('month'));
  const day = pick('day');
  const monthShort = date.toLocaleDateString('en-GB', { month: 'short', ...tzOption });
  const monthLong = date.toLocaleDateString('en-GB', { month: 'long', ...tzOption });

  const pattern = String(dateFormat || DEFAULT_DISPLAY_DATE_FORMAT).trim() || DEFAULT_DISPLAY_DATE_FORMAT;
  // Replace longest tokens first so 'DD' is not eaten by 'D'.
  const tokens: [string, string][] = [
    ['YYYY', year],
    ['YY', year.slice(-2)],
    ['MMMM', monthLong],
    ['MMM', monthShort],
    ['MM', String(month).padStart(2, '0')],
    ['M', String(month)],
    ['DD', day],
    ['D', String(Number(day))],
  ];
  return pattern.replace(/YYYY|YY|MMMM|MMM|MM|M|DD|D/g, (token) => {
    const found = tokens.find(([key]) => key === token);
    return found ? found[1] : token;
  });
};

// Formats a date as '14 Dec 2026' (or the given workspace dateFormat).
export const formatDisplayDate = (
  value: string | Date | null | undefined,
  timeZone?: string,
  dateFormat: string = DEFAULT_DISPLAY_DATE_FORMAT,
): string => {
  if (!value) return '';
  return formatWorkspaceDate(value, dateFormat, timeZone) || String(value);
};

export const formatDuration = (start: string | Date, end: string | Date): string => {
  const diffMs = dayjs(end).diff(dayjs(start));
  const duration = dayjs.duration(diffMs);
  const hours = duration.hours().toString().padStart(2, "0");
  const minutes = duration.minutes().toString().padStart(2, "0");
  return `${hours}:${minutes}`;
};

export const getFiscalYearString = () => {
  const today = new Date();
  const year = today.getFullYear();
  const month = today.getMonth(); // 0 = Jan, 3 = Apr

  // Assuming fiscal year starts in April
  const startYear = month >= 3 ? year : year - 1;
  const endYear = startYear + 1;

  return `${startYear}-${String(endYear).slice(-2)}`;
}



