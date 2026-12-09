import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { motion } from 'framer-motion';
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  BarChart3,
  Building2,
  Calendar,
  Download,
  Eye,
  Filter,
  Lock,
  Receipt,
  Search,
  ShieldCheck,
  TrendingUp,
  Users,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { useLocation, useParams } from 'react-router-dom';
import { TablePageSkeleton } from '@/components/ui/Skeleton';
import { createReport } from '@/services/reports';
import { getFinanceSnapshot, getPayrollSnapshot, getTenantBillingSnapshot, getFinanceIncomeLedger, getLandlordRentRecords } from '@/services/finance';
import { getMeetingRoomBookings } from '@/services/meeting-room-bookings';
import { DEFAULT_FISCAL_YEAR, getFiscalYearOptions, getFiscalYearStartMonth } from '@/features/finance/utils/fiscalYear';
import { downloadReportFile } from '@/utils/report-download';
import PageFrame from '@/components/Pages/PageFrame';
import ExportReportModal, { type ExportParams } from '@/components/ExportReportModal';
import ReportExportButton from '@/components/ReportExportButton';
import { isDateInExportPeriod } from '@/utils/export-period';
import useWorkspacePreferences from '@/hooks/useWorkspacePreferences';
import { formatWorkspaceCurrency } from '@/lib/workspaceLocalization';
import { getStoredUser } from '@/lib/auth-session';
import UnitScopeSelector, { useUnitScopeOptions, type UnitScope } from '@/components/UnitScopeSelector';
import { isFounderFinanceRole } from './FinanceManagementWorkspaceDashboard';
import { mergeFinanceSnapshotsAcrossUnits } from './FinanceModuleDashboardShared';

const MONTH_SHORT_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const FISCAL_YEAR_OPTIONS = getFiscalYearOptions();

// Page header per dedicated section route — mirrors the dashboard module card titles.
const ACCOUNTING_SECTION_META: Record<string, { title: string; subtitle: string }> = {
  ledger: { title: 'General Ledger', subtitle: 'Review income and expense entries with source references.' },
  departments: { title: 'Department Review', subtitle: 'Compare allocated budgets, spend, and utilisation.' },
  pnl: { title: 'Profit & Loss', subtitle: 'Understand revenue, COGS, OPEX, margin, and net profit.' },
};

const money = (value: number = 0, currency = 'INR') =>
  formatWorkspaceCurrency(Number(value || 0), currency, { maximumFractionDigits: 0 });

const text = (value: string = '') => String(value || '').trim().toLowerCase();

