import React, { useState } from "react";
import { ChevronDown, ChevronRight } from "lucide-react";
import { DEFAULT_TEMPLATE_ID, TEMPLATE_REGISTRY } from "./templates/templateRegistry";
import type { ServiceKind } from "./templates/verticalProfiles";

export type TemplateAvailability = {
  templateId: string;
  enabled: boolean;
  visible: boolean;
  allowedPlans?: string[];
  allowedForPlan?: boolean;
  disabledReason?: string;
};

type TemplatePickerGridProps = {
  selectedId: string;
  currentId?: string;
  availability?: TemplateAvailability[];
  /** The unit's verticals, as template kinds. These sections come first and are marked "Your vertical". */
  unitKinds?: ServiceKind[];
  onSelect: (templateId: string) => void;
  onPreview: (templateId: string) => void;
};

type SectionKey = ServiceKind | "any";

// Default section order; the current template's section and the unit's own
// verticals are moved to the front at render time.
const SECTION_ORDER: SectionKey[] = ["workspace", "coLiving", "hostel", "meeting", "menu", "workation", "any"];

const SECTION_LABEL: Record<SectionKey, string> = {
  workspace: "Co-working",
  coLiving: "Co-living",
  hostel: "Hostel",
  meeting: "Meeting rooms",
  menu: "Cafe",
  workation: "Workation",
  any: "Any business",
};

