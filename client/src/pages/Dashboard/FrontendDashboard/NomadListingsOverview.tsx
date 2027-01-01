// @ts-nocheck
import { useEffect, useMemo, useState } from "react";
import useAxiosPrivate from "../../../hooks/useAxiosPrivate";
import { useMutation, useQuery } from "@tanstack/react-query";
import ExistingCompanyClaimModal, {
  CLAIM_STATUS_QUERY_KEY,
} from "./ExistingCompanyClaimModal";
import PageShell from "../../../components/page/PageShell";
import ModuleHeader from "../../../components/page/ModuleHeader";
import MetricCardGrid, { type MetricCard } from "../../../components/page/MetricCardGrid";
import DataTable from "../../../components/page/DataTable";
import DatePickerField from "../../../components/ui/DatePickerField";
import { useLocation, useNavigate } from "react-router-dom";
import useAuth from "../../../hooks/useAuth";
import useRefresh from "../../../hooks/useRefresh";
import { toast } from "sonner";
import { AlertTriangle, Building2, CheckCircle2, ChevronDown, Edit3, ExternalLink, Eye, Globe, Layers, ListChecks, Loader2, Lock, Plus, RotateCcw, Search, Target, Trash2, XCircle } from "lucide-react";
import { MdVerified } from "react-icons/md";
import { statusPillClass } from '../../../lib/status-pill';
import useNomadListingCapacity, {
  normalizeNomadListingType,
} from "../../../hooks/useNomadListingCapacity";

function getInitials(value) {
  return String(value || "").trim().split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]).join("").toUpperCase() || "N";
}

// Public page for a listing on wono.co — same URL shape the Nomads site itself
// uses as the canonical fallback (name in the path, type as a query param).
// City/country ride along because a cold page load has no router state: the
// Nomads header would otherwise fall back to the visitor's last remembered
// search (e.g. "Goa Events") instead of the listing's own city.
function getLiveListingUrl(item) {
  const name = String(item?.companyName || "").trim();
  if (!name) return "";
  const params = new URLSearchParams();
  const type = String(item?.companyType || "").trim();
  const city = String(item?.city || "").trim();
  const country = String(item?.country || "").trim();
  if (type) params.set("companyType", type);
  if (city) params.set("state", city);
  if (country) params.set("country", country);
  const query = params.toString();
  return `https://wono.co/listings/${encodeURIComponent(name)}${query ? `?${query}` : ""}`;
}

function formatVerificationExpiry(value) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("en-US", { month: "short", day: "2-digit", year: "numeric" });
}

// Shared empty-state action styling — mirrors the CompanyLeads empty state.
const EMPTY_PRIMARY_ACTION_CLASS =
  "inline-flex items-center justify-center gap-2 rounded-lg bg-[#2563EB] px-4 py-2.5 text-[11px] font-pmedium uppercase tracking-wider text-white transition-colors hover:bg-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] focus-visible:ring-offset-2";
const EMPTY_SECONDARY_ACTION_CLASS =
  "inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-[11px] font-pmedium text-slate-600 transition-colors hover:border-blue-200 hover:bg-blue-50 hover:text-[#2563EB] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] focus-visible:ring-offset-2";

