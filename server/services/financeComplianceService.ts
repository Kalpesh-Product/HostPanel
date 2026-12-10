import mongoose from "mongoose";
import FinanceStatutoryObligation from "../models/FinanceStatutoryObligation.js";
import FinanceSop from "../models/FinanceSop.js";
import FinanceComplianceDocument from "../models/FinanceComplianceDocument.js";
import { assertFinancePaymentActor, getActorName } from "./incomeLedgerService.js";
import { recordFinanceAudit } from "./financeAuditService.js";
import {
  getFileFromS3ByKey,
  toSafeS3FileName,
  uploadPrivateFileToS3,
} from "../config/s3config.js";
import {
  formatDateLabel,
  httpError,
  isPeriodKey,
  parseDate,
  periodLabelFromKey,
  round2,
  safeNumber,
  safeString,
  startOfTodayUtc,
} from "./financePeriodUtils.js";

/**
 * Statutory compliance register + finance SOP register.
 *
 * Compliance is the one finance surface where "we forgot" costs real money:
 * TDS deposited late accrues 1.5% interest per month and GST attracts a late
 * fee per day. So this module is deliberately opinionated:
 *
 *  - Every obligation is pinned to a filing period. Two GST lines for the same
 *    month are blocked by a unique index, not by a UI check.
 *  - "Overdue" is derived from the due date, never stored.
 *  - Paying requires a challan/CIN reference in practice; the field is optional
 *    so a payment can be recorded the moment it leaves the bank, and the UI
 *    flags a paid line that still lacks a reference.
 *  - Cancelling keeps the row (audit), it never deletes compliance history.
 */

const OBLIGATION_TYPES = ["GST", "TDS", "PF", "ESI", "PT", "Advance Tax", "Other"];
const SOP_CATEGORIES = ["SOP", "Policy", "Checklist", "Template"];
const COMPLIANCE_DOCUMENT_TYPES = [
  "GST Registration",
  "PAN",
  "TAN",
  "Incorporation",
  "Trade Licence",
  "Fire NOC",
  "Lease Deed",
  "Insurance",
  "Director KYC",
  "Other",
];
const EXPIRING_SOON_DAYS = 60;

function assertType(value: any, allowed: string[], label: string) {
  const raw = safeString(value);
  const match = allowed.find((option) => option.toLowerCase() === raw.toLowerCase());
  if (!match) throw httpError(`${label} must be one of: ${allowed.join(", ")}.`, 400);
  return match;
}

function formatObligation(entry: any, now: Date) {
  const due = parseDate(entry?.dueDate);
  const status = safeString(entry?.status, "Pending");
  const overdue = status === "Pending" && !!due && due.getTime() < startOfTodayUtc(now);
  const total = round2(safeNumber(entry?.amount) + safeNumber(entry?.penaltyAmount));
  return {
    id: String(entry?._id || ""),
    obligationType: safeString(entry?.obligationType),
    label: safeString(entry?.label),
    periodKey: safeString(entry?.periodKey),
    periodLabel: safeString(entry?.periodLabel) || periodLabelFromKey(safeString(entry?.periodKey)),
    dueDate: due ? due.toISOString() : "",
    dueDateLabel: formatDateLabel(due),
    amount: round2(safeNumber(entry?.amount)),
    penaltyAmount: round2(safeNumber(entry?.penaltyAmount)),
    totalAmount: total,
    status,
    displayStatus: status === "Paid" ? "Paid" : status === "Cancelled" ? "Cancelled" : overdue ? "Overdue" : "Pending",
    isOverdue: overdue,
    paidOn: parseDate(entry?.paidOn)?.toISOString() || "",
    paidOnLabel: formatDateLabel(entry?.paidOn),
    paidAmount: round2(safeNumber(entry?.paidAmount)),
    referenceNumber: safeString(entry?.referenceNumber),
    missingReference: status === "Paid" && !safeString(entry?.referenceNumber),
    paidByName: safeString(entry?.paidByName),
    cancelReason: safeString(entry?.cancelReason),
    notes: safeString(entry?.notes),
    createdByName: safeString(entry?.createdByName),
    createdAt: entry?.createdAt || null,
  };
}

