// @ts-nocheck
import Workspace from "../models/Workspace.js";
import WorkspaceMember from "../models/WorkspaceMember.js";
import HostUser from "../models/HostUser.js";
import VisitorLog from "../models/VisitorLog.js";
import WebsiteLead from "../models/WebsiteLead.js";
import { Client } from "../models/Client.js";
import { Role } from "../models/Role.js";
import Department from "../models/Department.js";
import { TenantCompany } from "../models/TenantCompany.js";
import TenantEmployee from "../models/TenantEmployee.js";
import { VISITOR_MEMBER_GRANT_ALIASES, VISITOR_PERMISSION_KEYS } from "../config/visitorPermissionMap.js";
import { getZonedDateKey, normalizeTimeZone } from "../utils/workspaceLocalization.js";
import { createNotification } from "../utils/notify.js";
import { resolveRequestedWorkspaceId, resolveWorkspaceScopeIds } from "../utils/workspaceScope.js";
import { buildBadgeNo, buildVisitorCode } from "../utils/visitorCodes.js";

const FRONTDESK_ROLES = new Set(["owner", "founder", "super_admin", "admin", "admin_manager", "manager"]);
const MODULE_ADMIN_ROLES = new Set(["owner", "founder", "super_admin"]);

const normalizeRole = (value = "") =>
  String(value || "")
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, "_");

const toId = (value: unknown) => String(value || "");

const getActorDisplayName = async (userId: string) => {
  if (!userId) return "";
  const actor = await HostUser.findById(userId).select("name firstName lastName email").lean().exec();
  if (!actor) return "";
  const fullName = `${String(actor.firstName || "").trim()} ${String(actor.lastName || "").trim()}`.trim();
  return fullName || String(actor.name || "").trim() || String(actor.email || "").trim();
};

const getCurrentWorkspaceForRequest = async (req: any) => {
  if (req?.workspaceMembership?.workspace) {
    const workspace = await Workspace.findById(req.workspaceMembership.workspace);
    if (workspace?.isActive !== false) return workspace;
  }

  const user = await HostUser.findById(req.user);
  if (!user) return null;

  if (user.primaryWorkspace) {
    const primaryWorkspace = await Workspace.findById(user.primaryWorkspace);
    if (primaryWorkspace?.isActive !== false) return primaryWorkspace;
  }

  const membership = await WorkspaceMember.findOne({
    user: user._id,
    isActive: true,
  })
    .sort({ isPrimary: -1, createdAt: 1 })
    .lean()
    .exec();

  if (membership?.workspace) {
    const workspace = await Workspace.findById(membership.workspace);
    if (workspace?.isActive !== false) return workspace;
  }

  return Workspace.findOne({ owner: user._id, isActive: true }).sort({ createdAt: 1 }).exec();
};

// Visitor records belong to one unit. A founder/owner who belongs to more than
// one unit can pass the unit id as `workspaceId` (query on reads, body on
// writes) to work in another unit; resolveRequestedWorkspaceId rejects ids they
// cannot reach and returns the active unit for everyone else. The caller still
// re-checks membership of the resolved unit below, so a founder who is not a
// member of that unit gets a 403 instead of reading it.
const getScopedWorkspaceForRequest = async (req: any) => {
  const activeWorkspace = await getCurrentWorkspaceForRequest(req);
  const requestedWorkspaceId = await resolveRequestedWorkspaceId(req);
  if (!requestedWorkspaceId) return activeWorkspace;
  if (activeWorkspace && String(activeWorkspace._id) === String(requestedWorkspaceId)) {
    return activeWorkspace;
  }
  const requestedWorkspace = await Workspace.findById(requestedWorkspaceId);
  if (!requestedWorkspace || requestedWorkspace.isActive === false) return activeWorkspace;
  return requestedWorkspace;
};

const getWorkspaceRole = async (workspaceId: string, userId: string) => {
  const membership = await WorkspaceMember.findOne({
    workspace: workspaceId,
    user: userId,
    isActive: true,
  })
    .populate("role")
    .select("role")
    .lean()
    .exec();

  return normalizeRole(membership?.role?.name || membership?.role || "");
};

const ensureFrontdeskPermission = async (workspaceId: string, userId: string) => {
  const role = await getWorkspaceRole(workspaceId, userId);
  return FRONTDESK_ROLES.has(role);
};

const isWorkspaceVisitorModuleEnabled = (workspace: any) => {
  const enabledByIds = Array.isArray(workspace?.enabledModuleIds)
    ? workspace.enabledModuleIds.map((item: any) => String(item || "").trim().toLowerCase())
    : [];
  if (enabledByIds.includes(VISITOR_PERMISSION_KEYS.module)) return true;

  const moduleRows = Array.isArray(workspace?.modules) ? workspace.modules : [];
  for (const row of moduleRows) {
    const items = Array.isArray(row?.items) ? row.items : [];
    for (const item of items) {
      const itemId = String(item?.id || "").trim().toLowerCase();
      if (itemId === VISITOR_PERMISSION_KEYS.module && item?.active !== false) return true;
    }
  }
  return false;
};

const getWorkspaceMembership = async (workspaceId: string, userId: string) =>
  WorkspaceMember.findOne({
    workspace: workspaceId,
    user: userId,
    isActive: true,
  })
    .populate("role")
    .select("role grantedModules")
    .lean()
    .exec();

