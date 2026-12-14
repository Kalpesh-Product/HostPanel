/**
 * Pure utility functions for dashboard pages.
 * Kept separate from DashboardShared.tsx so fast-refresh doesn't complain
 * about a file mixing component exports with non-component exports.
 */

import { formatWorkspaceCurrency } from "../../../../lib/workspaceLocalization";

// The "visitors-management" (Administration Department, plural) and
// "visitor-management" (Key Apps, singular) ids point at the same page and
// are granted interchangeably across the catalog and role grants — access
// checks must accept either spelling.
const VISITOR_EQUIVALENT_MODULE_IDS = [
  "visitor-management",
  "visitors-management",
];

// Some finance surfaces ship WITH an existing finance grant instead of
// requiring a second module toggle (see FINANCE_CHILD_MODULE_IDS in
// client/src/components/Sidebar.tsx and workspaceModuleCatalog.ts on the
// server — keep all three in lockstep).
const FINANCE_CHILD_MODULE_IDS: Record<string, string> = {
  "landlord-payables": "billing-payments",
  "statutory-payments": "billing-payments",
  cashflow: "accounting",
  vendors: "finance-budget",
  "client-invoices": "billing-payments",
  insights: "accounting",
};

/**
 * True when a module is both included in the plan/workspace (enabled) and
 * actually granted to the current member. This is the single axis every
 * dashboard card must be gated on: a card only renders when the workspace
 * has the module AND the user's access includes it — an access-denied module
 * never surfaces a card on any dashboard.
 */
export const hasModuleUse = (
  grantedIds: Set<string>,
  enabledIds: Set<string>,
  moduleId: string,
): boolean => {
  const financeParentId = FINANCE_CHILD_MODULE_IDS[moduleId];
  if (financeParentId) {
    if (enabledIds.has(moduleId) && grantedIds.has(moduleId)) return true;
    if (enabledIds.has(financeParentId) && grantedIds.has(financeParentId)) return true;
    return false;
  }
  const candidates =
    moduleId === "visitor-management" || moduleId === "visitors-management"
      ? VISITOR_EQUIVALENT_MODULE_IDS
      : [moduleId];
  return candidates.some((id) => enabledIds.has(id) && grantedIds.has(id));
};

/**
 * Keep vertical-gated module visibility identical wherever navigation cards
 * or sidebar items are rendered. A module without vertical tags is always
 * eligible; a tagged module needs at least one active workspace vertical.
 */
export const hasRequiredVertical = (
  moduleVerticals: string[] | undefined,
  workspaceVerticalKeys: string[],
): boolean =>
  !moduleVerticals?.length ||
  moduleVerticals.some((key) => workspaceVerticalKeys.includes(key));

/**
 * True when a module is actually usable right now on a department/workspace
 * dashboard: plan/workspace-enabled, granted to the current member, AND —
 * for modules tagged with their own `verticals` list (see
 * salesDashboardModules.ts) — the workspace has at least one of those
 * verticals enabled (edited via Unit Settings). Untagged modules skip the
 * vertical check entirely. Dashboards must only render modules that pass
 * this; failing modules are omitted outright, never shown as locked tiles —
 * the locked-tile UI is exclusive to the module landing cards.
 */
export const isModuleUsable = (
  grantedIds: Set<string>,
  enabledIds: Set<string>,
  moduleId: string,
  moduleVerticals: string[] | undefined,
  workspaceVerticalKeys: string[],
): boolean => {
  if (!hasModuleUse(grantedIds, enabledIds, moduleId)) return false;
  return hasRequiredVertical(moduleVerticals, workspaceVerticalKeys);
};

/**
 * Module-card grids (per plan, per department, per role) wrap with flexbox
 * instead of a fixed-column grid. A fixed `grid-cols-N` leaves a trailing
 * row of 1-2 cards stranded at column width instead of spanning the line —
 * picking a "nicer" N (the previous approach) only shrinks that gap, it
 * can't remove it for every count. `grow` lets each row's own cards share
 * out whatever width is left, so a short last row always fills the line.
 */
export const getModuleGridClass = (): string => "flex flex-wrap gap-4";

/** Apply to each card rendered inside a getModuleGridClass container. */
export const MODULE_CARD_ITEM_CLASS = "grow basis-[230px] max-w-full";

export const resolveWorkspaceId = (storedUser: any): string =>
  String(
    storedUser?.workspaceMembership?.workspaceId ||
      storedUser?.workspaceMembership?.workspace ||
      storedUser?.primaryWorkspace ||
      storedUser?.workspace?.id ||
      storedUser?.workspaceId ||
      "",
  );

export const fmtINR = (n: number, currency = "INR") =>
  formatWorkspaceCurrency(Number(n || 0), currency, {
    style: "currency",
    maximumFractionDigits: 0,
  });

export const getGreeting = (hours: number) => {
  if (hours < 12) return "Good Morning";
  if (hours < 17) return "Good Afternoon";
  if (hours < 20) return "Good Evening";
  return "Good Night";
};

export const statusBadgeColor = (status: string) => {
  const s = (status || "").toLowerCase();
  if (
    ["confirmed", "active", "resolved", "completed", "paid"].some((k) =>
      s.includes(k),
    )
  )
    return "bg-emerald-50 text-emerald-700 border-emerald-200";
  if (["pending", "in_progress", "inprogress"].some((k) => s.includes(k)))
    return "bg-amber-50 text-amber-700 border-amber-200";
  if (["cancelled", "rejected", "failed", "closed"].some((k) => s.includes(k)))
    return "bg-red-50 text-red-700 border-red-200";
  return "bg-blue-50 text-blue-700 border-blue-200";
};

export const humanRelTime = (iso: string) => {
  if (!iso) return "";
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
};

/**
 * Card/link grids on module-driven dashboards (Custom, and every
 * per-department/per-role view) render a count that depends on which
 * modules are enabled — a fixed 4-column grid leaves an ugly gap unless the
 * count happens to be a multiple of 4 (e.g. 6 cards in 4 columns strands 2
 * empty slots on row two). Pick whichever column count (2/3/4) leaves the
 * fewest empty slots for the actual count instead.
 */
export const pickCardCols = (count: number): 1 | 2 | 3 | 4 => {
  if (count <= 1) return 1;
  let best: 1 | 2 | 3 | 4 = Math.min(count, 4) as 1 | 2 | 3 | 4;
  let bestGap = Infinity;
  for (const cols of [4, 3, 2] as const) {
    if (cols > count) continue;
    const gap = (cols - (count % cols)) % cols;
    if (gap < bestGap) {
      bestGap = gap;
      best = cols;
    }
  }
  return best;
};