function formatSop(entry: any, now: Date) {
  const review = parseDate(entry?.reviewDate);
  const reviewOverdue = !!review && review.getTime() < startOfTodayUtc(now);
  return {
    id: String(entry?._id || ""),
    title: safeString(entry?.title, "Untitled"),
    category: safeString(entry?.category, "SOP"),
    version: safeString(entry?.version, "1.0"),
    ownerName: safeString(entry?.ownerName),
    documentUrl: safeString(entry?.documentUrl),
    reviewDate: review ? review.toISOString() : "",
    reviewDateLabel: formatDateLabel(review),
    reviewOverdue,
    isActive: entry?.isActive !== false,
    notes: safeString(entry?.notes),
    updatedByName: safeString(entry?.updatedByName),
    updatedAt: entry?.updatedAt || null,
  };
}

// ── Statutory register ──────────────────────────────────────────────────────

export async function listStatutoryObligations(workspaceId: any, userId: any, query: any = {}) {
  await assertFinancePaymentActor(workspaceId, userId);

  const filter: any = { workspaceId };
  const status = safeString(query.status);
  if (status && status !== "All") {
    if (status === "Overdue") {
      filter.status = "Pending";
      filter.dueDate = { $lt: new Date() };
    } else if (["Pending", "Paid", "Cancelled"].includes(status)) {
      filter.status = status;
    } else {
      throw httpError("Status filter must be All, Pending, Paid, Overdue or Cancelled.", 400);
    }
  }
  const type = safeString(query.obligationType);
  if (type && type !== "All") filter.obligationType = type;
  const periodKey = safeString(query.periodKey);
  if (periodKey && periodKey !== "All") {
    if (!isPeriodKey(periodKey)) throw httpError("Period must be in YYYY-MM format.", 400);
    filter.periodKey = periodKey;
  }

  const rows: any[] = await FinanceStatutoryObligation.find(filter).sort({ dueDate: -1 }).limit(600).lean();
  const now = new Date();
  const formatted = rows.map((row) => formatObligation(row, now));

  const all: any[] = await FinanceStatutoryObligation.find({ workspaceId }).lean();
  const pending = all.filter((row: any) => safeString(row?.status) === "Pending");
  const today = new Date();
  const yearStart = new Date(Date.UTC(today.getUTCFullYear(), 0, 1, 0, 0, 0, 0));

  const sum = (list: any[], key = "amount") =>
    round2(list.reduce((total: number, row: any) => total + safeNumber(row?.[key]), 0));

  return {
    obligations: formatted,
    summary: {
      total: all.length,
      pendingCount: pending.length,
      pendingAmount: round2(
        pending.reduce((total: number, row: any) => total + safeNumber(row?.amount) + safeNumber(row?.penaltyAmount), 0),
      ),
      overdueCount: pending.filter((row: any) => {
        const due = parseDate(row?.dueDate);
        return !!due && due.getTime() < today.getTime();
      }).length,
      overdueAmount: round2(
        pending
          .filter((row: any) => {
            const due = parseDate(row?.dueDate);
            return !!due && due.getTime() < today.getTime();
          })
          .reduce((total: number, row: any) => total + safeNumber(row?.amount) + safeNumber(row?.penaltyAmount), 0),
      ),
      paidThisYear: round2(
        all
          .filter((row: any) => {
            if (safeString(row?.status) !== "Paid") return false;
            const paidOn = parseDate(row?.paidOn);
            return !!paidOn && paidOn.getTime() >= yearStart.getTime();
          })
          .reduce((total: number, row: any) => total + (safeNumber(row?.paidAmount) || safeNumber(row?.amount)), 0),
      ),
      missingReferenceCount: all.filter(
        (row: any) => safeString(row?.status) === "Paid" && !safeString(row?.referenceNumber),
      ).length,
      byType: OBLIGATION_TYPES.map((option) => ({
        type: option,
        pending: sum(
          pending.filter((row: any) => safeString(row?.obligationType) === option),
        ),
      })).filter((entry) => entry.pending > 0),
    },
  };
}