const hasVisitorAccess = ({
  workspace,
  membership,
  permissionKey,
}: {
  workspace: any;
  membership: any;
  permissionKey?: string;
}) => {
  if (!isWorkspaceVisitorModuleEnabled(workspace)) return false;

  const role = normalizeRole(membership?.role?.name || membership?.role || "");
  if (MODULE_ADMIN_ROLES.has(role)) return true;

  const grantedModules = Array.isArray(membership?.grantedModules)
    ? membership.grantedModules.map((item: any) => String(item || "").trim().toLowerCase())
    : [];
  const grantedSet = new Set(grantedModules);

  if (grantedSet.has(VISITOR_PERMISSION_KEYS.module) || grantedSet.has("visitors-management")) {
    return true;
  }

  if (!permissionKey) return false;
  const normalizedPermission = String(permissionKey || "").trim().toLowerCase();
  if (!normalizedPermission) return false;

  return VISITOR_MEMBER_GRANT_ALIASES.has(normalizedPermission) && grantedSet.has(normalizedPermission);
};

// Legacy records created before the VM-01 fix saved the Department default
// 'Meeting' for Standard/Tenant visitors, even though those forms never show
// that option. Read them back as the first option the form actually showed.
const LEGACY_NON_DEPARTMENT_PURPOSE = "Meeting";
const DEFAULT_STANDARD_PURPOSE = "Exploring Services";
const resolveVisitorPurpose = (visitor: any, value: any = visitor?.purpose) => {
  const visitorType = String(visitor?.visitorType || "standard").trim().toLowerCase();
  const text = String(value || "").trim();
  if (visitorType !== "department" && text === LEGACY_NON_DEPARTMENT_PURPOSE) {
    return DEFAULT_STANDARD_PURPOSE;
  }
  return text;
};

const formatVisitor = (visitor: any) => ({
  id: toId(visitor?._id),
  visitorCode: visitor?.visitorCode || "",
  fullName: visitor?.fullName || "",
  firstName: visitor?.firstName || "",
  lastName: visitor?.lastName || "",
  gender: visitor?.gender || "",
  phone: visitor?.phone || "",
  email: visitor?.email || "",
  country: visitor?.country || "",
  state: visitor?.state || "",
  city: visitor?.city || "",
  company: visitor?.company || "",
  visitorCompanyType: visitor?.visitorCompanyType || "individual",
  visitorType: visitor?.visitorType || "standard",
  tenantCompanyName: visitor?.tenantCompanyName || "",
  purpose: resolveVisitorPurpose(visitor, visitor?.purpose),
  reason: resolveVisitorPurpose(visitor, visitor?.reason),
  hostUserId: toId(visitor?.hostUser),
  hostName: visitor?.hostName || "",
  hostRole: visitor?.hostRole || "",
  hostDepartments: Array.isArray(visitor?.hostDepartments) ? visitor.hostDepartments : [],
  meetingTargetType: visitor?.meetingTargetType || "",
  meetingTargetValue: visitor?.meetingTargetValue || "",
  approvalStatus: visitor?.approvalStatus || "pending",
  status: visitor?.status || "pending",
  source: visitor?.source || "frontdesk",
  visitDate: visitor?.visitDate || null,
  leadId: toId(visitor?.leadId),
  approvedByUserId: toId(visitor?.approvedBy),
  approvedAt: visitor?.approvedAt || null,
  rejectionReason: visitor?.rejectionReason || "",
  notes: visitor?.notes || "",
  badgeNo: visitor?.badgeNo || "",
  leadStatus: visitor?.leadStatus || "New",
  // Tour-specific fields
  pocName: visitor?.pocName || "",
  pocDesignation: visitor?.pocDesignation || "",
  pocPhone: visitor?.pocPhone || "",
  pocEmail: visitor?.pocEmail || "",
  preferredContactMethod: visitor?.preferredContactMethod || "",
  industry: visitor?.industry || "",
  teamSize: visitor?.teamSize || "",
  seatCount: visitor?.seatCount || "",
  preferredSpace: visitor?.preferredSpace || "",
  budgetRange: visitor?.budgetRange || "",
  moveInTimeline: visitor?.moveInTimeline || "",
  followUpDate: visitor?.followUpDate || "",
  convertedAt: visitor?.convertedAt || "",
  tourNotes: visitor?.tourNotes || "",
  checkInAt: visitor?.checkInAt || null,
  checkedInByUserId: toId(visitor?.checkedInByUser),
  checkedInByName: visitor?.checkedInByName || "",
  checkOutAt: visitor?.checkOutAt || null,
  // Pre-registered website tour: when the guest is expected, not when the
  // pass was created.
  scheduledDate: visitor?.scheduledDate || null,
  scheduledTime: visitor?.scheduledTime || "",
  leadId: toId(visitor?.leadId),
  checkedOutByUserId: toId(visitor?.checkedOutByUser),
  checkedOutByName: visitor?.checkedOutByName || "",
  createdAt: visitor?.createdAt || null,
  updatedAt: visitor?.updatedAt || null,
});

const buildSummary = (visitors = []) =>
  visitors.reduce(
    (acc, visitor) => {
      const status = String(visitor.status || "").toLowerCase();
      if (status === "pending") acc.pending += 1;
      if (status === "approved") acc.approved += 1;
      if (status === "rejected") acc.rejected += 1;
      if (status === "checked_in") acc.checkedIn += 1;
      if (status === "checked_out") acc.checkedOut += 1;
      if (status === "cancelled") acc.cancelled += 1;
      return acc;
    },
    {
      pending: 0,
      approved: 0,
      rejected: 0,
      checkedIn: 0,
      checkedOut: 0,
      cancelled: 0,
    },
  );

const getWorkspaceDateKey = (value: Date | string | null, timeZone: string) => {
  if (!value) return "";
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return getZonedDateKey(date, timeZone);
};

