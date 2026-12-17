function normalizeText(value: unknown): string {
  return String(value ?? '').trim();
}

function normalizeId(value: unknown): string {
  return normalizeText(value).toLowerCase();
}

export function toBookingSortKey(booking: Record<string, any>): number {
  if (booking.start) {
    const start = new Date(booking.start).getTime();
    if (Number.isFinite(start)) return start;
  }
  const dv = booking?.date || '';
  const st = booking?.startTime || booking?.checkIn || '00:00';
  const pv = new Date(`${dv}T${st}:00`);
  return Number.isNaN(pv.getTime()) ? 0 : pv.getTime();
}

export function isFutureBooking(booking: Record<string, any>): boolean {
  const sk = toBookingSortKey(booking);
  if (!sk) return false;
  const s = normalizeId(booking?.status || booking?.bookingStatus);
  return s !== 'cancelled' && s !== 'completed' && sk >= Date.now();
}

export function isPastBooking(booking: Record<string, any>): boolean {
  const s = normalizeId(booking?.status || booking?.bookingStatus);
  return s === 'cancelled' || s === 'completed' || getBookingEndTimestamp(booking) <= Date.now();
}

export function isMyBooking(booking: Record<string, any>, currentUserId: string, currentUserName: string, currentUserEmail = ''): boolean {
  const bName = normalizeId(booking?.bookedByName || '').replace(/\s*\((manager|employee|owner)\)\s*$/i, '');
  const uName = normalizeId(currentUserName || '').replace(/\s*\((manager|employee|owner)\)\s*$/i, '');
  return Boolean(
    booking?.isMe ||
    (currentUserId && normalizeId(booking?.bookedByUserId || '') === currentUserId) ||
    (uName && bName === uName) ||
    (currentUserEmail && normalizeId(booking?.bookedByEmail || '') === currentUserEmail),
  );
}

export function isAcceptedInviteForUser(booking: Record<string, any>, currentUserId: string, currentUserEmail = ''): boolean {
  const invite = getInviteForUser(booking, currentUserId, currentUserEmail);
  return Boolean(invite && normalizeId(invite.status) === 'accepted');
}

export function getInviteForUser(booking: Record<string, any>, currentUserId: string, currentUserEmail = ''): Record<string, any> | null {
  const invites = Array.isArray(booking?.invites) ? booking.invites : [];
  return invites.find((i: Record<string, any>) =>
    (currentUserId && normalizeId(i?.invitedUserId || '') === currentUserId) ||
    (currentUserEmail && normalizeId(i?.invitedEmail || '') === currentUserEmail)
  ) || null;
}

export function getBookingEndTimestamp(booking: Record<string, any>): number {
  if (booking.end) return new Date(booking.end).getTime();
  const date = booking.endDate || booking.date;
  const time = booking.endTime || booking.checkOut;
  return date && time ? new Date(`${date}T${time}`).getTime() : NaN;
}

export function isInviteResponseOpen(booking: Record<string, any>, now = Date.now()): boolean {
  const status = normalizeId(booking.status || booking.bookingStatus);
  return status !== 'cancelled' && status !== 'completed' && getBookingEndTimestamp(booking) > now;
}

export function matchesTenantBookingScope(booking: Record<string, any>, tenantCompanyId: string, tenantCompanyName: string, currentUserId: string, currentUserName: string, currentUserEmail: string): boolean {
  if (normalizeId(booking?.bookingType) !== 'tenant') return false;
  const bcId = normalizeId(booking?.bookedByTenantCompanyId || booking?.roomAssignedTenantCompanyId || '');
  const bcName = normalizeId(booking?.bookedByTenantCompanyName || booking?.roomAssignedTenantCompanyName || booking?.clientCompany || '');
  const invite = getInviteForUser(booking, currentUserId, currentUserEmail);
  return Boolean(
    (tenantCompanyId && bcId === tenantCompanyId) ||
    (tenantCompanyName && bcName === tenantCompanyName) ||
    isMyBooking(booking, currentUserId, currentUserName, currentUserEmail) ||
    Boolean(invite && normalizeId(invite.status) === 'accepted'),
  );
}

export function getLiveBookingStatus(booking: Record<string, any>): string {
  const status = normalizeId(booking?.status || booking?.bookingStatus);
  if (status === 'cancelled') return 'Cancelled';
  if (status === 'completed') return 'Completed';
  const startSortKey = toBookingSortKey(booking);
  if (!startSortKey) return status === 'reschedules' ? 'Reschedules' : 'Booked';
  const end = getBookingEndTimestamp(booking);
  if (Date.now() >= end) return 'Completed';
  const startDate = booking.start ? new Date(booking.start) : new Date(startSortKey);
  if (!Number.isNaN(startDate.getTime()) && Date.now() >= startDate.getTime()) return 'In Progress';
  return 'Booked';
}

