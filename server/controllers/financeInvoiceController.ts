// @ts-nocheck
import { Request, Response, NextFunction } from "express";
import {
  listClientInvoices,
  getClientInvoiceDetail,
  createClientInvoice,
  updateClientInvoice,
  issueClientInvoice,
  recordClientInvoicePayment,
  voidClientInvoicePayment,
  cancelClientInvoice,
  buildClientInvoicePdf,
} from "../services/financeInvoiceService.js";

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

export async function getClientInvoices(req: Request, res: Response, next: NextFunction) {
  try {
    const scope = requireScope(req, res);
    if (!scope) return;

    const result = await listClientInvoices(scope.workspaceId, scope.userId, req.query || {});

    return res.status(200).json({
      success: true,
      message: "Client invoices loaded successfully.",
      data: result,
    });
  } catch (error) {
    next(error);
  }
}

export async function getClientInvoice(req: Request, res: Response, next: NextFunction) {
  try {
    const scope = requireScope(req, res);
    if (!scope) return;

    const invoiceId = String(req.params.invoiceId || "").trim();
    if (!invoiceId) return res.status(400).json({ message: "invoiceId is required" });

    const result = await getClientInvoiceDetail(scope.workspaceId, scope.userId, invoiceId);

    return res.status(200).json({
      success: true,
      message: "Invoice loaded successfully.",
      data: result,
    });
  } catch (error) {
    next(error);
  }
}

export async function createClientInvoiceHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const scope = requireScope(req, res);
    if (!scope) return;

    const result = await createClientInvoice({
      workspaceId: scope.workspaceId,
      userId: scope.userId,
      body: req.body || {},
    });

    return res.status(201).json({
      success: true,
      message: "Invoice created.",
      data: result,
    });
  } catch (error) {
    next(error);
  }
}

export async function updateClientInvoiceHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const scope = requireScope(req, res);
    if (!scope) return;

    const invoiceId = String(req.params.invoiceId || "").trim();
    if (!invoiceId) return res.status(400).json({ message: "invoiceId is required" });

    const result = await updateClientInvoice({
      workspaceId: scope.workspaceId,
      userId: scope.userId,
      invoiceId,
      body: req.body || {},
    });

    return res.status(200).json({
      success: true,
      message: "Invoice updated.",
      data: result,
    });
  } catch (error) {
    next(error);
  }
}

export async function issueClientInvoiceHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const scope = requireScope(req, res);
    if (!scope) return;

    const invoiceId = String(req.params.invoiceId || "").trim();
    if (!invoiceId) return res.status(400).json({ message: "invoiceId is required" });

    const result = await issueClientInvoice({
      workspaceId: scope.workspaceId,
      userId: scope.userId,
      invoiceId,
    });

    return res.status(200).json({
      success: true,
      message: "Invoice issued.",
      data: result,
    });
  } catch (error) {
    next(error);
  }
}

export async function recordClientInvoicePaymentHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const scope = requireScope(req, res);
    if (!scope) return;

    const invoiceId = String(req.params.invoiceId || "").trim();
    if (!invoiceId) return res.status(400).json({ message: "invoiceId is required" });

    const result = await recordClientInvoicePayment({
      workspaceId: scope.workspaceId,
      userId: scope.userId,
      invoiceId,
      body: req.body || {},
    });

    return res.status(200).json({
      success: true,
      message: "Invoice payment recorded.",
      data: result,
    });
  } catch (error) {
    next(error);
  }
}

export async function voidClientInvoicePaymentHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const scope = requireScope(req, res);
    if (!scope) return;

    const invoiceId = String(req.params.invoiceId || "").trim();
    const paymentId = String(req.params.paymentId || "").trim();
    if (!invoiceId) return res.status(400).json({ message: "invoiceId is required" });
    if (!paymentId) return res.status(400).json({ message: "paymentId is required" });

    const result = await voidClientInvoicePayment({
      workspaceId: scope.workspaceId,
      userId: scope.userId,
      invoiceId,
      paymentId,
      body: req.body || {},
    });

    return res.status(200).json({
      success: true,
      message: "Invoice payment voided.",
      data: result,
    });
  } catch (error) {
    next(error);
  }
}

export async function downloadClientInvoicePdf(req: Request, res: Response, next: NextFunction) {
  try {
    const scope = requireScope(req, res);
    if (!scope) return;

    const invoiceId = String(req.params.invoiceId || "").trim();
    if (!invoiceId) return res.status(400).json({ message: "invoiceId is required" });

    const document = await buildClientInvoicePdf({
      workspaceId: scope.workspaceId,
      userId: scope.userId,
      invoiceId,
    });

    res.setHeader("Content-Type", document.mimeType);
    res.setHeader("Content-Disposition", `attachment; filename="${document.fileName}"`);
    res.setHeader("Content-Length", String(document.buffer.length));
    return res.status(200).send(document.buffer);
  } catch (error) {
    next(error);
  }
}

export async function cancelClientInvoiceHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const scope = requireScope(req, res);
    if (!scope) return;

    const invoiceId = String(req.params.invoiceId || "").trim();
    if (!invoiceId) return res.status(400).json({ message: "invoiceId is required" });

    const result = await cancelClientInvoice({
      workspaceId: scope.workspaceId,
      userId: scope.userId,
      invoiceId,
      body: req.body || {},
    });

    return res.status(200).json({
      success: true,
      message: "Invoice cancelled.",
      data: result,
    });
  } catch (error) {
    next(error);
  }
}