const buildHostGroups = (employeeRoster = [], workspaceDepartments = []) => {
  const departmentMap = new Map();
  const roleMap = new Map();

  (Array.isArray(workspaceDepartments) ? workspaceDepartments : []).forEach((departmentEntry) => {
    const departmentName = String(departmentEntry?.name || "").trim();
    const normalizedDepartment = normalizeRole(departmentName);
    if (!normalizedDepartment) return;

    if (!departmentMap.has(normalizedDepartment)) {
      departmentMap.set(normalizedDepartment, {
        type: "department",
        value: `department:${normalizedDepartment}`,
        label: departmentName || normalizedDepartment.replace(/_/g, " "),
        members: [],
      });
    }
  });

  employeeRoster.forEach((member) => {
    const memberId = toId(member?.id || member?.userId);
    const fullName = String(member?.fullName || "").trim();
    const email = String(member?.email || "").trim();
    const role = String(member?.role || "").trim();
    const normalizedRole = normalizeRole(role);
    const departments = Array.isArray(member?.departments) ? member.departments : [];

    const rosterMember = {
      id: memberId,
      userId: memberId,
      fullName,
      email,
      role,
      departments,
      statusKey: "present",
      statusLabel: "Present",
      isSelectable: true,
    };

    if (normalizedRole) {
      if (!roleMap.has(normalizedRole)) {
        roleMap.set(normalizedRole, {
          type: "role",
          value: `role:${normalizedRole}`,
          label: role || normalizedRole.replace(/_/g, " "),
          members: [],
        });
      }
      roleMap.get(normalizedRole).members.push(rosterMember);
    }

    departments.forEach((departmentRaw) => {
      const department = String(departmentRaw || "").trim();
      const normalizedDepartment = normalizeRole(department);
      if (!normalizedDepartment) return;

      if (!departmentMap.has(normalizedDepartment)) {
        departmentMap.set(normalizedDepartment, {
          type: "department",
          value: `department:${normalizedDepartment}`,
          label: department || normalizedDepartment.replace(/_/g, " "),
          members: [],
        });
      }
      departmentMap.get(normalizedDepartment).members.push(rosterMember);
    });
  });

  return [...departmentMap.values(), ...roleMap.values()];
};

