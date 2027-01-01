import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Bed, Calendar, CheckCircle2, Clock, Eye, LogIn, LogOut, Users, X } from 'lucide-react';
import PageShell from '@/components/page/PageShell';
import ModuleHeader from '@/components/page/ModuleHeader';
import MetricCardGrid, { type MetricCard } from '@/components/page/MetricCardGrid';
import DataTable from '@/components/page/DataTable';
import FilterSelect from '@/components/page/FilterSelect';
import { BookingsSkeleton } from '@/components/ui/Skeleton';
import { statusPillClass } from '@/lib/status-pill';
import useWorkspacePreferences from '@/hooks/useWorkspacePreferences';
import { formatWorkspaceCurrency, getWorkspaceDateKey } from '@/lib/workspaceLocalization';
import { getRoomBookings, type GuestRoomType, type RoomStayBooking } from '@/services/roomStays';
import UnitScopeSelector, { useUnitScopeOptions, type UnitScope } from '@/components/UnitScopeSelector';
import { isFounderScopeRole } from '@/utils/unitScopeReads';

const STATUS_OPTIONS = ['All', 'Booked', 'Checked-in', 'Checked-out', 'Cancelled'];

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

export default function VerticalRoomBookingsPage({
  roomType,
  title,
  noun,
}: {
  roomType: GuestRoomType;
  title: string;
  noun: string;
}) {
  const workspacePreferences = useWorkspacePreferences();
  const [activeScope, setActiveScope] = useState<'open' | 'history'>('open');
  const [statusFilter, setStatusFilter] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [rows, setRows] = useState<RoomStayBooking[]>([]);
  const [viewingDetails, setViewingDetails] = useState<RoomStayBooking | null>(null);
  const [unitScope, setUnitScope] = useState<UnitScope>('current');
  const { units: accessibleUnits, activeUnitId } = useUnitScopeOptions();
  const isFounder = isFounderScopeRole();
  const scoped = isFounder && unitScope !== 'current' ? { unitScope } : {};

  useEffect(() => {
    let cancelled = false;
    setIsLoading(true);
    getRoomBookings({ scope: activeScope, roomType, ...scoped })
      .then((response) => { if (!cancelled) setRows(unwrapList<RoomStayBooking>(response)); })
      .catch(() => { if (!cancelled) setRows([]); })
      .finally(() => { if (!cancelled) setIsLoading(false); });
    return () => { cancelled = true; };
  }, [activeScope, roomType, unitScope, isFounder, accessibleUnits.length, activeUnitId]);

  const formatCurrency = (value: unknown) =>
    formatWorkspaceCurrency(Number(value || 0), workspacePreferences.currency, { maximumFractionDigits: 0 });

  const todayKey = getWorkspaceDateKey(new Date(), workspacePreferences.timezone);
  const totalValue = rows.reduce((sum, row) => sum + Number(row.total || 0), 0);

  // Each tab gets cards that actually mean something for it — "today's
  // check-ins" is meaningless once you're looking at history.
  const statCards: MetricCard[] = activeScope === 'history'
    ? [
        { label: 'Total records', value: rows.length, note: 'Every record in this history', icon: Bed, tone: 'slate' },
        { label: 'Checked out', value: rows.filter((row) => row.status === 'Checked-out').length, note: 'Completed stays', icon: LogOut, tone: 'blue' },
        { label: 'Cancelled', value: rows.filter((row) => row.status === 'Cancelled').length, note: 'Cancelled before check-out', icon: LogIn, tone: 'rose' },
        { label: 'Total value', value: formatCurrency(totalValue), note: 'Combined value of these records', icon: Users, tone: 'amber' },
      ]
    : [
        { label: 'Open bookings', value: rows.length, note: 'Currently live bookings', icon: Bed, tone: 'slate' },
        { label: "Today's check-ins", value: rows.filter((row) => getWorkspaceDateKey(row.checkIn, workspacePreferences.timezone) === todayKey).length, note: 'Arriving today', icon: LogIn, tone: 'blue' },
        { label: "Today's check-outs", value: rows.filter((row) => getWorkspaceDateKey(row.checkOut, workspacePreferences.timezone) === todayKey).length, note: 'Leaving today', icon: LogOut, tone: 'emerald' },
        { label: 'Open value', value: formatCurrency(totalValue), note: 'Combined value of open bookings', icon: Users, tone: 'amber' },
      ];

  const displayedRows = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return rows.filter((row) => {
      const matchesStatus = statusFilter === 'All' || row.status === statusFilter;
      const matchesSearch = !query || String(row.guestName || '').toLowerCase().includes(query) || String(row.guestPhone || '').includes(query);
      return matchesStatus && matchesSearch;
    });
  }, [rows, statusFilter, searchQuery]);

  return (
    <>
    <PageShell>
        <ModuleHeader
          tourId="admin-vertical-room-bookings-header"
          icon={Bed}
          title={title}
          subtitle={`View ${noun.toLowerCase()} bookings and their history in one place.`}
          actions={
            isFounder ? (
              <div data-tour="admin-vertical-room-bookings-unit-scope">
                <UnitScopeSelector value={unitScope} onChange={setUnitScope} allowAllUnits={false} />
              </div>
            ) : undefined
          }
        />

        <div data-tour="admin-vertical-room-bookings-tabs" data-active-tab={activeScope} className="tab-strip flex flex-wrap gap-1.5 rounded-2xl border border-slate-100 bg-white p-1 shadow-sm">
          {([
            { key: 'open' as const, label: `${title}` },
            { key: 'history' as const, label: 'Booking History' },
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

        <MetricCardGrid tourId="admin-vertical-room-bookings-summary" columns={4} cards={statCards} />

        {isLoading ? (
          <div className="rounded-2xl border border-slate-100 bg-white p-4 shadow-sm"><BookingsSkeleton /></div>
        ) : (
          <DataTable
            tableTourId="admin-vertical-room-bookings-table"
            rowActionsTourId="admin-vertical-room-bookings-row-actions"
            searchTourId="admin-vertical-room-bookings-search"
            rows={displayedRows}
            rowKey={(row) => row._id}
            searchValue={searchQuery}
            onSearchChange={setSearchQuery}
            searchPlaceholder="Search by guest name or phone..."
            emptyIcon={CheckCircle2}
            emptyText={`No ${activeScope === 'history' ? 'past' : 'open'} ${noun.toLowerCase()} bookings found.`}
            emptyAction={rows.length === 0 ? { label: `Open ${noun} Booking`, to: `/common-modules/${roomType === 'Dorm' ? 'hostel' : 'room'}-booking/list` } : undefined}
            filters={
              <FilterSelect
                data-tour="admin-vertical-room-bookings-status-filters"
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
              {
                key: 'guest',
                header: 'Guest',
                render: (row) => (
                  <>
                    {row.guestName || 'Guest'}
                    {row.guestPhone ? <span className="block text-[10px] text-slate-400">{row.guestPhone}</span> : null}
                  </>
                ),
              },
              { key: 'checkIn', header: 'Check-in', render: (row) => <span className="flex items-center gap-1"><Calendar size={11} className="text-slate-400" /> {dateLabel(row.checkIn)}</span> },
              { key: 'checkOut', header: 'Check-out', render: (row) => <span className="flex items-center gap-1"><Clock size={11} className="text-slate-400" /> {dateLabel(row.checkOut)}</span> },
              { key: 'nights', header: 'Nights', render: (row) => row.nights ?? '—' },
              { key: 'status', header: 'Status', render: (row) => <span className={statusPillClass(row.status || 'Booked')}>{row.status || 'Booked'}</span> },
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
                  <Bed size={18} />
                </div>
                <div>
                  <h2 className="truncate text-base lg:text-lg font-pmedium tracking-tight text-slate-800">Booking Details</h2>
                  <div className="mt-1 flex flex-wrap items-center gap-2">
                    <span className={statusPillClass(viewingDetails.status || 'Booked')}>{viewingDetails.status || 'Booked'}</span>
                    <span className="text-[10px] font-pmedium uppercase tracking-wider text-slate-500">{noun} #{viewingDetails.bookingNumber}</span>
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
                  <Users size={14} /> Guest Information
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 rounded-2xl border border-slate-100 bg-slate-50/60 p-4">
                  <InfoRow label="Guest Name" value={viewingDetails.guestName} />
                  <InfoRow label="Phone" value={viewingDetails.guestPhone} />
                  <InfoRow label="Email" value={viewingDetails.guestEmail} />
                  <InfoRow label="Gender" value={viewingDetails.guestGender} />
                  <InfoRow label="Nationality" value={viewingDetails.guestNationality} />
                  <InfoRow label="Location" value={[viewingDetails.guestCity, viewingDetails.guestState, viewingDetails.guestCountry].filter(Boolean).join(', ')} />
                  {viewingDetails.additionalGuests?.length ? (
                    <InfoRow label="Additional Guests" value={viewingDetails.additionalGuests.length} />
                  ) : null}
                </div>
              </section>
              <section>
                <h4 className="mb-3 flex items-center gap-2 border-b border-slate-100 pb-2 text-[10px] font-pmedium uppercase tracking-widest text-slate-500">
                  <Calendar size={14} /> Stay Details
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 rounded-2xl border border-slate-100 bg-slate-50/60 p-4">
                  <InfoRow label="Check-in" value={dateLabel(viewingDetails.checkIn)} />
                  <InfoRow label="Check-out" value={dateLabel(viewingDetails.checkOut)} />
                  <InfoRow label="Nights" value={viewingDetails.nights} />
                  <InfoRow label="Beds" value={viewingDetails.bedCount} />
                  <InfoRow label="Booking Source" value={viewingDetails.bookingSource} />
                  {viewingDetails.cancelReason ? <InfoRow label="Cancel Reason" value={viewingDetails.cancelReason} /> : null}
                </div>
              </section>
              <section>
                <h4 className="mb-3 flex items-center gap-2 border-b border-slate-100 pb-2 text-[10px] font-pmedium uppercase tracking-widest text-slate-500">
                  <Bed size={14} /> Payment
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 rounded-2xl border border-slate-100 bg-slate-50/60 p-4">
                  <InfoRow label="Rate / Night" value={formatCurrency(viewingDetails.ratePerNight)} />
                  <InfoRow label="Total" value={formatCurrency(viewingDetails.total)} />
                  <InfoRow label="Amount Paid" value={formatCurrency(viewingDetails.amountPaid)} />
                  <InfoRow label="Payment Method" value={viewingDetails.paymentMethod} />
                  {viewingDetails.securityDepositRequired ? (
                    <InfoRow label="Security Deposit" value={formatCurrency(viewingDetails.securityDepositAmount)} />
                  ) : null}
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
