// @ts-nocheck
import { ownsAllIds } from "../utils/ownCompany.js";

/**
 * Refuses a company or unit id in the request that isn't the caller's own.
 * On upload routes mount it again after multer, or the form fields are not readable yet.
 */
const ownCompanyOnly = async (req, res, next) => {
  try {
    // Tenant staff sign in under the operator's workspace; its records aren't theirs.
    if (req.tenantEmployeeId) return res.status(403).json({ message: "Workspace access denied" });

    const sent = [req.body, req.query].flatMap((from) => [from?.companyId, from?.workspaceId]).filter(Boolean);
    if (sent.length && !(await ownsAllIds(req.user, sent))) {
      return res.status(403).json({ message: "You do not have access to this company." });
    }
    next();
  } catch (error) {
    next(error);
  }
};

export default ownCompanyOnly;
