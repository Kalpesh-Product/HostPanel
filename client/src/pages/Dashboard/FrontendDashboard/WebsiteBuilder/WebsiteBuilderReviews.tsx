import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertTriangle, BadgeCheck, CheckCircle2, ExternalLink, Eye, EyeOff, FileText, Globe, ChevronDown, Sparkles, Star, Target, X, XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useSelector } from "react-redux";
import { format, isValid } from "date-fns";
import PageFrame from "../../../../components/Pages/PageFrame";
import PageShell from "../../../../components/page/PageShell";
import ModuleHeader from "../../../../components/page/ModuleHeader";
import MetricCardGrid from "../../../../components/page/MetricCardGrid";
import DataTable from "../../../../components/page/DataTable";
import useAuth from "../../../../hooks/useAuth";
import useAxiosPrivate from "../../../../hooks/useAxiosPrivate";
import { statusPillClass } from '../../../../lib/status-pill';
import { WebsiteReviewsSkeleton } from '../../../../components/ui/Skeleton';
import { isSameCompanyWebsite, resolveWebsiteEmptyAction } from './WebsiteBuilderReviews.helpers';

const STATUSES = ["pending", "approved", "rejected"];
const REVIEW_CACHE_KEY = "wbr_review_cache";

// Shared empty-state action styling — mirrors the CompanyLeads empty state.
const EMPTY_PRIMARY_ACTION_CLASS =
  "inline-flex items-center justify-center gap-2 rounded-lg bg-[#2563EB] px-4 py-2.5 text-[11px] font-pmedium uppercase tracking-wider text-white transition-colors hover:bg-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] focus-visible:ring-offset-2";

function formatDate(raw) {
  if (!raw) return "—";
  const d = new Date(raw);
  return isValid(d) ? format(d, "dd MMM yyyy") : "—";
}

function getInitials(value) {
  return String(value || "").trim().split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]).join("").toUpperCase() || "RV";
}

function getWebsiteReviewSource() {
  return "Website Reviews";
}

function StarRating({ count }) {
  const n = Number(count);
  if (!Number.isFinite(n) || !Number.isInteger(n) || n < 1 || n > 5) return <span className="text-slate-400 text-[12px] font-semibold">—</span>;
  return (
    <div className="flex items-center gap-0.5">
      {Array.from({ length: 5 }, (_, i) => (
        <Star key={i} size={12} className={i < n ? "text-amber-400 fill-amber-400" : "text-slate-300"} />
      ))}
    </div>
  );
}

