import { useMemo, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { useSelector } from "react-redux";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Globe,
  Magnet,
  ShieldCheck,
  Target,
} from "lucide-react";
import PageShell from "../../../components/page/PageShell";
import HeroBanner from "../../../components/page/HeroBanner";
import MetricCardGrid, { type MetricCard } from "../../../components/page/MetricCardGrid";
import ModuleGridSection, { type ModuleGridItem } from "../../../components/page/ModuleGridSection";
import DonutChart from "@/pages/Dashboard/FrontendDashboard/dashboard/InsightDonutChart";
import GroupedBarGraph from "../../../components/graphs/GroupedBarGraph";
import salesBannerImage from "../../../assets/sales-dashboard-banner.webp";
import useAxiosPrivate from "../../../hooks/useAxiosPrivate";
import useAuth from "../../../hooks/useAuth";

const DONUT_PALETTE = ["#2563EB", "#7C3AED", "#F59E0B", "#10B981", "#EF4444", "#64748B"];

const normalize = (value: unknown) =>
  String(value || "").trim().toLowerCase();

const readableLabel = (value?: string) =>
  String(value || "Pending")
    .replace(/_/g, " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());

const dateLabel = (value?: unknown) => {
  if (!value) return "Not recorded";
  const date = new Date(String(value));
  if (Number.isNaN(date.getTime())) return "Not recorded";
  return date.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

// Website leads are constrained to "Pending"/"Closed" (see CompanyLeads'
// HOST_PANEL_STATUSES); Nomads leads use a free-form status string. Bucket
// both the same way so the dashboard's pending/closed tiles agree with the
// All Leads table regardless of which source a lead came from.
const isPendingStatus = (status?: string) => {
  const value = normalize(status);
  return !value || value.includes("pending") || value.includes("new");
};
const isClosedStatus = (status?: string) => {
  const value = normalize(status);
  return (
    value.includes("closed") ||
    value.includes("convert") ||
    value.includes("won")
  );
};

const statusTone = (status?: string) => {
  if (isClosedStatus(status)) return "bg-emerald-50 text-emerald-700";
  if (isPendingStatus(status)) return "bg-amber-50 text-amber-700";
  return "bg-blue-50 text-blue-700";
};

const leadTypeTone = (type?: string) =>
  type === "Nomads" ? "bg-purple-50 text-purple-700" : "bg-blue-50 text-blue-700";

const share = (value: number, total: number) =>
  total ? Math.round((value / total) * 100) : 0;

function Empty({ children }: { children: ReactNode }) {
  return (
    <div className="flex h-[280px] items-center justify-center px-6 text-center text-[11px] text-[#7B89A6]">
      {children}
    </div>
  );
}

function ChartCard({
  title,
  subtitle,
  action,
  bodyClassName = "p-3 sm:p-5",
  dataTour,
  children,
}: {
  title: string;
  subtitle?: string;
  action?: ReactNode;
  bodyClassName?: string;
  dataTour?: string;
  children: ReactNode;
}) {
  return (
    <div
      data-tour={dataTour}
      className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)]"
    >
      <div className="flex items-start justify-between gap-3 border-b border-slate-100 px-4 py-3 sm:px-5 sm:py-4">
        <div className="min-w-0">
          <h2 className="text-[11px] font-pmedium uppercase tracking-[0.08em] text-[#1E3D73]">
            {title}
          </h2>
          {subtitle ? (
            <p className="mt-1 text-[11px] text-slate-500">{subtitle}</p>
          ) : null}
        </div>
        {action ?? null}
      </div>
      <div className={bodyClassName}>{children}</div>
    </div>
  );
}

function RecordCountChip({ count }: { count: number }) {
  return (
    <span className="shrink-0 rounded-md bg-blue-50 px-2.5 py-1 text-[10px] font-pmedium text-blue-700">
      {count} records
    </span>
  );
}