const TemplatePickerGrid = ({
  selectedId,
  currentId = "",
  availability,
  unitKinds = [],
  onSelect,
  onPreview,
}: TemplatePickerGridProps) => {
  const availabilityMap = new Map(
    (availability || []).map((item) => [String(item.templateId || "").trim(), item]),
  );
  const effectiveCurrentId = currentId || DEFAULT_TEMPLATE_ID;

  const getRank = (templateId: string) => {
    if (templateId === effectiveCurrentId) return 0;
    const rule = availabilityMap.get(templateId);
    if (rule?.enabled === false) return 3;
    if (rule?.allowedForPlan === false) return 2;
    return 1;
  };

  const visibleTemplates = Object.values(TEMPLATE_REGISTRY)
    .filter((template) => {
      const rule = availabilityMap.get(template.id);
      if (rule) return rule.visible !== false;
      return !template.hidden;
    })
    .map((template, originalIndex) => ({ template, originalIndex }))
    .sort((left, right) => getRank(left.template.id) - getRank(right.template.id) || left.originalIndex - right.originalIndex)
    .map(({ template }) => template);

  // A template tagged for two verticals (e.g. co-living + workation) is listed in both.
  const templatesBySection = new Map<SectionKey, typeof visibleTemplates>();
  visibleTemplates.forEach((template) => {
    const kinds: SectionKey[] = template.recommendedFor?.length ? template.recommendedFor : ["any"];
    kinds.forEach((kind) => templatesBySection.set(kind, [...(templatesBySection.get(kind) || []), template]));
  });

  const currentSection: SectionKey =
    TEMPLATE_REGISTRY[effectiveCurrentId]?.recommendedFor?.[0] || "any";
  const unitSections = new Set<SectionKey>(unitKinds);
  const orderedSections = [
    ...new Set<SectionKey>([
      ...(unitSections.has(currentSection) ? [currentSection] : []),
      ...unitKinds,
      ...SECTION_ORDER,
    ]),
  ].filter((key) => templatesBySection.has(key));
  const recommendedSections = orderedSections.filter((key) => unitSections.has(key));
  const otherSections = orderedSections.filter((key) => !unitSections.has(key));

  const [openSections, setOpenSections] = useState<Set<SectionKey>>(
    () => new Set([unitSections.has(currentSection) ? currentSection : recommendedSections[0] || currentSection]),
  );
  const toggleSection = (key: SectionKey) =>
    setOpenSections((current) => {
      const next = new Set(current);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });

  const renderCard = (template: (typeof visibleTemplates)[number], sectionKey: SectionKey) => {
    const rule = availabilityMap.get(template.id);
    const isCurrent = template.id === effectiveCurrentId;
    const isSelected = selectedId === template.id;
    const isPlanLocked = rule?.allowedForPlan === false;
    const isComingSoon = rule?.enabled === false;
    const isDisabled = isCurrent || isComingSoon || isPlanLocked;
    const stateLabel = isCurrent
      ? "Current template"
      : isSelected
        ? "Selected"
        : isPlanLocked
          ? "Plan locked"
          : isComingSoon
            ? "Coming soon"
            : "";

    const cardStateClass = isCurrent
      ? "cursor-default border-emerald-500 ring-2 ring-emerald-100 shadow-sm"
      : isSelected
        ? "cursor-pointer border-[#2563EB] ring-2 ring-[#2563EB] shadow-md"
        : isPlanLocked
          ? "cursor-not-allowed border-rose-300 bg-rose-50/40 shadow-sm"
          : isComingSoon
            ? "cursor-not-allowed border-amber-300 bg-amber-50/40 shadow-sm"
            : "cursor-pointer border-slate-200 hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-md";

    const badgeStateClass = isCurrent
      ? "bg-emerald-600 text-white ring-2 ring-white/70"
      : isSelected
        ? "bg-[#2563EB] text-white ring-2 ring-white/70"
        : isPlanLocked
          ? "bg-rose-600 text-white ring-2 ring-white/70"
          : isComingSoon
            ? "bg-amber-500 text-white ring-2 ring-white/70"
            : "bg-white/90 text-slate-700";

    return (
      <div
        key={`${sectionKey}-${template.id}`}
        role="button"
        tabIndex={isDisabled ? -1 : 0}
        aria-disabled={isDisabled}
        aria-pressed={isSelected}
        onClick={() => {
          if (!isDisabled) onSelect(template.id);
        }}
        onKeyDown={(event) => {
          if (!isDisabled && (event.key === "Enter" || event.key === " ")) {
            event.preventDefault();
            onSelect(template.id);
          }
        }}
        className={`group relative flex flex-col overflow-hidden rounded-xl border bg-white transition-all duration-200 ${cardStateClass}`}
      >
        <div
          className="flex h-24 flex-col justify-between p-4 sm:h-32"
          style={{
            backgroundColor: template.swatch.bg,
            color: template.swatch.fg,
            fontFamily: template.swatch.font,
          }}
        >
          <div className="flex items-start justify-between gap-2">
            <div
              className="h-2 w-10 rounded-full"
              style={{ backgroundColor: template.swatch.accent }}
            />
            {stateLabel ? (
              <span className={`rounded-full px-2.5 py-1 text-[9px] font-pmedium uppercase tracking-wide shadow-sm ${badgeStateClass}`}>
                {stateLabel}
              </span>
            ) : null}
          </div>
          <div>
            <div className="h-2 w-3/4 rounded-full bg-current opacity-70" />
            <div className="mt-2 h-2 w-1/2 rounded-full bg-current opacity-40" />
          </div>
        </div>

        <div className="flex flex-1 flex-col gap-2 p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm font-semibold text-slate-800">{template.name}</span>
            {isCurrent ? (
              <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-emerald-500 ring-4 ring-emerald-100" aria-label="Current template" />
            ) : null}
          </div>
          <span className="text-xs leading-5 text-slate-500">{template.description}</span>
          {isComingSoon ? (
            <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[10px] font-semibold uppercase tracking-wide text-amber-800">
              {rule?.disabledReason && rule.disabledReason !== "Coming soon"
                ? `Coming soon — ${rule.disabledReason}`
                : "Coming soon — not available yet"}
            </div>
          ) : null}
          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              onPreview(template.id);
            }}
            className="mt-auto self-start text-xs font-semibold text-[#2563EB] underline underline-offset-2 transition-colors hover:text-blue-700"
          >
            Preview with sample content →
          </button>
        </div>
      </div>
    );
  };

  const renderSection = (key: SectionKey) => {
    const templates = templatesBySection.get(key) || [];
    const isOpen = openSections.has(key);
    const panelId = `template-section-${key}`;
    const holdsCurrent = templates.some((template) => template.id === effectiveCurrentId);
    const holdsSelected = !isOpen && templates.some((template) => template.id === selectedId);
    return (
      <div key={key} className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <button
          type="button"
          onClick={() => toggleSection(key)}
          aria-expanded={isOpen}
          aria-controls={panelId}
          className="flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-slate-50"
        >
          {isOpen ? (
            <ChevronDown size={16} className="shrink-0 text-slate-500" aria-hidden="true" />
          ) : (
            <ChevronRight size={16} className="shrink-0 text-slate-500" aria-hidden="true" />
          )}
          <span className="text-sm font-semibold text-slate-800">{SECTION_LABEL[key]}</span>
          <span className="text-xs text-slate-500">
            {templates.length} template{templates.length === 1 ? "" : "s"}
          </span>
          <span className="ml-auto flex flex-wrap justify-end gap-1.5">
            {holdsSelected ? (
              <span className="rounded-full bg-blue-50 px-2.5 py-1 text-[9px] font-pmedium uppercase tracking-wide text-[#2563EB]">
                Selected inside
              </span>
            ) : null}
            {holdsCurrent ? (
              <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-[9px] font-pmedium uppercase tracking-wide text-emerald-700">
                Current template here
              </span>
            ) : unitSections.has(key) ? (
              <span className="rounded-full bg-blue-50 px-2.5 py-1 text-[9px] font-pmedium uppercase tracking-wide text-[#2563EB]">
                Your vertical
              </span>
            ) : null}
          </span>
        </button>
        {isOpen ? (
          <div id={panelId} className="grid grid-cols-1 gap-4 px-4 pb-4 sm:grid-cols-2 lg:grid-cols-3">
            {templates.map((template) => renderCard(template, key))}
          </div>
        ) : null}
      </div>
    );
  };

  return (
    <div className="flex flex-col gap-5">
      {recommendedSections.length ? (
        <div className="flex flex-col gap-2">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
            Recommended for your unit&apos;s verticals
          </p>
          {recommendedSections.map(renderSection)}
        </div>
      ) : null}
      {otherSections.length ? (
        <div className="flex flex-col gap-2">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
            {recommendedSections.length ? "More templates" : "Templates by vertical"}
          </p>
          {otherSections.map(renderSection)}
        </div>
      ) : null}
    </div>
  );
};

export default TemplatePickerGrid;