export const getVisitorsOverview = async (req, res, next) => {
  try {
    const activeWorkspace = await getCurrentWorkspaceForRequest(req);
    if (!activeWorkspace) {
      return res.status(404).json({ message: "Workspace not found for this user." });
    }
    const membership = await getWorkspaceMembership(toId(activeWorkspace._id), toId(req.user));
    if (!membership) return res.status(403).json({ message: "You do not have workspace access." });
    if (
      !hasVisitorAccess({
        workspace: activeWorkspace,
        membership,
        permissionKey: VISITOR_PERMISSION_KEYS.pages.manageVisitors,
      })
    ) {
      return res.status(403).json({ message: "You do not have permission to access Visitor Management." });
    }

    // Reads can cover one unit or every unit the caller belongs to
    // (`unitScope=all`, founders/owners only — resolveWorkspaceScopeIds
    // enforces that). Each unit is re-checked for visitor access so a unit the
    // caller cannot open never leaks its records.
    const scopeIds = await resolveWorkspaceScopeIds(req);
    const candidateUnits = await Workspace.find({ _id: { $in: scopeIds } }).lean().exec();
    const units = [];
    for (const unit of candidateUnits) {
      const unitMembership = await getWorkspaceMembership(toId(unit._id), toId(req.user));
      if (
        unitMembership &&
        hasVisitorAccess({
          workspace: unit,
          membership: unitMembership,
          permissionKey: VISITOR_PERMISSION_KEYS.pages.manageVisitors,
        })
      ) {
        units.push(unit);
      }
    }
    if (!units.length) {
      return res.status(403).json({ message: "You do not have permission to access Visitor Management." });
    }
    const workspace =
      units.find((unit) => String(unit._id) === String(activeWorkspace._id)) || units[0];
    const workspaceIds = units.map((unit) => unit._id);
    const unitById = new Map(units.map((unit) => [toId(unit._id), unit]));
    const unitMetaFor = (visitor: any) => {
      const unitId = toId(visitor?.workspace);
      return {
        unitId,
        unitName: unitById.get(unitId)?.workspaceName || "",
      };
    };

    const visitors = await VisitorLog.find({ workspace: { $in: workspaceIds } })
      .sort({ createdAt: -1 })
      .limit(50)
      .lean()
      .exec();

    const hostMembers = await WorkspaceMember.find({
      workspace: { $in: workspaceIds },
      isActive: true,
    })
      .populate("user", "name email")
      .populate("role")
      .populate("departments")
      .select("user role departments")
      .lean()
      .exec();

    const employeeRoster = hostMembers.map((member) => ({
      id: toId(member?.user?._id || member?.user),
      fullName: member?.user?.name || "",
      email: member?.user?.email || "",
      role: member?.role?.name || member?.role || "employee",
      departments: Array.isArray(member?.departments)
        ? member.departments.map((d: any) => d.name || String(d))
        : [],
      isSelectable: true,
    }));

    const formatted = visitors.map((visitor) => ({
      ...formatVisitor(visitor),
      ...unitMetaFor(visitor),
    }));
    const liveVisitors = formatted.filter((visitor) => String(visitor.status || "").toLowerCase() === "checked_in");
    const approvedVisitors = formatted.filter((visitor) => String(visitor.status || "").toLowerCase() === "approved");
    const pendingVisitors = formatted.filter((visitor) => String(visitor.status || "").toLowerCase() === "pending");
    const departments = await Department.find({ workspaceId: { $in: workspaceIds }, isActive: true }).lean().exec();
    const activeWorkspaceDepartments = departments.map((d) => ({
      _id: d._id,
      name: d.name,
      description: d.description || "",
      isActive: d.isActive,
    }));
    const hostGroups = buildHostGroups(employeeRoster, activeWorkspaceDepartments);

    const tenantCompanyDocs = await TenantCompany.find({
      workspaceId: { $in: workspaceIds },
      status: { $in: ["Active", "Expiring Soon"] },
    })
      .select("companyName managerEmployeeId")
      .lean()
      .exec();
    const managerEmployeeIds = tenantCompanyDocs.map((t) => t.managerEmployeeId).filter(Boolean);
    const tenantManagers = managerEmployeeIds.length
      ? await TenantEmployee.find({
        tenantCompanyId: { $in: tenantCompanyDocs.map((t) => t._id) },
        id: { $in: managerEmployeeIds },
      })
        .select("id name email userId tenantCompanyId")
        .lean()
        .exec()
      : [];
    const tenantManagerById = new Map(tenantManagers.map((m) => [m.id, m]));
    const tenantCompanies = tenantCompanyDocs.map((company) => {
      const manager = company.managerEmployeeId ? tenantManagerById.get(company.managerEmployeeId) : null;
      return {
        id: toId(company._id),
        companyName: company.companyName || "",
        managerName: manager?.name || "",
        managerUserId: manager?.userId ? toId(manager.userId) : "",
      };
    });

    const workspaceTimeZone = normalizeTimeZone(workspace?.preferences?.timezone);
    const todayKey = getWorkspaceDateKey(new Date(), workspaceTimeZone);
    // "Today" is decided in each visitor's own unit timezone, so a merged list
    // never mixes one unit's date boundary into another's.
    const dailyVisitorIds = new Set(
      visitors
        .filter((visitor) => {
          const unitTimeZone = normalizeTimeZone(unitById.get(toId(visitor?.workspace))?.preferences?.timezone) || workspaceTimeZone;
          const unitTodayKey = getWorkspaceDateKey(new Date(), unitTimeZone);
          const createdKey = getWorkspaceDateKey(visitor.createdAt, unitTimeZone);
          const checkInKey = getWorkspaceDateKey(visitor.checkInAt, unitTimeZone);
          return createdKey === unitTodayKey || checkInKey === unitTodayKey;
        })
        .map((visitor) => toId(visitor._id)),
    );
    const dailyVisitors = formatted.filter((visitor) => dailyVisitorIds.has(toId(visitor.id)));
    const visitorHistory = formatted.filter((visitor) =>
      ["checked_out", "cancelled", "rejected"].includes(String(visitor.status || "").toLowerCase()),
    );

    // Fetch all clients for this workspace (external booking clients + visitor-converted clients)
    const allClients = await Client.find({ workspaceId: { $in: workspaceIds } })
      .sort({ createdAt: -1 })
      .lean()
      .exec();
    const clientsFormatted = allClients.map((c: any) => ({
      id: String(c._id),
      recordId: String(c._id),
      clientCode: c.clientCode || "",
      name: c.name || "",
      email: c.email || "",
      phone: c.phone || "",
      company: c.company || "",
      source: c.source || "external-booking",
      sourceVisitorId: c.sourceVisitorId ? String(c.sourceVisitorId) : null,
      lastBookingId: c.lastBookingId ? String(c.lastBookingId) : null,
      lastBookingAt: c.lastBookingAt || null,
      bookingCount: c.bookingCount || 0,
      totalBookedAmount: c.totalBookedAmount || 0,
      notes: c.notes || "",
      createdAt: c.createdAt,
      updatedAt: c.updatedAt,
      unitId: toId(c.workspaceId),
      unitName: unitById.get(toId(c.workspaceId))?.workspaceName || "",
    }));

    return res.status(200).json({
      message: "Visitor overview loaded successfully.",
      data: {
        modules: {
          standard: { key: "standard", enabled: true, locked: false, message: "" },
          preapproved: { key: "preapproved", enabled: false, locked: true, message: "Locked in basic plan." },
          recurring: { key: "recurring", enabled: false, locked: true, message: "Locked in basic plan." },
          vip: { key: "vip", enabled: false, locked: true, message: "Locked in basic plan." },
          blacklist: { key: "blacklist", enabled: false, locked: true, message: "Locked in basic plan." },
        },
        activeModule: "standard",
        workspace: {
          id: toId(workspace._id),
          workspaceName: workspace.workspaceName || "",
          selectedPlan: workspace.selectedPlan || "basic",
        },
        unitScope: units.length > 1 ? "all" : "current",
        units: units.map((unit) => ({
          id: toId(unit._id),
          workspaceName: unit.workspaceName || "",
          location: [unit.city, unit.state, unit.country].filter(Boolean).join(", "),
          isMain: String(unit._id) === String(workspace._id),
        })),
        employeeRoster,
        hostGroups,
        tenantCompanies,
        visitors: formatted,
        liveVisitors,
        approvedVisitors,
        pendingVisitors,
        dailyVisitors,
        visitorHistory,
        summary: buildSummary(formatted),
        clients: clientsFormatted,
      },
    });
  } catch (error) {
    next(error);
  }
};

