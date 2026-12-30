// @ts-nocheck
import jwt from "jsonwebtoken";
import HostUser from "../models/HostUser.js";
import WorkspaceMember from "../models/WorkspaceMember.js";
import Workspace from "../models/Workspace.js";
import TenantEmployee from "../models/TenantEmployee.js";
import { TenantCompany } from "../models/TenantCompany.js";
import { resolveActiveWorkspaceMembership } from "../utils/resolveMembership.js";
import { findAccessBlock, memberDisabledResponse } from "../utils/companyAccess.js";

const getFounderEmailForWorkspace = async (workspaceId: any) => {
  if (!workspaceId) return "";
  const workspace = await Workspace.findById(workspaceId)
    .populate("owner", "email")
    .lean()
    .exec();
  return workspace?.owner?.email || "";
};

const verifyJwt = (req, res, next) => {
  const { authorization } = req.headers;
  if (!authorization) {
    return res.sendStatus(401);
  }

  const token = authorization.split(" ")[1];
  jwt.verify(token, process.env.ACCESS_TOKEN_SECRET, async (err, decoded) => {
    if (err) {
      return res.status(403).json({
        code: err?.name === "TokenExpiredError" ? "TOKEN_EXPIRED" : "TOKEN_INVALID",
        message: err?.name === "TokenExpiredError" ? "Access token expired." : "Invalid access token.",
      });
    }
    try {
      req.isImpersonated = Boolean(decoded?.impersonation);
      const userId = decoded?.userInfo?._id;

      // Only fetch the fields we need to check — isActive and hasCompletedWorkspaceSetup.
      // Previously this fetched the full user document on every request.
      const user = await HostUser.findById(userId)
        .select("_id email isActive isDeleted hasCompletedWorkspaceSetup primaryWorkspace company companyId")
        .lean()
        .exec();
      if (!user) {
        return res.sendStatus(401);
      }

      if (user.isDeleted) {
        return res.status(403).json({
          code: "ACCOUNT_DELETED",
          message: "This account has been deleted.",
        });
      }

      if (user.isActive === false) {
        return res.status(403).json({
          code: "ACCOUNT_DISABLED",
          message: "Account access disabled by founder.",
        });
      }

      // Staff "View As" sessions stay open so support can still look into a
      // disabled company.
      const continueIfCompanyEnabled = async (workspaceId = null, isTenant = false) => {
        const block = req.isImpersonated ? null : await findAccessBlock(user, workspaceId, isTenant);
        if (block) return res.status(403).json(block);
        return next();
      };

      // For tenant users, resolve workspace from TenantEmployee → TenantCompany regardless of hasCompletedWorkspaceSetup
      if (user?.email) {
        const tenantEmp = await TenantEmployee.findOne({ email: user.email, status: "Active" })
          .select("tenantCompanyId")
          .lean()
          .exec();
        if (tenantEmp) {
          const company = await TenantCompany.findById(tenantEmp.tenantCompanyId)
            .select("workspaceId")
            .lean()
            .exec();
          if (company?.workspaceId) {
            req.tenantEmployeeId = tenantEmp._id;
            req.workspaceMembership = {
              workspace: String(company.workspaceId),
              role: "member",
              isPrimary: false,
            };
            req.user = userId;
            return await continueIfCompanyEnabled(company.workspaceId, true);
          }
        }
      }

      if (!user.hasCompletedWorkspaceSetup) {
        req.user = userId;
        return await continueIfCompanyEnabled();
      }

      const activeMembership = await resolveActiveWorkspaceMembership(user);

      if (!activeMembership) {
        const lastMembership = await WorkspaceMember.findOne({ user: user._id })
          .sort({ updatedAt: -1, createdAt: -1 })
          .lean()
          .exec();
        const founderEmail = await getFounderEmailForWorkspace(lastMembership?.workspace);
        const disabledByFounder =
          lastMembership &&
          (lastMembership.isActive === false ||
            String(lastMembership.status || "").toLowerCase() === "disabled");

        if (disabledByFounder) {
          return res.status(403).json(memberDisabledResponse(lastMembership, founderEmail));
        }

        req.user = userId;
        req.userNeedsWorkspaceSetup = true;
        return await continueIfCompanyEnabled();
      }

      req.workspaceMembership = {
        workspace: String(activeMembership.workspace || ""),
        role:
          activeMembership.role?.name ||
          (typeof activeMembership.role === "string" ? activeMembership.role : "member"),
        isPrimary: Boolean(activeMembership.isPrimary),
        departments: Array.isArray(activeMembership.departments)
          ? activeMembership.departments.map((department: any) => ({
              _id: department?._id || department,
              name: department?.name || department?.label || "",
              label: department?.label || department?.name || "",
            }))
          : [],
      };
      req.user = userId;
      return await continueIfCompanyEnabled(activeMembership.workspace);
    } catch (error) {
      return next(error);
    }
  });
};

export default verifyJwt;
