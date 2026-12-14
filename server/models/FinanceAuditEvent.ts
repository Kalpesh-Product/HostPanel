// @ts-nocheck
import mongoose, { Schema } from "mongoose";

// Append-only audit trail for money-moving finance actions.
//
// The existing FinanceAuditTrail collection is tied to a FinanceSnapshot and
// only describes imported spreadsheet rows, so it cannot answer the question an
// auditor actually asks: "who changed this amount, when, and from what to what?".
// Every finance write therefore appends one event here instead of mutating
// history. Events are never edited or deleted — a correction is a NEW event.
//
// Writes are best-effort: a failed audit insert must never roll back or block the
// business transaction (the money movement is the source of truth, the trail is
// evidence of it). Reads are finance-privileged.

const financeAuditEventSchema = new Schema(
  {
    workspaceId: { type: Schema.Types.ObjectId, ref: "Workspace", required: true, index: true },

    // What happened, machine-readable: "landlord-rent.payment.recorded",
    // "statutory.paid", "vendor.updated", "sop.archived", ...
    action: { type: String, required: true, trim: true, maxlength: 80, index: true },
    // What it happened to: "landlord-rent" | "statutory" | "vendor" | "sop" | ...
    entityType: { type: String, required: true, trim: true, maxlength: 40, index: true },
    // Mongo id or business code (LPR-..., LND-...); never required so a delete
    // or a bulk sweep can still be recorded.
    entityId: { type: String, default: "", trim: true, maxlength: 120, index: true },
    entityLabel: { type: String, default: "", trim: true, maxlength: 200 },

    // Money snapshot: amount before and after (null when not applicable), so a
    // disputed figure can be reconstructed without replaying every event.
    amount: { type: Number, default: null },
    previousValue: { type: Schema.Types.Mixed, default: null },
    nextValue: { type: Schema.Types.Mixed, default: null },

    note: { type: String, default: "", trim: true, maxlength: 500 },

    actorUserId: { type: Schema.Types.ObjectId, ref: "HostUser", default: null, index: true },
    actorName: { type: String, default: "", trim: true, maxlength: 160 },
    actorRole: { type: String, default: "", trim: true, maxlength: 80 },
  },
  { timestamps: true },
);

financeAuditEventSchema.index({ workspaceId: 1, createdAt: -1 });
financeAuditEventSchema.index({ workspaceId: 1, entityType: 1, createdAt: -1 });

export const FinanceAuditEvent =
  (mongoose.models.FinanceAuditEvent as mongoose.Model<any>) ||
  mongoose.model<any>("FinanceAuditEvent", financeAuditEventSchema);

export default FinanceAuditEvent;
