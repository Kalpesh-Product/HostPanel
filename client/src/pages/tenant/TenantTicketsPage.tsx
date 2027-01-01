import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  Building2,
  Calendar,
  CheckCircle2,
  Clock,
  Edit2,
  Eye,
  FileText,
  Plus,
  Save,
  Ticket,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { TicketsSkeleton } from '@/components/ui/Skeleton';
import PageShell from '@/components/page/PageShell';
import ModuleHeader from '@/components/page/ModuleHeader';
import MetricCardGrid, { type MetricCard } from '@/components/page/MetricCardGrid';
import DataTable from '@/components/page/DataTable';
import FilterSelect from '@/components/page/FilterSelect';
import WebsiteFormField from '@/components/WebsiteFormField';
import AttachmentDropzone from '@/components/AttachmentDropzone';
import { StoredAttachmentList, type PreviewAttachment } from '@/components/AttachmentPreview';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { getStoredTenantCompanyId, getStoredTenantCompanyName, getStoredUser } from '@/lib/auth-session';
import { getStoredTenantRole, isTenantAdminRole, isTenantManagerRole } from '@/lib/tenant-session';
import useAuth from '@/hooks/useAuth';
import { getTickets, createTicket, getTicketIssueSuggestions } from '@/services/tickets';
import { statusPillClass } from '../../lib/status-pill';
import { readTenantTicketDraft, removeTenantTicketDraft, writeTenantTicketDraft, type TenantTicketDraft } from './tenantTicketDraft';

function normalizeText(value: unknown): string {
  return String(value ?? '').trim();
}

function normalizeId(value: unknown): string {
  return normalizeText(value).toLowerCase();
}

function formatDate(value: string): string {
  if (!value) return 'N/A';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric' }).format(d);
}

function formatDateTime(value: string): string {
  if (!value) return 'N/A';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' }).format(d);
}

function getStatusBadge(status: string) {
  const n = normalizeId(status);
  if (n === 'draft') return <span className={statusPillClass('draft')}>Draft</span>;
  if (n === 'closed') return <span className={statusPillClass('closed')}>Closed</span>;
  if (n === 'resolved') return <span className={statusPillClass('resolved')}>Resolved</span>;
  if (n === 'in progress' || n === 'assigned' || n === 'progress') return <span className={statusPillClass('in progress')}>{normalizeText(status) || 'In Progress'}</span>;
  return <span className={statusPillClass('open')}>{normalizeText(status) || 'Open'}</span>;
}

function getPriorityBadge(priority: string) {
  const n = normalizeId(priority);
  if (n === 'high' || n === 'critical' || n === 'urgent') return <span className={statusPillClass('high priority')}>{normalizeText(priority) || 'High'}</span>;
  if (n === 'medium') return <span className={statusPillClass('medium')}>Medium</span>;
  return <span className={statusPillClass('low')}>{normalizeText(priority) || 'Low'}</span>;
}

function getCurrentUserId(user: Record<string, any>): string {
  return normalizeId(user?.id || user?._id || user?.recordId || '');
}

function getCurrentUserName(user: Record<string, any>): string {
  return normalizeText(user?.fullName || user?.name || user?.email || '');
}

const STATUS_PILLS = [
  { key: 'all', label: 'All' },
  { key: 'open', label: 'Open' },
  { key: 'in progress', label: 'In Progress' },
  { key: 'closed', label: 'Closed' },
];
const DRAFT_FILTER = { key: 'draft', label: 'Drafts' };

interface TicketItem {
  id: string;
  recordId: string;
  _id?: string;
  ticketCode?: string;
  title: string;
  description: string;
  status: string;
  priority: string;
  department: string;
  category: string;
  issueType: string;
  requesterUserId: string;
  ownerId?: string | { _id?: string };
  requesterName: string;
  assignedTo: string;
  assignedToName: string;
  submittedBy: string;
  submittedByDept: string;
  tenantCompanyId: string;
  tenantCompanyName: string;
  createdAt: string;
  updatedAt: string;
  attachments?: PreviewAttachment[];
}

type TicketDraftRow = Pick<TicketItem,
  'id' | 'recordId' | '_id' | 'ticketCode' | 'title' | 'department' | 'requesterName' | 'submittedBy' |
  'category' | 'priority' | 'createdAt' | 'updatedAt' | 'status'> & { draft: true; issueType?: never };

interface IssueSuggestion {
  _id?: string;
  id?: string;
  title: string;
  category?: string;
}

const EMPTY_FORM = {
  title: '',
  description: '',
  priority: 'medium',
  category: '',
  department: 'Administration',
};