export async function createStatutoryObligation(input: {
  workspaceId: any;
  userId: any;
  body?: any;
}) {
  const { workspaceId, userId, body = {} } = input;
  await assertFinancePaymentActor(workspaceId, userId);

  const obligationType = assertType(body.obligationType, OBLIGATION_TYPES, "Obligation type");
  const periodKey = safeString(body.periodKey);
  if (!isPeriodKey(periodKey)) throw httpError("Filing period must be in YYYY-MM format.", 400);
  const dueDate = parseDate(body.dueDate);
  if (!dueDate) throw httpError("A valid due date is required.", 400);
  const amount = safeNumber(body.amount, -1);
  if (amount <= 0) throw httpError("Amount must be greater than zero.", 400);
  const penaltyAmount = safeNumber(body.penaltyAmount, 0);
  if (penaltyAmount < 0) throw httpError("Penalty/interest cannot be negative.", 400);
  const label = safeString(body.label).slice(0, 120);

  const existing = await FinanceStatutoryObligation.findOne({
    workspaceId,
    obligationType,
    label,
    periodKey,
  }).lean();
  if (existing) {
    throw httpError(
      `${obligationType}${label ? ` (${label})` : ""} is already recorded for ${periodLabelFromKey(periodKey)}. Open that line instead of adding a second one.`,
      409,
    );
  }

  const actorName = await getActorName(userId);
  const created: any = await FinanceStatutoryObligation.create({
    workspaceId,
    obligationType,
    label,
    periodKey,
    periodLabel: periodLabelFromKey(periodKey),
    dueDate,
    amount: round2(amount),
    penaltyAmount: round2(penaltyAmount),
    status: "Pending",
    notes: safeString(body.notes).slice(0, 500),
    createdByUserId: userId,
    createdByName: actorName,
    updatedByUserId: userId,
    updatedByName: actorName,
  });

  await recordFinanceAudit({
    workspaceId,
    userId,
    actorName,
    action: "statutory.created",
    entityType: "statutory",
    entityId: String(created?._id || ""),
    entityLabel: `${obligationType} ${periodLabelFromKey(periodKey)}`,
    amount: round2(amount + penaltyAmount),
    note: `Statutory obligation recorded, due ${formatDateLabel(dueDate)}.`,
  });

  return { obligation: formatObligation(created.toObject(), new Date()) };
}

export async function updateStatutoryObligation(input: {
  workspaceId: any;
  userId: any;
  obligationId: any;
  body?: any;
}) {
  const { workspaceId, userId, obligationId, body = {} } = input;
  await assertFinancePaymentActor(workspaceId, userId);
  if (!mongoose.isValidObjectId(String(obligationId || ""))) {
    throw httpError("Statutory obligation not found in this workspace.", 404);
  }
  const entry: any = await FinanceStatutoryObligation.findOne({ _id: obligationId, workspaceId }).lean();
  if (!entry) throw httpError("Statutory obligation not found in this workspace.", 404);
  if (safeString(entry?.status) === "Paid") {
    throw httpError("This filing is already paid. Cancel it with a reason to correct a wrong entry.", 409);
  }
  if (safeString(entry?.status) === "Cancelled") {
    throw httpError("This filing was cancelled. Create a new line instead of editing it.", 409);
  }

  const updates: any = {};
  if (body?.amount !== undefined) {
    const amount = safeNumber(body.amount, -1);
    if (amount <= 0) throw httpError("Amount must be greater than zero.", 400);
    updates.amount = round2(amount);
  }
  if (body?.penaltyAmount !== undefined) {
    const penalty = safeNumber(body.penaltyAmount, -1);
    if (penalty < 0) throw httpError("Penalty/interest cannot be negative.", 400);
    updates.penaltyAmount = round2(penalty);
  }
  if (body?.dueDate !== undefined) {
    const dueDate = parseDate(body.dueDate);
    if (!dueDate) throw httpError("A valid due date is required.", 400);
    updates.dueDate = dueDate;
  }
  if (body?.label !== undefined) updates.label = safeString(body.label).slice(0, 120);
  if (body?.notes !== undefined) updates.notes = safeString(body.notes).slice(0, 500);

  if (!Object.keys(updates).length) throw httpError("No fields were provided to update.", 400);

  const actorName = await getActorName(userId);
  updates.updatedByUserId = userId;
  updates.updatedByName = actorName;

  const updated: any = await FinanceStatutoryObligation.findOneAndUpdate(
    { _id: obligationId, workspaceId },
    { $set: updates },
    { new: true },
  ).lean();

  await recordFinanceAudit({
    workspaceId,
    userId,
    actorName,
    action: "statutory.updated",
    entityType: "statutory",
    entityId: String(obligationId),
    entityLabel: `${safeString(updated?.obligationType)} ${safeString(updated?.periodLabel)}`,
    previousValue: { amount: safeNumber(entry?.amount), dueDate: entry?.dueDate || null },
    nextValue: { amount: safeNumber(updated?.amount), dueDate: updated?.dueDate || null },
    note: "Statutory obligation edited before payment.",
  });

  return { obligation: formatObligation(updated, new Date()) };
}

