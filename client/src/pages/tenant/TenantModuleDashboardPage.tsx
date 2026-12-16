import { useEffect, useState } from 'react';
import { useParams } from 'react-router';
import { CalendarCheck, Clock3, HandCoins, Printer, ReceiptIndianRupee, Ticket, type LucideIcon } from 'lucide-react';
import DashboardChartCard from '@/components/page/DashboardChartCard';
import InsightDonutChart from '@/pages/Dashboard/FrontendDashboard/dashboard/InsightDonutChart';
import PageShell from '@/components/page/PageShell';
import HeroBanner from '@/components/page/HeroBanner';
import ModuleGridSection from '@/components/page/ModuleGridSection';
import MetricCardGrid, { type MetricCard } from '@/components/page/MetricCardGrid';
import Skeleton from '@/components/ui/Skeleton';
import meetingRoomBanner from '@/assets/meeting-room-banner.jpg';
import bookingHistoryBanner from '@/assets/module-banners/bookings-management-banner.png';
import printoutsBanner from '@/assets/module-banners/printout-management-banner.webp';
import ticketsBanner from '@/assets/module-banners/ticket-management-banner.webp';
import creditsBanner from '@/assets/module-banners/accounting-finance-banner.png';
import rentBanner from '@/assets/finance-dashboard-banner.webp';
import { getStoredUser, getStoredTenantCompanyId, getStoredTenantCompanyName } from '@/lib/auth-session';
import { getStoredTenantRole, isTenantAdminRole, isTenantManagerRole } from '@/lib/tenant-session';
import { getTenantBookableRooms } from './tenantRooms';
import { getInviteForUser, getLiveBookingStatus, isFutureBooking, isMyBooking, matchesTenantBookingScope } from './tenantBookingScope';
import { getResources } from '@/services/resources';
import { getMeetingRoomBookings } from '@/services/meeting-room-bookings';
import { getPrintoutRequests } from '@/services/printouts';
import { getTickets } from '@/services/tickets';
import { getMyTenantCompany, getMyTenantCompanyCreditRequests, getMyTenantRent } from '@/services/tenant-companies';

type ModuleConfig = {
  title: string;
  description: string;
  pageTitle: string;
  pageDescription: string;
  icon: LucideIcon;
  banner: string;
  color: string;
  chartTitle: string;
  chartDescription: string;
  chartUnit: string;
};

const TENANT_MODULES: Record<string, ModuleConfig> = {
  'meeting-room-booking': {
    title: 'Meeting Rooms',
    description: 'Find a room and reserve time for your team.',
    pageTitle: 'Browse & Book Rooms',
    pageDescription: 'Check room availability, capacity, location and credit cost before booking.',
    icon: CalendarCheck,
    banner: meetingRoomBanner,
    color: '#2563EB',
    chartTitle: 'Bookable rooms by type',
    chartDescription: 'Meeting and conference rooms offered on the booking page. Check the room calendar for your preferred time.',
    chartUnit: 'Rooms',
  },
  'booking-history': {
    title: 'Booking History',
    description: 'Keep track of reservations and invitations.',
    pageTitle: 'All Bookings',
    pageDescription: 'Review upcoming and past meetings, respond to invites, and manage reservations.',
    icon: Clock3,
    banner: bookingHistoryBanner,
    color: '#7C3AED',
    chartTitle: 'Bookings by status',
    chartDescription: 'Status of personal bookings, invitations, and company or department reservations available to your role.',
    chartUnit: 'Bookings',
  },
  printouts: {
    title: 'Printouts',
    description: 'Send documents to the front desk and track their progress.',
    pageTitle: 'Printout Requests',
    pageDescription: 'Create a request, attach documents, and follow its status.',
    icon: Printer,
    banner: printoutsBanner,
    color: '#0EA5E9',
    chartTitle: 'Print requests by status',
    chartDescription: 'See which requests are waiting, being printed, completed, or cancelled.',
    chartUnit: 'Requests',
  },
  tickets: {
    title: 'Tickets',
    description: 'Get help from your Host Panel team.',
    pageTitle: 'Support Tickets',
    pageDescription: 'Raise an issue and follow it through to resolution.',
    icon: Ticket,
    banner: ticketsBanner,
    color: '#F59E0B',
    chartTitle: 'Support tickets by status',
    chartDescription: 'Open, in progress, and resolved tickets in the latest results available to your role.',
    chartUnit: 'Tickets',
  },
  'buy-credits': {
    title: 'Buy Credits',
    description: 'Manage requests for meeting-room credits.',
    pageTitle: 'Credit Requests',
    pageDescription: 'Request credits, submit payment proof, and review previous requests.',
    icon: HandCoins,
    banner: creditsBanner,
    color: '#059669',
    chartTitle: 'Credit requests by stage',
    chartDescription: 'Follow company credit requests through approval, payment, and credit allocation.',
    chartUnit: 'Requests',
  },
  'rent-payments': {
    title: 'Rent Payments',
    description: 'Stay on top of your company rent.',
    pageTitle: 'Payments & History',
    pageDescription: 'Review dues, submit proof of payment, and see paid periods.',
    icon: ReceiptIndianRupee,
    banner: rentBanner,
    color: '#DC2626',
    chartTitle: 'Rent periods by payment status',
    chartDescription: 'See which rent periods are due, awaiting verification, overdue, or paid.',
    chartUnit: 'Periods',
  },
};

