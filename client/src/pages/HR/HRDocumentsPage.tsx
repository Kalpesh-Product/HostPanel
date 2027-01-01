import React, { useEffect, useMemo, useState } from "react";
import {
  Calendar, CheckCircle2, Clock, Download, Eye, FileText,
  FolderClosed, UserCheck, UserMinus, UserX, X, XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { getEmployeeDocumentsVault } from "@/services/hr";
import UnitScopeSelector from "@/components/UnitScopeSelector";
import useHrUnitScope from "@/hooks/useHrUnitScope";
import PageShell from "@/components/page/PageShell";
import ModuleHeader from "@/components/page/ModuleHeader";
import MetricCardGrid, { type MetricCard } from "@/components/page/MetricCardGrid";
import DataTable, { type DataColumn } from "@/components/page/DataTable";
import FilterSelect from "@/components/page/FilterSelect";
import { HRDocumentsSkeleton } from "@/components/ui/Skeleton";
import { createReport } from "@/services/reports";
import { downloadReportFile } from "@/utils/report-download";
import ExportReportModal, { type ExportParams } from "@/components/ExportReportModal";
import ReportExportButton from "@/components/ReportExportButton";
import { useLocation } from "react-router-dom";

/* ───────────────────────────── Types ───────────────────────────── */

interface VaultDocument {
  id: string; name: string; type: string; typeLabel: string;
  uploadDate: string; uploadedAt: Date | null; source: string;
  url: string; publicId: string;
}

interface VaultEmployee {
  id: string; employeeNumber: string; name: string; fullName: string; email: string;
  department: string; departments: string[]; role: string;
  status: string; statusKey: string;
  documents: VaultDocument[]; documentCount: number;
  updatedAt: Date | null;
}

const INACTIVE_STATUSES = new Set(["inactive", "terminated", "disabled"]);

/* ───────────────────── Helper Functions ───────────────────── */

function getStatusBadge(status: string = "") {
  const base = "inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[10px] font-pmedium uppercase tracking-wider border";
  const v = status.toLowerCase().trim();
  switch (v) {
    case "active":
      return <span className={`${base} bg-emerald-50 text-emerald-700 border-emerald-200`}><CheckCircle2 size={12} /> Active</span>;
    case "inactive":
      return <span className={`${base} bg-rose-50 text-rose-600 border-rose-200`}><XCircle size={12} /> Inactive</span>;
    case "terminated":
      return <span className={`${base} bg-rose-50 text-rose-600 border-rose-200`}><XCircle size={12} /> Terminated</span>;
    case "probation":
      return <span className={`${base} bg-amber-50 text-amber-700 border-amber-200`}><Clock size={12} /> Probation</span>;
    default:
      return <span className={`${base} bg-slate-100 text-slate-600 border-slate-200`}>{status || "Unknown"}</span>;
  }
}

function formatDocumentType(type: string = "", name: string = ""): string {
  const t = type.toLowerCase();
  const f = name.toLowerCase();
  if (t.includes("medical") || f.includes("medical certificate")) return "Medical Certificate";
  if (t.includes("pdf") || f.endsWith(".pdf")) return "PDF";
  if (t.startsWith("image/") || /\.(png|jpe?g|webp|gif)$/i.test(f)) return "Image";
  if (t.includes("word") || /\.(docx?|odt)$/i.test(f)) return "Word";
  if (t.includes("spreadsheet") || /\.(xlsx?|csv)$/i.test(f)) return "Spreadsheet";
  return "Document";
}

function isMedicalCertificate(doc: Pick<VaultDocument, "type" | "typeLabel" | "name">): boolean {
  return doc.typeLabel === "Medical Certificate" || String(doc.type).toLowerCase().includes("medical")
    || String(doc.name).toLowerCase().includes("medical certificate");
}

function formatRoleLabel(role: string = ""): string {
  const normalized = String(role || "").trim().replace(/[_-]+/g, " ");
  if (!normalized) return "Employee";
  const words = normalized.split(/\s+/);
  const UPPER = new Set(["hr", "ceo", "coo", "cto", "cfo", "cmo", "cpo", "cio", "cso", "vp", "svp", "avp", "it", "io", "ai", "ui", "ux", "api", "dev", "qa"]);
  return words
    .map((word) => (UPPER.has(word.toLowerCase()) ? word.toUpperCase() : word.charAt(0).toUpperCase() + word.slice(1).toLowerCase()))
    .join(" ");
}

function formatDocumentDate(value: string | null | undefined): string {
  if (!value) return "Uploaded";
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? "Uploaded" : d.toLocaleDateString("en-US", { month: "short", day: "2-digit", year: "numeric" });
}

function getEmployeeInitials(name: string = ""): string {
  const initials = String(name || "")
    .split(" ")
    .map((part) => part[0])
    .filter(Boolean)
    .slice(0, 2)
    .join("")
    .toUpperCase();
  return initials || "?";
}

function openDocumentUrl(url: string) {
  if (url) window.open(url, "_blank", "noopener,noreferrer");
}

function downloadDocument(url: string, fileName: string = "document") {
  if (!url) return;
  const link = document.createElement("a");
  link.href = url; link.target = "_blank"; link.rel = "noreferrer";
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

function normalizeDocument(document: Record<string, unknown> = {}, fallbackEmployee: Record<string, unknown> = {}): VaultDocument {
  const uploadedAt = document?.uploadedAt ? new Date(document.uploadedAt as string) : null;
  return {
    id: String(document.id || document.publicId || `${fallbackEmployee.id || fallbackEmployee.employeeId || "doc"}-${Math.random().toString(36).slice(2, 8)}`),
    name: String(document.name || "Employee Document"),
    type: String(document.type || "document"),
    typeLabel: formatDocumentType(String(document.type || ""), String(document.name || "")),
    uploadDate: document?.uploadDate as string || (uploadedAt && !Number.isNaN(uploadedAt.getTime()) ? formatDocumentDate(uploadedAt.toISOString()) : "Uploaded"),
    uploadedAt,
    source: String(document.source || (String(document.type || "").toLowerCase().includes("medical") ? "Medical Leave" : "Onboarding")),
    url: String(document.url || ""),
    publicId: String(document.publicId || ""),
  };
}

function normalizeEmployee(employee: Record<string, unknown> = {}): VaultEmployee {
  const documents = (Array.isArray(employee.documents) ? employee.documents : [])
    .map((d: Record<string, unknown>) => normalizeDocument(d, employee))
    .filter((d: VaultDocument) => d.name);
  return {
    id: String(employee.id || employee._id || employee.employeeId || ""),
    employeeNumber: String(employee.employeeId || employee.id || employee._id || ""),
    name: String(employee.name || employee.fullName || "Unnamed Employee"),
    fullName: String(employee.fullName || employee.name || ""),
    email: String(employee.email || employee.workEmail || ""),
    department: String(employee.department || "Pending"),
    departments: (Array.isArray(employee.departments) ? employee.departments : []).map(String).filter(Boolean),
    role: formatRoleLabel(String(employee.workspaceRole || employee.role || employee.rawRole || "Employee")),
    status: String(employee.status || (employee.statusKey ? String(employee.statusKey).replace(/_/g, " ") : "Invite Sent")),
    statusKey: String(employee.statusKey || employee.status || "").toLowerCase(),
    documents,
    documentCount: documents.length,
    updatedAt: employee.updatedAt ? new Date(employee.updatedAt as string) : null,
  };
}

function groupDocumentsIntoEmployees(documents: Record<string, unknown>[] = []): VaultEmployee[] {
  const groups = new Map<string, VaultEmployee>();
  documents.forEach((doc, index) => {
    const employeeId = String(doc.employeeId || "").trim();
    const employeeName = String(doc.employeeName || "Employee").trim();
    const groupKey = employeeId || employeeName || `employee-${index}`;
    const current = groups.get(groupKey) || {
      id: employeeId || groupKey,
      employeeNumber: employeeId || groupKey,
      name: employeeName || "Employee",
      fullName: employeeName || "Employee",
      email: String(doc.employeeEmail || ""),
      role: formatRoleLabel(String(doc.employeeRole || doc.employeeWorkspaceRole || "Employee")),
      department: String(doc.employeeDepartment || "Pending"),
      departments: doc.employeeDepartment ? [String(doc.employeeDepartment)] : [],
      status: String(doc.employeeStatus || "Invite Sent"),
      statusKey: String(doc.employeeStatusKey || "").toLowerCase(),
      documents: [],
      updatedAt: null,
    };
    current.documents.push(normalizeDocument(doc, current));
    groups.set(groupKey, current);
  });
  return Array.from(groups.values()).map(normalizeEmployee);
}

/* ───────────────────── Main Component ───────────────────── */

export default function HRDocumentsPage({
  modulePage,
}: {
  modulePage?: "active" | "inactive";
} = {}): React.ReactElement {
  const { unitScope, setUnitScope, isFounder, unitParams } = useHrUnitScope();
  const location = useLocation();
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");
  const [activeTab, setActiveTab] = useState<"active" | "inactive">(
    modulePage || "active",
  );
  const [showExportModal, setShowExportModal] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [departmentFilter, setDepartmentFilter] = useState("All Departments");
  const [viewingDocsFor, setViewingDocsFor] = useState<VaultEmployee | null>(null);
  const [documentRecords, setDocumentRecords] = useState<VaultEmployee[]>([]);
  const [departmentOptions, setDepartmentOptions] = useState<string[]>(["All Departments"]);

  useEffect(() => {
    if (modulePage) {
      setActiveTab(modulePage);
      return;
    }
    const requestedTab = new URLSearchParams(location.search).get("tab");
    if (requestedTab === "active" || requestedTab === "inactive") {
      setActiveTab(requestedTab);
    }
  }, [location.search, modulePage]);

  useEffect(() => {
    let isMounted = true;
    async function loadVault() {
      try {
        setIsLoading(true);
        const response = await getEmployeeDocumentsVault(unitParams);
        if (!isMounted) return;
        const payload = (response?.data as Record<string, unknown>) || {};
        const employeeSource = (Array.isArray(payload.employees) ? payload.employees : []).map((e: Record<string, unknown>) => normalizeEmployee(e));
        const documentSource = Array.isArray(payload.documents) ? payload.documents : [];
        const employees = employeeSource.length > 0 ? employeeSource : groupDocumentsIntoEmployees(documentSource);

        const departments = Array.from(new Set([
          "All Departments",
          ...(Array.isArray(payload.departments) ? payload.departments.map((d: Record<string, unknown> | string) => typeof d === "string" ? d : String(d?.name || "")).filter(Boolean) : []),
          ...employees.flatMap((e) => e.departments.length > 0 ? e.departments : [e.department]),
        ])).filter(Boolean) as string[];

        setDocumentRecords(employees);
        setDepartmentOptions(departments);
        setErrorMessage("");
      } catch (error: unknown) {
        if (!isMounted) return;
        setErrorMessage((error as Error)?.message || "Failed to load employee documents.");
        setDocumentRecords([]);
      } finally {
        if (isMounted) setIsLoading(false);
      }
    }
    loadVault();
    return () => { isMounted = false; };
  }, [unitScope, isFounder]);

  const displayedRecords = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return documentRecords.filter((record) => {
      const statusKey = record.statusKey.toLowerCase();
      const matchesTab = activeTab === "active" ? !INACTIVE_STATUSES.has(statusKey) : INACTIVE_STATUSES.has(statusKey);
      const matchesDept = departmentFilter === "All Departments"
        || record.department.toLowerCase().includes(departmentFilter.toLowerCase())
        || record.departments.some((d) => d.toLowerCase() === departmentFilter.toLowerCase());
      const matchesSearch = !query
        || record.name.toLowerCase().includes(query)
        || record.id.toLowerCase().includes(query)
        || record.department.toLowerCase().includes(query)
        || record.documents.some((doc) => doc.name.toLowerCase().includes(query));
      return matchesTab && matchesDept && matchesSearch;
    });
  }, [documentRecords, activeTab, departmentFilter, searchQuery]);

  const handleExportReport = async ({ format, dataWindow, period, reportMonth }: ExportParams) => {
    const reportFormat = format === "Excel" ? "Excel" : "PDF";
    const exportRows = displayedRecords.map((record, index) => ({
      label: `${index + 1}. ${record.name} (${record.employeeNumber || record.id || "-"})`,
      value: [
        `Department: ${record.department || "-"}`,
        `Role: ${record.role || "-"}`,
        `Status: ${record.status || "-"}`,
        `Documents: ${record.documentCount}`,
        record.documents.length > 0 ? `Files: ${record.documents.map((doc) => doc.name).join(", ")}` : "",
      ].filter(Boolean).join(" | "),
    }));
    if (exportRows.length === 0) {
      toast.error("There are no document records to export.");
      return;
    }
    try {
      const response = await createReport({
        title: activeTab === "active" ? "Active Employee Documents" : "Inactive Employee Documents",
        department: "HR",
        category: "Other",
        dataWindow,
        reportMonth,
        period: period || "Current view",
        generatedBy: "HR",
        format: reportFormat,
        description: `Employee document vault listing (${activeTab === "active" ? "active" : "inactive"} employees).`,
        sourceType: "custom",
        sourceRef: "hr-documents-vault",
        reportRows: exportRows,
        monthlyData: [],
      });
      await downloadReportFile(response?.data?.download?.url, { openInNewTab: false });
      window.dispatchEvent(new Event("reports:refresh"));
      toast.success(`${reportFormat} document vault report saved to Reports.`);
    } catch (error: any) {
      toast.error(error?.message || "Failed to export document vault report.");
    }
  };

  const cardValues = useMemo(() => {
    const activeEmployees = documentRecords.filter((e) => !INACTIVE_STATUSES.has(e.statusKey));
    const inactiveEmployees = documentRecords.filter((e) => INACTIVE_STATUSES.has(e.statusKey));
    const thirtyDaysAgo = Date.now() - 30 * 24 * 60 * 60 * 1000;
    return {
      totalDocuments: documentRecords.reduce((sum, e) => sum + e.documentCount, 0),
      activeTotalDocuments: activeEmployees.reduce((sum, e) => sum + e.documentCount, 0),
      inactiveTotalDocuments: inactiveEmployees.reduce((sum, e) => sum + e.documentCount, 0),
      activeEmployees: activeEmployees.length,
      inactiveEmployees: inactiveEmployees.length,
      activeMissingDocs: activeEmployees.filter((e) => e.documentCount === 0).length,
      recentlyOffboarded: inactiveEmployees.filter((e) => (e.updatedAt?.getTime() || 0) >= thirtyDaysAgo).length,
    };
  }, [documentRecords]);

  const activeShare = (value: number) => (cardValues.activeEmployees ? Math.round((value / cardValues.activeEmployees) * 100) : 0);
  const inactiveShare = (value: number) => (cardValues.inactiveEmployees ? Math.round((value / cardValues.inactiveEmployees) * 100) : 0);
  const statCards: MetricCard[] = activeTab === "active"
    ? [
      { label: "Total Vault Files", value: cardValues.activeTotalDocuments, note: "Across active employees", icon: FolderClosed, tone: "blue" },
      { label: "Active Employee Folders", value: cardValues.activeEmployees, note: "One folder per employee", icon: CheckCircle2, tone: "emerald" },
      { label: "Employees With No Docs", value: cardValues.activeMissingDocs, note: "Nothing uploaded yet", icon: UserX, tone: "amber", badge: cardValues.activeMissingDocs ? "Review" : "Clear", progress: activeShare(cardValues.activeMissingDocs) },
    ]
    : [
      { label: "Total Archived Files", value: cardValues.inactiveTotalDocuments, note: "Across former employees", icon: FolderClosed, tone: "blue" },
      { label: "Inactive / Ex-Employees", value: cardValues.inactiveEmployees, note: "Folders kept on record", icon: XCircle, tone: "slate" },
      { label: "Recently Offboarded (30d)", value: cardValues.recentlyOffboarded, note: "Updated in the last 30 days", icon: UserMinus, tone: "rose", progress: inactiveShare(cardValues.recentlyOffboarded) },
    ];

  const columns: DataColumn<VaultEmployee>[] = [
    { key: "id", header: "Emp ID", render: (record) => <span className="text-slate-800">{record.employeeNumber || record.id || "--"}</span> },
    {
      key: "employee",
      header: "Employee",
      render: (record) => (
        <>
          <div className="flex items-center gap-2 text-slate-800">
            <UserCheck size={14} className="shrink-0 text-slate-400" />
            {record.name}
          </div>
          {record.email ? <p className="mt-0.5 pl-6 text-[10px] text-slate-400">{record.email}</p> : null}
        </>
      ),
    },
    { key: "role", header: "Role", render: (record) => <span className="capitalize">{record.role}</span> },
    { key: "department", header: "Department", render: (record) => record.department },
    {
      key: "documents",
      header: "Documents",
      render: (record) => (
        <div data-tour="hr-docs-row-files" className="flex flex-wrap items-center gap-1.5">
          {record.documents.slice(0, 3).map((doc) => (
            <button
              key={doc.id}
              type="button"
              onClick={() => openDocumentUrl(doc.url)}
              title={`Open ${doc.name} in new tab`}
              className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1.5 text-[9px] text-slate-600 transition-all hover:bg-slate-200 hover:text-slate-800 active:scale-95"
            >
              <FileText size={10} className="text-slate-400" />
              <span className="max-w-[100px] truncate">{doc.name}</span>
            </button>
          ))}
          {record.documents.length > 3 && (
            <span className="rounded-lg bg-slate-50 px-2 py-1 text-[9px] text-slate-500">+{record.documents.length - 3} More</span>
          )}
          {record.documents.length === 0 && <span className="text-[10px] italic text-slate-400">No documents on file</span>}
        </div>
      ),
    },
  ];

  if (isLoading) return <HRDocumentsSkeleton />;

  return (
    <>
      <PageShell>
        <div data-active-tab={activeTab} className="contents">
          <ModuleHeader
            tourId="hr-docs-header"
            icon={FolderClosed}
            title={modulePage
              ? activeTab === "active"
                ? "Active Employee Documents"
                : "Inactive Employee Documents"
              : "Document Vault"}
            subtitle={activeTab === "active"
              ? "Review and manage documents for active employees."
              : "Review archived documents for inactive and former employees."}
            actions={
              <div className="flex flex-wrap items-center gap-2">
                {isFounder ? (
                  <UnitScopeSelector tourId="hr-documents-page-unit-scope" value={unitScope} onChange={setUnitScope} allowAllUnits={false} />
                ) : null}
                <ReportExportButton data-tour="hr-docs-export-btn" onClick={() => setShowExportModal(true)} />
              </div>
            }
          />

          {errorMessage && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-[12px] font-pmedium text-red-600">
              {errorMessage}
            </div>
          )}

          {!modulePage ? (
            <div data-tour="hr-docs-tabs" className="tab-strip flex flex-wrap gap-1.5 rounded-2xl border border-slate-100 bg-white p-1 shadow-sm">
              {([
                { key: "active" as const, label: "Active Employees" },
                { key: "inactive" as const, label: "Inactive Employees" },
              ]).map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => { setActiveTab(tab.key); setSearchQuery(""); }}
                  className={`flex-1 whitespace-nowrap rounded-xl px-4 py-2 text-[10px] font-pmedium uppercase tracking-widest transition-all ${
                    activeTab === tab.key
                      ? "bg-[#2563EB] text-white shadow-sm"
                      : "text-slate-500 hover:bg-slate-50 hover:text-slate-900"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          ) : null}

          <MetricCardGrid tourId="hr-docs-summary" cards={statCards} columns={3} />

          <DataTable
            tableTourId="hr-docs-table"
            searchTourId="hr-docs-search"
            rowActionsTourId="hr-docs-row-actions"
            columns={columns}
            rows={displayedRecords}
            rowKey={(record) => record.id || record.name}
            searchValue={searchQuery}
            onSearchChange={setSearchQuery}
            searchPlaceholder="Search employee or document..."
            emptyText="No records found in this section."
            emptyIcon={FileText}
            filters={
              <FilterSelect
                data-tour="hr-docs-department-filter"
                aria-label="Filter by department"
                value={departmentFilter}
                onChange={(e) => setDepartmentFilter(e.target.value)}
              >
                {departmentOptions.map((dept) => (
                  <option key={dept} value={dept}>{dept}</option>
                ))}
              </FilterSelect>
            }
            actions={(record) => (
              <button
                type="button"
                onClick={() => setViewingDocsFor(record)}
                className="rounded-lg bg-slate-100 p-1.5 text-slate-600 transition-all hover:bg-blue-100 hover:text-blue-700"
                title="Open folder"
                aria-label={`Open ${record.name}'s document folder`}
              >
                <FolderClosed size={15} strokeWidth={2.5} />
              </button>
            )}
          />
        </div>
      </PageShell>

      {/* ═══════════════════════════════════════════════════════
           MODAL: Employee Document Folder
           ═══════════════════════════════════════════════════════ */}
      {viewingDocsFor && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-[#0F172A]/60 backdrop-blur-sm p-4">
          <div className="bg-white rounded-[2.5rem] w-full max-w-4xl shadow-2xl overflow-hidden flex flex-col max-h-[90dvh]" onClick={(e) => e.stopPropagation()}>
            {/* Header */}
            <div className="px-6 md:px-8 py-6 bg-slate-50 border-b border-slate-100 flex justify-between items-start shrink-0">
                <div className="flex items-center gap-4">
                  <div className="flex h-11 w-11 items-center justify-center rounded-full bg-blue-100 text-sm font-pmedium text-[#2563EB] shrink-0">
                    {getEmployeeInitials(viewingDocsFor.name)}
                  </div>
                <div>
                  <h2 className="text-xl font-pmedium text-slate-900">{viewingDocsFor.name}&apos;s Documents</h2>
                  <div className="flex items-center gap-3 mt-1 text-[10px] font-medium text-slate-500 uppercase tracking-wider">
                    <span>{viewingDocsFor.employeeNumber || viewingDocsFor.id}</span>
                    <span>&bull;</span>
                    <span>{viewingDocsFor.department}</span>
                    <span>&bull;</span>
                    {getStatusBadge(viewingDocsFor.statusKey)}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setViewingDocsFor(null)}
                className="w-10 h-10 rounded-xl border border-slate-200 bg-white text-slate-400 shadow-sm flex items-center justify-center transition-colors hover:bg-slate-100 hover:text-slate-700"
              >
                <X size={18} />
              </button>
            </div>

            {/* Info bar */}
            

            {/* Document list */}
            <div className="p-6 md:p-8 overflow-y-auto flex-1 bg-white">
              <h3 className="text-[10px] font-pmedium text-slate-400 uppercase tracking-widest border-b border-slate-100 pb-2 mb-5">
                Files on Record ({viewingDocsFor.documents.length})
              </h3>

              {viewingDocsFor.documents.length > 0 ? (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {viewingDocsFor.documents.map((doc) => (
                    <div key={doc.id} className="flex items-center justify-between p-4 bg-slate-50 border border-slate-200 rounded-xl hover:border-blue-300 hover:shadow-md transition-all group">
                      <div className="flex items-start gap-3 min-w-0">
                        <div className={`p-2 bg-white rounded-lg shadow-sm shrink-0 ${isMedicalCertificate(doc) ? "text-emerald-600" : "text-[#2563EB]"}`}>
                          <FileText size={18} />
                        </div>
                        <div className="min-w-0">
                          <p className="font-semibold text-slate-800 text-[12px] truncate max-w-[160px]">{doc.name}</p>
                          <div className="flex items-center gap-2 mt-1 flex-wrap">
                            <span className={`text-[8px] font-bold px-1.5 py-0.5 rounded uppercase ${isMedicalCertificate(doc) ? "bg-emerald-100 text-emerald-700" : "bg-slate-200 text-slate-600"}`}>{doc.typeLabel}</span>
                            <span className="text-[9px] font-medium text-slate-400 flex items-center gap-1">
                              <Calendar size={9} /> {doc.uploadDate}
                            </span>
                          </div>
                          <p className="text-[8px] font-medium text-slate-400 uppercase mt-0.5">Source: {doc.source}</p>
                        </div>
                      </div>
                      <div className="flex gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => openDocumentUrl(doc.url)}
                          className="p-1.5 bg-white border border-slate-200 text-slate-600 hover:text-[#2563EB] hover:border-blue-300 rounded-lg transition-all active:scale-95"
                          title="Open in new tab"
                        >
                          <Eye size={13} strokeWidth={2.5} />
                        </button>
                        <button
                          type="button"
                          onClick={() => downloadDocument(doc.url, doc.name)}
                          className="p-1.5 bg-white border border-slate-200 text-slate-600 hover:text-emerald-600 hover:border-emerald-300 rounded-lg transition-all active:scale-95"
                          title="Download"
                        >
                          <Download size={13} strokeWidth={2.5} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="py-12 text-center">
                  <FileText size={32} className="mx-auto text-slate-300 mb-3" />
                  <p className="text-slate-500 font-semibold text-[12px]">No documents uploaded yet.</p>
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="px-6 py-4 bg-slate-50 border-t border-slate-100 shrink-0">
              <button
                type="button"
                onClick={() => setViewingDocsFor(null)}
                className="w-full py-3 bg-white border border-slate-200 rounded-xl font-pmedium text-[10px] uppercase tracking-widest text-slate-600 hover:bg-slate-100 transition-all"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      <ExportReportModal
        isOpen={showExportModal}
        onClose={() => setShowExportModal(false)}
        title="Export Document Vault"
        subtitle="Select format and date range to export."
        department="HR"
        category="Other"
        sourceRef="hr-documents-vault"
        reportTitle="Employee Document Vault"
        defaultDataWindow="Annual"
        onExport={handleExportReport}
      />
    </>
  );
}
