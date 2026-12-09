import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Navigate, useParams } from 'react-router-dom';
import { Banknote, Calendar, Clock, ExternalLink } from 'lucide-react';
import PageFrame from '@/components/Pages/PageFrame';
import DataTable from '@/components/page/DataTable';
import MetricCardGrid from '@/components/page/MetricCardGrid';
import ModuleHeader from '@/components/page/ModuleHeader';
import UnitScopeSelector, { type UnitScope } from '@/components/UnitScopeSelector';
import { getStoredUser } from '@/lib/auth-session';
import { formatWorkspaceCurrency } from '@/lib/workspaceLocalization';
import { getBookingPayoutRevenue, type BookingPayoutRevenue as PayoutRow } from '@/services/finance';
import { isFounderFinanceRole } from './FinanceManagementWorkspaceDashboard';

const bookingsPath = '/department-accesses/finance-department/billing-payments/bookings';
export const bookingRevenueSections = [
  { slug: '', type: 'MeetingRoom', label: 'Meeting Rooms' },
  { slug: 'hostel', type: 'Hostel', label: 'Hostel' },
  { slug: 'coliving', type: 'CoLiving', label: 'Co-Living' },
  { slug: 'cafe', type: 'Cafe', label: 'Café' },
  { slug: 'day-pass', type: 'DayPass', label: 'Day Pass' },
] as const;

const formatMoney = (amount: number, currency: string) =>
  formatWorkspaceCurrency(amount, currency, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

function formatTotals(rows: PayoutRow[]) {
  const amounts = new Map<string, number>();
  rows.forEach(({ amount, currency }) => amounts.set(currency, (amounts.get(currency) ?? 0) + amount));
  return [...amounts].map(([currency, amount]) => `${formatMoney(amount, currency)} ${currency}`).join(' · ') || '—';
}

export function BookingPayoutRevenue({
  bookingType,
  workspaceId,
}: {
  bookingType: (typeof bookingRevenueSections)[number]['type'];
  workspaceId?: string;
}) {
  const user = getStoredUser();
  const activeWorkspace = user?.workspaceMembership?.workspace || user?.primaryWorkspace || user?.workspaceId;
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('All');
  const payouts = useQuery({
    queryKey: ['financeBookingPayoutRevenue', user?._id, workspaceId || activeWorkspace],
    queryFn: () => getBookingPayoutRevenue(workspaceId),
  });
  const serviceRows = (payouts.data ?? []).filter((row) => row.bookingType === bookingType);
  const received = serviceRows.filter((row) => row.status === 'Paid');
  const awaiting = serviceRows.filter((row) => row.status === 'Requested');
  const query = search.trim().toLowerCase();
  const rows = serviceRows.filter((row) =>
    (status === 'All' || row.status === status) &&
    [row.bookingCode, row.guestName, row.resourceName].some((value) => value?.toLowerCase().includes(query)),
  );

  return (
    <section className="flex flex-col gap-3" aria-label="WoNo payouts">
      <h2 className="text-sm font-pmedium text-slate-900">WoNo Payouts</h2>
      {payouts.isError && (
        <div role="alert" className="flex items-center gap-3 text-xs text-rose-700">
          Could not load WoNo payouts.
          <button type="button" onClick={() => void payouts.refetch()} className="underline">Retry</button>
        </div>
      )}
      <MetricCardGrid columns={2} cards={[
        { label: 'Received from WoNo', value: formatTotals(received), note: 'Net paid to the host', icon: Banknote, tone: 'emerald' },
        { label: 'Awaiting WoNo payout', value: formatTotals(awaiting), note: 'Net amount on submitted invoices', icon: Clock, tone: 'amber' },
      ]} />
      <DataTable
        rows={rows}
        rowKey={(row) => row.id}
        loading={payouts.isLoading}
        pageSize={15}
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search booking, guest or resource"
        emptyText={payouts.isError ? 'Payout data unavailable.' : 'No payout bookings found.'}
        filters={
          <select aria-label="Payout status" value={status} onChange={(event) => setStatus(event.target.value)} className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs">
            <option value="All">All payout statuses</option>
            <option value="Paid">Received</option>
            <option value="Requested">Awaiting payout</option>
          </select>
        }
        columns={[
          { key: 'booking', header: 'Booking', render: (row) => row.bookingCode },
          { key: 'guest', header: 'Guest', render: (row) => row.guestName || '—' },
          { key: 'resource', header: 'Resource', render: (row) => row.resourceName || '—' },
          { key: 'amount', header: 'Net Amount', render: (row) => formatMoney(row.amount, row.currency) },
          { key: 'status', header: 'Payout Status', render: (row) => row.status === 'Paid' ? 'Received' : 'Awaiting payout' },
          { key: 'requestedAt', header: 'Requested On', render: (row) => new Date(row.requestedAt).toLocaleDateString() },
          { key: 'paidAt', header: 'Received On', render: (row) => row.paidAt ? new Date(row.paidAt).toLocaleDateString() : '—' },
        ]}
        actions={(row) => row.invoicePdfUrl && (
          <a href={row.invoicePdfUrl} target="_blank" rel="noopener noreferrer" aria-label={`View payout invoice for ${row.bookingCode}`}>
            <ExternalLink size={14} />
          </a>
        )}
      />
    </section>
  );
}

export function BookingPayoutRevenuePage() {
  const { service } = useParams();
  const [unitScope, setUnitScope] = useState<UnitScope>('current');
  const user = getStoredUser();
  const isFounder = isFounderFinanceRole(user?.workspaceMembership?.role || user?.role);
  const section = bookingRevenueSections.find(({ slug }) => slug === service);
  if (!section) return <Navigate to={bookingsPath} replace />;

  return (
    <PageFrame>
      <div className="flex flex-col gap-4">
        <ModuleHeader
          icon={Calendar}
          title={`${section.label} Revenue`}
          subtitle="Track the net amount WoNo owes or has paid for website bookings."
          actions={isFounder && <UnitScopeSelector value={unitScope} onChange={setUnitScope} allowAllUnits={false} />}
        />
        <BookingPayoutRevenue key={section.type} bookingType={section.type} workspaceId={isFounder && unitScope !== 'current' ? unitScope : undefined} />
      </div>
    </PageFrame>
  );
}
