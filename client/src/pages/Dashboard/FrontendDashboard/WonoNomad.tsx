import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useSelector } from "react-redux";
import { toast } from "sonner";
import type { ReactNode } from "react";
import {
  AlertTriangle,
  BadgeCheck,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Globe,
  Layers3,
  Magnet,
  Star,
  Target,
} from "lucide-react";
import PageShell from "../../../components/page/PageShell";
import HeroBanner from "../../../components/page/HeroBanner";
import MetricCardGrid, { type MetricCard } from "../../../components/page/MetricCardGrid";
import ModuleGridSection from "../../../components/page/ModuleGridSection";
import DonutChart from "@/pages/Dashboard/FrontendDashboard/dashboard/InsightDonutChart";
import GroupedBarGraph from "../../../components/graphs/GroupedBarGraph";
import coworkingBannerImage from "../../../assets/coworking-banner.jpg";
import useAxiosPrivate from "../../../hooks/useAxiosPrivate";
import useAuth from "../../../hooks/useAuth";
import useNomadListingCapacity from "../../../hooks/useNomadListingCapacity";
import { NOMAD_DASHBOARD_MODULES } from "./nomadDashboardModules";

type ActivityPeriod = "Yearly" | "Monthly" | "Weekly";

const VERIFY_LOCKED_REASON =
  "Add and activate a listing — or get your existing wono.co listings approved — to unlock Verify Business.";

const asDate = (value?: unknown) => {
  if (!value) return null;
  const date = new Date(String(value));
  return Number.isNaN(date.getTime()) ? null : date;
};

const DONUT_PALETTE = [
  "#1E3D73",
  "#2563EB",
  "#3B82F6",
  "#60A5FA",
  "#93C5FD",
  "#64748B",
];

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
  bodyClassName = "p-5",
  children,
  dataTour,
}: {
  title: string;
  subtitle?: string;
  action?: ReactNode;
  bodyClassName?: string;
  children: ReactNode;
  dataTour?: string;
}) {
  return (
    <div
      data-tour={dataTour}
      className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)]"
    >
      <div className="flex items-start justify-between gap-3 border-b border-slate-100 px-5 py-4">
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

const statusTone = (status?: string) => {
  const value = normalize(status);
  if (value.includes("convert") || value.includes("won") || value === "closed")
    return "bg-emerald-50 text-emerald-700";
  if (value.includes("lost") || value.includes("reject"))
    return "bg-rose-50 text-rose-700";
  if (value.includes("contact") || value.includes("progress"))
    return "bg-blue-50 text-blue-700";
  return "bg-amber-50 text-amber-700";
};

