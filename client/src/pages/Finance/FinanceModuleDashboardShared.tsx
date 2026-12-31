import { useCallback, useEffect, useState, type ReactNode } from "react";
import { AlertTriangle, RefreshCw } from "lucide-react";
import PageFrame from "@/components/Pages/PageFrame";
import { DEFAULT_FISCAL_YEAR } from "@/features/finance/utils/fiscalYear";
import {
  getFinanceIncomeLedger,
  getFinanceRevenueEntries,
  getFinanceSnapshot,
  getPayrollSnapshot,
  getTenantBillingSnapshot,
  getTenantRentRecords,
  getVirtualOfficeRentRecords,
} from "@/services/finance";
import { getMeetingRoomBookings } from "@/services/meeting-room-bookings";
import { getTenantCompanies } from "@/services/tenant-companies";
import {
  useUnitScopeOptions,
  type UnitOption,
  type UnitScope,
} from "@/components/UnitScopeSelector";
import { isLoadFailure } from "@/utils/loadFailure";

export type FinanceRow = Record<string, any>;

export type FinanceModuleDashboardData = {
  snapshot: FinanceRow;
  billing: FinanceRow[];
  rents: FinanceRow[];
  virtualOffice: FinanceRow[];
  income: FinanceRow[];
  revenue: FinanceRow[];
  payroll: FinanceRow[];
  bookings: FinanceRow[];
  creditRequests: FinanceRow[];
};

const EMPTY: FinanceModuleDashboardData = {
  snapshot: {},
  billing: [],
  rents: [],
  virtualOffice: [],
  income: [],
  revenue: [],
  payroll: [],
  bookings: [],
  creditRequests: [],
};

export const rows = (value: unknown): FinanceRow[] =>
  Array.isArray(value) ? value : [];
export const numeric = (value: unknown): number =>
  Number(String(value ?? "0").replace(/,/g, "")) || 0;
