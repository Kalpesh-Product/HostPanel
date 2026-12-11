import { useEffect, useMemo, useState, type ReactNode } from "react";
import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  Clock,
  CreditCard,
  ShieldCheck,
  Users,
} from "lucide-react";
import PageFrame from "../../../components/Pages/PageFrame";
import MetricCardGrid, {
  type MetricCard,
} from "../../../components/page/MetricCardGrid";
import ModuleGridSection from "../../../components/page/ModuleGridSection";
import DonutChart from "@/pages/Dashboard/FrontendDashboard/dashboard/InsightDonutChart";
import GroupedBarGraph from "../../../components/graphs/GroupedBarGraph";
import virtualOfficeBannerImage from "../../../assets/coworking-banner.jpg";
import useWorkspacePreferences from "../../../hooks/useWorkspacePreferences";
import { formatWorkspaceCurrency } from "../../../lib/workspaceLocalization";
import { getVirtualOffices } from "../../../services/virtual-offices";
import UnitScopeSelector from "../../../components/UnitScopeSelector";
import useUnitReadScope from "../../../hooks/useUnitReadScope";
import { tagUnitRows } from "../../../utils/unitScopeReads";

type PaymentRecord = {
  amount?: number;
  status?: string;
  paymentDate?: string;
  periodStart?: string;
};

type VirtualOfficeRecord = {
  _id?: string;
  recordId?: string;
  recordCode?: string;
  clientName?: string;
  brandName?: string;
  status?: string;
  rentStatus?: string;
  monthlyRent?: number;
  termEnd?: string;
  paymentRecords?: PaymentRecord[];
};

type SummaryRecord = { total?: number; active?: number; overdue?: number; pending?: number };

const DONUT_PALETTE = ["#1E3D73", "#2563EB", "#3b82f6", "#60a5fa", "#93c5fd", "#64748B"];

const dateLabel = (value?: string) => {
  if (!value) return "Not recorded";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Not recorded";
  return date.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
};

const companyName = (record: VirtualOfficeRecord) => record.clientName || record.brandName || "Unnamed company";

function Empty({ children }: { children: ReactNode }) {
  return (
    <div className="flex h-[320px] items-center justify-center px-6 text-center text-[11px] text-[#7B89A6]">
      {children}
    </div>
  );
}

function ChartCard({
  title,
  subtitle,
  dataTour,
  bodyClassName = "p-5",
  children,
}: {
  title: string;
  subtitle?: string;
  dataTour?: string;
  bodyClassName?: string;
  children: ReactNode;
}) {
  return (
    <div
      data-tour={dataTour}
      className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)]"
    >
      <div className="border-b border-slate-100 px-5 py-4">
        <h2 className="text-[11px] font-pmedium uppercase tracking-[0.08em] text-[#1E3D73]">{title}</h2>
        {subtitle ? <p className="mt-1 text-[11px] text-slate-500">{subtitle}</p> : null}
      </div>
      <div className={bodyClassName}>{children}</div>
    </div>
  );
}