// Requests routed to the current workspace member (via VisitorLog.hostUser) —
// e.g. a department manager's "Standard Visitor > Department Visitor"
// approval queue on their own dashboard. Deliberately lighter than
// getVisitorsOverview: only requires workspace membership, not full
// visitor-management access, since approving a request addressed to you
// isn't the same as operating the front desk.
export const getMyVisitorRequests = async (req, res, next) => {
  try {
    const workspace = await getScopedWorkspaceForRequest(req);
    if (!workspace) return res.status(404).json({ message: "Workspace not found for this user." });
    const membership = await getWorkspaceMembership(toId(workspace._id), toId(req.user));
    if (!membership) return res.status(403).json({ message: "You do not have workspace access." });

    const visitors = await VisitorLog.find({
      workspace: workspace._id,
      hostUser: toId(req.user),
    })
      .sort({ createdAt: -1 })
      .limit(20)
      .lean()
      .exec();

    return res.status(200).json({
      message: "Visitor requests loaded successfully.",
      data: { visitors: visitors.map(formatVisitor) },
    });
  } catch (error) {
    next(error);
  }
};

export const listVisitors = async (req, res, next) => {
  try {
    const workspace = await getScopedWorkspaceForRequest(req);
    if (!workspace) return res.status(404).json({ message: "Workspace not found for this user." });
    const membership = await getWorkspaceMembership(toId(workspace._id), toId(req.user));
    if (!membership) return res.status(403).json({ message: "You do not have workspace access." });
    if (
      !hasVisitorAccess({
        workspace,
        membership,
        permissionKey: VISITOR_PERMISSION_KEYS.pages.manageVisitors,
      })
    ) {
      return res.status(403).json({ message: "You do not have permission to access Visitor Management." });
    }

    // Same unit scope as the overview: one unit, or every unit the caller
    // belongs to when `unitScope=all`.
    const scopeIds = await resolveWorkspaceScopeIds(req);
    const scopedUnits = await Workspace.find({ _id: { $in: scopeIds } })
      .select("workspaceName")
      .lean()
      .exec();
    const unitNameById = new Map(scopedUnits.map((unit) => [toId(unit._id), unit.workspaceName || ""]));
    const scopedWorkspaceIds = (scopedUnits.length ? scopedUnits : [workspace]).map((unit) => unit._id);

    const limit = Math.min(Math.max(Number(req.query?.limit || 20), 1), 100);
    const query: any = { workspace: { $in: scopedWorkspaceIds } };
    const search = String(req.query?.search || "").trim().slice(0, 100);
    if (search) {
      const escapedSearch = search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const match = { $regex: escapedSearch, $options: "i" };
      query.$or = [
        { visitorCode: match },
        { fullName: match },
        { firstName: match },
        { lastName: match },
        { phone: match },
        { email: match },
        { company: match },
        { tenantCompanyName: match },
        { purpose: match },
      ];
    }
    if (req.query?.status) query.status = String(req.query.status);
    if (req.query?.approvalStatus) query.approvalStatus = String(req.query.approvalStatus);
    if (req.query?.purpose) {
      const purposeFilter = String(req.query.purpose).trim();
      query.purpose = { $regex: purposeFilter, $options: "i" };
    }

    const visitors = await VisitorLog.find(query).sort({ createdAt: -1 }).limit(limit).lean().exec();
    const formatted = visitors.map((visitor) => ({
      ...formatVisitor(visitor),
      unitId: toId(visitor?.workspace),
      unitName: unitNameById.get(toId(visitor?.workspace)) || "",
    }));

    // Opt-in whole-scope counts (the list above is capped at 100 rows).
    // shortcut: day/month boundaries use the active unit's timezone even for unitScope=all; split per unit if units span timezones.
    let counts = undefined;
    if (String(req.query?.includeCounts || "") === "1") {
      const timeZone = normalizeTimeZone(workspace?.preferences?.timezone);
      const visitDate = { $ifNull: ["$checkInAt", "$createdAt"] };
      const since = new Date();
      since.setMonth(since.getMonth() - 12, 1);
      const [row] = await VisitorLog.aggregate([
        { $match: { workspace: { $in: scopedWorkspaceIds } } },
        {
          $facet: {
            total: [{ $count: "n" }],
            checkedIn: [{ $match: { status: "checked_in" } }, { $count: "n" }],
            today: [
              { $match: { $expr: { $eq: [{ $dateToString: { format: "%Y-%m-%d", date: visitDate, timezone: timeZone } }, getZonedDateKey(new Date(), timeZone)] } } },
              { $count: "n" },
            ],
            byMonth: [
              { $match: { $expr: { $gte: [visitDate, since] } } },
              { $group: { _id: { $dateToString: { format: "%Y-%m", date: visitDate, timezone: timeZone } }, count: { $sum: 1 } } },
            ],
          },
        },
      ]);
      counts = {
        total: row?.total?.[0]?.n || 0,
        checkedIn: row?.checkedIn?.[0]?.n || 0,
        today: row?.today?.[0]?.n || 0,
        byMonth: Object.fromEntries((row?.byMonth || []).map((m) => [m._id, m.count])),
      };
    }

    return res.status(200).json({
      message: "Visitor logs loaded successfully.",
      data: {
        activeModule: "standard",
        visitors: formatted,
        summary: buildSummary(formatted),
        ...(counts ? { counts } : {}),
      },
    });
  } catch (error) {
    next(error);
  }
};

