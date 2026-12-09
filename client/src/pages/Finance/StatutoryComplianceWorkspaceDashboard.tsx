import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  BookOpen,
  CalendarClock,
  CheckCircle2,
  FileSignature,
  FileText,
  History,
  Receipt,
  ShieldCheck,
} from "lucide-react";
import MetricCardGrid from "@/components/page/MetricCardGrid";
import ModuleGridSection from "@/components/page/ModuleGridSection";
import DonutChart from "@/components/graphs/DonutChart";
import GroupedBarGraph from "@/components/graphs/GroupedBarGraph";
import useWorkspacePreferences from "@/hooks/useWorkspacePreferences";
import { formatWorkspaceCurrency } from "@/lib/workspaceLocalization";
import complianceBannerImage from "@/assets/reports-management-banner.jpg";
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
import {
  getFinanceAgreementVault,
  getFinanceAuditTrail,
  getFinanceSops,
  getStatutoryObligations,
} from "@/services/financeOps";

type ComplianceDashboardData = {
  obligations: FinanceRow[];
  statutorySummary: FinanceRow;
  sops: FinanceRow[];
  sopSummary: FinanceRow;
  vault: FinanceRow;
  vaultSummary: FinanceRow;
  auditEvents: FinanceRow[];
  auditSummary: FinanceRow;
};

const EMPTY: ComplianceDashboardData = {
  obligations: [],
  statutorySummary: {},
  sops: [],
  sopSummary: {},
  vault: {},
  vaultSummary: {},
  auditEvents: [],
  auditSummary: {},
};

const OBLIGATION_TYPES = [
  "GST",
  "TDS",
  "PF",
  "ESI",
  "PT",
  "Advance Tax",
  "Other",
];

async function fetchComplianceDashboard(read: FinanceUnitRead): Promise<{
  unitName?: string;
  data: ComplianceDashboardData;
  failed: boolean;
}> {
  const scoped = read.workspaceId ? { workspaceId: read.workspaceId } : {};
  const results = await Promise.allSettled([
    getStatutoryObligations(scoped),
    getFinanceSops(scoped),
    getFinanceAgreementVault(scoped),
    getFinanceAuditTrail({ limit: 200, ...scoped }),
  ]);
  const payload = (index: number): FinanceRow =>
    results[index].status === "fulfilled"
      ? ((results[index] as PromiseFulfilledResult<any>).value || {})
      : {};
  const statutoryPayload = payload(0);
  const sopPayload = payload(1);
  const vaultPayload = payload(2);
  const auditPayload = payload(3);
  return {
    unitName: read.unitName,
    failed: results.some((result) => result.status === "rejected"),
    data: {
      obligations: rows(statutoryPayload.obligations),
      statutorySummary: statutoryPayload.summary || {},
      sops: rows(sopPayload.sops),
      sopSummary: sopPayload.summary || {},
      vault: vaultPayload,
      vaultSummary: vaultPayload.summary || {},
      auditEvents: rows(auditPayload.events),
      auditSummary: auditPayload.summary || {},
    },
  };
}

function mergeComplianceDashboards(
  perUnit: Array<{ unitName?: string; data: ComplianceDashboardData }>,
): ComplianceDashboardData {
  return {
    obligations: perUnit.flatMap((unit) =>
      tagFinanceRows(unit.data.obligations, unit.unitName),
    ),
    statutorySummary: sumFinanceSummaries(
      perUnit.map((unit) => unit.data.statutorySummary),
    ),
    sops: perUnit.flatMap((unit) => tagFinanceRows(unit.data.sops, unit.unitName)),
    sopSummary: sumFinanceSummaries(perUnit.map((unit) => unit.data.sopSummary)),
    vault: {},
    vaultSummary: sumFinanceSummaries(
      perUnit.map((unit) => unit.data.vaultSummary),
    ),
    auditEvents: perUnit.flatMap((unit) =>
      tagFinanceRows(unit.data.auditEvents, unit.unitName),
    ),
    auditSummary: sumFinanceSummaries(
      perUnit.map((unit) => unit.data.auditSummary),
    ),
  };
}

/**
 * Statutory & Compliance workspace dashboard.
 *
 * Fetches the four compliance registers this module owns (statutory filings,
 * SOP register, agreement vault, audit trail) and nothing else, so the core
 * finance dashboards keep their own smaller data contract.
 */
