import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  FileText,
  Receipt,
  TrendingUp,
  Users,
  Wallet,
} from "lucide-react";
import DashboardModuleCard from "@/components/DashboardModuleCard";
import DonutChart from "@/components/graphs/DonutChart";
import GroupedBarGraph from "@/components/graphs/GroupedBarGraph";
import useWorkspacePreferences from "@/hooks/useWorkspacePreferences";
import { formatWorkspaceCurrency } from "@/lib/workspaceLocalization";
import invoicesBannerImage from "@/assets/sales-dashboard-banner.png";
import { getStoredUser } from "@/lib/auth-session";
import UnitScopeSelector, {
  useUnitScopeOptions,
  type UnitScope,
} from "@/components/UnitScopeSelector";
import {
  DashboardBanner,
  DashboardSection,
  DashboardStatTile,
} from "../Administration/AdministrationModuleDashboardShared";
import {
  FinanceDashboardEmpty,
  FinanceDashboardFrame,
  FinanceDashboardLoading,
  financeUnitReads,
  formatDashboardDate,
  numeric,
  prettyLabel,
  rows,
  sumFinanceSummaries,
  tagFinanceRows,
  type FinanceRow,
  type FinanceUnitRead,
} from "./FinanceModuleDashboardShared";
import { isFounderFinanceRole } from "./FinanceManagementWorkspaceDashboard";
import { getClientInvoices } from "@/services/financeOps";

type InvoiceDashboardData = {
  invoices: FinanceRow[];
  summary: FinanceRow;
};

const EMPTY: InvoiceDashboardData = { invoices: [], summary: {} };

async function fetchInvoiceDashboard(read: FinanceUnitRead): Promise<{
  unitName?: string;
  data: InvoiceDashboardData;
  failed: boolean;
}> {
  const scoped = read.workspaceId ? { workspaceId: read.workspaceId } : {};
  const results = await Promise.allSettled([getClientInvoices(scoped)]);
  const result = results[0];
  const payload: FinanceRow =
    result.status === "fulfilled"
      ? (result as PromiseFulfilledResult<any>).value || {}
      : {};
  return {
    unitName: read.unitName,
    failed: result.status === "rejected",
    data: {
      invoices: rows(payload.invoices),
      summary: payload.summary || {},
    },
  };
}

function mergeInvoiceDashboards(
  perUnit: Array<{ unitName?: string; data: InvoiceDashboardData }>,
): InvoiceDashboardData {
  return {
    invoices: perUnit.flatMap((unit) =>
      tagFinanceRows(unit.data.invoices, unit.unitName),
    ),
    summary: sumFinanceSummaries(perUnit.map((unit) => unit.data.summary)),
  };
}

/**
 * Client Invoices (receivables) workspace dashboard.
 *
 * The register is the source of truth for every tile and chart here; nothing
 * is recomputed from income entries, so the dashboard can never disagree with
 * the invoice list it links to.
 */
