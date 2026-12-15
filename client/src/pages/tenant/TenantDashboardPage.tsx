import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router';
import {
  Building2,
  Calendar,
  CalendarCheck,
  CheckCircle2,
  ChevronRight,
  Clock,
  CreditCard,
  Eye,
  HandCoins,
  History,
  LayoutDashboard,
  MapPin,
  Plus,
  Printer,
  ReceiptIndianRupee,
  Ticket,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { DashboardSkeleton } from '@/components/ui/Skeleton';
import PageShell from '@/components/page/PageShell';
import MetricCardGrid, { type MetricCard } from '@/components/page/MetricCardGrid';
import ModuleGridSection from '@/components/page/ModuleGridSection';
import DonutChart from '@/pages/Dashboard/FrontendDashboard/dashboard/InsightDonutChart';
import GroupedBarGraph from '@/components/graphs/GroupedBarGraph';
import { getStoredTenantCompanyId, getStoredTenantCompanyName, getStoredUser } from '@/lib/auth-session';
import { getStoredTenantRole, isTenantAdminRole, isTenantManagerRole } from '@/lib/tenant-session';
import { getMeetingRoomBookings } from '@/services/meeting-room-bookings';
import { getResources } from '@/services/resources';
import { getMyTenantCompany, getMyTenantCompanyVisitorRequests, reviewMyTenantCompanyVisitorRequest } from '@/services/tenant-companies';
import { getTickets } from '@/services/tickets';

const LOW_CREDIT_WARNING_THRESHOLD = 10;

function normalizeText(value: unknown): string {
  return String(value ?? '').trim();
}

function normalizeId(value: unknown): string {
  return normalizeText(value).toLowerCase();
}

function extractList(payload: any, keys: string[] = []): any[] {
  if (!payload) return [];
  for (const key of keys) {
    if (Array.isArray(payload[key])) return payload[key];
  }
  if (payload.data && typeof payload.data === 'object') {
    for (const key of keys) {
      if (Array.isArray(payload.data[key])) return payload.data[key];
    }
    if (Array.isArray(payload.data.items)) return payload.data.items;
  }
  if (Array.isArray(payload.data)) return payload.data;
  if (Array.isArray(payload.items)) return payload.items;
  if (Array.isArray(payload)) return payload;
  return [];
}

function formatDateLabel(value: string): string {
  if (!value) return 'N/A';
  const parsedDate = new Date(`${value}T00:00:00`);
  if (Number.isNaN(parsedDate.getTime())) return String(value);
  return new Intl.DateTimeFormat('en-US', {
    month: 'short', day: 'numeric', year: 'numeric',
  }).format(parsedDate);
}

function formatBookingWindow(booking: Record<string, any>): string {
  const dateLabel = formatDateLabel(booking?.date);
  const startTime = booking?.checkIn || booking?.startTime || '';
  const endTime = booking?.checkOut || booking?.endTime || '';
  return `${dateLabel} \u2022 ${startTime}${endTime ? ` - ${endTime}` : ''}`;
}

function toBookingSortKey(booking: Record<string, any>): number {
  const dateValue = booking?.date || '';
  const startTime = booking?.startTime || booking?.checkIn || '00:00';
  const parsedValue = new Date(`${dateValue}T${startTime}:00`);
  return Number.isNaN(parsedValue.getTime()) ? 0 : parsedValue.getTime();
}

function isFutureBooking(booking: Record<string, any>): boolean {
  const sortKey = toBookingSortKey(booking);
  if (!sortKey) return false;
  const status = normalizeId(booking?.status);
  return status !== 'cancelled' && status !== 'completed' && sortKey >= Date.now();
}

function isOpenTicket(ticket: Record<string, any>): boolean {
  const status = normalizeId(ticket?.status);
  return ['open', 'new', 'pending', 'in progress', 'assigned', 'progress'].includes(status);
}

function getInviteForUser(booking: Record<string, any>, currentUserId: string, currentUserEmail = ''): Record<string, any> | null {
  const invites = Array.isArray(booking?.invites) ? booking.invites : [];
  return invites.find((invite: Record<string, any>) =>
    normalizeId(invite?.invitedUserId || '') === currentUserId ||
    normalizeId(invite?.invitedEmail || '') === currentUserEmail
  ) || null;
}

function isHostedByUser(booking: Record<string, any>, currentUserId: string, currentUserName: string): boolean {
  return Boolean(
    booking?.isMe ||
    normalizeId(booking?.bookedByUserId || '') === currentUserId ||
    normalizeId(booking?.bookedByName || '') === currentUserName,
  );
}

function isPersonalBooking(booking: Record<string, any>, currentUserId: string, currentUserName: string, currentUserEmail = ''): boolean {
  const invite = getInviteForUser(booking, currentUserId, currentUserEmail);
  return isHostedByUser(booking, currentUserId, currentUserName) || Boolean(invite && normalizeId(invite.status) === 'accepted');
}

function normalizeRoom(resource: Record<string, any>) {
  const rawType = resource?.type || resource?.resourceType || resource?.category || resource?.resourceCategory || '';
  const name = resource?.name || resource?.roomName || resource?.resourceName || '';
  const floor = resource?.floor || resource?.locationFloor || resource?.metadata?.floor || '';
  const wing = resource?.wing || resource?.locationWing || resource?.metadata?.wing || '';
  const status = resource?.status || resource?.resourceStatus || (resource?.isActive === false ? 'Inactive' : 'Active');

  return {
    id: resource?.recordId || resource?.id || name,
    name,
    type: rawType,
    floor,
    wing,
    status,
    isBooked: Boolean(resource?.isBooked || resource?.occupied || resource?.currentlyBooked),
    isActive: resource?.isActive !== false,
    raw: resource,
  };
}

function isMeetingRoomResource(resource: Record<string, any>): boolean {
  const typeText = `${resource?.type || ''} ${resource?.resourceType || ''} ${resource?.category || ''} ${resource?.resourceCategory || ''} ${resource?.name || ''}`.toLowerCase();
  return typeText.includes('meeting') || typeText.includes('conference');
}

function isAvailableRoom(resource: Record<string, any>): boolean {
  const status = normalizeId(resource?.status || resource?.resourceStatus || 'active');
  return isMeetingRoomResource(resource) && resource?.isActive !== false && !resource?.isBooked && status !== 'inactive' && status !== 'disabled';
}

function formatClockTime(value: string | null | undefined): string {
  if (!value) return '--:--';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '--:--';
  return date.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true });
}

function getVisitorRequestStatusLabel(visitor: Record<string, any>): string {
  const status = normalizeId(visitor?.statusKey || visitor?.status || '');
  if (status.includes('checked_in') || status === 'checked in') return 'Checked In';
  if (status.includes('checked_out') || status === 'checked out') return 'Checked Out';
  if (status.includes('approved')) return 'Approved';
  if (status.includes('rejected') || status.includes('cancelled')) return 'Rejected';
  return 'Pending Approval';
}

function getCurrentUserId(user: Record<string, any>): string {
  return normalizeId(user?.id || user?._id || user?.recordId || '');
}

function getCurrentUserName(user: Record<string, any>): string {
  return normalizeId(user?.fullName || user?.name || user?.email || '');
}

function isEmployeeRaisedTicket(ticket: Record<string, any>): boolean {
  const submittedBy = normalizeId(ticket?.submittedBy || '');
  return Boolean(submittedBy) && !submittedBy.includes('manager');
}