export default function WebsiteBuilderReviews() {
  const selectedCompany = useSelector((state) => state.company.selectedCompany);
  const { auth } = useAuth();
  const queryClient = useQueryClient();
  const axiosPrivate = useAxiosPrivate();

  const [searchQuery, setSearchQuery] = useState("");
  const [stageFilter, setStageFilter] = useState("all");
  const [selectedReviewId, setSelectedReviewId] = useState(null);
  const [confirmAction, setConfirmAction] = useState(null);

  const companyId = (selectedCompany?.companyId ?? auth?.user?.companyId ?? "").trim();
  const workspaceId = (selectedCompany?.workspaceId ?? auth?.user?.primaryWorkspace ?? auth?.user?.workspaceId ?? "").trim();
  const companyName = (selectedCompany?.companyName ?? auth?.user?.companyName ?? "").trim();

  const { data: rawData, isPending, isError } = useQuery({
    queryKey: ["websiteReviews", companyId, workspaceId],
    enabled: !!(companyId || workspaceId),
    queryFn: async () => {
      const params = {};
      if (companyId) params.companyId = companyId;
      if (workspaceId) params.workspaceId = workspaceId;
      params.reviewScope = "website";
      const res = await axiosPrivate.get("/api/review", { params });
      const raw = res.data?.reviews ?? res.data?.data?.reviews ?? res.data?.data ?? res.data;
      return Array.isArray(raw) ? raw : [];
    },
  });

  // Same website lookup CompanyLeads uses, so both pages agree on whether the
  // host has no website, a saved draft, or a live site.
  const { data: website = null, isPending: isWebsitePending, isError: isWebsiteError } = useQuery({
    queryKey: ["companyWebsite", companyId, workspaceId, companyName],
    enabled: !!(companyId || workspaceId || companyName),
    queryFn: async () => {
      const response = await axiosPrivate.get("/api/editor/get-websites", {
        params: { companyId, workspaceId, businessName: companyName },
      });
      const websites = Array.isArray(response?.data) ? response.data : [];
      return websites.find((item) => isSameCompanyWebsite(item, companyId, workspaceId, companyName)) || null;
    },
  });

  const websiteAction = resolveWebsiteEmptyAction({ website, isWebsitePending, isWebsiteError });

  const [localCache, setLocalCache] = useState(() => {
    try {
      const stored = localStorage.getItem(REVIEW_CACHE_KEY);
      return stored ? JSON.parse(stored) : {};
    } catch {
      return {};
    }
  });

  useEffect(() => {
    localStorage.setItem(REVIEW_CACHE_KEY, JSON.stringify(localCache));
  }, [localCache]);

  const updateMutation = useMutation({
    mutationFn: async ({ reviewId, updates }) => {
      const res = await axiosPrivate.patch(`/api/review/${reviewId}`, updates);
      return res.data;
    },
    onSuccess: (data, { reviewId, updates }) => {
      if (Object.prototype.hasOwnProperty.call(updates, "isEnabled")) {
        toast.success(updates.isEnabled ? "Review enabled on the website." : "Review disabled on the website.");
      } else {
        toast.success(updates.status === "approved" ? "Review approved." : "Review rejected.");
      }
      const currentData = queryClient.getQueryData(["websiteReviews", companyId, workspaceId]);
      if (Array.isArray(currentData)) {
        const review = currentData.find((r) => r._id === reviewId);
        if (review) {
          const updatedReview = data?.review ?? data?.data?.review ?? {};
          setLocalCache((prev) => ({
            ...prev,
            [reviewId]: { ...review, ...prev[reviewId], ...updates, ...updatedReview },
          }));
        }
      }
    },
    onError: (error) => {
      toast.error(error?.response?.data?.message || "Failed to update review.");
    },
  });

  const reviews = useMemo(() => {
    const base = rawData ?? [];
    const cache = localCache;
    const cacheIds = Object.keys(cache);
    const merged = cacheIds.length === 0 ? [...base] : [...base];
    if (cacheIds.length > 0) {
      for (const id of cacheIds) {
        const idx = merged.findIndex((r) => r._id === id);
        if (idx >= 0) {
          merged[idx] = {
            ...merged[idx],
            status: cache[id].status,
            ...(typeof cache[id].isEnabled === "boolean" ? { isEnabled: cache[id].isEnabled } : {}),
          };
        } else {
          merged.push(cache[id]);
        }
      }
    }
    const statusOrder = { pending: 0, approved: 1, rejected: 2 };
    merged.sort((a, b) => {
      const aOrder = statusOrder[a.status || "pending"] ?? 99;
      const bOrder = statusOrder[b.status || "pending"] ?? 99;
      if (aOrder !== bOrder) return aOrder - bOrder;
      const aDate = new Date(a.createdAt || a.submittedAt || 0).getTime();
      const bDate = new Date(b.createdAt || b.submittedAt || 0).getTime();
      return bDate - aDate;
    });
    return merged;
  }, [rawData, localCache]);

  const handleStatusChange = (reviewId, newStatus) => {
    setConfirmAction({ reviewId, updates: { status: newStatus } });
  };

  const handleVisibilityChange = (reviewId, isEnabled) => {
    setConfirmAction({ reviewId, updates: { isEnabled } });
  };

  const confirmReviewChange = () => {
    if (!confirmAction) return;
    updateMutation.mutate(confirmAction);
    setConfirmAction(null);
    setSelectedReviewId(null);
  };

  const clearFilters = () => {
    setSearchQuery("");
    setStageFilter("all");
  };

  const reviewStats = useMemo(() => {
    const total = reviews.length;
    const pending = reviews.filter((r) => (r.status || "pending") === "pending").length;
    const approved = reviews.filter((r) => r.status === "approved").length;
    const rejected = reviews.filter((r) => r.status === "rejected").length;
    return [
      { label: "Total Reviews", value: total, icon: Target },
      { label: "Pending", value: pending, icon: Sparkles },
      { label: "Approved", value: approved, icon: BadgeCheck },
      { label: "Rejected", value: rejected, icon: X },
    ];
  }, [reviews]);

  const visibleReviews = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return reviews.filter((r) => {
      const matchesStage = stageFilter === "all" || (r.status || "pending") === stageFilter;
      const matchesQuery = !query || [r.name, getWebsiteReviewSource(), r.description]
        .filter(Boolean).some((v) => String(v).toLowerCase().includes(query));
      return matchesStage && matchesQuery;
    });
  }, [reviews, searchQuery, stageFilter]);

  const selectedReview = useMemo(
    () => reviews.find((r) => r._id === selectedReviewId) || null,
    [reviews, selectedReviewId],
  );

  if (!companyId && !workspaceId) {
    return (
      <div className="p-2 lg:p-2.5">
        <PageFrame>
          <p className="text-red-500 text-sm">Could not determine workspace identifier. Reviews cannot be loaded.</p>
        </PageFrame>
      </div>
    );
  }

  if (isPending) {
    return (
      <div className="min-h-full text-[#0F172A] font-sans text-[12px]">
        <PageFrame>
          <WebsiteReviewsSkeleton />
        </PageFrame>
      </div>
    );
  }

  if (isError) {
    return (
      <div className="p-2 lg:p-2.5">
        <PageFrame>
          <div className="py-12 text-center text-red-500 text-sm font-semibold">Failed to load reviews. Please try again.</div>
        </PageFrame>
      </div>
    );
  }

  return (
    <PageShell>

          <ModuleHeader
            tourId="wb-reviews-header"
            icon={Star}
            title="Website Review"
            subtitle="Visitor-submitted reviews for your website."
          />

          {/* STAT CARDS */}
          <MetricCardGrid
            tourId="wb-reviews-summary"
            columns={4}
            cards={[
              {
                label: "Total Reviews",
                value: reviewStats[0]?.value ?? 0,
                note: "Every review received",
                badge: "Website",
                progress: reviews.length ? 100 : 0,
                icon: Target,
                tone: "blue",
              },
              {
                label: "Pending",
                value: reviewStats[1]?.value ?? 0,
                note: "Awaiting moderation",
                badge: "Needs review",
                progress: reviews.length
                  ? Math.round(((reviewStats[1]?.value ?? 0) / reviews.length) * 100)
                  : 0,
                icon: Sparkles,
                tone: "amber",
              },
              {
                label: "Approved",
                value: reviewStats[2]?.value ?? 0,
                note: "Allowed on your website",
                badge: "Published",
                progress: reviews.length
                  ? Math.round(((reviewStats[2]?.value ?? 0) / reviews.length) * 100)
                  : 0,
                icon: BadgeCheck,
                tone: "emerald",
              },
              {
                label: "Rejected",
                value: reviewStats[3]?.value ?? 0,
                note: "Hidden from your website",
                badge: "Hidden",
                progress: reviews.length
                  ? Math.round(((reviewStats[3]?.value ?? 0) / reviews.length) * 100)
                  : 0,
                icon: X,
                tone: "rose",
              },
            ]}
          />

          {/* TABLE */}
          <DataTable
            tableTourId="wb-reviews-table"
            searchTourId="wb-reviews-search"
            searchPlaceholder="Search by name, source, description..."
            searchValue={searchQuery}
            onSearchChange={setSearchQuery}
            rows={visibleReviews}
            rowKey={(review) => review._id}
            pageSize={15}
            emptyIcon={Star}
            emptyText={
              reviews.length === 0
                ? "No reviews yet. New visitor reviews will appear here."
                : "No matching reviews found."
            }
            emptyAction={reviews.length === 0 ? { label: "Open Website Builder", to: "/key-apps/website-builder" } : undefined}
            filters={
              <div data-tour="wb-reviews-status-filter" className="relative flex items-center">
                <select
                  aria-label="Filter reviews by status"
                  value={stageFilter}
                  onChange={(event) => setStageFilter(event.target.value)}
                  className="h-10 cursor-pointer appearance-none rounded-xl border border-slate-200 bg-white pl-3 pr-9 text-[11px] font-pmedium text-slate-600 outline-none transition focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/20"
                >
                  <option value="all">All statuses</option>
                  {STATUSES.map((status) => (
                    <option key={status} value={status}>
                      {status.charAt(0).toUpperCase() + status.slice(1)}
                    </option>
                  ))}
                </select>
                <ChevronDown
                  size={13}
                  aria-hidden="true"
                  className="pointer-events-none absolute right-3 text-slate-400"
                />
              </div>
            }
            toolbarActions={
              stageFilter !== "all" || searchQuery ? (
                <button
                  type="button"
                  onClick={clearFilters}
                  className="h-10 whitespace-nowrap rounded-xl border border-slate-200 bg-white px-3 text-[10px] font-pmedium uppercase tracking-widest text-slate-600 transition hover:border-blue-200 hover:text-[#2563EB]"
                >
                  Clear filters
                </button>
              ) : undefined
            }
            columns={[
              {
                key: "reviewer",
                header: "Reviewer",
                render: (review) => (
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-slate-900 text-[10px] font-pmedium text-white shadow-sm">
                      {getInitials(review.name)}
                    </div>
                    <p className="text-[12px] font-pmedium text-slate-900">{review.name || "—"}</p>
                  </div>
                ),
              },
              {
                key: "rating",
                header: "Rating",
                render: (review) => <StarRating count={review.starCount} />,
              },
              {
                key: "description",
                header: "Description",
                render: (review) => (
                  <p className="max-w-[260px] truncate text-[12px] font-pmedium text-slate-600">
                    {review.description || "—"}
                  </p>
                ),
              },
              {
                key: "source",
                header: "Source",
                render: () => (
                  <span className="text-[12px] font-pmedium text-slate-700">
                    {getWebsiteReviewSource()}
                  </span>
                ),
              },
              {
                key: "status",
                header: "Status",
                render: (review) => (
                  <span className={statusPillClass(review.status || "pending")}>
                    {review.status || "pending"}
                  </span>
                ),
              },
              {
                key: "display",
                header: "Website Display",
                render: (review) =>
                  review.status === "approved" ? (
                    <span
                      className={`inline-flex rounded-full border px-2.5 py-1 text-[10px] font-pmedium uppercase tracking-wide ${
                        review.isEnabled === true
                          ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                          : "border-slate-200 bg-slate-50 text-slate-600"
                      }`}
                    >
                      {review.isEnabled === true ? "Enabled" : "Disabled"}
                    </span>
                  ) : (
                    <span className="text-[12px] font-pmedium text-slate-400">—</span>
                  ),
              },
              {
                key: "received",
                header: "Received Date",
                render: (review) => (
                  <p className="text-[12px] font-pmedium text-slate-700">
                    {formatDate(review.createdAt)}
                  </p>
                ),
              },
            ]}
            actions={(review) => (
              <button
                type="button"
                data-tour="wb-reviews-view"
                onClick={() => setSelectedReviewId(review._id)}
                title="View review"
                aria-label={`View review from ${review.name || "visitor"}`}
                className="rounded-lg bg-slate-100 p-1.5 text-slate-600 transition-all hover:bg-blue-100 hover:text-blue-700"
              >
                <Eye size={15} strokeWidth={2.5} />
              </button>
            )}
          />

          {reviews.length === 0 ? (
            <div className="flex flex-wrap items-center justify-center gap-2">
              <Link
                to={websiteAction.to}
                aria-disabled={websiteAction.disabled}
                className={`${EMPTY_PRIMARY_ACTION_CLASS} ${websiteAction.disabled ? "pointer-events-none opacity-60" : ""}`}
              >
                <Globe size={14} /> {websiteAction.label}
              </Link>
              {websiteAction.isWebsitePublished && websiteAction.publishedWebsiteUrl && (
                <a
                  href={websiteAction.publishedWebsiteUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-[11px] font-pmedium text-slate-600 transition-colors hover:border-blue-200 hover:bg-blue-50 hover:text-[#2563EB] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] focus-visible:ring-offset-2"
                >
                  <Eye size={14} /> View Live Website
                </a>
              )}
            </div>
          ) : null}

          {/* DETAIL MODAL */}
          {selectedReview && (
            <div className="fixed inset-0 bg-[#0F172A]/40 backdrop-blur-sm flex items-center justify-center z-50 p-3">
              <div
                className="bg-white rounded-[2rem] max-w-xl w-full shadow-2xl overflow-hidden flex flex-col animate-in zoom-in-95 duration-200 border border-white/70 max-h-[90dvh]"
                onClick={(e) => e.stopPropagation()}
              >
                {/* Header */}
                <div className="p-5 sm:p-6 border-b border-slate-100 bg-blue-50/30 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-11 h-11 rounded-full flex items-center justify-center text-[12px] font-pmedium shadow-sm shrink-0 bg-[#2563EB] text-white">
                      {getInitials(selectedReview.name)}
                    </div>
                    <div className="min-w-0">
                      <h2 className="text-base lg:text-lg font-pmedium tracking-tight text-slate-800 truncate">{selectedReview.name || "Anonymous"}</h2>
                      <div className="flex items-center gap-2 mt-1 flex-wrap">
                        <span className={statusPillClass(selectedReview.status || "pending")}>{selectedReview.status || "pending"}</span>
                        <span className={statusPillClass(getWebsiteReviewSource())}>{getWebsiteReviewSource()}</span>
                      </div>
                    </div>
                  </div>
                  <button type="button" onClick={() => setSelectedReviewId(null)} className="w-8 h-8 bg-white border border-slate-200 rounded-xl flex items-center justify-center text-slate-400 shadow-sm hover:text-slate-700 hover:bg-slate-50 transition-colors shrink-0"><X size={16} /></button>
                </div>

                {/* Body */}
                <div className="p-5 sm:p-6 space-y-5 overflow-y-auto bg-white">
                  <div>
                    <h3 className="text-[10px] font-pmedium text-slate-500 uppercase tracking-widest border-b border-slate-100 pb-2 mb-3 flex items-center gap-2">
                      <Star size={14} /> Review Details
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-slate-50/60 p-4 rounded-2xl border border-slate-100">
                      <div>
                        <p className="text-[9px] text-slate-500 uppercase font-pmedium tracking-widest mb-1">Rating</p>
                        <StarRating count={selectedReview.starCount} />
                      </div>
                      <div>
                        <p className="text-[9px] text-slate-500 uppercase font-pmedium tracking-widest mb-1">Source</p>
                        <p className="text-[12px] font-pmedium text-slate-900">{getWebsiteReviewSource()}</p>
                      </div>
                      <div>
                        <p className="text-[9px] text-slate-500 uppercase font-pmedium tracking-widest mb-1">Received On</p>
                        <p className="text-[12px] font-pmedium text-slate-900">{formatDate(selectedReview.createdAt)}</p>
                      </div>
                      {selectedReview.reviewLink && (
                        <div>
                          <p className="text-[9px] text-slate-500 uppercase font-pmedium tracking-widest mb-1">Review Link</p>
                          <a href={selectedReview.reviewLink} target="_blank" rel="noreferrer"
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-blue-50 text-blue-700 border border-blue-100 rounded-lg text-[10px] font-pmedium tracking-wide hover:bg-blue-100 transition-colors"
                          ><ExternalLink size={11} /> Open Review Link</a>
                        </div>
                      )}
                    </div>
                  </div>

                  <div>
                    <h3 className="text-[10px] font-pmedium text-slate-500 uppercase tracking-widest border-b border-slate-100 pb-2 mb-3 flex items-center gap-2">
                      <FileText size={14} /> Description
                    </h3>
                    <div className="bg-slate-50/60 p-4 rounded-2xl border border-slate-100">
                      <p className="text-[12px] font-pmedium leading-5 text-slate-700">{selectedReview.description || "No description provided."}</p>
                    </div>
                  </div>
                </div>

                {/* Footer */}
                <div className="p-4 sm:p-5 bg-slate-50 border-t border-slate-100 shrink-0 flex gap-2.5">
                  {(selectedReview.status || "pending") === "pending" ? (
                    <>
                      <button type="button" onClick={() => handleStatusChange(selectedReview._id, "rejected")}
                        className="flex-1 py-2.5 bg-white border border-red-200 text-red-600 rounded-xl font-pmedium text-[12px] hover:bg-red-50 transition-colors shadow-sm flex items-center justify-center gap-1.5"
                      ><XCircle size={14} /> Reject</button>
                      <button type="button" onClick={() => handleStatusChange(selectedReview._id, "approved")}
                        className="flex-1 py-2.5 bg-[#2563EB] text-white rounded-xl font-pmedium text-[12px] shadow-sm hover:bg-blue-700 transition-all flex items-center justify-center gap-1.5"
                      ><CheckCircle2 size={14} /> Approve</button>
                    </>
                  ) : selectedReview.status === "approved" ? (
                    <>
                      <button type="button" onClick={() => setSelectedReviewId(null)} className="flex-1 py-2.5 bg-white border border-slate-200 text-slate-600 rounded-xl font-pmedium text-[12px] shadow-sm hover:bg-slate-100 transition-colors">Close</button>
                      <button
                        type="button"
                        onClick={() => handleVisibilityChange(selectedReview._id, selectedReview.isEnabled !== true)}
                        className={`flex-1 py-2.5 rounded-xl font-pmedium text-[12px] shadow-sm transition-all flex items-center justify-center gap-1.5 ${
                          selectedReview.isEnabled === true
                            ? "bg-white border border-rose-200 text-rose-600 hover:bg-rose-50"
                            : "bg-[#2563EB] text-white hover:bg-blue-700"
                        }`}
                      >
                        {selectedReview.isEnabled === true ? <EyeOff size={14} /> : <Eye size={14} />}
                        {selectedReview.isEnabled === true ? "Disable" : "Enable"}
                      </button>
                    </>
                  ) : (
                    <>
                      <span className="flex-1 flex items-center justify-center text-[11px] font-pmedium text-slate-500">This review has already been {selectedReview.status}.</span>
                      <button type="button" onClick={() => setSelectedReviewId(null)} className="flex-1 py-2.5 bg-[#2563EB] text-white rounded-xl font-pmedium text-[12px] shadow-sm hover:bg-blue-700 transition-all">Close</button>
                    </>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* CONFIRMATION MODAL */}
          {confirmAction && (
            <div className="fixed inset-0 z-[9999] overflow-hidden bg-[#0F172A]/60 backdrop-blur-md p-3 sm:p-4 flex items-center justify-center">
              <div className="absolute inset-0 bg-[#0F172A]/60 backdrop-blur-sm" />
              <div className="relative z-10 flex flex-col w-full max-w-[420px] overflow-hidden rounded-[2rem] border border-white/80 bg-white shadow-2xl p-6 text-center">
                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-amber-50 mb-4">
                  <AlertTriangle size={28} className="text-amber-500" />
                </div>
                <h3 className="text-base font-black text-slate-900 mb-2">
                  {confirmAction.updates.status === "approved"
                    ? "Approve Review?"
                    : confirmAction.updates.status === "rejected"
                      ? "Reject Review?"
                      : confirmAction.updates.isEnabled
                        ? "Enable Review?"
                        : "Disable Review?"}
                </h3>
                <p className="text-[13px] font-medium text-slate-500 leading-relaxed mb-6">
                  {confirmAction.updates.status === "approved"
                    ? "Once approved, you can choose whether to enable this review on your hosted website. This action cannot be undone."
                    : confirmAction.updates.status === "rejected"
                      ? "Once rejected, the review will never be displayed on your website. This action cannot be undone."
                      : confirmAction.updates.isEnabled
                        ? "This approved review will be displayed on your hosted website."
                        : "This review will be hidden from your hosted website, but it will remain approved."
                  }
                </p>
                <div className="flex items-center gap-2.5">
                  <button type="button" onClick={() => setConfirmAction(null)}
                    className="flex-1 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-[11px] font-pmedium uppercase tracking-widest text-slate-600 transition hover:bg-slate-50"
                  >Cancel</button>
                  <button type="button" onClick={confirmReviewChange}
                    className={`flex-1 rounded-xl px-4 py-2.5 text-[11px] font-pmedium uppercase tracking-widest text-white transition ${
                      confirmAction.updates.status === "approved" || confirmAction.updates.isEnabled
                        ? "bg-emerald-600 hover:bg-emerald-700"
                        : "bg-rose-600 hover:bg-rose-700"
                    }`}
                  >
                    Yes, {confirmAction.updates.status === "approved"
                      ? "Approve"
                      : confirmAction.updates.status === "rejected"
                        ? "Reject"
                        : confirmAction.updates.isEnabled
                          ? "Enable"
                          : "Disable"}
                  </button>
                </div>
              </div>
            </div>
          )}

    </PageShell>
  );
}
