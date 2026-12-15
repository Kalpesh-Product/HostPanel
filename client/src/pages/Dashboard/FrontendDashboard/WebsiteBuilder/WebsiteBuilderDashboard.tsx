import { useMemo, useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import {
  AlertTriangle,
  BadgeCheck,
  Briefcase,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Globe,
  Magnet,
  Sparkles,
  Star,
  Target,
} from "lucide-react";
import PageShell from "../../../../components/page/PageShell";
import HeroBanner from "../../../../components/page/HeroBanner";
import MetricCardGrid, { type MetricCard } from "../../../../components/page/MetricCardGrid";
import ModuleGridSection, { type ModuleGridItem } from "../../../../components/page/ModuleGridSection";
import DonutChart from "@/pages/Dashboard/FrontendDashboard/dashboard/InsightDonutChart";
import GroupedBarGraph from "../../../../components/graphs/GroupedBarGraph";
import techBannerImage from "../../../../assets/tech-dashboard-banner.webp";
import useAxiosPrivate from "../../../../hooks/useAxiosPrivate";
import useAuth from "../../../../hooks/useAuth";
import { getRecruitmentOverview } from "../../../../services/recruitment";

type ActivityPeriod = "Yearly" | "Monthly" | "Weekly";

const DONUT_PALETTE = ["#2563EB", "#7C3AED", "#F59E0B", "#10B981", "#EF4444", "#64748B"];

const asDate = (value?: unknown) => {
  if (!value) return null;
  const date = new Date(String(value));
  return Number.isNaN(date.getTime()) ? null : date;
};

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

const statusTone = (status?: string) => {
  const value = String(status || "").trim().toLowerCase();
  if (value.includes("closed") || value.includes("approved"))
    return "bg-emerald-50 text-emerald-700";
  if (value.includes("rejected")) return "bg-rose-50 text-rose-700";
  return "bg-amber-50 text-amber-700";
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

const WebsiteBuilderDashboard = () => {
  const axiosPrivate = useAxiosPrivate();
  const { auth } = useAuth();
  const navigate = useNavigate();
  const [activityPeriod, setActivityPeriod] = useState<ActivityPeriod>("Yearly");
  const [activityAnchor, setActivityAnchor] = useState(() => new Date());
  const user = auth?.user;
  const selectedCompany = useSelector(
    (state: { company?: { selectedCompany?: { companyId?: string; workspaceId?: string; companyName?: string } } }) =>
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
  const companyName = String(selectedCompany?.companyName || user?.companyName || "");

  // Same lookup CompanyLeads / WebsiteBuilderReviews use, so "has a website"
  // always agrees with the create/edit entry point and the leads/reviews pages.
  const { data: website = null, isPending: isWebsitePending, isError: isWebsiteError } = useQuery({
    queryKey: ["companyWebsite", companyId, workspaceId, companyName],
    enabled: Boolean(companyId || workspaceId || companyName),
    queryFn: async () => {
      const response = await axiosPrivate.get("/api/editor/get-websites", {
        params: { companyId, workspaceId, businessName: companyName },
      });
      const websites = Array.isArray(response?.data) ? response.data : [];
      const matches = (site: any) => {
        const siteCompanyId = String(site?.companyId || "").trim();
        const siteWorkspaceId = String(site?.workspaceId || "").trim();
        const siteCompanyName = String(site?.companyName || "").trim().toLowerCase();
        if (companyId && siteCompanyId) return siteCompanyId === companyId.trim();
        if (workspaceId && siteWorkspaceId) return siteWorkspaceId === workspaceId.trim();
        return Boolean(companyName) && siteCompanyName === companyName.trim().toLowerCase();
      };
      return websites.find(matches) || null;
    },
  });

  const isWebsitePublished = Boolean(
    website?.isPublished === true || website?.deployedUrl || website?.publishedProjectUrl,
  );
  const publishedWebsiteUrl = String(
    website?.deployedUrl || website?.publishedProjectUrl || "",
  ).trim();

  // Same endpoint + leadScope="website" CompanyLeads uses, so counts agree.
  const { data: leads = [], isPending: isLeadsPending } = useQuery({
    queryKey: ["leadCompany", "website", companyId, workspaceId],
    enabled: Boolean(companyId || workspaceId),
    queryFn: async () => {
      const response = await axiosPrivate.get("/api/leads/get-leads", {
        params: { companyId, workspaceId, leadScope: "website" },
        headers: { "Cache-Control": "no-cache" },
      });
      return Array.isArray(response?.data) ? response.data : [];
    },
  });

  // Same endpoint + reviewScope="website" WebsiteBuilderReviews uses.
  const { data: reviews = [], isPending: isReviewsPending } = useQuery({
    queryKey: ["websiteReviews", companyId, workspaceId],
    enabled: Boolean(companyId || workspaceId),
    queryFn: async () => {
      const res = await axiosPrivate.get("/api/review", {
        params: { companyId, workspaceId, reviewScope: "website" },
        headers: { "Cache-Control": "no-cache" },
      });
      const raw = res.data?.reviews ?? res.data?.data?.reviews ?? res.data?.data ?? res.data;
      return Array.isArray(raw) ? raw : [];
    },
  });

  // Same service the Careers page (HRRecruitmentPage mode="careers") uses,
  // filtered to roles actually posted on the public website.
  const { data: recruitmentOverview, isPending: isRecruitmentPending } = useQuery({
    queryKey: ["module-stats-recruitment"],
    queryFn: () => getRecruitmentOverview(),
    staleTime: 5 * 60 * 1000,
  });

  const careerJobs = useMemo(() => {
    const openings = Array.isArray((recruitmentOverview as any)?.jobOpenings)
      ? (recruitmentOverview as any).jobOpenings
      : [];
    return openings.filter((job: any) => job?.isPostedOnWebsite === true);
  }, [recruitmentOverview]);

  const isLoading = isWebsitePending || isLeadsPending || isReviewsPending || isRecruitmentPending;

  const stats = useMemo(() => {
    const pendingLeads = leads.filter(
      (lead: any) => (lead.hostPanelStatus || "Pending") === "Pending",
    ).length;
    const closedLeads = leads.filter(
      (lead: any) => lead.hostPanelStatus === "Closed",
    ).length;
    const pendingReviews = reviews.filter(
      (review: any) => (review.status || "pending") === "pending",
    ).length;
    const approvedReviews = reviews.filter(
      (review: any) => review.status === "approved",
    ).length;
    const activeCareerJobs = careerJobs.filter((job: any) => job?.isActive).length;

    return {
      pendingLeads,
      closedLeads,
      pendingReviews,
      approvedReviews,
      activeCareerJobs,
    };
  }, [leads, reviews, careerJobs]);

  const leadPipeline = useMemo(() => {
    const buckets: Record<string, number> = {};
    leads.forEach((lead: any) => {
      const label = readableLabel(lead.hostPanelStatus);
      buckets[label] = (buckets[label] || 0) + 1;
    });
    return Object.entries(buckets);
  }, [leads]);

  const reviewBreakdown = useMemo(() => {
    const buckets: Record<string, number> = {};
    reviews.forEach((review: any) => {
      const label = readableLabel(review.status || "pending");
      buckets[label] = (buckets[label] || 0) + 1;
    });
    return Object.entries(buckets);
  }, [reviews]);

  // Same fiscal-year / month / week windows as the ticket activity and
  // printouts activity charts, so the modules read the same way.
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
        // en-US: en-IN prints "Sept" while every other chart shows "Sep".
        new Date(fiscalStartYear, 3 + index, 1).toLocaleDateString("en-US", {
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
    leads.forEach((lead: any) => {
      const created = asDate(lead.recievedDate || lead.receivedDate || lead.createdAt);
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
          (left: any, right: any) =>
            new Date(String(right.recievedDate || right.receivedDate || right.createdAt || 0)).getTime() -
            new Date(String(left.recievedDate || left.receivedDate || left.createdAt || 0)).getTime(),
        )
        .slice(0, 8),
    [leads],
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

  const builderBasePath = "/key-apps/website-builder";
  const websiteSearchKey = String(website?.searchKey || "").trim();
  // Same resolution WebsiteBuilderTypeActions uses to decide create vs. edit,
  // so the module card jumps straight into the builder instead of landing on
  // the action-cards page first.
  const hasResumableDraft =
    website?.isDraft === true && website?.isPublished !== true && Boolean(websiteSearchKey);
  const canEditExistingWebsite = Boolean(website) || hasResumableDraft;
  const isDraftOnly =
    website?.isDraft === true && website?.isPublished !== true && !website?.draftData;
  const createOrEditRoute =
    !canEditExistingWebsite || isDraftOnly || !websiteSearchKey
      ? `${builderBasePath}/dynamic/create-website`
      : `${builderBasePath}/edit-website/${encodeURIComponent(websiteSearchKey)}`;
  const createOrEditState =
    !canEditExistingWebsite || isDraftOnly || !websiteSearchKey
      ? { fromSection: "website-builder" }
      : {
          fromSection: "website-builder",
          searchKey: websiteSearchKey,
          companyName: website?.companyName,
        };

  const share = (value: number, total: number) =>
    total ? Math.round((value / total) * 100) : 0;

  const modules: ModuleGridItem[] = [
    {
      icon: <Globe size={19} />,
      title: website ? "Edit Website" : "Create Website",
      route: createOrEditRoute,
      description: website
        ? "Update your published site and page content"
        : "Build your company website from a template",
      color: "#2563EB",
      meta: website ? (isWebsitePublished ? "Live site" : "Saved draft") : "No site yet",
      tourId: "wb-create-edit",
      state: createOrEditState,
    },
    {
      icon: <Magnet size={19} />,
      title: "Website Leads",
      route: `${builderBasePath}/dynamic/leads`,
      description: "Enquiries received from your live website",
      color: "#0F766E",
      meta: `${leads.length} leads`,
      tourId: "wb-leads",
      state: { fromSection: "website-builder" },
    },
    {
      icon: <Star size={19} />,
      title: "Website Review",
      route: `${builderBasePath}/dynamic/reviews`,
      description: "Visitor-submitted reviews awaiting moderation",
      color: "#7C3AED",
      meta: `${reviews.length} reviews`,
      tourId: "wb-reviews",
      state: { fromSection: "website-builder" },
    },
    {
      icon: <Briefcase size={19} />,
      title: "Careers",
      route: `${builderBasePath}/dynamic/careers`,
      description: "Job openings posted on your careers page",
      color: "#F59E0B",
      meta: `${careerJobs.length} postings`,
      tourId: "wb-careers",
      state: { fromSection: "website-builder" },
    },
  ];

  const metricCards: MetricCard[] = [
    {
      label: "Website status",
      value: !website ? "Not created" : isWebsitePublished ? "Live" : "Draft",
      note: isWebsitePublished
        ? publishedWebsiteUrl || "Visible to visitors"
        : website
          ? "Saved but not published yet"
          : "Create your website to go live",
      badge: isWebsitePublished ? "Published" : website ? "Draft" : "No site",
      progress: isWebsitePublished ? 100 : website ? 50 : 0,
      icon: Globe,
      tone: "blue",
    },
    {
      label: "Website leads",
      value: leads.length,
      note: `${stats.pendingLeads} awaiting follow-up`,
      badge: stats.pendingLeads ? "Follow up" : "Clear",
      progress: leads.length ? 100 : 0,
      icon: Magnet,
      tone: "amber",
    },
    {
      label: "Closed leads",
      value: stats.closedLeads,
      note: "Enquiries marked closed",
      badge: `${share(stats.closedLeads, leads.length)}% closed`,
      progress: share(stats.closedLeads, leads.length),
      icon: CheckCircle2,
      tone: "emerald",
    },
    {
      label: "Lead response",
      value: `${share(stats.closedLeads, leads.length)}%`,
      note: `${leads.length} enquiries received`,
      badge: "Closed vs total",
      progress: share(stats.closedLeads, leads.length),
      icon: Target,
      tone: "cyan",
    },
    {
      label: "Guest reviews",
      value: reviews.length,
      note: `${stats.approvedReviews} approved, visible on site`,
      badge: `${stats.approvedReviews} live`,
      progress: reviews.length ? 100 : 0,
      icon: Star,
      tone: "violet",
    },
    {
      label: "Reviews pending",
      value: stats.pendingReviews,
      note: "Awaiting moderation",
      badge: stats.pendingReviews ? "Needs review" : "Clear",
      progress: share(stats.pendingReviews, reviews.length),
      icon: Sparkles,
      tone: "rose",
    },
    {
      label: "Careers postings",
      value: careerJobs.length,
      note: `${stats.activeCareerJobs} currently active`,
      badge: "On website",
      progress: careerJobs.length ? 100 : 0,
      icon: Briefcase,
      tone: "blue",
    },
    {
      label: "Active openings",
      value: stats.activeCareerJobs,
      note: "Visible on your careers page",
      badge: stats.activeCareerJobs ? "Live" : "None",
      progress: share(stats.activeCareerJobs, careerJobs.length),
      icon: BadgeCheck,
      tone: "emerald",
    },
  ];

  return (
    <PageShell>
      <HeroBanner
        tourId="wb-dashboard-banner"
        image={techBannerImage}
        titlePrimary="Website Builder"
        titleAccent="Dashboard"
        description="Build and publish your company website, and track leads, reviews, and careers postings coming from it."
        tags={["Website", "Leads", "Reviews", "Careers"]}
      />

      {isWebsiteError && !isLoading ? (
        <div className="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-[11px] font-pmedium text-amber-800">
          <AlertTriangle size={16} />
          Website data could not be refreshed just now — existing values may be incomplete.
        </div>
      ) : null}

      {isLoading ? (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {Array.from({ length: 8 }, (_, key) => (
            <div key={key} className="h-[112px] animate-pulse rounded-2xl bg-slate-100" />
          ))}
        </div>
      ) : (
        <div className="mb-6">
          <MetricCardGrid tourId="wb-dashboard-stats" columns={4} cards={metricCards} />
        </div>
      )}

      <ModuleGridSection
        tourId="wb-dashboard-modules"
        title="Manage website builder"
        description="Build or edit your website, and review the leads, reviews, and careers postings it brings in."
        items={modules}
      />

        {!isLoading ? (
          <>
            <div className="mb-4">
              <ChartCard
                dataTour="wb-dashboard-lead-trend"
                title="Website Leads Trend"
                subtitle="Enquiries received through your website. Switch between fiscal-year, month, and week views."
              >
                <div>
                  <div className="mb-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div
                      data-tour="wb-lead-trend-period"
                      className="inline-flex w-fit rounded-lg border border-slate-200 bg-slate-50 p-1"
                    >
                      {(["Yearly", "Monthly", "Weekly"] as ActivityPeriod[]).map((period) => (
                        <button
                          key={period}
                          type="button"
                          onClick={() => setActivityPeriod(period)}
                          className={`rounded-md px-3.5 py-2 text-[10px] font-pmedium transition ${activityPeriod === period ? "bg-[#2563EB] text-white shadow-sm" : "text-slate-600 hover:bg-white hover:text-slate-900"}`}
                        >
                          {period}
                        </button>
                      ))}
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
                    series={[{ name: "Website leads", data: activityData.counts }]}
                  />
                  <div className="mt-2 flex items-center justify-center gap-4">
                    <button
                      type="button"
                      onClick={() => moveActivityPeriod(-1)}
                      aria-label="Previous website leads period"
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
                      aria-label="Next website leads period"
                      className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition hover:border-blue-200 hover:bg-blue-50 hover:text-blue-700"
                    >
                      <ChevronRight size={16} />
                    </button>
                  </div>
                </div>
              </ChartCard>
            </div>

            <div className="mb-4 grid grid-cols-1 gap-4 xl:grid-cols-2">
              <ChartCard dataTour="wb-dashboard-lead-pipeline" title="Lead Pipeline" subtitle="Current enquiry distribution by stage.">
                {leadPipeline.length ? (
                  <DonutChart
                    centerLabel="Leads"
                    labels={leadPipeline.map(([label]) => label)}
                    series={leadPipeline.map(([, value]) => value)}
                    colors={DONUT_PALETTE.slice(0, leadPipeline.length)}
                    tooltipValue={leadPipeline.map(([, value]) => `${value} leads`)}
                    wrapLabels
                  />
                ) : (
                  <Empty>No leads have been recorded from your website yet.</Empty>
                )}
              </ChartCard>
              <ChartCard dataTour="wb-dashboard-review-status" title="Review Status Breakdown" subtitle="Visitor reviews grouped by moderation status.">
                {reviewBreakdown.length ? (
                  <DonutChart
                    centerLabel="Reviews"
                    labels={reviewBreakdown.map((item) => item[0])}
                    series={reviewBreakdown.map((item) => item[1])}
                    colors={DONUT_PALETTE.slice(0, reviewBreakdown.length)}
                    tooltipValue={reviewBreakdown.map((item) => `${item[1]} reviews`)}
                    wrapLabels
                  />
                ) : (
                  <Empty>No reviews have been submitted yet.</Empty>
                )}
              </ChartCard>
            </div>

            <div className="grid grid-cols-1 gap-4">
              <ChartCard
                dataTour="wb-dashboard-recent"
                title="Recent Website Leads"
                subtitle="The latest enquiries received through your website."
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
                        {recentLeads.map((lead: any, index: number) => (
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
                              {dateLabel(lead.recievedDate || lead.receivedDate || lead.createdAt)}
                            </td>
                            <td className="truncate px-5 py-3">
                              <span
                                className={`rounded-md px-2 py-1 text-[9px] font-pmedium ${statusTone(lead.hostPanelStatus)}`}
                              >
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
                    <p>No leads have been recorded from your website yet.</p>
                    {!website ? (
                      <button
                        type="button"
                        onClick={() => navigate(createOrEditRoute, { state: createOrEditState })}
                        className="mt-3 inline-flex items-center justify-center rounded-lg bg-[#2563EB] px-4 py-2.5 text-[11px] font-pmedium uppercase tracking-wider text-white transition-colors hover:bg-blue-700"
                      >
                        Create Website
                      </button>
                    ) : null}
                  </div>
                )}
              </ChartCard>
            </div>
          </>
        ) : null}
    </PageShell>
  );
};

export default WebsiteBuilderDashboard;
