import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { toast } from 'sonner';
import {
  Receipt, Building2, Calendar, CreditCard, CheckCircle2,
  XCircle, Search, FileText, ArrowRight, X, Clock, Eye,
  PieChart, Users, LayoutGrid, FileCheck, Send, Banknote, User, Download,
  ReceiptIndianRupee, Briefcase, Coins, Plus,
} from 'lucide-react';
import { TablePageSkeleton } from '@/components/ui/Skeleton';
import DatePickerField from '@/components/ui/DatePickerField';
import { createReport } from '@/services/reports';
import useWorkspacePreferences from '@/hooks/useWorkspacePreferences';
import useReadOnlySession from '@/hooks/useReadOnlySession';
import { formatWorkspaceCurrency } from '@/lib/workspaceLocalization';
import {
  getPayrollSnapshot,
  getTenantBillingSnapshot,
  generateTenantSecurityDepositInvoice,
  markTenantSecurityDepositPaid,
  processPayrollPayment,
  resetTenantSecurityDepositInvoice,
  sendTenantSecurityDepositInvoice,
  getTenantRentRecords,
  markTenantRentPaid,
  returnTenantRentProof,
  getVirtualOfficeRentRecords,
  markVirtualOfficeRentPaid,
  getFinanceIncomeLedger,
  getFinanceRevenueEntries,
  createFinanceRevenueEntry,
  confirmFinanceRevenueEntry,
  reverseFinanceRevenueEntry,
} from '@/services/finance';
import {
  generateMeetingRoomInvoice,
  getMeetingRoomBookings,
  resetMeetingRoomInvoice,
  sendMeetingRoomInvoice,
} from '@/services/meeting-room-bookings';
import { getTenantCompanies, updateTenantCompanyCreditRequest } from '@/services/tenant-companies';
import { downloadReportFile } from '@/utils/report-download';
import { getStoredUser } from '@/lib/auth-session';
import UnitScopeSelector, { type UnitScope } from '@/components/UnitScopeSelector';
import { isFounderFinanceRole } from './FinanceManagementWorkspaceDashboard';
import { DEFAULT_FISCAL_YEAR, getFiscalYearOptions, getFiscalYearStartMonth } from '@/features/finance/utils/fiscalYear';
import PageFrame from '@/components/Pages/PageFrame';
import DataTable from '@/components/page/DataTable';
import MetricCardGrid, { type MetricCard } from '@/components/page/MetricCardGrid';
import { financeShare } from './FinanceModuleDashboardShared';
import ModuleHeader from '@/components/page/ModuleHeader';
import ExportReportModal, { type ExportParams } from '@/components/ExportReportModal';
import ReportExportButton from '@/components/ReportExportButton';
import { isDateInExportPeriod } from '@/utils/export-period';
import FilterSelect from "@/components/page/FilterSelect";
import { BookingPayoutRevenue } from './BookingPayoutRevenue';

// Page header per dedicated section route — mirrors the dashboard module card titles.
const BILLING_SECTION_META: Record<string, { title: string; subtitle: string }> = {
  tenant: { title: 'Tenant Security Deposits', subtitle: 'Issue invoices and verify company security deposits.' },
  rent: { title: 'Tenant Rent', subtitle: 'Review due cycles, proofs, and rent collections.' },
  virtualOffice: { title: 'Virtual Office', subtitle: 'Track virtual-office rent and payment history.' },
  workation: { title: 'Workation Revenue', subtitle: 'Record workation packages and received revenue.' },
  alternateRevenue: { title: 'Alternate Revenue', subtitle: 'Manage café, printing, parking, and other income.' },
  bookings: { title: 'Meeting Room Bookings', subtitle: 'Generate booking invoices and track payment state.' },
  payroll: { title: 'Payroll', subtitle: 'Review salary payable and process employee payments.' },
  extraCredits: { title: 'Extra Credit Requests', subtitle: 'Invoice and verify tenant credit top-ups.' },
  history: { title: 'Transaction History', subtitle: 'Review consolidated billing and payment activity.' },
};

/* ───────────────────── Types ───────────────────── */

interface TenantRentRecord {
  id: string;
  recordId?: string;
  tenantCode?: string;
  companyName: string;
  periodKey?: string;
  periodLabel?: string;
  dueDate?: string | null;
  dueDateLabel?: string;
  amount: number;
  status: string;
  displayStatus?: string;
  isOverdue?: boolean;
  paymentProof?: { fileName?: string; fileUrl?: string; mimeType?: string; size?: string };
  transactionReference?: string;
  submittedByName?: string;
  submittedAt?: string | null;
  verifiedByName?: string;
  verifiedAt?: string | null;
  paidAt?: string | null;
  rejection?: { reason?: string; rejectedByName?: string; rejectedAt?: string | null };
  paymentWindowStart?: string | null;
  paymentWindowEnd?: string | null;
  paymentWindowLabel?: string;
  isWithinPaymentWindow?: boolean;
  canSubmitProof?: boolean;
  verifiedTotal?: number;
  submittedTotal?: number;
  remaining?: number;
  payments?: Array<{
    id: string;
    amount: number;
    taxLabel?: string;
    taxRatePercent?: number;
    taxAmount?: number;
    transactionReference?: string;
    status: string;
    proof?: { fileName?: string; fileUrl?: string; mimeType?: string; size?: string };
    receipt?: { fileName?: string; fileUrl?: string; mimeType?: string; size?: string; uploadedByName?: string; uploadedAt?: string | null };
    submittedByName?: string;
    submittedAt?: string | null;
    verifiedByName?: string;
    verifiedAt?: string | null;
    rejection?: { reason?: string; rejectedByName?: string; rejectedAt?: string | null };
  }>;
  actionHistory?: Array<{ action?: string; status?: string; note?: string; actorName?: string; at?: string }>;
}

interface VirtualOfficeRentRecord {
  id: string;
  recordCode?: string;
  clientName?: string;
  serviceName?: string;
  monthlyRent?: number;
  rentDate?: string | null;
  rentDateLabel?: string;
  rentStatus?: string;
  currentPeriod?: {
    periodStart?: string | null;
    periodEnd?: string | null;
    monthLabel?: string;
    dueDateLabel?: string;
    paidThroughLabel?: string | null;
    paidAmount?: number;
    dueAmount?: number;
    status?: string;
  } | null;
  termStart?: string | null;
  termEnd?: string | null;
  paymentRecords?: Array<{
    periodStart?: string | null;
    periodEnd?: string | null;
    monthLabel?: string;
    amount?: number;
    status?: string;
    transactionId?: string;
    paymentDate?: string | null;
    paymentMethod?: string;
    notes?: string;
    source?: string;
    taxLabel?: string;
    taxRatePercent?: number;
    taxAmount?: number;
    receipt?: { fileName?: string; fileUrl?: string; mimeType?: string; size?: string; uploadedByName?: string; uploadedAt?: string | null } | null;
  }>;
  openPeriods?: Array<{
    periodStart?: string;
    periodEnd?: string;
    monthLabel?: string;
    paidAmount?: number;
    dueAmount?: number;
    isPast?: boolean;
  }>;
  missedCount?: number;
}

interface RevenueRecord {
  id: string;
  entryCode?: string;
  source: string;
  category?: string;
  entityName?: string;
  amount: number;
  taxLabel?: string;
  taxRatePercent?: number;
  taxAmount?: number;
  totalAmount?: number;
  revenueDate?: string | null;
  revenueDateLabel?: string;
  periodKey?: string;
  periodLabel?: string;
  billingPeriodLabel?: string;
  paymentMethod?: string;
  reference?: string;
  note?: string;
  document?: { fileName?: string; fileUrl?: string };
  status: string;
  isPending?: boolean;
  isReceived?: boolean;
  isReversal?: boolean;
  isReversed?: boolean;
  confirmedAt?: string | null;
  confirmedByName?: string;
  postedByName?: string;
  reversalOf?: string;
  events?: Array<{ action?: string; status?: string; note?: string; actorName?: string; at?: string }>;
}

interface TenantBillingRecord {
  id: string;
  recordId: string;
  company: string;
  package: string;
  packageName: string;
  seats: number;
  contractDurationMonths: number;
  cycle: string;
  amount: number;
  monthlyRent: number;
  totalContractAmount: number;
  securityDepositAmount: number;
  securityDepositPaidStatus: string;
  invoiceNumber: string;
  invoiceFileName: string;
  invoiceFileUrl: string;
  invoiceStatus: string;
  invoiceGeneratedAt: string;
  invoiceSentAt: string;
  invoiceSentToEmail: string;
  dueDate: string;
  startDate: string;
  endDate: string;
  status: string;
}

interface BookingRecord {
  id: string;
  recordId?: string;
  bookingCode?: string;
  bookedByName?: string;
  clientCompany?: string;
  roomName?: string;
  resourceName?: string;
  date?: string;
  dateLabel?: string;
  startDate?: string;
  endDate?: string;
  startTime?: string;
  endTime?: string;
  timeSlot?: string;
  paymentMode?: string;
  transactionId?: string;
  invoiceStatus?: string;
  invoiceNumber?: string;
  invoiceFileUrl?: string;
  paymentStatus?: string;
  totalAmount?: number;
  amount?: number;
  originalTotalAmount?: number;
  bookingType?: string;
  bookingSource?: string;
  paymentVerificationStatus?: string;
  paymentProofUrl?: string;
  createdAt?: string;
  updatedAt?: string;
  invoiceSentAt?: string;
}

function isInternalMeetingRoomBooking(booking: BookingRecord): boolean {
  const bookingType = String(booking.bookingType || '').trim().toLowerCase();
  const bookingSource = String(booking.bookingSource || '').trim().toLowerCase();
  if (bookingType === 'external' || bookingType === 'tenant') return false;
  if (bookingType.includes('internal')) return true;
  if (bookingSource === 'frontdesk' || bookingSource.includes('external') || bookingSource.includes('tenant')) return false;
  if (bookingSource.includes('internal')) return true;
  // Match the booking-management classifier: records without an explicit type
  // are internal unless they originated from the external/front-desk flow.
  return !bookingType;
}

interface PayrollEmployee {
  id: string;
  name: string;
  employeeId?: string;
  profileId?: string;
  department?: string;
  cycleId?: string;
  financials?: {
    netSalary?: number;
    paymentStatus?: string;
    payslipId?: string;
    // India-only statutory deductions (zero elsewhere) — see payrollService.ts.
    employeePf?: number;
    employerPf?: number;
    employeeEsi?: number;
    employerEsi?: number;
    tds?: number;
  };
  payment?: {
    status?: string;
    bankDetails?: Record<string, any>;
  };
  payslip?: {
    id?: string;
    fileUrl?: string;
    payslipUrl?: string;
    url?: string;
  };
  bankDetails?: Record<string, any>;
  accountNumber?: string;
  accountHolderName?: string;
  bankName?: string;
  ifscCode?: string;
  branchName?: string;
  accountNumberMasked?: string;
}

interface PayrollCycle {
  id?: string;
  cycleKey?: string;
  displayMonth?: string;
  monthLabel?: string;
  year?: string;
  month?: string;
  status?: string;
  employees?: PayrollEmployee[];
  summary?: {
    totalEmployees?: number;
    totalNetPayable?: number;
    totalEmployeePf?: number;
    totalEmployerPf?: number;
    totalEmployeeEsi?: number;
    totalEmployerEsi?: number;
    totalTds?: number;
  };
}

interface PayrollSnapshotData {
  currentCycle: PayrollCycle | null;
  history: PayrollCycle[];
  payments: any[];
  payslips: any[];
  filters: { departments: string[]; roles: string[] };
}

interface ExtraCreditRequest {
  id?: string;
  _id?: string;
  tenantCompanyId?: string;
  tenantCompanyName?: string;
  tenantCompanyCode?: string;
  requestedCredits?: number;
  totalAmount?: number;
  status?: string;
  paymentTransactionId?: string;
  paymentProofFileUrl?: string;
  invoiceNumber?: string;
  invoiceFileUrl?: string;
  paymentFailureReason?: string;
  paymentSubmittedAtAt?: string;
  updatedAtAt?: string;
  updatedAt?: string;
  createdAt?: string;
  requestedByName?: string;
}

interface TransactionEntry {
  id: string;
  type: string;
  entity: string;
  amount: number;
  date: string;
  mode?: string;
  ref?: string;
  details?: string;
}

function getFiscalYearStartYear(value: string) {
  // "FY 2026" (January start) or "FY 2026-27" (two-year span).
  const match = String(value || '').match(/FY\s*(\d{4})(?:\s*-\s*\d{2,4})?/i);
  return match ? Number(match[1]) : new Date().getFullYear();
}

function getCycleSortKey(cycle: PayrollCycle) {
  const monthNames = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const year = Number(cycle.year || String(cycle.cycleKey || '').slice(0, 4)) || 0;
  const rawMonth = String(cycle.month ?? cycle.monthLabel ?? cycle.displayMonth ?? '');
  const month = Number.isInteger(Number(rawMonth)) ? Number(rawMonth) : monthNames.findIndex((name) => name.toLowerCase() === rawMonth.toLowerCase()) + 1;
  return year * 100 + (month > 0 ? month : 0);
}

/* ───────────────────── Constants / Helpers ───────────────────── */

function getCreditRequestStatusLabel(status = ''): string {
  const labels: Record<string, string> = {
    PENDING_SALES_APPROVAL: 'Pending Sales Approval',
    APPROVED_AWAITING_PAYMENT: 'Approved / Awaiting Payment',
    PAYMENT_SUBMITTED: 'Payment Submitted',
    PAYMENT_CONFIRMED: 'Payment Confirmed',
    INVOICE_GENERATED: 'Invoice Generated',
    COMPLETED: 'Completed',
    REJECTED: 'Rejected',
    PAYMENT_FAILED: 'Payment Failed',
    PAYMENT_REJECTED: 'Payment Rejected',
  };
  return labels[status] || String(status || 'Pending');
}

function formatCurrency(value: number, currency?: string): string {
  return formatWorkspaceCurrency(value, currency, { maximumFractionDigits: 0 });
}

function parseFiscalYearRange(fiscalYear = DEFAULT_FISCAL_YEAR): { start: Date; end: Date } {
  // "FY 2026" (January start, single calendar year) or "FY 2026-27".
  const match = String(fiscalYear || '').match(/FY\s*(\d{2,4})(?:\s*-\s*(\d{2,4}))?/i);
  if (!match) {
    const now = new Date();
    const currentYear = now.getFullYear();
    const startMonth = getFiscalYearStartMonth();
    const endMonth = startMonth === 1 ? 12 : startMonth - 1;
    const endYear = currentYear + (startMonth === 1 ? 0 : 1);
    return { start: new Date(currentYear, startMonth - 1, 1), end: new Date(endYear, endMonth, 0, 23, 59, 59, 999) };
  }
  const startYear = Number(match[1].length === 2 ? `20${match[1]}` : match[1]);
  const startMonth = getFiscalYearStartMonth();
  const endMonth = startMonth === 1 ? 12 : startMonth - 1;
  const endYear = startYear + (startMonth === 1 ? 0 : 1);
  return { start: new Date(startYear, startMonth - 1, 1), end: new Date(endYear, endMonth, 0, 23, 59, 59, 999) };
}

function isDateInFiscalYear(value: string | Date | null | undefined, fiscalYear = DEFAULT_FISCAL_YEAR): boolean {
  if (!value) return false;
  const parsed = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(parsed.getTime())) return false;
  const range = parseFiscalYearRange(fiscalYear);
  return parsed >= range.start && parsed <= range.end;
}

function getStatusBadge(status: string) {
  if (!status) return <span className="px-2 py-1 bg-slate-50 text-slate-500 border border-slate-200 rounded-md text-[9px] sm:text-[10px] font-pmedium uppercase tracking-wider">Unknown</span>;
  if (status.includes('Paid') || status.includes('Completed') || status.includes('Confirmed') || status.includes('Generated') || status.includes('Done'))
    return <span className="px-2 py-1 bg-green-50 text-green-700 border border-green-200 rounded-md text-[9px] sm:text-[10px] font-pmedium uppercase tracking-wider">{status}</span>;
  if (status.includes('Pending') || status.includes('Awaiting') || status.includes('Submitted'))
    return <span className="px-2 py-1 bg-amber-50 text-amber-700 border border-amber-200 rounded-md text-[9px] sm:text-[10px] font-pmedium uppercase tracking-wider animate-pulse">{status}</span>;
  if (status.includes('Rejected') || status.includes('Failed'))
    return <span className="px-2 py-1 bg-red-50 text-red-700 border border-red-200 rounded-md text-[9px] sm:text-[10px] font-pmedium uppercase tracking-wider">{status}</span>;
  return <span className="px-2 py-1 bg-blue-50 text-blue-700 border border-blue-200 rounded-md text-[9px] sm:text-[10px] font-pmedium uppercase tracking-wider">{status}</span>;
}

/* ───────────────────── Report builders ───────────────────── */

function buildTenantBillingReportRows(records: any[] = [], filters: Record<string, any> = {}): Array<{ label: string; value: string }> {
  const rows: Array<{ label: string; value: string }> = [
    { label: 'Report Scope', value: 'Tenant Security Deposits' },
    { label: 'Record Count', value: String(records.length) },
    { label: 'Fiscal Year', value: filters.fiscalYear || DEFAULT_FISCAL_YEAR },
    { label: 'Status Filter', value: filters.statusFilter || 'All' },
    { label: 'Search Filter', value: filters.searchQuery || 'All' },
  ];
  records.forEach((record: any, index: number) => {
    rows.push({
      label: `${index + 1}. ${record.company || 'Tenant'} | ${record.packageName || record.package || 'Package'}`,
      value: [
        `Package: ${record.packageName || record.package || '-'}`,
        `Security Deposit: ${formatCurrency(record.securityDepositAmount || 0, filters.currency)}`,
        `Monthly Rent: ${formatCurrency(record.monthlyRent || 0, filters.currency)}`,
        `Contract: ${record.contractDurationMonths || 0} month(s)`,
        record.dueDate ? `Due Date: ${record.dueDate}` : '',
        record.invoiceNumber ? `Invoice: ${record.invoiceNumber}` : 'Invoice: Pending',
        `Invoice Status: ${record.invoiceStatus || 'Pending'}`,
        `Payment Status: ${record.securityDepositPaidStatus || 'Pending'}`,
        record.startDate ? `Start Date: ${record.startDate}` : '',
        record.endDate ? `End Date: ${record.endDate}` : '',
      ].filter(Boolean).join(' | '),
    });
  });
  return rows.slice(0, 200);
}

function buildBookingReportRows(records: any[] = [], filters: Record<string, any> = {}): Array<{ label: string; value: string }> {
  const rows: Array<{ label: string; value: string }> = [
    { label: 'Report Scope', value: 'External Bookings' },
    { label: 'Record Count', value: String(records.length) },
    { label: 'Fiscal Year', value: filters.fiscalYear || DEFAULT_FISCAL_YEAR },
    { label: 'Status Filter', value: filters.statusFilter || 'All' },
    { label: 'Search Filter', value: filters.searchQuery || 'All' },
  ];
  records.forEach((record: any, index: number) => {
    rows.push({
      label: `${index + 1}. ${record.bookedByName || 'Guest'} | ${record.roomName || record.resourceName || 'Room'}`,
      value: [
        `Booked By: ${record.bookedByName || '-'}`,
        record.clientCompany ? `Company: ${record.clientCompany}` : 'Company: External Booking',
        record.date ? `Date: ${record.date}` : '',
        record.paymentMode ? `Payment Mode: ${record.paymentMode}` : '',
        record.transactionId ? `Transaction ID: ${record.transactionId}` : '',
        `Invoice Status: ${record.invoiceStatus || 'Pending'}`,
        record.invoiceNumber ? `Invoice: ${record.invoiceNumber}` : 'Invoice: Pending',
        `Payment Status: ${record.paymentStatus || 'Pending'}`,
        `Amount: ${formatCurrency(record.totalAmount || record.amount || 0, filters.currency)}`,
      ].filter(Boolean).join(' | '),
    });
  });
  return rows.slice(0, 200);
}

function buildTenantRentReportRows(records: any[] = [], filters: Record<string, any> = {}): Array<{ label: string; value: string }> {
  const rows: Array<{ label: string; value: string }> = [
    { label: 'Report Scope', value: 'Tenant Rent (Monthly Receivables)' },
    { label: 'Record Count', value: String(records.length) },
    { label: 'Fiscal Year', value: filters.fiscalYear || DEFAULT_FISCAL_YEAR },
    { label: 'Status Filter', value: filters.statusFilter || 'All' },
    { label: 'Search Filter', value: filters.searchQuery || 'All' },
  ];
  records.forEach((record: any, index: number) => {
    rows.push({
      label: `${index + 1}. ${record.companyName || 'Tenant'} | ${record.periodLabel || record.periodKey || 'Period'}`,
      value: [
        `Tenant Code: ${record.tenantCode || '-'}`,
        `Rent ID: ${record.id || '-'}`,
        record.dueDateLabel ? `Due Date: ${record.dueDateLabel}` : '',
        `Amount: ${formatCurrency(record.amount || 0, filters.currency)}`,
        `Status: ${record.displayStatus || record.status || 'Due'}`,
        record.transactionReference ? `Transaction Ref: ${record.transactionReference}` : 'Transaction Ref: -',
        record.submittedByName ? `Proof Submitted By: ${record.submittedByName}` : 'Proof: Not Submitted',
        record.verifiedByName ? `Verified By: ${record.verifiedByName}` : '',
      ].filter(Boolean).join(' | '),
    });
  });
  return rows.slice(0, 200);
}

function buildRevenueReportRows(records: any[] = [], filters: Record<string, any> = {}, scope = 'Workation Revenue'): Array<{ label: string; value: string }> {
  const rows: Array<{ label: string; value: string }> = [
    { label: 'Report Scope', value: scope },
    { label: 'Record Count', value: String(records.length) },
    { label: 'Fiscal Year', value: filters.fiscalYear || DEFAULT_FISCAL_YEAR },
    { label: 'Status Filter', value: filters.statusFilter || 'All' },
    { label: 'Search Filter', value: filters.searchQuery || 'All' },
  ];
  records.forEach((record: any, index: number) => {
    rows.push({
      label: `${index + 1}. ${record.entityName || 'Client'} | ${record.entryCode || ''}`,
      value: [
        record.category ? `Category: ${record.category}` : '',
        `Amount: ${formatCurrency(record.amount || 0, filters.currency)}`,
        `Revenue Date: ${record.revenueDateLabel || '-'}`,
        `Status: ${record.status || 'Pending'}`,
        record.paymentMethod ? `Payment Method: ${record.paymentMethod}` : '',
        record.reference ? `Reference: ${record.reference}` : '',
        record.billingPeriodLabel ? `Billing Period: ${record.billingPeriodLabel}` : '',
        record.note ? `Note: ${record.note}` : '',
      ].filter(Boolean).join(' | '),
    });
  });
  return rows.slice(0, 200);
}