export async function markStatutoryPaid(input: {
  workspaceId: any;
  userId: any;
  obligationId: any;
  body?: any;
}) {
  const { workspaceId, userId, obligationId, body = {} } = input;
  await assertFinancePaymentActor(workspaceId, userId);
  if (!mongoose.isValidObjectId(String(obligationId || ""))) {
    throw httpError("Statutory obligation not found in this workspace.", 404);
  }
  const entry: any = await FinanceStatutoryObligation.findOne({ _id: obligationId, workspaceId }).lean();
  if (!entry) throw httpError("Statutory obligation not found in this workspace.", 404);
  if (safeString(entry?.status) === "Paid") throw httpError("This filing is already marked paid.", 409);
  if (safeString(entry?.status) === "Cancelled") {
    throw httpError("This filing was cancelled and cannot be paid.", 409);
  }

  const expectedTotal = round2(safeNumber(entry?.amount) + safeNumber(entry?.penaltyAmount));
  const paidAmount = body?.paidAmount !== undefined ? safeNumber(body.paidAmount, -1) : expectedTotal;
  if (paidAmount <= 0) throw httpError("Paid amount must be greater than zero.", 400);

  const paidOn = parseDate(body?.paidOn) || new Date();
  if (paidOn.getTime() > Date.now() + 86_400_000) {
    throw httpError("Paid date cannot be in the future.", 400);
  }

  const referenceNumber = safeString(body?.referenceNumber).slice(0, 120);
  const actorName = await getActorName(userId);

  const updated: any = await FinanceStatutoryObligation.findOneAndUpdate(
    { _id: obligationId, workspaceId, status: "Pending" },
    {
      $set: {
        status: "Paid",
        paidOn,
        paidAmount: round2(paidAmount),
        referenceNumber,
        paidByUserId: userId,
        paidByName: actorName,
        updatedByUserId: userId,
        updatedByName: actorName,
      },
    },
    { new: true },
  ).lean();
  if (!updated) throw httpError("This filing changed while you were paying it. Reload and try again.", 409);

  await recordFinanceAudit({
    workspaceId,
    userId,
    actorName,
    action: "statutory.paid",
    entityType: "statutory",
    entityId: String(obligationId),
    entityLabel: `${safeString(updated?.obligationType)} ${safeString(updated?.periodLabel)}`,
    amount: round2(paidAmount),
    note: referenceNumber
      ? `Deposited with reference ${referenceNumber}.`
      : "Deposited without a challan/CIN reference — add it before filing closes.",
  });

  return { obligation: formatObligation(updated, new Date()) };
}

export async function cancelStatutoryObligation(input: {
  workspaceId: any;
  userId: any;
  obligationId: any;
  body?: any;
}) {
  const { workspaceId, userId, obligationId, body = {} } = input;
  await assertFinancePaymentActor(workspaceId, userId);
  if (!mongoose.isValidObjectId(String(obligationId || ""))) {
    throw httpError("Statutory obligation not found in this workspace.", 404);
  }
  const reason = safeString(body?.reason);
  if (reason.length < 3) {
    throw httpError("A reason is required to cancel a filing (minimum 3 characters).", 400);
  }
  const actorName = await getActorName(userId);

  const updated: any = await FinanceStatutoryObligation.findOneAndUpdate(
    { _id: obligationId, workspaceId, status: { $ne: "Paid" } },
    {
      $set: {
        status: "Cancelled",
        cancelledAt: new Date(),
        cancelledByName: actorName,
        cancelReason: reason.slice(0, 300),
        updatedByUserId: userId,
        updatedByName: actorName,
      },
    },
    { new: true },
  ).lean();
  if (!updated) {
    throw httpError("Only an unpaid filing can be cancelled. A paid one stays as compliance history.", 409);
  }

  await recordFinanceAudit({
    workspaceId,
    userId,
    actorName,
    action: "statutory.cancelled",
    entityType: "statutory",
    entityId: String(obligationId),
    entityLabel: `${safeString(updated?.obligationType)} ${safeString(updated?.periodLabel)}`,
    note: reason,
  });

  return { obligation: formatObligation(updated, new Date()) };
}

// ── Company compliance documents (statutory papers + director KYC) ──────────

