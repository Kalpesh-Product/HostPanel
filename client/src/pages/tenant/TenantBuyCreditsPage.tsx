import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  CheckCircle2,
  CreditCard,
  ExternalLink,
  History,
  Paperclip,
  Plus,
  Wallet,
  X,
  XCircle,
} from 'lucide-react';
import { toast } from 'sonner';
import { CardsGridSkeleton } from '@/components/ui/Skeleton';
import PageShell from '@/components/page/PageShell';
import ModuleHeader from '@/components/page/ModuleHeader';
import MetricCardGrid, { type MetricCard } from '@/components/page/MetricCardGrid';
import FilterSelect from '@/components/page/FilterSelect';
import DataTable from '@/components/page/DataTable';
import WebsiteFormField from '@/components/WebsiteFormField';
import { getStoredTenantCompanyId, getStoredTenantCompanyName, getStoredUser } from '@/lib/auth-session';
import { getStoredTenantRole, isTenantAdminRole, isTenantManagerRole } from '@/lib/tenant-session';
import useWorkspacePreferences from '@/hooks/useWorkspacePreferences';
import useAuth from '@/hooks/useAuth';
import { formatWorkspaceCurrency, getWorkspaceCurrencySymbol } from '@/lib/workspaceLocalization';
import { statusPillClass } from '../../lib/status-pill';

// ─── Backend service imports ───
import {
  getMyTenantCompanyCreditRequests,
  createMyTenantCompanyCreditRequest,
  submitMyTenantCompanyCreditRequestPayment,
} from '@/services/tenant-companies';

const MIN_CREDIT_REQUEST = 50;
// Fallback only — the live rate comes from the tenant company record
// (creditConfiguration.ratePerCredit, set by Sales per contract).
const DEFAULT_CREDIT_RATE = 10;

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
  return new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' }).format(d);
}

function getStatusLabel(status: string): string {
  const n = normalizeId(status);
  const map: Record<string, string> = {
    low_credits_alert: 'Low Credits',
    pending_sales_approval: 'Pending Approval',
    approved_awaiting_payment: 'Awaiting Payment',
    payment_submitted: 'Payment Submitted',
    payment_confirmed: 'Payment Confirmed',
    invoice_generated: 'Invoice Generated',
    credits_added: 'Credits Added',
    completed: 'Completed',
    rejected: 'Rejected',
    payment_failed: 'Payment Failed',
    payment_rejected: 'Payment Rejected',
  };
  return map[n] || normalizeText(status) || 'Pending';
}

interface CreditRequest {
  id: string;
  requestedCredits: number;
  approvedCredits: number;
  ratePerCredit: number;
  totalAmount: number;
  requestedReason: string;
  status: string;
  createdAt: string;
  updatedAt: string;
  requestedAt?: string;
  paymentProofFileUrl?: string;
  invoiceFileUrl?: string;
  paymentTransactionId?: string;
}

