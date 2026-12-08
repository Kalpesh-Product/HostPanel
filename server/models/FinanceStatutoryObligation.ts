// @ts-nocheck
import mongoose, { Schema } from "mongoose";

// Statutory obligations the workspace owes to the government: GST, TDS, PF,
// ESI, professional tax, advance tax. HostPanel had no record of these at all,
// so a missed filing date was a pure memory problem with a real penalty attached
// (interest + late fee per day for TDS/GST).
//
// Design rules:
//  - One document per obligation per filing period (unique index), because the
//    same tax filed twice for one month is the classic double-payment bug.
//  - "Overdue" is DERIVED from dueDate + status; it is never stored, so a nightly
//    job cannot leave rows permanently marked overdue after a late payment.
//  - Paying records the amount actually deposited, the challan/CIN reference and
//    who confirmed it. A wrong payment is CANCELLED with a reason (kept, never
//    deleted) rather than silently removed from the compliance history.

const statutorySchema = new Schema(
  {
    workspaceId: { type: Schema.Types.ObjectId, ref: "Workspace", required: true, index: true },

    // "GST" | "TDS" | "PF" | "ESI" | "PT" | "Advance Tax" | "Other"
    obligationType: { type: String, required: true, trim: true, maxlength: 40, index: true },
    // Optional free label for sub-heads (GSTR-1, GSTR-3B, TDS 194I on rent...).
    label: { type: String, default: "", trim: true, maxlength: 120 },

    // Filing period: "2026-11". Groups the register by month like every other
    // finance surface in this app.
    periodKey: { type: String, required: true, trim: true, maxlength: 7, index: true },
    periodLabel: { type: String, default: "", trim: true, maxlength: 40 },
    dueDate: { type: Date, required: true, index: true },

    amount: { type: Number, required: true, min: 0, default: 0 },
    // Penalty/interest accrued on this filing; kept separate so the tax figure
    // itself is never inflated in reports.
    penaltyAmount: { type: Number, default: 0, min: 0 },

    status: {
      type: String,
      default: "Pending",
      trim: true,
      enum: ["Pending", "Paid", "Cancelled"],
      index: true,
    },

    paidOn: { type: Date, default: null },
    paidAmount: { type: Number, default: 0, min: 0 },
    // Challan / CIN / acknowledgement number — the proof a filing exists.
    referenceNumber: { type: String, default: "", trim: true, maxlength: 120 },
    paidByUserId: { type: Schema.Types.ObjectId, ref: "HostUser", default: null },
    paidByName: { type: String, default: "", trim: true, maxlength: 160 },

    cancelledAt: { type: Date, default: null },
    cancelledByName: { type: String, default: "", trim: true, maxlength: 160 },
    cancelReason: { type: String, default: "", trim: true, maxlength: 300 },

    notes: { type: String, default: "", trim: true, maxlength: 500 },

    createdByUserId: { type: Schema.Types.ObjectId, ref: "HostUser", default: null },
    createdByName: { type: String, default: "", trim: true, maxlength: 160 },
    updatedByUserId: { type: Schema.Types.ObjectId, ref: "HostUser", default: null },
    updatedByName: { type: String, default: "", trim: true, maxlength: 160 },
  },
  { timestamps: true },
);

// One GST/TDS/PF line per type+label per filing month.
statutorySchema.index(
  { workspaceId: 1, obligationType: 1, label: 1, periodKey: 1 },
  { unique: true },
);
statutorySchema.index({ workspaceId: 1, status: 1, dueDate: 1 });

export const FinanceStatutoryObligation =
  (mongoose.models.FinanceStatutoryObligation as mongoose.Model<any>) ||
  mongoose.model<any>("FinanceStatutoryObligation", statutorySchema);

export default FinanceStatutoryObligation;
