import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  FileText,
  Layers,
  Receipt,
  Users,
  Wallet,
} from "lucide-react";
import MetricCardGrid from "@/components/page/MetricCardGrid";
import ModuleGridSection from "@/components/page/ModuleGridSection";
import DonutChart from "@/components/graphs/DonutChart";
import GroupedBarGraph from "@/components/graphs/GroupedBarGraph";
import useWorkspacePreferences from "@/hooks/useWorkspacePreferences";
import { formatWorkspaceCurrency } from "@/lib/workspaceLocalization";
import vendorsBannerImage from "@/assets/assets-management-banner.jpg";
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
  numeric,
  prettyLabel,
  rows,
  sumFinanceSummaries,
  tagFinanceRows,
  type FinanceRow,
  type FinanceUnitRead,
} from "./FinanceModuleDashboardShared";
import { isFounderFinanceRole } from "./FinanceManagementWorkspaceDashboard";
import { getFinanceVendorLedger } from "@/services/financeOps";

type VendorDashboardData = {
  vendors: FinanceRow[];
  unregistered: FinanceRow[];
  summary: FinanceRow;
};

const EMPTY: VendorDashboardData = {
  vendors: [],
  unregistered: [],
  summary: {},
};

async function fetchVendorDashboard(read: FinanceUnitRead): Promise<{
  unitName?: string;
  data: VendorDashboardData;
  failed: boolean;
}> {
  const scoped = read.workspaceId ? { workspaceId: read.workspaceId } : {};
  const results = await Promise.allSettled([
    getFinanceVendorLedger({ includeArchived: "true", ...scoped }),
  ]);
  const result = results[0];
  const payload: FinanceRow =
    result.status === "fulfilled"
      ? (result as PromiseFulfilledResult<any>).value || {}
      : {};
  return {
    unitName: read.unitName,
    failed: result.status === "rejected",
    data: {
      vendors: rows(payload.vendors),
      unregistered: rows(payload.unregisteredVendors),
      summary: payload.summary || {},
    },
  };
}

function mergeVendorDashboards(
  perUnit: Array<{ unitName?: string; data: VendorDashboardData }>,
): VendorDashboardData {
  return {
    vendors: perUnit.flatMap((unit) =>
      tagFinanceRows(unit.data.vendors, unit.unitName),
    ),
    unregistered: perUnit.flatMap((unit) =>
      tagFinanceRows(unit.data.unregistered, unit.unitName),
    ),
    summary: sumFinanceSummaries(perUnit.map((unit) => unit.data.summary)),
  };
}

/**
 * Vendors & Payables workspace dashboard.
 *
 * One endpoint (the vendor ledger) drives every tile, chart and the summary
 * table, so the page stays cheap to open regardless of how many bills exist.
 */
