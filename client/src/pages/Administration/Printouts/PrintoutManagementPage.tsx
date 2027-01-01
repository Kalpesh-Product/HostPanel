import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  Printer, Plus, X, Paperclip, Building2, User as UserIcon, Clock, Eye, Check,
  ChevronDown, ListChecks, Hourglass, XCircle, CheckCircle2, CheckCheck,
} from 'lucide-react';
import { toast } from 'sonner';
import PageShell from '@/components/page/PageShell';
import ModuleHeader from '@/components/page/ModuleHeader';
import MetricCardGrid, { type MetricCard } from '@/components/page/MetricCardGrid';
import DataTable from '@/components/page/DataTable';
import { statusPillClass } from '@/lib/status-pill';
import useWorkspaceDateFormat from '@/hooks/useWorkspaceDateFormat';
import { axiosPrivate } from '@/utils/axios';
import { getDepartments } from '@/services/organization';
import { getWorkspaceMembers } from '@/services/auth';
import { createPrintoutRequest, getPrintoutRequests, updatePrintoutRequest } from '@/services/printouts';
import { getAllTenantCompanies, getTenantCompany } from '@/services/tenant-companies';
import UnitScopeSelector, { useUnitScopeOptions, type UnitScope } from '@/components/UnitScopeSelector';
import { isFounderScopeRole } from '@/utils/unitScopeReads';

// Cancelled is deliberately absent — a cancelled request only ever shows to
// the person who cancelled it (server excludes it from this page's fetch).
const ACTIVE_STATUSES = ['Pending', 'In Progress'];
const STATUS_OPTIONS = ['Pending', 'In Progress', 'Completed', 'Rejected'];
const REFRESH_INTERVAL_MS = 15000;

interface PrintoutAttachment {
  id: string;
  url: string;
  name: string;
}

interface PrintoutRequestRecord {
  _id: string;
  requestCode: string;
  title: string;
  notes?: string;
  copies: number;
  colorMode: string;
  paperSize: string;
  doubleSided: boolean;
  priority: 'Low' | 'Medium' | 'High';
  status: string;
  requestedByName: string;
  requestedByType: 'internal' | 'tenant';
  requestedByDepartment?: string;
  tenantCompanyName?: string;
  sourceType: 'self' | 'walk-in';
  loggedByName?: string;
  acceptedByName?: string;
  rejectedByName?: string;
  rejectedAt?: string;
  rejectionReason?: string;
  printedByName?: string;
  completedAt?: string;
  attachments?: PrintoutAttachment[];
  createdAt: string;
}

interface DepartmentOption { id: string; name: string }
interface MemberOption { userId: string; name: string; departments: string[] }
interface TenantEmployeeOption { id: string; name: string; department: string; role: string; status: string; userId?: string | null }

const emptyRequestForm = {
  title: '',
  notes: '',
  copies: '1',
  colorMode: 'Black & White',
  paperSize: 'A4',
  doubleSided: false,
  priority: 'Medium',
};

const emptyWalkInForm = {
  ...emptyRequestForm,
  requestedByType: 'internal' as 'internal' | 'tenant',
  // Keyed separately from requestedByUserId because a tenant employee may
  // not have a linked HostUser account yet — the select still needs a
  // stable, always-present value to stay controlled in that case.
  requestedByEmployeeKey: '',
  requestedByUserId: '',
  requestedByName: '',
  requestedByDepartment: '',
  tenantCompanyId: '',
  tenantCompanyName: '',
};

