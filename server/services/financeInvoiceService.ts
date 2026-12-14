import mongoose from "mongoose";
import FinanceClientInvoice from "../models/FinanceClientInvoice.js";
import FinanceIncomeEntry from "../models/FinanceIncomeEntry.js";
import Workspace from "../models/Workspace.js";
import { buildInvoicePdfBuffer } from "../utils/invoicePdfGenerator.js";
import { assertFinancePaymentActor, getActorName, postIncomeEntry } from "./incomeLedgerService.js";
import { recordFinanceAudit } from "./financeAuditService.js";
import {
  formatDateLabel,
  httpError,
  parseDate,
  periodKeyFromDate,
  periodLabelFromKey,
  round2,
  safeNumber,
  safeString,
  startOfTodayUtc,
} from "./financePeriodUtils.js";

/**
 * Client invoices (accounts receivable).
 *
 * The number one rule: an invoice is a legal document, not a form. So
 *  - numbering is per workspace per year, unique, and never reused;
 *  - totals are recomputed from line items server-side;
 *  - an invoice with money against it can never be edited or cancelled — only a
 *    voided payment moves it backwards, and the void keeps its actor + reason;
 *  - collecting an invoice posts NET revenue to the append-only income ledger
 *    (tax is stored separately, exactly like rent collection), so invoice
 *    collections reach the P&L and the cashflow instead of living in a silo.
 */

const MAX_LINE_ITEMS = 50;
const INVOICE_STATUSES = ["Draft", "Issued", "Partially Paid", "Paid", "Cancelled"];

function activePayments(invoice: any): any[] {
  return (Array.isArray(invoice?.payments) ? invoice.payments : []).filter((payment: any) => !payment?.voided);
}

function paidTotal(invoice: any): number {
  return round2(activePayments(invoice).reduce((sum: number, payment: any) => sum + safeNumber(payment?.amount), 0));
}

function computeTotals(items: any[]) {
  const lineItems = items.map((item: any) => {
    const quantity = round2(Math.max(0, safeNumber(item?.quantity, 1)));
    const rate = round2(Math.max(0, safeNumber(item?.rate)));
    const taxPercent = Math.min(Math.max(safeNumber(item?.taxPercent), 0), 100);
    const amount = round2(quantity * rate);
    const taxAmount = round2((amount * taxPercent) / 100);
    return {
      description: safeString(item?.description).slice(0, 240),
      hsnSac: safeString(item?.hsnSac).slice(0, 20),
      quantity,
      rate,
      taxPercent,
      amount,
      taxAmount,
      total: round2(amount + taxAmount),
    };
  });

  const subtotal = round2(lineItems.reduce((sum, item) => sum + item.amount, 0));
  const taxTotal = round2(lineItems.reduce((sum, item) => sum + item.taxAmount, 0));
  return { lineItems, subtotal, taxTotal, total: round2(subtotal + taxTotal) };
}

function validateLineItems(raw: any) {
  if (!Array.isArray(raw) || !raw.length) {
    throw httpError("Add at least one line item to the invoice.", 400);
  }
  if (raw.length > MAX_LINE_ITEMS) {
    throw httpError(`An invoice supports at most ${MAX_LINE_ITEMS} line items.`, 400);
  }
  raw.forEach((item: any, index: number) => {
    if (!safeString(item?.description)) {
      throw httpError(`Line ${index + 1} needs a description.`, 400);
    }
    if (safeNumber(item?.quantity, 0) <= 0) {
      throw httpError(`Line ${index + 1} needs a quantity greater than zero.`, 400);
    }
    if (safeNumber(item?.rate, 0) < 0) {
      throw httpError(`Line ${index + 1} rate cannot be negative.`, 400);
    }
  });
  const totals = computeTotals(raw);
  if (totals.total <= 0) {
    throw httpError("Invoice total must be greater than zero.", 400);
  }
  return totals;
}

function ageingFor(invoice: any, now: Date) {
  const due = parseDate(invoice?.dueDate);
  const balance = round2(Math.max(0, safeNumber(invoice?.total) - paidTotal(invoice)));
  if (!due || balance <= 0.005) return { days: 0, bucket: "Not due", isOverdue: false };
  const days = Math.floor((startOfTodayUtc(now) - startOfTodayUtc(due)) / 86_400_000);
  if (days <= 0) return { days: 0, bucket: "Not due", isOverdue: false };
  if (days <= 30) return { days, bucket: "1-30 days", isOverdue: true };
  if (days <= 60) return { days, bucket: "31-60 days", isOverdue: true };
  if (days <= 90) return { days, bucket: "61-90 days", isOverdue: true };
  return { days, bucket: "90+ days", isOverdue: true };
}

