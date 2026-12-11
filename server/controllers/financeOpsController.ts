// @ts-nocheck
import { Request, Response, NextFunction } from "express";
import { resolveFinanceWorkspaceId } from "../utils/workspaceScope.js";
import {
  getFinanceCashflow,
  getFinancePnlTrend,
  getFinanceCashflowProjection,
  getFinancePaymentCalendar,
  getFinanceDepartmentPlanOverview,
  getFinanceMultiYearSnapshot,
  listVendorsWithLedger,
  getVendorLedger,
  updateVendor,
  archiveVendor,
} from "../services/financeOpsService.js";
import { listFinanceAuditEvents } from "../services/financeAuditService.js";

// Workspace always comes from the verified membership, never from the request.
function getUserId(req: Request) {
  const user = (req as any).user;
  if (!user) return null;
  return user.id || user._id || user;
}

async function requireScope(req: Request, res: Response): Promise<{ workspaceId: any; userId: any } | null> {
  const workspaceId = await resolveFinanceWorkspaceId(req);
  const userId = getUserId(req);
  if (!workspaceId) {
    res.status(401).json({ message: "Unauthorized: workspace not resolved." });
    return null;
  }
  if (!userId) {
    res.status(401).json({ message: "Unauthorized: user not resolved." });
    return null;
  }
  return { workspaceId, userId };
}

export async function getCashflow(req: Request, res: Response, next: NextFunction) {
  try {
    const scope = await requireScope(req, res);
    if (!scope) return;

    const result = await getFinanceCashflow({
      workspaceId: scope.workspaceId,
      userId: scope.userId,
      months: (req.query as any)?.months,
      unitLabel: (req.query as any)?.unitLabel,
    });

    return res.status(200).json({
      success: true,
      message: "Cashflow loaded successfully.",
      data: result,
    });
  } catch (error) {
    next(error);
  }
}

export async function getPnlTrend(req: Request, res: Response, next: NextFunction) {
  try {
    const scope = await requireScope(req, res);
    if (!scope) return;

    const result = await getFinancePnlTrend({
      workspaceId: scope.workspaceId,
      userId: scope.userId,
      months: (req.query as any)?.months,
    });

    return res.status(200).json({
      success: true,
      message: "P&L trend loaded successfully.",
      data: result,
    });
  } catch (error) {
    next(error);
  }
}

export async function getCashflowProjection(req: Request, res: Response, next: NextFunction) {
  try {
    const scope = await requireScope(req, res);
    if (!scope) return;

    const result = await getFinanceCashflowProjection({
      workspaceId: scope.workspaceId,
      userId: scope.userId,
      months: (req.query as any)?.months,
    });

    return res.status(200).json({
      success: true,
      message: "Cashflow projection loaded successfully.",
      data: result,
    });
  } catch (error) {
    next(error);
  }
}

export async function getPaymentCalendar(req: Request, res: Response, next: NextFunction) {
  try {
    const scope = await requireScope(req, res);
    if (!scope) return;

    const result = await getFinancePaymentCalendar({
      workspaceId: scope.workspaceId,
      userId: scope.userId,
      from: (req.query as any)?.from,
      to: (req.query as any)?.to,
    });

    return res.status(200).json({
      success: true,
      message: "Payment calendar loaded successfully.",
      data: result,
    });
  } catch (error) {
    next(error);
  }
}

export async function getDepartmentProjection(req: Request, res: Response, next: NextFunction) {
  try {
    const scope = await requireScope(req, res);
    if (!scope) return;

    const data = await getFinanceDepartmentPlanOverview({
      workspaceId: scope.workspaceId,
      months: (req.query as any)?.months,
    });

    return res.status(200).json({ success: true, message: "Department plan overview loaded.", data });
  } catch (error) {
    next(error);
  }
}

export async function getMultiYearSnapshot(req: Request, res: Response, next: NextFunction) {
  try {
    const scope = await requireScope(req, res);
    if (!scope) return;

    const data = await getFinanceMultiYearSnapshot({
      workspaceId: scope.workspaceId,
      userId: scope.userId,
      years: (req.query as any)?.years,
    });

    return res.status(200).json({ success: true, message: "Multi-year snapshot loaded.", data });
  } catch (error) {
    next(error);
  }
}

export async function getVendorLedgerList(req: Request, res: Response, next: NextFunction) {
  try {
    const scope = await requireScope(req, res);
    if (!scope) return;

    const result = await listVendorsWithLedger(scope.workspaceId, scope.userId, req.query || {});

    return res.status(200).json({
      success: true,
      message: "Vendor ledger loaded successfully.",
      data: result,
    });
  } catch (error) {
    next(error);
  }
}

export async function getVendorLedgerDetail(req: Request, res: Response, next: NextFunction) {
  try {
    const scope = await requireScope(req, res);
    if (!scope) return;

    const vendorId = String(req.params.vendorId || "").trim();
    if (!vendorId) return res.status(400).json({ message: "vendorId is required" });

    const result = await getVendorLedger(scope.workspaceId, scope.userId, vendorId);

    return res.status(200).json({
      success: true,
      message: "Vendor ledger loaded successfully.",
      data: result,
    });
  } catch (error) {
    next(error);
  }
}

export async function updateVendorHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const scope = await requireScope(req, res);
    if (!scope) return;

    const vendorId = String(req.params.vendorId || "").trim();
    if (!vendorId) return res.status(400).json({ message: "vendorId is required" });

    const result = await updateVendor({
      workspaceId: scope.workspaceId,
      userId: scope.userId,
      vendorId,
      body: req.body || {},
    });

    return res.status(200).json({
      success: true,
      message: "Vendor updated successfully.",
      data: result,
    });
  } catch (error) {
    next(error);
  }
}

export async function archiveVendorHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const scope = await requireScope(req, res);
    if (!scope) return;

    const vendorId = String(req.params.vendorId || "").trim();
    if (!vendorId) return res.status(400).json({ message: "vendorId is required" });

    const result = await archiveVendor({
      workspaceId: scope.workspaceId,
      userId: scope.userId,
      vendorId,
      archived: req.body?.archived !== false,
    });

    return res.status(200).json({
      success: true,
      message: result?.vendor?.isActive ? "Vendor reactivated." : "Vendor archived.",
      data: result,
    });
  } catch (error) {
    next(error);
  }
}

export async function getFinanceAuditTrail(req: Request, res: Response, next: NextFunction) {
  try {
    const scope = await requireScope(req, res);
    if (!scope) return;

    const result = await listFinanceAuditEvents(scope.workspaceId, scope.userId, req.query || {});

    return res.status(200).json({
      success: true,
      message: "Finance audit trail loaded successfully.",
      data: result,
    });
  } catch (error) {
    next(error);
  }
}
