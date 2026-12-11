import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import {
  Shield,
  Search,
  ChevronDown,
  X,
  AlertCircle,
  ArrowRight,
  ArrowRightLeft,
  Users,
  Filter,
  UserCheck,
  UserCog,
  Crown,
  Clock,
  UserX,
  Mail,
  User,
} from 'lucide-react';
import PageFrame from '../../components/Pages/PageFrame';
import useAxiosPrivate from '../../hooks/useAxiosPrivate';
import useAuth from '../../hooks/useAuth';

import { updateEmployeeAccess as updateEmployeeAccessRequest } from '../../services/hr';
import {
  getOrganizationOverview,
  linkOrganizationMember,
  removeOrganizationMemberWorkspaceAccess,
  transferOrganizationMember,
  transferOrganizationOwnership,
  updateOrganizationMemberRole,
} from '../../services/organization';
import { statusPillClass } from '../../lib/status-pill';
import UnitScopeSelector, { useUnitScopeOptions, type UnitScope } from '../../components/UnitScopeSelector';
import { getWorkspacePlan, isDepartmentAllowedForPlan } from '../../utils/workspacePlanAccess';

// ─── Types ────────────────────────────────────────────────────────────────────

interface WorkspaceAccess {
  id: string;
  workspaceName?: string;
  location?: string;
  isMain?: boolean;
  accessStatus?: string;
  [key: string]: unknown;
}

interface MappedMember {
  id: string;
  userId: string | null;
  name: string;
  email: string;
  employeeId: string;
  rawRole: string;
  role: string;
  roleGroup: string;
  department: string;
  status: string;
  accountDeleted?: boolean;
  departments: string[];
  grantedModules: string[];
  addOnGrantedModules: string[];
  enabledModules: string[];
  workspaceAccesses: WorkspaceAccess[];
}

interface WorkspaceTransferForm {
  targetWorkspaceId: string;
  role: string;
  departmentIds: string[];
  note: string;
}

interface WorkspaceLinkForm {
  targetWorkspaceIds: string[];
  note: string;
}

interface LinkedWorkspace {
  id: string;
  workspaceName?: string;
  location?: string;
  isCurrentWorkspace?: boolean;
  isMain?: boolean;
  isActive?: boolean;
  isDisabled?: boolean;
  isDeleted?: boolean;
  status?: string;
  selectedPlan?: string;
  departments?: Array<{ id: string; name: string }>;
  [key: string]: unknown;
}

interface OrganizationDepartment {
  _id?: string;
  name?: string;
  isActive?: boolean;
  [key: string]: unknown;
}

interface WorkspaceData {
  enabledModuleIds?: string[];
  workspaceName?: string;
  selectedPlan?: string;
  moduleMap?: {
    sections?: unknown[];
    [key: string]: unknown;
  };
  organizationDepartments?: OrganizationDepartment[];
  [key: string]: unknown;
}

interface MemberAccessDraft {
  db?: Record<string, boolean>;
  // Where each module was granted: "add-ons" when toggled inside the
  // Add-ons catalogue, "normal" for every other section. Used on save to
  // split the grants into grantedModules vs addOnGrantedModules.
  sources?: Record<string, "normal" | "add-ons">;
  [key: string]: Record<string, boolean> | Record<string, "normal" | "add-ons"> | undefined;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

const ROLE_FILTERS = ['All Roles', 'Founder', 'Super-Admin', 'Admin', 'Manager', 'Employee'];
const TRANSFER_ROLE_OPTIONS = [
  { value: 'employee', label: 'Employee' },
  { value: 'manager', label: 'Manager' },
  { value: 'admin', label: 'Admin' },
  { value: 'super_admin', label: 'Super-Admin' },
];

const VISITOR_ACTION_CHILDREN = [
  { id: 'visitors_tab_daily', label: 'Daily Visitors Tab', description: 'Access daily visitors tab on the start page.' },
  { id: 'visitors_tab_history', label: 'Visitor History Tab', description: 'Access visitor history tab on the start page.' },
  { id: 'visitors_tab_bookings', label: 'Bookings Tab', description: 'Access bookings tab on the start page.' },
  { id: 'visitors_tab_clients', label: 'Clients Tab', description: 'Access clients tab on the start page.' },
  { id: 'visitors_mode_standard', label: 'Standard Visitor Tab', description: 'Access Standard Visitor tab in New Frontdesk Action.' },
  { id: 'visitors_mode_workspace_tour', label: 'Unit Tour Tab', description: 'Access Unit Tour tab in New Frontdesk Action.' },
  { id: 'visitors_mode_walkin_booking', label: 'Walk-in Booking Tab', description: 'Access Walk-in Booking tab in New Frontdesk Action.' },
  { id: 'visitors_mode_verify_booking', label: 'Verify Booking Tab', description: 'Access Verify Booking ID tab in New Frontdesk Action.' },
];

const VISITOR_STANDARD_CHILDREN = [
  { id: 'visitors_standard_type_standard', label: 'Standard Subtab', description: 'Access Standard subtab inside Standard Visitor.' },
  { id: 'visitors_standard_type_department', label: 'Department Subtab', description: 'Access Department subtab inside Standard Visitor.' },
  { id: 'visitors_standard_type_tenant', label: 'Tenant Subtab', description: 'Access Tenant subtab inside Standard Visitor.' },
];

const VISITOR_PARENT_ALIASES = new Set([
  'visitor-management',
  'visitors-management',
  'manage_visitors',
]);

const ORGANIZATION_TAB_CHILDREN = [
  { id: 'org_tab_users', label: 'Platform Users Tab', description: 'Access users tab in Organization Management.' },
  { id: 'org_tab_departments', label: 'Departments Tab', description: 'Access departments tab in Organization Management.' },
];

const ORGANIZATION_USERS_ACTION_CHILDREN = [
  { id: 'org_users_invite_member', label: 'Invite Member', description: 'Invite/add users from Organization Management.' },
  { id: 'org_users_change_role', label: 'Change Role', description: 'Promote/demote and update member roles.' },
  { id: 'org_users_toggle_access', label: 'Toggle Access', description: 'Enable or disable member access.' },
];

const ORGANIZATION_DEPARTMENTS_ACTION_CHILDREN = [
  { id: 'org_departments_create', label: 'Create Department', description: 'Create new departments.' },
  { id: 'org_departments_edit', label: 'Edit Department', description: 'Update department details and configuration.' },
  { id: 'org_departments_assign_manager', label: 'Assign Manager', description: 'Assign department manager.' },
  { id: 'org_departments_assign_acting_manager', label: 'Assign Acting Manager', description: 'Assign acting manager for department.' },
  { id: 'org_departments_remove_acting_manager', label: 'Remove Acting Manager', description: 'Remove acting manager assignment.' },
];

const ORGANIZATION_PARENT_ALIASES = new Set([
  'organization-management',
]);

function Switch({ checked, disabled, onCheckedChange }: { checked: boolean; disabled?: boolean; onCheckedChange: (val: boolean) => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onCheckedChange(!checked)}
      className={`relative h-6 w-11 rounded-full transition ${
        checked ? 'bg-[#2563EB]' : 'bg-slate-300'
      } ${disabled ? 'opacity-60 cursor-not-allowed' : ''}`}
    >
      <span
        className={`absolute top-0.5 h-5 w-5 rounded-full bg-white transition ${
          checked ? 'left-5' : 'left-0.5'
        }`}
      />
    </button>
  );
}

function isOwnerLikeMember(member: { rawRole?: string } | null = null) {
  const normalized = normalizeRole(member?.rawRole || '');
  return normalized === 'owner';
}

function normalizeRole(value = '') {
  return value.toString().trim().toLowerCase().replace(/[\s-]+/g, '_');
}

function getRoleGroup(role = '') {
  const normalized = normalizeRole(role);

  if (normalized === 'owner') {
    return 'Founder';
  }

  if (normalized === 'super_admin' || normalized === 'superadmin') {
    return 'Super-Admin';
  }

  if (normalized === 'admin' || normalized === 'admin_manager') {
    return 'Admin';
  }

  if (
    normalized === 'manager' ||
    normalized === 'hr' ||
    normalized === 'hr_manager' ||
    normalized === 'sales_manager' ||
    normalized === 'finance_manager' ||
    normalized === 'tech_manager' ||
    normalized === 'it_manager' ||
    normalized === 'maintenance_manager' ||
    normalized === 'facilities_manager'
  ) {
    return 'Manager';
  }

  if (normalized === 'employee' || normalized === 'hr') {
    return 'Employee';
  }

  return normalized.replace(/_/g, ' ').replace(/\b\w/g, (char) => char.toUpperCase()) || 'Employee';
}

function getRoleLabel(role = '') {
  const normalized = normalizeRole(role);

  if (normalized === 'owner') return 'Founder';
  if (normalized === 'super_admin' || normalized === 'superadmin') return 'Super-Admin';
  if (normalized === 'admin' || normalized === 'admin_manager') return 'Admin';

  if (
    normalized === 'manager' ||
    normalized === 'hr_manager' ||
    normalized === 'sales_manager' ||
    normalized === 'finance_manager' ||
    normalized === 'tech_manager' ||
    normalized === 'it_manager' ||
    normalized === 'maintenance_manager' ||
    normalized === 'facilities_manager'
  ) {
    return 'Manager';
  }

  if (normalized === 'hr') return 'HR Manager';

  if (normalized === 'employee') return 'Employee';

  return role
    .toString()
    .trim()
    .replace(/[_-]+/g, ' ')
    .replace(/\b\w/g, (char) => char.toUpperCase()) || 'Employee';
}

function normalizeModuleKey(value = '') {
  return String(value || '').trim().toLowerCase().replace(/[\s_]+/g, '-');
}

function expandModuleAliases(values: string[] = []) {
  // Keep only exact normalized ids to allow independent control across sections.
  return new Set(values.map((value) => normalizeModuleKey(value)).filter(Boolean));
}

function resolveCanonicalModuleId(rawValue = '', aliasToCanonical = new Map()) {
  const normalized = normalizeModuleKey(rawValue);
  const direct = aliasToCanonical.get(normalized);
  if (direct) return direct;

  if (normalized.startsWith('administration-')) {
    const withoutPrefix = normalized.slice('administration-'.length);
    if (withoutPrefix === 'visitor-management') {
      const adminVisitor = aliasToCanonical.get('visitors-management');
      if (adminVisitor) return adminVisitor;
    }
    const prefixedMatch = aliasToCanonical.get(withoutPrefix);
    if (prefixedMatch) return prefixedMatch;
  }

  if (normalized === 'housekeeping') {
    const housekeeping = aliasToCanonical.get('house-keeping');
    if (housekeeping) return housekeeping;
  }

  const segments = normalized.split('-').filter(Boolean);
  if (segments.length > 1) {
    const stripped = segments.slice(1).join('-');
    const strippedMatch = aliasToCanonical.get(stripped);
    if (strippedMatch) return strippedMatch;
  }

  return normalized;
}

function resolveDepartmentKey(value = '') {
  const normalized = normalizeModuleKey(value);
  if (normalized.includes('administration') || normalized === 'admin') return 'administration';
  if (normalized.includes('sales')) return 'sales';
  if (normalized.includes('finance') || normalized.includes('accounting')) return 'finance';
  if (normalized.includes('maintenance') || normalized.includes('facilities') || normalized.includes('operations')) return 'maintenance';
  if (normalized.includes('technology') || normalized.includes('tech')) return 'technology';
  if (normalized === 'it' || normalized.includes('information-technology')) return 'it';
  if (normalized.includes('hr')) return 'hr';
  return normalized;
}

function getRoleRank(role = '') {
  const group = getRoleGroup(role);
  if (group === 'Founder') return 4;
  if (group === 'Super-Admin') return 3;
  if (group === 'Admin') return 2;
  if (group === 'Manager') return 1;
  return 0;
}

function getTransferRoleValue(role = '') {
  const group = getRoleGroup(role);

  if (group === 'Super-Admin') return 'super_admin';
  if (group === 'Admin') return 'admin';
  if (group === 'Manager') return 'manager';
  return 'employee';
}

