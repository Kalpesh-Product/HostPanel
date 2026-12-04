import React, { useState, useEffect, useMemo, useCallback } from 'react';
import * as XLSX from 'xlsx';
import useWorkspacePreferences from '@/hooks/useWorkspacePreferences';
import useReadOnlySession from '@/hooks/useReadOnlySession';
import { formatWorkspaceCurrency } from '@/lib/workspaceLocalization';
import {
  Wallet,
  TrendingDown,
  TrendingUp,
  AlertCircle,
  Search,
  FileText,
  CheckCircle2,
  XCircle,
  X,
  Building2,
  Receipt,
  PieChart,
  Eye,
  Calendar,
  Clock,
  DownloadCloud,
  History,
  FileWarning,
  Bell,
  DollarSign,
  Download,
  MessageSquare,
  UserPlus,
} from 'lucide-react';
import { toast } from 'sonner';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { TablePageSkeleton } from '@/components/ui/Skeleton';
import { applyFinanceApprovalDecision, getFinanceSnapshot, importFinanceSnapshot, updateMonthlyExpenseStatus } from '@/services/finance';
import { getDepartments as getAllWorkspaceDepartments } from '@/services/assets';
import { createReport } from '@/services/reports';
import { downloadReportFile } from '@/utils/report-download';
import { getStoredUser } from '@/lib/auth-session';
import UnitScopeSelector, { useUnitScopeOptions, type UnitScope } from '@/components/UnitScopeSelector';
import { mergeFinanceSnapshotsAcrossUnits } from './FinanceModuleDashboardShared';
import { isFounderFinanceRole } from './FinanceManagementWorkspaceDashboard';
import { DEFAULT_FISCAL_YEAR, getFiscalYearOptions } from '@/features/finance/utils/fiscalYear';
import PageFrame from '@/components/Pages/PageFrame';
import ExportReportModal, { type ExportParams } from '@/components/ExportReportModal';
import ReportExportButton from '@/components/ReportExportButton';
import { isDateInExportPeriod, isMonthInExportPeriod } from '@/utils/export-period';
import { formatFinancePaymentStatus } from '@/features/finance/utils/paymentStatus';
import { ApprovalFlowBadges, hasApprovalProgress } from '@/components/finance/ApprovalFlowBadges';

// Page header per dedicated section route — mirrors the dashboard module card titles.
const EXPENSES_BUDGET_SECTION_META: Record<string, { title: string; subtitle: string }> = {
  estimated: { title: 'Projected Annual Budget', subtitle: 'Review department annual plans and monthly projections.' },
  extra: { title: 'Extra Budget Requests', subtitle: 'Approve or return additional funding requests.' },
  ledger: { title: 'Expense History & Invoices', subtitle: 'Track actual spend, payment state, and invoices.' },
};

/* ───────────────────── Types ───────────────────── */

interface ApprovalFlowEntry {
  status?: string;
  approverName?: string;
  approverUserId?: string;
  decidedAtLabel?: string;
}

export interface ApprovalFlow {
  owner?: ApprovalFlowEntry;
  financeManager?: ApprovalFlowEntry;
  finalStatus?: string;
  stateLabel?: string;
}

interface Expense {
  id?: string;
  title?: string;
  expenseLabel?: string;
  description?: string;
  details?: string;
  projectedAmount?: number;
  estimatedAmount?: number;
  amount?: number;
  requestedAmount?: number;
  actualAmount?: number;
  dueDate?: string;
  paymentStatus?: string;
  status?: string;
  invoiceNumber?: string;
  invoiceUrl?: string;
  poId?: string;
  vendorId?: string;
  vendorName?: string;
  vendor?: string;
  vendorFilled?: boolean;
  vendorContact?: string;
  vendorContactPerson?: string;
  vendorPhone?: string;
  vendorEmail?: string;
  vendorAddress?: string;
  vendorCategory?: string;
  vendorPaymentTerms?: string;
  vendorGstin?: string;
  vendorPanNumber?: string;
  vendorBankName?: string;
  vendorAccountName?: string;
  vendorAccountNumber?: string;
  vendorIfscCode?: string;
  vendorUpiId?: string;
  vendorWebsite?: string;
  vendorCreatedByUserId?: string;
  vendorCreatedByName?: string;
  vendorNotes?: string;
  notes?: string;
  createdByUserId?: string;
  createdByName?: string;
  paidBy?: string;
  date?: string;
  monthKey?: string;
  month?: string;
  monthTitle?: string;
  department?: string;
  _isExtra?: boolean;
  savings?: number;
  projectedAmountPatched?: number;
  actualAmountPatched?: number;
}

export interface MonthlyBreakdown {
  monthKey?: string;
  month?: string;
  title?: string;
  projectedBudget?: number;
  amount?: number;
  projectedTotal?: number;
  actualSpent?: number;
  status?: string;
  expenses?: Expense[];
  extraExpenses?: Expense[];
  savings?: number;
}

export interface Budget {
  id: string;
  department: string;
  requested: number;
  approved: number;
  status: string;
  date: string;
  used: number;
  actualSpent: number;
  previousSpend: number;
  details: string;
  approvalFlow: ApprovalFlow;
  requestId: string;
  requestKey: string;
  monthlyBreakdown: MonthlyBreakdown[];
  submittedByName: string;
  approvalStateLabel: string;
  isHistorical?: boolean;
}

interface ExtraBudget {
  id: string;
  department: string;
  title: string;
  requested: number;
  approved: number;
  status: string;
  date: string;
  details: string;
  month: string;
  monthKey?: string;
  dueDate: string;
  approvalFlow: ApprovalFlow;
  requestId: string;
  requestKey: string;
  submittedByName: string;
  approvalStateLabel: string;
  revision?: number;
  type?: string;
  appliedExpenseId?: string;
}

interface LedgerEntry {
  id: string;
  refPoId: string;
  department: string;
  monthKey?: string;
  item: string;
  vendor: string;
  amount: number;
  projectedAmount?: number;
  actualAmount?: number;
  paidDate: string;
  dateLabel?: string;
  status: string;
  paymentStatus?: string;
  invoice: string | null;
  invoiceNumber?: string;
  invoiceUrl?: string;
  paidBy: string;
  month?: string;
  monthTitle?: string;
  expenseLabel?: string;
  title?: string;
  description?: string;
  vendorId?: string;
  vendorName?: string;
  vendorContactPerson?: string;
  vendorContact?: string;
  vendorEmail?: string;
  vendorPhone?: string;
  vendorAddress?: string;
  vendorCategory?: string;
  vendorPaymentTerms?: string;
  vendorGstin?: string;
  vendorPanNumber?: string;
  vendorBankName?: string;
  vendorAccountName?: string;
  vendorAccountNumber?: string;
  vendorIfscCode?: string;
  vendorUpiId?: string;
  vendorWebsite?: string;
  vendorCreatedByUserId?: string;
  vendorCreatedByName?: string;
  notes?: string;
}

/* ───────────────────── Constants / Helpers ───────────────────── */

const FALLBACK_DEPARTMENTS = ["HR", "Administration", "Finance", "Sales", "Tech", "IT", "Maintenance"];