export default function ClientInvoicesWorkspaceDashboard() {
  const [data, setData] = useState<InvoiceDashboardData>(EMPTY);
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
    Promise.all(reads.map((read) => fetchInvoiceDashboard(read)))
      .then((perUnit) => {
        if (cancelled) return;
        setData(mergeInvoiceDashboards(perUnit));
        if (perUnit.some((unit) => unit.failed)) {
          setLoadError(
            "The invoice register could not be refreshed. Available values are shown below.",
          );
        }
        setIsLoading(false);
      })
      .catch(() => {
        if (cancelled) return;
        setData(EMPTY);
        setLoadError(
          "The invoice register could not be refreshed. Available values are shown below.",
        );
        setIsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [refreshKey, unitScope, isFounder, accessibleUnits.length, activeUnitId]);

  const refresh = useCallback(() => setRefreshKey((value) => value + 1), []);

  const statusSplit = useMemo(() => {
    const count = (status: string) =>
      data.invoices.filter((invoice) => invoice.status === status).length;
    return {
      draft: count("Draft"),
      issued: count("Issued"),
      partiallyPaid: count("Partially Paid"),
      paid: count("Paid"),
      cancelled: count("Cancelled"),
    };
  }, [data.invoices]);

  const byClient = useMemo(() => {
    const map = new Map<string, { name: string; billed: number; collected: number }>();
    data.invoices
      .filter((invoice) => invoice.status !== "Cancelled")
      .forEach((invoice) => {
        const key = String(invoice.customerName || "Customer");
        const entry = map.get(key) || {
          name: key,
          billed: 0,
          collected: 0,
        };
        entry.billed += numeric(invoice.total);
        entry.collected += numeric(invoice.paidAmount);
        map.set(key, entry);
      });
    return [...map.values()]
      .sort((left, right) => right.billed - left.billed)
      .slice(0, 8);
  }, [data.invoices]);

  const openInvoices = useMemo(
    () =>
      [...data.invoices]
        .filter(
          (invoice) =>
            invoice.status !== "Draft" &&
            invoice.status !== "Cancelled" &&
            invoice.status !== "Paid" &&
            numeric(invoice.balance) > 0.005,
        )
        .sort(
          (left, right) =>
            new Date(String(left.dueDate || 0)).getTime() -
            new Date(String(right.dueDate || 0)).getTime(),
        )
        .slice(0, 10),
    [data.invoices],
  );

  const chartOptions = {
    chart: { toolbar: { show: false }, fontFamily: "Poppins, sans-serif" },
    colors: ["#2563EB", "#10B981"],
    dataLabels: { enabled: false },
    grid: { borderColor: "#E2E8F0", strokeDashArray: 4 },
    plotOptions: { bar: { borderRadius: 5, columnWidth: "46%" } },
    xaxis: {
      categories: byClient.map((client) => client.name),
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
        title="Client Invoices"
        description="Numbered receivables with tax, ageing and a collections ledger that posts to the books as cash actually arrives."
        tags={["Receivables", "Ageing", "Collections", "GST Invoices"]}
        image={invoicesBannerImage}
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
        <div className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <DashboardStatTile
            icon={<FileText size={20} />}
            label="Total Invoices"
            value={numeric(data.summary.total)}
            sub={`${statusSplit.draft} still in draft`}
            tone="blue"
          />
          <DashboardStatTile
            icon={<Receipt size={20} />}
            label="Total Billed"
            value={money(numeric(data.summary.totalInvoiced))}
            sub="Issued invoices, excluding cancelled"
            tone="violet"
          />
          <DashboardStatTile
            icon={<CheckCircle2 size={20} />}
            label="Collected"
            value={money(numeric(data.summary.collected))}
            sub="Posted to the income ledger"
            tone="green"
          />
          <DashboardStatTile
            icon={<Wallet size={20} />}
            label="Outstanding AR"
            value={money(numeric(data.summary.outstanding))}
            sub={`${openInvoices.length} invoices still open`}
            tone={numeric(data.summary.outstanding) ? "amber" : "green"}
          />
          <DashboardStatTile
            icon={<AlertTriangle size={20} />}
            label="Overdue Invoices"
            value={numeric(data.summary.overdueCount)}
            sub={money(numeric(data.summary.overdueAmount))}
            tone={numeric(data.summary.overdueCount) ? "rose" : "green"}
          />
          <DashboardStatTile
            icon={<Clock size={20} />}
            label="Draft Invoices"
            value={statusSplit.draft}
            sub="Prepared but not issued to the customer"
            tone={statusSplit.draft ? "amber" : "green"}
          />
          <DashboardStatTile
            icon={<TrendingUp size={20} />}
            label="Partially Collected"
            value={statusSplit.partiallyPaid}
            sub="Part payments awaiting the balance"
            tone={statusSplit.partiallyPaid ? "cyan" : "green"}
          />
          <DashboardStatTile
            icon={<Users size={20} />}
            label="Customers Billed"
            value={byClient.length}
            sub="Distinct customers on this register view"
            tone="slate"
          />
        </div>
      )}

      <div className="mb-6">
        <p className="text-sm font-pmedium text-slate-900">
          Client Invoices modules
        </p>
        <p className="mt-1 text-[10px] text-slate-500">
          The register opens filtered to what the card is about.
        </p>
        <div className="mt-3 grid w-full grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          <DashboardModuleCard
            icon={<Receipt size={19} />}
            title="Invoice Register"
            route="/department-accesses/finance-department/client-invoices/register"
            description="Create, issue and collect numbered invoices with tax"
            color="#2563EB"
          />
          <DashboardModuleCard
            icon={<AlertTriangle size={19} />}
            title="Overdue Follow-ups"
            route="/department-accesses/finance-department/client-invoices/overdue"
            description="Invoices past their due date, ready for a chase"
            color="#EF4444"
          />
          <DashboardModuleCard
            icon={<Clock size={19} />}
            title="Draft Invoices"
            route="/department-accesses/finance-department/client-invoices/drafts"
            description="Finish and issue invoices that are still drafts"
            color="#F59E0B"
          />
        </div>
      </div>

      {!isLoading ? (
        <>
          <div className="mb-4 grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)]">
            <DashboardSection
              title="Billed versus collected"
              subtitle="The eight largest customers by billed value."
            >
              {byClient.length ? (
                <GroupedBarGraph
                  options={chartOptions}
                  series={[
                    {
                      name: "Billed",
                      data: byClient.map((client) => client.billed),
                    },
                    {
                      name: "Collected",
                      data: byClient.map((client) => client.collected),
                    },
                  ]}
                />
              ) : (
                <FinanceDashboardEmpty>
                  No invoice has been raised yet.
                </FinanceDashboardEmpty>
              )}
            </DashboardSection>
            <DashboardSection
              title="Invoice status"
              subtitle="Every invoice on the register grouped by its current state."
            >
              {data.invoices.length ? (
                <DonutChart
                  centerLabel="Invoices"
                  labels={[
                    "Paid",
                    "Partially paid",
                    "Issued",
                    "Draft",
                    "Cancelled",
                  ]}
                  series={[
                    statusSplit.paid,
                    statusSplit.partiallyPaid,
                    statusSplit.issued,
                    statusSplit.draft,
                    statusSplit.cancelled,
                  ]}
                  colors={[
                    "#10B981",
                    "#2563EB",
                    "#F59E0B",
                    "#94A3B8",
                    "#EF4444",
                  ]}
                  tooltipValue={[
                    `${statusSplit.paid} invoices`,
                    `${statusSplit.partiallyPaid} invoices`,
                    `${statusSplit.issued} invoices`,
                    `${statusSplit.draft} invoices`,
                    `${statusSplit.cancelled} invoices`,
                  ]}
                  wrapLabels
                />
              ) : (
                <FinanceDashboardEmpty>
                  No invoice is recorded yet.
                </FinanceDashboardEmpty>
              )}
            </DashboardSection>
          </div>
          <DashboardSection
            title="Overdue and upcoming invoices"
            subtitle="Open invoices ordered by due date, with the balance still to collect."
            bodyClassName="max-h-[420px] overflow-y-auto p-0"
          >
            {openInvoices.length ? (
              <table className="w-full table-fixed border-collapse text-left">
                <thead className="sticky top-0 z-10 bg-slate-50 text-[9px] uppercase tracking-[0.08em] text-slate-500">
                  <tr>
                    <th className="w-[20%] px-5 py-3">Invoice</th>
                    <th className="w-[26%] px-3 py-3">Customer</th>
                    <th className="w-[18%] px-3 py-3">Due date</th>
                    <th className="w-[16%] px-3 py-3">Balance</th>
                    <th className="w-[20%] px-3 py-3 text-center">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {openInvoices.map((invoice, index) => (
                    <tr
                      key={invoice.id || invoice.invoiceNumber || index}
                      className="bg-white text-[11px] text-slate-600"
                    >
                      <td className="truncate px-5 py-3 font-pmedium text-slate-900">
                        {invoice.invoiceNumber || "—"}
                      </td>
                      <td className="truncate px-3 py-3">
                        {invoice.customerName || "Customer"}
                      </td>
                      <td className="truncate px-3 py-3">
                        {formatDashboardDate(invoice.dueDate)}
                      </td>
                      <td className="truncate px-3 py-3 font-pmedium text-slate-900">
                        {money(numeric(invoice.balance))}
                      </td>
                      <td className="px-3 py-3 text-center">
                        <span
                          className={`rounded-full px-2 py-1 text-[9px] ${
                            invoice.isOverdue
                              ? "bg-rose-50 text-rose-700"
                              : invoice.status === "Partially Paid"
                                ? "bg-indigo-50 text-indigo-700"
                                : "bg-amber-50 text-amber-700"
                          }`}
                        >
                          {prettyLabel(
                            invoice.isOverdue
                              ? "Overdue"
                              : invoice.status || "Issued",
                          )}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <FinanceDashboardEmpty>
                Nothing to chase. Every issued invoice is collected.
              </FinanceDashboardEmpty>
            )}
          </DashboardSection>
        </>
      ) : null}
    </FinanceDashboardFrame>
  );
}
