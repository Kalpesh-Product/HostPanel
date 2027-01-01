import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { CalendarDays, Check, ChevronDown, ChevronLeft, ChevronRight } from "lucide-react";

type DatePickerFieldProps = {
  id?: string;
  value: string;
  onChange?: (value: string) => void;
  onBlur?: () => void;
  disabled?: boolean;
  readOnly?: boolean;
  required?: boolean;
  min?: string;
  max?: string;
  className?: string;
  ariaLabel?: string;
  placeholder?: string;
  size?: "default" | "compact" | "field" | "form";
  surface?: "white" | "muted";
};

const WEEKDAYS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];
const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

function parseDateValue(value: string): Date | null {
  const match = String(value || "").match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return null;
  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  return Number.isNaN(date.getTime()) ? null : date;
}

function formatDateValue(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function formatDateLabel(value: string, placeholder = "Select date"): string {
  const date = parseDateValue(value);
  if (!date) return placeholder;
  return new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short", year: "numeric" }).format(date);
}

function startOfMonth(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), 1);
}

function addMonths(date: Date, amount: number): Date {
  return new Date(date.getFullYear(), date.getMonth() + amount, 1);
}

function isSameDay(left: Date, right: Date): boolean {
  return left.getFullYear() === right.getFullYear()
    && left.getMonth() === right.getMonth()
    && left.getDate() === right.getDate();
}

