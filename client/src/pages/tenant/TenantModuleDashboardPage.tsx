import { useEffect, useState } from 'react';
import { useParams } from 'react-router';
import {
  Activity, AlertCircle, Building2, CalendarCheck, CalendarDays, CheckCircle2, Clock3,
  DoorOpen, HandCoins, Mail, Printer, ReceiptIndianRupee, Ticket, Users, Wallet, XCircle,
  type LucideIcon,
} from 'lucide-react';
import type { ApexOptions } from 'apexcharts';
import ReactApexChart from 'react-apexcharts';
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
import useAuth from '@/hooks/useAuth';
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
  barTitle: string;
  barDescription: string;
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
    barTitle: 'Rooms by floor',
    barDescription: 'Compare how many bookable rooms are listed on each floor.',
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
    barTitle: 'Booking activity',
    barDescription: 'Reservations by scheduled meeting month over the last six calendar months.',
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
    barTitle: 'Print request activity',
    barDescription: 'Requests submitted each month over the last six calendar months.',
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
    chartDescription: 'Open, in progress, and resolved tickets in the latest results available to your role, up to 50 tickets.',
    chartUnit: 'Tickets',
    barTitle: 'Ticket activity',
    barDescription: 'When tickets in the latest results were raised over the last six calendar months.',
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
    barTitle: 'Credit request activity',
    barDescription: 'Credit requests created each month over the last six calendar months.',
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
    barTitle: 'Rent by billing month',
    barDescription: 'Paid and outstanding rent periods over the last six calendar months.',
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
  'Pending Approval': '#F59E0B',
  'Awaiting Payment': '#7C3AED',
  'Payment Submitted': '#2563EB',
  'Credits Added': '#059669',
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

type BarData = {
  labels: string[];
  series: { name: string; data: number[] }[];
};

function monthlyActivity(...groups: { name: string; dates: (string | undefined)[] }[]): BarData {
  const now = new Date();
  const months = Array.from({ length: 6 }, (_, index) => new Date(now.getFullYear(), now.getMonth() - 5 + index, 1));
  const keys = months.map((month) => `${month.getFullYear()}-${String(month.getMonth() + 1).padStart(2, '0')}`);
  return {
    labels: months.map((month) => month.toLocaleDateString('en', { month: 'short', year: '2-digit' })),
    series: groups.map(({ name, dates }) => {
      const counts = new Map<string, number>();
      for (const date of dates) {
        if (!date || !/^\d{4}-\d{2}(?:$|-)/.test(date)) continue;
        const key = date.slice(0, 7);
        counts.set(key, (counts.get(key) ?? 0) + 1);
      }
      return { name, data: keys.map((key) => counts.get(key) ?? 0) };
    }),
  };
}

function TenantBarChart({ data: { labels, series }, color, horizontal }: { data: BarData; color: string; horizontal: boolean }) {
  const maxValue = Math.max(0, ...series.flatMap(({ data }) => data));
  if (!maxValue) {
    return <p className="flex min-h-[290px] items-center justify-center text-[11px] text-slate-500">No records to chart yet.</p>;
  }

  const countAxis = { min: 0, decimalsInFloat: 0, ...(maxValue <= 5 && { max: maxValue, tickAmount: maxValue }) };
  const options: ApexOptions = {
    chart: { fontFamily: 'inherit', toolbar: { show: false } },
    colors: [color, '#64748B'],
    dataLabels: { enabled: false },
    grid: { borderColor: '#E2E8F0', strokeDashArray: 4 },
    legend: { position: 'bottom' },
    plotOptions: { bar: { horizontal, borderRadius: 4, columnWidth: '48%', barHeight: '55%' } },
    xaxis: { categories: labels, ...(horizontal && countAxis) },
    yaxis: horizontal ? {} : countAxis,
  };

  return (
    <>
      <ReactApexChart type="bar" height={horizontal ? Math.max(290, labels.length * 30 + 50) : 290} options={options} series={series} />
      <ul className="sr-only">
        {labels.map((label, index) => (
          <li key={label}>{label}: {series.map(({ name, data }) => `${data[index]} ${name.toLowerCase()}`).join(', ')}</li>
        ))}
      </ul>
    </>
  );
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
  completed: 'Credits Added',
};

export default function TenantModuleDashboardPage() {
  const { moduleId = '' } = useParams();
  if (!Object.prototype.hasOwnProperty.call(TENANT_MODULES, moduleId)) return null;
  return <TenantModuleDashboard key={moduleId} moduleId={moduleId} module={TENANT_MODULES[moduleId]} />;
}