export default function StatutoryComplianceWorkspaceDashboard() {
  const [data, setData] = useState<ComplianceDashboardData>(EMPTY);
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
    Promise.all(reads.map((read) => fetchComplianceDashboard(read)))
      .then((perUnit) => {
        if (cancelled) return;
        setData(mergeComplianceDashboards(perUnit));
        if (perUnit.some((unit) => unit.failed)) {
          setLoadError(
            "Some compliance records could not be refreshed. Available values are shown below.",
          );
        }
        setIsLoading(false);
      })
      .catch(() => {
        if (cancelled) return;
        setData(EMPTY);
        setLoadError(
          "Compliance records could not be refreshed. Available values are shown below.",
        );
        setIsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [refreshKey, unitScope, isFounder, accessibleUnits.length, activeUnitId]);

  const refresh = useCallback(() => setRefreshKey((value) => value + 1), []);

  const overdueFilings = data.obligations.filter(
    (obligation) => obligation.isOverdue === true,
  );
  const pendingFilings = data.obligations.filter(
    (obligation) => obligation.displayStatus === "Pending",
  );
  const paidFilings = data.obligations.filter(
    (obligation) => obligation.status === "Paid",
  );
  const cancelledFilings = data.obligations.filter(
    (obligation) => obligation.status === "Cancelled",
  );
  const vaultCount =
    numeric(data.vaultSummary.tenantCount) +
    numeric(data.vaultSummary.landlords);

  const outflowByType = useMemo(
    () =>
      OBLIGATION_TYPES.map((type) => {
        const filings = data.obligations.filter(
          (obligation) => obligation.obligationType === type,
        );
        return {
          type,
          paid: filings
            .filter((filing) => filing.status === "Paid")
            .reduce((sum, filing) => sum + numeric(filing.paidAmount), 0),
          pending: filings
            .filter((filing) => filing.status === "Pending")
            .reduce((sum, filing) => sum + numeric(filing.totalAmount), 0),
        };
      }).filter((entry) => entry.paid > 0 || entry.pending > 0),
    [data.obligations],
  );

  const deadlines = useMemo(
    () =>
      [...data.obligations]
        .filter((obligation) => obligation.status === "Pending")
        .sort(
          (left, right) =>
            new Date(String(left.dueDate || 0)).getTime() -
            new Date(String(right.dueDate || 0)).getTime(),
        )
        .slice(0, 10),
    [data.obligations],
  );

  const chartOptions = {
    chart: { toolbar: { show: false }, fontFamily: "Poppins, sans-serif" },
    colors: ["#10B981", "#F59E0B"],
    dataLabels: { enabled: false },
    grid: { borderColor: "#E2E8F0", strokeDashArray: 4 },
    plotOptions: { bar: { borderRadius: 5, columnWidth: "46%" } },
    xaxis: {
      categories: outflowByType.map((entry) => entry.type),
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
        title="Statutory & Compliance"
        description="Filings, the finance SOP register, signed agreements, and the audit trail that proves every money movement had an owner."
        tags={[
          "Statutory Filings",
          "SOP Register",
          "Agreement Vault",
          "Audit Trail",
        ]}
        image={complianceBannerImage}
        rightSlot={
          <UnitScopeSelector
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
            columns={4}
            cards={[
              {
                label: "Pending Filings",
                value: numeric(data.statutorySummary.pendingCount),
                note: money(numeric(data.statutorySummary.pendingAmount)),
                badge: numeric(data.statutorySummary.pendingCount) ? "Pending" : "Clear",
                icon: Receipt,
                tone: numeric(data.statutorySummary.pendingCount) ? "amber" : "emerald",
                progress: financeShare(
                  numeric(data.statutorySummary.pendingCount),
                  numeric(data.statutorySummary.pendingCount) +
                    numeric(data.statutorySummary.overdueCount),
                ),
              },
              {
                label: "Overdue Filings",
                value: numeric(data.statutorySummary.overdueCount),
                note: money(numeric(data.statutorySummary.overdueAmount)),
                badge: numeric(data.statutorySummary.overdueCount) ? "Past due" : "None",
                icon: AlertTriangle,
                tone: numeric(data.statutorySummary.overdueCount) ? "rose" : "emerald",
                progress: financeShare(
                  numeric(data.statutorySummary.overdueCount),
                  numeric(data.statutorySummary.pendingCount) +
                    numeric(data.statutorySummary.overdueCount),
                ),
              },
              {
                label: "Paid Statutory YTD",
                value: money(numeric(data.statutorySummary.paidThisYear)),
                note: "Filed and paid this financial year",
                badge: numeric(data.statutorySummary.paidThisYear) ? "Settled" : "None",
                icon: CheckCircle2,
                tone: "emerald",
                progress: numeric(data.statutorySummary.paidThisYear) ? 100 : 0,
              },
              {
                label: "Active SOPs & Policies",
                value: numeric(data.sopSummary.active),
                note: `${numeric(data.sopSummary.reviewOverdue)} past review date`,
                badge: numeric(data.sopSummary.active) ? "In force" : "None",
                icon: BookOpen,
                tone: numeric(data.sopSummary.reviewOverdue) ? "amber" : "violet",
                progress: financeShare(
                  numeric(data.sopSummary.active),
                  numeric(data.sopSummary.active) + numeric(data.sopSummary.reviewOverdue),
                ),
              },
              {
                label: "Agreement Vault",
                value: vaultCount,
                note: `${numeric(data.vaultSummary.landlordsMissingDocuments)} without a filed copy`,
                badge: vaultCount ? "Filed" : "Empty",
                icon: FileSignature,
                tone: "cyan",
                progress: vaultCount ? 100 : 0,
              },
              {
                label: "Audit Events",
                value: numeric(data.auditSummary.total),
                note: `${numeric(data.auditSummary.todayCount)} logged today`,
                badge: "Trail",
                icon: History,
                tone: "slate",
                progress: financeShare(
                  numeric(data.auditSummary.todayCount),
                  numeric(data.auditSummary.total),
                ),
              },
              {
                label: "Payments Without Reference",
                value: numeric(data.statutorySummary.missingReferenceCount),
                note: "Paid filings missing a challan number",
                badge: numeric(data.statutorySummary.missingReferenceCount) ? "No ref" : "None",
                icon: ShieldCheck,
                tone: numeric(data.statutorySummary.missingReferenceCount) ? "rose" : "emerald",
                progress: numeric(data.statutorySummary.missingReferenceCount) ? 100 : 0,
              },
              {
                label: "Leases Expiring",
                value:
                  numeric(data.vaultSummary.tenantsExpiringIn90) +
                  numeric(data.vaultSummary.landlordsExpiringIn90),
                note: "Tenant and landlord agreements in 90 days",
                badge:
                  numeric(data.vaultSummary.tenantsExpiringIn90) +
                  numeric(data.vaultSummary.landlordsExpiringIn90)
                    ? "Expiring"
                    : "None",
                icon: CalendarClock,
                tone:
                  numeric(data.vaultSummary.tenantsExpiringIn90) +
                    numeric(data.vaultSummary.landlordsExpiringIn90)
                    ? "amber"
                    : "emerald",
                progress: financeShare(
                  numeric(data.vaultSummary.tenantsExpiringIn90) +
                    numeric(data.vaultSummary.landlordsExpiringIn90),
                  vaultCount,
                ),
              },
            ]}
          />
        </div>
      )}

      <div className="mb-6">
        <ModuleGridSection
          title="Statutory & Compliance modules"
          description="Every register behind this module is one click away."
          items={[
            {
              icon: <Receipt size={19} />,
              title: "Statutory Filings",
              route: "/department-accesses/finance-department/statutory-payments/statutory",
              description: "GST, TDS, PF, ESI and PT obligations with challan references",
              color: "#2563EB",
              meta: "Filings",
            },
            {
              icon: <BookOpen size={19} />,
              title: "Finance SOPs & Policies",
              route: "/department-accesses/finance-department/statutory-payments/sops",
              description: "Versioned processes with an owner and a review date",
              color: "#7C3AED",
              meta: "Policies",
            },
            {
              icon: <FileText size={19} />,
              title: "Compliance Documents",
              route: "/department-accesses/finance-department/statutory-payments/documents",
              description: "Registration certificates, PAN, GST and TDS records",
              color: "#0D9488",
              meta: "Documents",
            },
            {
              icon: <FileSignature size={19} />,
              title: "Agreement Vault",
              route: "/department-accesses/finance-department/statutory-payments/agreements",
              description: "Tenant leases and landlord agreements with signed copies",
              color: "#F59E0B",
              meta: "Vault",
            },
            {
              icon: <History size={19} />,
              title: "Audit Activity Trail",
              route: "/department-accesses/finance-department/statutory-payments/activity",
              description: "Who recorded, paid, voided or cancelled a finance record",
              color: "#475569",
              meta: "Audit",
            },
          ]}
        />
      </div>

      {!isLoading ? (
        <>
          <div className="mb-4 grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)]">
            <DashboardSection
              title="Statutory outflow by type"
              subtitle="Settled filings against obligations still open, per statutory head."
            >
              {outflowByType.length ? (
                <GroupedBarGraph
                  options={chartOptions}
                  series={[
                    {
                      name: "Paid",
                      data: outflowByType.map((entry) => entry.paid),
                    },
                    {
                      name: "Pending",
                      data: outflowByType.map((entry) => entry.pending),
                    },
                  ]}
                />
              ) : (
                <FinanceDashboardEmpty>
                  No statutory filing has been recorded yet.
                </FinanceDashboardEmpty>
              )}
            </DashboardSection>
            <DashboardSection
              title="Filing compliance status"
              subtitle="Every obligation grouped by where it stands today."
            >
              {data.obligations.length ? (
                <DonutChart
                  centerLabel="Filings"
                  labels={["Paid / filed", "Pending", "Overdue", "Cancelled"]}
                  series={[
                    paidFilings.length,
                    pendingFilings.length,
                    overdueFilings.length,
                    cancelledFilings.length,
                  ]}
                  colors={["#10B981", "#F59E0B", "#EF4444", "#94A3B8"]}
                  tooltipValue={[
                    `${paidFilings.length} filings`,
                    `${pendingFilings.length} filings`,
                    `${overdueFilings.length} filings`,
                    `${cancelledFilings.length} filings`,
                  ]}
                  wrapLabels
                />
              ) : (
                <FinanceDashboardEmpty>
                  No statutory obligations are recorded yet.
                </FinanceDashboardEmpty>
              )}
            </DashboardSection>
          </div>
          <DashboardSection
            title="Upcoming and overdue statutory deadlines"
            subtitle="Open filings ordered by due date, so nothing lapses into a penalty."
            bodyClassName="max-h-[420px] overflow-y-auto p-0"
          >
            {deadlines.length ? (
              <table className="w-full table-fixed border-collapse text-left">
                <thead className="sticky top-0 z-10 bg-slate-50 text-[9px] uppercase tracking-[0.08em] text-slate-500">
                  <tr>
                    <th className="w-[24%] px-5 py-3">Obligation</th>
                    <th className="w-[16%] px-3 py-3">Period</th>
                    <th className="w-[18%] px-3 py-3">Due date</th>
                    <th className="w-[20%] px-3 py-3">Amount</th>
                    <th className="w-[22%] px-3 py-3 text-center">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {deadlines.map((obligation, index) => (
                    <tr
                      key={obligation.id || index}
                      className="bg-white text-[11px] text-slate-600"
                    >
                      <td className="truncate px-5 py-3 font-pmedium text-slate-900">
                        {obligation.obligationType}
                        {obligation.label ? ` · ${obligation.label}` : ""}
                      </td>
                      <td className="truncate px-3 py-3">
                        {obligation.periodLabel || "—"}
                      </td>
                      <td className="truncate px-3 py-3">
                        {formatDashboardDate(obligation.dueDate)}
                      </td>
                      <td className="truncate px-3 py-3 font-pmedium text-slate-900">
                        {money(numeric(obligation.totalAmount))}
                      </td>
                      <td className="px-3 py-3 text-center">
                        <span
                          className={`rounded-full px-2 py-1 text-[9px] ${
                            obligation.isOverdue
                              ? "bg-rose-50 text-rose-700"
                              : "bg-amber-50 text-amber-700"
                          }`}
                        >
                          {obligation.isOverdue ? "Overdue" : "Pending"}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <FinanceDashboardEmpty>
                No open filing. Every statutory obligation is settled or
                cancelled.
              </FinanceDashboardEmpty>
            )}
          </DashboardSection>
        </>
      ) : null}
    </FinanceDashboardFrame>
  );
}
