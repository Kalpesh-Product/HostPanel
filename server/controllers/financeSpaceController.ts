// @ts-nocheck
import { Request, Response, NextFunction } from "express";
import {
  getFinanceSqftMetrics,
  listUtilityMeters,
  createUtilityMeter,
  recordUtilityReading,
  archiveUtilityMeter,
} from "../services/financePortfolioService.js";

// Workspace always comes from the verified membership, never from the request.
function getWorkspaceId(req: Request) {
  return (req as any)?.workspaceMembership?.workspace
    ? (req as any).workspaceMembership.workspace
    : null;
}

function getUserId(req: Request) {
  const user = (req as any).user;
  if (!user) return null;
  return user.id || user._id || user;
}

function requireScope(req: Request, res: Response): { workspaceId: any; userId: any } | null {
  const workspaceId = getWorkspaceId(req);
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

export async function getSqftMetrics(req: Request, res: Response, next: NextFunction) {
  try {
    const scope = requireScope(req, res);
    if (!scope) return;

    const data = await getFinanceSqftMetrics(scope);
    return res.status(200).json({ success: true, message: "Space metrics loaded.", data });
  } catch (error) {
    next(error);
  }
}

export async function getUtilityMeters(req: Request, res: Response, next: NextFunction) {
  try {
    const scope = requireScope(req, res);
    if (!scope) return;

    const data = await listUtilityMeters(scope.workspaceId, scope.userId, req.query || {});
    return res.status(200).json({ success: true, message: "Utility meters loaded.", data });
  } catch (error) {
    next(error);
  }
}

export async function createUtilityMeterHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const scope = requireScope(req, res);
    if (!scope) return;

    const data = await createUtilityMeter({
      workspaceId: scope.workspaceId,
      userId: scope.userId,
      body: req.body || {},
    });
    return res.status(201).json({ success: true, message: "Utility meter added.", data });
  } catch (error) {
    next(error);
  }
}

export async function recordUtilityReadingHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const scope = requireScope(req, res);
    if (!scope) return;

    const meterId = String(req.params.meterId || "").trim();
    if (!meterId) return res.status(400).json({ message: "meterId is required" });

    const data = await recordUtilityReading({
      workspaceId: scope.workspaceId,
      userId: scope.userId,
      meterId,
      body: req.body || {},
    });
    return res.status(200).json({ success: true, message: "Reading recorded and bill computed.", data });
  } catch (error) {
    next(error);
  }
}

export async function archiveUtilityMeterHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const scope = requireScope(req, res);
    if (!scope) return;

    const meterId = String(req.params.meterId || "").trim();
    if (!meterId) return res.status(400).json({ message: "meterId is required" });

    const data = await archiveUtilityMeter({
      workspaceId: scope.workspaceId,
      userId: scope.userId,
      meterId,
      archived: req.body?.archived !== false,
    });
    return res.status(200).json({
      success: true,
      message: data?.meter?.isActive ? "Meter reactivated." : "Meter archived.",
      data,
    });
  } catch (error) {
    next(error);
  }
}
