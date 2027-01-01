import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Building2,
  CalendarClock,
  CheckCircle2,
  CreditCard,
  FileSignature,
  Users,
  Wallet,
} from "lucide-react";
import MetricCardGrid from "@/components/page/MetricCardGrid";
import ModuleGridSection from "@/components/page/ModuleGridSection";
import DonutChart from "@/components/graphs/DonutChart";
import GroupedBarGraph from "@/components/graphs/GroupedBarGraph";
import useWorkspacePreferences from "@/hooks/useWorkspacePreferences";
import { formatWorkspaceCurrency } from "@/lib/workspaceLocalization";
import landlordBannerImage from "@/assets/co-living-banner.jpg";
import { getStoredUser } from "@/lib/auth-session";
import UnitScopeSelector, {
  useUnitScopeOptions,
  type UnitScope,
} from "@/components/UnitScopeSelector";
import {
  DashboardBanner,
  DashboardSection,
} from "../Administration/AdministrationModuleDashboardShared";
import {
  FinanceDashboardEmpty,
  FinanceDashboardFrame,
  FinanceDashboardLoading,
  financeDate,
  financeShare,
  financeUnitReads,
  formatDashboardDate,
  numeric,
  rows,
  sumFinanceSummaries,
  tagFinanceRows,
  type FinanceRow,
  type FinanceUnitRead,
} from "./FinanceModuleDashboardShared";
import { isFounderFinanceRole } from "./FinanceManagementWorkspaceDashboard";
import { getFinanceLandlords, getLandlordRentRecords } from "@/services/finance";

type LandlordDashboardData = {
  payables: FinanceRow[];
  paySummary: FinanceRow;
  landlords: FinanceRow[];
  landlordSummary: FinanceRow;
};

const EMPTY: LandlordDashboardData = {
  payables: [],
  paySummary: {},
  landlords: [],
  landlordSummary: {},
};

const currentPeriodKey = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
};

const periodLabel = (periodKey: string) => {
  const [year, month] = String(periodKey || "").split("-").map(Number);
  if (!year || !month) return periodKey || "—";
  return new Date(year, month - 1, 1).toLocaleDateString("en-IN", {
    month: "short",
    year: "numeric",
  });
};

async function fetchLandlordDashboard(read: FinanceUnitRead): Promise<{
  unitName?: string;
  data: LandlordDashboardData;
  failed: boolean;
}> {
  const scoped = read.workspaceId ? { workspaceId: read.workspaceId } : {};
  const results = await Promise.allSettled([
    getLandlordRentRecords(scoped),
    getFinanceLandlords({ status: "All", ...scoped }),
  ]);
  const payload = (index: number): FinanceRow =>
    results[index].status === "fulfilled"
      ? ((results[index] as PromiseFulfilledResult<any>).value || {})
      : {};
  const payablesPayload = payload(0);
  const landlordsPayload = payload(1);
  return {
    unitName: read.unitName,
    failed: results.some((result) => result.status === "rejected"),
    data: {
      payables: rows(payablesPayload.records),
      paySummary: payablesPayload.summary || {},
      landlords: rows(landlordsPayload.landlords),
      landlordSummary: landlordsPayload.summary || {},
    },
  };
}

function mergeLandlordDashboards(
  perUnit: Array<{ unitName?: string; data: LandlordDashboardData }>,
): LandlordDashboardData {
  return {
    payables: perUnit.flatMap((unit) =>
      tagFinanceRows(unit.data.payables, unit.unitName),
    ),
    landlords: perUnit.flatMap((unit) =>
      tagFinanceRows(unit.data.landlords, unit.unitName),
    ),
    paySummary: sumFinanceSummaries(perUnit.map((unit) => unit.data.paySummary)),
    landlordSummary: sumFinanceSummaries(
      perUnit.map((unit) => unit.data.landlordSummary),
    ),
  };
}

/**
 * Landlord Payables workspace dashboard.
 *
 * Reads only the two registers this module owns (landlord master + rent
 * payables) instead of the shared nine-endpoint finance hook, so opening this
 * dashboard cannot slow down or break the core finance dashboards.
 */