function buildVirtualOfficeRentReportRows(records: any[] = [], filters: Record<string, any> = {}): Array<{ label: string; value: string }> {  const rows: Array<{ label: string; value: string }> = [
    { label: 'Report Scope', value: 'Virtual Office Rent (Current Billing Periods)' },
    { label: 'Record Count', value: String(records.length) },
    { label: 'Fiscal Year', value: filters.fiscalYear || DEFAULT_FISCAL_YEAR },
    { label: 'Status Filter', value: filters.statusFilter || 'All' },
    { label: 'Search Filter', value: filters.searchQuery || 'All' },
  ];
  records.forEach((record: any, index: number) => {
    rows.push({
      label: `${index + 1}. ${record.clientName || 'Virtual Office'} | ${record.recordCode || ''}`,
      value: [
        `Service: ${record.serviceName || '-'}`,
        `Monthly Rent: ${formatCurrency(record.monthlyRent || 0, filters.currency)}`,
        `Rent Due Date (anchor): ${record.rentDateLabel || '-'}`,
        record.currentPeriod ? `Current Period: ${record.currentPeriod.monthLabel} (${record.currentPeriod.status})` : 'Current Period: -',
        record.currentPeriod ? `Paid This Period: ${formatCurrency(record.currentPeriod.paidAmount || 0, filters.currency)}` : '',
        record.currentPeriod ? `Due This Period: ${formatCurrency(record.currentPeriod.dueAmount || 0, filters.currency)}` : '',
        record.currentPeriod?.dueDateLabel ? `Due Date: ${record.currentPeriod.dueDateLabel}` : '',
        `Rent Status: ${record.rentStatus || 'Active'}`,
      ].filter(Boolean).join(' | '),
    });
  });
  return rows.slice(0, 200);
}

function getRentStatusBadge(status = '') {
  const normalized = String(status).trim().toLowerCase();
  if (normalized === 'paid') {
    return <span className="px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-700 text-[9px] font-pmedium uppercase tracking-wider">Paid</span>;
  }
  if (normalized === 'proof submitted') {
    return <span className="px-2.5 py-1 rounded-full bg-blue-100 text-blue-700 text-[9px] font-pmedium uppercase tracking-wider">Proof Submitted</span>;
  }
  if (normalized === 'overdue') {
    return <span className="px-2.5 py-1 rounded-full bg-rose-100 text-rose-700 text-[9px] font-pmedium uppercase tracking-wider">Overdue</span>;
  }
  if (normalized === 'partially paid') {
    return <span className="px-2.5 py-1 rounded-full bg-indigo-100 text-indigo-700 text-[9px] font-pmedium uppercase tracking-wider">Partially Paid</span>;
  }
  if (normalized === 'pending') {
    return <span className="px-2.5 py-1 rounded-full bg-amber-100 text-amber-700 text-[9px] font-pmedium uppercase tracking-wider">Pending</span>;
  }
  if (normalized === 'received') {
    return <span className="px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-700 text-[9px] font-pmedium uppercase tracking-wider">Received</span>;
  }
  if (normalized === 'reversed') {
    return <span className="px-2.5 py-1 rounded-full bg-slate-100 text-slate-600 text-[9px] font-pmedium uppercase tracking-wider">Reversed</span>;
  }
  if (normalized === 'reversal') {
    return <span className="px-2.5 py-1 rounded-full bg-rose-100 text-rose-700 text-[9px] font-pmedium uppercase tracking-wider">Reversal</span>;
  }
  return <span className="px-2.5 py-1 rounded-full bg-amber-100 text-amber-700 text-[9px] font-pmedium uppercase tracking-wider">Due</span>;
}

function buildPayrollReportRows(records: any[] = [], cycle: PayrollCycle | null = null, payrollCycleHistory: any[] = [], filters: Record<string, any> = {}): Array<{ label: string; value: string }> {
  const rows: Array<{ label: string; value: string }> = [
    { label: 'Report Scope', value: 'Payroll' },
    { label: 'Cycle', value: cycle?.displayMonth || cycle?.monthLabel || 'Current Cycle' },
    { label: 'Record Count', value: String(records.length) },
    { label: 'Fiscal Year', value: filters.fiscalYear || DEFAULT_FISCAL_YEAR },
    { label: 'Status Filter', value: filters.statusFilter || 'All' },
    { label: 'Search Filter', value: filters.searchQuery || 'All' },
    { label: 'Past Cycles', value: String(Array.isArray(payrollCycleHistory) ? payrollCycleHistory.length : 0) },
  ];

  // Statutory liability — the amounts due to EPFO/ESIC/Income Tax for this
  // cycle, zero for every non-India workspace (see payrollService.ts).
  const s = cycle?.summary;
  const totalPfPayable = (s?.totalEmployeePf || 0) + (s?.totalEmployerPf || 0);
  const totalEsiPayable = (s?.totalEmployeeEsi || 0) + (s?.totalEmployerEsi || 0);
  if (totalPfPayable > 0 || totalEsiPayable > 0 || (s?.totalTds || 0) > 0) {
    rows.push(
      { label: 'Statutory Liability — PF Payable (Employee + Employer)', value: formatCurrency(totalPfPayable, filters.currency) },
      { label: 'Statutory Liability — ESI Payable (Employee + Employer)', value: formatCurrency(totalEsiPayable, filters.currency) },
      { label: 'Statutory Liability — TDS Payable', value: formatCurrency(s?.totalTds || 0, filters.currency) },
      { label: 'Statutory Liability — Total Due This Cycle', value: formatCurrency(totalPfPayable + totalEsiPayable + (s?.totalTds || 0), filters.currency) },
    );
  }

  records.forEach((employee: any, index: number) => {
    const paymentStatus = String(employee.payment?.status || employee.financials?.paymentStatus || 'Pending');
    rows.push({
      label: `${index + 1}. ${employee.name || 'Employee'} | Dept: ${employee.department || 'N/A'}`,
      value: [
        employee.department ? `Department: ${employee.department}` : '',
        `Net Salary: ${formatCurrency(employee.financials?.netSalary || 0, filters.currency)}`,
        `Payment Status: ${paymentStatus}`,
        employee.bankDetails?.bankName ? `Bank: ${employee.bankDetails.bankName}` : '',
        employee.bankDetails?.accountHolderName ? `Account Holder: ${employee.bankDetails.accountHolderName}` : '',
        employee.bankDetails?.accountNumber ? `Account Number: ${employee.bankDetails.accountNumber}` : '',
        employee.bankDetails?.ifscCode ? `IFSC: ${employee.bankDetails.ifscCode}` : '',
        (employee.financials?.employeePf || 0) > 0 ? `PF: ${formatCurrency(employee.financials.employeePf, filters.currency)} (employee) + ${formatCurrency(employee.financials.employerPf || 0, filters.currency)} (employer)` : '',
        (employee.financials?.employeeEsi || 0) > 0 ? `ESI: ${formatCurrency(employee.financials.employeeEsi, filters.currency)} (employee) + ${formatCurrency(employee.financials.employerEsi || 0, filters.currency)} (employer)` : '',
        (employee.financials?.tds || 0) > 0 ? `TDS: ${formatCurrency(employee.financials.tds, filters.currency)}` : '',
        employee.payslip?.id ? `Payslip: ${employee.payslip.id}` : '',
      ].filter(Boolean).join(' | '),
    });
  });
  return rows.slice(0, 200);
}

function buildExtraCreditReportRows(records: any[] = [], filters: Record<string, any> = {}): Array<{ label: string; value: string }> {
  const rows: Array<{ label: string; value: string }> = [
    { label: 'Report Scope', value: 'Extra Credit Requests' },
    { label: 'Record Count', value: String(records.length) },
    { label: 'Fiscal Year', value: filters.fiscalYear || DEFAULT_FISCAL_YEAR },
    { label: 'Status Filter', value: filters.statusFilter || 'All' },
    { label: 'Search Filter', value: filters.searchQuery || 'All' },
  ];
  records.forEach((record: any, index: number) => {
    rows.push({
      label: `${index + 1}. ${record.tenantCompanyName || record.tenantCompanyCode || 'Tenant'}`,
      value: [
        `Tenant Code: ${record.tenantCompanyCode || '-'}`,
        `Requested Credits: ${record.requestedCredits || 0}`,
        `Total Amount: ${formatCurrency(record.totalAmount || 0, filters.currency)}`,
        `Status: ${getCreditRequestStatusLabel(record.status)}`,
        record.paymentTransactionId ? `Transaction: ${record.paymentTransactionId}` : '',
        record.invoiceNumber ? `Invoice: ${record.invoiceNumber}` : 'Invoice: Pending',
        record.paymentFailureReason ? `Failure: ${record.paymentFailureReason}` : '',
      ].filter(Boolean).join(' | '),
    });
  });
  return rows.slice(0, 200);
}

function buildHistoryReportRows(records: any[] = [], filters: Record<string, any> = {}): Array<{ label: string; value: string }> {
  const rows: Array<{ label: string; value: string }> = [
    { label: 'Report Scope', value: 'Transaction History' },
    { label: 'Record Count', value: String(records.length) },
    { label: 'Fiscal Year', value: filters.fiscalYear || DEFAULT_FISCAL_YEAR },
    { label: 'Search Filter', value: filters.searchQuery || 'All' },
  ];
  records.forEach((record: any, index: number) => {
    rows.push({
      label: `${index + 1}. ${record.entity || 'Entity'} | ${record.type || 'Transaction'}`,
      value: [
        record.date ? `Date: ${record.date}` : '',
        record.entity ? `Entity: ${record.entity}` : '',
        `Amount: ${formatCurrency(record.amount || 0, filters.currency)}`,
        record.ref ? `Reference: ${record.ref}` : '',
        record.details ? `Details: ${record.details}` : '',
      ].filter(Boolean).join(' | '),
    });
  });
  return rows.slice(0, 200);
}

function buildTransactionHistoryFeed(
  tenantBills: TenantBillingRecord[] = [],
  bookingRecords: BookingRecord[] = [],
  payrollEmployees: PayrollEmployee[] = [],
  extraCreditRequests: ExtraCreditRequest[] = [],
): TransactionEntry[] {
  const entries: TransactionEntry[] = [];

  tenantBills
    .filter((bill) => bill.securityDepositPaidStatus === 'Paid')
    .forEach((bill) => {
      entries.push({
        id: `tenant-${bill.recordId || bill.id}`,
        type: 'Tenant Security Deposit',
        entity: bill.company || 'Tenant',
        amount: Number(bill.securityDepositAmount || 0),
        date: bill.invoiceGeneratedAt || bill.invoiceSentAt || bill.dueDate || '',
        ref: bill.invoiceNumber || '',
        details: bill.packageName || bill.package || '',
      });
    });

  bookingRecords
    .filter((booking) => booking.paymentStatus === 'Paid' || booking.paymentStatus === 'Completed')
    .forEach((booking) => {
      entries.push({
        id: `booking-${booking.recordId || booking.id}`,
        type: 'Meeting Room Booking',
        entity: booking.clientCompany || booking.bookedByName || 'Guest',
        amount: Number(booking.totalAmount ?? booking.amount ?? 0),
        date: booking.date || booking.dateLabel || booking.createdAt || '',
        ref: booking.invoiceNumber || booking.transactionId || '',
        details: booking.roomName || booking.resourceName || '',
      });
    });

  payrollEmployees
    .filter((emp) => (emp.payment?.status || emp.financials?.paymentStatus) === 'Paid')
    .forEach((emp) => {
      entries.push({
        id: `payroll-${emp.profileId || emp.employeeId || emp.id}`,
        type: 'Payroll',
        entity: emp.name || 'Employee',
        amount: Number(emp.financials?.netSalary || 0),
        date: '',
        ref: emp.financials?.payslipId || emp.payslip?.id || '',
        details: emp.department || '',
      });
    });

  extraCreditRequests
    .filter((cr) => cr.status === 'COMPLETED')
    .forEach((cr) => {
      entries.push({
        id: `credit-${cr._id || cr.id}`,
        type: 'Extra Credit',
        entity: cr.tenantCompanyName || cr.tenantCompanyCode || 'Tenant',
        amount: Number(cr.totalAmount || 0),
        date: cr.updatedAt || cr.createdAt || '',
        ref: cr.invoiceNumber || cr.paymentTransactionId || '',
        details: cr.requestedCredits ? `${cr.requestedCredits} credits` : '',
      });
    });

  return entries.sort((a, b) => new Date(b.date || 0).getTime() - new Date(a.date || 0).getTime());
}

/* ───────────────────── Main Component ───────────────────── */