function formatInvoice(invoice: any, now: Date = new Date()) {
  const stored = safeString(invoice?.status, "Draft");
  const paid = paidTotal(invoice);
  const total = round2(safeNumber(invoice?.total));
  const balance = round2(Math.max(0, total - paid));
  const status =
    stored === "Cancelled"
      ? "Cancelled"
      : stored === "Draft"
        ? "Draft"
        : paid + 0.005 >= total && total > 0
          ? "Paid"
          : paid > 0
            ? "Partially Paid"
            : "Issued";
  const ageing = ageingFor({ ...invoice, status }, now);
  const issueDate = parseDate(invoice?.issueDate);
  const dueDate = parseDate(invoice?.dueDate);

  return {
    id: String(invoice?._id || ""),
    invoiceNumber: safeString(invoice?.invoiceNumber),
    customerName: safeString(invoice?.customerName, "Customer"),
    customerGstin: safeString(invoice?.customerGstin),
    billingAddress: safeString(invoice?.billingAddress),
    placeOfSupply: safeString(invoice?.placeOfSupply),
    tenantCompanyId: invoice?.tenantCompanyId ? String(invoice.tenantCompanyId) : "",
    issueDate: issueDate ? issueDate.toISOString() : "",
    issueDateLabel: formatDateLabel(issueDate),
    dueDate: dueDate ? dueDate.toISOString() : "",
    dueDateLabel: formatDateLabel(dueDate),
    periodKey: safeString(invoice?.periodKey),
    periodLabel: safeString(invoice?.periodKey) ? periodLabelFromKey(safeString(invoice?.periodKey)) : "",
    lineItems: (Array.isArray(invoice?.lineItems) ? invoice.lineItems : []).map((item: any) => ({
      description: safeString(item?.description),
      hsnSac: safeString(item?.hsnSac),
      quantity: safeNumber(item?.quantity),
      rate: round2(safeNumber(item?.rate)),
      taxPercent: safeNumber(item?.taxPercent),
      amount: round2(safeNumber(item?.amount)),
      taxAmount: round2(safeNumber(item?.taxAmount)),
      total: round2(safeNumber(item?.total)),
    })),
    subtotal: round2(safeNumber(invoice?.subtotal)),
    taxTotal: round2(safeNumber(invoice?.taxTotal)),
    total,
    paidAmount: paid,
    balance,
    status,
    displayStatus: status === "Cancelled" ? "Cancelled" : ageing.isOverdue ? "Overdue" : status,
    isOverdue: ageing.isOverdue,
    ageingDays: ageing.days,
    ageingBucket: ageing.bucket,
    notes: safeString(invoice?.notes),
    cancelReason: safeString(invoice?.cancelReason),
    cancelledAt: invoice?.cancelledAt || null,
    createdByName: safeString(invoice?.createdByName),
    createdAt: invoice?.createdAt || null,
    payments: (Array.isArray(invoice?.payments) ? invoice.payments : []).map((payment: any) => ({
      id: safeString(payment?.id),
      amount: round2(safeNumber(payment?.amount)),
      paidOn: payment?.paidOn || null,
      paidOnLabel: formatDateLabel(payment?.paidOn),
      method: safeString(payment?.method),
      reference: safeString(payment?.reference),
      note: safeString(payment?.note),
      recordedByName: safeString(payment?.recordedByName),
      recordedAt: payment?.recordedAt || null,
      voided: payment?.voided === true,
      voidedAt: payment?.voidedAt || null,
      voidedByName: safeString(payment?.voidedByName),
      voidReason: safeString(payment?.voidReason),
    })),
  };
}

/** Highest existing number for the year + 1. Read-then-write, guarded by a unique index and retries. */
async function nextInvoiceNumber(workspaceId: any, year: number): Promise<string> {
  const prefix = `INV-${year}-`;
  const latest: any = await FinanceClientInvoice.findOne({
    workspaceId,
    invoiceNumber: new RegExp(`^${prefix}\\d+$`),
  })
    .sort({ invoiceNumber: -1 })
    .select("invoiceNumber")
    .lean();

  const lastSeq = latest ? Number(String(latest.invoiceNumber).slice(prefix.length)) : 0;
  return `${prefix}${String((Number.isFinite(lastSeq) ? lastSeq : 0) + 1).padStart(4, "0")}`;
}

