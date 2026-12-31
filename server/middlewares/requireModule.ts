// @ts-nocheck
import Workspace from "../models/Workspace.js";
import { effectiveWorkspaceEnabledModuleIds } from "../config/workspaceModuleCatalog.js";
import { resolveRequestedWorkspaceId } from "../utils/workspaceScope.js";

/**
 * Server twin of the page lock: the unit being used must have at least one of
 * these modules switched on. Mount it after multer, or the unit sent in the
 * form is not readable yet.
 */
const requireModule = (...moduleIds) => async (req, res, next) => {
  try {
    const bodyUnit = req.body?.workspaceId;
    const queryUnit = req.query?.workspaceId;
    // Handlers disagree on which one wins, so two different units could pass
    // the check with one and act on the other.
    const isAmbiguous = bodyUnit && queryUnit && String(bodyUnit) !== String(queryUnit);

    const workspaceId = isAmbiguous ? null : await resolveRequestedWorkspaceId(req);
    const workspace = workspaceId
      ? await Workspace.findById(workspaceId).select("selectedPlan enabledModuleIds businessTypes").lean().exec()
      : null;
    const enabledIds = workspace ? effectiveWorkspaceEnabledModuleIds(workspace) : [];

    if (!moduleIds.some((id) => enabledIds.includes(id))) {
      // Dashboards read the code to tell "not on this plan" from a failed load.
      return res.status(403).json({ code: "MODULE_OFF", message: "This module is not available for your company." });
    }
    next();
  } catch (error) {
    next(error);
  }
};

/** For handlers that always act on the session's unit, whatever unit is sent. */
export const requireModuleInSessionUnit = (...moduleIds) => {
  const check = requireModule(...moduleIds);
  return (req, res, next) => check({ user: req.user, workspaceMembership: req.workspaceMembership }, res, next);
};

/** Tenant staff use their own portal, whatever their landlord has switched on. */
export const unlessTenant = (lock) => (req, res, next) => (req.tenantEmployeeId ? next() : lock(req, res, next));

export default requireModule;
