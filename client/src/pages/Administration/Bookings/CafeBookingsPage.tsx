import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { CheckCircle2, CreditCard, Eye, Receipt, UtensilsCrossed, X } from 'lucide-react';
import PageShell from '@/components/page/PageShell';
import ModuleHeader from '@/components/page/ModuleHeader';
import MetricCardGrid, { type MetricCard } from '@/components/page/MetricCardGrid';
import DataTable from '@/components/page/DataTable';
import FilterSelect from '@/components/page/FilterSelect';
import { BookingsSkeleton } from '@/components/ui/Skeleton';
import { statusPillClass } from '@/lib/status-pill';
import useWorkspacePreferences from '@/hooks/useWorkspacePreferences';
import { formatWorkspaceCurrency } from '@/lib/workspaceLocalization';
import { getCafeOrders, type CafeOrder } from '@/services/cafe';
import UnitScopeSelector, { useUnitScopeOptions, type UnitScope } from '@/components/UnitScopeSelector';
import { isFounderScopeRole } from '@/utils/unitScopeReads';

const STATUS_OPTIONS = ['All', 'Placed', 'Preparing', 'Ready', 'Served', 'Paid', 'Cancelled'];

function unwrapList<T>(response: any): T[] {
  const payload = response?.data?.data ?? response?.data ?? response;
  return Array.isArray(payload) ? payload : [];
}