export const createVisitor = async (req, res, next) => {
  try {
    const workspace = await getScopedWorkspaceForRequest(req);
    if (!workspace) return res.status(404).json({ message: "Workspace not found for this user." });
    const membership = await getWorkspaceMembership(toId(workspace._id), toId(req.user));
    if (!membership) return res.status(403).json({ message: "You do not have workspace access." });
    if (
      !hasVisitorAccess({
        workspace,
        membership,
        permissionKey: VISITOR_PERMISSION_KEYS.actions.createVisitor,
      })
    ) {
      return res.status(403).json({ message: "You do not have permission to create visitors." });
    }

    const payload = req.body || {};
    const rawFullName = String(payload.fullName || "").trim();
    const firstName = String(payload.firstName || "").trim() || rawFullName.split(" ")[0] || "";
    const lastName = String(payload.lastName || "").trim() || rawFullName.split(" ").slice(1).join(" ") || "";
    const fullName = rawFullName || `${firstName} ${lastName}`.trim();
    const visitorType = String(payload.visitorType || "standard").trim().toLowerCase();
    const rawPurpose = String(payload.purpose || "").trim();
    const purpose = visitorType !== "department" && rawPurpose === LEGACY_NON_DEPARTMENT_PURPOSE
      ? DEFAULT_STANDARD_PURPOSE
      : rawPurpose;
    const rawReason = String(payload.reason || "").trim();
    const reason = visitorType !== "department" && rawReason === LEGACY_NON_DEPARTMENT_PURPOSE
      ? DEFAULT_STANDARD_PURPOSE
      : rawReason;
    if (!fullName || !purpose) {
      return res.status(400).json({ message: "fullName and purpose are required." });
    }

    const requestedStatus = String(payload.status || "pending").trim().toLowerCase();
    const isDirectCheckIn = requestedStatus === "checked_in";
    if (isDirectCheckIn) {
      const hasFrontdeskPermission = await ensureFrontdeskPermission(toId(workspace._id), toId(req.user));
      if (!hasFrontdeskPermission) {
        return res.status(403).json({ message: "You do not have permission to check in visitors." });
      }
    }
    const now = new Date();
    const actorName = await getActorDisplayName(toId(req.user));
    // Set only when the form was opened from a lead ("Schedule a Visit" on All
    // Leads) — the pass is then stamped back on that lead below.
    const sourceLeadId = String(payload.leadId || "").trim();
    const hasSourceLead = /^[a-f0-9]{24}$/i.test(sourceLeadId);

    const visitor = await VisitorLog.create({
      workspace: workspace._id,
      createdByUser: req.user,
      visitorCode: buildVisitorCode(),
      fullName,
      firstName,
      lastName,
      gender: String(payload.gender || "").trim().toLowerCase(),
      phone: String(payload.phone || "").trim(),
      email: String(payload.email || "").trim(),
      country: String(payload.country || "").trim(),
      state: String(payload.state || "").trim(),
      city: String(payload.city || "").trim(),
      company: String(payload.company || "").trim(),
      visitorCompanyType: String(payload.visitorCompanyType || "individual").trim().toLowerCase(),
      visitorType,
      tenantCompanyName: String(payload.tenantCompanyName || "").trim(),
      purpose,
      reason,
      hostUser: payload.hostUserId || null,
      hostName: String(payload.hostName || "").trim(),
      hostRole: String(payload.hostRole || "").trim(),
      hostDepartments: Array.isArray(payload.hostDepartments)
        ? payload.hostDepartments.map((item: any) => String(item || "").trim()).filter(Boolean)
        : [],
      meetingTargetType: String(payload.meetingTargetType || "").trim().toLowerCase(),
      meetingTargetValue: String(payload.meetingTargetValue || "").trim(),
      approvalStatus: isDirectCheckIn ? "approved" : "pending",
      status: isDirectCheckIn ? "checked_in" : "pending",
      checkInAt: isDirectCheckIn ? now : null,
      checkedInByUser: isDirectCheckIn ? req.user : null,
      checkedInByName: isDirectCheckIn ? actorName : "",
      badgeNo: buildBadgeNo(),
      notes: String(payload.notes || "").trim(),
      // Unit Tour / Sales tour fields
      pocName: String(payload.pocName || "").trim(),
      pocDesignation: String(payload.pocDesignation || "").trim(),
      pocPhone: String(payload.pocPhone || "").trim(),
      pocEmail: String(payload.pocEmail || "").trim(),
      preferredContactMethod: String(payload.preferredContactMethod || "").trim(),
      industry: String(payload.industry || "").trim(),
      teamSize: String(payload.teamSize || "").trim(),
      seatCount: String(payload.seatCount || "").trim(),
      preferredSpace: String(payload.preferredSpace || "").trim(),
      budgetRange: String(payload.budgetRange || "").trim(),
      moveInTimeline: String(payload.moveInTimeline || "").trim(),
      followUpDate: String(payload.followUpDate || "").trim(),
      tourNotes: String(payload.tourNotes || "").trim(),
      leadId: hasSourceLead ? sourceLeadId : null,
      source: "frontdesk",
    });

    // Stamp the issued pass on the originating lead (workspace-scoped, so a
    // foreign leadId can never be written). Without this the lead popup keeps
    // offering "Schedule a Visit" for a guest who already has a pass.
    if (hasSourceLead) {
      try {
        await WebsiteLead.updateOne(
          {
            _id: sourceLeadId,
            $or: [
              { workspaceId: String(workspace._id) },
              { escalatedWorkspaceId: String(workspace._id) },
            ],
          },
          { $set: { visitorId: visitor._id, bookingCode: visitor.visitorCode } },
        ).exec();
      } catch (leadLinkError) {
        console.warn(
          "Visitor created, but the lead could not be linked:",
          leadLinkError?.message || leadLinkError,
        );
      }
    }

    if (!isDirectCheckIn && visitor.hostUser) {
      createNotification({
        workspaceId: String(workspace._id),
        recipientUserId: String(visitor.hostUser),
        actorUserId: String(req.user),
        type: "visitor_request",
        category: "system",
        title: "New Visitor Approval Request",
        description: visitor.visitorType === "tenant"
          ? `${fullName} is requesting to visit ${visitor.tenantCompanyName || "your company"}. Approve or reject from your dashboard.`
          : `${fullName} is requesting to visit. Approve or reject from your dashboard.`,
        entityType: "visitor",
        entityId: String(visitor._id),
        entityCode: visitor.visitorCode,
        data: { visitorType: visitor.visitorType, purpose: visitor.purpose },
        priority: "high",
        isActionRequired: true,
        dedupeKey: `visitor-request:${visitor._id}`,
      });
    }

    return res.status(201).json({
      message: "Visitor logged successfully.",
      data: { visitor: formatVisitor(visitor) },
    });
  } catch (error) {
    next(error);
  }
};