function getInitials(name = '') {
  return name
    .split(' ')
    .filter(Boolean)
    .map((part) => part[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();
}

function getStatusBadge(status: string) {
  switch ((status || '').toLowerCase()) {
    case 'joined':
      return <span className={statusPillClass("Active")}>Active</span>;
    case 'accepted':
      return <span className={statusPillClass("Accepted")}>Accepted</span>;
    case 'pending':
      return <span className={statusPillClass("Pending")}>Pending</span>;
    case 'invited':
      return <span className={statusPillClass("Invited")}>Invited</span>;
    case 'disabled':
      return <span className={statusPillClass("Disabled")}>Disabled</span>;
    default:
      return <span className={statusPillClass(status || 'Unknown')}>{status || 'Unknown'}</span>;
  }
}

function getDepartmentLabel(member: { departmentNames?: string[]; departments?: string[] } = {}) {
  const departments = Array.isArray(member.departmentNames) && member.departmentNames.length > 0
    ? member.departmentNames
    : Array.isArray(member.departments)
      ? member.departments
      : [];

  if (departments.length === 0) {
    return 'All Departments';
  }

  return departments.join(' / ');
}

function mapOverviewMember(member: Record<string, unknown> = {}): MappedMember {
  return {
    id: String(member.id || member.userId || member.email || member.name || ''),
    userId: (member.userId as string) || null,
    name: String(member.name || member.fullName || 'Unknown'),
    email: String(member.email || ''),
    employeeId: String(member.employeeId || ''),
    rawRole: String(member.role || 'employee'),
    role: getRoleLabel(String(member.role || '')),
    roleGroup: getRoleGroup(String(member.role || '')),
    department: getDepartmentLabel(member as { departmentNames?: string[]; departments?: string[] }),
    status: String(member.status || 'joined'),
    accountDeleted: Boolean(member.accountDeleted),
    departments: Array.isArray(member.departmentNames)
      ? (member.departmentNames as string[])
      : Array.isArray(member.departments)
        ? (member.departments as string[])
        : [],
    grantedModules: Array.isArray(member.grantedModules) ? (member.grantedModules as string[]) : [],
    addOnGrantedModules: Array.isArray(member.addOnGrantedModules) ? (member.addOnGrantedModules as string[]) : [],
    enabledModules: Array.isArray(member.enabledModules) ? (member.enabledModules as string[]) : [],
    workspaceAccesses: Array.isArray(member.workspaceAccesses) ? (member.workspaceAccesses as WorkspaceAccess[]) : [],
  };
}

export default function AccessGrantsPage() {
  const navigate = useNavigate();
  const axiosPrivate = useAxiosPrivate();
  const { auth, setAuth } = useAuth();
  const isReadOnlySession = Boolean(auth?.impersonation);
  const currentUser = (auth?.user ?? null) as Record<string, any> | null;
  const currentRole = normalizeRole(String(currentUser?.workspaceMembership?.role || currentUser?.role || ''));
  const isFounderRole = currentRole === 'owner' || currentRole === 'founder';
  const isSuperAdminRole = currentRole === 'super_admin';
  const canEditAccessGrants = isFounderRole;
  const canManageCrossUnitAccess = isFounderRole || isSuperAdminRole;
  const canManageAnyAccess = canEditAccessGrants || canManageCrossUnitAccess;
  const canManageModuleAccess =
    currentRole === 'owner' || currentRole === 'founder' || currentRole === 'super_admin';

  const [selectedRole, setSelectedRole] = useState('All Roles');
  const [searchQuery, setSearchQuery] = useState('');
  const [showDetailPanel, setShowDetailPanel] = useState(false);
  const [selectedUser, setSelectedUser] = useState<MappedMember | null>(null);
  const [showTransferDialog, setShowTransferDialog] = useState(false);
  const [showTransferWarning, setShowTransferWarning] = useState(false);
  const [transferTargetUserId, setTransferTargetUserId] = useState('');
  const [linkedWorkspaces, setLinkedWorkspaces] = useState<LinkedWorkspace[]>([]);
  const [showWorkspaceTransferDialog, setShowWorkspaceTransferDialog] = useState(false);
  const [showWorkspaceLinkDialog, setShowWorkspaceLinkDialog] = useState(false);
  const [showWorkspaceRemoveDialog, setShowWorkspaceRemoveDialog] = useState(false);
  const [workspaceRemoveTargetIds, setWorkspaceRemoveTargetIds] = useState<string[]>([]);
  const [workspaceTransferForm, setWorkspaceTransferForm] = useState<WorkspaceTransferForm>({
    targetWorkspaceId: '',
    role: 'employee',
    departmentIds: [],
    note: '',
  });
  const [workspaceLinkForm, setWorkspaceLinkForm] = useState<WorkspaceLinkForm>({
    targetWorkspaceIds: [],
    note: '',
  });
  const [showMemberAccessDialog, setShowMemberAccessDialog] = useState(false);
  const [memberAccessTarget, setMemberAccessTarget] = useState<MappedMember | null>(null);
  const [memberAccessDraft, setMemberAccessDraft] = useState<MemberAccessDraft>({});
  const [expandedAccessModules, setExpandedAccessModules] = useState<Record<string, boolean>>({});
  // isTargetEmployee to select employee and manager roles, to restrict access to core modules for these roles
  const isTargetEmployee = !!memberAccessTarget && (normalizeRole(memberAccessTarget.rawRole) === 'employee' || normalizeRole(memberAccessTarget.rawRole) === 'manager');
  const [expandedDepartmentGroups, setExpandedDepartmentGroups] = useState<Record<string, boolean>>({});
  const [members, setMembers] = useState<MappedMember[]>([]);
  const [workspace, setWorkspace] = useState<WorkspaceData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const enabledWorkspaceModuleKeys = useMemo(() => {
    const workspaceRaw = Array.isArray(workspace?.enabledModuleIds) ? workspace.enabledModuleIds : [];
    const raw = [...workspaceRaw];
    const expanded = raw.flatMap((value) => {
      const normalized = normalizeModuleKey(String(value || ''));
      if (!normalized) return [];
      const values = [normalized];
      if (normalized.startsWith('administration-')) {
        values.push(normalized.slice('administration-'.length));
      }
      return values;
    });
    const normalizedExpanded = new Set(expanded.map((value) => normalizeModuleKey(value)));
    if (normalizedExpanded.has('organization-management')) {
      [
        'org_tab_users',
        'org_tab_departments',
        'org_users_invite_member',
        'org_users_change_role',
        'org_users_toggle_access',
        'org_departments_create',
        'org_departments_edit',
        'org_departments_assign_manager',
        'org_departments_assign_acting_manager',
        'org_departments_remove_acting_manager',
      ].forEach((moduleId) => normalizedExpanded.add(normalizeModuleKey(moduleId)));
    }
    return normalizedExpanded;
  }, [workspace?.enabledModuleIds]);

  const getModuleChildren = (moduleId = '') => {
    const normalized = normalizeModuleKey(moduleId);
    const isEnabled = (key = '') => enabledWorkspaceModuleKeys.has(normalizeModuleKey(key));
    if (VISITOR_PARENT_ALIASES.has(normalized)) {
      const hasAnyStandardSubtype =
        isEnabled('visitors_standard_type_standard') ||
        isEnabled('visitors_standard_type_department') ||
        isEnabled('visitors_standard_type_tenant');
      return VISITOR_ACTION_CHILDREN.filter((child) => {
        const childKey = normalizeModuleKey(child.id);
        if (childKey === 'visitors-mode-standard') {
          return isEnabled(childKey) || hasAnyStandardSubtype;
        }
        return isEnabled(childKey);
      });
    }
    if (normalized === 'visitors-mode-standard') {
      return VISITOR_STANDARD_CHILDREN.filter((child) =>
        enabledWorkspaceModuleKeys.has(normalizeModuleKey(child.id)),
      );
    }
    if (ORGANIZATION_PARENT_ALIASES.has(normalized)) {
      return ORGANIZATION_TAB_CHILDREN.filter((child) => isEnabled(child.id));
    }
    if (normalized === 'org-tab-users') {
      return ORGANIZATION_USERS_ACTION_CHILDREN.filter((child) => isEnabled(child.id));
    }
    if (normalized === 'org-tab-departments') {
      return ORGANIZATION_DEPARTMENTS_ACTION_CHILDREN.filter((child) => isEnabled(child.id));
    }
    return [];
  };

  const collectChildIds = (moduleId = '') => {
    const direct = getModuleChildren(moduleId);
    if (!direct.length) return [];
    return direct.flatMap((child) => [child.id, ...collectChildIds(child.id)]);
  };

  // Grants made inside the Add-ons catalogue are stored separately
  // (addOnGrantedModules) so the sidebar renders them only under Add-ons.
  const getSectionSource = (sectionKey = ''): 'normal' | 'add-ons' =>
    normalizeModuleKey(sectionKey) === 'add-ons' ? 'add-ons' : 'normal';

  const isModuleCheckedFromDraft = (moduleId = '', draft: Record<string, boolean> = {}, includeChildren = true) => {
    const directChecked = Boolean(draft?.[moduleId]);
    if (directChecked) return true;
    if (!includeChildren) return false;
    const childIds = collectChildIds(moduleId);
    return childIds.some((childId) => Boolean(draft?.[childId]));
  };

  // Unit scope: founders who belong to more than one unit can review another
  // unit's grants without switching session. "All Units" is not offered
  // because a member record belongs to exactly one unit.
  const { canSwitch: canSwitchUnits } = useUnitScopeOptions();
  const [unitScope, setUnitScope] = useState<UnitScope>('current');
  // "All Units" is a read-only combined view: rows show their unit, and the
  // per-member actions (plus ownership transfer) stay off until one unit is
  // picked again, so a save can never land on the wrong unit.
  const isAllUnitsView = unitScope === 'all';
  const unitTargetId = unitScope !== 'current' && unitScope !== 'all' ? unitScope : undefined;
  const canSelectUnit = canSwitchUnits && (isFounderRole || isSuperAdminRole);

  const loadAccessGrants = useCallback(async (showLoading = false) => {
    if (showLoading) {
      setIsLoading(true);
    }

    try {
      const response = await getOrganizationOverview(
        axiosPrivate,
        isAllUnitsView ? 'all' : unitTargetId,
      );
      const payload = response?.data?.data || {};
      const nextMembers = Array.isArray(payload.teamMembers) ? payload.teamMembers : [];

      setWorkspace(payload.workspace || null);
      setLinkedWorkspaces(Array.isArray(payload.linkedWorkspaces) ? payload.linkedWorkspaces : []);
      setMembers(
        nextMembers
          .filter((member) => member?.userId && member?.status !== 'pending')
          .map(mapOverviewMember),
      );
    } catch (error) {
      toast.error((error as Error).message || 'Failed to load access grants.');
    } finally { 
      if (showLoading) {
        setIsLoading(false);
      }
    }
  }, [axiosPrivate, unitTargetId, isAllUnitsView]);

  useEffect(() => {
    void loadAccessGrants(true);
  }, [loadAccessGrants]);

  const users = useMemo(() => members, [members]);
  const workspacePlan = getWorkspacePlan({ selectedPlan: workspace?.selectedPlan });
  const transferWorkspaceOptions = useMemo(
    () =>
      linkedWorkspaces.filter(
        (item) =>
          !item?.isCurrentWorkspace &&
          item?.isActive !== false &&
          item?.isDeleted !== true,
      ),
    [linkedWorkspaces],
  );
  const selectedUserRole = normalizeRole(selectedUser?.rawRole || '');
  const selectedUserJoined = String(selectedUser?.status || '').trim().toLowerCase() === 'joined';
  const selectedUserLocked =
    Boolean(selectedUser?.accountDeleted) ||
    String(selectedUser?.status || '').trim().toLowerCase() === 'disabled';
  const canManageSelectedUserAcrossUnits = Boolean(selectedUser) && (
    isFounderRole || !['owner', 'founder', 'super_admin'].includes(selectedUserRole)
  );
  const currentWorkspaceId = String(workspace?.id || '');
  // Ownership transfer may only be initiated from the account's main unit (the
  // unit the founder was first registered on, which can never be deleted).
  const mainWorkspaceId = linkedWorkspaces.find((item) => item?.isMain === true)?.id
    ? String(linkedWorkspaces.find((item) => item?.isMain === true)?.id || '')
    : '';
  const isMainUnitWorkspace = Boolean(mainWorkspaceId && currentWorkspaceId === mainWorkspaceId);
  const userOtherUnitAccessCount = Array.isArray(selectedUser?.workspaceAccesses)
    ? selectedUser.workspaceAccesses.filter((access) => String(access?.id || '') !== currentWorkspaceId).length
    : 0;
  // A transfer moves the user entirely into the destination unit, so it is
  // only possible when they have no other unit access (any linked unit is a
  // valid target). If they are linked to any other unit, those unit accesses
  // must be removed first before a transfer becomes possible.
  const transferTargetOptions = useMemo(() => {
    if (!selectedUser) return [];
    const userOtherIds = new Set(
      (Array.isArray(selectedUser.workspaceAccesses) ? selectedUser.workspaceAccesses : [])
        .filter((access) => String(access?.id || '') !== currentWorkspaceId)
        .map((item) => String(item?.id || '')),
    );
    if (userOtherIds.size > 0) return [];
    return transferWorkspaceOptions;
  }, [selectedUser, transferWorkspaceOptions, currentWorkspaceId]);
  const canTransferMembers =
    canManageCrossUnitAccess && canManageSelectedUserAcrossUnits && selectedUserJoined && transferTargetOptions.length > 0;
  const linkWorkspaceOptions = useMemo(() => {
    const activeWorkspaceIds = new Set(
      Array.isArray(selectedUser?.workspaceAccesses)
        ? selectedUser.workspaceAccesses.map((item) => String(item?.id || ''))
        : [],
    );

    return transferWorkspaceOptions.filter((item) => !activeWorkspaceIds.has(String(item.id)));
  }, [selectedUser, transferWorkspaceOptions]);
  const canLinkMembers =
    canManageCrossUnitAccess && canManageSelectedUserAcrossUnits && selectedUserJoined && linkWorkspaceOptions.length > 0;
  const removableWorkspaceOptions = useMemo(
    () =>
      (Array.isArray(selectedUser?.workspaceAccesses) ? selectedUser.workspaceAccesses : []).filter(
        (access) =>
          String(access?.id || '') !== String(workspace?.id || '') && access?.isMain !== true,
      ),
    [selectedUser, workspace],
  );
  const canRemoveUnitAccess =
    isFounderRole &&
    Boolean(selectedUser) &&
    !['owner', 'founder'].includes(selectedUserRole) &&
    removableWorkspaceOptions.length > 0;
  const selectedTransferWorkspace = useMemo(
    () => transferTargetOptions.find((item) => String(item.id) === String(workspaceTransferForm.targetWorkspaceId)) || null,
    [transferTargetOptions, workspaceTransferForm.targetWorkspaceId],
  );
  const selectedTransferRole = useMemo(
    () => TRANSFER_ROLE_OPTIONS.find((option) => option.value === workspaceTransferForm.role) || TRANSFER_ROLE_OPTIONS[0],
    [workspaceTransferForm.role],
  );
  const selectedTransferWorkspacePlan = getWorkspacePlan({ selectedPlan: selectedTransferWorkspace?.selectedPlan });
  const selectedTransferDepartmentOptions = (
    Array.isArray(selectedTransferWorkspace?.departments) ? selectedTransferWorkspace.departments : []
  ).filter((department) => isDepartmentAllowedForPlan(selectedTransferWorkspacePlan, department?.name));
  const currentWorkspaceDepartmentOptions = useMemo(
    () =>
      Array.isArray(workspace?.organizationDepartments)
        ? workspace.organizationDepartments
            .filter((department) => department?.isActive !== false)
            .map((department) => ({
              id: String(department?._id || ''),
              name: String(department?.name || '').trim(),
            }))
            .filter((department) => department.id && department.name)
            .filter((department) => isDepartmentAllowedForPlan(workspacePlan, department.name))
        : [],
    [workspace, workspacePlan],
  );
  const isAdminTransferRole = workspaceTransferForm.role === 'admin';
  const isSuperAdminTransferRole = workspaceTransferForm.role === 'super_admin';
  const selectedSingleTransferDepartmentId = workspaceTransferForm.departmentIds[0] || '';
  const canSubmitWorkspaceTransfer =
    Boolean(workspaceTransferForm.targetWorkspaceId) &&
    (isSuperAdminTransferRole || workspaceTransferForm.departmentIds.length > 0);

  const filteredUsers = useMemo(() => {
    const normalizedSearch = searchQuery.toLowerCase().trim();

    return users.filter((user) => {
      const matchesRole = selectedRole === 'All Roles' || user.roleGroup === selectedRole;
      const matchesSearch =
        !normalizedSearch ||
        user.name.toLowerCase().includes(normalizedSearch) ||
        user.email.toLowerCase().includes(normalizedSearch) ||
        user.employeeId.toLowerCase().includes(normalizedSearch) ||
        user.department.toLowerCase().includes(normalizedSearch) ||
        user.role.toLowerCase().includes(normalizedSearch);

      return matchesRole && matchesSearch;
    });
  }, [users, searchQuery, selectedRole]);

  const stats = useMemo(() => {
    const countByGroup = (group) => users.filter((user) => user.roleGroup === group).length;

    return {
      owner: countByGroup('Founder'),
      superAdmin: countByGroup('Super-Admin'),
      admin: countByGroup('Admin'),
      manager: countByGroup('Manager'),
      employee: countByGroup('Employee'),
    };
  }, [users]);

  const eligibleOwnershipCandidates = useMemo(
    () =>
      users.filter(
        (user) =>
          user.roleGroup === 'Super-Admin' &&
          user.status === 'joined',
      ),
    [users],
  );

  const transferTargetUser = useMemo(
    () => users.find((user) => String(user.id) === String(transferTargetUserId)) || null,
    [users, transferTargetUserId],
  );

  // Ownership handover always covers the whole account. Unit IDs are derived
  // from the linked-unit list so there is no partial-transfer selection state.
  const ownershipTransferWorkspaceIds = useMemo(
    () =>
      Array.from(
        new Set([
          currentWorkspaceId,
          ...linkedWorkspaces.map((item) => String(item.id || '')),
        ].filter(Boolean)),
      ),
    [linkedWorkspaces, currentWorkspaceId],
  );

  const getRoleBadge = (group) => {
    switch (group) {
      case 'Founder':
        return <span className={statusPillClass("Founder")}>Founder</span>;
      case 'Super-Admin':
        return <span className={statusPillClass("Super Admin")}>Super Admin</span>;
      case 'Admin':
        return <span className={statusPillClass("Admin")}>Admin</span>;
      case 'Manager':
        return <span className={statusPillClass("Manager")}>Manager</span>;
      case 'Employee':
      default:
        return <span className={statusPillClass("Employee")}>Employee</span>;
    }
  };

  const linkedWorkspaceStatusLabel = (item: LinkedWorkspace): string => {
    if (item?.isDeleted) return 'Deleted';
    if (item?.isDisabled || item?.isActive === false) return 'Disabled';
    return '';
  };

  const workspaceAccessSections = useMemo(() => {
    const sections = (Array.isArray(workspace?.moduleMap?.sections) ? workspace.moduleMap.sections : []) as any[];
    const aliasToCanonical = new Map();
    sections.forEach((section) => {
      (Array.isArray(section?.items) ? section.items : []).forEach((item) => {
        const itemId = String(item?.id || '').trim();
        const itemLabel = String(item?.label || '').trim();
        if (itemId) aliasToCanonical.set(normalizeModuleKey(itemId), itemId);
        if (itemLabel) aliasToCanonical.set(normalizeModuleKey(itemLabel), itemId);
        (Array.isArray(item?.tabs) ? item.tabs : []).forEach((tab) => {
          const tabId = String(tab?.id || '').trim();
          const tabLabel = String(tab?.label || '').trim();
          if (tabId) aliasToCanonical.set(normalizeModuleKey(tabId), tabId);
          if (tabLabel) aliasToCanonical.set(normalizeModuleKey(tabLabel), tabId);
        });
      });
    });

    const selectedEnabledRaw = Array.isArray(workspace?.enabledModuleIds)
      ? workspace.enabledModuleIds
      : [];
    const enabledCanonical = new Set(
      selectedEnabledRaw
        .map((item) => resolveCanonicalModuleId(String(item || ''), aliasToCanonical))
        .filter(Boolean),
    );
    const rawEnabledNormalized = new Set(
      selectedEnabledRaw.map((item) => normalizeModuleKey(String(item || ''))).filter(Boolean),
    );
    const hasWebsiteBuilderEnabled =
      enabledCanonical.has('website-builder') ||
      enabledCanonical.has('tech-website-builder') ||
      rawEnabledNormalized.has('website-builder') ||
      rawEnabledNormalized.has('tech-website-builder');

    const mappedSections = sections
      .map((section) => {
        const sectionKey = normalizeModuleKey(
          section?.sectionId || section?.sectionLabel || '',
        );

        let sectionItems = Array.isArray(section?.items)
          ? section.items
          : [];

        // In Add-ons, hide everything from Dashboard through Analytics.
        // Only modules listed after Analytics will remain visible.
        if (sectionKey === 'add-ons') {
          const analyticsIndex = sectionItems.findIndex(
            (item) => normalizeModuleKey(item?.id) === 'analytics',
          );

          if (analyticsIndex !== -1) {
            sectionItems = sectionItems.slice(analyticsIndex + 1);
          }
        }

        const modules = sectionItems.flatMap((item) => {
          if (Array.isArray(item?.tabs) && item.tabs.length > 0) {
            return item.tabs
              .filter((tab) => {
                const tabId = String(tab?.id || '').trim();
                if (!tabId) return false;
                return tab?.unlockedInWorkspace === true || enabledCanonical.has(tabId);
              })
              .map((tab) => ({
                id: String(tab?.id || '').trim(),
                label: String(tab?.label || tab?.id || '').trim(),
                description: `${String(section?.sectionLabel || 'Section')} -> ${String(item?.label || item?.id || '')}`,
              }))
              .filter((module) => module.id);
          }

          const itemId = String(item?.id || '').trim();
          if (!itemId) return [];
          if (!(item?.unlockedInWorkspace === true || enabledCanonical.has(itemId))) return [];
          return [{
            id: itemId,
            label: String(item?.label || item?.id || '').trim(),
            description: String(section?.sectionLabel || 'Section'),
          }].filter((module) => module.id);
        });

        return {
          key: String(section?.sectionId || section?.sectionLabel || 'section').trim(),
          title: String(section?.sectionLabel || 'Section').trim(),
          modules,
        };
      })
      .filter((section) => section.modules.length > 0);

    // Keep Website Builder visible in Key Apps when enabled in workspace/member modules.
    let keyAppsSection = mappedSections.find(
      (section) => normalizeModuleKey(section.key) === 'key-apps',
    );
    const hasWebsiteBuilderInKeyApps = keyAppsSection?.modules?.some(
      (module) => normalizeModuleKey(module.id) === 'website-builder',
    );
    if (hasWebsiteBuilderEnabled && !hasWebsiteBuilderInKeyApps) {
      if (!keyAppsSection) {
        keyAppsSection = {
          key: 'key-apps',
          title: 'Key Apps',
          modules: [],
        };
        mappedSections.push(keyAppsSection);
      }
      keyAppsSection.modules.push({
        id: 'website-builder',
        label: 'Website Builder',
        description: 'Key Apps',
      });
    }

    // Also show Key Apps modules at the top of the Add-ons list, so they can
    // be granted from either place. The standalone Key Apps section stays:
    // grants made there are normal source, grants made inside Add-ons are
    // add-ons source.
    const addOnsSection = mappedSections.find(
      (section) => normalizeModuleKey(section.key) === 'add-ons',
    );
    if (addOnsSection && keyAppsSection) {
      addOnsSection.modules = [
        ...(keyAppsSection.modules || []),
        ...addOnsSection.modules,
      ];
    }

    return mappedSections;
  }, [workspace, memberAccessTarget]);

  // Order sections so "Add-ons" renders last (after Department Accesses).
  const orderedAccessSections = useMemo(() => {
    const isAddOns = (key = '') => normalizeModuleKey(key) === 'add-ons';
    return [...workspaceAccessSections].sort((a, b) => {
      if (isAddOns(a.key) && !isAddOns(b.key)) return 1;
      if (!isAddOns(a.key) && isAddOns(b.key)) return -1;
      return 0;
    });
  }, [workspaceAccessSections]);

  const visitorParentChainByChild = useMemo(() => {
    const chainMap = new Map();
    workspaceAccessSections.forEach((section) => {
      section.modules.forEach((module) => {
        const moduleChildren = getModuleChildren(module.id);
        moduleChildren.forEach((child) => {
          const childKey = normalizeModuleKey(child.id);
          const existingChildParents = Array.isArray(chainMap.get(childKey)) ? chainMap.get(childKey) : [];
          chainMap.set(childKey, Array.from(new Set([...existingChildParents, String(module.id)])));
          const grandChildren = getModuleChildren(child.id);
          grandChildren.forEach((grandChild) => {
            const grandChildKey = normalizeModuleKey(grandChild.id);
            const existingGrandParents = Array.isArray(chainMap.get(grandChildKey)) ? chainMap.get(grandChildKey) : [];
            chainMap.set(
              grandChildKey,
              Array.from(new Set([...existingGrandParents, String(module.id), String(child.id)])),
            );
          });
        });
      });
    });
    return chainMap;
  }, [workspaceAccessSections, enabledWorkspaceModuleKeys, getModuleChildren]);

  const openMemberAccessDialog = (member: MappedMember) => {
    if (!canManageModuleAccess) {
      toast.error('Only founder or super-admin can manage module access.');
      return;
    }
    if (String(member?.status || '').trim().toLowerCase() === 'disabled') {
      toast.error('Enable the user to manage sidebar access.');
      return;
    }
    const grantedModuleValues = Array.isArray(member?.grantedModules) ? member.grantedModules : [];
    const effectiveAccessModules = expandModuleAliases(
      [...grantedModuleValues]
        .map((item) => String(item || ''))
        .filter((item) => item && !normalizeModuleKey(item).startsWith('disabled:'))
        .map((item) => normalizeModuleKey(item)),
    );
    const addOnGrantedModuleValues = Array.isArray(member?.addOnGrantedModules)
      ? member.addOnGrantedModules
      : [];
    const effectiveAddOnAccessModules = expandModuleAliases(
      addOnGrantedModuleValues
        .map((item) => String(item || ''))
        .filter((item) => item && !normalizeModuleKey(item).startsWith('disabled:'))
        .map((item) => normalizeModuleKey(item)),
    );
    // Department-key compatibility from master panel payloads:
    // keep department rows independent from key-app rows.
    if (effectiveAccessModules.has('administration-visitor-management')) {
      effectiveAccessModules.add('visitors-management');
    }
    if (effectiveAccessModules.has('housekeeping')) {
      effectiveAccessModules.add('house-keeping');
    }
    const allModuleIds = workspaceAccessSections.flatMap((section) =>
      section.modules.flatMap((module) => [
        module.id,
        ...collectChildIds(module.id),
      ]),
    );
    const nextDraft: MemberAccessDraft = {
      db: allModuleIds.reduce<Record<string, boolean>>((acc, moduleId) => {
        acc[moduleId] =
          effectiveAccessModules.has(normalizeModuleKey(moduleId)) ||
          effectiveAddOnAccessModules.has(normalizeModuleKey(moduleId));
        return acc;
      }, {}),
      sources: allModuleIds.reduce<Record<string, 'normal' | 'add-ons'>>((acc, moduleId) => {
        if (effectiveAddOnAccessModules.has(normalizeModuleKey(moduleId))) {
          acc[moduleId] = 'add-ons';
        } else if (effectiveAccessModules.has(normalizeModuleKey(moduleId))) {
          acc[moduleId] = 'normal';
        }
        return acc;
      }, {}),
    };

    setMemberAccessTarget(member);
    setMemberAccessDraft(nextDraft);
    setExpandedAccessModules({});
    setShowMemberAccessDialog(true);
  };

  const toggleMemberModule = (moduleId: string, source: 'normal' | 'add-ons') => {
    if (!memberAccessTarget) {
      return;
    }

    const childModuleIds = collectChildIds(moduleId);
    setMemberAccessDraft((current) => {
      const db = current?.db || {};
      const sources = current?.sources || {};
      const nextValue = !db[moduleId];
      const nextDb: Record<string, boolean> = {
        ...db,
        [moduleId]: nextValue,
      };
      const nextSources: Record<string, 'normal' | 'add-ons'> = { ...sources };
      if (nextValue) {
        nextSources[moduleId] = source;
      } else {
        delete nextSources[moduleId];
      }
      if (nextValue && childModuleIds.length > 0) {
        childModuleIds.forEach((childId) => {
          if (nextDb[childId] == null) {
            nextDb[childId] = true;
          }
          nextSources[childId] = source;
        });
      }
      if (!nextValue && childModuleIds.length > 0) {
        childModuleIds.forEach((childId) => {
          nextDb[childId] = false;
          delete nextSources[childId];
        });
      }
      return { ...current, db: nextDb, sources: nextSources };
    });
  };

  const isSectionFullySelected = (section: { modules: Array<{ id: string }> }) => {
    const db = memberAccessDraft?.db || {};
    return section.modules.length > 0 && section.modules.every((module) => Boolean(db[module.id]));
  };

  const toggleSectionSelectAll = (section: { modules: Array<{ id: string }> }, source: 'normal' | 'add-ons') => {
    if (!memberAccessTarget || section.modules.length === 0) {
      return;
    }

    const nextValue = !isSectionFullySelected(section);
    setMemberAccessDraft((current) => {
      const db = current?.db || {};
      const sources = current?.sources || {};
      const nextDb: Record<string, boolean> = { ...db };
      const nextSources: Record<string, 'normal' | 'add-ons'> = { ...sources };
      section.modules.forEach((module) => {
        nextDb[module.id] = nextValue;
        if (nextValue) {
          nextSources[module.id] = source;
        } else {
          delete nextSources[module.id];
        }
        collectChildIds(module.id).forEach((childId) => {
          nextDb[childId] = nextValue;
          if (nextValue) {
            nextSources[childId] = source;
          } else {
            delete nextSources[childId];
          }
        });
      });
      return { ...current, db: nextDb, sources: nextSources };
    });
  };

  const toggleMemberChildModule = (moduleId: string, source: 'normal' | 'add-ons') => {
    if (!memberAccessTarget) {
      return;
    }

    const childModuleIds = collectChildIds(moduleId);
    setMemberAccessDraft((current) => {
      const db = current?.db || {};
      const sources = current?.sources || {};
      const nextValue = !isModuleCheckedFromDraft(moduleId, db, true);
      const nextDb: Record<string, boolean> = {
        ...db,
        [moduleId]: nextValue,
      };
      const nextSources: Record<string, 'normal' | 'add-ons'> = { ...sources };
      if (nextValue) {
        nextSources[moduleId] = source;
      } else {
        delete nextSources[moduleId];
      }
      if (!nextValue && childModuleIds.length > 0) {
        childModuleIds.forEach((childId) => {
          nextDb[childId] = false;
          delete nextSources[childId];
        });
      }
      return { ...current, db: nextDb, sources: nextSources };
    });
  };

  const handleSaveMemberAccess = async () => {
    if (!memberAccessTarget) return;
    if (!canManageModuleAccess) {
      toast.error('Only founder or super-admin can manage module access.');
      return;
    }

    const rawCheckedModules = Object.entries(memberAccessDraft?.db || {})
      .filter(([, enabled]) => Boolean(enabled))
      .map(([moduleId]) => String(moduleId || '').trim())
      .filter(Boolean);
    // Split grants by their source section: modules toggled inside the
    // Add-ons catalogue go to addOnGrantedModules; everything else stays in
    // grantedModules. This lets the sidebar render each module only where it
    // was granted instead of duplicating it.
    const sources = memberAccessDraft?.sources || {};
    const normalCheckedModules = rawCheckedModules.filter(
      (moduleId) => sources[moduleId] !== 'add-ons',
    );
    const addOnCheckedModules = rawCheckedModules.filter(
      (moduleId) => sources[moduleId] === 'add-ons',
    );
    const originalByNormalized = new Map(
      normalCheckedModules.map((moduleId) => [normalizeModuleKey(moduleId), moduleId]),
    );
    normalCheckedModules.forEach((moduleId) => {
      const chain = visitorParentChainByChild.get(normalizeModuleKey(moduleId)) || [];
      chain.forEach((parentIdRaw) => {
        const parentId = String(parentIdRaw || '').trim();
        if (!parentId) return;
        const parentNormalized = normalizeModuleKey(parentId);
        if (!originalByNormalized.has(parentNormalized)) {
          originalByNormalized.set(parentNormalized, parentId);
        }
      });
    });
    const effectiveModules = Array.from(originalByNormalized.values());

    // Administration department DB key compatibility:
    // persist both canonical department ids and admin-prefixed aliases
    // so reopen state and backend-side consumers stay consistent.
    const normalizedEffective = new Set(
      effectiveModules.map((moduleId) => normalizeModuleKey(moduleId)),
    );
    if (normalizedEffective.has('visitors-management')) {
      effectiveModules.push('administration-visitor-management');
    }
    if (normalizedEffective.has('house-keeping')) {
      effectiveModules.push('housekeeping');
    }

    setIsSaving(true);
    try {
      await updateEmployeeAccessRequest(axiosPrivate, memberAccessTarget.id, {
        accessModules: effectiveModules,
        addOnModules: addOnCheckedModules,
        accessFeatures: [],
        ...(unitTargetId ? { workspaceId: unitTargetId } : {}),
      });
      toast.success(`Sidebar access updated for ${memberAccessTarget.name}.`);
      setShowMemberAccessDialog(false);
      setMemberAccessTarget(null);
      await loadAccessGrants();
    } catch (error) {
      toast.error((error as Error)?.message || 'Unable to update sidebar access for this user.');
    } finally {
      setIsSaving(false);
    }
  };

  const groupDepartmentModules = (modules: Array<{ id: string; label: string; description?: string }> = []) => {
    const grouped = new Map();
    modules.forEach((module) => {
      const description = String(module?.description || '');
      const parts = description.split('->').map((part) => part.trim()).filter(Boolean);
      const departmentName = parts.length > 1 ? parts[parts.length - 1] : 'Department';
      if (!grouped.has(departmentName)) {
        grouped.set(departmentName, []);
      }
      grouped.get(departmentName).push(module);
    });
    return Array.from(grouped.entries()).map(([department, items]) => ({
      department,
      items,
    }));
  };

  const refreshCurrentUserSession = (nextUser: unknown) => {
    if (nextUser) {
      setAuth((prev) => ({ ...prev, user: nextUser as Record<string, unknown> }));
    }
  };

  const handleOpenDetails = (user: MappedMember) => {
    if (String(user?.status || '').trim().toLowerCase() === 'disabled') {
      toast.error('Enable the user to manage role.');
      return;
    }
    setSelectedUser(user);
    setShowDetailPanel(true);
  };

  const handleOpenWorkspaceTransferDialog = (user: MappedMember) => {
    const defaultTargetWorkspace = transferTargetOptions[0] || null;
    const normalizedRole = getTransferRoleValue(user?.rawRole);
    const departmentOptions = Array.isArray(defaultTargetWorkspace?.departments)
      ? defaultTargetWorkspace.departments
      : [];
    const matchedDepartmentIds = departmentOptions
      .filter((department) =>
        Array.isArray(user?.departments) &&
        user.departments.some(
          (currentDepartment) =>
            String(currentDepartment || '').trim().toLowerCase() ===
            String(department?.name || '').trim().toLowerCase(),
        ),
      )
      .map((department) => department.id);
    const preferredDepartmentIds =
      normalizedRole === 'super_admin'
        ? []
        : normalizedRole === 'admin'
          ? (matchedDepartmentIds.length > 0 ? matchedDepartmentIds : departmentOptions[0]?.id ? [departmentOptions[0].id] : [])
          : [
              departmentOptions.find((department) =>
                Array.isArray(user?.departments) &&
                user.departments.some(
                  (currentDepartment) =>
                    String(currentDepartment || '').trim().toLowerCase() ===
                    String(department?.name || '').trim().toLowerCase(),
                ),
              )?.id || departmentOptions[0]?.id || '',
            ].filter(Boolean);

    setSelectedUser(user);
    setWorkspaceTransferForm({
      targetWorkspaceId: defaultTargetWorkspace?.id || '',
      role: normalizedRole,
      departmentIds: preferredDepartmentIds,
      note: '',
    });
    setShowWorkspaceTransferDialog(true);
  };

  const handleOpenWorkspaceLinkDialog = (user: MappedMember) => {
    setSelectedUser(user);
    setWorkspaceLinkForm({
      targetWorkspaceIds: [],
      note: '',
    });
    setShowWorkspaceLinkDialog(true);
  };

  const reloadFromResponse = async (response: { data?: { data?: Record<string, unknown> } }) => {
    const payload = response?.data?.data || {};

    if (payload.overview) {
      const overview = payload.overview as Record<string, any>;
      setWorkspace((overview.workspace as WorkspaceData) || null);
      setLinkedWorkspaces(Array.isArray(overview.linkedWorkspaces) ? (overview.linkedWorkspaces as LinkedWorkspace[]) : []);
      setMembers((Array.isArray(overview.teamMembers) ? overview.teamMembers : []).map((m) => mapOverviewMember(m as Record<string, unknown>)));
    } else {
      await loadAccessGrants();
    }

    const currentUserPayload = payload.currentUser as Record<string, unknown> | null | undefined;
    refreshCurrentUserSession((currentUserPayload as any)?.user || currentUserPayload || null);
  };

  const handleTransferOwnership = async () => {
    if (!canEditAccessGrants) {
      toast.error('Only the workspace founder can transfer ownership.');
      return;
    }
    if (!isMainUnitWorkspace) {
      toast.error('Ownership can only be transferred from your main unit.');
      return;
    }

    const targetMemberId = transferTargetUser?.id || eligibleOwnershipCandidates[0]?.id;
    if (!targetMemberId) {
      toast.info('Select an eligible Super-Admin before transferring ownership.');
      return;
    }

    if (!showTransferWarning) {
      setShowTransferWarning(true);
      return;
    }

    const targetMember = users.find((member) => String(member.id) === String(targetMemberId));

    setIsSaving(true);
    try {
      const workspaceIds = ownershipTransferWorkspaceIds;
      if (!currentWorkspaceId || workspaceIds.length === 0) {
        toast.error('Select at least the current unit for ownership transfer.');
        return;
      }

      const response = await transferOrganizationOwnership(axiosPrivate, {
        memberId: targetMemberId,
        workspaceIds,
      }, unitTargetId);
      await reloadFromResponse(response);
      setAuth((previous) => {
        const previousUser = (previous.user || {}) as Record<string, any>;
        return {
          ...previous,
          user: {
            ...previousUser,
            role: 'super_admin',
            isOwner: false,
            isFounder: false,
            workspaceMembership: {
              ...(previousUser.workspaceMembership || {}),
              role: 'super_admin',
              isOwner: false,
              isFounder: false,
              isActive: true,
            },
          },
        };
      });
      setShowTransferDialog(false);
      setShowTransferWarning(false);
      setShowDetailPanel(false);
      setSelectedUser(null);
      setTransferTargetUserId('');
      toast.success(`Ownership transferred to ${targetMember?.name || 'the selected user'}.`);
      navigate('/dashboard', { replace: true });
    } catch (error) {
      toast.error((error as Error).message || 'Unable to transfer ownership right now.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleConfirmWorkspaceTransfer = async () => {
    if (!canTransferMembers || !selectedUser) {
      return;
    }

    if (!workspaceTransferForm.targetWorkspaceId) {
      toast.error('Select a target workspace first.');
      return;
    }

    if (!isSuperAdminTransferRole && workspaceTransferForm.departmentIds.length === 0) {
      toast.error('Select a target department for this transfer.');
      return;
    }

    setIsSaving(true);
    try {
      const response = await transferOrganizationMember(axiosPrivate, selectedUser.id, {
        targetWorkspaceId: workspaceTransferForm.targetWorkspaceId,
        role: workspaceTransferForm.role,
        departments:
          isSuperAdminTransferRole
            ? []
            : workspaceTransferForm.departmentIds,
        note: workspaceTransferForm.note,
      }, unitTargetId);
      await reloadFromResponse(response);
      setShowWorkspaceTransferDialog(false);
      setShowDetailPanel(false);
      setSelectedUser(null);
      toast.success(`${selectedUser.name} transferred successfully.`);
    } catch (error) {
      toast.error((error as Error).message || 'Unable to transfer this user right now.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleConfirmWorkspaceLink = async () => {
    if (!canLinkMembers || !selectedUser) {
      return;
    }

    const targetWorkspaceIds = (Array.isArray(workspaceLinkForm.targetWorkspaceIds)
      ? workspaceLinkForm.targetWorkspaceIds
      : []
    ).filter(Boolean);
    if (targetWorkspaceIds.length === 0) {
      toast.error('Select at least one unit to add access.');
      return;
    }

    setIsSaving(true);
    let addedCount = 0;
    let lastError: unknown = null;
    try {
      for (const targetWorkspaceId of targetWorkspaceIds) {
        try {
          await linkOrganizationMember(axiosPrivate, selectedUser.id, {
            targetWorkspaceId,
            note: workspaceLinkForm.note,
          }, unitTargetId);
          addedCount += 1;
        } catch (error) {
          lastError = error;
        }
      }
      if (addedCount > 0) {
        await loadAccessGrants();
        setShowWorkspaceLinkDialog(false);
        setShowDetailPanel(false);
        setSelectedUser(null);
        toast.success(
          `${selectedUser.name} can now access ${addedCount} more unit${addedCount > 1 ? 's' : ''}.`,
        );
      } else {
        toast.error((lastError as Error)?.message || 'Unable to add unit access right now.');
      }
    } finally {
      setIsSaving(false);
    }
  };

  const handleOpenWorkspaceRemoveDialog = (user: MappedMember) => {
    setSelectedUser(user);
    // Start with nothing selected — the founder picks the units to remove.
    // Pre-selecting here made the Remove button appear enabled with zero
    // checkboxes ticked, and inflated the count (the hidden main unit was
    // included, since this old filter only excluded the current unit).
    setWorkspaceRemoveTargetIds([]);
    setShowWorkspaceRemoveDialog(true);
  };

  const handleConfirmWorkspaceRemoval = async () => {
    if (!canRemoveUnitAccess || !selectedUser) {
      toast.error('Select an additional unit to remove.');
      return;
    }

    const targetWorkspaceIds = (Array.isArray(workspaceRemoveTargetIds) ? workspaceRemoveTargetIds : []).filter(Boolean);
    if (targetWorkspaceIds.length === 0) {
      toast.error('Select at least one additional unit to remove.');
      return;
    }

    setIsSaving(true);
    let removedCount = 0;
    let lastError: unknown = null;
    try {
      for (const workspaceRemoveTargetId of targetWorkspaceIds) {
        try {
          await removeOrganizationMemberWorkspaceAccess(
            axiosPrivate,
            selectedUser.id,
            workspaceRemoveTargetId,
            unitTargetId,
          );
          removedCount += 1;
        } catch (error) {
          lastError = error;
        }
      }
      if (removedCount > 0) {
        await loadAccessGrants();
        setShowWorkspaceRemoveDialog(false);
        setShowDetailPanel(false);
        setWorkspaceRemoveTargetIds([]);
        setSelectedUser(null);
        toast.success(
          removedCount === 1
            ? `${selectedUser.name}'s access to the selected unit was removed.`
            : `${selectedUser.name}'s access to ${removedCount} units was removed.`,
        );
      } else {
        toast.error((lastError as Error)?.message || 'Unable to remove unit access right now.');
      }
    } finally {
      setIsSaving(false);
    }
  };
  const workspaceDepartmentCount = Array.isArray(workspace?.organizationDepartments)
    ? workspace.organizationDepartments.length
    : 0;

  const todayCounts = [
    { label: 'Founder', value: stats.owner, color: 'text-purple-600' },
    { label: 'Super-Admin', value: stats.superAdmin, color: 'text-red-600' },
    { label: 'Admin', value: stats.admin, color: 'text-amber-600' },
    { label: 'Manager', value: stats.manager, color: 'text-blue-600' },
    { label: 'Employee', value: stats.employee, color: 'text-green-600' },
  ];

  const ownerName = currentUser?.fullName || currentUser?.name || 'Founder';
  const accessGrantsModeLabel = canEditAccessGrants
    ? 'Founder edit access'
    : canManageCrossUnitAccess
      ? 'Super Admin unit access'
      : 'Read-only access';

  const [statusFilter, setStatusFilter] = useState('All');

  const statusFilteredUsers = useMemo(() => {
    if (statusFilter === 'All') return filteredUsers;
    if (statusFilter === 'Active') return filteredUsers.filter(u => u.status === 'joined');
    if (statusFilter === 'Disabled') return filteredUsers.filter(u => u.status === 'disabled');
    return filteredUsers;
  }, [filteredUsers, statusFilter]);

  if (isLoading) {
    return (
      <div className="min-h-full text-[#0F172A] font-sans text-[12px]">
        <PageFrame>
          <div className="flex flex-col gap-4 animate-pulse">
            <div className="h-8 bg-slate-200 rounded w-1/4" />
            <div className="h-4 bg-slate-200 rounded w-1/2" />
            <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
              {Array.from({ length: 5 }).map((_, i) => <div key={i} className="h-20 bg-slate-200 rounded-[2rem]" />)}
            </div>
            <div className="h-96 bg-slate-200 rounded-2xl" />
          </div>
        </PageFrame>
      </div>
    );
  }

  return (
    <div className="min-h-full text-[#0F172A] font-sans text-[12px]">
      <PageFrame>
        <div className="flex flex-col gap-4">

          {/* 1. HEADER */}
          <div data-tour="access-grants-header" className="mb-3 flex flex-col md:flex-row justify-between items-start md:items-end gap-1.5">
            <div>
              <h2 className="text-title font-pmedium text-primary uppercase flex items-center gap-1.5">
                Access Grants
              </h2>
              <p className="text-xs font-pmedium text-slate-500 mt-1">
                Manage user roles and module access for {workspace?.workspaceName || 'this unit'}.
              </p>
            </div>
            {canSelectUnit ? (
              <div data-tour="access-grants-unit-scope">
                <UnitScopeSelector
                  value={unitScope}
                  onChange={setUnitScope}
                />
              </div>
            ) : null}
          </div>

          {/* 3. STAT CARDS — 5-col grid matching DESIGN.md pattern */}
          <div data-tour="access-grants-summary" className="grid grid-cols-2 md:grid-cols-5 gap-3 mb-3 shrink-0">
            {[
              { key: 'total', label: 'Total Members', value: users.length, cardClass: 'bg-white p-5 rounded-[2rem] border border-slate-100 shadow-sm flex justify-between items-center transition-all hover:shadow-md', iconClass: 'bg-slate-50 text-slate-600', Icon: Users },
              { key: 'super-admin', label: 'Super Admin', value: stats.superAdmin, cardClass: 'bg-white p-5 rounded-[2rem] border border-slate-100 shadow-sm flex justify-between items-center transition-all hover:shadow-md border-l-4 border-l-rose-500', iconClass: 'bg-rose-50 text-rose-600', Icon: Crown },
              { key: 'admin', label: 'Admin', value: stats.admin, cardClass: 'bg-white p-5 rounded-[2rem] border border-slate-100 shadow-sm flex justify-between items-center transition-all hover:shadow-md border-l-4 border-l-amber-500', iconClass: 'bg-amber-50 text-amber-600', Icon: Shield },
              { key: 'manager', label: 'Manager', value: stats.manager, cardClass: 'bg-white p-5 rounded-[2rem] border border-slate-100 shadow-sm flex justify-between items-center transition-all hover:shadow-md border-l-4 border-l-blue-500', iconClass: 'bg-blue-50 text-blue-600', Icon: UserCheck },
              { key: 'employee', label: 'Employee', value: stats.employee, cardClass: 'bg-white p-5 rounded-[2rem] border border-slate-100 shadow-sm flex justify-between items-center transition-all hover:shadow-md border-l-4 border-l-emerald-500', iconClass: 'bg-emerald-50 text-emerald-600', Icon: UserCog },
            ].map((card) => {
              const Icon = card.Icon;
              const labelToneClass = card.cardClass.includes('border-l')
                ? (card.iconClass.split(' ').find((cls) => cls.startsWith('text-')) || 'text-slate-400')
                : 'text-slate-400';
              return (
                <div key={card.key} className={card.cardClass}>
                  <div className="min-w-0">
                    <p className={`text-[10px] font-pmedium ${labelToneClass} uppercase tracking-widest mb-1`}>{card.label}</p>
                    <p className="text-[15px] font-pmedium text-slate-900">{card.value}</p>
                  </div>
                  <div className={`p-2 rounded-2xl ${card.iconClass} shrink-0`}><Icon size={16} /></div>
                </div>
              );
            })}
          </div>

          {/* 4. DATA PANEL */}
          <div data-tour="access-grants-panel" className="bg-white/80 backdrop-blur-md rounded-2xl border border-slate-100 shadow-sm overflow-hidden flex flex-col min-h-[500px]">

            {/* Inner header: search + role filter dropdown + ownership transfer action */}
            <div className="p-3 sm:p-4 lg:p-5 border-b border-slate-100/60 flex flex-col xl:flex-row justify-between items-start xl:items-center gap-3 sm:gap-4 bg-slate-50/50">

              {/* LEFT: status sub-tab pills */}
              <div data-tour="access-grants-status-filters" className="flex items-center gap-1.5 overflow-x-auto [&::-webkit-scrollbar]:hidden">
                {['All', 'Active', 'Disabled'].map((s) => (
                  <button
                    key={s}
                    onClick={() => setStatusFilter(s)}
                    className={`px-3 py-1.5 rounded-lg text-[11px] sm:text-[12px] font-pmedium whitespace-nowrap transition-all ${
                      statusFilter === s
                        ? 'bg-[#2563EB] text-white shadow-sm shadow-blue-200'
                        : 'bg-slate-100/70 text-slate-500 hover:bg-slate-200/70 hover:text-slate-700'
                    }`}
                  >
                    {s}
                  </button>
                ))}
              </div>

              {/* RIGHT: Search + Dept filter + Transfer action */}
              <div className="flex items-center gap-3 w-full xl:w-auto flex-wrap sm:flex-nowrap">
                {/* Search */}
                <div data-tour="access-grants-search" className="relative flex-1 min-w-[180px]">
                  <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={15} />
                  <input
                    type="text"
                    placeholder="Search by name, email, or dept..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full pl-9 pr- py-2.5 bg-white border border-slate-200/60 rounded-lg text-[12px] font-pmedium text-[#0F172A] focus:ring-2 focus:ring-[#2563EB]/20 focus:border-[#2563EB] outline-none transition-all placeholder:text-slate-500"
                  />
                </div>

                {/* Role dropdown filter */}
                <div data-tour="access-grants-role-filter" className="relative">
                  <Filter className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#2563EB]" size={13} />
                  <select
                    value={selectedRole}
                    onChange={(e) => setSelectedRole(e.target.value)}
                    className="pl-9 pr-4 py-2.5 bg-blue-50/50 hover:bg-blue-50 border border-blue-100 text-[#2563EB] rounded-lg text-[10px] font-pmedium uppercase tracking-widest outline-none cursor-pointer appearance-none shadow-sm min-w-[110px]"
                  >
                    {ROLE_FILTERS.map((role) => (
                      <option key={role} value={role}>{role}</option>
                    ))}
                  </select>
                </div>

                {/* Transfer Ownership — only allowed from the founder's main unit */}
                {canEditAccessGrants && eligibleOwnershipCandidates.length > 0 && (
                  <button
                    data-tour="access-grants-transfer"
                    onClick={() => {
                      setTransferTargetUserId(eligibleOwnershipCandidates[0]?.id || '');
                      setShowTransferWarning(false);
                      setShowTransferDialog(true);
                    }}
                    disabled={!isMainUnitWorkspace || isAllUnitsView}
                    title={
                      isAllUnitsView
                        ? 'Pick one unit to change ownership.'
                        : isMainUnitWorkspace
                          ? undefined
                          : 'Ownership can only be transferred from your main unit.'
                    }
                    className="bg-[#2563EB] text-white px-4 py-2.5 rounded-2xl font-pmedium text-[10px] flex items-center gap-1.5 shadow-sm hover:bg-blue-700 active:scale-95 transition-all whitespace-nowrap disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:bg-[#2563EB]"
                  >
                    <ArrowRightLeft size={13} strokeWidth={2.5} />
                    Transfer Ownership
                  </button>
                )}
              </div>
            </div>

            {/* Table */}
            <div className="overflow-x-auto flex-1">
              <table data-tour="access-grants-table" className="w-full text-left">
                <thead className="bg-slate-50/50 text-[10px] font-pmedium text-slate-500 uppercase tracking-widest border-b border-slate-100/60">
                  <tr>
                    {isAllUnitsView ? <th className="px-5 py-4 text-left">Unit</th> : null}
                    <th className="px-5 py-4 text-left">Employee ID</th>
                    <th className="px-5 py-4 text-left">Platform User</th>
                    <th className="px-5 py-4 text-left">Email</th>
                    <th className="px-5 py-4 text-left">Access Role</th>
                    <th className="px-5 py-4 text-left">Department</th>
                    <th className="px-5 py-4 text-center">Status</th>
                    {isAllUnitsView ? null : <th className="px-5 py-4 text-right">Actions</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100/60">
                  {statusFilteredUsers.length > 0 ? (
                    statusFilteredUsers.map((user) => {
                      const currentUserId = String(currentUser?.id || currentUser?._id || '').trim();
                      const rowUserId = String(user?.userId || user?.id || '').trim();
                      const hideAccessButtonForSelfSuperAdmin =
                        normalizeRole(currentRole) === 'super_admin' &&
                        user.roleGroup === 'Super-Admin' &&
                        currentUserId &&
                        rowUserId &&
                        currentUserId === rowUserId;
                      const userStatusRaw = String(user.status || '').trim().toLowerCase();
                      const isUserDisabled = userStatusRaw === 'disabled';
                      const isAccountDeleted = Boolean(user.accountDeleted);
                      const isUserJoined = userStatusRaw === 'joined';
                      const isAccessLocked = !isUserJoined || isAccountDeleted;
                      const normalizedDepartments = Array.isArray(user.departments)
                        ? user.departments.filter(Boolean)
                        : [];
                      const hasAllDepartmentsAccess =
                        user.roleGroup === 'Super-Admin' ||
                        (user.roleGroup === 'Founder' &&
                          (normalizedDepartments.length === 0 ||
                            (workspaceDepartmentCount > 0 && normalizedDepartments.length >= workspaceDepartmentCount)));
                      const departmentBadges = hasAllDepartmentsAccess
                        ? ['All Departments']
                        : (normalizedDepartments.length > 0 ? normalizedDepartments : [user.department]).filter(Boolean);

                      return (
                        <tr key={user.id} className="hover:bg-slate-50/50 transition-colors group">
                          {isAllUnitsView ? (
                            <td className="px-5 py-4 whitespace-nowrap text-[11px] font-pmedium text-slate-600">
                              {(user as unknown as { unitName?: string }).unitName || '—'}
                            </td>
                          ) : null}
                          <td className="px-5 py-4">
                            <span className="font-pmedium text-slate-800 text-[12px]">{user.employeeId || '—'}</span>
                          </td>
                          <td className="px-5 py-4">
                            <div className="flex items-center gap-2.5">
                              <User size={14} className="shrink-0 text-slate-400" />
                              <span className="font-pmedium text-slate-800 text-[12px]">{user.name}</span>
                            </div>
                          </td>
                          <td className="px-5 py-4">
                            <span className="text-[11px] font-pmedium text-slate-500">{user.email}</span>
                          </td>
                          <td className="px-5 py-4">{getRoleBadge(user.roleGroup)}</td>
                          <td className="px-5 py-4">
                            <div className="flex flex-wrap gap-1.5 max-w-56">
                              {departmentBadges.map((dept, i) => (
                                <span key={i} className="px-1.5 py-0.5 bg-slate-100 text-slate-600 rounded-md text-[9px] font-pmedium tracking-wide">{dept}</span>
                              ))}
                            </div>
                          </td>
                          <td className="px-5 py-4 text-center">
                            {getStatusBadge(user.status)}
                          </td>
                          {isAllUnitsView ? null : (
                          <td className="px-5 py-4">
                            <div data-tour="access-grants-row-actions" className="flex items-center justify-end gap-2">
                              {user.roleGroup === 'Founder' ? (
                                <span
                                  className="inline-flex h-7 items-center gap-1 whitespace-nowrap rounded-full border border-emerald-200 bg-emerald-50 px-2 text-[9px] font-pmedium uppercase leading-none tracking-wide text-emerald-700"
                                  title="Founder has access to all departments and all modules enabled by the current plan. Founder access cannot be edited."
                                  aria-label="Full access. Founder access cannot be edited."
                                >
                                  <Shield size={11} strokeWidth={2.5} aria-hidden="true" />
                                  Full Access
                                </span>
                              ) : (
                                <>
                                  {!hideAccessButtonForSelfSuperAdmin ? (
                                    <button
                                      onClick={() => openMemberAccessDialog(user)}
                                      type="button"
                                      disabled={!canManageModuleAccess || isAccessLocked}
                                      aria-disabled={isAccessLocked || !canManageModuleAccess}
                                      className={`p-1.5 rounded-lg transition-all disabled:opacity-55 disabled:cursor-not-allowed ${
                                        isAccessLocked
                                          ? 'bg-slate-100 text-slate-400 opacity-55 cursor-not-allowed'
                                          : 'bg-slate-100 text-slate-600 hover:bg-blue-100 hover:text-blue-700'
                                      }`}
                                      title={isAccountDeleted
                                        ? 'Account deleted — access cannot be managed'
                                        : isUserDisabled
                                          ? 'Enable the user to manage sidebar access'
                                          : !isUserJoined
                                            ? 'User must join before access can be managed'
                                            : 'Manage Sidebar Access'}
                                    >
                                      <Shield size={15} strokeWidth={2.5} />
                                    </button>
                                  ) : null}
                                  <button
                                    onClick={() => handleOpenDetails(user)}
                                    type="button"
                                    disabled={!canManageModuleAccess || isAccessLocked}
                                    aria-disabled={isAccessLocked || !canManageModuleAccess}
                                    className={`p-1.5 rounded-lg transition-all disabled:opacity-55 disabled:cursor-not-allowed ${
                                      isAccessLocked
                                        ? 'bg-slate-100 text-slate-400 opacity-55 cursor-not-allowed'
                                        : 'bg-slate-100 text-slate-600 hover:bg-blue-100 hover:text-blue-700'
                                    }`}
                                    title={isAccountDeleted
                                      ? 'Account deleted — role cannot be managed'
                                      : isUserDisabled
                                        ? 'Enable the user to change their role'
                                        : !isUserJoined
                                          ? 'User must join before unit access can be managed'
                                          : canEditAccessGrants ? 'Manage Unit Access' : canManageCrossUnitAccess ? 'Manage Unit Access' : 'View Role'}
                                  >
                                    <UserCog size={15} strokeWidth={2.5} />
                                  </button>
                                </>
                              )}
                            </div>
                          </td>
                          )}
                        </tr>
                      );
                    })
                  ) : (
                    <tr>
                      <td colSpan={7} className="text-center py-20 text-slate-400 font-pmedium">
                        No members found.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {showDetailPanel && selectedUser && (
          <div className="fixed inset-0 bg-[#0F172A]/40 backdrop-blur-sm flex items-center justify-center z-50 p-4">
            <div className="flex max-h-[90vh] w-full max-w-md flex-col overflow-hidden rounded-[2rem] border border-white/70 bg-white shadow-2xl">
              <div className="flex shrink-0 items-center justify-between gap-3 border-b border-slate-100 bg-blue-50/30 p-4 sm:p-5">
                <div className="min-w-0">
                  <p className="text-base font-pmedium uppercase tracking-wide text-primary">Access Control</p>
                  <h2 className="mt-1 truncate text-sm sm:text-sm font-pmedium text-slate-700">
                    {canManageAnyAccess ? 'Manage Access' : 'View Access'} - {selectedUser.name}
                  </h2>
                </div>
                <button
                  onClick={() => {
                    setShowDetailPanel(false);
                    setSelectedUser(null);
                  }}
                  className="shrink-0 rounded-full border border-slate-200 bg-white p-2 text-slate-500 shadow-sm transition-transform hover:scale-110 hover:bg-slate-50"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-2.5 overflow-y-auto bg-white p-4 sm:p-5">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-gradient-to-br from-[#2563EB] to-[#1e40af] rounded-full flex items-center justify-center text-white font-semibold text-xs shrink-0">
                    {getInitials(selectedUser.name)}
                  </div>
                  <div>
                    <div className="font-pmedium text-slate-700 text-[15px]">{selectedUser.name}</div>
                    <div className="text-[12px] font-pmedium text-slate-600">{selectedUser.email}</div>
                    <div className="flex items-center gap-2 mt-1">
                      {getRoleBadge(selectedUser.roleGroup)}
                      <span className="text-xs font-pmedium text-slate-600">• {selectedUser.roleGroup === 'Super-Admin' ? 'All Departments' : selectedUser.department}</span>
                    </div>
                  </div>
                </div>

                <div className="space-y-3">
                    <h3 className="font-pmedium text-slate-700 text-sm uppercase">Available Actions</h3>

                    {canEditAccessGrants && (
                      <div className="rounded-2xl border border-blue-100 bg-blue-50 px-4 py-3 text-xs font-pmedium text-blue-800">
                        To promote, demote, or change this user's role, use Change Role in Organization Management.
                      </div>
                    )}

                    {!canEditAccessGrants && (
                      <div className="rounded-2xl border border-blue-100 bg-blue-50 px-4 py-3 text-xs font-pmedium text-blue-800">
                        Super Admins can add or transfer unit access for employees. Only the workspace founder can promote, demote, or transfer ownership.
                      </div>
                    )}

                    {selectedUserLocked && (
                      <div className="rounded-2xl border border-slate-200 bg-slate-100 px-4 py-3 text-sm font-pmedium text-slate-600">
                        {selectedUser?.accountDeleted
                          ? 'This account has been deleted. Its access is locked and can no longer be changed.'
                          : 'This user is disabled. Enable their access first to change their role.'}
                      </div>
                    )}

                    {userOtherUnitAccessCount > 0 && (
                      <div className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-pmedium text-amber-800">
                        {selectedUser.name} has access to {userOtherUnitAccessCount} other unit{userOtherUnitAccessCount > 1 ? 's' : ''}. Remove access to the other unit{userOtherUnitAccessCount > 1 ? 's' : ''} first, then this user can be transferred to another unit.
                      </div>
                    )}

                      {canTransferMembers && (
                        <button
                          onClick={() => handleOpenWorkspaceTransferDialog(selectedUser)}
                        disabled={isSaving || !canManageCrossUnitAccess}
                        className="w-full p-3 bg-white hover:bg-indigo-50 text-left rounded-[1.1rem] transition-colors group border border-slate-100 shadow-sm disabled:opacity-60"
                      >
                        <div className="flex items-center justify-between gap-4">
                          <div className="flex items-center gap-4">
                            <div className="w-9 h-9 bg-indigo-100 group-hover:bg-indigo-200 rounded-xl flex items-center justify-center transition-colors">
                              <ArrowRightLeft className="w-4 h-4 text-indigo-600" />
                            </div>
                            <div>
                              <div className="font-pmedium text-[13px] text-slate-700">Transfer To Another Unit</div>
                              <div className="text-xs font-pmedium text-slate-500 mt-0.5">Move this user to another linked unit</div>
                            </div>
                          </div>
                          <ArrowRight className="w-5 h-5 text-slate-300 group-hover:text-indigo-500 transition-colors" />
                          </div>
                        </button>
                      )}

                      {canLinkMembers && (
                        <button
                          onClick={() => handleOpenWorkspaceLinkDialog(selectedUser)}
                          disabled={isSaving || !canManageCrossUnitAccess}
                          className="w-full p-3 bg-white hover:bg-sky-50 text-left rounded-[1.1rem] transition-colors group border border-slate-100 shadow-sm disabled:opacity-60"
                        >
                          <div className="flex items-center justify-between gap-4">
                            <div className="flex items-center gap-4">
                              <div className="w-9 h-9 bg-sky-100 group-hover:bg-sky-200 rounded-xl flex items-center justify-center transition-colors">
                                <Users className="w-4 h-4 text-sky-600" />
                              </div>
                              <div>
                                <div className="font-pmedium text-[13px] text-slate-700">Add Another Unit Access</div>
                                <div className="text-xs font-pmedium text-slate-500 mt-0.5">Keep this user here and add another unit access</div>
                              </div>
                            </div>
                            <ArrowRight className="w-5 h-5 text-slate-300 group-hover:text-sky-500 transition-colors" />
                          </div>
                        </button>
                      )}

                      {canRemoveUnitAccess && (
                        <button
                          onClick={() => handleOpenWorkspaceRemoveDialog(selectedUser)}
                          disabled={isSaving || isReadOnlySession}
                          className="w-full p-3 bg-white hover:bg-red-50 text-left rounded-[1.1rem] transition-colors group border border-red-100 shadow-sm disabled:opacity-60"
                        >
                          <div className="flex items-center justify-between gap-4">
                            <div className="flex items-center gap-4">
                              <div className="w-9 h-9 bg-red-100 group-hover:bg-red-200 rounded-xl flex items-center justify-center transition-colors">
                                <UserX className="w-4 h-4 text-red-600" />
                              </div>
                              <div>
                                <div className="font-pmedium text-[13px] text-slate-700">Remove Unit Access</div>
                                <div className="text-xs font-pmedium text-slate-500 mt-0.5">Founder only - remove one additional unit</div>
                              </div>
                            </div>
                            <ArrowRight className="w-5 h-5 text-slate-300 group-hover:text-red-500 transition-colors" />
                          </div>
                        </button>
                      )}                </div>
              </div>
            </div>
          </div>
        )}

        {showMemberAccessDialog && memberAccessTarget && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/40 p-4 backdrop-blur-sm">
            <div className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-[2rem] border border-white/70 bg-white shadow-2xl">
              <div className="flex shrink-0 items-center justify-between border-b border-slate-100 bg-blue-50/30 px-4 py-4 sm:px-5 sm:py-5">
                <div>
                  <p className="text-title text-primary font-pmedium uppercase">Sidebar Access</p>
                  <h3 className="mt-1 text-lg font-pmedium text-slate-900">{memberAccessTarget.name}</h3>
                </div>
                <button
                  type="button"
                  onClick={() => setShowMemberAccessDialog(false)}
                  className="rounded-full border border-slate-200 bg-white p-2 text-slate-500 shadow-sm transition-transform hover:scale-110 hover:bg-slate-50"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="flex-1 space-y-3 overflow-y-auto bg-slate-50 p-4">
                 {/* hide founder core modules for target employee */}
                {orderedAccessSections.map((section, sectionIndex) =>
                isTargetEmployee && normalizeModuleKey(section.key) === 'founder-core-modules' ? null : (
                  <div key={`${section.key}-${section.title}-${sectionIndex}`} className="rounded-xl border border-slate-200 bg-white p-3">
                    <div className="mb-2 flex items-center justify-between gap-2">
                      <h4 className="text-[11px] font-pmedium uppercase tracking-wider text-slate-600">{section.title}</h4>
                      {section.modules.length > 0 ? (
                        <button
                          type="button"
                          onClick={() => toggleSectionSelectAll(section, getSectionSource(section.key))}
                          disabled={!canManageModuleAccess || (isTargetEmployee && normalizeModuleKey(section.key) === 'founder-core-modules')}
                          className="text-[10px] font-pmedium uppercase tracking-wider text-[#2563EB] hover:text-blue-800 transition-colors disabled:text-slate-300 disabled:cursor-not-allowed"
                        >
                          {isSectionFullySelected(section) ? 'Deselect All' : 'Select All'}
                        </button>
                      ) : null}
                    </div>
                    <div className="space-y-2">
                      {normalizeModuleKey(section.key) === 'department-accesses' ? (
                        groupDepartmentModules(section.modules).map((group) => {
                          const departmentKey = normalizeModuleKey(group.department);
                          const isDeptExpanded = Boolean(expandedDepartmentGroups?.[departmentKey]);
                          return (
                            <div key={departmentKey} className="rounded-lg border border-slate-100 px-2.5 py-2">
                              <button
                                type="button"
                                onClick={() =>
                                  setExpandedDepartmentGroups((current) => ({
                                    ...(current || {}),
                                    [departmentKey]: !current?.[departmentKey],
                                  }))
                                }
                                className="w-full flex items-center justify-between text-left"
                              >
                                <p className="text-[11px] font-pmedium text-slate-700 uppercase tracking-wider">{group.department}</p>
                                <ChevronDown className={`h-4 w-4 text-slate-500 transition-transform ${isDeptExpanded ? 'rotate-180' : ''}`} />
                              </button>
                              {isDeptExpanded ? (
                                <div className="mt-3 space-y-2 border-t border-slate-100 pt-3">
                                  {group.items.map((module) => {
                                    const checked = isModuleCheckedFromDraft(module.id, memberAccessDraft?.db || {}, false);
                                    const childModules = getModuleChildren(module.id);
                                    const hasChildren = childModules.length > 0;
                                    const isExpanded = Boolean(expandedAccessModules?.[module.id]);
                                    return (
                                    <div key={module.id} className="rounded-lg border border-slate-100 px-2.5 py-2 transition-colors hover:bg-slate-50/50">
                                        <div className="flex items-center justify-between gap-3">
                                          <div className="flex items-start gap-2">
                                            <div>
                                              <p className="text-xs font-pmedium text-slate-700">{module.label}</p>
                                              <p className="text-[10px] font-pmedium text-slate-500">{module.description}</p>
                                            </div>
                                          </div>
                                          <div className="flex items-center gap-1.5">
                                            {hasChildren ? (
                                              <button
                                                type="button"
                                                onClick={() =>
                                                  setExpandedAccessModules((current) => ({
                                                    ...(current || {}),
                                                    [module.id]: !current?.[module.id],
                                                  }))
                                                }
                                                className="rounded-md border border-slate-200 bg-slate-50 p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-700"
                                                title={isExpanded ? 'Collapse actions' : 'Expand actions'}
                                              >
                                                <ChevronDown className={`h-3.5 w-3.5 transition-transform ${isExpanded ? 'rotate-180' : ''}`} />
                                              </button>
                                            ) : null}
                                            <Switch checked={checked} disabled={!canManageModuleAccess} onCheckedChange={() => toggleMemberModule(module.id, getSectionSource(section.key))} />
                                          </div>
                                        </div>
                                        {hasChildren && isExpanded ? (
                                          <div className="mt-3 space-y-2 border-t border-slate-100 pt-3 pl-7">
                                            {childModules.map((child) => {
                                              const childChecked = isModuleCheckedFromDraft(child.id, memberAccessDraft?.db || {});
                                              const grandChildren = getModuleChildren(child.id);
                                              const hasGrandChildren = grandChildren.length > 0;
                                              const isChildExpanded = Boolean(expandedAccessModules?.[child.id]);
                                              return (
                                                <div key={child.id} className="rounded-md border border-slate-100 px-2.5 py-2">
                                                  <div className="flex items-center justify-between gap-3">
                                                    <div>
                                                      <p className="text-[11px] font-pmedium text-slate-800">{child.label}</p>
                                                      <p className="text-[10px] font-pmedium text-slate-500">{child.description}</p>
                                                    </div>
                                                    <div className="flex items-center gap-1.5">
                                                      {hasGrandChildren ? (
                                                        <button
                                                          type="button"
                                                          onClick={() =>
                                                            setExpandedAccessModules((current) => ({
                                                              ...(current || {}),
                                                              [child.id]: !current?.[child.id],
                                                            }))
                                                          }
                                                          className="rounded-md border border-slate-200 bg-slate-50 p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-700"
                                                          title={isChildExpanded ? 'Collapse subtabs' : 'Expand subtabs'}
                                                        >
                                                          <ChevronDown className={`h-3 w-3 transition-transform ${isChildExpanded ? 'rotate-180' : ''}`} />
                                                        </button>
                                                      ) : null}
                                                      <Switch
                                                        checked={childChecked}
                                                        disabled={!canManageModuleAccess || !checked}
                                                          onCheckedChange={() => toggleMemberChildModule(child.id, getSectionSource(section.key))}
                                                      />
                                                    </div>
                                                  </div>
                                                  {hasGrandChildren && isChildExpanded ? (
                                                    <div className="mt-2 space-y-2 border-t border-slate-100 pt-2 pl-6">
                                                      {grandChildren.map((subtab) => {
                                                        const subtabChecked = isModuleCheckedFromDraft(subtab.id, memberAccessDraft?.db || {});
                                                        return (
                                                          <div key={subtab.id} className="flex items-center justify-between rounded-md border border-slate-100 px-2 py-1.5">
                                                            <div>
                                                              <p className="text-[10px] font-pmedium text-slate-800">{subtab.label}</p>
                                                              <p className="text-[10px] font-pmedium text-slate-500">{subtab.description}</p>
                                                            </div>
                                                            <Switch
                                                              checked={subtabChecked}
                                                              disabled={!canManageModuleAccess || !checked || !childChecked}
                                                              onCheckedChange={() => toggleMemberChildModule(subtab.id, getSectionSource(section.key))}
                                                            />
                                                          </div>
                                                        );
                                                      })}
                                                    </div>
                                                  ) : null}
                                                </div>
                                              );
                                            })}
                                          </div>
                                        ) : null}
                                      </div>
                                    );
                                  })}
                                </div>
                              ) : null}
                            </div>
                          );
                        })
                      ) : (
                      section.modules.map((module) => {
                        // Check if the current section is the "founder-core-modules" section
                        const isCoreModuleSection = normalizeModuleKey(section.key) === 'founder-core-modules';
                        const checked = isModuleCheckedFromDraft(module.id, memberAccessDraft?.db || {}, false);
                        const childModules = getModuleChildren(module.id);
                        const hasChildren = childModules.length > 0;
                        const isExpanded = Boolean(expandedAccessModules?.[module.id]);
                        return (
                          <div key={module.id} className="rounded-lg border border-slate-100 px-2.5 py-2 transition-colors hover:bg-slate-50/50">
                            <div className="flex items-center justify-between gap-3">
                              <div className="flex items-start gap-2">
                                <div>
                                  <p className="text-xs font-pmedium text-slate-700">{module.label}</p>
                                  <p className="text-[10px] font-pmedium text-slate-500">{module.description}</p>
                                </div>
                              </div>
                              <div className="flex items-center gap-1.5">
                                {hasChildren ? (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setExpandedAccessModules((current) => ({
                                        ...(current || {}),
                                        [module.id]: !current?.[module.id],
                                      }))
                                    }
                                    className="rounded-md border border-slate-200 bg-slate-50 p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-700"
                                    title={isExpanded ? 'Collapse actions' : 'Expand actions'}
                                  >
                                    <ChevronDown className={`h-3.5 w-3.5 transition-transform ${isExpanded ? 'rotate-180' : ''}`} />
                                  </button>
                                ) : null}
                               {/* Disable the switch if the user cannot manage module access or if the target employee is trying to access a core module section */}
                               <Switch checked={checked} disabled={!canManageModuleAccess  || (isTargetEmployee && isCoreModuleSection)} onCheckedChange={() => toggleMemberModule(module.id, getSectionSource(section.key))} />
                              </div>
                            </div>
                            {hasChildren && isExpanded ? (
                              <div className="mt-3 space-y-2 border-t border-slate-100 pt-3 pl-7">
                                {childModules.map((child) => {
                                  const childChecked = isModuleCheckedFromDraft(child.id, memberAccessDraft?.db || {});
                                  const grandChildren = getModuleChildren(child.id);
                                  const hasGrandChildren = grandChildren.length > 0;
                                  const isChildExpanded = Boolean(expandedAccessModules?.[child.id]);
                                  return (
                                    <div key={child.id} className="rounded-md border border-slate-100 px-2.5 py-2">
                                      <div className="flex items-center justify-between gap-3">
                                        <div>
                                          <p className="text-[11px] font-semibold text-slate-800">{child.label}</p>
                                          <p className="text-[10px] text-slate-500">{child.description}</p>
                                        </div>
                                        <div className="flex items-center gap-1.5">
                                          {hasGrandChildren ? (
                                            <button
                                              type="button"
                                              onClick={() =>
                                                setExpandedAccessModules((current) => ({
                                                  ...(current || {}),
                                                  [child.id]: !current?.[child.id],
                                                }))
                                              }
                                              className="rounded-md border border-slate-200 bg-slate-50 p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-700"
                                              title={isChildExpanded ? 'Collapse subtabs' : 'Expand subtabs'}
                                            >
                                              <ChevronDown className={`h-3 w-3 transition-transform ${isChildExpanded ? 'rotate-180' : ''}`} />
                                            </button>
                                          ) : null}
                                          {/* Disable the switch if the user cannot manage module access, if the parent module is not checked, or if the target employee is trying to access a core module section */}
                                          <Switch
                                            checked={childChecked}
                                            disabled={!canManageModuleAccess || !checked || (isTargetEmployee && isCoreModuleSection)}
                                            onCheckedChange={() => toggleMemberChildModule(child.id, getSectionSource(section.key))}
                                          />
                                        </div>
                                      </div>
                                      {hasGrandChildren && isChildExpanded ? (
                                        <div className="mt-2 space-y-2 border-t border-slate-100 pt-2 pl-6">
                                          {grandChildren.map((subtab) => {
                                            const subtabChecked = isModuleCheckedFromDraft(subtab.id, memberAccessDraft?.db || {});
                                            return (
                                              <div key={subtab.id} className="flex items-center justify-between rounded-md border border-slate-100 px-2 py-1.5">
                                                <div>
                                                  <p className="text-[10px] font-pmedium text-slate-800">{subtab.label}</p>
                                                  <p className="text-[10px] text-slate-500">{subtab.description}</p>
                                                </div>
                                                {/* Disable the switch if the user cannot manage module access, if the parent module or child module is not checked, or if the target employee is trying to access a core module section */}
                                                <Switch
                                                  checked={subtabChecked}
                                                  disabled={!canManageModuleAccess || !checked || !childChecked || (isTargetEmployee && isCoreModuleSection)}
                                                  onCheckedChange={() => toggleMemberChildModule(subtab.id, getSectionSource(section.key))}
                                                />
                                              </div>
                                            );
                                          })}
                                        </div>
                                      ) : null}
                                    </div>
                                  );
                                })}
                              </div>
                            ) : null}
                          </div>
                        );
                      })
                      )}
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex shrink-0 justify-end gap-2.5 border-t border-slate-100 bg-white px-4 py-3 sm:px-5">
                <button
                  type="button"
                  onClick={() => setShowMemberAccessDialog(false)}
                  className="rounded-xl border border-slate-200 px-3.5 py-1.5 text-xs font-pmedium text-slate-600 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={isSaving || !canManageModuleAccess}
                  onClick={handleSaveMemberAccess}
                  className="rounded-xl bg-[#2563EB] px-3.5 py-1.5 text-xs font-pmedium text-white hover:bg-blue-700 disabled:opacity-60"
                >
                  {isSaving ? 'Saving...' : 'Save Access'}
                </button>
              </div>
            </div>
          </div>
        )}

          {showWorkspaceRemoveDialog && selectedUser && (
            <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-[#0F172A]/40 p-4 backdrop-blur-sm">
              <div className="my-6 w-full max-w-md overflow-hidden rounded-[2rem] border border-white/70 bg-white shadow-2xl">
                <div className="flex items-center justify-between gap-3 border-b border-slate-100 bg-slate-50/40 p-4 sm:p-5">
                  <div>
                    <p className="text-base font-pmedium uppercase tracking-wide text-primary">Remove Unit Access</p>
                    <h2 className="mt-1 text-sm font-pmedium text-slate-600">Remove access for {selectedUser.name}</h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setShowWorkspaceRemoveDialog(false);
                      setWorkspaceRemoveTargetIds([]);
                    }}
                    className="shrink-0 rounded-full border border-slate-200 bg-white p-2 text-slate-500 shadow-sm transition-transform hover:scale-110 hover:bg-slate-50"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <div className="space-y-3 bg-white p-4 sm:p-5">
                  <div>
                    <label className="mb-2 block text-xs font-pmedium uppercase tracking-wider text-slate-400">
                      Units to remove
                    </label>
                    {removableWorkspaceOptions.length > 0 ? (
                      <div className="max-h-60 mb-3 space-y-2 overflow-y-auto rounded-2xl border border-slate-200 bg-white p-3">
                        {removableWorkspaceOptions.map((item) => {
                          const isChecked = workspaceRemoveTargetIds.includes(String(item.id));
                          return (
                            <label
                              key={item.id}
                              className={`flex items-center gap-3 rounded-xl border px-3 py-2.5 text-sm font-pmedium text-slate-700 transition-colors ${
                                isChecked ? 'border-red-200 bg-red-50/60' : 'border-slate-100 hover:bg-slate-50'
                              }`}
                            >
                              <input
                                type="checkbox"
                                checked={isChecked}
                                onChange={(event) => {
                                  const workspaceId = String(item.id);
                                  setWorkspaceRemoveTargetIds((current) =>
                                    event.target.checked
                                      ? [...current, workspaceId]
                                      : current.filter((id) => id !== workspaceId),
                                  );
                                }}
                                className="h-4 w-4 rounded border-slate-300 text-red-600 focus:ring-red-500"
                              />
                              <span className="min-w-0">
                                <span className="block truncate text-[13px] font-semibold text-slate-800">
                                  {item.workspaceName}
                                </span>
                                {item.location ? (
                                  <span className="mt-0.5 block truncate text-[11px] text-slate-400">
                                    {item.location}
                                  </span>
                                ) : null}
                              </span>
                            </label>
                          );
                        })}
                      </div>
                    ) : (
                      <div className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm font-medium text-slate-500">
                        No additional units to remove. A user's main unit access can never be removed.
                      </div>
                    )}
                    {selectedUser.workspaceAccesses?.some((access) => access?.isMain === true) ? (
                      <div className="rounded-2xl font-pmedium border border-sky-100 bg-sky-50 px-4 py-3 text-sm font-medium text-slate-600">
                        The Main unit badge marks the unit the user was first added to — its access cannot
                        be removed. Transfer the user to another unit to change their main unit.
                      </div>
                    ) : null}
                  </div>

                  <div className="rounded-2xl font-pmedium border border-red-100 bg-red-50 px-4 py-3 text-sm font-medium text-slate-600">
                    This removes access to the selected additional units only. The user's current-unit access remains active and can never be removed here.
                  </div>
                </div>

                <div className="flex justify-end gap-2 border-t border-slate-100/60 bg-white p-3 sm:p-3.5">
                  <button
                    type="button"
                    onClick={() => {
                      setShowWorkspaceRemoveDialog(false);
                      setWorkspaceRemoveTargetIds([]);
                    }}
                    className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleConfirmWorkspaceRemoval}
                    disabled={isSaving || isReadOnlySession || workspaceRemoveTargetIds.length === 0}
                    className="rounded-2xl bg-red-600 px-4 py-2 text-[10px] font-pmedium uppercase tracking-wider text-white transition-colors hover:bg-red-700 disabled:opacity-60 disabled:cursor-not-allowed"
                  >
                    {isSaving ? 'Removing...' : `Remove Access${workspaceRemoveTargetIds.length > 1 ? ` (${workspaceRemoveTargetIds.length})` : ''}`}
                  </button>
                </div>
              </div>
            </div>
          )}
          {showWorkspaceLinkDialog && selectedUser && (
            <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-[#0F172A]/40 p-4 backdrop-blur-sm">
              <div className="my-6 w-full max-w-md overflow-hidden rounded-[2rem] border border-white/70 bg-white shadow-2xl">
                <div className="flex items-center justify-between gap-3 border-b border-slate-100 bg-sky-50/40 p-4 sm:p-5">
                  <div>
                    <p className="text-base font-pmedium uppercase tracking-wide text-primary">Unit Access</p>
                    <h2 className="mt-1 text-sm font-pmedium text-slate-700">Add access for {selectedUser.name}</h2>
                  </div>
                  <button
                    onClick={() => setShowWorkspaceLinkDialog(false)}
                    className="shrink-0 rounded-full border border-slate-200 bg-white p-2 text-slate-500 shadow-sm transition-transform hover:scale-110 hover:bg-slate-50"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <div className="space-y-3 bg-white p-4 sm:p-5">
                  <div className="rounded-[0.9rem] border border-slate-100 bg-white p-3 shadow-sm">
                    <p className="text-xs font-pmedium uppercase tracking-wider text-slate-500">Current units</p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      {(selectedUser.workspaceAccesses || []).map((access) => (
                        <span
                          key={access.id}
                          className="inline-flex items-center gap-2.5 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-pmedium text-slate-600"
                        >
                          {access.workspaceName}
                          {access.isMain ? (
                            <span className="rounded-full bg-[#2563EB] px-1.5 py-0.5 text-[9px] font-pmedium uppercase tracking-wider text-white">
                              Main
                            </span>
                          ) : null}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="mb-2 block text-xs font-pmedium uppercase tracking-wider text-slate-500">Units to add access</label>
                    {linkWorkspaceOptions.length > 0 ? (
                      <div className="max-h-60 space-y-2 overflow-y-auto rounded-2xl border border-slate-200 bg-white p-3">
                        {linkWorkspaceOptions.map((item) => {
                          const isChecked = workspaceLinkForm.targetWorkspaceIds.includes(String(item.id));
                          return (
                            <label
                              key={item.id}
                              className={`flex items-center mb-2 gap-3 rounded-xl border px-3 py-2.5 text-sm font-pmedium text-slate-700 transition-colors ${
                                isChecked ? 'border-blue-200 bg-blue-50/60' : 'border-slate-100 hover:bg-slate-50'
                              }`}
                            >
                              <input
                                type="checkbox"
                                checked={isChecked}
                                onChange={(event) => {
                                  const workspaceId = String(item.id);
                                  setWorkspaceLinkForm((current) => ({
                                    ...current,
                                    targetWorkspaceIds: event.target.checked
                                      ? Array.from(new Set([...current.targetWorkspaceIds, workspaceId]))
                                      : current.targetWorkspaceIds.filter((id) => id !== workspaceId),
                                  }));
                                }}
                                className="h-4 w-4 rounded border-slate-300 text-[#2563EB] focus:ring-[#2563EB]"
                              />
                              <span className="min-w-0">
                                <span className="block truncate text-xs font-pmedium text-slate-600">
                                  {item.workspaceName}
                                </span>
                                {item.location ? (
                                  <span className="mt-0.5 block font-pmedium truncate text-[11px] text-slate-500">
                                    {item.location}
                                  </span>
                                ) : null}
                              </span>
                            </label>
                          );
                        })}
                      </div>
                    ) : (
                      <div className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm font-medium text-slate-500">
                        No additional units available to add.
                      </div>
                    )}
                  </div>

                  <div>
                    <label className="mb-2 block text-xs font-pmedium uppercase tracking-wider text-slate-500">Link Note</label>
                    <textarea
                      rows={3}
                      value={workspaceLinkForm.note}
                      onChange={(event) =>
                        setWorkspaceLinkForm((current) => ({
                          ...current,
                          note: event.target.value,
                        }))
                      }
                      placeholder="Optional note for this access grant..."
                      className="w-full rounded-2xl border font-pmedium border-slate-200 bg-white px-4 py-3 text-sm text-slate-700 outline-none transition placeholder:text-slate-500 focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/10"
                    />
                  </div>

                  {/* <div className="rounded-2xl border border-sky-100 bg-sky-50 px-4 py-3 text-sm font-medium text-sky-800">
                    The same login, role, departments, employee profile, attendance, and leave data will stay shared across all selected workspaces.
                  </div> */}
                </div>

                <div className="flex justify-end gap-2 border-t border-slate-100/60 bg-white p-3 sm:p-3.5">
                  <button
                    onClick={() => setShowWorkspaceLinkDialog(false)}
                    className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={handleConfirmWorkspaceLink}
                    disabled={isSaving || isReadOnlySession || workspaceLinkForm.targetWorkspaceIds.length === 0}
                    title={isReadOnlySession ? 'Read-only staff view - changes are disabled' : undefined}
                    className="rounded-2xl font-pmedium text-[10px] uppercase tracking-wider bg-[#2563EB] px-4 py-2 text-white transition-colors hover:bg-[#1d4ed8] disabled:opacity-60 disabled:cursor-not-allowed"
                  >
                    {isSaving ? 'Saving...' : `Add Access${workspaceLinkForm.targetWorkspaceIds.length > 1 ? ` (${workspaceLinkForm.targetWorkspaceIds.length})` : ''}`}
                  </button>
                </div>
              </div>
            </div>
          )}

          {showWorkspaceTransferDialog && selectedUser && (
          <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-[#0F172A]/40 p-4 backdrop-blur-sm">
            <div className="my-6 w-full max-w-lg overflow-hidden rounded-[2rem] border border-white/70 bg-white shadow-2xl">
              <div className="flex items-center justify-between gap-3 border-b border-slate-100 bg-indigo-50/40 p-4 sm:p-5">
                <div>
                  <p className="text-base font-pmedium uppercase tracking-wide text-primary">Unit Transfer</p>
                  <h2 className="mt-1 text-sm font-pmedium text-slate-700">Transfer {selectedUser.name}</h2>
                </div>
                <button
                  onClick={() => setShowWorkspaceTransferDialog(false)}
                  className="shrink-0 rounded-full border border-slate-200 bg-white p-2 text-slate-500 shadow-sm transition-transform hover:scale-110 hover:bg-slate-50"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="max-h-[calc(100vh-13rem)] space-y-3 overflow-y-auto bg-white p-4 sm:p-5">
                <div className="rounded-[0.9rem] border border-slate-100 bg-white p-3 shadow-sm">
                  <p className="text-xs font-pmedium uppercase tracking-wider text-slate-500">Current assignment</p>
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <span className="text-sm font-pmedium text-slate-700">{selectedUser.name}</span>
                    {getRoleBadge(selectedUser.roleGroup)}
                    <span className="text-sm font-pmedium text-slate-500">{selectedUser.department}</span>
                  </div>
                </div>

                <div className="grid gap-4 md:grid-cols-1">
                  <div>
                    <label className="mb-2 block text-xs font-pmedium uppercase tracking-wider text-slate-500">Target Unit</label>
                    <div className="relative">
                      <select
                        value={workspaceTransferForm.targetWorkspaceId}
                        onChange={(event) => {
                          const nextWorkspace = transferWorkspaceOptions.find((item) => String(item.id) === String(event.target.value)) || null;
                          const nextDepartmentIds =
                            workspaceTransferForm.role === 'super_admin'
                              ? []
                              : workspaceTransferForm.role === 'admin'
                                ? (nextWorkspace?.departments?.[0]?.id ? [nextWorkspace.departments[0].id] : [])
                                : (nextWorkspace?.departments?.[0]?.id ? [nextWorkspace.departments[0].id] : []);
                          setWorkspaceTransferForm((current) => ({
                            ...current,
                            targetWorkspaceId: event.target.value,
                            departmentIds: nextDepartmentIds,
                          }));
                        }}
                        className="w-full appearance-none rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm font-pmedium text-slate-700 outline-none transition focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/10"
                      >
                        {transferTargetOptions.map((item) => (
                          <option key={item.id} value={item.id}>
                            {item.workspaceName}{item.location ? ` - ${item.location}` : ''}
                          </option>
                        ))}
                      </select>
                      <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    </div>
                  </div>

                  <div>
                    <label className="mb-2 block text-xs font-pmedium uppercase tracking-wider text-slate-500">Role After Transfer</label>
                    <div className="relative">
                      <select
                        value={workspaceTransferForm.role}
                        onChange={(event) => {
                          const nextRole = event.target.value;
                          setWorkspaceTransferForm((current) => ({
                            ...current,
                            role: nextRole,
                            departmentIds:
                              nextRole === 'super_admin'
                                ? []
                                : nextRole === 'admin'
                                  ? (current.departmentIds.length > 0
                                      ? current.departmentIds
                                      : (selectedTransferDepartmentOptions[0]?.id ? [selectedTransferDepartmentOptions[0].id] : []))
                                  : [current.departmentIds[0] || selectedTransferDepartmentOptions[0]?.id || ''].filter(Boolean),
                          }));
                        }}
                        className="w-full appearance-none rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm font-pmedium text-slate-700 outline-none transition focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/10"
                      >
                        {TRANSFER_ROLE_OPTIONS.map((option) => (
                          <option key={option.value} value={option.value}>
                            {option.label}
                          </option>
                        ))}
                      </select>
                      <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    </div>
                  </div>
                </div>

                <div>
                  <label className="mb-2 block text-xs font-pmedium uppercase tracking-wider text-slate-500">Department After Transfer</label>
                  {isSuperAdminTransferRole ? (
                    <div className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm font-medium text-slate-500">
                      All Departments
                    </div>
                  ) : isAdminTransferRole ? (
                    <div className="rounded-2xl border border-slate-200 bg-white p-3">
                      {selectedTransferDepartmentOptions.length > 0 ? (
                        <div className="grid gap-2 sm:grid-cols-2">
                          {selectedTransferDepartmentOptions.map((department) => {
                            const isChecked = workspaceTransferForm.departmentIds.includes(department.id);
                            return (
                              <label
                                key={department.id}
                                className="flex items-center gap-3 rounded-xl border border-slate-100 px-3 py-2 text-sm font-pmedium text-slate-700"
                              >
                                <input
                                  type="checkbox"
                                  checked={isChecked}
                                  onChange={(event) =>
                                    setWorkspaceTransferForm((current) => ({
                                      ...current,
                                      departmentIds: event.target.checked
                                        ? [...current.departmentIds, department.id]
                                        : current.departmentIds.filter((id) => id !== department.id),
                                    }))
                                  }
                                  className="h-4 w-4 rounded border-slate-300 text-[#2563EB] focus:ring-[#2563EB]"
                                />
                                <span className="truncate">{department.name}</span>
                              </label>
                            );
                          })}
                        </div>
                      ) : (
                        <div className="px-1 py-2 text-sm text-slate-400">No departments available.</div>
                      )}
                    </div>
                  ) : (
                    <div className="relative">
                      <select
                        value={selectedSingleTransferDepartmentId}
                        onChange={(event) =>
                          setWorkspaceTransferForm((current) => ({
                            ...current,
                            departmentIds: event.target.value ? [event.target.value] : [],
                          }))
                        }
                        className="w-full appearance-none rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm font-pmedium text-slate-700 outline-none transition focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/10"
                      >
                        <option value="">Select department</option>
                        {selectedTransferDepartmentOptions.map((department) => (
                          <option key={department.id} value={department.id}>
                            {department.name}
                          </option>
                        ))}
                      </select>
                      <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    </div>
                  )}
                  {selectedTransferWorkspace?.location ? (
                    <p className="mt-2 text-xs font-pmedium text-slate-500">
                      New location: {selectedTransferWorkspace.location}
                    </p>
                  ) : null}
                </div>

                <div>
                  <label className="mb-2 block text-xs font-pmedium uppercase tracking-wider text-slate-500">Transfer Note</label>
                  <textarea
                    rows={3}
                    value={workspaceTransferForm.note}
                    onChange={(event) =>
                      setWorkspaceTransferForm((current) => ({
                        ...current,
                        note: event.target.value,
                      }))
                    }
                    placeholder="Optional note for this transfer..."
                    className="w-full rounded-2xl border font-pmedium border-slate-200 bg-white px-4 py-3 text-sm text-slate-700 outline-none transition placeholder:text-slate-500 focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/10"
                  />
                </div>

                <div className="rounded-2xl border border-blue-100 bg-blue-50 px-4 py-3 text-xs font-pmedium text-slate-600">
                  The user will keep the same email and password. After transfer, they will sign in to the new workspace with the updated role and department shown here.
                </div>
              </div>

              <div className="flex justify-end gap-2 border-t border-slate-100/60 bg-white p-3 sm:p-3.5">
                <button
                  onClick={() => setShowWorkspaceTransferDialog(false)}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  onClick={handleConfirmWorkspaceTransfer}
                  disabled={isSaving || isReadOnlySession || !canSubmitWorkspaceTransfer}
                  title={isReadOnlySession
                    ? 'Read-only staff view - changes are disabled'
                    : !canSubmitWorkspaceTransfer
                      ? isSuperAdminTransferRole
                        ? 'Select a target unit to enable transfer'
                        : 'Select a target unit and department to enable transfer'
                      : undefined}
                  className="rounded-2xl font-pmedium text-[10px] uppercase tracking-wider bg-[#2563EB] px-4 py-2 text-white transition-colors hover:bg-[#1d4ed8] disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  {isSaving ? 'Saving...' : `Transfer as ${selectedTransferRole.label}`}
                </button>
              </div>
            </div>
          </div>
        )}

        {showTransferDialog && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/40 p-4 backdrop-blur-sm">
            <div className="flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-[2rem] border border-white/70 bg-white shadow-2xl">
              <div className="flex shrink-0 items-center justify-between gap-3 border-b border-slate-100 bg-amber-50/40 p-5 sm:p-6">
                <h2 className="flex items-center gap-2 text-lg font-pmedium text-slate-900">
                  <AlertCircle className="h-5 w-5 text-amber-500" />
                  Transfer Ownership
                </h2>
                <button
                  type="button"
                  onClick={() => {
                    setShowTransferDialog(false);
                    setShowTransferWarning(false);
                    setTransferTargetUserId('');
                  }}
                  className="shrink-0 rounded-full border border-slate-200 bg-white p-2 text-slate-500 shadow-sm transition-transform hover:scale-110 hover:bg-slate-50"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="flex-1 space-y-4 overflow-y-auto p-5 sm:p-6">
                {!showTransferWarning ? (
                  <>
                    <p className="text-sm font-pmedium text-slate-500">
                      Select the Super Admin who will become Owner. All linked units are included — the new Owner takes over every one of them.
                    </p>

                    <div className="space-y-2">
                      <label className="block text-xs font-pmedium uppercase tracking-wider text-slate-500">
                        New Owner
                      </label>
                      <select
                        value={transferTargetUserId || eligibleOwnershipCandidates[0]?.id || ''}
                        onChange={(event) => setTransferTargetUserId(event.target.value)}
                        className="w-full rounded-xl border font-pmedium text-slate-700 border-slate-100/60 bg-slate-50/50 px-4 py-2.5 text-sm focus:border-transparent focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                      >
                        {eligibleOwnershipCandidates.map((member) => (
                          <option key={member.id} value={member.id}>
                            {member.name} - {member.roleGroup} ({member.email})
                          </option>
                        ))}
                      </select>
                    </div>

                    {/* {transferTargetUser ? (
                      <div className="rounded-2xl border border-blue-100 bg-blue-50 p-4">
                        <p className="text-sm font-pmedium text-blue-900">{transferTargetUser.name}</p>
                        <p className="mt-1 text-xs font-pmedium text-blue-700">
                          {transferTargetUser.roleGroup} ({transferTargetUser.email})
                        </p>
                      </div>
                    ) : null} */}

                    <div className="space-y-2">
                      <div>
                        <p className="text-xs font-pmedium uppercase tracking-wider text-slate-500">
                          Linked Units
                        </p>
                        <p className="mt-1 text-xs font-pmedium text-slate-500">
                          Every linked unit is included — the new Owner takes over all of them.
                        </p>
                      </div>
                      <div className="max-h-52 space-y-2 overflow-y-auto rounded-2xl border border-slate-100 bg-slate-50/60 p-3">
                        {linkedWorkspaces.map((linkedWorkspace) => {
                          const linkedWorkspaceId = String(linkedWorkspace.id || '');
                          const isCurrentUnit = Boolean(linkedWorkspace.isCurrentWorkspace);
                          const linkedWorkspaceStatus = linkedWorkspaceStatusLabel(linkedWorkspace);

                          return (
                            <div
                              key={linkedWorkspaceId}
                              className="rounded-xl border border-slate-100 bg-white px-3 py-2.5"
                            >
                              <span className="block text-sm font-semibold text-slate-800">
                                {linkedWorkspace.workspaceName || 'Workspace'}
                                {isCurrentUnit ? ' (Current)' : ''}
                              </span>
                              <span className="mt-0.5 flex items-center gap-2 text-xs font-pmedium text-slate-500">
                                {linkedWorkspace.location || 'Location not set'}
                                {linkedWorkspaceStatus ? (
                                  <span
                                    className={`rounded-full px-2 py-0.5 text-[10px] font-pmedium uppercase tracking-wider ${
                                      linkedWorkspaceStatus === 'Deleted'
                                        ? 'bg-rose-50 text-rose-600'
                                        : 'bg-amber-50 text-amber-600'
                                    }`}
                                  >
                                    {linkedWorkspaceStatus}
                                  </span>
                                ) : null}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    {eligibleOwnershipCandidates.length === 0 ? (
                      <p className="text-xs font-medium text-amber-600">
                        No eligible Super Admin has joined yet. Only joined Super Admins can receive ownership.
                      </p>
                    ) : null}

                    <p className="text-xs font-pmedium text-slate-500">
                      Current Founder: {ownerName}
                    </p>
                  </>
                ) : (
                  <div className="space-y-3">
                    <div className="rounded-2xl border border-amber-100 bg-amber-50 p-4">
                      <div className="flex items-start gap-3">
                        <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
                        <div className="space-y-2">
                          <p className="text-sm font-pmedium text-slate-600">
                            Final warning before ownership transfer
                          </p>
                          <p className="text-12px font-pmedium leading-relaxed text-slate-600">
                            The Ownership will be transferred to <b>{transferTargetUser?.name || 'the selected user'}</b> in all these units. They will own every unit below, and the current Owner ({ownerName}) will remain in them only as a linked Super Admin.
                          </p>
                          <p className="text-12px font-pmedium text-amber-900">
                            New Owner: {transferTargetUser?.name || 'Unknown user'} - {transferTargetUser?.roleGroup || 'Super-Admin'} ({transferTargetUser?.email || 'Email unavailable'})
                          </p>
                        </div>
                      </div>
                    </div>

                    <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                      <p className="text-[10px] font-pmedium uppercase tracking-wider text-slate-500">
                        Units included
                      </p>
                      <div className="mt-2 flex flex-wrap gap-2">
                        {linkedWorkspaces.map((item) => {
                          const linkedWorkspaceStatus = linkedWorkspaceStatusLabel(item);
                          return (
                            <span
                              key={item.id}
                              className={`rounded-full border px-3 py-1 text-xs font-pmedium ${
                                linkedWorkspaceStatus === 'Deleted'
                                  ? 'border-rose-200 bg-rose-50 text-rose-600'
                                  : linkedWorkspaceStatus === 'Disabled'
                                    ? 'border-amber-200 bg-amber-50 text-amber-600'
                                    : 'border-slate-200 bg-white text-slate-600'
                              }`}
                            >
                              {item.workspaceName || 'Workspace'}
                              {linkedWorkspaceStatus ? ` (${linkedWorkspaceStatus})` : ''}
                            </span>
                          );
                        })}
                      </div>
                    </div>

                    <p className="text-xs font-pmedium text-slate-500">
                      The new Owner can later remove the former Owner's additional unit access from Access Grants.
                    </p>
                  </div>
                )}
              </div>

              <div className="flex shrink-0 justify-end gap-3 border-t border-slate-100/60 bg-white p-5 sm:p-6">
                <button
                  type="button"
                  onClick={() => {
                    setShowTransferDialog(false);
                    setShowTransferWarning(false);
                    setTransferTargetUserId('');
                  }}
                  className="rounded-xl border border-slate-200 px-5 py-2.5 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleTransferOwnership}
                  disabled={
                    isSaving ||
                    !canEditAccessGrants ||
                    eligibleOwnershipCandidates.length === 0 ||
                    isReadOnlySession ||
                    ownershipTransferWorkspaceIds.length === 0
                  }
                  title={isReadOnlySession ? 'Read-only staff view - changes are disabled' : undefined}
                  className="rounded-2xl bg-red-500 px-5 py-2.5 text-[10px] font-pmedium uppercase tracking-wider text-white transition-colors hover:bg-red-600 disabled:opacity-60"
                >
                  {isSaving ? 'Saving...' : showTransferWarning ? 'Confirm Ownership Transfer' : 'Review Ownership Transfer'}
                </button>
              </div>
            </div>
          </div>
        )}
      </PageFrame>
    </div>
  );
}










