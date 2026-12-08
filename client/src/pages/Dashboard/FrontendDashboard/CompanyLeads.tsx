// @ts-nocheck
import { useEffect, useMemo, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  CheckCircle2, Eye, Download, FileText, Globe, Mail, Phone, ChevronDown, Sparkles, Target, Users, X,
} from "lucide-react";
import { toast } from "sonner";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useSelector } from "react-redux";
import useAxiosPrivate from "../../../hooks/useAxiosPrivate";
import useAuth from "../../../hooks/useAuth";
import useDashboardAccess from "../../../hooks/useDashboardAccess";
import { canExportReports } from "../../../utils/workspacePlanAccess";
import PageFrame from "../../../components/Pages/PageFrame";
import PageShell from "../../../components/page/PageShell";
import ModuleHeader from "../../../components/page/ModuleHeader";
import MetricCardGrid, { type MetricCard } from "../../../components/page/MetricCardGrid";
import DataTable from "../../../components/page/DataTable";
import { statusPillClass } from '../../../lib/status-pill';
import { createReport } from "../../../services/reports";
import ExportReportModal, { type ExportParams } from "../../../components/ExportReportModal";
import ReportExportButton from "@/components/ReportExportButton";
import { isDateInExportPeriod } from '@/utils/export-period';
import { downloadReportFile } from "../../../utils/report-download";
import { WebsiteLeadsSkeleton } from "../../../components/ui/Skeleton";

const HOST_PANEL_STATUSES = ["Pending", "Closed"];

function formatDateLabel(value) {
  if (!value) return "--";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleDateString("en-US", { month: "short", day: "2-digit", year: "numeric" });
}

function getInitials(value) {
  return String(value || "").trim().split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]).join("").toUpperCase() || "LD";
}

function isSameCompanyWebsite(website, companyId, workspaceId, companyName) {
  const websiteCompanyId = String(website?.companyId || "").trim();
  const websiteWorkspaceId = String(website?.workspaceId || "").trim();
  const websiteCompanyName = String(website?.companyName || "").trim().toLowerCase();

  if (companyId && websiteCompanyId) return websiteCompanyId === String(companyId).trim();
  if (workspaceId && websiteWorkspaceId) return websiteWorkspaceId === String(workspaceId).trim();
  return Boolean(companyName) && websiteCompanyName === String(companyName).trim().toLowerCase();
}