function buildInvoicePayload(body: any) {
  const customerName = safeString(body?.customerName);
  if (!customerName) throw httpError("Customer name is required.", 400);

  const issueDate = parseDate(body?.issueDate) || new Date();
  const dueDate = parseDate(body?.dueDate) || new Date(issueDate.getTime() + 15 * 86_400_000);
  if (dueDate.getTime() < issueDate.getTime()) {
    throw httpError("Due date cannot be before the invoice date.", 400);
  }

  const totals = validateLineItems(body?.lineItems);
  const periodKey = safeString(body?.periodKey) || periodKeyFromDate(issueDate);

  return {
    customerName: customerName.slice(0, 200),
    customerGstin: safeString(body?.customerGstin).slice(0, 20).toUpperCase(),
    billingAddress: safeString(body?.billingAddress).slice(0, 400),
    placeOfSupply: safeString(body?.placeOfSupply).slice(0, 120),
    tenantCompanyId: mongoose.isValidObjectId(String(body?.tenantCompanyId || ""))
      ? body.tenantCompanyId
      : null,
    issueDate,
    dueDate,
    periodKey,
    notes: safeString(body?.notes).slice(0, 600),
    ...totals,
  };
}

async function findInvoiceOrThrow(workspaceId: any, invoiceId: any) {
  const raw = safeString(invoiceId);
  if (!raw) throw httpError("invoiceId is required.", 400);
  const query: any = { workspaceId };
  if (mongoose.isValidObjectId(raw)) query.$or = [{ _id: raw }, { invoiceNumber: raw }];
  else query.invoiceNumber = raw;
  const invoice: any = await FinanceClientInvoice.findOne(query);
  if (!invoice) throw httpError("Invoice not found in this workspace.", 404);
  return invoice;
}

function recalcInvoice(invoice: any) {
  const paid = paidTotal(invoice);
  invoice.paidAmount = paid;
  const total = round2(safeNumber(invoice?.total));
  if (safeString(invoice?.status) === "Cancelled" || safeString(invoice?.status) === "Draft") return invoice;
  invoice.status = paid + 0.005 >= total && total > 0 ? "Paid" : paid > 0 ? "Partially Paid" : "Issued";
  return invoice;
}

/**
 * Posts the NET portion of a payment to the income ledger (tax excluded), so the
 * P&L is never inflated by GST. Partial payments are split proportionally using
 * the invoice's own net/tax ratio, which stays correct at any payment size.
 */
async function postInvoicePaymentIncome(input: {
  workspaceId: any;
  userId: any;
  actorName: string;
  invoice: any;
  payment: any;
}) {
  const { workspaceId, userId, actorName, invoice, payment } = input;
  const total = safeNumber(invoice?.total);
  const ratio = total > 0 ? safeNumber(invoice?.subtotal) / total : 1;
  const gross = round2(safeNumber(payment?.amount));
  const net = round2(gross * ratio);
  const tax = round2(gross - net);
  if (net <= 0) return;

  const paidOn = parseDate(payment?.paidOn) || new Date();
  const periodKey = periodKeyFromDate(paidOn);

  await postIncomeEntry({
    workspaceId,
    source: "client-invoice",
    referredId: `${safeString(invoice?.invoiceNumber)}:${safeString(payment?.id)}`,
    periodKey,
    periodLabel: periodLabelFromKey(periodKey),
    entityName: safeString(invoice?.customerName),
    amount: net,
    taxLabel: tax > 0 ? "Tax" : "",
    taxRatePercent: 0,
    taxAmount: tax,
    postedById: userId,
    postedByName: actorName,
    note: `Invoice ${safeString(invoice?.invoiceNumber)} payment via ${safeString(payment?.method) || "bank"}`,
  });
}

