import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Bed, Building2, Eye, History, Home, Ticket, UtensilsCrossed, X } from 'lucide-react';
import PageShell from '@/components/page/PageShell';
import ModuleHeader from '@/components/page/ModuleHeader';
import MetricCardGrid, { type MetricCard, type MetricTone } from '@/components/page/MetricCardGrid';
import DataTable from '@/components/page/DataTable';
import FilterSelect from '@/components/page/FilterSelect';
import UnitScopeSelector, { useUnitScopeOptions, type UnitScope } from '@/components/UnitScopeSelector';
import { isFounderScopeRole } from '@/utils/unitScopeReads';
import { BookingsSkeleton } from '@/components/ui/Skeleton';
import { statusPillClass } from '@/lib/status-pill';
import useModuleAccessMap from '@/hooks/useModuleAccessMap';
import useWorkspacePreferences from '@/hooks/useWorkspacePreferences';
import { formatWorkspaceCurrency } from '@/lib/workspaceLocalization';
import { getStoredUser } from '@/lib/auth-session';
import { getMeetingRoomBookings } from '@/services/meeting-room-bookings';
import { getRoomBookings } from '@/services/roomStays';
import { getCafeOrders } from '@/services/cafe';
import { getDayPassBookings } from '@/services/day-passes';

type HistoryRow = {
  id: string;
  vertical: 'Meeting Rooms' | 'Hostel' | 'Co-living' | 'Cafe' | 'Day Pass';
  title: string;
  date: string;
  status: string;
  total: number;
};

const VERTICAL_ICON: Record<HistoryRow['vertical'], typeof Building2> = {
  'Meeting Rooms': Building2,
  Hostel: Bed,
  'Co-living': Home,
  Cafe: UtensilsCrossed,
  'Day Pass': Ticket,
};

const VERTICAL_TONE: Record<HistoryRow['vertical'], MetricTone> = {
  'Meeting Rooms': 'blue',
  Hostel: 'cyan',
  'Co-living': 'violet',
  Cafe: 'amber',
  'Day Pass': 'emerald',
};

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