export function BillingPaymentsPage() {
  const workspacePreferences = useWorkspacePreferences();
  const { isReadOnly, readOnlyTooltip } = useReadOnlySession();
  const formatCurrency = useCallback(
    (value: number) => formatWorkspaceCurrency(Number(value || 0), workspacePreferences.currency, { maximumFractionDigits: 0 }),
    [workspacePreferences.currency],
  );
  const [isLoading, setIsLoading] = useState(true);
  const location = useLocation();
  const navigate = useNavigate();
  const fiscalYearOptions = useMemo(() => getFiscalYearOptions(), []);
  const [selectedFY, setSelectedFY] = useState(DEFAULT_FISCAL_YEAR);
  const [unitScope, setUnitScope] = useState<UnitScope>('current');
  const currentUser = getStoredUser();
  const isFounder = isFounderFinanceRole((currentUser as any)?.workspaceMembership?.role || (currentUser as any)?.role);
  const currentUserName = String(
    currentUser?.fullName ||
    currentUser?.name ||
    currentUser?.displayName ||
    currentUser?.email ||
    'Finance Team',
  ).trim();

  // Routed here directly as its own page (e.g. /billing-payments/rent), so the
  // top-level tab bar is hidden and the tab is locked to the URL segment.
  const { section: routeSection } = useParams<{ section?: string }>();
  const BILLING_TABS = ['tenant', 'rent', 'virtualOffice', 'workation', 'alternateRevenue', 'bookings', 'payroll', 'extraCredits', 'history'];
  const isDedicatedRoute = Boolean(routeSection && BILLING_TABS.includes(routeSection));
  const [activeTab, setActiveTab] = useState(isDedicatedRoute ? routeSection! : 'tenant');
  useEffect(() => {
    if (isDedicatedRoute) {
      setActiveTab(routeSection!);
      return;
    }
    const tab = new URLSearchParams(location.search).get('tab');
    if (tab && BILLING_TABS.includes(tab)) setActiveTab(tab);
  }, [location.search, isDedicatedRoute, routeSection]);
  const [showExportModal, setShowExportModal] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');

  const [tenantBills, setTenantBills] = useState<TenantBillingRecord[]>([]);
  const [rentRecords, setRentRecords] = useState<TenantRentRecord[]>([]);
  const [voRecords, setVoRecords] = useState<VirtualOfficeRentRecord[]>([]);
  const [incomeEntries, setIncomeEntries] = useState<TransactionEntry[]>([]);
  const [revenueRecords, setRevenueRecords] = useState<RevenueRecord[]>([]);
  const [showAddRevenue, setShowAddRevenue] = useState(false);
  const [addRevenueForm, setAddRevenueForm] = useState({
    entityName: '', category: '', amount: '', revenueDate: '', paymentStatus: 'Pending',
    paymentMethod: '', reference: '', billingPeriodLabel: '', note: '',
  });
  const [addRevenueFile, setAddRevenueFile] = useState<File | null>(null);
  const [isSubmittingRevenue, setIsSubmittingRevenue] = useState(false);
  const [addRevenueError, setAddRevenueError] = useState('');
  const [viewingRevenue, setViewingRevenue] = useState<RevenueRecord | null>(null);
  const [showReverseRevenue, setShowReverseRevenue] = useState(false);
  const [reverseReason, setReverseReason] = useState('');
  const [bookingRecords, setBookingRecords] = useState<BookingRecord[]>([]);
  const [payrollData, setPayrollData] = useState<PayrollSnapshotData | null>(null);
  const [extraCreditRequests, setExtraCreditRequests] = useState<ExtraCreditRequest[]>([]);
  const [errorMessage, setErrorMessage] = useState('');

  const selectedPayrollCycle = useMemo(() => {
    if (!payrollData) return null;
    const startYear = getFiscalYearStartYear(selectedFY);
    const cycles = [payrollData.currentCycle, ...(payrollData.history || [])].filter(Boolean) as PayrollCycle[];
    const matching = cycles.filter((cycle) => {
      const cycleKey = getCycleSortKey(cycle);
      return cycleKey >= startYear * 100 + 4 && cycleKey <= (startYear + 1) * 100 + 3;
    });
    return matching.sort((a, b) => getCycleSortKey(b) - getCycleSortKey(a))[0] || null;
  }, [payrollData, selectedFY]);

  const [viewingTenantBill, setViewingTenantBill] = useState<TenantBillingRecord | null>(null);
  const [viewingRent, setViewingRent] = useState<TenantRentRecord | null>(null);
  const [viewingVo, setViewingVo] = useState<VirtualOfficeRentRecord | null>(null);
  const [showRentReturn, setShowRentReturn] = useState(false);
  const [rentReturnNote, setRentReturnNote] = useState('');
  const [rentReturnPaymentId, setRentReturnPaymentId] = useState('');
  const [rentReceiptFiles, setRentReceiptFiles] = useState<Record<string, File | null>>({});
  const [showRentOfflineForm, setShowRentOfflineForm] = useState(false);
  const [rentOfflineAmount, setRentOfflineAmount] = useState('');
  const [rentOfflineRef, setRentOfflineRef] = useState('');
  const [rentOfflineReceiptFile, setRentOfflineReceiptFile] = useState<File | null>(null);
  const [voReceiptFile, setVoReceiptFile] = useState<File | null>(null);
  const [voPaymentAmount, setVoPaymentAmount] = useState('');
  const [voTransactionId, setVoTransactionId] = useState('');
  const [voTargetPeriodStart, setVoTargetPeriodStart] = useState('');
  const [viewingBooking, setViewingBooking] = useState<BookingRecord | null>(null);
  const [viewingEmployee, setViewingEmployee] = useState<PayrollEmployee | null>(null);
  const [viewingExtraCredit, setViewingExtraCredit] = useState<ExtraCreditRequest | null>(null);
  const [viewingInvoiceUrl, setViewingInvoiceUrl] = useState<string | null>(null);
  const [isProcessingAction, setIsProcessingAction] = useState(false);

  // ── Workspace tax (e.g. GST) — configured in /core-modules/workspace-settings.
  // Finance only ticks "apply" per collection; label/rate/amount are resolved
  // SERVER-SIDE from the stored config, so the tick is just a preference.
  const taxConfig = workspacePreferences?.billing?.tax;
  const taxLabel = String(taxConfig?.label || 'Tax');
  const taxRatePercent = Number(taxConfig?.ratePercent || 0);
  const taxAvailable = Boolean(taxConfig?.enabled && taxRatePercent > 0);
  const computeTaxPreview = (base: number) => {
    const safeBase = Math.max(0, Number(base) || 0);
    const tax = taxAvailable ? Math.round(safeBase * (taxRatePercent / 100)) : 0;
    return { tax, total: safeBase + tax };
  };
  const [applyRevenueTax, setApplyRevenueTax] = useState(false);
  const [applyRentTax, setApplyRentTax] = useState(false);
  const [applyVoTax, setApplyVoTax] = useState(false);

  const tabs = [
    { key: 'tenant', label: 'TENANT SECURITY DEPOSITS', icon: Building2 },
    { key: 'rent', label: 'TENANT RENT', icon: ReceiptIndianRupee },
    { key: 'virtualOffice', label: 'VIRTUAL OFFICE', icon: Building2 },
    { key: 'workation', label: 'WORKATION REVENUE', icon: Briefcase },
    { key: 'alternateRevenue', label: 'ALTERNATE REVENUE', icon: Coins },
    { key: 'bookings', label: 'MEETING ROOM BOOKINGS', icon: Calendar },
    { key: 'payroll', label: 'PAYROLL', icon: Users },
    { key: 'extraCredits', label: 'EXTRA CREDIT REQUESTS', icon: CreditCard },
    { key: 'history', label: 'TRANSACTION HISTORY', icon: Clock },
  ];

  /* ── Load data ── */

  useEffect(() => {
    let alive = true;

    const loadAll = async () => {
      setIsLoading(true);
      setErrorMessage('');

      try {
        const unitParam = isFounder && unitScope !== 'current' ? { workspaceId: unitScope } : {};
        const [billingRes, bookingRes, payrollRes, creditRes, rentRes, voRes, incomeRes, revenueRes] = await Promise.allSettled([
          getTenantBillingSnapshot({ fiscalYear: selectedFY, ...unitParam }),
          getMeetingRoomBookings({ fiscalYear: selectedFY, ...unitParam }),
          getPayrollSnapshot(unitParam),
          getTenantCompanies({ fiscalYear: selectedFY, ...unitParam }),
          getTenantRentRecords(unitParam),
          getVirtualOfficeRentRecords(unitParam),
          getFinanceIncomeLedger(unitParam),
          getFinanceRevenueEntries(unitParam),
        ]);

        if (!alive) return;

        if (billingRes.status === 'fulfilled') {
          const data = billingRes.value?.data?.data || billingRes.value?.data || billingRes.value || {};
          setTenantBills(Array.isArray(data) ? data : Array.isArray(data?.tenantBills) ? data.tenantBills : []);
        }

        if (bookingRes.status === 'fulfilled') {
          const data = bookingRes.value?.data?.data || bookingRes.value?.data || bookingRes.value || {};
          const bookings = Array.isArray(data) ? data : Array.isArray(data?.bookings) ? data.bookings : [];
          setBookingRecords(bookings.filter((booking: BookingRecord) => !isInternalMeetingRoomBooking(booking)));
        }

        if (payrollRes.status === 'fulfilled') {
          const data = payrollRes.value?.data?.data || payrollRes.value?.data || payrollRes.value || null;
          setPayrollData(data);
        }

        if (creditRes.status === 'fulfilled') {
          const resData = creditRes.value?.data?.data || creditRes.value?.data || creditRes.value || [];
          const companies = Array.isArray(resData) ? resData : Array.isArray(resData?.tenants) ? resData.tenants : [];
          const creditRequests: ExtraCreditRequest[] = [];
          companies.forEach((company: any) => {
            if (Array.isArray(company.creditRequests)) {
              company.creditRequests.forEach((cr: any) => {
                creditRequests.push({
                  ...cr,
                  tenantCompanyId: company._id || company.id,
                  tenantCompanyName: company.companyName || company.name || '',
                  tenantCompanyCode: company.companyCode || company.code || '',
                });
              });
            }
          });
          setExtraCreditRequests(creditRequests);
        }

        if (billingRes.status === 'rejected') setErrorMessage((prev) => prev || 'Failed to load tenant billing.');
        if (bookingRes.status === 'rejected') setErrorMessage((prev) => prev || 'Failed to load bookings.');
        if (payrollRes.status === 'rejected') setErrorMessage((prev) => prev || 'Failed to load payroll.');
        if (creditRes.status === 'rejected') setErrorMessage((prev) => prev || 'Failed to load credit requests.');
        if (rentRes.status === 'fulfilled') {
          const data = rentRes.value?.data?.data || rentRes.value?.data || rentRes.value || {};
          setRentRecords(Array.isArray(data) ? data : Array.isArray(data?.records) ? data.records : []);
        } else {
          setErrorMessage((prev) => prev || 'Failed to load tenant rent.');
        }

        if (voRes.status === 'fulfilled') {
          const data = voRes.value?.data?.data || voRes.value?.data || voRes.value || {};
          setVoRecords(Array.isArray(data) ? data : Array.isArray(data?.records) ? data.records : []);
        } else {
          setErrorMessage((prev) => prev || 'Failed to load virtual office rent.');
        }

        if (incomeRes.status === 'fulfilled') {
          const data = incomeRes.value?.data?.data || incomeRes.value?.data || incomeRes.value || {};
          const entries = Array.isArray(data) ? data : Array.isArray(data?.entries) ? data.entries : [];
          setIncomeEntries(entries
            .filter((entry: any) => String(entry?.status || '').toLowerCase() !== 'pending')
            .map((entry: any) => ({
            id: `income-${entry?.id || `${entry?.source}-${entry?.periodKey}`}`,
            type: entry?.source === 'virtual-office-rent' ? 'Virtual Office Rent' : entry?.source === 'workation-revenue' ? 'Workation Revenue' : entry?.source === 'alternate-revenue' ? 'Alternate Revenue' : 'Tenant Rent',
            entity: entry?.entityName || (entry?.source === 'virtual-office-rent' ? 'Virtual Office' : 'Tenant Company'),
            amount: Number(entry?.amount || 0),
            date: entry?.postedAt || '',
            ref: entry?.periodLabel || entry?.periodKey || '',
            details: entry?.note || '',
          })));
        } else {
          setErrorMessage((prev) => prev || 'Failed to load income ledger.');
        }

        if (revenueRes.status === 'fulfilled') {
          const data = revenueRes.value?.data?.data || revenueRes.value?.data || revenueRes.value || {};
          setRevenueRecords(Array.isArray(data) ? data : Array.isArray(data?.records) ? data.records : []);
        } else {
          setErrorMessage((prev) => prev || 'Failed to load revenue entries.');
        }
      } catch (error: any) {
        if (!alive) return;
        setErrorMessage(error?.message || 'Failed to load billing & payments data.');
      } finally {
        if (alive) setIsLoading(false);
      }
    };

    void loadAll();

    const refresh = () => { void loadAll(); };
    window.addEventListener('finance:snapshot-updated', refresh);
    return () => {
      alive = false;
      window.removeEventListener('finance:snapshot-updated', refresh);
    };
  }, [selectedFY, isFounder, unitScope]);

  /* ── Derived data ── */

  const visibleTenantBills = useMemo(() => {
    return tenantBills.filter((bill) => {
      if (statusFilter !== 'All' && bill.securityDepositPaidStatus !== statusFilter && bill.invoiceStatus !== statusFilter) return false;
      if (!searchQuery) return true;
      const haystack = [bill.company, bill.packageName, bill.package, bill.invoiceNumber, bill.status].filter(Boolean).join(' ').toLowerCase();
      return haystack.includes(searchQuery.toLowerCase());
    });
  }, [tenantBills, statusFilter, searchQuery]);

  const visibleBookings = useMemo(() => {
    return bookingRecords.filter((booking) => {
      if (statusFilter !== 'All' && booking.paymentStatus !== statusFilter && booking.invoiceStatus !== statusFilter) return false;
      if (!searchQuery) return true;
      const haystack = [booking.bookedByName, booking.clientCompany, booking.roomName, booking.resourceName, booking.bookingCode, booking.invoiceNumber].filter(Boolean).join(' ').toLowerCase();
      return haystack.includes(searchQuery.toLowerCase());
    });
  }, [bookingRecords, statusFilter, searchQuery]);

  const payablePayrollEmployees = useMemo(() => {
    return selectedPayrollCycle?.employees || [];
  }, [selectedPayrollCycle]);

  const filteredPayrollEmployees = useMemo(() => {
    return payablePayrollEmployees.filter((emp) => {
      if (statusFilter !== 'All') {
        const payStatus = emp.payment?.status || emp.financials?.paymentStatus || '';
        if (payStatus !== statusFilter) return false;
      }
      if (!searchQuery) return true;
      const haystack = [emp.name, emp.employeeId, emp.department].filter(Boolean).join(' ').toLowerCase();
      return haystack.includes(searchQuery.toLowerCase());
    });
  }, [payablePayrollEmployees, statusFilter, searchQuery]);

  const visibleExtraCredits = useMemo(() => {
    return extraCreditRequests.filter((cr) => {
      if (statusFilter !== 'All' && cr.status !== statusFilter) return false;
      if (!searchQuery) return true;
      const haystack = [cr.tenantCompanyName, cr.tenantCompanyCode, cr.invoiceNumber].filter(Boolean).join(' ').toLowerCase();
      return haystack.includes(searchQuery.toLowerCase());
    });
  }, [extraCreditRequests, statusFilter, searchQuery]);

  const visibleRentRecords = useMemo(() => {
    return rentRecords.filter((rent) => {
      if (statusFilter !== 'All') {
        if (statusFilter === 'Overdue') {
          if (!rent.isOverdue) return false;
        } else if (rent.status !== statusFilter) {
          return false;
        }
      }
      if (!searchQuery) return true;
      const haystack = [rent.companyName, rent.tenantCode, rent.id, rent.periodLabel, rent.periodKey, rent.transactionReference].filter(Boolean).join(' ').toLowerCase();
      return haystack.includes(searchQuery.toLowerCase());
    });
  }, [rentRecords, statusFilter, searchQuery]);

  const visibleVoRecords = useMemo(() => {
    return voRecords.filter((vo) => {
      if (statusFilter !== 'All') {
        if (statusFilter === 'Overdue') {
          if (vo.rentStatus !== 'Overdue') return false;
        } else if (vo.currentPeriod?.status !== statusFilter) {
          return false;
        }
      }
      if (!searchQuery) return true;
      const haystack = [vo.clientName, vo.recordCode, vo.serviceName].filter(Boolean).join(' ').toLowerCase();
      return haystack.includes(searchQuery.toLowerCase());
    });
  }, [voRecords, statusFilter, searchQuery]);

  const visibleRevenueRecords = useMemo(() => {
    const source = activeTab === 'workation' ? 'workation-revenue' : 'alternate-revenue';
    return revenueRecords.filter((entry) => {
      if (entry.source !== source) return false;
      if (statusFilter !== 'All' && entry.status !== statusFilter) return false;
      if (!searchQuery) return true;
      const haystack = [entry.entityName, entry.entryCode, entry.category, entry.reference, entry.note].filter(Boolean).join(' ').toLowerCase();
      return haystack.includes(searchQuery.toLowerCase());
    });
  }, [revenueRecords, activeTab, statusFilter, searchQuery]);

  const transactionHistory = useMemo(
    () => [
      ...incomeEntries,
      ...buildTransactionHistoryFeed(tenantBills, bookingRecords, payablePayrollEmployees, extraCreditRequests),
    ].sort((a, b) => new Date(b.date || 0).getTime() - new Date(a.date || 0).getTime()),
    [tenantBills, bookingRecords, payablePayrollEmployees, extraCreditRequests, incomeEntries],
  );

  const statCards = useMemo<MetricCard[]>(() => {
    switch (activeTab) {
      case 'tenant': {
        const total = tenantBills.length;
        const pendingDeposits = tenantBills.filter((b) => b.securityDepositPaidStatus !== 'Paid').length;
        const paid = tenantBills.filter((b) => b.securityDepositPaidStatus === 'Paid').length;
        const invoiced = tenantBills.filter((b) => b.invoiceNumber).length;
        return [
          { label: 'Total Deposits', value: String(total), icon: Building2, note: 'Tenant deposit records', badge: 'Deposits', tone: 'blue' },
          { label: 'Pending', value: String(pendingDeposits), icon: Clock, note: 'Deposits awaiting payment', badge: 'Pending', tone: 'amber', progress: financeShare(pendingDeposits, total) },
          { label: 'Paid', value: String(paid), icon: CheckCircle2, note: 'Deposits marked as paid', badge: 'Paid', tone: 'emerald', progress: financeShare(paid, total) },
          { label: 'Invoiced', value: String(invoiced), icon: FileText, note: 'Deposits with an invoice number', badge: 'Invoiced', tone: 'violet', progress: financeShare(invoiced, total) },
        ];
      }
      case 'bookings': {
        const total = bookingRecords.length;
        const pending = bookingRecords.filter((b) => b.paymentStatus !== 'Paid' && b.paymentStatus !== 'Completed').length;
        const invoiced = bookingRecords.filter((b) => b.invoiceNumber).length;
        const completed = bookingRecords.filter((b) => b.paymentStatus === 'Paid' || b.paymentStatus === 'Completed').length;
        return [
          { label: 'Total Bookings', value: String(total), icon: Calendar, note: 'Meeting room bookings', badge: 'Bookings', tone: 'blue' },
          { label: 'Pending Payment', value: String(pending), icon: Clock, note: 'Bookings awaiting payment', badge: 'Pending', tone: 'amber', progress: financeShare(pending, total) },
          { label: 'Invoiced', value: String(invoiced), icon: FileText, note: 'Bookings with an invoice number', badge: 'Invoiced', tone: 'violet', progress: financeShare(invoiced, total) },
          { label: 'Completed', value: String(completed), icon: CheckCircle2, note: 'Paid or completed bookings', badge: 'Settled', tone: 'emerald', progress: financeShare(completed, total) },
        ];
      }
      case 'payroll': {
        const total = payablePayrollEmployees.length;
        const netPayable = payablePayrollEmployees.reduce((s, e) => s + (e.financials?.netSalary || 0), 0);
        const paid = payablePayrollEmployees.filter((e) => (e.payment?.status || e.financials?.paymentStatus) === 'Paid').length;
        const pendingPay = payablePayrollEmployees.filter((e) => (e.payment?.status || e.financials?.paymentStatus || 'Pending') !== 'Paid').length;
        return [
          { label: 'Total Employees', value: String(total), icon: Users, note: 'Employees in the payroll cycle', badge: 'Payroll', tone: 'blue' },
          { label: 'Net Payable', value: formatCurrency(netPayable), icon: Banknote, note: 'Net salary for this cycle', badge: 'Payable', tone: 'violet' },
          { label: 'Paid', value: String(paid), icon: CheckCircle2, note: 'Employees whose pay was processed', badge: 'Paid', tone: 'emerald', progress: financeShare(paid, total) },
          { label: 'Pending', value: String(pendingPay), icon: Clock, note: 'Employees awaiting pay', badge: 'Pending', tone: 'amber', progress: financeShare(pendingPay, total) },
        ];
      }
      case 'extraCredits': {
        const total = extraCreditRequests.length;
        const pendingExtra = extraCreditRequests.filter((cr) => cr.status !== 'COMPLETED' && cr.status !== 'REJECTED').length;
        const completed = extraCreditRequests.filter((cr) => cr.status === 'COMPLETED').length;
        const rejected = extraCreditRequests.filter((cr) => cr.status === 'REJECTED').length;
        return [
          { label: 'Total Requests', value: String(total), icon: CreditCard, note: 'Tenant credit top-up requests', badge: 'Requests', tone: 'blue' },
          { label: 'Pending', value: String(pendingExtra), icon: Clock, note: 'Requests awaiting action', badge: 'Pending', tone: 'amber', progress: financeShare(pendingExtra, total) },
          { label: 'Completed', value: String(completed), icon: CheckCircle2, note: 'Requests completed', badge: 'Complete', tone: 'emerald', progress: financeShare(completed, total) },
          { label: 'Rejected', value: String(rejected), icon: XCircle, note: 'Requests declined', badge: 'Rejected', tone: 'rose', progress: financeShare(rejected, total) },
        ];
      }
      case 'history': {
        const total = transactionHistory.length;
        const totalAmount = transactionHistory.reduce((s, t) => s + t.amount, 0);
        return [
          { label: 'All Transactions', value: String(total), icon: Clock, note: 'Recorded billing and payment activity', badge: 'Entries', tone: 'blue' },
          { label: 'Total Volume', value: formatCurrency(totalAmount), icon: Banknote, note: 'Value of recorded transactions', badge: 'Volume', tone: 'violet' },
        ];
      }
      case 'rent': {
        const outstanding = rentRecords.filter((r) => r.status !== 'Paid');
        const rentDueCount = rentRecords.filter((r) => r.status === 'Due').length;
        const rentProofCount = rentRecords.filter((r) => r.status === 'Proof Submitted').length;
        const rentPaidCount = rentRecords.filter((r) => r.status === 'Paid').length;
        return [
          { label: 'Outstanding', value: formatCurrency(outstanding.reduce((sum, r) => sum + (r.remaining ?? r.amount ?? 0), 0)), icon: ReceiptIndianRupee, note: 'Unpaid tenant rent balance', badge: 'Open', tone: 'amber', progress: financeShare(outstanding.length, rentRecords.length) },
          { label: 'Due', value: String(rentDueCount), icon: Clock, note: 'Rent cycles awaiting payment', badge: 'Due', tone: 'amber', progress: financeShare(rentDueCount, rentRecords.length) },
          { label: 'Proof Submitted', value: String(rentProofCount), icon: FileText, note: 'Rent cycles with proof to verify', badge: 'Verify', tone: 'violet', progress: financeShare(rentProofCount, rentRecords.length) },
          { label: 'Paid', value: String(rentPaidCount), icon: CheckCircle2, note: 'Rent cycles marked as paid', badge: 'Paid', tone: 'emerald', progress: financeShare(rentPaidCount, rentRecords.length) },
        ];
      }
      case 'virtualOffice': {
        const outstanding = voRecords.reduce((sum, v) => sum + (v.currentPeriod && v.currentPeriod.status !== 'Paid' ? (v.currentPeriod.dueAmount || 0) : 0), 0);
        const voDueCount = voRecords.filter((v) => v.currentPeriod?.status === 'Due').length;
        const voPartialCount = voRecords.filter((v) => v.currentPeriod?.status === 'Partially Paid').length;
        const voPaidCount = voRecords.filter((v) => v.currentPeriod?.status === 'Paid').length;
        return [
          { label: 'Outstanding', value: formatCurrency(outstanding), icon: Building2, note: 'Open balance for current billing cycles', badge: 'Open', tone: 'amber' },
          { label: 'Due', value: String(voDueCount), icon: Clock, note: 'Current cycles awaiting payment', badge: 'Due', tone: 'amber', progress: financeShare(voDueCount, voRecords.length) },
          { label: 'Partially Paid', value: String(voPartialCount), icon: FileText, note: 'Current cycles with a part payment', badge: 'Partial', tone: 'violet', progress: financeShare(voPartialCount, voRecords.length) },
          { label: 'Paid', value: String(voPaidCount), icon: CheckCircle2, note: 'Current cycles marked as paid', badge: 'Paid', tone: 'emerald', progress: financeShare(voPaidCount, voRecords.length) },
        ];
      }
      case 'workation':
      case 'alternateRevenue': {
        const source = activeTab === 'workation' ? 'workation-revenue' : 'alternate-revenue';
        const rows = revenueRecords.filter((r) => r.source === source);
        const received = rows.filter((r) => r.status === 'Received');
        const pending = rows.filter((r) => r.status === 'Pending');
        const tabIcon = activeTab === 'workation' ? Briefcase : Coins;
        return [
          { label: 'Received', value: formatCurrency(received.reduce((s, r) => s + (r.amount || 0), 0)), icon: tabIcon, note: 'Value of recognized revenue', badge: 'Received', tone: 'emerald' },
          { label: 'Pending', value: formatCurrency(pending.reduce((s, r) => s + (r.amount || 0), 0)), icon: Clock, note: 'Revenue awaiting collection', badge: 'Pending', tone: 'amber' },
          { label: 'Received #', value: String(received.length), icon: CheckCircle2, note: 'Entries marked as received', badge: 'Entries', tone: 'emerald', progress: financeShare(received.length, rows.length) },
          { label: 'Pending #', value: String(pending.length), icon: FileText, note: 'Entries awaiting collection', badge: 'Entries', tone: 'amber', progress: financeShare(pending.length, rows.length) },
        ];
      }
      default:
        return [];
    }
  }, [activeTab, tenantBills, rentRecords, voRecords, revenueRecords, bookingRecords, payablePayrollEmployees, extraCreditRequests, transactionHistory, formatCurrency]);

  const activeReportLabel = (() => {
    switch (activeTab) {
      case 'tenant': return 'Tenant Security Deposits';
      case 'rent': return 'Tenant Rent';
      case 'virtualOffice': return 'Virtual Office Rent';
      case 'workation': return 'Workation Revenue';
      case 'alternateRevenue': return 'Alternate Revenue';
      case 'bookings': return 'Meeting Room Bookings';
      case 'payroll': return 'Payroll';
      case 'extraCredits': return 'Extra Credit Requests';
      case 'history': return 'Transaction History';
      default: return 'Billing & Payments';
    }
  })();

  /* ── Handlers: Tenant Billing ── */

  const handleMarkTenantPaid = async (bill: TenantBillingRecord) => {
    if (isProcessingAction) return;
    setIsProcessingAction(true);
    try {
      await markTenantSecurityDepositPaid(bill.recordId || bill.id);
      setTenantBills((prev) => prev.map((b) => (b.id === bill.id ? { ...b, securityDepositPaidStatus: 'Paid' } : b)));
      if (viewingTenantBill?.id === bill.id) setViewingTenantBill((prev) => prev ? { ...prev, securityDepositPaidStatus: 'Paid' } : null);
      toast.success(`Security deposit marked as paid for ${bill.company}.`);
      window.dispatchEvent(new Event('finance:snapshot-updated'));
    } catch (error: any) {
      toast.error(error?.message || 'Failed to mark as paid.');
    } finally {
      setIsProcessingAction(false);
    }
  };

  const handleGenerateTenantInvoice = async (bill: TenantBillingRecord) => {
    if (isProcessingAction) return;
    setIsProcessingAction(true);
    try {
      const res = await generateTenantSecurityDepositInvoice(bill.recordId || bill.id);
      const updated = res?.data?.data || res?.data || {};
      setTenantBills((prev) => prev.map((b) => (b.id === bill.id ? { ...b, invoiceNumber: updated.invoiceNumber || b.invoiceNumber, invoiceFileUrl: updated.invoiceFileUrl || b.invoiceFileUrl, invoiceStatus: 'Generated', invoiceGeneratedAt: new Date().toISOString() } : b)));
      if (viewingTenantBill?.id === bill.id) setViewingTenantBill((prev) => prev ? { ...prev, invoiceNumber: updated.invoiceNumber || prev.invoiceNumber, invoiceFileUrl: updated.invoiceFileUrl || prev.invoiceFileUrl, invoiceStatus: 'Generated' } : null);
      toast.success(`Invoice generated for ${bill.company}.`);
      window.dispatchEvent(new Event('finance:snapshot-updated'));
    } catch (error: any) {
      toast.error(error?.message || 'Failed to generate invoice.');
    } finally {
      setIsProcessingAction(false);
    }
  };

  const handleSendTenantInvoice = async (bill: TenantBillingRecord) => {
    if (isProcessingAction) return;
    setIsProcessingAction(true);
    try {
      await sendTenantSecurityDepositInvoice(bill.recordId || bill.id);
      setTenantBills((prev) => prev.map((b) => (b.id === bill.id ? { ...b, invoiceStatus: 'Sent', invoiceSentAt: new Date().toISOString() } : b)));
      if (viewingTenantBill?.id === bill.id) setViewingTenantBill((prev) => prev ? { ...prev, invoiceStatus: 'Sent' } : null);
      toast.success(`Invoice sent for ${bill.company}.`);
      window.dispatchEvent(new Event('finance:snapshot-updated'));
    } catch (error: any) {
      toast.error(error?.message || 'Failed to send invoice.');
    } finally {
      setIsProcessingAction(false);
    }
  };

  const handleResetTenantInvoice = async (bill: TenantBillingRecord) => {
    if (isProcessingAction) return;
    setIsProcessingAction(true);
    try {
      await resetTenantSecurityDepositInvoice(bill.recordId || bill.id);
      setTenantBills((prev) => prev.map((b) => (b.id === bill.id ? { ...b, invoiceNumber: '', invoiceFileUrl: '', invoiceStatus: 'Pending', invoiceGeneratedAt: '', invoiceSentAt: '' } : b)));
      if (viewingTenantBill?.id === bill.id) setViewingTenantBill((prev) => prev ? { ...prev, invoiceNumber: '', invoiceFileUrl: '', invoiceStatus: 'Pending' } : null);
      toast.success(`Invoice reset for ${bill.company}.`);
      window.dispatchEvent(new Event('finance:snapshot-updated'));
    } catch (error: any) {
      toast.error(error?.message || 'Failed to reset invoice.');
    } finally {
      setIsProcessingAction(false);
    }
  };

  /* ── Handlers: Bookings ── */

  const handleGenerateBookingInvoice = async (booking: BookingRecord) => {
    if (isProcessingAction) return;
    setIsProcessingAction(true);
    try {
      const res = await generateMeetingRoomInvoice(booking.recordId || booking.id);
      const updated = res?.data?.data || res?.data || {};
      setBookingRecords((prev) => prev.map((b) => (b.id === booking.id ? { ...b, invoiceNumber: updated.invoiceNumber || b.invoiceNumber, invoiceFileUrl: updated.invoiceFileUrl || b.invoiceFileUrl, invoiceStatus: 'Generated' } : b)));
      if (viewingBooking?.id === booking.id) setViewingBooking((prev) => prev ? { ...prev, invoiceNumber: updated.invoiceNumber || prev.invoiceNumber, invoiceFileUrl: updated.invoiceFileUrl || prev.invoiceFileUrl, invoiceStatus: 'Generated' } : null);
      toast.success(`Invoice generated for booking ${booking.bookingCode || booking.id}.`);
      window.dispatchEvent(new Event('finance:snapshot-updated'));
    } catch (error: any) {
      toast.error(error?.message || 'Failed to generate invoice.');
    } finally {
      setIsProcessingAction(false);
    }
  };

  const handleSendBookingInvoice = async (booking: BookingRecord) => {
    if (isProcessingAction) return;
    setIsProcessingAction(true);
    try {
      await sendMeetingRoomInvoice(booking.recordId || booking.id);
      setBookingRecords((prev) => prev.map((b) => (b.id === booking.id ? { ...b, invoiceStatus: 'Sent', invoiceSentAt: new Date().toISOString() } : b)));
      if (viewingBooking?.id === booking.id) setViewingBooking((prev) => prev ? { ...prev, invoiceStatus: 'Sent' } : null);
      toast.success(`Invoice sent for booking ${booking.bookingCode || booking.id}.`);
      window.dispatchEvent(new Event('finance:snapshot-updated'));
    } catch (error: any) {
      toast.error(error?.message || 'Failed to send invoice.');
    } finally {
      setIsProcessingAction(false);
    }
  };

  const handleResetBookingInvoice = async (booking: BookingRecord) => {
    if (isProcessingAction) return;
    setIsProcessingAction(true);
    try {
      await resetMeetingRoomInvoice(booking.recordId || booking.id);
      setBookingRecords((prev) => prev.map((b) => (b.id === booking.id ? { ...b, invoiceNumber: '', invoiceFileUrl: '', invoiceStatus: 'Pending' } : b)));
      if (viewingBooking?.id === booking.id) setViewingBooking((prev) => prev ? { ...prev, invoiceNumber: '', invoiceFileUrl: '', invoiceStatus: 'Pending' } : null);
      toast.success(`Invoice reset for booking ${booking.bookingCode || booking.id}.`);
      window.dispatchEvent(new Event('finance:snapshot-updated'));
    } catch (error: any) {
      toast.error(error?.message || 'Failed to reset invoice.');
    } finally {
      setIsProcessingAction(false);
    }
  };

  /* ── Handlers: Payroll ── */

  const handleMarkPayrollPaid = async (employee: PayrollEmployee) => {
    if (isProcessingAction) return;
    setIsProcessingAction(true);
    try {
      await processPayrollPayment(employee.cycleId || payrollData?.currentCycle?.id || '', employee.profileId || employee.id);
      setPayrollData((prev) => {
        if (!prev?.currentCycle?.employees) return prev;
        return {
          ...prev,
          currentCycle: {
            ...prev.currentCycle,
            employees: prev.currentCycle.employees.map((e) => e.id === employee.id ? { ...e, payment: { ...e.payment, status: 'Paid' }, financials: { ...e.financials, paymentStatus: 'Paid' } } : e),
          },
        };
      });
      if (viewingEmployee?.id === employee.id) setViewingEmployee((prev) => prev ? { ...prev, payment: { ...prev.payment, status: 'Paid' }, financials: { ...prev.financials, paymentStatus: 'Paid' } } : null);
      toast.success(`Payment marked Paid for ${employee.name}.`);
      window.dispatchEvent(new Event('finance:snapshot-updated'));
    } catch (error: any) {
      toast.error(error?.message || 'Failed to process payroll payment.');
    } finally {
      setIsProcessingAction(false);
    }
  };

  /* ── Handlers: Extra Credit ── */

  const handleCreditFinanceAction = async (credit: ExtraCreditRequest, action: string) => {
    if (isProcessingAction) return;
    setIsProcessingAction(true);
    try {
      await updateTenantCompanyCreditRequest(credit.tenantCompanyId || '', credit._id || credit.id || '', { status: action });
      setExtraCreditRequests((prev) => prev.map((cr) => ((cr._id || cr.id) === (credit._id || credit.id) ? { ...cr, status: action } : cr)));
      if (viewingExtraCredit?._id === credit._id || viewingExtraCredit?.id === credit.id) setViewingExtraCredit((prev) => prev ? { ...prev, status: action } : null);
      toast.success(`Credit request ${action === 'COMPLETED' ? 'completed' : action === 'REJECTED' ? 'rejected' : 'updated'}.`);
      window.dispatchEvent(new Event('finance:snapshot-updated'));
    } catch (error: any) {
      toast.error(error?.message || 'Failed to update credit request.');
    } finally {
      setIsProcessingAction(false);
    }
  };

  /* ── Handlers: Tenant Rent ── */

  const handleVerifyRentPayment = async (rent: TenantRentRecord, paymentId?: string, receiptFile?: File | null) => {
    if (isProcessingAction) return;
    setIsProcessingAction(true);
    try {
      const payload: Record<string, any> = {};
      if (paymentId) payload.paymentId = paymentId;
      else {
        if (rentOfflineAmount) payload.amount = rentOfflineAmount;
        if (rentOfflineRef) payload.transactionReference = rentOfflineRef;
        if (applyRentTax) payload.applyTax = true;
      }
      const res = await markTenantRentPaid(rent.id, payload, receiptFile || undefined);
      const updated = res?.rent || res;
      setRentRecords((prev) => prev.map((r) => (r.id === rent.id ? { ...r, ...updated } : r)));
      if (viewingRent?.id === rent.id) setViewingRent((prev) => (prev ? { ...prev, ...updated } : null));
      toast.success(updated?.status === 'Paid' ? `Rent fully paid for ${rent.companyName}.` : `Payment verified for ${rent.companyName}.`);
      if (paymentId) setRentReceiptFiles((prev) => { const next = { ...prev }; delete next[paymentId]; return next; });
      else setRentOfflineReceiptFile(null);
      setShowRentOfflineForm(false);
      setRentOfflineAmount('');
      setRentOfflineRef('');
      window.dispatchEvent(new Event('finance:snapshot-updated'));
    } catch (error: any) {
      toast.error(error?.message || 'Failed to verify rent payment.');
    } finally {
      setIsProcessingAction(false);
    }
  };

  const handleReturnRentProof = async (rent: TenantRentRecord) => {
    if (isProcessingAction || !rentReturnNote.trim()) return;
    setIsProcessingAction(true);
    try {
      const payload: Record<string, any> = { reason: rentReturnNote.trim() };
      if (rentReturnPaymentId) payload.paymentId = rentReturnPaymentId;
      const res = await returnTenantRentProof(rent.id, payload);
      const updated = res?.rent || res;
      setRentRecords((prev) => prev.map((r) => (r.id === rent.id ? { ...r, ...updated } : r)));
      if (viewingRent?.id === rent.id) setViewingRent((prev) => (prev ? { ...prev, ...updated } : null));
      toast.success(`Payment proof returned for ${rent.companyName} (${rent.periodLabel || rent.periodKey}).`);
      setShowRentReturn(false);
      setRentReturnNote('');
      setRentReturnPaymentId('');
      window.dispatchEvent(new Event('finance:snapshot-updated'));
    } catch (error: any) {
      toast.error(error?.message || 'Failed to return payment proof.');
    } finally {
      setIsProcessingAction(false);
    }
  };

  /* ── Handlers: Virtual Office Rent ── */

  const handleMarkVoPaid = async (vo: VirtualOfficeRentRecord) => {
    if (isProcessingAction) return;
    setIsProcessingAction(true);
    try {
      const payload: Record<string, any> = {};
      if (voPaymentAmount) payload.amount = voPaymentAmount;
      if (voTransactionId) payload.transactionId = voTransactionId;
      if (voTargetPeriodStart) payload.periodStart = voTargetPeriodStart;
      if (applyVoTax) payload.applyTax = true;
      const res = await markVirtualOfficeRentPaid(vo.id, payload, voReceiptFile || undefined);
      const updated = res?.record || res;
      setVoRecords((prev) => prev.map((v) => (v.id === vo.id ? { ...v, ...updated } : v)));
      if (viewingVo?.id === vo.id) setViewingVo((prev) => (prev ? { ...prev, ...updated } : null));
      const targetLabel = (viewingVo?.openPeriods || []).find((p) => p.periodStart === voTargetPeriodStart)?.monthLabel
        || vo.currentPeriod?.monthLabel || 'current period';
      toast.success(`Payment recorded for ${vo.clientName} (${targetLabel}).`);
      setVoReceiptFile(null);
      setVoPaymentAmount('');
      setVoTransactionId('');
      setVoTargetPeriodStart('');
      window.dispatchEvent(new Event('finance:snapshot-updated'));
    } catch (error: any) {
      toast.error(error?.message || 'Failed to record virtual office rent payment.');
    } finally {
      setIsProcessingAction(false);
    }
  };

  // The open (unpaid) period the Record Payment form targets — defaults to the
  // first open period (the current cycle unless a month was missed).
  const getVoTargetPeriod = (vo: VirtualOfficeRentRecord | null) =>
    vo?.openPeriods?.find((p) => p.periodStart === voTargetPeriodStart) || vo?.openPeriods?.[0] || null;

  /* ── Handlers: Manual Revenue (Workation / Alternate) ── */

  const refreshRevenueEntries = async () => {
    try {
      const res = await getFinanceRevenueEntries(isFounder && unitScope !== 'current' ? { workspaceId: unitScope } : undefined);
      const data = res?.data?.data || res?.data || res || {};
      setRevenueRecords(Array.isArray(data) ? data : Array.isArray(data?.records) ? data.records : []);
    } catch (error: any) {
      toast.error(error?.message || 'Failed to refresh revenue entries.');
    }
  };

  const openAddRevenue = () => {
    setAddRevenueForm({
      entityName: '', category: '', amount: '', revenueDate: new Date().toISOString().slice(0, 10),
      paymentStatus: 'Pending', paymentMethod: '', reference: '', billingPeriodLabel: '', note: '',
    });
    setAddRevenueFile(null);
    setAddRevenueError('');
    setApplyRevenueTax(false);
    setShowAddRevenue(true);
  };

  const handleAddRevenueSubmit = async () => {
    if (isSubmittingRevenue) return;
    const source = activeTab === 'workation' ? 'workation-revenue' : 'alternate-revenue';
    if (!addRevenueForm.entityName.trim()) { setAddRevenueError('Client/customer name is required.'); return; }
    if (!(Number(addRevenueForm.amount) > 0)) { setAddRevenueError('Amount must be greater than zero.'); return; }
    if (!addRevenueForm.revenueDate) { setAddRevenueError('Revenue date is required.'); return; }
    if (source === 'alternate-revenue' && !addRevenueForm.category) { setAddRevenueError('A revenue category is required for alternate revenue.'); return; }
    setIsSubmittingRevenue(true);
    setAddRevenueError('');
    try {
      await createFinanceRevenueEntry({ source, ...addRevenueForm, applyTax: applyRevenueTax || undefined, document: addRevenueFile || undefined });
      toast.success('Revenue entry created.');
      setShowAddRevenue(false);
      setApplyRevenueTax(false);
      await refreshRevenueEntries();
      window.dispatchEvent(new Event('finance:snapshot-updated'));
    } catch (error: any) {
      setAddRevenueError(error?.message || 'Failed to create revenue entry.');
    } finally {
      setIsSubmittingRevenue(false);
    }
  };

  const handleConfirmRevenue = async (entry: RevenueRecord) => {
    if (isProcessingAction) return;
    setIsProcessingAction(true);
    try {
      await confirmFinanceRevenueEntry(entry.id);
      toast.success(`Revenue confirmed for ${entry.entityName}.`);
      await refreshRevenueEntries();
      window.dispatchEvent(new Event('finance:snapshot-updated'));
    } catch (error: any) {
      toast.error(error?.message || 'Failed to confirm revenue.');
    } finally {
      setIsProcessingAction(false);
    }
  };

  const handleReverseRevenue = async (entry: RevenueRecord) => {
    if (isProcessingAction || !reverseReason.trim()) return;
    setIsProcessingAction(true);
    try {
      await reverseFinanceRevenueEntry(entry.id, { reason: reverseReason.trim() });
      toast.success(`Revenue reversed for ${entry.entityName}.`);
      setShowReverseRevenue(false);
      setReverseReason('');
      setViewingRevenue(null);
      await refreshRevenueEntries();
      window.dispatchEvent(new Event('finance:snapshot-updated'));
    } catch (error: any) {
      toast.error(error?.message || 'Failed to reverse revenue.');
    } finally {
      setIsProcessingAction(false);
    }
  };

  /* ── Export handler ── */

  const handleExportActiveReport = async ({ format, dataWindow, period, reportMonth, dateFrom, dateTo }: ExportParams) => {
    const reportFormat = String(format).toLowerCase() === 'excel' ? 'Excel' : 'PDF';
    const fiscalYearLabel = selectedFY || DEFAULT_FISCAL_YEAR;
    const exportPeriodLabel = period || `${fiscalYearLabel} Ledger`;
    const filterPeriod = (rows: any[], fields: string[]) => rows.filter((row) => {
      const value = fields.map((field) => row?.[field]).find(Boolean);
      return isDateInExportPeriod(value, { dateFrom, dateTo });
    });
    const periodTenantBills = filterPeriod(visibleTenantBills, ['dueDate', 'invoiceDate', 'createdAt', 'updatedAt']);
    const periodBookings = filterPeriod(visibleBookings, ['date', 'bookingDate', 'createdAt']);
    const periodPayrollHistory = filterPeriod(payrollData?.history || [], ['sentToFinanceAt', 'processedOn', 'createdAt']);
    const periodExtraCredits = filterPeriod(visibleExtraCredits, ['requestedAt', 'createdAt', 'updatedAt']);
    const periodTransactions = filterPeriod(transactionHistory, ['date', 'paidAt', 'createdAt']);
    const periodRentRecords = filterPeriod(visibleRentRecords, ['dueDate', 'submittedAt', 'paidAt', 'createdAt']);
    const periodVoRecords = filterPeriod(visibleVoRecords, ['rentDate', 'createdAt']);
    const periodRevenueEntries = filterPeriod(visibleRevenueRecords, ['revenueDate', 'createdAt']);

    const reportConfigByTab: Record<string, any> = {
      tenant: {
        title: `Billing - Tenant Security Deposits - ${fiscalYearLabel}`,
        period: `${exportPeriodLabel} Tenant Deposits`,
        description: `Tenant security deposit report for ${exportPeriodLabel}.`,
        sourceRef: 'finance-tenant-deposits',
        reportRows: buildTenantBillingReportRows(periodTenantBills, { fiscalYear: selectedFY, statusFilter, searchQuery, currency: workspacePreferences.currency }),
        hasData: periodTenantBills.length > 0,
      },
      bookings: {
        title: `Billing - Meeting Room Bookings - ${fiscalYearLabel}`,
        period: `${exportPeriodLabel} Bookings`,
        description: `Meeting room booking invoice report for ${exportPeriodLabel}.`,
        sourceRef: 'finance-booking-invoices',
        reportRows: buildBookingReportRows(periodBookings, { fiscalYear: selectedFY, statusFilter, searchQuery, currency: workspacePreferences.currency }),
        hasData: periodBookings.length > 0,
      },
      payroll: {
        title: `Billing - Payroll - ${fiscalYearLabel}`,
        period: `${exportPeriodLabel} Payroll`,
        description: `Payroll report for ${exportPeriodLabel}.`,
        sourceRef: 'finance-payroll',
        reportRows: buildPayrollReportRows(filteredPayrollEmployees, selectedPayrollCycle, periodPayrollHistory, { fiscalYear: selectedFY, statusFilter, searchQuery, currency: workspacePreferences.currency }),
        hasData: filteredPayrollEmployees.length > 0 || periodPayrollHistory.length > 0,
      },
      extraCredits: {
        title: `Billing - Extra Credit Requests - ${fiscalYearLabel}`,
        period: `${exportPeriodLabel} Extra Credits`,
        description: `Extra credit request report for ${exportPeriodLabel}.`,
        sourceRef: 'finance-extra-credits',
        reportRows: buildExtraCreditReportRows(periodExtraCredits, { fiscalYear: selectedFY, statusFilter, searchQuery, currency: workspacePreferences.currency }),
        hasData: periodExtraCredits.length > 0,
      },
      rent: {
        title: `Billing - Tenant Rent - ${fiscalYearLabel}`,
        period: `${exportPeriodLabel} Tenant Rent`,
        description: `Tenant monthly rent receivables report for ${exportPeriodLabel}.`,
        sourceRef: 'finance-tenant-rent',
        reportRows: buildTenantRentReportRows(periodRentRecords, { fiscalYear: selectedFY, statusFilter, searchQuery, currency: workspacePreferences.currency }),
        hasData: periodRentRecords.length > 0,
      },
      virtualOffice: {
        title: `Billing - Virtual Office Rent - ${fiscalYearLabel}`,
        period: `${exportPeriodLabel} Virtual Office Rent`,
        description: `Virtual office current billing period rent report for ${exportPeriodLabel}.`,
        sourceRef: 'finance-virtual-office-rent',
        reportRows: buildVirtualOfficeRentReportRows(periodVoRecords, { fiscalYear: selectedFY, statusFilter, searchQuery, currency: workspacePreferences.currency }),
        hasData: periodVoRecords.length > 0,
      },
      workation: {
        title: `Billing - Workation Revenue - ${fiscalYearLabel}`,
        period: `${exportPeriodLabel} Workation Revenue`,
        description: `Workation revenue report for ${exportPeriodLabel}.`,
        sourceRef: 'finance-workation-revenue',
        reportRows: buildRevenueReportRows(periodRevenueEntries, { fiscalYear: selectedFY, statusFilter, searchQuery, currency: workspacePreferences.currency }, 'Workation Revenue'),
        hasData: periodRevenueEntries.length > 0,
      },
      alternateRevenue: {
        title: `Billing - Alternate Revenue - ${fiscalYearLabel}`,
        period: `${exportPeriodLabel} Alternate Revenue`,
        description: `Alternate revenue report for ${exportPeriodLabel}.`,
        sourceRef: 'finance-alternate-revenue',
        reportRows: buildRevenueReportRows(periodRevenueEntries, { fiscalYear: selectedFY, statusFilter, searchQuery, currency: workspacePreferences.currency }, 'Alternate Revenue'),
        hasData: periodRevenueEntries.length > 0,
      },
      history: {
        title: `Billing - Transaction History - ${fiscalYearLabel}`,
        period: `${exportPeriodLabel} Transactions`,
        description: `Transaction history report for ${exportPeriodLabel}.`,
        sourceRef: 'finance-transaction-history',
        reportRows: buildHistoryReportRows(periodTransactions, { fiscalYear: selectedFY, searchQuery, currency: workspacePreferences.currency }),
        hasData: periodTransactions.length > 0,
      },
    };

    const selectedReport = reportConfigByTab[activeTab];
    if (!selectedReport?.hasData) {
      toast.error(`No ${activeReportLabel.toLowerCase()} data to export for ${exportPeriodLabel}.`);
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
      });
      await downloadReportFile(response?.data?.download?.url, { openInNewTab: false });
      window.dispatchEvent(new Event('reports:refresh'));
      toast.success(`${reportFormat} ${activeReportLabel.toLowerCase()} report downloaded and saved to Reports.`);
    } catch (exportError: any) {
      toast.error(exportError?.message || 'Failed to export report.');
    }
  };

  if (isLoading) return <TablePageSkeleton rows={6} columns={6} />;

  const statusOptions =
    activeTab === 'rent' ? ['All', 'Due', 'Proof Submitted', 'Paid', 'Overdue']
      : activeTab === 'workation' || activeTab === 'alternateRevenue' ? ['All', 'Pending', 'Received', 'Reversal']
      : activeTab === 'virtualOffice' ? ['All', 'Paid', 'Due', 'Partially Paid', 'Overdue']
      : ['All', 'Paid', 'Pending', 'Generated', 'Sent', 'Failed', 'Rejected'];

  const tableTools = (
    <div className="flex flex-wrap items-center gap-2 sm:gap-3">
      {isFounder && (
        <UnitScopeSelector tourId="finance-unit-scope" value={unitScope} onChange={setUnitScope} allowAllUnits={false} />
      )}
      <ReportExportButton data-tour="finance-export" onClick={() => setShowExportModal(true)} />
    </div>
  );

  return (
    <div data-active-tab={activeTab} className="min-h-full text-[#0F172A] font-sans text-[12px]">
      <PageFrame>
        <div className="flex flex-col gap-4">

          {/* ── Header ── */}
          <ModuleHeader
            tourId="finance-billing-page-header"
            icon={Receipt}
            title={isDedicatedRoute ? BILLING_SECTION_META[routeSection!].title : 'Billing & Payments'}
            subtitle={isDedicatedRoute ? BILLING_SECTION_META[routeSection!].subtitle : 'Core Module | Invoicing, payroll & payment management'}
            actions={tableTools}
          />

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

          {/* ── Pill Tabs (DESIGN.md: pill-style with blue active bg) — only when reached without a dedicated section route ── */}
          {!isDedicatedRoute && (
            <div data-tour="finance-billing-page-tabs" className="mb-3 overflow-x-auto overscroll-x-contain rounded-2xl border border-slate-100 bg-white p-1 shadow-sm [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              <div className="flex w-full min-w-max flex-nowrap gap-1.5" role="tablist" aria-label="Billing and payment sections">
                {tabs.map((tab) => {
                  const Icon = tab.icon;
                  return (
                    <button
                      key={tab.key}
                      type="button"
                      role="tab"
                      aria-selected={activeTab === tab.key}
                      onClick={() => { setActiveTab(tab.key); setStatusFilter('All'); }}
                      className={`flex min-w-[8.5rem] flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-4 py-2 text-[10px] font-pmedium uppercase tracking-widest transition-all sm:min-w-[10rem] ${
                        activeTab === tab.key
                          ? 'bg-[#2563EB] text-white shadow-sm'
                          : 'text-slate-500 hover:bg-slate-50 hover:text-slate-900'
                      }`}
                    >
                      <Icon size={14} className="shrink-0" />
                      {tab.label}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* ── Stat Cards ── */}
          <MetricCardGrid
            tourId="finance-billing-page-stats"
            columns={4}
            cards={statCards}
          />

          {/* ── Tenant deposits ── */}
          {activeTab === 'tenant' && (
            <DataTable
              tableTourId="finance-billing-page-records"
              searchTourId="finance-billing-page-search"
              rows={visibleTenantBills}
              rowKey={(bill) => String(bill.id)}
              pageSize={15}
              emptyText={tenantBills.length === 0 ? "No tenant billing yet. It starts when a tenant company is added." : "No tenant billing records found."}
              emptyAction={tenantBills.length === 0 ? { label: "Open Tenant Companies", to: "/department-accesses/sales-department/tenant-companies" } : undefined}
              searchValue={searchQuery}
              onSearchChange={setSearchQuery}
              searchPlaceholder="Search company, package or invoice"
              toolbarTourId="finance-billing-page-filters"
              filters={
                <>
                  <FilterSelect
                    aria-label="Filter by financial year"
                    value={selectedFY}
                    onChange={(e) => setSelectedFY(e.target.value)}
                  >
                    {fiscalYearOptions.map((year: string) => (
                      <option key={year} value={year}>{year}</option>
                    ))}
                  </FilterSelect>
                  <FilterSelect
                    aria-label="Filter by status"
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                  >
                    {statusOptions.map((opt: string) => (
                      <option key={opt} value={opt}>{opt === 'All' ? 'All statuses' : opt}</option>
                    ))}
                  </FilterSelect>
                </>
              }
              columns={[
                {
                  key: 'company',
                  header: 'Company',
                  render: (bill) => (
                    <p className="flex items-center gap-1.5 font-pmedium text-slate-900">
                      <Building2 size={13} className="text-slate-400" /> {bill.company}
                    </p>
                  ),
                },
                {
                  key: 'package',
                  header: 'Package',
                  render: (bill) => (
                    <div>
                      <p className="font-pmedium text-slate-700">{bill.packageName || bill.package || '-'}</p>
                      <p className="text-[9px] font-pmedium text-slate-400">{bill.seats} seats | {bill.contractDurationMonths}m</p>
                    </div>
                  ),
                },
                {
                  key: 'deposit',
                  header: 'Deposit',
                  className: 'font-pmedium text-slate-900',
                  render: (bill) => formatCurrency(bill.securityDepositAmount || 0),
                },
                {
                  key: 'invoice',
                  header: 'Invoice',
                  render: (bill) =>
                    bill.invoiceNumber ? (
                      <div className="space-y-0.5">
                        <p className="text-[10px] font-pmedium text-blue-600">{bill.invoiceNumber}</p>
                        <p className="text-[9px] font-pmedium text-slate-400">{bill.invoiceStatus}</p>
                      </div>
                    ) : (
                      <span className="text-[9px] font-pmedium text-slate-400 uppercase">Not Generated</span>
                    ),
                },
                {
                  key: 'status',
                  header: 'Status',
                  render: (bill) => getStatusBadge(bill.securityDepositPaidStatus || bill.invoiceStatus),
                },
              ]}
              actions={(bill) => (
                <button
                  onClick={() => setViewingTenantBill(bill)}
                  className="p-2 bg-white border border-slate-200 text-slate-600 hover:bg-slate-50 hover:text-slate-900 rounded-lg transition-all shadow-sm"
                  title="View"
                >
                  <Eye size={14} />
                </button>
              )}
            />
          )}

          {/* ── Tenant rent ── */}
          {activeTab === 'rent' && (
            <DataTable
              tableTourId="finance-billing-page-records"
              searchTourId="finance-billing-page-search"
              rows={visibleRentRecords}
              rowKey={(rent) => String(rent.recordId || rent.id)}
              pageSize={15}
              emptyText={rentRecords.length === 0 ? "No tenant rent yet. It starts when a tenant company is added." : "No tenant rent records found."}
              emptyAction={rentRecords.length === 0 ? { label: "Open Tenant Companies", to: "/department-accesses/sales-department/tenant-companies" } : undefined}
              searchValue={searchQuery}
              onSearchChange={setSearchQuery}
              searchPlaceholder="Search tenant, period or status"
              toolbarTourId="finance-billing-page-filters"
              filters={
                <>
                  <FilterSelect
                    aria-label="Filter by financial year"
                    value={selectedFY}
                    onChange={(e) => setSelectedFY(e.target.value)}
                  >
                    {fiscalYearOptions.map((year: string) => (
                      <option key={year} value={year}>{year}</option>
                    ))}
                  </FilterSelect>
                  <FilterSelect
                    aria-label="Filter by status"
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                  >
                    {statusOptions.map((opt: string) => (
                      <option key={opt} value={opt}>{opt === 'All' ? 'All statuses' : opt}</option>
                    ))}
                  </FilterSelect>
                </>
              }
              columns={[
                {
                  key: 'tenant',
                  header: 'Tenant',
                  render: (rent) => (
                    <div>
                      <p className="flex items-center gap-1.5 font-pmedium text-slate-900">
                        <Building2 size={13} className="text-slate-400" /> {rent.companyName}
                      </p>
                      <p className="text-[9px] font-pmedium text-slate-400">{rent.tenantCode || rent.id}</p>
                    </div>
                  ),
                },
                {
                  key: 'period',
                  header: 'Period',
                  className: 'font-pmedium text-slate-700',
                  render: (rent) => rent.periodLabel || rent.periodKey || '-',
                },
                {
                  key: 'due',
                  header: 'Due Date',
                  className: 'font-pmedium text-slate-700',
                  render: (rent) => rent.dueDateLabel || '-',
                },
                {
                  key: 'amount',
                  header: 'Amount',
                  className: 'font-pmedium text-slate-900',
                  render: (rent) => (
                    <div>
                      {formatCurrency(rent.amount || 0)}
                      {rent.status !== 'Paid' && typeof rent.remaining === 'number' && rent.remaining < (rent.amount || 0) && (
                        <p className="text-[9px] font-pmedium text-rose-500">Remaining: {formatCurrency(rent.remaining)}</p>
                      )}
                    </div>
                  ),
                },
                {
                  key: 'proof',
                  header: 'Proof',
                  render: (rent) =>
                    rent.paymentProof?.fileUrl ? (
                      <a href={rent.paymentProof.fileUrl} target="_blank" rel="noopener noreferrer" className="text-[10px] font-pmedium text-blue-600 hover:text-blue-800 inline-flex items-center gap-1">
                        <FileText size={11} /> View
                      </a>
                    ) : (
                      <span className="text-[9px] font-pmedium text-slate-400 uppercase">Not Submitted</span>
                    ),
                },
                {
                  key: 'status',
                  header: 'Status',
                  render: (rent) => getRentStatusBadge(rent.isOverdue ? 'Overdue' : rent.status),
                },
              ]}
              actions={(rent) => (
                <button
                  onClick={() => setViewingRent(rent)}
                  className="p-2 bg-white border border-slate-200 text-slate-600 hover:bg-slate-50 hover:text-slate-900 rounded-lg transition-all shadow-sm"
                  title="View"
                >
                  <Eye size={14} />
                </button>
              )}
            />
          )}

          {/* ── Virtual office rent ── */}
          {activeTab === 'virtualOffice' && (
            <DataTable
              tableTourId="finance-billing-page-records"
              searchTourId="finance-billing-page-search"
              rows={visibleVoRecords}
              rowKey={(vo) => String(vo.id)}
              pageSize={15}
              emptyText={voRecords.length === 0 ? "No virtual office rent yet. It starts when a virtual office client is added." : "No virtual office rent records found."}
              emptyAction={voRecords.length === 0 ? { label: "Open Virtual Offices", to: "/department-accesses/sales-department/virtual-offices/list" } : undefined}
              searchValue={searchQuery}
              onSearchChange={setSearchQuery}
              searchPlaceholder="Search client, service or status"
              toolbarTourId="finance-billing-page-filters"
              filters={
                <>
                  <FilterSelect
                    aria-label="Filter by financial year"
                    value={selectedFY}
                    onChange={(e) => setSelectedFY(e.target.value)}
                  >
                    {fiscalYearOptions.map((year: string) => (
                      <option key={year} value={year}>{year}</option>
                    ))}
                  </FilterSelect>
                  <FilterSelect
                    aria-label="Filter by status"
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                  >
                    {statusOptions.map((opt: string) => (
                      <option key={opt} value={opt}>{opt === 'All' ? 'All statuses' : opt}</option>
                    ))}
                  </FilterSelect>
                </>
              }
              columns={[
                {
                  key: 'client',
                  header: 'Client',
                  render: (vo) => (
                    <div>
                      <p className="flex items-center gap-1.5 font-pmedium text-slate-900">
                        <Building2 size={13} className="text-slate-400" /> {vo.clientName || '—'}
                      </p>
                      <p className="text-[9px] font-pmedium text-slate-400">{vo.recordCode}{vo.serviceName ? ` · ${vo.serviceName}` : ''}</p>
                    </div>
                  ),
                },
                {
                  key: 'period',
                  header: 'Current Period',
                  className: 'font-pmedium text-slate-700',
                  render: (vo) => vo.currentPeriod?.monthLabel || '—',
                },
                {
                  key: 'paidThrough',
                  header: 'Paid Through',
                  className: 'font-pmedium text-slate-700',
                  render: (vo) => vo.currentPeriod?.paidThroughLabel || '—',
                },
                {
                  key: 'dueDate',
                  header: 'Due Date',
                  className: 'font-pmedium text-slate-700',
                  render: (vo) => vo.currentPeriod?.dueDateLabel || vo.rentDateLabel || '—',
                },
                {
                  key: 'rent',
                  header: 'Monthly Rent',
                  className: 'font-pmedium text-slate-900',
                  render: (vo) => formatCurrency(vo.monthlyRent || 0),
                },
                {
                  key: 'paidDue',
                  header: 'Paid / Due',
                  render: (vo) => (
                    <div>
                      <p className="text-[10px] font-pmedium text-emerald-600">Paid: {formatCurrency(vo.currentPeriod?.paidAmount || 0)}</p>
                      <p className="text-[10px] font-pmedium text-rose-500">Due: {formatCurrency(vo.currentPeriod?.dueAmount || 0)}</p>
                    </div>
                  ),
                },
                {
                  key: 'status',
                  header: 'Status',
                  render: (vo) => (
                    <div className="flex flex-col items-start gap-1">
                      {getRentStatusBadge(vo.currentPeriod?.status || vo.rentStatus || 'Due')}
                      {(vo.missedCount ?? 0) > 0 && (
                        <span className="text-[9px] font-pmedium text-amber-600">{vo.missedCount} missed month{(vo.missedCount ?? 0) > 1 ? 's' : ''}</span>
                      )}
                    </div>
                  ),
                },
              ]}
              actions={(vo) => (
                <button
                  type="button"
                  onClick={() => {
                    const defaultTarget = vo.openPeriods?.find((p) => p.periodStart === vo.currentPeriod?.periodStart) || vo.openPeriods?.[0];
                    setViewingVo(vo);
                    setVoPaymentAmount('');
                    setVoTransactionId('');
                    setVoReceiptFile(null);
                    setVoTargetPeriodStart(defaultTarget?.periodStart || '');
                  }}
                  className="p-2 bg-white border border-slate-200 text-slate-600 hover:bg-slate-50 hover:text-slate-900 rounded-lg transition-all shadow-sm"
                  title="View"
                >
                  <Eye size={14} />
                </button>
              )}
            />
          )}

          {/* ── Workation / alternate revenue ── */}
          {(activeTab === 'workation' || activeTab === 'alternateRevenue') && (
            <DataTable
              tableTourId="finance-billing-page-records"
              searchTourId="finance-billing-page-search"
              rows={visibleRevenueRecords}
              rowKey={(entry) => String(entry.id)}
              pageSize={15}
              emptyText={`No revenue entries yet. Use "Add Revenue" to record ${activeTab === 'workation' ? 'workation' : 'alternate'} income.`}
              searchValue={searchQuery}
              onSearchChange={setSearchQuery}
              searchPlaceholder="Search client, category or reference"
              toolbarTourId="finance-billing-page-filters"
              filters={
                <>
                  <FilterSelect
                    aria-label="Filter by financial year"
                    value={selectedFY}
                    onChange={(e) => setSelectedFY(e.target.value)}
                  >
                    {fiscalYearOptions.map((year: string) => (
                      <option key={year} value={year}>{year}</option>
                    ))}
                  </FilterSelect>
                  <FilterSelect
                    aria-label="Filter by status"
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                  >
                    {statusOptions.map((opt: string) => (
                      <option key={opt} value={opt}>{opt === 'All' ? 'All statuses' : opt}</option>
                    ))}
                  </FilterSelect>
                </>
              }
              toolbarActions={
                <button
                  type="button"
                  onClick={openAddRevenue}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#2563EB] px-4 py-2.5 text-xs font-pmedium text-white shadow-sm transition-all hover:bg-primary/95"
                >
                  <Plus size={14} /> Add Revenue
                </button>
              }
              columns={[
                {
                  key: 'client',
                  header: 'Client',
                  render: (entry) => (
                    <div>
                      <p className="flex items-center gap-1.5 font-pmedium text-slate-900">
                        {activeTab === 'workation' ? <Briefcase size={13} className="text-slate-400" /> : <Coins size={13} className="text-slate-400" />} {entry.entityName || '—'}
                      </p>
                      <p className="text-[9px] font-pmedium text-slate-400">
                        {entry.entryCode}{entry.billingPeriodLabel ? ` · ${entry.billingPeriodLabel}` : ''}
                        {entry.document?.fileUrl && (
                          <> · <a href={entry.document.fileUrl} target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:text-blue-800 inline-flex items-center gap-0.5"><FileText size={9} /> Document</a></>
                        )}
                      </p>
                    </div>
                  ),
                },
                {
                  key: 'category',
                  header: 'Category',
                  className: 'font-pmedium text-slate-700',
                  render: (entry) => entry.category || '—',
                },
                {
                  key: 'date',
                  header: 'Revenue Date',
                  className: 'font-pmedium text-slate-700',
                  render: (entry) => entry.revenueDateLabel || '—',
                },
                {
                  key: 'amount',
                  header: 'Amount',
                  className: 'font-pmedium text-slate-900',
                  render: (entry) => (
                    <div>
                      {formatCurrency(entry.amount || 0)}
                      {(entry.taxAmount ?? 0) > 0 && (
                        <p className="text-[9px] font-pmedium text-slate-400">+ {formatCurrency(entry.taxAmount)} {entry.taxLabel || 'Tax'} · Total {formatCurrency(entry.totalAmount || entry.amount || 0)}</p>
                      )}
                    </div>
                  ),
                },
                {
                  key: 'method',
                  header: 'Method / Reference',
                  className: 'font-pmedium text-slate-600',
                  render: (entry) => `${entry.paymentMethod || '—'}${entry.reference ? ` · ${entry.reference}` : ''}`,
                },
                {
                  key: 'status',
                  header: 'Status',
                  render: (entry) => getRentStatusBadge(entry.isReversed ? 'Reversed' : entry.status),
                },
              ]}
              actions={(entry) => (
                <>
                  {entry.isPending && !entry.isReversed && (
                    <button
                      type="button"
                      onClick={() => void handleConfirmRevenue(entry)}
                      disabled={isReadOnly || isProcessingAction}
                      title={isReadOnly ? readOnlyTooltip : "Recognize this revenue as received"}
                      className="p-2 bg-green-600 border border-green-600 text-white hover:bg-green-700 rounded-lg transition-all shadow-sm disabled:opacity-60"
                    >
                      <CheckCircle2 size={14} />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => { setViewingRevenue(entry); setShowReverseRevenue(false); setReverseReason(''); }}
                    title="View details"
                    className="p-2 bg-white border border-slate-200 text-slate-600 hover:bg-slate-50 hover:text-slate-900 rounded-lg transition-all shadow-sm"
                  >
                    <Eye size={14} />
                  </button>
                </>
              )}
            />
          )}

          {/* ── Bookings ── */}
          {activeTab === 'bookings' && (
            <BookingPayoutRevenue
              bookingType="MeetingRoom"
              workspaceId={isFounder && unitScope !== 'current' ? unitScope : undefined}
            />
          )}
          {activeTab === 'bookings' && (
            <DataTable
              tableTourId="finance-billing-page-records"
              searchTourId="finance-billing-page-search"
              rows={visibleBookings}
              rowKey={(booking) => String(booking.id)}
              pageSize={15}
              emptyText="No booking records found."
              searchValue={searchQuery}
              onSearchChange={setSearchQuery}
              searchPlaceholder="Search guest, room or status"
              toolbarTourId="finance-billing-page-filters"
              filters={
                <>
                  <FilterSelect
                    aria-label="Filter by financial year"
                    value={selectedFY}
                    onChange={(e) => setSelectedFY(e.target.value)}
                  >
                    {fiscalYearOptions.map((year: string) => (
                      <option key={year} value={year}>{year}</option>
                    ))}
                  </FilterSelect>
                  <FilterSelect
                    aria-label="Filter by status"
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                  >
                    {statusOptions.map((opt: string) => (
                      <option key={opt} value={opt}>{opt === 'All' ? 'All statuses' : opt}</option>
                    ))}
                  </FilterSelect>
                </>
              }
              columns={[
                {
                  key: 'bookedBy',
                  header: 'Booked By',
                  render: (booking) => (
                    <div>
                      <p className="font-pmedium text-slate-900">{booking.bookedByName || 'Guest'}</p>
                      {booking.clientCompany && <p className="text-[9px] font-pmedium text-slate-400">{booking.clientCompany}</p>}
                    </div>
                  ),
                },
                {
                  key: 'room',
                  header: 'Room',
                  className: 'font-pmedium text-slate-700',
                  render: (booking) => booking.roomName || booking.resourceName || '-',
                },
                {
                  key: 'date',
                  header: 'Date / Time',
                  render: (booking) => (
                    <div>
                      <p className="font-pmedium text-slate-700">{booking.date || booking.dateLabel || '-'}</p>
                      <p className="text-[9px] font-pmedium text-slate-400">{booking.startTime || booking.timeSlot || ''}{booking.startTime && booking.endTime ? ` - ${booking.endTime}` : ''}</p>
                    </div>
                  ),
                },
                {
                  key: 'amount',
                  header: 'Amount',
                  className: 'font-pmedium text-slate-900',
                  render: (booking) => formatCurrency(booking.totalAmount || booking.amount || 0),
                },
                {
                  key: 'status',
                  header: 'Status',
                  render: (booking) => getStatusBadge(booking.paymentStatus || booking.invoiceStatus),
                },
              ]}
              actions={(booking) => (
                <button
                  onClick={() => setViewingBooking(booking)}
                  className="p-2 bg-white border border-slate-200 text-slate-600 hover:bg-slate-50 hover:text-slate-900 rounded-lg transition-all shadow-sm"
                  title="View"
                >
                  <Eye size={14} />
                </button>
              )}
            />
          )}

          {/* ── Payroll ── */}
          {activeTab === 'payroll' && (
            <DataTable
              tableTourId="finance-billing-page-records"
              searchTourId="finance-billing-page-search"
              rows={filteredPayrollEmployees}
              rowKey={(emp) => String(emp.id)}
              pageSize={15}
              emptyText="No payroll records found."
              searchValue={searchQuery}
              onSearchChange={setSearchQuery}
              searchPlaceholder="Search employee, department or status"
              toolbarTourId="finance-billing-page-filters"
              filters={
                <>
                  <FilterSelect
                    aria-label="Filter by financial year"
                    value={selectedFY}
                    onChange={(e) => setSelectedFY(e.target.value)}
                  >
                    {fiscalYearOptions.map((year: string) => (
                      <option key={year} value={year}>{year}</option>
                    ))}
                  </FilterSelect>
                  <FilterSelect
                    aria-label="Filter by status"
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                  >
                    {statusOptions.map((opt: string) => (
                      <option key={opt} value={opt}>{opt === 'All' ? 'All statuses' : opt}</option>
                    ))}
                  </FilterSelect>
                </>
              }
              columns={[
                {
                  key: 'employee',
                  header: 'Employee',
                  render: (emp) => (
                    <div>
                      <p className="flex items-center gap-1.5 font-pmedium text-slate-900">
                        <User size={13} className="text-slate-400" /> {emp.name || 'Unknown'}
                      </p>
                      {emp.employeeId && <p className="text-[9px] font-pmedium text-slate-400">ID: {emp.employeeId}</p>}
                    </div>
                  ),
                },
                {
                  key: 'department',
                  header: 'Department',
                  className: 'font-pmedium text-slate-700',
                  render: (emp) => emp.department || '-',
                },
                {
                  key: 'netSalary',
                  header: 'Net Salary',
                  className: 'font-pmedium text-slate-900',
                  render: (emp) => formatCurrency(emp.financials?.netSalary || 0),
                },
                {
                  key: 'bank',
                  header: 'Bank Details',
                  render: (emp) =>
                    emp.bankDetails?.bankName ? (
                      <div className="space-y-0.5">
                        <p className="text-[10px] font-pmedium text-slate-700">{emp.bankDetails.bankName}</p>
                        <p className="text-[9px] font-pmedium text-slate-400">{emp.bankDetails.accountHolderName} | {emp.bankDetails.accountNumber}</p>
                      </div>
                    ) : (
                      <span className="text-[9px] font-pmedium text-slate-400 uppercase">Not Available</span>
                    ),
                },
                {
                  key: 'status',
                  header: 'Status',
                  render: (emp) => getStatusBadge(emp.payment?.status || emp.financials?.paymentStatus || 'Pending'),
                },
              ]}
              actions={(emp) => (
                <button
                  onClick={() => setViewingEmployee(emp)}
                  className="p-2 bg-white border border-slate-200 text-slate-600 hover:bg-slate-50 hover:text-slate-900 rounded-lg transition-all shadow-sm"
                  title="View"
                >
                  <Eye size={14} />
                </button>
              )}
            />
          )}

          {/* ── Extra credits ── */}
          {activeTab === 'extraCredits' && (
            <DataTable
              tableTourId="finance-billing-page-records"
              searchTourId="finance-billing-page-search"
              rows={visibleExtraCredits}
              rowKey={(cr) => String(cr._id || cr.id)}
              pageSize={15}
              emptyText="No extra credit requests found."
              searchValue={searchQuery}
              onSearchChange={setSearchQuery}
              searchPlaceholder="Search tenant, invoice or status"
              toolbarTourId="finance-billing-page-filters"
              filters={
                <>
                  <FilterSelect
                    aria-label="Filter by financial year"
                    value={selectedFY}
                    onChange={(e) => setSelectedFY(e.target.value)}
                  >
                    {fiscalYearOptions.map((year: string) => (
                      <option key={year} value={year}>{year}</option>
                    ))}
                  </FilterSelect>
                  <FilterSelect
                    aria-label="Filter by status"
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                  >
                    {statusOptions.map((opt: string) => (
                      <option key={opt} value={opt}>{opt === 'All' ? 'All statuses' : opt}</option>
                    ))}
                  </FilterSelect>
                </>
              }
              columns={[
                {
                  key: 'tenant',
                  header: 'Tenant',
                  className: 'font-pmedium text-slate-900',
                  render: (cr) => cr.tenantCompanyName || cr.tenantCompanyCode || '-',
                },
                {
                  key: 'credits',
                  header: 'Credits',
                  className: 'font-pmedium text-slate-700',
                  render: (cr) => cr.requestedCredits || 0,
                },
                {
                  key: 'amount',
                  header: 'Amount',
                  className: 'font-pmedium text-slate-900',
                  render: (cr) => formatCurrency(cr.totalAmount || 0),
                },
                {
                  key: 'invoice',
                  header: 'Invoice',
                  render: (cr) =>
                    cr.invoiceNumber ? (
                      <p className="text-[10px] font-pmedium text-blue-600">{cr.invoiceNumber}</p>
                    ) : (
                      <span className="text-[9px] font-pmedium text-slate-400 uppercase">Pending</span>
                    ),
                },
                {
                  key: 'status',
                  header: 'Status',
                  render: (cr) => getStatusBadge(getCreditRequestStatusLabel(cr.status)),
                },
              ]}
              actions={(cr) => (
                <button
                  onClick={() => setViewingExtraCredit(cr)}
                  className="p-2 bg-white border border-slate-200 text-slate-600 hover:bg-slate-50 hover:text-slate-900 rounded-lg transition-all shadow-sm"
                  title="View"
                >
                  <Eye size={14} />
                </button>
              )}
            />
          )}

          {/* ── Transaction history ── */}
          {activeTab === 'history' && (
            <DataTable
              tableTourId="finance-billing-page-records"
              searchTourId="finance-billing-page-search"
              rows={transactionHistory}
              rowKey={(tx) => String(tx.id)}
              pageSize={15}
              emptyText="No transaction history found."
              searchValue={searchQuery}
              onSearchChange={setSearchQuery}
              searchPlaceholder="Search entity, type or reference"
              toolbarTourId="finance-billing-page-filters"
              filters={
                <FilterSelect
                  aria-label="Filter by financial year"
                  value={selectedFY}
                  onChange={(e) => setSelectedFY(e.target.value)}
                >
                  {fiscalYearOptions.map((year: string) => (
                    <option key={year} value={year}>{year}</option>
                  ))}
                </FilterSelect>
              }
              columns={[
                {
                  key: 'date',
                  header: 'Date',
                  className: 'font-pmedium text-slate-700',
                  render: (tx) => tx.date || '-',
                },
                {
                  key: 'entity',
                  header: 'Entity',
                  className: 'font-pmedium text-slate-900',
                  render: (tx) => tx.entity,
                },
                {
                  key: 'type',
                  header: 'Type',
                  render: (tx) => (
                    <span className="px-2 py-1 bg-blue-50 text-blue-700 border border-blue-200 rounded-md text-[9px] font-pmedium uppercase tracking-wider">{tx.type}</span>
                  ),
                },
                {
                  key: 'amount',
                  header: 'Amount',
                  className: 'font-pmedium text-slate-900',
                  render: (tx) => formatCurrency(tx.amount),
                },
                {
                  key: 'ref',
                  header: 'Reference',
                  className: 'font-pmedium text-slate-500',
                  render: (tx) => tx.ref || '-',
                },
                {
                  key: 'details',
                  header: 'Details',
                  className: 'font-pmedium text-slate-600 max-w-[200px] truncate',
                  render: (tx) => tx.details || '-',
                },
              ]}
            />
          )}
        </div>
      </PageFrame>

      {/* ── Add Revenue Modal (Workation / Alternate) ── */}
      {showAddRevenue && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center p-3 sm:p-6 bg-[#0F172A]/80 backdrop-blur-sm">
          <div className="bg-white rounded-[1.75rem] w-full max-w-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
            <div className="px-6 py-5 bg-slate-50 border-b border-slate-100 flex justify-between items-start shrink-0">
              <div>
                <span className="px-2 py-0.5 rounded border text-[9px] font-pmedium uppercase tracking-widest bg-blue-50 text-blue-600 border-blue-200 mb-2 inline-block">Manual Revenue</span>
                <h2 className="text-lg font-pmedium text-slate-900 flex items-center gap-2 mt-1">
                  {activeTab === 'workation' ? <Briefcase size={20} /> : <Coins size={20} />} Add {activeTab === 'workation' ? 'Workation' : 'Alternate'} Revenue
                </h2>
                <p className="text-[10px] font-pmedium text-slate-400 uppercase mt-0.5">
                  {activeTab === 'workation' ? 'Workation packages, extensions and add-ons' : 'Events, café, printing, parking, day passes, commissions and more'}
                </p>
              </div>
              <button onClick={() => setShowAddRevenue(false)} className="shrink-0 rounded-full bg-white p-2 text-slate-500 shadow-sm transition-transform hover:scale-110"><X size={16} /></button>
            </div>
            <div className="overflow-y-auto flex-1 bg-white px-6 sm:px-8 py-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="block text-[10px] font-pmedium uppercase tracking-widest text-slate-400">Client / Customer Name <span className="text-red-400">*</span></label>
                  <input type="text" value={addRevenueForm.entityName} onChange={(e) => setAddRevenueForm((prev) => ({ ...prev, entityName: e.target.value }))} placeholder="e.g. Acme Corp" className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-[12px] font-pmedium text-slate-900 focus:bg-white focus:border-[#2563EB] focus:ring-4 focus:ring-blue-500/10 outline-none transition-all" />
                </div>
                <div className="space-y-1">
                  <label className="block text-[10px] font-pmedium uppercase tracking-widest text-slate-400">Category {activeTab === 'alternateRevenue' && <span className="text-red-400">*</span>}</label>
                  <select value={addRevenueForm.category} onChange={(e) => setAddRevenueForm((prev) => ({ ...prev, category: e.target.value }))} className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-[12px] font-pmedium text-slate-700 focus:bg-white focus:border-[#2563EB] outline-none transition-all cursor-pointer">
                    {activeTab === 'workation' ? (
                      <>
                        <option value="">— None —</option>
                        <option value="package">Package</option>
                        <option value="extension">Extension</option>
                        <option value="add-on">Add-on</option>
                        <option value="miscellaneous">Miscellaneous</option>
                      </>
                    ) : (
                      <>
                        <option value="">Select category</option>
                        <option value="events">Events</option>
                        <option value="cafe-food">Café / Food</option>
                        <option value="printing">Printing</option>
                        <option value="parking">Parking</option>
                        <option value="day-passes">Day Passes</option>
                        <option value="commission">Commission</option>
                        <option value="penalty-late-fee">Penalty / Late Fee</option>
                        <option value="miscellaneous">Miscellaneous</option>
                      </>
                    )}
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="block text-[10px] font-pmedium uppercase tracking-widest text-slate-400">Amount <span className="text-red-400">*</span></label>
                  <input type="number" min="0" value={addRevenueForm.amount} onChange={(e) => setAddRevenueForm((prev) => ({ ...prev, amount: e.target.value }))} placeholder="0" className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-[12px] font-pmedium text-slate-900 focus:bg-white focus:border-[#2563EB] outline-none transition-all" />
                </div>
                {taxAvailable && (
                  <div className="sm:col-span-2 rounded-xl border border-slate-200 bg-white p-3">
                    <label className="flex items-center gap-2 text-[11px] font-pmedium text-slate-700 cursor-pointer">
                      <input type="checkbox" checked={applyRevenueTax} onChange={(e) => setApplyRevenueTax(e.target.checked)} className="h-4 w-4 cursor-pointer" />
                      Apply {taxLabel} ({taxRatePercent}%)
                    </label>
                    {applyRevenueTax && (
                      <p className="text-[10px] text-slate-500 mt-1">
                        Tax: {formatCurrency(computeTaxPreview(Number(addRevenueForm.amount) || 0).tax)} · Total collected: {formatCurrency(computeTaxPreview(Number(addRevenueForm.amount) || 0).total)} · P&L keeps the net amount.
                      </p>
                    )}
                  </div>
                )}
                <div className="space-y-1">
                  <label className="block text-[10px] font-pmedium uppercase tracking-widest text-slate-400">Revenue Date <span className="text-red-400">*</span></label>
                  <DatePickerField value={addRevenueForm.revenueDate} onChange={(nextDate) => setAddRevenueForm((prev) => ({ ...prev, revenueDate: nextDate }))} ariaLabel="Revenue date" placeholder="Select date" size="field" surface="muted" required />
                </div>
                <div className="space-y-1">
                  <label className="block text-[10px] font-pmedium uppercase tracking-widest text-slate-400">Payment Status</label>
                  <select value={addRevenueForm.paymentStatus} onChange={(e) => setAddRevenueForm((prev) => ({ ...prev, paymentStatus: e.target.value }))} className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-[12px] font-pmedium text-slate-700 focus:bg-white focus:border-[#2563EB] outline-none transition-all cursor-pointer">
                    <option value="Pending">Pending</option>
                    <option value="Received">Received</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="block text-[10px] font-pmedium uppercase tracking-widest text-slate-400">Payment Method</label>
                  <input type="text" value={addRevenueForm.paymentMethod} onChange={(e) => setAddRevenueForm((prev) => ({ ...prev, paymentMethod: e.target.value }))} placeholder="e.g. UPI / Bank transfer / Cash" className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-[12px] font-pmedium text-slate-900 focus:bg-white focus:border-[#2563EB] outline-none transition-all" />
                </div>
                <div className="space-y-1">
                  <label className="block text-[10px] font-pmedium uppercase tracking-widest text-slate-400">Transaction / Invoice Reference</label>
                  <input type="text" value={addRevenueForm.reference} onChange={(e) => setAddRevenueForm((prev) => ({ ...prev, reference: e.target.value }))} placeholder="e.g. INV-1042 / UTR" className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-[12px] font-pmedium text-slate-900 focus:bg-white focus:border-[#2563EB] outline-none transition-all" />
                </div>
                <div className="space-y-1">
                  <label className="block text-[10px] font-pmedium uppercase tracking-widest text-slate-400">Billing Period (optional)</label>
                  <input type="text" value={addRevenueForm.billingPeriodLabel} onChange={(e) => setAddRevenueForm((prev) => ({ ...prev, billingPeriodLabel: e.target.value }))} placeholder="e.g. Sep 2026 package" className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-[12px] font-pmedium text-slate-900 focus:bg-white focus:border-[#2563EB] outline-none transition-all" />
                </div>
                <div className="space-y-1 sm:col-span-2">
                  <label className="block text-[10px] font-pmedium uppercase tracking-widest text-slate-400">Description</label>
                  <textarea rows={2} value={addRevenueForm.note} onChange={(e) => setAddRevenueForm((prev) => ({ ...prev, note: e.target.value }))} placeholder="What is this revenue for?" className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-[12px] font-pmedium text-slate-900 focus:bg-white focus:border-[#2563EB] outline-none transition-all" />
                </div>
                <div className="space-y-1 sm:col-span-2">
                  <label className="block text-[10px] font-pmedium uppercase tracking-widest text-slate-400">Supporting Document (optional)</label>
                  <input type="file" accept="image/*,application/pdf" onChange={(e) => setAddRevenueFile(e.target.files?.[0] || null)} className="w-full text-[11px] text-slate-600 file:mr-3 file:px-3 file:py-2 file:rounded-lg file:border-0 file:bg-blue-50 file:text-blue-700 file:text-[11px] file:font-pmedium cursor-pointer" />
                  {addRevenueFile && <p className="text-[10px] text-slate-500">{addRevenueFile.name}</p>}
                </div>
                {addRevenueError && (
                  <div className="sm:col-span-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-[11px] font-pmedium text-red-600 flex items-start gap-1.5">
                    <XCircle size={13} className="mt-0.5 shrink-0" /> {addRevenueError}
                  </div>
                )}
              </div>
            </div>
            <div className="px-6 sm:px-8 py-4 bg-white border-t border-slate-100 flex justify-end gap-2 shrink-0">
              <button type="button" onClick={() => setShowAddRevenue(false)} disabled={isSubmittingRevenue} className="px-5 py-2.5 bg-white text-slate-600 border border-slate-200 rounded-xl font-pmedium text-[10px] uppercase tracking-widest hover:bg-slate-50 transition-all">Cancel</button>
              <button type="button" onClick={() => void handleAddRevenueSubmit()} disabled={isReadOnly || isSubmittingRevenue} title={readOnlyTooltip} className="px-5 py-2.5 bg-[#2563EB] text-white rounded-xl font-pmedium text-[10px] uppercase tracking-widest shadow-sm hover:bg-primary/95 transition-all disabled:opacity-60 flex items-center gap-1.5">
                <CheckCircle2 size={12} /> {isSubmittingRevenue ? 'Saving...' : 'Save Revenue'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── View Revenue Entry Modal (details + reverse) ── */}
      {viewingRevenue && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center p-3 sm:p-6 bg-[#0F172A]/80 backdrop-blur-sm">
          <div className="bg-white rounded-[1.75rem] w-full max-w-lg shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
            <div className="px-6 py-5 bg-slate-50 border-b border-slate-100 flex justify-between items-start shrink-0">
              <div>
                <span className="px-2 py-0.5 rounded border text-[9px] font-pmedium uppercase tracking-widest bg-blue-50 text-blue-600 border-blue-200 mb-2 inline-block">
                  {viewingRevenue.source === 'workation-revenue' ? 'Workation Revenue' : 'Alternate Revenue'}
                </span>
                <h2 className="text-lg font-pmedium text-slate-900 flex items-center gap-2 mt-1">
                  {viewingRevenue.source === 'workation-revenue' ? <Briefcase size={18} /> : <Coins size={18} />} {viewingRevenue.entityName || '—'}
                </h2>
                <p className="text-[10px] font-pmedium text-slate-400 uppercase mt-0.5">{viewingRevenue.entryCode}</p>
              </div>
              <button onClick={() => { setViewingRevenue(null); setShowReverseRevenue(false); setReverseReason(''); }} className="shrink-0 rounded-full bg-white p-2 text-slate-500 shadow-sm transition-transform hover:scale-110"><X size={16} /></button>
            </div>
            <div className="flex-1 space-y-5 overflow-y-auto p-6">
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-xl border border-blue-100 bg-blue-50 p-4">
                  <p className="text-[9px] font-pmedium uppercase tracking-widest text-blue-600">Amount</p>
                  <p className="text-xl font-pmedium text-blue-900 mt-1">{formatCurrency(viewingRevenue.amount || 0)}</p>
                </div>
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                  <p className="text-[9px] font-pmedium uppercase tracking-widest text-slate-400">Status</p>
                  <p className="text-lg font-pmedium text-slate-900 mt-1">{viewingRevenue.status || '—'}</p>
                </div>
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                  <p className="text-[9px] font-pmedium uppercase tracking-widest text-slate-400">Category</p>
                  <p className="text-xs font-pmedium text-slate-900 mt-1">{viewingRevenue.category || '—'}</p>
                </div>
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                  <p className="text-[9px] font-pmedium uppercase tracking-widest text-slate-400">Revenue Date</p>
                  <p className="text-xs font-pmedium text-slate-900 mt-1">{viewingRevenue.revenueDateLabel || '—'}</p>
                </div>
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                  <p className="text-[9px] font-pmedium uppercase tracking-widest text-slate-400">Payment Method</p>
                  <p className="text-xs font-pmedium text-slate-900 mt-1">{viewingRevenue.paymentMethod || '—'}</p>
                </div>
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                  <p className="text-[9px] font-pmedium uppercase tracking-widest text-slate-400">Reference</p>
                  <p className="text-xs font-pmedium text-slate-900 mt-1 break-all">{viewingRevenue.reference || '—'}</p>
                </div>
                {viewingRevenue.billingPeriodLabel && (
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 col-span-2">
                    <p className="text-[9px] font-pmedium uppercase tracking-widest text-slate-400">Billing Period</p>
                    <p className="text-xs font-pmedium text-slate-900 mt-1">{viewingRevenue.billingPeriodLabel}</p>
                  </div>
                )}
                {viewingRevenue.note && (
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 col-span-2">
                    <p className="text-[9px] font-pmedium uppercase tracking-widest text-slate-400">Description</p>
                    <p className="text-xs font-pmedium text-slate-800 mt-1">{viewingRevenue.note}</p>
                  </div>
                )}
              </div>

              {viewingRevenue.document?.fileUrl && (
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2 min-w-0">
                    <div className="w-8 h-8 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center shrink-0"><FileText size={13} /></div>
                    <p className="text-[12px] font-pmedium text-slate-900 truncate">{viewingRevenue.document.fileName || 'Supporting document'}</p>
                  </div>
                  <button type="button" onClick={() => window.open(viewingRevenue.document?.fileUrl, '_blank', 'noopener,noreferrer')} className="px-4 py-2 bg-[#2563EB] text-white rounded-xl font-pmedium text-[10px] uppercase tracking-wider shadow-sm hover:bg-primary/95 transition-all shrink-0 flex items-center gap-1.5">
                    <Eye size={12} /> View
                  </button>
                </div>
              )}

              {viewingRevenue.isReceived && (
                <div className="rounded-xl border border-emerald-100 bg-emerald-50 p-4">
                  <p className="text-[10px] font-pmedium uppercase tracking-widest text-emerald-600">Confirmed Received</p>
                  <p className="text-xs font-pmedium text-emerald-800 mt-1">{viewingRevenue.confirmedByName || '—'}{viewingRevenue.confirmedAt ? ` · ${new Date(viewingRevenue.confirmedAt).toLocaleString()}` : ''}</p>
                </div>
              )}

              {viewingRevenue.postedByName && (
                <p className="text-[11px] text-slate-500">Recorded by <span className="font-pmedium text-slate-800">{viewingRevenue.postedByName}</span></p>
              )}

              {Array.isArray(viewingRevenue.events) && viewingRevenue.events.length > 0 && (
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                  <p className="text-[10px] font-pmedium uppercase tracking-widest text-slate-400 mb-2">Audit Trail</p>
                  <div className="space-y-1.5 max-h-40 overflow-y-auto">
                    {viewingRevenue.events.slice().reverse().map((event, idx: number) => (
                      <div key={idx} className="flex items-start gap-2 text-[11px]">
                        <span className="w-1.5 h-1.5 rounded-full bg-slate-300 mt-1.5 shrink-0" />
                        <p className="text-slate-600">
                          <span className="font-pmedium text-slate-800">{event.actorName || 'System'}</span> — {event.note || event.action}
                          <span className="text-slate-400"> ({event.at ? new Date(event.at).toLocaleString() : ''})</span>
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {showReverseRevenue && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 space-y-2">
                  <p className="text-[10px] font-pmedium uppercase tracking-widest text-rose-600">Reverse this entry (reason required)</p>
                  <p className="text-[11px] text-slate-500">A reversal entry of <strong className="text-rose-600">{formatCurrency(viewingRevenue.amount || 0)}</strong> will be appended. The original entry stays untouched for audit, and the two net to zero in the P&L.</p>
                  <textarea rows={2} value={reverseReason} onChange={(e) => setReverseReason(e.target.value)} placeholder="Reason (required) — e.g. wrong amount / duplicate entry" className="w-full px-3 py-2 bg-white border border-rose-200 rounded-xl text-xs font-pmedium outline-none focus:border-rose-400" />
                </div>
              )}
            </div>
            <div className="px-6 sm:px-8 py-4 bg-white border-t border-slate-100 flex flex-wrap justify-end gap-2 shrink-0">
              {showReverseRevenue ? (
                <>
                  <button type="button" onClick={() => { setShowReverseRevenue(false); setReverseReason(''); }} className="px-4 py-2.5 bg-white text-slate-600 border border-slate-200 rounded-xl font-pmedium text-[10px] uppercase tracking-widest">Cancel</button>
                  <button type="button" disabled={isReadOnly || !reverseReason.trim() || isProcessingAction} title={readOnlyTooltip} onClick={() => void handleReverseRevenue(viewingRevenue)} className="px-5 py-2.5 bg-rose-600 text-white rounded-xl font-pmedium text-[10px] uppercase tracking-widest shadow-sm hover:bg-rose-700 transition-all disabled:opacity-60 flex items-center gap-1.5">
                    <XCircle size={12} /> Reverse Entry
                  </button>
                </>
              ) : (
                <>
                  <button type="button" onClick={() => setViewingRevenue(null)} className="px-4 py-2.5 bg-white text-slate-600 border border-slate-200 rounded-xl font-pmedium text-[10px] uppercase tracking-widest">Close</button>
                  {!viewingRevenue.isReversal && !viewingRevenue.isReversed && (
                    <button type="button" onClick={() => setShowReverseRevenue(true)} className="px-5 py-2.5 bg-white border border-rose-200 text-rose-600 rounded-xl font-pmedium text-[10px] uppercase tracking-wider shadow-sm hover:bg-rose-50 transition-all flex items-center gap-1.5">
                      <XCircle size={12} /> Reverse
                    </button>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ── View Tenant Bill Modal ── */}
      {viewingTenantBill && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-6 bg-[#0F172A]/80 backdrop-blur-sm">
          <div className="bg-white rounded-[1.75rem] w-full max-w-3xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
            <div className="px-6 py-5 bg-slate-50 border-b border-slate-100 flex justify-between items-start shrink-0">
              <div>
                <span className="px-2 py-0.5 rounded border text-[9px] font-pmedium uppercase tracking-widest bg-blue-50 text-blue-600 border-blue-200 mb-2 inline-block">Tenant Security Deposit</span>
                <h2 className="text-lg font-pmedium text-slate-900 flex items-center gap-2 mt-1"><Building2 size={20} /> {viewingTenantBill.company}</h2>
                <p className="text-[10px] font-pmedium text-slate-400 uppercase mt-0.5">ID: {viewingTenantBill.recordId || viewingTenantBill.id}</p>
              </div>
              <button onClick={() => setViewingTenantBill(null)} className="shrink-0 rounded-full bg-white p-2 text-slate-500 shadow-sm transition-transform hover:scale-110"><X size={16} /></button>
            </div>
            <div className="flex-1 space-y-5 overflow-y-auto p-6">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                <div className="rounded-xl border border-blue-100 bg-blue-50 p-4">
                  <p className="text-[9px] font-pmedium uppercase tracking-widest text-blue-600">Security Deposit</p>
                  <p className="text-xl font-pmedium text-blue-900 mt-1">{formatCurrency(viewingTenantBill.securityDepositAmount || 0)}</p>
                </div>
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                  <p className="text-[9px] font-pmedium uppercase tracking-widest text-slate-400">Monthly Rent</p>
                  <p className="text-lg font-pmedium text-slate-900 mt-1">{formatCurrency(viewingTenantBill.monthlyRent || 0)}</p>
                </div>
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                  <p className="text-[9px] font-pmedium uppercase tracking-widest text-slate-400">Contract</p>
                  <p className="text-lg font-pmedium text-slate-900 mt-1">{viewingTenantBill.contractDurationMonths || 0} months</p>
                  <p className="text-[10px] font-pmedium text-slate-400">{viewingTenantBill.seats} seats</p>
                </div>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 grid grid-cols-2 gap-3">
                <div>
                  <p className="text-[9px] font-pmedium uppercase tracking-widest text-slate-400 mb-1">Package</p>
                  <p className="font-pmedium text-slate-900">{viewingTenantBill.packageName || viewingTenantBill.package || '-'}</p>
                </div>
                <div>
                  <p className="text-[9px] font-pmedium uppercase tracking-widest text-slate-400 mb-1">Cycle</p>
                  <p className="font-pmedium text-slate-900">{viewingTenantBill.cycle || '-'}</p>
                </div>
                <div>
                  <p className="text-[9px] font-pmedium uppercase tracking-widest text-slate-400 mb-1">Due Date</p>
                  <p className="font-pmedium text-slate-700">{viewingTenantBill.dueDate || '-'}</p>
                </div>
                <div>
                  <p className="text-[9px] font-pmedium uppercase tracking-widest text-slate-400 mb-1">Total Contract</p>
                  <p className="font-pmedium text-slate-900">{formatCurrency(viewingTenantBill.totalContractAmount || 0)}</p>
                </div>
              </div>
              <div>
                <p className="text-[9px] font-pmedium uppercase tracking-widest text-slate-400 mb-2">Invoice Status</p>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-pmedium text-slate-500">Status:</span>
                  {getStatusBadge(viewingTenantBill.invoiceStatus || 'Pending')}
                  {viewingTenantBill.invoiceNumber && <span className="text-xs font-pmedium text-blue-600 ml-2">{viewingTenantBill.invoiceNumber}</span>}
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <span className="text-xs font-pmedium text-slate-500">Payment:</span>
                  {getStatusBadge(viewingTenantBill.securityDepositPaidStatus || 'Pending')}
                </div>
              </div>
            </div>
            <div className="px-6 py-4 bg-slate-50 border-t border-slate-100 flex flex-wrap items-center justify-end gap-3 shrink-0">
              {viewingTenantBill.securityDepositPaidStatus !== 'Paid' && (
                <button
                  type="button"
                  onClick={() => handleMarkTenantPaid(viewingTenantBill)}
                  disabled={isReadOnly || isProcessingAction}
                  title={readOnlyTooltip}
                  className="px-5 py-2.5 bg-green-600 text-white rounded-xl font-pmedium text-[10px] uppercase tracking-wider shadow-sm hover:bg-green-700 transition-all disabled:opacity-60 flex items-center gap-1.5"
                >
                  <CheckCircle2 size={12} /> {isProcessingAction ? 'Processing...' : 'Mark Paid'}
                </button>
              )}
              {!viewingTenantBill.invoiceNumber && viewingTenantBill.securityDepositPaidStatus === 'Paid' && (
                <button
                  type="button"
                  onClick={() => handleGenerateTenantInvoice(viewingTenantBill)}
                  disabled={isReadOnly || isProcessingAction}
                  title={readOnlyTooltip}
                  className="px-5 py-2.5 bg-blue-600 text-white rounded-xl font-pmedium text-[10px] uppercase tracking-wider shadow-sm hover:bg-blue-700 transition-all disabled:opacity-60 flex items-center gap-1.5"
                >
                  <FileText size={12} /> {isProcessingAction ? 'Processing...' : 'Generate Invoice'}
                </button>
              )}
              {viewingTenantBill.invoiceNumber && viewingTenantBill.invoiceStatus !== 'Sent' && (
                <button
                  type="button"
                  onClick={() => handleSendTenantInvoice(viewingTenantBill)}
                  disabled={isReadOnly || isProcessingAction}
                  title={readOnlyTooltip}
                  className="px-5 py-2.5 bg-indigo-600 text-white rounded-xl font-pmedium text-[10px] uppercase tracking-wider shadow-sm hover:bg-indigo-700 transition-all disabled:opacity-60 flex items-center gap-1.5"
                >
                  <Send size={12} /> {isProcessingAction ? 'Processing...' : 'Send Invoice'}
                </button>
              )}
              {viewingTenantBill.invoiceFileUrl && (
                <button
                  type="button"
                  onClick={() => window.open(viewingTenantBill.invoiceFileUrl, '_blank', 'noopener,noreferrer')}
                  className="px-5 py-2.5 bg-white border border-slate-200 text-slate-700 rounded-xl font-pmedium text-[10px] uppercase tracking-wider shadow-sm hover:bg-slate-50 transition-all flex items-center gap-1.5"
                >
                  <FileText size={12} /> View Invoice
                </button>
              )}
              {viewingTenantBill.invoiceNumber && (
                <button
                  type="button"
                  onClick={() => handleResetTenantInvoice(viewingTenantBill)}
                  disabled={isReadOnly || isProcessingAction}
                  title={readOnlyTooltip}
                  className="px-5 py-2.5 bg-white border border-red-200 text-red-600 rounded-xl font-pmedium text-[10px] uppercase tracking-wider shadow-sm hover:bg-red-50 transition-all disabled:opacity-60 flex items-center gap-1.5"
                >
                  <XCircle size={12} /> Reset
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ── View Tenant Rent Modal ── */}
      {viewingRent && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-6 bg-[#0F172A]/80 backdrop-blur-sm">
          <div className="bg-white rounded-[1.75rem] w-full max-w-3xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
            <div className="px-6 py-5 bg-slate-50 border-b border-slate-100 flex justify-between items-start shrink-0">
              <div>
                <span className="px-2 py-0.5 rounded border text-[9px] font-pmedium uppercase tracking-widest bg-emerald-50 text-emerald-600 border-emerald-200 mb-2 inline-block">Tenant Rent</span>
                <h2 className="text-lg font-pmedium text-slate-900 flex items-center gap-2 mt-1"><Building2 size={20} /> {viewingRent.companyName}</h2>
                <p className="text-[10px] font-pmedium text-slate-400 uppercase mt-0.5">{viewingRent.tenantCode || 'Tenant'} · {viewingRent.periodLabel || viewingRent.periodKey} · {viewingRent.id}</p>
              </div>
              <button onClick={() => { setViewingRent(null); setShowRentReturn(false); setRentReturnNote(''); setRentReturnPaymentId(''); setRentReceiptFiles({}); setShowRentOfflineForm(false); setRentOfflineAmount(''); setRentOfflineRef(''); setRentOfflineReceiptFile(null); }} className="shrink-0 rounded-full bg-white p-2 text-slate-500 shadow-sm transition-transform hover:scale-110"><X size={16} /></button>
            </div>
            <div className="flex-1 space-y-5 overflow-y-auto p-6">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                <div className="rounded-xl border border-blue-100 bg-blue-50 p-4">
                  <p className="text-[9px] font-pmedium uppercase tracking-widest text-blue-600">Rent Amount</p>
                  <p className="text-xl font-pmedium text-blue-900 mt-1">{formatCurrency(viewingRent.amount || 0)}</p>
                </div>
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                  <p className="text-[9px] font-pmedium uppercase tracking-widest text-slate-400">Due Date</p>
                  <p className="text-lg font-pmedium text-slate-900 mt-1">{viewingRent.dueDateLabel || '-'}</p>
                </div>
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                  <p className="text-[9px] font-pmedium uppercase tracking-widest text-slate-400">Status</p>
                  <p className="text-lg font-pmedium text-slate-900 mt-1">{viewingRent.isOverdue ? 'Overdue' : viewingRent.status}</p>
                </div>
                {viewingRent.transactionReference && (
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                    <p className="text-[9px] font-pmedium uppercase tracking-widest text-slate-400">Transaction Reference</p>
                    <p className="text-xs font-pmedium text-slate-900 mt-1 break-all">{viewingRent.transactionReference}</p>
                  </div>
                )}
                {viewingRent.submittedByName && (
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                    <p className="text-[9px] font-pmedium uppercase tracking-widest text-slate-400">Submitted By</p>
                    <p className="text-xs font-pmedium text-slate-900 mt-1">{viewingRent.submittedByName}</p>
                    <p className="text-[10px] font-pmedium text-slate-400">{viewingRent.submittedAt ? new Date(viewingRent.submittedAt).toLocaleString() : ''}</p>
                  </div>
                )}
                {viewingRent.verifiedByName && (
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                    <p className="text-[9px] font-pmedium uppercase tracking-widest text-slate-400">Verified By</p>
                    <p className="text-xs font-pmedium text-slate-900 mt-1">{viewingRent.verifiedByName}</p>
                    <p className="text-[10px] font-pmedium text-slate-400">{viewingRent.paidAt ? new Date(viewingRent.paidAt).toLocaleString() : ''}</p>
                  </div>
                )}
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                  <p className="text-[9px] font-pmedium uppercase tracking-widest text-slate-400">Payment Window</p>
                  <p className="text-xs font-pmedium text-slate-900 mt-1">{viewingRent.paymentWindowLabel || '—'}</p>
                  <p className="text-[10px] font-pmedium text-slate-400">{viewingRent.isWithinPaymentWindow ? 'Open — tenant can submit proof' : 'Closed — finance records manually'}</p>
                </div>
                <div className="rounded-xl border border-rose-100 bg-rose-50 p-4">
                  <p className="text-[9px] font-pmedium uppercase tracking-widest text-rose-500">Remaining</p>
                  <p className="text-xl font-pmedium text-rose-900 mt-1">{formatCurrency(viewingRent.remaining ?? viewingRent.amount ?? 0)}</p>
                  <p className="text-[10px] font-pmedium text-slate-400">Verified so far: {formatCurrency(viewingRent.verifiedTotal || 0)}</p>
                </div>
              </div>

                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                  <p className="text-[10px] font-pmedium uppercase tracking-widest text-slate-400 mb-2">Installments</p>
                  {(viewingRent.payments && viewingRent.payments.length > 0) ? (
                    <div className="space-y-2">
                      {viewingRent.payments.slice().reverse().map((payment) => (
                        <div key={payment.id} className="rounded-xl border border-slate-100 bg-slate-50/60 p-3 space-y-1.5">
                          <div className="flex items-center justify-between gap-2 flex-wrap">
                            <p className="text-xs font-pmedium text-slate-900">{formatCurrency(payment.amount || 0)}{payment.transactionReference ? ` · Ref: ${payment.transactionReference}` : ''}{(payment.taxAmount ?? 0) > 0 ? ` · +${formatCurrency(payment.taxAmount)} ${payment.taxLabel || 'Tax'}` : ''}</p>
                            {getRentStatusBadge(payment.status === 'Submitted' ? 'Proof Submitted' : payment.status === 'Verified' ? 'Paid' : 'Due')}
                          </div>
                          <p className="text-[10px] text-slate-500">
                            Submitted by {payment.submittedByName || '—'}{payment.submittedAt ? ` · ${new Date(payment.submittedAt).toLocaleString()}` : ''}
                          </p>
                          {payment.status === 'Verified' && (
                            <p className="text-[10px] text-emerald-600">Verified by {payment.verifiedByName || '—'}{payment.verifiedAt ? ` · ${new Date(payment.verifiedAt).toLocaleString()}` : ''}</p>
                          )}
                          {payment.status === 'Returned' && payment.rejection?.reason && (
                            <p className="text-[10px] text-amber-700">Returned — {payment.rejection.reason}{payment.rejection.rejectedByName ? ` (${payment.rejection.rejectedByName})` : ''}</p>
                          )}
                          <div className="flex items-center gap-3 flex-wrap pt-0.5">
                            {payment.proof?.fileUrl && (
                              <button type="button" onClick={() => window.open(payment.proof?.fileUrl, '_blank', 'noopener,noreferrer')} className="text-[10px] font-pmedium text-blue-600 hover:text-blue-800 inline-flex items-center gap-1">
                                <FileText size={11} /> View Proof
                              </button>
                            )}
                            {payment.receipt?.fileUrl && (
                              <button type="button" onClick={() => window.open(payment.receipt?.fileUrl, '_blank', 'noopener,noreferrer')} className="text-[10px] font-pmedium text-emerald-600 hover:text-emerald-800 inline-flex items-center gap-1">
                                <Download size={11} /> Receipt
                              </button>
                            )}
                          </div>
                          {payment.status === 'Submitted' && (
                            <div className="pt-1.5 border-t border-slate-100 space-y-1.5">
                              <label className="block text-[9px] font-pmedium uppercase tracking-widest text-slate-400">Attach receipt (optional) — required to persist, click Verify below</label>
                              <input
                                type="file"
                                accept="image/*,application/pdf"
                                onChange={(e) => setRentReceiptFiles((prev) => ({ ...prev, [payment.id]: e.target.files?.[0] || null }))}
                                className="w-full text-[10px] text-slate-600 file:mr-2 file:px-2.5 file:py-1.5 file:rounded-lg file:border-0 file:bg-blue-50 file:text-blue-700 file:text-[10px] file:font-pmedium cursor-pointer"
                              />
                              {rentReceiptFiles[payment.id] && <p className="text-[9px] text-slate-500">{rentReceiptFiles[payment.id]?.name}</p>}
                              <div className="flex items-center gap-1.5 justify-end">
                                <button
                                  type="button"
                                  onClick={() => void handleVerifyRentPayment(viewingRent, payment.id, rentReceiptFiles[payment.id])}
                                  disabled={isReadOnly || isProcessingAction}
                                  title={readOnlyTooltip}
                                  className="px-3 py-1.5 bg-emerald-600 text-white rounded-lg text-[9px] font-pmedium uppercase tracking-wider shadow-sm hover:bg-emerald-700 transition-all disabled:opacity-60 inline-flex items-center gap-1"
                                >
                                  <CheckCircle2 size={10} /> Verify &amp; Save
                                </button>
                                <button
                                  type="button"
                                  onClick={() => { setRentReturnPaymentId(payment.id); setShowRentReturn(true); setRentReturnNote(''); }}
                                  disabled={isProcessingAction}
                                  className="px-3 py-1.5 bg-white border border-rose-200 text-rose-600 rounded-lg text-[9px] font-pmedium uppercase transition-all shadow-sm hover:bg-rose-50 inline-flex items-center gap-1"
                                >
                                  <XCircle size={10} /> Return
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  ) : (
                    viewingRent.paymentProof?.fileUrl ? (
                      <div className="flex items-center justify-between gap-3">
                        <p className="text-[11px] text-slate-500">Legacy proof: {viewingRent.paymentProof.fileName || 'payment-proof'}</p>
                        <button type="button" onClick={() => window.open(viewingRent.paymentProof?.fileUrl, '_blank', 'noopener,noreferrer')} className="px-3 py-1.5 bg-[#2563EB] text-white rounded-lg text-[9px] font-pmedium uppercase tracking-wider shadow-sm hover:bg-primary/95 transition-all inline-flex items-center gap-1">
                          <Eye size={10} /> View Proof
                        </button>
                      </div>
                    ) : (
                      <p className="text-[11px] text-slate-400 font-pmedium">No installments submitted yet.</p>
                    )
                  )}
                </div>

                {showRentOfflineForm && viewingRent.status !== 'Paid' && (
                  <div className="rounded-xl border border-blue-200 bg-blue-50 p-4 space-y-2">
                    <p className="text-[10px] font-pmedium uppercase tracking-widest text-blue-600">Record an offline payment</p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <input
                        type="number" min="0" step="0.01"
                        value={rentOfflineAmount}
                        onChange={(e) => setRentOfflineAmount(e.target.value)}
                        placeholder={`Amount (remaining: ${formatCurrency(viewingRent.remaining ?? viewingRent.amount ?? 0)})`}
                        className="w-full px-3 py-2 bg-white border border-blue-200 rounded-xl text-xs font-pmedium outline-none focus:border-blue-400"
                      />
                      <input
                        type="text"
                        value={rentOfflineRef}
                        onChange={(e) => setRentOfflineRef(e.target.value)}
                        placeholder="Transaction reference (optional)"
                        className="w-full px-3 py-2 bg-white border border-blue-200 rounded-xl text-xs font-pmedium outline-none focus:border-blue-400"
                      />
                      {taxAvailable && (
                        <label className="flex items-center gap-2 text-[10px] font-pmedium text-slate-700 cursor-pointer sm:col-span-2">
                          <input type="checkbox" checked={applyRentTax} onChange={(e) => setApplyRentTax(e.target.checked)} className="h-3.5 w-3.5 cursor-pointer" />
                          Apply {taxLabel} ({taxRatePercent}%){applyRentTax && ` — Tax: ${formatCurrency(computeTaxPreview(Number(rentOfflineAmount) || viewingRent.remaining || viewingRent.amount || 0).tax)} · Total: ${formatCurrency(computeTaxPreview(Number(rentOfflineAmount) || viewingRent.remaining || viewingRent.amount || 0).total)}`}
                        </label>
                      )}
                    </div>
                    <div className="space-y-1">
                      <label className="block text-[9px] font-pmedium uppercase tracking-widest text-blue-500">Attach receipt (optional)</label>
                      <input
                        type="file"
                        accept="image/*,application/pdf"
                        onChange={(e) => setRentOfflineReceiptFile(e.target.files?.[0] || null)}
                        className="w-full text-[10px] text-slate-600 file:mr-2 file:px-2.5 file:py-1.5 file:rounded-lg file:border-0 file:bg-white file:text-blue-700 file:text-[10px] file:font-pmedium cursor-pointer"
                      />
                      {rentOfflineReceiptFile && <p className="text-[9px] text-slate-500">{rentOfflineReceiptFile.name}</p>}
                    </div>
                    <div className="flex justify-end gap-2">
                      <button type="button" onClick={() => { setShowRentOfflineForm(false); setRentOfflineAmount(''); setRentOfflineRef(''); setRentOfflineReceiptFile(null); }} className="px-4 py-2 bg-white text-slate-600 border border-slate-200 rounded-xl font-pmedium text-[10px] uppercase tracking-widest">Cancel</button>
                      <button type="button" disabled={isReadOnly || isProcessingAction} title={readOnlyTooltip} onClick={() => void handleVerifyRentPayment(viewingRent, undefined, rentOfflineReceiptFile)} className="px-4 py-2 bg-blue-600 text-white rounded-xl font-pmedium text-[10px] uppercase tracking-widest disabled:opacity-60 flex items-center gap-1.5">
                        <CheckCircle2 size={12} /> Record Payment
                      </button>
                    </div>
                  </div>
                )}

                {viewingRent.rejection?.reason && (
                  <div className="rounded-xl border border-amber-200 bg-amber-50 p-4">
                    <p className="text-[10px] font-pmedium uppercase tracking-widest text-amber-600">Last Returned Reason</p>
                    <p className="text-xs font-pmedium text-amber-800 mt-1">{viewingRent.rejection.reason}{viewingRent.rejection.rejectedByName ? ` — ${viewingRent.rejection.rejectedByName}` : ''}</p>
                  </div>
                )}

                {showRentReturn && (
                  <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 space-y-2">
                    <p className="text-[10px] font-pmedium uppercase tracking-widest text-rose-600">Return proof to tenant (reason required)</p>
                    <textarea
                      value={rentReturnNote}
                      onChange={(e) => setRentReturnNote(e.target.value)}
                      rows={2}
                      placeholder="e.g. Amount mismatch with the invoice"
                      className="w-full px-3 py-2 bg-white border border-rose-200 rounded-xl text-xs font-pmedium outline-none focus:border-rose-400"
                    />
                    <div className="flex justify-end gap-2">
                      <button type="button" onClick={() => { setShowRentReturn(false); setRentReturnNote(''); setRentReturnPaymentId(''); }} className="px-4 py-2 bg-white text-slate-600 border border-slate-200 rounded-xl font-pmedium text-[10px] uppercase tracking-widest">Cancel</button>
                      <button type="button" disabled={isReadOnly || isProcessingAction || !rentReturnNote.trim()} title={readOnlyTooltip} onClick={() => void handleReturnRentProof(viewingRent)} className="px-4 py-2 bg-rose-600 text-white rounded-xl font-pmedium text-[10px] uppercase tracking-widest disabled:opacity-60 flex items-center gap-1.5">
                        <XCircle size={12} /> Return Proof
                      </button>
                    </div>
                  </div>
                )}

                {Array.isArray(viewingRent.actionHistory) && viewingRent.actionHistory.length > 0 && (
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                    <p className="text-[10px] font-pmedium uppercase tracking-widest text-slate-400 mb-2">Audit Trail</p>
                    <div className="space-y-1.5 max-h-40 overflow-y-auto">
                      {viewingRent.actionHistory.slice().reverse().map((entry, idx: number) => (
                        <div key={idx} className="flex items-start gap-2 text-[11px]">
                          <span className="w-1.5 h-1.5 rounded-full bg-slate-300 mt-1.5 shrink-0" />
                          <p className="text-slate-600">
                            <span className="font-pmedium text-slate-800">{entry.actorName || 'System'}</span> — {entry.note || entry.action}
                            <span className="text-slate-400"> ({entry.at ? new Date(entry.at).toLocaleString() : ''})</span>
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
            </div>
            <div className="px-6 py-4 bg-slate-50 border-t border-slate-100 flex flex-wrap items-center justify-end gap-3 shrink-0">
              {viewingRent.status !== 'Paid' && !showRentOfflineForm && (
                <button
                  type="button"
                  onClick={() => { setShowRentOfflineForm(true); setRentOfflineAmount(String(viewingRent.remaining ?? viewingRent.amount ?? '')); }}
                  disabled={isProcessingAction}
                  className="px-5 py-2.5 bg-blue-600 text-white rounded-xl font-pmedium text-[10px] uppercase tracking-wider shadow-sm hover:bg-blue-700 transition-all disabled:opacity-60 flex items-center gap-1.5"
                >
                  <CheckCircle2 size={12} /> Record Payment
                </button>
              )}
              {viewingRent.status === 'Proof Submitted' && (!viewingRent.payments || viewingRent.payments.length === 0) && !showRentReturn && (
                <button
                  type="button"
                  onClick={() => { setRentReturnPaymentId(''); setShowRentReturn(true); }}
                  disabled={isProcessingAction}
                  className="px-5 py-2.5 bg-white border border-rose-200 text-rose-600 rounded-xl font-pmedium text-[10px] uppercase tracking-wider shadow-sm hover:bg-rose-50 transition-all disabled:opacity-60 flex items-center gap-1.5"
                >
                  <XCircle size={12} /> Return Proof
                </button>
              )}
              {viewingRent.status === 'Paid' && (
                <span className="px-4 py-2.5 rounded-xl bg-emerald-50 text-emerald-700 font-pmedium text-[10px] uppercase tracking-wider flex items-center gap-1.5"><CheckCircle2 size={12} /> Payment verified</span>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ── View Virtual Office Rent Modal ── */}
      {viewingVo && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-6 bg-[#0F172A]/80 backdrop-blur-sm">
          <div className="bg-white rounded-[1.75rem] w-full max-w-3xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
            <div className="px-6 py-5 bg-slate-50 border-b border-slate-100 flex justify-between items-start shrink-0">
              <div>
                <span className="px-2 py-0.5 rounded border text-[9px] font-pmedium uppercase tracking-widest bg-violet-50 text-violet-600 border-violet-200 mb-2 inline-block">Virtual Office Rent</span>
                <h2 className="text-lg font-pmedium text-slate-900 flex items-center gap-2 mt-1"><Building2 size={20} /> {viewingVo.clientName || 'Virtual Office'}</h2>
                <p className="text-[10px] font-pmedium text-slate-400 uppercase mt-0.5">{viewingVo.recordCode}{viewingVo.serviceName ? ` · ${viewingVo.serviceName}` : ''}</p>
              </div>
              <button onClick={() => { setViewingVo(null); setVoReceiptFile(null); setVoPaymentAmount(''); setVoTransactionId(''); }} className="shrink-0 rounded-full bg-white p-2 text-slate-500 shadow-sm transition-transform hover:scale-110"><X size={16} /></button>
            </div>
            <div className="flex-1 space-y-5 overflow-y-auto p-6">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                <div className="rounded-xl border border-blue-100 bg-blue-50 p-4">
                  <p className="text-[9px] font-pmedium uppercase tracking-widest text-blue-600">Monthly Rent</p>
                  <p className="text-xl font-pmedium text-blue-900 mt-1">{formatCurrency(viewingVo.monthlyRent || 0)}</p>
                </div>
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                  <p className="text-[9px] font-pmedium uppercase tracking-widest text-slate-400">Current Period</p>
                  <p className="text-lg font-pmedium text-slate-900 mt-1">{viewingVo.currentPeriod?.monthLabel || '—'}</p>
                </div>
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                  <p className="text-[9px] font-pmedium uppercase tracking-widest text-slate-400">Period Status</p>
                  <p className="text-lg font-pmedium text-slate-900 mt-1">{viewingVo.currentPeriod?.status || '—'}</p>
                </div>
                <div className="rounded-xl border border-violet-100 bg-violet-50 p-4">
                  <p className="text-[9px] font-pmedium uppercase tracking-widest text-violet-600">Paid Through</p>
                  <p className="text-lg font-pmedium text-violet-900 mt-1">{viewingVo.currentPeriod?.paidThroughLabel || '—'}</p>
                </div>
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                  <p className="text-[9px] font-pmedium uppercase tracking-widest text-slate-400">Rent Due Date (recurring)</p>
                  <p className="text-xs font-pmedium text-slate-900 mt-1">{viewingVo.rentDateLabel || '—'}</p>
                </div>
                <div className="rounded-xl border border-emerald-100 bg-emerald-50 p-4">
                  <p className="text-[9px] font-pmedium uppercase tracking-widest text-emerald-600">Paid This Period</p>
                  <p className="text-xs font-pmedium text-emerald-900 mt-1">{formatCurrency(viewingVo.currentPeriod?.paidAmount || 0)}</p>
                </div>
                <div className="rounded-xl border border-rose-100 bg-rose-50 p-4">
                  <p className="text-[9px] font-pmedium uppercase tracking-widest text-rose-500">Due This Period</p>
                  <p className="text-xs font-pmedium text-rose-900 mt-1">{formatCurrency(viewingVo.currentPeriod?.dueAmount || 0)}</p>
                </div>
              </div>

                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                  <p className="text-[10px] font-pmedium uppercase tracking-widest text-slate-400 mb-2">Payment History</p>
                  {(viewingVo.paymentRecords || []).length > 0 ? (
                    <div className="space-y-1.5 max-h-48 overflow-y-auto">
                      {viewingVo.paymentRecords.slice().reverse().map((p, idx: number) => (
                        <div key={idx} className="flex items-start justify-between gap-3 text-[11px] border-b border-slate-50 pb-1.5 last:border-0">
                          <div>
                            <p className="font-pmedium text-slate-800">{p.monthLabel || 'Period'} · {formatCurrency(p.amount || 0)} · {p.status}{p.source === 'advance' ? ' · Advance' : ''}{(p.taxAmount ?? 0) > 0 ? ` · +${formatCurrency(p.taxAmount)} ${p.taxLabel || 'Tax'}` : ''}</p>
                            <p className="text-slate-400">{p.paymentDate ? new Date(p.paymentDate).toLocaleString() : ''}{p.transactionId ? ` · Ref: ${p.transactionId}` : ''}{p.notes ? ` · ${p.notes}` : ''}</p>
                          </div>
                          {p.receipt?.fileUrl && (
                            <button type="button" onClick={() => window.open(p.receipt?.fileUrl, '_blank', 'noopener,noreferrer')} className="shrink-0 text-[10px] font-pmedium text-emerald-600 hover:text-emerald-800 inline-flex items-center gap-1">
                              <Download size={11} /> Receipt
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-[11px] text-slate-400 font-pmedium">No rent payments recorded yet.</p>
                  )}
                </div>

                {(viewingVo.openPeriods?.length ?? 0) > 0 && (
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-2">
                    <p className="text-[10px] font-pmedium uppercase tracking-widest text-slate-400">Record Payment</p>
                    {(viewingVo.openPeriods?.length ?? 0) > 1 && (
                      <div className="space-y-1">
                        <label className="block text-[9px] font-pmedium uppercase tracking-widest text-slate-400">Billing period (missed months included)</label>
                        <select
                          value={voTargetPeriodStart}
                          onChange={(e) => setVoTargetPeriodStart(e.target.value)}
                          className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-pmedium outline-none focus:border-[#2563EB] focus:bg-white"
                        >
                          {(viewingVo.openPeriods || []).map((p) => (
                            <option key={p.periodStart || p.monthLabel} value={p.periodStart || ''}>
                              {p.monthLabel}{p.isPast ? ' — missed' : ''} · due {formatCurrency(p.dueAmount || 0)}
                            </option>
                          ))}
                        </select>
                        {getVoTargetPeriod(viewingVo)?.isPast && (
                          <p className="text-[10px] text-amber-600">Settling a missed month — when fully paid it posts to that month in Accounting.</p>
                        )}
                      </div>
                    )}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <div className="space-y-1">
                        <label className="block text-[9px] font-pmedium uppercase tracking-widest text-slate-400">Amount (up to {formatCurrency(getVoTargetPeriod(viewingVo)?.dueAmount || 0)})</label>
                        <input
                          type="number" min="0" step="0.01" max={getVoTargetPeriod(viewingVo)?.dueAmount || 0}
                          value={voPaymentAmount}
                          onChange={(e) => setVoPaymentAmount(e.target.value)}
                          placeholder={String(getVoTargetPeriod(viewingVo)?.dueAmount || 0)}
                          className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-pmedium outline-none focus:border-[#2563EB] focus:bg-white"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="block text-[9px] font-pmedium uppercase tracking-widest text-slate-400">Transaction Reference (optional)</label>
                        <input
                          type="text"
                          value={voTransactionId}
                          onChange={(e) => setVoTransactionId(e.target.value)}
                          placeholder="e.g. UPI / bank txn id"
                          className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-pmedium outline-none focus:border-[#2563EB] focus:bg-white"
                        />
                      </div>
                    </div>
                    {taxAvailable && (
                      <label className="flex items-center gap-2 text-[10px] font-pmedium text-slate-700 cursor-pointer">
                        <input type="checkbox" checked={applyVoTax} onChange={(e) => setApplyVoTax(e.target.checked)} className="h-3.5 w-3.5 cursor-pointer" />
                        Apply {taxLabel} ({taxRatePercent}%){applyVoTax && ` — Tax: ${formatCurrency(computeTaxPreview(Number(voPaymentAmount) || getVoTargetPeriod(viewingVo)?.dueAmount || 0).tax)} · Total: ${formatCurrency(computeTaxPreview(Number(voPaymentAmount) || getVoTargetPeriod(viewingVo)?.dueAmount || 0).total)}`}
                      </label>
                    )}
                    <p className="text-[10px] font-pmedium text-slate-400">Pay in full or in installments — a partial amount keeps the period Overdue until the balance clears.</p>
                    <div className="pt-1">
                      <label className="block text-[9px] font-pmedium uppercase tracking-widest text-slate-400 mb-1">Attach receipt (optional)</label>
                      <input
                        type="file"
                        accept="image/*,application/pdf"
                        onChange={(e) => setVoReceiptFile(e.target.files?.[0] || null)}
                        className="w-full text-[11px] text-slate-600 file:mr-3 file:px-3 file:py-2 file:rounded-lg file:border-0 file:bg-blue-50 file:text-blue-700 file:text-[11px] file:font-pmedium cursor-pointer"
                      />
                      {voReceiptFile && <p className="text-[10px] text-slate-500">{voReceiptFile.name}</p>}
                    </div>
                  </div>
                )}
            </div>
            <div className="px-6 py-4 bg-slate-50 border-t border-slate-100 flex flex-wrap items-center justify-end gap-3 shrink-0">
              {(viewingVo.openPeriods?.length ?? 0) > 0 && (
                <button
                  type="button"
                  onClick={() => void handleMarkVoPaid(viewingVo)}
                  disabled={isReadOnly || isProcessingAction}
                  title={readOnlyTooltip}
                  className="px-5 py-2.5 bg-emerald-600 text-white rounded-xl font-pmedium text-[10px] uppercase tracking-wider shadow-sm hover:bg-emerald-700 transition-all disabled:opacity-60 flex items-center gap-1.5"
                >
                  <CheckCircle2 size={12} /> {isProcessingAction
                    ? 'Processing...'
                    : Number(voPaymentAmount) > 0 && Number(voPaymentAmount) < (getVoTargetPeriod(viewingVo)?.dueAmount || 0)
                      ? `Record Partial Payment for ${getVoTargetPeriod(viewingVo)?.monthLabel || 'This Period'}`
                      : `Mark ${getVoTargetPeriod(viewingVo)?.monthLabel || 'This Period'} as Paid`}
                </button>
              )}
              {(viewingVo.openPeriods?.length ?? 0) === 0 && viewingVo.currentPeriod?.status === 'Paid' && (
                <span className="px-4 py-2.5 rounded-xl bg-emerald-50 text-emerald-700 font-pmedium text-[10px] uppercase tracking-wider flex items-center gap-1.5"><CheckCircle2 size={12} /> All periods fully paid</span>
              )}
              {!viewingVo.currentPeriod && (
                <span className="px-4 py-2.5 rounded-xl bg-slate-100 text-slate-500 font-pmedium text-[10px] uppercase tracking-wider flex items-center gap-1.5">
                  <Clock size={12} /> No active billing period{viewingVo.rentDateLabel ? ` — rent due starts ${viewingVo.rentDateLabel}` : ''}
                </span>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ── View Booking Modal ── */}
      {viewingBooking && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-6 bg-[#0F172A]/80 backdrop-blur-sm">
          <div className="bg-white rounded-[1.75rem] w-full max-w-3xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
            <div className="px-6 py-5 bg-slate-50 border-b border-slate-100 flex justify-between items-start shrink-0">
              <div>
                <span className="px-2 py-0.5 rounded border text-[9px] font-pmedium uppercase tracking-widest bg-amber-50 text-amber-600 border-amber-200 mb-2 inline-block">Meeting Room Booking</span>
                <h2 className="text-lg font-pmedium text-slate-900 flex items-center gap-2 mt-1"><Calendar size={20} /> {viewingBooking.bookedByName || 'Guest Booking'}</h2>
                <p className="text-[10px] font-pmedium text-slate-400 uppercase mt-0.5">Code: {viewingBooking.bookingCode || viewingBooking.recordId || viewingBooking.id}</p>
              </div>
              <button onClick={() => setViewingBooking(null)} className="shrink-0 rounded-full bg-white p-2 text-slate-500 shadow-sm transition-transform hover:scale-110"><X size={16} /></button>
            </div>
            <div className="flex-1 space-y-5 overflow-y-auto p-6">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                <div className="rounded-xl border border-amber-100 bg-amber-50 p-4">
                  <p className="text-[9px] font-pmedium uppercase tracking-widest text-amber-600">Total Amount</p>
                  <p className="text-xl font-pmedium text-amber-900 mt-1">{formatCurrency(viewingBooking.totalAmount || viewingBooking.amount || 0)}</p>
                </div>
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                  <p className="text-[9px] font-pmedium uppercase tracking-widest text-slate-400">Room</p>
                  <p className="text-lg font-pmedium text-slate-900 mt-1">{viewingBooking.roomName || viewingBooking.resourceName || '-'}</p>
                </div>
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                  <p className="text-[9px] font-pmedium uppercase tracking-widest text-slate-400">Payment Mode</p>
                  <p className="text-lg font-pmedium text-slate-900 mt-1">{viewingBooking.paymentMode || '-'}</p>
                </div>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 grid grid-cols-2 gap-3">
                <div>
                  <p className="text-[9px] font-pmedium uppercase tracking-widest text-slate-400 mb-1">Date</p>
                  <p className="font-pmedium text-slate-900">{viewingBooking.date || viewingBooking.dateLabel || '-'}</p>
                </div>
                <div>
                  <p className="text-[9px] font-pmedium uppercase tracking-widest text-slate-400 mb-1">Time</p>
                  <p className="font-pmedium text-slate-900">{viewingBooking.startTime || viewingBooking.timeSlot || '-'}{viewingBooking.endTime ? ` - ${viewingBooking.endTime}` : ''}</p>
                </div>
                <div>
                  <p className="text-[9px] font-pmedium uppercase tracking-widest text-slate-400 mb-1">Transaction ID</p>
                  <p className="font-pmedium text-slate-700">{viewingBooking.transactionId || '-'}</p>
                </div>
                <div>
                  <p className="text-[9px] font-pmedium uppercase tracking-widest text-slate-400 mb-1">Booking Source</p>
                  <p className="font-pmedium text-slate-700">{viewingBooking.bookingSource || '-'}</p>
                </div>
              </div>
              <div>
                <p className="text-[9px] font-pmedium uppercase tracking-widest text-slate-400 mb-2">Invoice & Payment</p>
                <div className="flex flex-wrap gap-3">
                  <span className="text-xs font-pmedium text-slate-500">Invoice: {getStatusBadge(viewingBooking.invoiceStatus || 'Pending')}</span>
                  <span className="text-xs font-pmedium text-slate-500">Payment: {getStatusBadge(viewingBooking.paymentStatus || 'Pending')}</span>
                </div>
                {viewingBooking.invoiceNumber && <p className="text-xs font-pmedium text-blue-600 mt-1">{viewingBooking.invoiceNumber}</p>}
              </div>
            </div>
            <div className="px-6 py-4 bg-slate-50 border-t border-slate-100 flex flex-wrap items-center justify-end gap-3 shrink-0">
              {!viewingBooking.invoiceNumber && (
                <button
                  type="button"
                  onClick={() => handleGenerateBookingInvoice(viewingBooking)}
                  disabled={isReadOnly || isProcessingAction}
                  title={readOnlyTooltip}
                  className="px-5 py-2.5 bg-blue-600 text-white rounded-xl font-pmedium text-[10px] uppercase tracking-wider shadow-sm hover:bg-blue-700 transition-all disabled:opacity-60 flex items-center gap-1.5"
                >
                  <FileText size={12} /> {isProcessingAction ? 'Processing...' : 'Generate Invoice'}
                </button>
              )}
              {viewingBooking.invoiceNumber && viewingBooking.invoiceStatus !== 'Sent' && (
                <button
                  type="button"
                  onClick={() => handleSendBookingInvoice(viewingBooking)}
                  disabled={isReadOnly || isProcessingAction}
                  title={readOnlyTooltip}
                  className="px-5 py-2.5 bg-indigo-600 text-white rounded-xl font-pmedium text-[10px] uppercase tracking-wider shadow-sm hover:bg-indigo-700 transition-all disabled:opacity-60 flex items-center gap-1.5"
                >
                  <Send size={12} /> {isProcessingAction ? 'Processing...' : 'Send Invoice'}
                </button>
              )}
              {viewingBooking.invoiceFileUrl && (
                <button
                  type="button"
                  onClick={() => window.open(viewingBooking.invoiceFileUrl, '_blank', 'noopener,noreferrer')}
                  className="px-5 py-2.5 bg-white border border-slate-200 text-slate-700 rounded-xl font-pmedium text-[10px] uppercase tracking-wider shadow-sm hover:bg-slate-50 transition-all flex items-center gap-1.5"
                >
                  <FileText size={12} /> View Invoice
                </button>
              )}
              {viewingBooking.invoiceNumber && (
                <button
                  type="button"
                  onClick={() => handleResetBookingInvoice(viewingBooking)}
                  disabled={isReadOnly || isProcessingAction}
                  title={readOnlyTooltip}
                  className="px-5 py-2.5 bg-white border border-red-200 text-red-600 rounded-xl font-pmedium text-[10px] uppercase tracking-wider shadow-sm hover:bg-red-50 transition-all disabled:opacity-60 flex items-center gap-1.5"
                >
                  <XCircle size={12} /> Reset
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ── View Employee Payroll Modal ── */}
      {viewingEmployee && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-6 bg-[#0F172A]/80 backdrop-blur-sm">
          <div className="bg-white rounded-[1.75rem] w-full max-w-3xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
            <div className="px-6 py-5 bg-slate-50 border-b border-slate-100 flex justify-between items-start shrink-0">
              <div>
                <span className="px-2 py-0.5 rounded border text-[9px] font-pmedium uppercase tracking-widest bg-green-50 text-green-600 border-green-200 mb-2 inline-block">Payroll</span>
                <h2 className="text-lg font-pmedium text-slate-900 flex items-center gap-2 mt-1"><User size={20} /> {viewingEmployee.name || 'Employee'}</h2>
                <p className="text-[10px] font-pmedium text-slate-400 uppercase mt-0.5">{viewingEmployee.department} | {viewingEmployee.employeeId || viewingEmployee.profileId || ''}</p>
              </div>
              <button onClick={() => setViewingEmployee(null)} className="shrink-0 rounded-full bg-white p-2 text-slate-500 shadow-sm transition-transform hover:scale-110"><X size={16} /></button>
            </div>
            <div className="flex-1 space-y-5 overflow-y-auto p-6">
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-xl border border-green-100 bg-green-50 p-4">
                  <p className="text-[9px] font-pmedium uppercase tracking-widest text-green-600">Net Salary</p>
                  <p className="text-xl font-pmedium text-green-900 mt-1">{formatCurrency(viewingEmployee.financials?.netSalary || 0)}</p>
                </div>
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                  <p className="text-[9px] font-pmedium uppercase tracking-widest text-slate-400">Status</p>
                  <div className="mt-1">{getStatusBadge(viewingEmployee.payment?.status || viewingEmployee.financials?.paymentStatus || 'Pending')}</div>
                </div>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                <p className="text-[9px] font-pmedium uppercase tracking-widest text-slate-400 mb-2">Bank Details</p>
                <div className="grid grid-cols-2 gap-3">
                  <div><p className="text-[9px] font-pmedium uppercase tracking-widest text-slate-400">Bank</p><p className="font-pmedium text-slate-900">{viewingEmployee.bankDetails?.bankName || viewingEmployee.bankName || '-'}</p></div>
                  <div><p className="text-[9px] font-pmedium uppercase tracking-widest text-slate-400">Account Holder</p><p className="font-pmedium text-slate-900">{viewingEmployee.bankDetails?.accountHolderName || viewingEmployee.accountHolderName || '-'}</p></div>
                  <div><p className="text-[9px] font-pmedium uppercase tracking-widest text-slate-400">Account Number</p><p className="font-pmedium text-slate-900">{viewingEmployee.bankDetails?.accountNumber || viewingEmployee.accountNumberMasked || viewingEmployee.accountNumber || '-'}</p></div>
                  <div><p className="text-[9px] font-pmedium uppercase tracking-widest text-slate-400">IFSC</p><p className="font-pmedium text-slate-900">{viewingEmployee.bankDetails?.ifscCode || viewingEmployee.ifscCode || '-'}</p></div>
                </div>
              </div>
              {viewingEmployee.payslip?.id && (
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                  <p className="text-[9px] font-pmedium uppercase tracking-widest text-slate-400 mb-2">Payslip</p>
                  <p className="text-xs font-pmedium text-blue-600">ID: {viewingEmployee.payslip.id}</p>
                  {(viewingEmployee.payslip.fileUrl || viewingEmployee.payslip.payslipUrl || viewingEmployee.payslip.url) && (
                    <button
                      type="button"
                      onClick={() => window.open(viewingEmployee.payslip.fileUrl || viewingEmployee.payslip.payslipUrl || viewingEmployee.payslip.url, '_blank', 'noopener,noreferrer')}
                      className="mt-1 px-4 py-2 bg-white border border-slate-200 text-slate-700 rounded-xl font-pmedium text-[10px] uppercase tracking-wider shadow-sm hover:bg-slate-50 transition-all flex items-center gap-1.5"
                    >
                      <FileText size={12} /> View Payslip
                    </button>
                  )}
                </div>
              )}
            </div>
            <div className="px-6 py-4 bg-slate-50 border-t border-slate-100 flex flex-wrap items-center justify-end gap-3 shrink-0">
              {(viewingEmployee.payment?.status || viewingEmployee.financials?.paymentStatus || 'Pending') !== 'Paid' && (
                <button
                  type="button"
                  onClick={() => handleMarkPayrollPaid(viewingEmployee)}
                  disabled={isReadOnly || isProcessingAction}
                  title={readOnlyTooltip}
                  className="px-5 py-2.5 bg-green-600 text-white rounded-xl font-pmedium text-[10px] uppercase tracking-wider shadow-sm hover:bg-green-700 transition-all disabled:opacity-60 flex items-center gap-1.5"
                >
                  <CheckCircle2 size={12} /> {isProcessingAction ? 'Processing...' : 'Mark Paid'}
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ── View Extra Credit Modal ── */}
      {viewingExtraCredit && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-6 bg-[#0F172A]/80 backdrop-blur-sm">
          <div className="bg-white rounded-[1.75rem] w-full max-w-3xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
            <div className="px-6 py-5 bg-slate-50 border-b border-slate-100 flex justify-between items-start shrink-0">
              <div>
                <span className="px-2 py-0.5 rounded border text-[9px] font-pmedium uppercase tracking-widest bg-purple-50 text-purple-600 border-purple-200 mb-2 inline-block">Extra Credit Request</span>
                <h2 className="text-lg font-pmedium text-slate-900 flex items-center gap-2 mt-1"><CreditCard size={20} /> {viewingExtraCredit.tenantCompanyName || viewingExtraCredit.tenantCompanyCode || 'Extra Credit'}</h2>
              </div>
              <button onClick={() => setViewingExtraCredit(null)} className="shrink-0 rounded-full bg-white p-2 text-slate-500 shadow-sm transition-transform hover:scale-110"><X size={16} /></button>
            </div>
            <div className="flex-1 space-y-5 overflow-y-auto p-6">
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-xl border border-purple-100 bg-purple-50 p-4">
                  <p className="text-[9px] font-pmedium uppercase tracking-widest text-purple-600">Credits Requested</p>
                  <p className="text-xl font-pmedium text-purple-900 mt-1">{viewingExtraCredit.requestedCredits || 0}</p>
                </div>
                <div className="rounded-xl border border-amber-100 bg-amber-50 p-4">
                  <p className="text-[9px] font-pmedium uppercase tracking-widest text-amber-600">Total Amount</p>
                  <p className="text-xl font-pmedium text-amber-900 mt-1">{formatCurrency(viewingExtraCredit.totalAmount || 0)}</p>
                </div>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 grid grid-cols-2 gap-3">
                <div>
                  <p className="text-[9px] font-pmedium uppercase tracking-widest text-slate-400 mb-1">Tenant Code</p>
                  <p className="font-pmedium text-slate-900">{viewingExtraCredit.tenantCompanyCode || '-'}</p>
                </div>
                <div>
                  <p className="text-[9px] font-pmedium uppercase tracking-widest text-slate-400 mb-1">Status</p>
                  <div>{getStatusBadge(getCreditRequestStatusLabel(viewingExtraCredit.status))}</div>
                </div>
                <div>
                  <p className="text-[9px] font-pmedium uppercase tracking-widest text-slate-400 mb-1">Transaction ID</p>
                  <p className="font-pmedium text-slate-700">{viewingExtraCredit.paymentTransactionId || '-'}</p>
                </div>
                <div>
                  <p className="text-[9px] font-pmedium uppercase tracking-widest text-slate-400 mb-1">Invoice</p>
                  <p className="font-pmedium text-blue-600">{viewingExtraCredit.invoiceNumber || 'Pending'}</p>
                </div>
              </div>
              {viewingExtraCredit.paymentFailureReason && (
                <div className="rounded-xl bg-red-50 border border-red-200 p-4">
                  <p className="text-[9px] font-pmedium uppercase tracking-widest text-red-600 mb-1">Failure Reason</p>
                  <p className="text-xs font-pmedium text-red-700">{viewingExtraCredit.paymentFailureReason}</p>
                </div>
              )}
            </div>
            <div className="px-6 py-4 bg-slate-50 border-t border-slate-100 flex flex-wrap items-center justify-end gap-3 shrink-0">
              {viewingExtraCredit.status !== 'COMPLETED' && viewingExtraCredit.status !== 'REJECTED' && (
                <>
                  <button
                    type="button"
                    onClick={() => handleCreditFinanceAction(viewingExtraCredit, 'COMPLETED')}
                    disabled={isReadOnly || isProcessingAction}
                    title={readOnlyTooltip}
                    className="px-5 py-2.5 bg-green-600 text-white rounded-xl font-pmedium text-[10px] uppercase tracking-wider shadow-sm hover:bg-green-700 transition-all disabled:opacity-60 flex items-center gap-1.5"
                  >
                    <CheckCircle2 size={12} /> {isProcessingAction ? 'Processing...' : 'Mark Completed'}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleCreditFinanceAction(viewingExtraCredit, 'REJECTED')}
                    disabled={isReadOnly || isProcessingAction}
                    title={readOnlyTooltip}
                    className="px-5 py-2.5 bg-white border border-red-200 text-red-600 rounded-xl font-pmedium text-[10px] uppercase tracking-wider shadow-sm hover:bg-red-50 transition-all disabled:opacity-60 flex items-center gap-1.5"
                  >
                    <XCircle size={12} /> Reject
                  </button>
                </>
              )}
              {viewingExtraCredit.invoiceFileUrl && (
                <button
                  type="button"
                  onClick={() => window.open(viewingExtraCredit.invoiceFileUrl, '_blank', 'noopener,noreferrer')}
                  className="px-5 py-2.5 bg-white border border-slate-200 text-slate-700 rounded-xl font-pmedium text-[10px] uppercase tracking-wider shadow-sm hover:bg-slate-50 transition-all flex items-center gap-1.5"
                >
                  <FileText size={12} /> View Invoice
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      <ExportReportModal
        isOpen={showExportModal}
        onClose={() => setShowExportModal(false)}
        title="Export Billing & Payments Report"
        subtitle="Select format and date range to export."
        department="Finance"
        category="Financial"
        sourceRef={({ tenant: 'finance-tenant-deposits', rent: 'finance-tenant-rent', virtualOffice: 'finance-virtual-office-rent', workation: 'finance-workation-revenue', alternateRevenue: 'finance-alternate-revenue', bookings: 'finance-booking-invoices', payroll: 'finance-payroll', extraCredits: 'finance-extra-credits', history: 'finance-transaction-history' } as Record<string, string>)[activeTab] || 'finance-billing'}
        reportTitle={`Billing ${activeReportLabel} - ${selectedFY || DEFAULT_FISCAL_YEAR}`}
        defaultDataWindow="Annual"
        onExport={handleExportActiveReport}
      />
    </div>
  );
}