function TenantModuleDashboard({ moduleId, module }: { moduleId: string; module: ModuleConfig }) {
  const insidePage = `/dashboard/tenant/${moduleId}`;
  const { auth } = useAuth();
  // auth.user.tenantRole reflects the server's current role; the stored
  // value only ever gets set once, at login, so it goes stale after any
  // later role change (e.g. Change Admin) until the user logs out and back in.
  const liveTenantRole = String(auth?.user?.tenantRole || '');
  const [summary, setSummary] = useState<{ cards: MetricCard[]; breakdown: ReturnType<typeof countStatuses>; barData: BarData } | null>(null);
  const [loadError, setLoadError] = useState(false);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        let cards: MetricCard[] = [];
        let statuses: string[] = [];
        let barData: BarData = { labels: [], series: [] };
        const count = (status: string) => statuses.filter((entry) => entry === status).length;
        if (moduleId === 'meeting-room-booking') {
          const user = getStoredUser() || {};
          const companyId = normalize(user.tenantCompanyId || user.workspaceMembership?.tenantCompanyId || getStoredTenantCompanyId());
          const response = await getResources();
          const rooms = getTenantBookableRooms(response?.data?.data?.resources, companyId);
          statuses = rooms.map((room) => room.type);
          const floors = countStatuses(rooms.map((room) => room.floor || 'Unspecified'))
            .sort((a, b) => a.label.localeCompare(b.label, undefined, { numeric: true }));
          const capacities = rooms.map((room) => room.capacity).filter((capacity) => Number.isFinite(capacity) && capacity > 0);
          cards = [
            { label: 'Bookable Rooms', value: rooms.length, note: 'Rooms offered on the booking page', icon: CalendarCheck, tone: 'blue' },
            { label: 'Meeting Rooms', value: count('Meeting Room'), note: 'Bookable meeting rooms', icon: DoorOpen, tone: 'violet' },
            { label: 'Conference Rooms', value: count('Conference Room'), note: 'Bookable conference rooms', icon: Building2, tone: 'cyan' },
            { label: 'Floors', value: new Set(rooms.map((room) => room.floor).filter(Boolean)).size, note: 'Floors with bookable rooms', icon: Building2, tone: 'amber' },
            { label: 'Listed Seats', value: capacities.reduce((total, capacity) => total + capacity, 0), note: 'Across rooms with listed capacity', icon: Users, tone: 'emerald' },
            { label: 'Largest Room', value: capacities.length ? Math.max(...capacities) : '—', note: 'Seats in the largest listed room', icon: Users, tone: 'rose' },
          ];
          barData = { labels: floors.map(({ label }) => label), series: [{ name: 'Rooms', data: floors.map(({ count }) => count) }] };
        } else if (moduleId === 'booking-history') {
          const user = getStoredUser() || {};
          const role = liveTenantRole || getStoredTenantRole() || 'tenant-employee';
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
            { label: 'In Progress', value: count('In Progress'), note: 'Meetings underway', icon: Activity, tone: 'cyan' },
            { label: 'Completed', value: count('Completed'), note: 'Meetings that have ended', icon: CheckCircle2, tone: 'emerald' },
            { label: 'Cancelled', value: count('Cancelled'), note: 'Cancelled reservations', icon: XCircle, tone: 'rose' },
            { label: 'My Invitations', value: bookings.filter((booking) => getInviteForUser(booking, userId, email)).length, note: 'Bookings you were invited to', icon: Mail, tone: 'amber' },
          ];
          barData = monthlyActivity({ name: 'Bookings', dates: bookings.map((booking) => booking.date || booking.bookingDate || booking.startDate) });
        } else if (moduleId === 'printouts') {
          const payload: any = await getPrintoutRequests({ includeCancelled: 'true' });
          const requests: any[] = Array.isArray(payload) ? payload : [];
          statuses = requests.map((request) => statusLabel(request.status));
          cards = [
            { label: 'Requests', value: requests.length, note: 'Documents sent to print', icon: Printer, tone: 'blue' },
            { label: 'Pending', value: count('Pending'), note: 'Waiting for front desk', icon: Clock3, tone: 'amber' },
            { label: 'In Progress', value: count('In Progress'), note: 'Being handled by the front desk', icon: Activity, tone: 'cyan' },
            { label: 'Completed', value: count('Completed'), note: 'Finished print requests', icon: CheckCircle2, tone: 'emerald' },
            { label: 'Cancelled', value: count('Cancelled'), note: 'Cancelled print requests', icon: XCircle, tone: 'slate' },
            { label: 'Rejected', value: count('Rejected'), note: 'Declined by the front desk', icon: AlertCircle, tone: 'rose' },
          ];
          barData = monthlyActivity({ name: 'Print requests', dates: requests.map((request) => request.createdAt) });
        } else if (moduleId === 'tickets') {
          const payload: any = await getTickets({ page: 1, limit: 50 });
          const list: any[] = Array.isArray(payload) ? payload : Array.isArray(payload?.tickets) ? payload.tickets : Array.isArray(payload?.data) ? payload.data : [];
          const user = getStoredUser() || {};
          const role = liveTenantRole || getStoredTenantRole() || 'tenant-employee';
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
            { label: 'Open', value: count('Open'), note: 'Waiting for action', icon: Clock3, tone: 'amber' },
            { label: 'In Progress', value: count('In Progress'), note: 'Being handled by support', icon: Activity, tone: 'cyan' },
            { label: 'Resolved', value: count('Resolved'), note: 'Resolved or closed tickets', icon: CheckCircle2, tone: 'emerald' },
            { label: 'High Priority', value: tickets.filter((ticket, index) => statuses[index] !== 'Resolved' && ['high', 'critical', 'urgent'].includes(statusKey(ticket.priority))).length, note: 'Unresolved high or urgent tickets', icon: AlertCircle, tone: 'rose' },
            { label: 'Resolution Rate', value: tickets.length ? `${Math.round(count('Resolved') / tickets.length * 100)}%` : '—', note: 'Share of recent tickets resolved', icon: Activity, tone: 'violet' },
          ];
          barData = monthlyActivity({ name: 'Tickets raised', dates: tickets.map((ticket) => ticket.createdAt) });
        } else if (moduleId === 'buy-credits') {
          const response: any = await getMyTenantCompanyCreditRequests();
          const payload = response?.data?.data || response?.data || {};
          const requests: any[] = Array.isArray(payload.creditRequests) ? payload.creditRequests : [];
          statuses = requests.map((request) => CREDIT_STATUS_GROUPS[statusKey(request.status)] || statusLabel(request.status));
          cards = [
            { label: 'Credit Requests', value: requests.length, note: 'Requests from your company', icon: HandCoins, tone: 'blue' },
            { label: 'Pending Approval', value: count('Pending Approval'), note: 'Waiting for approval', icon: Clock3, tone: 'amber' },
            { label: 'Awaiting Payment', value: count('Awaiting Payment'), note: 'Approved and ready to pay', icon: Wallet, tone: 'violet' },
            { label: 'Payment Submitted', value: count('Payment Submitted'), note: 'Waiting for verification', icon: ReceiptIndianRupee, tone: 'cyan' },
            { label: 'Credits Added', value: count('Credits Added'), note: 'Requests credited to your company', icon: CheckCircle2, tone: 'emerald' },
            { label: 'Payment Issues', value: count('Payment Failed') + count('Payment Rejected'), note: 'Failed or rejected payments', icon: AlertCircle, tone: 'rose' },
          ];
          barData = monthlyActivity({ name: 'Credit requests', dates: requests.map((request) => request.createdAt || request.requestedAt) });
        } else if (moduleId === 'rent-payments') {
          const response: any = await getMyTenantRent();
          const payload = response?.data?.data || response?.data || {};
          const records: any[] = Array.isArray(payload.rentRecords) ? payload.rentRecords : [];
          statuses = records.map((record) => statusLabel(record.displayStatus || (record.isOverdue ? 'Overdue' : record.status)));
          cards = [
            { label: 'Rent Periods', value: records.length, note: 'Periods on your account', icon: ReceiptIndianRupee, tone: 'blue' },
            { label: 'Outstanding', value: records.length - count('Paid'), note: 'Periods with rent still outstanding', icon: Wallet, tone: 'amber' },
            { label: 'Due', value: count('Due'), note: 'Unpaid periods within their due date', icon: CalendarDays, tone: 'violet' },
            { label: 'Proof Submitted', value: records.filter((record) => statusKey(record.status) === 'proof submitted').length, note: 'Payment proof awaiting verification', icon: Clock3, tone: 'cyan' },
            { label: 'Overdue', value: count('Overdue'), note: 'Unpaid periods past their due date', icon: AlertCircle, tone: 'rose' },
            { label: 'Paid', value: count('Paid'), note: 'Fully paid rent periods', icon: CheckCircle2, tone: 'emerald' },
          ];
          barData = monthlyActivity(
            { name: 'Paid', dates: records.filter((_, index) => statuses[index] === 'Paid').map((record) => record.periodKey || record.dueDate) },
            { name: 'Outstanding', dates: records.filter((_, index) => statuses[index] !== 'Paid').map((record) => record.periodKey || record.dueDate) },
          );
        }
        if (active) setSummary({ cards, breakdown: countStatuses(statuses), barData });
      } catch {
        if (active) setLoadError(true);
      }
    };
    void load();
    return () => { active = false; };
  }, [moduleId, liveTenantRole]);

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
        <MetricCardGrid tourId={`tenant-${moduleId}-dashboard-overview`} cards={summary.cards} columns={3} />
      ) : (
        <div role="status" aria-busy="true" aria-label={`Loading ${module.title} summary`} className="grid grid-cols-2 gap-3 md:grid-cols-3">
          {Array.from({ length: 6 }, (_, index) => <Skeleton key={index} className="h-20 rounded-2xl" />)}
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
        <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
          <DashboardChartCard
            tourId={`tenant-${moduleId}-dashboard-activity`}
            title={module.barTitle}
            description={module.barDescription}
          >
            <TenantBarChart data={summary.barData} color={moduleId === 'rent-payments' ? '#059669' : module.color} horizontal={moduleId === 'meeting-room-booking'} />
          </DashboardChartCard>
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
                <ul className="sr-only">
                  {breakdown.map(({ label, count }) => <li key={label}>{label}: {count}</li>)}
                </ul>
              </div>
            ) : (
              <p className="flex min-h-[290px] items-center justify-center text-[11px] text-slate-500">No {module.chartUnit.toLowerCase()} to chart yet.</p>
            )}
          </DashboardChartCard>
        </div>
      )}
    </PageShell>
  );
}
