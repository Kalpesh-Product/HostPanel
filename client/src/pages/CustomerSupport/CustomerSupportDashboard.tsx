import { useEffect, useMemo, useState, type ReactNode } from "react";
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Clock3,
  FileCheck2,
  Headphones,
  UserCheck,
} from "lucide-react";
import PageShell from "../../components/page/PageShell";
import HeroBanner from "../../components/page/HeroBanner";
import MetricCardGrid, {
  type MetricCard,
} from "../../components/page/MetricCardGrid";
import ModuleGridSection from "../../components/page/ModuleGridSection";
import DonutChart from "@/pages/Dashboard/FrontendDashboard/dashboard/InsightDonutChart";
import GroupedBarGraph from "../../components/graphs/GroupedBarGraph";
import supportBannerImage from "../../assets/module-banners/customer-support-banner.webp";
import useAxiosPrivate from "../../hooks/useAxiosPrivate";
import { statusPillClass } from "../../lib/status-pill";
import useDashboardAccess from "../../hooks/useDashboardAccess";
import UnitScopeSelector, {
  unitScopeQueryParam,
  useUnitScopeOptions,
  type UnitScope,
} from "../../components/UnitScopeSelector";

type SupportTicketRecord = {
  id?: string;
  ticketId?: string;
  title?: string;
  status?: string;
  requestedAt?: string;
  resolvedAt?: string | null;
  requestedByName?: string;
};

const SUPPORT_TICKETS_API = "/api/tickets/support-tickets";
const DONUT_PALETTE = [
  "#F59E0B",
  "#7C3AED",
  "#2563EB",
  "#EF4444",
  "#10B981",
  "#64748B",
];

const normalize = (value: unknown) =>
  String(value || "")
    .trim()
    .toLowerCase();

