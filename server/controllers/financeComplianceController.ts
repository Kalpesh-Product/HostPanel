// @ts-nocheck
import { Request, Response, NextFunction } from "express";
import { resolveFinanceWorkspaceId } from "../utils/workspaceScope.js";
import {
  listStatutoryObligations,
  createStatutoryObligation,
  updateStatutoryObligation,
  markStatutoryPaid,
  cancelStatutoryObligation,
  listFinanceSops,
  createFinanceSop,
  updateFinanceSop,
  archiveFinanceSop,
  listComplianceDocuments,
  createComplianceDocument,
  updateComplianceDocument,
  archiveComplianceDocument,
  attachComplianceDocumentFile,
  readComplianceDocumentFile,
} from "../services/financeComplianceService.js";
import { listFinanceAgreementVault } from "../services/financePortfolioService.js";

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

// ── Agreement vault (tenant leases + landlord leases) ───

export async function getAgreementVault(req: Request, res: Response, next: NextFunction) {
  try {
    const scope = await requireScope(req, res);
    if (!scope) return;

    const data = await listFinanceAgreementVault(scope.workspaceId, scope.userId);
    return res.status(200).json({ success: true, message: "Agreement vault loaded.", data });
  } catch (error) {
    next(error);
  }
}

// ── Statutory obligations ───────────────────────────────────────────────────

export async function getStatutoryObligations(req: Request, res: Response, next: NextFunction) {
  try {
    const scope = await requireScope(req, res);
    if (!scope) return;

    const result = await listStatutoryObligations(scope.workspaceId, scope.userId, req.query || {});

    return res.status(200).json({
      success: true,
      message: "Statutory obligations loaded successfully.",
      data: result,
    });
  } catch (error) {
    next(error);
  }
}

export async function createStatutory(req: Request, res: Response, next: NextFunction) {
  try {
    const scope = await requireScope(req, res);
    if (!scope) return;

    const result = await createStatutoryObligation({
      workspaceId: scope.workspaceId,
      userId: scope.userId,
      body: req.body || {},
    });

    return res.status(201).json({
      success: true,
      message: "Statutory obligation recorded.",
      data: result,
    });
  } catch (error) {
    next(error);
  }
}

export async function updateStatutory(req: Request, res: Response, next: NextFunction) {
  try {
    const scope = await requireScope(req, res);
    if (!scope) return;

    const obligationId = String(req.params.obligationId || "").trim();
    if (!obligationId) return res.status(400).json({ message: "obligationId is required" });

    const result = await updateStatutoryObligation({
      workspaceId: scope.workspaceId,
      userId: scope.userId,
      obligationId,
      body: req.body || {},
    });

    return res.status(200).json({
      success: true,
      message: "Statutory obligation updated.",
      data: result,
    });
  } catch (error) {
    next(error);
  }
}

export async function payStatutory(req: Request, res: Response, next: NextFunction) {
  try {
    const scope = await requireScope(req, res);
    if (!scope) return;

    const obligationId = String(req.params.obligationId || "").trim();
    if (!obligationId) return res.status(400).json({ message: "obligationId is required" });

    const result = await markStatutoryPaid({
      workspaceId: scope.workspaceId,
      userId: scope.userId,
      obligationId,
      body: req.body || {},
    });

    return res.status(200).json({
      success: true,
      message: "Statutory payment recorded.",
      data: result,
    });
  } catch (error) {
    next(error);
  }
}

export async function cancelStatutory(req: Request, res: Response, next: NextFunction) {
  try {
    const scope = await requireScope(req, res);
    if (!scope) return;

    const obligationId = String(req.params.obligationId || "").trim();
    if (!obligationId) return res.status(400).json({ message: "obligationId is required" });

    const result = await cancelStatutoryObligation({
      workspaceId: scope.workspaceId,
      userId: scope.userId,
      obligationId,
      body: req.body || {},
    });

    return res.status(200).json({
      success: true,
      message: "Statutory obligation cancelled.",
      data: result,
    });
  } catch (error) {
    next(error);
  }
}

// ── Finance SOP / policy register ───────────────────────────────────────────

export async function getFinanceSops(req: Request, res: Response, next: NextFunction) {
  try {
    const scope = await requireScope(req, res);
    if (!scope) return;

    const result = await listFinanceSops(scope.workspaceId, scope.userId, req.query || {});

    return res.status(200).json({
      success: true,
      message: "Finance documents loaded successfully.",
      data: result,
    });
  } catch (error) {
    next(error);
  }
}

export async function createSop(req: Request, res: Response, next: NextFunction) {
  try {
    const scope = await requireScope(req, res);
    if (!scope) return;

    const result = await createFinanceSop({
      workspaceId: scope.workspaceId,
      userId: scope.userId,
      body: req.body || {},
    });

    return res.status(201).json({
      success: true,
      message: "Finance document added to the register.",
      data: result,
    });
  } catch (error) {
    next(error);
  }
}

