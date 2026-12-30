// @ts-nocheck
import Company from "../models/Company.js";
import Workspace from "../models/Workspace.js";

// Every response here reuses the code the client already signs users out on.
const COMPANY_ACCESS_DISABLED = {
  code: "ACCOUNT_DISABLED",
  message: "Your company's access is disabled. Please contact WoNo support.",
};
const TENANT_HOST_PLAN_EXPIRED = {
  code: "ACCOUNT_DISABLED",
  message: "Your host's WoNo plan has expired. Please contact them to restore access.",
};

/**
 * The 403 body when this session must be blocked, or null. Blocked when master
 * panel staff disabled the company, or for a tenant employee, when the host's
 * plan lapsed (that lifts itself on renewal). Tenant employees pass their
 * host's workspace; users with no workspace yet fall back to the company on
 * their own account.
 */
export const findAccessBlock = async (user: any, workspaceId: any, isTenant = false) => {
  const workspace = workspaceId
    ? await Workspace.findById(workspaceId).select("company companyId planStatus").lean().exec()
    : null;
  const { company, companyId } = workspace || user || {};
  const links = [company && { _id: company }, companyId && { companyId }].filter(Boolean);
  if (links.length && (await Company.exists({ isAccessDisabled: true, $or: links }))) {
    return COMPANY_ACCESS_DISABLED;
  }
  if (isTenant && workspace?.planStatus === "expired_downgraded") return TENANT_HOST_PLAN_EXPIRED;
  return null;
};

/** The 403 body for a team member whose membership is turned off. */
export const memberDisabledResponse = (membership: any, founderEmail = "") => ({
  code: "ACCOUNT_DISABLED",
  founderEmail,
  message:
    membership?.disabledByPlanExpiry && membership?.status !== "disabled"
      ? "Your company's plan has expired. Ask the founder to renew it to restore your access."
      : "Account access disabled by founder.",
});