function toDate(value: string | Date | null | undefined): Date | null {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function padMonth(value: number | string): string {
  return String(value).padStart(2, '0');
}

function getCurrentPeriodKey(): string {
  const now = new Date();
  return `${now.getFullYear()}-${padMonth(now.getMonth() + 1)}`;
}

function parseFiscalYears(value: string = '') {
  // Accepts both label shapes: "FY 2026-27" (two-year span) and "FY 2026"
  // (single-year, January-start workspaces).
  const match = String(value).match(/FY\s*(\d{2,4})(?:\s*-\s*(\d{2,4}))?/i);
  if (!match) {
    const year = new Date().getFullYear();
    return { startYear: year, endYear: year + 1 };
  }
  const normalizeYear = (input: string) => {
    const parsed = Number(input);
    if (!Number.isFinite(parsed)) return new Date().getFullYear();
    return parsed < 100 ? 2000 + parsed : parsed;
  };
  const startYear = normalizeYear(match[1]);
  return {
    startYear,
    endYear: match[2] ? normalizeYear(match[2]) : startYear,
  };
}

function getFiscalYearBounds(value: string = '') {
  const { startYear } = parseFiscalYears(value);
  const endYear = startYear + 1;
  const startMonth = getFiscalYearStartMonth();
  const endMonth = startMonth === 1 ? 12 : startMonth - 1;
  const endYearOffset = startMonth === 1 ? 0 : 1;
  return {
    start: new Date(startYear, startMonth - 1, 1, 0, 0, 0, 0),
    end: new Date(startYear + endYearOffset, endMonth, 0, 23, 59, 59, 999),
  };
}

function isDateInFiscalYear(value: string | Date | null | undefined, fiscalYear: string): boolean {
  const date = toDate(value);
  if (!date) return false;
  const { start, end } = getFiscalYearBounds(fiscalYear);
  return date >= start && date <= end;
}

function buildFiscalPeriods(value: string = '') {
  const { startYear, endYear } = parseFiscalYears(value);
  const periods: Array<{ value: string; label: string }> = [];
  const startMonth = getFiscalYearStartMonth();
  for (let offset = 0; offset < 12; offset += 1) {
    const month = (startMonth - 1 + offset) % 12;
    const year = month + 1 >= startMonth ? startYear : endYear;
    periods.push({
      value: `${year}-${padMonth(month + 1)}`,
      label: `${MONTH_SHORT_NAMES[month]} ${year}`,
    });
  }
  return periods;
}

function formatPeriodLabel(value: string = '') {
  const [year, month] = String(value || '').split('-');
  const monthIndex = Number(month) - 1;
  if (!year || monthIndex < 0 || monthIndex > 11) return value || 'Selected Month';
  return `${MONTH_SHORT_NAMES[monthIndex]} ${year}`;
}

function buildPeriodOptions(value: string = '') {
  const optionMap = new Map<string, { value: string; label: string }>();
  buildFiscalPeriods(value).forEach((period) => {
    optionMap.set(period.value, period);
  });
  const currentPeriodKey = getCurrentPeriodKey();
  if (!optionMap.has(currentPeriodKey)) {
    optionMap.set(currentPeriodKey, {
      value: currentPeriodKey,
      label: formatPeriodLabel(currentPeriodKey),
    });
  }
  return Array.from(optionMap.values()).sort((a, b) => b.value.localeCompare(a.value));
}

const MONTH_OPTIONS = MONTH_SHORT_NAMES.map((label, index) => ({
  value: index + 1,
  label,
}));

const CURRENT_YEAR = new Date().getFullYear();
const YEAR_OPTIONS = [CURRENT_YEAR - 1, CURRENT_YEAR, CURRENT_YEAR + 1];
const DEFAULT_MONTH = new Date().getMonth() + 1;
const DEFAULT_YEAR = CURRENT_YEAR;

function periodKeyFromValue(value: string) {
  const raw = String(value || '').trim();
  if (!raw) return '';
  const isoMatch = raw.match(/^(\d{4})-(\d{1,2})$/);
  if (isoMatch) {
    return `${isoMatch[1]}-${padMonth(isoMatch[2])}`;
  }
  const slashMatch = raw.match(/^(\d{4})\/(\d{1,2})$/);
  if (slashMatch) {
    return `${slashMatch[1]}-${padMonth(slashMatch[2])}`;
  }
  const date = toDate(raw);
  if (date) {
    return `${date.getFullYear()}-${padMonth(date.getMonth() + 1)}`;
  }
  const normalized = raw.replace(/[-_/]+/g, ' ');
  const namedMatch = normalized.match(/([a-z]{3,9})\s+(\d{4})/i);
  if (namedMatch) {
    const monthIndex = MONTH_SHORT_NAMES.findIndex((m) => m.toLowerCase() === namedMatch[1].slice(0, 3).toLowerCase());
    if (monthIndex >= 0) {
      return `${namedMatch[2]}-${padMonth(monthIndex + 1)}`;
    }
  }
  return '';
}

function getPeriodLabel(month: number | string, year: number | string): string {
  const monthLabel = MONTH_SHORT_NAMES[Number(month) - 1] || 'Selected Month';
  return `${monthLabel} ${year || ''}`.trim();
}

function getSelectedPeriodKey(month: number | string, year: number | string): string {
  const monthNumber = Number(month);
  const yearNumber = Number(year);
  if (!monthNumber || !yearNumber) return '';
  return `${yearNumber}-${padMonth(monthNumber)}`;
}

function labelDate(value: string | Date | null | undefined): string {
  const date = toDate(value);
  return date
    ? date.toLocaleDateString('en-US', { month: 'short', day: '2-digit', year: 'numeric' })
    : String(value || '--');
}

function deptKey(value: string = ''): string {
  return text(value).replace(/[\s_]+/g, '-');
}

function resolvedExpenseAmount(expense: Record<string, unknown> = {}): number {
  const actualAmount = Number(expense?.actualAmount || 0);
  if (Number.isFinite(actualAmount) && actualAmount > 0) return actualAmount;
  const status = text(String(expense?.paymentStatus || expense?.status || ''));
  const isPaid = status.includes('paid') || status.includes('done');
  if (!isPaid) return 0;
  return Number(expense?.projectedAmount ?? expense?.amount ?? expense?.requestedAmount ?? expense?.estimatedAmount ?? 0);
}

function getBudgetUsedAmount(request: Record<string, unknown> = {}): number {
  const breakdownUsed = Array.isArray(request?.monthlyBreakdown)
    ? (request.monthlyBreakdown as Array<Record<string, unknown>>).reduce((sum, month) => sum + Number(month?.actualSpent || 0), 0)
    : 0;
  if (breakdownUsed > 0) return breakdownUsed;
  return Number(request?.actualSpent ?? request?.spentYTD ?? request?.previousSpend ?? (request?.budgetStats as Record<string, unknown>)?.used ?? 0);
}

interface LedgerEntry {
  id: string;
  postedAt: Date | null;
  periodKey: string;
  date: string;
  type: string;
  source: string;
  entity: string;
  dept: string;
  unitName?: string;
  amount: number;
  ref: string;
  status: string;
}

function ledgerRow({
  id, date, type, source, entity, dept, unitName, amount, ref, status, periodKey,
}: {
  id?: string; date?: string | Date; type?: string; source?: string; entity?: string;
  dept?: string; unitName?: string; amount?: number; ref?: string; status?: string; periodKey?: string;
}): LedgerEntry {
  const resolvedDate = toDate(date as string | Date | undefined);
  return {
    id: String(id || `${source}-${entity}-${ref}`),
    postedAt: resolvedDate,
    periodKey: periodKey || (resolvedDate ? `${resolvedDate.getFullYear()}-${padMonth(resolvedDate.getMonth() + 1)}` : ''),
    date: labelDate(date as string | Date | undefined),
    type: type || '',
    source: source || '',
    entity: entity || '',
    dept: dept || '--',
    unitName: unitName || '',
    amount: Number(amount || 0),
    ref: ref || '--',
    status: status || '',
  };
}

interface DepartmentRow {
  id: string;
  name: string;
  unitName?: string;
  assigned: number;
  used: number;
  extra: number;
  remaining: number;
  usage: number;
  monthKey: string;
}

interface PnlData {
  revenueBookings: number;
  revenueTenant: number;
  revenueWorkation: number;
  revenueAlternate: number;
  revenueOther: number;
  revenueTotal: number;
  cogsDepartment: number;
  cogsExtra: number;
  // Rent paid to property owners — the workspace's largest recurring cost in
  // co-living/workation verticals, previously absent from the P&L entirely.
  cogsLandlordRent: number;
  cogsTotal: number;
  payroll: number;
  admin: number;
  opexTotal: number;
  grossProfit: number;
  netProfit: number;
  margin: number;
}



function PnlSection({ title, tone, icon: Icon, rows, totalLabel, totalValue, currency = 'INR' }: {
  title: string; tone: string; icon: React.ComponentType<{ size?: number }>;
  rows: [string, number][]; totalLabel: string; totalValue: number; currency?: string;
}) {
  const toneClass = tone === 'green' ? 'text-green-600 border-green-200' : tone === 'orange' ? 'text-orange-600 border-orange-200' : 'text-red-600 border-red-200';
  const totalClass = tone === 'green' ? 'text-green-700' : tone === 'orange' ? 'text-orange-700' : 'text-red-700';
  return (
    <div>
      <h3 className={`mb-3 flex items-center gap-1 border-b-2 pb-2 text-[10px] font-pmedium uppercase tracking-widest sm:mb-4 sm:text-xs ${toneClass}`}>
        <Icon size={14} /> {title}
      </h3>
      <div className="space-y-2 sm:space-y-3">
        {rows.map(([label, amount]) => (
          <div key={label} className="flex justify-between text-xs font-pmedium text-gray-700 sm:text-sm">
            <span>{label}</span>
            <span>{money(amount, currency)}</span>
          </div>
        ))}
        <div className={`flex justify-between border-t border-gray-100 pt-2 text-sm font-pmedium sm:pt-3 sm:text-lg ${totalClass}`}>
          <span>{totalLabel}</span>
          <span>{money(totalValue, currency)}</span>
        </div>
      </div>
    </div>
  );
}

export default function AccountingPage(): React.ReactElement {
  const location = useLocation();
  // Routed here directly as its own page (e.g. /accounting/ledger), so the
  // top-level tab bar is hidden and the tab is locked to the URL segment.
  const { section: routeSection } = useParams<{ section?: string }>();
  const isDedicatedRoute = Boolean(routeSection && ['ledger', 'departments', 'pnl'].includes(routeSection));
  const workspacePreferences = useWorkspacePreferences();
  const currency = workspacePreferences.currency;
  const money = (value: number = 0) => formatWorkspaceCurrency(Number(value || 0), currency, { maximumFractionDigits: 0 });
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [activeTab, setActiveTab] = useState(isDedicatedRoute ? routeSection! : 'ledger');
  useEffect(() => {
    if (isDedicatedRoute) {
      setActiveTab(routeSection!);
      return;
    }
    const tab = new URLSearchParams(location.search).get('tab');
    if (tab && ['ledger', 'departments', 'pnl'].includes(tab)) setActiveTab(tab);
  }, [location.search, isDedicatedRoute, routeSection]);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedFiscalYear, setSelectedFiscalYear] = useState(DEFAULT_FISCAL_YEAR);
  const [unitScope, setUnitScope] = useState<UnitScope>('current');
  const isFounder = isFounderFinanceRole(
    (getStoredUser() as any)?.workspaceMembership?.role || (getStoredUser() as any)?.role,
  );
  const [showExportModal, setShowExportModal] = useState(false);
  const [selectedMonth, setSelectedMonth] = useState(String(DEFAULT_MONTH));
  const [selectedYear, setSelectedYear] = useState(String(DEFAULT_YEAR));
  const [activeLedgerSubTab, setActiveLedgerSubTab] = useState('all');
  const [activeDepartmentSubTab, setActiveDepartmentSubTab] = useState('all');
  const [departmentSearchQuery, setDepartmentSearchQuery] = useState('');
  const [selectedDepartmentFilter, setSelectedDepartmentFilter] = useState('all');
  const [landlordRentRecords, setLandlordRentRecords] = useState<Record<string, unknown>[]>([]);
  const [viewingLedgerEntry, setViewingLedgerEntry] = useState<LedgerEntry | null>(null);
  const [viewingDepartmentRow, setViewingDepartmentRow] = useState<DepartmentRow | null>(null);
  const [data, setData] = useState<{
    finance: Record<string, unknown>;
    tenantBills: Record<string, unknown>[];
    payroll: Record<string, unknown>;
    bookings: Record<string, unknown>[];
    incomeEntries: Record<string, unknown>[];
  }>({
    finance: {},
    tenantBills: [],
    payroll: {},
    bookings: [],
    incomeEntries: [],
  });

  const activeAccountingReportLabel = activeTab === 'ledger' ? 'Ledger' : activeTab === 'departments' ? 'Departments' : 'P&L';

  const { units: accessibleUnits } = useUnitScopeOptions();
  const tag = <T extends Record<string, unknown>>(list: T[], unitName: string) =>
    list.map((row) => ({ ...row, unitName }));

  const fetchAccountingDataForUnit = async (fiscalYear: string, payrollMonth: string, payrollYear: string, workspaceId?: string) => {
    const unitParam = workspaceId ? { workspaceId } : {};
    const [financeRes, tenantRes, payrollRes, bookingRes, incomeRes] = await Promise.all([
      getFinanceSnapshot(fiscalYear, workspaceId),
      getTenantBillingSnapshot({ fiscalYear, ...unitParam }),
      getPayrollSnapshot({ month: Number(payrollMonth), year: Number(payrollYear), ...unitParam }),
      getMeetingRoomBookings({ fiscalYear, ...unitParam }),
      getFinanceIncomeLedger({ fiscalYear, ...unitParam }),
    ]);
    const incomeData = (incomeRes as Record<string, unknown>)?.entries
      ? { entries: (incomeRes as Record<string, unknown>).entries as Record<string, unknown>[] }
      : Array.isArray(incomeRes as unknown[])
        ? { entries: incomeRes as unknown[] as Record<string, unknown>[] }
        : { entries: [] };
    return {
      finance: (financeRes as Record<string, unknown>) || {},
      tenantBills: Array.isArray((tenantRes as Record<string, unknown>)?.tenantBills) ? (tenantRes as Record<string, unknown>).tenantBills as Record<string, unknown>[] : [],
      payroll: (payrollRes as Record<string, unknown>) || {},
      bookings: Array.isArray((bookingRes as Record<string, unknown>)?.bookings) ? (bookingRes as Record<string, unknown>).bookings as Record<string, unknown>[] : [],
      incomeEntries: incomeData.entries || [],
    };
  };

  const loadData = useCallback(
    async ({ quiet = false, payrollMonth = selectedMonth, payrollYear = selectedYear, fiscalYear = selectedFiscalYear } = {}) => {
      setIsRefreshing(true);
      setLoadError('');
      try {
        if (isFounder && unitScope === 'all' && accessibleUnits.length > 1) {
          const results = await Promise.allSettled(
            accessibleUnits.map((unit) => fetchAccountingDataForUnit(fiscalYear, payrollMonth, payrollYear, unit.id)),
          );
          const perUnit = results.flatMap((result, index) =>
            result.status === 'fulfilled'
              ? [{ unitName: accessibleUnits[index].workspaceName, unitData: result.value }]
              : [],
          );
          setData({
            finance: mergeFinanceSnapshotsAcrossUnits(perUnit.map(({ unitName, unitData }) => ({ unitName, snapshot: unitData.finance }))),
            tenantBills: perUnit.flatMap(({ unitName, unitData }) => tag(unitData.tenantBills, unitName)),
            payroll: {
              currentCycle: {
                employees: perUnit.flatMap(({ unitName, unitData }) =>
                  tag((unitData.payroll as any)?.currentCycle?.employees || [], unitName),
                ),
              },
            },
            bookings: perUnit.flatMap(({ unitName, unitData }) => tag(unitData.bookings, unitName)),
            incomeEntries: perUnit.flatMap(({ unitName, unitData }) => tag(unitData.incomeEntries, unitName)),
          });
          if (results.some((result) => result.status === 'rejected')) {
            setLoadError('Some units’ accounting data could not be refreshed. Available values are shown below.');
          }
        } else {
          const nextData = await fetchAccountingDataForUnit(
            fiscalYear,
            payrollMonth,
            payrollYear,
            isFounder && unitScope !== 'current' ? unitScope : undefined,
          );
          setData(nextData);
        }
      } catch (error: unknown) {
        const message = (error as Error)?.message || 'Failed to load accounting data.';
        setLoadError(message);
        if (!quiet) toast.error(message);
      } finally {
        setIsRefreshing(false);
        setIsLoading(false);
      }
    },
    [selectedFiscalYear, selectedMonth, selectedYear, isFounder, unitScope, accessibleUnits.length],
  );

  useEffect(() => {
    loadData({ quiet: true });
  }, [loadData]);

  useEffect(() => {
    // loadData already (re)fetches payroll for the current unit scope,
    // including the "All Units" merge — re-fetching a single unit's payroll
    // here on top of that would overwrite the merged result.
    if (isFounder && unitScope === 'all') return;
    const syncPayroll = async () => {
      try {
        const payrollRes = await getPayrollSnapshot({
          month: Number(selectedMonth),
          year: Number(selectedYear),
          ...(isFounder && unitScope !== 'current' ? { workspaceId: unitScope } : {}),
        });
        setData((current) => ({ ...current, payroll: (payrollRes as Record<string, unknown>) || {} }));
      } catch (error: unknown) {
        setLoadError((error as Error)?.message || 'Failed to load payroll data.');
      }
    };
    syncPayroll();
  }, [selectedMonth, selectedYear, isFounder, unitScope]);

  // Landlord rent paid, read straight from the append-only landlord payment
  // ledger. Best-effort: a viewer without finance rights still sees the rest of
  // Accounting instead of a hard failure.
  useEffect(() => {
    let cancelled = false;
    const syncLandlordRent = async () => {
      try {
        const result: any = await getLandlordRentRecords({ status: 'All' });
        if (cancelled) return;
        setLandlordRentRecords(Array.isArray(result?.records) ? result.records : []);
      } catch {
        if (!cancelled) setLandlordRentRecords([]);
      }
    };
    void syncLandlordRent();
    return () => {
      cancelled = true;
    };
  }, [selectedFiscalYear]);

  const ledger: LedgerEntry[] = useMemo(() => {
    const rows: LedgerEntry[] = [];
    const withinSelectedFiscalYear = (value: string | Date | null | undefined) => isDateInFiscalYear(value, selectedFiscalYear);

    (data.tenantBills || []).forEach((bill) => {
      if (text(String(bill?.securityDepositPaidStatus || '')).toLowerCase() !== 'paid') return;
      const postedAt = (bill?.invoiceGeneratedAt || bill?.invoiceSentAt || bill?.startDate) as string | undefined;
      if (!withinSelectedFiscalYear(postedAt)) return;
      rows.push(ledgerRow({
        id: bill?.recordId as string || bill?.id as string,
        date: postedAt,
        type: 'Income',
        source: 'Tenant Company Onboarding',
        entity: bill?.companyName as string || 'Tenant Company',
        dept: 'Sales',
        unitName: bill?.unitName as string,
        amount: bill?.securityDepositAmount as number || bill?.amount as number || 0,
        ref: bill?.invoiceNumber as string || bill?.id as string,
        status: (bill?.invoiceStatus as string) || 'Paid',
      }));
    });

    (data.bookings || []).forEach((booking) => {
      const bookingType = text(String(booking?.bookingType || ''));
      if (!['external', 'tenant'].includes(bookingType)) return;
      const amount = Number(booking?.totalAmount || 0);
      if (amount <= 0) return;
      const postedAt = (booking?.invoiceGeneratedAt || booking?.invoiceSentAt || booking?.date) as string | undefined;
      if (!withinSelectedFiscalYear(postedAt)) return;
      rows.push(ledgerRow({
        id: booking?.recordId as string || booking?.id as string,
        date: postedAt,
        type: 'Income',
        source: bookingType === 'tenant' ? 'Tenant Booking' : 'Walk-in Booking',
        entity: booking?.clientCompany as string || booking?.bookedByName as string || 'Booking',
        dept: (booking?.department as string) || 'Front Desk',
        unitName: booking?.unitName as string,
        amount,
        ref: (booking?.invoiceNumber as string) || (booking?.bookingCode as string) || (booking?.id as string),
        status: (booking?.invoiceStatus as string) || (booking?.financeStatus as string) || (booking?.paymentStatus as string) || 'Booked',
      }));
    });

    // Income ledger — auto-posted on rent/VO Mark-as-Paid + manual revenue
    // (workation / alternate). Pending entries are NOT recognized income and
    // never reach the ledger; Reversal rows are negative corrections.
    (data.incomeEntries || []).forEach((entry) => {
      const status = text(String(entry?.status || ''));
      if (status === 'pending') return;
      const postedAt = (entry?.revenueDate || entry?.postedAt || entry?.createdAt) as string | undefined;
      if (!withinSelectedFiscalYear(postedAt)) return;
      const amount = Number(entry?.amount || 0);
      if (!amount) return;
      const source = String(entry?.source || '');
      const isVo = source === 'virtual-office-rent';
      const sourceLabel = isVo ? 'Virtual Office Rent'
        : source === 'workation-revenue' ? 'Workation Revenue'
        : source === 'alternate-revenue' ? 'Alternate Revenue'
        : source === 'client-invoice' ? 'Client Invoice'
        : 'Tenant Rent';
      rows.push(ledgerRow({
        id: (entry?.id as string) || `rent-income-${source}-${String(entry?.periodKey || '')}`,
        date: postedAt,
        type: 'Income',
        source: sourceLabel,
        entity: (entry?.entityName as string) || (isVo ? 'Virtual Office' : 'Tenant Company'),
        dept: isVo || source !== 'tenant-rent' ? 'Billing' : 'Sales',
        unitName: entry?.unitName as string,
        amount,
        ref: (entry?.periodLabel as string) || (entry?.periodKey as string) || '',
        status: status === 'reversal' ? 'Reversed' : 'Confirmed',
        periodKey: (entry?.periodKey as string) || '',
      }));
    });

    const payrollCycles: Array<Record<string, unknown>> = [
      ...((data.payroll?.currentCycle ? [data.payroll.currentCycle] : []) as Array<Record<string, unknown>>),
      ...(Array.isArray(data.payroll?.history) ? data.payroll.history as Array<Record<string, unknown>> : []),
    ].filter((cycle, index, all) => {
      const cycleKey = String(cycle?.cycleKey || '');
      const expectedCycleKey = `${selectedYear}-${padMonth(selectedMonth)}`;
      if (cycleKey === expectedCycleKey) return true;
      const cycleMonth = Number(cycle?.month);
      const cycleYear = Number(cycle?.year);
      return !cycleKey && cycleYear === Number(selectedYear) && cycleMonth === Number(selectedMonth) && all.findIndex((item) => item === cycle) === index;
    });

    payrollCycles.forEach((cycle) => {
      ((cycle?.employees || []) as Array<Record<string, unknown>>).forEach((employee) => {
        if (text(String((employee?.financials as Record<string, unknown>)?.paymentStatus || '')).toLowerCase() !== 'paid') return;
        const amount = Number((employee?.financials as Record<string, unknown>)?.netSalary || 0);
        const paidAt = ((employee?.financials as Record<string, unknown>)?.paidAt || cycle?.paidAt || cycle?.processedOn || cycle?.updatedAt) as string | undefined;
        const cycleKey = String(cycle?.cycleKey || '');
        const payrollPeriodDate = /^\d{4}-\d{2}$/.test(cycleKey) ? `${cycleKey}-01` : paidAt;
        if (amount <= 0 || !paidAt) return;
        if (!withinSelectedFiscalYear(payrollPeriodDate)) return;
        rows.push(ledgerRow({
          id: ((employee?.financials as Record<string, unknown>)?.paymentRecordId as string) || ((employee?.financials as Record<string, unknown>)?.paymentTransactionId as string) || `${cycle?.cycleKey || 'payroll'}-${employee?.profileId || employee?.id || employee?.employeeId || employee?.employeeName || 'employee'}`,
          date: payrollPeriodDate,
          type: 'Expense',
          source: 'Payroll Expense',
          entity: (employee?.employeeName || employee?.fullName || employee?.name || 'Employee') as string,
          dept: (employee?.department as string) || 'Payroll',
          unitName: employee?.unitName as string,
          amount,
          ref: ((employee?.financials as Record<string, unknown>)?.paymentTransactionId as string) || ((employee?.financials as Record<string, unknown>)?.paymentRecordId as string) || (cycle?.cycleKey as string) || '--',
          status: ((employee?.financials as Record<string, unknown>)?.paymentStatus as string) || 'Paid',
          periodKey: cycleKey,
        }));
      });
    });

    ((data.finance?.departmentFinance || []) as Array<Record<string, unknown>>).forEach((plan) => {
      ((plan?.monthlyPlan || []) as Array<Record<string, unknown>>).forEach((month) => {
        ((month?.expenses || []) as Array<Record<string, unknown>>).forEach((expense) => {
          const amount = resolvedExpenseAmount(expense);
          if (amount <= 0) return;
          const expenseDate = (expense?.date || expense?.paidAt || expense?.invoiceDate || month?.date || month?.monthKey || month?.month) as string | undefined;
          if (!withinSelectedFiscalYear(expenseDate)) return;
          rows.push(ledgerRow({
            id: (expense?.id as string) || `${plan?.department}-${month?.monthKey || month?.month}`,
            date: expenseDate,
            type: 'Expense',
            source: expense?.expenseTag === 'Add-on' ? 'Extra Budget Expense' : 'Department Budget Expense',
            entity: (expense?.vendorName as string) || (expense?.title as string) || 'Department expense',
            dept: (plan?.department as string) || 'Department',
            unitName: plan?.unitName as string,
            amount,
            ref: (expense?.invoiceNumber as string) || (expense?.id as string) || '',
            status: String(expense?.paymentStatus || '') || 'Approved',
          }));
        });
      });
    });

    return rows
      .filter((entry) => entry.amount > 0)
      .sort((a, b) => (b.postedAt?.getTime?.() || 0) - (a.postedAt?.getTime?.() || 0));
  }, [data, selectedFiscalYear]);

  const selectedLedger = useMemo(() => {
    const month = Number(selectedMonth);
    const year = Number(selectedYear);
    if (!month || !year) return ledger;
    return ledger.filter((entry) => {
      const posted = entry.postedAt;
      const matchesDate = posted && posted.getMonth() + 1 === month && posted.getFullYear() === year;
      const matchesPeriodKey = entry.periodKey === `${year}-${padMonth(month)}`;
      return matchesDate || matchesPeriodKey;
    });
  }, [ledger, selectedMonth, selectedYear]);

  const selectedPeriodKey = useMemo(() => getSelectedPeriodKey(selectedMonth, selectedYear), [selectedMonth, selectedYear]);
  const selectedPeriodLabel = getPeriodLabel(selectedMonth, selectedYear);

  const departmentRows: DepartmentRow[] = useMemo(() => {
    const extraRequests = Array.isArray(data.finance?.extraRequests) ? data.finance.extraRequests as Array<Record<string, unknown>> : [];
    const annualRequests = Array.isArray(data.finance?.annualRequests) ? data.finance.annualRequests as Array<Record<string, unknown>> : [];
    const departmentSource = Array.isArray(data.finance?.departments) && (data.finance.departments as Array<unknown>).length > 0
      ? data.finance.departments as Array<Record<string, unknown>>
      : [];
    const departmentPlans = Array.isArray(data.finance?.departmentFinance) ? data.finance.departmentFinance as Array<Record<string, unknown>> : [];
    // "All Units" concatenates every unit's own departments/requests/plans —
    // two units can both have an "IT" department, so the key must fold in
    // the unit (tagged by the all-units merge) or unrelated departments
    // would get matched to each other's budgets.
    const scopedDeptKey = (row: Record<string, unknown>, name: string) =>
      `${row?.unitName ? String(row.unitName) + '::' : ''}${deptKey(name)}`;
    const departmentRequestMap = new Map<string, Array<Record<string, unknown>>>();
    annualRequests.forEach((request) => {
      if (!deptKey(String(request?.department || ''))) return;
      const key = scopedDeptKey(request, String(request?.department || ''));
      const current = departmentRequestMap.get(key) || [];
      current.push(request);
      departmentRequestMap.set(key, current);
    });
    const departmentPlanMap = new Map<string, Record<string, unknown>>();
    departmentPlans.forEach((plan) => {
      if (!deptKey(String(plan?.department || plan?.name || ''))) return;
      const key = scopedDeptKey(plan, String(plan?.department || plan?.name || ''));
      departmentPlanMap.set(key, plan);
    });
    const baseRows = departmentSource.length > 0
      ? departmentSource
      : Array.from(new Set([...departmentRequestMap.keys(), ...departmentPlanMap.keys()])).map((key) => ({
          department: (departmentPlanMap.get(key)?.department || (departmentRequestMap.get(key)?.[0]?.department) || key) as string,
          unitName: departmentPlanMap.get(key)?.unitName || departmentRequestMap.get(key)?.[0]?.unitName,
        }));

    return baseRows.map((plan, index) => {
      const departmentName = String(plan?.department || plan?.name || 'Department');
      const departmentKey = scopedDeptKey(plan, departmentName);
      const matchingRequests = departmentRequestMap.get(departmentKey) || [];
      const matchingRequest = matchingRequests[0] || null;
      const matchingPlan = departmentPlanMap.get(departmentKey) || null;
      const assigned = Number(
        plan?.approvedBudget ?? plan?.approvedAnnualBudget ?? plan?.annualBudgetRequested ??
        (plan?.budgetStats as Record<string, unknown>)?.total ?? matchingRequest?.requestedBudget ??
        matchingPlan?.approvedAnnualBudget ?? matchingPlan?.annualBudgetRequested ??
        (matchingPlan?.budgetStats as Record<string, unknown>)?.total ?? 0,
      );
      const usedFromRequest = matchingRequest ? getBudgetUsedAmount(matchingRequest) : 0;
      const used = Number(usedFromRequest) || Number(plan?.spentYTD || plan?.used || (plan?.budgetStats as Record<string, unknown>)?.used || plan?.actualSpent || 0) ||
        Number(matchingPlan?.spentYTD || (matchingPlan?.budgetStats as Record<string, unknown>)?.used || 0) ||
        Number(Array.isArray(matchingPlan?.monthlyPlan) ? (matchingPlan.monthlyPlan as Array<Record<string, unknown>>).reduce((sum, m) => sum + Number(m?.actualSpent || 0), 0) : 0);
      const extra = Number(
        plan?.extraGrantedYTD ?? matchingPlan?.extraGrantedYTD ??
        extraRequests.filter((r) => scopedDeptKey(r, String(r?.department || '')) === departmentKey).filter((r) => text(String(r?.status || '')) === 'approved').reduce((sum, r) => sum + Number(r?.amount || 0), 0),
      );
      const total = assigned + extra;
      const remaining = total - used;
      const usage = total > 0 ? Math.min((used / total) * 100, 100) : 0;
      return {
        id: String(plan?.id || `DEPT-${index + 1}`),
        name: departmentName,
        unitName: String(plan?.unitName || ''),
        assigned, used, extra, remaining, usage,
        monthKey: selectedPeriodKey,
      };
    });
  }, [data, selectedPeriodKey]);

  const departmentSpendLedgerRows: LedgerEntry[] = useMemo(() => {
    return departmentRows
      .filter((dept) => Number(dept.used || 0) > 0)
      .map((dept) => ledgerRow({
        id: `DEPT-SPEND-${dept.id}-${selectedPeriodKey || 'current'}`,
        date: `${selectedYear}-${padMonth(selectedMonth)}-01`,
        type: 'Expense',
        source: 'Department Spend',
        entity: dept.name,
        dept: dept.name,
        unitName: dept.unitName,
        amount: Number(dept.used || 0),
        ref: selectedPeriodLabel,
        status: 'Recorded',
        periodKey: selectedPeriodKey,
      }))
      .filter((entry) => isDateInFiscalYear(entry.postedAt, selectedFiscalYear));
  }, [departmentRows, selectedPeriodKey, selectedMonth, selectedYear, selectedPeriodLabel, selectedFiscalYear]);

  // One ledger row per landlord rent PAYMENT (cash basis), so the P&L and the
  // transaction history agree with what actually left the bank. Voided payments
  // and months outside the selected fiscal year are excluded.
  const landlordLedgerRows: LedgerEntry[] = useMemo(() => {
    const rows: LedgerEntry[] = [];
    landlordRentRecords.forEach((record: any) => {
      const payments = Array.isArray(record?.payments) ? record.payments : [];
      payments.forEach((payment: any) => {
        if (payment?.voided) return;
        const amount = Number(payment?.amount || 0);
        if (amount <= 0) return;
        if (!isDateInFiscalYear(payment?.paidOn, selectedFiscalYear)) return;
        const landlordName = String(record?.landlordName || 'Landlord');
        rows.push(ledgerRow({
          id: `landlord-rent-${record?.id || record?.recordId || landlordName}-${payment?.id || payment?.paidOn}`,
          date: payment?.paidOn,
          type: 'Expense',
          source: 'Landlord Rent',
          entity: landlordName,
          dept: String(record?.unitLabel || record?.propertyName || 'Property'),
          amount,
          ref: String(record?.id || record?.recordId || ''),
          status: 'Paid',
          periodKey: String(record?.periodKey || ''),
        }));
      });
    });
    return rows;
  }, [landlordRentRecords, selectedFiscalYear]);

  const displayLedger: LedgerEntry[] = useMemo(() => {
    const departmentExpenseSources = ['department budget expense', 'extra budget expense', 'department spend'];
    const baseLedger = selectedLedger.filter((entry) => !departmentExpenseSources.some((source) => text(entry.source).includes(source)));
    return [...baseLedger, ...departmentSpendLedgerRows, ...landlordLedgerRows].sort((a, b) => (b.postedAt?.getTime?.() || 0) - (a.postedAt?.getTime?.() || 0));
  }, [departmentSpendLedgerRows, landlordLedgerRows, selectedLedger]);

  const pnlData: PnlData = useMemo(() => {
    const income = displayLedger.filter((entry) => entry.type === 'Income');
    const expense = displayLedger.filter((entry) => entry.type === 'Expense');
    const directCostDepartments = new Set(['maintenance', 'it', 'tech', 'operations', 'facilities', 'infrastructure']);
    const isDepartmentCost = (entry: LedgerEntry) =>
      directCostDepartments.has(deptKey(entry.dept)) || text(entry.source).includes('department spend') ||
      text(entry.source).includes('department budget expense') || text(entry.source).includes('extra budget expense');
    const total = (items: LedgerEntry[]) => items.reduce((sum, item) => sum + Number(item.amount || 0), 0);
        const revenueBookings = total(income.filter((item) => text(item.source).includes('booking')));
    const revenueTenant = total(income.filter((item) => text(item.source).includes('tenant')));
    const revenueWorkation = total(income.filter((item) => text(item.source).includes('workation')));
    const revenueAlternate = total(income.filter((item) => text(item.source).includes('alternate')));
    const revenueOther = total(income) - revenueBookings - revenueTenant - revenueWorkation - revenueAlternate;
    const cogsDepartment = total(expense.filter((item) => isDepartmentCost(item)));
    const cogsExtra = total(expense.filter((item) => text(item.source).includes('extra budget')));
    const cogsLandlordRent = total(expense.filter((item) => text(item.source).includes('landlord rent')));
    const payroll = total(expense.filter((item) => text(item.source).includes('payroll')));
    const admin = total(expense) - cogsDepartment - cogsExtra - cogsLandlordRent - payroll;
    const revenueTotal = revenueBookings + revenueTenant + revenueOther;
    const cogsTotal = cogsDepartment + cogsExtra + cogsLandlordRent;
    const opexTotal = payroll + Math.max(0, admin);
    const grossProfit = revenueTotal - cogsTotal;
    const netProfitVal = grossProfit - opexTotal;
    const margin = revenueTotal > 0 ? Math.round((netProfitVal / revenueTotal) * 100) : 0;
    return {
      revenueBookings, revenueTenant, revenueWorkation, revenueAlternate, revenueOther, revenueTotal,
      cogsDepartment, cogsExtra, cogsLandlordRent, cogsTotal, payroll, admin: Math.max(0, admin),
      opexTotal, grossProfit, netProfit: netProfitVal, margin,
    };
  }, [displayLedger]);

  const totalRevenue = useMemo(() => displayLedger.filter((e) => e.type === 'Income').reduce((s, e) => s + Number(e.amount || 0), 0), [displayLedger]);
  const totalExpenses = useMemo(() => displayLedger.filter((e) => e.type === 'Expense').reduce((s, e) => s + Number(e.amount || 0), 0), [displayLedger]);
  const payrollExpenses = useMemo(() => displayLedger.filter((e) => text(e.source).includes('payroll')).reduce((s, e) => s + Number(e.amount || 0), 0), [displayLedger]);
  const departmentExpenses = useMemo(() => departmentRows.reduce((s, d) => s + Number(d.used || 0), 0), [departmentRows]);
  const pendingPayments = useMemo(() => displayLedger.filter((e) => e.type === 'Expense' && !text(e.status).includes('paid')).reduce((s, e) => s + Number(e.amount || 0), 0), [displayLedger]);
  const netProfitVal = totalRevenue - totalExpenses;

  const departmentOptions = useMemo(() => {
    return Array.from(new Set(departmentRows.map((dept) => dept.name).filter(Boolean))).sort((a, b) => a.localeCompare(b));
  }, [departmentRows]);

  const filteredLedger = useMemo(() => {
    const q = text(searchQuery);
    return displayLedger.filter((entry) => {
      const matchesSearch = !q || text(`${entry.entity} ${entry.ref} ${entry.source} ${entry.dept} ${entry.status}`).includes(q);
      const matchesType = activeLedgerSubTab === 'all' || text(entry.type) === activeLedgerSubTab;
      return matchesSearch && matchesType;
    });
  }, [activeLedgerSubTab, searchQuery, displayLedger]);

  const filteredDepartmentRows = useMemo(() => {
    const q = text(departmentSearchQuery);
    return departmentRows.filter((dept) => {
      const matchesSearch = !q || text(`${dept.name} ${dept.id}`).includes(q);
      const matchesDepartment = selectedDepartmentFilter === 'all' || dept.name === selectedDepartmentFilter;
      const isOverBudget = dept.remaining < 0 || dept.usage >= 100;
      const isWatch = !isOverBudget && dept.usage >= 75;
      const isHealthy = !isOverBudget && dept.usage < 75;
      const matchesStatus =
        activeDepartmentSubTab === 'all' ||
        (activeDepartmentSubTab === 'healthy' && isHealthy) ||
        (activeDepartmentSubTab === 'watch' && isWatch) ||
        (activeDepartmentSubTab === 'over' && isOverBudget);
      return matchesSearch && matchesDepartment && matchesStatus;
    });
  }, [activeDepartmentSubTab, departmentRows, departmentSearchQuery, selectedDepartmentFilter]);

  const ledgerSubTabs = [
    { key: 'all', label: 'All Entries', count: displayLedger.length },
    { key: 'income', label: 'Income', count: displayLedger.filter((entry) => entry.type === 'Income').length },
    { key: 'expense', label: 'Expense', count: displayLedger.filter((entry) => entry.type === 'Expense').length },
  ];

  const departmentSubTabs = [
    { key: 'all', label: 'All Departments', count: departmentRows.length },
    { key: 'healthy', label: 'Healthy', count: departmentRows.filter((dept) => dept.remaining >= 0 && dept.usage < 75).length },
    { key: 'watch', label: 'Watch', count: departmentRows.filter((dept) => dept.remaining >= 0 && dept.usage >= 75 && dept.usage < 100).length },
    { key: 'over', label: 'Over Budget', count: departmentRows.filter((dept) => dept.remaining < 0 || dept.usage >= 100).length },
  ];

  const handleExportAccountingReport = useCallback(
    async ({ format, dataWindow, period, reportMonth, dateFrom, dateTo }: ExportParams) => {
      const reportFormat = String(format).toLowerCase() === 'excel' ? 'Excel' : 'PDF';
      const fiscalYearLabel = selectedFiscalYear || DEFAULT_FISCAL_YEAR;
      const exportPeriodLabel = period || `${fiscalYearLabel} Ledger`;
      const periodLedger = displayLedger.filter((entry) => isDateInExportPeriod(entry.date, { dateFrom, dateTo }));
      const periodRevenue = periodLedger.filter((entry) => String(entry.type).toLowerCase() === 'revenue').reduce((sum, entry) => sum + Number(entry.amount || 0), 0);
      const periodExpenses = periodLedger.filter((entry) => String(entry.type).toLowerCase() !== 'revenue').reduce((sum, entry) => sum + Number(entry.amount || 0), 0);
      const getReportConfig = () => {
        if (activeTab === 'ledger') {
          return {
            title: `Accounting Ledger - ${fiscalYearLabel}`,
            period: exportPeriodLabel,
            description: `Accounting ledger export for ${exportPeriodLabel || fiscalYearLabel}.`,
            sourceRef: 'accounting-ledger',
            reportRows: [
              { label: 'Report Scope', value: 'Ledger' },
              { label: 'Fiscal Year', value: fiscalYearLabel },
              { label: 'Period', value: exportPeriodLabel },
              { label: 'Record Count', value: String(periodLedger.length) },
              { label: 'Revenue', value: money(periodRevenue) },
              { label: 'Expenses', value: money(periodExpenses) },
              { label: 'Net Profit', value: money(periodRevenue - periodExpenses) },
              ...periodLedger.map((entry, index) => ({
                label: `${index + 1}. ${entry.date} | ${entry.type} | ${entry.source}`,
                value: [`Entity: ${entry.entity}`, `Department: ${entry.dept}`, `Amount: ${money(entry.amount)}`, `Ref: ${entry.ref}`, entry.status ? `Status: ${entry.status}` : ''].filter(Boolean).join(' | '),
              })),
            ],
            monthlyData: periodLedger.map((entry) => ({ month: entry.date || '', metric: entry.entity || entry.source || 'Ledger Entry', value: money(entry.amount || 0) })),
          };
        }
        if (activeTab === 'departments') {
          return {
            title: `Accounting Departments - ${fiscalYearLabel}`,
            period: `${exportPeriodLabel} Department Spend`,
            description: `Department spending summary for ${exportPeriodLabel}.`,
            sourceRef: 'accounting-departments',
            reportRows: [
              { label: 'Report Scope', value: 'Departments' },
              { label: 'Fiscal Year', value: fiscalYearLabel },
              { label: 'Period', value: exportPeriodLabel },
              { label: 'Department Count', value: String(departmentRows.length) },
              { label: 'Total Assigned', value: money(departmentRows.reduce((s, d) => s + Number(d.assigned || 0), 0)) },
              { label: 'Total Used', value: money(departmentExpenses) },
              ...departmentRows.map((dept) => ({
                label: dept.name,
                value: [`Assigned: ${money(dept.assigned)}`, `Used: ${money(dept.used)}`, `Extra: ${money(dept.extra)}`, `Remaining: ${money(dept.remaining)}`].join(' | '),
              })),
            ],
            monthlyData: departmentRows.map((dept) => ({ month: selectedPeriodLabel, metric: dept.name, value: money(dept.used || 0) })),
          };
        }
        return {
          title: `Accounting P&L - ${fiscalYearLabel}`,
          period: `${exportPeriodLabel} Profit & Loss`,
          description: `Profit and loss summary for ${exportPeriodLabel}.`,
          sourceRef: 'accounting-pnl',
          reportRows: [
            { label: 'Report Scope', value: 'Profit & Loss' },
            { label: 'Fiscal Year', value: fiscalYearLabel },
            { label: 'Period', value: exportPeriodLabel },
            { label: 'Revenue', value: money(pnlData.revenueTotal) },
            { label: 'COGS', value: money(pnlData.cogsTotal) },
            { label: 'Gross Profit', value: money(pnlData.grossProfit) },
            { label: 'OPEX', value: money(pnlData.opexTotal) },
            { label: 'Net Profit', value: money(pnlData.netProfit) },
            { label: 'Margin', value: `${pnlData.margin}%` },
          ],
            monthlyData: periodLedger.map((entry) => ({ month: entry.date || '', metric: entry.type || 'P&L Entry', value: money(entry.amount || 0) })),
        };
      };
      const selectedReport = getReportConfig();
      if (!selectedReport.reportRows.length) {
        toast.error(`There is no ${activeAccountingReportLabel.toLowerCase()} data to export for ${exportPeriodLabel}.`);
        return;
      }
      try {
        const response = await createReport({
          title: selectedReport.title, department: 'Finance', category: 'Financial',
          dataWindow, reportMonth, period: selectedReport.period,
          generatedBy: 'Accounting Team', format: reportFormat,
          description: selectedReport.description, sourceType: 'custom',
          sourceRef: selectedReport.sourceRef, reportRows: selectedReport.reportRows,
          monthlyData: selectedReport.monthlyData,
        });
        await downloadReportFile(response?.data?.download?.url, { openInNewTab: false });
        window.dispatchEvent(new Event('reports:refresh'));
        toast.success(`${activeAccountingReportLabel} report saved to Reports.`);
      } catch (error: unknown) {
        toast.error((error as Error)?.message || `Failed to export ${activeAccountingReportLabel.toLowerCase()}.`);
      }
    },
    [activeAccountingReportLabel, activeTab, departmentExpenses, departmentRows, displayLedger, netProfitVal, pnlData, selectedFiscalYear, selectedPeriodLabel, totalExpenses, totalRevenue],
  );

  if (isLoading) return <TablePageSkeleton rows={6} columns={6} />;

  return (
    <div className="min-h-full text-[#0F172A] font-sans text-[12px]">
      <PageFrame>
        <div className="flex flex-col gap-4">

          {/* ═══ HEADER ═══ */}
          <div className="flex flex-col md:flex-row justify-between items-start md:items-end gap-1.5">
            <div>
              <h2 className="text-title font-pmedium text-primary uppercase flex items-center gap-1.5">
                {isDedicatedRoute ? ACCOUNTING_SECTION_META[routeSection!].title : 'Accounting'}
              </h2>
              <p className="text-xs font-pmedium text-slate-500 mt-1">
                {isDedicatedRoute ? ACCOUNTING_SECTION_META[routeSection!].subtitle : 'Core Module | Ledger, department budgets & P&L reports'}
              </p>
            </div>
            <div className="flex items-center gap-2 sm:gap-3 flex-wrap">
              {isFounder && (
                <UnitScopeSelector value={unitScope} onChange={setUnitScope} />
              )}
              <div className="flex items-center gap-2 rounded-lg border border-blue-100 bg-blue-50/50 px-4 py-2.5 text-[#2563EB] shadow-sm">
                <Calendar size={14} className="text-[#2563EB]" />
                <select
                  value={selectedFiscalYear}
                  onChange={(e) => setSelectedFiscalYear(e.target.value)}
                  className="cursor-pointer bg-transparent text-[10px] font-pmedium uppercase tracking-widest text-[#2563EB] outline-none"
                >
                  {FISCAL_YEAR_OPTIONS.map((fy: string) => (
                    <option key={fy} value={fy}>{fy}</option>
                  ))}
                </select>
              </div>
              <ReportExportButton onClick={() => setShowExportModal(true)} />
            </div>
          </div>

          {/* ═══ ERROR BANNER ═══ */}
          {loadError && (
            <div className="flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-4 py-2 text-xs font-pmedium text-rose-700">
              <AlertTriangle size={14} /> {loadError}
            </div>
          )}

          {/* ═══ PILL TABS (DESIGN.md: pill-style with blue active bg) — only when reached without a dedicated section route ═══ */}
          {!isDedicatedRoute && (
            <div className="mb-3 flex w-full gap-1.5 overflow-x-auto rounded-2xl border border-slate-100 bg-white p-1 shadow-sm shrink-0 [&::-webkit-scrollbar]:hidden">
              {([
                ['ledger', Receipt, 'Ledger'],
                ['departments', Building2, 'Departments'],
                ['pnl', BarChart3, 'P&L'],
              ] as const).map(([id, Icon, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setActiveTab(id)}
                  className={`relative z-10 flex flex-1 min-w-[150px] items-center justify-center gap-2 rounded-full px-4 py-2 text-[10px] font-pmedium uppercase tracking-widest transition-all whitespace-nowrap ${
                    activeTab === id
                      ? 'text-white'
                      : 'text-slate-500 hover:bg-slate-50 hover:text-slate-900'
                  }`}
                >
                  {activeTab === id && (
                    <motion.div layoutId="accountingTabs" className="absolute inset-0 z-[-1] rounded-full bg-[#2563EB] shadow-sm" />
                  )}
                  <Icon size={14} className="shrink-0" />
                  {label}
                </button>
              ))}
            </div>
          )}

          {(activeTab === 'ledger' || activeTab === 'departments') && (
            <div className="mb-3 flex w-full gap-1.5 overflow-x-auto rounded-2xl border border-slate-100 bg-white p-1 shadow-sm shrink-0 [&::-webkit-scrollbar]:hidden">
              {(activeTab === 'ledger' ? ledgerSubTabs : departmentSubTabs).map((tab) => {
                const isActive = activeTab === 'ledger' ? activeLedgerSubTab === tab.key : activeDepartmentSubTab === tab.key;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => {
                      if (activeTab === 'ledger') {
                        setActiveLedgerSubTab(tab.key);
                      } else {
                        setActiveDepartmentSubTab(tab.key);
                      }
                    }}
                    className={`relative z-10 flex min-w-[150px] flex-1 items-center justify-center gap-2 rounded-full px-4 py-2 text-[10px] font-pmedium uppercase tracking-widest transition-all whitespace-nowrap ${isActive ? 'text-white' : 'text-slate-500 hover:bg-slate-50 hover:text-slate-900'}`}
                  >
                    {isActive && (
                      <motion.div layoutId={`accounting-${activeTab}-subtabs`} className="absolute inset-0 z-[-1] rounded-full bg-[#2563EB] shadow-sm" />
                    )}
                    <span>{tab.label}</span>
                    <span className={`rounded-full px-1.5 py-0.5 text-[9px] ${isActive ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-500'}`}>{tab.count}</span>
                  </button>
                );
              })}
            </div>
          )}

          {/* ═══ STAT CARDS (DESIGN.md: border-l-4 accent per card, tab-aware) ═══ */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-3 shrink-0">
            {(activeTab === 'ledger'
              ? [
                  { key: 'revenue', label: 'Revenue', value: money(totalRevenue), isCurrency: true, icon: ArrowUpRight },
                  { key: 'expenses', label: 'Expenses', value: money(totalExpenses), isCurrency: true, icon: ArrowDownRight },
                  { key: 'netProfit', label: 'Net Profit', value: money(netProfitVal), isCurrency: true, icon: TrendingUp },
                  { key: 'transactions', label: 'Transactions', value: String(displayLedger.length), icon: Receipt },
                ]
              : activeTab === 'departments'
                ? [
                    { key: 'totalAssigned', label: 'Total Assigned', value: money(departmentRows.reduce((s, d) => s + Number(d.assigned || 0), 0)), isCurrency: true, icon: Building2 },
                    { key: 'totalUsed', label: 'Total Used', value: money(departmentExpenses), isCurrency: true, icon: ArrowDownRight },
                    { key: 'departments', label: 'Departments', value: String(departmentRows.length), icon: Building2 },
                    { key: 'avgUsage', label: 'Avg Usage', value: departmentRows.length > 0 ? `${Math.round(departmentRows.reduce((s, d) => s + d.usage, 0) / departmentRows.length)}%` : '0%', icon: TrendingUp },
                  ]
                : [
                    { key: 'pnlRevenue', label: 'Revenue', value: money(pnlData.revenueTotal), isCurrency: true, icon: ArrowUpRight },
                    { key: 'grossProfit', label: 'Gross Profit', value: money(pnlData.grossProfit), isCurrency: true, icon: TrendingUp },
                    { key: 'pnlNetProfit', label: 'Net Profit', value: money(pnlData.netProfit), isCurrency: true, icon: TrendingUp },
                    { key: 'margin', label: 'Margin', value: `${pnlData.margin}%`, icon: BarChart3 },
                  ]).map((card, idx) => {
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

          {/* ═══ DATA PANEL ═══ */}
          <div className="bg-white/80 backdrop-blur-md rounded-2xl border border-slate-100 shadow-sm overflow-hidden flex flex-col min-h-[500px]">
            {/* ── Panel Header ── */}
            <div className="p-3 sm:p-4 lg:p-5 border-b border-slate-100/60 flex flex-col xl:flex-row xl:items-center xl:justify-end gap-3 bg-slate-50/50">
              {activeTab === 'ledger' && (
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 shrink-0">
                  <select className="w-auto min-w-[92px] rounded-lg border border-blue-100 bg-blue-50/50 px-3 py-2.5 text-[10px] font-pmedium uppercase tracking-widest text-[#2563EB] shadow-sm outline-none cursor-pointer" value={selectedMonth} onChange={(e) => setSelectedMonth(e.target.value)}>
                    {MONTH_OPTIONS.map((m) => (<option key={m.value} value={String(m.value)}>{m.label}</option>))}
                  </select>
                  <select className="w-auto min-w-[92px] rounded-lg border border-blue-100 bg-blue-50/50 px-3 py-2.5 text-[10px] font-pmedium uppercase tracking-widest text-[#2563EB] shadow-sm outline-none cursor-pointer" value={selectedYear} onChange={(e) => setSelectedYear(e.target.value)}>
                    {YEAR_OPTIONS.map((y) => (<option key={y} value={String(y)}>{y}</option>))}
                  </select>
                  <div className="relative w-full sm:w-64 shrink-0">
                    <Search className="absolute left-3.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      placeholder="Search entity, ref, department..."
                      className="w-full rounded-lg border border-slate-200/60 bg-white py-2.5 pl-9 pr-4 text-[12px] font-pmedium text-[#0F172A] outline-none transition-all placeholder:text-slate-500 focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/20"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                    />
                  </div>
                </div>
              )}


              {activeTab === 'departments' && (
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 shrink-0">
                  <div className="relative">
                    <Filter className="absolute left-3.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#2563EB]" />
                    <select
                      className="w-full min-w-[170px] rounded-lg border border-blue-100 bg-blue-50/50 py-2.5 pl-9 pr-4 text-[10px] font-pmedium uppercase tracking-widest text-[#2563EB] shadow-sm outline-none cursor-pointer"
                      value={selectedDepartmentFilter}
                      onChange={(e) => setSelectedDepartmentFilter(e.target.value)}
                    >
                      <option value="all">All Departments</option>
                      {departmentOptions.map((name) => (<option key={name} value={name}>{name}</option>))}
                    </select>
                  </div>
                  <div className="relative w-full sm:w-64 shrink-0">
                    <Search className="absolute left-3.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      placeholder="Search department..."
                      className="w-full rounded-lg border border-slate-200/60 bg-white py-2.5 pl-9 pr-4 text-[12px] font-pmedium text-[#0F172A] outline-none transition-all placeholder:text-slate-500 focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/20"
                      value={departmentSearchQuery}
                      onChange={(e) => setDepartmentSearchQuery(e.target.value)}
                    />
                  </div>
                </div>
              )}

              {activeTab === 'pnl' && (
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 shrink-0">
                  <select className="rounded-lg border border-blue-100 bg-blue-50/50 px-3 py-2.5 text-[10px] font-pmedium uppercase tracking-widest text-[#2563EB] shadow-sm outline-none cursor-pointer" value={selectedMonth} onChange={(e) => setSelectedMonth(e.target.value)}>
                    {MONTH_OPTIONS.map((m) => (<option key={m.value} value={String(m.value)}>{m.label}</option>))}
                  </select>
                  <select className="rounded-lg border border-blue-100 bg-blue-50/50 px-3 py-2.5 text-[10px] font-pmedium uppercase tracking-widest text-[#2563EB] shadow-sm outline-none cursor-pointer" value={selectedYear} onChange={(e) => setSelectedYear(e.target.value)}>
                    {YEAR_OPTIONS.map((y) => (<option key={y} value={String(y)}>{y}</option>))}
                  </select>
                </div>
              )}
            </div>

            {/* ── Tab Content ── */}
            <div className="flex-1 overflow-x-auto">
              {activeTab === 'ledger' && (
                <table className="w-full min-w-[900px] text-left">
                  <thead className="bg-slate-50/50 text-[10px] font-pmedium text-slate-500 uppercase tracking-widest border-b border-slate-100/60">
                    <tr>
                      <th className="px-4 py-4 sm:px-6 sm:py-5">Date & ID</th>
                      <th className="px-4 py-4 sm:px-6 sm:py-5">Type</th>
                      <th className="px-4 py-4 sm:px-6 sm:py-5">Source</th>
                      <th className="px-4 py-4 sm:px-6 sm:py-5">Entity</th>
                      <th className="px-4 py-4 sm:px-6 sm:py-5">Department</th>
                      {unitScope !== 'current' && <th className="px-4 py-4 sm:px-6 sm:py-5">Unit</th>}
                      <th className="px-4 py-4 sm:px-6 sm:py-5 text-right">Amount</th>
                      <th className="px-4 py-4 sm:px-6 sm:py-5 text-center">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100/60">
                    {filteredLedger.map((entry) => (
                      <tr key={entry.id} className="transition-colors hover:bg-slate-50/50 group">
                        <td className="space-y-0.5 px-4 py-4 sm:px-6 sm:py-5">
                          <p className="flex items-center gap-1 text-xs font-pmedium text-slate-900">
                            <Calendar size={10} /> {entry.date}
                          </p>
                        </td>
                        <td className="px-4 py-4 sm:px-6 sm:py-5">
                          <span className={`inline-flex items-center gap-1 rounded border px-2 py-1 text-[8px] font-pmedium uppercase tracking-wider ${entry.type === 'Income' ? 'border-green-200 bg-green-50 text-green-700' : 'border-red-200 bg-red-50 text-red-700'}`}>
                            {entry.type === 'Income' ? <ArrowUpRight size={8} /> : <ArrowDownRight size={8} />}
                            {entry.type}
                          </span>
                        </td>
                        <td className="px-4 py-4 sm:px-6 sm:py-5">
                          <p className="text-xs font-pmedium text-slate-800">{entry.source}</p>
                          <p className="mt-0.5 text-[9px] font-pmedium uppercase tracking-wider text-slate-500">Ref: {entry.ref}</p>
                        </td>
                        <td className="px-4 py-4 sm:px-6 sm:py-5">
                          <p className="text-xs font-pmedium text-slate-900">{entry.entity}</p>
                          {entry.status ? <p className="mt-0.5 text-[9px] font-pmedium text-blue-600">{entry.status}</p> : null}
                        </td>
                        <td className="px-4 py-4 sm:px-6 sm:py-5">
                          <p className="text-xs font-pmedium text-slate-700">{entry.dept}</p>
                        </td>
                        {unitScope !== 'current' && (
                          <td className="px-4 py-4 text-xs text-slate-600 sm:px-6 sm:py-5">{entry.unitName || '—'}</td>
                        )}
                        <td className={`px-4 py-4 text-right text-sm font-pmedium sm:px-6 sm:py-5 ${entry.type === 'Income' ? 'text-green-600' : 'text-red-600'}`}>
                          {entry.type === 'Income' ? '+' : '-'}{money(entry.amount)}
                        </td>
                        <td className="px-4 py-4 text-center sm:px-6 sm:py-5">
                          <button
                            type="button"
                            onClick={() => setViewingLedgerEntry(entry)}
                            className="mx-auto flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 shadow-sm transition-all hover:bg-slate-50 hover:text-slate-900"
                            title="View Entry"
                          >
                            <Eye size={14} />
                          </button>
                        </td>
                      </tr>
                    ))}
                    {filteredLedger.length === 0 && (
                      <tr>
                        <td colSpan={unitScope !== 'current' ? 8 : 7} className="py-16 text-center text-xs font-pmedium text-slate-400">No ledger entries found.</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              )}

              {activeTab === 'departments' && (
                <table className="w-full min-w-[800px] text-left">
                  <thead className="bg-slate-50/50 text-[10px] font-pmedium text-slate-500 uppercase tracking-widest border-b border-slate-100/60">
                    <tr>
                      <th className="px-4 py-4 sm:px-6 sm:py-5">Department</th>
                      {unitScope !== 'current' && <th className="px-4 py-4 sm:px-6 sm:py-5">Unit</th>}
                      <th className="px-4 py-4 sm:px-6 sm:py-5">Assigned</th>
                      <th className="px-4 py-4 sm:px-6 sm:py-5">Used</th>
                      <th className="px-4 py-4 sm:px-6 sm:py-5">Extra</th>
                      <th className="px-4 py-4 sm:px-6 sm:py-5 text-center">Usage</th>
                      <th className="px-4 py-4 sm:px-6 sm:py-5 text-right">Remaining</th>
                      <th className="px-4 py-4 sm:px-6 sm:py-5 text-center">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100/60">
                    {filteredDepartmentRows.map((dept) => {
                      const danger = dept.usage >= 90 || dept.remaining < 0;
                      return (
                        <tr key={dept.id} className="transition-colors hover:bg-slate-50/50 group">
                          <td className="px-4 py-4 sm:px-6 sm:py-5">
                            <p className="flex items-center gap-2 text-xs font-pmedium text-slate-900 sm:text-sm">
                              <Building2 size={14} className="text-blue-600" />
                              {dept.name}
                            </p>
                            <p className="mt-0.5 text-[9px] font-pmedium uppercase tracking-wider text-slate-400">{dept.id}</p>
                          </td>
                          {unitScope !== 'current' && (
                            <td className="px-4 py-4 text-xs text-slate-600 sm:px-6 sm:py-5">{dept.unitName || '—'}</td>
                          )}
                          <td className="px-4 py-4 sm:px-6 sm:py-5 text-xs font-pmedium text-slate-900 sm:text-sm">{money(dept.assigned)}</td>
                          <td className="px-4 py-4 sm:px-6 sm:py-5 text-xs font-pmedium text-slate-900 sm:text-sm">{money(dept.used)}</td>
                          <td className="px-4 py-4 sm:px-6 sm:py-5 text-center">
                            {dept.extra > 0
                              ? <span className="rounded-lg border border-amber-200 bg-amber-50 px-2 py-1 text-[10px] font-pmedium text-amber-700">{money(dept.extra)}</span>
                              : <span className="text-xs font-pmedium text-slate-400">--</span>}
                          </td>
                          <td className="px-4 py-4 sm:px-6 sm:py-5">
                            <div className="mb-1.5 flex justify-between text-[9px] font-pmedium uppercase tracking-widest">
                              <span className="text-gray-500">Used</span>
                              <span className={danger ? 'text-red-600' : 'text-green-600'}>{Math.round(dept.usage)}%</span>
                            </div>
                            <div className="h-2 w-full overflow-hidden rounded-full bg-gray-100">
                              <div className={`h-full rounded-full ${danger ? 'bg-red-500' : 'bg-blue-500'}`} style={{ width: `${dept.usage}%` }} />
                            </div>
                          </td>
                          <td className="px-4 py-4 text-right text-xs font-pmedium sm:px-6 sm:py-5 sm:text-sm">
                            <span className={dept.remaining < 0 ? 'text-red-600' : 'text-slate-900'}>{money(dept.remaining)}</span>
                          </td>
                          <td className="px-4 py-4 text-center sm:px-6 sm:py-5">
                            <button
                              type="button"
                              onClick={() => setViewingDepartmentRow(dept)}
                              className="mx-auto flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 shadow-sm transition-all hover:bg-slate-50 hover:text-slate-900"
                              title="View Department"
                            >
                              <Eye size={14} />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                    {filteredDepartmentRows.length === 0 && (
                      <tr>
                        <td colSpan={unitScope !== 'current' ? 8 : 7} className="py-16 text-center text-xs font-pmedium text-slate-400">No departments found.</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              )}



              {activeTab === 'pnl' && (
                <div className="flex justify-center bg-slate-50/50 p-4 sm:p-6 md:p-8">
                  <div className="w-full max-w-4xl overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-sm">
                    <div className="bg-slate-900 p-6 text-center text-white sm:p-8">
                      <h2 className="mb-1 flex items-center justify-center gap-2 text-lg font-pmedium uppercase tracking-widest sm:text-2xl">
                        <BarChart3 size={20} /> Profit & Loss
                      </h2>
                      <p className="text-xs font-pmedium text-slate-400 sm:text-sm">{selectedPeriodLabel} Report</p>
                    </div>
                    <div className="flex items-center justify-center gap-2 border-b border-blue-100 bg-blue-50 p-2 text-[10px] font-pmedium text-blue-800 sm:text-xs">
                      <ShieldCheck size={14} className="text-blue-600" />
                      Read only. Auto-compiled from the live ledger for {selectedPeriodLabel}.
                    </div>
                    <div className="space-y-6 p-4 sm:space-y-8 sm:p-6 md:p-8">
                      <PnlSection title="Revenue" tone="green" icon={ArrowUpRight} rows={[['Walk-in / Bookings', pnlData.revenueBookings], ['Tenant Onboarding', pnlData.revenueTenant], ['Workation Revenue', pnlData.revenueWorkation], ['Alternate Revenue', pnlData.revenueAlternate], ['Other Income', pnlData.revenueOther]]} totalLabel="Total Income" totalValue={pnlData.revenueTotal} currency={currency} />
                      <PnlSection title="COGS" tone="orange" icon={Building2} rows={[['Department Costs', pnlData.cogsDepartment], ['Extra Budget Costs', pnlData.cogsExtra], ['Landlord Rent', pnlData.cogsLandlordRent]]} totalLabel="Total COGS" totalValue={pnlData.cogsTotal} currency={currency} />
                      <div className="flex items-center justify-between rounded-xl border border-gray-200 bg-gray-100 p-3 sm:p-4">
                        <span className="text-[10px] font-pmedium uppercase tracking-widest text-gray-600 sm:text-xs">Gross Profit</span>
                        <span className="text-lg font-pmedium text-gray-900 sm:text-xl">{money(pnlData.grossProfit)}</span>
                      </div>
                      <PnlSection title="OPEX" tone="red" icon={ArrowDownRight} rows={[['Payroll', pnlData.payroll], ['Admin / Other', pnlData.admin]]} totalLabel="Total Expenses" totalValue={pnlData.opexTotal} currency={currency} />
                      <div className={`flex flex-col gap-3 rounded-2xl border-2 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-6 ${pnlData.netProfit >= 0 ? 'border-green-200 bg-green-50' : 'border-red-200 bg-red-50'}`}>
                        <div>
                          <span className={`text-xs font-pmedium uppercase tracking-widest sm:text-sm ${pnlData.netProfit >= 0 ? 'text-green-700' : 'text-red-700'}`}>Net Profit</span>
                          <p className={`mt-1 text-[10px] font-pmedium uppercase ${pnlData.netProfit >= 0 ? 'text-green-600' : 'text-red-600'}`}>Margin: {pnlData.margin}%</p>
                        </div>
                        <span className={`text-2xl font-pmedium sm:text-4xl ${pnlData.netProfit >= 0 ? 'text-green-700' : 'text-red-700'}`}>{money(pnlData.netProfit)}</span>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>

        </div>
      </PageFrame>

      {viewingLedgerEntry && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center bg-[#0F172A]/80 p-4 backdrop-blur-md" role="dialog" aria-modal="true">
          <div className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-[1.75rem] bg-white shadow-2xl">
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 bg-slate-50 px-6 py-5">
              <div className="min-w-0">
                <h3 className="flex items-center gap-2 text-lg font-pmedium text-slate-900"><Receipt size={18} className="text-[#2563EB]" /> Ledger Entry</h3>
                <p className="mt-0.5 text-[10px] font-pmedium uppercase tracking-widest text-slate-400">{viewingLedgerEntry.source}</p>
              </div>
              <button type="button" onClick={() => setViewingLedgerEntry(null)} className="shrink-0 rounded-full bg-white p-2 text-slate-500 shadow-sm transition-transform hover:scale-110" aria-label="Close">
                <X size={18} />
              </button>
            </div>
            <div className="grid gap-3 p-6 sm:grid-cols-2">
              {[
                ['Date', viewingLedgerEntry.date],
                ['Type', viewingLedgerEntry.type],
                ['Entity', viewingLedgerEntry.entity],
                ['Department', viewingLedgerEntry.dept],
                ['Reference', viewingLedgerEntry.ref],
                ['Status', viewingLedgerEntry.status || '--'],
              ].map(([label, value]) => (
                <div key={label} className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                  <p className="text-[9px] font-pmedium uppercase tracking-widest text-slate-400">{label}</p>
                  <p className="mt-1 text-sm font-pmedium text-slate-900">{value}</p>
                </div>
              ))}
              <div className="rounded-xl border border-blue-100 bg-blue-50 p-4 sm:col-span-2">
                <p className="text-[9px] font-pmedium uppercase tracking-widest text-blue-500">Amount</p>
                <p className={`mt-1 text-xl font-pmedium ${viewingLedgerEntry.type === 'Income' ? 'text-green-600' : 'text-red-600'}`}>
                  {viewingLedgerEntry.type === 'Income' ? '+' : '-'}{money(viewingLedgerEntry.amount)}
                </p>
              </div>
            </div>
            <div className="flex justify-end border-t border-slate-100 bg-slate-50 px-6 py-4">
              <button type="button" onClick={() => setViewingLedgerEntry(null)} className="rounded-xl bg-slate-100 px-6 py-2.5 text-xs font-pmedium text-slate-700 transition-all hover:bg-slate-200">CLOSE</button>
            </div>
          </div>
        </div>
      )}

      {viewingDepartmentRow && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center bg-[#0F172A]/80 p-4 backdrop-blur-md" role="dialog" aria-modal="true">
          <div className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-[1.75rem] bg-white shadow-2xl">
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 bg-slate-50 px-6 py-5">
              <div className="min-w-0">
                <h3 className="flex items-center gap-2 text-lg font-pmedium text-slate-900"><Building2 size={18} className="text-[#2563EB]" /> {viewingDepartmentRow.name}</h3>
                <p className="mt-0.5 text-[10px] font-pmedium uppercase tracking-widest text-slate-400">Department budget summary</p>
              </div>
              <button type="button" onClick={() => setViewingDepartmentRow(null)} className="shrink-0 rounded-full bg-white p-2 text-slate-500 shadow-sm transition-transform hover:scale-110" aria-label="Close">
                <X size={18} />
              </button>
            </div>
            <div className="space-y-4 p-6">
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {[
                  ['Assigned', money(viewingDepartmentRow.assigned)],
                  ['Used', money(viewingDepartmentRow.used)],
                  ['Extra', money(viewingDepartmentRow.extra)],
                  ['Remaining', money(viewingDepartmentRow.remaining)],
                ].map(([label, value]) => (
                  <div key={label} className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                    <p className="text-[9px] font-pmedium uppercase tracking-widest text-slate-400">{label}</p>
                    <p className="mt-1 text-sm font-pmedium text-slate-900">{value}</p>
                  </div>
                ))}
              </div>
              <div className="rounded-xl border border-slate-200 bg-white p-4">
                <div className="mb-2 flex items-center justify-between text-[10px] font-pmedium uppercase tracking-widest">
                  <span className="text-slate-500">Budget Usage</span>
                  <span className={viewingDepartmentRow.remaining < 0 || viewingDepartmentRow.usage >= 90 ? 'text-red-600' : 'text-green-600'}>{Math.round(viewingDepartmentRow.usage)}%</span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                  <div className={`h-full rounded-full ${viewingDepartmentRow.remaining < 0 || viewingDepartmentRow.usage >= 90 ? 'bg-red-500' : 'bg-blue-500'}`} style={{ width: `${viewingDepartmentRow.usage}%` }} />
                </div>
                <p className="mt-3 text-xs font-pmedium text-slate-500">
                  {viewingDepartmentRow.remaining < 0 ? 'This department has crossed its approved allocation.' : viewingDepartmentRow.usage >= 75 ? 'This department is nearing its approved allocation.' : 'This department is within the approved allocation.'}
                </p>
              </div>
            </div>
            <div className="flex justify-end border-t border-slate-100 bg-slate-50 px-6 py-4">
              <button type="button" onClick={() => setViewingDepartmentRow(null)} className="rounded-xl bg-slate-100 px-6 py-2.5 text-xs font-pmedium text-slate-700 transition-all hover:bg-slate-200">CLOSE</button>
            </div>
          </div>
        </div>
      )}
      <ExportReportModal
        isOpen={showExportModal}
        onClose={() => setShowExportModal(false)}
        title="Export Accounting Report"
        subtitle="Select format and date range to export."
        department="Finance"
        category="Financial"
        sourceRef={activeTab === 'ledger' ? 'accounting-ledger' : activeTab === 'departments' ? 'accounting-departments' : 'accounting-pnl'}
        reportTitle={`Accounting ${activeAccountingReportLabel} - ${selectedFiscalYear || DEFAULT_FISCAL_YEAR}`}
        defaultDataWindow="Annual"
        onExport={handleExportAccountingReport}
      />
    </div>
  );
}