function formatComplianceDocument(doc: any, now: Date) {
  const expiry = parseDate(doc?.expiryDate);
  const daysToExpiry = expiry ? Math.ceil((expiry.getTime() - startOfTodayUtc(now)) / 86_400_000) : null;
  const status = !expiry
    ? "Perpetual"
    : daysToExpiry !== null && daysToExpiry < 0
      ? "Expired"
      : daysToExpiry !== null && daysToExpiry <= EXPIRING_SOON_DAYS
        ? "Expiring soon"
        : "Valid";
  return {
    id: String(doc?._id || ""),
    documentType: safeString(doc?.documentType, "Other"),
    name: safeString(doc?.name, "Document"),
    number: safeString(doc?.number),
    issuer: safeString(doc?.issuer),
    issueDate: parseDate(doc?.issueDate)?.toISOString() || "",
    issueDateLabel: formatDateLabel(doc?.issueDate),
    expiryDate: expiry ? expiry.toISOString() : "",
    expiryDateLabel: formatDateLabel(expiry),
    daysToExpiry,
    status,
    isActive: doc?.isActive !== false,
    documentUrl: safeString(doc?.documentUrl),
    attachment: doc?.attachment?.key
      ? {
          name: safeString(doc.attachment.name, "Document"),
          mimeType: safeString(doc.attachment.mimeType, "application/octet-stream"),
          size: safeNumber(doc.attachment.size),
          uploadedAt: doc.attachment.uploadedAt || null,
          uploadedByName: safeString(doc.attachment.uploadedByName),
        }
      : null,
    hasAttachment: Boolean(doc?.attachment?.key),
    responsiblePerson: safeString(doc?.responsiblePerson),
    notes: safeString(doc?.notes),
    updatedByName: safeString(doc?.updatedByName),
    updatedAt: doc?.updatedAt || null,
  };
}

export async function listComplianceDocuments(workspaceId: any, userId: any, query: any = {}) {
  await assertFinancePaymentActor(workspaceId, userId);

  const filter: any = { workspaceId };
  if (String(query.includeArchived || "") !== "true") filter.isActive = { $ne: false };
  const type = safeString(query.documentType);
  if (type && type !== "All") filter.documentType = type;

  const docs: any[] = await FinanceComplianceDocument.find(filter)
    .sort({ documentType: 1, expiryDate: 1, name: 1 })
    .limit(500)
    .lean();
  const now = new Date();
  const formatted = docs.map((doc) => formatComplianceDocument(doc, now));

  return {
    documents: formatted,
    summary: {
      total: formatted.length,
      active: formatted.filter((doc) => doc.isActive).length,
      expired: formatted.filter((doc) => doc.status === "Expired").length,
      expiringSoon: formatted.filter((doc) => doc.status === "Expiring soon").length,
      missingDocumentLink: formatted.filter((doc) => !doc.documentUrl && !doc.hasAttachment).length,
      byType: COMPLIANCE_DOCUMENT_TYPES.map((option) => ({
        type: option,
        count: formatted.filter((doc) => doc.documentType === option).length,
      })).filter((entry) => entry.count > 0),
    },
  };
}

export async function createComplianceDocument(input: { workspaceId: any; userId: any; body?: any }) {
  const { workspaceId, userId, body = {} } = input;
  await assertFinancePaymentActor(workspaceId, userId);

  const documentType = assertType(body.documentType, COMPLIANCE_DOCUMENT_TYPES, "Document type");
  const name = safeString(body.name);
  if (!name) throw httpError("Document name is required.", 400);

  const issueDate = parseDate(body.issueDate);
  const expiryDate = parseDate(body.expiryDate);
  if (issueDate && expiryDate && expiryDate.getTime() < issueDate.getTime()) {
    throw httpError("Expiry date cannot be before the issue date.", 400);
  }

  const actorName = await getActorName(userId);
  const created: any = await FinanceComplianceDocument.create({
    workspaceId,
    documentType,
    name: name.slice(0, 200),
    number: safeString(body.number).slice(0, 120),
    issuer: safeString(body.issuer).slice(0, 200),
    issueDate,
    expiryDate,
    documentUrl: safeString(body.documentUrl).slice(0, 2048),
    responsiblePerson: safeString(body.responsiblePerson).slice(0, 160),
    notes: safeString(body.notes).slice(0, 600),
    isActive: true,
    createdByUserId: userId,
    createdByName: actorName,
    updatedByUserId: userId,
    updatedByName: actorName,
  });

  await recordFinanceAudit({
    workspaceId,
    userId,
    actorName,
    action: "compliance-document.created",
    entityType: "compliance-document",
    entityId: String(created?._id || ""),
    entityLabel: `${documentType} — ${name}`,
    note: expiryDate ? `Registered, expires ${formatDateLabel(expiryDate)}.` : "Registered with no expiry.",
  });

  return { document: formatComplianceDocument(created.toObject(), new Date()) };
}