export const reviewVisitorDecision = async (req, res, next) => {
  try {
    const workspace = await getScopedWorkspaceForRequest(req);
    if (!workspace) return res.status(404).json({ message: "Workspace not found for this user." });
    const membership = await getWorkspaceMembership(toId(workspace._id), toId(req.user));
    if (!membership) return res.status(403).json({ message: "You do not have workspace access." });

    const decision = String(req.body?.decision || "").trim().toLowerCase();
    if (!["approved", "rejected"].includes(decision)) {
      return res.status(400).json({ message: "Decision must be approved or rejected." });
    }

    const visitor = await VisitorLog.findOne({ _id: req.params.visitorId, workspace: workspace._id });
    if (!visitor) return res.status(404).json({ message: "Visitor record not found." });

    // The employee this visitor was routed to may review their own pending
    // request without holding broader frontdesk/visitor-management access —
    // approving a request addressed to you is not the same as operating the
    // front desk. Anyone else still needs full visitor-review permission.
    const isAssignedHost = visitor.hostUser && String(visitor.hostUser) === String(toId(req.user));
    if (!isAssignedHost) {
      if (
        !hasVisitorAccess({
          workspace,
          membership,
          permissionKey: VISITOR_PERMISSION_KEYS.actions.reviewVisitor,
        })
      ) {
        return res.status(403).json({ message: "You do not have permission to review visitors." });
      }
      const hasFrontdeskPermission = await ensureFrontdeskPermission(toId(workspace._id), toId(req.user));
      if (!hasFrontdeskPermission) {
        return res.status(403).json({ message: "You do not have permission to review visitors." });
      }
    }

    if (visitor.status !== "pending") {
      return res.status(200).json({ message: "Visitor already reviewed.", data: { visitor: formatVisitor(visitor) } });
    }

    visitor.approvalStatus = decision;
    visitor.status = decision === "approved" ? "approved" : "rejected";
    visitor.rejectionReason = decision === "rejected" ? String(req.body?.reason || "").trim() : "";
    await visitor.save();

    if (visitor.createdByUser) {
      createNotification({
        workspaceId: String(workspace._id),
        recipientUserId: String(visitor.createdByUser),
        actorUserId: String(req.user),
        type: "visitor_request_decided",
        category: "system",
        title: decision === "approved" ? "Visitor Request Approved" : "Visitor Request Rejected",
        description: decision === "approved"
          ? `${visitor.fullName}'s visit request was approved. They can now be checked in.`
          : `${visitor.fullName}'s visit request was rejected.${visitor.rejectionReason ? ` Reason: ${visitor.rejectionReason}` : ""}`,
        entityType: "visitor",
        entityId: String(visitor._id),
        entityCode: visitor.visitorCode,
        data: { visitorType: visitor.visitorType, decision },
        priority: "normal",
        dedupeKey: `visitor-decision:${visitor._id}`,
        allowSelf: true,
      });
    }

    return res.status(200).json({
      message: "Visitor decision saved successfully.",
      data: { visitor: formatVisitor(visitor) },
    });
  } catch (error) {
    next(error);
  }
};

export const checkInVisitor = async (req, res, next) => {
  try {
    const workspace = await getScopedWorkspaceForRequest(req);
    if (!workspace) return res.status(404).json({ message: "Workspace not found for this user." });
    const membership = await getWorkspaceMembership(toId(workspace._id), toId(req.user));
    if (!membership) return res.status(403).json({ message: "You do not have workspace access." });
    if (
      !hasVisitorAccess({
        workspace,
        membership,
        permissionKey: VISITOR_PERMISSION_KEYS.actions.checkInVisitor,
      })
    ) {
      return res.status(403).json({ message: "You do not have permission to check in visitors." });
    }

    const hasFrontdeskPermission = await ensureFrontdeskPermission(toId(workspace._id), toId(req.user));
    if (!hasFrontdeskPermission) {
      return res.status(403).json({ message: "You do not have permission to check in visitors." });
    }

    const visitor = await VisitorLog.findOne({ _id: req.params.visitorId, workspace: workspace._id });
    if (!visitor) return res.status(404).json({ message: "Visitor record not found." });
    if (visitor.status === "checked_in") {
      return res.status(200).json({ message: "Visitor already checked in.", data: { visitor: formatVisitor(visitor) } });
    }
    if (visitor.approvalStatus !== "approved" || !["pending", "approved"].includes(visitor.status)) {
      return res.status(400).json({ message: "Only approved visitor requests can be checked in." });
    }

    visitor.status = "checked_in";
    visitor.checkInAt = new Date();
    visitor.checkedInByUser = req.user;
    visitor.checkedInByName = await getActorDisplayName(toId(req.user));
    if (req.body?.notes) {
      visitor.notes = [visitor.notes, String(req.body.notes).trim()].filter(Boolean).join("\n");
    }
    await visitor.save();

    return res.status(200).json({
      message: "Visitor checked in successfully.",
      data: { visitor: formatVisitor(visitor) },
    });
  } catch (error) {
    next(error);
  }
};