export default function DatePickerField({
  id,
  value,
  onChange,
  onBlur,
  disabled,
  readOnly,
  required,
  min,
  max,
  className = "",
  ariaLabel = "Select date",
  placeholder = "Select date",
  size = "default",
  surface = "white",
}: DatePickerFieldProps) {
  const pickerId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const selectedDate = useMemo(() => parseDateValue(value), [value]);
  const today = useMemo(() => new Date(), []);
  const [isOpen, setIsOpen] = useState(false);
  const [visibleMonth, setVisibleMonth] = useState(() => startOfMonth(selectedDate || today));
  const [panelPosition, setPanelPosition] = useState({ left: 12, top: 0, width: 304 });

  const minDate = useMemo(() => parseDateValue(min || ""), [min]);
  const maxDate = useMemo(() => parseDateValue(max || ""), [max]);

  const positionPanel = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger) return;
    const rect = trigger.getBoundingClientRect();
    const viewportPadding = 12;
    const gap = 8;
    const panelHeight = panelRef.current?.offsetHeight ?? 390;
    const width = Math.min(Math.max(rect.width, 304), window.innerWidth - viewportPadding * 2);
    const left = Math.min(Math.max(rect.left, viewportPadding), window.innerWidth - width - viewportPadding);
    const fitsBelow = rect.bottom + gap + panelHeight <= window.innerHeight - viewportPadding;
    const top = fitsBelow ? rect.bottom + gap : Math.max(viewportPadding, rect.top - panelHeight - gap);
    setPanelPosition({ left, top, width });
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    setVisibleMonth(startOfMonth(selectedDate || today));

    const closeOnOutsideClick = (event: PointerEvent) => {
      const target = event.target as Node;
      if (!rootRef.current?.contains(target) && !panelRef.current?.contains(target)) setIsOpen(false);
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setIsOpen(false);
    };

    positionPanel();
    document.addEventListener("pointerdown", closeOnOutsideClick);
    document.addEventListener("keydown", closeOnEscape);
    window.addEventListener("resize", positionPanel);
    window.addEventListener("scroll", positionPanel, true);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutsideClick);
      document.removeEventListener("keydown", closeOnEscape);
      window.removeEventListener("resize", positionPanel);
      window.removeEventListener("scroll", positionPanel, true);
    };
  }, [isOpen, positionPanel, selectedDate, today]);

  useEffect(() => {
    if (disabled || readOnly) setIsOpen(false);
  }, [disabled, readOnly]);

  const calendarDays = useMemo(() => {
    const firstDay = startOfMonth(visibleMonth);
    const gridStart = new Date(firstDay.getFullYear(), firstDay.getMonth(), 1 - firstDay.getDay());
    return Array.from({ length: 42 }, (_, index) =>
      new Date(gridStart.getFullYear(), gridStart.getMonth(), gridStart.getDate() + index));
  }, [visibleMonth]);

  const isUnavailable = (date: Date) =>
    Boolean((minDate && date < minDate) || (maxDate && date > maxDate));

  const selectDate = (date: Date) => {
    if (isUnavailable(date)) return;
    onChange?.(formatDateValue(date));
    setIsOpen(false);
  };

  return (
    <div ref={rootRef} className={`relative ${className}`}>
      <button
        id={id}
        ref={triggerRef}
        type="button"
        disabled={disabled}
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        aria-controls={pickerId}
        aria-label={ariaLabel}
        aria-required={required || undefined}
        onBlur={onBlur}
        onClick={() => {
          if (!readOnly) setIsOpen((open) => !open);
        }}
        className={`flex w-full items-center justify-between text-left font-pmedium text-slate-900 outline-none transition focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/15 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-400 disabled:shadow-none ${
          size === "compact"
            ? "h-9 gap-2 rounded-xl border border-slate-200 bg-white px-3 text-[11px] lg:h-10 hover:border-slate-300"
            : size === "field"
              ? `h-10 gap-2.5 rounded-xl px-3 text-[12px] ${
                  surface === "muted"
                    ? "border border-slate-200 bg-slate-50 hover:border-slate-300 focus:bg-white"
                    : "border border-slate-200 bg-white hover:border-slate-300"
                }`
            : size === "form"
              ? `h-[52px] gap-3 rounded-2xl px-4 text-[13px] shadow-sm ${
                  surface === "muted"
                    ? "border-2 border-transparent bg-slate-50 hover:border-slate-200 focus:bg-white"
                    : "border border-slate-200 bg-white hover:border-slate-300"
                }`
              : "h-11 gap-3 rounded-xl border border-slate-200 bg-white px-3.5 text-[13px] shadow-sm hover:border-slate-300"
        }`}
      >
        <span className={`flex min-w-0 items-center ${size === "compact" ? "gap-2" : "gap-2.5"}`}>
          <CalendarDays size={size === "compact" ? 14 : 16} className="shrink-0 text-[#2563EB]" aria-hidden="true" />
          <span className="truncate">{formatDateLabel(value, placeholder)}</span>
        </span>
        {!readOnly ? <ChevronDown size={size === "compact" ? 13 : 15} className={`shrink-0 text-slate-400 transition-transform ${isOpen ? "rotate-180" : ""}`} aria-hidden="true" /> : null}
      </button>

      {isOpen && createPortal(
        <div
          ref={panelRef}
          id={pickerId}
          role="dialog"
          aria-label={ariaLabel}
          style={{ ...panelPosition, zIndex: 2_147_483_647 }}
          className="fixed max-h-[calc(100vh-1.5rem)] overflow-y-auto rounded-2xl border border-slate-200 bg-white p-3.5 shadow-2xl shadow-slate-900/15"
        >
          <div className="flex items-center justify-between gap-2">
            <button type="button" onClick={() => setVisibleMonth((month) => addMonths(month, -1))} className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 text-slate-500 transition hover:border-blue-200 hover:bg-blue-50 hover:text-[#2563EB]" aria-label="Previous month">
              <ChevronLeft size={16} />
            </button>
            <div className="text-center">
              <p className="text-sm font-pmedium text-slate-900">{MONTHS[visibleMonth.getMonth()]} {visibleMonth.getFullYear()}</p>
              <p className="mt-0.5 text-[9px] font-pmedium uppercase tracking-[0.14em] text-slate-400">Choose a date</p>
            </div>
            <button type="button" onClick={() => setVisibleMonth((month) => addMonths(month, 1))} className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 text-slate-500 transition hover:border-blue-200 hover:bg-blue-50 hover:text-[#2563EB]" aria-label="Next month">
              <ChevronRight size={16} />
            </button>
          </div>

          <div className="mt-3 grid grid-cols-7 gap-1" role="grid">
            {WEEKDAYS.map((day) => <span key={day} className="pb-1 text-center text-[9px] font-pmedium uppercase text-slate-400">{day}</span>)}
            {calendarDays.map((date) => {
              const dateValue = formatDateValue(date);
              const outsideMonth = date.getMonth() !== visibleMonth.getMonth();
              const unavailable = isUnavailable(date);
              const selected = selectedDate ? isSameDay(date, selectedDate) : false;
              const isToday = isSameDay(date, today);
              return (
                <button
                  key={dateValue}
                  type="button"
                  disabled={unavailable}
                  aria-label={formatDateLabel(dateValue)}
                  aria-pressed={selected}
                  onClick={() => selectDate(date)}
                  className={`relative flex aspect-square items-center justify-center rounded-xl text-[11px] font-pmedium transition ${
                    selected
                      ? "bg-[#2563EB] text-white shadow-sm shadow-blue-200"
                      : unavailable
                        ? "cursor-not-allowed text-slate-200"
                        : outsideMonth
                          ? "text-slate-300 hover:bg-slate-50"
                          : "text-slate-700 hover:bg-blue-50 hover:text-[#2563EB]"
                  }`}
                >
                  {selected ? <Check size={10} className="absolute left-1 top-1" aria-hidden="true" /> : null}
                  {date.getDate()}
                  {isToday && !selected ? <span className="absolute bottom-1 h-1 w-1 rounded-full bg-[#2563EB]" /> : null}
                </button>
              );
            })}
          </div>

          <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-3">
            <button type="button" onClick={() => selectDate(today)} disabled={isUnavailable(today)} className="rounded-xl bg-blue-50 px-3 py-2 text-[9px] font-pmedium uppercase tracking-wider text-[#2563EB] transition hover:bg-blue-100 disabled:cursor-not-allowed disabled:opacity-40">Today</button>
            {value && !required ? <button type="button" onClick={() => { onChange?.(""); setIsOpen(false); }} className="px-2 py-2 text-[9px] font-pmedium uppercase tracking-wider text-slate-400 transition hover:text-rose-600">Clear</button> : null}
          </div>
        </div>,
        document.body,
      )}
    </div>
  );
}