export default function NomadListingsOverview() {
  const axios = useAxiosPrivate();
  const navigate = useNavigate();
  const { auth } = useAuth();
  const user = auth?.user;
  const [requestSent, setRequestSent] = useState(Boolean(user?.companiesListingRequested));
  const [requestedTypes, setRequestedTypes] = useState([]);

  const [statusFilter, setStatusFilter] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [createdDateFilter, setCreatedDateFilter] = useState("");
  const renderLegacyTable = false;
  // Mirrors UnitManagementPage's delete-confirmation modal design: a real
  // confirm dialog for the delete itself, and a separate "you can't yet"
  // dialog when Master Status is still active.
  const [deletingListing, setDeletingListing] = useState(null);
  const [blockedDeleteListing, setBlockedDeleteListing] = useState(null);

  const companyId = user?.effectiveNomadsCompanyId || user?.companyId || "";
  const ownCompanyId = user?.companyId || "";
  const isLinkedToExistingCompany = Boolean(
    user?.effectiveNomadsCompanyId &&
      ownCompanyId &&
      user.effectiveNomadsCompanyId !== ownCompanyId,
  );

  const [showClaimModal, setShowClaimModal] = useState(false);

  // Arriving from the dashboard's "Verify Existing Listings" button opens the
  // claim dialog straight away; the state is cleared so a refresh doesn't
  // reopen it.
  const location = useLocation();
  useEffect(() => {
    if (!location.state?.openVerify) return;
    setShowClaimModal(true);
    navigate(location.pathname, { replace: true, state: {} });
  }, [location.state, location.pathname, navigate]);

  // Host-initiated claim on an existing Companies-page company — drives the
  // "Verify Listings" button label (pending / rejected) below.
  const { data: claimStatus } = useQuery({
    queryKey: CLAIM_STATUS_QUERY_KEY,
    queryFn: async () => (await axios.get("/api/listings/existing-company/status")).data,
  });

  // This status is read fresh from the DB every time, so it flips to
  // "linked" the moment staff approve — but companyId above comes from
  // user.effectiveNomadsCompanyId, which is only recomputed on login/token
  // refresh, not on every request. Without this, the "approved" banner shows
  // immediately while the listings table (fetched by that stale companyId)
  // stays empty until something else happens to trigger a token refresh
  // (e.g. the access token expiring while navigating elsewhere). Pulling a
  // fresh user the moment we see `linked` flip true — while our own copy of
  // it is still false — closes that gap without waiting for one.
  const refresh = useRefresh();
  useEffect(() => {
    if (!claimStatus?.linked || isLinkedToExistingCompany) return;
    refresh().catch(() => {});
  }, [claimStatus?.linked, isLinkedToExistingCompany, refresh]);

  // While the existing-listings request is with our team, show the listings it
  // covers (read-only) so the host can see what's being verified.
  const pendingClaimCompanyId =
    claimStatus?.status === "pending" ? claimStatus?.nomadsCompanyId || "" : "";
  const { data: pendingClaimListings = [] } = useQuery({
    queryKey: ["pending-claim-listings", pendingClaimCompanyId],
    enabled: Boolean(pendingClaimCompanyId),
    retry: false,
    queryFn: async () =>
      (
        await axios.get(
          `/api/listings/existing-company/${encodeURIComponent(pendingClaimCompanyId)}/listings`,
        )
      ).data?.listings || [],
  });

  // Once staff have created this company's Companies entry, "request to be
  // listed" is done — don't keep offering it. Same proxy the website builder
  // uses; a 404 just means no record yet.
  const { data: nomadLinkMeta } = useQuery({
    queryKey: ["nomad-listing-status", ownCompanyId],
    enabled: Boolean(ownCompanyId) && !isLinkedToExistingCompany,
    retry: false,
    queryFn: async () => {
      try {
        return (await axios.get(`/api/nomad-listing-status/${encodeURIComponent(ownCompanyId)}`)).data;
      } catch (error) {
        if (error?.response?.status === 404) return null;
        throw error;
      }
    },
  });
  const alreadyInCompanies = Boolean(nomadLinkMeta?.alreadyInCompanies);

  const { mutate: requestCompaniesListing, isPending: isRequesting } = useMutation({
    mutationFn: async () => {
      const res = await axios.post("/api/listings/request-companies-listing", {
        types: requestedTypes,
      });
      return res.data;
    },
    onSuccess: (data) => {
      toast.success(data?.message || "Request sent");
      setRequestSent(true);
    },
    onError: (error) => {
      toast.error(error?.response?.data?.message || "Failed to send request");
    },
  });

  // "Master Status" (isActive) is our team's review flag, set from Master
  // Panel. "Host Status" (isPublic) is this toggle — whether the host wants
  // the listing actually shown on the Nomads website. Turning it on only
  // works once Master Status is active; the server enforces that too.
  const { mutate: toggleVisibility, isPending: isTogglingVisibility } = useMutation({
    mutationFn: async ({ businessId, isPublic }) => {
      const res = await axios.patch("/api/listings/set-listing-visibility", {
        businessId,
        companyId,
        isPublic,
      });
      return res.data;
    },
    onSuccess: (data) => {
      toast.success(data?.message || "Visibility updated");
      void refetchListings();
    },
    onError: (error) => {
      toast.error(error?.response?.data?.message || "Failed to update visibility");
    },
  });

  // Soft delete — only allowed while Master Status is inactive. Deleting
  // frees the listing's plan slot immediately, so it stops counting toward
  // the limit/type-usage the moment this succeeds (useNomadListingCapacity
  // already excludes isDeleted listings from those counts).
  const { mutate: deleteListingMutate, isPending: isDeleting } = useMutation({
    mutationFn: async ({ businessId }) => {
      const res = await axios.patch("/api/listings/delete-listing", {
        businessId,
        companyId,
      });
      return res.data;
    },
    onSuccess: (data) => {
      toast.success(data?.message || "Listing deleted");
      setDeletingListing(null);
      void refetchListings();
    },
    onError: (error) => {
      toast.error(error?.response?.data?.message || "Failed to delete listing");
    },
  });

  const { mutate: requestRecovery, isPending: isRequestingRecovery } = useMutation({
    mutationFn: async ({ businessId }) => {
      const res = await axios.patch("/api/listings/request-listing-recovery", {
        businessId,
        companyId,
      });
      return res.data;
    },
    onSuccess: (data) => {
      toast.success(data?.message || "Recovery requested");
      void refetchListings();
    },
    onError: (error) => {
      toast.error(error?.response?.data?.message || "Failed to request recovery");
    },
  });

  const handleDeleteClick = (item) => {
    // Gated on Visibility (isPublic) — the host's own toggle — not Master
    // Status, which is staff's flag and shouldn't block a host action.
    if (item.isPublic) {
      setBlockedDeleteListing(item);
      return;
    }
    setDeletingListing(item);
  };

  const handleConfirmDeleteListing = () => {
    if (!deletingListing) return;
    deleteListingMutate({ businessId: deletingListing.businessId });
  };

  const {
    listings,
    limit,
    used: totalListings,
    enabledCount,
    isAtEnabledLimit,
    enabledLimitMessage,
    remaining,
    isAtLimit,
    isPending,
    isError,
    limitMessage,
    typeLimit,
    usedTypes,
    refetchListings,
  } = useNomadListingCapacity(companyId);

  // Deleted listings are excluded here too — they're not really "inactive",
  // they're gone (until recovered), and already don't count toward the plan
  // limit (totalListings, from the hook's `used`).
  const nonDeletedListings = listings.filter((l) => !l.isDeleted);
  const activeListings = nonDeletedListings.filter((l) => l.isActive).length;
  const inactiveListings = nonDeletedListings.filter((l) => !l.isActive).length;
  const deletedListings = listings.filter((l) => l.isDeleted).length;

  // Distinct product types among the host's own existing listings — the
  // set staff can be asked to activate a subset of.
  const availableTypes = useMemo(() => {
    const seen = new Map();
    nonDeletedListings.forEach((l) => {
      const normalized = normalizeNomadListingType(l?.companyType);
      if (normalized && !seen.has(normalized)) {
        seen.set(normalized, l.companyType);
      }
    });
    return Array.from(seen.entries()).map(([normalized, label]) => ({ normalized, label }));
  }, [nonDeletedListings]);

  // Label only — the Verify Business page itself now shows eligibility and
  // status per listing, so this button always opens it rather than gating
  // the click here too.
  const verifiedListing = listings.find((l) => l.isVerified);

  // Verification opens up once there is at least one active, public listing, or
  // once a request to bring existing wono.co listings here has been approved.
  // A host who is already verified can always open it to manage the badge.
  const canVerifyBusiness =
    Boolean(verifiedListing) ||
    listings.some((l) => l.isActive && l.isPublic) ||
    (listings.length > 0 &&
      (claimStatus?.status === "approved" || claimStatus?.linked || isLinkedToExistingCompany));

  const handleVerifyBusinessClick = () => {
    if (!canVerifyBusiness) return;
    navigate("/key-apps/verify-business");
  };

  const toggleRequestedType = (normalized) => {
    setRequestedTypes((prev) => {
      if (prev.includes(normalized)) {
        return prev.filter((t) => t !== normalized);
      }
      if (typeLimit !== null && prev.length >= typeLimit) {
        toast.error(
          `You can select up to ${typeLimit} product types on your current plan.`,
          { position: "bottom-right" },
        );
        return prev;
      }
      return [...prev, normalized];
    });
  };

  const filteredListings = useMemo(() => {
    let result = listings;
    if (statusFilter === "active") result = result.filter((l) => l.isActive);
    if (statusFilter === "inactive") result = result.filter((l) => !l.isActive);
    if (createdDateFilter) result = result.filter((l) => String(l.createdAt || l.createdDate || "").slice(0, 10) === createdDateFilter);
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      result = result.filter(
        (l) =>
          l.companyName?.toLowerCase()?.includes(q) ||
          l.companyTitle?.toLowerCase()?.includes(q) ||
          l.companyType?.toLowerCase()?.includes(q) ||
          l.city?.toLowerCase()?.includes(q) ||
          l.country?.toLowerCase()?.includes(q),
      );
    }
    return result;
  }, [listings, statusFilter, searchQuery, createdDateFilter]);

  // Listings of the requested company (still with our team) are shown in the
  // same table as read-only rows. They have no Active/Inactive state yet, so
  // they only appear under "All", and follow the search box like the rest.
  const pendingRows = useMemo(() => {
    if (statusFilter !== "all") return [];
    const q = searchQuery.trim().toLowerCase();
    return pendingClaimListings.filter(
      (l) =>
        !q ||
        [l.companyName, l.companyTitle, l.companyType, l.city, l.state, l.country].some((value) =>
          String(value || "").toLowerCase().includes(q),
        ),
    );
  }, [pendingClaimListings, statusFilter, searchQuery]);

  const handleAddClick = () => {
    if (isAtLimit) {
      toast.error(limitMessage, { position: "bottom-right" });
      return;
    }
    navigate(`/key-apps/nomad-listings/add`, { state: { companyId } });
  };

  const clearFilters = () => {
    setStatusFilter("all");
    setSearchQuery("");
    setCreatedDateFilter("");
  };

  const handleEdit = (item) => {
    sessionStorage.setItem("companyId", companyId);
    sessionStorage.setItem("companyName", item?.companyName || "");
    sessionStorage.setItem("businessId", item?.businessId || "");
    navigate(`/key-apps/nomad-listings/edit`, {
      state: { website: item, companyId, isLoading: isPending },
    });
  };

  const handleView = (item) => {
    sessionStorage.setItem("companyId", companyId);
    sessionStorage.setItem("companyName", item?.companyName || "");
    sessionStorage.setItem("businessId", item?.businessId || "");
    navigate(`/key-apps/nomad-listings/view`, {
      state: { website: item, companyId, isLoading: isPending, mode: "view" },
    });
  };

  const listingCards: MetricCard[] = [
    { label: "Total Listings", value: totalListings, note: "Listings using your plan capacity", badge: limit === null ? "Unlimited" : `${remaining ?? 0} left`, progress: limit ? Math.round((totalListings / limit) * 100) : totalListings ? 100 : 0, icon: Layers, tone: "blue" },
    { label: "Active", value: activeListings, note: "Approved listings ready for visibility", badge: activeListings ? "Live" : "None", progress: totalListings ? Math.round((activeListings / totalListings) * 100) : 0, icon: CheckCircle2, tone: "emerald" },
    { label: "Inactive", value: inactiveListings, note: "Listings awaiting action or approval", badge: inactiveListings ? "Needs attention" : "Clear", progress: totalListings ? Math.round((inactiveListings / totalListings) * 100) : 0, icon: XCircle, tone: "rose" },
    { label: "Product Types", value: typeLimit === null ? usedTypes : `${usedTypes}/${typeLimit}`, note: "Distinct listing types in use", badge: typeLimit === null ? "Unlimited" : `${Math.max(0, typeLimit - usedTypes)} left`, progress: typeLimit ? Math.round((usedTypes / typeLimit) * 100) : usedTypes ? 100 : 0, icon: Layers, tone: "violet" },
    { label: "Listings Left", value: remaining === null ? "Unlimited" : remaining, note: "Additional listings available", badge: isAtLimit ? "Limit reached" : "Available", progress: limit ? Math.round(((remaining || 0) / limit) * 100) : 100, icon: ListChecks, tone: "cyan" },
  ];

  const tableRows = [
    ...filteredListings.map((listing) => ({ kind: "listing", listing })),
    ...pendingRows.map((listing) => ({ kind: "pending", listing })),
  ];

  return (
    <div className="min-h-full text-[#0F172A] font-sans text-[12px]">
      <PageShell>
        <div className="flex flex-col gap-4">
          {/* HEADER */}
          <ModuleHeader
            tourId="nomad-header"
            icon={Layers}
            title="Listings"
            subtitle="Manage your co-working and co-living space listings across Nomads Listings."
          />

          {/* VERIFY EXISTING LISTINGS - STATUS */}
          {claimStatus?.status === "pending" && (
            <div className="flex items-center justify-between gap-4 p-4 rounded-2xl border border-blue-200 bg-blue-50">
              <div className="font-pmedium text-slate-700">
                Verification pending — your request for <b>{claimStatus.nomadsCompanyName || "the selected company"}</b>
                {claimStatus.listingCount ? ` (${claimStatus.listingCount} listings)` : ""} and its verified badge (free for 3 months) is with our team.
              </div>
            </div>
          )}
          {claimStatus?.status === "rejected" && !claimStatus?.linked && (
            <div className="flex flex-col items-start justify-between gap-3 p-4 rounded-2xl border border-rose-200 sm:flex-row sm:items-center sm:gap-4 bg-rose-50">
              <div className="font-pmedium text-slate-700">
                Verification rejected
                {claimStatus.rejectionReason ? `: ${claimStatus.rejectionReason}` : "."} You can correct the details and submit again.
              </div>
              <button
                type="button"
                onClick={() => setShowClaimModal(true)}
                className="bg-[#2563EB] text-white px-4 py-2 rounded-xl font-pmedium text-[10px] uppercase tracking-wider shadow-sm hover:bg-blue-700 transition-all whitespace-nowrap"
              >
                Resubmit
              </button>
            </div>
          )}
          {claimStatus?.status === "approved" && (
            <div className="flex items-center gap-2 p-4 rounded-2xl border border-emerald-200 bg-emerald-50 font-pmedium text-slate-700">
              <CheckCircle2 size={16} className="text-emerald-600 shrink-0" />
              <span>Verification approved — the listings of <b>{claimStatus.nomadsCompanyName || "your company"}</b> are now part of your account and Verified.</span>
            </div>
          )}

          {/* REQUEST BANNER */}
          {!isLinkedToExistingCompany && !claimStatus?.linked && !alreadyInCompanies && !!listings.length && (
            <div data-tour="nomad-request-banner" className="flex flex-col gap-3 p-4 rounded-2xl border border-blue-200 bg-blue-50">
              <div className="flex flex-col items-start justify-between gap-3 sm:flex-row sm:items-center sm:gap-4">
                <div className="font-pmedium text-gray-700">
                  {requestSent ? (
                    <>Your request is pending review by our team.</>
                  ) : (
                    <>Want your listing to also appear on our public Companies directory? Pick which product types you'd like activated{typeLimit !== null ? ` (up to ${typeLimit} on your plan)` : ""} and request review.</>
                  )}
                </div>
                {!requestSent && (
                  <button
                    type="button"
                    disabled={isRequesting || !requestedTypes.length}
                    data-readonly-write onClick={() => requestCompaniesListing()}
                    className="bg-[#2563EB] text-white px-4 py-2 rounded-xl font-pmedium text-[10px] uppercase tracking-wider shadow-sm hover:bg-blue-700 disabled:opacity-60 disabled:cursor-not-allowed transition-all whitespace-nowrap"
                  >
                    {isRequesting ? "Sending..." : "Request to be listed"}
                  </button>
                )}
              </div>
              {!requestSent && !!availableTypes.length && (
                <div className="flex flex-wrap gap-3">
                  {availableTypes.map(({ normalized, label }) => {
                    const checked = requestedTypes.includes(normalized);
                    const disabled =
                      !checked && typeLimit !== null && requestedTypes.length >= typeLimit;
                    return (
                      <label
                        key={normalized}
                        className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-[11px] font-pmedium capitalize cursor-pointer transition-colors ${
                          checked
                            ? "border-blue-500 bg-blue-100 text-blue-700"
                            : "border-slate-200 bg-white text-slate-600"
                        } ${disabled ? "opacity-50 cursor-not-allowed" : ""}`}
                      >
                        <input
                          type="checkbox"
                          className="accent-blue-600"
                          checked={checked}
                          disabled={disabled}
                          onChange={() => toggleRequestedType(normalized)}
                        />
                        {label}
                      </label>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* STAT CARDS */}
          <MetricCardGrid tourId="nomad-summary" columns={5} cards={listingCards} />

          <DataTable
            tableTourId="nomad-table"
            rows={tableRows}
            rowKey={(row) => `${row.kind}-${row.listing.businessId || row.listing._id || row.listing.companyTitle}`}
            loading={isPending}
            emptyText={isError ? "Listings could not be loaded. Try refreshing this page." : listings.length === 0 ? "No listings yet. Add a listing or verify existing wono.co listings." : "No listings match the selected filters."}
            searchValue={searchQuery}
            onSearchChange={setSearchQuery}
            searchPlaceholder="Search by name, type, city..."
            searchTourId="nomad-search"
            pageSize={15}
            filters={
              <div className="flex flex-wrap items-center gap-2">
                <DatePickerField value={createdDateFilter} onChange={setCreatedDateFilter} ariaLabel="Listing creation date" placeholder="Created date" size="compact" className="w-[146px]" />
                <div data-tour="nomad-status-filter" className="relative flex items-center">
                  <select
                    aria-label="Filter listings by status"
                    value={statusFilter}
                    onChange={(event) => setStatusFilter(event.target.value)}
                    className="h-10 cursor-pointer appearance-none rounded-xl border border-slate-200 bg-white pl-3 pr-9 text-[11px] font-pmedium text-slate-600 outline-none transition focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/20"
                  >
                    <option value="all">All statuses</option>
                    <option value="active">Active</option>
                    <option value="inactive">Inactive</option>
                  </select>
                  <ChevronDown size={13} aria-hidden="true" className="pointer-events-none absolute right-3 text-slate-400" />
                </div>
              </div>
            }
            toolbarActions={
              <div className="flex flex-wrap items-center gap-2">
                <button data-tour="nomad-add-listing" type="button" onClick={handleAddClick} aria-disabled={isAtLimit} title={isAtLimit ? limitMessage : "Add a new listing"} className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#2563EB] px-4 text-[10px] font-pmedium uppercase tracking-widest text-white shadow-sm transition hover:bg-blue-700 disabled:opacity-50">
                  <Plus size={13} /> Add Listing
                </button>
                {!isLinkedToExistingCompany && !claimStatus?.linked && (claimStatus?.status || !nonDeletedListings.length) ? (
                  <button data-tour="nomad-claim-listings" type="button" onClick={() => setShowClaimModal(true)} className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-blue-200 bg-white px-3 text-[10px] font-pmedium uppercase tracking-widest text-[#2563EB] hover:bg-blue-50">
                    <Building2 size={13} /> Verify Existing
                  </button>
                ) : null}
                <button data-tour="nomad-verify-business" type="button" data-readonly-write onClick={handleVerifyBusinessClick} disabled={!canVerifyBusiness} title={!canVerifyBusiness ? "Add and activate a listing — or get your existing wono.co listings approved — to enable verification" : verifiedListing ? "Manage your verification badge on Nomads" : "Verify your business on Nomads — free for the first 3 months"} className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-blue-200 bg-white px-3 text-[10px] font-pmedium uppercase tracking-widest text-[#2563EB] hover:bg-blue-50 disabled:cursor-not-allowed disabled:opacity-50">
                  <MdVerified size={15} /> {verifiedListing ? "Manage Verification" : "Verify Business"}
                </button>
              </div>
            }
            columns={[
              { key: "company", header: "Company", render: ({ listing }) => <div className="flex items-center gap-2.5"><div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-slate-900 text-[9px] font-pmedium text-white">{getInitials(listing.companyName || claimStatus?.nomadsCompanyName)}</div><span className="inline-flex items-center gap-1 text-slate-900">{listing.companyName || claimStatus?.nomadsCompanyName || "—"}{listing.isVerified ? <MdVerified size={14} className="text-[#1d9bf0]" /> : null}</span></div> },
              { key: "title", header: "Title", render: ({ listing }) => listing.companyTitle || "—" },
              { key: "type", header: "Type", render: ({ listing }) => <span className="capitalize">{listing.companyType || "—"}</span> },
              { key: "location", header: "Location", render: ({ listing }) => [listing.city, listing.state, listing.country].filter(Boolean).join(" · ") || "—" },
              { key: "master", header: "Master Status", render: ({ kind, listing }) => kind === "pending" ? <span className={statusPillClass("Pending")}>Verification Pending</span> : <span className={statusPillClass(listing.isActive ? "Active" : "Inactive")}>{listing.isActive ? "Active" : "Inactive"}</span> },
              { key: "visibility", header: "Visibility", render: ({ kind, listing }) => kind === "pending" ? <span className={statusPillClass("Pending")}>Verification Pending</span> : <span className={statusPillClass(listing.isPublic ? "Active" : "Inactive")}>{listing.isPublic ? "Public" : "Hidden"}</span> },
            ]}
            actions={({ kind, listing: item }) => kind === "pending" ? <Lock size={15} className="text-slate-300" /> : item.isDeleted ? (item.recoveryRequested ? <span className={statusPillClass("Pending")}>Recovery requested</span> : <button type="button" disabled={isRequestingRecovery} data-readonly-write onClick={() => requestRecovery({ businessId: item.businessId })} title="Request recovery" className="rounded-lg bg-blue-50 p-2 text-blue-700 hover:bg-blue-100 disabled:opacity-50"><RotateCcw size={14} /></button>) : <div className="flex items-center justify-center gap-1.5">
              {item.isActive && item.isPublic && getLiveListingUrl(item) ? <a href={getLiveListingUrl(item)} target="_blank" rel="noopener noreferrer" title="Open live listing" className="rounded-lg bg-emerald-50 p-2 text-emerald-600 hover:bg-emerald-100"><ExternalLink size={14} /></a> : null}
              <button type="button" onClick={() => handleView(item)} title="View listing" className="rounded-lg bg-slate-100 p-2 text-slate-600 hover:bg-slate-200"><Eye size={14} /></button>
              <button type="button" onClick={() => handleEdit(item)} title="Edit listing" className="rounded-lg bg-slate-100 p-2 text-slate-600 hover:bg-blue-100 hover:text-blue-700"><Edit3 size={14} /></button>
              <button type="button" data-readonly-write disabled={!item.isActive || isTogglingVisibility} onClick={() => { if (!item.isPublic && isAtEnabledLimit) return toast.error(enabledLimitMessage, { position: "bottom-right" }); toggleVisibility({ businessId: item.businessId, isPublic: !item.isPublic }); }} title={item.isPublic ? "Hide listing" : "Publish listing"} className={`rounded-lg p-2 disabled:opacity-40 ${item.isPublic ? "bg-emerald-50 text-emerald-600" : "bg-slate-100 text-slate-400"}`}><Globe size={14} /></button>
              <button type="button" disabled={isDeleting} data-readonly-write onClick={() => handleDeleteClick(item)} title="Delete listing" className="rounded-lg bg-slate-100 p-2 text-slate-500 hover:bg-rose-100 hover:text-rose-700 disabled:opacity-50"><Trash2 size={14} /></button>
            </div>}
          />

          {/* DATA PANEL */}
          {renderLegacyTable && (isPending ? (
            <div className="bg-white/80 backdrop-blur-md rounded-2xl border border-slate-100 shadow-sm overflow-hidden animate-pulse">
              <div className="p-3 sm:p-4 lg:p-5 border-b border-slate-100/60 bg-slate-50/50">
                <div className="flex flex-col xl:flex-row justify-between items-start xl:items-center gap-3">
                  <div className="flex gap-2">
                    {Array.from({ length: 3 }).map((_, i) => (
                      <div key={i} className="h-8 w-20 bg-slate-200 rounded-xl" />
                    ))}
                  </div>
                  <div className="flex items-center gap-3 w-full xl:w-auto">
                    <div className="h-9 w-48 bg-slate-200 rounded-xl" />
                    <div className="h-9 w-28 bg-slate-200 rounded-2xl" />
                  </div>
                </div>
              </div>
              <div className="p-4">
                {Array.from({ length: 5 }).map((_, i) => (
                  <div key={i} className="flex gap-4 px-2 py-3.5 border-b border-slate-50">
                    {Array.from({ length: 7 }).map((_, j) => (
                      <div key={j} className="h-3.5 flex-1 bg-slate-100 rounded-lg" />
                    ))}
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="bg-white/80 backdrop-blur-md rounded-2xl border border-slate-100 shadow-sm overflow-hidden flex flex-col min-h-[400px]">
              {/* Toolbar */}
              <div className="p-3 sm:p-4 lg:p-5 border-b border-slate-100/60 flex flex-col xl:flex-row justify-between items-start xl:items-center gap-3 sm:gap-4 bg-slate-50/50">
                <div data-tour="nomad-status-filter" className="flex items-center gap-1.5 overflow-x-auto [&::-webkit-scrollbar]:hidden">
                  {["all", "active", "inactive"].map((key) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setStatusFilter(key)}
                      className={`px-3 py-1.5 rounded-lg text-[11px] sm:text-[12px] font-pmedium whitespace-nowrap transition-all ${
                        statusFilter === key
                          ? "bg-[#2563EB] text-white shadow-sm shadow-blue-200"
                          : "bg-slate-100/70 text-slate-500 hover:bg-slate-200/70 hover:text-slate-700"
                      }`}
                    >
                      {key === "all" ? "All" : key.charAt(0).toUpperCase() + key.slice(1)}
                    </button>
                  ))}
                </div>
                <div className="flex items-center gap-3 w-full xl:w-auto flex-wrap sm:flex-nowrap">
                  <div className="text-[11px] font-pmedium text-slate-500 whitespace-nowrap">
                    {limit === null
                      ? `${totalListings} listings added · Unlimited plan`
                      : `${totalListings}/${limit} listings · ${enabledCount}/${limit} enabled · ${typeLimit === null ? usedTypes : `${usedTypes}/${typeLimit}`} product types`}
                  </div>
                  <div data-tour="nomad-search" className="relative flex-1 min-w-[180px]">
                    <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={15} />
                    <input
                      type="text"
                      placeholder="Search by name, type, city..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="w-full pl-9 pr-4 py-2.5 bg-white border border-slate-200/60 rounded-lg text-[12px] font-pmedium text-[#0F172A] focus:ring-2 focus:ring-[#2563EB]/20 focus:border-[#2563EB] outline-none transition-all placeholder:text-slate-500"
                    />
                  </div>
                  <button
                    data-tour="nomad-add-listing"
                    type="button"
                    onClick={handleAddClick}
                    aria-disabled={isAtLimit}
                    title={isAtLimit ? limitMessage : "Add a new listing"}
                    className={`px-4 py-2.5 rounded-2xl font-pmedium text-[10px] flex items-center gap-1.5 shadow-sm transition-all whitespace-nowrap ${
                      isAtLimit
                        ? "bg-[#2563EB] text-white opacity-60 cursor-not-allowed"
                        : "bg-[#2563EB] text-white hover:bg-primary/95 active:scale-95"
                    }`}
                  >
                    <Plus size={13} strokeWidth={3} /> ADD LISTING
                  </button>
                  {!isLinkedToExistingCompany &&
                    !claimStatus?.linked &&
                    (claimStatus?.status || !nonDeletedListings.length) && (
                    <button
                      data-tour="nomad-claim-listings"
                      type="button"
                      onClick={() => setShowClaimModal(true)}
                      title="Already listed on wono.co? Find your company, verify its listings and bring them into this account"
                      className="px-4 py-2.5 rounded-2xl font-pmedium text-[10px] flex items-center gap-1.5 shadow-sm transition-all whitespace-nowrap border bg-white text-[#2563EB] border-[#2563EB]/30 hover:bg-blue-50"
                    >
                      <Building2 size={13} strokeWidth={3} />{" "}
                      {claimStatus?.status === "pending"
                        ? "VERIFICATION PENDING"
                        : claimStatus?.status === "rejected"
                          ? "RESUBMIT VERIFICATION"
                          : "VERIFY EXISTING LISTINGS ON WONO.CO"}
                    </button>
                  )}
                  <button
                    data-tour="nomad-verify-business"
                    type="button"
                    data-readonly-write onClick={handleVerifyBusinessClick}
                    disabled={!canVerifyBusiness}
                    title={
                      !canVerifyBusiness
                        ? "Add and activate a listing — or get your existing wono.co listings approved — to enable verification"
                        : verifiedListing
                          ? "Manage your verification badge on Nomads"
                          : "Verify your business on Nomads — free for the first 3 months"
                    }
                    className="px-4 py-2.5 rounded-2xl font-pmedium text-[10px] flex items-center gap-1.5 shadow-sm transition-all whitespace-nowrap border bg-white text-[#2563EB] border-[#2563EB]/30 hover:bg-blue-50 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-white"
                  >
                    <MdVerified size={15} />{" "}
                    {verifiedListing ? "MANAGE VERIFICATION" : "VERIFY BUSINESS"}
                  </button>
                </div>
              </div>

              {/* Table */}
              <div className="overflow-x-auto flex-1">
                <table data-tour="nomad-table" className="w-full text-left min-w-[1180px]">
                  <thead className="bg-slate-50/50 text-[10px] font-pmedium text-slate-500 uppercase tracking-widest border-b border-slate-100/60">
                    <tr>
                      <th className="px-5 py-4 whitespace-nowrap">Sr No</th>
                      <th className="px-5 py-4 whitespace-nowrap">Company Name</th>
                      <th className="px-5 py-4 whitespace-nowrap">Title</th>
                      <th className="px-5 py-4 whitespace-nowrap">Type</th>
                      <th className="px-5 py-4 whitespace-nowrap">Country</th>
                      <th className="px-5 py-4 whitespace-nowrap">State</th>
                      <th className="px-5 py-4 whitespace-nowrap">City</th>
                      <th className="px-5 py-4 whitespace-nowrap">Master Status</th>
                      <th className="px-5 py-4 whitespace-nowrap">Visibility</th>
                      <th className="px-5 py-4 text-center whitespace-nowrap">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100/60">
                    {filteredListings.length === 0 && pendingRows.length === 0 ? (
                      <tr>
                        <td colSpan={10} className="px-6 py-16 text-center">
                          {isError ? (
                            <>
                              <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-amber-50 text-amber-500 mx-auto"><AlertTriangle size={28} /></div>
                              <p className="text-[15px] font-pmedium text-slate-900">Couldn&apos;t load your listings</p>
                              <p className="mx-auto mt-2 max-w-md text-[12px] font-pmedium leading-relaxed text-slate-500">
                                We couldn&apos;t confirm your listing status just now. Your listings may still exist — try again or open the listings page.
                              </p>
                              <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
                                <button type="button" onClick={() => refetchListings()} className={EMPTY_PRIMARY_ACTION_CLASS}>
                                  Try Again
                                </button>
                              </div>
                            </>
                          ) : listings.length === 0 ? (
                            <>
                              <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-blue-50 text-[#2563EB] mx-auto"><Target size={28} /></div>
                              <p className="text-[15px] font-pmedium text-slate-900">No listings yet</p>
                              <p className="mx-auto mt-2 max-w-md text-[12px] font-pmedium leading-relaxed text-slate-500">
                                Add your co-working or co-living space to appear on Nomads Listings. Already on wono.co? Verify your existing listings to bring them into this account.
                              </p>
                              <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
                                <button
                                  type="button"
                                  onClick={handleAddClick}
                                  title={isAtLimit ? limitMessage : "Add a new listing"}
                                  className={EMPTY_PRIMARY_ACTION_CLASS}
                                >
                                  <Plus size={14} /> Add Listing
                                </button>
                                {!isLinkedToExistingCompany && !claimStatus?.linked && (
                                  <button
                                    type="button"
                                    onClick={() => setShowClaimModal(true)}
                                    className={EMPTY_SECONDARY_ACTION_CLASS}
                                  >
                                    <Building2 size={14} /> Verify Existing Listings
                                  </button>
                                )}
                              </div>
                            </>
                          ) : (
                            <>
                              <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-slate-50 text-slate-400 mx-auto"><Target size={28} /></div>
                              <p className="text-[15px] font-pmedium text-slate-900">No matching listings found</p>
                              <p className="mx-auto mt-2 max-w-md text-[12px] font-pmedium leading-relaxed text-slate-500">
                                Try another search term or clear the current status and search filters.
                              </p>
                              <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
                                <button type="button" onClick={clearFilters} className={EMPTY_PRIMARY_ACTION_CLASS}>
                                  Clear Filters
                                </button>
                              </div>
                            </>
                          )}
                        </td>
                      </tr>
                    ) : (
                      <>
                      {filteredListings.map((item, idx) => (
                        <tr key={item._id || idx} className="hover:bg-slate-50/50 transition-colors group">
                          <td className="px-5 py-4 whitespace-nowrap">
                            <span className="text-[12px] font-pmedium text-slate-400">{idx + 1}</span>
                          </td>
                          <td className="px-5 py-4 whitespace-nowrap">
                            <div className="flex items-center gap-2.5">
                              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-slate-900 text-[9px] font-pmedium text-white shadow-sm">
                                {getInitials(item.companyName)}
                              </div>
                              <div>
                                <p className="text-[12px] font-pmedium text-slate-900 flex items-center gap-1">
                                  {item.companyName || "—"}
                                  {item.isVerified && (
                                    <span
                                      title={
                                        item.verificationExpiresAt
                                          ? `Verified · expires ${formatVerificationExpiry(item.verificationExpiresAt)}`
                                          : "Verified"
                                      }
                                      className="inline-flex items-center"
                                    >
                                      <MdVerified size={14} className="text-[#1d9bf0]" />
                                    </span>
                                  )}
                                </p>
                              </div>
                            </div>
                          </td>
                          <td className="px-5 py-4 whitespace-nowrap">
                            <span className="text-[12px] font-pmedium text-slate-600">{item.companyTitle || "—"}</span>
                          </td>
                          <td className="px-5 py-4 whitespace-nowrap">
                            <span className="text-[12px] font-pmedium text-slate-600 capitalize">{item.companyType || "—"}</span>
                          </td>
                          <td className="px-5 py-4 whitespace-nowrap">
                            <span className="text-[12px] font-pmedium text-slate-600">{item.country || "—"}</span>
                          </td>
                          <td className="px-5 py-4 whitespace-nowrap">
                            <span className="text-[12px] font-pmedium text-slate-600">{item.state || "—"}</span>
                          </td>
                          <td className="px-5 py-4 whitespace-nowrap">
                            <span className="text-[12px] font-pmedium text-slate-600">{item.city || "—"}</span>
                          </td>
                          <td className="px-5 py-4 whitespace-nowrap">
                            <span className={statusPillClass(item.isActive ? "Active" : "Inactive")}>
                              {item.isActive ? "Active" : "Inactive"}
                            </span>
                          </td>
                          <td className="px-5 py-4 whitespace-nowrap">
                            <span
                              className={`${statusPillClass(item.isPublic ? "Active" : "Inactive")}`}
                              title={
                                !item.isActive
                                  ? "Waiting on our team's review"
                                  : item.isPublic
                                    ? "Visible on the Nomads website"
                                    : "Hidden from the Nomads website"
                              }
                            >
                              {item.isPublic ? "Active" : "Inactive"}
                            </span>
                          </td>
                          <td className="px-5 py-4 whitespace-nowrap">
                            {item.isDeleted ? (
                              <div className="flex items-center justify-center gap-2">
                                {/* <span className="text-[11px] font-pmedium text-slate-400 whitespace-nowrap">
                                  Deleted by host
                                </span> */}
                                {item.recoveryRequested ? (
                                  <span className="px-2.5 py-1.5 rounded-lg text-[11px] font-pmedium uppercase tracking-wide bg-amber-50 text-amber-700 whitespace-nowrap">
                                    Recovery requested
                                  </span>
                                ) : (
                                  <button
                                    type="button"
                                    disabled={isRequestingRecovery}
                                    data-readonly-write onClick={() => requestRecovery({ businessId: item.businessId })}
                                    title="Ask our team to restore this listing"
                                    className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-pmedium uppercase tracking-wide bg-blue-50 text-blue-700 hover:bg-blue-100 disabled:opacity-50 disabled:cursor-not-allowed transition-all whitespace-nowrap"
                                  >
                                    <RotateCcw size={13} strokeWidth={2.5} /> Request Recovery
                                  </button>
                                )}
                              </div>
                            ) : (
                              <div className="flex items-center justify-center gap-1.5">
                                {item.isActive && item.isPublic && getLiveListingUrl(item) ? (
                                  <a
                                    href={getLiveListingUrl(item)}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    title="Open this listing live on wono.co"
                                    className="p-1.5 bg-emerald-50 text-emerald-600 hover:bg-emerald-100 rounded-lg transition-all"
                                  >
                                    <ExternalLink size={15} strokeWidth={2.5} />
                                  </a>
                                ) : null}
                                <button
                                  type="button"
                                  onClick={() => handleView(item)}
                                  title="View listing"
                                  className="p-1.5 bg-slate-100 text-slate-600 hover:bg-slate-200 hover:text-slate-800 rounded-lg transition-all"
                                >
                                  <Eye size={15} strokeWidth={2.5} />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleEdit(item)}
                                  title="Edit listing"
                                  className="p-1.5 bg-slate-100 text-slate-600 hover:bg-blue-100 hover:text-blue-700 rounded-lg transition-all"
                                >
                                  <Edit3 size={15} strokeWidth={2.5} />
                                </button>
                                <button
                                  type="button"
                                  data-readonly-write disabled={!item.isActive || isTogglingVisibility}
                                  onClick={() => {
                                    // Plan limit caps how many listings are enabled
                                    // at once — the server enforces it too.
                                    if (!item.isPublic && isAtEnabledLimit) {
                                      toast.error(enabledLimitMessage, { position: "bottom-right" });
                                      return;
                                    }
                                    toggleVisibility({
                                      businessId: item.businessId,
                                      isPublic: !item.isPublic,
                                    });
                                  }}
                                  title={
                                    !item.isActive
                                      ? "Waiting on our team's review — you can control visibility once this listing is activated"
                                      : item.isPublic
                                        ? "Visible on the Nomads website — click to hide it"
                                        : "Hidden from the Nomads website — click to show it"
                                  }
                                  className={`p-1.5 rounded-lg transition-all disabled:opacity-40 disabled:cursor-not-allowed ${
                                    item.isPublic
                                      ? "bg-emerald-50 text-emerald-600 hover:bg-emerald-100"
                                      : "bg-slate-100 text-slate-400 hover:bg-slate-200"
                                  }`}
                                >
                                  <Globe size={15} strokeWidth={2.5} />
                                </button>
                                <button
                                  type="button"
                                  disabled={isDeleting}
                                  data-readonly-write onClick={() => handleDeleteClick(item)}
                                  title={
                                    item.isPublic
                                      ? "Turn off visibility before deleting it"
                                      : "Delete this listing"
                                  }
                                  className="p-1.5 rounded-lg transition-all disabled:opacity-50 disabled:cursor-not-allowed bg-slate-100 text-slate-500 hover:bg-rose-100 hover:text-rose-700"
                                >
                                  <Trash2 size={15} strokeWidth={2.5} />
                                </button>
                              </div>
                            )}
                          </td>
                        </tr>
                      ))}
                      {pendingRows.map((l, i) => (
                        <tr
                          key={`pending-${l.businessId || i}`}
                          className="bg-amber-50/30"
                          title="Waiting for our team to approve your existing-listings request"
                        >
                          <td className="px-5 py-4 whitespace-nowrap">
                            <span className="text-[12px] font-pmedium text-slate-400">
                              {filteredListings.length + i + 1}
                            </span>
                          </td>
                          <td className="px-5 py-4 whitespace-nowrap">
                            <div className="flex items-center gap-2.5">
                              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-slate-900 text-[9px] font-pmedium text-white shadow-sm">
                                {getInitials(l.companyName || claimStatus?.nomadsCompanyName)}
                              </div>
                              <p className="text-[12px] font-pmedium text-slate-900">
                                {l.companyName || claimStatus?.nomadsCompanyName || "—"}
                              </p>
                            </div>
                          </td>
                          <td className="px-5 py-4 whitespace-nowrap">
                            <span className="text-[12px] font-pmedium text-slate-600">{l.companyTitle || "—"}</span>
                          </td>
                          <td className="px-5 py-4 whitespace-nowrap">
                            <span className="text-[12px] font-pmedium text-slate-600 capitalize">{l.companyType || "—"}</span>
                          </td>
                          <td className="px-5 py-4 whitespace-nowrap">
                            <span className="text-[12px] font-pmedium text-slate-600">{l.country || "—"}</span>
                          </td>
                          <td className="px-5 py-4 whitespace-nowrap">
                            <span className="text-[12px] font-pmedium text-slate-600">{l.state || "—"}</span>
                          </td>
                          <td className="px-5 py-4 whitespace-nowrap">
                            <span className="text-[12px] font-pmedium text-slate-600">{l.city || "—"}</span>
                          </td>
                          {[0, 1].map((col) => (
                            <td key={col} className="px-5 py-4 whitespace-nowrap">
                              <span className="inline-block rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-[10px] font-pmedium uppercase tracking-wider text-amber-700">
                                Verification Pending
                              </span>
                            </td>
                          ))}
                          <td className="px-5 py-4 whitespace-nowrap">
                            <div className="flex items-center justify-center">
                              <span
                                title="Available once the verification is approved"
                                className="inline-flex cursor-not-allowed p-1.5 text-slate-300"
                              >
                                <Lock size={15} strokeWidth={2.5} />
                              </span>
                            </div>
                          </td>
                        </tr>
                      ))}
                      </>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          ))}
        </div>
      </PageShell>

      {showClaimModal ? (
        <ExistingCompanyClaimModal onClose={() => setShowClaimModal(false)} />
      ) : null}

      {blockedDeleteListing ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 px-4">
          <div className="max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-2xl border border-slate-100 bg-white p-5 sm:p-6 shadow-[0_30px_90px_rgba(15,23,42,0.22)]">
            <div className="flex items-start gap-3">
              <div className="rounded-2xl bg-amber-50 p-2 text-amber-600 shrink-0">
                <AlertTriangle className="h-5 w-5" />
              </div>
              <div>
                <p className="text-[14px] font-pmedium text-slate-950">
                  Turn off visibility to delete this listing
                </p>
                <p className="mt-1 text-[12px] font-pmedium text-slate-500">
                  {blockedDeleteListing.companyTitle || blockedDeleteListing.companyName || "This listing"} is
                  still visible on the Nomads website. Turn its visibility off first — that's your call,
                  not our team's — then you can delete it.
                </p>
              </div>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setBlockedDeleteListing(null)}
                className="inline-flex h-10 items-center justify-center rounded-xl border border-slate-200 px-4 text-[12px] font-pmedium text-slate-600 transition hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                data-readonly-write disabled={isTogglingVisibility}
                onClick={() => {
                  toggleVisibility(
                    { businessId: blockedDeleteListing.businessId, isPublic: false },
                    { onSuccess: () => setBlockedDeleteListing(null) },
                  );
                }}
                className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 text-[12px] font-pmedium text-white shadow-sm transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isTogglingVisibility ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                {isTogglingVisibility ? "Turning off..." : "Turn Off Visibility"}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {deletingListing ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 px-4">
          <div className="max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-2xl border border-slate-100 bg-white p-5 sm:p-6 shadow-[0_30px_90px_rgba(15,23,42,0.22)]">
            <div className="flex items-start gap-3">
              <div className="rounded-2xl bg-rose-50 p-2 text-rose-600 shrink-0">
                <Trash2 className="h-5 w-5" />
              </div>
              <div>
                <p className="text-[14px] font-pmedium text-slate-950">
                  Delete {deletingListing.companyTitle || deletingListing.companyName || "this listing"}?
                </p>
                <p className="mt-1 text-[12px] font-pmedium text-slate-500">
                  It won't be visible anywhere and stops counting toward your plan right away. You can
                  request recovery from our team afterward if you change your mind.
                </p>
              </div>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  if (!isDeleting) setDeletingListing(null);
                }}
                disabled={isDeleting}
                className="inline-flex h-10 items-center justify-center rounded-xl border border-slate-200 px-4 text-[12px] font-pmedium text-slate-600 transition hover:bg-slate-50 disabled:opacity-60"
              >
                Cancel
              </button>
              <button
                type="button"
                data-readonly-write onClick={handleConfirmDeleteListing}
                disabled={isDeleting}
                className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-rose-600 px-4 text-[12px] font-pmedium text-white shadow-sm transition hover:bg-rose-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isDeleting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
                {isDeleting ? "Deleting..." : "Delete Listing"}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
