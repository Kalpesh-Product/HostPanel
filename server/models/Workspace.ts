// @ts-nocheck
import mongoose from "mongoose";

const workspaceSchema = new mongoose.Schema(
  {
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "HostUser",
      required: true,
    },
    company: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "HostCompany",
      default: null,
    },
    companyId: {
      type: String,
      required: true,
      trim: true,
    },
    workspaceName: {
      type: String,
      required: true,
      trim: true,
    },
    businessName: {
      type: String,
      required: true,
      trim: true,
    },
    brandName: {
      type: String,
      trim: true,
    },
    country: {
      type: String,
      trim: true,
    },
    countryCode: {
      type: String,
      trim: true,
      uppercase: true,
      maxlength: 2,
    },
    state: {
      type: String,
      trim: true,
    },
    city: {
      type: String,
      trim: true,
    },
    address: {
      type: String,
      trim: true,
    },
    businessTypes: {
      type: [String],
      default: [],
    },
    selectedPlan: {
      type: String,
      enum: ["basic", "professional", "custom"],
      required: true,
    },
    enabledModuleIds: {
      type: [String],
      default: [],
    },
    // The plan the host is actually entitled to / paying for. selectedPlan
    // above stays the field canPlanAccess() gates on (the EFFECTIVE plan);
    // purchasedPlan is the plan to restore to on renewal after an
    // auto-downgrade caused by a lapsed payment.
    purchasedPlan: {
      type: String,
      enum: ["basic", "professional", "custom", null],
      default: null,
    },
    planStatus: {
      type: String,
      enum: ["none", "active", "expiring_soon", "expired_downgraded"],
      default: "none",
    },
    planStartDate: {
      type: Date,
      default: null,
    },
    // Monthly billing cycle end. Set/extended only by MasterPanel's payment
    // webhook or renewal cron — HostPanel only reads this.
    planExpiryDate: {
      type: Date,
      default: null,
    },
    planLastPaidAt: {
      type: Date,
      default: null,
    },
    // Billing cycle this plan renews on: monthly (rate once per calendar
    // month) or annual (discounted per-month-equivalent rate × 12 charged
    // upfront for a 12-month cycle). Set/extended only by MasterPanel's
    // payment webhook or setup — HostPanel reads it for renewal/upgrade math.
    billingCycle: {
      type: String,
      enum: ["monthly", "annual"],
      default: "monthly",
    },
    // Idempotency guard for the "expires in 5 days" email, and the flag the
    // HostPanel dashboard banner reads to decide whether to render — set
    // once by the reminder cron, cleared on renewal.
    planExpiryWarningSentAt: {
      type: Date,
      default: null,
    },
    // True while this workspace's current Professional plan is an active
    // free trial rather than a paid subscription. Set by MasterPanel's
    // start-trial endpoint, cleared by its expiry-downgrade cron job — same
    // ownership split as the rest of the plan-lifecycle fields above.
    isTrialing: {
      type: Boolean,
      default: false,
    },
    // Snapshot of enabledModuleIds taken at auto-downgrade time, restored on
    // the next successful renewal payment.
    preDowngradeEnabledModuleIds: {
      type: [String],
      default: [],
    },
    // Admin-selected module set for a Custom plan workspace — source of
    // truth for computeCustomPlanMonthlyPrice().
    customPlanModuleIds: {
      type: [String],
      default: [],
    },
    // Computed from hostModulePriceCatalog, never staff-typed directly.
    customPlanMonthlyPriceUsd: {
      type: Number,
      default: null,
    },
    modules: {
      type: [
        {
          category: { type: String, required: true },
          items: {
            type: [
              {
                id: { type: String, required: true },
                name: { type: String, required: true },
                active: { type: Boolean, default: false },
              },
            ],
            default: [],
          },
        },
      ],
      default: [],
    },
    preferences: {
      timezone: { type: String, default: "Asia/Kolkata" },
      currency: { type: String, default: "INR" },
      dateFormat: { type: String, default: "DD MMM YYYY" },
      timeFormat: { type: String, enum: ["12h", "24h"], default: "12h" },
      weekStartsOn: { type: String, enum: ["monday", "sunday"], default: "monday" },
      fiscalYearStartMonth: { type: Number, min: 1, max: 12, default: 4 },
      businessHours: {
        start: { type: String, default: "09:00" },
        end: { type: String, default: "22:00" },
        is24Hours: { type: Boolean, default: false },
      },
      // When false (default), tax + payment methods are derived from the
      // location's country/state at read time so each country charges its own
      // tax and shows its own payment methods. A founder editing billing in
      // Unit Settings flips this to true, after which the stored config wins.
      billingCustomized: { type: Boolean, default: false },
      billing: {
        tax: {
          enabled: { type: Boolean },
          label: { type: String, trim: true, maxlength: 40 },
          ratePercent: { type: Number, min: 0, max: 100 },
          priceIncludesTax: { type: Boolean, default: false },
        },
        paymentMethods: {
          type: [{
            code: { type: String, required: true, trim: true, lowercase: true },
            label: { type: String, required: true, trim: true, maxlength: 80 },
            requiresReference: { type: Boolean, default: false },
            requiresProof: { type: Boolean, default: false },
          }],
          default: undefined,
        },
      },
    },
    branding: {
      primaryColor: { type: String, default: "#2563EB" },
      logoUrl: { type: String, default: "" },
    },
    payrollSettings: {
      payslipTemplateId: {
        type: String,
        enum: ["", "classic-mono", "modern-blue", "aqua-wave", "indigo-banner"],
        default: "",
      },
      payslipTemplateLockedAt: { type: Date, default: null },
      payslipTemplateLockedBy: { type: mongoose.Schema.Types.ObjectId, ref: "HostUser", default: null },
      // PF/ESI/TDS only ever apply to an India workspace (see payrollService.ts);
      // this additionally lets HR opt out until the company is EPFO/ESIC-registered.
      statutoryEnabled: { type: Boolean, default: true },
    },
    attendanceGeofence: {
      enabled: { type: Boolean, default: false },
      latitude: { type: Number, default: null },
      longitude: { type: Number, default: null },
      radiusMeters: { type: Number, default: 150, min: 25, max: 5000 },
      updatedAt: { type: Date, default: null },
      updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: "HostUser", default: null },
    },
    attendanceSettings: {
      weeklyWorkingHours: { type: Number, default: null, min: 1, max: 168 },
      workingHoursStart: { type: String, default: null },
      workingHoursEnd: { type: String, default: null },
      breakDurationMinutes: { type: Number, default: null, min: 0, max: 480 },
      lateMarkAfter: { type: String, default: null },
      halfDayMarkAfter: { type: String, default: null },
      shifts: {
        type: [{
          id: { type: String, required: true, trim: true, maxlength: 64 },
          name: { type: String, required: true, trim: true, maxlength: 80 },
          startTime: { type: String, required: true, trim: true },
          endTime: { type: String, required: true, trim: true },
          breakDurationMinutes: { type: Number, required: true, min: 0, max: 480 },
          weeklyWorkingHours: { type: Number, required: true, min: 1, max: 168 },
          lateMarkAfter: { type: String, default: null },
          halfDayMarkAfter: { type: String, default: null },
        }],
        default: [],
      },
      updatedAt: { type: Date, default: null },
      updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: "HostUser", default: null },
    },
    isSetupComplete: {
      type: Boolean,
      default: true,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    // Soft-delete flag. A deleted workspace stays visible (locked) but cannot
    // be accessed or re-enabled by the founder; only the WONO team can recover
    // it. Disabling, by contrast, just flips isActive and is reversible by the
    // founder.
    isDeleted: {
      type: Boolean,
      default: false,
    },
    deletedAt: {
      type: Date,
      default: null,
    },
    // Set when the founder requests the WONO team to recover a deleted unit.
    recoveryRequestedAt: {
      type: Date,
      default: null,
    },
    // What the founder agreed to / uploaded on Create Business Location.
    agreement: {
      accepted: { type: Boolean, default: false },
      acceptedAt: { type: Date, default: null },
      agreementUrl: { type: String, trim: true, default: "" },
      signedDocument: {
        url: { type: String, trim: true, default: "" },
        id: { type: String, trim: true, default: "" },
        name: { type: String, trim: true, default: "" },
      },
      businessDocuments: {
        type: [{ url: String, id: String, name: String }],
        default: [],
      },
    },
  },
  { timestamps: true },
);

const Workspace = mongoose.model("Workspace", workspaceSchema);
export default Workspace;