export default function TenantDashboardPage() {
  const [isLoading, setIsLoading] = useState(true);
  const [, setIsRefreshing] = useState(false);
  const [, setLoadError] = useState('');
  const [bookings, setBookings] = useState<Record<string, any>[]>([]);
  const [tickets, setTickets] = useState<Record<string, any>[]>([]);
  const [rooms, setRooms] = useState<Record<string, any>[]>([]);
  const [tenantCompanies, setTenantCompanies] = useState<Record<string, any>[]>([]);
  const [tenantSummary, setTenantSummary] = useState<Record<string, any> | null>(null);

  const currentUser = useMemo(() => getStoredUser() || {}, []);
  const userRole = getStoredTenantRole() || 'tenant-employee';
  const canManageTenant = isTenantAdminRole(userRole) || isTenantManagerRole(userRole);
  const canViewWorkspaceSummary = isTenantAdminRole(userRole);
  const workspaceId = currentUser?.primaryWorkspace || '';

  const tenantCompanyName =
    currentUser?.tenantCompanyName ||
    currentUser?.workspaceMembership?.tenantCompanyName ||
    getStoredTenantCompanyName() ||
    'Tenant Workspace';
  const tenantCompanyId = normalizeId(currentUser?.tenantCompanyId || currentUser?.workspaceMembership?.tenantCompanyId || getStoredTenantCompanyId() || '');
  const normalizedTenantCompanyName = normalizeId(tenantCompanyName);

  const currentUserId = getCurrentUserId(currentUser);
  const currentUserName = getCurrentUserName(currentUser);

  const currentCompany = useMemo(() => {
    if (!Array.isArray(tenantCompanies) || tenantCompanies.length === 0) return null;
    const matched = tenantCompanies.find((company) => {
      const recordId = normalizeId(company?.recordId || company?.id || '');
      const companyName = normalizeId(company?.companyName || '');
      const companyId = normalizeId(company?.tenantCompanyId || company?.tenantId || '');
      return (
        (currentUser?.tenantCompanyId && recordId === normalizeId(currentUser.tenantCompanyId)) ||
        (currentUser?.tenantCompanyId && companyId === normalizeId(currentUser.tenantCompanyId)) ||
        companyName === normalizeId(tenantCompanyName)
      );
    });
    if (matched) return matched;
    if (tenantCompanies.length === 1) return tenantCompanies[0];
    return null;
  }, [currentUser?.tenantCompanyId, tenantCompanies, tenantCompanyName]);

  const companyEmployees = Array.isArray(currentCompany?.employees) ? currentCompany.employees : [];
  const companyCreditsAllocated = Number(currentCompany?.creditsAllocated || currentCompany?.creditsTotal || 0);
  const companyCreditsRemaining = Number(
    currentCompany?.creditsRemaining ??
    currentCompany?.addOnCredits?.remainingCredits ??
    currentCompany?.packageDetails?.monthlyTotalCredits ??
    0,
  );
  const companyCreditsUsed = Math.max(0, companyCreditsAllocated - companyCreditsRemaining);
  const companyCreditsDisplay = companyCreditsAllocated > 0 ? companyCreditsAllocated : companyCreditsRemaining;
  const companyPlan = currentCompany?.planType || currentCompany?.packageDetails?.name || 'Tenant Plan';
  const companyStatus = currentCompany?.status || 'Active';
  const companyContact = currentCompany?.contactName || currentUser?.fullName || 'Company contact';
  const companyManager = currentCompany?.managerEmployee
    || currentCompany?.employees?.find((employee: Record<string, any>) => normalizeId(employee?.id) === normalizeId(currentCompany?.managerEmployeeId))
    || currentCompany?.employees?.find((employee: Record<string, any>) => normalizeId(employee?.role) === 'manager' || normalizeId(employee?.role) === 'tenant-manager' || normalizeId(employee?.role) === 'admin' || normalizeId(employee?.role) === 'tenant-admin')
    || null;

  const visibleBookings = useMemo(() => {
    const tenantScopeBookings = bookings.filter((booking) => {
      const isTenantBooking = normalizeId(booking?.bookingType) === 'tenant';
      const bookingCompanyId = normalizeId(booking?.bookedByTenantCompanyId || '');
      const bookingCompanyName = normalizeId(booking?.bookedByTenantCompanyName || booking?.clientCompany || '');
      const mine = isPersonalBooking(booking, currentUserId, currentUserName, currentUser?.email || '');
      return isTenantBooking && (
        (tenantCompanyId && bookingCompanyId === tenantCompanyId) ||
        (normalizedTenantCompanyName && bookingCompanyName === normalizedTenantCompanyName) ||
        mine
      );
    });
    if (canManageTenant) return tenantScopeBookings;
    return tenantScopeBookings.filter((booking) => isPersonalBooking(booking, currentUserId, currentUserName, currentUser?.email || ''));
  }, [bookings, canManageTenant, currentUser, currentUserId, currentUserName, normalizedTenantCompanyName, tenantCompanyId]);

  const upcomingBookings = useMemo(
    () => visibleBookings.filter(isFutureBooking).sort((left, right) => toBookingSortKey(left) - toBookingSortKey(right)).slice(0, 4),
    [visibleBookings],
  );

  const visibleTickets = useMemo(() => {
    const tenantScopeTickets = tickets.filter((ticket) => {
      const ticketCompanyId = normalizeId(ticket?.tenantCompanyId || '');
      const ticketCompanyName = normalizeId(ticket?.tenantCompanyName || '');
      const matchesCompany = Boolean(
        (tenantCompanyId && ticketCompanyId === tenantCompanyId) ||
        (normalizedTenantCompanyName && ticketCompanyName === normalizedTenantCompanyName),
      );
      const mine = Boolean(
        normalizeId(ticket?.requesterUserId || '') === currentUserId ||
        normalizeId(ticket?.submittedBy || '') === currentUserName ||
        normalizeId(ticket?.assignedTo || '') === currentUserName,
      );
      return matchesCompany && (canManageTenant ? isEmployeeRaisedTicket(ticket) : mine);
    });
    if (canManageTenant) return tenantScopeTickets;
    if (tenantScopeTickets.length > 0) return tenantScopeTickets;
    return tickets.filter((ticket) => {
      const requesterId = normalizeId(ticket?.requesterUserId || '');
      const submittedBy = normalizeId(ticket?.submittedBy || '');
      const assignedTo = normalizeId(ticket?.assignedTo || '');
      return requesterId === currentUserId || submittedBy === currentUserName || assignedTo === currentUserName;
    }).slice(0, 4);
  }, [canManageTenant, currentUserId, currentUserName, normalizedTenantCompanyName, tenantCompanyId, tickets]);

  const openTicketCount = visibleTickets.filter(isOpenTicket).length;
  const availableRooms = rooms.filter(isAvailableRoom);
  const availableRoomsCount = availableRooms.length;
  const employeeCount = companyEmployees.length || Number(currentCompany?.employeesCount || 0);
  const bookingCount = visibleBookings.length;
  const creditUsagePercent = companyCreditsDisplay > 0 ? Math.min(100, Math.round((companyCreditsUsed / companyCreditsDisplay) * 100)) : 0;
  const isCreditLow = companyCreditsRemaining <= LOW_CREDIT_WARNING_THRESHOLD;

  const [showCreditAlert, setShowCreditAlert] = useState(false);

  const [visitorRequests, setVisitorRequests] = useState<Record<string, any>[]>([]);
  const [visitorRequestsLoading, setVisitorRequestsLoading] = useState(false);
  const [visitorRequestNotice, setVisitorRequestNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [reviewingVisitorRequestId, setReviewingVisitorRequestId] = useState('');
  const [viewingVisitorRequest, setViewingVisitorRequest] = useState<Record<string, any> | null>(null);
  const [rejectingVisitorRequest, setRejectingVisitorRequest] = useState<Record<string, any> | null>(null);
  const [rejectVisitorReason, setRejectVisitorReason] = useState('');

  useEffect(() => {
    if (!canManageTenant) return undefined;
    let active = true;
    setVisitorRequestsLoading(true);
    getMyTenantCompanyVisitorRequests()
      .then((response) => {
        if (!active) return;
        const list = response?.data?.visitors;
        setVisitorRequests(Array.isArray(list) ? list : []);
      })
      .catch(() => { if (active) setVisitorRequests([]); })
      .finally(() => { if (active) setVisitorRequestsLoading(false); });
    return () => { active = false; };
  }, [canManageTenant]);

  const visibleVisitorRequests = visitorRequests
    .filter((visitor) => {
      const key = normalizeId(visitor?.statusKey || visitor?.status || '');
      return key.includes('pending') || key.includes('approved') || key.includes('checked_in') || key === 'checked in';
    })
    .slice(0, 4);

  const handleVisitorRequestDecision = async (visitor: Record<string, any>, decision: 'approved' | 'rejected', reason = '') => {
    const visitorId = visitor?.id || visitor?.recordId;
    if (!visitorId) return;

    const rejectionReason = decision === 'rejected' ? reason.trim() : '';
    if (decision === 'rejected' && !rejectionReason) return;

    setReviewingVisitorRequestId(String(visitorId));
    setVisitorRequestNotice(null);

    try {
      await reviewMyTenantCompanyVisitorRequest(String(visitorId), { decision, reason: rejectionReason });
      const patch = (entry: Record<string, any>) => {
        const entryId = String(entry.id || entry.recordId || '');
        if (entryId !== String(visitorId)) return entry;
        return {
          ...entry,
          approvalStatus: decision,
          statusKey: decision,
          status: decision === 'approved' ? 'approved' : 'rejected',
          rejectionReason: decision === 'rejected' ? rejectionReason.trim() : '',
        };
      };
      setVisitorRequests((prev) => prev.map(patch));
      setViewingVisitorRequest((current) => (current ? patch(current) : current));
      setVisitorRequestNotice({
        type: 'success',
        text: decision === 'approved'
          ? `${visitor.fullName || 'Visitor'} approved. Frontdesk has been notified.`
          : `${visitor.fullName || 'Visitor'} rejected. Frontdesk has been notified.`,
      });
    } catch (error: any) {
      setVisitorRequestNotice({ type: 'error', text: error?.response?.data?.message || error?.message || 'Unable to review the visitor right now.' });
    } finally {
      setReviewingVisitorRequestId('');
    }
  };

  const submitVisitorRejection = async () => {
    if (!rejectingVisitorRequest || !rejectVisitorReason.trim()) return;
    await handleVisitorRequestDecision(rejectingVisitorRequest, 'rejected', rejectVisitorReason);
    setRejectingVisitorRequest(null);
    setRejectVisitorReason('');
  };

  useEffect(() => {
    let active = true;

    const loadDashboard = async () => {
      setIsRefreshing(true);
      setLoadError('');

      try {
        const [bookingsResult, ticketsResult, resourcesResult, companiesResult] = await Promise.allSettled([
          workspaceId ? getMeetingRoomBookings(workspaceId) : Promise.reject('No workspace'),
          getTickets({ page: 1, limit: 20 }),
          getResources(),
          getMyTenantCompany(),
        ]);
        const bookingPayload = bookingsResult.status === 'fulfilled' ? bookingsResult.value : null;
        const ticketPayload = ticketsResult.status === 'fulfilled' ? ticketsResult.value : null;
        const resourcePayload = resourcesResult.status === 'fulfilled' ? resourcesResult.value?.data : null;
        const companiesPayload = companiesResult.status === 'fulfilled' ? companiesResult.value?.data?.tenant : null;
        if (!active) return;
        setBookings(extractList(bookingPayload, ['bookings', 'items']));
        setTickets(extractList(ticketPayload, ['tickets', 'items']));
        setRooms(extractList(resourcePayload, ['resources', 'items']).map(normalizeRoom));
        const companyArray = companiesPayload ? [companiesPayload] : [];
        setTenantCompanies(companyArray);
        setTenantSummary(null);

      } catch (error: any) {
        if (!active) return;
        setLoadError(error?.message || 'Unable to load tenant dashboard.');
      } finally {
        if (active) {
          setIsLoading(false);
          setIsRefreshing(false);
        }
      }
    };

    loadDashboard();
    return () => { active = false; };
  }, [workspaceId]);

  useEffect(() => {
    if (canManageTenant && companyCreditsRemaining <= LOW_CREDIT_WARNING_THRESHOLD) {
      const alertKey = `tenant-credit-alert:${tenantCompanyId || tenantCompanyName}:${companyCreditsRemaining}`;
      if (sessionStorage.getItem(alertKey) !== 'dismissed') {
        setShowCreditAlert(true);
      }
    } else {
      setShowCreditAlert(false);
    }
  }, [canManageTenant, companyCreditsRemaining, tenantCompanyId, tenantCompanyName]);

  const dismissCreditAlert = () => {
    const alertKey = `tenant-credit-alert:${tenantCompanyId || tenantCompanyName}:${companyCreditsRemaining}`;
    sessionStorage.setItem(alertKey, 'dismissed');
    setShowCreditAlert(false);
  };

  if (isLoading) return <DashboardSkeleton />;

  const share = (value: number) => (bookingCount ? Math.round((value / bookingCount) * 100) : 0);
  const metricCards: MetricCard[] = [
    {
      label: 'Available Rooms',
      value: availableRoomsCount,
      note: 'Meeting rooms free right now',
      badge: availableRoomsCount ? 'Ready' : 'None',
      progress: availableRoomsCount ? 100 : 0,
      icon: Building2,
      tone: 'blue',
    },
    {
      label: 'Upcoming Bookings',
      value: upcomingBookings.length,
      note: 'Scheduled meetings ahead',
      badge: upcomingBookings.length ? 'Scheduled' : 'None',
      progress: bookingCount ? Math.round((upcomingBookings.length / bookingCount) * 100) : 0,
      icon: CalendarCheck,
      tone: 'violet',
    },
    {
      label: 'Open Tickets',
      value: openTicketCount,
      note: 'Support requests awaiting action',
      badge: openTicketCount ? 'Waiting' : 'Clear',
      progress: visibleTickets.length ? Math.round((openTicketCount / visibleTickets.length) * 100) : 0,
      icon: Ticket,
      tone: 'amber',
    },
    {
      label: 'Credits Remaining',
      value: `${companyCreditsRemaining > 0 ? companyCreditsRemaining : 0} / ${companyCreditsDisplay > 0 ? companyCreditsDisplay : 0}`,
      note: isCreditLow ? 'Low or exhausted credit balance' : 'Available against this period',
      badge: isCreditLow ? 'Low' : `${creditUsagePercent}% used`,
      progress: creditUsagePercent,
      icon: CreditCard,
      tone: isCreditLow ? 'rose' : 'emerald',
    },
  ];

  const statusBreakdown = (() => {
    const buckets = new Map<string, number>();
    visibleBookings.forEach((booking) => {
      const label = normalizeText(booking?.bookingStatus || booking?.status || 'Booked') || 'Booked';
      buckets.set(label, (buckets.get(label) || 0) + 1);
    });
    return [...buckets.entries()];
  })();

  const monthlyActivity = (() => {
    const months: Array<{ label: string; key: string; count: number }> = [];
    const now = new Date();
    for (let offset = 5; offset >= 0; offset -= 1) {
      const date = new Date(now.getFullYear(), now.getMonth() - offset, 1);
      months.push({
        label: date.toLocaleDateString('en-US', { month: 'short' }),
        key: `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`,
        count: 0,
      });
    }
    visibleBookings.forEach((booking) => {
      const key = String(booking?.date || '').slice(0, 7);
      const bucket = months.find((month) => month.key === key);
      if (bucket) bucket.count += 1;
    });
    return months;
  })();

  const roleLabel = isTenantAdminRole(userRole) ? 'Tenant Admin' : canManageTenant ? 'Tenant Manager' : 'Tenant Employee';

  const moduleItems = [
    {
      icon: <Calendar size={19} />,
      title: 'Meeting Room Booking',
      route: '/dashboard/tenant/meeting-room-booking/dashboard',
      description: 'Browse rooms by floor and wing and reserve a slot.',
      color: '#2563EB',
    },
    {
      icon: <History size={19} />,
      title: 'Booking History',
      route: '/dashboard/tenant/booking-history/dashboard',
      description: 'Track bookings, handle invites, and manage meetings.',
      color: '#7C3AED',
    },
    {
      icon: <Printer size={19} />,
      title: 'Printouts',
      route: '/dashboard/tenant/printouts/dashboard',
      description: 'Send documents to the front desk for printing.',
      color: '#0EA5E9',
    },
    {
      icon: <Ticket size={19} />,
      title: 'Tickets',
      route: '/dashboard/tenant/tickets/dashboard',
      description: 'Raise and follow support tickets.',
      color: '#F59E0B',
    },
    {
      icon: <HandCoins size={19} />,
      title: 'Buy Credits',
      route: '/dashboard/tenant/buy-credits/dashboard',
      description: canManageTenant
        ? 'Request additional meeting-room credits.'
        : 'Only tenant managers and admins can request credits.',
      color: '#059669',
      locked: !canManageTenant,
      lockedReason: 'Only tenant managers and admins can request credits.',
    },
    {
      icon: <ReceiptIndianRupee size={19} />,
      title: 'Rent Payments',
      route: '/dashboard/tenant/rent-payments/dashboard',
      description: canManageTenant
        ? 'Submit rent payment proof and view history.'
        : 'Only tenant managers and admins can access rent payments.',
      color: '#DC2626',
      locked: !canManageTenant,
      lockedReason: 'Only tenant managers and admins can access rent payments.',
    },
  ];

  return (
    <>
      <PageShell>
        <section data-tour="tenant-dash-header" className="relative overflow-hidden rounded-[1.75rem] border border-blue-100 bg-gradient-to-br from-blue-50/80 via-white to-white p-5 shadow-[0_12px_34px_rgba(37,99,235,0.08)] sm:p-6">
          <div aria-hidden="true" className="pointer-events-none absolute -right-20 -top-24 h-64 w-64 rounded-full bg-blue-100/70" />
          <div aria-hidden="true" className="pointer-events-none absolute -bottom-24 right-40 h-56 w-56 rounded-full bg-blue-50/70" />
          <div className="relative flex items-start gap-4">
            <div className="hidden h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-blue-50 text-[#2563EB] ring-1 ring-blue-100 sm:flex"><LayoutDashboard size={21} /></div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-[9px] font-pmedium uppercase tracking-[0.22em] text-[#2563EB]">Tenant dashboard</p>
                <span className="rounded-full border border-blue-100 bg-white px-2.5 py-1 text-[9px] font-pmedium uppercase tracking-widest text-[#2563EB] shadow-sm">{roleLabel}</span>
              </div>
              <h1 className="mt-2 text-xl font-pmedium text-[#1E3D73] sm:text-2xl">Welcome, {currentUser.fullName || currentUser.name || tenantCompanyName} 👋</h1>
              <p className="mt-1 text-xs font-pmedium text-slate-500 sm:text-sm">{new Intl.DateTimeFormat('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date())}</p>
              <div className="mt-3 flex flex-wrap gap-1.5">
                <span className="rounded-full border border-blue-100 bg-blue-50 px-2.5 py-1 text-[9px] font-pmedium uppercase tracking-wider text-blue-700">{tenantCompanyName}</span>
                <span className="rounded-full border border-blue-100 bg-blue-50 px-2.5 py-1 text-[9px] font-pmedium uppercase tracking-wider text-blue-700">{companyPlan}</span>
              </div>
            </div>
          </div>
        </section>

        <section data-tour="tenant-dash-summary" className="rounded-[1.75rem] border border-blue-100 bg-[#F8FAFD] p-5 shadow-[0_12px_34px_rgba(30,61,115,0.06)] sm:p-6">
          <p className="text-[9px] font-pmedium uppercase tracking-[0.2em] text-[#2563EB]">Live company</p>
          <h2 className="mt-1 text-lg font-pmedium text-[#1E3D73]">Tenant Pulse</h2>
          <p className="mt-1 mb-5 text-xs text-slate-500">The rooms, reservations, support requests and credits that matter today.</p>
          <MetricCardGrid columns={4} cards={metricCards} />
        </section>

        <section data-tour="tenant-dash-actions" className="rounded-[1.75rem] border border-blue-100 bg-gradient-to-br from-blue-50/80 via-white to-white p-5 shadow-[0_12px_34px_rgba(37,99,235,0.08)] sm:p-6">
          <p className="text-[9px] font-pmedium uppercase tracking-[0.2em] text-[#2563EB]">Jump back in</p>
          <h2 className="mt-1 mb-4 text-lg font-pmedium text-[#1E3D73]">Quick Actions</h2>
          <div className="flex flex-wrap items-center gap-2">
          <Link to="/dashboard/tenant/meeting-room-booking" className="inline-flex items-center gap-1.5 rounded-xl bg-white border border-slate-200/60 px-3.5 py-2.5 text-[10px] font-pmedium uppercase tracking-wider text-slate-600 shadow-sm transition-all hover:border-blue-200 hover:bg-blue-50 hover:text-[#2563EB] active:scale-95">
            <Calendar size={14} /> Book Room
          </Link>
          <Link to="/dashboard/tenant/tickets" className="inline-flex items-center gap-1.5 rounded-xl bg-white border border-slate-200/60 px-3.5 py-2.5 text-[10px] font-pmedium uppercase tracking-wider text-slate-600 shadow-sm transition-all hover:border-amber-200 hover:bg-amber-50 hover:text-amber-600 active:scale-95">
            <Ticket size={14} /> Raise Ticket
          </Link>
          <Link to="/dashboard/tenant/booking-history" className="inline-flex items-center gap-1.5 rounded-xl bg-white border border-slate-200/60 px-3.5 py-2.5 text-[10px] font-pmedium uppercase tracking-wider text-slate-600 shadow-sm transition-all hover:border-violet-200 hover:bg-violet-50 hover:text-violet-600 active:scale-95">
            <History size={14} /> Booking History
          </Link>
          </div>
        </section>

        {/* ── Rent due banner (1st - 11th of every month) ── */}
        {(() => {
          const today = new Date();
          const dayOfMonth = today.getDate();
          if (!canManageTenant || dayOfMonth < 1 || dayOfMonth > 11) return null;
          const monthName = today.toLocaleString('en-US', { month: 'long' });
          const year = today.getFullYear();
          const daysLeft = 11 - dayOfMonth;
          return (
            <Link to="/dashboard/tenant/rent-payments" className="block rounded-xl border border-amber-200 bg-gradient-to-r from-amber-50 to-orange-50 p-4 transition-all hover:shadow-md hover:border-amber-300 group">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-600 flex items-center justify-center shrink-0 group-hover:bg-amber-200 transition-colors">
                    <ReceiptIndianRupee size={18} />
                  </div>
                  <div>
                    <p className="text-[12px] font-pmedium text-amber-800">Rent is due for {monthName} {year}</p>
                    <p className="text-[10px] font-pmedium text-amber-600 mt-0.5">{daysLeft} day{daysLeft !== 1 ? 's' : ''} left to submit payment</p>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 text-[10px] font-pmedium uppercase tracking-widest text-amber-700 group-hover:text-amber-800 transition-colors">
                  Pay Now <ChevronRight size={13} />
                </div>
              </div>
            </Link>
          );
        })()}

        <div className="rounded-[1.75rem] border border-blue-100 bg-white p-5 shadow-[0_12px_34px_rgba(30,61,115,0.06)] sm:p-6"><ModuleGridSection
          tourId="tenant-dash-modules"
          title="Tenant modules"
          description="Everything available in your tenant workspace. Locked cards need a manager or admin role."
          items={moduleItems}
        /></div>

        {/* ── Charts ── */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <section data-tour="tenant-dash-activity" className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
            <div className="border-b border-slate-100 px-5 py-4">
              <h2 className="text-[11px] font-pmedium uppercase tracking-[0.08em] text-[#1E3D73]">Bookings Activity</h2>
              <p className="mt-1 text-[11px] text-slate-500">Bookings scheduled over the last six months.</p>
            </div>
            <div className="p-5">
              <GroupedBarGraph
                options={{
                  chart: { toolbar: { show: false }, fontFamily: 'Poppins-SemiBold' },
                  plotOptions: { bar: { borderRadius: 4, columnWidth: '50%' } },
                  dataLabels: { enabled: false },
                  grid: { borderColor: '#EEF2F7' },
                  xaxis: { categories: monthlyActivity.map((month) => month.label), labels: { style: { colors: '#64748B', fontSize: '10px' } } },
                  colors: ['#2563EB'],
                  stroke: { show: true, width: 2, colors: ['transparent'] },
                  tooltip: { theme: 'light' },
                }}
                series={[{ name: 'Bookings', data: monthlyActivity.map((month) => month.count) }]}
              />
            </div>
          </section>

          <section data-tour="tenant-dash-status" className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
            <div className="border-b border-slate-100 px-5 py-4">
              <h2 className="text-[11px] font-pmedium uppercase tracking-[0.08em] text-[#1E3D73]">Booking Status</h2>
              <p className="mt-1 text-[11px] text-slate-500">Every visible booking grouped by its current status.</p>
            </div>
            <div className="p-5">
              {statusBreakdown.length ? (
                <DonutChart
                  centerLabel="Bookings"
                  labels={statusBreakdown.map(([label]) => label)}
                  series={statusBreakdown.map(([, value]) => value)}
                  colors={['#2563EB', '#10B981', '#F59E0B', '#EF4444', '#7C3AED', '#64748B'].slice(0, statusBreakdown.length)}
                  tooltipValue={statusBreakdown.map(([, value]) => `${value} bookings`)}
                />
              ) : (
                <div className="flex h-[280px] items-center justify-center text-center text-[11px] font-pmedium text-slate-500">
                  No booking data is available yet.
                </div>
              )}
            </div>
          </section>
        </div>

        {/* ── Upcoming Bookings + Room Pool ── */}
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
          <div className="rounded-xl border border-slate-200 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)] overflow-hidden flex flex-col min-h-[320px] xl:col-span-2" data-tour="tenant-dash-upcoming">
            <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
              <h2 className="text-[11px] font-pmedium uppercase tracking-[0.08em] text-[#1E3D73]">
                {canManageTenant ? 'Company Upcoming Bookings' : 'My Upcoming Bookings'}
              </h2>
              <Link to="/dashboard/tenant/booking-history" className="flex items-center gap-1 text-[10px] font-pmedium uppercase tracking-widest text-[#2563EB] hover:underline">
                View All <ChevronRight size={13} />
              </Link>
            </div>

            <div className="flex-1 divide-y divide-slate-100 overflow-y-auto">
              {upcomingBookings.length > 0 ? (
                upcomingBookings.map((booking) => (
                  <div key={booking.recordId || booking.id} className="group flex flex-col gap-4 px-5 py-4 transition-colors hover:bg-slate-50/60 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="flex h-11 w-11 shrink-0 flex-col items-center justify-center rounded-xl bg-blue-50 text-blue-700 border border-blue-100">
                        <span className="text-[9px] font-pmedium uppercase">{formatDateLabel(booking?.date).split(' ')[0]}</span>
                        <span className="text-sm font-pmedium leading-none">{String(booking?.date || '').split('-')[2] || '--'}</span>
                      </div>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-[13px] font-pmedium text-slate-900 truncate group-hover:text-[#2563EB] transition-colors">{booking.roomName}</h3>
                          <span className={`rounded-full px-2 py-0.5 text-[9px] font-pmedium uppercase tracking-wider ${normalizeId(booking.bookingType) === 'guest' ? 'bg-violet-50 text-violet-700' : 'bg-slate-100 text-slate-600'}`}>
                            {normalizeText(booking.bookingType || 'Tenant')}
                          </span>
                        </div>
                        <div className="mt-1 flex flex-wrap items-center gap-3 text-[11px] font-pmedium text-slate-500">
                          <span className="flex items-center gap-1.5"><Clock size={11} /> {formatBookingWindow(booking)}</span>
                          {booking.clientCompany && (
                            <span className="rounded-full border border-slate-200 bg-white px-2 py-0.5 text-[9px] font-pmedium uppercase tracking-wider text-slate-500">
                              {booking.clientCompany}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-4 sm:justify-end shrink-0">
                      <div className="text-right">
                        <p className="text-[9px] font-pmedium uppercase tracking-widest text-slate-400">Host</p>
                        <p className="text-[12px] font-pmedium text-slate-700">{booking.bookedByName || companyContact}</p>
                      </div>
                      <span className="rounded-full bg-blue-50 px-2.5 py-1 text-[10px] font-pmedium uppercase tracking-wider text-blue-700">
                        {normalizeText(booking.status || booking.bookingStatus || 'Booked')}
                      </span>
                    </div>
                  </div>
                ))
              ) : (
                <div className="flex flex-1 flex-col items-center justify-center px-6 py-14 text-center">
                  <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-slate-50 border border-slate-100 text-slate-400">
                    <Calendar size={22} />
                  </div>
                  <p className="font-pmedium text-slate-700">No upcoming bookings</p>
                  <p className="mt-1 text-[12px] font-pregular text-slate-400">Use the booking page to reserve a room for your team.</p>
                </div>
              )}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)] p-5 flex flex-col min-h-[320px]" data-tour="tenant-dash-rooms">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-[11px] font-pmedium uppercase tracking-[0.08em] text-[#1E3D73]">Room Pool</h2>
              <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-[10px] font-pmedium uppercase tracking-wider text-emerald-700">{availableRooms.length} ready</span>
            </div>

            <div className="flex-1 space-y-3 overflow-y-auto">
              {availableRooms.slice(0, 5).map((room) => (
                <div key={room.id || room.name} className="rounded-xl border border-slate-100 bg-slate-50/70 p-4 flex items-start justify-between gap-3 transition-colors hover:bg-slate-50">
                  <div className="min-w-0">
                    <p className="text-[12px] font-pmedium text-slate-900 truncate">{room.name || 'Meeting room'}</p>
                    <p className="mt-1 text-[9px] font-pmedium uppercase tracking-widest text-slate-400">
                      {normalizeText(room.type || 'Room')}{room.floor ? ` • Floor ${room.floor}` : ''}{room.wing ? ` • Wing ${room.wing}` : ''}
                    </p>
                  </div>
                  <span className="shrink-0 rounded-full bg-emerald-50 px-2 py-0.5 text-[9px] font-pmedium uppercase tracking-wider text-emerald-700">Ready</span>
                </div>
              ))}

              {availableRooms.length === 0 && (
                <div className="flex flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50 px-4 py-10 text-center">
                  <div className="mb-3 rounded-full bg-white p-3 text-slate-400 shadow-sm border border-slate-100">
                    <MapPin size={18} />
                  </div>
                  <p className="text-[12px] font-pmedium text-slate-600">No meeting rooms are currently available.</p>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* ── Visitor Requests (managers only) ── */}
        {canManageTenant && (
          <div className="rounded-xl border border-slate-200 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)] p-5 flex flex-col" data-tour="tenant-dash-visitor-requests">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-[11px] font-pmedium uppercase tracking-[0.08em] text-[#1E3D73]">Visitor Requests</h2>
            </div>

            {visitorRequestNotice && (
              <div className={`mb-3 rounded-xl border px-3 py-2 text-[11px] font-pmedium ${visitorRequestNotice.type === 'success' ? 'border-emerald-200 bg-emerald-50 text-emerald-700' : 'border-rose-200 bg-rose-50 text-rose-700'}`}>
                {visitorRequestNotice.text}
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {visitorRequestsLoading ? (
                <div className="md:col-span-2 flex items-center justify-center py-10">
                  <p className="text-[12px] font-pmedium text-slate-400">Loading visitor requests...</p>
                </div>
              ) : visibleVisitorRequests.length > 0 ? visibleVisitorRequests.map((visitor) => {
                const visitorKey = visitor.recordId || visitor.id;
                const statusLabel = getVisitorRequestStatusLabel(visitor);
                const isPending = statusLabel === 'Pending Approval';
                const isReviewing = Boolean(reviewingVisitorRequestId) && String(visitorKey) === reviewingVisitorRequestId;
                return (
                  <div key={visitorKey} className="flex items-start justify-between gap-3 rounded-xl border border-slate-100 bg-slate-50/70 p-4">
                    <div className="min-w-0">
                      <p className="text-[13px] font-pmedium text-slate-900 truncate">{visitor.fullName || 'Visitor'}</p>
                      <p className="mt-0.5 text-[11px] font-pmedium text-slate-500 truncate">{visitor.purpose || 'Visiting'}{visitor.company ? ` • ${visitor.company}` : ''}</p>
                      <span className={`mt-1.5 inline-flex rounded-full px-2 py-0.5 text-[9px] font-pmedium uppercase tracking-wider ${
                        statusLabel === 'Pending Approval' ? 'bg-amber-100 text-amber-700' :
                        statusLabel === 'Approved' ? 'bg-blue-100 text-blue-700' :
                        statusLabel === 'Checked In' ? 'bg-emerald-100 text-emerald-700' :
                        'bg-red-100 text-red-700'
                      }`}>{statusLabel}</span>
                      <div className="mt-1.5 flex flex-wrap gap-x-3 gap-y-0.5 text-[9px] font-pmedium text-slate-400">
                        <span>Requested: {formatClockTime(visitor.createdAt)}</span>
                        <span>Check-In: {formatClockTime(visitor.checkInAt)}</span>
                        <span>Check-Out: {formatClockTime(visitor.checkOutAt)}</span>
                      </div>
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-2">
                      <button
                        type="button"
                        title="View details"
                        onClick={() => setViewingVisitorRequest(visitor)}
                        className="p-1.5 bg-white border border-slate-200 text-slate-500 hover:bg-blue-50 hover:text-blue-700 rounded-lg transition-all"
                      >
                        <Eye size={13} strokeWidth={2.5} />
                      </button>
                      {isPending && (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleVisitorRequestDecision(visitor, 'approved')}
                            disabled={isReviewing}
                            className="rounded-md border border-emerald-200 px-2 py-1 text-[9px] font-black uppercase tracking-wider text-emerald-600 hover:bg-emerald-50 disabled:opacity-60"
                          >
                            Accept
                          </button>
                          <button
                            type="button"
                            onClick={() => { setRejectingVisitorRequest(visitor); setRejectVisitorReason(''); }}
                            disabled={isReviewing}
                            className="rounded-md border border-red-200 px-2 py-1 text-[9px] font-black uppercase tracking-wider text-red-600 hover:bg-red-50 disabled:opacity-60"
                          >
                            Reject
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              }) : (
                <div className="md:col-span-2 flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50 px-4 py-10 text-center">
                  <p className="text-[12px] font-pmedium text-slate-600">No visitor requests right now.</p>
                </div>
              )}
            </div>
          </div>
        )}

        {viewingVisitorRequest && canManageTenant && (() => {
          const statusLabel = getVisitorRequestStatusLabel(viewingVisitorRequest);
          const isPending = statusLabel === 'Pending Approval';
          const visitorKey = viewingVisitorRequest.recordId || viewingVisitorRequest.id;
          const isReviewing = Boolean(reviewingVisitorRequestId) && String(visitorKey) === reviewingVisitorRequestId;
          return (
            <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-[#0F172A]/70 backdrop-blur-sm" onClick={() => setViewingVisitorRequest(null)}>
              <div className="w-full max-w-sm rounded-2xl bg-white shadow-2xl overflow-hidden" onClick={(e) => e.stopPropagation()}>
                <div className="px-5 py-4 bg-slate-50 border-b border-slate-100 flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-pmedium text-slate-900 truncate">{viewingVisitorRequest.fullName || 'Visitor'}</p>
                    <span className={`mt-1 inline-flex rounded-full px-2 py-0.5 text-[9px] font-pmedium uppercase tracking-wider ${
                      statusLabel === 'Pending Approval' ? 'bg-amber-100 text-amber-700' :
                      statusLabel === 'Approved' ? 'bg-blue-100 text-blue-700' :
                      statusLabel === 'Checked In' ? 'bg-emerald-100 text-emerald-700' :
                      'bg-red-100 text-red-700'
                    }`}>{statusLabel}</span>
                  </div>
                  <button onClick={() => setViewingVisitorRequest(null)} className="w-8 h-8 shrink-0 bg-white rounded-full flex items-center justify-center text-slate-400 shadow-sm hover:text-red-500 transition-all">
                    <X size={16} />
                  </button>
                </div>
                <div className="px-5 py-4 space-y-3">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <p className="text-[9px] font-pmedium uppercase tracking-widest text-slate-400">Phone</p>
                      <p className="mt-0.5 text-xs font-pmedium text-slate-900">{viewingVisitorRequest.phone || 'Not provided'}</p>
                    </div>
                    <div>
                      <p className="text-[9px] font-pmedium uppercase tracking-widest text-slate-400">Email</p>
                      <p className="mt-0.5 text-xs font-pmedium text-slate-900 truncate">{viewingVisitorRequest.email || 'Not provided'}</p>
                    </div>
                    <div>
                      <p className="text-[9px] font-pmedium uppercase tracking-widest text-slate-400">Company</p>
                      <p className="mt-0.5 text-xs font-pmedium text-slate-900">{viewingVisitorRequest.company || 'Individual'}</p>
                    </div>
                    <div>
                      <p className="text-[9px] font-pmedium uppercase tracking-widest text-slate-400">Purpose</p>
                      <p className="mt-0.5 text-xs font-pmedium text-slate-900">{viewingVisitorRequest.purpose || 'Not specified'}</p>
                    </div>
                  </div>
                  <div>
                    <p className="text-[9px] font-pmedium uppercase tracking-widest text-slate-400">Reason to Meet</p>
                    <p className="mt-0.5 text-xs font-pmedium text-slate-700 leading-relaxed">{viewingVisitorRequest.reason || 'No reason added.'}</p>
                  </div>
                  <div className="flex flex-wrap gap-x-4 gap-y-1 text-[10px] font-pmedium text-slate-400 border-t border-slate-100 pt-3">
                    <span>Requested: {formatClockTime(viewingVisitorRequest.createdAt)}</span>
                    <span>Check-In: {formatClockTime(viewingVisitorRequest.checkInAt)}</span>
                    <span>Check-Out: {formatClockTime(viewingVisitorRequest.checkOutAt)}</span>
                  </div>
                  {viewingVisitorRequest.rejectionReason ? (
                    <div className="rounded-xl border border-red-100 bg-red-50 px-3 py-2">
                      <p className="text-[9px] font-pmedium uppercase tracking-widest text-red-500">Rejection Reason</p>
                      <p className="mt-0.5 text-xs font-pmedium text-red-700">{viewingVisitorRequest.rejectionReason}</p>
                    </div>
                  ) : null}
                </div>
                {isPending && (
                  <div className="px-5 py-3 bg-slate-50 border-t border-slate-100 flex gap-2.5">
                    <button
                      type="button"
                      onClick={() => handleVisitorRequestDecision(viewingVisitorRequest, 'approved')}
                      disabled={isReviewing}
                      className="flex-1 rounded-xl border border-emerald-200 px-3 py-2 text-[10px] font-black uppercase tracking-wider text-emerald-600 hover:bg-emerald-50 disabled:opacity-60"
                    >
                      Accept
                    </button>
                    <button
                      type="button"
                      onClick={() => { setRejectingVisitorRequest(viewingVisitorRequest); setRejectVisitorReason(''); }}
                      disabled={isReviewing}
                      className="flex-1 rounded-xl border border-red-200 px-3 py-2 text-[10px] font-black uppercase tracking-wider text-red-600 hover:bg-red-50 disabled:opacity-60"
                    >
                      Reject
                    </button>
                  </div>
                )}
              </div>
            </div>
          );
        })()}

        {rejectingVisitorRequest && canManageTenant && (
          <div className="fixed inset-0 z-[210] flex items-center justify-center p-4 bg-[#0F172A]/70 backdrop-blur-sm" onClick={() => setRejectingVisitorRequest(null)}>
            <div className="w-full max-w-sm rounded-2xl bg-white shadow-2xl overflow-hidden" onClick={(e) => e.stopPropagation()}>
              <div className="px-5 py-4 bg-slate-50 border-b border-slate-100 flex items-start justify-between gap-3">
                <p className="font-pmedium text-slate-900">Reject {rejectingVisitorRequest.fullName || 'this visitor'}?</p>
                <button onClick={() => setRejectingVisitorRequest(null)} className="w-8 h-8 shrink-0 bg-white rounded-full flex items-center justify-center text-slate-400 shadow-sm hover:text-red-500 transition-all">
                  <X size={16} />
                </button>
              </div>
              <div className="px-5 py-4 space-y-2">
                <label className="text-[9px] font-pmedium uppercase tracking-widest text-slate-400">Reason for rejection</label>
                <textarea
                  autoFocus
                  rows={3}
                  value={rejectVisitorReason}
                  onChange={(e) => setRejectVisitorReason(e.target.value)}
                  placeholder="Let the front desk know why this request is being rejected"
                  className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-xs font-pmedium text-slate-900 outline-none transition-all focus:ring-2 focus:ring-red-200 focus:border-red-300 resize-none"
                />
              </div>
              <div className="px-5 py-3 bg-slate-50 border-t border-slate-100 flex gap-2.5">
                <button
                  type="button"
                  onClick={() => setRejectingVisitorRequest(null)}
                  className="flex-1 rounded-xl border border-slate-200 px-3 py-2 text-[10px] font-black uppercase tracking-wider text-slate-500 hover:bg-slate-100"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={submitVisitorRejection}
                  disabled={!rejectVisitorReason.trim() || Boolean(reviewingVisitorRequestId)}
                  className="flex-1 rounded-xl bg-red-600 px-3 py-2 text-[10px] font-black uppercase tracking-wider text-white hover:bg-red-700 disabled:opacity-60"
                >
                  Confirm Reject
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ── Tickets + Team Snapshot + Tenant Summary ── */}
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
          <div className="rounded-xl border border-slate-200 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)] p-5 flex flex-col min-h-[360px]" data-tour="tenant-dash-tickets">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-[11px] font-pmedium uppercase tracking-[0.08em] text-[#1E3D73]">{canManageTenant ? 'Company Tickets' : 'My Tickets'}</h2>
              <Link to="/dashboard/tenant/tickets" className="text-[10px] font-pmedium uppercase tracking-widest text-[#2563EB] hover:underline">View All</Link>
            </div>

            <div className="flex flex-1 flex-col gap-3 overflow-y-auto">
              {visibleTickets.slice(0, 4).map((ticket) => (
                <Link key={ticket.recordId || ticket.id} to="/dashboard/tenant/tickets" className="block rounded-xl border border-slate-100 bg-slate-50/70 p-4 transition-colors hover:border-blue-200 hover:bg-blue-50/40">
                  <div className="mb-2 flex items-start justify-between gap-3">
                    <span className="text-[10px] font-pmedium text-slate-500">{ticket.id}</span>
                    <span className={`rounded-full px-2 py-0.5 text-[9px] font-pmedium uppercase tracking-wider ${isOpenTicket(ticket) ? 'bg-amber-50 text-amber-700' : 'bg-emerald-50 text-emerald-700'}`}>
                      {normalizeText(ticket.status || 'Open')}
                    </span>
                  </div>
                  <p className="mb-2 text-[12px] font-pmedium text-slate-800 line-clamp-1">{ticket.title}</p>
                  <div className="flex items-center justify-between gap-3 text-[10px] font-pmedium text-slate-400">
                    <span>{ticket.department || 'Administration'}</span>
                    <span>{ticket.assignedTo || ticket.submittedBy || 'Unassigned'}</span>
                  </div>
                </Link>
              ))}

              {visibleTickets.length === 0 && (
                <div className="flex flex-1 flex-col items-center justify-center text-center">
                  <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-slate-50 border border-slate-100 text-slate-400">
                    <Ticket size={20} />
                  </div>
                  <p className="font-pmedium text-slate-700">No support tickets yet</p>
                  <p className="mt-1 text-[12px] font-pregular text-slate-400">Raise a ticket when something needs admin attention.</p>
                </div>
              )}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)] p-5 flex flex-col min-h-[360px]" data-tour="tenant-dash-team">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-[11px] font-pmedium uppercase tracking-[0.08em] text-[#1E3D73]">Team Snapshot</h2>
              <span className="rounded-full bg-blue-50 px-2.5 py-1 text-[10px] font-pmedium uppercase tracking-wider text-blue-700">{employeeCount} Members</span>
            </div>

            <div className="flex-1 space-y-3 overflow-y-auto">
              <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-4">
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-[9px] font-pmedium uppercase tracking-widest text-slate-400">Plan</p>
                    <p className="mt-1 text-[12px] font-pmedium text-slate-900 truncate">{companyPlan}</p>
                  </div>
                  <div className="rounded-xl bg-emerald-50 p-2 text-emerald-600 shrink-0"><Building2 size={16} /></div>
                </div>
                <div className="mt-3 grid grid-cols-2 gap-3">
                  <div className="rounded-xl bg-white p-3 border border-slate-100">
                    <p className="text-[9px] font-pmedium uppercase tracking-widest text-slate-400">Contact</p>
                    <p className="mt-1 text-[11px] font-pmedium text-slate-800 truncate">{companyContact}</p>
                  </div>
                  <div className="rounded-xl bg-white p-3 border border-slate-100">
                    <p className="text-[9px] font-pmedium uppercase tracking-widest text-slate-400">Credits Used</p>
                    <p className="mt-1 text-[11px] font-pmedium text-slate-800">{companyCreditsUsed}</p>
                  </div>
                </div>
              </div>

              <div className="rounded-xl border border-slate-100 bg-white p-4">
                <div className="flex items-center justify-between">
                  <p className="text-[9px] font-pmedium uppercase tracking-widest text-slate-400">Company Credit Usage</p>
                  <span className={`text-[10px] font-pmedium uppercase tracking-widest ${isCreditLow ? 'text-red-600' : 'text-slate-500'}`}>{creditUsagePercent}%</span>
                </div>
                <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-100">
                  <div className={`h-2 rounded-full transition-all ${isCreditLow ? 'bg-red-500' : 'bg-[#2563EB]'}`} style={{ width: `${creditUsagePercent}%` }} />
                </div>
              </div>

              {companyManager && (
                <div className="rounded-xl border border-slate-100 bg-white p-4">
                  <p className="text-[9px] font-pmedium uppercase tracking-widest text-slate-400">Manager</p>
                  <div className="mt-1 flex items-center gap-2 font-pmedium text-slate-900">
                    <UserCheck size={13} className="text-slate-400" />
                    <span className="text-[12px]">{companyManager.name || companyManager.fullName || 'Assigned manager'}</span>
                  </div>
                  <p className="mt-0.5 text-[10px] font-pmedium text-slate-400">{companyManager.email || 'No email on file'}</p>
                </div>
              )}

              <div className="space-y-2 rounded-xl border border-slate-100 bg-white p-4">
                <div className="flex items-center justify-between">
                  <p className="text-[9px] font-pmedium uppercase tracking-widest text-slate-400">Recent Team Members</p>
                  <Users size={13} className="text-slate-400" />
                </div>
                {companyEmployees.slice(0, 4).map((employee: Record<string, any>, index: number) => (
                  <div key={employee?.id || employee?.email || `${index}`} className="flex items-center justify-between rounded-xl bg-slate-50/70 px-3 py-2">
                    <div className="min-w-0">
                      <p className="text-[11px] font-pmedium text-slate-800 truncate">{employee?.name || employee?.fullName || employee?.email || 'Employee'}</p>
                      <p className="text-[9px] font-pmedium uppercase tracking-widest text-slate-400">{employee?.designation || employee?.role || 'Staff'}</p>
                    </div>
                    <span className={`shrink-0 rounded-full px-2 py-0.5 text-[9px] font-pmedium uppercase tracking-wider ${normalizeId(employee?.status || 'active') === 'active' ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'}`}>
                      {normalizeText(employee?.status || 'Active')}
                    </span>
                  </div>
                ))}

                {companyEmployees.length === 0 && (
                  <div className="rounded-xl bg-slate-50/70 px-3 py-4 text-center text-[11px] font-pregular text-slate-500">
                    No embedded team members are available on this tenant record yet.
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)] p-5 flex flex-col min-h-[360px]" data-tour="tenant-dash-balance">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-[11px] font-pmedium uppercase tracking-[0.08em] text-[#1E3D73]">Tenant Summary</h2>
              <span className={`rounded-full px-2.5 py-1 text-[10px] font-pmedium uppercase tracking-wider ${normalizeId(companyStatus) === 'active' ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'}`}>{normalizeText(companyStatus)}</span>
            </div>

            <div className="flex-1 space-y-3 text-[12px] font-pregular text-slate-600">
              <div className="flex items-center justify-between rounded-xl bg-slate-50/70 px-4 py-3">
                <span className="font-pmedium">Visible bookings</span>
                <span className="font-pmedium text-slate-900">{bookingCount}</span>
              </div>
              <div className="flex items-center justify-between rounded-xl bg-slate-50/70 px-4 py-3">
                <span className="font-pmedium">Open support tickets</span>
                <span className="font-pmedium text-slate-900">{openTicketCount}</span>
              </div>
              <div className="flex items-center justify-between rounded-xl bg-slate-50/70 px-4 py-3">
                <span className="font-pmedium">Tenant credits remaining</span>
                <span className={`font-pmedium ${isCreditLow ? 'text-red-600' : 'text-slate-900'}`}>{companyCreditsRemaining}</span>
              </div>
              {tenantSummary && canViewWorkspaceSummary && (
                <div className="rounded-xl bg-slate-50/70 px-4 py-3">
                  <p className="text-[9px] font-pmedium uppercase tracking-widest text-slate-400">Unit Summary</p>
                  <p className="mt-1 text-[12px] font-pmedium text-slate-800">
                    {tenantSummary.totalTenants || 0} tenant companies, {tenantSummary.activeContracts || 0} active contracts.
                  </p>
                </div>
              )}
            </div>

            {canManageTenant && (
              <Link to="/dashboard/tenant/buy-credits" className="mt-4 flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50/70 px-4 py-3.5 transition-colors hover:border-blue-200 hover:bg-blue-50/40">
                <div className="flex items-center gap-3">
                  <div className="rounded-xl bg-emerald-50 p-2 text-emerald-600"><Plus size={16} /></div>
                  <div>
                    <p className="text-[12px] font-pmedium text-slate-900">Request Credits</p>
                    <p className="text-[10px] font-pregular text-slate-500">Ask Sales to add more credits for your team.</p>
                  </div>
                </div>
                <ChevronRight size={16} className="text-slate-300" />
              </Link>
            )}
          </div>
        </div>
      </PageShell>

      {/* Credits alert modal */}
      {showCreditAlert && (
        <div className="fixed inset-0 bg-[#0F172A]/40 backdrop-blur-sm flex items-center justify-center z-50 p-3">
          <div className="bg-white rounded-[2rem] max-w-md w-full shadow-2xl overflow-hidden flex flex-col animate-in zoom-in-95 duration-200 border border-white/70" onClick={(e) => e.stopPropagation()}>
            <div className="p-5 sm:p-6 border-b border-slate-100 bg-amber-50/40 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-11 h-11 rounded-full flex items-center justify-center shadow-sm shrink-0 bg-amber-500 text-white">
                  <CreditCard size={18} />
                </div>
                <div className="min-w-0">
                  <p className="text-[10px] font-pmedium uppercase tracking-widest text-amber-600">Credits alert</p>
                  <h2 className="text-base lg:text-lg font-pmedium tracking-tight text-slate-800">Credits are low / exhausted.</h2>
                </div>
              </div>
              <button onClick={dismissCreditAlert} className="w-8 h-8 bg-white border border-slate-200 rounded-xl flex items-center justify-center text-slate-400 shadow-sm hover:text-slate-700 hover:bg-slate-50 transition-colors shrink-0"><X size={16} /></button>
            </div>

            <div className="p-5 sm:p-6 space-y-5 bg-white">
              <div className="bg-slate-50/60 p-4 rounded-2xl border border-slate-100">
                <p className="text-[12px] font-pmedium leading-relaxed text-slate-600">
                  Buy new credits for this month. Your current tenant balance is{' '}
                  <span className="font-pmedium text-slate-900">{companyCreditsRemaining} credits</span>.
                </p>
              </div>
            </div>

            <div className="p-5 sm:p-6 border-t border-slate-100 bg-white flex justify-end gap-2">
              <button type="button" onClick={dismissCreditAlert} className="w-full sm:w-auto px-4 py-2.5 bg-white text-slate-600 border border-slate-200 rounded-2xl font-pmedium hover:bg-slate-50 transition-all text-[10px] uppercase tracking-widest">
                Later
              </button>
              <Link to="/dashboard/tenant/buy-credits" className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 bg-[#2563EB] text-white px-4 py-2.5 rounded-2xl font-pmedium text-[10px] uppercase tracking-widest shadow-sm hover:bg-primary/95 active:scale-95 transition-all">
                Buy new credits <ChevronRight size={13} strokeWidth={3} />
              </Link>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