const WonoNomad = () => {
  const axiosPrivate = useAxiosPrivate();
  const { auth } = useAuth();
  const user = auth?.user;
  const [activityPeriod, setActivityPeriod] = useState<ActivityPeriod>("Yearly");
  const [activityAnchor, setActivityAnchor] = useState(() => new Date());
  const selectedCompany = useSelector(
    (state: { company?: { selectedCompany?: { companyId?: string; workspaceId?: string } } }) =>
      state.company?.selectedCompany,
  );

  // Listings capacity — same hook the listings page uses, so quotas and
  // statuses always agree between the dashboard and the tables.
  const companyId = String(
    user?.effectiveNomadsCompanyId || user?.companyId || "",
  );
  const capacity = useNomadListingCapacity(companyId);
  const { listings = [], isPending, isError } = capacity;

  // Nomads leads — same endpoint (and params shape) CompanyLeads uses with
  // leadScope="nomads", so counts line up with the leads tables.
  const workspaceId = String(
    selectedCompany?.workspaceId ||
      user?.primaryWorkspace ||
      (user?.workspaceMembership as { workspace?: string } | undefined)
        ?.workspace ||
      user?.workspaceId ||
      "",
  );
  const leadsCompanyId = selectedCompany?.companyId || user?.companyId || "";
  const { data: leads = [], isPending: isLeadsPending } = useQuery({
    queryKey: ["nomads-leads-dashboard", leadsCompanyId, workspaceId],
    enabled: Boolean(leadsCompanyId || workspaceId),
    queryFn: async () => {
      const response = await axiosPrivate.get("/api/leads/get-leads", {
        params: { companyId: leadsCompanyId, workspaceId, leadScope: "nomads" },
        headers: { "Cache-Control": "no-cache" },
      });
      return Array.isArray(response?.data) ? response.data : [];
    },
  });

  // Reviews — same endpoint (and cache key family) CompanyReviews uses with
  // reviewScope="nomads", so the dashboard count matches the reviews table.
  const reviewsCompanyId = selectedCompany?.companyId || user?.companyId || "";
  const { data: reviews = [], isPending: isReviewsPending } = useQuery({
    queryKey: ["companyReviews-dashboard", reviewsCompanyId],
    enabled: Boolean(reviewsCompanyId),
    queryFn: async () => {
      const res = await axiosPrivate.get("/api/review", {
        params: { companyId: reviewsCompanyId, reviewScope: "nomads" },
        headers: { "Cache-Control": "no-cache" },
      });
      const raw = res.data?.reviews ?? res.data?.data?.reviews ?? res.data?.data ?? res.data;
      return Array.isArray(raw) ? raw : [];
    },
  });

  // Same query (and cache entry) the Verify Business page uses. The lock on
  // the Verify Business module card follows the page's own rule: open once
  // the host has an active, public listing or an approved claim on existing
  // listings. A host already verified can always get in to manage the badge.
  // While loading, or if the check itself fails, don't lock anyone out.
  const { data: overview, isPending: isOverviewPending, isError: isOverviewError } = useQuery({
    queryKey: ["verify-business-overview"],
    queryFn: async () =>
      (await axiosPrivate.get("/api/verify-business/overview")).data,
    retry: false,
  });
  const verifyLocked =
    !isOverviewPending &&
    !isOverviewError &&
    !overview?.eligible &&
    !overview?.verification;

  const stats = useMemo(() => {
    const nonDeleted = listings.filter(
      (listing) => !listing?.isDeleted,
    );
    const activeListings = nonDeleted.filter(
      (listing) => listing.isActive,
    ).length;
    const publicListings = nonDeleted.filter(
      (listing) => listing.isPublic,
    ).length;
    const verifiedListings = nonDeleted.filter(
      (listing) => listing.isVerified,
    ).length;
    const inactiveListings = nonDeleted.length - activeListings;

    // "Pending"/empty is the host-facing catch-all on CompanyLeads' pills, so
    // it counts as awaiting follow-up; lost/rejected stay out of this tile.
    const pendingLeads = leads.filter((lead) => {
      const status = normalize(lead.hostPanelStatus || lead.status);
      return !status || status.includes("pending") || status.includes("new");
    }).length;
    const inProgressLeads = leads.filter((lead) => {
      const status = normalize(lead.hostPanelStatus || lead.status);
      return status.includes("contact") || status.includes("progress");
    }).length;
    const convertedLeads = leads.filter((lead) => {
      const status = normalize(lead.hostPanelStatus || lead.status);
      return status.includes("convert") || status.includes("won") || status.includes("closed");
    }).length;
    const conversionRate = leads.length
      ? Math.round((convertedLeads / leads.length) * 100)
      : 0;

    return {
      totalListings: capacity.used,
      activeListings,
      inactiveListings,
      publicListings,
      verifiedListings,
      pendingLeads,
      inProgressLeads,
      convertedLeads,
      conversionRate,
    };
  }, [listings, leads, capacity.used]);

  const approvedReviews = useMemo(
    () =>
      reviews.filter((review) => normalize(review.status) === "approved")
        .length,
    [reviews],
  );

  const listingTypes = useMemo(() => {
    const map = new Map<string, number>();
    listings
      .filter((listing) => !listing?.isDeleted)
      .forEach((listing) => {
        const label = readableLabel(listing.companyType || "Other");
        map.set(label, (map.get(label) || 0) + 1);
      });
    return [...map.entries()]
      .map(([label, value]) => ({ label, value }))
      .sort((left, right) => right.value - left.value);
  }, [listings]);

  const leadPipeline = useMemo(() => {
    const buckets: Record<string, number> = {};
    leads.forEach((lead) => {
      const label = readableLabel(lead.hostPanelStatus || lead.status);
      buckets[label] = (buckets[label] || 0) + 1;
    });
    return Object.entries(buckets);
  }, [leads]);

  // Same fiscal-year / month / week windows as the website builder, ticket
  // activity, and printouts activity charts, so the modules read the same way.
  const activityData = useMemo(() => {
    let start: Date;
    let end: Date;
    let categories: string[];

    if (activityPeriod === "Yearly") {
      const fiscalStartYear =
        activityAnchor.getMonth() < 3
          ? activityAnchor.getFullYear() - 1
          : activityAnchor.getFullYear();
      start = new Date(fiscalStartYear, 3, 1, 0, 0, 0, 0);
      end = new Date(fiscalStartYear + 1, 2, 31, 23, 59, 59, 999);
      categories = Array.from({ length: 12 }, (_, index) =>
        new Date(fiscalStartYear, 3 + index, 1).toLocaleDateString("en-IN", {
          month: "short",
          year: "2-digit",
        }),
      );
    } else if (activityPeriod === "Monthly") {
      start = new Date(
        activityAnchor.getFullYear(),
        activityAnchor.getMonth(),
        1,
        0,
        0,
        0,
        0,
      );
      end = new Date(
        activityAnchor.getFullYear(),
        activityAnchor.getMonth() + 1,
        0,
        23,
        59,
        59,
        999,
      );
      categories = Array.from({ length: end.getDate() }, (_, index) =>
        String(index + 1).padStart(2, "0"),
      );
    } else {
      const day = activityAnchor.getDay();
      const mondayOffset = day === 0 ? -6 : 1 - day;
      start = new Date(activityAnchor);
      start.setDate(activityAnchor.getDate() + mondayOffset);
      start.setHours(0, 0, 0, 0);
      end = new Date(start);
      end.setDate(start.getDate() + 6);
      end.setHours(23, 59, 59, 999);
      categories = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
    }

    const counts = new Array(categories.length).fill(0);
    leads.forEach((lead) => {
      const created = asDate(
        lead.recievedDate || lead.receivedDate || lead.createdAt,
      );
      if (!created || created < start || created > end) return;
      let index = 0;
      if (activityPeriod === "Yearly") {
        index = (created.getMonth() - 3 + 12) % 12;
      } else if (activityPeriod === "Monthly") {
        index = created.getDate() - 1;
      } else {
        index = Math.floor((created.getTime() - start.getTime()) / 86400000);
      }
      if (index < 0 || index >= categories.length) return;
      counts[index] += 1;
    });

    let periodLabel = "";
    if (activityPeriod === "Yearly") {
      periodLabel = `FY ${start.getFullYear()}-${String(end.getFullYear()).slice(-2)}`;
    } else if (activityPeriod === "Monthly") {
      periodLabel = activityAnchor.toLocaleDateString("en-IN", {
        month: "long",
        year: "numeric",
      });
    } else {
      periodLabel = `${start.toLocaleDateString("en-IN", { day: "2-digit", month: "short" })} – ${end.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })}`;
    }

    return {
      categories,
      counts,
      total: counts.reduce((sum, value) => sum + value, 0),
      periodLabel,
    };
  }, [activityAnchor, activityPeriod, leads]);

  const moveActivityPeriod = (direction: -1 | 1) => {
    setActivityAnchor((current) => {
      const next = new Date(current);
      if (activityPeriod === "Yearly")
        next.setFullYear(current.getFullYear() + direction);
      else if (activityPeriod === "Monthly")
        next.setMonth(current.getMonth() + direction);
      else next.setDate(current.getDate() + direction * 7);
      return next;
    });
  };

  const recentLeads = useMemo(
    () =>
      [...leads]
        .sort(
          (left, right) =>
            new Date(
              String(
                right.recievedDate || right.receivedDate || right.createdAt || 0,
              ),
            ).getTime() -
            new Date(
              String(
                left.recievedDate || left.receivedDate || left.createdAt || 0,
              ),
            ).getTime(),
        )
        .slice(0, 8),
    [leads],
  );

  const recentListings = useMemo(
    () =>
      [...listings]
        .filter((listing) => !listing?.isDeleted)
        .slice(0, 8),
    [listings],
  );

  const trendOptions = {
    chart: { toolbar: { show: false }, fontFamily: "Poppins-SemiBold" },
    plotOptions: {
      bar: {
        borderRadius: 4,
        columnWidth: activityPeriod === "Monthly" ? "45%" : "55%",
      },
    },
    dataLabels: { enabled: false },
    grid: { borderColor: "#EEF2F7" },
    xaxis: {
      categories: activityData.categories,
      labels: { style: { colors: "#64748B", fontSize: "10px" } },
    },
    colors: ["#2563EB"],
    stroke: { show: true, width: 2, colors: ["transparent"] },
    tooltip: { theme: "light" },
  };

  const isLoading = isPending || isLeadsPending || isReviewsPending;
  const listingShare = (value: number) =>
    stats.totalListings ? Math.round((value / stats.totalListings) * 100) : 0;
  const leadShare = (value: number) =>
    leads.length ? Math.round((value / leads.length) * 100) : 0;
  const metricCards: MetricCard[] = [
    { label: "Nomad listings", value: stats.totalListings, note: capacity.limit === null ? "Unlimited plan capacity" : `${capacity.used}/${capacity.limit} plan slots used`, badge: capacity.limit === null ? "Unlimited" : `${capacity.remaining ?? 0} left`, progress: capacity.limit ? Math.round((capacity.used / capacity.limit) * 100) : stats.totalListings ? 100 : 0, icon: Layers3, tone: "blue" },
    { label: "Active listings", value: stats.activeListings, note: `${stats.inactiveListings} not currently active`, badge: stats.activeListings ? "Live" : "None", progress: listingShare(stats.activeListings), icon: CheckCircle2, tone: "emerald" },
    { label: "Public listings", value: stats.publicListings, note: "Visible on the Nomads website", badge: stats.publicListings ? "Published" : "Hidden", progress: listingShare(stats.publicListings), icon: Globe, tone: "cyan" },
    { label: "Verified listings", value: stats.verifiedListings, note: "Verified badge showing on wono.co", badge: stats.verifiedListings ? "Verified" : "Not verified", progress: listingShare(stats.verifiedListings), icon: BadgeCheck, tone: "violet" },
    { label: "Nomads leads", value: leads.length, note: "Enquiries from your listings", badge: `${stats.pendingLeads} pending`, progress: leads.length ? 100 : 0, icon: Magnet, tone: "blue" },
    { label: "Lead conversion", value: `${stats.conversionRate}%`, note: `${stats.convertedLeads} leads converted`, badge: stats.convertedLeads ? "Converted" : "No conversions", progress: stats.conversionRate, icon: Target, tone: "emerald" },
    { label: "Awaiting follow-up", value: stats.pendingLeads, note: "Leads with no action recorded yet", badge: stats.pendingLeads ? "Action needed" : "Up to date", progress: leadShare(stats.pendingLeads), icon: Clock, tone: "amber" },
    { label: "Guest reviews", value: reviews.length, note: `${approvedReviews} approved reviews`, badge: reviews.length ? `${approvedReviews} approved` : "No reviews", progress: reviews.length ? Math.round((approvedReviews / reviews.length) * 100) : 0, icon: Star, tone: "rose" },
  ];

  return (
    <PageShell>
        <HeroBanner
          tourId="wono-nomad-banner"
          image={coworkingBannerImage}
          titlePrimary="Nomads Listings"
          titleAccent="Dashboard"
          description="Listing visibility, guest reviews, verification, and enquiry pipeline across your co-working and co-living listings."
          tags={["Listings", "Reviews", "Leads", "Verification"]}
        />

        {isError && !isLoading ? (
          <div className="mb-4 flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-[11px] font-pmedium text-amber-800">
            <AlertTriangle size={16} />
            Listing data could not be refreshed just now — existing values may be
            incomplete.
          </div>
        ) : null}

        {isLoading ? (
          <div className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {Array.from({ length: 8 }, (_, key) => (
              <div
                key={key}
                className="h-[112px] animate-pulse rounded-xl bg-slate-100"
              />
            ))}
          </div>
        ) : (
          <div className="mb-6">
            <MetricCardGrid tourId="wono-nomad-stats" columns={4} cards={metricCards} />
          </div>
        )}

        <ModuleGridSection
          tourId="wono-nomad-modules"
          title="Manage nomad listings"
          description="Open the modules available across listings, reviews, leads, and verification."
          items={NOMAD_DASHBOARD_MODULES.map((module) => {
            const Icon = module.icon;
            const locked = module.id === "nomad-verify-business" && verifyLocked;
            return {
              icon: <Icon size={19} />,
              title: module.label,
              route: module.route,
              description: module.description,
              color: module.color,
              meta: module.id === "nomad-listings" ? `${stats.totalListings} listings` : module.id === "nomad-reviews" ? `${reviews.length} reviews` : module.id === "nomads-leads" ? `${leads.length} leads` : stats.verifiedListings ? `${stats.verifiedListings} verified` : "Verification",
              locked,
              lockedReason: locked ? VERIFY_LOCKED_REASON : undefined,
              onClick: locked ? () => toast(VERIFY_LOCKED_REASON) : undefined,
              state: { fromSection: "wono-nomad" },
              tourId: module.id === "nomad-listings" ? "wono-nomad-listings" : module.id === "nomad-reviews" ? "wono-nomad-reviews" : module.id === "nomads-leads" ? "wono-nomad-leads" : "wono-nomad-verify-business",
            };
          })}
        />

        {!isLoading ? (
          <>
            <div className="mb-4">
              <ChartCard
                dataTour="wono-nomad-lead-trend"
                title="Nomads Leads Trend"
                subtitle="Enquiries received from your Nomads listings. Switch between fiscal-year, month, and week views."
              >
                <div>
                  <div className="mb-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div
                      data-tour="wono-nomad-lead-trend-period"
                      className="inline-flex w-fit rounded-lg border border-slate-200 bg-slate-50 p-1"
                    >
                      {(["Yearly", "Monthly", "Weekly"] as ActivityPeriod[]).map(
                        (period) => (
                          <button
                            key={period}
                            type="button"
                            onClick={() => setActivityPeriod(period)}
                            className={`rounded-md px-3.5 py-2 text-[10px] font-pmedium transition ${activityPeriod === period ? "bg-[#2563EB] text-white shadow-sm" : "text-slate-600 hover:bg-white hover:text-slate-900"}`}
                          >
                            {period}
                          </button>
                        ),
                      )}
                    </div>
                    <div className="flex items-center gap-2 text-[10px] font-pmedium text-slate-500">
                      <span className="rounded-full bg-blue-50 px-2.5 py-1 text-blue-700">
                        {activityData.total} leads
                      </span>
                      <span>in selected period</span>
                    </div>
                  </div>
                  <GroupedBarGraph
                    options={trendOptions}
                    series={[{ name: "Nomads leads", data: activityData.counts }]}
                  />
                  <div className="mt-2 flex items-center justify-center gap-4">
                    <button
                      type="button"
                      onClick={() => moveActivityPeriod(-1)}
                      aria-label="Previous Nomads leads period"
                      className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition hover:border-blue-200 hover:bg-blue-50 hover:text-blue-700"
                    >
                      <ChevronLeft size={16} />
                    </button>
                    <span className="min-w-[160px] text-center text-[10px] font-pmedium text-[#1E3D73]">
                      {activityData.periodLabel}
                    </span>
                    <button
                      type="button"
                      onClick={() => moveActivityPeriod(1)}
                      aria-label="Next Nomads leads period"
                      className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition hover:border-blue-200 hover:bg-blue-50 hover:text-blue-700"
                    >
                      <ChevronRight size={16} />
                    </button>
                  </div>
                </div>
              </ChartCard>
            </div>

            <div className="mb-4 grid grid-cols-1 gap-4 xl:grid-cols-2">
              <ChartCard
                dataTour="wono-nomad-pipeline"
                title="Lead Pipeline"
                subtitle="Current enquiry distribution by stage."
              >
                {leadPipeline.length ? (
                  <DonutChart
                    centerLabel="Leads"
                    labels={leadPipeline.map(([label]) => label)}
                    series={leadPipeline.map(([, value]) => value)}
                    colors={DONUT_PALETTE.slice(0, leadPipeline.length)}
                    tooltipValue={leadPipeline.map(
                      ([, value]) => `${value} leads`,
                    )}
                    wrapLabels
                  />
                ) : (
                  <Empty>
                    No leads have been recorded from your Nomads listings yet.
                  </Empty>
                )}
              </ChartCard>
              <ChartCard
                dataTour="wono-nomad-types"
                title="Listings by Product Type"
                subtitle="Non-deleted listings grouped by their product type."
              >
                {listingTypes.length ? (
                  <DonutChart
                    centerLabel="Listings"
                    labels={listingTypes.map((item) => item.label)}
                    series={listingTypes.map((item) => item.value)}
                    colors={DONUT_PALETTE.slice(0, listingTypes.length)}
                    tooltipValue={listingTypes.map(
                      (item) => `${item.value} listings`,
                    )}
                    wrapLabels
                  />
                ) : (
                  <Empty>
                    No listings are recorded yet — add one from the Listings
                    module.
                  </Empty>
                )}
              </ChartCard>
            </div>

            <div className="grid grid-cols-1 gap-4">
              <ChartCard
                dataTour="wono-nomad-recent-leads"
                title="Recent Nomads Leads"
                subtitle="The latest enquiries received from your listings."
                action={<RecordCountChip count={leads.length} />}
                bodyClassName=""
              >
                {recentLeads.length ? (
                  <div className="min-h-[240px] max-h-[360px] overflow-y-auto overflow-x-hidden">
                    <table className="w-full table-fixed border-collapse text-left">
                      <thead className="sticky top-0 z-10 bg-slate-50 text-[10px] font-pmedium uppercase tracking-[0.06em] text-slate-500">
                        <tr>
                          <th className="w-[34%] px-5 py-3">Lead</th>
                          <th className="w-[24%] px-4 py-3">Product</th>
                          <th className="w-[20%] px-4 py-3">Received</th>
                          <th className="w-[22%] px-5 py-3">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {recentLeads.map((lead, index) => (
                          <tr
                            key={lead._id || `${lead.fullName}-${index}`}
                            className="text-[11px] font-pmedium text-slate-600 transition hover:bg-blue-50/30"
                          >
                            <td className="truncate px-5 py-3 text-slate-900">
                              {lead.fullName || "Unnamed lead"}
                            </td>
                            <td className="truncate px-4 py-3">
                              {lead.productType || lead.vertical || "Not recorded"}
                            </td>
                            <td className="truncate px-4 py-3">
                              {dateLabel(
                                lead.recievedDate ||
                                  lead.receivedDate ||
                                  lead.createdAt,
                              )}
                            </td>
                            <td className="truncate px-5 py-3">
                              <span
                                className={`rounded-md px-2 py-1 text-[9px] font-pmedium ${statusTone(lead.hostPanelStatus || lead.status)}`}
                              >
                                {readableLabel(lead.hostPanelStatus || lead.status)}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div className="px-5 py-12 text-center text-[11px] font-pmedium text-slate-500">
                    No leads have been recorded from your Nomads listings yet.
                  </div>
                )}
              </ChartCard>

              <ChartCard
                dataTour="wono-nomad-attention"
                title="Listings Needing Attention"
                subtitle="Listings not currently active on the Nomads website."
                action={<RecordCountChip count={stats.inactiveListings} />}
                bodyClassName=""
              >
                {recentListings.length ? (
                  <div className="min-h-[240px] max-h-[360px] overflow-y-auto overflow-x-hidden">
                    <table className="w-full table-fixed border-collapse text-left">
                      <thead className="sticky top-0 z-10 bg-slate-50 text-[10px] font-pmedium uppercase tracking-[0.06em] text-slate-500">
                        <tr>
                          <th className="w-[30%] px-5 py-3">Listing</th>
                          <th className="w-[16%] px-4 py-3">Type</th>
                          <th className="w-[16%] px-4 py-3">City</th>
                          <th className="w-[18%] px-4 py-3">Master Status</th>
                          <th className="w-[20%] px-5 py-3">Visibility</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {[...recentListings]
                          .sort((left, right) => Number(Boolean(left.isActive)) - Number(Boolean(right.isActive)))
                          .map((listing, index) => (
                          <tr
                            key={listing._id || `${listing.companyName}-${index}`}
                            className="text-[11px] font-pmedium text-slate-600 transition hover:bg-blue-50/30"
                          >
                            <td className="truncate px-5 py-3 text-slate-900">
                              {listing.companyName || "Unnamed listing"}
                            </td>
                            <td className="truncate px-4 py-3 capitalize">
                              {listing.companyType || "Not recorded"}
                            </td>
                            <td className="truncate px-4 py-3">
                              {listing.city || listing.country || "Not recorded"}
                            </td>
                            <td className="truncate px-4 py-3">
                              <span
                                className={`rounded-md px-2 py-1 text-[9px] font-pmedium ${listing.isActive ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-700"}`}
                              >
                                {listing.isActive ? "Active" : "Inactive"}
                              </span>
                            </td>
                            <td className="truncate px-5 py-3">
                              <span
                                className={`rounded-md px-2 py-1 text-[9px] font-pmedium ${listing.isPublic ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"}`}
                              >
                                {listing.isPublic ? "Public" : "Hidden"}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div className="px-5 py-12 text-center text-[11px] font-pmedium text-slate-500">
                    No listings are recorded yet.
                  </div>
                )}
              </ChartCard>
            </div>
          </>
        ) : null}
    </PageShell>
  );
};

export default WonoNomad;