export default function VirtualOfficesDashboard() {
  const workspacePreferences = useWorkspacePreferences();
  const currency = (value: number) =>
    formatWorkspaceCurrency(Math.round(Number(value || 0)), workspacePreferences.currency, { maximumFractionDigits: 0 });

  const [records, setRecords] = useState<VirtualOfficeRecord[]>([]);
  const [summary, setSummary] = useState<SummaryRecord>({});
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  const { unitScope, setUnitScope, isFounder, reads } = useUnitReadScope();

  useEffect(() => {
    let cancelled = false;
    setIsLoading(true);
    Promise.allSettled(
      reads.map((read) =>
        getVirtualOffices({
          page: 1,
          limit: 200,
          ...(read.workspaceId ? { workspaceId: String(read.workspaceId) } : {}),
        }),
      ),
    )
      .then((results) => {
        if (cancelled) return;
        const rows: VirtualOfficeRecord[] = [];
        const summaryTotals: SummaryRecord = {};
        results.forEach((result, index) => {
          if (result.status !== "fulfilled") return;
          const payload = result.value?.data || {};
          rows.push(...tagUnitRows(Array.isArray(payload.records) ? payload.records : [], reads[index]?.unitName));
          Object.entries(payload.summary || {}).forEach(([key, value]) => {
            summaryTotals[key as keyof SummaryRecord] =
              Number(summaryTotals[key as keyof SummaryRecord] || 0) + Number(value || 0);
          });
        });
        setRecords(rows);
        setSummary(summaryTotals);
        setLoadError(
          results.some((result) => result.status === "rejected")
            ? "Virtual office records could not be loaded."
            : "",
        );
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [unitScope, isFounder, reads.length]);

  const paymentLedger = useMemo(
    () =>
      records.flatMap((record) =>
        (Array.isArray(record.paymentRecords) ? record.paymentRecords : []).map((payment) => ({
          ...payment,
          companyName: companyName(record),
        })),
      ),
    [records],
  );

  const collectionStats = useMemo(() => {
    const paid = paymentLedger.filter((payment) => payment.status === "Paid");
    const pendingOrOverdue = paymentLedger.filter((payment) => payment.status === "Pending" || payment.status === "Overdue");
    return {
      totalCollected: paid.reduce((sum, payment) => sum + Number(payment.amount || 0), 0),
      paidCount: paid.length,
      pendingCount: pendingOrOverdue.length,
    };
  }, [paymentLedger]);

  const monthLabels = useMemo(() => {
    const anchor = new Date();
    return Array.from({ length: 12 }, (_, index) => {
      const date = new Date(anchor.getFullYear(), anchor.getMonth() - (11 - index), 1);
      return date.toLocaleDateString("en-US", { month: "short" });
    });
  }, []);

  const monthlyCollected = useMemo(() => {
    const anchor = new Date();
    const counts = new Array(12).fill(0);
    paymentLedger.forEach((payment) => {
      if (payment.status !== "Paid") return;
      const date = new Date(String(payment.paymentDate || payment.periodStart || ""));
      if (Number.isNaN(date.getTime())) return;
      const difference = (anchor.getFullYear() - date.getFullYear()) * 12 + anchor.getMonth() - date.getMonth();
      const index = 11 - difference;
      if (index >= 0 && index < 12) counts[index] += Number(payment.amount || 0);
    });
    return counts;
  }, [paymentLedger]);

  const rentStatusBreakdown = useMemo(() => {
    const buckets = { Active: 0, Overdue: 0, Pending: 0, Cancelled: 0 };
    records.forEach((record) => {
      const status = record.rentStatus as keyof typeof buckets;
      if (status && status in buckets) buckets[status] += 1;
    });
    return Object.entries(buckets).filter(([, value]) => value > 0);
  }, [records]);

  const recordStatusBreakdown = useMemo(() => {
    const buckets = { Onboarding: 0, Onboarded: 0, Active: 0, "Expiring Soon": 0, Expired: 0, Cancelled: 0 };
    records.forEach((record) => {
      const status = record.status as keyof typeof buckets;
      if (status && status in buckets) buckets[status] += 1;
    });
    return Object.entries(buckets).filter(([, value]) => value > 0);
  }, [records]);

  const upcomingRenewals = useMemo(
    () =>
      records
        .filter((record) => record.status === "Expiring Soon" || record.status === "Expired")
        .sort((left, right) => new Date(left.termEnd || 0).getTime() - new Date(right.termEnd || 0).getTime())
        .slice(0, 8),
    [records],
  );

  const totalCompanies = summary.total ?? records.length;
  const share = (value: number, total: number) =>
    total ? Math.round((value / total) * 100) : 0;
  const paymentCount =
    collectionStats.paidCount + collectionStats.pendingCount;

  const metricCards: MetricCard[] = [
    {
      label: "Total companies",
      value: totalCompanies,
      note: "Every onboarded virtual-office company",
      badge: `${summary.active ?? 0} active`,
      progress: share(summary.active ?? 0, totalCompanies),
      icon: Building2,
      tone: "blue",
    },
    {
      label: "Active rents",
      value: summary.active ?? 0,
      note: "Companies currently on an active rent",
      badge: "Running",
      progress: share(summary.active ?? 0, totalCompanies),
      icon: ShieldCheck,
      tone: "emerald",
    },
    {
      label: "Overdue rents",
      value: summary.overdue ?? 0,
      note: "Rent cycles past due",
      badge: summary.overdue ? "Action" : "Clear",
      progress: share(summary.overdue ?? 0, totalCompanies),
      icon: AlertTriangle,
      tone: "rose",
    },
    {
      label: "Pending onboarding",
      value: summary.pending ?? 0,
      note: "Companies yet to complete onboarding",
      badge: summary.pending ? "Waiting" : "Clear",
      progress: share(summary.pending ?? 0, totalCompanies),
      icon: Users,
      tone: "amber",
    },
    {
      label: "Rent collected",
      value: currency(collectionStats.totalCollected),
      note: `${collectionStats.paidCount} payment records marked paid`,
      badge: "Collected",
      progress: share(collectionStats.paidCount, paymentCount),
      icon: CheckCircle2,
      tone: "violet",
    },
    {
      label: "Pending / overdue payments",
      value: collectionStats.pendingCount,
      note: "Payment records awaiting collection",
      badge: collectionStats.pendingCount ? "To collect" : "Clear",
      progress: share(collectionStats.pendingCount, paymentCount),
      icon: Clock,
      tone: "cyan",
    },
  ];

  const trendChartOptions = {
    chart: { toolbar: { show: false }, fontFamily: "Poppins-SemiBold" },
    plotOptions: { bar: { borderRadius: 4, columnWidth: "44%" } },
    dataLabels: { enabled: false },
    grid: { borderColor: "#EEF2F7" },
    xaxis: { categories: monthLabels },
    colors: ["#1E3D73"],
    stroke: { show: true, width: 2, colors: ["transparent"] },
    tooltip: { theme: "light", y: { formatter: (value: number) => currency(value) } },
    yaxis: { labels: { formatter: (value: number) => currency(value) } },
  };

  return (
    <div className="min-h-full font-pmedium text-[12px] text-slate-900">
      <PageFrame>
        <div
          data-tour="vo-dashboard-banner"
          className="relative mb-6 overflow-hidden rounded-xl border border-blue-100 bg-white shadow-[0_12px_30px_rgba(37,99,235,0.1)]"
        >
          <div className="relative h-44 w-full sm:h-[12rem]">
            <img
              src={virtualOfficeBannerImage}
              alt=""
              aria-hidden="true"
              className="absolute inset-y-0 right-0 h-full w-full object-cover object-center sm:w-[64%]"
              style={{
                WebkitMaskImage: "linear-gradient(to right, transparent 0%, black 22%, black 100%)",
                maskImage: "linear-gradient(to right, transparent 0%, black 22%, black 100%)",
              }}
            />
            <div
              aria-hidden="true"
              className="absolute inset-0 overflow-hidden bg-gradient-to-br from-[#2563EB]/45 via-[#3b82f6]/25 to-[#60a5fa]/15"
            >
              <div className="absolute -right-10 -top-10 h-44 w-44 rounded-full bg-white/15 blur-3xl" />
            </div>
            <div
              aria-hidden="true"
              className="absolute inset-y-0 left-0 w-full bg-white/90 sm:w-[66%]"
              style={{
                WebkitMaskImage: "linear-gradient(to right, black 0%, black 76%, transparent 100%)",
                maskImage: "linear-gradient(to right, black 0%, black 76%, transparent 100%)",
              }}
            />
            {isFounder ? (
              <div className="absolute right-4 top-4 z-10" data-tour="sales-virtual-offices-unit-scope">
                <UnitScopeSelector value={unitScope} onChange={setUnitScope} variant="banner" />
              </div>
            ) : null}
            <div className="absolute inset-y-0 left-0 flex w-full flex-col justify-center gap-2.5 px-6 py-6 sm:w-[58%]">
              <h1 className="flex flex-wrap items-baseline gap-x-2 gap-y-1 text-[22px] font-pbold uppercase leading-[0.95] tracking-tight sm:text-[28px]">
                <span className="text-primary">Virtual Offices</span> <span className="text-accent">Dashboard</span>
              </h1>
              <p className="max-w-sm text-[11px] font-pmedium leading-5 text-slate-500">
                Onboarding, rent status, and collections across every virtual-office company.
              </p>
              <div className="mt-1 flex flex-wrap gap-1.5">
                {["Companies", "Rent", "Collections", "Renewals"].map((tag) => (
                  <span key={tag} className="rounded-full border border-blue-100 bg-blue-50 px-2.5 py-1 text-[9px] font-pmedium uppercase tracking-[0.06em] text-blue-600">
                    {tag}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>

        {loadError ? (
          <div className="mb-4 flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-[11px] font-pmedium text-amber-800">
            <AlertTriangle size={16} />
            {loadError}
          </div>
        ) : null}

        {isLoading ? (
          <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-3">
            {Array.from({ length: 6 }, (_, key) => (
              <div key={key} className="h-[112px] animate-pulse rounded-2xl bg-slate-100" />
            ))}
          </div>
        ) : (
          <div className="mb-6">
            <MetricCardGrid
              tourId="vo-dashboard-stats"
              columns={3}
              cards={metricCards}
            />
          </div>
        )}

        <div className="mb-6">
          <ModuleGridSection
            tourId="vo-dashboard-modules"
            title="Manage virtual offices"
            description="Open the full company list or the rent collections ledger."
            columns={2}
            items={[
              {
                icon: <Building2 size={19} />,
                title: "Virtual Office Companies",
                route: "/department-accesses/sales-department/virtual-offices/list",
                state: { tab: "companies" },
                description: "Onboard and manage companies",
                color: "#2563EB",
                meta: `${totalCompanies} companies`,
              },
              {
                icon: <CreditCard size={19} />,
                title: "Rent Collections & Payments",
                route: "/department-accesses/sales-department/virtual-offices/list",
                state: { tab: "collections" },
                description: "Record and track rent payments",
                color: "#7C3AED",
                meta: `${collectionStats.pendingCount} pending`,
              },
            ]}
          />
        </div>

        {!isLoading ? (
          <>
            <div className="mb-4 grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
              <ChartCard dataTour="vo-dashboard-rent-trend" title="Monthly Rent Collected" subtitle="Payments marked Paid over the last 12 calendar months.">
                <GroupedBarGraph options={trendChartOptions} series={[{ name: "Collected rent", data: monthlyCollected }]} />
              </ChartCard>
              <ChartCard dataTour="vo-dashboard-rent-status" title="Rent Status" subtitle="Every company grouped by current rent status.">
                {rentStatusBreakdown.length ? (
                  <DonutChart
                    centerLabel="Companies"
                    labels={rentStatusBreakdown.map(([label]) => label)}
                    series={rentStatusBreakdown.map(([, value]) => value)}
                    colors={DONUT_PALETTE.slice(0, rentStatusBreakdown.length)}
                    tooltipValue={rentStatusBreakdown.map(([, value]) => `${value} companies`)}
                  />
                ) : (
                  <Empty>No rent-status data is available yet.</Empty>
                )}
              </ChartCard>
            </div>

            <div className="mb-4 grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)]">
              <ChartCard dataTour="vo-dashboard-record-status" title="Record Status" subtitle="Every company grouped by onboarding/lifecycle status.">
                {recordStatusBreakdown.length ? (
                  <DonutChart
                    centerLabel="Companies"
                    labels={recordStatusBreakdown.map(([label]) => label)}
                    series={recordStatusBreakdown.map(([, value]) => value)}
                    colors={DONUT_PALETTE.slice(0, recordStatusBreakdown.length)}
                    tooltipValue={recordStatusBreakdown.map(([, value]) => `${value} companies`)}
                    wrapLabels
                  />
                ) : (
                  <Empty>No record-status data is available yet.</Empty>
                )}
              </ChartCard>
              <ChartCard dataTour="vo-dashboard-renewals" title="Upcoming Renewals" subtitle="Companies expiring soon or already expired, soonest first." bodyClassName="">
                {upcomingRenewals.length ? (
                  <div className="max-h-[360px] overflow-auto">
                    <table className="w-full min-w-[640px] border-collapse text-left">
                      <thead className="sticky top-0 z-10 bg-slate-50 text-[10px] font-pmedium uppercase tracking-[0.06em] text-slate-500">
                        <tr>
                          <th className="px-5 py-3">Company</th>
                          <th className="px-4 py-3">Term end</th>
                          <th className="px-4 py-3">Monthly rent</th>
                          <th className="px-5 py-3">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {upcomingRenewals.map((record, index) => (
                          <tr key={record._id || record.recordId || index} className="text-[11px] font-pmedium text-slate-600 transition hover:bg-blue-50/30">
                            <td className="px-5 py-3 text-slate-900">{companyName(record)}</td>
                            <td className="px-4 py-3">{dateLabel(record.termEnd)}</td>
                            <td className="px-4 py-3">{currency(record.monthlyRent || 0)}</td>
                            <td className="px-5 py-3">
                              <span className="rounded-md bg-amber-50 px-2 py-1 text-[9px] font-pmedium text-amber-700">{record.status}</span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div className="px-5 py-12 text-center text-[11px] font-pmedium text-slate-500">No renewals are due right now.</div>
                )}
              </ChartCard>
            </div>
          </>
        ) : null}
      </PageFrame>
    </div>
  );
}
