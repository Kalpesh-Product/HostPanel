// @ts-nocheck
import mongoose, { Schema } from "mongoose";

// Utility meter register for the finance module.
//
// Why finance owns this: electricity / water / gas bills are the largest
// controllable operating cost in a co-working or co-living property, and until
// now HostPanel could only record them as an untagged vendor expense. That made
// "what did building X consume, and what did it cost per unit" unanswerable.
//
// Design rules:
//  - A reading is APPEND-ONLY. A wrong reading is corrected with a later
//    reading, never by editing history — the same rule the income ledger uses.
//  - The bill amount is COMPUTED from the reading delta, never typed in, so a
//    bill in this register can always be reconciled to meter movement.
//  - One reading per meter per billing period (enforced in the service with an
//    atomic filter, so a double submit cannot double-bill).
//  - Meters are archived, never deleted: last year's consumption must keep
//    resolving to the meter that produced it.

const utilityReadingSchema = new Schema(
  {
    readingKey: { type: String, default: "", trim: true, maxlength: 80 },
    // "2026-09" — the billing period this reading closes.
    periodKey: { type: String, required: true, trim: true, maxlength: 7, index: true },
    readingDate: { type: Date, default: null },
    previousReading: { type: Number, default: 0 },
    currentReading: { type: Number, default: 0 },
    unitsConsumed: { type: Number, default: 0, min: 0 },
    ratePerUnit: { type: Number, default: 0, min: 0 },
    fixedCharge: { type: Number, default: 0, min: 0 },
    amount: { type: Number, default: 0, min: 0 },
    note: { type: String, default: "", trim: true, maxlength: 300 },
    recordedById: { type: Schema.Types.ObjectId, ref: "HostUser", default: null },
    recordedByName: { type: String, default: "", trim: true, maxlength: 140 },
    recordedAt: { type: Date, default: Date.now },
  },
  { _id: false },
);

const utilityMeterSchema = new Schema(
  {
    workspaceId: { type: Schema.Types.ObjectId, ref: "Workspace", required: true, index: true },
    // Human reference used in exports and support conversations (UTM-...).
    meterKey: { type: String, default: "", trim: true, maxlength: 80, index: true },
    name: { type: String, required: true, trim: true, maxlength: 160 },
    meterNumber: { type: String, default: "", trim: true, maxlength: 80 },
    meterType: {
      type: String,
      default: "Electricity",
      trim: true,
      enum: ["Electricity", "Water", "Gas", "Other"],
      index: true,
    },
    // Where the meter sits. Free text on purpose: HostPanel buildings are
    // configured as floors/wings on resources, not as a separate building table.
    building: { type: String, default: "", trim: true, maxlength: 160, index: true },
    floor: { type: String, default: "", trim: true, maxlength: 60 },
    unitLabel: { type: String, default: "", trim: true, maxlength: 80 },
    // Tariff defaults. Each reading stores the rate it was billed at, so a
    // tariff change never rewrites past bills.
    ratePerUnit: { type: Number, default: 0, min: 0 },
    fixedCharge: { type: Number, default: 0, min: 0 },
    // Meter reading at hand-over. The first reading's previous value.
    openingReading: { type: Number, default: 0, min: 0 },
    readingUnit: { type: String, default: "kWh", trim: true, maxlength: 20 },
    notes: { type: String, default: "", trim: true, maxlength: 300 },
    isActive: { type: Boolean, default: true, index: true },
    readings: { type: [utilityReadingSchema], default: [] },
  },
  { timestamps: true },
);

utilityMeterSchema.index({ workspaceId: 1, meterKey: 1 }, { unique: true });
utilityMeterSchema.index({ workspaceId: 1, isActive: 1 });

export const FinanceUtilityMeter =
  (mongoose.models.FinanceUtilityMeter as mongoose.Model<any>) ||
  mongoose.model<any>("FinanceUtilityMeter", utilityMeterSchema);

export default FinanceUtilityMeter;