export default function PrintoutManagementPage() {
  const formatDate = useWorkspaceDateFormat();
  const [requests, setRequests] = useState<PrintoutRequestRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'requests' | 'history'>('requests');
  const [statusFilter, setStatusFilter] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [unitScope, setUnitScope] = useState<UnitScope>('current');
  const { units: accessibleUnits, activeUnitId } = useUnitScopeOptions();
  const isFounder = isFounderScopeRole();
  // The printout list only honours the shared `unitScope` read parameter.
  const scopeParams = isFounder && unitScope !== 'current' ? { unitScope } : {};

  const [showWalkInModal, setShowWalkInModal] = useState(false);
  const [walkInForm, setWalkInForm] = useState(emptyWalkInForm);
  const [submitting, setSubmitting] = useState(false);

  const [viewingRequest, setViewingRequest] = useState<PrintoutRequestRecord | null>(null);

  const [internalDepartments, setInternalDepartments] = useState<DepartmentOption[]>([]);
  const [internalMembers, setInternalMembers] = useState<MemberOption[]>([]);
  const [tenantCompanies, setTenantCompanies] = useState<{ _id: string; companyName: string }[]>([]);
  const [tenantEmployees, setTenantEmployees] = useState<TenantEmployeeOption[]>([]);
  const [loadingTenantRoster, setLoadingTenantRoster] = useState(false);

  const loadRequests = async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const data = await getPrintoutRequests(scopeParams);
      setRequests(Array.isArray(data) ? data : []);
    } catch (err: any) {
      if (!silent) toast.error(err?.response?.data?.message || 'Failed to load printout requests');
    } finally {
      if (!silent) setLoading(false);
    }
  };

  useEffect(() => {
    loadRequests();
    // Keep the queue current without a manual refresh — new requests, and
    // anyone else on the team accepting/rejecting/completing one, should
    // show up here automatically.
    const interval = setInterval(() => loadRequests(true), REFRESH_INTERVAL_MS);
    return () => clearInterval(interval);
  }, [unitScope, isFounder, accessibleUnits.length, activeUnitId]);

  // Fetch the internal department + employee rosters and the tenant company
  // list once the walk-in popup opens — everything here is picked from real
  // records, never typed free-text.
  useEffect(() => {
    if (!showWalkInModal) return;
    if (internalDepartments.length === 0) {
      getDepartments(axiosPrivate)
        .then((res: any) => setInternalDepartments((res?.data?.data || []).map((d: any) => ({ id: String(d.id), name: d.name }))))
        .catch(() => {});
    }
    if (internalMembers.length === 0) {
      getWorkspaceMembers()
        .then((data: any) => {
          const members = data?.members || [];
          setInternalMembers(members.map((m: any) => ({ userId: m.userId, name: m.fullName || m.name || m.email, departments: m.departments || [] })));
        })
        .catch(() => {});
    }
    if (tenantCompanies.length === 0) {
      getAllTenantCompanies()
        .then((res: any) => {
          const tenants = res?.data?.tenants || [];
          // formatTenantCompany returns recordId (the real ObjectId) and id
          // (a display code like TNT-0001) — never _id — so map from that.
          setTenantCompanies(tenants.map((t: any) => ({ _id: t.recordId, companyName: t.companyName })));
        })
        .catch(() => {});
    }
  }, [showWalkInModal, internalDepartments.length, internalMembers.length, tenantCompanies.length]);

  // Once a tenant company is picked, fetch that company's own department +
  // employee roster so the next two dropdowns are scoped to it.
  useEffect(() => {
    if (!walkInForm.tenantCompanyId) {
      setTenantEmployees([]);
      return;
    }
    setLoadingTenantRoster(true);
    getTenantCompany(walkInForm.tenantCompanyId)
      .then((res: any) => {
        const tenant = res?.data?.tenant || {};
        setTenantEmployees(
          (Array.isArray(tenant.employees) ? tenant.employees : []).map((e: any) => ({
            id: e.id,
            name: e.name,
            // Admin's department is always normalized to "All" server-side
            // (see normalizeTenantEmployeeDepartment) — kept here too as a
            // fallback in case an older record predates that.
            department: e.role === 'Admin' ? 'All' : (e.department || ''),
            role: e.role || 'Employee',
            status: e.status || 'Active',
            userId: e.userId || null,
          })),
        );
      })
      .catch((err: any) => {
        setTenantEmployees([]);
        toast.error(err?.response?.data?.message || 'Failed to load this company\'s employees');
      })
      .finally(() => setLoadingTenantRoster(false));
  }, [walkInForm.tenantCompanyId]);

  const isSameLocalDay = (dateStr: string, reference: Date) => {
    const d = new Date(dateStr);
    return d.getFullYear() === reference.getFullYear()
      && d.getMonth() === reference.getMonth()
      && d.getDate() === reference.getDate();
  };

  const isWithinLastDays = (dateStr: string, days: number) => {
    const cutoff = Date.now() - days * 24 * 60 * 60 * 1000;
    return new Date(dateStr).getTime() >= cutoff;
  };

  // A request only "counts" against a day once it's resolved — completed or
  // rejected — dated by when that happened, not when it was submitted.
  const resolvedAt = (r: PrintoutRequestRecord) =>
    (r.status === 'Completed' ? r.completedAt : r.status === 'Rejected' ? r.rejectedAt : undefined) || r.createdAt;

  // Requests tab = everything still open (Pending/In Progress, any date —
  // never leaves here on its own) PLUS anything resolved *today*, so today's
  // completed/rejected items stay visible where they happened. Only once the
  // calendar day turns over do they graduate into History.
  const activeRequests = useMemo(() => {
    const now = new Date();
    return requests.filter((r) => ACTIVE_STATUSES.includes(r.status) || isSameLocalDay(resolvedAt(r), now));
  }, [requests]);
  // History tab = resolved items from previous days only.
  const historyRequests = useMemo(() => {
    const now = new Date();
    return requests.filter((r) => !ACTIVE_STATUSES.includes(r.status) && !isSameLocalDay(resolvedAt(r), now));
  }, [requests]);
  const scopedRequests = activeTab === 'history' ? historyRequests : activeRequests;

  const todayStats = useMemo(() => {
    const now = new Date();
    return {
      total: requests.filter((r) => isSameLocalDay(r.createdAt, now)).length,
      pending: requests.filter((r) => r.status === 'Pending').length,
      inProgress: requests.filter((r) => r.status === 'In Progress').length,
      rejected: requests.filter((r) => r.status === 'Rejected' && isSameLocalDay(resolvedAt(r), now)).length,
      completed: requests.filter((r) => r.status === 'Completed' && isSameLocalDay(resolvedAt(r), now)).length,
    };
  }, [requests]);

  // History tab stats: all-time closed-out totals (excluding today's, which
  // still live on the Requests tab above), recent activity by resolution
  // date, and the internal-vs-tenant split of what's actually been completed.
  const historyStats = useMemo(() => {
    const completed = historyRequests.filter((r) => r.status === 'Completed');
    const rejected = historyRequests.filter((r) => r.status === 'Rejected');
    return {
      total: historyRequests.length,
      completed: completed.length,
      rejected: rejected.length,
      last30Days: historyRequests.filter((r) => isWithinLastDays(resolvedAt(r), 30)).length,
      internalDone: completed.filter((r) => r.requestedByType === 'internal').length,
      tenantDone: completed.filter((r) => r.requestedByType === 'tenant').length,
    };
  }, [historyRequests]);

  const displayedRequests = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return scopedRequests.filter((r) => {
      const matchesStatus = statusFilter === 'All' || r.status === statusFilter;
      const matchesSearch = !q
        || r.title.toLowerCase().includes(q)
        || r.requestCode.toLowerCase().includes(q)
        || r.requestedByName.toLowerCase().includes(q);
      return matchesStatus && matchesSearch;
    });
  }, [scopedRequests, statusFilter, searchQuery]);

  const resetWalkInForm = () => setWalkInForm(emptyWalkInForm);

  const submitWalkIn = async (e: FormEvent) => {
    e.preventDefault();
    if (!walkInForm.title.trim() || !walkInForm.requestedByName.trim()) {
      toast.error('Pick a requester and describe the document to print');
      return;
    }
    setSubmitting(true);
    try {
      await createPrintoutRequest({
        title: walkInForm.title.trim(),
        notes: walkInForm.notes.trim(),
        copies: walkInForm.copies,
        colorMode: walkInForm.colorMode,
        paperSize: walkInForm.paperSize,
        doubleSided: walkInForm.doubleSided,
        priority: walkInForm.priority,
        sourceType: 'walk-in',
        requestedByType: walkInForm.requestedByType,
        requestedByUserId: walkInForm.requestedByUserId || undefined,
        requestedByName: walkInForm.requestedByName.trim(),
        requestedByDepartment: walkInForm.requestedByDepartment.trim(),
        tenantCompanyId: walkInForm.requestedByType === 'tenant' ? walkInForm.tenantCompanyId : undefined,
        tenantCompanyName: walkInForm.requestedByType === 'tenant' ? walkInForm.tenantCompanyName : undefined,
      });
      toast.success('Printout logged — visible under Printout Requests');
      setShowWalkInModal(false);
      resetWalkInForm();
      loadRequests();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Failed to log printout');
    } finally {
      setSubmitting(false);
    }
  };

  const STATUS_TOASTS: Record<string, string> = {
    'In Progress': 'Request accepted — now in progress',
    'Completed': 'Marked completed — ready for collection',
    'Rejected': 'Request rejected',
  };

  const changeStatus = async (requestId: string, status: string) => {
    try {
      await updatePrintoutRequest(requestId, { status });
      toast.success(STATUS_TOASTS[status] || `Marked as ${status}`);
      loadRequests();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Failed to update status');
    }
  };

  const openAttachmentPrintView = (attachments: PrintoutAttachment[]) => {
    const printableAttachments = attachments.filter((attachment) => Boolean(attachment?.url));
    if (printableAttachments.length === 0) return;

    const printFrame = document.createElement('iframe');
    printFrame.setAttribute('aria-hidden', 'true');
    Object.assign(printFrame.style, {
      position: 'fixed',
      left: '-10000px',
      top: '0',
      width: '1000px',
      height: '800px',
      border: '0',
    });
    document.body.appendChild(printFrame);

    const printWindow = printFrame.contentWindow;
    const printDocument = printFrame.contentDocument;
    if (!printWindow || !printDocument) {
      printFrame.remove();
      toast.error('Unable to prepare the attachment for printing.');
      return;
    }

    printDocument.title = ' ';
    printDocument.documentElement.lang = 'en';

    const style = printDocument.createElement('style');
    style.textContent = `
      @page { size: auto; margin: 0; }
      * { box-sizing: border-box; }
      html, body { margin: 0; min-height: 100%; background: #fff; }
      body { font-family: Arial, sans-serif; }
      .print-page {
        display: flex; width: 100%; min-height: 100vh;
        align-items: center; justify-content: center;
        overflow: hidden; background: #fff;
        break-after: page; page-break-after: always;
      }
      .print-page:last-child { break-after: auto; page-break-after: auto; }
      .print-page img {
        display: block; max-width: 100%; max-height: 100vh;
        width: auto; height: auto; object-fit: contain;
      }
      .print-page iframe {
        display: block; width: 100%; height: 100vh; border: 0; background: #fff;
      }
      @media print {
        .print-page { min-height: 100vh; }
      }
    `;
    printDocument.head.replaceChildren(style);
    printDocument.body.replaceChildren();

    const cleanupPrintFrame = () => printFrame.remove();
    printWindow.addEventListener('afterprint', cleanupPrintFrame, { once: true });

    let pendingAttachments = printableAttachments.length;
    let printScheduled = false;
    const schedulePrint = () => {
      pendingAttachments -= 1;
      if (pendingAttachments > 0 || printScheduled) return;
      printScheduled = true;
      printWindow.setTimeout(() => {
        printWindow.focus();
        printWindow.print();
        window.setTimeout(cleanupPrintFrame, 1000);
      }, 250);
    };

    printableAttachments.forEach((attachment) => {
      const page = printDocument.createElement('section');
      page.className = 'print-page';
      const cleanUrl = attachment.url.trim();
      const cleanName = String(attachment.name || '').split('?')[0].toLowerCase();
      const cleanPath = cleanUrl.split('?')[0].toLowerCase();
      const isImage = /\.(avif|bmp|gif|jpe?g|png|svg|webp)$/.test(cleanName)
        || /\.(avif|bmp|gif|jpe?g|png|svg|webp)$/.test(cleanPath);

      if (isImage) {
        const image = printDocument.createElement('img');
        image.alt = '';
        image.addEventListener('load', schedulePrint, { once: true });
        image.addEventListener('error', schedulePrint, { once: true });
        image.src = cleanUrl;
        page.appendChild(image);
      } else {
        const frame = printDocument.createElement('iframe');
        frame.title = 'Printable attachment';
        frame.addEventListener('load', schedulePrint, { once: true });
        frame.src = cleanUrl;
        page.appendChild(frame);
      }

      printDocument.body.appendChild(page);
    });

    printWindow.setTimeout(() => {
      if (printScheduled) return;
      pendingAttachments = 0;
      schedulePrint();
    }, 4000);
  };

  const openAttachmentsForPrint = (request: PrintoutRequestRecord) => {
    openAttachmentPrintView(request.attachments || []);
  };

  const requesterTypeBadge = (request: PrintoutRequestRecord) => (
    <span className={`inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 text-[9px] font-pmedium uppercase tracking-wide ${
      request.requestedByType === 'tenant' ? 'bg-violet-50 text-violet-600' : 'bg-blue-50 text-blue-600'
    }`}>
      {request.requestedByType === 'tenant' ? <Building2 size={9} /> : <UserIcon size={9} />}
      {request.requestedByType === 'tenant' ? 'Tenant' : 'Internal'}
    </span>
  );

  const renderAttachments = (attachments?: PrintoutAttachment[]) => {
    if (!attachments || attachments.length === 0) return <span className="text-slate-400 font-pmedium">—</span>;
    return (
      <div className="flex flex-col gap-1">
        {attachments.map((a) => (
          <button
            type="button"
            key={a.id || a.url}
            onClick={() => openAttachmentPrintView([a])}
            className="inline-flex max-w-[180px] items-center gap-1 truncate text-left text-[11px] font-pmedium text-blue-700 hover:underline"
            title={`Open ${a.name} in print view`}
          >
            <Paperclip size={11} className="shrink-0" /> {a.name}
          </button>
        ))}
      </div>
    );
  };

  const statusFootnote = (request: PrintoutRequestRecord) => {
    if (request.status === 'Completed' && request.printedByName) {
      return <p className="text-[10px] font-pmedium text-slate-400 mt-0.5">Printed by {request.printedByName}</p>;
    }
    if (request.status === 'Rejected' && request.rejectedByName) {
      return <p className="text-[10px] font-pmedium text-slate-400 mt-0.5">Rejected by {request.rejectedByName}</p>;
    }
    return null;
  };

  const rowActions = (request: PrintoutRequestRecord) => {
    const hasAttachments = Boolean(request.attachments && request.attachments.length > 0);
    // Print only makes sense once the request has been accepted and is
    // actually in progress — not before (nothing to act on yet) and not
    // after it's Completed/Rejected in History (already done).
    const showPrint = request.status === 'In Progress';
    return (
      <>
        <button
          onClick={() => setViewingRequest(request)}
          className="p-1.5 bg-slate-100 text-slate-600 hover:bg-blue-100 hover:text-blue-700 rounded-lg transition-all"
          title="View"
        >
          <Eye size={15} strokeWidth={2.5} />
        </button>
        {showPrint && (
          <button
            onClick={() => openAttachmentsForPrint(request)}
            disabled={!hasAttachments}
            className="p-1.5 bg-slate-100 text-slate-600 hover:bg-indigo-100 hover:text-indigo-700 rounded-lg transition-all disabled:opacity-30 disabled:cursor-not-allowed disabled:hover:bg-slate-100 disabled:hover:text-slate-600"
            title={hasAttachments ? 'Print' : 'No document uploaded to print'}
          >
            <Printer size={15} strokeWidth={2.5} />
          </button>
        )}
        {request.status === 'Pending' && (
          <>
            <button
              onClick={() => changeStatus(request._id, 'In Progress')}
              className="p-1.5 bg-slate-100 text-slate-600 hover:bg-emerald-100 hover:text-emerald-700 rounded-lg transition-all"
              title="Accept"
            >
              <Check size={15} strokeWidth={2.5} />
            </button>
            <button
              onClick={() => changeStatus(request._id, 'Rejected')}
              className="p-1.5 bg-slate-100 text-slate-600 hover:bg-rose-100 hover:text-rose-700 rounded-lg transition-all"
              title="Reject"
            >
              <X size={15} strokeWidth={2.5} />
            </button>
          </>
        )}
        {request.status === 'In Progress' && (
          <button
            onClick={() => changeStatus(request._id, 'Completed')}
            className="p-1.5 bg-slate-100 text-slate-600 hover:bg-blue-100 hover:text-blue-700 rounded-lg transition-all"
            title="Mark Completed"
          >
            <CheckCheck size={15} strokeWidth={2.5} />
          </button>
        )}
      </>
    );
  };

  const todayShare = (value: number) => (todayStats.total ? Math.round((value / todayStats.total) * 100) : 0);
  const historyShare = (value: number) => (historyStats.total ? Math.round((value / historyStats.total) * 100) : 0);

  const requestsTabCards: MetricCard[] = [
    { label: "Today's Total", value: todayStats.total, note: 'Requests submitted today', badge: todayStats.pending ? `${todayStats.pending} pending` : 'Up to date', progress: todayStats.total ? 100 : 0, icon: ListChecks, tone: 'blue' },
    { label: "Today's Pending", value: todayStats.pending, note: 'Awaiting front-desk action', badge: todayStats.pending ? 'Waiting' : 'Clear', progress: todayShare(todayStats.pending), icon: Hourglass, tone: 'amber' },
    { label: "Today's In Progress", value: todayStats.inProgress, note: 'Currently being printed', badge: todayStats.inProgress ? 'In progress' : 'None', progress: todayShare(todayStats.inProgress), icon: Printer, tone: 'cyan' },
    { label: "Today's Rejected", value: todayStats.rejected, note: 'Declined by the front desk', badge: todayStats.rejected ? 'Declined' : 'None', progress: todayShare(todayStats.rejected), icon: XCircle, tone: 'rose' },
    { label: "Today's Completed", value: todayStats.completed, note: 'Ready for pickup or delivered', badge: `${todayShare(todayStats.completed)}% done`, progress: todayShare(todayStats.completed), icon: CheckCircle2, tone: 'emerald' },
  ];

  const historyTabCards: MetricCard[] = [
    { label: 'Total Requests', value: historyStats.total, note: 'Resolved on a previous day', badge: 'History', progress: historyStats.total ? 100 : 0, icon: ListChecks, tone: 'blue' },
    { label: 'Total Completed', value: historyStats.completed, note: 'Printed and ready for collection', badge: `${historyShare(historyStats.completed)}% done`, progress: historyShare(historyStats.completed), icon: CheckCircle2, tone: 'emerald' },
    { label: 'Total Rejected', value: historyStats.rejected, note: 'Declined by the front desk', badge: historyStats.rejected ? 'Declined' : 'None', progress: historyShare(historyStats.rejected), icon: XCircle, tone: 'rose' },
    { label: 'Last 30 Days', value: historyStats.last30Days, note: 'Resolved in the last 30 days', badge: 'Recent', progress: historyShare(historyStats.last30Days), icon: Hourglass, tone: 'cyan' },
    { label: 'Completed By', value: historyStats.internalDone + historyStats.tenantDone, note: `${historyStats.internalDone} internal · ${historyStats.tenantDone} tenant`, badge: 'Split', progress: historyShare(historyStats.internalDone + historyStats.tenantDone), icon: UserIcon, tone: 'violet' },
  ];

  const internalEmployeeOptions = walkInForm.requestedByDepartment
    ? internalMembers.filter((m) => m.departments.includes(walkInForm.requestedByDepartment))
    : internalMembers;

  // Tenant department isn't picked manually — it's derived from whichever
  // employee is selected below, so this list is just the active roster.
  const tenantEmployeeOptions = tenantEmployees.filter((e) => e.status === 'Active');

  return (
    <>
      <PageShell>
        <ModuleHeader
          tourId="printout-management-header"
          icon={Printer}
          title="Printout Management"
          subtitle="Every printout request submitted by internal staff and tenant companies."
          actions={
            isFounder ? (
              <div data-tour="printout-management-page-unit-scope">
                <UnitScopeSelector value={unitScope} onChange={setUnitScope} allowAllUnits={false} />
              </div>
            ) : undefined
          }
        />

        {/* PILL TABS */}
        <div data-tour="printout-management-tabs" className="tab-strip flex flex-wrap gap-1.5 rounded-2xl border border-slate-100 bg-white p-1 shadow-sm">
          {(['requests', 'history'] as const).map((tab) => (
            <button
              key={tab}
              onClick={() => { setActiveTab(tab); setStatusFilter('All'); }}
              className={`flex-1 rounded-xl px-4 py-2 text-[10px] font-pmedium uppercase tracking-widest transition-all ${
                activeTab === tab ? 'bg-[#2563EB] text-white shadow-sm' : 'text-slate-500 hover:bg-slate-50 hover:text-slate-900'
              }`}
            >
              {tab === 'requests' ? `Printout Requests (${activeRequests.length})` : `Printout History (${historyRequests.length})`}
            </button>
          ))}
        </div>

        <MetricCardGrid
          tourId="printout-management-summary"
          columns={5}
          cards={activeTab === 'history' ? historyTabCards : requestsTabCards}
        />

        <DataTable
          tableTourId="printout-management-table"
          rowActionsTourId="printout-management-row-actions"
          rows={displayedRequests}
          rowKey={(request) => request._id}
          loading={loading}
          emptyText="No printout requests found."
          searchValue={searchQuery}
          onSearchChange={setSearchQuery}
          searchPlaceholder="Search by title, code, or requester..."
          searchTourId="printout-management-search"
          filters={
            // History only ever holds Completed/Rejected — Pending/In
            // Progress filters would just show nothing there.
            <div data-tour="printout-management-status-filters" className="relative flex items-center">
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                aria-label="Filter requests by status"
                className="h-10 cursor-pointer appearance-none rounded-xl border border-slate-200 bg-white pl-3 pr-9 text-[11px] font-pmedium text-slate-600 outline-none transition focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/20"
              >
                {['All', ...(activeTab === 'history' ? ['Completed', 'Rejected'] : STATUS_OPTIONS)].map((status) => (
                  <option key={status} value={status}>{status}</option>
                ))}
              </select>
              <ChevronDown size={13} aria-hidden="true" className="pointer-events-none absolute right-3 text-slate-400" />
            </div>
          }
          toolbarActions={
            <button
              data-tour="printout-management-add-request"
              onClick={() => setShowWalkInModal(true)}
              className="bg-[#2563EB] text-white px-4 py-2.5 rounded-2xl font-pmedium text-[10px] flex items-center gap-1.5 shadow-sm hover:bg-primary/95 active:scale-95 transition-all whitespace-nowrap"
            >
              <Plus size={13} strokeWidth={3} /> ADD REQUEST
            </button>
          }
          columns={[
            { key: 'requestCode', header: 'Print ID', render: (request) => <span className="text-slate-500">{request.requestCode}</span> },
            { key: 'title', header: 'Request', render: (request) => <span className="text-[#0F172A]">{request.title}</span> },
            {
              key: 'requestedBy',
              header: 'Requested By',
              render: (request) => (
                <>
                  <p className="text-[12px] font-pmedium text-slate-800">{request.requestedByName}</p>
                  <div className="flex items-center gap-1.5 mt-0.5">
                    {requesterTypeBadge(request)}
                    <span className="text-[10px] font-pmedium text-slate-400">
                      {request.requestedByType === 'tenant' ? request.tenantCompanyName : request.requestedByDepartment}
                      {request.sourceType === 'walk-in' ? ' · Walk-in' : ''}
                    </span>
                  </div>
                </>
              ),
            },
            {
              key: 'status',
              header: 'Status',
              render: (request) => (
                <>
                  <span className={statusPillClass(request.status)}>{request.status}</span>
                  {statusFootnote(request)}
                </>
              ),
            },
          ]}
          actions={(request) => rowActions(request)}
        />
      </PageShell>

      {showWalkInModal && (
        <div className="fixed inset-0 bg-[#0F172A]/40 backdrop-blur-sm flex items-center justify-center z-50 p-3" onClick={() => setShowWalkInModal(false)}>
          <div className="bg-white rounded-[2rem] max-w-lg w-full shadow-2xl overflow-hidden flex flex-col max-h-[90dvh]" onClick={(e) => e.stopPropagation()}>
            <div className="p-5 border-b border-slate-100 bg-blue-50/30 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full flex items-center justify-center shadow-sm shrink-0 bg-[#2563EB] text-white">
                  <Printer size={16} />
                </div>
                <div>
                  <h2 className="text-base font-pmedium text-slate-800">Log a Front Desk Printout</h2>
                  <p className="text-[11px] text-slate-500">For someone who walked up to the desk with a document to print.</p>
                </div>
              </div>
              <button onClick={() => setShowWalkInModal(false)} className="w-8 h-8 bg-white border border-slate-200 rounded-xl flex items-center justify-center text-slate-400 hover:text-slate-700"><X size={16} /></button>
            </div>
            <form onSubmit={submitWalkIn} className="p-5 space-y-4 overflow-y-auto">
              <div className="flex gap-2">
                {(['internal', 'tenant'] as const).map((type) => (
                  <button
                    key={type}
                    type="button"
                    onClick={() => setWalkInForm((f) => ({
                      ...f,
                      requestedByType: type,
                      requestedByEmployeeKey: '',
                      requestedByUserId: '',
                      requestedByName: '',
                      requestedByDepartment: '',
                      tenantCompanyId: '',
                      tenantCompanyName: '',
                    }))}
                    className={`flex-1 rounded-xl py-2 text-[12px] font-pmedium border transition-colors ${
                      walkInForm.requestedByType === type ? 'bg-[#2563EB] text-white border-[#2563EB]' : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    {type === 'internal' ? 'Internal Employee' : 'Tenant Company'}
                  </button>
                ))}
              </div>

              {walkInForm.requestedByType === 'tenant' && (
                <div>
                  <label className="text-[10px] font-pmedium text-slate-500 uppercase tracking-wider">Tenant Company</label>
                  <select
                    value={walkInForm.tenantCompanyId}
                    onChange={(e) => {
                      const selected = tenantCompanies.find((t) => t._id === e.target.value);
                      setWalkInForm((f) => ({
                        ...f,
                        tenantCompanyId: e.target.value,
                        tenantCompanyName: selected?.companyName || '',
                        requestedByDepartment: '',
                        requestedByEmployeeKey: '',
                        requestedByUserId: '',
                        requestedByName: '',
                      }));
                    }}
                    className="mt-1 w-full border border-slate-200 rounded-xl px-3 py-2 text-[12px]"
                    required
                  >
                    <option value="">Select company</option>
                    {tenantCompanies.map((t) => (
                      <option key={t._id} value={t._id}>{t.companyName}</option>
                    ))}
                  </select>
                </div>
              )}

              {walkInForm.requestedByType === 'internal' && (
                <div>
                  <label className="text-[10px] font-pmedium text-slate-500 uppercase tracking-wider">Department</label>
                  <select
                    value={walkInForm.requestedByDepartment}
                    onChange={(e) => setWalkInForm((f) => ({ ...f, requestedByDepartment: e.target.value, requestedByEmployeeKey: '', requestedByUserId: '', requestedByName: '' }))}
                    className="mt-1 w-full border border-slate-200 rounded-xl px-3 py-2 text-[12px]"
                    required
                  >
                    <option value="">Select department</option>
                    {internalDepartments.map((d) => (
                      <option key={d.name} value={d.name}>{d.name}</option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label className="text-[10px] font-pmedium text-slate-500 uppercase tracking-wider">Employee</label>
                <select
                  value={walkInForm.requestedByEmployeeKey}
                  onChange={(e) => {
                    if (walkInForm.requestedByType === 'tenant') {
                      const emp = tenantEmployeeOptions.find((x) => (x.userId || x.id) === e.target.value);
                      // Department isn't picked — it comes straight off the
                      // selected employee (Admin's is always "All").
                      setWalkInForm((f) => ({
                        ...f,
                        requestedByEmployeeKey: e.target.value,
                        requestedByUserId: emp?.userId || '',
                        requestedByName: emp?.name || '',
                        requestedByDepartment: emp ? (emp.role === 'Admin' ? 'All' : emp.department) : '',
                      }));
                    } else {
                      const emp = internalEmployeeOptions.find((x) => x.userId === e.target.value);
                      setWalkInForm((f) => ({ ...f, requestedByEmployeeKey: e.target.value, requestedByUserId: emp?.userId || '', requestedByName: emp?.name || '' }));
                    }
                  }}
                  className="mt-1 w-full border border-slate-200 rounded-xl px-3 py-2 text-[12px]"
                  disabled={walkInForm.requestedByType === 'tenant' ? !walkInForm.tenantCompanyId : !walkInForm.requestedByDepartment}
                  required
                >
                  <option value="">
                    {walkInForm.requestedByType === 'tenant' && loadingTenantRoster ? 'Loading employees…' : 'Select employee'}
                  </option>
                  {walkInForm.requestedByType === 'tenant'
                    ? tenantEmployeeOptions.map((emp) => (
                      <option key={emp.id} value={emp.userId || emp.id}>{emp.name}</option>
                    ))
                    : internalEmployeeOptions.map((emp) => (
                      <option key={emp.userId} value={emp.userId}>{emp.name}</option>
                    ))}
                </select>
              </div>

              {walkInForm.requestedByType === 'tenant' && (
                <div>
                  <label className="text-[10px] font-pmedium text-slate-500 uppercase tracking-wider">Department</label>
                  <input
                    type="text"
                    value={walkInForm.requestedByDepartment}
                    readOnly
                    disabled
                    placeholder="Auto-filled from the selected employee"
                    className="mt-1 w-full border border-slate-200 rounded-xl px-3 py-2 text-[12px] bg-slate-100 text-slate-500 cursor-not-allowed"
                  />
                </div>
              )}

              <PrintoutFormFields form={walkInForm} setForm={setWalkInForm as any} />

              <p className="text-[11px] text-slate-400 italic">No document upload here — the requester hands over the physical papers (or a USB copy) at the desk.</p>

              <button
                type="submit"
                disabled={submitting}
                className="w-full bg-[#2563EB] text-white rounded-2xl py-2.5 text-[10px] font-pmedium uppercase tracking-widest shadow-sm hover:bg-primary/95 active:scale-95 transition-all disabled:opacity-60"
              >
                {submitting ? 'Logging…' : 'Log Printout Request'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* VIEW MODAL */}
      {viewingRequest && (
        <div className="fixed inset-0 bg-[#0F172A]/40 backdrop-blur-sm flex items-center justify-center z-50 p-3" onClick={() => setViewingRequest(null)}>
          <div className="bg-white rounded-[2rem] max-w-lg w-full shadow-2xl overflow-hidden flex flex-col max-h-[90dvh]" onClick={(e) => e.stopPropagation()}>
            <div className="p-5 border-b border-slate-100 bg-blue-50/30 flex items-center justify-between">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-full flex items-center justify-center shadow-sm shrink-0 bg-[#2563EB] text-white">
                  <Eye size={16} />
                </div>
                <div className="min-w-0">
                  <h2 className="text-base font-pmedium text-slate-800 truncate">{viewingRequest.title}</h2>
                  <p className="text-[11px] font-pmedium text-slate-500">{viewingRequest.requestCode}</p>
                </div>
              </div>
              <button onClick={() => setViewingRequest(null)} className="w-8 h-8 bg-white border border-slate-200 rounded-xl flex items-center justify-center text-slate-400 hover:text-slate-700 shrink-0"><X size={16} /></button>
            </div>
            <div className="p-5 space-y-4 overflow-y-auto">
              <div>
                <span className={statusPillClass(viewingRequest.status)}>{viewingRequest.status}</span>
                {statusFootnote(viewingRequest)}
                {viewingRequest.status === 'Rejected' && viewingRequest.rejectionReason ? (
                  <p className="text-[11px] font-pmedium text-slate-500 mt-1">{viewingRequest.rejectionReason}</p>
                ) : null}
              </div>

              <div>
                <p className="text-[9px] text-slate-500 uppercase font-pmedium tracking-widest mb-1.5">Requested By</p>
                <div className="bg-slate-50/60 p-3 rounded-xl border border-slate-100 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-[12px] font-pmedium text-slate-900 truncate">{viewingRequest.requestedByName}</p>
                    <p className="text-[11px] font-pmedium text-slate-500 truncate">
                      {viewingRequest.requestedByType === 'tenant' ? viewingRequest.tenantCompanyName : viewingRequest.requestedByDepartment}
                      {viewingRequest.sourceType === 'walk-in' && viewingRequest.loggedByName ? ` · Logged by ${viewingRequest.loggedByName}` : ''}
                    </p>
                  </div>
                  {requesterTypeBadge(viewingRequest)}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4 bg-slate-50/60 p-4 rounded-2xl border border-slate-100">
                <div>
                  <p className="text-[9px] text-slate-500 uppercase font-pmedium tracking-widest mb-1">Copies</p>
                  <p className="text-[12px] font-pmedium text-slate-900">{viewingRequest.copies}</p>
                </div>
                <div>
                  <p className="text-[9px] text-slate-500 uppercase font-pmedium tracking-widest mb-1">Priority</p>
                  <p className="text-[12px] font-pmedium text-slate-900">{viewingRequest.priority}</p>
                </div>
                <div>
                  <p className="text-[9px] text-slate-500 uppercase font-pmedium tracking-widest mb-1">Color</p>
                  <p className="text-[12px] font-pmedium text-slate-900">{viewingRequest.colorMode || '—'}</p>
                </div>
                <div>
                  <p className="text-[9px] text-slate-500 uppercase font-pmedium tracking-widest mb-1">Paper Size</p>
                  <p className="text-[12px] font-pmedium text-slate-900">{viewingRequest.paperSize || '—'}</p>
                </div>
                <div>
                  <p className="text-[9px] text-slate-500 uppercase font-pmedium tracking-widest mb-1">Double-sided</p>
                  <p className="text-[12px] font-pmedium text-slate-900">{viewingRequest.doubleSided ? 'Yes' : 'No'}</p>
                </div>
                <div>
                  <p className="text-[9px] text-slate-500 uppercase font-pmedium tracking-widest mb-1">Submitted</p>
                  <p className="text-[12px] font-pmedium text-slate-900">{formatDate(viewingRequest.createdAt, '—')}</p>
                </div>
              </div>

              {viewingRequest.notes ? (
                <div>
                  <p className="text-[9px] text-slate-500 uppercase font-pmedium tracking-widest mb-1.5">Notes / Instructions</p>
                  <p className="text-[12px] font-pmedium text-slate-900 leading-relaxed bg-slate-50/60 p-3 rounded-xl border border-slate-100">{viewingRequest.notes}</p>
                </div>
              ) : null}

              <div>
                <p className="text-[9px] text-slate-500 uppercase font-pmedium tracking-widest mb-1.5">Attachments</p>
                {renderAttachments(viewingRequest.attachments)}
              </div>

              <div className="flex items-center gap-2 pt-1">
                {viewingRequest.status === 'In Progress' && viewingRequest.attachments && viewingRequest.attachments.length > 0 && (
                  <button
                    onClick={() => openAttachmentsForPrint(viewingRequest)}
                    className="inline-flex items-center gap-1.5 bg-indigo-50 text-indigo-700 rounded-xl px-4 py-2 text-[11px] font-pmedium uppercase tracking-wide hover:bg-indigo-100 transition-all"
                  >
                    <Printer size={14} /> Print
                  </button>
                )}
                {viewingRequest.status === 'Pending' && (
                  <>
                    <button
                      onClick={() => { changeStatus(viewingRequest._id, 'In Progress'); setViewingRequest(null); }}
                      className="inline-flex items-center gap-1.5 bg-emerald-50 text-emerald-700 rounded-xl px-4 py-2 text-[11px] font-pmedium uppercase tracking-wide hover:bg-emerald-100 transition-all"
                    >
                      <Check size={14} /> Accept
                    </button>
                    <button
                      onClick={() => { changeStatus(viewingRequest._id, 'Rejected'); setViewingRequest(null); }}
                      className="inline-flex items-center gap-1.5 bg-rose-50 text-rose-700 rounded-xl px-4 py-2 text-[11px] font-pmedium uppercase tracking-wide hover:bg-rose-100 transition-all"
                    >
                      <X size={14} /> Reject
                    </button>
                  </>
                )}
                {viewingRequest.status === 'In Progress' && (
                  <button
                    onClick={() => { changeStatus(viewingRequest._id, 'Completed'); setViewingRequest(null); }}
                    className="inline-flex items-center gap-1.5 bg-blue-50 text-blue-700 rounded-xl px-4 py-2 text-[11px] font-pmedium uppercase tracking-wide hover:bg-blue-100 transition-all"
                  >
                    <CheckCheck size={14} /> Mark Completed
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

function PrintoutFormFields({ form, setForm }: { form: typeof emptyRequestForm; setForm: (updater: (f: any) => any) => void }) {
  return (
    <>
      <div>
        <label className="text-[10px] font-pmedium text-slate-500 uppercase tracking-wider">What needs to be printed?</label>
        <input
          value={form.title}
          onChange={(e) => setForm((f: any) => ({ ...f, title: e.target.value }))}
          className="mt-1 w-full border border-slate-200 rounded-xl px-3 py-2 text-[12px]"
          placeholder="e.g. Signed offer letter"
          required
        />
      </div>
      <div>
        <label className="text-[10px] font-pmedium text-slate-500 uppercase tracking-wider">Notes / Instructions</label>
        <textarea
          value={form.notes}
          onChange={(e) => setForm((f: any) => ({ ...f, notes: e.target.value }))}
          className="mt-1 w-full border border-slate-200 rounded-xl px-3 py-2 text-[12px] min-h-[70px]"
          placeholder="Anything the front desk should know"
        />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="text-[10px] font-pmedium text-slate-500 uppercase tracking-wider">Copies</label>
          <input
            type="number"
            min={1}
            max={999}
            step={1}
            value={form.copies}
            onChange={(e) => setForm((f: any) => ({ ...f, copies: e.target.value }))}
            className="mt-1 w-full border border-slate-200 rounded-xl px-3 py-2 text-[12px]"
          />
        </div>
        <div>
          <label className="text-[10px] font-pmedium text-slate-500 uppercase tracking-wider">Priority</label>
          <select
            value={form.priority}
            onChange={(e) => setForm((f: any) => ({ ...f, priority: e.target.value }))}
            className="mt-1 w-full border border-slate-200 rounded-xl px-3 py-2 text-[12px]"
          >
            <option value="Low">Low</option>
            <option value="Medium">Medium</option>
            <option value="High">High</option>
          </select>
        </div>
        <div>
          <label className="text-[10px] font-pmedium text-slate-500 uppercase tracking-wider">Color</label>
          <select
            value={form.colorMode}
            onChange={(e) => setForm((f: any) => ({ ...f, colorMode: e.target.value }))}
            className="mt-1 w-full border border-slate-200 rounded-xl px-3 py-2 text-[12px]"
          >
            <option value="Black & White">Black & White</option>
            <option value="Color">Color</option>
          </select>
        </div>
        <div>
          <label className="text-[10px] font-pmedium text-slate-500 uppercase tracking-wider">Paper Size</label>
          <select
            value={form.paperSize}
            onChange={(e) => setForm((f: any) => ({ ...f, paperSize: e.target.value }))}
            className="mt-1 w-full border border-slate-200 rounded-xl px-3 py-2 text-[12px]"
          >
            <option value="A4">A4</option>
            <option value="A3">A3</option>
            <option value="Letter">Letter</option>
            <option value="Legal">Legal</option>
            <option value="Other">Other</option>
          </select>
        </div>
      </div>
      <label className="flex items-center gap-2 text-[12px] font-pmedium text-slate-600">
        <input
          type="checkbox"
          checked={form.doubleSided}
          onChange={(e) => setForm((f: any) => ({ ...f, doubleSided: e.target.checked }))}
        />
        Double-sided
      </label>
    </>
  );
}