export default function LandlordPayablesWorkspaceDashboard() {
  const [data, setData] = useState<LandlordDashboardData>(EMPTY);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);
  const [unitScope, setUnitScope] = useState<UnitScope>("current");
  const { units: accessibleUnits, activeUnitId } = useUnitScopeOptions();
  const isFounder = isFounderFinanceRole(
    (getStoredUser() as any)?.workspaceMembership?.role ||
      (getStoredUser() as any)?.role,
  );
  const preferences = useWorkspacePreferences();
  const money = (value: number) =>
    formatWorkspaceCurrency(value, preferences.currency, {
      maximumFractionDigits: 0,
    });

  useEffect(() => {
    let cancelled = false;
    setIsLoading(true);
    setLoadError("");
    const reads = financeUnitReads(
      unitScope,
      isFounder,
      accessibleUnits,
      activeUnitId,
    );
    Promise.all(reads.map((read) => fetchLandlordDashboard(read)))
      .then((perUnit) => {
        if (cancelled) return;
        setData(mergeLandlordDashboards(perUnit));
        if (perUnit.some((unit) => unit.failed)) {
          setLoadError(
            "Some landlord records could not be refreshed. Available values are shown below.",
          );
        }
        setIsLoading(false);
      })
      .catch(() => {
        if (cancelled) return;
        setData(EMPTY);
        setLoadError(
          "Landlord records could not be refreshed. Available values are shown below.",
        );
        setIsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [refreshKey, unitScope, isFounder, accessibleUnits.length, activeUnitId]);

  const refresh = useCallback(() => setRefreshKey((value) => value + 1), []);

  const activeLandlords = useMemo(
    () => data.landlords.filter((landlord) => landlord.status === "Active"),
    [data.landlords],
  );

  const monthlyCommitment = numeric(
    data.landlordSummary.monthlyCommitment ??
      activeLandlords.reduce(
        (sum, landlord) => sum + numeric(landlord.monthlyRent),
        0,
      ),
  );

  const depositsHeld = activeLandlords.reduce(
    (sum, landlord) => sum + numeric(landlord.securityDepositHeld),
    0,
  );

  const expiringAgreements = useMemo(
    () =>
      activeLandlords.filter((landlord) => {
        const days =
          typeof landlord.daysToExpiry === "number"
            ? landlord.daysToExpiry
            : Math.round(
                (new Date(String(landlord.agreementEndDate || "")).getTime() -
                  Date.now()) /
                  86400000,
              );
        return Number.isFinite(days) && days >= 0 && days <= 60;
      }),
    [activeLandlords],
  );

  const period = currentPeriodKey();
  const paidThisMonth = data.payables
    .filter((record) => record.periodKey === period)
    .reduce((sum, record) => sum + numeric(record.paidAmount), 0);

  const openPayables = data.payables.filter(
    (record) => record.status !== "Paid",
  );
  const pendingAmount = openPayables.reduce(
    (sum, record) => sum + numeric(record.balance),
    0,
  );
  const overdueCount = data.payables.filter(
    (record) => record.isOverdue === true,
  ).length;

  const byLandlord = useMemo(() => {
    const map = new Map<
      string,
      { name: string; committed: number; paid: number }
    >();
    data.payables.forEach((record) => {
      const key = String(record.landlordId || record.landlordName || "landlord");
      const entry = map.get(key) || {
        name: String(record.landlordName || "Landlord"),
        committed: 0,
        paid: 0,
      };
      entry.committed += numeric(record.totalAmount);
      entry.paid += numeric(record.paidAmount);
      map.set(key, entry);
    });
    return [...map.values()]
      .sort((left, right) => right.committed - left.committed)
      .slice(0, 8);
  }, [data.payables]);

  const statusSplit = useMemo(() => {
    const paid = data.payables.filter(
      (record) => record.status === "Paid",
    ).length;
    const partial = data.payables.filter(
      (record) => record.status === "Partial",
    ).length;
    const overdue = data.payables.filter(
      (record) => record.isOverdue === true,
    ).length;
    const due = Math.max(
      0,
      data.payables.length - paid - partial - overdue,
    );
    return { paid, partial, overdue, due };
  }, [data.payables]);

  const obligations = useMemo(
    () =>
      [...openPayables]
        .sort(
          (left, right) =>
            new Date(String(financeDate(left) || 0)).getTime() -
            new Date(String(financeDate(right) || 0)).getTime(),
        )
        .slice(0, 10),
    [openPayables],
  );

  const chartOptions = {
    chart: { toolbar: { show: false }, fontFamily: "Poppins, sans-serif" },
    colors: ["#2563EB", "#10B981"],
    dataLabels: { enabled: false },
    grid: { borderColor: "#E2E8F0", strokeDashArray: 4 },
    plotOptions: { bar: { borderRadius: 5, columnWidth: "46%" } },
    xaxis: {
      categories: byLandlord.map((landlord) => landlord.name),
      labels: {
        rotate: -30,
        style: { colors: "#64748B", fontSize: "10px" },
      },
    },
    yaxis: {
      labels: {
        style: { colors: "#64748B", fontSize: "10px" },
        formatter: (value: number) => money(value),
      },
    },
    tooltip: {
      shared: true,
      intersect: false,
      y: { formatter: (value: number) => money(value) },
    },
  };

  return (
    <FinanceDashboardFrame loadError={loadError} onRefresh={refresh}>
      <DashboardBanner
        dataTour="finance-landlord-banner"
        title="Landlord Payables"
        description="Rent the workspace owes to property owners: commitments, settlements, deposits held, and lease windows in one working view."
        tags={[
          "Rent Payables",
          "Lease Register",
          "Deposits Held",
          "Lease Expiry",
        ]}
        image={landlordBannerImage}
        rightSlot={
          <UnitScopeSelector
            tourId="finance-unit-scope"
            value={unitScope}
            onChange={setUnitScope}
            variant="banner"
          />
        }
      />
      {isLoading ? (
        <FinanceDashboardLoading />
      ) : (
        <div className="mb-6">
          <MetricCardGrid
            tourId="finance-landlord-stats"
            columns={4}
            cards={[
              {
                label: "Active Landlords",
                value: activeLandlords.length,
                note: `${data.landlords.length} in the lease master`,
                badge: `${financeShare(activeLandlords.length, data.landlords.length)}% live`,
                icon: Users,
                tone: "blue",
                progress: financeShare(activeLandlords.length, data.landlords.length),
              },
              {
                label: "Monthly Commitment",
                value: money(monthlyCommitment),
                note: "Standing rent across active leases",
                badge: "Monthly",
                icon: Wallet,
                tone: "violet",
                progress: financeShare(paidThisMonth, monthlyCommitment),
              },
              {
                label: "Paid This Month",
                value: money(paidThisMonth),
                note: periodLabel(period),
                badge: paidThisMonth ? "Settled" : "Unpaid",
                icon: CheckCircle2,
                tone: paidThisMonth ? "emerald" : "slate",
                progress: financeShare(paidThisMonth, monthlyCommitment),
              },
              {
                label: "Pending Payables",
                value: money(pendingAmount),
                note: `${overdueCount} past the due date`,
                badge: pendingAmount ? "Open" : "Clear",
                icon: CreditCard,
                tone: pendingAmount ? "amber" : "emerald",
                progress: financeShare(pendingAmount, monthlyCommitment),
              },
              {
                label: "Deposits Held",
                value: money(depositsHeld),
                note: "Refundable to owners at exit",
                badge: depositsHeld ? "Held" : "None",
                icon: Building2,
                tone: "cyan",
                progress: depositsHeld ? 100 : 0,
              },
              {
                label: "Agreements Expiring",
                value: expiringAgreements.length,
                note: "Leases ending in the next 60 days",
                badge: expiringAgreements.length ? "Expiring" : "None",
                icon: FileSignature,
                tone: expiringAgreements.length ? "rose" : "emerald",
                progress: financeShare(expiringAgreements.length, data.landlords.length),
              },
              {
                label: "Overdue Value",
                value: money(numeric(data.paySummary.overdueAmount)),
                note: `${numeric(data.paySummary.overdueCount)} months breached`,
                badge: numeric(data.paySummary.overdueAmount) ? "Past due" : "None",
                icon: AlertTriangle,
                tone: numeric(data.paySummary.overdueAmount) ? "rose" : "emerald",
                progress: financeShare(numeric(data.paySummary.overdueCount), data.payables.length),
              },
              {
                label: "Open Months",
                value: openPayables.length,
                note: `${data.payables.length} rent months recorded`,
                badge: openPayables.length ? "Open" : "Clear",
                icon: CalendarClock,
                tone: "slate",
                progress: financeShare(openPayables.length, data.payables.length),
              },
            ]}
          />
        </div>
      )}

      <div className="mb-6">
        <ModuleGridSection
          tourId="finance-landlord-modules"
          title="Landlord Payables modules"
          description="Open each register directly; every card is a working area of this module."
          items={[
            {
              icon: <CreditCard size={19} />,
              title: "Rent Payables Ledger",
              route: "/department-accesses/finance-department/landlord-payables/payables",
              description: "Raise monthly rent, record part payments, void a mistake with a reason",
              color: "#2563EB",
              meta: "Payables",
            },
            {
              icon: <Users size={19} />,
              title: "Landlords & Leases",
              route: "/department-accesses/finance-department/landlord-payables/landlords",
              description: "Owner master with rent, deposit, due day and agreement window",
              color: "#0D9488",
              meta: "Leases",
            },
          ]}
        />
      </div>

      {!isLoading ? (
        <>
          <div className="mb-4 grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)]">
            <DashboardSection
              dataTour="finance-landlord-committed"
              title="Committed versus paid rent"
              subtitle="Every lease's raised obligation against what has actually been settled."
            >
              {byLandlord.length ? (
                <GroupedBarGraph
                  options={chartOptions}
                  series={[
                    {
                      name: "Committed",
                      data: byLandlord.map((landlord) => landlord.committed),
                    },
                    {
                      name: "Paid",
                      data: byLandlord.map((landlord) => landlord.paid),
                    },
                  ]}
                />
              ) : (
                <FinanceDashboardEmpty>
                  No rent payable has been raised yet. Raise a month from the
                  ledger to populate this chart.
                </FinanceDashboardEmpty>
              )}
            </DashboardSection>
            <DashboardSection
              dataTour="finance-landlord-status"
              title="Payable status"
              subtitle="Rent months grouped by settlement state."
            >
              {data.payables.length ? (
                <DonutChart
                  centerLabel="Rent months"
                  labels={["Paid", "Partially paid", "Due", "Overdue"]}
                  series={[
                    statusSplit.paid,
                    statusSplit.partial,
                    statusSplit.due,
                    statusSplit.overdue,
                  ]}
                  colors={["#10B981", "#6366F1", "#F59E0B", "#EF4444"]}
                  tooltipValue={[
                    `${statusSplit.paid} months`,
                    `${statusSplit.partial} months`,
                    `${statusSplit.due} months`,
                    `${statusSplit.overdue} months`,
                  ]}
                  wrapLabels
                />
              ) : (
                <FinanceDashboardEmpty>
                  No landlord payables are recorded yet.
                </FinanceDashboardEmpty>
              )}
            </DashboardSection>
          </div>
          <DashboardSection
            dataTour="finance-landlord-obligations"
            title="Upcoming and overdue obligations"
            subtitle="Open rent months ordered by due date, with the balance still to pay."
            bodyClassName="max-h-[420px] overflow-y-auto p-0 max-lg:max-h-none"
          >
            {obligations.length ? (
              <table className="phone-cards w-full table-fixed border-collapse text-left">
                <thead className="sticky top-0 z-10 bg-slate-50 text-[9px] uppercase tracking-[0.08em] text-slate-500">
                  <tr>
                    <th className="w-[26%] px-5 py-3">Landlord</th>
                    <th className="w-[22%] px-3 py-3">Property / unit</th>
                    <th className="w-[15%] px-3 py-3">Month</th>
                    <th className="w-[14%] px-3 py-3">Due date</th>
                    <th className="w-[13%] px-3 py-3">Balance</th>
                    <th className="w-[10%] px-3 py-3 text-center">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {obligations.map((record, index) => (
                    <tr
                      key={record.id || record.recordId || index}
                      className="bg-white text-[11px] text-slate-600"
                    >
                      <td data-label="Landlord" className="truncate px-5 py-3 font-pmedium text-slate-900">
                        {record.landlordName || "Landlord"}
                      </td>
                      <td data-label="Property / unit" className="truncate px-3 py-3">
                        {record.propertyName || "—"}
                        {record.unitLabel ? ` · ${record.unitLabel}` : ""}
                      </td>
                      <td data-label="Month" className="truncate px-3 py-3">
                        {record.periodLabel || "—"}
                      </td>
                      <td data-label="Due date" className="truncate px-3 py-3">
                        {formatDashboardDate(record.dueDate)}
                      </td>
                      <td data-label="Balance" className="truncate px-3 py-3 font-pmedium text-slate-900">
                        {money(numeric(record.balance))}
                      </td>
                      <td data-label="Status" className="px-3 py-3 text-center">
                        <span
                          className={`rounded-full px-2 py-1 text-[9px] ${
                            record.isOverdue
                              ? "bg-rose-50 text-rose-700"
                              : record.status === "Partial"
                                ? "bg-indigo-50 text-indigo-700"
                                : "bg-amber-50 text-amber-700"
                          }`}
                        >
                          {record.isOverdue
                            ? "Overdue"
                            : record.status === "Partial"
                              ? "Part paid"
                              : "Due"}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <FinanceDashboardEmpty>
                No open rent obligation. Every raised month is settled.
              </FinanceDashboardEmpty>
            )}
          </DashboardSection>
        </>
      ) : null}
    </FinanceDashboardFrame>
  );
}
