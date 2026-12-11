import { Request, Response, NextFunction } from "express";
import {
  createHolidayForWorkspace,
  createLeaveRequestForUser,
  createLeaveRequestForEmployeeProfile,
  listLeaveRequestsForEmployeeProfile,
  getLeaveBalancesForEmployeeProfile,
  createLeaveTypeForWorkspace,
  deleteHolidayForWorkspace,
  listHolidaysForWorkspace,
  listLeaveQuotasForWorkspace,
  listLeaveRequestsForUser,
  listLeaveTypesForWorkspace,
  updateHolidayForWorkspace,
  updateLeaveQuotaForUser,
  updateLeaveRequestForUser,
  updateLeaveTypeForWorkspace,
  uploadLeaveCertificateForUser,
  attachLeaveCertificateForUser,
} from "../services/core/leave.service.js";
import { resolveWorkspaceScopeIds } from "../utils/workspaceScope.js";

interface AuthenticatedRequest extends Request {
  user?: string;
  workspaceMembership?: { workspace?: string };
}

const getWorkspaceId = (req: AuthenticatedRequest): string | undefined =>
  typeof req.workspaceMembership?.workspace === "string" && req.workspaceMembership.workspace
    ? req.workspaceMembership.workspace
    : undefined;

export async function createLeaveRequestProxy(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const workspaceId = getWorkspaceId(req) || String((req.body as any)?.workspaceId || "");
    const result = await createLeaveRequestForEmployeeProfile(
      String(req.params.employeeProfileId),
      req.body || {},
      workspaceId,
      req.user as string,
    );
    res.status(201).json({ success: true, message: "Leave request created successfully.", data: result });
  } catch (error) {
    next(error);
  }
}

export async function listLeaveRequestsProxy(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const workspaceId = getWorkspaceId(req) || String((req.query as any)?.workspaceId || "");
    const result = await listLeaveRequestsForEmployeeProfile(String(req.params.employeeProfileId), workspaceId);
    res.status(200).json({ success: true, message: "Leave requests loaded successfully.", data: result });
  } catch (error) {
    next(error);
  }
}

export async function getLeaveBalanceProxy(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const workspaceId = getWorkspaceId(req) || String((req.query as any)?.workspaceId || "");
    const year = req.query?.year ? Number(req.query.year) : undefined;
    const result = await getLeaveBalancesForEmployeeProfile(String(req.params.employeeProfileId), workspaceId, year);
    res.status(200).json({ success: true, message: "Leave balance loaded successfully.", data: result });
  } catch (error) {
    next(error);
  }
}

export async function createLeaveRequest(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const result = await createLeaveRequestForUser(req.user as string, req.body || {}, getWorkspaceId(req));
    res.status(201).json({ success: true, message: "Leave request created successfully.", data: result });
  } catch (error) {
    next(error);
  }
}

export async function listLeaveRequests(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const workspaceIds = await resolveWorkspaceScopeIds(req);
    const results = await Promise.all(workspaceIds.map((workspaceId) =>
      listLeaveRequestsForUser(req.user as string, req.query as Record<string, any>, String(workspaceId))
    ));
    const result = results.length === 1 ? results[0] : {
      leaveRequests: results.flatMap((entry) => entry.leaveRequests || []),
      leaveBalances: {
        ...(results[0]?.leaveBalances || {}),
        balances: results.reduce((combined, entry) => {
          Object.entries(entry.leaveBalances?.balances || {}).forEach(([key, value]: [string, any]) => {
            const current = combined[key] || { total: 0, used: 0, remaining: 0 };
            combined[key] = {
              total: Number(current.total || 0) + Number(value?.total || 0),
              used: Number(current.used || 0) + Number(value?.used || 0),
              remaining: Number(current.remaining || 0) + Number(value?.remaining || 0),
            };
          });
          return combined;
        }, {} as Record<string, { total: number; used: number; remaining: number }>),
      },
      accessLevel: "all",
    };
    res.status(200).json({ success: true, message: "Leave requests loaded successfully.", data: result });
  } catch (error) {
    next(error);
  }
}

export async function updateLeaveRequest(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const result = await updateLeaveRequestForUser(
      req.user as string,
      String(req.params.leaveRequestId),
      req.body || {},
      getWorkspaceId(req),
    );
    res.status(200).json({ success: true, message: "Leave request updated successfully.", data: result });
  } catch (error) {
    next(error);
  }
}

export async function uploadLeaveCertificate(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const result = await uploadLeaveCertificateForUser(req.user as string, (req as any).file);
    res.status(201).json({ success: true, message: "Certificate uploaded successfully.", data: result });
  } catch (error) {
    next(error);
  }
}

export async function attachLeaveCertificate(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const result = await attachLeaveCertificateForUser(
      req.user as string,
      String(req.params.leaveRequestId),
      (req as any).file,
      getWorkspaceId(req),
    );
    res.status(200).json({ success: true, message: "Medical certificate attached to leave request.", data: result });
  } catch (error) {
    next(error);
  }
}

export async function listLeaveTypes(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const result = await listLeaveTypesForWorkspace(req.user as string, req.query as Record<string, any>, getWorkspaceId(req));
    res.status(200).json({ success: true, message: "Leave types loaded successfully.", data: result });
  } catch (error) { next(error); }
}

export async function createLeaveType(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const result = await createLeaveTypeForWorkspace(req.user as string, req.body || {}, getWorkspaceId(req));
    res.status(201).json({ success: true, message: "Leave type added successfully.", data: result });
  } catch (error) { next(error); }
}

export async function updateLeaveType(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const result = await updateLeaveTypeForWorkspace(req.user as string, String(req.params.leaveTypeId), req.body || {}, getWorkspaceId(req));
    res.status(200).json({ success: true, message: "Leave type updated successfully.", data: result });
  } catch (error) { next(error); }
}
export async function listLeaveQuotas(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const result = await listLeaveQuotasForWorkspace(req.user as string, req.query as Record<string, any>, getWorkspaceId(req));
    res.status(200).json({ success: true, message: "Leave quotas loaded successfully.", data: result });
  } catch (error) {
    next(error);
  }
}

export async function updateLeaveQuota(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const result = await updateLeaveQuotaForUser(
      req.user as string,
      String(req.params.userId),
      req.body || {},
      getWorkspaceId(req),
    );
    res.status(200).json({ success: true, message: "Leave quota updated successfully.", data: result });
  } catch (error) {
    next(error);
  }
}

export async function listHolidays(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const result = await listHolidaysForWorkspace(req.user as string, req.query as Record<string, any>, getWorkspaceId(req));
    res.status(200).json({ success: true, message: "Holidays loaded successfully.", data: result });
  } catch (error) {
    next(error);
  }
}

export async function createHoliday(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const result = await createHolidayForWorkspace(req.user as string, req.body || {}, getWorkspaceId(req));
    res.status(201).json({ success: true, message: "Holiday added successfully.", data: result });
  } catch (error) {
    next(error);
  }
}

export async function updateHoliday(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const result = await updateHolidayForWorkspace(
      req.user as string,
      String(req.params.holidayId),
      req.body || {},
      getWorkspaceId(req),
    );
    res.status(200).json({ success: true, message: "Holiday updated successfully.", data: result });
  } catch (error) {
    next(error);
  }
}

export async function deleteHoliday(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const result = await deleteHolidayForWorkspace(req.user as string, String(req.params.holidayId), getWorkspaceId(req));
    res.status(200).json({ success: true, message: "Holiday deleted successfully.", data: result });
  } catch (error) {
    next(error);
  }
}
