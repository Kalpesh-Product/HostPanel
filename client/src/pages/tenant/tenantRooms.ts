function normalizeText(value: unknown): string {
  return String(value ?? '').trim();
}

function normalizeSearchText(value: unknown): string {
  return normalizeText(value).toLowerCase();
}

function normalizeFloor(value: unknown): string {
  return normalizeText(value);
}

function normalizeWing(value: unknown): string {
  return normalizeText(value).toUpperCase();
}

export interface NormalizedRoom {
  recordId: string;
  name: string;
  type: string;
  resourceCategory: string;
  floor: string;
  wing: string;
  capacity: number;
  credits: number;
  pricePerHour: number;
  pricePerDay: number;
  status: string;
  currentlyBooked: boolean;
  assignmentLabel: string;
  assignedTenantCompanyId: string;
  assignedDepartmentId: string;
  locationLabel: string;
  description: string;
}

function normalizeResourceRoom(resource: Record<string, any>): NormalizedRoom | null {
  const category = normalizeText(resource.resourceCategory || '').toLowerCase();
  const type = normalizeText(resource.type || '').toLowerCase();

  if (
    category === 'open_desk' || category === 'cabin_desk' ||
    type === 'desk' || type === 'cabin' ||
    type.includes('desk') || type.includes('cabin')
  ) return null;

  const derivedType = category === 'conference_room' || type.includes('conference') || type.includes('board')
    ? 'Conference Room'
    : category === 'meeting_room' || type.includes('meeting')
      ? 'Meeting Room'
      : null;

  if (!derivedType) return null;

  return {
    recordId: String(resource.recordId || resource._id || resource.id || resource.resourceCode || ''),
    name: normalizeText(resource.name),
    type: derivedType,
    resourceCategory: category || (derivedType === 'Conference Room' ? 'conference_room' : 'meeting_room'),
    floor: normalizeFloor(resource.floor),
    wing: normalizeWing(resource.wing),
    capacity: Number(resource.capacity || 0),
    credits: Number(resource.credits || 0),
    pricePerHour: Number(resource.pricePerHour || 0),
    pricePerDay: Number(resource.pricePerDay || 0),
    status: normalizeText(resource.status || 'Active'),
    currentlyBooked: Boolean(resource.currentlyBooked),
    assignmentLabel: normalizeText(resource.assignmentLabel || resource.assignedTenantCompanyName || resource.assignedDepartmentName || ''),
    assignedTenantCompanyId: normalizeText(resource.assignedTenantCompanyId || ''),
    assignedDepartmentId: normalizeText(resource.assignedDepartmentId || ''),
    locationLabel: normalizeText(resource.locationLabel || [resource.floor, resource.wing].filter(Boolean).join(' ')),
    description: normalizeText(resource.description || ''),
  };
}

function isBookableRoom(room: NormalizedRoom): boolean {
  const hasPricing = Number(room.pricePerHour || 0) > 0 || Number(room.pricePerDay || 0) > 0;
  const hasCredits = Number(room.credits || 0) > 0;
  return (room.type === 'Meeting Room' || room.type === 'Conference Room')
    && normalizeSearchText(room.status) === 'active'
    && hasPricing && hasCredits && !room.currentlyBooked;
}

export function getTenantBookableRooms(payload: unknown, tenantCompanyId: string): NormalizedRoom[] {
  if (!Array.isArray(payload)) return [];
  return payload
    .map(normalizeResourceRoom)
    .filter((room): room is NormalizedRoom => {
      if (!room || !isBookableRoom(room)) return false;
      if (tenantCompanyId && room.assignedTenantCompanyId && room.assignedTenantCompanyId !== tenantCompanyId) return false;
      return !(tenantCompanyId && room.assignedDepartmentId);
    });
}