export default function TenantBuyCreditsPage() {
  const workspacePreferences = useWorkspacePreferences();
  const { auth } = useAuth();
  const currentUser = getStoredUser() || {};
  // auth.user.tenantRole reflects the server's current role; the stored
  // value only ever gets set once, at login, so it goes stale after any
  // later role change (e.g. Change Admin) until the user logs out and back in.
  const userRole = String(auth?.user?.tenantRole || getStoredTenantRole() || 'tenant-employee');
  const canManageTenant = isTenantAdminRole(userRole) || isTenantManagerRole(userRole);
  const tenantCompanyName = currentUser?.tenantCompanyName || currentUser?.workspaceMembership?.tenantCompanyName || getStoredTenantCompanyName() || 'Tenant Workspace';
  const tenantCompanyId = normalizeId(currentUser?.tenantCompanyId || currentUser?.workspaceMembership?.tenantCompanyId || getStoredTenantCompanyId() || '');

  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [creditRequests, setCreditRequests] = useState<CreditRequest[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [companyCreditsAllocated, setCompanyCreditsAllocated] = useState(0);
  const [companyCreditsRemaining, setCompanyCreditsRemaining] = useState(0);
  const [creditRate, setCreditRate] = useState(DEFAULT_CREDIT_RATE);
  const [showNewRequestForm, setShowNewRequestForm] = useState(false);
  const [newCredits, setNewCredits] = useState('');
  const [newReason, setNewReason] = useState('');
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [payingRequestId, setPayingRequestId] = useState<string | null>(null);
  const [paymentProofFile, setPaymentProofFile] = useState<File | null>(null);
  const [paymentError, setPaymentError] = useState('');
  const [transactionId, setTransactionId] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const currencySymbol = getWorkspaceCurrencySymbol(workspacePreferences.currency);
  const formatCurrency = (value = 0) =>
    formatWorkspaceCurrency(Number(value || 0), workspacePreferences.currency, { maximumFractionDigits: 0 });

  useEffect(() => {
    let active = true;

    const loadRequests = async () => {
      setIsLoading(true);
      setErrorMessage('');
      try {
        const response = await getMyTenantCompanyCreditRequests();
        const payload = response?.data || {};
        const requests = Array.isArray(payload.creditRequests) ? payload.creditRequests : [];
        const tenant = payload.tenant || {};
        if (active) {
          setCreditRequests(requests);
          setCompanyCreditsAllocated(Number(tenant.creditsAllocated || 0));
          setCreditRate(Number(tenant.ratePerCredit ?? DEFAULT_CREDIT_RATE) > 0 ? Number(tenant.ratePerCredit) : DEFAULT_CREDIT_RATE);
          if (typeof tenant.creditsRemaining === 'number') {
            setCompanyCreditsRemaining(Number(tenant.creditsRemaining || 0));
          } else {
            setCompanyCreditsRemaining(Math.max(0, Number(tenant.creditsAllocated || 0) - Number(tenant.creditsUsed || 0)));
          }
        }
      } catch (error: any) {
        if (active) setErrorMessage(error?.message || 'Unable to load credit requests.');
      } finally {
        if (active) setIsLoading(false);
      }
    };

    loadRequests();
    return () => { active = false; };
  }, [tenantCompanyId]);

  const refreshRequests = async () => {
    const response = await getMyTenantCompanyCreditRequests();
    const payload = response?.data || {};
    const requests = Array.isArray(payload.creditRequests) ? payload.creditRequests : [];
    const tenant = payload.tenant || {};
    setCreditRequests(requests);
    setCompanyCreditsAllocated(Number(tenant.creditsAllocated || 0));
    setCreditRate(Number(tenant.ratePerCredit ?? DEFAULT_CREDIT_RATE) > 0 ? Number(tenant.ratePerCredit) : DEFAULT_CREDIT_RATE);
    if (typeof tenant.creditsRemaining === 'number') {
      setCompanyCreditsRemaining(Number(tenant.creditsRemaining || 0));
    } else {
      setCompanyCreditsRemaining(Math.max(0, Number(tenant.creditsAllocated || 0) - Number(tenant.creditsUsed || 0)));
    }
  };

  const openCreateModal = () => {
    setNewCredits('');
    setNewReason('');
    setFormErrors({});
    setShowNewRequestForm(true);
  };

  const validateCreateForm = (): boolean => {
    const errors: Record<string, string> = {};
    const credits = Number(newCredits);
    if (!newCredits.trim()) errors.newCredits = 'Credit amount is required.';
    else if (Number.isNaN(credits) || !Number.isFinite(credits)) errors.newCredits = 'Enter a valid number.';
    else if (!Number.isInteger(credits)) errors.newCredits = 'Whole credits only — no decimals.';
    else if (credits < MIN_CREDIT_REQUEST) errors.newCredits = `Minimum credit request is ${MIN_CREDIT_REQUEST} CR.`;
    else if (credits > 100000) errors.newCredits = 'That looks too large. Contact sales directly for bulk purchases.';
    if (newReason.trim().length > 300) errors.newReason = 'Keep the reason under 300 characters.';
    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleCreateRequest = async (event: FormEvent) => {
    event.preventDefault();
    if (!canManageTenant) return;
    if (!validateCreateForm()) return;
    const credits = Number(newCredits || 0);

    setIsSubmitting(true);
    setErrorMessage('');
    try {
      await createMyTenantCompanyCreditRequest({
        requestedCredits: credits,
        requestedReason: newReason.trim(),
      });
      toast.success(`Credit request for ${credits} credits submitted successfully.`);
      setShowNewRequestForm(false);
      setNewCredits('');
      setNewReason('');
      setFormErrors({});
      // Reload requests + credit balance
      await refreshRequests();
    } catch (error: any) {
      setErrorMessage(error?.message || 'Unable to create credit request.');
      toast.error(error?.message || 'Unable to create credit request.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const startPaying = (request: CreditRequest) => {
    setPayingRequestId(request.id);
    setPaymentProofFile(null);
    setPaymentError('');
    setTransactionId('');
  };

  const cancelPaying = () => {
    setPayingRequestId(null);
    setPaymentProofFile(null);
    setPaymentError('');
    setTransactionId('');
  };

  const validateAndSelectFile = (file: File | null | undefined) => {
    if (!file) return;
    const isAllowedType = file.type.startsWith('image/') || file.type === 'application/pdf';
    if (!isAllowedType) {
      setPaymentError('Attach an image (PNG/JPG) or PDF of the payment proof.');
      setPaymentProofFile(null);
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setPaymentError('File is too large — maximum size is 5MB.');
      setPaymentProofFile(null);
      return;
    }
    setPaymentError('');
    setPaymentProofFile(file);
  };

  const handlePayRequest = async (request: CreditRequest) => {
    if (!request.id) return;
    if (!paymentProofFile) {
      setPaymentError('Please attach a payment proof screenshot before submitting.');
      return;
    }
    setIsSubmitting(true);
    setPaymentError('');
    setErrorMessage('');
    try {
      await submitMyTenantCompanyCreditRequestPayment(request.id, {
        paymentProof: paymentProofFile,
        transactionId: transactionId.trim(),
      });
      toast.success('Payment proof submitted. Awaiting finance verification.');
      cancelPaying();
      // Reload requests to reflect the updated status
      await refreshRequests();
    } catch (error: any) {
      setPaymentError(error?.message || 'Unable to submit payment proof.');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isLoading) return <CardsGridSkeleton count={4} />;

  const creditUsagePercent = companyCreditsAllocated > 0 ? Math.min(100, Math.round(((companyCreditsAllocated - companyCreditsRemaining) / companyCreditsAllocated) * 100)) : 0;
  const isCreditLow = companyCreditsRemaining <= MIN_CREDIT_REQUEST / 5;
  const creditStatuses = [...new Set(creditRequests.map((request) => getStatusLabel(request.status)))].sort();
  const searchTerm = normalizeId(searchQuery);
  const displayedRequests = creditRequests.filter((request) => {
    const status = getStatusLabel(request.status);
    return (!statusFilter || status === statusFilter) &&
      [request.requestedCredits, request.requestedReason, status, request.id].some((value) => normalizeId(value).includes(searchTerm));
  });

  const payingRequest = payingRequestId ? creditRequests.find((request) => request.id === payingRequestId) || null : null;

  const metricCards: MetricCard[] = [
    {
      label: 'Remaining Credits',
      value: companyCreditsRemaining.toFixed(0),
      note: 'Available for your company',
      badge: isCreditLow ? 'Low balance' : 'Healthy',
      progress: companyCreditsAllocated > 0 ? Math.max(0, 100 - creditUsagePercent) : 0,
      icon: Wallet,
      tone: isCreditLow ? 'rose' : 'emerald',
    },
    {
      label: 'Total Allocated',
      value: companyCreditsAllocated.toFixed(0),
      note: 'Monthly credit allocation',
      badge: `${creditUsagePercent}% used`,
      progress: 100,
      icon: CreditCard,
      tone: 'blue',
    },
    {
      label: 'Total Requests',
      value: creditRequests.length,
      note: 'Credit requests raised so far',
      badge: `${creditRequests.filter((request) => normalizeId(request.status) === 'pending_sales_approval').length} pending`,
      progress: 100,
      icon: History,
      tone: 'violet',
    },
  ];

  return (
    <>
      <PageShell>
        <ModuleHeader
          tourId="tenant-credits-header"
          icon={CreditCard}
          title="Buy Credits"
          subtitle={`Request additional meeting-room credits for ${tenantCompanyName}.`}
        />

        {!canManageTenant && (
          <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-[12px] font-pmedium text-amber-800">
            Only tenant managers and admins can request credits. Contact your company manager for assistance.
          </div>
        )}

        {errorMessage && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-[12px] font-pmedium text-red-600">
            {errorMessage}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-1.5" data-tour="tenant-credits-pricing">
          <span className="rounded-lg border border-blue-100 bg-blue-50/50 px-3 py-1.5 text-[10px] font-pmedium uppercase tracking-widest text-[#2563EB]">
            Pricing: 1 CR = {currencySymbol}{creditRate}
          </span>
          <span className="rounded-lg border border-amber-100 bg-amber-50/50 px-3 py-1.5 text-[10px] font-pmedium uppercase tracking-widest text-amber-600">
            Minimum: {MIN_CREDIT_REQUEST} CR
          </span>
          {companyCreditsAllocated > 0 && (
            <span className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-[10px] font-pmedium uppercase tracking-widest text-slate-500">
              {creditUsagePercent}% used
            </span>
          )}
        </div>

        <MetricCardGrid tourId="tenant-credits-summary" columns={3} cards={metricCards} />

        <DataTable
          tableTourId="tenant-credits-table"
          rowActionsTourId="tenant-credits-row-actions"
          rows={displayedRequests}
          searchValue={searchQuery}
          onSearchChange={setSearchQuery}
          searchPlaceholder="Search credit requests..."
          searchTourId="tenant-credits-search"
          filters={
            <FilterSelect
              data-tour="tenant-credits-status-filter"
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value)}
              aria-label="Filter credit requests by status"
            >
              <option value="">All Statuses</option>
              {creditStatuses.map((status) => <option key={status} value={status}>{status}</option>)}
            </FilterSelect>
          }
          rowKey={(request) => request.id}
          loading={false}
          emptyText={searchTerm || statusFilter ? 'No credit requests match your search and filters.' : canManageTenant ? 'No credit requests yet. Create a new request to purchase additional credits.' : 'No credit requests yet. Contact your tenant manager to request more credits.'}
          emptyIcon={CreditCard}
          toolbarActions={
            canManageTenant ? (
              <button
                type="button"
                onClick={openCreateModal}
                data-tour="tenant-credits-new-request"
                className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-[#2563EB] px-4 text-[10px] font-pmedium uppercase tracking-widest text-white shadow-sm transition hover:bg-primary/95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2"
              >
                <Plus size={13} strokeWidth={3} /> New Credit Request
              </button>
            ) : undefined
          }
          columns={[
            {
              key: 'requestedCredits',
              header: 'Credits Requested',
              className: 'text-right tabular-nums',
              render: (request) => request.requestedCredits ?? '—',
            },
            {
              key: 'approvedCredits',
              header: 'Credits Approved',
              className: 'text-right tabular-nums',
              render: (request) => request.approvedCredits > 0 ? request.approvedCredits : '—',
            },
            {
              key: 'ratePerCredit',
              header: 'Rate per Credit',
              className: 'text-right tabular-nums',
              render: (request) => request.ratePerCredit > 0 ? formatWorkspaceCurrency(request.ratePerCredit, workspacePreferences.currency) : '—',
            },
            {
              key: 'amount',
              header: 'Total Amount',
              className: 'text-right tabular-nums',
              render: (request) => <span className="text-slate-900">{typeof request.totalAmount === 'number' ? formatWorkspaceCurrency(request.totalAmount, workspacePreferences.currency) : '—'}</span>,
            },
            {
              key: 'reason',
              header: 'Reason',
              render: (request) => <p className="min-w-36 max-w-60 whitespace-normal [overflow-wrap:anywhere]">{request.requestedReason || '—'}</p>,
            },
            {
              key: 'status',
              header: 'Status',
              render: (request) => {
                const reqStatus = normalizeId(request.status);
                const needsPayment = reqStatus === 'approved_awaiting_payment';
                const isPaid = ['completed', 'credits_added', 'payment_confirmed', 'invoice_generated', 'payment_submitted'].includes(reqStatus);
                const isRejected = reqStatus === 'rejected' || reqStatus === 'payment_failed' || reqStatus === 'payment_rejected';
                return (
                  <span className={`${statusPillClass(isRejected ? 'rejected' : isPaid ? 'completed' : needsPayment ? 'awaiting payment' : 'pending approval')}`}>
                    {getStatusLabel(request.status)}
                  </span>
                );
              },
            },
            {
              key: 'createdAt',
              header: 'Requested On',
              render: (request) => formatDate(request.createdAt || request.requestedAt || ''),
            },
          ]}
          actions={(request) => {
            const reqStatus = normalizeId(request.status);
            const needsPayment = reqStatus === 'approved_awaiting_payment';
            const showInvoice = (reqStatus === 'completed' || reqStatus === 'credits_added' || reqStatus === 'invoice_generated') && request.invoiceFileUrl;
            if (!needsPayment && !showInvoice) return <span className="font-pmedium text-slate-500">—</span>;
            return (
              <div className="flex justify-center gap-1.5">
                {needsPayment && (
                  <button
                    disabled={isSubmitting}
                    onClick={() => startPaying(request)}
                    className="bg-[#2563EB] text-white px-3.5 py-2 rounded-xl font-pmedium text-[10px] uppercase tracking-widest shadow-sm hover:bg-primary/95 active:scale-95 transition-all whitespace-nowrap disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    Upload Proof
                  </button>
                )}
                {showInvoice && (
                  <button
                    disabled={isSubmitting}
                    onClick={() => window.open(request.invoiceFileUrl, '_blank')}
                    title="View invoice"
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 text-slate-600 transition-colors hover:bg-blue-100 hover:text-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    <ExternalLink size={14} />
                  </button>
                )}
              </div>
            );
          }}
        />
      </PageShell>

      {/* ── Payment proof modal ── */}
      {payingRequest && (
        <div className="fixed inset-0 bg-[#0F172A]/40 backdrop-blur-sm flex items-end sm:items-center justify-center z-50 p-0 sm:p-3" onClick={() => { if (!isSubmitting) cancelPaying(); }}>
          <div className="bg-white rounded-t-[2rem] sm:rounded-[2rem] max-w-lg w-full shadow-2xl overflow-hidden flex flex-col border border-white/70 max-h-[92dvh]" onClick={(e) => e.stopPropagation()}>
            <div className="p-5 border-b border-slate-100 bg-blue-50/30 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-full flex items-center justify-center shadow-sm shrink-0 bg-[#2563EB] text-white">
                  <Paperclip size={16} />
                </div>
                <div className="min-w-0">
                  <h2 className="text-base font-pmedium text-slate-800 truncate">Submit Payment Proof</h2>
                  <p className="text-[10px] font-pmedium text-slate-500 mt-0.5 truncate">
                    {formatCurrency(payingRequest.totalAmount)} due for {Number(payingRequest.requestedCredits || 0)} CR
                  </p>
                </div>
              </div>
              <button type="button" onClick={cancelPaying} disabled={isSubmitting} className="w-8 h-8 bg-white border border-slate-200 rounded-xl flex items-center justify-center text-slate-400 hover:text-slate-700 shrink-0">
                <X size={16} />
              </button>
            </div>
            <div className="p-5 space-y-4 overflow-y-auto">
              <input ref={fileInputRef} type="file" accept="image/*,application/pdf" className="hidden"
                onChange={(e) => { validateAndSelectFile(e.target.files?.[0]); e.target.value = ''; }} />
              <button type="button" onClick={() => fileInputRef.current?.click()} disabled={isSubmitting}
                className="w-full cursor-pointer border-2 border-dashed border-slate-200 rounded-2xl p-4 flex flex-col items-center justify-center bg-white hover:border-[#2563EB] hover:bg-slate-50 transition-colors">
                <div className="w-10 h-10 bg-blue-50 rounded-full shadow-sm flex items-center justify-center mb-2">
                  <Paperclip className="text-[#2563EB]" size={16} />
                </div>
                <p className="text-[12px] font-pmedium text-[#0F172A]">{paymentProofFile ? paymentProofFile.name : 'Upload payment screenshot or PDF'}</p>
                <p className="text-[10px] font-pmedium text-slate-400 mt-0.5">PNG, JPG or PDF up to 5MB</p>
              </button>

              <WebsiteFormField
                label="Transaction ID (Optional)"
                maxLength={80}
                placeholder="e.g. UPI reference / bank txn id"
                value={transactionId}
                onChange={(e) => setTransactionId(e.target.value)}
              />

              {paymentError && (
                <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-[11px] font-pmedium text-red-600 flex items-start gap-1.5">
                  <XCircle size={13} className="mt-0.5 shrink-0" /> {paymentError}
                </div>
              )}
            </div>
            <div className="p-5 border-t border-slate-100 bg-white flex flex-col-reverse sm:flex-row justify-end gap-2">
              <button type="button" disabled={isSubmitting} onClick={cancelPaying}
                className="px-4 py-2.5 bg-white text-slate-600 border border-slate-200 rounded-2xl font-pmedium hover:bg-slate-50 transition-all text-[10px] uppercase tracking-widest disabled:opacity-60">
                Cancel
              </button>
              <button type="button" disabled={isSubmitting || !paymentProofFile} onClick={() => void handlePayRequest(payingRequest)}
                className="px-4 py-2.5 bg-[#2563EB] text-white rounded-2xl font-pmedium text-[10px] uppercase tracking-widest shadow-sm hover:bg-primary/95 active:scale-95 transition-all disabled:cursor-not-allowed disabled:opacity-70 flex items-center justify-center gap-1.5">
                {isSubmitting ? 'Submitting...' : 'Submit Proof'} {!isSubmitting && <CheckCircle2 size={13} />}
              </button>
            </div>
          </div>
        </div>
      )}

        {/* ── New credit request modal ── */}
        {showNewRequestForm && (
          <div className="fixed inset-0 bg-[#0F172A]/40 backdrop-blur-sm flex items-end sm:items-center justify-center z-50 p-0 sm:p-3 animate-in fade-in duration-200">
            <form onSubmit={handleCreateRequest} noValidate className="bg-white rounded-t-[2rem] sm:rounded-[2rem] max-w-lg w-full shadow-2xl overflow-hidden flex flex-col animate-in zoom-in-95 duration-200 border border-white/70 max-h-[92dvh]" onClick={(e) => e.stopPropagation()}>
              {/* Header */}
              <div className="p-5 sm:p-6 border-b border-slate-100 bg-blue-50/30 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-11 h-11 rounded-full flex items-center justify-center shadow-sm shrink-0 bg-[#2563EB] text-white">
                    <CreditCard size={18} />
                  </div>
                  <div className="min-w-0">
                    <h2 className="text-base lg:text-lg font-pmedium tracking-tight text-slate-800 truncate">Request Additional Credits</h2>
                    <p className="text-[10px] font-pmedium uppercase tracking-widest text-slate-400 mt-0.5">For {tenantCompanyName}</p>
                  </div>
                </div>
                <button type="button" onClick={() => setShowNewRequestForm(false)} disabled={isSubmitting} className="w-8 h-8 bg-white border border-slate-200 rounded-xl flex items-center justify-center text-slate-400 shadow-sm hover:text-slate-700 hover:bg-slate-50 transition-colors shrink-0"><X size={16} /></button>
              </div>

              {/* Body */}
              <div className="p-5 sm:p-6 space-y-5 overflow-y-auto flex-1 bg-white">
                <div className="rounded-2xl border border-blue-100 bg-blue-50/50 p-4 text-[12px] font-pmedium text-blue-800 flex items-start gap-2">
                  <CheckCircle2 size={14} className="mt-0.5 shrink-0" />
                  Credits will be added to {tenantCompanyName}&apos;s balance once the payment is confirmed.
                </div>

                <div className="grid grid-cols-1 gap-4 bg-slate-50/60 p-4 rounded-2xl border border-slate-100">
                  <WebsiteFormField
                    label={`Credit Amount (Minimum ${MIN_CREDIT_REQUEST})`}
                    type="number"
                    min={MIN_CREDIT_REQUEST}
                    step={1}
                    required
                    error={!!formErrors.newCredits}
                    helperText={formErrors.newCredits}
                    placeholder={`Enter number of credits (min ${MIN_CREDIT_REQUEST})`}
                    value={newCredits}
                    onChange={(e) => {
                      setNewCredits(e.target.value);
                      if (formErrors.newCredits) setFormErrors((prev) => ({ ...prev, newCredits: '' }));
                    }}
                  />
                  <WebsiteFormField
                    label="Reason (Optional)"
                    multiline
                    minRows={3}
                    maxLength={300}
                    helperText={formErrors.newReason || `${newReason.trim().length}/300 characters`}
                    placeholder="Why does your team need extra credits?"
                    value={newReason}
                    onChange={(e) => {
                      setNewReason(e.target.value);
                      if (formErrors.newReason) setFormErrors((prev) => ({ ...prev, newReason: '' }));
                    }}
                  />
                </div>

                <div className="rounded-2xl border border-slate-100 bg-slate-50/70 p-4 text-[12px]">
                  <div className="flex items-center justify-between font-pmedium text-slate-700">
                    <span>Estimated Price</span>
                    <span className="font-pmedium text-slate-900">{formatCurrency(Number(newCredits || 0) * creditRate)}</span>
                  </div>
                  <div className="mt-1 text-[11px] font-pregular text-slate-500">
                    {newCredits ? `${newCredits} CR × ${currencySymbol}${creditRate} = ${formatCurrency(Number(newCredits) * creditRate)}` : `Enter credits to see price (${currencySymbol}${creditRate} per CR)`}
                  </div>
                </div>
              </div>

              {/* Footer */}
              <div className="p-5 sm:p-6 border-t border-slate-100 bg-white flex flex-col-reverse sm:flex-row justify-end gap-2">
                <button type="button" onClick={() => setShowNewRequestForm(false)} disabled={isSubmitting}
                  className="w-full sm:w-auto px-4 py-2.5 bg-white text-slate-600 border border-slate-200 rounded-2xl font-pmedium hover:bg-slate-50 transition-all text-[10px] uppercase tracking-widest disabled:opacity-60">Cancel</button>
                <button data-readonly-write type="submit" disabled={isSubmitting}
                  className="w-full sm:w-auto px-4 py-2.5 bg-[#2563EB] text-white rounded-2xl font-pmedium text-[10px] uppercase tracking-widest shadow-sm hover:bg-primary/95 active:scale-95 transition-all disabled:cursor-not-allowed disabled:opacity-70 flex items-center justify-center gap-1.5">
                  {isSubmitting ? 'Submitting...' : 'Submit Request'} {!isSubmitting && <Plus size={13} strokeWidth={3} />}
                </button>
              </div>
            </form>
          </div>
        )}
    </>
  );
}
