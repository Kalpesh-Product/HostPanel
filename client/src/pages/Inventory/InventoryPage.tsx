import { useState, useMemo, useEffect, useRef, type ChangeEvent } from 'react';
import * as XLSX from 'xlsx';
import { getStoredUser } from '@/lib/auth-session';
import { createInventory, getInventory, updateInventory, transferInventory } from '@/services/inventory';
import { getOrganizationOverview } from '@/services/organization';
import { getResources } from '@/services/resources';
import { axiosPrivate } from '@/utils/axios';
import { normalizeDepartmentKey } from '@/utils/user-helpers';
import {
  Search, X, Package, ShieldCheck, ChevronDown, History, Eye, ArrowRightLeft, Building2,
  Filter, Plus, ArrowUpDown, ArrowUp, ArrowDown, Pencil, RefreshCw,
  AlertTriangle, TrendingDown, TrendingUp, Wrench, UploadCloud, Warehouse,
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { toast } from 'sonner';
import { createReport } from '@/services/reports';
import { downloadReportFile } from '@/utils/report-download';
import { rowsToReportRows, type ExportColumn } from '@/utils/exportTable';
import ExportReportModal, { type ExportParams } from '@/components/ExportReportModal';
import ReportExportButton from '@/components/ReportExportButton';
import useWorkspacePreferences from '@/hooks/useWorkspacePreferences';
import { formatWorkspaceCurrency } from '@/lib/workspaceLocalization';
import BulkUploadModal from '@/components/BulkUploadModal';
import UnitScopeSelector, { unitScopeQueryParam, useUnitScopeOptions, type UnitScope } from '@/components/UnitScopeSelector';
import PageShell from '@/components/page/PageShell';
import ModuleHeader from '@/components/page/ModuleHeader';
import MetricCardGrid, { type MetricCard } from '@/components/page/MetricCardGrid';
import DataTable, { type DataColumn } from '@/components/page/DataTable';
import { statusPillClass } from '@/lib/status-pill';

interface InventoryItem {
  recordId?: string;
  id?: string;
  inventoryCode?: string;
  workspaceId?: string;
  unitName?: string;
  name: string;
  category?: string;
  trackingType: string;
  status?: string;
  department: string;
  location?: string;
  unit?: string;
  unitPrice?: number;
  totalValue?: number;
  totalQuantity: number;
  availableQuantity: number;
  allocatedQuantity?: number;
  addedByRole?: string;
  addedByUserId?: string;
  lastUpdated?: string;
  createdAt?: string;
  ledger: LedgerEntry[];
}

interface LedgerEntry {
  type?: string;
  date?: string;
  dateLabel?: string;
  target?: string;
  action?: string;
  qty?: number;
  unitPrice?: number;
  source?: string;
  resourceName?: string;
}

interface AddStockData {
  name: string;
  category: string;
  department: string;
  quantity: string;
  unit: string;
  unitPrice: string;
  floor: string;
  wing: string;
  targetUnitId: string;
  resourceId: string;
}

const ADD_NEW_OPTION = '__add_new__';

function getLocationLabel(floor: string, wing: string): string {
  const parts = [floor, wing].filter(Boolean);
  return parts.length > 0 ? parts.join(', ') : '';
}

function getLocationParts(location?: string): { floor: string; wing: string } {
  const parts = String(location || '').split(',').map((part) => part.trim()).filter(Boolean);
  return { floor: parts[0] || '', wing: parts[1] || '' };
}

interface TransferData {
  targetDepartment: string;
  quantity: string;
}

type SortField = 'name' | 'department' | 'availableQuantity' | 'totalQuantity' | 'createdAt';
type SortDir = 'asc' | 'desc';

const LOW_STOCK_THRESHOLD = 10;

const selectClass =
  "h-10 cursor-pointer rounded-xl border border-slate-200 bg-white px-3 text-[11px] font-pmedium text-slate-600 outline-none transition focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/20";
const shareOf = (value: number, total: number) => (total ? Math.round((value / total) * 100) : 0);

function getStockStatusKey(item: InventoryItem): 'out' | 'low' | 'ok' | 'other' {
  if (item.status === 'maintenance' || item.status === 'retired') return 'other';
  if ((item.availableQuantity || 0) === 0) return 'out';
  if ((item.availableQuantity || 0) <= LOW_STOCK_THRESHOLD) return 'low';
  return 'ok';
}

interface MonthlyBalanceRow {
  monthKey: string;
  monthLabel: string;
  opening: number;
  added: number;
  consumed: number;
  closing: number;
  netChange: number;
  entryCount: number;
}

function getLedgerEntryDelta(entry: LedgerEntry): number {
  const qty = Math.abs(entry.qty || 0);
  const text = String(entry.type || entry.action || '').toLowerCase();
  if (/initial|purchase|transfer in|return|received/.test(text)) return qty;
  if (/consumption|consumed|allocat|transfer out|utilized|issued/.test(text)) return -qty;
  return 0;
}

function getLedgerEntryDate(entry: LedgerEntry, fallback?: string): Date {
  const raw = entry.date || entry.dateLabel || fallback;
  const parsed = raw ? new Date(raw) : null;
  if (parsed && !Number.isNaN(parsed.getTime())) return parsed;
  return fallback ? new Date(fallback) : new Date();
}

function computeMonthlyBalances(item: InventoryItem): MonthlyBalanceRow[] {
  const entries = [...(item.ledger || [])]
    .map((entry) => ({ entry, when: getLedgerEntryDate(entry, item.createdAt) }))
    .sort((a, b) => a.when.getTime() - b.when.getTime());

  const rows: MonthlyBalanceRow[] = [];
  let runningBalance = 0;
  let currentRow: MonthlyBalanceRow | null = null;

  entries.forEach(({ entry, when }) => {
    const monthKey = `${when.getFullYear()}-${String(when.getMonth() + 1).padStart(2, '0')}`;
    if (!currentRow || currentRow.monthKey !== monthKey) {
      currentRow = {
        monthKey,
        monthLabel: when.toLocaleDateString('en-IN', { month: 'short', year: 'numeric' }),
        opening: runningBalance,
        added: 0,
        consumed: 0,
        closing: runningBalance,
        netChange: 0,
        entryCount: 0,
      };
      rows.push(currentRow);
    }
    const delta = getLedgerEntryDelta(entry);
    runningBalance += delta;
    currentRow.closing = runningBalance;
    currentRow.netChange += delta;
    if (delta > 0) currentRow.added += delta;
    if (delta < 0) currentRow.consumed += Math.abs(delta);
    currentRow.entryCount += 1;
  });

  return rows.reverse();
}

// ---------------------------------------------------------------------------
// Bulk Upload – template & row helpers
// ---------------------------------------------------------------------------
const INVENTORY_CATEGORY_OPTIONS = [
  'Physical', 'Digital', 'Other', 'Office Supplies', 'Pantry', 'Facilities', 'Branding', 'Hardware', 'Safety Equipment',
];
const INVENTORY_BULK_SHEET_NAME = 'Inventory';
const INVENTORY_BULK_HEADERS = [
  'Item Name', 'Department', 'Category', 'Quantity', 'Available Quantity', 'Unit', 'Price per Unit', 'Floor', 'Wing',
];

function buildInventoryBulkTemplateWorkbook() {
  const workbook = XLSX.utils.book_new();
  const uploadSheet = XLSX.utils.aoa_to_sheet([
    INVENTORY_BULK_HEADERS,
    ['Printer Paper A4', 'Administration', 'Office Supplies', 500, 500, 'ream', 35, 'Floor 3', 'A'],
  ]);
  XLSX.utils.book_append_sheet(workbook, uploadSheet, INVENTORY_BULK_SHEET_NAME);

  const instructionsSheet = XLSX.utils.aoa_to_sheet([
    ['Field', 'Notes'],
    ['Item Name', 'Required.'],
    ['Department', 'Must match an existing department you have access to. Required.'],
    ['Category', `One of: ${INVENTORY_CATEGORY_OPTIONS.join(', ')}. Defaults to "Other" if left blank or unrecognized.`],
    ['Quantity', 'Total units ever purchased/acquired for this item. Required, must be >= 0.'],
    ['Available Quantity', 'How many units are currently on hand and not yet used up. Defaults to Quantity if left blank.'],
    ['Unit', 'Optional unit of measurement, e.g. "pcs", "box", "kg", "ream".'],
    ['Price per Unit', 'Optional numeric price for a single unit. Total Value is calculated automatically as Price per Unit x Quantity.'],
    ['Floor', 'Optional physical location.'],
    ['Wing', 'Optional physical location.'],
  ]);
  XLSX.utils.book_append_sheet(workbook, instructionsSheet, 'Instructions');

  return workbook;
}

function readBulkInventoryCell(row: Record<string, any>, ...keys: string[]): string {
  for (const key of keys) {
    if (row[key] !== undefined && row[key] !== null && String(row[key]).trim() !== '') {
      return String(row[key]).trim();
    }
  }
  return '';
}

function getRoleBand(role: string): string {
  const r = String(role || '').trim().toLowerCase().replace(/[\s-]+/g, '_');
  if (r === 'founder' || r === 'owner') return 'owner';
  if (r === 'super_admin' || r === 'superadmin') return 'super_admin';
  if (r === 'admin' || r === 'admin_manager') return 'admin';
  if (r === 'manager') return 'manager';
  return 'employee';
}

function getAssignedDepartments(user: any): string[] {
  const deptField = user?.workspaceMembership?.departments;
  const sources = Array.isArray(deptField)
    ? deptField.map((d: any) => (typeof d === 'string' ? d : d?.name)).filter(Boolean)
    : [];
  const fallback = [
    user?.workspaceMembership?.department,
    user?.department,
  ];
  const all = [...sources, ...fallback];
  const seen = new Set<string>();
  return all
    .map((d) => String(d || '').trim())
    .filter(Boolean)
    .filter((d) => {
      const key = normalizeDepartmentKey(d);
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
}

function getDepartmentOptions(user: any, inventory: InventoryItem[] = []): string[] {
  const orgDepts = Array.isArray(user?.workspace?.organizationDepartments)
    ? user.workspace.organizationDepartments.map((d: any) => d?.name).filter(Boolean)
    : [];
  const wsDepts = Array.isArray(user?.workspace?.departments) ? user.workspace.departments : [];
  const sources = [
    ...orgDepts,
    ...wsDepts,
    ...inventory.map((item) => item?.department).filter(Boolean),
  ];
  const seen = new Set<string>();
  return sources
    .map((d) => String(d || '').trim())
    .filter(Boolean)
    .filter((d) => {
      const key = normalizeDepartmentKey(d);
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
}

function normalizeInventoryItem(item: any): InventoryItem {
  return {
    ...item,
    recordId: item.recordId || item._id || item.id,
    id: item.id || item._id || item.inventoryCode,
    ledger: Array.isArray(item.ledger) ? item.ledger : [],
    trackingType: item.trackingType || 'Consumable',
    status: item.status || 'active',
    location: item.location || '',
    addedByRole: item.addedByRole || '',
    addedByUserId: item.addedByUserId || '',
    lastUpdated: item.updatedAt || item.createdAt || 'Just now',
  };
}

function StockStatusBadge({ status, availableQuantity }: { status?: string; availableQuantity: number }) {
  if (status === 'maintenance') {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[10px] font-pmedium bg-orange-100 text-orange-700">
        <Wrench size={11} /> Maintenance
      </span>
    );
  }
  if (status === 'retired') {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[10px] font-pmedium bg-slate-200 text-slate-600">
        <AlertTriangle size={11} /> Retired
      </span>
    );
  }
  if ((availableQuantity || 0) === 0) {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[10px] font-pmedium bg-red-100 text-red-600">
        <AlertTriangle size={11} /> Out of Stock
      </span>
    );
  }
  if ((availableQuantity || 0) <= LOW_STOCK_THRESHOLD) {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[10px] font-pmedium bg-amber-100 text-amber-700">
        <TrendingDown size={11} /> Low Stock
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[10px] font-pmedium bg-emerald-50 text-emerald-600 border border-emerald-100">
      <ShieldCheck size={11} /> In Stock
    </span>
  );
}

function formatDate(dateStr?: string): string {
  if (!dateStr) return '-';
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return dateStr;
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  } catch {
    return dateStr;
  }
}

function TablePageSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <div className="p-2 lg:p-2.5 animate-pulse">
      <div className="h-6 w-48 bg-slate-100 rounded-xl mb-4" />
      <div className="h-4 w-72 bg-slate-100 rounded-xl mb-6" />
      <div className="grid grid-cols-4 gap-3 mb-6">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="h-24 bg-white rounded-3xl border border-slate-100" />
        ))}
      </div>
      <div className="rounded-2xl border border-slate-100 bg-white overflow-hidden">
        {Array.from({ length: rows }).map((_, i) => (
          <div key={i} className="flex gap-4 px-5 py-4 border-b border-slate-50">
            {Array.from({ length: 5 }).map((_, j) => (
              <div key={j} className="h-3 flex-1 bg-slate-100 rounded-lg" />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

export function InventoryPage() {
  const [isInitialLoading, setIsInitialLoading] = useState(true);
  const [showExportModal, setShowExportModal] = useState(false);
  const storedUser = getStoredUser();
  const normalizedRole = String(storedUser?.workspaceMembership?.role || storedUser?.role || '').trim().toLowerCase();
  const roleBand = getRoleBand(normalizedRole);
  const isFounder = roleBand === 'owner' || roleBand === 'super_admin';
  const canManageInventory = roleBand !== 'employee';
  const workspacePreferences = useWorkspacePreferences();
  const formatCurrency = (val: any) => formatWorkspaceCurrency(val, workspacePreferences.currency, { maximumFractionDigits: 2 });
  const [resolvedAssignedDepartments, setResolvedAssignedDepartments] = useState<string[]>([]);
  const assignedDepartments = useMemo(() => {
    if (resolvedAssignedDepartments.length > 0) return resolvedAssignedDepartments;
    return getAssignedDepartments(storedUser);
  }, [resolvedAssignedDepartments, storedUser]);

  const [isLoadingInventory, setIsLoadingInventory] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [inventory, setInventory] = useState<InventoryItem[]>([]);
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [unitScope, setUnitScope] = useState<UnitScope>('current');
  const { units: accessibleUnits } = useUnitScopeOptions();
  const isAllUnitsView = isFounder && unitScope === 'all';

  const [searchQuery, setSearchQuery] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState('All');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [stockStatusFilter, setStockStatusFilter] = useState<'All' | 'ok' | 'low' | 'out'>('All');
  const [sortField, setSortField] = useState<SortField>('createdAt');
  const [sortDir, setSortDir] = useState<SortDir>('desc');

  const [isAddStockOpen, setIsAddStockOpen] = useState(false);
  const [isTransferStockOpen, setIsTransferStockOpen] = useState(false);
  const [viewingItem, setViewingItem] = useState<InventoryItem | null>(null);
  const [activeInventoryItem, setActiveInventoryItem] = useState<InventoryItem | null>(null);
  const [transferData, setTransferData] = useState<TransferData>({ targetDepartment: '', quantity: '' });
  const [isUpdateStockModalOpen, setIsUpdateStockModalOpen] = useState(false);
  const [updateStockData, setUpdateStockData] = useState<{ actionType: string; quantity: string; reason: string; resourceId: string }>({ actionType: 'increase', quantity: '', reason: '', resourceId: '' });
  const [editingItem, setEditingItem] = useState<InventoryItem | null>(null);
  const [fetchedDepartments, setFetchedDepartments] = useState<string[]>([]);

  const [bulkInventoryModal, setBulkInventoryModal] = useState(false);
  const [bulkInventoryFileName, setBulkInventoryFileName] = useState('');
  const [bulkInventoryRows, setBulkInventoryRows] = useState<Record<string, any>[]>([]);
  const [bulkInventoryImporting, setBulkInventoryImporting] = useState(false);
  const [bulkInventorySummary, setBulkInventorySummary] = useState<{ created: number; skipped: number; issues: string[] } | null>(null);
  const [bulkInventoryError, setBulkInventoryError] = useState('');
  const bulkInventoryFileInputRef = useRef<HTMLInputElement>(null);

  const availableDepartments = useMemo(() => {
    const opts = fetchedDepartments.length > 0 ? fetchedDepartments : getDepartmentOptions(storedUser, inventory);
    if (!isFounder) {
      return opts.filter((d) =>
        assignedDepartments.some((ad) => normalizeDepartmentKey(ad) === normalizeDepartmentKey(d))
      );
    }
    return opts;
  }, [storedUser, inventory, isFounder, assignedDepartments, fetchedDepartments]);

  const allDepartmentOptions = useMemo(() => {
    if (fetchedDepartments.length > 0) return fetchedDepartments;
    return getDepartmentOptions(storedUser, inventory);
  }, [storedUser, inventory, fetchedDepartments]);

  const defaultDepartment = useMemo(() => {
    if (assignedDepartments.length > 0) return assignedDepartments[0];
    return availableDepartments[0] || '';
  }, [assignedDepartments, availableDepartments]);

  const [addStockData, setAddStockData] = useState<AddStockData>({
    name: '',
    category: 'Physical',
    department: defaultDepartment,
    quantity: '',
    unit: '',
    unitPrice: '',
    floor: '',
    wing: '',
    targetUnitId: '',
    resourceId: '',
  });
  const [resourceFloors, setResourceFloors] = useState<string[]>([]);
  const [resourceWings, setResourceWings] = useState<string[]>([]);
  const [resourceOptions, setResourceOptions] = useState<Array<{ id: string; name: string; floor: string; wing: string }>>([]);
  const [floorMode, setFloorMode] = useState<'select' | 'custom'>('select');
  const [wingMode, setWingMode] = useState<'select' | 'custom'>('select');

  const totalValuePreview = useMemo(() => {
    const unitPriceNum = Number(String(addStockData.unitPrice || '').replace(/[^0-9.-]/g, '')) || 0;
    const qty = Math.max(0, parseInt(String(addStockData.quantity || '').trim(), 10) || 0);
    return unitPriceNum * qty;
  }, [addStockData.unitPrice, addStockData.quantity]);

  useEffect(() => {
    let isMounted = true;
    async function loadFloorsAndWings() {
      try {
        const response = await getResources();
        const resources = response?.data?.data?.resources || response?.data?.resources || [];
        if (!isMounted) return;
        const floors = Array.from(new Set(resources.map((r: any) => String(r.floor || '').trim()).filter(Boolean))) as string[];
        const wings = Array.from(new Set(resources.map((r: any) => String(r.wing || '').trim().toUpperCase()).filter(Boolean))) as string[];
        setResourceFloors(floors);
        setResourceWings(wings.sort());
        setResourceOptions(
          resources
            .filter((r: any) => r?._id && r?.name)
            .map((r: any) => ({ id: String(r._id), name: String(r.name), floor: String(r.floor || ''), wing: String(r.wing || '') })),
        );
      } catch {
        // non-critical: floor/wing become free-text if resources can't be loaded
      }
    }
    loadFloorsAndWings();
    return () => { isMounted = false; };
  }, []);

  useEffect(() => {
    let isMounted = true;
    async function loadInventory() {
      try {
        const response = await getInventory(isFounder ? unitScopeQueryParam(unitScope) : undefined);
        if (!isMounted) return;
        const raw = response?.data?.inventory || response?.inventory || [];
        setInventory(raw.map(normalizeInventoryItem));
        setErrorMessage('');
      } catch (error: any) {
        if (isMounted) setErrorMessage(error.message || 'Unable to load inventory right now.');
      } finally {
        if (isMounted) {
          setIsLoadingInventory(false);
          setIsInitialLoading(false);
        }
      }
    }
    loadInventory();
    return () => { isMounted = false; };
  }, [isFounder, unitScope]);

  useEffect(() => {
    let isMounted = true;
    async function loadDepartments() {
      try {
        const response = await getOrganizationOverview(axiosPrivate);
        const data = response?.data?.data || response?.data || response;
        const departments = Array.isArray(data?.departments) ? data.departments : [];
        const names = departments
          .filter((d: any) => d.isActive !== false)
          .map((d: any) => d.name)
          .filter((n: string) => n && n !== 'Sales & CRM');
        if (isMounted && names.length > 0) {
          setFetchedDepartments(names);
        }

        // The stored user object never carries workspaceMembership.departments,
        // so derive "my" real assigned departments from the org overview's
        // team member list instead (same pattern Sidebar.tsx uses).
        const teamMembers = Array.isArray(data?.teamMembers) ? data.teamMembers : [];
        const currentUserId = String(storedUser?.id || storedUser?._id || '').trim();
        const currentUserEmail = String(storedUser?.email || '').trim().toLowerCase();
        const me = teamMembers.find((member: any) => {
          const memberUserId = String(member?.userId || member?.id || '').trim();
          const memberEmail = String(member?.email || '').trim().toLowerCase();
          return (memberUserId && memberUserId === currentUserId) || (currentUserEmail && memberEmail === currentUserEmail);
        });
        if (isMounted && me && Array.isArray(me.departmentNames)) {
          setResolvedAssignedDepartments(me.departmentNames.filter(Boolean));
        }
      } catch {
        // silently fall back to user-derived departments
      }
    }
    loadDepartments();
    return () => { isMounted = false; };
  }, []);

  const scopedInventory = useMemo(() => {
    if (isFounder) return inventory;
    if (assignedDepartments.length === 0) return inventory;
    return inventory.filter((item) =>
      assignedDepartments.some((d) => normalizeDepartmentKey(d) === normalizeDepartmentKey(item.department))
    );
  }, [inventory, isFounder, assignedDepartments]);

  const categories = useMemo(() => {
    const set = new Set(scopedInventory.map((i) => i.category).filter(Boolean));
    return Array.from(set);
  }, [scopedInventory]);

  const processedInventory = useMemo(() => {
    let items = [...scopedInventory];
    if (departmentFilter !== 'All') {
      const dk = normalizeDepartmentKey(departmentFilter);
      items = items.filter((i) => normalizeDepartmentKey(i.department) === dk);
    }
    if (categoryFilter !== 'All') {
      items = items.filter((i) => i.category === categoryFilter);
    }
    if (stockStatusFilter !== 'All') {
      items = items.filter((i) => getStockStatusKey(i) === stockStatusFilter);
    }
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      items = items.filter((i) =>
        i.name.toLowerCase().includes(q) ||
        (i.inventoryCode || '').toLowerCase().includes(q) ||
        i.department.toLowerCase().includes(q)
      );
    }
    items.sort((a, b) => {
      let cmp = 0;
      switch (sortField) {
        case 'name': cmp = a.name.localeCompare(b.name); break;
        case 'department': cmp = a.department.localeCompare(b.department); break;
        case 'availableQuantity': cmp = (a.availableQuantity || 0) - (b.availableQuantity || 0); break;
        case 'totalQuantity': cmp = (a.totalQuantity || 0) - (b.totalQuantity || 0); break;
        case 'createdAt': cmp = new Date(a.createdAt || 0).getTime() - new Date(b.createdAt || 0).getTime(); break;
      }
      return sortDir === 'asc' ? cmp : -cmp;
    });
    return items;
  }, [scopedInventory, departmentFilter, categoryFilter, stockStatusFilter, searchQuery, sortField, sortDir]);

  const stats = useMemo(() => {
    const base = processedInventory;
    return {
      totalSku: base.length,
      availableUnits: base.reduce((acc, i) => acc + (i.availableQuantity || 0), 0),
      totalStock: base.reduce((acc, i) => acc + (i.totalQuantity || 0), 0),
      departments: new Set(base.map((i) => i.department).filter(Boolean)).size,
      lowStock: base.filter((i) => (i.availableQuantity || 0) <= LOW_STOCK_THRESHOLD && (i.availableQuantity || 0) > 0).length,
    };
  }, [processedInventory]);

  function handleSort(field: SortField) {
    if (sortField === field) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDir('asc');
    }
  }

  function SortIcon({ field }: { field: SortField }) {
    if (sortField !== field) return <ArrowUpDown size={12} className="text-slate-300" />;
    return sortDir === 'asc'
      ? <ArrowUp size={12} className="text-[#2563EB]" />
      : <ArrowDown size={12} className="text-[#2563EB]" />;
  }

  const handleCreateStock = async () => {
    if (!addStockData.name || !addStockData.quantity || !addStockData.department) return;
    if (!editingItem && isAllUnitsView && !addStockData.targetUnitId) {
      setErrorMessage('Pick which unit this stock belongs to.');
      return;
    }
    setErrorMessage('');
    setSuccessMessage('');
    setIsSaving(true);
    try {
      const targetWorkspaceId = editingItem
        ? undefined
        : isAllUnitsView
          ? addStockData.targetUnitId
          : unitScope !== 'current'
            ? unitScope
            : undefined;
      const payload = {
        name: addStockData.name,
        category: addStockData.category,
        trackingType: 'Consumable',
        department: addStockData.department,
        location: getLocationLabel(addStockData.floor, addStockData.wing),
        unit: addStockData.unit,
        unitPrice: addStockData.unitPrice ? Number(String(addStockData.unitPrice).replace(/[^0-9.-]/g, '')) : 0,
        totalQuantity: parseInt(addStockData.quantity, 10),
        resourceId: addStockData.resourceId || null,
        resourceName: resourceOptions.find((r) => r.id === addStockData.resourceId)?.name || '',
        ...(targetWorkspaceId ? { workspaceId: targetWorkspaceId } : {}),
      };
      const response = editingItem?.recordId
        ? await updateInventory(editingItem.recordId, payload)
        : await createInventory(payload);
      const savedItem = response?.data?.inventoryItem || response?.inventoryItem;
      if (savedItem) {
        const normalized = normalizeInventoryItem(savedItem);
        setInventory((current) => editingItem
          ? current.map((item) => (item.recordId === editingItem.recordId ? normalized : item))
          : [normalized, ...current]);
        setSuccessMessage(editingItem
          ? `"${addStockData.name}" updated successfully.`
          : `"${addStockData.name}" added to ${addStockData.department} successfully.`);
        setTimeout(() => setSuccessMessage(''), 3000);
      }
      setIsAddStockOpen(false);
      setEditingItem(null);
      setAddStockData({ name: '', category: 'Physical', department: defaultDepartment, quantity: '', unit: '', unitPrice: '', floor: '', wing: '', targetUnitId: '', resourceId: '' });
      setFloorMode('select');
      setWingMode('select');
    } catch (error: any) {
      setErrorMessage(error.message || `Unable to ${editingItem ? 'update' : 'create'} inventory item right now.`);
    } finally {
      setIsSaving(false);
    }
  };

  function openEditItem(item: InventoryItem) {
    const { floor, wing } = getLocationParts(item.location);
    setEditingItem(item);
    setAddStockData({
      name: item.name || '',
      category: item.category || 'Physical',
      department: item.department || defaultDepartment,
      quantity: String(item.totalQuantity ?? ''),
      unit: item.unit || '',
      unitPrice: item.unitPrice ? String(item.unitPrice) : '',
      floor,
      wing,
      targetUnitId: '',
      resourceId: '',
    });
    setFloorMode(floor && !resourceFloors.includes(floor) ? 'custom' : 'select');
    setWingMode(wing && !resourceWings.includes(wing) ? 'custom' : 'select');
    setIsAddStockOpen(true);
  }

  function openBulkInventoryModal() {
    setBulkInventoryModal(true);
    setBulkInventoryFileName('');
    setBulkInventoryRows([]);
    setBulkInventorySummary(null);
    setBulkInventoryError('');
  }

  function closeBulkInventoryModal() {
    if (bulkInventoryImporting) return;
    setBulkInventoryModal(false);
    setBulkInventoryFileName('');
    setBulkInventoryRows([]);
    setBulkInventorySummary(null);
    setBulkInventoryError('');
  }

  function handleBulkInventoryDownloadTemplate() {
    const workbook = buildInventoryBulkTemplateWorkbook();
    XLSX.writeFile(workbook, 'inventory-bulk-upload-template.xlsx');
  }

  function handleBulkInventoryFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    setBulkInventoryFileName(file.name);
    setBulkInventorySummary(null);
    setBulkInventoryError('');
    const reader = new FileReader();
    reader.onload = (evt) => {
      try {
        const data = new Uint8Array(evt.target?.result as ArrayBuffer);
        const workbook = XLSX.read(data, { type: 'array', cellDates: true });
        const sheetName = workbook.SheetNames.includes(INVENTORY_BULK_SHEET_NAME) ? INVENTORY_BULK_SHEET_NAME : workbook.SheetNames[0];
        const sheet = workbook.Sheets[sheetName];
        const rows = XLSX.utils.sheet_to_json(sheet, { defval: '' }) as Record<string, any>[];
        setBulkInventoryRows(rows);
        if (rows.length === 0) setBulkInventoryError('No rows found in the spreadsheet.');
      } catch {
        setBulkInventoryError('Failed to parse spreadsheet. Please check the file format.');
      }
    };
    reader.readAsArrayBuffer(file);
  }

  async function handleBulkInventoryImport() {
    if (bulkInventoryRows.length === 0) return;
    setBulkInventoryImporting(true);
    let created = 0;
    let skipped = 0;
    const issues: string[] = [];

    for (let i = 0; i < bulkInventoryRows.length; i++) {
      const row = bulkInventoryRows[i];
      const rowNum = i + 2;
      try {
        const name = readBulkInventoryCell(row, 'Item Name', 'name', 'itemName');
        if (!name) { skipped++; issues.push(`Row ${rowNum}: Item Name is required.`); continue; }

        const departmentName = readBulkInventoryCell(row, 'Department', 'department');
        const matchedDept = availableDepartments.find((d) => normalizeDepartmentKey(d) === normalizeDepartmentKey(departmentName));
        if (!matchedDept) { skipped++; issues.push(`Row ${rowNum}: Department "${departmentName || '—'}" was not found, or you don't have access to it.`); continue; }

        const categoryRaw = readBulkInventoryCell(row, 'Category', 'category');
        const category = INVENTORY_CATEGORY_OPTIONS.includes(categoryRaw) ? categoryRaw : 'Other';

        const quantity = Math.max(0, parseInt(readBulkInventoryCell(row, 'Quantity', 'quantity') || '0', 10) || 0);
        const availableQuantityRaw = readBulkInventoryCell(row, 'Available Quantity', 'availableQuantity');
        const availableQuantity = availableQuantityRaw ? Math.max(0, parseInt(availableQuantityRaw, 10) || 0) : quantity;
        const unit = readBulkInventoryCell(row, 'Unit', 'unit');
        const unitPriceNum = Number(readBulkInventoryCell(row, 'Price per Unit', 'unitPrice', 'Price').replace(/[^0-9.-]/g, '')) || 0;
        const floor = readBulkInventoryCell(row, 'Floor', 'floor');
        const wing = readBulkInventoryCell(row, 'Wing', 'wing');

        await createInventory({
          name,
          category,
          trackingType: 'Consumable',
          department: matchedDept,
          location: getLocationLabel(floor, wing),
          unit,
          unitPrice: unitPriceNum,
          totalQuantity: quantity,
          availableQuantity: Math.min(availableQuantity, quantity),
        });
        created++;
      } catch (err: any) {
        skipped++;
        issues.push(`Row ${rowNum}: ${err?.response?.data?.message || err?.message || 'Failed to create inventory item.'}`);
      }
    }

    if (created > 0) {
      try {
        const response = await getInventory(isFounder ? unitScopeQueryParam(unitScope) : undefined);
        const raw = response?.data?.inventory || response?.inventory || [];
        setInventory(raw.map(normalizeInventoryItem));
      } catch {
        // non-critical: newly created items just won't appear until next manual refresh
      }
    }

    setBulkInventoryImporting(false);
    setBulkInventorySummary({ created, skipped, issues });
  }

  const handleTransferStock = async () => {
    if (!transferData.targetDepartment || !transferData.quantity || !activeInventoryItem?.recordId) return;
    setErrorMessage('');
    setSuccessMessage('');
    setIsSaving(true);
    try {
      const response = await transferInventory(activeInventoryItem.recordId, {
        targetDepartment: transferData.targetDepartment,
        quantity: transferData.quantity,
      });
      const sourceItem = response?.data?.sourceItem || response?.sourceItem;
      const targetItem = response?.data?.targetItem || response?.targetItem;
      if (sourceItem) {
        setInventory((current) => {
          let next = current.map((item) =>
            item.recordId === (sourceItem.recordId || sourceItem._id) ? normalizeInventoryItem(sourceItem) : item
          );
          if (targetItem) {
            const tid = targetItem.recordId || targetItem._id;
            const exists = next.some((item) => item.recordId === tid);
            if (exists) {
              next = next.map((item) => item.recordId === tid ? normalizeInventoryItem(targetItem) : item);
            } else {
              next = [normalizeInventoryItem(targetItem), ...next];
            }
          }
          return next;
        });
        setSuccessMessage(`Transferred ${transferData.quantity} units to ${transferData.targetDepartment}.`);
        setTimeout(() => setSuccessMessage(''), 3000);
      }
      setIsTransferStockOpen(false);
      setTransferData({ targetDepartment: '', quantity: '' });
      setActiveInventoryItem(null);
    } catch (error: any) {
      setErrorMessage(error.message || 'Unable to transfer stock right now.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleUpdateStock = async () => {
    if (!updateStockData.quantity || !activeInventoryItem?.recordId) return;
    setErrorMessage('');
    setSuccessMessage('');
    setIsSaving(true);
    try {
      const response = await updateInventory(activeInventoryItem.recordId, {
        actionType: updateStockData.actionType,
        quantity: parseInt(updateStockData.quantity, 10),
        reason: updateStockData.reason,
        resourceId: updateStockData.resourceId || null,
        resourceName: resourceOptions.find((r) => r.id === updateStockData.resourceId)?.name || '',
      });
      const updatedItem = response?.data?.inventoryItem || response?.inventoryItem;
      if (updatedItem) {
        const normalized = normalizeInventoryItem(updatedItem);
        setInventory((current) => current.map((item) => (item.recordId === normalized.recordId ? normalized : item)));
        setSuccessMessage(`Stock ${updateStockData.actionType === 'increase' ? 'increased' : 'reduced'} successfully.`);
        setTimeout(() => setSuccessMessage(''), 3000);
      }
      setIsUpdateStockModalOpen(false);
      setUpdateStockData({ actionType: 'increase', quantity: '', reason: '', resourceId: '' });
      setActiveInventoryItem(null);
    } catch (error: any) {
      setErrorMessage(error.message || 'Unable to update stock right now.');
    } finally {
      setIsSaving(false);
    }
  };

  if (isInitialLoading) return <TablePageSkeleton rows={5} />;

  const INVENTORY_EXPORT_COLUMNS: ExportColumn[] = [
    { header: 'Item', key: 'name', width: 2 },
    { header: 'Code', key: 'inventoryCode' },
    { header: 'Category', key: 'category' },
    { header: 'Status', key: 'status' },
    { header: 'Department', key: 'department' },
    { header: 'Location', key: 'location' },
    { header: 'Total Qty', key: 'totalQuantity' },
    { header: 'Available', key: 'availableQuantity' },
    { header: 'Allocated', key: 'allocatedQuantity' },
    { header: 'Unit Price', key: 'unitPrice' },
    { header: 'Total Value', key: 'totalValue' },
  ];

  const handleExportInventory = async ({ format, dataWindow, period, reportMonth }: ExportParams) => {
    if (inventory.length === 0) {
      toast.error('No inventory items to export.');
      return;
    }
    try {
      const response = await createReport({
        title: 'Inventory Report',
        department: 'General',
        category: 'Other',
        dataWindow,
        reportMonth,
        period: period || new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }),
        description: `Inventory stock export (${inventory.length} items).`,
        format,
        sourceType: 'inventory',
        sourceRef: 'inventory-page',
        reportRows: rowsToReportRows(
          INVENTORY_EXPORT_COLUMNS,
          inventory.map((item) => ({ ...item, location: item.location || '' }))
        ),
      });
      const downloadUrl = response?.data?.download?.url;
      if (!downloadUrl) throw new Error('Download URL missing.');
      await downloadReportFile(downloadUrl, { openInNewTab: false });
      toast.success('Inventory report exported and saved to Reports.');
    } catch (error: any) {
      toast.error(error?.message || 'Failed to export inventory report.');
    }
  };

  const metricCards: MetricCard[] = [
    { label: "Total SKU types", value: stats.totalSku, note: "Inventory records in the current view", badge: "All", progress: 100, icon: Package, tone: "blue" },
    { label: "Available units", value: stats.availableUnits, note: "Units currently ready for use", badge: stats.availableUnits ? "Ready" : "None", progress: shareOf(stats.availableUnits, stats.totalStock), icon: ShieldCheck, tone: "emerald" },
    { label: "Departments", value: stats.departments, note: "Departments represented in this view", badge: "Scope", progress: 100, icon: Building2, tone: "amber" },
    { label: "Total stock", value: stats.totalStock, note: "Total recorded units across inventory", badge: `${stats.totalStock} units`, progress: 100, icon: History, tone: "violet" },
  ];

  const inventoryColumns: DataColumn<InventoryItem>[] = [
    {
      key: "code",
      header: "Item ID",
      render: (item) => (
        <span className="text-[11px] font-pmedium text-[#2563EB]">{item.inventoryCode || "—"}</span>
      ),
    },
    {
      key: "name",
      header: "Item name",
      render: (item) => (
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-200/60 bg-slate-100">
            <Package className="text-slate-500" size={16} />
          </div>
          <div className="min-w-0">
            <p className="truncate text-[12px] font-pmedium text-[#0F172A]">{item.name}</p>
            {item.unit ? <p className="mt-0.5 text-[10px] text-slate-400">{item.unit}</p> : null}
          </div>
        </div>
      ),
    },
    {
      key: "category",
      header: "Category",
      render: (item) =>
        item.category ? (
          <span className="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-1 text-[10px] font-pmedium uppercase tracking-wider text-slate-600">
            {item.category}
          </span>
        ) : (
          <span className="text-slate-300">—</span>
        ),
    },
    {
      key: "department",
      header: "Owning dept",
      render: (item) => (
        <span className="inline-flex items-center gap-1.5 text-[11px] font-pmedium text-slate-700">
          <Building2 size={12} className="text-slate-400" />
          {item.department || "—"}
        </span>
      ),
    },
    ...(unitScope !== "current"
      ? [{
          key: "unit",
          header: "Unit",
          render: (item: InventoryItem) => <span className="text-[11px] font-pmedium text-slate-600">{item.unitName || "—"}</span>,
        } as DataColumn<InventoryItem>]
      : []),
    {
      key: "available",
      header: "Available / Total",
      render: (item) => {
        const isLow = (item.availableQuantity || 0) <= LOW_STOCK_THRESHOLD && (item.availableQuantity || 0) > 0;
        const isOut = (item.availableQuantity || 0) === 0;
        return (
          <div className="text-[12px] font-pmedium text-[#0F172A]">
            <span className={isOut ? "text-red-600" : isLow ? "text-amber-700" : "text-slate-900"}>
              {item.availableQuantity}
            </span>
            <span className="ml-1 text-[10px] text-slate-400">/ {item.totalQuantity}</span>
          </div>
        );
      },
    },
    {
      key: "value",
      header: "Unit value",
      render: (item) => <span className="text-[11px] font-pmedium text-slate-700">{formatCurrency(Number(item.unitPrice) || 0)}</span>,
    },
    {
      key: "status",
      header: "Status",
      render: (item) => {
        const status = getStockStatusKey(item) === "out" ? "Out of Stock" : getStockStatusKey(item) === "low" ? "Low Stock" : (item.status === "maintenance" ? "Maintenance" : item.status === "retired" ? "Retired" : "In Stock");
        return <span className={statusPillClass(status)}>{status}</span>;
      },
    },
  ];

  return (
    <>
      <PageShell>
        <ModuleHeader
          tourId="inventory-header"
          icon={Warehouse}
          title={isFounder ? "Overall Inventory" : "Assigned Dept Inventory"}
          subtitle={isFounder
            ? "Monitor all inventory, create stock, and execute global reallocations."
            : "Manage and transfer inventory for departments assigned to you."}
          actions={
            <div className="flex flex-wrap items-center gap-2">
              {isFounder && <UnitScopeSelector tourId="inventory-unit-scope" value={unitScope} onChange={setUnitScope} />}
              {canManageInventory && (
                <button
                  type="button"
                  data-tour="inventory-bulk-upload"
                  onClick={openBulkInventoryModal}
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-[11px] font-pmedium text-slate-600 transition hover:bg-slate-50"
                  title="Bulk upload"
                >
                  <UploadCloud size={15} className="text-blue-500" /> Bulk upload
                </button>
              )}
              <ReportExportButton data-tour="inventory-export" onClick={() => setShowExportModal(true)} />
            </div>
          }
        />

        {errorMessage && (
          <div data-tour="inventory-error" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-[12px] font-pmedium text-red-600 flex items-center justify-between">
            <span>{errorMessage}</span>
            <button onClick={() => setErrorMessage('')} className="text-red-400 hover:text-red-600"><X size={14} /></button>
          </div>
        )}

        {successMessage && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-[12px] font-pmedium text-emerald-700 flex items-center justify-between">
            <span>{successMessage}</span>
            <button onClick={() => setSuccessMessage('')} className="text-emerald-400 hover:text-emerald-600"><X size={14} /></button>
          </div>
        )}

        <MetricCardGrid tourId="inventory-summary" columns={4} cards={metricCards} />

        <DataTable
          tableTourId="inventory-table"
          searchTourId="inventory-search"
          rowActionsTourId="inventory-row-actions"
          rows={processedInventory}
          rowKey={(item) => String(item.recordId || item.id || item.inventoryCode || item.name)}
          searchValue={searchQuery}
          onSearchChange={setSearchQuery}
          searchPlaceholder="Search item name or code..."
          emptyText="No inventory items found. Try adjusting your filters or add a new item."
          emptyIcon={Package}
          filters={
            <div className="flex flex-wrap items-center gap-2">
              <select
                data-tour="inventory-status-filter"
                value={stockStatusFilter}
                onChange={(e) => setStockStatusFilter(e.target.value as typeof stockStatusFilter)}
                aria-label="Filter by stock status"
                className={selectClass}
              >
                <option value="All">All statuses</option>
                <option value="ok">In stock</option>
                <option value="low">Low stock</option>
                <option value="out">Out of stock</option>
              </select>
              <select
                data-tour="inventory-department-filter"
                value={departmentFilter}
                onChange={(e) => setDepartmentFilter(e.target.value)}
                aria-label="Filter by department"
                className={selectClass}
              >
                <option value="All">All departments</option>
                {availableDepartments.map((dept) => (
                  <option key={dept} value={dept}>{dept}</option>
                ))}
              </select>
              {categories.length > 0 && (
                <select
                  data-tour="inventory-category-filter"
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value)}
                  aria-label="Filter by category"
                  className={selectClass}
                >
                  <option value="All">All categories</option>
                  {categories.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              )}
            </div>
          }
          toolbarActions={
            canManageInventory ? (
              <button
                type="button"
                data-tour="inventory-add-btn"
                onClick={() => {
                  setEditingItem(null);
                  setAddStockData({ name: '', category: 'Physical', department: defaultDepartment, quantity: '', unit: '', unitPrice: '', floor: '', wing: '', targetUnitId: '', resourceId: '' });
                  setFloorMode('select');
                  setWingMode('select');
                  setIsAddStockOpen(true);
                }}
                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl bg-[#2563EB] px-4 py-2.5 text-[10px] font-pmedium text-white shadow-sm transition-all hover:bg-blue-700 active:scale-95"
              >
                <Plus size={13} strokeWidth={3} /> Add inventory
              </button>
            ) : undefined
          }
          columns={inventoryColumns}
          actions={(item) => (
            <>
              <button
                onClick={() => setViewingItem(item)}
                className="rounded-lg bg-slate-100 p-1.5 text-slate-600 transition-all hover:bg-blue-100 hover:text-blue-700"
                title="View Details"
              >
                <Eye size={15} strokeWidth={2.5} />
              </button>
              {canManageInventory && (
                <button
                  onClick={() => openEditItem(item)}
                  className="rounded-lg bg-slate-100 p-1.5 text-slate-600 transition-all hover:bg-amber-100 hover:text-amber-700"
                  title="Edit"
                >
                  <Pencil size={15} strokeWidth={2.5} />
                </button>
              )}
              {canManageInventory && (item.availableQuantity || 0) > 0 && (
                <button
                  onClick={() => {
                    setActiveInventoryItem(item);
                    setTransferData({ targetDepartment: '', quantity: '' });
                    setIsTransferStockOpen(true);
                  }}
                  className="rounded-lg bg-slate-100 p-1.5 text-slate-600 transition-all hover:bg-indigo-100 hover:text-indigo-700"
                  title="Transfer Stock"
                >
                  <ArrowRightLeft size={15} strokeWidth={2.5} />
                </button>
              )}
              {canManageInventory && (
                <button
                  onClick={() => {
                    setActiveInventoryItem(item);
                    setUpdateStockData({ actionType: 'increase', quantity: '', reason: '', resourceId: '' });
                    setIsUpdateStockModalOpen(true);
                  }}
                  className="rounded-lg bg-slate-100 p-1.5 text-slate-600 transition-all hover:bg-emerald-100 hover:text-emerald-700"
                  title="Update Stock"
                >
                  <RefreshCw size={15} strokeWidth={2.5} />
                </button>
              )}
            </>
          )}
        />
      </PageShell>

      <BulkUploadModal
        open={bulkInventoryModal}
        onClose={closeBulkInventoryModal}
        title="Bulk Upload Inventory"
        description="Import inventory items from Excel or CSV — one row per item."
        fileInputRef={bulkInventoryFileInputRef}
        onFileChange={handleBulkInventoryFileChange}
        onDownloadTemplate={handleBulkInventoryDownloadTemplate}
        rules={[
          'Required: Item Name, Department, Quantity.',
          'Department must match an existing department you have access to.',
          `Category: one of ${INVENTORY_CATEGORY_OPTIONS.join(', ')} — defaults to "Other".`,
          'Available Quantity defaults to Quantity if left blank.',
          'Optional: Unit, Price per Unit, Floor, Wing.',
          'Total Value is calculated automatically as Price per Unit x Quantity.',
        ]}
        fileName={bulkInventoryFileName}
        isImporting={bulkInventoryImporting}
        staged={Boolean(bulkInventoryFileName) && !bulkInventorySummary}
        stagedInfo={`${bulkInventoryRows.length} row${bulkInventoryRows.length === 1 ? '' : 's'} detected`}
        onConfirmImport={handleBulkInventoryImport}
        onChangeFile={() => { setBulkInventoryFileName(''); setBulkInventoryRows([]); setBulkInventoryError(''); }}
        importLabel={`Import ${bulkInventoryRows.length} Row${bulkInventoryRows.length === 1 ? '' : 's'}`}
        summary={bulkInventorySummary ? {
          created: bulkInventorySummary.created,
          failed: bulkInventorySummary.skipped,
          fileName: bulkInventoryFileName,
          errors: bulkInventorySummary.issues,
        } : null}
        error={bulkInventoryError}
      />

      {/* MODALS */}
      <AnimatePresence>
        {/* Add Inventory Modal */}
        {isAddStockOpen && (
          <div className="fixed inset-0 z-[150] flex items-end sm:items-center justify-center sm:p-4 bg-slate-900/40 backdrop-blur-sm animate-in fade-in duration-200">
            <div className="bg-white/95 backdrop-blur-xl w-full sm:max-w-2xl h-[92dvh] sm:h-auto sm:max-h-[95dvh] rounded-t-[32px] sm:rounded-[32px] shadow-[0_-8px_40px_rgba(0,0,0,0.12)] sm:shadow-[0_16px_40px_rgba(15,23,42,0.12)] border-t sm:border border-white/80 overflow-hidden flex flex-col animate-in slide-in-from-bottom-8 sm:zoom-in-95 duration-300">
              <div className="w-12 h-1.5 bg-slate-200 rounded-full mx-auto mt-3 mb-1 sm:hidden shrink-0" />
              <div className="p-5 sm:p-6 md:p-8 bg-white border-b border-slate-100 flex justify-between items-center shrink-0">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-blue-50 text-blue-600">
                    {editingItem ? <Pencil size={18} /> : <Plus size={18} />}
                  </div>
                  <div>
                    <h3 className="text-[15px] font-pmedium text-slate-900">{editingItem ? 'Edit Inventory' : 'Add Inventory'}</h3>
                    <p className="text-[12px] text-slate-500">{editingItem ? `Update details for ${editingItem.name}.` : 'Register new stock for any department.'}</p>
                  </div>
                </div>
                <button onClick={() => { setIsAddStockOpen(false); setEditingItem(null); }} className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600"><X size={18} /></button>
              </div>

              <form onSubmit={(e) => { e.preventDefault(); handleCreateStock(); }} className="p-3 sm:p-4 overflow-y-auto flex-1 space-y-4 [&::-webkit-scrollbar]:hidden bg-slate-50/30">
                <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-4">
                  <h4 className="flex items-center gap-2.5 border-b border-slate-200/80 pb-2">
                    <span className="p-1.5 rounded-lg bg-blue-100 text-blue-700 shrink-0"><Package size={16} /></span>
                    <span className="text-[12px] font-pmedium text-primary uppercase tracking-[0.16em]">Item Details</span>
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="flex flex-col gap-1 sm:col-span-2">
                      <label className="text-[10px] font-pmedium text-slate-500 uppercase tracking-widest">Item Name <span className="text-red-400">*</span></label>
                      <input
                        required
                        type="text"
                        placeholder="e.g. Printer Paper"
                        className="w-full px-3 py-2 bg-white border border-slate-200/60 rounded-lg text-[12px] font-pmedium text-[#0F172A] outline-none transition-all focus:ring-2 focus:ring-[#2563EB]/20 focus:border-[#2563EB] placeholder:text-slate-500"
                        value={addStockData.name}
                        onChange={(e) => setAddStockData({ ...addStockData, name: e.target.value })}
                      />
                    </div>
                    <div className="flex flex-col gap-1">
                      <label className="text-[10px] font-pmedium text-slate-500 uppercase tracking-widest">Category</label>
                      <select
                        className="w-full px-3 py-2 bg-white border border-slate-200/60 rounded-lg text-[12px] font-pmedium text-[#0F172A] outline-none transition-all focus:ring-2 focus:ring-[#2563EB]/20 focus:border-[#2563EB] cursor-pointer"
                        value={addStockData.category}
                        onChange={(e) => setAddStockData({ ...addStockData, category: e.target.value })}
                      >
                        <option value="Physical">Physical</option>
                        <option value="Digital">Digital</option>
                        <option value="Office Supplies">Office Supplies</option>
                        <option value="Pantry">Pantry</option>
                        <option value="Facilities">Facilities</option>
                        <option value="Branding">Branding</option>
                        <option value="Hardware">Hardware</option>
                        <option value="Safety Equipment">Safety Equipment</option>
                        <option value="Other">Other</option>
                      </select>
                    </div>
                    <div className="flex flex-col gap-1">
                      <label className="text-[10px] font-pmedium text-slate-500 uppercase tracking-widest">Department <span className="text-red-400">*</span></label>
                      <select
                        required
                        className="w-full px-3 py-2 bg-white border border-slate-200/60 rounded-lg text-[12px] font-pmedium text-[#0F172A] outline-none transition-all focus:ring-2 focus:ring-[#2563EB]/20 focus:border-[#2563EB] cursor-pointer"
                        value={addStockData.department}
                        onChange={(e) => setAddStockData({ ...addStockData, department: e.target.value })}
                      >
                        <option value="">Select department</option>
                        {availableDepartments.map((dept) => (
                          <option key={dept} value={dept}>{dept}</option>
                        ))}
                      </select>
                    </div>
                    {!editingItem && isAllUnitsView && (
                      <div className="flex flex-col gap-1 sm:col-span-2">
                        <label className="text-[10px] font-pmedium text-slate-500 uppercase tracking-widest">Which Unit <span className="text-red-400">*</span></label>
                        <select
                          required
                          className="w-full px-3 py-2 bg-white border border-slate-200/60 rounded-lg text-[12px] font-pmedium text-[#0F172A] outline-none transition-all focus:ring-2 focus:ring-[#2563EB]/20 focus:border-[#2563EB] cursor-pointer"
                          value={addStockData.targetUnitId}
                          onChange={(e) => setAddStockData({ ...addStockData, targetUnitId: e.target.value })}
                        >
                          <option value="">Select unit</option>
                          {accessibleUnits.map((unit) => (
                            <option key={unit.id} value={unit.id}>{unit.workspaceName}</option>
                          ))}
                        </select>
                      </div>
                    )}
                    <div className="flex flex-col gap-1">
                      <label className="text-[10px] font-pmedium text-slate-500 uppercase tracking-widest">Quantity <span className="text-red-400">*</span></label>
                      <input
                        required
                        type="number"
                        min="0"
                        placeholder="0"
                        className="w-full px-3 py-2 bg-white border border-slate-200/60 rounded-lg text-[12px] font-pmedium text-[#0F172A] outline-none transition-all focus:ring-2 focus:ring-[#2563EB]/20 focus:border-[#2563EB] placeholder:text-slate-500"
                        value={addStockData.quantity}
                        onChange={(e) => setAddStockData({ ...addStockData, quantity: e.target.value })}
                      />
                    </div>
                    <div className="flex flex-col gap-1">
                      <label className="text-[10px] font-pmedium text-slate-500 uppercase tracking-widest">Unit</label>
                      <input
                        type="text"
                        placeholder="e.g. pcs, box, kg"
                        className="w-full px-3 py-2 bg-white border border-slate-200/60 rounded-lg text-[12px] font-pmedium text-[#0F172A] outline-none transition-all focus:ring-2 focus:ring-[#2563EB]/20 focus:border-[#2563EB] placeholder:text-slate-500"
                        value={addStockData.unit}
                        onChange={(e) => setAddStockData({ ...addStockData, unit: e.target.value })}
                      />
                    </div>
                    <div className="flex flex-col gap-1">
                      <label className="text-[10px] font-pmedium text-slate-500 uppercase tracking-widest">Price per Unit ({workspacePreferences.currency})</label>
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        placeholder="e.g. 35"
                        className="w-full px-3 py-2 bg-white border border-slate-200/60 rounded-lg text-[12px] font-pmedium text-[#0F172A] outline-none transition-all focus:ring-2 focus:ring-[#2563EB]/20 focus:border-[#2563EB] placeholder:text-slate-500"
                        value={addStockData.unitPrice}
                        onChange={(e) => setAddStockData({ ...addStockData, unitPrice: e.target.value })}
                      />
                    </div>
                    <div className="flex flex-col gap-1">
                      <label className="text-[10px] font-pmedium text-slate-500 uppercase tracking-widest">Total Value ({workspacePreferences.currency})</label>
                      <input type="text" readOnly value={formatCurrency(totalValuePreview)} className="w-full px-3 py-2 bg-slate-50 border border-slate-200/60 rounded-lg text-[12px] font-pmedium text-slate-500 outline-none cursor-not-allowed" />
                    </div>
                    <div className="flex flex-col gap-1">
                      <label className="text-[10px] font-pmedium text-slate-500 uppercase tracking-widest">Floor</label>
                      {floorMode === 'custom' ? (
                        <div className="space-y-1.5">
                          <input
                            className="w-full px-3 py-2 bg-white border border-slate-200/60 rounded-lg text-[12px] font-pmedium text-[#0F172A] outline-none transition-all focus:ring-2 focus:ring-[#2563EB]/20 focus:border-[#2563EB] placeholder:text-slate-500"
                            value={addStockData.floor}
                            onChange={(e) => setAddStockData({ ...addStockData, floor: e.target.value })}
                            placeholder="Enter new floor"
                          />
                          <button type="button" onClick={() => { setFloorMode('select'); setAddStockData((prev) => ({ ...prev, floor: '' })); }} className="text-[10px] font-pmedium uppercase tracking-widest text-blue-600">Back to dropdown</button>
                        </div>
                      ) : (
                        <select
                          className="w-full px-3 py-2 bg-white border border-slate-200/60 rounded-lg text-[12px] font-pmedium text-[#0F172A] outline-none transition-all focus:ring-2 focus:ring-[#2563EB]/20 focus:border-[#2563EB] cursor-pointer"
                          value={addStockData.floor}
                          onChange={(e) => {
                            const nextValue = e.target.value;
                            if (nextValue === ADD_NEW_OPTION) { setFloorMode('custom'); setAddStockData((prev) => ({ ...prev, floor: '' })); return; }
                            setAddStockData({ ...addStockData, floor: nextValue });
                          }}
                        >
                          <option value="">Select floor</option>
                          {resourceFloors.map((f) => <option key={f} value={f}>{f}</option>)}
                          <option value={ADD_NEW_OPTION}>Add new floor</option>
                        </select>
                      )}
                    </div>
                    <div className="flex flex-col gap-1">
                      <label className="text-[10px] font-pmedium text-slate-500 uppercase tracking-widest">Wing</label>
                      {wingMode === 'custom' ? (
                        <div className="space-y-1.5">
                          <input
                            className="w-full px-3 py-2 bg-white border border-slate-200/60 rounded-lg text-[12px] font-pmedium text-[#0F172A] outline-none transition-all focus:ring-2 focus:ring-[#2563EB]/20 focus:border-[#2563EB] placeholder:text-slate-500"
                            value={addStockData.wing}
                            onChange={(e) => setAddStockData({ ...addStockData, wing: e.target.value })}
                            placeholder="Enter new wing"
                          />
                          <button type="button" onClick={() => { setWingMode('select'); setAddStockData((prev) => ({ ...prev, wing: '' })); }} className="text-[10px] font-pmedium uppercase tracking-widest text-blue-600">Back to dropdown</button>
                        </div>
                      ) : (
                        <select
                          className="w-full px-3 py-2 bg-white border border-slate-200/60 rounded-lg text-[12px] font-pmedium text-[#0F172A] outline-none transition-all focus:ring-2 focus:ring-[#2563EB]/20 focus:border-[#2563EB] cursor-pointer"
                          value={addStockData.wing}
                          onChange={(e) => {
                            const nextValue = e.target.value;
                            if (nextValue === ADD_NEW_OPTION) { setWingMode('custom'); setAddStockData((prev) => ({ ...prev, wing: '' })); return; }
                            setAddStockData({ ...addStockData, wing: nextValue });
                          }}
                        >
                          <option value="">Select wing</option>
                          {resourceWings.map((w) => <option key={w} value={w}>{w}</option>)}
                          <option value={ADD_NEW_OPTION}>Add new wing</option>
                        </select>
                      )}
                    </div>
                    <div className="flex flex-col gap-1">
                      <label className="text-[10px] font-pmedium text-slate-500 uppercase tracking-widest">Room / Resource (optional)</label>
                      <select
                        className="w-full px-3 py-2 bg-white border border-slate-200/60 rounded-lg text-[12px] font-pmedium text-[#0F172A] outline-none transition-all focus:ring-2 focus:ring-[#2563EB]/20 focus:border-[#2563EB] cursor-pointer"
                        value={addStockData.resourceId}
                        onChange={(e) => setAddStockData({ ...addStockData, resourceId: e.target.value })}
                      >
                        <option value="">No specific room</option>
                        {resourceOptions.map((r) => (
                          <option key={r.id} value={r.id}>{r.name}{r.floor ? ` — ${r.floor}${r.wing ? `, ${r.wing}` : ''}` : ''}</option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>

                <div className="pt-4 sm:pt-6 flex gap-3 border-t border-slate-200/60 flex-col-reverse sm:flex-row sm:justify-end">
                  <button type="button" onClick={() => setIsAddStockOpen(false)} className="w-full sm:w-auto px-4 py-2.5 bg-white text-slate-600 border border-slate-200 rounded-2xl font-pmedium hover:bg-slate-50 transition-all text-[10px] uppercase">CANCEL</button>
                  <button data-readonly-write
                    type="submit"
                    disabled={isSaving || !addStockData.name || !addStockData.quantity || !addStockData.department}
                    className="w-full sm:w-auto px-4 py-2.5 bg-[#2563EB] text-white rounded-2xl font-pmedium text-[10px] shadow-sm hover:bg-blue-700 active:scale-95 transition-all uppercase flex items-center justify-center gap-1.5 disabled:cursor-not-allowed disabled:opacity-70"
                  >
                    {isSaving ? 'CREATING...' : 'CREATE INVENTORY'} <Plus size={13} strokeWidth={3} />
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Transfer Modal */}
        {isTransferStockOpen && activeInventoryItem && (
          <div className="fixed inset-0 z-[150] flex items-end sm:items-center justify-center sm:p-4 bg-slate-900/40 backdrop-blur-sm animate-in fade-in duration-200">
            <div className="bg-white/95 backdrop-blur-xl w-full sm:max-w-2xl h-[85dvh] sm:h-auto sm:max-h-[95dvh] rounded-t-[32px] sm:rounded-[32px] shadow-[0_-8px_40px_rgba(0,0,0,0.12)] sm:shadow-[0_16px_40px_rgba(15,23,42,0.12)] border-t sm:border border-white/80 overflow-hidden flex flex-col animate-in slide-in-from-bottom-8 sm:zoom-in-95 duration-300">
              <div className="w-12 h-1.5 bg-slate-200 rounded-full mx-auto mt-3 mb-1 sm:hidden shrink-0" />
              <div className="p-5 sm:p-6 md:p-8 bg-white border-b border-slate-100 flex justify-between items-center shrink-0">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600">
                    <ArrowRightLeft size={18} />
                  </div>
                  <div>
                    <h3 className="text-[15px] font-pmedium text-slate-900">Transfer Stock</h3>
                    <p className="text-[12px] text-slate-500">Move units from {activeInventoryItem.department} to another department.</p>
                  </div>
                </div>
                <button onClick={() => setIsTransferStockOpen(false)} className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600"><X size={18} /></button>
              </div>

              <form onSubmit={(e) => { e.preventDefault(); handleTransferStock(); }} className="p-3 sm:p-4 overflow-y-auto flex-1 space-y-4 [&::-webkit-scrollbar]:hidden bg-slate-50/30">
                <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-4">
                  <h4 className="flex items-center gap-2.5 border-b border-slate-200/80 pb-2">
                    <span className="p-1.5 rounded-lg bg-indigo-100 text-indigo-700 shrink-0"><ArrowRightLeft size={16} /></span>
                    <span className="text-[12px] font-pmedium text-primary uppercase tracking-[0.16em]">Transfer Details</span>
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="flex flex-col gap-1">
                      <label className="text-[10px] font-pmedium text-slate-500 uppercase tracking-widest">Source Department</label>
                      <div className="w-full px-3 py-2 bg-slate-50 border border-slate-200/60 rounded-lg text-[12px] font-pmedium text-slate-600">{activeInventoryItem.department}</div>
                    </div>
                    <div className="flex flex-col gap-1">
                      <label className="text-[10px] font-pmedium text-slate-500 uppercase tracking-widest">Target Department <span className="text-red-400">*</span></label>
                      <select
                        required
                        className="w-full px-3 py-2 bg-white border border-slate-200/60 rounded-lg text-[12px] font-pmedium text-[#0F172A] outline-none transition-all focus:ring-2 focus:ring-[#2563EB]/20 focus:border-[#2563EB] cursor-pointer"
                        value={transferData.targetDepartment}
                        onChange={(e) => setTransferData({ ...transferData, targetDepartment: e.target.value })}
                      >
                        <option value="">Select target department</option>
                        {allDepartmentOptions
                          .filter((d) => normalizeDepartmentKey(d) !== normalizeDepartmentKey(activeInventoryItem.department))
                          .map((d) => <option key={d} value={d}>{d}</option>)}
                      </select>
                    </div>
                    <div className="flex flex-col gap-1">
                      <label className="text-[10px] font-pmedium text-slate-500 uppercase tracking-widest">Quantity to Transfer <span className="text-red-400">*</span></label>
                      <input
                        required
                        type="number"
                        min="1"
                        max={activeInventoryItem.availableQuantity}
                        placeholder={`Max: ${activeInventoryItem.availableQuantity}`}
                        className="w-full px-3 py-2 bg-white border border-slate-200/60 rounded-lg text-[12px] font-pmedium text-[#0F172A] outline-none transition-all focus:ring-2 focus:ring-[#2563EB]/20 focus:border-[#2563EB] placeholder:text-slate-500"
                        value={transferData.quantity}
                        onChange={(e) => setTransferData({ ...transferData, quantity: e.target.value })}
                      />
                    </div>
                    <div className="sm:col-span-2 bg-blue-50/50 border border-blue-100 rounded-xl p-3 flex gap-3">
                      <Package className="text-[#2563EB] shrink-0 mt-0.5" size={16} />
                      <div>
                        <p className="text-[10px] font-pmedium text-[#2563EB] uppercase tracking-widest">Transfer Notice</p>
                        <p className="text-[11px] text-slate-600 mt-0.5">Both source and target department ledgers will be updated.</p>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="pt-4 sm:pt-6 flex gap-3 border-t border-slate-200/60 flex-col-reverse sm:flex-row sm:justify-end">
                  <button type="button" onClick={() => setIsTransferStockOpen(false)} className="w-full sm:w-auto px-4 py-2.5 bg-white text-slate-600 border border-slate-200 rounded-2xl font-pmedium hover:bg-slate-50 transition-all text-[10px] uppercase">CANCEL</button>
                  <button data-readonly-write
                    type="submit"
                    disabled={isSaving || !transferData.targetDepartment || !transferData.quantity || parseInt(transferData.quantity) > (activeInventoryItem.availableQuantity || 0) || parseInt(transferData.quantity) <= 0}
                    className="w-full sm:w-auto px-4 py-2.5 bg-indigo-600 text-white rounded-2xl font-pmedium text-[10px] shadow-sm hover:bg-indigo-700 active:scale-95 transition-all uppercase flex items-center justify-center gap-1.5 disabled:cursor-not-allowed disabled:opacity-70"
                  >
                    {isSaving ? 'TRANSFERRING...' : 'CONFIRM TRANSFER'} <ArrowRightLeft size={13} strokeWidth={2.5} />
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* View Ledger Modal */}
        {viewingItem && (
          <motion.div
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 z-[150] flex items-end sm:items-center justify-center sm:p-4 bg-slate-900/40 backdrop-blur-sm"
          >
            <motion.div
              initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }}
              transition={{ type: 'spring', bounce: 0, duration: 0.4 }}
              className="bg-white/95 backdrop-blur-xl w-full max-w-xl h-[85dvh] sm:h-auto sm:max-h-[90dvh] rounded-t-[32px] sm:rounded-[32px] shadow-[0_-8px_40px_rgba(0,0,0,0.12)] sm:shadow-[0_16px_40px_rgba(15,23,42,0.12)] border-t sm:border border-white/80 overflow-hidden flex flex-col"
            >
              <div className="w-12 h-1.5 bg-slate-200 rounded-full mx-auto mt-3 mb-1 sm:hidden shrink-0" />
              <div className="p-5 sm:p-6 md:p-8 bg-white border-b border-slate-100 flex justify-between items-start shrink-0">
                <div className="min-w-0 flex-1 pr-16 sm:pr-20 md:pr-24">
                  <h2 className="text-base sm:text-lg font-pmedium text-[#0F172A] leading-tight break-words">{viewingItem.name}</h2>
                  <div className="flex items-center gap-2 mt-2 flex-wrap">
                    <span className="text-[10px] font-pmedium text-slate-500 uppercase tracking-widest bg-slate-50 border border-slate-200 px-2.5 py-1 rounded shadow-sm">
                      Dept: {viewingItem.department}
                    </span>
                    {viewingItem.location && (
                      <span className="text-[10px] font-pmedium text-slate-500 uppercase tracking-widest bg-slate-50 border border-slate-200 px-2.5 py-1 rounded shadow-sm">
                        {viewingItem.location}
                      </span>
                    )}
                    {viewingItem.inventoryCode && (
                      <span className="text-[10px] font-pmedium text-slate-400 bg-slate-50 border border-slate-200 px-2.5 py-1 rounded shadow-sm">
                        {viewingItem.inventoryCode}
                      </span>
                    )}
                  </div>
                </div>
                <div className="absolute top-5 sm:top-6 md:top-8 right-14 sm:right-16 md:right-20 flex gap-2">
                  {canManageInventory && (
                    <button
                      onClick={() => { setViewingItem(null); openEditItem(viewingItem); }}
                      className="w-10 h-10 bg-white hover:bg-amber-50 border border-slate-200 rounded-full flex items-center justify-center text-slate-500 hover:text-amber-600 shadow-sm transition-all"
                      title="Edit"
                    >
                      <Pencil size={16} strokeWidth={2.5} />
                    </button>
                  )}
                </div>
                <button onClick={() => setViewingItem(null)} className="w-10 h-10 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-full flex items-center justify-center text-slate-500 hover:text-red-500 shadow-sm transition-all absolute top-5 sm:top-6 md:top-8 right-5 sm:right-6 md:right-8">
                  <X size={18} strokeWidth={2.5} />
                </button>
              </div>

              <div className="p-5 sm:p-6 md:p-8 overflow-y-auto flex-1 space-y-6 [&::-webkit-scrollbar]:hidden bg-slate-50/30 min-h-[200px]">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="bg-white rounded-xl border border-slate-100 p-3">
                    <p className="text-[9px] font-pmedium text-slate-400 uppercase tracking-widest">Category</p>
                    <p className="text-[12px] font-pmedium text-[#0F172A] mt-1 truncate">{viewingItem.category || '--'}</p>
                  </div>
                  <div className="bg-white rounded-xl border border-slate-100 p-3">
                    <p className="text-[9px] font-pmedium text-slate-400 uppercase tracking-widest">Status</p>
                    <p className="text-[12px] font-pmedium text-[#0F172A] mt-1 capitalize">{viewingItem.status || 'active'}</p>
                  </div>
                  <div className="bg-white rounded-xl border border-slate-100 p-3">
                    <p className="text-[9px] font-pmedium text-slate-400 uppercase tracking-widest">Added By</p>
                    <p className="text-[12px] font-pmedium text-[#0F172A] mt-1 capitalize truncate">{viewingItem.addedByRole || '--'}</p>
                  </div>
                  <div className="bg-white rounded-xl border border-slate-100 p-3">
                    <p className="text-[9px] font-pmedium text-slate-400 uppercase tracking-widest">Created</p>
                    <p className="text-[12px] font-pmedium text-[#0F172A] mt-1">{formatDate(viewingItem.createdAt)}</p>
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-3">
                  <div className="bg-white rounded-xl border border-slate-100 p-3 text-center">
                    <p className="text-[9px] font-pmedium text-slate-400 uppercase tracking-widest">Total{viewingItem.unit ? ` (${viewingItem.unit})` : ''}</p>
                    <p className="text-lg font-black text-[#0F172A] mt-1">{viewingItem.totalQuantity}</p>
                  </div>
                  <div className="bg-white rounded-xl border border-slate-100 p-3 text-center">
                    <p className="text-[9px] font-pmedium text-blue-500 uppercase tracking-widest">Available</p>
                    <p className="text-lg font-black text-blue-600 mt-1">{viewingItem.availableQuantity}</p>
                  </div>
                  <div className="bg-white rounded-xl border border-slate-100 p-3 text-center">
                    <p className="text-[9px] font-pmedium text-slate-400 uppercase tracking-widest">Allocated</p>
                    <p className="text-lg font-black text-[#0F172A] mt-1">{(viewingItem.totalQuantity || 0) - (viewingItem.availableQuantity || 0)}</p>
                  </div>
                </div>
                {(viewingItem.unitPrice || viewingItem.totalValue) ? (
                  <div className="grid grid-cols-2 gap-3">
                    <div className="bg-white rounded-xl border border-slate-100 p-3 text-center">
                      <p className="text-[9px] font-pmedium text-slate-400 uppercase tracking-widest">Price per Unit</p>
                      <p className="text-[13px] font-pmedium text-[#0F172A] mt-1">{formatCurrency(viewingItem.unitPrice || 0)}</p>
                    </div>
                    <div className="bg-white rounded-xl border border-slate-100 p-3 text-center">
                      <p className="text-[9px] font-pmedium text-slate-400 uppercase tracking-widest">Total Value</p>
                      <p className="text-[13px] font-pmedium text-[#0F172A] mt-1">{formatCurrency(viewingItem.totalValue || 0)}</p>
                    </div>
                  </div>
                ) : null}

                <h3 className="text-[11px] font-black text-[#2563EB] uppercase tracking-widest flex items-center gap-2 pb-3 border-b border-slate-100">
                  <TrendingUp size={15} /> Monthly Stock Balance
                </h3>
                {(() => {
                  const monthlyRows = computeMonthlyBalances(viewingItem);
                  const unitSuffix = viewingItem.unit ? ` ${viewingItem.unit}` : '';
                  return monthlyRows.length > 0 ? (
                    <div className="rounded-2xl border border-slate-100 overflow-hidden bg-white">
                      <div className="overflow-x-auto [&::-webkit-scrollbar]:hidden">
                        <div className="min-w-[520px]">
                          <div className="grid grid-cols-[1.2fr_1fr_1fr_1fr_1fr] px-4 py-2.5 bg-slate-50/70 text-[9px] font-pmedium text-slate-400 uppercase tracking-widest border-b border-slate-100">
                            <span>Month</span>
                            <span className="text-center">Opening</span>
                            <span className="text-center">Added</span>
                            <span className="text-center">Consumed</span>
                            <span className="text-right">Closing</span>
                          </div>
                          <div className="max-h-56 overflow-y-auto [&::-webkit-scrollbar]:hidden divide-y divide-slate-50">
                            {monthlyRows.map((row) => (
                              <div key={row.monthKey} className="grid grid-cols-[1.2fr_1fr_1fr_1fr_1fr] px-4 py-3 items-center hover:bg-slate-50/60 transition-colors">
                                <div>
                                  <span className="text-[12px] font-pmedium text-[#0F172A] block">{row.monthLabel}</span>
                                  <span className="text-[9px] text-slate-400">{row.entryCount} {row.entryCount === 1 ? 'entry' : 'entries'}</span>
                                </div>
                                <span className="text-[12px] font-pmedium text-slate-500 text-center">{row.opening}{unitSuffix}</span>
                                <span className="text-[12px] font-pmedium text-emerald-600 text-center">{row.added > 0 ? `+${row.added}` : '--'}</span>
                                <span className="text-[12px] font-pmedium text-red-500 text-center">{row.consumed > 0 ? `-${row.consumed}` : '--'}</span>
                                <span className="text-[13px] font-black text-[#0F172A] text-right">{row.closing}{unitSuffix}</span>
                              </div>
                            ))}
                          </div>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="p-6 border-2 border-dashed border-slate-200 rounded-2xl text-center bg-slate-50/50">
                      <p className="text-[12px] text-slate-500 font-pmedium">No monthly movement recorded yet.</p>
                    </div>
                  );
                })()}

                <h3 className="text-[11px] font-black text-[#2563EB] uppercase tracking-widest flex items-center gap-2 pb-3 border-b border-slate-100">
                  <History size={15} /> Ledger Audit Trail
                </h3>
                <div className="space-y-4">
                  {viewingItem.ledger.length > 0 ? viewingItem.ledger.map((entry, idx) => (
                    <div key={idx} className="flex justify-between items-center p-4 bg-slate-50/50 hover:bg-slate-50 border border-slate-100/80 rounded-2xl transition-colors">
                      <div>
                        <p className="text-[9px] font-pmedium text-slate-400 uppercase tracking-widest mb-1">{entry.dateLabel || entry.date || 'Today'}</p>
                        <p className="font-bold text-[13px] text-[#0F172A]">{entry.target}</p>
                        <span className="text-[9px] font-black text-indigo-600 bg-indigo-50 px-2 py-0.5 rounded border border-indigo-100 uppercase tracking-wider mt-1.5 flex items-center w-max">
                          {entry.action}
                        </span>
                        {entry.source ? <p className="text-[9px] text-slate-400 mt-1">Source: {entry.source}</p> : null}
                        {entry.resourceName ? <p className="text-[9px] text-slate-400 mt-1">Room: {entry.resourceName}</p> : null}
                      </div>
                      <div className="text-right">
                        <span className="font-black text-lg text-[#0F172A]">{entry.qty}</span>
                        <span className="text-[10px] font-pmedium text-slate-500 uppercase tracking-widest block mt-0.5">Units</span>
                        {entry.unitPrice ? <span className="text-[9px] text-slate-400 block mt-0.5">@ {formatCurrency(entry.unitPrice)}</span> : null}
                      </div>
                    </div>
                  )) : (
                    <div className="p-8 border-2 border-dashed border-slate-200 rounded-2xl text-center bg-slate-50/50 flex flex-col items-center justify-center">
                      <div className="w-12 h-12 bg-white border border-slate-100 rounded-full flex items-center justify-center shadow-sm mb-3">
                        <History size={18} className="text-slate-400" />
                      </div>
                      <p className="text-[13px] text-slate-500 font-semibold max-w-[200px]">No stock movements recorded yet.</p>
                    </div>
                  )}
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
        {/* Update / Consume Stock Modal */}
        {isUpdateStockModalOpen && activeInventoryItem && (
          <div className="fixed inset-0 z-[150] flex items-end sm:items-center justify-center sm:p-4 bg-slate-900/40 backdrop-blur-sm animate-in fade-in duration-200">
            <div className="bg-white/95 backdrop-blur-xl w-full sm:max-w-md h-[75dvh] sm:h-auto sm:max-h-[90dvh] rounded-t-[32px] sm:rounded-[32px] shadow-[0_-8px_40px_rgba(0,0,0,0.12)] sm:shadow-[0_16px_40px_rgba(15,23,42,0.12)] border-t sm:border border-white/80 overflow-hidden flex flex-col animate-in slide-in-from-bottom-8 sm:zoom-in-95 duration-300">
              <div className="w-12 h-1.5 bg-slate-200 rounded-full mx-auto mt-3 mb-1 sm:hidden shrink-0" />
              <div className="p-4 sm:p-6 border-b border-slate-200/60 flex justify-between items-center shrink-0">
                <h2 className="text-[14px] sm:text-[16px] font-pmedium text-[#0F172A] flex items-center gap-2.5">
                  <span className="p-1.5 rounded-lg bg-emerald-100 text-emerald-700"><RefreshCw size={16} /></span>
                  UPDATE STOCK
                </h2>
                <button onClick={() => { setIsUpdateStockModalOpen(false); setActiveInventoryItem(null); }} className="w-10 h-10 bg-white hover:bg-slate-50 border border-slate-200 rounded-full flex items-center justify-center text-slate-500 hover:text-red-500 shadow-sm transition-all"><X size={18} strokeWidth={2.5} /></button>
              </div>
              <div className="p-3 sm:p-4 space-y-4 overflow-y-auto flex-1 [&::-webkit-scrollbar]:hidden bg-slate-50/30">
                <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-4">
                  <h4 className="flex items-center gap-2.5 border-b border-slate-200/80 pb-2">
                    <span className="p-1.5 rounded-lg bg-emerald-100 text-emerald-700 shrink-0"><Package size={16} /></span>
                    <span className="text-[12px] font-pmedium text-primary uppercase tracking-[0.16em]">Item</span>
                  </h4>
                  <div className="flex items-center gap-3 bg-emerald-50/60 p-3 rounded-xl border border-emerald-100">
                    <div className="w-8 h-8 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center"><Package size={14} /></div>
                    <div>
                      <p className="text-[13px] font-pmedium text-[#0F172A]">{activeInventoryItem.name}</p>
                      <span className="text-[10px] font-pmedium text-emerald-700">Available: {activeInventoryItem.availableQuantity} / {activeInventoryItem.totalQuantity}</span>
                    </div>
                  </div>
                </div>
                <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-4">
                  <h4 className="flex items-center gap-2.5 border-b border-slate-200/80 pb-2">
                    <span className="p-1.5 rounded-lg bg-emerald-100 text-emerald-700 shrink-0"><RefreshCw size={16} /></span>
                    <span className="text-[12px] font-pmedium text-primary uppercase tracking-[0.16em]">Stock Change</span>
                  </h4>
                  <div className="space-y-3">
                    <div className="space-y-1.5">
                      <label className="text-[10px] font-pmedium text-slate-500 uppercase tracking-widest">Action *</label>
                      <div className="grid grid-cols-2 gap-2">
                        <button type="button" onClick={() => setUpdateStockData({ ...updateStockData, actionType: 'increase' })} className={`py-2 rounded-lg text-[11px] font-pmedium flex items-center justify-center gap-1.5 border transition-all ${updateStockData.actionType === 'increase' ? 'bg-emerald-50 border-emerald-300 text-emerald-700' : 'bg-white border-slate-200 text-slate-500'}`}>
                          <TrendingUp size={13} /> Increase (Purchase)
                        </button>
                        <button type="button" onClick={() => setUpdateStockData({ ...updateStockData, actionType: 'decrease' })} className={`py-2 rounded-lg text-[11px] font-pmedium flex items-center justify-center gap-1.5 border transition-all ${updateStockData.actionType === 'decrease' ? 'bg-red-50 border-red-300 text-red-700' : 'bg-white border-slate-200 text-slate-500'}`}>
                          <TrendingDown size={13} /> Decrease (Consumed)
                        </button>
                      </div>
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-[10px] font-pmedium text-slate-500 uppercase tracking-widest">Quantity *</label>
                      <input type="number" min={1} max={updateStockData.actionType === 'decrease' ? activeInventoryItem.availableQuantity : undefined} value={updateStockData.quantity} onChange={(e) => setUpdateStockData({ ...updateStockData, quantity: e.target.value })} placeholder="How many units?" className="w-full px-3 py-2 bg-white border border-slate-200/60 rounded-lg text-[12px] font-pmedium text-[#0F172A] outline-none focus:ring-2 focus:ring-[#2563EB]/20 focus:border-[#2563EB] transition-all" />
                      {updateStockData.actionType === 'decrease' && (
                        <p className="text-[10px] text-slate-400">Available: {activeInventoryItem.availableQuantity} unit(s)</p>
                      )}
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-[10px] font-pmedium text-slate-500 uppercase tracking-widest">Room / Resource (optional)</label>
                      <select
                        className="w-full px-3 py-2 bg-white border border-slate-200/60 rounded-lg text-[12px] font-pmedium text-[#0F172A] outline-none transition-all focus:ring-2 focus:ring-[#2563EB]/20 focus:border-[#2563EB] cursor-pointer"
                        value={updateStockData.resourceId}
                        onChange={(e) => setUpdateStockData({ ...updateStockData, resourceId: e.target.value })}
                      >
                        <option value="">No specific room</option>
                        {resourceOptions.map((r) => (
                          <option key={r.id} value={r.id}>{r.name}{r.floor ? ` — ${r.floor}${r.wing ? `, ${r.wing}` : ''}` : ''}</option>
                        ))}
                      </select>
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-[10px] font-pmedium text-slate-500 uppercase tracking-widest">Reason / Notes</label>
                      <textarea rows={2} value={updateStockData.reason} onChange={(e) => setUpdateStockData({ ...updateStockData, reason: e.target.value })} placeholder="Optional reason..." className="w-full px-3 py-2 bg-white border border-slate-200/60 rounded-lg text-[12px] font-pmedium text-slate-600 outline-none focus:ring-2 focus:ring-[#2563EB]/20 focus:border-[#2563EB] resize-none transition-all placeholder:text-slate-500" />
                    </div>
                  </div>
                </div>
              </div>
              <div className="pt-4 sm:pt-6 p-4 sm:p-6 border-t border-slate-200/60 bg-white shrink-0 flex gap-3 flex-col-reverse sm:flex-row sm:justify-center">
                <button onClick={() => { setIsUpdateStockModalOpen(false); setActiveInventoryItem(null); }} className="w-full sm:w-auto px-6 py-2.5 bg-white text-slate-600 border border-slate-200 rounded-2xl font-pmedium hover:bg-slate-50 transition-all text-[10px] uppercase">CANCEL</button>
                <button
                  onClick={handleUpdateStock}
                  disabled={isSaving || !updateStockData.quantity || (updateStockData.actionType === 'decrease' && Number(updateStockData.quantity) > activeInventoryItem.availableQuantity)}
                  className="w-full sm:w-auto px-6 py-2.5 bg-emerald-600 text-white rounded-2xl font-pmedium text-[10px] shadow-sm hover:bg-emerald-700 active:scale-95 transition-all uppercase disabled:cursor-not-allowed disabled:opacity-70"
                >
                  {isSaving ? 'SAVING...' : 'CONFIRM UPDATE'}
                </button>
              </div>
            </div>
          </div>
        )}
      </AnimatePresence>

      <ExportReportModal
      isOpen={showExportModal}
      onClose={() => setShowExportModal(false)}
      title="Export Inventory Report"
      subtitle="Select format and date range to export."
      department="General"
      category="Other"
      sourceRef="inventory-page"
      reportTitle={`Inventory Report - ${new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}`}
      defaultDataWindow="Custom"
      onExport={handleExportInventory}
    />
    </>
  );
}