export async function updateComplianceDocument(input: {
  workspaceId: any;
  userId: any;
  documentId: any;
  body?: any;
}) {
  const { workspaceId, userId, documentId, body = {} } = input;
  await assertFinancePaymentActor(workspaceId, userId);
  if (!mongoose.isValidObjectId(String(documentId || ""))) {
    throw httpError("Document not found in this workspace.", 404);
  }
  const existing: any = await FinanceComplianceDocument.findOne({ _id: documentId, workspaceId }).lean();
  if (!existing) throw httpError("Document not found in this workspace.", 404);

  const updates: any = {};
  if (body?.documentType !== undefined) {
    updates.documentType = assertType(body.documentType, COMPLIANCE_DOCUMENT_TYPES, "Document type");
  }
  if (body?.name !== undefined) {
    const name = safeString(body.name);
    if (!name) throw httpError("Document name cannot be empty.", 400);
    updates.name = name.slice(0, 200);
  }
  if (body?.number !== undefined) updates.number = safeString(body.number).slice(0, 120);
  if (body?.issuer !== undefined) updates.issuer = safeString(body.issuer).slice(0, 200);
  if (body?.documentUrl !== undefined) updates.documentUrl = safeString(body.documentUrl).slice(0, 2048);
  if (body?.responsiblePerson !== undefined) {
    updates.responsiblePerson = safeString(body.responsiblePerson).slice(0, 160);
  }
  if (body?.notes !== undefined) updates.notes = safeString(body.notes).slice(0, 600);
  if (body?.issueDate !== undefined) updates.issueDate = parseDate(body.issueDate);
  if (body?.expiryDate !== undefined) updates.expiryDate = parseDate(body.expiryDate);
  if (body?.isActive !== undefined) updates.isActive = body.isActive !== false;

  if (!Object.keys(updates).length) throw httpError("No fields were provided to update.", 400);

  const nextIssue = updates.issueDate !== undefined ? updates.issueDate : parseDate(existing.issueDate);
  const nextExpiry = updates.expiryDate !== undefined ? updates.expiryDate : parseDate(existing.expiryDate);
  if (nextIssue && nextExpiry && nextExpiry.getTime() < nextIssue.getTime()) {
    throw httpError("Expiry date cannot be before the issue date.", 400);
  }

  const actorName = await getActorName(userId);
  updates.updatedByUserId = userId;
  updates.updatedByName = actorName;

  const updated: any = await FinanceComplianceDocument.findOneAndUpdate(
    { _id: documentId, workspaceId },
    { $set: updates },
    { new: true },
  ).lean();

  await recordFinanceAudit({
    workspaceId,
    userId,
    actorName,
    action: "compliance-document.updated",
    entityType: "compliance-document",
    entityId: String(documentId),
    entityLabel: `${safeString(updated?.documentType)} — ${safeString(updated?.name)}`,
    previousValue: { expiryDate: existing?.expiryDate || null },
    nextValue: { expiryDate: updated?.expiryDate || null },
    note: "Compliance document details updated.",
  });

  return { document: formatComplianceDocument(updated, new Date()) };
}

/** Soft archive: a superseded licence keeps its history for inspections. */
export async function archiveComplianceDocument(input: {
  workspaceId: any;
  userId: any;
  documentId: any;
  archived?: boolean;
}) {
  const { workspaceId, userId, documentId } = input;
  await assertFinancePaymentActor(workspaceId, userId);
  if (!mongoose.isValidObjectId(String(documentId || ""))) {
    throw httpError("Document not found in this workspace.", 404);
  }
  const archived = input.archived !== false;
  const actorName = await getActorName(userId);
  const updated: any = await FinanceComplianceDocument.findOneAndUpdate(
    { _id: documentId, workspaceId },
    { $set: { isActive: !archived, updatedByUserId: userId, updatedByName: actorName } },
    { new: true },
  ).lean();
  if (!updated) throw httpError("Document not found in this workspace.", 404);

  await recordFinanceAudit({
    workspaceId,
    userId,
    actorName,
    action: archived ? "compliance-document.archived" : "compliance-document.reactivated",
    entityType: "compliance-document",
    entityId: String(documentId),
    entityLabel: `${safeString(updated?.documentType)} — ${safeString(updated?.name)}`,
    note: archived ? "Document archived (kept for inspections)." : "Document reactivated.",
  });

  return { document: formatComplianceDocument(updated, new Date()) };
}

