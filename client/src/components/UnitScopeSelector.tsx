import { MapPinned } from "lucide-react";
import { getStoredUser } from "@/lib/auth-session";

export type UnitScope = string; // "current" | "all" | <workspaceId>

export type UnitOption = {
  id: string;
  workspaceName: string;
  location?: string;
  isMain?: boolean;
};

const getUnitName = (unit: UnitOption) => unit.workspaceName || "Unit";

export function useUnitScopeOptions() {
  const user = getStoredUser() as { accessibleWorkspaces?: UnitOption[]; primaryWorkspace?: string } | null;
  const units = Array.isArray(user?.accessibleWorkspaces) ? user!.accessibleWorkspaces : [];
  const activeUnitId = String(user?.primaryWorkspace || "");
  return { units, activeUnitId, canSwitch: units.length > 1 };
}

/** Turns a UnitScope value into the query param the backend expects for a
 * read (list/summary) request — omit for "current" (the caller's own unit). */
export function unitScopeQueryParam(scope: UnitScope): { unitScope?: string } {
  return scope === "current" ? {} : { unitScope: scope };
}

/**
 * Same "label above select" scope badge the Cafe dashboard banner uses
 * (see CafeManagementDashboard.tsx) — "banner" is the frosted-glass badge
 * for sitting on a colored banner image, "toolbar" is its light counterpart
 * for a plain white page header.
 */
export default function UnitScopeSelector({
  value,
  onChange,
  variant = "toolbar",
  allowAllUnits = true,
  className = "",
  tourId,
}: {
  value: UnitScope;
  onChange: (next: UnitScope) => void;
  variant?: "banner" | "toolbar";
  /** Set false where the data can't be merged across units (e.g. a
   * per-workspace finance snapshot) — only switching to one unit at a time
   * makes sense there, never a combined "All Units" view. */
  allowAllUnits?: boolean;
  className?: string;
  tourId?: string;
}) {
  const { units, activeUnitId, canSwitch } = useUnitScopeOptions();
  if (!canSwitch) return null;

  const activeUnit = units.find((unit) => unit.id === activeUnitId);
  const otherUnits = units.filter((unit) => unit.id !== activeUnitId);

  const isBanner = variant === "banner";
  const badgeClass = isBanner
    ? "flex items-center gap-2.5 rounded-lg border border-white/25 bg-white/15 px-3 py-2 backdrop-blur-sm"
    : "flex items-center gap-2.5 rounded-lg border border-slate-200 bg-white px-3 py-2 shadow-sm";
  const iconClass = isBanner ? "shrink-0 text-white/90" : "shrink-0 text-slate-400";
  const labelClass = isBanner
    ? "text-[9px] font-pmedium uppercase tracking-[0.1em] text-white/75"
    : "text-[9px] font-pmedium uppercase tracking-[0.1em] text-slate-400";
  const selectClass = isBanner
    ? "-mt-0.5 max-w-[140px] bg-transparent text-[12px] font-pmedium text-white outline-none [&>option]:text-slate-900"
    : "-mt-0.5 max-w-[140px] bg-transparent text-[12px] font-pmedium text-slate-700 outline-none";

  return (
    <div data-tour={tourId} className={`${badgeClass} ${className}`}>
      <MapPinned size={15} className={iconClass} />
      <div>
        {/* <p className={labelClass}>Unit</p> */} 
        <select value={value} onChange={(event) => onChange(event.target.value)} className={selectClass}>
          <option value="current">{activeUnit ? getUnitName(activeUnit) : "Current Unit"}</option>
          {allowAllUnits && <option value="all">All Units</option>}
          {otherUnits.map((unit) => (
            <option key={unit.id} value={unit.id}>
              {getUnitName(unit)}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}