const STATUS_COLORS: Record<string, string> = {
  'Meeting Room': '#2563EB',
  'Conference Room': '#7C3AED',
  Booked: '#2563EB',
  Open: '#F59E0B',
  Pending: '#F59E0B',
  'In Progress': '#2563EB',
  Completed: '#059669',
  Cancelled: '#64748B',
  Rejected: '#DC2626',
  Resolved: '#059669',
  Due: '#F59E0B',
  Overdue: '#DC2626',
  Paid: '#059669',
  'Proof Submitted': '#2563EB',
};

function normalize(value: unknown) {
  return String(value ?? '').trim().toLowerCase();
}

function statusKey(value: unknown) {
  return normalize(value).replace(/[_-]+/g, ' ');
}

function statusLabel(value: unknown) {
  const status = statusKey(value);
  return status ? status.replace(/\b[a-z]/g, (letter) => letter.toUpperCase()) : 'Other';
}

function countStatuses(statuses: string[]) {
  const counts = new Map<string, number>();
  statuses.forEach((status) => counts.set(status, (counts.get(status) ?? 0) + 1));
  return Array.from(counts, ([label, count]) => ({ label, count }))
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
}

const TICKET_STATUS_GROUPS: Record<string, string> = {
  new: 'Open',
  pending: 'Open',
  assigned: 'In Progress',
  progress: 'In Progress',
  closed: 'Resolved',
};

const CREDIT_STATUS_GROUPS: Record<string, string> = {
  'pending sales approval': 'Pending Approval',
  'approved awaiting payment': 'Awaiting Payment',
  'invoice generated': 'Credits Added',
  completed: 'Credits Added',
};

export default function TenantModuleDashboardPage() {
  const { moduleId = '' } = useParams();
  if (!Object.prototype.hasOwnProperty.call(TENANT_MODULES, moduleId)) return null;
  return <TenantModuleDashboard key={moduleId} moduleId={moduleId} module={TENANT_MODULES[moduleId]} />;
}

