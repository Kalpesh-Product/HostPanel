import type { ElementType } from "react";

/** Accent colours a metric card can use. Every card gets one, so a row of
 * tiles is always colour-coded instead of falling back to plain white. */
export type MetricTone =
  | "blue"
  | "amber"
  | "violet"
  | "emerald"
  | "rose"
  | "cyan"
  | "slate";

export type MetricCard = {
  label: string;
  value: number | string;
  /** One short supporting line shown under the value. It is truncated. */
  note: string;
  icon: ElementType;
  /** Card colour. When omitted the grid walks the default palette by index. */
  tone?: MetricTone;
  /** Short pill shown opposite the note, e.g. "Waiting" or "3 active". */
  badge?: string;
  /** Share of the total, 0–100. Renders the slim bar along the card bottom. */
  progress?: number;
};

const TONES: Record<
  MetricTone,
  { rail: string; chip: string; chipBar: string; label: string; badge: string; bar: string }
> = {
  blue: {
    rail: "border-l-blue-600",
    chip: "bg-blue-50 text-blue-700",
    chipBar: "border-l-blue-600",
    label: "text-blue-600",
    badge: "bg-blue-50 text-blue-700",
    bar: "bg-blue-600",
  },
  amber: {
    rail: "border-l-amber-500",
    chip: "bg-amber-50 text-amber-700",
    chipBar: "border-l-amber-500",
    label: "text-amber-600",
    badge: "bg-amber-50 text-amber-700",
    bar: "bg-amber-500",
  },
  violet: {
    rail: "border-l-violet-500",
    chip: "bg-violet-50 text-violet-700",
    chipBar: "border-l-violet-500",
    label: "text-violet-600",
    badge: "bg-violet-50 text-violet-700",
    bar: "bg-violet-500",
  },
  emerald: {
    rail: "border-l-emerald-500",
    chip: "bg-emerald-50 text-emerald-700",
    chipBar: "border-l-emerald-500",
    label: "text-emerald-600",
    badge: "bg-emerald-50 text-emerald-700",
    bar: "bg-emerald-500",
  },
  rose: {
    rail: "border-l-rose-500",
    chip: "bg-rose-50 text-rose-700",
    chipBar: "border-l-rose-500",
    label: "text-rose-600",
    badge: "bg-rose-50 text-rose-700",
    bar: "bg-rose-500",
  },
  cyan: {
    rail: "border-l-cyan-500",
    chip: "bg-cyan-50 text-cyan-700",
    chipBar: "border-l-cyan-500",
    label: "text-cyan-600",
    badge: "bg-cyan-50 text-cyan-700",
    bar: "bg-cyan-500",
  },
  slate: {
    rail: "border-l-slate-400",
    chip: "bg-slate-100 text-slate-600",
    chipBar: "border-l-slate-400",
    label: "text-slate-500",
    badge: "bg-slate-100 text-slate-600",
    bar: "bg-slate-400",
  },
};

const DEFAULT_PALETTE: MetricTone[] = [
  "blue",
  "amber",
  "violet",
  "emerald",
  "rose",
  "cyan",
];

/**
 * Shared compact metric-card row, matching the Partners Panel KPI tile: a white
 * card with a coloured side bar, a coloured icon chip that carries its own slim
 * bar, a coloured label, an optional badge pill next to the one-line note, and
 * a slim share bar along the bottom. A module supplies only the numbers, the
 * note and (optionally) tone, badge and progress; sizing stays identical.
 */
const MetricCardGrid = ({
  cards,
  columns = 4,
  tourId,
}: {
  cards: MetricCard[];
  /** Desktop columns. Phones use two; on tablets a row of five becomes three plus two. */
  columns?: 2 | 3 | 4 | 5;
  tourId?: string;
}) => {
  const desktopColumns =
    columns === 2
      ? "md:grid-cols-2"
      : columns === 3
        ? "md:grid-cols-3"
        : columns === 5
          ? "md:max-lg:flex md:max-lg:flex-wrap md:max-lg:[&>*]:grow md:max-lg:[&>*]:basis-[30%] lg:grid-cols-5"
          : "md:grid-cols-4";

  return (
    <div data-tour={tourId} className={`grid grid-cols-2 gap-2.5 sm:gap-3 ${desktopColumns}`}>
      {cards.map(({ label, value, note, icon: Icon, tone, badge, progress }, index) => {
        const colours = TONES[tone || DEFAULT_PALETTE[index % DEFAULT_PALETTE.length]];
        const width = Math.max(0, Math.min(100, Math.round(progress ?? 0)));
        return (
          <div
            key={label}
            className={`group flex flex-col rounded-2xl border border-l-4 border-slate-100 bg-white p-3 shadow-sm transition-all max-md:odd:last:col-span-2 lg:p-4 duration-200 hover:-translate-y-0.5 hover:shadow-md ${colours.rail}`}
          >
            <div className="flex items-start justify-between gap-2 lg:gap-3">
              <div className="min-w-0">
                <p
                  className={`text-[10px] font-pmedium uppercase leading-tight tracking-wide lg:truncate lg:text-[9px] lg:leading-normal lg:tracking-widest ${colours.label}`}
                >
                  {label}
                </p>
                <p className="mt-1.5 text-[20px] font-pmedium leading-none text-slate-900 [overflow-wrap:anywhere] lg:text-[18px]">
                  {value}
                </p>
              </div>
              <div
                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border-l-2 lg:h-9 lg:w-9 transition-transform duration-200 group-hover:scale-105 ${colours.chip} ${colours.chipBar}`}
              >
                <Icon size={16} />
              </div>
            </div>

            <div className="mt-auto flex flex-wrap items-center justify-between gap-1.5 pt-2 lg:mt-2 lg:flex-nowrap lg:pt-0">
              <p className="min-w-0 text-[10px] font-pmedium leading-snug text-slate-500 lg:truncate lg:text-[9px] lg:leading-normal">{note}</p>
              {badge ? (
                <span
                  className={`shrink-0 rounded-full px-1.5 py-0.5 text-[9px] font-pmedium uppercase lg:text-[7px] tracking-[0.05em] ${colours.badge}`}
                >
                  {badge}
                </span>
              ) : null}
            </div>

            {typeof progress === "number" ? (
              <div className="mt-2 h-1 overflow-hidden rounded-full bg-slate-100">
                <div
                  className={`h-full rounded-full transition-all duration-500 ${colours.bar}`}
                  style={{ width: `${width}%` }}
                />
              </div>
            ) : null}
          </div>
        );
      })}
    </div>
  );
};

export default MetricCardGrid;
