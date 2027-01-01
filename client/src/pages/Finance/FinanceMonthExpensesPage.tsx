import React, { useCallback, useEffect, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  Calendar,
  Eye,
  Receipt,
  X,
} from 'lucide-react';
import { getFinanceSnapshot } from '@/services/finance';
import { DEFAULT_FISCAL_YEAR } from '@/features/finance/utils/fiscalYear';
import PageFrame from '@/components/Pages/PageFrame';
import ModuleHeader from '@/components/page/ModuleHeader';
import MetricCardGrid from '@/components/page/MetricCardGrid';
import DataTable, { type DataColumn } from '@/components/page/DataTable';
import { formatFinancePaymentStatus } from '@/features/finance/utils/paymentStatus';
import { TablePageSkeleton } from '@/components/ui/Skeleton';
import useWorkspacePreferences from '@/hooks/useWorkspacePreferences';
import { formatWorkspaceCurrency } from '@/lib/workspaceLocalization';
import {
  enrichAnnualRequestWithDepartmentPlan,
  getDepartmentFinancePlan,
  mapAnnualRequestToBudget,
} from './ExpensesBudgetPage';
import FilterSelect from "@/components/page/FilterSelect";

type ReviewerVariant = 'owner' | 'financeManager';

const FOUNDER_LIST_PATH = '/extra-common-modules/finance-management';
const FM_LIST_PATH = '/department-accesses/finance-department/expenses-budget/estimated';
// Base path for nested review/month routes — must stay query-free, since FM_LIST_PATH's
// "?tab=estimated" would otherwise swallow any path segments appended after it.
const FM_REVIEW_BASE = '/department-accesses/finance-department/expenses-budget';

const EXPENSE_STATUS_FILTERS = [
  { key: 'all', label: 'All' },
  { key: 'planned', label: 'Planned' },
  { key: 'payment pending', label: 'Payment Pending' },
  { key: 'payment done - invoice pending', label: 'Payment Done' },
  { key: 'invoice shared', label: 'Invoice Shared' },
];

type MonthEntry = {
  key: string;
  label: string;
  title: string;
  projected: number;
  actualSpent: number;
  expenses: any[];
};

/**
 * Per-month expense breakdown for an annual budget request — reached from the
 * month row's "View" action on FinanceBudgetReviewPage.tsx, so this page stays
 * a proper flat table instead of nesting an expense table inside a month row.
 */