// ── Uploaded copy of a compliance document ─────────────────────────────────

/**
 * Stores the scanned licence/certificate as a private S3 object and keeps only
 * the key plus file metadata on the row. A failed upload leaves the register
 * record (and any existing link) untouched.
 */
export async function attachComplianceDocumentFile(input: {
  workspaceId: any;
  userId: any;
  documentId: any;
  file: any;
}) {
  const { workspaceId, userId, documentId, file } = input;
  await assertFinancePaymentActor(workspaceId, userId);
  if (!mongoose.isValidObjectId(String(documentId || ""))) {
    throw httpError("Document not found in this workspace.", 404);
  }
  if (!file?.buffer) throw httpError("Attach a file to upload.", 400);
  const existing: any = await FinanceComplianceDocument.findOne({ _id: documentId, workspaceId }).lean();
  if (!existing) throw httpError("Document not found in this workspace.", 404);

  const actorName = await getActorName(userId);
  const safeName = toSafeS3FileName(file.originalname);
  const key = `finance/compliance-documents/${String(workspaceId)}/${String(documentId)}/${Date.now()}-${safeName}`;
  const uploaded = await uploadPrivateFileToS3(key, file);

  // The superseded scan is left in the bucket: an inspection may ask for it.

  const updated: any = await FinanceComplianceDocument.findOneAndUpdate(
    { _id: documentId, workspaceId },
    {
      $set: {
        attachment: {
          key: uploaded.key,
          name: uploaded.name || safeName,
          mimeType: uploaded.mimeType,
          size: uploaded.size,
          uploadedAt: new Date(),
          uploadedByUserId: userId,
          uploadedByName: actorName,
        },
        updatedByUserId: userId,
        updatedByName: actorName,
      },
    },
    { new: true },
  ).lean();
  if (!updated) throw httpError("Document not found in this workspace.", 404);

  await recordFinanceAudit({
    workspaceId,
    userId,
    actorName,
    action: "compliance-document.file-uploaded",
    entityType: "compliance-document",
    entityId: String(documentId),
    entityLabel: `${safeString(updated?.documentType)} — ${safeString(updated?.name)}`,
    note: `Uploaded ${uploaded.name || safeName} (${uploaded.size} bytes).`,
  });

  return { document: formatComplianceDocument(updated, new Date()) };
}

/** Read the attachment after checking the finance actor and workspace. */
export async function readComplianceDocumentFile(input: {
  workspaceId: any;
  userId: any;
  documentId: any;
}) {
  const { workspaceId, userId, documentId } = input;
  await assertFinancePaymentActor(workspaceId, userId);
  if (!mongoose.isValidObjectId(String(documentId || ""))) {
    throw httpError("Document not found in this workspace.", 404);
  }
  const doc: any = await FinanceComplianceDocument.findOne({ _id: documentId, workspaceId }).lean();
  if (!doc) throw httpError("Document not found in this workspace.", 404);
  if (!doc?.attachment?.key) throw httpError("No copy has been uploaded for this document yet.", 404);

  return {
    ...await getFileFromS3ByKey(doc.attachment.key),
    name: safeString(doc.attachment.name, "Document"),
  };
}

// ── SOP / policy register ───────────────────────────────────────────────────

export async function listFinanceSops(workspaceId: any, userId: any, query: any = {}) {
  await assertFinancePaymentActor(workspaceId, userId);

  const filter: any = { workspaceId };
  if (String(query.includeArchived || "") !== "true") filter.isActive = { $ne: false };
  const category = safeString(query.category);
  if (category && category !== "All") filter.category = category;

  const rows: any[] = await FinanceSop.find(filter).sort({ category: 1, title: 1 }).limit(400).lean();
  const now = new Date();
  const formatted = rows.map((row) => formatSop(row, now));

  return {
    sops: formatted,
    summary: {
      total: formatted.length,
      active: formatted.filter((row) => row.isActive).length,
      reviewOverdue: formatted.filter((row) => row.reviewOverdue).length,
      byCategory: SOP_CATEGORIES.map((option) => ({
        category: option,
        count: formatted.filter((row) => row.category === option).length,
      })),
    },
  };
}

