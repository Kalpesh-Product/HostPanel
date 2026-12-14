// @ts-nocheck
import { getAccessibleWorkspaceIds } from "./resolveMembership.js";

const isFounderRole = (role) => {
    const r = String(role || "").trim().toLowerCase().replace(/[\s-]+/g, "_");
    return r === "founder" || r === "owner" || r === "super_admin" || r === "superadmin";
};

const getCurrentUserId = (req) => req.user?._id || req.user?.id || req.user || null;

export const getActiveWorkspaceId = (req) => {
    return (
        req.workspaceMembership?.workspace ||
        req.user?.activeWorkspaceId ||
        req.user?.activeWorkspace ||
        req.user?.primaryWorkspace ||
        req.user?.workspaceId
    );
};

/**
 * A founder/super-admin who manages more than one workspace ("unit") can act
 * on a unit other than their currently active one by passing its id in the
 * request (body or query, as `workspaceId`) — but only if it's a unit they
 * actually belong to, never an arbitrary id, and never for a role below
 * owner/super_admin. Everyone else always gets their own active workspace.
 */
export const resolveRequestedWorkspaceId = async (req) => {
    const activeWorkspaceId = getActiveWorkspaceId(req);
    const requestedWorkspaceId = req.body?.workspaceId || req.query?.workspaceId;

    if (!requestedWorkspaceId || String(requestedWorkspaceId) === String(activeWorkspaceId)) {
        return activeWorkspaceId;
    }

    if (!isFounderRole(req.workspaceMembership?.role)) {
        return activeWorkspaceId;
    }

    const accessibleWorkspaceIds = await getAccessibleWorkspaceIds(getCurrentUserId(req));
    return accessibleWorkspaceIds.includes(String(requestedWorkspaceId))
        ? requestedWorkspaceId
        : activeWorkspaceId;
};

/** Finance records and exports must stay in the explicitly requested unit. */
export const resolveFinanceWorkspaceId = async (req) => {
    const activeWorkspaceId = req.workspaceMembership?.workspace;
    const requestedWorkspaceId = req.query?.workspaceId ?? req.body?.workspaceId;

    if (!activeWorkspaceId || requestedWorkspaceId == null || String(requestedWorkspaceId) === String(activeWorkspaceId)) {
        return activeWorkspaceId;
    }

    if (
        typeof requestedWorkspaceId === "string" &&
        isFounderRole(req.workspaceMembership?.role) &&
        (await getAccessibleWorkspaceIds(getCurrentUserId(req))).includes(requestedWorkspaceId)
    ) {
        return requestedWorkspaceId;
    }

    throw Object.assign(new Error("You do not have access to the requested finance unit."), { statusCode: 403 });
};

/**
 * Every workspace this caller is allowed to act within right now: just their
 * own active unit for everyone, or every unit they belong to for a
 * founder/super-admin. Use this to re-check an existing document's
 * workspaceId after loading it by id, so a lookup that only filters by _id
 * can't be used to reach another tenant's data.
 */
export const resolveAllowedWorkspaceIds = async (req) => {
    const activeWorkspaceId = getActiveWorkspaceId(req);
    if (!isFounderRole(req.workspaceMembership?.role)) {
        return [activeWorkspaceId].filter(Boolean);
    }
    const accessibleWorkspaceIds = await getAccessibleWorkspaceIds(getCurrentUserId(req));
    return accessibleWorkspaceIds.length ? accessibleWorkspaceIds : [activeWorkspaceId].filter(Boolean);
};

/**
 * Resolves which workspace(s) a read (list/summary) request should run
 * against: the caller's own active unit (default), one specific other unit
 * they belong to, or every unit they belong to (`unitScope=all`) — the last
 * two only for owner/super_admin, same rule as above.
 */
export const resolveWorkspaceScopeIds = async (req) => {
    const activeWorkspaceId = getActiveWorkspaceId(req);
    const unitScope = req.query?.unitScope;

    if (!unitScope || unitScope === "current") return [activeWorkspaceId];

    if (!isFounderRole(req.workspaceMembership?.role)) return [activeWorkspaceId];

    const accessibleWorkspaceIds = await getAccessibleWorkspaceIds(getCurrentUserId(req));

    if (unitScope === "all") {
        return accessibleWorkspaceIds.length ? accessibleWorkspaceIds : [activeWorkspaceId];
    }
    return accessibleWorkspaceIds.includes(String(unitScope)) ? [unitScope] : [activeWorkspaceId];
};