const AllLeadsDashboard = () => {
  const axiosPrivate = useAxiosPrivate();
  const { auth } = useAuth();
  const user = auth?.user;
  const selectedCompany = useSelector(
    (state: { company?: { selectedCompany?: { companyId?: string; workspaceId?: string } } }) =>
      state.company?.selectedCompany,
  );

  const companyId = String(selectedCompany?.companyId || user?.companyId || "");
  const workspaceId = String(
    selectedCompany?.workspaceId ||
      user?.primaryWorkspace ||
      (user?.workspaceMembership as { workspace?: string } | undefined)?.workspace ||
      user?.workspaceId ||
      "",
  );

  // Same query key/shape CompanyLeads uses for leadScope="all" — fetches
  // website and nomads leads in parallel and tags each with _leadType, so
  // this dashboard's counts always agree with the All Leads table.
  const { data: leads = [], isPending, isError } = useQuery({
    queryKey: ["leadCompany", "all", companyId, workspaceId],
    enabled: Boolean(companyId || workspaceId),
    queryFn: async () => {
      const [websiteRes, nomadsRes] = await Promise.all([
        axiosPrivate.get("/api/leads/get-leads", {
          params: { companyId, workspaceId, leadScope: "website" },
          headers: { "Cache-Control": "no-cache" },
        }),
        axiosPrivate.get("/api/leads/get-leads", {
          params: { companyId, workspaceId, leadScope: "nomads" },
          headers: { "Cache-Control": "no-cache" },
        }),
      ]);
      const websiteLeads = (Array.isArray(websiteRes?.data) ? websiteRes.data : []).map(
        (lead: any) => ({ ...lead, _leadType: "Website" }),
      );
      const nomadsLeads = (Array.isArray(nomadsRes?.data) ? nomadsRes.data : []).map(
        (lead: any) => ({ ...lead, _leadType: "Nomads" }),
      );
      return [...websiteLeads, ...nomadsLeads];
    },
  });

  const stats = useMemo(() => {
    const websiteLeads = leads.filter((lead: any) => lead._leadType === "Website");
    const nomadsLeads = leads.filter((lead: any) => lead._leadType === "Nomads");
    const pending = leads.filter((lead: any) => isPendingStatus(lead.hostPanelStatus)).length;
    const closed = leads.filter((lead: any) => isClosedStatus(lead.hostPanelStatus)).length;
    const conversionRate = leads.length ? Math.round((closed / leads.length) * 100) : 0;

    return {
      total: leads.length,
      website: websiteLeads.length,
      nomads: nomadsLeads.length,
      pending,
      closed,
      conversionRate,
    };
  }, [leads]);

  const sourceMix = useMemo(() => {
    const buckets: Record<string, number> = {};
    leads.forEach((lead: any) => {
      const label = lead._leadType || "Website";
      buckets[label] = (buckets[label] || 0) + 1;
    });
    return Object.entries(buckets);
  }, [leads]);

  const statusBreakdown = useMemo(() => {
    const buckets: Record<string, number> = {};
    leads.forEach((lead: any) => {
      const label = isClosedStatus(lead.hostPanelStatus)
        ? "Closed"
        : isPendingStatus(lead.hostPanelStatus)
          ? "Pending"
          : readableLabel(lead.hostPanelStatus);
      buckets[label] = (buckets[label] || 0) + 1;
    });
    return Object.entries(buckets).sort((left, right) => right[1] - left[1]);
  }, [leads]);

  const monthLabels = useMemo(() => {
    const anchor = new Date();
    return Array.from({ length: 12 }, (_, index) => {
      const date = new Date(anchor.getFullYear(), anchor.getMonth() - (11 - index), 1);
      return date.toLocaleDateString("en-US", { month: "short" });
    });
  }, []);

  const monthlyLeadsBySource = useMemo(() => {
    const anchor = new Date();
    const website = new Array(12).fill(0);
    const nomads = new Array(12).fill(0);
    leads.forEach((lead: any) => {
      const created = new Date(String(lead.recievedDate || lead.receivedDate || lead.createdAt || ""));
      if (Number.isNaN(created.getTime())) return;
      const difference =
        (anchor.getFullYear() - created.getFullYear()) * 12 + anchor.getMonth() - created.getMonth();
      const index = 11 - difference;
      if (index < 0 || index >= 12) return;
      if (lead._leadType === "Nomads") nomads[index] += 1;
      else website[index] += 1;
    });
    return { website, nomads };
  }, [leads]);

  const recentLeads = useMemo(
    () =>
      [...leads]
        .sort(
          (left: any, right: any) =>
            new Date(String(right.recievedDate || right.receivedDate || right.createdAt || 0)).getTime() -
            new Date(String(left.recievedDate || left.receivedDate || left.createdAt || 0)).getTime(),
        )
        .slice(0, 8),
    [leads],
  );

  const chartOptions = {
    chart: { toolbar: { show: false }, fontFamily: "Poppins-SemiBold" },
    plotOptions: { bar: { borderRadius: 4, columnWidth: "55%" } },
    dataLabels: { enabled: false },
    grid: { borderColor: "#EEF2F7" },
    xaxis: { categories: monthLabels },
    colors: ["#2563EB", "#7C3AED"],
    stroke: { show: true, width: 2, colors: ["transparent"] },
    tooltip: { theme: "light" },
  };

  const isLoading = isPending;

  const metricCards: MetricCard[] = [
    {
      label: "Total leads",
      value: stats.total,
      note: "Website and Nomads combined",
      badge: "All sources",
      progress: stats.total ? 100 : 0,
      icon: Target,
      tone: "blue",
    },
    {
      label: "Website leads",
      value: stats.website,
      note: `From your published website`,
      badge: `${share(stats.website, stats.total)}%`,
      progress: share(stats.website, stats.total),
      icon: Globe,
      tone: "cyan",
    },
    {
      label: "Nomads leads",
      value: stats.nomads,
      note: "From your Nomads listings",
      badge: `${share(stats.nomads, stats.total)}%`,
      progress: share(stats.nomads, stats.total),
      icon: ShieldCheck,
      tone: "violet",
    },
    {
      label: "Pending",
      value: stats.pending,
      note: "Leads awaiting follow-up",
      badge: stats.pending ? "Needs action" : "Clear",
      progress: share(stats.pending, stats.total),
      icon: Clock,
      tone: "amber",
    },
    {
      label: "Closed / converted",
      value: stats.closed,
      note: "Marked closed or converted",
      badge: stats.closed ? "Done" : "None",
      progress: share(stats.closed, stats.total),
      icon: CheckCircle2,
      tone: "emerald",
    },
    {
      label: "Conversion rate",
      value: `${stats.conversionRate}%`,
      note: `${stats.closed} of ${stats.total} leads closed`,
      badge: "Closed vs total",
      progress: stats.conversionRate,
      icon: Magnet,
      tone: "rose",
    },
  ];

  const modules: ModuleGridItem[] = [
    {
      icon: <Target size={19} />,
      title: "All Leads",
      route: "/key-apps/all-leads/list",
      description: "Website and Nomads enquiries in one combined table",
      color: "#2563EB",
      meta: `${stats.total} leads combined`,
      state: { fromSection: "all-leads" },
    },
  ];

  return (
    <PageShell>
      <HeroBanner
        tourId="al-dashboard-banner"
        image={salesBannerImage}
        titlePrimary="All Leads"
        titleAccent="Dashboard"
        description="Every enquiry received across your website and Nomads listings, combined in one pipeline view."
        tags={["Website", "Nomads", "Pending", "Closed"]}
      />

      {isError && !isLoading ? (
        <div className="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-[11px] font-pmedium text-amber-800">
          <AlertTriangle size={16} />
          Lead data could not be refreshed just now — existing values may be
          incomplete.
        </div>
      ) : null}

      {isLoading ? (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
          {Array.from({ length: 6 }, (_, key) => (
            <div key={key} className="h-[112px] animate-pulse rounded-2xl bg-slate-100" />
          ))}
        </div>
      ) : (
        <div className="mb-6">
          <MetricCardGrid tourId="al-dashboard-stats" columns={3} cards={metricCards} />
        </div>
      )}

      <ModuleGridSection
        tourId="al-dashboard-modules"
        title="Manage all leads"
        description="Open the combined leads table to review, filter, and follow up on every enquiry."
        items={modules}
      />

      {!isLoading ? (
        <>
          <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
            <ChartCard
              dataTour="al-dashboard-trend"
              title="Monthly Leads Trend"
              subtitle="Website versus Nomads leads received during the last 12 calendar months."
            >
              <GroupedBarGraph
                options={chartOptions}
                series={[
                  { name: "Website", data: monthlyLeadsBySource.website },
                  { name: "Nomads", data: monthlyLeadsBySource.nomads },
                ]}
              />
            </ChartCard>
            <ChartCard dataTour="al-dashboard-source" title="Leads by Source" subtitle="Current split between website and Nomads enquiries.">
              {sourceMix.length ? (
                <DonutChart
                  centerLabel="Leads"
                  labels={sourceMix.map(([label]) => label)}
                  series={sourceMix.map(([, value]) => value)}
                  colors={DONUT_PALETTE.slice(0, sourceMix.length)}
                  tooltipValue={sourceMix.map(([, value]) => `${value} leads`)}
                  wrapLabels
                />
              ) : (
                <Empty>No leads have been recorded yet.</Empty>
              )}
            </ChartCard>
          </div>

          <div className="grid grid-cols-1 gap-4">
            <ChartCard dataTour="al-dashboard-status" title="Status Breakdown" subtitle="All leads grouped by their current follow-up status.">
              {statusBreakdown.length ? (
                <DonutChart
                  centerLabel="Leads"
                  labels={statusBreakdown.map(([label]) => label)}
                  series={statusBreakdown.map(([, value]) => value)}
                  colors={DONUT_PALETTE.slice(0, statusBreakdown.length)}
                  tooltipValue={statusBreakdown.map(([, value]) => `${value} leads`)}
                  wrapLabels
                />
              ) : (
                <Empty>No leads have been recorded yet.</Empty>
              )}
            </ChartCard>
          </div>

          <div className="grid grid-cols-1 gap-4">
            <ChartCard
              dataTour="al-dashboard-recent"
              title="Recent Leads"
              subtitle="The latest enquiries received across website and Nomads listings."
              action={<RecordCountChip count={leads.length} />}
              bodyClassName=""
            >
              {recentLeads.length ? (
                <div className="min-h-[240px] max-h-[360px] overflow-y-auto overflow-x-hidden max-lg:max-h-none max-lg:min-h-0">
                  <table className="phone-cards w-full table-fixed border-collapse text-left">
                    <thead className="sticky top-0 z-10 bg-slate-50 text-[10px] font-pmedium uppercase tracking-[0.06em] text-slate-500">
                      <tr>
                        <th className="w-[28%] px-5 py-3">Lead</th>
                        <th className="w-[16%] px-4 py-3">Source</th>
                        <th className="w-[20%] px-4 py-3">Product</th>
                        <th className="w-[18%] px-4 py-3">Received</th>
                        <th className="w-[18%] px-5 py-3">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {recentLeads.map((lead: any, index: number) => (
                        <tr
                          key={lead._id || `${lead.fullName}-${index}`}
                          className="text-[11px] font-pmedium text-slate-600 transition hover:bg-blue-50/30"
                        >
                          <td data-label="Lead" className="truncate px-5 py-3 text-slate-900">
                            {lead.fullName || "Unnamed lead"}
                          </td>
                          <td data-label="Source" className="truncate px-4 py-3">
                            <span className={`rounded-md px-2 py-1 text-[9px] font-pmedium ${leadTypeTone(lead._leadType)}`}>
                              {lead._leadType || "Website"}
                            </span>
                          </td>
                          <td data-label="Product" className="truncate px-4 py-3">
                            {lead.productType || lead.vertical || "Not recorded"}
                          </td>
                          <td data-label="Received" className="truncate px-4 py-3">
                            {dateLabel(lead.recievedDate || lead.receivedDate || lead.createdAt)}
                          </td>
                          <td data-label="Status" className="truncate px-5 py-3">
                            <span className={`rounded-md px-2 py-1 text-[9px] font-pmedium ${statusTone(lead.hostPanelStatus)}`}>
                              {readableLabel(lead.hostPanelStatus)}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="px-5 py-12 text-center text-[11px] font-pmedium text-slate-500">
                  No leads have been recorded yet.
                </div>
              )}
            </ChartCard>
          </div>
        </>
      ) : null}
    </PageShell>
  );
};

export default AllLeadsDashboard;
