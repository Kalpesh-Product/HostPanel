import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { useParams } from "react-router-dom";
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  TrendingDown,
  TrendingUp,
  Wallet,
  RefreshCw,
  CalendarClock,
  Download,
  Building2,
  Plus,
  Search,
  X,
} from "lucide-react";
import { toast } from "sonner";
import PageFrame from "@/components/Pages/PageFrame";
import DataTable from "@/components/page/DataTable";
import MetricCardGrid from "@/components/page/MetricCardGrid";
import ModuleHeader from "@/components/page/ModuleHeader";
import { TablePageSkeleton } from "@/components/ui/Skeleton";
import useWorkspacePreferences from "@/hooks/useWorkspacePreferences";
import { formatWorkspaceCurrency } from "@/lib/workspaceLocalization";
import {
  archiveUtilityMeter,
  createUtilityMeter,
  getFinanceCashflowProjection,
  getFinanceDepartmentProjection,
  getFinanceMultiYearSnapshot,
  getFinancePnlTrend,
  getFinanceSqftMetrics,
  getUtilityMeters,
  recordUtilityReading,
} from "@/services/financeOps";
import { exportRowsAsCsv, type ExportColumn } from "@/utils/exportTable";

/**
 * Finance insights: month-by-month operating result and a forward view of
 * committed money.
 *
 * Two honesty rules drive this page:
 *  1. The P&L view is labelled CASH-BASIS operating result. HostPanel has no
 *     accrual engine, so presenting it as "net profit" would overstate what the
 *     data supports. Statutory deposits are shown but excluded from cost.
 *  2. The forecast contains ONLY committed documents (unpaid rent, landlord
 *     payables, statutory filings, vendor bills). The 3-month run-rate is shown
 *     separately as context — blending the two produces a number nobody can
 *     reconcile.
 */

type Tab =
  | "trend"
  | "forecast"
  | "departments"
  | "snapshot"
  | "space"
  | "spaces"
  | "utilities";

const EMPTY_METER = {
  name: "",
  meterNumber: "",
  meterType: "Electricity",
  building: "",
  floor: "",
  unitLabel: "",
  ratePerUnit: "",
  fixedCharge: "",
  openingReading: "",
  readingUnit: "kWh",
};

const EMPTY_READING = { periodKey: "", currentReading: "", ratePerUnit: "", fixedCharge: "", readingDate: "", note: "" };

const errorMessage = (error: any, fallback: string) =>
  error?.response?.data?.message || error?.message || fallback;

function StatusPill({ status }: { status?: string }) {
  const value = String(status || "").trim() || "—";
  const key = value.toLowerCase();
  const tone =
    key === "approved" || key === "closed"
      ? "bg-emerald-100 text-emerald-700"
      : key === "pending" || key === "in progress"
        ? "bg-amber-100 text-amber-700"
        : key === "rejected"
          ? "bg-rose-100 text-rose-700"
          : key === "discuss"
            ? "bg-indigo-100 text-indigo-700"
            : "bg-slate-100 text-slate-600";
  return (
    <span className={`inline-flex rounded-full px-2.5 py-1 text-[9px] font-pmedium uppercase tracking-wider ${tone}`}>
      {value}
    </span>
  );
}

function Modal({
  title,
  subtitle,
  badge,
  icon,
  onClose,
  children,
  footer,
  maxWidth = "max-w-2xl",
}: {
  title: string;
  subtitle?: string;
  badge?: string;
  icon?: ReactNode;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  maxWidth?: string;
}) {
  return (
    <div className="fixed inset-0 z-[110] flex items-center justify-center p-3 sm:p-6 bg-[#0F172A]/80 backdrop-blur-sm">
      <div className={`bg-white rounded-[1.75rem] w-full ${maxWidth} shadow-2xl overflow-hidden flex flex-col max-h-[90vh]`}>
        <div className="px-6 py-5 bg-slate-50 border-b border-slate-100 flex justify-between items-start shrink-0">
          <div className="min-w-0">
            {badge ? (
              <span className="px-2 py-0.5 rounded border text-[9px] font-pmedium uppercase tracking-widest bg-blue-50 text-blue-600 border-blue-200 mb-2 inline-block">
                {badge}
              </span>
            ) : null}
            <h2 className="text-lg font-pmedium text-slate-900 flex items-center gap-2 mt-1">
              {icon}
              <span className="truncate">{title}</span>
            </h2>
            {subtitle ? (
              <p className="text-[10px] font-pmedium text-slate-400 uppercase mt-0.5">{subtitle}</p>
            ) : null}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="shrink-0 rounded-full bg-white p-2 text-slate-500 shadow-sm transition-transform hover:scale-110"
            aria-label="Close"
          >
            <X size={16} />
          </button>
        </div>
        <div className="overflow-y-auto flex-1 bg-white px-6 sm:px-8 py-5">{children}</div>
        {footer ? (
          <div className="shrink-0 border-t border-slate-100 bg-slate-50 px-6 py-4 flex items-center justify-end gap-2">
            {footer}
          </div>
        ) : null}
      </div>
    </div>
  );
}