function formatDateLabel(value?: string | Date | null): string {
  if (!value) return "-";
  const rawValue = String(value).trim();
  const numericValue = Number(rawValue);
  const date = value instanceof Date
    ? value
    : Number.isFinite(numericValue) && numericValue > 20000
      ? new Date(Date.UTC(1899, 11, 30) + numericValue * 24 * 60 * 60 * 1000)
      : new Date(rawValue.slice(0, 10));
  if (isNaN(date.getTime())) return "-";
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

function normalizeLookupKey(value = ''): string {
  return String(value || '').trim().toLowerCase().replace(/\s+/g, ' ');
}

function isPlaceholderVendorValue(value = ''): boolean {
  const normalized = String(value || '').trim().toLowerCase();
  return !normalized || ['not assigned', 'unassigned', 'not set', 'n/a', 'na', 'none'].includes(normalized);
}

function isPaidLikeStatus(status = ''): boolean {
  const normalizedStatus = String(status || '').trim().toLowerCase();
  if (!normalizedStatus || normalizedStatus === 'not paid' || normalizedStatus === 'unpaid') return false;
  return (
    normalizedStatus.includes('payment done') ||
    normalizedStatus.includes('invoice shared') ||
    normalizedStatus.includes('completed') ||
    normalizedStatus === 'paid'
  );
}

export function normalizeApprovalFlow(flow: Partial<ApprovalFlow> = {}): ApprovalFlow {
  return {
    owner: {
      status: flow?.owner?.status || 'Pending',
      approverName: flow?.owner?.approverName || '',
      approverUserId: (flow?.owner as any)?.approverUserId || '',
      decidedAtLabel: flow?.owner?.decidedAtLabel || '',
    },
    financeManager: {
      status: flow?.financeManager?.status || 'Pending',
      approverName: flow?.financeManager?.approverName || '',
      approverUserId: (flow?.financeManager as any)?.approverUserId || '',
      decidedAtLabel: flow?.financeManager?.decidedAtLabel || '',
    },
    finalStatus: flow?.finalStatus || 'Pending',
    stateLabel: flow?.stateLabel || '',
  };
}

export function getDepartmentFinancePlan(payload: any = {}, departmentName = ''): any {
  const targetKey = normalizeLookupKey(departmentName);
  return Array.isArray(payload.departmentFinance)
    ? payload.departmentFinance.find((plan: any) => normalizeLookupKey(plan?.department || plan?.name || '') === targetKey)
    : null;
}

function buildVendorLookup(departmentPlan: any = {}): Map<string, any> {
  const lookup = new Map<string, any>();
  const registerVendor = (vendor: any = {}) => {
    const keys = [vendor?.id, vendor?.vendorId, vendor?.name, vendor?.vendorName, vendor?.contactPerson, vendor?.email]
      .map(normalizeLookupKey)
      .filter(Boolean);
    keys.forEach((key) => { if (!lookup.has(key)) lookup.set(key, vendor); });
  };
  const registerExpenseVendor = (expense: any = {}) => {
    const vendorId = String(expense?.vendorId || '').trim();
    const vendorName = String(expense?.vendorName || expense?.vendor || '').trim();
    const contactPerson = String(expense?.vendorContactPerson || expense?.vendorContact || '').trim();
    const email = String(expense?.vendorEmail || '').trim();
    const phone = String(expense?.vendorPhone || '').trim();
    if (!vendorId && isPlaceholderVendorValue(vendorName) && !contactPerson && !email && !phone) return;
    registerVendor({
      vendorId, vendorName, name: isPlaceholderVendorValue(vendorName) ? '' : vendorName,
      contactPerson, email, phone, address: expense?.vendorAddress || '',
      category: expense?.vendorCategory || '', paymentTerms: expense?.vendorPaymentTerms || '',
      gstin: expense?.vendorGstin || '', panNumber: expense?.vendorPanNumber || '',
      bankName: expense?.vendorBankName || '', accountName: expense?.vendorAccountName || '',
      accountNumber: expense?.vendorAccountNumber || '', ifscCode: expense?.vendorIfscCode || '',
      upiId: expense?.vendorUpiId || '', website: expense?.vendorWebsite || '',
      createdByUserId: expense?.vendorCreatedByUserId || '', createdByName: expense?.vendorCreatedByName || '',
      notes: expense?.vendorNotes || expense?.notes || '',
    });
  };
  if (Array.isArray(departmentPlan?.vendors)) departmentPlan.vendors.forEach(registerVendor);
  const monthlyPlan = Array.isArray(departmentPlan?.monthlyPlan) ? departmentPlan.monthlyPlan : [];
  monthlyPlan.forEach((month: any) => {
    if (Array.isArray(month?.expenses)) month.expenses.forEach(registerExpenseVendor);
  });
  return lookup;
}

function mergeVendorDetails(expense: any = {}, vendor: any = null): any {
  if (!vendor) return expense;
  return {
    ...expense,
    vendorId: expense.vendorId || vendor.id || vendor.vendorId || '',
    vendorName: expense.vendorName || vendor.name || vendor.vendorName || '',
    vendor: expense.vendor || expense.vendorName || vendor.name || vendor.vendorName || '',
    vendorContact: expense.vendorContact || expense.vendorContactPerson || vendor.contactPerson || '',
    vendorContactPerson: expense.vendorContactPerson || vendor.contactPerson || '',
    vendorPhone: expense.vendorPhone || vendor.phone || '',
    vendorEmail: expense.vendorEmail || vendor.email || '',
    vendorAddress: expense.vendorAddress || vendor.address || '',
    vendorCategory: expense.vendorCategory || vendor.category || '',
    vendorPaymentTerms: expense.vendorPaymentTerms || vendor.paymentTerms || '',
    vendorGstin: expense.vendorGstin || vendor.gstin || '',
    vendorPanNumber: expense.vendorPanNumber || vendor.panNumber || '',
    vendorBankName: expense.vendorBankName || vendor.bankName || '',
    vendorAccountName: expense.vendorAccountName || vendor.accountName || '',
    vendorAccountNumber: expense.vendorAccountNumber || vendor.accountNumber || '',
    vendorIfscCode: expense.vendorIfscCode || vendor.ifscCode || '',
    vendorUpiId: expense.vendorUpiId || vendor.upiId || '',
    vendorWebsite: expense.vendorWebsite || vendor.website || '',
    vendorCreatedByUserId: expense.vendorCreatedByUserId || vendor.createdByUserId || '',
    vendorCreatedByName: expense.vendorCreatedByName || vendor.createdByName || '',
    vendorNotes: expense.vendorNotes || vendor.notes || '',
    notes: expense.notes || vendor.notes || '',
  };
}

function enrichMonthlyBreakdownWithDepartmentPlan(monthlyBreakdown: any[] = [], departmentPlan: any = null): MonthlyBreakdown[] {
  const vendorLookup = buildVendorLookup(departmentPlan || {});
  const sourceMonthlyPlan = Array.isArray(departmentPlan?.monthlyPlan) ? departmentPlan.monthlyPlan : [];
  const requestMonths = Array.isArray(monthlyBreakdown) ? monthlyBreakdown : [];
  const months = [...requestMonths];
  sourceMonthlyPlan.forEach((sourceMonth: any) => {
    const sourceKey = normalizeLookupKey(sourceMonth?.monthKey || sourceMonth?.month || '');
    if (sourceKey && !months.some((month: any) => normalizeLookupKey(month?.monthKey || month?.month || '') === sourceKey)) {
      months.push(sourceMonth);
    }
  });
  return months.map((month: any) => {
    const monthKey = normalizeLookupKey(month?.monthKey || month?.month || '');
    const sourceMonth = sourceMonthlyPlan.find((candidate: any) => {
      const candidateKey = normalizeLookupKey(candidate?.monthKey || candidate?.month || '');
      return candidateKey === monthKey;
    });
    const sourceExpenses = Array.isArray(sourceMonth?.expenses) && sourceMonth.expenses.length > 0
      ? sourceMonth.expenses : Array.isArray(month?.expenses) ? month.expenses : [];
    const sourceExpenseLookup = new Map<string, any>();
    sourceExpenses.forEach((expense: any) => {
      const keys = [expense?.id, expense?.vendorId, expense?.vendorName, expense?.title].map(normalizeLookupKey).filter(Boolean);
      keys.forEach((key) => { if (!sourceExpenseLookup.has(key)) sourceExpenseLookup.set(key, expense); });
    });
    const baseExpenses = Array.isArray(month?.expenses) && month.expenses.length > 0 ? month.expenses : sourceExpenses;
    const mergedExpenses = baseExpenses.map((expense: any) => {
      const lookupKeys = [expense?.id, expense?.vendorId, expense?.vendorName, expense?.title].map(normalizeLookupKey).filter(Boolean);
      const sourceExpense = lookupKeys.map((key) => sourceExpenseLookup.get(key)).find(Boolean);
      const vendorRecord = lookupKeys.map((key) => vendorLookup.get(key)).find(Boolean);
      const mergedExpense = sourceExpense ? { ...sourceExpense, ...expense } : expense;
      // The annual request can contain an older zero/missing actualAmount.
      // Prefer the current department-plan value when it has been recorded.
      if (sourceExpense && Number(sourceExpense.actualAmount || 0) > Number(mergedExpense.actualAmount || 0)) {
        mergedExpense.actualAmount = Number(sourceExpense.actualAmount);
        mergedExpense.paymentStatus = sourceExpense.paymentStatus || mergedExpense.paymentStatus;
      }
      return mergeVendorDetails(mergedExpense, vendorRecord);
    });
    return { ...month, expenses: mergedExpenses };
  });
}

export function enrichAnnualRequestWithDepartmentPlan(request: any = {}, departmentPlan: any = null): any {
  return {
    ...request,
    monthlyBreakdown: enrichMonthlyBreakdownWithDepartmentPlan(
      Array.isArray(request.monthlyBreakdown) ? request.monthlyBreakdown : Array.isArray(request.monthlyPlan) ? request.monthlyPlan : [],
      departmentPlan,
    ),
  };
}

function getBudgetExpenseAmount(expense: any = {}): number {
  return Number(expense.projectedAmount ?? expense.estimatedAmount ?? expense.amount ?? expense.requestedAmount ?? 0);
}

function getBudgetExpenseDetails(expense: any = {}): string {
  return String(expense.description ?? expense.details ?? expense.justificationDetails ?? expense.note ?? expense.reason ?? '').trim();
}

function getBudgetUsedAmount(request: any = {}): number {
  const breakdownUsed = Array.isArray(request.monthlyBreakdown)
    ? request.monthlyBreakdown.reduce((sum: number, month: any) => {
        const monthExpenses = [
          ...(Array.isArray(month?.expenses) ? month.expenses : []),
          ...(Array.isArray(month?.extraExpenses) ? month.extraExpenses : []),
        ];
        const monthActualFromExpenses = monthExpenses.reduce((expenseSum: number, expense: any) => expenseSum + Number(expense?.actualAmount || 0), 0);
        return sum + (monthActualFromExpenses > 0 ? monthActualFromExpenses : Number(month?.actualSpent || 0));
      }, 0)
    : 0;
  return breakdownUsed > 0 ? breakdownUsed : Number(request.actualSpent ?? request.previousSpend ?? 0);
}

export function mapAnnualRequestToBudget(request: any = {}): Budget {
  const approvalFlow = normalizeApprovalFlow(request.approvalFlow || {});
  const requestId = String(request.id || request._id || '');
  const status = request.status || approvalFlow.finalStatus || 'Pending';
  const used = getBudgetUsedAmount(request);
  return {
    id: requestId,
    department: request.department || 'Unassigned',
    title: request.title || request.targetTitle || 'Extra Budget',
    requested: Number(request.requestedBudget || 0),
    approved: status === 'Approved' ? Number(request.requestedBudget || 0) : 0,
    status: status === 'Approved' ? 'Active' : status === 'Rejected' ? 'Rejected' : status === 'Discuss' ? 'Changes Requested' : status === 'Draft' ? 'Draft' : 'Pending Review',
    date: request.submittedAtLabel || request.submittedAt || '',
    used,
    actualSpent: used,
    previousSpend: Number(request.previousSpend || 0),
    details: request.breakdown || request.reason || request.description || '',
    approvalFlow,
    requestId,
    requestKey: String(request.requestKey || ''),
    monthlyBreakdown: Array.isArray(request.monthlyBreakdown) ? request.monthlyBreakdown : Array.isArray(request.monthlyPlan) ? request.monthlyPlan : [],
    submittedByName: request.submittedByName || '',
    approvalStateLabel: request.approvalStateLabel || '',
    revision: Number(request.revision || 1),
    isHistorical: Boolean(request.isHistorical),
  };
}

function mapExtraRequestToBudget(request: any = {}): ExtraBudget {
  const approvalFlow = normalizeApprovalFlow(request.approvalFlow || {});
  const requestId = String(request.id || request._id || '');
  const status = request.status || approvalFlow.finalStatus || 'Pending';
  return {
    id: requestId,
    department: request.department || 'Unassigned',
    requested: Number(request.amount || 0),
    approved: status === 'Approved' ? Number(request.amount || 0) : 0,
    status: status === 'Approved'
      ? 'Approved'
      : status === 'Rejected'
        ? 'Rejected'
        : status === 'Discuss'
          ? 'Changes Requested'
          : 'Pending Review',
    date: request.submittedAtLabel || request.date || '',
    details: request.reason || request.breakdown || request.description || '',
    month: request.month || '',
    monthKey: String(request.monthKey || ''),
    dueDate: request.dueDate || '',
    approvalFlow,
    requestId,
    requestKey: String(request.requestKey || ''),
    submittedByName: request.submittedByName || '',
    approvalStateLabel: request.approvalStateLabel || '',
    type: String(request.type || ''),
    appliedExpenseId: String(request.appliedExpenseId || ''),
  };
}

function mapTransactionToLedger(entry: any = {}): LedgerEntry {
  return {
    id: entry.id || '',
    refPoId: entry.po || '',
    department: entry.dept || '',
    item: entry.item || '',
    vendor: entry.vendor || '',
    amount: Number(entry.amount || 0),
    paidDate: entry.date || '',
    status: entry.invoice ? 'Invoice Uploaded' : 'Awaiting Dept Invoice',
    invoice: entry.invoice || null,
    paidBy: 'Finance Manager',
  };
}

function hasRealVendor(expense: any = {}): boolean {
  if (expense?.vendorFilled === false) return false;
  const vendorId = String(expense?.vendorId || '').trim();
  const vendorName = String(expense?.vendorName || '').trim();
  const vendorLabel = String(expense?.vendor || '').trim();
  const hasVisibleVendor = Boolean(vendorId) || (!isPlaceholderVendorValue(vendorName) && Boolean(vendorName)) || !isPlaceholderVendorValue(vendorLabel);
  if (expense?.vendorFilled === true) return hasVisibleVendor;
  return hasVisibleVendor;
}

function isManagerAddedVendorExpense(expense: any = {}, resolvedExpense?: any): boolean {
  const linkedExpense = resolveLinkedExpenseForPayment(expense) || null;
  const merged = mergeVendorDetails(expense, linkedExpense);
  const createdByUserId = String(merged?.vendorCreatedByUserId || merged?.createdByUserId || '').trim();
  const createdByName = String(merged?.vendorCreatedByName || merged?.createdByName || '').trim();
  return Boolean(createdByUserId || createdByName);
}

function isExpenseAwaitingFinancePayment(expense: any = {}, resolvedExpense?: any): boolean {
  const paymentStatus = String(expense?.paymentStatus || expense?.status || '').trim().toLowerCase();
  if (!paymentStatus || !hasRealVendor(expense)) return false;
  if (isPaidLikeStatus(paymentStatus)) return false;
  return paymentStatus.includes('pending') || paymentStatus === 'not paid' || paymentStatus === 'planned';
}

function canMarkExpenseAsPaid(expense: any = {}): boolean {
  const linkedExpense = resolveLinkedExpenseForPayment(expense);
  const resolvedExpense = mergeVendorDetails(expense, linkedExpense);
  // Show the action whenever a department documented a real vendor on an
  // unpaid/planned expense — authorization itself is enforced server-side.
  return isExpenseAwaitingFinancePayment(resolvedExpense);
}

function shouldIncludeExpenseInHistory(expense: any = {}): boolean {
  const paymentStatus = expense?.paymentStatus || expense?.status || '';
  return hasRealVendor(expense) && isPaidLikeStatus(paymentStatus);
}

function shouldIncludeExpenseInLedger(expense: any = {}): boolean {
  // Paid items form the history; unpaid ones linked to a real vendor are the
  // finance team's pending-payment queue (Mark Paid lives on their detail view).
  return hasRealVendor(expense);
}

function resolveLinkedExpenseForPayment(expense: any = {}, viewingBudget?: any, estimatedBudgets: Budget[] = []): any {
  const targetExpenseId = normalizeLookupKey(expense?.id || '');
  const targetVendorId = normalizeLookupKey(expense?.vendorId || '');
  const targetVendorName = normalizeLookupKey(expense?.vendorName || expense?.vendor || '');
  const targetMonthKey = normalizeLookupKey(expense?.monthKey || expense?.month || '');
  const targetDepartment = normalizeLookupKey(expense?.department || viewingBudget?.department || '');
  const budgetPool = [...(viewingBudget ? [viewingBudget] : []), ...estimatedBudgets];
  for (const budget of budgetPool) {
    const budgetDepartment = normalizeLookupKey(budget?.department || '');
    if (targetDepartment && budgetDepartment && budgetDepartment !== targetDepartment) continue;
    const monthlyBreakdown = Array.isArray(budget?.monthlyBreakdown) ? budget.monthlyBreakdown : [];
    for (const month of monthlyBreakdown) {
      const monthKey = normalizeLookupKey(month?.monthKey || month?.month || '');
      if (targetMonthKey && monthKey && monthKey !== targetMonthKey) continue;
      const monthExpenses = [...(Array.isArray(month?.expenses) ? month.expenses : []), ...(Array.isArray(month?.extraExpenses) ? month.extraExpenses : [])];
      const linkedExpense = monthExpenses.find((candidate: any) => {
        const candidateExpenseId = normalizeLookupKey(candidate?.id || '');
        const candidateVendorId = normalizeLookupKey(candidate?.vendorId || '');
        const candidateVendorName = normalizeLookupKey(candidate?.vendorName || candidate?.vendor || '');
        if (targetExpenseId) return candidateExpenseId === targetExpenseId;
        if (targetVendorId) return candidateVendorId === targetVendorId;
        if (targetVendorName && !isPlaceholderVendorValue(targetVendorName)) return candidateVendorName === targetVendorName;
        return false;
      });
      if (linkedExpense) return linkedExpense;
    }
  }
  return null;
}

function mergeExpenseWithLinkedVendorData(expense: any = {}, linkedExpense: any = null): any {
  if (!linkedExpense) return expense;
  const mergedExpense = { ...expense };
  const vendorFields = [
    'vendorId', 'vendorName', 'vendor', 'vendorContact', 'vendorContactPerson',
    'vendorPhone', 'vendorEmail', 'vendorAddress', 'vendorCategory', 'vendorPaymentTerms',
    'vendorGstin', 'vendorPanNumber', 'vendorBankName', 'vendorAccountName', 'vendorAccountNumber',
    'vendorIfscCode', 'vendorUpiId', 'vendorWebsite', 'vendorCreatedByUserId', 'vendorCreatedByName',
    'vendorNotes', 'notes',
  ];
  vendorFields.forEach((field) => {
    const expenseValue = (mergedExpense as any)?.[field];
    const linkedValue = (linkedExpense as any)?.[field];
    const shouldUseLinkedValue = typeof expenseValue === 'string' ? isPlaceholderVendorValue(expenseValue) : !expenseValue;
    if (shouldUseLinkedValue && linkedValue) (mergedExpense as any)[field] = linkedValue;
  });
  return mergedExpense;
}

/* ───────────────────── Report builders ───────────────────── */

function buildProjectedBudgetReportRows(budgets: Budget[], selectedFY: string, deptFilter: string, formatCurrency: (v: number) => string): Array<{ label: string; value: string }> {
  const rows: Array<{ label: string; value: string }> = [
    { label: 'Report Scope', value: 'Projected Budget' },
    { label: 'Fiscal Year', value: selectedFY },
    { label: 'Department Filter', value: deptFilter || 'All' },
    { label: 'Record Count', value: String(budgets.length) },
  ];
  budgets.forEach((budget, budgetIndex) => {
    const monthlyBreakdown = Array.isArray(budget.monthlyBreakdown) ? budget.monthlyBreakdown : [];
    rows.push({
      label: `${budgetIndex + 1}. ${budget.department || 'Department'} | ${budget.id || 'Budget Request'}`,
      value: [
        `Requested: ${formatCurrency(budget.requested || 0)}`,
        `Approved: ${formatCurrency(budget.approved || 0)}`,
        `Used: ${formatCurrency(budget.used || 0)}`,
        `Status: ${budget.status || 'Pending Review'}`,
        budget.submittedByName ? `Submitted By: ${budget.submittedByName}` : '',
        budget.date ? `Submitted On: ${budget.date}` : '',
        budget.approvalStateLabel ? `Approval: ${budget.approvalStateLabel}` : '',
        budget.details ? `Notes: ${budget.details}` : '',
      ].filter(Boolean).join(' | '),
    });
    monthlyBreakdown.forEach((month, monthIndex) => {
      const monthExpenses = Array.isArray(month.expenses) ? month.expenses : [];
      const extraExpenses = Array.isArray(month.extraExpenses) ? month.extraExpenses : [];
      const combinedExpenses = [...monthExpenses, ...extraExpenses.map((expense: any) => ({ ...expense, _isExtra: true }))];
      rows.push({
        label: `${budgetIndex + 1}.${monthIndex + 1} ${month.month || month.title || 'Month'} Summary`,
        value: [
          `Projected: ${formatCurrency(month.projectedBudget ?? month.amount ?? month.projectedTotal ?? 0)}`,
          `Actual: ${formatCurrency(month.actualSpent || 0)}`,
          month.status ? `Status: ${month.status}` : '',
          `Items: ${combinedExpenses.length}`,
        ].filter(Boolean).join(' | '),
      });
      combinedExpenses.forEach((expense: any, expenseIndex: number) => {
        const details = getBudgetExpenseDetails(expense);
        rows.push({
          label: `${budgetIndex + 1}.${monthIndex + 1}.${expenseIndex + 1} ${expense.expenseLabel || expense.title || expense.description || 'Expense'}`,
          value: [
            `Projected: ${formatCurrency(getBudgetExpenseAmount(expense))}`,
            expense.actualAmount != null ? `Actual: ${formatCurrency(expense.actualAmount || 0)}` : '',
            expense.dueDate ? `Due: ${formatDateLabel(expense.dueDate)}` : '',
            expense.paymentStatus ? `Payment: ${expense.paymentStatus}` : '',
            expense.invoiceNumber ? `Invoice: ${expense.invoiceNumber}` : '',
            expense.vendorName ? `Vendor: ${expense.vendorName}` : '',
            expense.vendorId ? `Vendor ID: ${expense.vendorId}` : '',
            expense.vendorContactPerson ? `Contact: ${expense.vendorContactPerson}` : '',
            expense.vendorPhone ? `Phone: ${expense.vendorPhone}` : '',
            expense.vendorEmail ? `Email: ${expense.vendorEmail}` : '',
            expense.vendorAddress ? `Address: ${expense.vendorAddress}` : '',
            expense.vendorCategory ? `Category: ${expense.vendorCategory}` : '',
            expense.vendorPaymentTerms ? `Terms: ${expense.vendorPaymentTerms}` : '',
            expense.vendorGstin ? `GSTIN: ${expense.vendorGstin}` : '',
            expense.vendorPanNumber ? `PAN: ${expense.vendorPanNumber}` : '',
            expense.vendorBankName ? `Bank: ${expense.vendorBankName}` : '',
            expense.vendorAccountName ? `Account Name: ${expense.vendorAccountName}` : '',
            expense.vendorAccountNumber ? `Account Number: ${expense.vendorAccountNumber}` : '',
            expense.vendorIfscCode ? `IFSC: ${expense.vendorIfscCode}` : '',
            expense.vendorUpiId ? `UPI: ${expense.vendorUpiId}` : '',
            expense.vendorWebsite ? `Website: ${expense.vendorWebsite}` : '',
            expense._isExtra ? 'Extra line item' : '',
            details ? `Notes: ${details}` : '',
          ].filter(Boolean).join(' | '),
        });
      });
    });
  });
  return rows.slice(0, 200);
}

function buildExtraBudgetReportRows(requests: ExtraBudget[], selectedFY: string, deptFilter: string, formatCurrency: (v: number) => string): Array<{ label: string; value: string }> {
  const rows: Array<{ label: string; value: string }> = [
    { label: 'Report Scope', value: 'Extra Budget Requests' },
    { label: 'Fiscal Year', value: selectedFY },
    { label: 'Department Filter', value: deptFilter || 'All' },
    { label: 'Record Count', value: String(requests.length) },
  ];
  requests.forEach((request, requestIndex) => {
    rows.push({
      label: `${requestIndex + 1}. ${request.department || 'Department'} | ${request.id || 'Extra Request'}`,
      value: [
        `Requested: ${formatCurrency(request.requested || 0)}`,
        `Approved: ${formatCurrency(request.approved || 0)}`,
        `Status: ${request.status || 'Pending Review'}`,
        request.date ? `Submitted On: ${request.date}` : '',
        request.month ? `Month: ${request.month}` : '',
        request.dueDate ? `Due Date: ${request.dueDate}` : '',
        request.approvalFlow?.owner?.status ? `Founder: ${request.approvalFlow.owner.status}` : '',
        request.approvalFlow?.financeManager?.status ? `Finance: ${request.approvalFlow.financeManager.status}` : '',
        request.submittedByName ? `Submitted By: ${request.submittedByName}` : '',
        request.approvalStateLabel ? `Approval: ${request.approvalStateLabel}` : '',
        request.details ? `Reason: ${request.details}` : '',
      ].filter(Boolean).join(' | '),
    });
  });
  return rows.slice(0, 200);
}

function buildExpenseHistoryReportRows(entries: LedgerEntry[], selectedFY: string, deptFilter: string, searchQuery: string, formatCurrency: (v: number) => string): Array<{ label: string; value: string }> {
  const rows: Array<{ label: string; value: string }> = [
    { label: 'Report Scope', value: 'Expense History' },
    { label: 'Fiscal Year', value: selectedFY },
    { label: 'Department Filter', value: deptFilter || 'All' },
    { label: 'Search Filter', value: searchQuery || 'All' },
    { label: 'Record Count', value: String(entries.length) },
  ];
  entries.forEach((entry, entryIndex) => {
    rows.push({
      label: `${entryIndex + 1}. ${entry.department || 'Department'} | ${entry.item || entry.title || 'Expense'}`,
      value: [
        `Amount: ${formatCurrency(entry.amount || 0)}`,
        entry.projectedAmount != null ? `Projected: ${formatCurrency(entry.projectedAmount || 0)}` : '',
        entry.actualAmount != null ? `Actual: ${formatCurrency(entry.actualAmount || 0)}` : '',
        entry.paidDate ? `Paid Date: ${entry.paidDate}` : '',
        entry.status ? `Status: ${entry.status}` : '',
        entry.refPoId ? `PO: ${entry.refPoId}` : '',
        entry.invoice ? `Invoice: ${entry.invoice}` : '',
        entry.invoiceNumber ? `Invoice Number: ${entry.invoiceNumber}` : '',
        entry.vendor ? `Vendor: ${entry.vendor}` : '',
        entry.vendorName ? `Vendor Name: ${entry.vendorName}` : '',
        entry.vendorId ? `Vendor ID: ${entry.vendorId}` : '',
        entry.vendorContactPerson ? `Contact: ${entry.vendorContactPerson}` : '',
        entry.vendorPhone ? `Phone: ${entry.vendorPhone}` : '',
        entry.vendorEmail ? `Email: ${entry.vendorEmail}` : '',
        entry.vendorAddress ? `Address: ${entry.vendorAddress}` : '',
        entry.vendorCategory ? `Category: ${entry.vendorCategory}` : '',
        entry.vendorPaymentTerms ? `Terms: ${entry.vendorPaymentTerms}` : '',
        entry.vendorGstin ? `GSTIN: ${entry.vendorGstin}` : '',
        entry.vendorPanNumber ? `PAN: ${entry.vendorPanNumber}` : '',
        entry.vendorBankName ? `Bank: ${entry.vendorBankName}` : '',
        entry.vendorAccountName ? `Account Name: ${entry.vendorAccountName}` : '',
        entry.vendorAccountNumber ? `Account Number: ${entry.vendorAccountNumber}` : '',
        entry.vendorIfscCode ? `IFSC: ${entry.vendorIfscCode}` : '',
        entry.vendorUpiId ? `UPI: ${entry.vendorUpiId}` : '',
        entry.vendorWebsite ? `Website: ${entry.vendorWebsite}` : '',
        entry.monthTitle ? `Month: ${entry.monthTitle}` : '',
        entry.month ? `Month Key: ${entry.month}` : '',
        entry.paidBy ? `Paid By: ${entry.paidBy}` : '',
        entry.dateLabel ? `Date Label: ${entry.dateLabel}` : '',
        entry.notes ? `Notes: ${entry.notes}` : '',
      ].filter(Boolean).join(' | '),
    });
  });
  return rows.slice(0, 200);
}

function buildExpenseHistoryFromAnnualRequests(annualRequests: any[] = []): LedgerEntry[] {
  const history: LedgerEntry[] = [];
  (Array.isArray(annualRequests) ? annualRequests : []).forEach((request) => {
    const monthlyBreakdown = Array.isArray(request?.monthlyBreakdown) ? request.monthlyBreakdown : [];
    monthlyBreakdown.forEach((month: any) => {
      const expenses = Array.isArray(month?.expenses) ? month.expenses : [];
      const extraExpenses = Array.isArray(month?.extraExpenses) ? month.extraExpenses : [];
      const monthExpenses = [...expenses, ...extraExpenses];
      monthExpenses.filter((expense: any) => shouldIncludeExpenseInLedger(expense)).forEach((expense: any, expenseIndex: number) => {
        const invoiceNumber = expense?.invoiceNumber || '';
        const invoiceUrl = expense?.invoiceUrl || expense?.invoiceFile || '';
        const expenseDate = expense?.date || request?.submittedAtLabel || request?.date || '';
        const monthLabel = month?.title || month?.month || '';
        const projectedAmount = Number(expense?.projectedAmount ?? expense?.estimatedAmount ?? expense?.amount ?? expense?.requestedAmount ?? 0);
        const actualAmount = Number(expense?.actualAmount ?? 0);
        const paymentStatus = expense?.paymentStatus || (actualAmount > 0 ? 'Paid' : 'Planned');
        history.push({
          id: expense?.id || `${request?.id || request?.department || 'EXP'}-${month?.monthKey || month?.month || 'month'}-${expenseIndex + 1}`,
          refPoId: expense?.poId || expense?.vendorId || request?.id || '',
          department: request?.department || expense?.department || 'Unassigned',
          monthKey: expense?.monthKey || month?.monthKey || month?.month || '',
          item: expense?.title || expense?.expenseLabel || expense?.description || 'Expense',
          vendor: expense?.vendorName || expense?.vendorId || 'Not assigned',
          amount: actualAmount || projectedAmount,
          projectedAmount, actualAmount,
          paidDate: expenseDate,
          dateLabel: expenseDate && monthLabel ? `${expenseDate} • ${monthLabel}` : expenseDate || monthLabel || '',
          status: paymentStatus, paymentStatus,
          invoice: invoiceNumber || (invoiceUrl ? 'Uploaded' : null),
          invoiceNumber, invoiceUrl,
          paidBy: expense?.paidBy || 'Finance Manager',
          month: month?.month || '', monthTitle: monthLabel,
          expenseLabel: expense?.expenseLabel || expense?.title || '',
          title: expense?.title || expense?.expenseLabel || '',
          description: expense?.description || expense?.details || expense?.note || '',
          vendorId: expense?.vendorId || '', vendorName: expense?.vendorName || '',
          vendorContactPerson: expense?.vendorContactPerson || expense?.vendorContact || '',
          vendorContact: expense?.vendorContact || expense?.vendorContactPerson || '',
          vendorEmail: expense?.vendorEmail || '', vendorPhone: expense?.vendorPhone || '',
          vendorAddress: expense?.vendorAddress || '', vendorCategory: expense?.vendorCategory || '',
          vendorPaymentTerms: expense?.vendorPaymentTerms || '', vendorGstin: expense?.vendorGstin || '',
          vendorPanNumber: expense?.vendorPanNumber || '', vendorBankName: expense?.vendorBankName || '',
          vendorAccountName: expense?.vendorAccountName || '', vendorAccountNumber: expense?.vendorAccountNumber || '',
          vendorIfscCode: expense?.vendorIfscCode || '', vendorUpiId: expense?.vendorUpiId || '',
          vendorWebsite: expense?.vendorWebsite || '',
          vendorCreatedByUserId: expense?.vendorCreatedByUserId || '',
          vendorCreatedByName: expense?.vendorCreatedByName || '',
          notes: expense?.notes || '',
        });
      });
    });
  });
  return history;
}

function buildExpenseHistoryFromDepartmentPlans(departmentPlans: any[] = []): LedgerEntry[] {
  const history: LedgerEntry[] = [];
  (Array.isArray(departmentPlans) ? departmentPlans : []).forEach((departmentPlan) => {
    const monthlyPlan = Array.isArray(departmentPlan?.monthlyPlan) ? departmentPlan.monthlyPlan : [];
    monthlyPlan.forEach((month: any) => {
      const expenses = Array.isArray(month?.expenses) ? month.expenses : [];
      const extraExpenses = Array.isArray(month?.extraExpenses) ? month.extraExpenses : [];
      const monthExpenses = [...expenses, ...extraExpenses];
      monthExpenses.filter((expense: any) => shouldIncludeExpenseInLedger(expense)).forEach((expense: any, expenseIndex: number) => {
        const invoiceNumber = expense?.invoiceNumber || '';
        const invoiceUrl = expense?.invoiceUrl || expense?.invoiceFile || '';
        const expenseDate = expense?.date || month?.dueDate || '';
        const monthLabel = month?.title || month?.month || '';
        const projectedAmount = Number(expense?.projectedAmount ?? expense?.estimatedAmount ?? expense?.amount ?? expense?.requestedAmount ?? 0);
        const actualAmount = Number(expense?.actualAmount ?? 0);
        const paymentStatus = expense?.paymentStatus || (actualAmount > 0 ? 'Paid' : 'Planned');
        history.push({
          id: expense?.id || `${departmentPlan?.department || 'DEP'}-${month?.monthKey || month?.month || 'month'}-${expenseIndex + 1}`,
          refPoId: expense?.poId || expense?.vendorId || '',
          department: departmentPlan?.department || expense?.department || 'Unassigned',
          monthKey: expense?.monthKey || month?.monthKey || month?.month || '',
          item: expense?.title || expense?.expenseLabel || expense?.description || 'Expense',
          vendor: expense?.vendorName || expense?.vendorId || 'Not assigned',
          amount: actualAmount || projectedAmount,
          projectedAmount, actualAmount,
          paidDate: expenseDate,
          dateLabel: expenseDate && monthLabel ? `${expenseDate} • ${monthLabel}` : expenseDate || monthLabel || '',
          status: paymentStatus, paymentStatus,
          invoice: invoiceNumber || (invoiceUrl ? 'Uploaded' : null),
          invoiceNumber, invoiceUrl,
          paidBy: expense?.paidBy || 'Finance Manager',
          month: month?.month || '', monthTitle: monthLabel,
          expenseLabel: expense?.expenseLabel || expense?.title || '',
          title: expense?.title || expense?.expenseLabel || '',
          description: expense?.description || expense?.details || expense?.note || '',
          vendorId: expense?.vendorId || '', vendorName: expense?.vendorName || '',
          vendorContactPerson: expense?.vendorContactPerson || expense?.vendorContact || '',
          vendorContact: expense?.vendorContact || expense?.vendorContactPerson || '',
          vendorEmail: expense?.vendorEmail || '', vendorPhone: expense?.vendorPhone || '',
          vendorAddress: expense?.vendorAddress || '', vendorCategory: expense?.vendorCategory || '',
          vendorPaymentTerms: expense?.vendorPaymentTerms || '', vendorGstin: expense?.vendorGstin || '',
          vendorPanNumber: expense?.vendorPanNumber || '', vendorBankName: expense?.vendorBankName || '',
          vendorAccountName: expense?.vendorAccountName || '', vendorAccountNumber: expense?.vendorAccountNumber || '',
          vendorIfscCode: expense?.vendorIfscCode || '', vendorUpiId: expense?.vendorUpiId || '',
          vendorWebsite: expense?.vendorWebsite || '',
          vendorCreatedByUserId: expense?.vendorCreatedByUserId || '',
          vendorCreatedByName: expense?.vendorCreatedByName || '',
          notes: expense?.notes || '',
        });
      });
    });
  });
  return history;
}

/* ───────────────────── Main Component ───────────────────── */

// This page is the Finance approval desk. Its action state must always come
// from the financeManager step. Finance managers may be stored under the
// generic Manager role plus a Finance department assignment, so inferring
// the scope from the client-side role string can incorrectly read the
// founder's owner step and hide Finance's action buttons.
export const getMyApprovalDecision = (flow: any): string => {
  if (!flow) return '';
  const scoped = String(flow?.financeManager?.status || '').toLowerCase();
  return scoped === 'approved' || scoped === 'rejected' ? scoped : '';
};

// Table-row action buttons (Discuss/Reject/Approve) only surface while the
// Finance Manager hasn't yet acted and the request is still awaiting review —
// mirrors the founder's Approval Center gating on FinancePage.tsx.
const isActionableForFinance = (approvalFlow: any, status: string): boolean =>
  !getMyApprovalDecision(approvalFlow) && String(status || '').toLowerCase() === 'pending review';

export function ExpensesBudgetPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const [isLoadingFinance, setIsLoadingFinance] = useState(true);
  const [hasLoadedFinanceSnapshot, setHasLoadedFinanceSnapshot] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const fiscalYearOptions = getFiscalYearOptions();
  const [selectedFY, setSelectedFY] = useState(DEFAULT_FISCAL_YEAR);
  const [unitScope, setUnitScope] = useState<UnitScope>('current');
  const currentUser = getStoredUser();
  const isFounder = isFounderFinanceRole((currentUser as any)?.workspaceMembership?.role || (currentUser as any)?.role);
  const { units: accessibleUnits } = useUnitScopeOptions();

  // Shared by the load effect and every post-write refresh below, so
  // approving/paying a record while viewing "All Units" doesn't drop back
  // to a single unit's data.
  const fetchSnapshotForScope = async (fiscalYear: string) => {
    if (isFounder && unitScope === 'all' && accessibleUnits.length > 1) {
      const results = await Promise.allSettled(
        accessibleUnits.map((unit) => getFinanceSnapshot(fiscalYear, unit.id)),
      );
      const perUnit = results.flatMap((result, index) =>
        result.status === 'fulfilled'
          ? [{ unitName: accessibleUnits[index].workspaceName, snapshot: result.value || {} }]
          : [],
      );
      return mergeFinanceSnapshotsAcrossUnits(perUnit);
    }
    return getFinanceSnapshot(fiscalYear, unitScope !== 'current' ? unitScope : undefined);
  };

  // The row being acted on already knows its own unit (tagged when "All
  // Units" merged it in) — use that instead of the view's own scope, which
  // would be the literal string "all" in that mode.
  const scopeWorkspaceIdFor = (row: any): string | undefined =>
    unitScope === 'all' ? row?.workspaceId : (unitScope !== 'current' ? unitScope : undefined);
  const currentUserName = String(
    currentUser?.fullName ||
    currentUser?.name ||
    currentUser?.displayName ||
    currentUser?.email ||
    'Finance Team',
  ).trim();

  // Total APPROVED extra-budget funds for a department + month — used to badge
  // expense rows whose actual over-projection was sanctioned via extra budget.
  const getApprovedExtraForMonth = (department: string, monthKey: any) =>
    extraBudgets
      .filter((b) =>
        String(b?.status || '').toLowerCase() === 'approved' &&
        String(b?.department || '').trim().toLowerCase() === String(department || '').trim().toLowerCase() &&
        String(b?.monthKey || b?.month || '').toLowerCase() === String(monthKey || '').toLowerCase())
      .reduce((sum, b) => sum + Number(b?.requested || b?.approved || 0), 0);

  useEffect(() => {
    let alive = true;

    const loadFinanceData = async () => {
      setIsLoadingFinance(true);
      setErrorMessage('');

      try {
        const response = await fetchSnapshotForScope(selectedFY);
        if (!alive) return;

        const payload = response || {};
        const enrichedAnnualRequests = Array.isArray(payload.annualRequests)
          ? payload.annualRequests.map((request: any) => enrichAnnualRequestWithDepartmentPlan(
              request,
              getDepartmentFinancePlan(payload, request?.department || ''),
            ))
          : [];
        setEstimatedBudgets(enrichedAnnualRequests.map(mapAnnualRequestToBudget));
        setExtraBudgets(
          Array.isArray(payload.extraRequests)
            ? payload.extraRequests.map(mapExtraRequestToBudget)
            : [],
        );
        syncExpenseHistoryFromPayload(payload, enrichedAnnualRequests);
        setDepartments(
          Array.isArray(payload.departments)
            ? payload.departments.map((department: any) => department.name).filter(Boolean)
            : [],
        );
      } catch (error: any) {
        if (!alive) return;
        const message = error?.message || 'Failed to load finance data.';
        setErrorMessage(message);
        toast.error(message);
      } finally {
        if (alive) {
          setIsLoadingFinance(false);
          setHasLoadedFinanceSnapshot(true);
        }
      }
    };

    setHasLoadedFinanceSnapshot(false);
    setEstimatedBudgets([]);
    setExtraBudgets([]);
    setLedger([]);
    setDepartments([]);
    loadFinanceData();
    const handleFinanceSnapshotUpdated = () => { loadFinanceData(); };
    window.addEventListener('finance:snapshot-updated', handleFinanceSnapshotUpdated);

    return () => {
      alive = false;
      window.removeEventListener('finance:snapshot-updated', handleFinanceSnapshotUpdated);
    };
  }, [selectedFY, unitScope]);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const data = await getAllWorkspaceDepartments();
        const names = (Array.isArray(data) ? data : data?.departments || data?.data || [])
          .map((department: any) => String(department?.name || department || '').trim())
          .filter(Boolean);
        if (mounted) setAllWorkspaceDepartments(names);
      } catch {
        // non-critical — Historical Import department picker just stays empty
      }
    })();
    return () => { mounted = false; };
  }, []);

  // Routed here directly as its own page (e.g. /expenses-budget/ledger), so the
  // top-level tab bar is hidden and the tab is locked to the URL segment.
  const { section: routeSection } = useParams<{ section?: string }>();
  const isDedicatedRoute = Boolean(routeSection && ['estimated', 'extra', 'ledger'].includes(routeSection));
  const [activeTab, setActiveTab] = useState(isDedicatedRoute ? routeSection! : 'estimated');
  useEffect(() => {
    if (isDedicatedRoute) {
      setActiveTab(routeSection!);
      return;
    }
    const tab = new URLSearchParams(location.search).get('tab');
    if (tab && ['estimated', 'extra', 'ledger'].includes(tab)) setActiveTab(tab);
  }, [location.search, isDedicatedRoute, routeSection]);
  const [showExportModal, setShowExportModal] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [deptFilter, setDeptFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('all');

  const [viewingBudget, setViewingBudget] = useState<Budget | null>(null);
  const [viewingExpense, setViewingExpense] = useState<any>(null);
  const [viewingExtra, setViewingExtra] = useState<ExtraBudget | null>(null);
  const [viewingInvoice, setViewingInvoice] = useState<any>(null);
  const [rejectingRequest, setRejectingRequest] = useState<any>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [showApproveConfirm, setShowApproveConfirm] = useState<any>(null);
  const [isSavingDecision, setIsSavingDecision] = useState(false);
  const [temporaryFounderOverride, setTemporaryFounderOverride] = useState(false);
  const [departments, setDepartments] = useState<string[]>([]);
  const [allWorkspaceDepartments, setAllWorkspaceDepartments] = useState<string[]>([]);
  const [isUpdatingExpense, setIsUpdatingExpense] = useState(false);
  const [showHistoricalImport, setShowHistoricalImport] = useState(false);
  const [historicalDepartment, setHistoricalDepartment] = useState('');
  const [historicalFY, setHistoricalFY] = useState('');
  const [historicalFile, setHistoricalFile] = useState<File | null>(null);
  const [isImportingHistorical, setIsImportingHistorical] = useState(false);

  const [estimatedBudgets, setEstimatedBudgets] = useState<Budget[]>([]);
  const [extraBudgets, setExtraBudgets] = useState<ExtraBudget[]>([]);
  const [ledger, setLedger] = useState<LedgerEntry[]>([]);

  const workspacePreferences = useWorkspacePreferences();
  const { isReadOnly } = useReadOnlySession();
  const formatCurrency = useCallback(
    (val: number) => formatWorkspaceCurrency(Number(val || 0), workspacePreferences.currency, { maximumFractionDigits: 0 }),
    [workspacePreferences.currency],
  );

  /* ── Resolve linked expense for expense detail view ── */

  const linkedViewingBudget = viewingBudget;
  const resolveLinkedForExpense = (expense: any = {}) => {
    return resolveLinkedExpenseForPayment(expense, linkedViewingBudget, estimatedBudgets);
  };

  const openExpenseDetails = (expense: any = {}, month: any = {}, expenseIndex: number | null = null, department = '') => {
    const linkedExpense = resolveLinkedForExpense(expense);
    const merged = mergeExpenseWithLinkedVendorData(expense, linkedExpense);
    setViewingExpense({
      ...merged,
      monthKey: expense.monthKey || month.monthKey || '',
      month: expense.month || month.month || '',
      monthTitle: expense.monthTitle || month.title || '',
      department: expense.department || department || viewingBudget?.department || '',
      expenseLabel: expense.expenseLabel || (Number.isInteger(expenseIndex) ? `Expense ${(expenseIndex as number) + 1}` : ''),
      workspaceId: expense.workspaceId || (viewingBudget as any)?.workspaceId || '',
    });
  };
  const closeExpenseDetails = () => setViewingExpense(null);

  function handleMarkPaidForExpense(expenseOverride: any = null) {
    const targetExpense = expenseOverride || viewingExpense;
    if (!targetExpense?.id) { toast.error('Expense details are missing.'); return; }
    if (!targetExpense?.monthKey) { toast.error('Month information is missing for this expense.'); return; }
    setIsUpdatingExpense(true);
    (async () => {
      try {
        const department = targetExpense.department || viewingBudget?.department || '';
        let planId = targetExpense.planId || targetExpense.plan_id || '';
        let expenseKey = targetExpense.expenseKey || '';

        if (!planId || !expenseKey) {
          const snapshotPayload = await fetchSnapshotForScope(selectedFY);
          const departmentPlan = getDepartmentFinancePlan(snapshotPayload, department);
          planId = planId || departmentPlan?._id || '';
          const targetMonthKey = normalizeLookupKey(targetExpense.monthKey);
          const sourceMonth = (Array.isArray(departmentPlan?.monthlyPlan) ? departmentPlan.monthlyPlan : [])
            .find((month: any) => normalizeLookupKey(month?.monthKey || month?.month || '') === targetMonthKey);
          const sourceExpenses = Array.isArray(sourceMonth?.expenses) ? sourceMonth.expenses : [];
          const targetId = normalizeLookupKey(targetExpense.id);
          const targetVendorId = normalizeLookupKey(targetExpense.vendorId);
          // Try an exact expenseKey match across the whole month first. Only fall
          // back to matching by vendorId (ambiguous when two expenses share a
          // vendor) if no expense in the month actually carries that expenseKey —
          // otherwise an earlier expense from the same vendor wins the match
          // before the correct one is ever checked.
          const matchedExpense =
            (targetId && sourceExpenses.find((exp: any) => normalizeLookupKey(exp?.expenseKey) === targetId)) ||
            (targetVendorId && sourceExpenses.find((exp: any) => normalizeLookupKey(exp?.vendorId) === targetVendorId)) ||
            undefined;
          expenseKey = expenseKey || matchedExpense?.expenseKey || '';
          planId = planId || matchedExpense?.planId || '';
        }

        if (!planId || !expenseKey) {
          toast.error('Could not resolve this expense record. Please refresh and try again.');
          return;
        }

        const nextActualAmount = Number(targetExpense.actualAmount || 0) > 0
          ? Number(targetExpense.actualAmount || 0)
          : getBudgetExpenseAmount(targetExpense);
        const targetWorkspaceId = unitScope === 'all' ? targetExpense.workspaceId : (unitScope !== 'current' ? unitScope : undefined);
        const response = await updateMonthlyExpenseStatus({
          planId,
          expenseKey,
          paymentStatus: 'Paid',
          actualAmount: nextActualAmount,
          ...(targetWorkspaceId ? { workspaceId: targetWorkspaceId } : {}),
        });
        const responseExpense = response || {};
        const nextPaymentStatus = responseExpense.paymentStatus || 'Payment Done - Invoice Pending';
        setViewingExpense((current: any) => current && current.id === targetExpense.id ? {
          ...current,
          paymentStatus: nextPaymentStatus,
          status: 'Paid',
          actualAmount: Number(responseExpense.actualAmount || nextActualAmount),
        } : current);
        setViewingBudget((current: Budget | null) => {
          if (!current || !Array.isArray(current.monthlyBreakdown)) return current;
          const nextMonthlyBreakdown = current.monthlyBreakdown.map((month: MonthlyBreakdown) => {
            const normalizedMonthKey = String(month?.monthKey || month?.month || '').trim().toLowerCase();
            const tgtMonthKey = String(targetExpense.monthKey || '').trim().toLowerCase();
            if (!normalizedMonthKey || normalizedMonthKey !== tgtMonthKey) return month;
            const patchExpense = (exp: any = {}) => {
              if (String(exp?.id || '') !== String(targetExpense.id || '')) return exp;
              const patchedActualAmount = Number(responseExpense.actualAmount || nextActualAmount);
              const patchedProjectedAmount = getBudgetExpenseAmount(exp);
              return { ...exp, actualAmount: patchedActualAmount, paymentStatus: nextPaymentStatus, status: 'Paid', savings: Math.max(0, patchedProjectedAmount - patchedActualAmount) };
            };
            const nextExpenses = Array.isArray(month?.expenses) ? month.expenses.map(patchExpense) : [];
            const nextExtraExpenses = Array.isArray(month?.extraExpenses) ? month.extraExpenses.map(patchExpense) : [];
            const nextActualSpent = [...nextExpenses, ...nextExtraExpenses].reduce((sum: number, exp: any) => sum + Number(exp?.actualAmount || 0), 0);
            const nextProjectedBudget = Number(month?.projectedBudget ?? month?.amount ?? 0);
            return { ...month, expenses: nextExpenses, extraExpenses: nextExtraExpenses, actualSpent: nextActualSpent, savings: Math.max(0, nextProjectedBudget - nextActualSpent) };
          });
          return { ...current, monthlyBreakdown: nextMonthlyBreakdown, used: getBudgetUsedAmount({ ...current, monthlyBreakdown: nextMonthlyBreakdown }), actualSpent: getBudgetUsedAmount({ ...current, monthlyBreakdown: nextMonthlyBreakdown }) };
        });
        window.dispatchEvent(new Event('finance:snapshot-updated'));
        toast.success('Expense marked as paid.');
      } catch (error: any) {
        toast.error(error?.message || 'Failed to mark expense as paid.');
      } finally {
        setIsUpdatingExpense(false);
      }
    })();
  }

  /* ── Syncing expense history ── */

  const syncExpenseHistoryFromPayload = (payload: any = {}, enrichedAnnualRequests: any[] = []) => {
    const expenseHistory = buildExpenseHistoryFromAnnualRequests(enrichedAnnualRequests);
    if (expenseHistory.length > 0) { setLedger(expenseHistory); return; }
    const departmentFinanceHistory = buildExpenseHistoryFromDepartmentPlans(Array.isArray(payload.departmentFinance) ? payload.departmentFinance : []);
    if (departmentFinanceHistory.length > 0) { setLedger(departmentFinanceHistory); return; }
    if (Array.isArray(payload.deptTransactions)) { setLedger(payload.deptTransactions.map(mapTransactionToLedger)); return; }
    setLedger([]);
  };

  /* ── Derived data ── */

  // Sub-tab-style status filters, scoped per tab since each tab has its own
  // status vocabulary — mirrors the founder's Approval Center filter row.
  const ESTIMATED_STATUS_FILTERS = [
    { key: 'all', label: 'All' },
    { key: 'pending review', label: 'Pending Review' },
    { key: 'changes requested', label: 'Changes Requested' },
    { key: 'active', label: 'Approved' },
    { key: 'rejected', label: 'Rejected' },
  ];
  const EXTRA_STATUS_FILTERS = [
    { key: 'all', label: 'All' },
    { key: 'pending review', label: 'Pending Review' },
    { key: 'changes requested', label: 'Changes Requested' },
    { key: 'approved', label: 'Approved' },
    { key: 'rejected', label: 'Rejected' },
  ];
  const LEDGER_STATUS_FILTERS = [
    { key: 'all', label: 'All' },
    { key: 'planned', label: 'Planned' },
    { key: 'payment pending', label: 'Payment Pending' },
    { key: 'payment done - invoice pending', label: 'Payment Done' },
    { key: 'invoice shared', label: 'Invoice Shared' },
  ];
  const activeStatusFilterOptions = activeTab === 'estimated'
    ? ESTIMATED_STATUS_FILTERS
    : activeTab === 'extra'
      ? EXTRA_STATUS_FILTERS
      : LEDGER_STATUS_FILTERS;

  const visibleEstimatedBudgets = estimatedBudgets.filter((budget) => {
    const matchesDept = deptFilter === 'All' || budget.department === deptFilter;
    const matchesStatus = statusFilter === 'all' || String(budget.status || '').toLowerCase() === statusFilter;
    const query = searchQuery.trim().toLowerCase();
    const matchesSearch = !query || [budget.department, budget.details].filter(Boolean).join(' ').toLowerCase().includes(query);
    return matchesDept && matchesStatus && matchesSearch;
  });
  const visibleExtraBudgets = extraBudgets.filter((extra) => {
    const matchesDept = deptFilter === 'All' || extra.department === deptFilter;
    const matchesStatus = statusFilter === 'all' || String(extra.status || '').toLowerCase() === statusFilter;
    const query = searchQuery.trim().toLowerCase();
    const matchesSearch = !query || [extra.department, extra.title, extra.details].filter(Boolean).join(' ').toLowerCase().includes(query);
    return matchesDept && matchesStatus && matchesSearch;
  });
  const visibleLedger = ledger.filter((entry) => {
    const haystack = [entry.department, entry.vendor, entry.item, entry.invoice, entry.invoiceNumber, entry.monthTitle, entry.month]
      .filter(Boolean).join(' ').toLowerCase();
    const matchesStatus = statusFilter === 'all' || String(entry.paymentStatus || entry.status || '').trim().toLowerCase() === statusFilter;
    // `ledger` is already curated by shouldIncludeExpenseInLedger (paid history
    // + pending-payment queue); here we only apply the user's view filters.
    return (deptFilter === 'All' || entry.department === deptFilter) && matchesStatus && haystack.includes(searchQuery.trim().toLowerCase());
  });

  const statCards = useMemo(() => {
    switch (activeTab) {
      case 'estimated': {
        const approvedAnnualBudget = estimatedBudgets
          .filter(b => b.status === 'Active')
          .reduce((acc, curr) => acc + curr.approved, 0);
        const approvedExtraBudget = extraBudgets
          .filter(b => b.status === 'Approved')
          .reduce((acc, curr) => acc + curr.approved, 0);
        const totalAvailableBudget = approvedAnnualBudget + approvedExtraBudget;
        const pendingApprovals = estimatedBudgets.filter(b => b.status === 'Pending Review').length;
        return [
          { key: 'annual-approved', label: 'Approved Annual Budget', value: formatCurrency(approvedAnnualBudget), isCurrency: true, icon: PieChart },
          { key: 'extra-approved', label: 'Approved Extra Budget', value: formatCurrency(approvedExtraBudget), isCurrency: true, icon: TrendingUp },
          { key: 'available', label: 'Total Available Budget', value: formatCurrency(totalAvailableBudget), isCurrency: true, icon: Wallet },
          { key: 'pending', label: 'Pending Approvals', value: String(pendingApprovals), icon: AlertCircle },
        ];
      }
      case 'extra': {
        const totalExtra = extraBudgets.length;
        const approvedExtra = extraBudgets.filter(b => b.status === 'Approved').length;
        const pendingExtra = extraBudgets.filter(b => b.status === 'Pending Review').length;
        const rejectedExtra = extraBudgets.filter(b => b.status === 'Rejected').length;
        return [
          { key: 'total', label: 'Total Requests', value: String(totalExtra), icon: AlertCircle },
          { key: 'approved', label: 'Approved', value: String(approvedExtra), icon: CheckCircle2 },
          { key: 'pending', label: 'Pending', value: String(pendingExtra), icon: Clock },
          { key: 'rejected', label: 'Rejected', value: String(rejectedExtra), icon: XCircle },
        ];
      }
      case 'ledger': {
        const totalEntries = ledger.length;
        const totalSpend = ledger.reduce((s, e) => s + e.amount, 0);
        const pendingInvoices = ledger.filter((entry) => !entry.invoice).length;
        const paidEntries = ledger.filter((entry) => isPaidLikeStatus(entry.status)).length;
        return [
          { key: 'entries', label: 'Total Entries', value: String(totalEntries), icon: Receipt },
          { key: 'spend', label: 'Total Spend', value: formatCurrency(totalSpend), isCurrency: true, icon: TrendingDown },
          { key: 'pendingInv', label: 'Invoice Pending', value: String(pendingInvoices), icon: FileWarning },
          { key: 'paid', label: 'Paid', value: String(paidEntries), icon: CheckCircle2 },
        ];
      }
      default:
        return [];
    }
  }, [activeTab, estimatedBudgets, extraBudgets, ledger, formatCurrency]);

  const activeFinanceReportLabel =
    activeTab === 'extra' ? 'Extra Budget Requests' : activeTab === 'ledger' ? 'Expense History' : 'Projected Budget';

  /* ── Approval / Rejection handlers ── */

  const handleApproveEstimated = (req: Budget) => {
    if (isSavingDecision) return;
    setIsSavingDecision(true);
    applyFinanceApprovalDecision('annual', req.id, {
      status: 'Approved',
      fiscalYear: selectedFY,
      temporaryFounderOverride,
      ...(scopeWorkspaceIdFor(req) ? { workspaceId: scopeWorkspaceIdFor(req) } : {}),
    })
      .then(async () => {
        const payload = await fetchSnapshotForScope(selectedFY);
        const enrichedAnnualRequests = Array.isArray(payload.annualRequests)
          ? payload.annualRequests.map((request: any) => enrichAnnualRequestWithDepartmentPlan(request, getDepartmentFinancePlan(payload, request?.department || '')))
          : [];
        setEstimatedBudgets(enrichedAnnualRequests.map(mapAnnualRequestToBudget));
        setExtraBudgets(Array.isArray(payload.extraRequests) ? payload.extraRequests.map(mapExtraRequestToBudget) : []);
        syncExpenseHistoryFromPayload(payload, enrichedAnnualRequests);
        toast.success(temporaryFounderOverride
          ? `Annual budget approved with temporary Founder override for ${req.department}.`
          : `Estimated annual budget approved for ${req.department}.`);
        setTemporaryFounderOverride(false);
        setViewingBudget(null);
        setShowApproveConfirm(null);
      })
      .catch((error: any) => { toast.error(error?.message || 'Failed to approve estimated budget.'); })
      .finally(() => setIsSavingDecision(false));
  };

  const handleApproveExtra = (requestOverride?: ExtraBudget) => {
    const req = requestOverride || viewingExtra;
    if (!req?.id || isSavingDecision) return;
    setIsSavingDecision(true);
    applyFinanceApprovalDecision('extra', req.id, {
      status: 'Approved',
      fiscalYear: selectedFY,
      temporaryFounderOverride,
      ...(scopeWorkspaceIdFor(req) ? { workspaceId: scopeWorkspaceIdFor(req) } : {}),
    })
      .then(async () => {
        const payload = await fetchSnapshotForScope(selectedFY);
        const enrichedAnnualRequests = Array.isArray(payload.annualRequests)
          ? payload.annualRequests.map((request: any) => enrichAnnualRequestWithDepartmentPlan(request, getDepartmentFinancePlan(payload, request?.department || '')))
          : [];
        setEstimatedBudgets(enrichedAnnualRequests.map(mapAnnualRequestToBudget));
        setExtraBudgets(Array.isArray(payload.extraRequests) ? payload.extraRequests.map(mapExtraRequestToBudget) : []);
        syncExpenseHistoryFromPayload(payload, enrichedAnnualRequests);
        toast.success(temporaryFounderOverride
          ? `Extra budget approved with temporary Founder override for ${req.department}.`
          : `Extra budget approved for ${req.department}.`);
        setTemporaryFounderOverride(false);
        setViewingExtra(null);
        setShowApproveConfirm(null);
      })
      .catch((error: any) => { toast.error(error?.message || 'Failed to approve extra budget.'); })
      .finally(() => setIsSavingDecision(false));
  };

  const handleRejectConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectingRequest || isSavingDecision) return;
    setIsSavingDecision(true);
    const decision = rejectingRequest.decisionAction === 'Discuss' ? 'Discuss' : 'Rejected';
    if (rejectingRequest.modalType === 'estimated') {
      try {
        await applyFinanceApprovalDecision('annual', rejectingRequest.id, { status: decision, fiscalYear: selectedFY, note: rejectReason.trim(), ...(scopeWorkspaceIdFor(rejectingRequest) ? { workspaceId: scopeWorkspaceIdFor(rejectingRequest) } : {}) });
        const payload = await fetchSnapshotForScope(selectedFY);
        const enrichedAnnualRequests = Array.isArray(payload.annualRequests)
          ? payload.annualRequests.map((request: any) => enrichAnnualRequestWithDepartmentPlan(request, getDepartmentFinancePlan(payload, request?.department || '')))
          : [];
        setEstimatedBudgets(enrichedAnnualRequests.map(mapAnnualRequestToBudget));
        setExtraBudgets(Array.isArray(payload.extraRequests) ? payload.extraRequests.map(mapExtraRequestToBudget) : []);
        syncExpenseHistoryFromPayload(payload, enrichedAnnualRequests);
        toast.success(decision === 'Discuss' ? `Changes requested from ${rejectingRequest.department}.` : `Request rejected for ${rejectingRequest.department}.`);
        setRejectingRequest(null);
        setRejectReason('');
      } catch (error: any) { toast.error(error?.message || 'Failed to reject annual budget.'); } finally { setIsSavingDecision(false); }
    } else if (rejectingRequest.modalType === 'extra') {
      try {
        await applyFinanceApprovalDecision('extra', rejectingRequest.id, { status: decision, fiscalYear: selectedFY, note: rejectReason.trim(), ...(scopeWorkspaceIdFor(rejectingRequest) ? { workspaceId: scopeWorkspaceIdFor(rejectingRequest) } : {}) });
        const payload = await fetchSnapshotForScope(selectedFY);
        const enrichedAnnualRequests = Array.isArray(payload.annualRequests)
          ? payload.annualRequests.map((request: any) => enrichAnnualRequestWithDepartmentPlan(request, getDepartmentFinancePlan(payload, request?.department || '')))
          : [];
        setEstimatedBudgets(enrichedAnnualRequests.map(mapAnnualRequestToBudget));
        setExtraBudgets(Array.isArray(payload.extraRequests) ? payload.extraRequests.map(mapExtraRequestToBudget) : []);
        syncExpenseHistoryFromPayload(payload, enrichedAnnualRequests);
        toast.success(decision === 'Discuss' ? `Changes requested from ${rejectingRequest.department}.` : `Request rejected for ${rejectingRequest.department}.`);
        setRejectingRequest(null);
        setRejectReason('');
      } catch (error: any) { toast.error(error?.message || 'Failed to reject extra budget.'); } finally { setIsSavingDecision(false); }
    } else {
      toast.success(`Request rejected for ${rejectingRequest.department}.`);
      setRejectingRequest(null);
      setRejectReason('');
      setIsSavingDecision(false);
    }
  };

  /* ── Historical import (Founder/Finance only): finalized past-year records ── */

  const historicalFYOptions = fiscalYearOptions.slice(0, Math.max(0, fiscalYearOptions.indexOf(DEFAULT_FISCAL_YEAR)));

  const handleHistoricalImport = async () => {
    if (!historicalDepartment || !historicalFY) { toast.error('Select the department and fiscal year.'); return; }
    if (!historicalFile) { toast.error('Attach the historical budget file (.xlsx / .csv).'); return; }
    setIsImportingHistorical(true);
    try {
      const data = await historicalFile.arrayBuffer();
      const workbook = XLSX.read(data, { type: 'array', cellDates: true });
      const sheet = workbook.Sheets[workbook.SheetNames[0]];
      if (!sheet) { toast.error('Could not read the first sheet of the file.'); return; }
      const records = XLSX.utils.sheet_to_json<Record<string, any>>(sheet, { defval: '' }).map((row) => {
        const normalized: Record<string, any> = {};
        Object.keys(row).forEach((key) => { normalized[String(key).trim()] = row[key]; });
        return normalized;
      });
      if (records.length === 0) { toast.error('The file has no data rows.'); return; }
      await importFinanceSnapshot({ historical: true, department: historicalDepartment, fiscalYear: historicalFY, records });
      toast.success(`Historical budget imported for ${historicalDepartment} (${historicalFY}).`);
      setShowHistoricalImport(false);
      setHistoricalFile(null);
      window.dispatchEvent(new Event('finance:snapshot-updated'));
    } catch (error: any) {
      toast.error(error?.response?.data?.message || error?.message || 'Failed to import historical budget.');
    } finally {
      setIsImportingHistorical(false);
    }
  };

  const handleDownloadHistoricalTemplate = () => {
    const headers = [['Month', 'Month Key', 'Budget Title', 'Expense Title', 'Description', 'Projected Amount', 'Actual Amount', 'Due Date', 'Payment Status', 'Invoice Number']];
    const worksheet = XLSX.utils.aoa_to_sheet(headers);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Historical Import');
    XLSX.writeFile(workbook, 'historical-budget-template.xlsx');
  };

  /* ── Export handler ── */

  const handleExportActiveFinanceReport = async ({ format, dataWindow, period, reportMonth, dateFrom, dateTo }: ExportParams) => {
    const reportFormat = String(format).toLowerCase() === 'excel' ? 'Excel' : 'PDF';
    const fiscalYearLabel = selectedFY || DEFAULT_FISCAL_YEAR;
    const exportPeriodLabel = period || `${fiscalYearLabel} Projected Budget`;
    const periodEstimatedBudgets = visibleEstimatedBudgets
      .map((budget) => ({
        ...budget,
        monthlyBreakdown: Array.isArray(budget.monthlyBreakdown)
          ? budget.monthlyBreakdown.filter((month: MonthlyBreakdown) => isMonthInExportPeriod(
              (month as any).monthKey || month.month || month.title,
              selectedFY,
              { dateFrom, dateTo },
            ))
          : [],
      }))
      .filter((budget) => budget.monthlyBreakdown.length > 0);
    const periodExtraBudgets = visibleExtraBudgets.filter((request) => {
      const value = (request as any).date || (request as any).createdAt || (request as any).monthKey || request.month;
      return /\d{4}/.test(String(value || ''))
        ? isDateInExportPeriod(value, { dateFrom, dateTo })
        : isMonthInExportPeriod(value, selectedFY, { dateFrom, dateTo });
    });
    const periodLedger = visibleLedger.filter((entry) => {
      const value = (entry as any).date || (entry as any).createdAt || (entry as any).monthKey || entry.monthTitle || entry.month;
      return /\d{4}/.test(String(value || ''))
        ? isDateInExportPeriod(value, { dateFrom, dateTo })
        : isMonthInExportPeriod(value, selectedFY, { dateFrom, dateTo });
    });

    const reportConfigByTab: Record<string, any> = {
      estimated: {
        title: `Finance - Projected Budget - ${fiscalYearLabel}`,
        period: `${exportPeriodLabel} Projected Budget`,
        description: `Projected budget report for ${exportPeriodLabel}, including monthly expense plans and vendor details.`,
        sourceRef: 'finance-project-budget',
        reportRows: buildProjectedBudgetReportRows(periodEstimatedBudgets, selectedFY, deptFilter, formatCurrency),
        monthlyData: periodEstimatedBudgets.flatMap((budget) =>
          Array.isArray(budget.monthlyBreakdown)
            ? budget.monthlyBreakdown.map((month: MonthlyBreakdown) => ({ month: month.month || month.title || '', metric: `${budget.department || 'Department'} projected`, value: formatCurrency(month.projectedBudget ?? month.amount ?? month.projectedTotal ?? 0) }))
            : []
        ),
        hasData: periodEstimatedBudgets.length > 0,
      },
      extra: {
        title: `Finance - Extra Budget Requests - ${fiscalYearLabel}`,
        period: `${exportPeriodLabel} Extra Requests`,
        description: `Extra budget request report for ${exportPeriodLabel}, including approval flow and reason details.`,
        sourceRef: 'finance-extra-budget-requests',
        reportRows: buildExtraBudgetReportRows(periodExtraBudgets, selectedFY, deptFilter, formatCurrency),
        monthlyData: periodExtraBudgets.map((request) => ({ month: request.month || request.date || '', metric: request.department || 'Extra Request', value: formatCurrency(request.requested || 0) })),
        hasData: periodExtraBudgets.length > 0,
      },
      ledger: {
        title: `Finance - Expense History - ${fiscalYearLabel}`,
        period: `${exportPeriodLabel} Expense History`,
        description: `Expense history report for ${exportPeriodLabel}, including vendor, invoice, and payment details.`,
        sourceRef: 'finance-expense-history',
        reportRows: buildExpenseHistoryReportRows(periodLedger, selectedFY, deptFilter, searchQuery, formatCurrency),
        monthlyData: periodLedger.map((entry) => ({ month: entry.monthTitle || entry.month || '', metric: entry.department || 'Expense', value: formatCurrency(entry.amount || 0) })),
        hasData: periodLedger.length > 0,
      },
    };

    const selectedReport = reportConfigByTab[activeTab] || reportConfigByTab.estimated;
    if (!selectedReport.hasData) {
      toast.error(`There is no ${activeFinanceReportLabel.toLowerCase()} data to export for ${exportPeriodLabel}.`);
      return;
    }

    try {
      const response = await createReport({
        title: selectedReport.title,
        department: 'Finance',
        category: 'Financial',
        dataWindow,
        reportMonth,
        period: selectedReport.period,
        generatedBy: currentUserName,
        format: reportFormat,
        description: selectedReport.description,
        sourceType: 'custom',
        sourceRef: selectedReport.sourceRef,
        reportRows: selectedReport.reportRows,
        monthlyData: selectedReport.monthlyData,
      });
      await downloadReportFile(response?.data?.download?.url, { openInNewTab: false });
      window.dispatchEvent(new Event('reports:refresh'));
      toast.success(`${reportFormat} finance report downloaded and saved to Reports.`);
    } catch (exportError: any) {
      toast.error(exportError?.message || `Failed to export ${activeFinanceReportLabel.toLowerCase()}.`);
    }
  };

  const getStatusBadge = (status: string) => {
    const value = String(status || '');
    const pill = (cls: string, pulse = false) => (
      <span className={`px-2 py-1 ${cls} border rounded-md text-[9px] sm:text-[10px] font-pmedium uppercase tracking-wider${pulse ? ' animate-pulse' : ''}`}>{status}</span>
    );
    // Completed / success states first so e.g. "Payment Done - Invoice Pending"
    // reads as paid rather than pending.
    if (/paid|done|shared|active|approved|uploaded/i.test(value))
      return pill('bg-green-50 text-green-700 border-green-200');
    if (/rejected|failed|cancelled|over budget/i.test(value))
      return pill('bg-red-50 text-red-700 border-red-200');
    if (/planned|upcoming|draft/i.test(value))
      return pill('bg-blue-50 text-blue-700 border-blue-200');
    if (/pending|awaiting|discuss/i.test(value))
      return pill('bg-amber-50 text-amber-700 border-amber-200', true);
    return pill('bg-slate-50 text-slate-600 border-slate-200');
  };

  if (!hasLoadedFinanceSnapshot && isLoadingFinance) return <TablePageSkeleton rows={6} columns={6} />;

  return (
    <div className="p-2 lg:p-2.5 min-h-full text-[#0F172A] font-sans text-[12px]">
      <PageFrame>
        <div className="flex flex-col gap-4">

          {/* ── Header ── */}
          <div className="flex flex-col md:flex-row justify-between items-start md:items-end gap-1.5">
            <div>
              <h2 className="text-title font-pmedium text-primary uppercase flex items-center gap-1.5">
                {isDedicatedRoute ? EXPENSES_BUDGET_SECTION_META[routeSection!].title : 'Expenses & Budget'}
              </h2>
              <p className="text-xs font-pmedium text-slate-500 mt-1">
                {isDedicatedRoute ? EXPENSES_BUDGET_SECTION_META[routeSection!].subtitle : 'Core Module | Budget planning & expense tracking'}
              </p>
            </div>
            <div className="flex items-center gap-2 sm:gap-3 flex-wrap">
              {isFounder && (
                <UnitScopeSelector value={unitScope} onChange={setUnitScope} />
              )}
              <div className="flex items-center gap-2 bg-white border border-slate-200 px-4 py-2.5 rounded-xl shadow-sm">
                <Calendar size={18} className="text-[#2563EB]" />
                <select
                  value={selectedFY}
                  onChange={(e) => setSelectedFY(e.target.value)}
                  className="bg-transparent font-pmedium text-[#0F172A] outline-none cursor-pointer border-none text-xs"
                >
                  {fiscalYearOptions.map((year: string) => (
                    <option key={year} value={year}>{year}{year === DEFAULT_FISCAL_YEAR ? ' (Default)' : ''}</option>
                  ))}
                </select>
              </div>
              <ReportExportButton onClick={() => setShowExportModal(true)} />
                              <button
                                type="button"
                                onClick={() => setShowHistoricalImport(true)}
                                className="group relative p-2.5 rounded-xl bg-white border border-slate-200/60 hover:bg-blue-50 hover:border-blue-200 text-slate-500 transition-all active:scale-95 shadow-sm"
                                title="Upload a historical (already closed) budget for records"
                              >
                                <History size={16} className="text-blue-500" />
                                <span className="absolute -bottom-0.5 left-1/2 -translate-x-1/2 translate-y-full text-[8px] font-pmedium whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity bg-blue-500 text-white px-1.5 py-0.5 rounded">HISTORICAL</span>
                              </button>
            </div>
          </div>

          {errorMessage && (
            <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-pmedium text-rose-700 flex items-center justify-between gap-4">
              <span>{errorMessage}</span>
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="px-3 py-1.5 rounded-lg bg-white border border-rose-200 text-rose-700 text-[10px] font-pmedium uppercase tracking-wider"
              >
                Retry
              </button>
            </div>
          )}

          {isLoadingFinance && (
            <div className="h-1 overflow-hidden rounded-full bg-blue-100" aria-live="polite" aria-label="Refreshing finance snapshot">
              <div className="h-full w-1/3 rounded-full bg-[#2563EB] animate-pulse" />
              <span className="sr-only">Refreshing finance snapshot</span>
            </div>
          )}

          {/* ── Pill Tabs (DESIGN.md: pill-style with blue active bg) — only when reached without a dedicated section route ── */}
          {!isDedicatedRoute && (
            <div className="mb-3 flex flex-wrap gap-1.5 rounded-2xl border border-slate-100 bg-white p-1 shadow-sm">
              {[
                { key: "estimated", label: "PROJECTED ANNUAL BUDGET" },
                { key: "extra", label: "EXTRA BUDGET REQUESTS" },
                { key: "ledger", label: "EXPENSE HISTORY & INVOICES" },
              ].map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => { setActiveTab(tab.key); setStatusFilter('all'); }}
                  className={`flex-1 rounded-xl px-4 py-2 text-[10px] font-pmedium uppercase tracking-widest transition-all ${
                    activeTab === tab.key
                      ? "bg-[#2563EB] text-white shadow-sm"
                      : "text-slate-500 hover:bg-slate-50 hover:text-slate-900"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          )}

          {/* ── Stat Cards (DESIGN.md: border-l-4 accent per card, tab-aware) ── */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-3 shrink-0">
            {statCards.map((card, idx) => {
              const Icon = card.icon;
              const borderColors = ['', 'border-l-4 border-l-amber-500', 'border-l-4 border-l-blue-500', 'border-l-4 border-l-emerald-500'];
              const iconClasses = ['bg-slate-50 text-slate-600', 'bg-amber-50 text-amber-600', 'bg-blue-50 text-blue-600', 'bg-emerald-50 text-emerald-600'];
              const labelColors = ['text-slate-400', 'text-amber-600', 'text-blue-600', 'text-emerald-600'];
              return (
                <div key={card.key} className={`bg-white p-5 rounded-[2rem] border border-slate-100 shadow-sm flex justify-between items-center transition-all hover:shadow-md ${borderColors[idx] || ''}`}>
                  <div className="min-w-0">
                    <p className={`text-[10px] font-pmedium ${labelColors[idx] || 'text-slate-400'} uppercase tracking-widest mb-1`}>{card.label}</p>
                    <p className={`text-[15px] font-pmedium ${card.isCurrency ? 'text-blue-600' : 'text-slate-900'}`}>{card.value}</p>
                  </div>
                  <div className={`p-2 rounded-2xl ${iconClasses[idx] || 'bg-slate-50 text-slate-600'} shrink-0`}>
                    <Icon size={16} />
                  </div>
                </div>
              );
            })}
          </div>

          {/* ── Data Panel ── */}
          <div className="bg-white/80 backdrop-blur-md rounded-2xl border border-slate-100 shadow-sm overflow-hidden flex flex-col min-h-[500px]">
            {/* Data panel header row */}
            <div className="p-3 sm:p-4 lg:p-5 border-b border-slate-100/60 flex flex-col xl:flex-row xl:items-center gap-3 bg-slate-50/50">
              <div className="flex flex-1 items-center gap-1.5 overflow-x-auto [&::-webkit-scrollbar]:hidden">
                {activeStatusFilterOptions.map((pill) => (
                  <button
                    key={pill.key}
                    type="button"
                    onClick={() => setStatusFilter(pill.key)}
                    className={`px-3 py-1.5 rounded-lg text-[11px] sm:text-[12px] font-pmedium whitespace-nowrap transition-all ${
                      statusFilter === pill.key
                        ? 'bg-[#2563EB] text-white shadow-sm shadow-blue-200'
                        : 'bg-slate-100/70 text-slate-500 hover:bg-slate-200/70 hover:text-slate-700'
                    }`}
                  >
                    {pill.label}
                  </button>
                ))}
              </div>
              <div className="flex flex-wrap items-center gap-3 w-full xl:w-auto shrink-0">
                <select
                  className="w-full sm:w-36 px-4 py-2.5 bg-white border border-slate-200 rounded-xl text-[11px] font-pmedium text-slate-700 outline-none cursor-pointer"
                  value={deptFilter}
                  onChange={(e) => setDeptFilter(e.target.value)}
                >
                  <option>All</option>
                  {departments.map((d: string) => <option key={d} value={d}>{d}</option>)}
                </select>
                <div className="relative min-w-[200px] flex-1 sm:w-64 sm:flex-none">
                  <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
                  <input
                    type="text"
                    placeholder="Search..."
                    className="w-full pl-10 pr-4 py-2.5 bg-white border border-slate-200 rounded-xl text-xs font-pmedium outline-none focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/20"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                  />
                </div>
              </div>
            </div>

            {/* Content */}
            <div className="overflow-x-auto flex-1">
              <table className="w-full text-left min-w-[960px]">

                {activeTab === 'estimated' && (
                  <>
                    <thead className="bg-slate-50/50 text-[10px] font-pmedium text-slate-500 uppercase tracking-widest border-b border-slate-100/60">
                      <tr>
                        <th className="px-6 py-5">Date & ID</th>
                        <th className="px-6 py-5">Dept</th>
                        <th className="px-6 py-5">Amount</th>
                        <th className="px-6 py-5 hidden sm:table-cell">Usage</th>
                        <th className="px-6 py-5 text-center">Status</th>
                        <th className="px-6 py-5 text-center">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100/60">
                      {visibleEstimatedBudgets.map((budget) => {
                        const usagePercent = budget.status === 'Active' && budget.approved > 0
                          ? Math.min(((budget.used || 0) / budget.approved) * 100, 100)
                          : 0;
                        return (
                          <tr key={budget.id} className="hover:bg-blue-50/30 transition-all">
                            <td className="px-6 py-5 space-y-0.5">
                              {/* <p className="text-[9px] sm:text-[10px] font-pmedium text-blue-600 uppercase">{budget.id}</p> */}
                              <p className="text-[10px] sm:text-xs font-pmedium text-slate-500">{budget.date}</p>
                            </td>
                            <td className="px-6 py-5">
                              <p className="font-pmedium text-slate-900 text-xs sm:text-sm flex items-center gap-1 sm:gap-2"><Building2 size={12} className="sm:w-3.5 sm:h-3.5 text-slate-400" /> {budget.department}</p>
                            </td>
                            <td className="px-6 py-5 font-pmedium text-slate-900 text-xs sm:text-sm">
                              {budget.status === 'Active' ? formatCurrency(budget.approved) : formatCurrency(budget.requested)}
                            </td>
                            <td className="px-6 py-5 hidden sm:table-cell">
                              {budget.status === 'Active' ? (
                                <>
                                  <div className="w-full bg-slate-100 rounded-full h-1.5 sm:h-2 overflow-hidden">
                                    <div className={`h-full rounded-full ${usagePercent > 85 ? 'bg-red-500' : 'bg-green-500'}`} style={{ width: `${usagePercent}%` }}></div>
                                  </div>
                                  <p className="text-[9px] font-pmedium text-slate-500 mt-1">{formatCurrency(budget.used || 0)} used</p>
                                </>
                              ) : (
                                <span className="text-[9px] font-pmedium text-slate-400 uppercase">Pending</span>
                              )}
                            </td>
                            <td className="px-6 py-5 text-center">
                              <div className="flex flex-col items-center gap-1">
                                {hasApprovalProgress(budget.approvalFlow)
                                  ? <ApprovalFlowBadges flow={budget.approvalFlow} />
                                  : getStatusBadge(budget.status)}
                                {budget.isHistorical && (
                                  <span className="inline-flex px-2 py-0.5 rounded bg-slate-200 text-slate-700 text-[8px] font-pmedium uppercase tracking-wider">Historical</span>
                                )}
                              </div>
                            </td>
                            <td className="px-6 py-5">
                              <div className="flex items-center justify-center gap-1.5">
                                <button
                                  onClick={() => { setTemporaryFounderOverride(false); navigate(`/department-accesses/finance-department/expenses-budget/review/annual/${encodeURIComponent(budget.id)}`, { state: { request: budget, fiscalYear: selectedFY } }); }}
                                  className="p-2 bg-white border border-slate-200 text-slate-600 hover:bg-slate-50 hover:text-slate-900 rounded-lg transition-all shadow-sm"
                                  title="View Request"
                                >
                                  <Eye size={14} />
                                </button>
                                {isActionableForFinance(budget.approvalFlow, budget.status) && (
                                  <>
                                    <button
                                      onClick={() => { setTemporaryFounderOverride(false); setRejectReason(''); setRejectingRequest({ ...budget, modalType: 'estimated', decisionAction: 'Discuss' }); }}
                                      disabled={isReadOnly} className="p-2 bg-white border border-blue-200 text-blue-600 hover:bg-blue-50 rounded-lg transition-all shadow-sm"
                                      title="Discuss"
                                    >
                                      <MessageSquare size={14} />
                                    </button>
                                    <button
                                      onClick={() => { setTemporaryFounderOverride(false); setRejectReason(''); setRejectingRequest({ ...budget, modalType: 'estimated' }); }}
                                      disabled={isReadOnly} className="p-2 bg-white border border-red-200 text-red-600 hover:bg-red-50 rounded-lg transition-all shadow-sm"
                                      title="Reject"
                                    >
                                      <XCircle size={14} />
                                    </button>
                                    <button
                                      onClick={() => { setTemporaryFounderOverride(false); setShowApproveConfirm({ ...budget, modalType: 'estimated' }); }}
                                      disabled={isReadOnly} className="p-2 bg-green-600 border border-green-600 text-white hover:bg-green-700 rounded-lg transition-all shadow-sm"
                                      title="Approve"
                                    >
                                      <CheckCircle2 size={14} />
                                    </button>
                                  </>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                      {visibleEstimatedBudgets.length === 0 && (
                        <tr>
                          <td colSpan={6} className="px-6 py-16 text-center text-slate-400 font-pmedium">
                            No projected budget requests found.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </>
                )}

                {activeTab === 'extra' && (
                  <>
                    <thead className="bg-slate-50/50 text-[10px] font-pmedium text-slate-500 uppercase tracking-widest border-b border-slate-100/60">
                      <tr>
                        <th className="px-6 py-5">Date & ID</th>
                        <th className="px-6 py-5">Dept</th>
                        <th className="px-6 py-5">Amount</th>
                        <th className="px-6 py-5 hidden md:table-cell">Reason</th>
                        <th className="px-6 py-5 text-center">Status</th>
                        <th className="px-6 py-5 text-center">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100/60">
                      {visibleExtraBudgets.map((extra) => (
                        <tr key={extra.id} className="hover:bg-slate-50 transition-all">
                          <td className="px-6 py-5 space-y-0.5">
                            {/* <p className="text-[9px] sm:text-[10px] font-pmedium text-amber-600 uppercase">{extra.id}</p> */}
                            <p className="text-[10px] sm:text-xs font-pmedium text-slate-500">{extra.date}</p>
                          </td>
                          <td className="px-6 py-5">
                            <p className="font-pmedium text-slate-900 text-xs sm:text-sm flex items-center gap-1 sm:gap-2"><Building2 size={12} className="sm:w-3.5 sm:h-3.5 text-slate-400" /> {extra.department}</p>
                            <p className="mt-1 text-[10px] font-pmedium text-slate-500">{extra.title}</p>
                          </td>
                          <td className="px-6 py-5 font-pmedium text-slate-900 text-xs sm:text-sm">{formatCurrency(extra.requested)}</td>
                          <td className="px-6 py-5 hidden md:table-cell">
                            <p className="text-xs font-pmedium text-slate-600 truncate max-w-[200px]">{extra.details}</p>
                          </td>
                          <td className="px-6 py-5 text-center">
                            {hasApprovalProgress(extra.approvalFlow)
                              ? <ApprovalFlowBadges flow={extra.approvalFlow} />
                              : getStatusBadge(extra.status)}
                          </td>
                          <td className="px-6 py-5">
                            <div className="flex items-center justify-center gap-1.5">
                              <button
                                onClick={() => { setTemporaryFounderOverride(false); setViewingExtra(extra); }}
                                className="p-2 bg-white border border-slate-200 text-slate-600 hover:bg-slate-50 hover:text-slate-900 rounded-lg transition-all shadow-sm"
                                title="View Request"
                              >
                                <Eye size={14} />
                              </button>
                              {isActionableForFinance(extra.approvalFlow, extra.status) && (
                                <>
                                  <button
                                    onClick={() => { setTemporaryFounderOverride(false); setRejectReason(''); setRejectingRequest({ ...extra, modalType: 'extra', decisionAction: 'Discuss' }); }}
                                    disabled={isReadOnly} className="p-2 bg-white border border-blue-200 text-blue-600 hover:bg-blue-50 rounded-lg transition-all shadow-sm"
                                    title="Discuss"
                                  >
                                    <MessageSquare size={14} />
                                  </button>
                                  <button
                                    onClick={() => { setTemporaryFounderOverride(false); setRejectReason(''); setRejectingRequest({ ...extra, modalType: 'extra' }); }}
                                    disabled={isReadOnly} className="p-2 bg-white border border-red-200 text-red-600 hover:bg-red-50 rounded-lg transition-all shadow-sm"
                                    title="Reject"
                                  >
                                    <XCircle size={14} />
                                  </button>
                                  <button
                                    onClick={() => { setTemporaryFounderOverride(false); setShowApproveConfirm({ ...extra, modalType: 'extra' }); }}
                                    disabled={isReadOnly} className="p-2 bg-green-600 border border-green-600 text-white hover:bg-green-700 rounded-lg transition-all shadow-sm"
                                    title="Approve"
                                  >
                                    <CheckCircle2 size={14} />
                                  </button>
                                </>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                      {visibleExtraBudgets.length === 0 && (
                        <tr>
                            <td colSpan={6} className="px-6 py-16 text-center text-slate-400 font-pmedium">
                              No extra budget requests found.
                            </td>
                        </tr>
                      )}
                    </tbody>
                  </>
                )}

                {activeTab === 'ledger' && (
                  <>
                    <thead className="bg-slate-50/50 text-[10px] font-pmedium text-slate-500 uppercase tracking-widest border-b border-slate-100/60">
                      <tr>
                        <th className="px-6 py-5">Date</th>
                        <th className="px-6 py-5">Month</th>
                        <th className="px-6 py-5">Department</th>
                        <th className="px-6 py-5">Vendor</th>
                        <th className="px-6 py-5 hidden md:table-cell">Item</th>
                        <th className="px-6 py-5">Amount</th>
                        <th className="px-6 py-5 text-center">Status</th>
                        <th className="px-6 py-5 text-center">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100/60">
                      {visibleLedger.map((log) => (
                        <tr key={log.id} className="hover:bg-slate-50 transition-all">
                          <td className="px-6 py-5">
                            <p className="text-[10px] sm:text-xs font-pmedium text-slate-900 flex items-center gap-1">
                              <CheckCircle2 size={10} className="sm:w-3 sm:h-3 text-green-500 shrink-0" />
                              <span className="leading-snug">{log.paidDate || '—'}</span>
                            </p>
                          </td>
                          <td className="px-6 py-5">
                            <p className="font-pmedium text-slate-700 text-xs sm:text-sm flex items-center gap-1"><Calendar size={10} className="sm:w-3 sm:h-3 text-slate-400" /> {log.monthTitle || log.month || '—'}</p>
                          </td>
                          <td className="px-6 py-5">
                            <p className="font-pmedium text-slate-900 text-xs sm:text-sm flex items-center gap-1"><Building2 size={10} className="sm:w-3 sm:h-3 text-slate-400" /> {log.department}</p>
                          </td>
                          <td className="px-6 py-5">
                            <p className="font-pmedium text-slate-700 text-xs sm:text-sm flex items-center gap-1"><UserPlus size={10} className="sm:w-3 sm:h-3 text-slate-400" /> {log.vendor}</p>
                          </td>
                          <td className="px-6 py-5 hidden md:table-cell">
                            <p className="font-pmedium text-slate-800 text-xs truncate max-w-[150px]">{log.item}</p>
                          </td>
                          <td className="px-6 py-5 font-pmedium text-red-600 text-xs sm:text-sm">-{formatCurrency(log.amount)}</td>
                          <td className="px-6 py-5 text-center">
                            {getStatusBadge(formatFinancePaymentStatus(log.paymentStatus || log.status, 'Planned'))}
                          </td>
                          <td className="px-6 py-5">
                            <div className="flex items-center justify-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => setViewingExpense(log)}
                                className="p-2 bg-white border border-slate-200 text-slate-600 hover:bg-slate-50 hover:text-slate-900 rounded-lg transition-all shadow-sm"
                                title="View Details"
                              >
                                <Eye size={14} />
                              </button>
                              {canMarkExpenseAsPaid(log) && (
                                <button
                                  type="button"
                                  onClick={() => handleMarkPaidForExpense(log)}
                                  disabled={isUpdatingExpense}
                                  className="p-2 bg-white border border-emerald-200 text-emerald-600 hover:bg-emerald-50 rounded-lg transition-all shadow-sm disabled:opacity-50"
                                  title="Mark Paid"
                                >
                                  <CheckCircle2 size={14} />
                                </button>
                              )}
                              {log.invoiceUrl ? (
                                <button
                                  type="button"
                                  onClick={() => window.open(log.invoiceUrl, '_blank', 'noopener,noreferrer')}
                                  className="p-2 bg-white border border-indigo-200 text-indigo-600 hover:bg-indigo-50 rounded-lg transition-all shadow-sm"
                                  title="View Invoice"
                                >
                                  <FileText size={14} />
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  disabled
                                  className="p-2 bg-white border border-slate-200 text-slate-300 rounded-lg shadow-sm cursor-not-allowed"
                                  title="No invoice uploaded"
                                >
                                  <FileText size={14} />
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                      {visibleLedger.length === 0 && (
                        <tr>
                          <td colSpan={8} className="px-6 py-16 text-center text-slate-400 font-pmedium">
                            No expense history found.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </>
                )}

              </table>
            </div>
          </div>
        </div>
      </PageFrame>

      {/* ── View Budget Modal ── */}
      {viewingBudget && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-6 bg-[#0F172A]/80 backdrop-blur-sm">
          <div className="bg-white rounded-2xl sm:rounded-[2rem] w-full sm:w-[95vw] max-w-[1500px] shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
            <div className="px-6 sm:px-8 py-5 bg-slate-900 border-b border-slate-800 flex justify-between items-start shrink-0">
              <div>
                <span className="px-2 py-0.5 rounded border text-[9px] font-pmedium uppercase tracking-widest bg-blue-500/20 text-blue-300 border-blue-400/30 mb-2 inline-block">
                  Annual Budget Request
                </span>
                <h2 className="text-xl sm:text-2xl font-pmedium text-white flex items-center gap-2 mt-1">
                  <PieChart size={20} /> Budget Review
                </h2>
                <p className="text-[10px] font-pmedium text-slate-400 uppercase mt-0.5">REF: {viewingBudget.requestKey || viewingBudget.id} • Revision {Number(viewingBudget.revision || 1)}</p>
              </div>
              <button onClick={() => setViewingBudget(null)} className="w-9 h-9 bg-white/10 rounded-full flex items-center justify-center text-slate-300 hover:text-white hover:bg-red-500 transition-all">
                <X size={16} />
              </button>
            </div>

            <div className="overflow-y-auto flex-1 bg-[#F8FAFC]">
              <div className="px-6 sm:px-8 py-5 grid grid-cols-2 sm:grid-cols-4 gap-4 border-b border-slate-100 bg-white">
                <div className="rounded-2xl border border-slate-100 bg-slate-50 p-4 sm:p-5 flex flex-col gap-1">
                  <p className="text-[9px] font-pmedium uppercase tracking-widest text-slate-400">Department</p>
                  <p className="text-sm sm:text-base font-pmedium text-slate-900 flex items-center gap-1.5 mt-0.5">
                    <Building2 size={14} className="text-[#2563EB] shrink-0" /> {viewingBudget.department}
                  </p>
                </div>
                <div className="rounded-2xl border border-blue-100 bg-blue-50 p-4 sm:p-5 flex flex-col gap-1">
                  <p className="text-[9px] font-pmedium uppercase tracking-widest text-blue-600">Total Requested</p>
                  <p className="text-xl sm:text-2xl font-pmedium text-blue-900 mt-0.5">{formatCurrency(viewingBudget.requested)}</p>
                </div>
                <div className="rounded-2xl border border-slate-100 bg-slate-50 p-4 sm:p-5 flex flex-col gap-1">
                  <p className="text-[9px] font-pmedium uppercase tracking-widest text-slate-400">Submitted By</p>
                  <p className="text-sm font-pmedium text-slate-900 mt-0.5">{viewingBudget.submittedByName || 'Dept. Manager'}</p>
                  <p className="text-[10px] font-pmedium text-slate-400">{viewingBudget.date}</p>
                </div>
                <div className="rounded-2xl border border-slate-100 bg-slate-50 p-4 sm:p-5 flex flex-col gap-1">
                  <p className="text-[9px] font-pmedium uppercase tracking-widest text-slate-400">Status</p>
                  <span className={`mt-1.5 inline-flex px-2.5 py-1 rounded-lg text-[9px] font-pmedium uppercase tracking-widest w-fit ${viewingBudget.status === 'Active' ? 'bg-green-50 text-green-700 border border-green-200' : viewingBudget.status === 'Rejected' ? 'bg-red-50 text-red-700 border border-red-200' : 'bg-amber-50 text-amber-700 border border-amber-200'}`}>{viewingBudget.status}</span>
                </div>
              </div>

              <div className="px-6 sm:px-8 py-4 border-b border-slate-100 bg-white">
                <p className="text-[9px] font-pmedium uppercase tracking-widest text-slate-400 mb-1.5 flex items-center gap-1.5">
                  <FileText size={11} /> Business Justification
                </p>
                <p className="text-xs sm:text-sm font-pmedium text-slate-700 leading-relaxed">
                  {viewingBudget.details || 'No additional justification provided.'}
                </p>
              </div>

              <div className="px-4 sm:px-8 py-6">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between mb-4">
                  <h4 className="text-[10px] sm:text-xs font-pmedium text-slate-900 uppercase tracking-widest flex items-center gap-2">
                    <Calendar size={13} className="text-[#2563EB]" /> Monthly Expense Plan
                    {Array.isArray(viewingBudget.monthlyBreakdown) && (
                      <span className="ml-1 text-slate-400 font-pmedium normal-case tracking-normal">
                        ({viewingBudget.monthlyBreakdown.length} months)
                      </span>
                    )}
                  </h4>
                  {viewingBudget.status === 'Pending Review' && (
                    <span className="text-[9px] font-pmedium uppercase tracking-widest text-amber-700 bg-amber-50 border border-amber-200 px-3 py-1.5 rounded-lg">
                      Vendor & payment details unlock after approval
                    </span>
                  )}
                </div>

                <div className="max-w-full overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                  <div className="overflow-x-auto">
                    <table className="w-full table-fixed text-left" style={{ minWidth: viewingBudget.status === 'Active' ? '1410px' : '1050px' }}>
                      <thead className="sticky top-0 z-10">
                        <tr className="border-b border-slate-200 bg-slate-50">
                          <th className="w-[290px] px-4 py-3.5 text-[9px] font-pmedium uppercase tracking-widest text-slate-500">Expense</th>
                          <th className="px-4 py-3.5 text-[9px] font-pmedium uppercase tracking-widest text-slate-500">Description</th>
                          <th className="w-[130px] px-4 py-3.5 text-right text-[9px] font-pmedium uppercase tracking-widest text-slate-500">Projected</th>
                          <th className="w-[130px] px-4 py-3.5 text-right text-[9px] font-pmedium uppercase tracking-widest text-slate-500">Actual</th>
                          <th className="w-[120px] px-4 py-3.5 text-[9px] font-pmedium uppercase tracking-widest text-slate-500">Due</th>
                          {viewingBudget.status === 'Active' && <>
                            <th className="w-[220px] px-4 py-3.5 text-[9px] font-pmedium uppercase tracking-widest text-slate-500">Vendor</th>
                            <th className="w-[160px] px-4 py-3.5 text-[9px] font-pmedium uppercase tracking-widest text-slate-500">Payment</th>
                            <th className="w-[160px] px-4 py-3.5 text-[9px] font-pmedium uppercase tracking-widest text-slate-500">Invoice</th>
                          </>}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {Array.isArray(viewingBudget.monthlyBreakdown) && viewingBudget.monthlyBreakdown.length > 0 ? (
                          viewingBudget.monthlyBreakdown.map((m: MonthlyBreakdown, mIdx: number) => {
                            const expenses = Array.isArray(m.expenses) ? m.expenses : [];
                            const extraExpenses = Array.isArray(m.extraExpenses) ? m.extraExpenses : [];
                            const allExpenses = [...expenses, ...extraExpenses.map((e: any) => ({ ...e, _isExtra: true }))];
                            const projected = Number(m.projectedBudget ?? m.amount ?? 0);
                            const actual = Number(m.actualSpent ?? 0);
                            const colSpan = viewingBudget.status === 'Active' ? 8 : 5;
                            return (
                              <React.Fragment key={mIdx}>
                                <tr className="border-y border-blue-100 bg-blue-50/80">
                                  <td colSpan={colSpan} className="px-4 py-3">
                                    <div className="flex flex-wrap items-center justify-between gap-3">
                                      <span className="flex min-w-0 items-center gap-2 text-[11px] font-pmedium uppercase tracking-widest text-slate-900">
                                        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-white text-[#2563EB] shadow-sm">
                                          <Calendar size={13} />
                                        </span>
                                        {m.month}{m.title ? ` — ${m.title}` : ''}
                                      </span>
                                      <div className="flex flex-wrap items-center gap-2">
                                        <span className="rounded-full border border-blue-200 bg-white px-2.5 py-1 text-[10px] font-pmedium text-slate-700">
                                          Projected <span className="text-[#2563EB]">{formatCurrency(projected)}</span>
                                        </span>
                                        {viewingBudget.status === 'Active' && actual > 0 && (
                                          <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[10px] font-pmedium text-emerald-700">
                                            Used {formatCurrency(actual)}
                                          </span>
                                        )}
                                        <span className="rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[9px] font-pmedium uppercase tracking-widest text-slate-500">
                                          {expenses.filter((e: any) => String(e.expenseTag || '').toLowerCase() !== 'add-on').length} planned
                                        </span>
                                        {(() => {
                                          const approvedExtra = getApprovedExtraForMonth(viewingBudget.department, m.monthKey || m.month);
                                          if (approvedExtra <= 0) return null;
                                          const allocated = Number((m as any).allocatedBudget ?? m.projectedTotal ?? m.projectedBudget ?? m.amount ?? 0);
                                          const extraUsed = Math.max(0, actual - allocated);
                                          return (
                                            <span className="rounded-full border border-blue-200 bg-blue-50 px-2.5 py-1 text-[9px] font-pmedium uppercase tracking-widest text-blue-700">
                                              +{formatCurrency(approvedExtra)} extra • used {formatCurrency(extraUsed)}
                                            </span>
                                          );
                                        })()}
                                      </div>
                                    </div>
                                  </td>
                                </tr>
                                  {(() => {
                                    const visibleExpenses = allExpenses.filter((e: any) => {
                                      const tag = String(e.expenseTag || '').toLowerCase();
                                      if (tag !== 'add-on') return true;
                                      // Approved extras surface as sanctioned lines.
                                      return getApprovedExtraForMonth(viewingBudget.department, m.monthKey || m.month) > 0;
                                    });
                                    return visibleExpenses.length > 0 ? visibleExpenses.map((expense: any, eIdx: number) => (
                                  <tr key={eIdx} className={`border-b border-slate-100 transition-colors hover:bg-blue-50/40 ${expense._isExtra ? 'bg-amber-50/40' : 'bg-white'}`}>
                                    <td className="px-4 py-4 align-top">
                                      <div className="flex items-start gap-2">
                                        {expense._isExtra && (
                                          <span className="mt-0.5 shrink-0 rounded-md border border-amber-200 bg-amber-100 px-1.5 py-0.5 text-[8px] font-pmedium uppercase tracking-widest text-amber-700">Extra</span>
                                        )}
                                        <div className="min-w-0 flex-1">
                                          <div className="flex min-w-0 flex-wrap items-start justify-between gap-3">
                                            <p className="min-w-0 break-words text-xs font-pmedium leading-snug text-slate-900 sm:text-sm">{expense.expenseLabel || expense.title || `Expense ${eIdx + 1}`}</p>
                                            <div className="flex shrink-0 items-center gap-2">
                                              {(() => {
                                                const over = Number(expense.actualAmount ?? expense.actualSpent ?? 0) - Number(expense.projectedAmount ?? getBudgetExpenseAmount(expense));
                                                if (over > 0.009) {
                                                  const approvedExtra = getApprovedExtraForMonth(viewingBudget.department, m.monthKey || m.month);
                                                  if (approvedExtra + 0.009 >= over) {
                                                    return (
                                                      <span className="inline-flex shrink-0 items-center rounded-full border border-blue-200 bg-blue-50 px-2 py-0.5 text-[8px] font-pmedium uppercase tracking-widest text-blue-700">
                                                        {formatCurrency(over)} via extra budget
                                                      </span>
                                                    );
                                                  }
                                                }
                                                return null;
                                              })()}
                                              <button
                                                type="button"
                                                onClick={() => openExpenseDetails(expense, m, eIdx, viewingBudget.department)}
                                                className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-blue-200 bg-white px-2 py-1 text-[9px] font-pmedium uppercase tracking-widest text-blue-700 shadow-sm transition-colors hover:bg-blue-50"
                                              >
                                                <Eye size={11} /> Details
                                              </button>
                                            </div>
                                          </div>
                                        </div>
                                      </div>
                                      {expense.vendorName ? (
                                        <div className="mt-2 inline-flex max-w-full items-center gap-1.5 whitespace-normal rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[9px] font-pmedium uppercase tracking-widest text-slate-600">
                                          Vendor: {expense.vendorName}
                                        </div>
                                      ) : null}
                                    </td>
                                    <td className="px-4 py-4 align-top">
                                      <p className="break-words text-[11px] font-pmedium leading-relaxed text-slate-500 sm:text-xs">{getBudgetExpenseDetails(expense) || '—'}</p>
                                    </td>
                                    <td className="px-4 py-4 text-right align-top">
                                      {(() => {
                                        const currentProjection = Number(expense.projectedAmount ?? getBudgetExpenseAmount(expense));
                                        const approvedIncrease = extraBudgets
                                          .filter((request) =>
                                            String(request?.status || '').toLowerCase() === 'approved' &&
                                            String(request?.type || '').toLowerCase() === 'increase' &&
                                            String(request?.appliedExpenseId || '') === String(expense?._id || expense?.id || ''))
                                          .reduce((sum, request) => sum + Number(request?.requested || request?.approved || 0), 0);
                                        if (approvedIncrease <= 0) {
                                          return <p className="whitespace-nowrap text-xs font-pmedium text-[#2563EB] sm:text-sm">{formatCurrency(currentProjection)}</p>;
                                        }
                                        const originalProjection = Math.max(0, currentProjection - approvedIncrease);
                                        return (
                                          <div title={`Current projection: ${formatCurrency(currentProjection)}`}>
                                            <p className="whitespace-nowrap text-xs font-pmedium text-slate-700 sm:text-sm">
                                              {formatCurrency(originalProjection)} <span className="text-[#2563EB]">+ {formatCurrency(approvedIncrease)}</span>
                                            </p>
                                            <span className="mt-1 inline-flex rounded-full border border-blue-200 bg-blue-50 px-2 py-0.5 text-[8px] font-pmedium uppercase tracking-widest text-blue-700">Projection Increased</span>
                                          </div>
                                        );
                                      })()}
                                    </td>
                                    <td className="px-4 py-4 text-right align-top">
                                      {(() => {
                                        const actualAmount = Number(expense.actualAmount ?? expense.actualSpent ?? 0);
                                        const currentProjection = Number(expense.projectedAmount ?? getBudgetExpenseAmount(expense));
                                        return (
                                          <p className={`whitespace-nowrap text-xs font-pmedium sm:text-sm ${actualAmount > currentProjection ? 'text-rose-600' : actualAmount > 0 ? 'text-emerald-600' : 'text-slate-400'}`}>
                                            {formatCurrency(actualAmount)}
                                          </p>
                                        );
                                      })()}
                                    </td>
                                    <td className="px-4 py-4 align-top">
                                      <p className="text-xs font-pmedium text-slate-600">{expense.dueDate ? formatDateLabel(expense.dueDate) : '—'}</p>
                                    </td>
                                    {viewingBudget.status === 'Active' && <>
                                      <td className="px-4 py-4 align-top">
                                        {expense.vendorName ? (
                                          <div className="min-w-0">
                                            <p className="break-words text-xs font-pmedium text-slate-900">{expense.vendorName}</p>
                                            {expense.vendorContact && <p className="mt-0.5 break-words text-[10px] font-pmedium text-slate-400">{expense.vendorContact}</p>}
                                            {(expense.poId || expense.vendorId) && <p className="mt-0.5 break-words text-[9px] font-pmedium uppercase tracking-wider text-blue-600">PO: {expense.poId || expense.vendorId}</p>}
                                          </div>
                                        ) : (
                                          <span className="text-[9px] font-pmedium uppercase tracking-widest text-slate-300">Not Assigned</span>
                                        )}
                                      </td>
                                      <td className="px-4 py-4 align-top">
                                        <span className={`inline-flex whitespace-normal px-2.5 py-1 rounded-lg text-[9px] font-pmedium uppercase tracking-widest ${(expense.paymentStatus || '').includes('Done') || (expense.paymentStatus || '').includes('Paid') ? 'bg-green-50 text-green-700 border border-green-200' : (expense.paymentStatus || '').includes('Invoice') ? 'bg-blue-50 text-blue-700 border border-blue-200' : (expense.paymentStatus || '').includes('Pending') ? 'bg-orange-50 text-orange-700 border border-orange-200' : 'bg-amber-50 text-amber-700 border border-amber-200'}`}>
                                          {formatFinancePaymentStatus(expense.paymentStatus)}
                                        </span>
                                      </td>
                                      <td className="px-4 py-4 align-top">
                                        {(() => {
                                          const legacyInvoiceUrl = expense.invoiceUrl || expense.invoiceFile || '';
                                          const invoices = Array.isArray(expense.invoices) && expense.invoices.length > 0
                                            ? expense.invoices
                                            : (expense.invoiceNumber || legacyInvoiceUrl
                                              ? [{ invoiceNumber: expense.invoiceNumber, amount: expense.invoiceAmount, invoiceUrl: legacyInvoiceUrl }]
                                              : []);
                                          if (invoices.length === 0) {
                                            return <span className="text-[9px] font-pmedium uppercase tracking-widest text-slate-300">No Invoice</span>;
                                          }
                                          return (
                                            <div className="space-y-2">
                                              <p className="text-[9px] font-pmedium uppercase tracking-widest text-slate-400">
                                                {invoices.length} invoice{invoices.length === 1 ? '' : 's'}
                                              </p>
                                              {invoices.map((invoice: any, invoiceIndex: number) => {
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
                                          );
                                        })()}
                                      </td>
                                    </>}
                                  </tr>
                                  )) : (
                                   <tr className="bg-white">
                                     <td colSpan={colSpan} className="px-4 py-5 text-center text-[11px] font-pmedium text-slate-400">
                                       No expenses listed for this month.
                                     </td>
                                     </tr>
                                   );
                                 })()}
                              </React.Fragment>
                            );
                          })
                        ) : (
                          <tr>
                            <td colSpan={viewingBudget.status === 'Active' ? 8 : 5} className="px-4 py-12 text-center text-sm font-pmedium text-slate-400">
                              No monthly breakdown has been submitted for this request.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            </div>

            {(() => {
              const overall = String(viewingBudget.status || '').toLowerCase();
              const myDecision = getMyApprovalDecision(viewingBudget.approvalFlow);
              const founderAlreadyApproved = String(viewingBudget.approvalFlow?.owner?.status || '').toLowerCase() === 'approved';
              if (!myDecision && overall === 'pending review') {
                return (
                  <div className="px-6 sm:px-8 py-5 bg-white border-t border-slate-100 shrink-0">
                    {!founderAlreadyApproved && (
                      <label className="mb-4 flex cursor-pointer items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-amber-900">
                        <input type="checkbox" checked={temporaryFounderOverride} onChange={(event) => setTemporaryFounderOverride(event.target.checked)} className="mt-0.5 h-4 w-4 accent-amber-600" />
                        <span><span className="block text-[11px] font-pmedium">Temporary Override Budget Request</span><span className="mt-0.5 block text-[9px] font-pmedium text-amber-700">Approves both Founder and Finance steps under your user ID and records an audit warning.</span></span>
                      </label>
                    )}
                    <div className="flex gap-3 sm:gap-4">
                      <button onClick={() => { setTemporaryFounderOverride(false); setRejectReason(''); setRejectingRequest({ ...viewingBudget, modalType: 'estimated', decisionAction: 'Discuss' }); setViewingExpense(null); setViewingBudget(null); }} disabled={isReadOnly} className="flex-1 py-3.5 bg-white border-2 border-blue-200 text-blue-600 rounded-xl font-pmedium hover:bg-blue-50 transition-all text-xs sm:text-sm flex items-center justify-center gap-2"><MessageSquare size={14} /> REQUEST CHANGES</button>
                      <button onClick={() => { setTemporaryFounderOverride(false); setRejectingRequest({ ...viewingBudget, modalType: 'estimated' }); setViewingExpense(null); setViewingBudget(null); }} disabled={isReadOnly} className="flex-1 py-3.5 bg-white border-2 border-red-200 text-red-600 rounded-xl font-pmedium hover:bg-red-50 transition-all text-xs sm:text-sm flex items-center justify-center gap-2"><XCircle size={14} /> REJECT REQUEST</button>
                      <button onClick={() => handleApproveEstimated(viewingBudget)} disabled={isReadOnly} className="flex-[2] py-3.5 bg-green-600 text-white rounded-xl font-pmedium shadow-lg shadow-green-200 hover:bg-green-700 transition-all text-xs sm:text-sm flex items-center justify-center gap-2">APPROVE BUDGET <CheckCircle2 size={14} /></button>
                    </div>
                  </div>
                );
              }
              if (myDecision) {
                return (
                  <div className="px-6 sm:px-8 py-4 bg-emerald-50/60 border-t border-slate-100 flex items-center justify-between gap-3 shrink-0">
                    <span className="flex items-center gap-2 text-[11px] font-pmedium uppercase tracking-wider text-emerald-700">
                      <CheckCircle2 size={14} /> You have already {myDecision} this request.
                    </span>
                    <button onClick={() => { setViewingExpense(null); setViewingBudget(null); }} className="px-8 py-3.5 bg-slate-100 text-slate-700 rounded-xl font-pmedium hover:bg-slate-200 transition-all text-sm">CLOSE</button>
                  </div>
                );
              }
              return (
                <div className="px-6 sm:px-8 py-5 bg-white border-t border-slate-100 flex justify-end shrink-0">
                  <button onClick={() => { setViewingExpense(null); setViewingBudget(null); }} className="px-8 py-3.5 bg-slate-100 text-slate-700 rounded-xl font-pmedium hover:bg-slate-200 transition-all text-sm">CLOSE</button>
                </div>
              );
            })()}
          </div>
        </div>
      )}

      {/* ── View Expense Modal ── */}
      {viewingExpense && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-[#0F172A]/80 backdrop-blur-md" onClick={closeExpenseDetails}>
          <div className="flex max-h-[90vh] w-full max-w-lg sm:max-w-2xl flex-col overflow-hidden rounded-[1.75rem] bg-white shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 bg-slate-50 px-6 py-5 shrink-0">
              <div className="min-w-0">
                <p className="text-[10px] font-pmedium text-blue-600 uppercase tracking-widest">{viewingExpense.monthTitle || viewingExpense.month || 'Expense'}</p>
                <h2 className="text-lg font-pmedium text-slate-900 flex items-center gap-2 mt-1"> {viewingExpense.expenseLabel || viewingExpense.title || 'Expense Details'}</h2>
                <p className="text-[11px] font-pmedium text-slate-500 mt-2 max-w-2xl">{viewingExpense.description || 'No description provided.'}</p>
              </div>
              <button onClick={closeExpenseDetails} className="shrink-0 rounded-full bg-white p-2 text-slate-500 shadow-sm transition-transform hover:scale-110" aria-label="Close">
                <X size={18} />
              </button>
            </div>

            <div className="flex-1 space-y-5 overflow-y-auto p-6">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                  <p className="flex items-center gap-1.5 text-[9px] font-pmedium uppercase tracking-widest text-slate-400"><Building2 size={12} /> Department</p>
                  <p className="mt-1 text-sm font-pmedium text-slate-900 truncate">{viewingExpense.department || 'Unassigned'}</p>
                </div>
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                  <p className="flex items-center gap-1.5 text-[9px] font-pmedium uppercase tracking-widest text-slate-400"><Calendar size={12} /> Month</p>
                  <p className="mt-1 text-sm font-pmedium text-slate-900 truncate">{viewingExpense.monthTitle || viewingExpense.month || 'Unknown'}</p>
                </div>
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                  <p className="flex items-center gap-1.5 text-[9px] font-pmedium uppercase tracking-widest text-slate-400"><FileText size={12} /> Line Item</p>
                  <p className="mt-1 text-sm font-pmedium text-slate-900 truncate">{viewingExpense.expenseLabel || viewingExpense.title || 'Expense 1'}</p>
                </div>
                <div className="rounded-xl border border-blue-100 bg-blue-50 p-4">
                  <p className="flex items-center gap-1.5 text-[9px] font-pmedium uppercase tracking-widest text-blue-600"><DollarSign size={12} /> Projected</p>
                  <p className="mt-1 text-lg font-pmedium text-slate-900">{formatCurrency(viewingExpense.projectedAmount || 0)}</p>
                </div>
                <div className="rounded-xl border border-emerald-100 bg-emerald-50 p-4">
                  <p className="flex items-center gap-1.5 text-[9px] font-pmedium uppercase tracking-widest text-emerald-600"><TrendingUp size={12} /> Actual</p>
                  <p className="mt-1 text-lg font-pmedium text-slate-900">{formatCurrency(viewingExpense.actualAmount || 0)}</p>
                </div>
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                  <p className="flex items-center gap-1.5 text-[9px] font-pmedium uppercase tracking-widest text-slate-400"><CheckCircle2 size={12} /> Status</p>
                  <p className="mt-1 text-sm font-pmedium text-slate-900 truncate">{formatFinancePaymentStatus(viewingExpense.paymentStatus)}</p>
                </div>
              </div>

              {(() => {
                const vendorFields = [
                  { label: 'Name', value: viewingExpense.vendorName },
                  { label: 'Contact Person', value: viewingExpense.vendorContactPerson },
                  { label: 'Phone', value: viewingExpense.vendorPhone },
                  { label: 'Email', value: viewingExpense.vendorEmail, span: true },
                  { label: 'GSTIN', value: viewingExpense.vendorGstin },
                  { label: 'Bank Details', value: viewingExpense.vendorBankName && viewingExpense.vendorAccountNumber ? `${viewingExpense.vendorBankName} • ${viewingExpense.vendorAccountNumber}` : viewingExpense.vendorBankName || viewingExpense.vendorAccountNumber },
                ].filter((field) => Boolean(field.value));
                return (
                  <div>
                    <p className="mb-1.5 flex items-center gap-1.5 text-[9px] font-pmedium uppercase tracking-widest text-slate-400"><UserPlus size={12} /> Vendor</p>
                    {vendorFields.length > 0 ? (
                      <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                        {vendorFields.map((field) => (
                          <div key={field.label} className={field.span ? 'sm:col-span-2' : undefined}>
                            <p className="text-[9px] font-pmedium uppercase tracking-widest text-slate-400">{field.label}</p>
                            <p className="mt-0.5 font-pmedium text-slate-900 break-words">{field.value}</p>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs font-pmedium text-slate-400">No vendor assigned to this expense yet.</p>
                    )}
                  </div>
                );
              })()}

              <div>
                <p className="mb-1.5 flex items-center gap-1.5 text-[9px] font-pmedium uppercase tracking-widest text-slate-400"><Receipt size={12} /> Invoice</p>
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 flex flex-wrap items-center justify-between gap-3">
                  <span className="font-pmedium text-slate-900">{viewingExpense.invoiceNumber || (viewingExpense.invoiceUrl ? 'Uploaded' : 'Not uploaded')}</span>
                  <span className={`px-2.5 py-1 rounded-md text-[9px] font-pmedium uppercase tracking-widest border ${(viewingExpense.paymentStatus || '').includes('Paid') || (viewingExpense.paymentStatus || '').includes('Done') ? 'bg-green-50 text-green-700 border-green-200' : (viewingExpense.paymentStatus || '').includes('Invoice') ? 'bg-blue-50 text-blue-700 border-blue-200' : 'bg-amber-50 text-amber-700 border-amber-200'}`}>
                    {formatFinancePaymentStatus(viewingExpense.paymentStatus)}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 border-t border-slate-100 bg-slate-50 px-6 py-4">
              <button onClick={closeExpenseDetails} className="rounded-xl bg-slate-100 px-6 py-2.5 text-xs font-pmedium text-slate-700 hover:bg-slate-200 transition-all">CLOSE</button>
              {canMarkExpenseAsPaid(viewingExpense) && (
                <button
                  type="button"
                  onClick={() => handleMarkPaidForExpense(viewingExpense)}
                  disabled={isUpdatingExpense}
                  className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-6 py-2.5 text-xs font-pmedium text-white shadow-sm hover:bg-emerald-700 transition-all disabled:opacity-50"
                >
                  <CheckCircle2 size={14} />
                  {isUpdatingExpense ? 'Marking…' : 'Mark Paid'}
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ── View Extra Modal ── */}
      {viewingExtra && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-[#0F172A]/80 backdrop-blur-md" onClick={() => setViewingExtra(null)}>
          <div className="flex max-h-[90vh] w-full max-w-lg sm:max-w-2xl flex-col overflow-hidden rounded-[1.75rem] bg-white shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 bg-slate-50 px-6 py-5 shrink-0">
              <div className="min-w-0">
                <h2 className="text-lg font-pmedium text-slate-900">Extra Budget Request</h2>
                <p className="text-[10px] font-pmedium uppercase tracking-widest text-slate-400 mt-0.5">• Revision {Number(viewingExtra.revision || 1)}</p>
              </div>
              <button onClick={() => setViewingExtra(null)} className="shrink-0 rounded-full bg-white p-2 text-slate-500 shadow-sm transition-transform hover:scale-110" aria-label="Close"><X size={18} /></button>
            </div>

            <div className="flex-1 space-y-5 overflow-y-auto p-6">
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-end gap-4 pb-4 border-b border-slate-100">
                <div>
                  <p className="text-[10px] font-pmedium uppercase tracking-widest text-slate-400 mb-1">Department</p>
                  <p className="text-lg font-pmedium text-slate-900 flex items-center gap-2"><Building2 size={16} className="text-amber-500" /> {viewingExtra.department}</p>
                  <p className="mt-1 text-[10px] font-pmedium text-slate-400">Submitted by {viewingExtra.submittedByName || 'Not available'} {viewingExtra.date ? `• ${viewingExtra.date}` : ''}</p>
                </div>
                <div className="text-left sm:text-right">
                  <p className="text-[10px] font-pmedium uppercase tracking-widest text-slate-400 mb-1">Requested</p>
                  <p className="text-xl font-pmedium text-slate-900">{formatCurrency(viewingExtra.requested)}</p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                  <p className="text-[9px] font-pmedium uppercase tracking-widest text-slate-400 mb-1">Expense Title</p>
                  <p className="text-sm font-pmedium text-slate-900">{viewingExtra.title || 'Extra Budget'}</p>
                </div>
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                  <p className="text-[9px] font-pmedium uppercase tracking-widest text-slate-400 mb-1">Requested Month</p>
                  <p className="text-sm font-pmedium text-slate-900">{viewingExtra.month || viewingExtra.monthKey || '—'}</p>
                </div>
              </div>

              <div>
                <p className="text-[9px] font-pmedium uppercase tracking-widest text-slate-400 mb-1.5 flex items-center gap-1.5"><FileText size={12} /> Justification</p>
                <p className="text-xs sm:text-sm font-pmedium text-slate-600 leading-relaxed bg-slate-50 border border-slate-200 p-3 rounded-xl whitespace-pre-line">
                  {viewingExtra.details || 'No additional justification provided.'}
                </p>
              </div>

              <div>
                <p className="text-[9px] font-pmedium uppercase tracking-widest text-slate-400 mb-1.5">Approval Status</p>
                {hasApprovalProgress(viewingExtra.approvalFlow)
                  ? <ApprovalFlowBadges flow={viewingExtra.approvalFlow} />
                  : getStatusBadge(viewingExtra.status)}
              </div>
            </div>

            <div className="flex justify-end border-t border-slate-100 bg-slate-50 px-6 py-4">
              <button onClick={() => setViewingExtra(null)} className="rounded-xl bg-slate-100 px-6 py-2.5 text-xs font-pmedium text-slate-700 hover:bg-slate-200">CLOSE</button>
            </div>
          </div>
        </div>
      )}

      {/* ── View Invoice Modal ── */}
      {viewingInvoice && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-[#0F172A]/80 backdrop-blur-sm">
          <div className="bg-white rounded-2xl sm:rounded-[2.5rem] w-full max-w-sm shadow-2xl overflow-hidden flex flex-col animate-in zoom-in duration-200">
            <div className="p-4 sm:p-6 lg:p-8 bg-slate-900 text-white flex justify-between items-center shrink-0">
              <div>
                <h2 className="text-lg sm:text-xl font-pmedium flex items-center gap-2"><Receipt size={18} className="sm:w-5 sm:h-5" /> Invoice</h2>
                <p className="text-[9px] sm:text-[10px] font-pmedium text-slate-400 uppercase">{viewingInvoice.department}</p>
              </div>
              <button onClick={() => setViewingInvoice(null)} className="w-8 h-8 bg-white/20 rounded-full flex items-center justify-center hover:bg-red-500 transition-all"><X size={16} /></button>
            </div>

            <div className="p-6 sm:p-8 text-center bg-white">
              <FileText size={40} className="mx-auto text-[#2563EB] mb-4 w-10 h-10 sm:w-12 sm:h-12" />
              <p className="font-pmedium text-slate-900 mb-2 text-sm sm:text-base">{viewingInvoice.invoice}</p>
              <p className="text-[10px] sm:text-xs font-pmedium text-slate-500 mb-6">PO: {viewingInvoice.refPoId}</p>
              <button className="w-full py-3 sm:py-3.5 bg-blue-50 text-[#2563EB] border border-blue-200 rounded-xl font-pmedium text-xs sm:text-sm hover:bg-blue-100 transition-all flex items-center justify-center gap-2">
                <DownloadCloud size={14} className="sm:w-4 sm:h-4" /> DOWNLOAD
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Rejection Modal ── */}
      {rejectingRequest && (
        <div className="fixed inset-0 z-[120] flex items-center justify-center bg-[#0F172A]/80 p-4 backdrop-blur-md">
          <div className="flex max-h-[90vh] w-full max-w-sm sm:max-w-md flex-col overflow-hidden rounded-[1.75rem] bg-white shadow-2xl">
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 bg-slate-50 px-6 py-5">
              <div className="min-w-0">
                <h3 className={`text-lg font-pmedium flex items-center gap-2 ${rejectingRequest.decisionAction === 'Discuss' ? 'text-blue-600' : 'text-red-600'}`}>
                  {rejectingRequest.decisionAction === 'Discuss' ? <MessageSquare size={18} /> : <XCircle size={18} />} {rejectingRequest.decisionAction === 'Discuss' ? 'Request Changes' : 'Deny Request'}
                </h3>
                <p className="mt-0.5 text-[10px] font-pmedium uppercase tracking-widest text-slate-400">{rejectingRequest.department} Dept</p>
              </div>
              <button type="button" onClick={() => setRejectingRequest(null)} className="shrink-0 rounded-full bg-white p-2 text-slate-500 shadow-sm transition-transform hover:scale-110" aria-label="Close">
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleRejectConfirm} className="space-y-4 p-6">
              <div className="rounded-xl border border-red-100 bg-red-50 p-4">
                <p className="text-[10px] font-pmedium uppercase tracking-widest text-red-400 mb-1">Amount</p>
                <p className="text-xl font-pmedium text-red-600">{formatCurrency(rejectingRequest.requested || rejectingRequest.amount)}</p>
              </div>

              <div>
                <label className="mb-1.5 block text-[10px] font-pmedium uppercase tracking-widest text-slate-500">
                  {rejectingRequest.decisionAction === 'Discuss' ? 'Changes Required' : 'Reason for Rejection'} *
                </label>
                <textarea
                  required
                  rows={4}
                  placeholder={rejectingRequest.decisionAction === 'Discuss' ? 'Explain what the manager must revise…' : 'Explain why this request is denied…'}
                  className="w-full resize-none rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm font-pmedium text-slate-800 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                  value={rejectReason}
                  onChange={e => setRejectReason(e.target.value)}
                />
              </div>

              <div className="flex gap-3">
                <button type="button" disabled={isSavingDecision} onClick={() => setRejectingRequest(null)} className="flex-1 rounded-xl border border-slate-200 py-3 text-xs font-pmedium text-slate-600 hover:bg-slate-50 transition-all disabled:opacity-50">Cancel</button>
                <button disabled={isSavingDecision || !rejectReason.trim()} type="submit" className={`flex-1 rounded-xl py-3 text-xs font-pmedium text-white disabled:opacity-50 ${rejectingRequest.decisionAction === 'Discuss' ? 'bg-blue-600 hover:bg-blue-700' : 'bg-red-600 hover:bg-red-700'}`}>
                  {isSavingDecision ? 'Saving…' : 'Confirm'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── Approve Confirmation Modal (table-row Approve action) ── */}
      {showApproveConfirm && (
        <div className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-[#0F172A]/80 backdrop-blur-md">
          <div className="flex w-full max-w-md flex-col overflow-hidden rounded-[1.75rem] bg-white shadow-2xl">
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 bg-slate-50 px-6 py-5">
              <div className="min-w-0">
                <h3 className="text-lg font-pmedium text-green-600">Approve Budget Request</h3>
                <p className="mt-0.5 text-[10px] font-pmedium uppercase tracking-widest text-slate-400">{showApproveConfirm.department}</p>
              </div>
              <button type="button" onClick={() => { setShowApproveConfirm(null); setTemporaryFounderOverride(false); }} className="shrink-0 rounded-full bg-white p-2 text-slate-500 shadow-sm transition-transform hover:scale-110" aria-label="Close">
                <X size={18} />
              </button>
            </div>
            <div className="p-6">
              <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-amber-900">
                <AlertCircle size={16} className="mt-0.5 shrink-0" />
                <p className="text-xs font-pmedium leading-relaxed">
                  This will approve the {showApproveConfirm.modalType === 'extra' ? 'extra budget request' : 'annual budget'} of <span className="font-pmedium">{formatCurrency(showApproveConfirm.requested)}</span> for <span className="font-pmedium">{showApproveConfirm.department}</span>.
                </p>
              </div>

              {String(showApproveConfirm.approvalFlow?.owner?.status || '').toLowerCase() !== 'approved' && (
                <label className="mt-4 flex cursor-pointer items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-amber-900">
                  <input type="checkbox" checked={temporaryFounderOverride} onChange={(event) => setTemporaryFounderOverride(event.target.checked)} className="mt-0.5 h-4 w-4 accent-amber-600" />
                  <span><span className="block text-[11px] font-pmedium">Temporary Override Budget Request</span><span className="mt-0.5 block text-[9px] font-pmedium text-amber-700">Approves both Founder and Finance steps under your user ID and records an audit warning.</span></span>
                </label>
              )}

              <div className="mt-5 flex gap-3">
                <button type="button" disabled={isSavingDecision} onClick={() => { setShowApproveConfirm(null); setTemporaryFounderOverride(false); }} className="flex-1 rounded-xl border border-slate-200 py-3 text-xs font-pmedium text-slate-600 hover:bg-slate-50 transition-all disabled:opacity-50">
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={isSavingDecision}
                  onClick={() => {
                    const req = showApproveConfirm;
                    if (req.modalType === 'extra') handleApproveExtra(req as ExtraBudget);
                    else handleApproveEstimated(req as Budget);
                  }}
                  className="flex-1 rounded-xl bg-green-600 py-3 text-xs font-pmedium text-white shadow-sm hover:bg-green-700 transition-all disabled:opacity-50 flex items-center justify-center gap-2"
                >
                  {isSavingDecision ? 'Approving…' : <>Approve Budget <CheckCircle2 size={14} /></>}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── Historical Import Modal (Founder/Finance only) ── */}
      {showHistoricalImport && (
        <div className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-[#0F172A]/85 backdrop-blur-md">
          <div className="bg-white rounded-2xl sm:rounded-[2.5rem] w-full max-w-lg shadow-2xl overflow-hidden flex flex-col">
            <div className="px-6 py-5 bg-slate-900 flex justify-between items-start">
              <div>
                <span className="px-2 py-0.5 rounded border text-[9px] font-pmedium uppercase tracking-widest bg-blue-500/20 text-blue-300 border-blue-400/30 inline-block">Records Only</span>
                <h3 className="text-lg font-pmedium text-white flex items-center gap-2 mt-1"><History size={16} /> Upload Historical Budget</h3>
                <p className="text-[10px] font-pmedium text-slate-400 uppercase mt-0.5">Past fiscal years • No approval flow • Read-only record</p>
              </div>
              <button onClick={() => setShowHistoricalImport(false)} className="w-8 h-8 bg-white/10 rounded-full flex items-center justify-center text-slate-300 hover:text-white hover:bg-red-500 transition-all"><X size={14} /></button>
            </div>
            <div className="p-6 space-y-4">
              <p className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-[10px] font-pmedium text-amber-800">
                Use this only for budgets that were already approved and fully settled outside the panel. Imported records are immutable and cannot be modified later.
              </p>
              <label className="block">
                <span className="text-[10px] font-pmedium uppercase tracking-widest text-slate-500">Department *</span>
                <select value={historicalDepartment} onChange={(e) => setHistoricalDepartment(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-[12px] font-pmedium text-slate-800 outline-none focus:border-[#2563EB] focus:ring-2 focus:ring-blue-100">
                  <option value="">Select department…</option>
                  {allWorkspaceDepartments.map((d) => <option key={d} value={d}>{d}</option>)}
                </select>
              </label>
              <label className="block">
                <span className="text-[10px] font-pmedium uppercase tracking-widest text-slate-500">Fiscal Year (past only) *</span>
                <select value={historicalFY} onChange={(e) => setHistoricalFY(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-[12px] font-pmedium text-slate-800 outline-none focus:border-[#2563EB] focus:ring-2 focus:ring-blue-100">
                  <option value="">Select fiscal year…</option>
                  {historicalFYOptions.map((fy) => <option key={fy} value={fy}>{fy}</option>)}
                </select>
              </label>
              <label className="block">
                <span className="text-[10px] font-pmedium uppercase tracking-widest text-slate-500">Budget file (.xlsx / .csv) *</span>
                <input type="file" accept=".xlsx,.xls,.csv" onChange={(e) => setHistoricalFile(e.target.files?.[0] || null)} className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-[11px] font-pmedium text-slate-700 file:mr-3 file:rounded-lg file:border-0 file:bg-blue-50 file:px-3 file:py-1.5 file:text-[10px] file:font-pmedium file:uppercase file:tracking-wider file:text-blue-700" />
              </label>
              <button type="button" onClick={handleDownloadHistoricalTemplate} className="text-[10px] font-pmedium uppercase tracking-widest text-blue-600 hover:underline">Download template</button>
              <div className="flex gap-3 pt-1">
                <button type="button" onClick={() => setShowHistoricalImport(false)} className="flex-1 rounded-xl border border-slate-200 py-3 text-xs font-pmedium text-slate-600 hover:bg-slate-50 transition-all">CANCEL</button>
                <button type="button" disabled={isImportingHistorical} onClick={handleHistoricalImport} className="flex-[2] rounded-xl py-3 bg-green-600 text-white text-xs font-pmedium hover:bg-green-700 transition-all disabled:opacity-50">
                  {isImportingHistorical ? 'Importing…' : 'IMPORT RECORD'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <ExportReportModal
        isOpen={showExportModal}
        onClose={() => setShowExportModal(false)}
        title="Export Expenses & Budget Report"
        subtitle="Select format and date range to export."
        department="Finance"
        category="Financial"
        sourceRef={({ estimated: 'finance-project-budget', extra: 'finance-extra-budget-requests', ledger: 'finance-expense-history' } as Record<string, string>)[activeTab] || 'finance-project-budget'}
        reportTitle={`Expenses & Budget ${activeFinanceReportLabel} - ${selectedFY || DEFAULT_FISCAL_YEAR}`}
        defaultDataWindow="Annual"
        onExport={handleExportActiveFinanceReport}
      />
    </div>
  );
}