export default function VendorsWorkspaceDashboard() {
  const [data, setData] = useState<VendorDashboardData>(EMPTY);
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
    Promise.all(reads.map((read) => fetchVendorDashboard(read)))
      .then((perUnit) => {
        if (cancelled) return;
        setData(mergeVendorDashboards(perUnit));
        if (perUnit.some((unit) => unit.failed)) {
          setLoadError(
            "The vendor ledger could not be refreshed. Available values are shown below.",
          );
        }
        setIsLoading(false);
      })
      .catch(() => {
        if (cancelled) return;
        setData(EMPTY);
        setLoadError(
          "The vendor ledger could not be refreshed. Available values are shown below.",
        );
        setIsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [refreshKey, unitScope, isFounder, accessibleUnits.length, activeUnitId]);

  const refresh = useCallback(() => setRefreshKey((value) => value + 1), []);

  const totalPaid = data.vendors.reduce(
    (sum, vendor) => sum + numeric(vendor.paid),
    0,
  );
  const archivedVendors = data.vendors.filter(
    (vendor) => vendor.isActive === false,
  ).length;
  const vendorsWithDues = data.vendors.filter(
    (vendor) => numeric(vendor.outstanding) > 0,
  );

  const topBySpend = useMemo(
    () =>
      [...data.vendors]
        .sort((left, right) => numeric(right.billed) - numeric(left.billed))
        .slice(0, 8),
    [data.vendors],
  );

  const paymentSplit = useMemo(() => {
    const settled = data.vendors.filter(
      (vendor) =>
        numeric(vendor.billed) > 0 &&
        numeric(vendor.outstanding) <= 0.005,
    ).length;
    const partial = data.vendors.filter(
      (vendor) =>
        numeric(vendor.paid) > 0 && numeric(vendor.outstanding) > 0.005,
    ).length;
    const unpaid = data.vendors.filter(
      (vendor) =>
        numeric(vendor.billed) > 0 && numeric(vendor.paid) <= 0.005,
    ).length;
    const unbilled = data.vendors.filter(
      (vendor) => numeric(vendor.billed) <= 0.005,
    ).length;
    return { settled, partial, unpaid, unbilled };
  }, [data.vendors]);

  const outstandingRows = useMemo(
    () =>
      [...vendorsWithDues]
        .sort((left, right) => numeric(right.outstanding) - numeric(left.outstanding))
        .slice(0, 10),
    [vendorsWithDues],
  );

  const chartOptions = {
    chart: { toolbar: { show: false }, fontFamily: "Poppins, sans-serif" },
    colors: ["#2563EB", "#10B981"],
    dataLabels: { enabled: false },
    grid: { borderColor: "#E2E8F0", strokeDashArray: 4 },
    plotOptions: { bar: { borderRadius: 5, columnWidth: "46%" } },
    xaxis: {
      categories: topBySpend.map((vendor) => String(vendor.name || "Vendor")),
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
        dataTour="finance-vendors-banner"
        title="Vendors & Payables"
        description="Who the workspace buys from, what has been billed, what is settled, and which bills are still waiting for a payment."
        tags={["Vendor Master", "Bills Ledger", "Outstanding Dues", "Tax & Bank"]}
        image={vendorsBannerImage}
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
            tourId="finance-vendors-stats"
            columns={4}
            cards={[
              {
                label: "Active Vendors",
                value: numeric(data.summary.active),
                note: `${numeric(data.summary.total)} in the master`,
                badge: `${financeShare(numeric(data.summary.active), numeric(data.summary.total))}% active`,
                icon: Users,
                tone: "blue",
                progress: financeShare(numeric(data.summary.active), numeric(data.summary.total)),
              },
              {
                label: "Total Billed",
                value: money(numeric(data.summary.totalBilled)),
                note: "Every recorded vendor bill",
                badge: "Billed",
                icon: Receipt,
                tone: "violet",
                progress: financeShare(totalPaid, numeric(data.summary.totalBilled)),
              },
              {
                label: "Total Paid",
                value: money(totalPaid),
                note: "Settled against those bills",
                badge: `${financeShare(totalPaid, numeric(data.summary.totalBilled))}% paid`,
                icon: CheckCircle2,
                tone: "emerald",
                progress: financeShare(totalPaid, numeric(data.summary.totalBilled)),
              },
              {
                label: "Outstanding",
                value: money(numeric(data.summary.totalOutstanding)),
                note: `${numeric(data.summary.vendorsWithDues)} vendors with dues`,
                badge: numeric(data.summary.totalOutstanding) ? "Open" : "Clear",
                icon: Wallet,
                tone: numeric(data.summary.totalOutstanding) ? "amber" : "emerald",
                progress: financeShare(numeric(data.summary.totalOutstanding), numeric(data.summary.totalBilled)),
              },
              {
                label: "Archived Vendors",
                value: archivedVendors,
                note: "Kept for history, hidden from pickers",
                badge: "Archived",
                icon: Layers,
                tone: "slate",
                progress: financeShare(archivedVendors, numeric(data.summary.total)),
              },
              {
                label: "Not in Master",
                value: numeric(data.summary.unregisteredCount),
                note: "Bill payees without a vendor record",
                badge: numeric(data.summary.unregisteredCount) ? "Unlinked" : "None",
                icon: AlertTriangle,
                tone: numeric(data.summary.unregisteredCount) ? "rose" : "emerald",
                progress: financeShare(numeric(data.summary.unregisteredCount), numeric(data.summary.total)),
              },
              {
                label: "Vendors With Dues",
                value: vendorsWithDues.length,
                note: "At least one bill still open",
                badge: vendorsWithDues.length ? "Due" : "Clear",
                icon: Building2,
                tone: vendorsWithDues.length ? "amber" : "emerald",
                progress: financeShare(vendorsWithDues.length, numeric(data.summary.total)),
              },
              {
                label: "Bills Recorded",
                value: data.vendors.reduce(
                  (sum, vendor) => sum + numeric(vendor.billCount),
                  0,
                ),
                note: "Across the whole vendor ledger",
                badge: "Ledger",
                icon: FileText,
                tone: "cyan",
                progress: financeShare(
                  vendorsWithDues.length,
                  numeric(data.summary.total),
                ),
              },
            ]}
          />
        </div>
      )}

      <div className="mb-6">
        <ModuleGridSection
          tourId="finance-vendors-modules"
          title="Vendors & Payables modules"
          description="The vendor master and every bill behind it live in one register."
          items={[
            {
              icon: <Users size={19} />,
              title: "Vendor Master & Bills Ledger",
              route: "/department-accesses/finance-department/vendors/register",
              description: "Tax, bank and contact details with every bill raised against the vendor",
              color: "#2563EB",
              meta: "Vendors",
            },
          ]}
        />
      </div>

      {!isLoading ? (
        <>
          <div className="mb-4 grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)]">
            <DashboardSection
              dataTour="finance-vendors-spend"
              title="Top vendors by spend"
              subtitle="Billed value against settled value for the eight largest vendors."
            >
              {topBySpend.length ? (
                <GroupedBarGraph
                  options={chartOptions}
                  series={[
                    {
                      name: "Billed",
                      data: topBySpend.map((vendor) => numeric(vendor.billed)),
                    },
                    {
                      name: "Paid",
                      data: topBySpend.map((vendor) => numeric(vendor.paid)),
                    },
                  ]}
                />
              ) : (
                <FinanceDashboardEmpty>
                  No vendor has been recorded yet.
                </FinanceDashboardEmpty>
              )}
            </DashboardSection>
            <DashboardSection
              dataTour="finance-vendors-status"
              title="Payment status"
              subtitle="Vendors grouped by how much of their billed value is settled."
            >
              {data.vendors.length ? (
                <DonutChart
                  centerLabel="Vendors"
                  labels={["Fully paid", "Partly paid", "Unpaid", "No bills"]}
                  series={[
                    paymentSplit.settled,
                    paymentSplit.partial,
                    paymentSplit.unpaid,
                    paymentSplit.unbilled,
                  ]}
                  colors={["#10B981", "#2563EB", "#F59E0B", "#94A3B8"]}
                  tooltipValue={[
                    `${paymentSplit.settled} vendors`,
                    `${paymentSplit.partial} vendors`,
                    `${paymentSplit.unpaid} vendors`,
                    `${paymentSplit.unbilled} vendors`,
                  ]}
                  wrapLabels
                />
              ) : (
                <FinanceDashboardEmpty>
                  No vendor master records are available yet.
                </FinanceDashboardEmpty>
              )}
            </DashboardSection>
          </div>
          <DashboardSection
            dataTour="finance-vendors-outstanding"
            title="Vendors with an open balance"
            subtitle="Largest outstanding vendor payables, highest first."
            bodyClassName="max-h-[420px] overflow-y-auto p-0 max-lg:max-h-none"
          >
            {outstandingRows.length ? (
              <table className="phone-cards w-full table-fixed border-collapse text-left">
                <thead className="sticky top-0 z-10 bg-slate-50 text-[9px] uppercase tracking-[0.08em] text-slate-500">
                  <tr>
                    <th className="w-[28%] px-5 py-3">Vendor</th>
                    <th className="w-[16%] px-3 py-3">Type</th>
                    <th className="w-[16%] px-3 py-3">Billed</th>
                    <th className="w-[14%] px-3 py-3">Paid</th>
                    <th className="w-[14%] px-3 py-3">Outstanding</th>
                    <th className="w-[12%] px-5 py-3 text-right">Last bill</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {outstandingRows.map((vendor, index) => (
                    <tr
                      key={vendor.id || index}
                      className="bg-white text-[11px] text-slate-600"
                    >
                      <td data-label="Vendor" className="truncate px-5 py-3 font-pmedium text-slate-900">
                        {vendor.name || "Vendor"}
                      </td>
                      <td data-label="Type" className="truncate px-3 py-3">
                        {prettyLabel(vendor.vendorType || "Company")}
                      </td>
                      <td data-label="Billed" className="truncate px-3 py-3">
                        {money(numeric(vendor.billed))}
                      </td>
                      <td data-label="Paid" className="truncate px-3 py-3">
                        {money(numeric(vendor.paid))}
                      </td>
                      <td data-label="Outstanding" className="truncate px-3 py-3 font-pmedium text-slate-900">
                        {money(numeric(vendor.outstanding))}
                      </td>
                      <td data-label="Last bill" className="truncate px-5 py-3 text-right">
                        {vendor.lastBillDateLabel || "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <FinanceDashboardEmpty>
                No vendor is carrying an open balance.
              </FinanceDashboardEmpty>
            )}
          </DashboardSection>
        </>
      ) : null}
    </FinanceDashboardFrame>
  );
}