export default function FinanceInsightsPage() {
  const preferences = useWorkspacePreferences();
  const money = (value: number) =>
    formatWorkspaceCurrency(Number(value || 0), preferences.currency, { maximumFractionDigits: 0 });
  const fieldClass =
    "w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-[12px] font-pmedium text-slate-900 outline-none transition-all focus:border-[#2563EB] focus:bg-white";

  // Reached directly as its own page (e.g. /insights/forecast) from a workspace
  // dashboard card: the tab bar is hidden and the tab is locked to the URL
  // segment, so a deep link cannot silently land on the wrong analysis.
  const { section: routeSection } = useParams<{ section?: string }>();
  const isDedicatedRoute = Boolean(
    routeSection &&
      [
        "trend",
        "forecast",
        "departments",
        "snapshot",
        "space",
        "spaces",
        "utilities",
      ].includes(routeSection),
  );
  const [tab, setTab] = useState<Tab>(
    isDedicatedRoute ? (routeSection as Tab) : "trend",
  );
  useEffect(() => {
    if (isDedicatedRoute) setTab(routeSection as Tab);
  }, [isDedicatedRoute, routeSection]);
  const [months, setMonths] = useState(6);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");

  const [trendRows, setTrendRows] = useState<any[]>([]);
  const [trendSummary, setTrendSummary] = useState<any>({});

  const [projectionRows, setProjectionRows] = useState<any[]>([]);
  const [projectionSummary, setProjectionSummary] = useState<any>({});

  const [deptRows, setDeptRows] = useState<any[]>([]);
  const [deptSummary, setDeptSummary] = useState<any>({});

  const [snapshotRows, setSnapshotRows] = useState<any[]>([]);
  const [snapshotOccupancy, setSnapshotOccupancy] = useState<any>({});
  const [snapshotSummary, setSnapshotSummary] = useState<any>({});

  const [spaceData, setSpaceData] = useState<any>({});
  const [utilityData, setUtilityData] = useState<any>({});
  const [utilityFy, setUtilityFy] = useState<number | null>(null);
  const [meterForm, setMeterForm] = useState<any>(null);
  const [readingForm, setReadingForm] = useState<any>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [reloadToken, setReloadToken] = useState(0);
  const [search, setSearch] = useState("");

  // Each tab keeps its own table, so a leftover query from one tab should not
  // silently filter the next one.
  useEffect(() => {
    setSearch("");
  }, [tab]);

  // The department view reads frozen department plans, so it is loaded on its
  // own instead of mixing a plan/spend read into the ledger-based load().
  useEffect(() => {
    if (tab !== "departments") return;
    let cancelled = false;
    (async () => {
      setIsLoading(true);
      setError("");
      try {
        const data: any = await getFinanceDepartmentProjection();
        if (cancelled) return;
        setDeptRows(Array.isArray(data?.departments) ? data.departments : []);
        setDeptSummary(data?.summary || {});
      } catch (loadError: any) {
        if (!cancelled) setError(errorMessage(loadError, "Could not load the department view."));
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [tab]);

  // 3-year fiscal snapshot — reads the income ledger and cost ledgers, so it is
  // loaded separately from the monthly trend.
  useEffect(() => {
    if (tab !== "snapshot") return;
    let cancelled = false;
    (async () => {
      setIsLoading(true);
      setError("");
      try {
        const data: any = await getFinanceMultiYearSnapshot({ years: 3 });
        if (cancelled) return;
        setSnapshotRows(Array.isArray(data?.rows) ? data.rows : []);
        setSnapshotOccupancy(data?.occupancy || {});
        setSnapshotSummary(data?.summary || {});
      } catch (loadError: any) {
        if (!cancelled) setError(errorMessage(loadError, "Could not load the 3-year snapshot."));
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [tab, reloadToken]);

  // Space metrics + utility register share one load because the utilities block
  // sits under the per-sq-ft tables.
  useEffect(() => {
    if (tab !== "space" && tab !== "spaces" && tab !== "utilities") return;
    let cancelled = false;
    (async () => {
      setIsLoading(true);
      setError("");
      try {
        const [space, utilities]: any[] = await Promise.all([
          getFinanceSqftMetrics(),
          getUtilityMeters(utilityFy ? { fyStartYear: utilityFy } : undefined),
        ]);
        if (cancelled) return;
        setSpaceData(space || {});
        setUtilityData(utilities || {});
      } catch (loadError: any) {
        if (!cancelled) setError(errorMessage(loadError, "Could not load space and utility data."));
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [tab, utilityFy, reloadToken]);

  const submitMeter = async () => {
    if (!meterForm) return;
    if (!String(meterForm.name || "").trim()) {
      toast.error("Meter name is required.");
      return;
    }
    setIsSaving(true);
    try {
      await createUtilityMeter({
        ...meterForm,
        ratePerUnit: Number(meterForm.ratePerUnit || 0),
        fixedCharge: Number(meterForm.fixedCharge || 0),
        openingReading: Number(meterForm.openingReading || 0),
      });
      toast.success("Meter added to the register.");
      setMeterForm(null);
      setReloadToken((token) => token + 1);
    } catch (saveError: any) {
      toast.error(errorMessage(saveError, "Could not add the meter."));
    } finally {
      setIsSaving(false);
    }
  };

  const submitReading = async () => {
    if (!readingForm?.meter?.id) return;
    setIsSaving(true);
    try {
      await recordUtilityReading(readingForm.meter.id, {
        periodKey: readingForm.periodKey,
        currentReading: Number(readingForm.currentReading || 0),
        ratePerUnit: readingForm.ratePerUnit === "" ? undefined : Number(readingForm.ratePerUnit),
        fixedCharge: readingForm.fixedCharge === "" ? undefined : Number(readingForm.fixedCharge),
        readingDate: readingForm.readingDate || undefined,
        note: readingForm.note,
      });
      toast.success("Reading recorded; bill computed from meter movement.");
      setReadingForm(null);
      setReloadToken((token) => token + 1);
    } catch (saveError: any) {
      toast.error(errorMessage(saveError, "Could not record this reading."));
    } finally {
      setIsSaving(false);
    }
  };

  const archiveMeter = async (meter: any) => {
    try {
      await archiveUtilityMeter(meter.id, true);
      toast.success("Meter archived; historic readings retained.");
      setReloadToken((token) => token + 1);
    } catch (saveError: any) {
      toast.error(errorMessage(saveError, "Could not archive this meter."));
    }
  };

  const load = useCallback(async () => {
    // The snapshot and space views own their fetches below; without this guard a
    // tab switch would also pull a forecast the user never asked for.
    if (
      tab === "snapshot" ||
      tab === "space" ||
      tab === "spaces" ||
      tab === "utilities"
    )
      return;
    setIsLoading(true);
    setError("");
    try {
      if (tab === "trend") {
        const data: any = await getFinancePnlTrend({ months });
        setTrendRows(Array.isArray(data?.months) ? data.months : []);
        setTrendSummary(data?.summary || {});
      } else {
        const data: any = await getFinanceCashflowProjection({ months: 3 });
        setProjectionRows(Array.isArray(data?.months) ? data.months : []);
        setProjectionSummary(data?.summary || {});
      }
    } catch (loadError: any) {
      setError(errorMessage(loadError, "Could not load finance insights."));
    } finally {
      setIsLoading(false);
    }
  }, [tab, months]);

  useEffect(() => {
    void load();
  }, [load]);

  const statCards = useMemo(() => {
    if (tab === "trend") {
      return [
        {
          key: "revenue",
          label: "Revenue",
          value: money(Number(trendSummary.revenue || 0)),
          sub: `${money(Number(trendSummary.avgMonthlyRevenue || 0))} / month avg`,
          icon: TrendingUp,
          accent: "border-l-emerald-500",
          iconClass: "bg-emerald-50 text-emerald-600",
        },
        {
          key: "cost",
          label: "Operating Cost",
          value: money(Number(trendSummary.operatingCost || 0)),
          sub: "Landlord rent + payroll + bills",
          icon: TrendingDown,
          accent: "border-l-rose-500",
          iconClass: "bg-rose-50 text-rose-600",
        },
        {
          key: "net",
          label: "Operating Result",
          value: money(Number(trendSummary.netOperating || 0)),
          sub: `${trendSummary.margin ?? 0}% margin`,
          icon: Wallet,
          accent: Number(trendSummary.netOperating || 0) >= 0 ? "border-l-emerald-500" : "border-l-rose-500",
          iconClass:
            Number(trendSummary.netOperating || 0) >= 0
              ? "bg-emerald-50 text-emerald-600"
              : "bg-rose-50 text-rose-600",
        },
        {
          key: "ytd",
          label: "This Year",
          value: money(Number(trendSummary.ytdNet || 0)),
          sub: `${money(Number(trendSummary.ytdRevenue || 0))} revenue YTD`,
          icon: CalendarClock,
          accent: "border-l-blue-500",
          iconClass: "bg-blue-50 text-blue-600",
        },
      ];
    }

    if (tab === "forecast") {
      return [
      {
        key: "in",
        label: "Committed In",
        value: money(Number(projectionSummary.totalCommittedIn || 0)),
        sub: "Unpaid tenant rent due",
        icon: ArrowDownRight,
        accent: "border-l-emerald-500",
        iconClass: "bg-emerald-50 text-emerald-600",
      },
      {
        key: "out",
        label: "Committed Out",
        value: money(Number(projectionSummary.totalCommittedOut || 0)),
        sub: "Rent, statutory and vendor bills",
        icon: ArrowUpRight,
        accent: "border-l-rose-500",
        iconClass: "bg-rose-50 text-rose-600",
      },
      {
        key: "net",
        label: "Net Committed",
        value: money(Number(projectionSummary.netCommitted || 0)),
        sub: `${projectionSummary.shortfallMonths ?? 0} months in shortfall`,
        icon: Wallet,
        accent: Number(projectionSummary.netCommitted || 0) >= 0 ? "border-l-emerald-500" : "border-l-rose-500",
        iconClass:
          Number(projectionSummary.netCommitted || 0) >= 0
            ? "bg-emerald-50 text-emerald-600"
            : "bg-rose-50 text-rose-600",
      },
      {
        key: "coverage",
        label: "Coverage",
        value: projectionSummary.coverageRatio === null || projectionSummary.coverageRatio === undefined
          ? "—"
          : `${projectionSummary.coverageRatio}x`,
        sub: "Committed in ÷ committed out",
        icon: AlertTriangle,
        accent: "border-l-amber-500",
        iconClass: "bg-amber-50 text-amber-600",
      },
      ];
    }

    if (tab === "departments") {
      const planned = deptRows.reduce(
        (sum, row) => sum + Number(row.plannedTotal || 0),
        0,
      );
      const actual = deptRows.reduce(
        (sum, row) => sum + Number(row.actualTotal || 0),
        0,
      );
      const overBudget = deptRows.filter(
        (row) =>
          Number(row.actualTotal || 0) > Number(row.plannedTotal || 0) + 0.009,
      ).length;
      return [
        {
          key: "departments",
          label: "Departments",
          value: String(deptRows.length),
          sub: "With a frozen plan on file",
          icon: Building2,
          accent: "border-l-blue-500",
          iconClass: "bg-blue-50 text-blue-600",
        },
        {
          key: "planned",
          label: "Planned Budget",
          value: money(planned),
          sub: "Frozen plan for the fiscal year",
          icon: Wallet,
          accent: "border-l-indigo-500",
          iconClass: "bg-indigo-50 text-indigo-600",
        },
        {
          key: "actual",
          label: "Actual Spend",
          value: money(actual),
          sub: planned
            ? `${Math.round((actual / planned) * 100)}% of the plan used`
            : "No plan on file",
          icon: TrendingDown,
          accent: "border-l-rose-500",
          iconClass: "bg-rose-50 text-rose-600",
        },
        {
          key: "over",
          label: "Over Budget",
          value: String(overBudget),
          sub: "Departments past their plan",
          icon: AlertTriangle,
          accent: overBudget ? "border-l-amber-500" : "border-l-emerald-500",
          iconClass: overBudget
            ? "bg-amber-50 text-amber-600"
            : "bg-emerald-50 text-emerald-600",
        },
      ];
    }

    if (tab === "snapshot") {
      return [
        {
          key: "revenue",
          label: "Revenue Across Years",
          value: money(Number(snapshotSummary.totalRevenue || 0)),
          sub: "All fiscal years on file",
          icon: TrendingUp,
          accent: "border-l-emerald-500",
          iconClass: "bg-emerald-50 text-emerald-600",
        },
        {
          key: "best",
          label: "Best Year",
          value: snapshotSummary.bestYear?.label || "—",
          sub: money(Number(snapshotSummary.bestYear?.netOperating || 0)),
          icon: Wallet,
          accent: "border-l-blue-500",
          iconClass: "bg-blue-50 text-blue-600",
        },
        {
          key: "loss",
          label: "Loss-Making Years",
          value: String(snapshotSummary.lossYears ?? 0),
          sub: "Years with a negative result",
          icon: TrendingDown,
          accent: Number(snapshotSummary.lossYears ?? 0)
            ? "border-l-rose-500"
            : "border-l-emerald-500",
          iconClass: Number(snapshotSummary.lossYears ?? 0)
            ? "bg-rose-50 text-rose-600"
            : "bg-emerald-50 text-emerald-600",
        },
        {
          key: "occupancy",
          label: "Occupancy",
          value: `${snapshotOccupancy.occupancyPct ?? 0}%`,
          sub: "Measured from the unit master today",
          icon: Building2,
          accent: "border-l-cyan-500",
          iconClass: "bg-cyan-50 text-cyan-600",
        },
      ];
    }

    if (tab === "space" || tab === "spaces") {
      return [
        {
          key: "area",
          label: "Measured Area",
          value: `${Number(spaceData?.totals?.sqft || 0).toLocaleString("en-IN")} sq ft`,
          sub: `${spaceData?.totals?.measuredCount ?? 0} of ${spaceData?.totals?.resourceCount ?? 0} spaces measured`,
          icon: Building2,
          accent: "border-l-blue-500",
          iconClass: "bg-blue-50 text-blue-600",
        },
        {
          key: "occupancy",
          label: "Occupancy",
          value: `${spaceData?.totals?.occupancyPct ?? 0}%`,
          sub: `${Number(spaceData?.totals?.occupiedSqft || 0).toLocaleString("en-IN")} sq ft let`,
          icon: Building2,
          accent: "border-l-emerald-500",
          iconClass: "bg-emerald-50 text-emerald-600",
        },
        {
          key: "revenue",
          label: "Revenue / sq ft",
          value: money(Number(spaceData?.totals?.revenuePerSqft || 0)),
          sub: "Tenant rent, last 12 months",
          icon: TrendingUp,
          accent: "border-l-indigo-500",
          iconClass: "bg-indigo-50 text-indigo-600",
        },
        {
          key: "profit",
          label: "Profit / sq ft",
          value: money(Number(spaceData?.totals?.profitPerSqft || 0)),
          sub: "Rent less operating cost",
          icon: Wallet,
          accent:
            Number(spaceData?.totals?.profitPerSqft || 0) >= 0
              ? "border-l-emerald-500"
              : "border-l-rose-500",
          iconClass:
            Number(spaceData?.totals?.profitPerSqft || 0) >= 0
              ? "bg-emerald-50 text-emerald-600"
              : "bg-rose-50 text-rose-600",
        },
      ];
    }

    if (tab === "utilities") {
      return [
        {
          key: "meters",
          label: "Meters",
          value: String(utilityData?.summary?.meterCount ?? 0),
          sub: `${utilityData?.summary?.activeCount ?? 0} active`,
          icon: Building2,
          accent: "border-l-blue-500",
          iconClass: "bg-blue-50 text-blue-600",
        },
        {
          key: "units",
          label: "Units Consumed",
          value: Number(utilityData?.summary?.unitsConsumed || 0).toLocaleString(
            "en-IN",
          ),
          sub: utilityData?.fiscalYear?.label || "",
          icon: TrendingUp,
          accent: "border-l-indigo-500",
          iconClass: "bg-indigo-50 text-indigo-600",
        },
        {
          key: "billed",
          label: "Billed",
          value: money(Number(utilityData?.summary?.billedAmount || 0)),
          sub: "Computed from readings",
          icon: Wallet,
          accent: "border-l-emerald-500",
          iconClass: "bg-emerald-50 text-emerald-600",
        },
        {
          key: "noreading",
          label: "No Readings",
          value: String(utilityData?.summary?.metersWithoutReadings ?? 0),
          sub: "Meters awaiting a first reading",
          icon: AlertTriangle,
          accent: Number(utilityData?.summary?.metersWithoutReadings ?? 0)
            ? "border-l-amber-500"
            : "border-l-emerald-500",
          iconClass: Number(utilityData?.summary?.metersWithoutReadings ?? 0)
            ? "bg-amber-50 text-amber-600"
            : "bg-emerald-50 text-emerald-600",
        },
      ];
    }

    return [];
  }, [
    tab,
    trendSummary,
    projectionSummary,
    deptRows,
    snapshotSummary,
    snapshotOccupancy,
    spaceData,
    utilityData,
  ]);

  const filteredDeptRows = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return deptRows;
    return deptRows.filter((row) =>
      `${row.department || ""} ${row.status || ""}`.toLowerCase().includes(query),
    );
  }, [deptRows, search]);

  const filteredBuildings = useMemo(() => {
    const query = search.trim().toLowerCase();
    const buildings = spaceData?.buildings || [];
    if (!query) return buildings;
    return buildings.filter((row: any) => String(row.name || "").toLowerCase().includes(query));
  }, [spaceData, search]);

  const filteredSpaces = useMemo(() => {
    const query = search.trim().toLowerCase();
    const spaces = spaceData?.spaces || [];
    if (!query) return spaces;
    return spaces.filter((row: any) =>
      [row.name, row.type, row.code, row.building, row.floor, row.wing, row.tenantLabel]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(query),
    );
  }, [spaceData, search]);

  const filteredMeters = useMemo(() => {
    const query = search.trim().toLowerCase();
    const meters = utilityData?.meters || [];
    if (!query) return meters;
    return meters.filter((meter: any) =>
      [
        meter.name,
        meter.meterNumber,
        meter.meterKey,
        meter.meterType,
        meter.building,
        meter.floor,
        meter.unitLabel,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(query),
    );
  }, [utilityData, search]);

  if (isLoading && !trendRows.length && !projectionRows.length) {
    return <TablePageSkeleton rows={6} columns={6} />;
  }

  const tableTools = (
    <div className="flex flex-wrap items-center gap-2 sm:gap-3">
      <button
        type="button"
        onClick={() => {
          const stamp = new Date().toISOString().slice(0, 10);
          if (tab === "snapshot") {
            const columns: ExportColumn[] = [
              { header: "Fiscal year", key: "label", width: 1.2 },
              { header: "Revenue", key: "revenue", width: 1 },
              { header: "Landlord rent", key: "landlordRent", width: 1 },
              { header: "Payroll", key: "payroll", width: 1 },
              { header: "Vendor bills", key: "bills", width: 1 },
              { header: "Operating result", key: "netOperating", width: 1 },
              { header: "Margin %", key: "margin", width: 0.8 },
            ];
            if (!snapshotRows.length) {
              toast.error("Nothing to export yet.");
              return;
            }
            exportRowsAsCsv(`finance-3-year-${stamp}`, columns, snapshotRows as Record<string, any>[]);
            return;
          }
          if (tab === "space") {
            const columns: ExportColumn[] = [
              { header: "Building", key: "building", width: 1.6 },
              { header: "Area (sq ft)", key: "area", width: 1 },
              { header: "Occupancy %", key: "occupancy", width: 1 },
              { header: "Revenue", key: "revenue", width: 1 },
              { header: "Allocated cost", key: "allocatedCost", width: 1 },
              { header: "Profit", key: "profit", width: 1 },
              { header: "Rev / sq ft", key: "revenuePerSqft", width: 1 },
              { header: "Profit / sq ft", key: "profitPerSqft", width: 1 },
            ];
            if (!filteredBuildings.length) {
              toast.error("Nothing to export yet.");
              return;
            }
            exportRowsAsCsv(
              `finance-space-metrics-${stamp}`,
              columns,
              filteredBuildings.map((row: any) => ({
                building: row.name,
                area: Number(row.sqft || 0),
                occupancy: `${row.occupancyPct ?? 0}%`,
                revenue: Number(row.revenue || 0),
                allocatedCost: Number(row.allocatedExpense || 0),
                profit: Number(row.profit || 0),
                revenuePerSqft: Number(row.revenuePerSqft || 0),
                profitPerSqft: Number(row.profitPerSqft || 0),
              })),
            );
            return;
          }
          if (tab === "spaces") {
            const columns: ExportColumn[] = [
              { header: "Space", key: "space", width: 1.6 },
              { header: "Type", key: "type", width: 1 },
              { header: "Code", key: "code", width: 1 },
              { header: "Building", key: "building", width: 1 },
              { header: "Floor / wing", key: "floorWing", width: 1 },
              { header: "Area (sq ft)", key: "area", width: 1 },
              { header: "Occupant", key: "occupant", width: 1.2 },
              { header: "Revenue (12m)", key: "revenue", width: 1 },
              { header: "Rev / sq ft", key: "revenuePerSqft", width: 1 },
            ];
            if (!filteredSpaces.length) {
              toast.error("Nothing to export yet.");
              return;
            }
            exportRowsAsCsv(
              `finance-space-detail-${stamp}`,
              columns,
              filteredSpaces.map((row: any) => ({
                space: row.name,
                type: row.type,
                code: row.code,
                building: row.building,
                floorWing: [row.floor, row.wing].filter(Boolean).join(" · "),
                area: row.sqft > 0 ? Number(row.sqft) : "Not measured",
                occupant: row.tenantLabel || "Vacant",
                revenue: Number(row.revenue || 0),
                revenuePerSqft: row.sqft > 0 ? Number(row.revenuePerSqft || 0) : "—",
              })),
            );
            return;
          }
          if (tab === "utilities") {
            const columns: ExportColumn[] = [
              { header: "Meter", key: "meter", width: 1.6 },
              { header: "Meter number", key: "meterNumber", width: 1.2 },
              { header: "Type", key: "type", width: 1 },
              { header: "Location", key: "location", width: 1.4 },
              { header: "Tariff", key: "tariff", width: 1 },
              { header: "Reading unit", key: "readingUnit", width: 1 },
              { header: "Units consumed", key: "units", width: 1 },
              { header: "Billed", key: "billed", width: 1 },
              { header: "Status", key: "status", width: 1 },
            ];
            if (!filteredMeters.length) {
              toast.error("Nothing to export yet.");
              return;
            }
            exportRowsAsCsv(
              `finance-utility-meters-${stamp}`,
              columns,
              filteredMeters.map((meter: any) => ({
                meter: meter.name,
                meterNumber: meter.meterNumber || meter.meterKey,
                type: meter.meterType,
                location: [meter.building, meter.floor, meter.unitLabel].filter(Boolean).join(" · "),
                tariff: Number(meter.ratePerUnit || 0),
                readingUnit: meter.readingUnit,
                units: Number(meter.totals?.unitsConsumed || 0),
                billed: Number(meter.totals?.amount || 0),
                status: meter.isActive ? "Active" : "Archived",
              })),
            );
            return;
          }
          if (tab === "trend") {
            const columns: ExportColumn[] = [
              { header: "Month", key: "periodLabel", width: 1.2 },
              { header: "Revenue", key: "revenue", width: 1 },
              { header: "Operating cost", key: "operatingCost", width: 1 },
              { header: "Net operating", key: "netOperating", width: 1 },
              { header: "Margin %", key: "margin", width: 0.8 },
            ];
            if (!trendRows.length) {
              toast.error("Nothing to export yet.");
              return;
            }
            exportRowsAsCsv(`finance-pnl-trend-${stamp}`, columns, trendRows as Record<string, any>[]);
            return;
          }
          if (tab === "forecast") {
            const columns: ExportColumn[] = [
              { header: "Month", key: "periodLabel", width: 1.2 },
              { header: "Committed in", key: "committedIn", width: 1 },
              { header: "Committed out", key: "committedOut", width: 1 },
              { header: "Net committed", key: "netCommitted", width: 1 },
              { header: "In items", key: "inItems", width: 0.8 },
              { header: "Out items", key: "outItems", width: 0.8 },
            ];
            if (!projectionRows.length) {
              toast.error("Nothing to export yet.");
              return;
            }
            exportRowsAsCsv(`finance-forecast-${stamp}`, columns, projectionRows as Record<string, any>[]);
            return;
          }
          const columns: ExportColumn[] = [
            { header: "Department", key: "department", width: 1.6 },
            { header: "Status", key: "status", width: 1 },
            { header: "Planned", key: "plannedTotal", width: 1 },
            { header: "Actual", key: "actualTotal", width: 1 },
            { header: "Variance", key: "variance", width: 1 },
            { header: "Utilisation %", key: "utilization", width: 1 },
          ];
          if (!deptRows.length) {
            toast.error("Nothing to export yet.");
            return;
          }
          exportRowsAsCsv(`finance-departments-${stamp}`, columns, deptRows as Record<string, any>[]);
        }}
        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-[10px] font-pmedium uppercase tracking-wider text-slate-600 shadow-sm transition hover:border-blue-200 hover:text-blue-700"
      >
        <Download size={14} /> Export
      </button>
      {tab === "utilities" ? (
        <button
          type="button"
          onClick={() => setMeterForm({ ...EMPTY_METER })}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#2563EB] px-4 py-2.5 text-xs font-pmedium text-white shadow-sm transition-all hover:bg-primary/95"
        >
          <Plus size={14} /> Meter
        </button>
      ) : null}
    </div>
  );

  return (
    <div className="p-2 lg:p-2.5 min-h-full text-[#0F172A] font-sans text-[12px]">
      <PageFrame>
        <div className="flex flex-col gap-4">
          {/* ── Header ── */}
          <ModuleHeader
            icon={CalendarClock}
            title="Finance Insights"
            subtitle="Core Module | Operating result and committed money ahead."
            actions={tableTools}
          />

          {error ? (
            <div className="flex items-center justify-between gap-4 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-pmedium text-rose-700">
              <span>{error}</span>
              <button
                type="button"
                onClick={() => void load()}
                className="rounded-lg border border-rose-200 bg-white px-3 py-1.5 text-[10px] font-pmedium uppercase tracking-wider text-rose-700"
              >
                Retry
              </button>
            </div>
          ) : null}

          {/* ── Tabs (hidden when a dashboard card routes straight into a section) ── */}
          <div
            className={
              isDedicatedRoute
                ? "hidden"
                : "overflow-x-auto overscroll-x-contain rounded-2xl border border-slate-100 bg-white p-1 shadow-sm [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            }
          >
            <div className="flex w-full min-w-max flex-nowrap gap-1.5" role="tablist" aria-label="Finance insight sections">
              {[
                { key: "trend" as Tab, label: "P&L Trend", icon: TrendingUp },
                { key: "forecast" as Tab, label: "Forecast", icon: CalendarClock },
                { key: "departments" as Tab, label: "Departments", icon: Wallet },
                { key: "snapshot" as Tab, label: "3-Year Snapshot", icon: CalendarClock },
                { key: "space" as Tab, label: "Space Metrics", icon: Building2 },
                { key: "spaces" as Tab, label: "Space Detail", icon: Building2 },
                { key: "utilities" as Tab, label: "Utility Meters", icon: Wallet },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.key}
                    type="button"
                    role="tab"
                    aria-selected={tab === item.key}
                    onClick={() => setTab(item.key)}
                    className={`flex min-w-[8.5rem] flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-4 py-2 text-[10px] font-pmedium uppercase tracking-widest transition-all sm:min-w-[10rem] ${
                      tab === item.key
                        ? "bg-[#2563EB] text-white shadow-sm"
                        : "text-slate-500 hover:bg-slate-50 hover:text-slate-900"
                    }`}
                  >
                    <Icon size={14} className="shrink-0" />
                    {item.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* ── Stats ── */}
          <MetricCardGrid
            columns={4}
            cards={statCards.map((card) => ({
              label: card.label,
              value: card.value,
              note: card.sub,
              icon: card.icon,
              tone: card.accent.includes('emerald')
                ? ('emerald' as const)
                : card.accent.includes('rose')
                  ? ('rose' as const)
                  : card.accent.includes('amber')
                    ? ('amber' as const)
                    : ('blue' as const),
            }))}
          />



          {/* ── Trend table ── */}
          {tab === "trend" ? (
            <DataTable
              rows={trendRows}
              rowKey={(row) => String(row.periodKey)}
              pageSize={12}
              emptyText="No movement in this window yet."
              toolbarActions={tableTools}
              filters={
                <select
                  value={months}
                  onChange={(event) => setMonths(Number(event.target.value))}
                  className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-[11px] font-pmedium text-slate-700 shadow-sm outline-none"
                >
                  <option value={3}>Last 3 months</option>
                  <option value={6}>Last 6 months</option>
                  <option value={12}>Last 12 months</option>
                </select>
              }
              columns={[
                {
                  key: "month",
                  header: "Month",
                  className: "font-pmedium text-slate-900",
                  render: (row) => row.periodLabel,
                },
                {
                  key: "revenue",
                  header: "Revenue",
                  className: "text-right text-emerald-700",
                  render: (row) => money(row.revenue),
                },
                {
                  key: "landlordRent",
                  header: "Landlord rent",
                  className: "text-right",
                  render: (row) => money(row.landlordRent),
                },
                { key: "payroll", header: "Payroll", className: "text-right", render: (row) => money(row.payroll) },
                { key: "bills", header: "Vendor bills", className: "text-right", render: (row) => money(row.bills) },
                {
                  key: "operatingCost",
                  header: "Operating cost",
                  className: "text-right",
                  render: (row) => money(row.operatingCost),
                },
                {
                  key: "result",
                  header: "Result",
                  className: "text-right font-pmedium",
                  render: (row) => (
                    <span className={row.netOperating >= 0 ? "text-emerald-700" : "text-rose-600"}>
                      {money(row.netOperating)}
                    </span>
                  ),
                },
                { key: "margin", header: "Margin", className: "text-right", render: (row) => `${row.margin}%` },
              ]}
            />
          ) : null}

          {/* ── Forecast table ── */}
          {tab === "forecast" ? (
            <>
              <div className="flex items-center justify-between px-1">
                <p className="text-[10px] font-pmedium uppercase tracking-widest text-slate-500">Committed by due month</p>
                <p className="text-[10px] text-slate-400">Unpaid rent, payables, filings and bills — nothing projected</p>
              </div>
              <DataTable
                rows={projectionRows}
                rowKey={(row) => String(row.periodKey)}
                pageSize={12}
                emptyText="Nothing committed in the next three months — no unpaid rent, payables, filings or bills."
                columns={[
                  {
                    key: "month",
                    header: "Month",
                    className: "font-pmedium text-slate-900",
                    render: (row) => row.periodLabel,
                  },
                  {
                    key: "committedIn",
                    header: "Committed in",
                    className: "text-right text-emerald-700",
                    render: (row) => money(row.committedIn),
                  },
                  {
                    key: "committedOut",
                    header: "Committed out",
                    className: "text-right text-rose-600",
                    render: (row) => money(row.committedOut),
                  },
                  {
                    key: "net",
                    header: "Net",
                    className: "text-right font-pmedium",
                    render: (row) => (
                      <span className={row.netCommitted >= 0 ? "text-emerald-700" : "text-rose-600"}>
                        {money(row.netCommitted)}
                      </span>
                    ),
                  },
                  { key: "inItems", header: "In items", className: "text-right", render: (row) => row.inItems },
                  { key: "outItems", header: "Out items", className: "text-right", render: (row) => row.outItems },
                ]}
              />
            </>
          ) : null}

          {/* ── Department plan vs spend ── */}
          {tab === "departments" ? (
            <>
              <div className="flex items-center justify-between px-1">
                <p className="text-[10px] font-pmedium uppercase tracking-widest text-slate-500">Plan vs actual</p>
                <p className="text-[10px] text-slate-400">
                  Frozen plan{deptSummary?.fiscalYear ? ` for FY ${deptSummary.fiscalYear}` : " for the latest fiscal year on file"} · red rows are over budget
                </p>
              </div>
              <DataTable
                rows={filteredDeptRows}
                rowKey={(row) => String(row.planId || row.department)}
                pageSize={15}
                emptyText={search.trim()
                  ? "No departments match your search."
                  : "No department plans on file yet. Once a department budget is created, its planned vs actual spend appears here."}
                searchValue={search}
                onSearchChange={setSearch}
                searchPlaceholder="Search department or status"
                columns={[
                  {
                    key: "department",
                    header: "Department",
                    className: "font-pmedium text-slate-900",
                    render: (row) => row.department,
                  },
                  { key: "status", header: "Plan status", render: (row) => <StatusPill status={row.status} /> },
                  {
                    key: "planned",
                    header: "Planned",
                    className: "text-right",
                    render: (row) => money(Number(row.plannedTotal || 0)),
                  },
                  {
                    key: "actual",
                    header: "Actual",
                    className: "text-right",
                    render: (row) => money(Number(row.actualTotal || 0)),
                  },
                  {
                    key: "variance",
                    header: "Variance",
                    className: "text-right font-pmedium",
                    render: (row) => (
                      <span className={Number(row.variance || 0) >= 0 ? "text-emerald-700" : "text-rose-600"}>
                        {money(Number(row.variance || 0))}
                      </span>
                    ),
                  },
                  {
                    key: "utilisation",
                    header: "Utilisation",
                    className: "text-right",
                    render: (row) => `${Number(row.utilization || 0)}%`,
                  },
                ]}
              />
            </>
          ) : null}

          {/* ── 3-year fiscal snapshot ── */}
          {tab === "snapshot" ? (
            <>
              <div className="flex items-center justify-between px-1">
                <p className="text-[10px] font-pmedium uppercase tracking-widest text-slate-500">Fiscal years</p>
                <p className="text-[10px] text-slate-400">
                  April–March from the same ledgers · no projected year, no property valuation · occupancy as of today
                </p>
              </div>
              <DataTable
                rows={snapshotRows}
                rowKey={(row) => String(row.fiscalYear)}
                pageSize={12}
                emptyText="No ledger activity in the last three fiscal years."
                columns={[
                  {
                    key: "fiscalYear",
                    header: "Fiscal year",
                    render: (row) => (
                      <div>
                        <p className="font-pmedium text-slate-900">{row.label}</p>
                        <span className="mt-1 inline-flex">
                          <StatusPill status={row.isCurrent ? "In progress" : "Closed"} />
                        </span>
                      </div>
                    ),
                  },
                  {
                    key: "revenue",
                    header: "Revenue",
                    className: "text-right text-emerald-700",
                    render: (row) => money(Number(row.revenue || 0)),
                  },
                  {
                    key: "landlordRent",
                    header: "Landlord rent",
                    className: "text-right",
                    render: (row) => money(Number(row.landlordRent || 0)),
                  },
                  {
                    key: "payroll",
                    header: "Payroll",
                    className: "text-right",
                    render: (row) => money(Number(row.payroll || 0)),
                  },
                  {
                    key: "bills",
                    header: "Vendor bills",
                    className: "text-right",
                    render: (row) => money(Number(row.bills || 0)),
                  },
                  {
                    key: "result",
                    header: "Result",
                    className: "text-right font-pmedium",
                    render: (row) => (
                      <span className={Number(row.netOperating || 0) >= 0 ? "text-emerald-700" : "text-rose-600"}>
                        {money(Number(row.netOperating || 0))}
                      </span>
                    ),
                  },
                  { key: "margin", header: "Margin", className: "text-right", render: (row) => `${row.margin}%` },
                  {
                    key: "yoy",
                    header: "Revenue YoY",
                    className: "text-right",
                    render: (row) =>
                      row.revenueGrowthPct === null || row.revenueGrowthPct === undefined
                        ? "—"
                        : `${row.revenueGrowthPct}%`,
                  },
                ]}
              />
            </>
          ) : null}

          {/* ── Space metrics + utility sub-meter billing ── */}
          {tab === "space" ? (
            <>
              <div className="flex items-center justify-between px-1">
                <p className="text-[10px] font-pmedium uppercase tracking-widest text-slate-500">Per building</p>
                <p className="text-[10px] text-slate-400">Cost is a sq-ft allocation of real operating cost</p>
              </div>
              <DataTable
                rows={filteredBuildings}
                rowKey={(row: any) => String(row.name)}
                pageSize={15}
                emptyText={search.trim()
                  ? "No buildings match your search."
                  : "No spaces with a recorded area yet. Add area (sq ft) on the unit master to unlock per-sq-ft reporting."}
                searchValue={search}
                onSearchChange={setSearch}
                searchPlaceholder="Search building"
                columns={[
                  {
                    key: "building",
                    header: "Building",
                    render: (row: any) => (
                      <div>
                        <p className="font-pmedium text-slate-900">{row.name}</p>
                        <p className="text-[9px] uppercase tracking-wider text-slate-400">
                          {row.tenantCount} tenant(s) · {row.measuredCount}/{row.resourceCount} measured
                        </p>
                      </div>
                    ),
                  },
                  {
                    key: "area",
                    header: "Area (sq ft)",
                    className: "text-right",
                    render: (row: any) => Number(row.sqft || 0).toLocaleString("en-IN"),
                  },
                  {
                    key: "occupancy",
                    header: "Occupancy",
                    className: "text-right",
                    render: (row: any) => `${row.occupancyPct}%`,
                  },
                  {
                    key: "revenue",
                    header: "Revenue",
                    className: "text-right text-emerald-700",
                    render: (row: any) => money(Number(row.revenue || 0)),
                  },
                  {
                    key: "cost",
                    header: "Allocated cost",
                    className: "text-right",
                    render: (row: any) => money(Number(row.allocatedExpense || 0)),
                  },
                  {
                    key: "profit",
                    header: "Profit",
                    className: "text-right font-pmedium",
                    render: (row: any) => (
                      <span className={Number(row.profit || 0) >= 0 ? "text-emerald-700" : "text-rose-600"}>
                        {money(Number(row.profit || 0))}
                      </span>
                    ),
                  },
                  {
                    key: "revSqft",
                    header: "Rev / sq ft",
                    className: "text-right",
                    render: (row: any) => money(Number(row.revenuePerSqft || 0)),
                  },
                  {
                    key: "profitSqft",
                    header: "Profit / sq ft",
                    className: "text-right",
                    render: (row: any) => money(Number(row.profitPerSqft || 0)),
                  },
                ]}
              />
            </>
          ) : null}

          {tab === "spaces" ? (
            <>
              {(spaceData?.unmeasured || []).length ? (
                <div className="rounded-2xl border border-amber-200 bg-amber-50 px-5 py-4">
                  <p className="text-[10px] font-pmedium uppercase tracking-widest text-amber-700">
                    {spaceData.unmeasured.length} space(s) without an area
                  </p>
                  <p className="mt-1 text-[11px] text-amber-800">
                    Per-sq-ft figures below exclude these because the area is unknown — it is never guessed from seat
                    count. Record area on each unit to include it:{" "}
                    {spaceData.unmeasured.map((row: any) => row.name).join(", ")}
                  </p>
                </div>
              ) : null}

              <div className="flex items-center justify-between px-1">
                <p className="text-[10px] font-pmedium uppercase tracking-widest text-slate-500">Spaces</p>
                <p className="text-[10px] text-slate-400">Revenue split across a tenant's spaces by area</p>
              </div>
              <DataTable
                rows={filteredSpaces.slice(0, 100)}
                rowKey={(row: any) => String(row.id || row.name)}
                pageSize={15}
                emptyText={search.trim() ? "No spaces match your search." : "No spaces on the unit master yet."}
                searchValue={search}
                onSearchChange={setSearch}
                searchPlaceholder="Search space, building, occupant"
                columns={[
                  {
                    key: "space",
                    header: "Space",
                    render: (row: any) => (
                      <div>
                        <p className="font-pmedium text-slate-900">{row.name}</p>
                        <p className="text-[9px] uppercase tracking-wider text-slate-400">
                          {row.type} {row.code ? `· ${row.code}` : ""}
                        </p>
                      </div>
                    ),
                  },
                  { key: "building", header: "Building", render: (row: any) => row.building },
                  {
                    key: "floor",
                    header: "Floor / wing",
                    render: (row: any) => [row.floor, row.wing].filter(Boolean).join(" · ") || "—",
                  },
                  {
                    key: "area",
                    header: "Area (sq ft)",
                    className: "text-right",
                    render: (row: any) => (row.sqft > 0 ? Number(row.sqft).toLocaleString("en-IN") : "Not measured"),
                  },
                  { key: "occupant", header: "Occupant", render: (row: any) => row.tenantLabel || "Vacant" },
                  {
                    key: "revenue",
                    header: "Revenue (12m)",
                    className: "text-right",
                    render: (row: any) => money(Number(row.revenue || 0)),
                  },
                  {
                    key: "revSqft",
                    header: "Rev / sq ft",
                    className: "text-right",
                    render: (row: any) => (row.sqft > 0 ? money(Number(row.revenuePerSqft || 0)) : "—"),
                  },
                ]}
              />

            </>
          ) : null}

          {tab === "utilities" ? (
            <>
              {/* ── Utility sub-meter billing ── */}
              <DataTable
                rows={filteredMeters}
                rowKey={(meter: any) => String(meter.id)}
                pageSize={15}
                emptyText={search.trim()
                  ? "No meters match your search."
                  : "No meters yet. Add a meter, then record its monthly reading to generate a bill."}
                searchValue={search}
                onSearchChange={setSearch}
                searchPlaceholder="Search meter, number or location"
                filters={
                  <select
                    value={utilityFy ?? utilityData?.fiscalYear?.startYear ?? ""}
                    onChange={(event) => setUtilityFy(Number(event.target.value))}
                    className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-[11px] font-pmedium text-slate-700 shadow-sm outline-none"
                  >
                    {(utilityData?.fiscalYear?.startYears || []).map((option: any) => (
                      <option key={option.startYear} value={option.startYear}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                }
                columns={[
                  {
                    key: "meter",
                    header: "Meter",
                    render: (meter: any) => (
                      <div>
                        <p className="font-pmedium text-slate-900">{meter.name}</p>
                        <p className="text-[9px] uppercase tracking-wider text-slate-400">
                          {meter.meterNumber || meter.meterKey}
                          {meter.isActive ? "" : " · archived"}
                        </p>
                      </div>
                    ),
                  },
                  { key: "type", header: "Type", render: (meter: any) => meter.meterType },
                  {
                    key: "location",
                    header: "Location",
                    render: (meter: any) =>
                      [meter.building, meter.floor, meter.unitLabel].filter(Boolean).join(" · ") || "—",
                  },
                  {
                    key: "tariff",
                    header: "Tariff",
                    className: "text-right",
                    render: (meter: any) => `${money(Number(meter.ratePerUnit || 0))} / ${meter.readingUnit}`,
                  },
                  {
                    key: "lastReading",
                    header: "Last reading",
                    className: "text-right",
                    render: (meter: any) =>
                      meter.lastReading
                        ? `${Number(meter.lastReading.currentReading).toLocaleString("en-IN")} (${meter.lastReading.periodLabel})`
                        : "—",
                  },
                  {
                    key: "units",
                    header: `Units (${utilityData?.fiscalYear?.label || "FY"})`,
                    className: "text-right",
                    render: (meter: any) => Number(meter.totals?.unitsConsumed || 0).toLocaleString("en-IN"),
                  },
                  {
                    key: "billed",
                    header: "Billed",
                    className: "text-right font-pmedium text-slate-900",
                    render: (meter: any) => money(Number(meter.totals?.amount || 0)),
                  },
                ]}
                actions={(meter: any) => (
                  <>
                    <button
                      type="button"
                      onClick={() =>
                        setReadingForm({
                          meter,
                          ...EMPTY_READING,
                          ratePerUnit: meter.ratePerUnit,
                          fixedCharge: meter.fixedCharge,
                        })
                      }
                      className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[9px] font-pmedium uppercase tracking-wider text-slate-600 hover:border-blue-200 hover:text-blue-700"
                    >
                      Reading
                    </button>
                    {meter.isActive ? (
                      <button
                        type="button"
                        onClick={() => void archiveMeter(meter)}
                        className="rounded-lg border border-rose-200 bg-white px-2.5 py-1.5 text-[9px] font-pmedium uppercase tracking-wider text-rose-600 hover:bg-rose-50"
                      >
                        Archive
                      </button>
                    ) : null}
                  </>
                )}
              />


              {meterForm ? (
                <Modal
                  title="Add utility meter"
                  subtitle="Tariff here is only the default for future readings"
                  badge="Utility"
                  icon={<Building2 size={16} className="text-[#2563EB]" />}
                  maxWidth="max-w-2xl"
                  onClose={() => setMeterForm(null)}
                  footer={
                    <>
                      <button
                        type="button"
                        onClick={() => setMeterForm(null)}
                        className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-[10px] font-pmedium uppercase tracking-wider text-slate-600"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        disabled={isSaving}
                        onClick={() => void submitMeter()}
                        className="rounded-xl bg-[#2563EB] px-4 py-2.5 text-[10px] font-pmedium uppercase tracking-wider text-white disabled:opacity-60"
                      >
                        {isSaving ? "Saving…" : "Add meter"}
                      </button>
                    </>
                  }
                >
                  <div className="grid gap-4 sm:grid-cols-2">
                    <label className="space-y-1 text-[10px] font-pmedium uppercase tracking-widest text-slate-400">
                      Name
                      <input
                        value={meterForm.name}
                        onChange={(event) => setMeterForm({ ...meterForm, name: event.target.value })}
                        className={fieldClass}
                        placeholder="Tower A main meter"
                      />
                    </label>
                    <label className="space-y-1 text-[10px] font-pmedium uppercase tracking-widest text-slate-400">
                      Meter number
                      <input
                        value={meterForm.meterNumber}
                        onChange={(event) => setMeterForm({ ...meterForm, meterNumber: event.target.value })}
                        className={fieldClass}
                      />
                    </label>
                    <label className="space-y-1 text-[10px] font-pmedium uppercase tracking-widest text-slate-400">
                      Type
                      <select
                        value={meterForm.meterType}
                        onChange={(event) =>
                          setMeterForm({
                            ...meterForm,
                            meterType: event.target.value,
                            readingUnit: event.target.value === "Water" ? "kL" : "kWh",
                          })
                        }
                        className={fieldClass}
                      >
                        {["Electricity", "Water", "Gas", "Other"].map((type) => (
                          <option key={type} value={type}>
                            {type}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="space-y-1 text-[10px] font-pmedium uppercase tracking-widest text-slate-400">
                      Building
                      <input
                        value={meterForm.building}
                        onChange={(event) => setMeterForm({ ...meterForm, building: event.target.value })}
                        className={fieldClass}
                      />
                    </label>
                    <label className="space-y-1 text-[10px] font-pmedium uppercase tracking-widest text-slate-400">
                      Floor / wing
                      <input
                        value={meterForm.floor}
                        onChange={(event) => setMeterForm({ ...meterForm, floor: event.target.value })}
                        className={fieldClass}
                      />
                    </label>
                    <label className="space-y-1 text-[10px] font-pmedium uppercase tracking-widest text-slate-400">
                      Unit label
                      <input
                        value={meterForm.unitLabel}
                        onChange={(event) => setMeterForm({ ...meterForm, unitLabel: event.target.value })}
                        className={fieldClass}
                      />
                    </label>
                    <label className="space-y-1 text-[10px] font-pmedium uppercase tracking-widest text-slate-400">
                      Tariff per unit
                      <input
                        type="number"
                        value={meterForm.ratePerUnit}
                        onChange={(event) => setMeterForm({ ...meterForm, ratePerUnit: event.target.value })}
                        className={fieldClass}
                      />
                    </label>
                    <label className="space-y-1 text-[10px] font-pmedium uppercase tracking-widest text-slate-400">
                      Fixed charge
                      <input
                        type="number"
                        value={meterForm.fixedCharge}
                        onChange={(event) => setMeterForm({ ...meterForm, fixedCharge: event.target.value })}
                        className={fieldClass}
                      />
                    </label>
                    <label className="space-y-1 text-[10px] font-pmedium uppercase tracking-widest text-slate-400">
                      Opening reading
                      <input
                        type="number"
                        value={meterForm.openingReading}
                        onChange={(event) => setMeterForm({ ...meterForm, openingReading: event.target.value })}
                        className={fieldClass}
                      />
                    </label>
                    <label className="space-y-1 text-[10px] font-pmedium uppercase tracking-widest text-slate-400">
                      Unit of measure
                      <input
                        value={meterForm.readingUnit}
                        onChange={(event) => setMeterForm({ ...meterForm, readingUnit: event.target.value })}
                        className={fieldClass}
                      />
                    </label>
                  </div>
                </Modal>
              ) : null}

              {readingForm ? (
                <Modal
                  title={`Record reading — ${readingForm.meter.name}`}
                  subtitle="Bill computed from meter movement"
                  badge="Utility"
                  icon={<CalendarClock size={16} className="text-[#2563EB]" />}
                  maxWidth="max-w-xl"
                  onClose={() => setReadingForm(null)}
                  footer={
                    <>
                      <button
                        type="button"
                        onClick={() => setReadingForm(null)}
                        className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-[10px] font-pmedium uppercase tracking-wider text-slate-600"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        disabled={isSaving}
                        onClick={() => void submitReading()}
                        className="rounded-xl bg-[#2563EB] px-4 py-2.5 text-[10px] font-pmedium uppercase tracking-wider text-white disabled:opacity-60"
                      >
                        {isSaving ? "Saving…" : "Record reading"}
                      </button>
                    </>
                  }
                >
                  <p className="mb-4 rounded-xl border border-slate-100 bg-slate-50 px-3 py-2 text-[10px] text-slate-500">
                    Bill = (current − previous) × tariff + fixed charge. Readings never move backwards.
                  </p>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <label className="space-y-1 text-[10px] font-pmedium uppercase tracking-widest text-slate-400">
                      Billing period
                      <input
                        type="month"
                        value={readingForm.periodKey}
                        onChange={(event) => setReadingForm({ ...readingForm, periodKey: event.target.value })}
                        className={fieldClass}
                      />
                    </label>
                    <label className="space-y-1 text-[10px] font-pmedium uppercase tracking-widest text-slate-400">
                      Current reading
                      <input
                        type="number"
                        value={readingForm.currentReading}
                        onChange={(event) => setReadingForm({ ...readingForm, currentReading: event.target.value })}
                        className={fieldClass}
                      />
                    </label>
                    <label className="space-y-1 text-[10px] font-pmedium uppercase tracking-widest text-slate-400">
                      Tariff per unit
                      <input
                        type="number"
                        value={readingForm.ratePerUnit}
                        onChange={(event) => setReadingForm({ ...readingForm, ratePerUnit: event.target.value })}
                        className={fieldClass}
                      />
                    </label>
                    <label className="space-y-1 text-[10px] font-pmedium uppercase tracking-widest text-slate-400">
                      Fixed charge
                      <input
                        type="number"
                        value={readingForm.fixedCharge}
                        onChange={(event) => setReadingForm({ ...readingForm, fixedCharge: event.target.value })}
                        className={fieldClass}
                      />
                    </label>
                    <label className="space-y-1 text-[10px] font-pmedium uppercase tracking-widest text-slate-400">
                      Reading date
                      <input
                        type="date"
                        value={readingForm.readingDate}
                        onChange={(event) => setReadingForm({ ...readingForm, readingDate: event.target.value })}
                        className={fieldClass}
                      />
                    </label>
                    <label className="space-y-1 text-[10px] font-pmedium uppercase tracking-widest text-slate-400">
                      Note
                      <input
                        value={readingForm.note}
                        onChange={(event) => setReadingForm({ ...readingForm, note: event.target.value })}
                        className={fieldClass}
                      />
                    </label>
                  </div>
                </Modal>
              ) : null}
            </>
          ) : null}
        </div>
      </PageFrame>
    </div>
  );
}