export async function createFinanceSop(input: { workspaceId: any; userId: any; body?: any }) {
  const { workspaceId, userId, body = {} } = input;
  await assertFinancePaymentActor(workspaceId, userId);

  const title = safeString(body.title);
  if (!title) throw httpError("Document title is required.", 400);
  const category = assertType(body.category || "SOP", SOP_CATEGORIES, "Category");
  const actorName = await getActorName(userId);

  const created: any = await FinanceSop.create({
    workspaceId,
    title: title.slice(0, 160),
    category,
    version: safeString(body.version, "1.0").slice(0, 20),
    ownerName: safeString(body.ownerName).slice(0, 160),
    documentUrl: safeString(body.documentUrl).slice(0, 2048),
    reviewDate: parseDate(body.reviewDate),
    isActive: true,
    notes: safeString(body.notes).slice(0, 600),
    createdByUserId: userId,
    createdByName: actorName,
    updatedByUserId: userId,
    updatedByName: actorName,
  });

  await recordFinanceAudit({
    workspaceId,
    userId,
    actorName,
    action: "sop.created",
    entityType: "sop",
    entityId: String(created?._id || ""),
    entityLabel: title,
    note: `${category} added to the finance document register.`,
  });

  return { sop: formatSop(created.toObject(), new Date()) };
}

export async function updateFinanceSop(input: {
  workspaceId: any;
  userId: any;
  sopId: any;
  body?: any;
}) {
  const { workspaceId, userId, sopId, body = {} } = input;
  await assertFinancePaymentActor(workspaceId, userId);
  if (!mongoose.isValidObjectId(String(sopId || ""))) {
    throw httpError("Document not found in this workspace.", 404);
  }
  const existing: any = await FinanceSop.findOne({ _id: sopId, workspaceId }).lean();
  if (!existing) throw httpError("Document not found in this workspace.", 404);

  const updates: any = {};
  if (body?.title !== undefined) {
    const title = safeString(body.title);
    if (!title) throw httpError("Document title cannot be empty.", 400);
    updates.title = title.slice(0, 160);
  }
  if (body?.category !== undefined) updates.category = assertType(body.category, SOP_CATEGORIES, "Category");
  if (body?.version !== undefined) updates.version = safeString(body.version, "1.0").slice(0, 20);
  if (body?.ownerName !== undefined) updates.ownerName = safeString(body.ownerName).slice(0, 160);
  if (body?.documentUrl !== undefined) updates.documentUrl = safeString(body.documentUrl).slice(0, 2048);
  if (body?.reviewDate !== undefined) updates.reviewDate = parseDate(body.reviewDate);
  if (body?.notes !== undefined) updates.notes = safeString(body.notes).slice(0, 600);
  if (body?.isActive !== undefined) updates.isActive = body.isActive !== false;

  if (!Object.keys(updates).length) throw httpError("No fields were provided to update.", 400);

  const actorName = await getActorName(userId);
  updates.updatedByUserId = userId;
  updates.updatedByName = actorName;

  const updated: any = await FinanceSop.findOneAndUpdate(
    { _id: sopId, workspaceId },
    { $set: updates },
    { new: true },
  ).lean();

  await recordFinanceAudit({
    workspaceId,
    userId,
    actorName,
    action: "sop.updated",
    entityType: "sop",
    entityId: String(sopId),
    entityLabel: safeString(updated?.title),
    note: "Finance document register entry updated.",
  });

  return { sop: formatSop(updated, new Date()) };
}

/** Soft archive keeps the version history intact for audits. */
export async function archiveFinanceSop(input: { workspaceId: any; userId: any; sopId: any; archived?: boolean }) {
  const { workspaceId, userId, sopId } = input;
  await assertFinancePaymentActor(workspaceId, userId);
  if (!mongoose.isValidObjectId(String(sopId || ""))) {
    throw httpError("Document not found in this workspace.", 404);
  }
  const archived = input.archived !== false;
  const actorName = await getActorName(userId);
  const updated: any = await FinanceSop.findOneAndUpdate(
    { _id: sopId, workspaceId },
    { $set: { isActive: !archived, updatedByUserId: userId, updatedByName: actorName } },
    { new: true },
  ).lean();
  if (!updated) throw httpError("Document not found in this workspace.", 404);

  await recordFinanceAudit({
    workspaceId,
    userId,
    actorName,
    action: archived ? "sop.archived" : "sop.reactivated",
    entityType: "sop",
    entityId: String(sopId),
    entityLabel: safeString(updated?.title),
    note: archived ? "Document archived (kept for audit history)." : "Document reactivated.",
  });

  return { sop: formatSop(updated, new Date()) };
}