export const prettyLabel = (value: unknown, fallback = "Pending"): string =>
  String(value || fallback)
    .replace(/[_-]+/g, " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
export const financeStatus = (row: FinanceRow): string =>
  String(
    row.status ||
      row.paymentStatus ||
      row.paidStatus ||
      row.securityDepositPaidStatus ||
      row.currentPeriod?.status ||
      row.payment?.status ||
      row.financials?.paymentStatus ||
      "Pending",
  );
export const financeAmount = (row: FinanceRow): number =>
  numeric(
    row.amount ??
      row.totalAmount ??
      row.receivedAmount ??
      row.paidAmount ??
      row.rentAmount ??
      row.monthlyRent ??
      row.securityDepositAmount ??
      row.netAmount ??
      row.financials?.netSalary ??
      row.netSalary ??
      row.netPayable,
  );
export const financeDate = (row: FinanceRow): string =>
  String(
    row.paymentDate ||
      row.paidAt ||
      row.receivedAt ||
      row.postedAt ||
      row.invoiceDate ||
      row.dueDate ||
      row.createdAt ||
      row.updatedAt ||
      "",
  );
export const isSettled = (value: unknown): boolean =>
  /paid|confirmed|received|processed|complete|approved/i.test(
    String(value || ""),
  );

const normalize = (payload: any, ...keys: string[]): FinanceRow[] => {
  const base = payload?.data?.data ?? payload?.data ?? payload ?? {};
  if (Array.isArray(base)) return base;
  for (const key of keys) if (Array.isArray(base?.[key])) return base[key];
  return [];
};

const SNAPSHOT_ARRAY_FIELDS = ["departmentFinance", "annualRequests", "extraRequests", "auditTrail", "departments"];

/** One workspace read a finance dashboard should run for the unit scope the
 * viewer picked, plus the unit's display name so merged rows can be labelled. */
export type FinanceUnitRead = { workspaceId?: string; unitName?: string };

/**
 * Resolves the unit scope a finance dashboard should read.
 *
 * "current" reads the viewer's own unit, any other value reads that one unit,
 * and "all" reads every unit the founder belongs to (one request per unit,
 * merged by the caller). Everyone below founder always reads their own unit.
 */
export function financeUnitReads(
  scope: UnitScope,
  isFounder: boolean,
  units: UnitOption[],
  activeUnitId: string,
): FinanceUnitRead[] {
  const active = units.find((unit) => unit.id === activeUnitId);
  if (!isFounder || units.length <= 1) return [{ unitName: active?.workspaceName }];
  if (scope === "all") {
    return units.map((unit) => ({
      workspaceId: unit.id,
      unitName: unit.workspaceName,
    }));
  }
  const selected =
    scope === "current"
      ? active || units[0]
      : units.find((unit) => unit.id === scope) || active;
  return [{ workspaceId: selected?.id, unitName: selected?.workspaceName }];
}

/** Tags merged rows with the unit they came from, so an "All Units" view can
 * still tell two units' records apart. */
export function tagFinanceRows<T extends Record<string, any>>(
  list: T[],
  unitName?: string,
): T[] {
  return unitName ? list.map((row) => ({ ...row, unitName })) : list;
}

/** Adds per-unit API summaries. Counts and amounts are additive, so an "All
 * Units" view sums them; non-numeric fields keep the first value seen. */
export function sumFinanceSummaries(
  summaries: Array<Record<string, any> | undefined | null>,
): Record<string, any> {
  const total: Record<string, any> = {};
  for (const summary of summaries) {
    if (!summary || typeof summary !== "object") continue;
    for (const [key, value] of Object.entries(summary)) {
      if (typeof value === "number") total[key] = numeric(total[key]) + value;
      else if (!(key in total)) total[key] = value;
    }
  }
  return total;
}

/** Merges per-unit month rows into one series keyed by period, adding every
 * numeric field (and nested numeric objects, such as a cashflow breakdown) so
 * an "All Units" chart stays one bar per month instead of one row per unit. */
export function mergeFinanceMonths<T extends Record<string, any>>(list: T[]): T[] {
  const order: string[] = [];
  const merged = new Map<string, Record<string, any>>();
  const addInto = (target: Record<string, any>, source: Record<string, any>) => {
    for (const [key, value] of Object.entries(source)) {
      if (typeof value === "number") target[key] = numeric(target[key]) + value;
      else if (value && typeof value === "object" && !Array.isArray(value)) {
        const nested =
          target[key] && typeof target[key] === "object" ? { ...target[key] } : {};
        addInto(nested, value as Record<string, any>);
        target[key] = nested;
      } else if (!(key in target)) target[key] = value;
    }
  };
  list.forEach((row, index) => {
    const key = String(
      row.periodKey ||
        row.monthKey ||
        row.periodLabel ||
        row.month ||
        row.label ||
        `row-${index}`,
    );
    if (!merged.has(key)) {
      merged.set(key, {});
      order.push(key);
    }
    addInto(merged.get(key)!, row);
  });
  return order.map((key) => merged.get(key) as T);
}

/** Maps an old stat tile's `border-l-*` accent class to the shared metric
 * card's tone, so a page can keep its existing card data as-is. */
export function financeToneFromAccent(accent?: string):
  | "blue"
  | "amber"
  | "violet"
  | "emerald"
  | "rose"
  | "cyan"
  | "slate" {
  const value = String(accent || "");
  if (value.includes("emerald") || value.includes("green")) return "emerald";
  if (value.includes("amber")) return "amber";
  if (value.includes("rose") || value.includes("red")) return "rose";
  if (value.includes("violet") || value.includes("purple")) return "violet";
  if (value.includes("cyan") || value.includes("teal")) return "cyan";
  if (value.includes("slate")) return "slate";
  return "blue";
}

/** Percent a value is of a total, clamped to 0–100, for a stat card's slim
 * share bar. A zero or missing total gives an empty bar, never NaN. */
export function financeShare(value: number, total: number): number {
  if (!total || !Number.isFinite(value) || !Number.isFinite(total)) return 0;
  return Math.max(0, Math.min(100, Math.round((value / total) * 100)));
}

// Shared by every page that calls getFinanceSnapshot directly (not through
// useFinanceModuleDashboardData) and wants an "All Units" view: fetch each
// accessible unit's snapshot in parallel, then concatenate its array fields,
// tagging every row with its source unit's display name AND real workspace
// id (as `workspaceId`) — the id lets a write action on a specific row (e.g.
// approving a request) target that row's own unit instead of the viewer's
// active one. Downstream read code already sums or counts over these arrays
// without caring which workspace a row came from.
export function mergeFinanceSnapshotsAcrossUnits(
  perUnit: Array<{ unitId: string; unitName: string; snapshot: FinanceRow }>,
): FinanceRow {
  const merged: FinanceRow = {};
  for (const field of SNAPSHOT_ARRAY_FIELDS) {
    merged[field] = perUnit.flatMap(({ unitId, unitName, snapshot }) =>
      rows(snapshot[field]).map((row) => ({ ...row, unitName, workspaceId: unitId })),
    );
  }
  return merged;
}

async function fetchFinanceModuleDataForUnit(workspaceId?: string): Promise<{
  data: FinanceModuleDashboardData;
  failed: boolean;
}> {
  const unitParam = workspaceId ? { workspaceId } : {};
  const results = await Promise.allSettled([
    getFinanceSnapshot(DEFAULT_FISCAL_YEAR, workspaceId),
    getTenantBillingSnapshot({ fiscalYear: DEFAULT_FISCAL_YEAR, ...unitParam }),
    getTenantRentRecords({ fiscalYear: DEFAULT_FISCAL_YEAR, ...unitParam }),
    getVirtualOfficeRentRecords({ fiscalYear: DEFAULT_FISCAL_YEAR, ...unitParam }),
    getFinanceIncomeLedger({ fiscalYear: DEFAULT_FISCAL_YEAR, ...unitParam }),
    getFinanceRevenueEntries({ fiscalYear: DEFAULT_FISCAL_YEAR, ...unitParam }),
    getPayrollSnapshot(unitParam),
    getMeetingRoomBookings({ fiscalYear: DEFAULT_FISCAL_YEAR, ...unitParam }),
    getTenantCompanies({ fiscalYear: DEFAULT_FISCAL_YEAR, ...unitParam }),
  ]);
  const value = (index: number) =>
    results[index].status === "fulfilled"
      ? (results[index] as PromiseFulfilledResult<any>).value
      : {};
  const payrollPayload = value(6)?.data?.data ?? value(6)?.data ?? value(6) ?? {};
  const companies = normalize(value(8), "tenants", "companies");
  return {
    data: {
      snapshot: value(0) || {},
      billing: normalize(value(1), "tenantBills", "records", "billing"),
      rents: normalize(value(2), "records", "rents"),
      virtualOffice: normalize(value(3), "records", "rents"),
      income: normalize(value(4), "entries", "records"),
      revenue: normalize(value(5), "entries", "records"),
      payroll: rows(payrollPayload?.currentCycle?.employees || payrollPayload?.employees),
      bookings: normalize(value(7), "bookings", "records"),
      creditRequests: companies.flatMap((company) =>
        rows(company.creditRequests).map((request) => ({
          ...request,
          tenantCompanyName: company.companyName || company.name,
        })),
      ),
    },
    failed: results.some(isLoadFailure),
  };
}

// "All Units" fetches every accessible workspace's data in parallel and
// concatenates the flat-array fields, tagging each row with its source unit.
// The nested snapshot object's own array fields (departments, requests...)
// get the same treatment. Downstream dashboards already sum/count over these
// arrays without caring which workspace a row came from, so this produces
// correct combined totals with no server-side merge.
function mergeFinanceModuleDataAcrossUnits(
  perUnit: Array<{ unitName: string; data: FinanceModuleDashboardData }>,
): FinanceModuleDashboardData {
  const tag = (list: FinanceRow[], unitName: string) => list.map((row) => ({ ...row, unitName }));
  const snapshot: FinanceRow = {};
  for (const field of SNAPSHOT_ARRAY_FIELDS) {
    snapshot[field] = perUnit.flatMap(({ unitName, data }) => tag(rows(data.snapshot[field]), unitName));
  }
  return {
    snapshot,
    billing: perUnit.flatMap(({ unitName, data }) => tag(data.billing, unitName)),
    rents: perUnit.flatMap(({ unitName, data }) => tag(data.rents, unitName)),
    virtualOffice: perUnit.flatMap(({ unitName, data }) => tag(data.virtualOffice, unitName)),
    income: perUnit.flatMap(({ unitName, data }) => tag(data.income, unitName)),
    revenue: perUnit.flatMap(({ unitName, data }) => tag(data.revenue, unitName)),
    payroll: perUnit.flatMap(({ unitName, data }) => tag(data.payroll, unitName)),
    bookings: perUnit.flatMap(({ unitName, data }) => tag(data.bookings, unitName)),
    creditRequests: perUnit.flatMap(({ unitName, data }) => tag(data.creditRequests, unitName)),
  };
}

export function useFinanceModuleDashboardData(unitScope: UnitScope = "current") {
  const [data, setData] = useState<FinanceModuleDashboardData>(EMPTY);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);
  const { units: accessibleUnits } = useUnitScopeOptions();

  useEffect(() => {
    let cancelled = false;
    setIsLoading(true);
    setLoadError("");

    const fail = (message: string) => {
      if (cancelled) return;
      setData(EMPTY);
      setLoadError(message);
    };

    if (unitScope === "all" && accessibleUnits.length > 1) {
      Promise.all(accessibleUnits.map((unit) => fetchFinanceModuleDataForUnit(unit.id)))
        .then((results) => {
          if (cancelled) return;
          const perUnit = results.map((result, index) => ({
            unitName: accessibleUnits[index].workspaceName,
            data: result.data,
          }));
          setData(mergeFinanceModuleDataAcrossUnits(perUnit));
          if (results.some((result) => result.failed)) {
            setLoadError("Some finance records could not be refreshed. Available values are shown below.");
          }
        })
        .catch(() => fail("Some units' finance data could not be refreshed. Available values are shown below."))
        .finally(() => {
          if (!cancelled) setIsLoading(false);
        });
      return () => {
        cancelled = true;
      };
    }

    const workspaceId = unitScope !== "current" && unitScope !== "all" ? unitScope : undefined;
    fetchFinanceModuleDataForUnit(workspaceId)
      .then(({ data: nextData, failed }) => {
        if (cancelled) return;
        setData(nextData);
        if (failed) {
          setLoadError("Some finance records could not be refreshed. Available values are shown below.");
        }
      })
      .catch(() => fail("Finance data could not be refreshed. Available values are shown below."))
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [refreshKey, unitScope, accessibleUnits.length]);

  const refresh = useCallback(() => setRefreshKey((value) => value + 1), []);
  return { data, isLoading, loadError, refresh };
}

export function FinanceDashboardFrame({
  children,
  loadError,
  onRefresh,
}: {
  children: ReactNode;
  loadError: string;
  onRefresh: () => void;
}) {
  return (
    <div className="min-h-full font-pmedium text-[12px] text-slate-900">
      <PageFrame>
        {/* <div className="mb-3 flex justify-end">
          <button
            type="button"
            onClick={onRefresh}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-[9px] uppercase tracking-[0.06em] text-slate-600 transition hover:border-blue-200 hover:text-blue-700"
          >
            <RefreshCw size={13} /> Refresh
          </button>
        </div> */}
        {loadError ? (
          <div data-tour="finance-load-error" className="mb-4 flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-[11px] text-amber-800">
            <AlertTriangle size={15} /> {loadError}
          </div>
        ) : null}
        {children}
      </PageFrame>
    </div>
  );
}

export function FinanceDashboardLoading() {
  return (
    <div className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {Array.from({ length: 8 }, (_, index) => (
        <div
          key={index}
          className="h-[112px] animate-pulse rounded-xl bg-slate-100"
        />
      ))}
    </div>
  );
}

export function FinanceDashboardEmpty({ children }: { children: ReactNode }) {
  return (
    <div className="flex h-[300px] items-center justify-center px-6 text-center text-[11px] text-slate-500">
      {children}
    </div>
  );
}

export const chartBase = {
  chart: {
    toolbar: { show: false },
    zoom: { enabled: false },
    fontFamily: "Poppins-SemiBold, sans-serif",
  },
  dataLabels: { enabled: false },
  grid: { borderColor: "#E2E8F0", strokeDashArray: 4 },
  legend: { position: "top" as const, horizontalAlign: "right" as const },
  xaxis: {
    axisBorder: { show: false },
    axisTicks: { show: false },
    labels: { style: { colors: "#64748B", fontSize: "10px" } },
  },
  yaxis: { labels: { style: { colors: "#64748B", fontSize: "10px" } } },
};

export function recentRows(source: FinanceRow[], limit = 8): FinanceRow[] {
  return [...source]
    .sort(
      (left, right) =>
        new Date(financeDate(right) || 0).getTime() -
        new Date(financeDate(left) || 0).getTime(),
    )
    .slice(0, limit);
}

export function formatDashboardDate(value: unknown): string {
  const parsed = value ? new Date(String(value)) : null;
  return parsed && !Number.isNaN(parsed.getTime())
    ? parsed.toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      })
    : "Not recorded";
}