const dateLabel = (value?: string | null) => {
  if (!value) return "Not recorded";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Not recorded";
  return date.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

function Empty({ children }: { children: ReactNode }) {
  return (
    <div className="flex h-[320px] items-center justify-center px-6 text-center text-[11px] font-pmedium text-[#7B89A6]">
      {children}
    </div>
  );
}

function ChartCard({
  title,
  subtitle,
  bodyClassName = "p-3 sm:p-5",
  children,
}: {
  title: string;
  subtitle?: string;
  bodyClassName?: string;
  children: ReactNode;
}) {
  return (
    <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
      <div className="border-b border-slate-100 px-4 py-3 sm:px-5 sm:py-4">
        <h2 className="text-[11px] font-pmedium uppercase tracking-[0.08em] text-[#1E3D73]">
          {title}
        </h2>
        {subtitle ? (
          <p className="mt-1 text-[11px] font-pmedium text-slate-500">
            {subtitle}
          </p>
        ) : null}
      </div>
      <div className={bodyClassName}>{children}</div>
    </section>
  );
}

export default function CustomerSupportDashboard() {
  const axios = useAxiosPrivate();
  const { plan, roleBand } = useDashboardAccess();
  const { canSwitch: canSwitchUnits } = useUnitScopeOptions();
  const canSelectUnit =
    plan !== "basic" &&
    (roleBand === "owner" || roleBand === "super_admin") &&
    canSwitchUnits;
  const [unitScope, setUnitScope] = useState<UnitScope>("current");
  const [raisedTickets, setRaisedTickets] = useState<SupportTicketRecord[]>([]);
  const [resolvedTickets, setResolvedTickets] = useState<SupportTicketRecord[]>(
    [],
  );
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  useEffect(() => {
    let cancelled = false;
    setIsLoading(true);

    axios
      .get(SUPPORT_TICKETS_API, {
        params: canSelectUnit ? unitScopeQueryParam(unitScope) : undefined,
      })
      .then((response) => {
        if (cancelled) return;
        const payload = response?.data?.data || {};
        setRaisedTickets(Array.isArray(payload.raised) ? payload.raised : []);
        setResolvedTickets(
          Array.isArray(payload.history) ? payload.history : [],
        );
        setLoadError("");
      })
      .catch(() => {
        if (cancelled) return;
        setRaisedTickets([]);
        setResolvedTickets([]);
        setLoadError("Customer Support data could not be refreshed.");
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [axios, canSelectUnit, unitScope]);

  const allTickets = useMemo(
    () => [...raisedTickets, ...resolvedTickets],
    [raisedTickets, resolvedTickets],
  );

  const stats = useMemo(() => {
    const count = (statuses: string[]) =>
      allTickets.filter((ticket) => statuses.includes(normalize(ticket.status)))
        .length;

    return {
      total: allTickets.length,
      raised: count(["open", "pending"]),
      accepted: count(["accepted"]),
      inProgress: count(["in progress", "in_progress"]),
      escalated: count(["escalated"]),
      resolved: count(["resolved", "closed"]),
    };
  }, [allTickets]);

  const statusBreakdown = useMemo(() => {
    const buckets = new Map<string, number>();
    allTickets.forEach((ticket) => {
      const rawStatus = String(ticket.status || "Pending").replace(/_/g, " ");
      const label = rawStatus.replace(/\b\w/g, (character) =>
        character.toUpperCase(),
      );
      buckets.set(label, (buckets.get(label) || 0) + 1);
    });
    return [...buckets.entries()].sort((left, right) => right[1] - left[1]);
  }, [allTickets]);

  const monthLabels = useMemo(() => {
    const anchor = new Date();
    return Array.from({ length: 12 }, (_, index) => {
      const date = new Date(
        anchor.getFullYear(),
        anchor.getMonth() - (11 - index),
        1,
      );
      return date.toLocaleDateString("en-US", { month: "short" });
    });
  }, []);

  const monthlyActivity = useMemo(() => {
    const anchor = new Date();
    const indexFor = (value?: string | null) => {
      const date = new Date(String(value || ""));
      if (Number.isNaN(date.getTime())) return -1;
      const difference =
        (anchor.getFullYear() - date.getFullYear()) * 12 +
        anchor.getMonth() -
        date.getMonth();
      const index = 11 - difference;
      return index >= 0 && index < 12 ? index : -1;
    };

    const raised = new Array(12).fill(0);
    const resolved = new Array(12).fill(0);
    allTickets.forEach((ticket) => {
      const raisedIndex = indexFor(ticket.requestedAt);
      if (raisedIndex >= 0) raised[raisedIndex] += 1;
      if (["resolved", "closed"].includes(normalize(ticket.status))) {
        const resolvedIndex = indexFor(ticket.resolvedAt || ticket.requestedAt);
        if (resolvedIndex >= 0) resolved[resolvedIndex] += 1;
      }
    });
    return { raised, resolved };
  }, [allTickets]);

  const recentTickets = useMemo(
    () =>
      [...allTickets]
        .sort(
          (left, right) =>
            new Date(right.requestedAt || 0).getTime() -
            new Date(left.requestedAt || 0).getTime(),
        )
        .slice(0, 8),
    [allTickets],
  );

  const trendOptions = {
    chart: { toolbar: { show: false }, fontFamily: "Poppins-SemiBold" },
    plotOptions: { bar: { borderRadius: 4, columnWidth: "55%" } },
    dataLabels: { enabled: false },
    grid: { borderColor: "#EEF2F7" },
    xaxis: { categories: monthLabels },
    colors: ["#2563EB", "#10B981"],
    stroke: { show: true, width: 2, colors: ["transparent"] },
    tooltip: { theme: "light" },
  };

  const activeTickets = stats.raised + stats.accepted + stats.inProgress;
  const shareOfTotal = (value: number) =>
    stats.total ? Math.round((value / stats.total) * 100) : 0;

  const metricCards: MetricCard[] = [
    {
      label: "Total tickets",
      value: stats.total,
      note: `${activeTickets} active \u00b7 ${stats.resolved} completed`,
      badge: `${activeTickets} active`,
      progress: shareOfTotal(activeTickets),
      icon: Headphones,
      tone: "blue",
    },
    {
      label: "Raised",
      value: stats.raised,
      note: stats.raised ? `${shareOfTotal(stats.raised)}% await first action` : "Queue is clear",
      badge: stats.raised ? "Waiting" : "Clear",
      progress: shareOfTotal(stats.raised),
      icon: AlertCircle,
      tone: "amber",
    },
    {
      label: "Accepted",
      value: stats.accepted,
      note: `${shareOfTotal(stats.accepted)}% acknowledged`,
      badge: stats.accepted ? "Acknowledged" : "None",
      progress: shareOfTotal(stats.accepted),
      icon: UserCheck,
      tone: "violet",
    },
    {
      label: "In progress",
      value: stats.inProgress,
      note: `${shareOfTotal(stats.inProgress)}% being resolved`,
      badge: stats.inProgress ? "Active work" : "None",
      progress: shareOfTotal(stats.inProgress),
      icon: Clock3,
      tone: "cyan",
    },
    {
      label: "Escalated",
      value: stats.escalated,
      note: stats.escalated ? `${shareOfTotal(stats.escalated)}% need urgent action` : "Nothing escalated",
      badge: stats.escalated ? "Urgent" : "None",
      progress: shareOfTotal(stats.escalated),
      icon: AlertTriangle,
      tone: "rose",
    },
    {
      label: "Resolved / closed",
      value: stats.resolved,
      note: `${shareOfTotal(stats.resolved)}% of all tickets`,
      badge: stats.resolved ? "Completed" : "No history",
      progress: shareOfTotal(stats.resolved),
      icon: CheckCircle2,
      tone: "emerald",
    },
  ];

  return (
    <PageShell>
      <div className="relative">
        {canSelectUnit ? (
          <div
            data-tour="cs-dashboard-unit-scope"
            className="absolute right-6 top-5 z-10"
          >
            <UnitScopeSelector
              value={unitScope}
              onChange={setUnitScope}
              variant="banner"
            />
          </div>
        ) : null}
        <HeroBanner
          tourId="cs-dashboard-banner"
          image={supportBannerImage}
          titlePrimary="Customer Support"
          titleAccent="Dashboard"
          description="Live visibility into raised issues, active resolution work, escalations, and completed support."
          tags={["Raised", "Accepted", "In Progress", "Resolved"]}
        />
      </div>

        {loadError ? (
          <div className="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-[11px] font-pmedium text-amber-800">
            <AlertTriangle size={16} />
            {loadError}
          </div>
        ) : null}

      {isLoading ? (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
          {Array.from({ length: 6 }, (_, key) => (
            <div
              key={key}
              className="h-[112px] animate-pulse rounded-2xl bg-slate-100"
            />
          ))}
        </div>
      ) : (
        <div className="mb-6">
          <MetricCardGrid
            cards={metricCards}
            columns={3}
            tourId="cs-dashboard-stats"
          />
        </div>
      )}

      <ModuleGridSection
        tourId="cs-dashboard-modules"
        title="Manage customer support"
        description="Open the live issue register or review completed support history."
        items={[
          {
            icon: <Headphones size={19} />,
            title: "Issues Raised",
            route: "/common-modules/customer-support/raised",
            description: "Raise, edit, and track active support issues",
            color: "#2563EB",
            meta: `${activeTickets} active tickets`,
          },
          {
            icon: <FileCheck2 size={19} />,
            title: "Resolved Issues",
            route: "/common-modules/customer-support/resolved",
            description: "Review resolved and closed ticket history",
            color: "#7C3AED",
            meta: `${stats.resolved} completed tickets`,
          },
        ]}
      />

        {!isLoading ? (
          <>
            <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
              <div data-tour="cs-dashboard-activity" className="min-w-0">
                <ChartCard
                  title="Monthly Ticket Activity"
                  subtitle="Raised versus resolved tickets over the last 12 calendar months."
                >
                  <GroupedBarGraph
                    options={trendOptions}
                    series={[
                      { name: "Raised", data: monthlyActivity.raised },
                      { name: "Resolved", data: monthlyActivity.resolved },
                    ]}
                  />
                </ChartCard>
              </div>
              <div data-tour="cs-dashboard-breakdown" className="min-w-0">
                <ChartCard
                  title="Ticket Status Breakdown"
                  subtitle="Every support ticket grouped by its current status."
                >
                  {statusBreakdown.length ? (
                    <DonutChart
                      centerLabel="Tickets"
                      labels={statusBreakdown.map(([label]) => label)}
                      series={statusBreakdown.map(([, value]) => value)}
                      colors={DONUT_PALETTE.slice(0, statusBreakdown.length)}
                      tooltipValue={statusBreakdown.map(
                        ([, value]) => `${value} tickets`,
                      )}
                    />
                  ) : (
                    <Empty>No ticket-status data is available yet.</Empty>
                  )}
                </ChartCard>
              </div>
            </div>

            <div data-tour="cs-dashboard-recent">
              <ChartCard
                title="Recent Support Tickets"
                subtitle="The latest issues raised across the workspace."
                bodyClassName=""
              >
                {recentTickets.length ? (
                  <div className="max-h-[360px] overflow-y-auto overflow-x-hidden max-lg:max-h-none max-lg:min-h-0">
                    <table className="phone-cards w-full table-fixed border-collapse text-left">
                      <thead className="sticky top-0 z-10 bg-slate-50 text-[10px] font-pmedium uppercase tracking-[0.06em] text-slate-500">
                        <tr>
                          <th className="w-[16%] px-5 py-3">Ticket</th>
                          <th className="w-[34%] px-4 py-3">Issue</th>
                          <th className="w-[20%] px-4 py-3">Raised by</th>
                          <th className="w-[16%] px-4 py-3">Created</th>
                          <th className="w-[14%] px-5 py-3">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {recentTickets.map((ticket, index) => (
                          <tr
                            key={ticket.id || `${ticket.ticketId}-${index}`}
                            className="text-[11px] font-pmedium text-slate-600 transition hover:bg-blue-50/30"
                          >
                            <td data-label="Ticket" className="truncate px-5 py-3 text-slate-900">
                              {ticket.ticketId || "Ticket"}
                            </td>
                            <td data-label="Issue" className="truncate px-4 py-3">
                              {ticket.title || "Support issue"}
                            </td>
                            <td data-label="Raised by" className="truncate px-4 py-3">
                              {ticket.requestedByName || "Workspace member"}
                            </td>
                            <td data-label="Created" className="truncate px-4 py-3">
                              {dateLabel(ticket.requestedAt)}
                            </td>
                            <td data-label="Status" className="truncate px-5 py-3">
                              <span
                                className={statusPillClass(
                                  ticket.status || "Pending",
                                )}
                              >
                                {ticket.status || "Pending"}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div className="px-5 py-12 text-center text-[11px] font-pmedium text-slate-500">
                    No support tickets are available yet.
                  </div>
                )}
              </ChartCard>
            </div>
          </>
        ) : null}
    </PageShell>
  );
}
