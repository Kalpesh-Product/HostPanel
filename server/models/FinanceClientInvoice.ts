// @ts-nocheck
import mongoose, { Schema } from "mongoose";

// Client invoice (accounts receivable) register.
//
// HostPanel issued documents only as by-products: a security-deposit invoice, a
// meeting-room booking invoice, an expense invoice from a vendor. There was no
// place to raise a real client invoice (a month of co-working, a fit-out
// charge, a damage recovery) and therefore no way to answer "who owes us what,
// and for how long".
//
// Rules that make this auditable:
//  - Invoice numbers are per workspace, per year, and unique. A duplicate
//    invoice number is a GST filing problem, so the unique index enforces it.
//  - Totals are computed on the server from line items; the client never sends
//    a total it can invent.
//  - Once a payment exists, the invoice can no longer be edited or cancelled —
//    corrections go through a voided payment, which is kept.
//  - Payments are append-only with an actor and a reason on reversal.

const invoiceLineSchema = new Schema(
  {
    description: { type: String, required: true, trim: true, maxlength: 240 },
    hsnSac: { type: String, default: "", trim: true, maxlength: 20 },
    quantity: { type: Number, default: 1, min: 0 },
    rate: { type: Number, default: 0, min: 0 },
    taxPercent: { type: Number, default: 0, min: 0, max: 100 },
    // Denormalized so a later tax-rate change never rewrites an issued invoice.
    amount: { type: Number, default: 0, min: 0 },
    taxAmount: { type: Number, default: 0, min: 0 },
    total: { type: Number, default: 0, min: 0 },
  },
  { _id: false },
);

const invoicePaymentSchema = new Schema(
  {
    id: { type: String, default: () => `CIP-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, trim: true },
    amount: { type: Number, required: true, min: 0 },
    paidOn: { type: Date, default: Date.now },
    method: { type: String, default: "", trim: true, maxlength: 60 },
    reference: { type: String, default: "", trim: true, maxlength: 120 },
    note: { type: String, default: "", trim: true, maxlength: 300 },
    recordedByUserId: { type: Schema.Types.ObjectId, ref: "HostUser", default: null },
    recordedByName: { type: String, default: "", trim: true, maxlength: 160 },
    recordedAt: { type: Date, default: Date.now },
    voided: { type: Boolean, default: false },
    voidedAt: { type: Date, default: null },
    voidedByName: { type: String, default: "", trim: true, maxlength: 160 },
    voidReason: { type: String, default: "", trim: true, maxlength: 300 },
  },
  { _id: false },
);

const clientInvoiceSchema = new Schema(
  {
    workspaceId: { type: Schema.Types.ObjectId, ref: "Workspace", required: true, index: true },
    // Human number shown to the customer, e.g. INV-2026-0042.
    invoiceNumber: { type: String, required: true, trim: true, maxlength: 40, index: true },

    // Optional link to a tenant company when the customer is an existing tenant;
    // the name is always snapshotted so a renamed company never rewrites history.
    tenantCompanyId: { type: Schema.Types.ObjectId, ref: "TenantCompany", default: null, index: true },
    customerName: { type: String, required: true, trim: true, maxlength: 200 },
    customerGstin: { type: String, default: "", trim: true, maxlength: 20 },
    billingAddress: { type: String, default: "", trim: true, maxlength: 400 },
    placeOfSupply: { type: String, default: "", trim: true, maxlength: 120 },

    issueDate: { type: Date, required: true, index: true },
    dueDate: { type: Date, required: true, index: true },
    // Billing month the invoice belongs to ("2026-11"), for ageing + reporting.
    periodKey: { type: String, default: "", trim: true, maxlength: 7, index: true },

    lineItems: { type: [invoiceLineSchema], default: [] },
    subtotal: { type: Number, default: 0, min: 0 },
    taxTotal: { type: Number, default: 0, min: 0 },
    total: { type: Number, default: 0, min: 0 },
    // Denormalized sum of non-voided payments.
    paidAmount: { type: Number, default: 0, min: 0 },

    status: {
      type: String,
      default: "Draft",
      trim: true,
      // Overdue is DERIVED (dueDate passed && outstanding > 0), never stored.
      enum: ["Draft", "Issued", "Partially Paid", "Paid", "Cancelled"],
      index: true,
    },

    payments: { type: [invoicePaymentSchema], default: [] },
    notes: { type: String, default: "", trim: true, maxlength: 600 },

    cancelledAt: { type: Date, default: null },
    cancelledByName: { type: String, default: "", trim: true, maxlength: 160 },
    cancelReason: { type: String, default: "", trim: true, maxlength: 300 },

    createdByUserId: { type: Schema.Types.ObjectId, ref: "HostUser", default: null },
    createdByName: { type: String, default: "", trim: true, maxlength: 160 },
    updatedByUserId: { type: Schema.Types.ObjectId, ref: "HostUser", default: null },
    updatedByName: { type: String, default: "", trim: true, maxlength: 160 },
  },
  { timestamps: true },
);

// A duplicate invoice number is a compliance problem, not a UI annoyance.
clientInvoiceSchema.index({ workspaceId: 1, invoiceNumber: 1 }, { unique: true });
clientInvoiceSchema.index({ workspaceId: 1, status: 1, dueDate: 1 });
clientInvoiceSchema.index({ workspaceId: 1, issueDate: -1 });

export const FinanceClientInvoice =
  (mongoose.models.FinanceClientInvoice as mongoose.Model<any>) ||
  mongoose.model<any>("FinanceClientInvoice", clientInvoiceSchema);

export default FinanceClientInvoice;
