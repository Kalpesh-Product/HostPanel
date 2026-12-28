import { useMemo, useState } from "react";
import { getFiscalYearStartMonth } from "@/features/finance/utils/fiscalYear";

export type ActivityPeriod = "Yearly" | "Monthly" | "Weekly";

export interface ActivityBand<T> {
  key: string;
  label: string;
  // Omit to count every record that falls in the period (e.g. a "Total" band).
  predicate?: (item: T) => boolean;
  // Defaults to counting 1 per matching record; set this to sum a field
  // instead (e.g. quantity, amount).
  value?: (item: T) => number;
}

interface UseActivityPeriodsOptions<T> {
  records: T[];
  getDate: (item: T) => string | Date | null | undefined;
  bands: ActivityBand<T>[];
  initialPeriod?: ActivityPeriod;
}

interface ActivityPeriodData {
  start: Date;
  end: Date;
  categories: string[];
  series: Record<string, number[]>;
  total: number;
  periodLabel: string;
}

// Generalizes the Yearly/Monthly/Weekly ticket-activity chart (Tickets
// dashboard) so any module can bucket its own timestamped records the same
// way. shortcut: periodLabel always renders "FY start-end", even for a
// January fiscal-year start where Finance's own convention shows a single
// year ("FY 2026") — upgrade if a module needs exact label parity with
// features/finance/utils/fiscalYear.
export function useActivityPeriods<T>({
  records,
  getDate,
  bands,
  initialPeriod = "Yearly",
}: UseActivityPeriodsOptions<T>) {
  const [period, setPeriod] = useState<ActivityPeriod>(initialPeriod);
  const [anchor, setAnchor] = useState(() => new Date());

  const data = useMemo<ActivityPeriodData>(() => {
    let start: Date;
    let end: Date;
    let categories: string[];

    if (period === "Yearly") {
      const fyStartMonthIndex = getFiscalYearStartMonth() - 1;
      const fiscalStartYear =
        anchor.getMonth() < fyStartMonthIndex ? anchor.getFullYear() - 1 : anchor.getFullYear();
      start = new Date(fiscalStartYear, fyStartMonthIndex, 1, 0, 0, 0, 0);
      end = new Date(fiscalStartYear + 1, fyStartMonthIndex, 0, 23, 59, 59, 999);
      categories = Array.from({ length: 12 }, (_, index) => {
        const month = new Date(fiscalStartYear, fyStartMonthIndex + index, 1);
        // en-US: en-IN prints "Sept" while every other chart shows "Sep".
        return month.toLocaleDateString("en-US", { month: "short", year: "2-digit" });
      });
    } else if (period === "Monthly") {
      start = new Date(anchor.getFullYear(), anchor.getMonth(), 1, 0, 0, 0, 0);
      end = new Date(anchor.getFullYear(), anchor.getMonth() + 1, 0, 23, 59, 59, 999);
      categories = Array.from({ length: end.getDate() }, (_, index) =>
        String(index + 1).padStart(2, "0"),
      );
    } else {
      const day = anchor.getDay();
      const mondayOffset = day === 0 ? -6 : 1 - day;
      start = new Date(anchor);
      start.setDate(anchor.getDate() + mondayOffset);
      start.setHours(0, 0, 0, 0);
      end = new Date(start);
      end.setDate(start.getDate() + 6);
      end.setHours(23, 59, 59, 999);
      categories = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
    }

    const series: Record<string, number[]> = {};
    bands.forEach((band) => {
      series[band.key] = new Array(categories.length).fill(0);
    });

    records.forEach((record) => {
      const raw = getDate(record);
      const when = raw ? new Date(raw) : null;
      if (!when || Number.isNaN(when.getTime()) || when < start || when > end) return;

      let index = 0;
      if (period === "Yearly") {
        const fyStartMonthIndex = getFiscalYearStartMonth() - 1;
        index = (when.getMonth() - fyStartMonthIndex + 12) % 12;
      } else if (period === "Monthly") {
        index = when.getDate() - 1;
      } else {
        index = Math.floor((when.getTime() - start.getTime()) / 86400000);
      }
      if (index < 0 || index >= categories.length) return;

      bands.forEach((band) => {
        if (!band.predicate || band.predicate(record)) {
          series[band.key][index] += band.value ? band.value(record) : 1;
        }
      });
    });

    const primaryKey = bands[0]?.key;
    const total = primaryKey ? series[primaryKey].reduce((sum, value) => sum + value, 0) : 0;

    let periodLabel = "";
    if (period === "Yearly") {
      periodLabel = `FY ${start.getFullYear()}-${String(end.getFullYear()).slice(-2)}`;
    } else if (period === "Monthly") {
      periodLabel = anchor.toLocaleDateString("en-IN", { month: "long", year: "numeric" });
    } else {
      periodLabel = `${start.toLocaleDateString("en-IN", { day: "2-digit", month: "short" })} – ${end.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })}`;
    }

    return { start, end, categories, series, total, periodLabel };
  }, [anchor, period, records, getDate, bands]);

  const earliest = useMemo(
    () =>
      records.reduce((min, record) => {
        const raw = getDate(record);
        const time = raw ? new Date(raw).getTime() : NaN;
        return time < min ? time : min;
      }, Date.now()),
    [records, getDate],
  );

  const movePeriod = (direction: -1 | 1) => {
    setAnchor((current) => {
      const next = new Date(current);
      if (period === "Yearly") next.setFullYear(current.getFullYear() + direction);
      // Day 1: stepping from the 31st would otherwise overflow into the wrong month.
      else if (period === "Monthly") next.setMonth(current.getMonth() + direction, 1);
      else next.setDate(current.getDate() + direction * 7);
      return next;
    });
  };

  return {
    period,
    setPeriod,
    anchor,
    movePeriod,
    // Browsing stops at the oldest record and at the current period.
    canMovePrevious: data.start.getTime() > earliest,
    canMoveNext: data.end.getTime() < Date.now(),
    ...data,
  };
}

export default useActivityPeriods;