function dateLabel(value?: string | null): string {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

function InfoRow({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="min-w-0">
      <p className="mb-1 text-[9px] font-pmedium uppercase tracking-widest text-slate-500">{label}</p>
      <div className="break-words text-[12px] font-pmedium text-slate-900">{value ?? '-'}</div>
    </div>
  );
}

export default function CafeBookingsPage() {
  const workspacePreferences = useWorkspacePreferences();
  const [activeScope, setActiveScope] = useState<'open' | 'history'>('open');
  const [statusFilter, setStatusFilter] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [rows, setRows] = useState<CafeOrder[]>([]);
  const [viewingDetails, setViewingDetails] = useState<CafeOrder | null>(null);
  const [unitScope, setUnitScope] = useState<UnitScope>('current');
  const { units: accessibleUnits, activeUnitId } = useUnitScopeOptions();
  const isFounder = isFounderScopeRole();
  const scoped = isFounder && unitScope !== 'current' ? { unitScope } : {};

  useEffect(() => {
    let cancelled = false;
    setIsLoading(true);
    getCafeOrders({ scope: activeScope, ...scoped })
      .then((response) => { if (!cancelled) setRows(unwrapList<CafeOrder>(response)); })
      .catch(() => { if (!cancelled) setRows([]); })
      .finally(() => { if (!cancelled) setIsLoading(false); });
    return () => { cancelled = true; };
  }, [activeScope, unitScope, isFounder, accessibleUnits.length, activeUnitId]);

  const formatCurrency = (value: unknown) =>
    formatWorkspaceCurrency(Number(value || 0), workspacePreferences.currency, { maximumFractionDigits: 0 });

  const totalValue = rows.reduce((sum, row) => sum + Number(row.total || 0), 0);

  // Each tab gets cards that mean something for it, not the same three stuck
  // on screen regardless of whether you're looking at open or past orders.
  const statCards: MetricCard[] = activeScope === 'history'
    ? [
        { label: 'Total orders', value: rows.length, note: 'Every order in this history', icon: UtensilsCrossed, tone: 'slate' },
        { label: 'Paid', value: rows.filter((row) => row.status === 'Paid').length, note: 'Completed and paid', icon: CheckCircle2, tone: 'blue' },
        { label: 'Cancelled', value: rows.filter((row) => row.status === 'Cancelled').length, note: 'Cancelled before payment', icon: Receipt, tone: 'rose' },
        { label: 'Total value', value: formatCurrency(totalValue), note: 'Combined value of these orders', icon: CreditCard, tone: 'amber' },
      ]
    : [
        { label: 'Open orders', value: rows.length, note: 'Currently live orders', icon: UtensilsCrossed, tone: 'slate' },
        { label: 'Preparing', value: rows.filter((row) => row.status === 'Preparing' || row.status === 'Placed').length, note: 'Placed or being prepared', icon: Receipt, tone: 'blue' },
        { label: 'Ready / Served', value: rows.filter((row) => row.status === 'Ready' || row.status === 'Served').length, note: 'Ready for or at the table', icon: CheckCircle2, tone: 'emerald' },
        { label: 'Open value', value: formatCurrency(totalValue), note: 'Combined value of open orders', icon: CreditCard, tone: 'amber' },
      ];

  const displayedRows = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return rows.filter((row) => {
      const matchesStatus = statusFilter === 'All' || row.status === statusFilter;
      const matchesSearch = !query
        || String(row.customerName || '').toLowerCase().includes(query)
        || String(row.tableLabel || '').toLowerCase().includes(query)
        || String(row.orderNumber || '').includes(query);
      return matchesStatus && matchesSearch;
    });
  }, [rows, statusFilter, searchQuery]);

  return (
    <>
    <PageShell>
        <ModuleHeader
          tourId="admin-cafe-bookings-header"
          icon={UtensilsCrossed}
          title="Cafe Orders"
          subtitle="View cafe orders and their history in one place."
          actions={
            isFounder ? (
              <div data-tour="admin-cafe-bookings-unit-scope">
                <UnitScopeSelector value={unitScope} onChange={setUnitScope} allowAllUnits={false} />
              </div>
            ) : undefined
          }
        />

        <div data-tour="admin-cafe-bookings-tabs" data-active-tab={activeScope} className="tab-strip flex flex-wrap gap-1.5 rounded-2xl border border-slate-100 bg-white p-1 shadow-sm">
          {([
            { key: 'open' as const, label: 'Cafe Orders' },
            { key: 'history' as const, label: 'Order History' },
          ]).map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => { setActiveScope(tab.key); setStatusFilter('All'); setSearchQuery(''); }}
              className={`flex-1 rounded-xl px-4 py-2 text-[10px] font-pmedium uppercase tracking-widest transition-all ${
                activeScope === tab.key ? 'bg-[#2563EB] text-white shadow-sm' : 'text-slate-500 hover:bg-slate-50 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <MetricCardGrid tourId="admin-cafe-bookings-summary" columns={4} cards={statCards} />

        {isLoading ? (
          <div className="rounded-2xl border border-slate-100 bg-white p-4 shadow-sm"><BookingsSkeleton /></div>
        ) : (
          <DataTable
            tableTourId="admin-cafe-bookings-table"
            rowActionsTourId="admin-cafe-bookings-row-actions"
            searchTourId="admin-cafe-bookings-search"
            rows={displayedRows}
            rowKey={(row) => row._id}
            searchValue={searchQuery}
            onSearchChange={setSearchQuery}
            searchPlaceholder="Search order #, customer, or table..."
            emptyText={`No ${activeScope === 'history' ? 'past' : 'open'} orders found.`}
            emptyAction={rows.length === 0 ? { label: "Open Cafe Orders", to: "/common-modules/cafe-orders/list" } : undefined}
            filters={
              <FilterSelect
                data-tour="admin-cafe-bookings-status-filters"
                aria-label="Filter by status"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
              >
                {STATUS_OPTIONS.map((status) => (
                  <option key={status} value={status}>{status}</option>
                ))}
              </FilterSelect>
            }
            columns={[
              { key: 'orderNumber', header: 'Order #', render: (row) => <span className="flex items-center gap-1.5"><Receipt size={11} className="text-slate-400" /> #{row.orderNumber}</span> },
              {
                key: 'customer',
                header: 'Customer / Table',
                render: (row) => (
                  <>
                    {row.customerName || 'Walk-in'}
                    {row.tableLabel ? <span className="block text-[10px] text-slate-400">{row.tableLabel}</span> : null}
                  </>
                ),
              },
              { key: 'items', header: 'Items', render: (row) => `${Array.isArray(row.items) ? row.items.length : 0} item(s)` },
              { key: 'date', header: 'Date', render: (row) => dateLabel(row.paidAt || row.billedAt) },
              { key: 'status', header: 'Status', render: (row) => <span className={statusPillClass(row.status || 'Placed')}>{row.status || 'Placed'}</span> },
              { key: 'total', header: 'Total', className: 'text-right', render: (row) => formatCurrency(row.total) },
            ]}
            actions={(row) => (
              <button
                onClick={() => setViewingDetails(row)}
                className="p-1.5 bg-slate-100 text-slate-600 hover:bg-primary/10 hover:text-primary rounded-lg transition-all"
                title="View Details"
              >
                <Eye size={15} strokeWidth={2.5} />
              </button>
            )}
          />
        )}
    </PageShell>

      {/* ── View Details Modal ───────────────────────────────────────── */}
      {viewingDetails && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center p-3">
          <div className="absolute inset-0 bg-[#0F172A]/40 backdrop-blur-sm" onClick={() => setViewingDetails(null)} />
          <div className="relative z-[90] flex max-h-[90dvh] w-full max-w-xl flex-col overflow-hidden rounded-[2rem] border border-white/70 bg-white shadow-2xl">
            <div className="flex items-center justify-between gap-3 border-b border-slate-100 bg-blue-50/30 p-5 sm:p-6 shrink-0">
              <div className="flex items-center gap-3 min-w-0">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#2563EB] text-white shadow-sm">
                  <UtensilsCrossed size={18} />
                </div>
                <div>
                  <h2 className="truncate text-base lg:text-lg font-pmedium tracking-tight text-slate-800">Order Details</h2>
                  <div className="mt-1 flex flex-wrap items-center gap-2">
                    <span className={statusPillClass(viewingDetails.status || 'Placed')}>{viewingDetails.status || 'Placed'}</span>
                    <span className="text-[10px] font-pmedium uppercase tracking-wider text-slate-500">Order #{viewingDetails.orderNumber}</span>
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setViewingDetails(null)}
                className="w-8 h-8 bg-white border border-slate-200 rounded-xl flex items-center justify-center text-slate-400 shadow-sm hover:text-slate-700 hover:bg-slate-50 transition-colors shrink-0"
              ><X size={18} /></button>
            </div>
            <div className="flex-1 overflow-y-auto bg-white p-5 sm:p-6 space-y-5">
              <section>
                <h4 className="mb-3 flex items-center gap-2 border-b border-slate-100 pb-2 text-[10px] font-pmedium uppercase tracking-widest text-slate-500">
                  <Receipt size={14} /> Order Information
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 rounded-2xl border border-slate-100 bg-slate-50/60 p-4">
                  <InfoRow label="Customer" value={viewingDetails.customerName || 'Walk-in'} />
                  <InfoRow label="Table" value={viewingDetails.tableLabel} />
                  <InfoRow label="Waiter" value={viewingDetails.waiterName} />
                  <InfoRow label="Billed" value={dateLabel(viewingDetails.billedAt)} />
                  <InfoRow label="Paid" value={dateLabel(viewingDetails.paidAt)} />
                  {viewingDetails.cancelReason ? <InfoRow label="Cancel Reason" value={viewingDetails.cancelReason} /> : null}
                </div>
              </section>
              <section>
                <h4 className="mb-3 flex items-center gap-2 border-b border-slate-100 pb-2 text-[10px] font-pmedium uppercase tracking-widest text-slate-500">
                  <UtensilsCrossed size={14} /> Items ({viewingDetails.items?.length || 0})
                </h4>
                <div className="rounded-2xl border border-slate-100 bg-slate-50/60 p-4 divide-y divide-slate-200/60">
                  {(viewingDetails.items || []).map((item, index) => (
                    <div key={`${item.menuItemId}-${index}`} className="flex items-center justify-between gap-3 py-2 first:pt-0 last:pb-0">
                      <div className="min-w-0">
                        <p className="truncate text-[12px] font-pmedium text-slate-900">{item.name}</p>
                        <p className="text-[10px] font-pmedium text-slate-500">Qty {item.quantity} × {formatCurrency(item.unitPrice)}</p>
                      </div>
                      <p className="shrink-0 text-[12px] font-pmedium text-slate-900">{formatCurrency(item.lineTotal)}</p>
                    </div>
                  ))}
                  {!viewingDetails.items?.length && <p className="text-[11px] font-pmedium text-slate-400">No items recorded.</p>}
                </div>
              </section>
              <section>
                <h4 className="mb-3 flex items-center gap-2 border-b border-slate-100 pb-2 text-[10px] font-pmedium uppercase tracking-widest text-slate-500">
                  <CreditCard size={14} /> Payment
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 rounded-2xl border border-slate-100 bg-slate-50/60 p-4">
                  <InfoRow label="Subtotal" value={formatCurrency(viewingDetails.subtotal)} />
                  <InfoRow label="Tax" value={formatCurrency(viewingDetails.taxAmount)} />
                  <InfoRow label="Discount" value={formatCurrency(viewingDetails.discountAmount)} />
                  <InfoRow label="Total" value={formatCurrency(viewingDetails.total)} />
                  <InfoRow label="Payment Method" value={viewingDetails.paymentMethod} />
                </div>
              </section>
              {viewingDetails.notes ? (
                <section>
                  <h4 className="mb-3 border-b border-slate-100 pb-2 text-[10px] font-pmedium uppercase tracking-widest text-slate-500">Notes</h4>
                  <p className="rounded-2xl border border-slate-100 bg-slate-50/60 p-4 text-[12px] font-pmedium text-slate-900">{viewingDetails.notes}</p>
                </section>
              ) : null}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
