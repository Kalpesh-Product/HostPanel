import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router';
import { CalendarCheck, Clock3, HandCoins, Printer, ReceiptIndianRupee, Ticket, ArrowRight, type LucideIcon } from 'lucide-react';
import PageShell from '@/components/page/PageShell';
import HeroBanner from '@/components/page/HeroBanner';
import ModuleGridSection from '@/components/page/ModuleGridSection';
import MetricCardGrid, { type MetricCard } from '@/components/page/MetricCardGrid';
import tenantBannerImage from '@/assets/tenant-companies-dashboard-banner.png';
import { getStoredUser, getStoredTenantCompanyId, getStoredTenantCompanyName } from '@/lib/auth-session';
import { getMeetingRooms, getMyBookings } from '@/services/meeting-room-bookings';
import { getPrintoutRequests } from '@/services/printouts';
import { getTickets } from '@/services/tickets';
import { getMyTenantCompanyCreditRequests, getMyTenantRent } from '@/services/tenant-companies';

type ModuleConfig = {
  title: string;
  description: string;
  pageTitle: string;
  pageDescription: string;
  icon: LucideIcon;
  color: string;
};

export const TENANT_MODULES: Record<string, ModuleConfig> = {
  'meeting-room-booking': { title: 'Meeting Rooms', description: 'Find a room and reserve time for your team.', pageTitle: 'Browse & Book Rooms', pageDescription: 'Check room availability, capacity, location and credit cost before booking.', icon: CalendarCheck, color: '#2563EB' },
  'booking-history': { title: 'Booking History', description: 'Keep track of reservations and invitations.', pageTitle: 'All Bookings', pageDescription: 'Review upcoming and past meetings, respond to invites, and manage reservations.', icon: Clock3, color: '#7C3AED' },
  printouts: { title: 'Printouts', description: 'Send documents to the front desk and track their progress.', pageTitle: 'Printout Requests', pageDescription: 'Create a request, attach documents, and follow its status.', icon: Printer, color: '#0EA5E9' },
  tickets: { title: 'Tickets', description: 'Get help from your Host Panel team.', pageTitle: 'Support Tickets', pageDescription: 'Raise an issue and follow it through to resolution.', icon: Ticket, color: '#F59E0B' },
  'buy-credits': { title: 'Buy Credits', description: 'Manage requests for meeting-room credits.', pageTitle: 'Credit Requests', pageDescription: 'Request credits, submit payment proof, and review previous requests.', icon: HandCoins, color: '#059669' },
  'rent-payments': { title: 'Rent Payments', description: 'Stay on top of your company rent.', pageTitle: 'Payments & History', pageDescription: 'Review dues, submit proof of payment, and see paid periods.', icon: ReceiptIndianRupee, color: '#DC2626' },
};