export default function AllBookingHistoryPage() {
  const { hasModuleAccess, workspacePlan } = useModuleAccessMap();
  const workspacePreferences = useWorkspacePreferences();
  const [isLoading, setIsLoading] = useState(true);
  const [rows, setRows] = useState<HistoryRow[]>([]);
  const [verticalFilter, setVerticalFilter] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [viewingDetails, setViewingDetails] = useState<HistoryRow | null>(null);

  const [unitScope, setUnitScope] = useState<UnitScope>('current');
  const { units: accessibleUnits, activeUnitId } = useUnitScopeOptions();
  const isFounder = isFounderScopeRole();
  const scopeParam = isFounder && unitScope !== 'current' ? unitScope : undefined;
  const scoped = scopeParam ? { unitScope: scopeParam } : {};

  const showHostel = hasModuleAccess('hostel-booking');
  const showCoLiving = hasModuleAccess('room-booking');
  const showCafe = hasModuleAccess('cafe-orders');
  // Day Pass is locked on Basic (same gate VisitorManagement uses), not a
  // separate moduleId.
  const showDayPass = workspacePlan !== 'basic';

  useEffect(() => {
    let cancelled = false;
    setIsLoading(true);
    const storedUser = getStoredUser();
    const dashboardWorkspaceId = String(
      storedUser?.workspaceMembership?.workspaceId ||
        storedUser?.workspaceMembership?.workspace ||
        storedUser?.primaryWorkspace ||
        storedUser?.workspace?.id ||
        storedUser?.workspaceId ||
        '',
    );
    const now = Date.now();

    Promise.allSettled([
      scopeParam
        ? getMeetingRoomBookings({ unitScope: scopeParam })
        : dashboardWorkspaceId
          ? getMeetingRoomBookings(dashboardWorkspaceId)
          : Promise.resolve(null),
      showHostel ? getRoomBookings({ scope: 'history', roomType: 'Dorm', ...scoped }) : Promise.resolve(null),
      showCoLiving ? getRoomBookings({ scope: 'history', roomType: 'Room', ...scoped }) : Promise.resolve(null),
      showCafe ? getCafeOrders({ scope: 'history', ...scoped }) : Promise.resolve(null),
      // shortcut: day-pass-bookings has no unitScope param yet, so this always
      // reads the current workspace even when a founder picks another unit.
      showDayPass ? getDayPassBookings({}) : Promise.resolve(null),
    ]).then(([meetingResult, hostelResult, coLivingResult, cafeResult, dayPassResult]) => {
      if (cancelled) return;
      const combined: HistoryRow[] = [];

      if (meetingResult.status === 'fulfilled' && meetingResult.value) {
        const bookings: any[] = (meetingResult.value as any)?.bookings ?? [];
        bookings
          .filter((b) => String(b.status || '').toLowerCase() !== 'cancelled' && (new Date(b.end || b.date || 0).getTime() < now || String(b.status || '').toLowerCase() === 'completed'))
          .forEach((b) => combined.push({
            id: String(b._id || b.id),
            vertical: 'Meeting Rooms',
            title: b.purpose || `Meeting in ${b.roomName || 'room'}`,
            date: b.date || b.startDate || b.createdAt || '',
            status: b.status || 'Completed',
            total: Number(b.totalAmount || 0),
          }));
      }
      if (showHostel && hostelResult.status === 'fulfilled') {
        unwrapList<any>(hostelResult.value).forEach((row) => combined.push({
          id: String(row._id), vertical: 'Hostel', title: row.guestName || 'Guest', date: row.checkOut || row.checkIn || '', status: row.status || 'Checked-out', total: Number(row.total || 0),
        }));
      }
      if (showCoLiving && coLivingResult.status === 'fulfilled') {
        unwrapList<any>(coLivingResult.value).forEach((row) => combined.push({
          id: String(row._id), vertical: 'Co-living', title: row.guestName || 'Guest', date: row.checkOut || row.checkIn || '', status: row.status || 'Checked-out', total: Number(row.total || 0),
        }));
      }
      if (showCafe && cafeResult.status === 'fulfilled') {
        unwrapList<any>(cafeResult.value).forEach((row) => combined.push({
          id: String(row._id), vertical: 'Cafe', title: row.customerName || row.tableLabel || `Order #${row.orderNumber}`, date: row.paidAt || row.billedAt || row.createdAt || '', status: row.status || 'Paid', total: Number(row.total || 0),
        }));
      }
      if (showDayPass && dayPassResult.status === 'fulfilled' && dayPassResult.value) {
        const passes: any[] = (dayPassResult.value as any)?.bookings ?? [];
        passes
          .filter((p) => p.paymentStatus === 'Paid' || p.status === 'Completed')
          .forEach((p) => combined.push({
            id: String(p._id), vertical: 'Day Pass', title: p.guestName || p.bookingCode || 'Guest', date: p.checkedOutAt || p.date || p.createdAt || '', status: p.status || 'Paid', total: Number(p.totalAmount || 0),
          }));
      }

      combined.sort((a, b) => new Date(b.date || 0).getTime() - new Date(a.date || 0).getTime());
      setRows(combined);
      setIsLoading(false);
    });
    return () => { cancelled = true; };
  }, [showHostel, showCoLiving, showCafe, showDayPass, unitScope, isFounder, accessibleUnits.length, activeUnitId]);

  const formatCurrency = (value: unknown) =>
    formatWorkspaceCurrency(Number(value || 0), workspacePreferences.currency, { maximumFractionDigits: 0 });

  const verticalOptions = ['All', 'Meeting Rooms', ...(showHostel ? ['Hostel'] : []), ...(showCoLiving ? ['Co-living'] : []), ...(showCafe ? ['Cafe'] : []), ...(showDayPass ? ['Day Pass'] : [])];

  const displayedRows = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return rows.filter((row) => {
      const matchesVertical = verticalFilter === 'All' || row.vertical === verticalFilter;
      const matchesSearch = !query || row.title.toLowerCase().includes(query);
      return matchesVertical && matchesSearch;
    });
  }, [rows, verticalFilter, searchQuery]);

  const summaryCards: MetricCard[] = verticalOptions.filter((v) => v !== 'All').map((vertical) => {
    const key = vertical as HistoryRow['vertical'];
    return {
      label: vertical,
      value: rows.filter((row) => row.vertical === vertical).length,
      note: 'Completed records on file',
      icon: VERTICAL_ICON[key],
      tone: VERTICAL_TONE[key],
    };
  });

  return (
    <>
    <PageShell>
        <ModuleHeader
          tourId="admin-booking-history-header"
          icon={History}
          title="All Booking History"
          subtitle="Every vertical's completed, checked-out, or paid records in one list."
          actions={
            isFounder ? (
              <div data-tour="admin-booking-history-unit-scope">
                <UnitScopeSelector value={unitScope} onChange={setUnitScope} allowAllUnits={false} />
              </div>
            ) : undefined
          }
        />

        <MetricCardGrid tourId="admin-booking-history-summary" columns={4} cards={summaryCards} />

        {isLoading ? (
          <div className="rounded-2xl border border-slate-100 bg-white p-4 shadow-sm"><BookingsSkeleton /></div>
        ) : (
          <DataTable
            tableTourId="admin-booking-history-table"
            rowActionsTourId="admin-booking-history-row-actions"
            searchTourId="admin-booking-history-search"
            rows={displayedRows.slice(0, 200)}
            rowKey={(row) => `${row.vertical}-${row.id}`}
            searchValue={searchQuery}
            onSearchChange={setSearchQuery}
            searchPlaceholder="Search by name..."
            emptyIcon={History}
            emptyText="No booking history found."
            filters={
              <FilterSelect
                data-tour="admin-booking-history-filters"
                aria-label="Filter by vertical"
                value={verticalFilter}
                onChange={(e) => setVerticalFilter(e.target.value)}
              >
                {verticalOptions.map((vertical) => (
                  <option key={vertical} value={vertical}>{vertical}</option>
                ))}
              </FilterSelect>
            }
            columns={[
              { key: 'vertical', header: 'Vertical', render: (row) => { const Icon = VERTICAL_ICON[row.vertical]; return <span className="inline-flex items-center gap-1.5"><Icon size={12} className="text-slate-400" /> {row.vertical}</span>; } },
              { key: 'details', header: 'Details', render: (row) => <span className="text-slate-900">{row.title}</span> },
              { key: 'date', header: 'Date', render: (row) => dateLabel(row.date) },
              { key: 'status', header: 'Status', render: (row) => <span className={statusPillClass(row.status)}>{row.status}</span> },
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
                  {(() => { const Icon = VERTICAL_ICON[viewingDetails.vertical]; return <Icon size={18} />; })()}
                </div>
                <div>
                  <h2 className="truncate text-base lg:text-lg font-pmedium tracking-tight text-slate-800">Record Details</h2>
                  <div className="mt-1 flex flex-wrap items-center gap-2">
                    <span className={statusPillClass(viewingDetails.status)}>{viewingDetails.status}</span>
                    <span className="text-[10px] font-pmedium uppercase tracking-wider text-slate-500">{viewingDetails.vertical}</span>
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
                <h4 className="mb-3 border-b border-slate-100 pb-2 text-[10px] font-pmedium uppercase tracking-widest text-slate-500">Record Information</h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 rounded-2xl border border-slate-100 bg-slate-50/60 p-4">
                  <InfoRow label="Vertical" value={viewingDetails.vertical} />
                  <InfoRow label="Details" value={viewingDetails.title} />
                  <InfoRow label="Date" value={dateLabel(viewingDetails.date)} />
                  <InfoRow label="Status" value={viewingDetails.status} />
                  <InfoRow label="Total" value={formatCurrency(viewingDetails.total)} />
                </div>
              </section>
              <p className="text-[11px] font-pmedium text-slate-400">
                Open {viewingDetails.vertical} Bookings for the complete record with all fields.
              </p>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