export default function CompanyLeads({ leadScope = "website" }) {
  const location = useLocation();
  const navigate = useNavigate();
  const selectedCompany = useSelector((state) => state.company.selectedCompany);
  const axiosPrivate = useAxiosPrivate();
  const { auth } = useAuth();
  const { plan } = useDashboardAccess();
  const showReportExports = canExportReports(plan);
  const queryClient = useQueryClient();

  const [searchQuery, setSearchQuery] = useState("");
  const [stageFilter, setStageFilter] = useState("All");
  const [selectedLeadId, setSelectedLeadId] = useState(null);
  const [isExportingReport, setIsExportingReport] = useState("");
  const [showExportModal, setShowExportModal] = useState(false);

  const workspaceId = selectedCompany?.workspaceId || auth?.user?.primaryWorkspace || auth?.user?.workspaceMembership?.workspace || auth?.user?.workspaceId || "";
  const companyId = selectedCompany?.companyId || auth?.user?.companyId || "";
  const companyName = selectedCompany?.companyName || auth?.user?.companyName || "";
  const isAllLeads = String(leadScope).toLowerCase() === "all";
  const isNomadsLeads = String(leadScope).toLowerCase() === "nomads";
  const pageTitle = isAllLeads ? "All Leads" : isNomadsLeads ? "Leads" : "Website Leads";
  const pageDescription = isAllLeads
    ? "All website and nomads leads in one place."
    : isNomadsLeads
    ? "Enquiries received from your Nomads Listings."
    : "Website enquiries received from your published site.";
  const leadLabel = isAllLeads ? "Lead" : isNomadsLeads ? "Nomads lead" : "Website lead";

  const { data: leads = [], isPending, isError } = useQuery({
    queryKey: ["leadCompany", leadScope, companyId, workspaceId],
    enabled: !!(companyId || workspaceId),
    queryFn: async () => {
      if (isAllLeads) {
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
        const websiteLeads = (Array.isArray(websiteRes?.data) ? websiteRes.data : []).map((l) => ({ ...l, _leadType: "Website" }));
        const nomadsLeads = (Array.isArray(nomadsRes?.data) ? nomadsRes.data : []).map((l) => ({ ...l, _leadType: "Nomads" }));
        return [...websiteLeads, ...nomadsLeads].sort((a, b) => {
          const aDate = new Date(a.recievedDate || a.receivedDate || a.createdAt || 0).getTime();
          const bDate = new Date(b.recievedDate || b.receivedDate || b.createdAt || 0).getTime();
          return bDate - aDate;
        });
      }
      const response = await axiosPrivate.get("/api/leads/get-leads", {
        params: { companyId, workspaceId, leadScope },
        headers: { "Cache-Control": "no-cache" },
      });
      const rawLeads = Array.isArray(response?.data) ? response.data : [];
      return [...rawLeads].sort((a, b) => {
        const aDate = new Date(a.recievedDate || a.receivedDate || a.createdAt || 0).getTime();
        const bDate = new Date(b.recievedDate || b.receivedDate || b.createdAt || 0).getTime();
        return bDate - aDate;
      });
    },
  });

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

  const websiteSearchKey = String(website?.searchKey || "").trim();
  const publishedWebsiteUrl = String(website?.deployedUrl || website?.publishedProjectUrl || "").trim();
  const isWebsitePublished = Boolean(website?.isPublished === true || publishedWebsiteUrl);
  const websiteAction = website
    ? {
        label: "Edit Website",
        to: websiteSearchKey
          ? `/key-apps/website-builder/edit-website/${encodeURIComponent(websiteSearchKey)}`
          : "/key-apps/website-builder/dynamic/create-website",
      }
    : {
        label: isWebsiteError ? "Open Website Builder" : "Create Website",
        to: "/key-apps/website-builder",
      };

  const updateLeadMutation = useMutation({
    mutationFn: async (payload) => {
      const res = await axiosPrivate.patch("/api/leads/update-lead", payload);
      return res.data;
    },
    onSuccess: (data) => {
      toast.success(data.message || "Lead updated");
      queryClient.invalidateQueries({ queryKey: ["leadCompany"] });
    },
    onError: (err) => {
      toast.error(err.response?.data?.message || "Update failed");
    },
  });

  const handleStatusChange = (leadId, newStatus) => {
    updateLeadMutation.mutate({ leadId, hostPanelStatus: newStatus });
  };

  const leadStats = useMemo(() => {
    const total = leads.length;
    const pending = leads.filter((l) => (l.hostPanelStatus || "Pending") === "Pending").length;
    const closed = leads.filter((l) => l.hostPanelStatus === "Closed").length;
    return [
      { label: `Total ${pageTitle}`, value: total, icon: Target },
      { label: "Pending", value: pending, icon: Sparkles },
      { label: "Closed", value: closed, icon: CheckCircle2 },
    ];
  }, [leads, pageTitle]);

  const visibleLeads = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return leads.filter((lead) => {
      const matchesStage = stageFilter === "All" || (lead.hostPanelStatus || "Pending") === stageFilter;
      const matchesQuery = !query || [lead.fullName, lead.mobileNumber, lead.email, lead.source, lead.vertical, lead.productType, lead.companyName, lead._leadType]
        .filter(Boolean).some((v) => String(v).toLowerCase().includes(query));
      return matchesStage && matchesQuery;
    });
  }, [leads, searchQuery, stageFilter]);

  const selectedLead = useMemo(
    () => leads.find((l) => l._id === selectedLeadId) || null,
    [leads, selectedLeadId],
  );

  useEffect(() => {
    const searchRecord = location.state?.globalSearchRecord;
    if (searchRecord?.type !== "lead" || isPending) return;
    const recordId = String(searchRecord?.record?._id || searchRecord?.record?.id || "");
    const matchingLead = leads.find((lead) => String(lead?._id || lead?.id || "") === recordId);
    setSearchQuery(String(location.state?.globalSearchQuery || searchRecord?.record?.fullName || ""));
    if (matchingLead) setSelectedLeadId(matchingLead._id || matchingLead.id);
    navigate(`${location.pathname}${location.search}`, { replace: true, state: {} });
  }, [isPending, leads, location.pathname, location.search, location.state, navigate]);

  const handleExportReport = async ({ format, dataWindow, period, reportMonth, dateFrom, dateTo }: ExportParams) => {
    const reportFormat = format === "Excel" ? "Excel" : "PDF";
    const exportLeads = visibleLeads.filter((lead) => isDateInExportPeriod(lead.recievedDate || lead.receivedDate || lead.createdAt || lead.updatedAt, { dateFrom, dateTo }));
    if (!exportLeads.length) { toast.error(`There are no ${pageTitle.toLowerCase()} to export for the selected period.`); return; }
    setIsExportingReport(reportFormat);
    try {
      const response = await createReport({
        title: `${pageTitle} Report`, department: "Sales", category: "Other", dataWindow,
        reportMonth, period: period || pageTitle,
        generatedBy: auth?.user?.fullName || auth?.user?.name || (isNomadsLeads ? "Nomads Team" : "Website Team"), format: reportFormat,
        description: pageDescription, sourceType: "custom", sourceRef: isNomadsLeads ? "nomads-leads" : "website-leads",
        reportRows: exportLeads.slice(0, 100).map((lead, index) => ({
          label: `${index + 1}. ${lead.fullName || leadLabel}`,
          value: [lead.mobileNumber || "No phone", lead.email || "No email", lead.source || (isNomadsLeads ? "Nomad" : "Website"), lead.productType || lead.vertical || "No product", lead.hostPanelStatus || "Pending", formatDateLabel(lead.recievedDate || lead.receivedDate || lead.createdAt)].join(" | "),
        })),
        monthlyData: [],
      });
      await downloadReportFile(response?.data?.download?.url, { openInNewTab: false });
      toast.success(`${reportFormat} report saved to Reports.`);
      window.dispatchEvent(new Event("reports:refresh"));
    } catch (error) { toast.error(error?.message || `Failed to export ${pageTitle.toLowerCase()} report.`); }
    finally { setIsExportingReport(""); }
  };

  if (isPending) {
    return (
      <div className="min-h-full text-[#0F172A] font-sans text-[12px]">
        <PageFrame>
          <WebsiteLeadsSkeleton label={`Loading ${pageTitle.toLowerCase()}`} />
        </PageFrame>
      </div>
    );
  }

  if (isError) return <span className="text-red-500">Error Loading Leads</span>;

  return (
    <>
      <PageShell>

          <ModuleHeader
            tourId="wb-leads-header"
            icon={Target}
            title={pageTitle}
            subtitle={pageDescription}
            actions={
              showReportExports ? (
                <ReportExportButton
                  onClick={() => setShowExportModal(true)}
                  isExporting={Boolean(isExportingReport)}
                  aria-label={`Export ${pageTitle.toLowerCase()}`}
                />
              ) : undefined
            }
          />

          {/* STAT CARDS */}
          <MetricCardGrid
            tourId="wb-leads-summary"
            columns={3}
            cards={[
              {
                label: `Total ${pageTitle}`,
                value: leads.length,
                note: "Every enquiry in this list",
                badge: leadLabel,
                progress: leads.length ? 100 : 0,
                icon: Target,
                tone: "blue",
              },
              {
                label: "Pending",
                value: leadStats[1]?.value ?? 0,
                note: "Still waiting for follow-up",
                badge: "Follow up",
                progress: leads.length
                  ? Math.round(((leadStats[1]?.value ?? 0) / leads.length) * 100)
                  : 0,
                icon: Sparkles,
                tone: "amber",
              },
              {
                label: "Closed",
                value: leadStats[2]?.value ?? 0,
                note: "Enquiries marked closed",
                badge: "Handled",
                progress: leads.length
                  ? Math.round(((leadStats[2]?.value ?? 0) / leads.length) * 100)
                  : 0,
                icon: CheckCircle2,
                tone: "emerald",
              },
            ]}
          />

          {/* TABLE */}
          <DataTable
            tableTourId="wb-leads-table"
            searchTourId="wb-leads-search"
            searchPlaceholder="Search leads"
            searchValue={searchQuery}
            onSearchChange={setSearchQuery}
            rows={visibleLeads}
            rowKey={(lead) => lead._id}
            pageSize={15}
            emptyIcon={Target}
            emptyText={
              leads.length === 0
                ? "No leads yet. New website enquiries will appear here."
                : `No matching ${pageTitle.toLowerCase()} found.`
            }
            filters={
              <div data-tour="wb-leads-status-filter" className="relative flex items-center">
                <select
                  aria-label="Filter leads by status"
                  value={stageFilter}
                  onChange={(event) => setStageFilter(event.target.value)}
                  className="h-10 cursor-pointer appearance-none rounded-xl border border-slate-200 bg-white pl-3 pr-9 text-[11px] font-pmedium text-slate-600 outline-none transition focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/20"
                >
                  <option value="All">All statuses</option>
                  {HOST_PANEL_STATUSES.map((status) => (
                    <option key={status} value={status}>
                      {status}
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
            columns={[
              {
                key: "lead",
                header: "Lead Names",
                render: (lead) => (
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-slate-900 text-[10px] font-pmedium text-white shadow-sm">
                      {getInitials(lead.fullName)}
                    </div>
                    <p className="text-[12px] font-pmedium text-slate-900">{lead.fullName}</p>
                  </div>
                ),
              },
              {
                key: "contact",
                header: "Contact",
                render: (lead) => (
                  <div className="space-y-0.5 text-[12px] font-pmedium text-slate-600">
                    <p className="flex items-center gap-1.5">
                      <Phone size={11} className="text-slate-400" /> {lead.mobileNumber || "Not shared"}
                    </p>
                    <p className="flex items-center gap-1.5">
                      <Mail size={11} className="text-slate-400" /> {lead.email || "Not shared"}
                    </p>
                  </div>
                ),
              },
              {
                key: "source",
                header: "Source",
                render: (lead) => (
                  <span className="text-[12px] font-pmedium text-slate-700">
                    {lead._leadType || lead.source || "Website"}
                  </span>
                ),
              },
              {
                key: "product",
                header: "Product",
                render: (lead) => {
                  const productType = (lead.productType || "").trim();
                  const vertical = (lead.vertical || "").trim();
                  const productValue =
                    productType && productType.toLowerCase() !== "co-working"
                      ? productType
                      : vertical && vertical.toLowerCase() !== "co-working"
                        ? vertical
                        : "co-working";
                  return (
                    <p className="text-[12px] font-pmedium text-slate-700">{productValue}</p>
                  );
                },
              },
              {
                key: "status",
                header: "Status",
                render: (lead) => {
                  const statusStyle =
                    {
                      Pending: "bg-amber-50 text-amber-700 border-amber-100",
                      Contacted: "bg-blue-50 text-blue-700 border-blue-100",
                      Closed: "bg-emerald-50 text-emerald-700 border-emerald-100",
                    }[lead.hostPanelStatus || "Pending"] ||
                    "bg-slate-50 text-slate-600 border-slate-200";
                  return (
                    <select
                      aria-label={`Update status for ${lead.fullName}`}
                      value={lead.hostPanelStatus || "Pending"}
                      onChange={(event) => handleStatusChange(lead._id, event.target.value)}
                      className={`cursor-pointer rounded-full border px-2.5 py-1 text-[10px] font-pmedium uppercase tracking-wider outline-none focus:ring-2 focus:ring-[#2563EB]/20 ${statusStyle}`}
                    >
                      {HOST_PANEL_STATUSES.map((status) => (
                        <option key={status} value={status}>
                          {status}
                        </option>
                      ))}
                    </select>
                  );
                },
              },
              {
                key: "received",
                header: "Received Date",
                render: (lead) => (
                  <p className="text-[12px] font-pmedium text-slate-700">
                    {formatDateLabel(lead.recievedDate || lead.receivedDate || lead.createdAt)}
                  </p>
                ),
              },
            ]}
            actions={(lead) => (
              <button
                type="button"
                data-tour="wb-leads-view"
                onClick={() => setSelectedLeadId(lead._id)}
                title="View details"
                aria-label={`View details for ${lead.fullName}`}
                className="rounded-lg bg-slate-100 p-1.5 text-slate-600 transition-all hover:bg-blue-100 hover:text-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40"
              >
                <Eye size={15} strokeWidth={2.5} aria-hidden="true" />
              </button>
            )}
          />

          {leads.length === 0 ? (
            <div className="flex flex-wrap items-center justify-center gap-2">
              <Link
                to={websiteAction.to}
                aria-disabled={isWebsitePending}
                className={`inline-flex items-center justify-center gap-2 rounded-lg bg-[#2563EB] px-4 py-2.5 text-[11px] font-pmedium uppercase tracking-wider text-white transition-colors hover:bg-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] focus-visible:ring-offset-2 ${isWebsitePending ? "pointer-events-none opacity-60" : ""}`}
              >
                <Globe size={14} /> {isWebsitePending ? "Checking Website" : websiteAction.label}
              </Link>
              {isWebsitePublished && publishedWebsiteUrl ? (
                <a
                  href={publishedWebsiteUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-[11px] font-pmedium text-slate-600 transition-colors hover:border-blue-200 hover:bg-blue-50 hover:text-[#2563EB] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] focus-visible:ring-offset-2"
                >
                  <Eye size={14} /> View Live Website
                </a>
              ) : null}
            </div>
          ) : null}

          {/* DETAIL MODAL */}
          {selectedLead && (
            <div className="fixed inset-0 bg-[#0F172A]/40 backdrop-blur-sm flex items-center justify-center z-50 p-3">
              <div
                className="bg-white rounded-[2rem] max-w-xl w-full shadow-2xl overflow-hidden flex flex-col animate-in zoom-in-95 duration-200 border border-white/70 max-h-[90vh]"
                onClick={(e) => e.stopPropagation()}
              >
                {/* Header */}
                <div className="p-5 sm:p-6 border-b border-slate-100 bg-blue-50/30 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-11 h-11 rounded-full flex items-center justify-center text-[12px] font-pmedium shadow-sm shrink-0 bg-[#2563EB] text-white">
                      {getInitials(selectedLead.fullName)}
                    </div>
                    <div className="min-w-0">
                      <h2 className="text-base lg:text-lg font-pmedium tracking-tight text-slate-800 truncate">{selectedLead.fullName}</h2>
                      <div className="flex items-center gap-2 mt-1 flex-wrap">
                        <span className={statusPillClass(selectedLead.hostPanelStatus || "Pending")}>{selectedLead.hostPanelStatus || "Pending"}</span>
                        {(() => {
                          const pt = (selectedLead.productType || "").trim();
                          const v = (selectedLead.vertical || "").trim();
                          const label = pt && pt.toLowerCase() !== "co-working" ? pt : (v && v.toLowerCase() !== "co-working" ? v : "");
                          return label ? (
                            <span className={statusPillClass(label)}>{label}</span>
                          ) : null;
                        })()}
                      </div>
                    </div>
                  </div>
                  <button type="button" onClick={() => setSelectedLeadId(null)} className="w-8 h-8 bg-white border border-slate-200 rounded-xl flex items-center justify-center text-slate-400 shadow-sm hover:text-slate-700 hover:bg-slate-50 transition-colors shrink-0"><X size={16} /></button>
                </div>

                {/* Body */}
                <div className="p-5 sm:p-6 space-y-5 overflow-y-auto bg-white">
                  <div>
                    <h3 className="text-[10px] font-pmedium text-slate-500 uppercase tracking-widest border-b border-slate-100 pb-2 mb-3 flex items-center gap-2">
                      <Users size={14} /> Contact Information
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-slate-50/60 p-4 rounded-2xl border border-slate-100">
                      <div>
                        <p className="text-[9px] text-slate-500 uppercase font-pmedium tracking-widest mb-1 flex items-center gap-1"><Phone size={10} /> Phone</p>
                        <p className="text-[12px] font-pmedium text-slate-900">{selectedLead.mobileNumber || "Not shared"}</p>
                      </div>
                      <div>
                        <p className="text-[9px] text-slate-500 uppercase font-pmedium tracking-widest mb-1 flex items-center gap-1"><Mail size={10} /> Email</p>
                        <p className="text-[12px] font-pmedium text-slate-900 break-all">{selectedLead.email || "Not shared"}</p>
                      </div>
                      <div>
                        <p className="text-[9px] text-slate-500 uppercase font-pmedium tracking-widest mb-1">Received On</p>
                        <p className="text-[12px] font-pmedium text-slate-900">{formatDateLabel(selectedLead.recievedDate || selectedLead.receivedDate || selectedLead.createdAt)}</p>
                      </div>
                      <div>
                        <p className="text-[9px] text-slate-500 uppercase font-pmedium tracking-widest mb-1">Received Via</p>
                        <p className="text-[12px] font-pmedium text-slate-900">
                          {selectedLead._leadType || (() => {
                            const s = (selectedLead.source || "").toLowerCase();
                            if (s === "nomad" || s === "nomads") return "Nomads Listings";
                            if (s.includes("preview")) return "Website Preview";
                            if (s.includes("hosted") || s.includes("live") || s.includes("wono")) return "Hosted Website";
                            if (s.includes("direct")) return "Direct";
                            return selectedLead.source || "Website";
                          })()}
                        </p>
                      </div>
                    </div>
                  </div>

                  {(() => {
                    const norm = (v) => String(v || "").toLowerCase().trim();
                    const vertical = norm(selectedLead.vertical);
                    const product = norm(selectedLead.productType);
                    const nop = norm(selectedLead.noOfPeople);

                    const isRedundant = (val) => {
                      const s = norm(val);
                      return !s || s === vertical || s === product || (vertical && product && s === `${vertical} · ${product}`);
                    };
                    const sameAsNop = (val) => { const s = norm(val); return !s || s === nop; };

                    const pt = (selectedLead.productType || "").trim();
                    const v = (selectedLead.vertical || "").trim();
                    const productLabel = pt && pt.toLowerCase() !== "co-working" ? pt : (v && v.toLowerCase() !== "co-working" ? v : "");

                    const sd = selectedLead.startDate || null;
                    const ed = selectedLead.endDate || null;
                    const dur = selectedLead.stayDuration && !(sd && ed) ? selectedLead.stayDuration : null;
                    const room = !isRedundant(selectedLead.roomType) ? selectedLead.roomType : null;
                    const dorm = !isRedundant(selectedLead.dormType) && norm(selectedLead.dormType) !== norm(selectedLead.roomType) ? selectedLead.dormType : null;
                    const pkg = !isRedundant(selectedLead.packageName) ? selectedLead.packageName : null;
                    const att = !sameAsNop(selectedLead.attendees) ? selectedLead.attendees : null;
                    const inq = !isRedundant(selectedLead.inquiryType) ? selectedLead.inquiryType : null;
                    const slot = selectedLead.timeSlot || null;
                    const endTime = selectedLead.endTime || null;
                    const seating = selectedLead.seating || null;
                    const meetingLength = selectedLead.duration || null;
                    const bud = selectedLead.budget || null;
                    const loc = selectedLead.location || null;

                    const fields = [
                      productLabel && { label: "Product / Service", value: productLabel },
                      selectedLead.noOfPeople && { label: "No. of People", value: selectedLead.noOfPeople },
                      sd && { label: "Start Date", value: formatDateLabel(sd) },
                      ed && { label: "End Date", value: formatDateLabel(ed) },
                      dur && { label: "Stay Duration", value: dur },
                      room && { label: "Room Type", value: room },
                      dorm && { label: "Bed / Dorm Type", value: dorm },
                      pkg && { label: "Package / Plan", value: pkg },
                      att && { label: "Attendees / Team Size", value: att },
                      inq && { label: "Inquiry Type", value: inq },
                      slot && { label: "Preferred Time / Slot", value: endTime ? `${slot} – ${endTime}` : slot },
                      meetingLength && { label: "Duration", value: meetingLength },
                      seating && { label: "Seating", value: seating },
                      bud && { label: "Budget", value: bud },
                      loc && { label: "Location", value: loc },
                    ].filter(Boolean);

                    if (!fields.length) return null;
                    return (
                      <div>
                        <h3 className="text-[10px] font-pmedium text-slate-500 uppercase tracking-widest border-b border-slate-100 pb-2 mb-3 flex items-center gap-2">
                          <Target size={14} /> Booking / Enquiry Details
                        </h3>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-slate-50/60 p-4 rounded-2xl border border-slate-100">
                          {fields.map(({ label, value }) => (
                            <div key={label}>
                              <p className="text-[9px] text-slate-500 uppercase font-pmedium tracking-widest mb-1">{label}</p>
                              <p className="text-[12px] font-pmedium text-slate-900">{value}</p>
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  })()}

                  {selectedLead.message && (
                    <div>
                      <h3 className="text-[10px] font-pmedium text-slate-500 uppercase tracking-widest border-b border-slate-100 pb-2 mb-3 flex items-center gap-2">
                        <FileText size={14} /> Message
                      </h3>
                      <div className="bg-slate-50/60 p-4 rounded-2xl border border-slate-100">
                        <p className="text-[12px] font-pmedium leading-5 text-slate-700">{selectedLead.message}</p>
                      </div>
                    </div>
                  )}
                </div>

                {/* Footer */}
                <div className="p-4 sm:p-5 bg-slate-50 border-t border-slate-100 shrink-0 flex gap-2.5">
                  <button type="button" onClick={() => setSelectedLeadId(null)}
                    className="flex-1 py-2.5 bg-white border border-slate-200 text-slate-600 rounded-xl font-pmedium text-[12px] hover:bg-slate-100 transition-colors shadow-sm"
                  >Close</button>
                  {(selectedLead.hostPanelStatus || "Pending") !== "Closed" && (
                    <button type="button" onClick={() => { handleStatusChange(selectedLead._id, "Closed"); setSelectedLeadId(null); }}
                      className="flex-1 py-2.5 bg-[#2563EB] text-white rounded-xl font-pmedium text-[12px] shadow-sm hover:bg-blue-700 transition-all flex items-center justify-center gap-1.5"
                    ><CheckCircle2 size={14} /> Close Lead</button>
                  )}
                </div>
              </div>
            </div>
          )}

      </PageShell>

      <ExportReportModal
        isOpen={showExportModal}
        onClose={() => setShowExportModal(false)}
        title={`Export ${pageTitle}`}
        subtitle="Select format and date range to export."
        department="Sales"
        category="Other"
        sourceRef={isNomadsLeads ? "nomads-leads" : "website-leads"}
        reportTitle={`${pageTitle} Report`}
        defaultDataWindow="Custom"
        onExport={handleExportReport}
      />
    </>
  );
}