/** Reverses the income posted for a payment (negative entry; original untouched). */
async function reverseInvoicePaymentIncome(input: {
  workspaceId: any;
  userId: any;
  actorName: string;
  invoice: any;
  payment: any;
  reason: string;
}) {
  const { workspaceId, userId, actorName, invoice, payment, reason } = input;
  const referredId = `${safeString(invoice?.invoiceNumber)}:${safeString(payment?.id)}`;
  const original: any = await FinanceIncomeEntry.findOne({
    workspaceId,
    source: "client-invoice",
    referredId,
  }).lean();
  if (!original) return;

  const alreadyReversed = await FinanceIncomeEntry.findOne({ workspaceId, reversalOf: original._id }).lean();
  if (alreadyReversed) return;

  const now = new Date();
  const entryCode = `REV-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  await FinanceIncomeEntry.create({
    workspaceId,
    source: "client-invoice",
    referredId: entryCode,
    entryCode,
    periodKey: original.periodKey,
    periodLabel: original.periodLabel,
    entityName: original.entityName,
    category: "",
    amount: -(safeNumber(original.amount)),
    revenueDate: now,
    note: `Reversal of ${safeString(invoice?.invoiceNumber)} payment — ${reason}`.slice(0, 400),
    postedAt: now,
    postedById: userId,
    postedByName: actorName,
    status: "Reversal",
    reversalOf: original._id,
    events: [
      {
        action: "reversal-created",
        status: "Reversal",
        note: reason,
        actorUserId: userId,
        actorName,
        at: now,
      },
    ],
  });
}

// ── Reads ───────────────────────────────────────────────────────────────────

export async function listClientInvoices(workspaceId: any, userId: any, query: any = {}) {
  await assertFinancePaymentActor(workspaceId, userId);

  const filter: any = { workspaceId };
  const status = safeString(query.status);
  if (status && status !== "All" && status !== "Overdue") {
    if (!INVOICE_STATUSES.includes(status)) {
      throw httpError("Status filter must be All, Draft, Issued, Partially Paid, Paid, Overdue or Cancelled.", 400);
    }
    filter.status = status;
  }

  const periodKey = safeString(query.periodKey);
  if (periodKey && periodKey !== "All") filter.periodKey = periodKey;

  const search = safeString(query.search);
  if (search) {
    const escaped = search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const rx = new RegExp(escaped, "i");
    filter.$or = [{ invoiceNumber: rx }, { customerName: rx }, { customerGstin: rx }, { notes: rx }];
  }

  let invoices: any[] = await FinanceClientInvoice.find(filter).sort({ issueDate: -1, createdAt: -1 }).limit(600).lean();
  const now = new Date();
  let formatted = invoices.map((invoice) => formatInvoice(invoice, now));

  if (status === "Overdue") formatted = formatted.filter((invoice) => invoice.isOverdue);

  const outstandingInvoices = formatted.filter(
    (invoice) => invoice.status !== "Cancelled" && invoice.status !== "Draft" && invoice.balance > 0.005,
  );
  const sum = (list: any[], key: string) => round2(list.reduce((total, row) => total + safeNumber(row?.[key]), 0));
  const bucket = (name: string) => sum(outstandingInvoices.filter((invoice) => invoice.ageingBucket === name), "balance");

  return {
    invoices: formatted,
    summary: {
      total: formatted.length,
      draftCount: formatted.filter((invoice) => invoice.status === "Draft").length,
      issuedCount: formatted.filter((invoice) => invoice.status === "Issued").length,
      paidCount: formatted.filter((invoice) => invoice.status === "Paid").length,
      overdueCount: formatted.filter((invoice) => invoice.isOverdue).length,
      totalInvoiced: sum(
        formatted.filter((invoice) => invoice.status !== "Cancelled"),
        "total",
      ),
      collected: sum(
        formatted.filter((invoice) => invoice.status !== "Cancelled"),
        "paidAmount",
      ),
      outstanding: sum(outstandingInvoices, "balance"),
      overdueAmount: sum(
        outstandingInvoices.filter((invoice) => invoice.isOverdue),
        "balance",
      ),
      ageing: {
        notDue: sum(outstandingInvoices.filter((invoice) => invoice.ageingBucket === "Not due"), "balance"),
        days30: bucket("1-30 days"),
        days60: bucket("31-60 days"),
        days90: bucket("61-90 days"),
        days90Plus: bucket("90+ days"),
      },
    },
  };
}

export async function getClientInvoiceDetail(workspaceId: any, userId: any, invoiceId: any) {
  await assertFinancePaymentActor(workspaceId, userId);
  const invoice = await findInvoiceOrThrow(workspaceId, invoiceId);
  return { invoice: formatInvoice(invoice.toObject ? invoice.toObject() : invoice, new Date()) };
}

// ── Writes ──────────────────────────────────────────────────────────────────

export async function createClientInvoice(input: { workspaceId: any; userId: any; body?: any }) {
  const { workspaceId, userId, body = {} } = input;
  await assertFinancePaymentActor(workspaceId, userId);

  const payload = buildInvoicePayload(body);
  const actorName = await getActorName(userId);
  const year = new Date(payload.issueDate).getUTCFullYear();

  let created: any = null;
  let lastError: any = null;
  for (let attempt = 0; attempt < 5 && !created; attempt += 1) {
    const invoiceNumber = await nextInvoiceNumber(workspaceId, year);
    try {
      created = await FinanceClientInvoice.create({
        ...payload,
        workspaceId,
        invoiceNumber,
        status: body?.status === "Issued" ? "Issued" : "Draft",
        paidAmount: 0,
        payments: [],
        createdByUserId: userId,
        createdByName: actorName,
        updatedByUserId: userId,
        updatedByName: actorName,
      });
    } catch (error: any) {
      // Concurrent number collision — recompute and retry, never reuse a number.
      if (Number(error?.code) === 11000) lastError = error;
      else throw error;
    }
  }
  if (!created) {
    throw lastError?.code === 11000
      ? httpError("Could not allocate a unique invoice number. Try again.", 409)
      : httpError("Could not create the invoice.", 500);
  }

  await recordFinanceAudit({
    workspaceId,
    userId,
    actorName,
    action: created.status === "Issued" ? "client-invoice.issued" : "client-invoice.created",
    entityType: "client-invoice",
    entityId: safeString(created.invoiceNumber),
    entityLabel: `${safeString(created.invoiceNumber)} — ${safeString(created.customerName)}`,
    amount: round2(safeNumber(created.total)),
    nextValue: { total: round2(safeNumber(created.total)), status: created.status },
    note: `Invoice raised for ${safeString(created.customerName)}.`,
  });

  return { invoice: formatInvoice(created.toObject(), new Date()) };
}

export async function updateClientInvoice(input: {
  workspaceId: any;
  userId: any;
  invoiceId: any;
  body?: any;
}) {
  const { workspaceId, userId, invoiceId, body = {} } = input;
  await assertFinancePaymentActor(workspaceId, userId);
  const invoice = await findInvoiceOrThrow(workspaceId, invoiceId);

  if (safeString(invoice.status) === "Cancelled") {
    throw httpError("A cancelled invoice cannot be edited.", 409);
  }
  if (activePayments(invoice).length) {
    throw httpError("This invoice already has a payment recorded. Void the payment before editing it.", 409);
  }
  if (safeString(invoice.status) === "Paid") {
    throw httpError("A paid invoice cannot be edited.", 409);
  }

  const payload = buildInvoicePayload({
    customerName: body?.customerName ?? invoice.customerName,
    customerGstin: body?.customerGstin ?? invoice.customerGstin,
    billingAddress: body?.billingAddress ?? invoice.billingAddress,
    placeOfSupply: body?.placeOfSupply ?? invoice.placeOfSupply,
    tenantCompanyId: body?.tenantCompanyId ?? invoice.tenantCompanyId,
    issueDate: body?.issueDate ?? invoice.issueDate,
    dueDate: body?.dueDate ?? invoice.dueDate,
    periodKey: body?.periodKey ?? invoice.periodKey,
    notes: body?.notes ?? invoice.notes,
    lineItems: body?.lineItems ?? invoice.lineItems,
  });

  const actorName = await getActorName(userId);
  const previousTotal = round2(safeNumber(invoice.total));
  const updated: any = await FinanceClientInvoice.findOneAndUpdate(
    { _id: invoice._id, workspaceId },
    { $set: { ...payload, updatedByUserId: userId, updatedByName: actorName } },
    { new: true },
  ).lean();

  await recordFinanceAudit({
    workspaceId,
    userId,
    actorName,
    action: "client-invoice.updated",
    entityType: "client-invoice",
    entityId: safeString(updated?.invoiceNumber),
    entityLabel: `${safeString(updated?.invoiceNumber)} — ${safeString(updated?.customerName)}`,
    amount: round2(safeNumber(updated?.total)),
    previousValue: { total: previousTotal },
    nextValue: { total: round2(safeNumber(updated?.total)) },
    note: "Invoice edited before any payment was recorded.",
  });

  return { invoice: formatInvoice(updated, new Date()) };
}

export async function issueClientInvoice(input: { workspaceId: any; userId: any; invoiceId: any }) {
  const { workspaceId, userId, invoiceId } = input;
  await assertFinancePaymentActor(workspaceId, userId);
  const invoice = await findInvoiceOrThrow(workspaceId, invoiceId);

  if (safeString(invoice.status) !== "Draft") {
    throw httpError("Only a draft invoice can be issued.", 409);
  }

  const actorName = await getActorName(userId);
  const updated: any = await FinanceClientInvoice.findOneAndUpdate(
    { _id: invoice._id, workspaceId, status: "Draft" },
    { $set: { status: "Issued", updatedByUserId: userId, updatedByName: actorName } },
    { new: true },
  ).lean();
  if (!updated) throw httpError("This invoice changed while you were issuing it. Reload and try again.", 409);

  await recordFinanceAudit({
    workspaceId,
    userId,
    actorName,
    action: "client-invoice.issued",
    entityType: "client-invoice",
    entityId: safeString(updated?.invoiceNumber),
    entityLabel: `${safeString(updated?.invoiceNumber)} — ${safeString(updated?.customerName)}`,
    amount: round2(safeNumber(updated?.total)),
    note: "Draft invoice issued to the customer.",
  });

  return { invoice: formatInvoice(updated, new Date()) };
}

export async function recordClientInvoicePayment(input: {
  workspaceId: any;
  userId: any;
  invoiceId: any;
  body?: any;
}) {
  const { workspaceId, userId, invoiceId, body = {} } = input;
  await assertFinancePaymentActor(workspaceId, userId);
  const invoice = await findInvoiceOrThrow(workspaceId, invoiceId);

  if (safeString(invoice.status) === "Cancelled") throw httpError("A cancelled invoice cannot receive payments.", 409);
  if (safeString(invoice.status) === "Draft") {
    throw httpError("Issue the invoice before recording a payment against it.", 409);
  }

  const amount = round2(safeNumber(body?.amount, 0));
  if (amount <= 0) throw httpError("Payment amount must be greater than zero.", 400);

  const total = round2(safeNumber(invoice.total));
  const alreadyPaid = paidTotal(invoice);
  const balance = round2(total - alreadyPaid);
  if (balance <= 0.005) throw httpError("This invoice is already fully paid.", 409);
  if (amount > balance + 0.005) {
    throw httpError(`Payment exceeds the outstanding balance of ${balance.toFixed(2)}.`, 409);
  }

  const paidOn = parseDate(body?.paidOn) || new Date();
  if (paidOn.getTime() > Date.now() + 86_400_000) {
    throw httpError("Payment date cannot be in the future.", 400);
  }

  const actorName = await getActorName(userId);
  invoice.payments.push({
    amount,
    paidOn,
    method: safeString(body?.method).slice(0, 60),
    reference: safeString(body?.reference).slice(0, 120),
    note: safeString(body?.note).slice(0, 300),
    recordedByUserId: userId,
    recordedByName: actorName,
    recordedAt: new Date(),
  });
  recalcInvoice(invoice);
  await invoice.save();

  const payment = invoice.payments[invoice.payments.length - 1];
  await postInvoicePaymentIncome({ workspaceId, userId, actorName, invoice, payment });

  await recordFinanceAudit({
    workspaceId,
    userId,
    actorName,
    action: "client-invoice.payment.recorded",
    entityType: "client-invoice",
    entityId: safeString(invoice.invoiceNumber),
    entityLabel: `${safeString(invoice.invoiceNumber)} — ${safeString(invoice.customerName)}`,
    amount,
    previousValue: { paidAmount: alreadyPaid },
    nextValue: { paidAmount: round2(paidTotal(invoice)) },
    note: safeString(body?.reference) ? `Reference ${safeString(body.reference)}.` : "Invoice collection recorded.",
  });

  return { invoice: formatInvoice(invoice.toObject(), new Date()) };
}

export async function voidClientInvoicePayment(input: {
  workspaceId: any;
  userId: any;
  invoiceId: any;
  paymentId: any;
  body?: any;
}) {
  const { workspaceId, userId, invoiceId, paymentId, body = {} } = input;
  await assertFinancePaymentActor(workspaceId, userId);
  const invoice = await findInvoiceOrThrow(workspaceId, invoiceId);

  const payment = (invoice.payments || []).find((item: any) => safeString(item?.id) === safeString(paymentId));
  if (!payment) throw httpError("Payment not found on this invoice.", 404);
  if (payment.voided) throw httpError("This payment is already voided.", 409);

  const reason = safeString(body?.reason);
  if (reason.length < 3) {
    throw httpError("A reason is required to void a payment (minimum 3 characters).", 400);
  }

  const actorName = await getActorName(userId);
  const previousPaid = paidTotal(invoice);
  payment.voided = true;
  payment.voidedAt = new Date();
  payment.voidedByName = actorName;
  payment.voidReason = reason.slice(0, 300);
  recalcInvoice(invoice);
  await invoice.save();

  await reverseInvoicePaymentIncome({ workspaceId, userId, actorName, invoice, payment, reason });

  await recordFinanceAudit({
    workspaceId,
    userId,
    actorName,
    action: "client-invoice.payment.voided",
    entityType: "client-invoice",
    entityId: safeString(invoice.invoiceNumber),
    entityLabel: `${safeString(invoice.invoiceNumber)} — ${safeString(invoice.customerName)}`,
    amount: round2(safeNumber(payment.amount)),
    previousValue: { paidAmount: round2(previousPaid) },
    nextValue: { paidAmount: round2(paidTotal(invoice)) },
    note: reason,
  });

  return { invoice: formatInvoice(invoice.toObject(), new Date()) };
}

// ── Document ────────────────────────────────────────────────────────────────

/**
 * Render the invoice as a PDF for download.
 *
 * Reads through getClientInvoiceDetail so the document sees exactly the same
 * server-recomputed totals the API returns — the PDF can never print a number
 * the ledger does not hold.
 */
export async function buildClientInvoicePdf(input: { workspaceId: any; userId: any; invoiceId: any }) {
  const { invoice } = await getClientInvoiceDetail(input.workspaceId, input.userId, input.invoiceId);

  const workspace: any = await Workspace.findById(input.workspaceId)
    .select("name address city state currency")
    .lean()
    .catch(() => null);

  const addressParts = [workspace?.address, workspace?.city, workspace?.state]
    .map((part: any) => safeString(part))
    .filter(Boolean);

  const buffer = await buildInvoicePdfBuffer({
    workspaceName: safeString(workspace?.name, "Host Panel"),
    workspaceAddress: addressParts.join(", "),
    invoice,
  });

  const baseName = safeString(invoice?.invoiceNumber, "invoice").replace(/[^a-zA-Z0-9._-]+/g, "_");

  return {
    buffer,
    fileName: `${baseName}.pdf`,
    mimeType: "application/pdf",
  };
}

export async function cancelClientInvoice(input: {
  workspaceId: any;
  userId: any;
  invoiceId: any;
  body?: any;
}) {
  const { workspaceId, userId, invoiceId, body = {} } = input;
  await assertFinancePaymentActor(workspaceId, userId);
  const invoice = await findInvoiceOrThrow(workspaceId, invoiceId);

  if (safeString(invoice.status) === "Cancelled") throw httpError("This invoice is already cancelled.", 409);
  if (activePayments(invoice).length) {
    throw httpError("Void every payment on this invoice before cancelling it.", 409);
  }
  const reason = safeString(body?.reason);
  if (reason.length < 3) {
    throw httpError("A reason is required to cancel an invoice (minimum 3 characters).", 400);
  }

  const actorName = await getActorName(userId);
  const updated: any = await FinanceClientInvoice.findOneAndUpdate(
    { _id: invoice._id, workspaceId },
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

  await recordFinanceAudit({
    workspaceId,
    userId,
    actorName,
    action: "client-invoice.cancelled",
    entityType: "client-invoice",
    entityId: safeString(updated?.invoiceNumber),
    entityLabel: `${safeString(updated?.invoiceNumber)} — ${safeString(updated?.customerName)}`,
    amount: round2(safeNumber(updated?.total)),
    note: reason,
  });

  return { invoice: formatInvoice(updated, new Date()) };
}
