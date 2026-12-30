// @ts-nocheck
import mongoose from "mongoose";

const hostCompanySchema = new mongoose.Schema(
  {
    companyId: {
      type: String,
      unique: true,
      required: true,
    },
    companyName: {
      type: String,
      required: true,
      trim: true,
    },
    industry: {
      type: String,
      trim: true,
    },
    companySize: {
      type: String,
      trim: true,
    },
    companyCity: {
      type: String,
      trim: true,
    },
    companyState: {
      type: String,
      trim: true,
    },
    companyCountry: {
      type: String,
      trim: true,
    },
    companyContinent: {
      type: String,
      trim: true,
    },
    businessTypes: {
      type: [String],
      default: [],
    },
    verticalType: {
      type: String,
      trim: true,
    },
    vertical: {
      type: String,
      trim: true,
    },
    websiteURL: {
      type: String,
      trim: true,
    },
    linkedinURL: {
      type: String,
      trim: true,
    },
    plan: {
      type: String,
      trim: true,
    },
    requestedPlan: {
      type: String,
      trim: true,
    },
    status: {
      type: String,
      trim: true,
    },
    paymentStatus: {
      type: Boolean,
      default: false,
    },
    pocName: {
      type: String,
      trim: true,
    },
    pocEmail: {
      type: String,
      trim: true,
      lowercase: true,
    },
    pocPhone: {
      type: String,
      trim: true,
    },
    comment: {
      type: String,
      trim: true,
      default: "",
    },
    selectedServices: {
      apps: {
        type: [
          {
            appName: { type: String },
            isActive: { type: Boolean, default: false },
            isRequested: { type: Boolean, default: false },
          },
        ],
        default: [],
      },
      modules: {
        type: [
          {
            moduleName: { type: String },
            isActive: { type: Boolean, default: false },
            isRequested: { type: Boolean, default: false },
          },
        ],
        default: [],
      },
      defaults: {
        type: [
          {
            name: { type: String, required: true },
            isActive: { type: Boolean, default: true },
            isRequested: { type: Boolean, default: true },
          },
        ],
        default: [
          { name: "websiteBuilder", isActive: true, isRequested: true },
          { name: "leadGeneration", isActive: true, isRequested: true },
          { name: "automatedGoogleSheets", isActive: true, isRequested: true },
        ],
      },
    },
    logo: {
      type: { url: String, id: String },
    },

    isRegistered: {
      type: Boolean,
      default: false,
    },
    // Set by master panel staff: blocks every user of this company, tenant
    // employees included, from the panel.
    isAccessDisabled: {
      type: Boolean,
      default: false,
    },
    isWebsiteTemplate: {
      type: Boolean,
      default: false,
    },
    // Set by master panel staff via the "Transfer" action when this Host
    // Company's Nomads listing already exists under a different (Companies
    // page) company — points at that Nomads companyId instead of this
    // record's own.
    linkedNomadsCompanyId: {
      type: String,
      trim: true,
      default: "",
    },
    // Set when the host requests staff to create a matching Companies-page
    // entry for the listing(s) they've already added themselves.
    companiesListingRequestedAt: {
      type: Date,
      default: null,
    },
    // Which product types (normalized, e.g. "coworking") the host asked to
    // have activated, capped at their plan's product-type limit at request
    // time — staff approval activates listings of these types and
    // deactivates every other listing under the company.
    companiesListingRequestedTypes: {
      type: [String],
      default: [],
    },
    // Set by the master panel from the lead: the wono.co company they asked to
    // verify. Pre-selected in Verify Existing Listings; does not link anything.
    suggestedNomadsCompanyId: { type: String, trim: true, default: "" },
    // Agreement PDF staff attached to the invite (set by the master panel).
    // Shown with an "I agree" checkbox on Create Business Location.
    agreementDocument: {
      url: { type: String, trim: true, default: "" },
      id: { type: String, trim: true, default: "" },
      name: { type: String, trim: true, default: "" },
      sentAt: { type: Date, default: null },
    },
    // Recorded by completeWorkspaceSetup; staff read it in the master panel.
    agreementAcceptance: {
      accepted: { type: Boolean, default: false },
      acceptedAt: { type: Date, default: null },
      acceptedByName: { type: String, trim: true, default: "" },
      acceptedByEmail: { type: String, trim: true, default: "" },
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
    // Host-initiated request to be linked to an existing Companies-page
    // company (whole-company transfer). Staff approve via the master panel's
    // Transfer action, which flips status to "approved".
    existingCompanyClaim: {
      status: {
        type: String,
        enum: ["", "pending", "approved", "rejected"],
        default: "",
      },
      nomadsCompanyId: { type: String, trim: true, default: "" },
      nomadsCompanyName: { type: String, trim: true, default: "" },
      listingCount: { type: Number, default: 0 },
      fullName: { type: String, trim: true, default: "" },
      email: { type: String, trim: true, default: "" },
      mobile: { type: String, trim: true, default: "" },
      role: { type: String, trim: true, default: "" },
      registeredCompanyName: { type: String, trim: true, default: "" },
      documents: {
        type: [{ label: String, url: String, id: String }],
        default: [],
      },
      requestedAt: { type: Date, default: null },
      reviewedAt: { type: Date, default: null },
      reviewedBy: { type: String, trim: true, default: "" },
      rejectionReason: { type: String, trim: true, default: "" },
    },
  },
  { timestamps: true, collection: "hostleadcompanies" },
);

const HostCompany = mongoose.model("HostCompany", hostCompanySchema);
export default HostCompany;