export function FinanceMonthExpensesPage() {
  const { requestId = '', monthKey = '' } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const routeState: {
    month?: MonthEntry;
    request?: any;
    reviewer?: ReviewerVariant;
    revealPaymentColumns?: boolean;
    extraRequests?: any[];
    fiscalYear?: string;
    requestId?: string;
  } = (location.state || {}) as any;

  const reviewer: ReviewerVariant = routeState.reviewer
    || (location.pathname.startsWith(FOUNDER_LIST_PATH) ? 'owner' : 'financeManager');
  const listPath = reviewer === 'owner' ? FOUNDER_LIST_PATH : FM_LIST_PATH;
  const reviewBasePath = reviewer === 'owner' ? FOUNDER_LIST_PATH : FM_REVIEW_BASE;
  const fiscalYear = routeState.fiscalYear || DEFAULT_FISCAL_YEAR;

  const [month, setMonth] = useState<MonthEntry | null>(routeState.month || null);
  const [request, setRequest] = useState<any>(routeState.request || null);
  const [extraRequests, setExtraRequests] = useState<any[]>(routeState.extraRequests || []);
  const [revealPaymentColumns, setRevealPaymentColumns] = useState<boolean>(!!routeState.revealPaymentColumns);
  const [isLoading, setIsLoading] = useState(!routeState.month);
  const [loadError, setLoadError] = useState('');
  const [viewingExpenseDetails, setViewingExpenseDetails] = useState<any>(null);
  const [expenseStatusFilter, setExpenseStatusFilter] = useState('all');
  const [expenseSearchQuery, setExpenseSearchQuery] = useState('');

  const workspacePreferences = useWorkspacePreferences();
  const formatCurrency = useCallback(
    (val: number) => formatWorkspaceCurrency(Number(val || 0), workspacePreferences.currency, { maximumFractionDigits: 0 }),
    [workspacePreferences.currency],
  );

  // Deep link / refresh fallback — router state only gives an instant first
  // paint, so re-derive the month from the snapshot when state is missing.
  useEffect(() => {
    if (routeState.month) return;
    let alive = true;
    const loadMonth = async () => {
      setIsLoading(true);
      setLoadError('');
      try {
        const payload = await getFinanceSnapshot(fiscalYear);
        if (!alive) return;
        const annualRequests = Array.isArray(payload?.annualRequests) ? payload.annualRequests : [];
        const matched = annualRequests
          .map((r: any) => ({ ...r, id: r?.id || r?._id || '' }))
          .find((r: any) => String(r.id) === String(requestId));
        if (!matched) {
          setMonth(null);
          setRequest(null);
          return;
        }
        const extras = Array.isArray(payload?.extraRequests) ? payload.extraRequests : [];
        setExtraRequests(extras);
        const deptName = String(matched.department || '');

        if (reviewer === 'financeManager') {
          const plan = getDepartmentFinancePlan(payload, deptName);
          const budget = mapAnnualRequestToBudget(enrichAnnualRequestWithDepartmentPlan(matched, plan));
          setRequest(budget);
          setRevealPaymentColumns(String(budget?.status || '') === 'Active');
          const found = (Array.isArray(budget.monthlyBreakdown) ? budget.monthlyBreakdown : [])
            .find((m: any) => String(m?.monthKey || m?.month || '') === String(monthKey));
          setMonth(found ? {
            key: found.monthKey || found.month,
            label: found.month || found.title || '',
            title: found.title || '',
            projected: Number(found.projectedBudget ?? found.amount ?? 0),
            actualSpent: Number(found.actualSpent ?? 0),
            expenses: [
              ...(Array.isArray(found.expenses) ? found.expenses : []),
              ...(Array.isArray(found.extraExpenses) ? found.extraExpenses.map((e: any) => ({ ...e, _isExtra: true })) : []),
            ],
          } : null);
        } else {
          setRequest(matched);
          setRevealPaymentColumns(String(matched?.status || '').toLowerCase() === 'approved');
          const departmentFinance = Array.isArray(payload?.departmentFinance) ? payload.departmentFinance : [];
          const plan = departmentFinance.find((p: any) => p?.department === deptName);
          const fallbackMonths = Array.isArray(matched.monthlyBreakdown)
            ? matched.monthlyBreakdown
            : Array.isArray(matched.monthlyPlan)
              ? matched.monthlyPlan
              : [];
          const sourceMonths = Array.isArray(plan?.monthlyPlan) && plan.monthlyPlan.length > 0 ? plan.monthlyPlan : fallbackMonths;
          const found = sourceMonths.find((m: any) => String(m?.monthKey || m?.month || '') === String(monthKey));
          setMonth(found ? {
            key: found.monthKey || found.month,
            label: found.month || found.title || '',
            title: found.title || '',
            projected: Number(found.projectedBudget ?? found.amount ?? 0),
            actualSpent: Number(found.actualSpent ?? 0),
            expenses: (Array.isArray(found.expenses) ? found.expenses : []).filter((e: any) => {
              const tag = String(e?.expenseTag || '').toLowerCase();
              if (tag !== 'add-on') return true;
              return extras.some((r: any) =>
                String(r?.status || '').toLowerCase() === 'approved' &&
                String(r?.department || '') === deptName &&
                String(r?.monthKey || r?.month || '').toLowerCase() === String(found?.monthKey || found?.month || '').toLowerCase(),
              );
            }),
          } : null);
        }
      } catch (error: any) {
        if (alive) setLoadError(error?.message || 'Failed to load this month’s expenses.');
      } finally {
        if (alive) setIsLoading(false);
      }
    };
    loadMonth();
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [requestId, monthKey, fiscalYear, reviewer]);

  const exitToBack = () => {
    const historyState: any = window.history?.state || {};
    if (typeof historyState.idx === 'number' && historyState.idx > 0) navigate(-1);
    else navigate(`${reviewBasePath}/review/annual/${encodeURIComponent(requestId)}`, { replace: true, state: { fiscalYear } });
  };

  if (isLoading) {
    return (
      <div className="min-h-full text-[#0F172A] font-sans text-[12px]">
        <TablePageSkeleton rows={8} columns={6} />
      </div>
    );
  }

  if (!month || !request) {
    return (
      <div className="min-h-full text-[#0F172A] font-sans text-[12px]">
        <PageFrame>
          <div className="flex flex-col items-center justify-center gap-3 py-20 text-center">
            <AlertCircle size={28} className="text-red-400" />
            <p className="text-sm font-pmedium text-slate-700">
              {loadError || 'This month’s expense breakdown could not be found.'}
            </p>
            <button onClick={exitToBack} className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 py-2 text-[10px] font-pmedium uppercase tracking-widest text-slate-600 shadow-sm hover:bg-slate-50 hover:text-slate-900 transition-all">
              <ArrowLeft size={13} /> Back to Budget Review
            </button>
          </div>
        </PageFrame>
      </div>
    );
  }

  const expenses = Array.isArray(month.expenses) ? month.expenses : [];
  const filteredExpenses = expenses.filter((exp: any) => {
    const matchesStatus = !revealPaymentColumns || expenseStatusFilter === 'all'
      || String(exp.paymentStatus || 'Planned').trim().toLowerCase() === expenseStatusFilter;
    const query = expenseSearchQuery.trim().toLowerCase();
    const matchesSearch = !query || `${exp.title || exp.expenseLabel || ''} ${exp.description || ''}`.toLowerCase().includes(query);
    return matchesStatus && matchesSearch;
  });

  // Decorate each row once so the shared DataTable columns can stay declarative.
  const decoratedExpenses = filteredExpenses.map((exp: any, index: number) => {
    const invoiceUrl = exp.invoiceUrl || exp.invoiceFile || '';
    const invoices = Array.isArray(exp.invoices) && exp.invoices.length > 0
      ? exp.invoices
      : (exp.invoiceNumber || invoiceUrl
        ? [{ invoiceNumber: exp.invoiceNumber, amount: exp.invoiceAmount, invoiceUrl }]
        : []);
    const approvedIncrease = extraRequests
      .filter((r: any) =>
        String(r?.status || '').toLowerCase() === 'approved' &&
        String(r?.type || '').toLowerCase() === 'increase' &&
        String(r?.appliedExpenseId || '') === String(exp?._id || exp?.id || ''))
      .reduce((sum: number, r: any) => sum + Number(r?.amount || 0), 0);
    const currentProjection = Number(exp.projectedAmount || 0);
    return {
      ...exp,
      __rowKey: String(exp.id ?? exp._id ?? index),
      __index: index,
      __invoices: invoices,
      __paymentStatus: String(exp.paymentStatus || ''),
      __approvedIncrease: approvedIncrease,
      __currentProjection: currentProjection,
      __originalProjection: Math.max(0, currentProjection - approvedIncrease),
      __actualAmount: Number(exp.actualAmount ?? exp.actualSpent ?? 0),
    };
  });

  const paymentStatusClass = (status: string) => {
    const s = String(status || '');
    if (s.includes('Done') || s.includes('Paid')) return 'bg-green-50 text-green-700 border border-green-200';
    if (s.includes('Invoice')) return 'bg-blue-50 text-blue-700 border border-blue-200';
    if (s.includes('Pending')) return 'bg-orange-50 text-orange-700 border border-orange-200';
    return 'bg-amber-50 text-amber-700 border border-amber-200';
  };

  const renderPaymentPill = (status: string) => (
    <span className={`inline-flex whitespace-normal rounded-lg px-2.5 py-1 text-[9px] font-pmedium uppercase tracking-widest ${paymentStatusClass(status)}`}>
      {formatFinancePaymentStatus(status)}
    </span>
  );

  const expenseColumns: DataColumn<any>[] = [
    {
      key: 'sr',
      header: 'Sr No',
      className: 'text-center',
      render: (row) => <p className="text-xs font-pmedium text-slate-400">{row.__index + 1}</p>,
    },
    {
      key: 'expense',
      header: 'Expense',
      render: (row) => {
        const over = row.__actualAmount - row.__currentProjection;
        const approvedExtra = extraRequests
          .filter((r: any) =>
            String(r?.status || '').toLowerCase() === 'approved' &&
            String(r?.department || '') === String(request?.department || '') &&
            String(r?.monthKey || r?.month || '').toLowerCase() === String(month.key || '').toLowerCase())
          .reduce((sum: number, r: any) => sum + Number(r?.amount || 0), 0);
        const showOver = over > 0.009 && approvedExtra + 0.009 >= over;
        return (
          <div className="flex flex-col">
            <div className="flex items-start gap-2">
              {(String(row.expenseTag || '').toLowerCase() === 'add-on' || row._isExtra) && (
                <span className="mt-0.5 shrink-0 rounded-md border border-amber-200 bg-amber-100 px-1.5 py-0.5 text-[8px] font-pmedium uppercase tracking-widest text-amber-700">Extra</span>
              )}
              <p className="min-w-0 break-words text-xs font-pmedium leading-snug text-slate-900">
                {row.title || row.expenseLabel || `Expense ${row.__index + 1}`}
              </p>
            </div>
            {showOver ? (
              <span className="mt-2 inline-flex max-w-full items-center gap-1.5 whitespace-normal rounded-full border border-blue-200 bg-blue-50 px-2.5 py-1 text-[9px] font-pmedium uppercase tracking-widest text-blue-700">
                {formatCurrency(over)} via extra budget
              </span>
            ) : null}
          </div>
        );
      },
    },
    {
      key: 'description',
      header: 'Description',
      render: (row) => <p className="break-words text-[11px] font-pmedium leading-relaxed text-slate-500">{row.description || '—'}</p>,
    },
    {
      key: 'projected',
      header: 'Projected',
      className: 'text-right',
      render: (row) =>
        row.__approvedIncrease > 0 ? (
          <div title={`Current projection: ${formatCurrency(row.__currentProjection)}`}>
            <p className="whitespace-nowrap text-xs font-pmedium text-slate-900">
              {formatCurrency(row.__originalProjection)} <span className="text-blue-600">+ {formatCurrency(row.__approvedIncrease)}</span>
            </p>
            <span className="mt-1 inline-flex rounded-full border border-blue-200 bg-blue-50 px-2 py-0.5 text-[8px] font-pmedium uppercase tracking-widest text-blue-700">Projection Increased</span>
          </div>
        ) : (
          <p className="whitespace-nowrap text-xs font-pmedium text-slate-900">{formatCurrency(row.__currentProjection)}</p>
        ),
    },
    {
      key: 'actual',
      header: 'Actual',
      className: 'text-right',
      render: (row) => (
        <p className={`whitespace-nowrap text-xs font-pmedium ${row.__actualAmount > row.__currentProjection ? 'text-rose-600' : row.__actualAmount > 0 ? 'text-emerald-600' : 'text-slate-400'}`}>
          {formatCurrency(row.__actualAmount)}
        </p>
      ),
    },
    {
      key: 'due',
      header: 'Due',
      render: (row) => <p className="text-xs font-pmedium text-slate-600">{row.dueDate || '—'}</p>,
    },
    ...(revealPaymentColumns && reviewer === 'financeManager'
      ? [
          {
            key: 'vendor',
            header: 'Vendor',
            render: (row: any) => row.vendorName ? (
              <div className="min-w-0">
                <p className="break-words text-xs font-pmedium text-slate-900">{row.vendorName}</p>
                {row.vendorContactPerson && <p className="mt-0.5 break-words text-[10px] font-pmedium text-slate-400">{row.vendorContactPerson}</p>}
              </div>
            ) : (
              <span className="text-[9px] font-pmedium uppercase tracking-widest text-slate-300">Not Assigned</span>
            ),
          },
          {
            key: 'payment',
            header: 'Payment',
            render: (row: any) => renderPaymentPill(row.__paymentStatus),
          },
          {
            key: 'invoice',
            header: 'Invoice',
            render: (row: any) => row.__invoices.length > 0 ? (
              <div className="space-y-2">
                <p className="text-[9px] font-pmedium uppercase tracking-widest text-slate-400">
                  {row.__invoices.length} invoice{row.__invoices.length === 1 ? '' : 's'}
                </p>
                {row.__invoices.map((invoice: any, invoiceIndex: number) => {
                  const fileUrl = invoice?.invoiceUrl || invoice?.url || invoice?.invoiceFile || '';
                  const label = invoice?.invoiceNumber || `Invoice ${invoiceIndex + 1}`;
                  const content = (
                    <>
                      <Receipt size={11} className="shrink-0" />
                      <span className="min-w-0 truncate font-pmedium">{label}</span>
                      {Number(invoice?.amount || 0) > 0 && <span className="ml-auto shrink-0">{formatCurrency(invoice.amount)}</span>}
                    </>
                  );
                  return fileUrl ? (
                    <a key={invoice?.invoiceKey || `${label}-${invoiceIndex}`} href={fileUrl} target="_blank" rel="noreferrer" className="flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-2 text-[10px] text-blue-700 transition-colors hover:bg-blue-100" title={`View ${label}`}>
                      {content}
                    </a>
                  ) : (
                    <div key={invoice?.invoiceKey || `${label}-${invoiceIndex}`} className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-[10px] text-slate-600">
                      {content}
                    </div>
                  );
                })}
              </div>
            ) : (
              <span className="text-[9px] font-pmedium uppercase tracking-widest text-slate-300">No Invoice</span>
            ),
          },
        ]
      : []),
    ...(revealPaymentColumns && reviewer === 'owner'
      ? [
          {
            key: 'payment',
            header: 'Payment',
            render: (row: any) => renderPaymentPill(row.__paymentStatus),
          },
        ]
      : []),
  ];

  const statusFilters = revealPaymentColumns ? (
    <FilterSelect
      aria-label="Filter by payment status"
      value={expenseStatusFilter}
      onChange={(e) => setExpenseStatusFilter(e.target.value)}
    >
      {EXPENSE_STATUS_FILTERS.map((pill) => (
        <option key={pill.key} value={pill.key}>
          {pill.label}
        </option>
      ))}
    </FilterSelect>
  ) : undefined;

  const rowActions = revealPaymentColumns && reviewer === 'owner'
    ? (row: any) => (
        <button
          type="button"
          onClick={() => setViewingExpenseDetails({ ...row, invoices: row.__invoices })}
          className="mx-auto flex items-center justify-center rounded-lg border border-slate-200 bg-white p-2 text-slate-600 shadow-sm transition-all hover:bg-slate-50 hover:text-slate-900"
          title="View Expense"
        >
          <Eye size={14} />
        </button>
      )
    : undefined;

  return (
    <div className="min-h-full text-[#0F172A] font-sans text-[12px]">
      <PageFrame>
        <div className="flex flex-col gap-4">
          <button
            type="button"
            onClick={exitToBack}
            title="Back"
            className="inline-flex w-fit items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-[10px] font-pmedium uppercase tracking-widest text-slate-500 shadow-sm transition-all hover:bg-slate-50 hover:text-slate-900"
          >
            <ArrowLeft size={13} /> Back
          </button>

          <ModuleHeader
            tourId="finance-month-page-header"
            icon={Receipt}
            title={`${month.label} Monthly Expenses`}
            subtitle={`${request.department} | Monthly expense detail${month.title ? ` — ${month.title}` : ''}`}
            actions={
              <span className="inline-flex items-center gap-1.5 rounded-full border border-blue-100 bg-blue-50/50 px-3 py-1.5 text-[10px] font-pmedium uppercase tracking-widest text-blue-700 shrink-0">
                <Calendar size={12} /> {fiscalYear}
              </span>
            }
          />

          <MetricCardGrid
            tourId="finance-month-page-stats"
            columns={3}
            cards={[
              { label: 'Projected', value: formatCurrency(month.projected), note: 'Planned for this month', icon: Calendar, tone: 'blue' as const },
              { label: 'Actual', value: formatCurrency(month.actualSpent), note: 'Spent so far', icon: Calendar, tone: 'emerald' as const },
              { label: 'Expenses', value: String(expenses.length), note: 'Line items this month', icon: Receipt, tone: 'slate' as const },
            ]}
          />

          <DataTable
            tableTourId="finance-month-page-records"
            searchTourId="finance-month-page-search"
            rowActionsTourId="finance-month-page-row-actions"
            rows={decoratedExpenses}
            rowKey={(row) => row.__rowKey}
            pageSize={15}
            emptyText={expenses.length === 0 ? 'No expenses listed for this month.' : 'No expenses match this filter.'}
            searchValue={expenseSearchQuery}
            onSearchChange={setExpenseSearchQuery}
            searchPlaceholder="Search expense..."
            toolbarTourId="finance-month-page-filters"
            filters={statusFilters}
            columns={expenseColumns}
            actions={rowActions}
          />
        </div>
      </PageFrame>

      {viewingExpenseDetails && (
        <div className="fixed inset-0 z-[115] flex items-center justify-center bg-[#0F172A]/80 p-4 backdrop-blur-md" role="dialog" aria-modal="true">
          <div className="flex max-h-[90dvh] w-full max-w-2xl flex-col overflow-hidden rounded-[1.75rem] bg-white shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 bg-slate-50 px-6 py-5">
              <div className="min-w-0">
                <p className="text-[9px] font-pmedium uppercase tracking-widest text-blue-600">Expense Details</p>
                <h3 className="mt-1 text-lg font-pmedium text-slate-900 truncate">{viewingExpenseDetails.title || viewingExpenseDetails.expenseLabel || 'Expense'}</h3>
              </div>
              <button type="button" onClick={() => setViewingExpenseDetails(null)} className="shrink-0 rounded-full bg-white p-2 text-slate-500 shadow-sm transition-transform hover:scale-110" aria-label="Close expense details">
                <X size={18} />
              </button>
            </div>
            <div className="flex-1 space-y-5 overflow-y-auto p-6">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                  <p className="text-[9px] font-pmedium uppercase tracking-widest text-slate-400">Vendor</p>
                  <p className="mt-1 text-sm font-pmedium text-slate-900">{viewingExpenseDetails.vendorName || 'Not assigned'}</p>
                  {viewingExpenseDetails.vendorContactPerson && <p className="mt-1 text-xs font-pmedium text-slate-500">{viewingExpenseDetails.vendorContactPerson}</p>}
                </div>
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                  <p className="text-[9px] font-pmedium uppercase tracking-widest text-slate-400">Payment Status</p>
                  <p className="mt-1 text-sm font-pmedium text-slate-900">{formatFinancePaymentStatus(viewingExpenseDetails.paymentStatus)}</p>
                </div>
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                  <p className="text-[9px] font-pmedium uppercase tracking-widest text-slate-400">Projected</p>
                  <p className="mt-1 text-sm font-pmedium text-slate-900">{formatCurrency(Number(viewingExpenseDetails.projectedAmount || 0))}</p>
                </div>
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                  <p className="text-[9px] font-pmedium uppercase tracking-widest text-slate-400">Actual</p>
                  <p className="mt-1 text-sm font-pmedium text-emerald-600">{formatCurrency(Number(viewingExpenseDetails.actualAmount ?? viewingExpenseDetails.actualSpent ?? 0))}</p>
                </div>
              </div>
              <div>
                <p className="text-[9px] font-pmedium uppercase tracking-widest text-slate-400">Description</p>
                <p className="mt-1 text-xs font-pmedium leading-relaxed text-slate-600">{viewingExpenseDetails.description || 'No description provided.'}</p>
              </div>
              <div>
                <p className="mb-2 text-[9px] font-pmedium uppercase tracking-widest text-slate-400">Invoices</p>
                {Array.isArray(viewingExpenseDetails.invoices) && viewingExpenseDetails.invoices.length > 0 ? (
                  <div className="space-y-2">
                    {viewingExpenseDetails.invoices.map((invoice: any, invoiceIndex: number) => {
                      const fileUrl = invoice?.invoiceUrl || invoice?.url || invoice?.invoiceFile || '';
                      const label = invoice?.invoiceNumber || `Invoice ${invoiceIndex + 1}`;
                      return fileUrl ? (
                        <a key={invoice?.invoiceKey || `${label}-${invoiceIndex}`} href={fileUrl} target="_blank" rel="noreferrer" className="flex items-center gap-2 rounded-xl border border-blue-200 bg-blue-50 px-3 py-2.5 text-xs font-pmedium text-blue-700 hover:bg-blue-100">
                          <Receipt size={13} /> {label}
                          {Number(invoice?.amount || 0) > 0 && <span className="ml-auto">{formatCurrency(invoice.amount)}</span>}
                        </a>
                      ) : (
                        <div key={invoice?.invoiceKey || `${label}-${invoiceIndex}`} className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs font-pmedium text-slate-600">
                          <Receipt size={13} /> {label}
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <p className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs font-pmedium text-slate-400">No invoice attached.</p>
                )}
              </div>
            </div>
            <div className="flex justify-end border-t border-slate-100 bg-slate-50 px-6 py-4">
              <button type="button" onClick={() => setViewingExpenseDetails(null)} className="rounded-xl bg-slate-100 px-6 py-2.5 text-xs font-pmedium text-slate-700 hover:bg-slate-200">CLOSE</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