export default function TenantModuleDashboardPage() {
  const { moduleId = '' } = useParams();
  const module = TENANT_MODULES[moduleId];
  const insidePage = `/dashboard/tenant/${moduleId}`;
  const [metrics, setMetrics] = useState<MetricCard[]>([]);
  const [loadError, setLoadError] = useState(false);

  useEffect(() => {
    let active = true;
    setMetrics([]);
    setLoadError(false);
    const load = async () => {
      try {
        let cards: MetricCard[] = [];
        if (moduleId === 'meeting-room-booking') {
          const workspaceId = String(getStoredUser()?.primaryWorkspace || '');
          if (!workspaceId) throw new Error('Missing workspace');
          const payload: any = await getMeetingRooms(workspaceId);
          const rooms: any[] = Array.isArray(payload) ? payload : Array.isArray(payload?.rooms) ? payload.rooms : [];
          cards = [
            { label: 'Rooms', value: rooms.length, note: 'Rooms in this workspace', icon: CalendarCheck, tone: 'blue' },
            { label: 'Active', value: rooms.filter((room) => room.isActive !== false && String(room.status || '').toLowerCase() !== 'inactive').length, note: 'Rooms currently active', icon: CalendarCheck, tone: 'emerald' },
          ];
        } else if (moduleId === 'booking-history') {
          const payload: any = await getMyBookings();
          const bookings: any[] = Array.isArray(payload) ? payload : Array.isArray(payload?.bookings) ? payload.bookings : [];
          cards = [
            { label: 'My Bookings', value: bookings.length, note: 'Reservations on your account', icon: Clock3, tone: 'blue' },
            { label: 'Upcoming', value: bookings.filter((booking) => new Date(`${booking.date || ''}T${booking.startTime || booking.checkIn || '00:00'}`).getTime() >= Date.now() && String(booking.status || '').toLowerCase() !== 'cancelled').length, note: 'Meetings ahead', icon: CalendarCheck, tone: 'violet' },
          ];
        } else if (moduleId === 'printouts') {
          const payload: any = await getPrintoutRequests({ includeCancelled: 'true' });
          const requests: any[] = Array.isArray(payload) ? payload : [];
          cards = [
            { label: 'Requests', value: requests.length, note: 'Documents sent to print', icon: Printer, tone: 'blue' },
            { label: 'Pending', value: requests.filter((request) => String(request.status || '').toLowerCase() === 'pending').length, note: 'Waiting for front desk', icon: Clock3, tone: 'amber' },
          ];
        } else if (moduleId === 'tickets') {
          const payload: any = await getTickets({ page: 1, limit: 50 });
          const list: any[] = Array.isArray(payload) ? payload : Array.isArray(payload?.tickets) ? payload.tickets : Array.isArray(payload?.data) ? payload.data : [];
          const user = getStoredUser() || {};
          const companyId = String(user.tenantCompanyId || getStoredTenantCompanyId() || '').toLowerCase();
          const companyName = String(user.tenantCompanyName || getStoredTenantCompanyName() || '').toLowerCase();
          const userId = String(user.id || user._id || '').toLowerCase();
          const userName = String(user.fullName || user.name || '').toLowerCase();
          const tickets = list.filter((ticket) => (companyId && String(ticket.tenantCompanyId || '').toLowerCase() === companyId) || (companyName && String(ticket.tenantCompanyName || '').toLowerCase() === companyName) || (userId && String(ticket.requesterUserId || '').toLowerCase() === userId) || (userName && String(ticket.submittedBy || '').toLowerCase() === userName));
          cards = [
            { label: 'Company Tickets', value: tickets.length, note: 'Tickets in the current result', icon: Ticket, tone: 'blue' },
            { label: 'Open', value: tickets.filter((ticket) => ['open', 'new', 'pending'].includes(String(ticket.status || '').toLowerCase())).length, note: 'Waiting for action', icon: Clock3, tone: 'amber' },
          ];
        } else if (moduleId === 'buy-credits') {
          const response: any = await getMyTenantCompanyCreditRequests();
          const payload = response?.data?.data || response?.data || {};
          const requests: any[] = Array.isArray(payload.creditRequests) ? payload.creditRequests : [];
          cards = [
            { label: 'Credit Requests', value: requests.length, note: 'Requests from your company', icon: HandCoins, tone: 'blue' },
            { label: 'Pending', value: requests.filter((request) => String(request.status || '').toLowerCase().includes('pending')).length, note: 'Waiting for approval', icon: Clock3, tone: 'amber' },
          ];
        } else if (moduleId === 'rent-payments') {
          const response: any = await getMyTenantRent();
          const payload = response?.data?.data || response?.data || {};
          const records: any[] = Array.isArray(payload.rentRecords) ? payload.rentRecords : [];
          cards = [
            { label: 'Rent Periods', value: records.length, note: 'Periods on your account', icon: ReceiptIndianRupee, tone: 'blue' },
            { label: 'Outstanding', value: records.filter((record) => String(record.status || '').toLowerCase() !== 'paid').length, note: 'Awaiting payment or verification', icon: Clock3, tone: 'amber' },
          ];
        }
        if (active) setMetrics(cards);
      } catch {
        if (active) setLoadError(true);
      }
    };
    void load();
    return () => { active = false; };
  }, [moduleId]);

  if (!module) return null;
  const Icon = module.icon;

  return (
    <PageShell>
      <HeroBanner tourId={`tenant-${moduleId}-dashboard-header`} image={tenantBannerImage} titlePrimary={module.title} titleAccent="Dashboard" description={module.description} tags={['Tenant workspace', module.title]} />
      <section data-tour={`tenant-${moduleId}-dashboard-overview`} className="rounded-[1.75rem] border border-blue-100 bg-[#F8FAFD] p-5 shadow-[0_12px_34px_rgba(30,61,115,0.06)] sm:p-6">
        <p className="text-[9px] font-pmedium uppercase tracking-[0.2em] text-[#2563EB]">Your workspace</p>
        <h2 className="mt-1 text-lg font-pmedium text-[#1E3D73]">{module.title} at a glance</h2>
        <p className="mt-1 text-xs text-slate-500">{module.description} Open the page below to see current records and take action.</p>
        {metrics.length > 0 && <div className="mt-5"><MetricCardGrid cards={metrics} columns={2} /></div>}
        {loadError && <p className="mt-4 text-xs text-slate-500">The latest summary is unavailable. Open the page to try again.</p>}
        <Link to={insidePage} className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[#2563EB] px-4 py-2.5 text-[10px] font-pmedium uppercase tracking-widest text-white shadow-sm transition-colors hover:bg-[#1E3D73]">Open {module.pageTitle} <ArrowRight size={14} /></Link>
      </section>
      <ModuleGridSection tourId={`tenant-${moduleId}-dashboard-modules`} title={`${module.title} pages`} description="Go to the working page to view live data and use its actions." items={[{ icon: <Icon size={19} />, title: module.pageTitle, route: insidePage, description: module.pageDescription, color: module.color }]} />
    </PageShell>
  );
}
