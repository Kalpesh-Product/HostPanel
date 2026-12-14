// Shared month/period helpers for the finance ops + compliance services.
// Kept separate so cashflow, payment calendar and the statutory register all
// bucket money into months the exact same way (UTC, "YYYY-MM"), which is the
// bug class this app has been bitten by before (a payment landing in the wrong
// month because of a timezone offset).

export function safeString(value: any, fallback = ""): string {
  if (typeof value === "string") return value.trim() ? value.trim() : fallback;
  if (typeof value?.name === "string") return value.name.trim() ? value.name.trim() : fallback;
  return fallback;
}

export function safeNumber(value: any, fallback = 0): number {
  const parsed = Number(String(value ?? "").replace(/,/g, ""));
  return Number.isFinite(parsed) ? parsed : fallback;
}

export function round2(value: number): number {
  return Math.round((Number(value) + Number.EPSILON) * 100) / 100;
}

export function httpError(message: string, statusCode: number) {
  return Object.assign(new Error(message), { statusCode });
}

export function parseDate(value: any): Date | null {
  if (!value) return null;
  const parsed = value instanceof Date ? value : new Date(String(value));
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

export function isPeriodKey(value: string): boolean {
  return /^\d{4}-(0[1-9]|1[0-2])$/.test(value);
}

export function currentPeriodKey(now: Date = new Date()): string {
  return `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, "0")}`;
}

export function periodKeyFromDate(value: any): string {
  const date = parseDate(value);
  if (!date) return "";
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
}

export function periodLabelFromKey(periodKey: string): string {
  const [year, month] = String(periodKey || "").split("-").map(Number);
  if (!year || !month) return "";
  return new Intl.DateTimeFormat("en-IN", {
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(year, month - 1, 1, 12, 0, 0)));
}

export function formatDateLabel(value: any): string {
  const date = parseDate(value);
  if (!date) return "";
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}

/** Last `count` month keys, oldest first, ending with the current month. */
export function lastMonthKeys(count: number, now: Date = new Date()): string[] {
  const keys: string[] = [];
  const total = Math.min(Math.max(Math.trunc(count) || 6, 1), 24);
  for (let offset = total - 1; offset >= 0; offset -= 1) {
    const date = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - offset, 1, 12, 0, 0));
    keys.push(`${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`);
  }
  return keys;
}

/** First instant and last instant of a month key, in UTC. */
export function monthBounds(periodKey: string): { start: Date; end: Date } | null {
  const [year, month] = String(periodKey || "").split("-").map(Number);
  if (!year || !month) return null;
  return {
    start: new Date(Date.UTC(year, month - 1, 1, 0, 0, 0, 0)),
    end: new Date(Date.UTC(year, month, 0, 23, 59, 59, 999)),
  };
}

export function startOfTodayUtc(now: Date = new Date()): number {
  return Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
}