export async function updateSop(req: Request, res: Response, next: NextFunction) {
  try {
    const scope = await requireScope(req, res);
    if (!scope) return;

    const sopId = String(req.params.sopId || "").trim();
    if (!sopId) return res.status(400).json({ message: "sopId is required" });

    const result = await updateFinanceSop({
      workspaceId: scope.workspaceId,
      userId: scope.userId,
      sopId,
      body: req.body || {},
    });

    return res.status(200).json({
      success: true,
      message: "Finance document updated.",
      data: result,
    });
  } catch (error) {
    next(error);
  }
}

export async function archiveSop(req: Request, res: Response, next: NextFunction) {
  try {
    const scope = await requireScope(req, res);
    if (!scope) return;

    const sopId = String(req.params.sopId || "").trim();
    if (!sopId) return res.status(400).json({ message: "sopId is required" });

    const result = await archiveFinanceSop({
      workspaceId: scope.workspaceId,
      userId: scope.userId,
      sopId,
      archived: req.body?.archived !== false,
    });

    return res.status(200).json({
      success: true,
      message: result?.sop?.isActive ? "Finance document reactivated." : "Finance document archived.",
      data: result,
    });
  } catch (error) {
    next(error);
  }
}

// ── Company compliance documents (registrations + director KYC) ─────────────

export async function getComplianceDocuments(req: Request, res: Response, next: NextFunction) {
  try {
    const scope = await requireScope(req, res);
    if (!scope) return;

    const result = await listComplianceDocuments(scope.workspaceId, scope.userId, {
      documentType: req.query?.documentType,
      includeArchived: req.query?.includeArchived,
    });

    return res.status(200).json({ success: true, data: result });
  } catch (error) {
    next(error);
  }
}

export async function createComplianceDocumentHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const scope = await requireScope(req, res);
    if (!scope) return;

    const result = await createComplianceDocument({
      workspaceId: scope.workspaceId,
      userId: scope.userId,
      body: req.body || {},
    });

    return res.status(201).json({
      success: true,
      message: "Compliance document registered.",
      data: result,
    });
  } catch (error) {
    next(error);
  }
}

export async function updateComplianceDocumentHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const scope = await requireScope(req, res);
    if (!scope) return;

    const documentId = String(req.params.documentId || "").trim();
    if (!documentId) return res.status(400).json({ message: "documentId is required" });

    const result = await updateComplianceDocument({
      workspaceId: scope.workspaceId,
      userId: scope.userId,
      documentId,
      body: req.body || {},
    });

    return res.status(200).json({
      success: true,
      message: "Compliance document updated.",
      data: result,
    });
  } catch (error) {
    next(error);
  }
}

export async function uploadComplianceDocumentFile(req: Request, res: Response, next: NextFunction) {
  try {
    const scope = await requireScope(req, res);
    if (!scope) return;

    const documentId = String(req.params.documentId || "").trim();
    if (!documentId) return res.status(400).json({ message: "documentId is required" });
    const file = (req as any).file;
    if (!file) return res.status(400).json({ message: "Attach the document file (field name: file)." });

    const result = await attachComplianceDocumentFile({
      workspaceId: scope.workspaceId,
      userId: scope.userId,
      documentId,
      file,
    });

    return res.status(200).json({
      success: true,
      message: "Document copy uploaded.",
      data: result,
    });
  } catch (error) {
    next(error);
  }
}

export async function getComplianceDocumentFile(req: Request, res: Response, next: NextFunction) {
  try {
    const scope = await requireScope(req, res);
    if (!scope) return;

    const documentId = String(req.params.documentId || "").trim();
    if (!documentId) return res.status(400).json({ message: "documentId is required" });

    const file = await readComplianceDocumentFile({
      workspaceId: scope.workspaceId,
      userId: scope.userId,
      documentId,
    });

    res.attachment(file.name);
    if (req.query.download !== "true") {
      res.set("Content-Disposition", res.get("Content-Disposition")!.replace(/^attachment/, "inline"));
    }
    return res
      .set("Content-Type", file.contentType)
      .set("Cache-Control", "private, no-store")
      .set("X-Content-Type-Options", "nosniff")
      .send(file.data);
  } catch (error) {
    next(error);
  }
}

export async function archiveComplianceDocumentHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const scope = await requireScope(req, res);
    if (!scope) return;

    const documentId = String(req.params.documentId || "").trim();
    if (!documentId) return res.status(400).json({ message: "documentId is required" });

    const result = await archiveComplianceDocument({
      workspaceId: scope.workspaceId,
      userId: scope.userId,
      documentId,
      archived: req.body?.archived !== false,
    });

    return res.status(200).json({
      success: true,
      message: result?.document?.isActive ? "Document reactivated." : "Document archived.",
      data: result,
    });
  } catch (error) {
    next(error);
  }
}