export default function TenantTicketsPage() {
  const { auth } = useAuth();
  const currentUser = getStoredUser() || {};
  // auth.user.tenantRole reflects the server's current role; the stored
  // values only ever get set once, at login, so they go stale after any
  // later role change (e.g. Change Admin) until the user logs out and back in.
  const userRole = String(auth?.user?.tenantRole || currentUser?.tenantRole || getStoredTenantRole() || 'tenant-employee');
  const isTenantAdmin = isTenantAdminRole(userRole);
  const isTenantManager = isTenantManagerRole(userRole);
  const currentUserDepartment = normalizeText(currentUser?.tenantDepartment || currentUser?.department || currentUser?.workspaceMembership?.tenantDepartment || currentUser?.workspaceMembership?.department || '');
  const currentUserDepartmentKey = normalizeId(currentUserDepartment);
  const tenantCompanyName = currentUser?.tenantCompanyName || currentUser?.workspaceMembership?.tenantCompanyName || getStoredTenantCompanyName() || 'Tenant Workspace';
  const tenantCompanyId = normalizeId(currentUser?.tenantCompanyId || currentUser?.workspaceMembership?.tenantCompanyId || getStoredTenantCompanyId() || '');
  const currentUserId = getCurrentUserId(currentUser);
  const currentUserName = getCurrentUserName(currentUser);
  const draftOwner = currentUserId || normalizeId(currentUser.email);
  const draftKey = draftOwner ? JSON.stringify([tenantCompanyId, draftOwner]) : '';

  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [tickets, setTickets] = useState<TicketItem[]>([]);
  const [issueSuggestions, setIssueSuggestions] = useState<IssueSuggestion[]>([]);
  const [issueQuery, setIssueQuery] = useState('');
  const [filterStatus, setFilterStatus] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [formData, setFormData] = useState(EMPTY_FORM);
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [attachmentFiles, setAttachmentFiles] = useState<File[]>([]);
  const [attachmentError, setAttachmentError] = useState('');
  const [selectedTicket, setSelectedTicket] = useState<TicketItem | null>(null);
  const [draftRecord, setDraftRecord] = useState<{ key: string; draft: TenantTicketDraft | null } | null>(null);
  const [editingDraftSavedAt, setEditingDraftSavedAt] = useState<string | null>(null);
  const [draftAction, setDraftAction] = useState<'saving' | 'removing' | null>(null);
  const savedDraft = draftRecord?.key === draftKey ? draftRecord.draft : null;
  const isDraftLoading = Boolean(draftKey && draftRecord?.key !== draftKey);
  const isFormBusy = isSubmitting || draftAction === 'saving';

  useEffect(() => {
    if (!draftKey) return;
    let active = true;
    void readTenantTicketDraft(draftKey).then(
      (draft) => { if (active) setDraftRecord({ key: draftKey, draft }); },
      () => { if (active) setDraftRecord({ key: draftKey, draft: null }); },
    );
    return () => { active = false; };
  }, [draftKey]);

  useEffect(() => {
    let active = true;

    const loadTickets = async () => {
      setIsLoading(true);
      setErrorMessage('');
      try {
        const data = await getTickets({ page: 1, limit: 50 });
        if (!active) return;
        const list = Array.isArray(data) ? data : Array.isArray(data?.tickets) ? data.tickets : Array.isArray(data?.data) ? data.data : [];
        setTickets(list as TicketItem[]);
      } catch (error: any) {
        if (active) setErrorMessage(error?.message || 'Unable to load tickets.');
      } finally {
        if (active) setIsLoading(false);
      }
    };

    loadTickets();
    return () => { active = false; };
  }, []);

  useEffect(() => {
    const query = issueQuery.trim();
    if (!showCreateForm || query.length < 2) return;

    let active = true;
    const timer = window.setTimeout(async () => {
      try {
        const result = await getTicketIssueSuggestions({ q: query });
        if (!active) return;
        const suggestions = Array.isArray(result) ? result : result?.suggestions;
        if (Array.isArray(suggestions)) setIssueSuggestions(suggestions.slice(0, 6));
      } catch {
        // The issue title remains editable if suggestions are unavailable.
      }
    }, 250);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [issueQuery, showCreateForm]);

  const isMyTicket = useCallback((ticket: TicketItem) => {
    const ownerId = typeof ticket.ownerId === 'object' ? ticket.ownerId?._id : ticket.ownerId;
    const requesterId = normalizeId(ticket.requesterUserId || ownerId);
    if (requesterId) return Boolean(currentUserId && requesterId === currentUserId);
    const requesterName = normalizeId(ticket.submittedBy || ticket.requesterName);
    return Boolean(requesterName && requesterName === normalizeId(currentUserName));
  }, [currentUserId, currentUserName]);

  const tenantTickets = useMemo(() => tickets.filter((ticket) => {
    const ticketCompanyId = normalizeId(ticket.tenantCompanyId);
    if (ticketCompanyId && tenantCompanyId) return ticketCompanyId === tenantCompanyId;
    const ticketCompanyName = normalizeId(ticket.tenantCompanyName);
    if (ticketCompanyName) return ticketCompanyName === normalizeId(tenantCompanyName);
    return isMyTicket(ticket);
  }), [tickets, tenantCompanyId, tenantCompanyName, isMyTicket]);

  const isClosedOrResolved = useCallback((ticket: TicketItem) =>
    ['closed', 'resolved'].includes(normalizeId(ticket.status)), []);

  const isDepartmentTicket = useCallback((ticket: TicketItem) => {
    if (!currentUserDepartmentKey) return false;
    return normalizeId(ticket.submittedByDept || '') === currentUserDepartmentKey;
  }, [currentUserDepartmentKey]);

  const ticketTabs = useMemo(() => {
    const isTeamTicket = (ticket: TicketItem) =>
      !isMyTicket(ticket) && (isTenantAdmin || (isTenantManager && isDepartmentTicket(ticket)));
    const teamTickets = tenantTickets.filter(isTeamTicket);
    const mine = tenantTickets.filter(isMyTicket);
    return {
      company: isTenantAdmin ? teamTickets.filter((ticket) => !isClosedOrResolved(ticket)) : [],
      department: isTenantManager ? teamTickets.filter((ticket) => !isClosedOrResolved(ticket)) : [],
      raised: mine.filter((ticket) => !isClosedOrResolved(ticket)),
      history: tenantTickets.filter((ticket) => isClosedOrResolved(ticket) && (isMyTicket(ticket) || isTeamTicket(ticket))),
    };
  }, [isClosedOrResolved, isDepartmentTicket, isMyTicket, isTenantAdmin, isTenantManager, tenantTickets]);

  type TicketTab = keyof typeof ticketTabs;
  const mainTabs: { key: TicketTab; label: string }[] = [
    ...(isTenantAdmin ? [{ key: 'company' as const, label: 'Company Tickets' }]
      : isTenantManager ? [{ key: 'department' as const, label: 'Department Tickets' }] : []),
    { key: 'raised', label: 'Raised Tickets' },
    { key: 'history', label: 'History' },
  ];
  const [activeTab, setActiveTab] = useState<TicketTab>(isTenantAdmin ? 'company' : isTenantManager ? 'department' : 'raised');
  const switchMainTab = (key: TicketTab) => { setActiveTab(key); setFilterStatus('all'); setSearchQuery(''); };
  const tabScopedTickets = ticketTabs[activeTab];

  const visibleTickets = useMemo(() => {
    const query = normalizeId(searchQuery);
    let scoped: TicketItem[];
    if (filterStatus === 'draft') scoped = [];
    else if (filterStatus === 'all') scoped = tabScopedTickets;
    else if (filterStatus === 'closed') {
      scoped = tabScopedTickets.filter((t) => ['closed', 'resolved'].includes(normalizeId(t.status)));
    } else if (filterStatus === 'in progress') {
      scoped = tabScopedTickets.filter((t) => ['in progress', 'assigned', 'progress'].includes(normalizeId(t.status)));
    } else {
      scoped = tabScopedTickets.filter((t) => ['open', 'new', 'pending'].includes(normalizeId(t.status)));
    }
    if (!query) return scoped;
    return scoped.filter((t) =>
      normalizeId(t.title).includes(query) ||
      normalizeId(t.description).includes(query) ||
      normalizeId(t.ticketCode).includes(query) ||
      normalizeId(t.id).includes(query) ||
      normalizeId(t.category).includes(query) ||
      normalizeId(t.department).includes(query),
    );
  }, [tabScopedTickets, filterStatus, searchQuery]);

  const tableRows: (TicketItem | TicketDraftRow)[] = [...visibleTickets];
  if (savedDraft && activeTab === 'raised' && (filterStatus === 'all' || filterStatus === 'draft')) {
    const draft = savedDraft.form;
    const query = normalizeId(searchQuery);
    if ([draft.title, draft.description, draft.category, draft.department, 'Draft'].some((value) => normalizeId(value).includes(query))) {
      tableRows.unshift({
        ...draft,
        draft: true,
        id: 'local-ticket-draft',
        recordId: 'local-ticket-draft',
        title: draft.title.trim() || 'Untitled ticket',
        requesterName: currentUserName,
        submittedBy: currentUserName,
        status: 'Draft',
        createdAt: '',
        updatedAt: savedDraft.savedAt,
      });
    }
  }

  const statusCounts = useMemo(() => ({
    all: tabScopedTickets.length,
    open: tabScopedTickets.filter((t) => ['open', 'new', 'pending'].includes(normalizeId(t.status))).length,
    progress: tabScopedTickets.filter((t) => ['in progress', 'assigned', 'progress'].includes(normalizeId(t.status))).length,
    closed: tabScopedTickets.filter((t) => ['closed', 'resolved'].includes(normalizeId(t.status))).length,
  }), [tabScopedTickets]);

  const openCreateModal = () => {
    if (isDraftLoading || draftAction || isSubmitting) return;
    setFormData(savedDraft?.form ?? EMPTY_FORM);
    setEditingDraftSavedAt(savedDraft?.savedAt ?? null);
    setFormErrors({});
    setIssueQuery('');
    setIssueSuggestions([]);
    setAttachmentFiles(savedDraft?.files ?? []);
    setAttachmentError('');
    setShowCreateForm(true);
  };

  const handleSaveDraft = async () => {
    if (isFormBusy || draftAction) return;
    const hasDetails = formData.title.trim() || formData.description.trim() || formData.category.trim() ||
      formData.priority !== EMPTY_FORM.priority || formData.department !== EMPTY_FORM.department || attachmentFiles.length > 0;
    if (!hasDetails) {
      toast.error('Add ticket details or an attachment before saving a draft.', { position: 'bottom-right' });
      return;
    }
    if (!draftKey) {
      toast.error('Unable to save a draft for this account.', { position: 'bottom-right' });
      return;
    }

    const draft = { form: formData, files: attachmentFiles, savedAt: new Date().toISOString() };
    setDraftAction('saving');
    try {
      await writeTenantTicketDraft(draftKey, draft);
      setDraftRecord({ key: draftKey, draft });
      setShowCreateForm(false);
      switchMainTab('raised');
      toast.success('Ticket saved as a draft.', { position: 'bottom-right' });
    } catch {
      toast.error('Unable to save the ticket draft.', { position: 'bottom-right' });
    } finally {
      setDraftAction(null);
    }
  };

  const handleRemoveDraft = async () => {
    if (!draftKey || !savedDraft || draftAction || !window.confirm('Remove this ticket draft?')) return;

    setDraftAction('removing');
    try {
      const draft = await removeTenantTicketDraft(draftKey, savedDraft.savedAt);
      setDraftRecord({ key: draftKey, draft });
      if (draft) toast.info('A newer draft is available.', { position: 'bottom-right' });
      else toast.success('Ticket draft removed.', { position: 'bottom-right' });
    } catch {
      toast.error('Unable to remove the ticket draft.', { position: 'bottom-right' });
    } finally {
      setDraftAction(null);
    }
  };

  const validateForm = (): boolean => {
    const errors: Record<string, string> = {};
    if (!formData.title.trim()) errors.title = 'Issue title is required.';
    else if (formData.title.trim().length < 5) errors.title = 'Title must be at least 5 characters.';
    else if (formData.title.trim().length > 120) errors.title = 'Keep the title under 120 characters.';
    if (!formData.description.trim()) errors.description = 'Detailed description is required.';
    else if (formData.description.trim().length < 15) errors.description = 'Describe the issue in at least 15 characters.';
    if (!formData.priority) errors.priority = 'Select a priority.';
    if (!formData.department) errors.department = 'Select a target department.';
    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleCreateTicket = async (event: FormEvent) => {
    event.preventDefault();
    if (isFormBusy || !validateForm()) return;

    setIsSubmitting(true);
    setErrorMessage('');
    try {
      const department = formData.department.trim() || 'Administration';
      const payload = {
        title: formData.title.trim(),
        description: formData.description.trim(),
        priority: formData.priority,
        category: formData.category.trim(),
        department,
        assignedTo: `${department} Queue`,
        tenantCompanyId: tenantCompanyId || undefined,
        tenantCompanyName,
        requesterUserId: currentUserId || undefined,
        requesterName: currentUserName,
        submittedBy: currentUserName,
        submittedByDept: currentUserDepartment || 'tenant-company-employee',
        source: 'Tenant Portal',
      };
      const createdTicket = await createTicket(payload, attachmentFiles);
      setTickets((current) => [createdTicket as TicketItem, ...current]);
      switchMainTab('raised');
      toast.success('Ticket raised successfully.', { position: 'bottom-right' });
      setShowCreateForm(false);
      if (draftKey && editingDraftSavedAt) {
        try {
          const draft = await removeTenantTicketDraft(draftKey, editingDraftSavedAt);
          setDraftRecord({ key: draftKey, draft });
        } catch {
          toast.error('Unable to clear the saved draft after submission.', { position: 'bottom-right' });
        }
      }
    } catch (error: any) {
      const message = error?.response?.data?.message || error?.message || 'Unable to raise ticket.';
      setFormErrors({ submit: message });
      toast.error(message, { position: 'bottom-right' });
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isLoading) return <TicketsSkeleton />;

  const emptyStateMessage = activeTab === 'company'
    ? 'No active company tickets.'
    : activeTab === 'department'
      ? 'No active department tickets.'
      : activeTab === 'raised'
        ? filterStatus === 'draft' ? 'No matching ticket drafts.' : 'No tickets match this view.'
        : 'No resolved or closed tickets in history yet.';

  const share = (value: number) => (statusCounts.all ? Math.round((value / statusCounts.all) * 100) : 0);

  const metricCards: MetricCard[] = [
    { label: 'Total Tickets', value: statusCounts.all, note: 'Tickets in this scope', badge: statusCounts.open ? `${statusCounts.open} open` : 'Up to date', progress: statusCounts.all ? 100 : 0, icon: Ticket, tone: 'blue' },
    { label: 'Open (Raised)', value: statusCounts.open, note: 'Waiting for action', badge: statusCounts.open ? 'Waiting' : 'Clear', progress: share(statusCounts.open), icon: AlertCircle, tone: 'amber' },
    { label: 'In Progress', value: statusCounts.progress, note: 'Currently being worked', badge: statusCounts.progress ? 'Active' : 'None', progress: share(statusCounts.progress), icon: Clock, tone: 'cyan' },
    { label: 'Closed / Resolved', value: statusCounts.closed, note: 'Completed tickets', badge: `${share(statusCounts.closed)}% done`, progress: share(statusCounts.closed), icon: CheckCircle2, tone: 'emerald' },
  ];
  if (activeTab === 'raised') {
    metricCards.push({ label: 'Drafts', value: savedDraft ? 1 : 0, note: 'Saved in this browser', icon: Save, tone: 'violet' });
  }

  return (
    <>
      <PageShell>
        <ModuleHeader
          tourId="tenant-tickets-header"
          icon={Ticket}
          title="Tickets"
          subtitle={`Raise and track support tickets for ${tenantCompanyName}.`}
        />

        {errorMessage && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-[12px] font-pmedium text-red-600">
            {errorMessage}
          </div>
        )}

        {/* ── Main Tabs: Company / Raised / History ── */}
        <div className="tab-strip flex flex-wrap gap-1.5 rounded-2xl border border-slate-200 bg-white p-1 shadow-sm" data-tour="tenant-tickets-tabs">
          {mainTabs.map((tab) => {
            const openCount = ticketTabs[tab.key].filter((ticket) => ['open', 'new', 'pending'].includes(normalizeId(ticket.status))).length;
            return (
              <button
                key={tab.key}
                type="button"
                aria-pressed={activeTab === tab.key}
                onClick={() => switchMainTab(tab.key)}
                className={`flex-1 min-w-[120px] rounded-xl px-4 py-2 text-[10px] font-pmedium uppercase tracking-widest transition-all whitespace-nowrap cursor-pointer ${
                  activeTab === tab.key ? 'bg-[#2563EB] text-white shadow-sm' : 'text-slate-500 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                {tab.label}
                {openCount > 0 && (
                  <span className={`ml-1.5 px-1.5 py-0.5 rounded-md text-[9px] font-pmedium leading-none border ${activeTab === tab.key ? 'bg-white/20 text-white border-white/30' : 'bg-red-50 text-red-600 border-red-100'}`}>
                    {openCount}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <MetricCardGrid tourId="tenant-tickets-summary" columns={activeTab === 'raised' ? 5 : 4} cards={metricCards} />

        <DataTable
          tableTourId="tenant-tickets-table"
          rowActionsTourId="tenant-tickets-row-actions"
          rows={tableRows}
          rowKey={(ticket) => ticket.recordId || ticket._id || ticket.id}
          loading={false}
          emptyText={emptyStateMessage}
          emptyIcon={Ticket}
          searchValue={searchQuery}
          onSearchChange={setSearchQuery}
          searchPlaceholder="Search tickets..."
          searchTourId="tenant-tickets-search"
          filters={
            <FilterSelect
              data-tour="tenant-tickets-status-filters"
              aria-label="Filter tickets by status"
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
            >
              {(activeTab === 'raised' ? [STATUS_PILLS[0], DRAFT_FILTER, ...STATUS_PILLS.slice(1)] : STATUS_PILLS).map((pill) => <option key={pill.key} value={pill.key}>{pill.label}</option>)}
            </FilterSelect>
          }
          toolbarActions={
            <button
              type="button"
              onClick={openCreateModal}
              disabled={isDraftLoading || Boolean(draftAction) || isSubmitting}
              data-tour="tenant-tickets-raise-btn"
              className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-[#2563EB] px-4 text-[10px] font-pmedium uppercase tracking-widest text-white shadow-sm transition hover:bg-primary/95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 disabled:opacity-60"
            >
              <Plus size={13} strokeWidth={3} /> Raise Ticket
            </button>
          }
          columns={[
            { key: 'ticketCode', header: 'Ticket ID', render: (ticket) => 'draft' in ticket ? '—' : ticket.ticketCode || ticket.id || '—' },
            {
              key: 'title',
              header: 'Issue',
              render: (ticket) => (
                <span className="block max-w-[260px] truncate text-slate-900" title={ticket.title}>{ticket.title || '—'}</span>
              ),
            },
            {
              key: 'department',
              header: 'Raised To',
              render: (ticket) => ticket.department || '—',
            },
            {
              key: 'raisedBy',
              header: 'Raised By',
              render: (ticket) => ticket.requesterName || ticket.submittedBy || '—',
            },
            { key: 'category', header: 'Category', render: (ticket) => ticket.category || ticket.issueType || '—' },
            { key: 'priority', header: 'Priority', render: (ticket) => getPriorityBadge(ticket.priority) },
            { key: 'createdAt', header: 'Raised On', render: (ticket) => formatDate(ticket.createdAt) },
            { key: 'updatedAt', header: 'Updated On', render: (ticket) => formatDate(ticket.updatedAt || ticket.createdAt) },
            { key: 'status', header: 'Status', render: (ticket) => getStatusBadge(ticket.status) },
          ]}
          actions={(ticket) => 'draft' in ticket ? (
            <>
              <button type="button" title="Edit draft" aria-label="Edit ticket draft" data-tour="tenant-tickets-edit-draft"
                onClick={openCreateModal} disabled={Boolean(draftAction) || isSubmitting}
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 text-slate-600 transition-colors hover:bg-blue-100 hover:text-blue-700 disabled:opacity-60">
                <Edit2 size={15} />
              </button>
              <button type="button" title="Remove draft" aria-label="Remove ticket draft"
                onClick={() => void handleRemoveDraft()} disabled={Boolean(draftAction) || isSubmitting}
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 text-slate-600 transition-colors hover:bg-red-100 hover:text-red-700 disabled:opacity-60">
                <Trash2 size={15} />
              </button>
            </>
          ) : (
            <button
              onClick={() => setSelectedTicket(ticket)}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 text-slate-600 transition-colors hover:bg-blue-100 hover:text-blue-700"
              title="View details"
              aria-label={`View details for ${ticket.ticketCode || ticket.id || ticket.title}`}
            >
              <Eye size={15} strokeWidth={2.5} />
            </button>
          )}
        />
      </PageShell>
        {/* ── Create ticket modal ── */}
        <Dialog open={showCreateForm} onOpenChange={(open) => { if (!isFormBusy) setShowCreateForm(open); }}>
          <DialogContent showCloseButton={false} className="flex max-h-[92dvh] max-w-full flex-col gap-0 overflow-hidden rounded-t-[32px] rounded-b-none bg-white p-0 max-sm:top-auto max-sm:bottom-0 max-sm:translate-y-0 sm:max-w-2xl sm:rounded-[32px]">
            <form onSubmit={handleCreateTicket} noValidate className="flex min-h-0 flex-col">
              <div className="flex shrink-0 items-center justify-between gap-3 border-b border-slate-100 px-5 py-5 sm:px-8">
                <div className="min-w-0">
                  <DialogTitle className="text-xl font-pmedium text-primary sm:text-2xl">{editingDraftSavedAt ? 'Edit Ticket Draft' : 'Raise a Ticket'}</DialogTitle>
                  <DialogDescription className="mt-2 text-[11px] text-slate-500">Submitted on behalf of {tenantCompanyName}</DialogDescription>
                </div>
                <button type="button" aria-label="Close" onClick={() => setShowCreateForm(false)} disabled={isFormBusy} className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-slate-200 bg-slate-50 text-slate-500 hover:text-red-500 disabled:opacity-60"><X size={18} /></button>
              </div>

              <div className="min-h-0 flex-1 space-y-4 overflow-y-auto bg-slate-50/30 p-4 sm:p-5">
                {formErrors.submit && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-xs text-red-700">{formErrors.submit}</p>}
                <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4">
                  <h3 className="flex items-center gap-2.5 border-b border-slate-100 pb-2 text-xs font-pmedium uppercase tracking-wider text-primary">
                    <Building2 size={16} className="text-blue-700" /> Routing
                  </h3>
                  <WebsiteFormField
                    label="Target Department"
                    select
                    required
                    value={formData.department}
                    error={!!formErrors.department}
                    helperText={formErrors.department}
                    onChange={(e) => {
                      setFormData((prev) => ({ ...prev, department: e.target.value }));
                      setFormErrors((prev) => ({ ...prev, department: '' }));
                    }}
                  >
                    <option value="Administration">Administration</option>
                    <option value="super_admin">Super Admin</option>
                  </WebsiteFormField>
                </div>

                <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4">
                  <h3 className="flex items-center gap-2.5 border-b border-slate-100 pb-2 text-xs font-pmedium uppercase tracking-wider text-primary">
                    <FileText size={16} className="text-blue-700" /> Issue Details
                  </h3>
                  <WebsiteFormField
                    label="Issue Title"
                    required
                    value={formData.title}
                    maxLength={120}
                    error={!!formErrors.title}
                    helperText={formErrors.title || `${formData.title.trim().length}/120 characters`}
                    placeholder="Brief summary of the issue"
                    onChange={(e) => {
                      setFormData((prev) => ({ ...prev, title: e.target.value }));
                      setIssueQuery(e.target.value);
                      setIssueSuggestions([]);
                      if (formErrors.title) setFormErrors((prev) => ({ ...prev, title: '' }));
                    }}
                  />
                  {issueSuggestions.length > 0 && (
                    <div className="rounded-xl border border-slate-200 bg-slate-50 p-2">
                      <p className="px-2 py-1 text-[10px] font-pmedium uppercase tracking-wider text-slate-500">Suggested issues</p>
                      <ul>
                        {issueSuggestions.map((suggestion) => (
                          <li key={suggestion._id || suggestion.id || suggestion.title}>
                            <button type="button" className="w-full rounded-lg px-2 py-2 text-left text-xs text-blue-700 hover:bg-blue-50 focus-visible:bg-blue-50"
                              onClick={() => {
                                setFormData((prev) => ({ ...prev, title: suggestion.title.slice(0, 120), category: suggestion.category || prev.category }));
                                setFormErrors((prev) => ({ ...prev, title: '' }));
                                setIssueQuery('');
                                setIssueSuggestions([]);
                              }}
                            >
                              {suggestion.title}
                            </button>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                  <WebsiteFormField
                    label="Detailed Description"
                    multiline
                    minRows={4}
                    required
                    value={formData.description}
                    error={!!formErrors.description}
                    helperText={formErrors.description || 'Include what happened, where, and since when.'}
                    placeholder="Describe the issue in detail..."
                    onChange={(e) => {
                      setFormData((prev) => ({ ...prev, description: e.target.value }));
                      if (formErrors.description) setFormErrors((prev) => ({ ...prev, description: '' }));
                    }}
                  />
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <WebsiteFormField
                      label="Priority"
                      select
                      required
                      value={formData.priority}
                      error={!!formErrors.priority}
                      helperText={formErrors.priority}
                      onChange={(e) => {
                        setFormData((prev) => ({ ...prev, priority: e.target.value }));
                        if (formErrors.priority) setFormErrors((prev) => ({ ...prev, priority: '' }));
                      }}
                    >
                      <option value="low">Low</option>
                      <option value="medium">Medium</option>
                      <option value="high">High</option>
                      <option value="critical">Critical</option>
                    </WebsiteFormField>
                    <WebsiteFormField
                      label="Category"
                      value={formData.category}
                      placeholder="e.g. IT, Facilities"
                      onChange={(e) => setFormData((prev) => ({ ...prev, category: e.target.value }))}
                    />
                  </div>
                  <AttachmentDropzone
                    files={attachmentFiles}
                    onFilesChange={setAttachmentFiles}
                    error={attachmentError}
                    onErrorChange={setAttachmentError}
                  />
                </div>
              </div>

              {/* Footer */}
              <div className="flex shrink-0 flex-col-reverse justify-end gap-2 border-t border-slate-100 bg-white p-4 sm:flex-row sm:px-5">
                <button type="button" onClick={() => setShowCreateForm(false)} disabled={isFormBusy}
                  className="w-full sm:w-auto px-4 py-2.5 bg-white text-slate-600 border border-slate-200 rounded-2xl font-pmedium hover:bg-slate-50 transition-all text-[10px] uppercase tracking-widest disabled:opacity-60">Cancel</button>
                <button data-readonly-write type="button" onClick={() => void handleSaveDraft()} disabled={isFormBusy}
                  className="flex w-full items-center justify-center gap-1.5 rounded-2xl border border-slate-200 bg-white px-4 py-2.5 text-[10px] font-pmedium uppercase tracking-widest text-slate-600 transition hover:bg-slate-50 disabled:opacity-60 sm:w-auto">
                  <Save size={13} /> {draftAction === 'saving' ? 'Saving...' : 'Save Draft'}
                </button>
                <button data-readonly-write type="submit" disabled={isFormBusy}
                  className="w-full sm:w-auto px-4 py-2.5 bg-[#2563EB] text-white rounded-2xl font-pmedium text-[10px] shadow-sm hover:bg-primary/95 active:scale-95 transition-all uppercase tracking-widest flex items-center justify-center gap-1.5 disabled:cursor-not-allowed disabled:opacity-70">
                  {isSubmitting ? 'Submitting...' : 'Submit Ticket'} {!isSubmitting && <Plus size={13} strokeWidth={3} />}
                </button>
              </div>
            </form>
          </DialogContent>
        </Dialog>

        {/* ── View ticket modal ── */}
        {selectedTicket && (
          <div className="fixed inset-0 bg-[#0F172A]/40 backdrop-blur-sm flex items-center justify-center z-50 p-3">
            <div className="bg-white rounded-[2rem] max-w-xl w-full shadow-2xl overflow-hidden flex flex-col animate-in zoom-in-95 duration-200 border border-white/70 max-h-[90dvh]" onClick={(e) => e.stopPropagation()}>
              {/* Header */}
              <div className="p-5 sm:p-6 border-b border-slate-100 bg-blue-50/30 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-11 h-11 rounded-full flex items-center justify-center shadow-sm shrink-0 bg-[#2563EB] text-white">
                    <Ticket size={18} />
                  </div>
                  <div className="min-w-0">
                    <h2 className="text-base lg:text-lg font-pmedium tracking-tight text-slate-800 truncate">{selectedTicket.title}</h2>
                    <div className="flex items-center gap-2 mt-1 flex-wrap">
                      {(selectedTicket.ticketCode || selectedTicket.id) && <span className="font-pmedium text-[10px] text-[#2563EB] bg-blue-50 px-2 py-0.5 rounded border border-blue-100">{selectedTicket.ticketCode || selectedTicket.id}</span>}
                      {getPriorityBadge(selectedTicket.priority)}
                      {getStatusBadge(selectedTicket.status)}
                    </div>
                  </div>
                </div>
                <button onClick={() => setSelectedTicket(null)} className="w-8 h-8 bg-white border border-slate-200 rounded-xl flex items-center justify-center text-slate-400 shadow-sm hover:text-slate-700 hover:bg-slate-50 transition-colors shrink-0"><X size={16} /></button>
              </div>

              {/* Body */}
              <div className="p-5 sm:p-6 space-y-5 overflow-y-auto flex-1 bg-white">
                <div>
                  <h3 className="text-[10px] font-pmedium text-slate-500 uppercase tracking-widest border-b border-slate-100 pb-2 mb-3 flex items-center gap-2">
                    <FileText size={14} /> Issue Details
                  </h3>
                  <div className="grid grid-cols-1 gap-4 bg-slate-50/60 p-4 rounded-2xl border border-slate-100">
                    <div>
                      <p className="text-[9px] text-slate-500 uppercase font-pmedium tracking-widest mb-1 flex items-center gap-1"><Calendar size={10} /> Raised On</p>
                      <p className="text-[12px] font-pmedium text-slate-900">{formatDateTime(selectedTicket.createdAt)}</p>
                    </div>
                    <div>
                      <p className="text-[9px] text-slate-500 uppercase font-pmedium tracking-widest mb-1">Issue Description</p>
                      <p className="text-[12px] font-pmedium text-slate-900 leading-relaxed whitespace-pre-wrap">{selectedTicket.description || 'No description provided.'}</p>
                    </div>
                    {Boolean(selectedTicket.attachments?.length) && (
                      <div>
                        <p className="mb-2 text-[9px] font-pmedium uppercase tracking-widest text-slate-500">Attachments</p>
                        <StoredAttachmentList attachments={selectedTicket.attachments ?? []} />
                      </div>
                    )}
                  </div>
                </div>

                <div>
                  <h3 className="text-[10px] font-pmedium text-slate-500 uppercase tracking-widest border-b border-slate-100 pb-2 mb-3 flex items-center gap-2">
                    <UserCheck size={14} /> Routing &amp; People
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-slate-50/60 p-4 rounded-2xl border border-slate-100">
                    <div className="min-w-0">
                      <p className="text-[9px] text-slate-500 uppercase font-pmedium tracking-widest mb-1">Requested By</p>
                      <p className="text-[12px] font-pmedium text-slate-900 break-words">{selectedTicket.requesterName || selectedTicket.submittedBy || 'Unknown'}</p>
                    </div>
                    <div className="min-w-0">
                      <p className="text-[9px] text-slate-500 uppercase font-pmedium tracking-widest mb-1">Assigned To</p>
                      <p className="text-[12px] font-pmedium text-slate-900 break-words">{selectedTicket.assignedToName || selectedTicket.assignedTo || 'Unassigned'}</p>
                    </div>
                    <div className="min-w-0">
                      <p className="text-[9px] text-slate-500 uppercase font-pmedium tracking-widest mb-1">Category</p>
                      <p className="text-[12px] font-pmedium text-slate-900">{selectedTicket.category || selectedTicket.issueType || 'General'}</p>
                    </div>
                    <div className="min-w-0">
                      <p className="text-[9px] text-slate-500 uppercase font-pmedium tracking-widest mb-1">Department</p>
                      <p className="text-[12px] font-pmedium text-slate-900">{selectedTicket.department || 'Administration'}</p>
                    </div>
                    <div className="min-w-0">
                      <p className="text-[9px] text-slate-500 uppercase font-pmedium tracking-widest mb-1">Created</p>
                      <p className="text-[12px] font-pmedium text-slate-900">{formatDateTime(selectedTicket.createdAt)}</p>
                    </div>
                    <div className="min-w-0">
                      <p className="text-[9px] text-slate-500 uppercase font-pmedium tracking-widest mb-1">Last Updated</p>
                      <p className="text-[12px] font-pmedium text-slate-900">{formatDateTime(selectedTicket.updatedAt)}</p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Footer */}
              <div className="p-5 sm:p-6 border-t border-slate-100 bg-white flex justify-end">
                <button onClick={() => setSelectedTicket(null)} className="px-4 py-2.5 bg-white text-slate-600 border border-slate-200 rounded-2xl font-pmedium hover:bg-slate-50 transition-all text-[10px] uppercase tracking-widest">Close</button>
              </div>
            </div>
          </div>
        )}
    </>
  );
}