function TenantModuleDashboard({ moduleId, module }: { moduleId: string; module: ModuleConfig }) {
  const insidePage = `/dashboard/tenant/${moduleId}`;
  const [summary, setSummary] = useState<{ cards: MetricCard[]; breakdown: ReturnType<typeof countStatuses> } | null>(null);
  const [loadError, setLoadError] = useState(false);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        let cards: MetricCard[] = [];
        let statuses: string[] = [];
        if (moduleId === 'meeting-room-booking') {
          const user = getStoredUser() || {};
          const companyId = normalize(user.tenantCompanyId || user.workspaceMembership?.tenantCompanyId || getStoredTenantCompanyId());
          const response = await getResources();
          const rooms = getTenantBookableRooms(response?.data?.data?.resources, companyId);
          statuses = rooms.map((room) => room.type);
          cards = [
            { label: 'Bookable Rooms', value: rooms.length, note: 'Rooms offered on the booking page', icon: CalendarCheck, tone: 'blue' },
            { label: 'Floors', value: new Set(rooms.map((room) => room.floor).filter(Boolean)).size, note: 'Floors with bookable rooms', icon: Clock3, tone: 'violet' },
          ];
        } else if (moduleId === 'booking-history') {
          const user = getStoredUser() || {};
          const role = getStoredTenantRole() || 'tenant-employee';
          const company = (await getMyTenantCompany().catch(() => null))?.data?.tenant;
          const workspaceId = String(user.primaryWorkspace || user.workspaceMembership?.workspaceId || user.workspaceId || company?.workspaceId || '');
          if (!workspaceId) throw new Error('Missing workspace');
          const payload = await getMeetingRoomBookings(workspaceId);
          const records: Record<string, any>[] = Array.isArray(payload) ? payload : Array.isArray(payload?.bookings) ? payload.bookings : Array.isArray(payload?.items) ? payload.items : [];
          const companyId = normalize(user.tenantCompanyId || user.workspaceMembership?.tenantCompanyId || getStoredTenantCompanyId());
          const companyName = normalize(user.tenantCompanyName || user.workspaceMembership?.tenantCompanyName || getStoredTenantCompanyName() || company?.companyName);
          const userId = normalize(user.id || user._id || user.recordId);
          const userName = normalize(user.fullName || user.name || user.email);
          const email = normalize(user.email);
          const department = normalize(user.tenantDepartment || user.department || user.workspaceMembership?.tenantDepartment || user.workspaceMembership?.department);
          const bookings = records.filter((booking) => {
            if (!matchesTenantBookingScope(booking, companyId, companyName, userId, userName, email)) return false;
            return isTenantAdminRole(role) || isMyBooking(booking, userId, userName, email) ||
              Boolean(getInviteForUser(booking, userId, email)) ||
              (isTenantManagerRole(role) && department && normalize(booking.department || booking.departmentName) === department);
          });
          statuses = bookings.map(getLiveBookingStatus);
          cards = [
            { label: 'Visible Bookings', value: bookings.length, note: 'Reservations in your scope', icon: Clock3, tone: 'blue' },
            { label: 'Upcoming', value: bookings.filter(isFutureBooking).length, note: 'Meetings ahead', icon: CalendarCheck, tone: 'violet' },
          ];
        } else if (moduleId === 'printouts') {
          const payload: any = await getPrintoutRequests({ includeCancelled: 'true' });
          const requests: any[] = Array.isArray(payload) ? payload : [];
          statuses = requests.map((request) => statusLabel(request.status));
          cards = [
            { label: 'Requests', value: requests.length, note: 'Documents sent to print', icon: Printer, tone: 'blue' },
            { label: 'Pending', value: requests.filter((request) => String(request.status || '').toLowerCase() === 'pending').length, note: 'Waiting for front desk', icon: Clock3, tone: 'amber' },
          ];
        } else if (moduleId === 'tickets') {
          const payload: any = await getTickets({ page: 1, limit: 50 });
          const list: any[] = Array.isArray(payload) ? payload : Array.isArray(payload?.tickets) ? payload.tickets : Array.isArray(payload?.data) ? payload.data : [];
          const user = getStoredUser() || {};
          const role = getStoredTenantRole() || 'tenant-employee';
          const companyId = normalize(user.tenantCompanyId || user.workspaceMembership?.tenantCompanyId || getStoredTenantCompanyId());
          const companyName = normalize(user.tenantCompanyName || user.workspaceMembership?.tenantCompanyName || getStoredTenantCompanyName());
          const userId = normalize(user.id || user._id || user.recordId);
          const userName = normalize(user.fullName || user.name || user.email);
          const department = normalize(user.tenantDepartment || user.department || user.workspaceMembership?.tenantDepartment || user.workspaceMembership?.department);
          const tickets = list.filter((ticket) => {
            const mine = (userId && normalize(ticket.requesterUserId) === userId) || (userName && normalize(ticket.submittedBy) === userName);
            const sameCompany = (companyId && normalize(ticket.tenantCompanyId) === companyId) || (companyName && normalize(ticket.tenantCompanyName) === companyName);
            return mine || (sameCompany && (
              isTenantAdminRole(role) ||
              (isTenantManagerRole(role) && department && normalize(ticket.submittedByDept) === department)
            ));
          });
          statuses = tickets.map((ticket) => TICKET_STATUS_GROUPS[statusKey(ticket.status)] || statusLabel(ticket.status));
          cards = [
            { label: 'Visible Tickets', value: tickets.length, note: 'Latest tickets in your scope', icon: Ticket, tone: 'blue' },
            { label: 'Open', value: statuses.filter((status) => status === 'Open').length, note: 'Waiting for action', icon: Clock3, tone: 'amber' },
          ];
        } else if (moduleId === 'buy-credits') {
          const response: any = await getMyTenantCompanyCreditRequests();
          const payload = response?.data?.data || response?.data || {};
          const requests: any[] = Array.isArray(payload.creditRequests) ? payload.creditRequests : [];
          statuses = requests.map((request) => CREDIT_STATUS_GROUPS[statusKey(request.status)] || statusLabel(request.status));
          cards = [
            { label: 'Credit Requests', value: requests.length, note: 'Requests from your company', icon: HandCoins, tone: 'blue' },
            { label: 'Pending', value: requests.filter((request) => String(request.status || '').toLowerCase().includes('pending')).length, note: 'Waiting for approval', icon: Clock3, tone: 'amber' },
          ];
        } else if (moduleId === 'rent-payments') {
          const response: any = await getMyTenantRent();
          const payload = response?.data?.data || response?.data || {};
          const records: any[] = Array.isArray(payload.rentRecords) ? payload.rentRecords : [];
          statuses = records.map((record) => statusKey(record.status) === 'due' && record.isOverdue ? 'Overdue' : statusLabel(record.status));
          cards = [
            { label: 'Rent Periods', value: records.length, note: 'Periods on your account', icon: ReceiptIndianRupee, tone: 'blue' },
            { label: 'Outstanding', value: records.filter((record) => String(record.status || '').toLowerCase() !== 'paid').length, note: 'Awaiting payment or verification', icon: Clock3, tone: 'amber' },
          ];
        }
        if (active) setSummary({ cards, breakdown: countStatuses(statuses) });
      } catch {
        if (active) setLoadError(true);
      }
    };
    void load();
    return () => { active = false; };
  }, [moduleId]);

  const Icon = module.icon;
  const breakdown = summary?.breakdown ?? [];

  return (
    <PageShell>
      <HeroBanner
        tourId={`tenant-${moduleId}-dashboard-header`}
        image={module.banner}
        titlePrimary={module.title}
        titleAccent="Dashboard"
        description={module.description}
        tags={['Tenant workspace']}
      />
      {loadError ? (
        <p role="status" data-tour={`tenant-${moduleId}-dashboard-summary-error`} className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-[11px] text-amber-800">
          The latest summary is unavailable. You can still open {module.pageTitle}.
        </p>
      ) : summary ? (
        <MetricCardGrid tourId={`tenant-${moduleId}-dashboard-overview`} cards={summary.cards} columns={2} />
      ) : (
        <div aria-busy="true" aria-label={`Loading ${module.title} summary`} className="grid gap-3 sm:grid-cols-2">
          <Skeleton className="h-28 rounded-2xl" />
          <Skeleton className="h-28 rounded-2xl" />
        </div>
      )}
      <ModuleGridSection
        tourId={`tenant-${moduleId}-dashboard-modules`}
        title={`${module.title} pages`}
        items={[{
          icon: <Icon size={19} />,
          title: module.pageTitle,
          route: insidePage,
          description: module.pageDescription,
          color: module.color,
        }]}
      />
      {summary && (
        <>
          <DashboardChartCard
            tourId={`tenant-${moduleId}-dashboard-chart`}
            title={module.chartTitle}
            description={module.chartDescription}
          >
            {breakdown.length ? (
              <div className="mx-auto max-w-2xl">
                <InsightDonutChart
                  centerLabel={module.chartUnit}
                  labels={breakdown.map(({ label }) => label)}
                  series={breakdown.map(({ count }) => count)}
                  colors={breakdown.map(({ label }, index) => STATUS_COLORS[label] ?? [module.color, '#2563EB', '#D97706', '#0891B2', '#7C3AED'][index % 5])}
                  wrapLabels
                />
              </div>
            ) : (
              <p className="flex min-h-48 items-center justify-center text-slate-500">No {module.chartUnit.toLowerCase()} to chart yet.</p>
            )}
          </DashboardChartCard>
          {breakdown.length > 0 && (
            <section data-tour={`tenant-${moduleId}-dashboard-details`} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <h2 className="text-sm font-pmedium text-[#1E3D73]">{moduleId === 'meeting-room-booking' ? 'Room type details' : 'Status details'}</h2>
              <dl className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {breakdown.map(({ label, count }) => (
                  <div key={label} className="flex items-center justify-between gap-3 rounded-xl bg-slate-50 px-4 py-3">
                    <dt className="text-slate-600">{label}</dt>
                    <dd className="tabular-nums text-slate-900">{count}</dd>
                  </div>
                ))}
              </dl>
            </section>
          )}
        </>
      )}
    </PageShell>
  );
}