export const checkOutVisitor = async (req, res, next) => {
  try {
    const workspace = await getScopedWorkspaceForRequest(req);
    if (!workspace) return res.status(404).json({ message: "Workspace not found for this user." });
    const membership = await getWorkspaceMembership(toId(workspace._id), toId(req.user));
    if (!membership) return res.status(403).json({ message: "You do not have workspace access." });
    if (
      !hasVisitorAccess({
        workspace,
        membership,
        permissionKey: VISITOR_PERMISSION_KEYS.actions.checkOutVisitor,
      })
    ) {
      return res.status(403).json({ message: "You do not have permission to check out visitors." });
    }
    const hasFrontdeskPermission = await ensureFrontdeskPermission(toId(workspace._id), toId(req.user));
    if (!hasFrontdeskPermission) {
      return res.status(403).json({ message: "You do not have permission to check out visitors." });
    }

    const visitor = await VisitorLog.findOne({ _id: req.params.visitorId, workspace: workspace._id });
    if (!visitor) return res.status(404).json({ message: "Visitor record not found." });

    // Auto-create/upsert a Client record when a visitor is being converted to a client.
    // This runs before the status checks so an already checked-out visitor can still be converted.
    let createdClient = null;
    if (req.body?.convertedToClient) {
      const visitorEmail = (visitor.email || "").toLowerCase().trim();
      const visitorName = (visitor.fullName || visitor.firstName || "").trim();
      const clientCode = `EC-${Date.now()}`;
      try {
        // Upsert: if a client with same email already exists in this workspace, update it
        const upsertFilter = visitorEmail
          ? { workspaceId: workspace._id, email: visitorEmail }
          : { workspaceId: workspace._id, phone: visitor.phone?.trim() };
        createdClient = await Client.findOneAndUpdate(
          upsertFilter,
          {
            $setOnInsert: {
              workspaceId: workspace._id,
              ownerId: req.user,
              clientCode,
              name: visitorName || "Visitor",
              email: visitorEmail,
              phone: visitor.phone?.trim() || "",
              company: visitor.company?.trim() || "",
              source: "visitor-conversion",
              sourceVisitorId: visitor._id,
              bookingCount: 0,
              totalBookedAmount: 0,
            },
          },
          { upsert: true, new: true, setDefaultsOnInsert: true }
        );
        // Mark the visitor as converted
        (visitor as any).convertedToClient = true;
        (visitor as any).convertedClientId = String(createdClient._id);
      } catch (clientErr) {
        console.warn("Failed to create/upsert client on visitor checkout:", clientErr.message);
      }
    }

    if (visitor.status === "checked_out") {
      if (visitor.isModified("convertedToClient") || visitor.isModified("convertedClientId")) {
        await visitor.save();
      }
      return res.status(200).json({
        message: "Visitor already checked out.",
        data: {
          visitor: formatVisitor(visitor),
          client: createdClient ? { id: String(createdClient._id), name: createdClient.name } : null,
        },
      });
    }
    if (visitor.status !== "checked_in") {
      return res.status(400).json({ message: "Only checked-in visitors can be checked out." });
    }

    visitor.status = "checked_out";
    visitor.checkOutAt = new Date();
    visitor.checkedOutByUser = req.user;
    visitor.checkedOutByName = await getActorDisplayName(toId(req.user));
    if (req.body?.notes) {
      visitor.notes = [visitor.notes, String(req.body.notes).trim()].filter(Boolean).join("\n");
    }

    await visitor.save();

    return res.status(200).json({
      message: "Visitor checked out successfully.",
      data: { visitor: formatVisitor(visitor), client: createdClient ? { id: String(createdClient._id), name: createdClient.name } : null },
    });
  } catch (error) {
    next(error);
  }
};

export const updateVisitorLeadStatus = async (req, res, next) => {
  try {
    const workspace = await getScopedWorkspaceForRequest(req);
    if (!workspace) return res.status(404).json({ message: "Workspace not found for this user." });
    const membership = await getWorkspaceMembership(toId(workspace._id), toId(req.user));
    if (!membership) return res.status(403).json({ message: "You do not have workspace access." });
    if (!hasVisitorAccess({ workspace, membership, permissionKey: VISITOR_PERMISSION_KEYS.pages.manageVisitors })) {
      return res.status(403).json({ message: "You do not have permission to update visitor leads." });
    }
    const leadStatus = req.body?.leadStatus;
    if (!["New", "Contacted", "Qualified", "Converted", "Lost"].includes(leadStatus)) {
      return res.status(400).json({ message: "Invalid lead status." });
    }
    if (!/^[a-f0-9]{24}$/i.test(String(req.params.visitorId || ""))) {
      return res.status(400).json({ message: "Invalid visitor ID." });
    }
    // followUpDate/convertedAt record when Sales actually contacted or
    // converted the lead — stamped automatically on the matching status
    // change instead of being collected at frontdesk check-in.
    const update: Record<string, any> = { leadStatus };
    if (leadStatus === "Contacted") {
      update.followUpDate = new Date().toISOString().slice(0, 10);
    } else if (leadStatus === "Converted") {
      update.convertedAt = new Date().toISOString().slice(0, 10);
    }
    const visitor = await VisitorLog.findOneAndUpdate(
      { _id: req.params.visitorId, workspace: workspace._id, purpose: /tour|workspace|enquiry/i },
      { $set: update },
      { new: true, runValidators: true },
    );
    if (!visitor) return res.status(404).json({ message: "Unit tour lead not found." });
    return res.status(200).json({ message: "Lead status updated.", data: { visitor: formatVisitor(visitor) } });
  } catch (error) { next(error); }
};
