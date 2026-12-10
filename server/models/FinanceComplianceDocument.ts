// @ts-nocheck
import mongoose, { Schema } from "mongoose";

// Company compliance document register.
//
// WoNoV kept this under Finance (compliance documents + director KYC). HostPanel
// had nowhere to record that the GST registration, trade licence, fire NOC,
// lease deed, insurance policy or director KYC exists, who holds the original,
// and when it expires. That gap is not bookkeeping — it is the first thing a
// statutory inspection or a lender's due diligence asks for.
//
// Deliberately a REGISTER: it records the document's identity, number, issuer,
// validity and where the canonical copy lives. Expiry is DERIVED from expiryDate,
// never stored, so a nightly job cannot leave a renewed licence marked expired.
//
// The scanned copy can now be uploaded here. The bucket object is private; the
// row keeps only the S3 key and file metadata, and the API hands out a
// short-lived signed link after a finance permission check.

const attachmentSchema = new Schema(
  {
    key: { type: String, required: true, trim: true, maxlength: 1024 },
    name: { type: String, default: "", trim: true, maxlength: 200 },
    mimeType: { type: String, default: "application/octet-stream", trim: true, maxlength: 160 },
    size: { type: Number, default: 0 },
    uploadedAt: { type: Date, default: null },
    uploadedByUserId: { type: Schema.Types.ObjectId, ref: "HostUser", default: null },
    uploadedByName: { type: String, default: "", trim: true, maxlength: 160 },
  },
  { _id: false },
);

const complianceDocumentSchema = new Schema(
  {
    workspaceId: { type: Schema.Types.ObjectId, ref: "Workspace", required: true, index: true },

    documentType: {
      type: String,
      required: true,
      trim: true,
      maxlength: 60,
      index: true,
    },
    name: { type: String, required: true, trim: true, maxlength: 200 },
    number: { type: String, default: "", trim: true, maxlength: 120 },
    issuer: { type: String, default: "", trim: true, maxlength: 200 },

    issueDate: { type: Date, default: null },
    // null = perpetual (e.g. PAN, incorporation certificate).
    expiryDate: { type: Date, default: null, index: true },

    // Where the authoritative copy lives (Drive / document portal / scanned file).
    documentUrl: { type: String, default: "", trim: true, maxlength: 2048 },

    // Uploaded copy of the paper itself (private S3 object + metadata).
    attachment: { type: attachmentSchema, default: null },
    responsiblePerson: { type: String, default: "", trim: true, maxlength: 160 },
    notes: { type: String, default: "", trim: true, maxlength: 600 },

    isActive: { type: Boolean, default: true, index: true },
    createdByUserId: { type: Schema.Types.ObjectId, ref: "HostUser", default: null },
    createdByName: { type: String, default: "", trim: true, maxlength: 160 },
    updatedByUserId: { type: Schema.Types.ObjectId, ref: "HostUser", default: null },
    updatedByName: { type: String, default: "", trim: true, maxlength: 160 },
  },
  { timestamps: true },
);

complianceDocumentSchema.index({ workspaceId: 1, documentType: 1, isActive: 1 });
complianceDocumentSchema.index({ workspaceId: 1, expiryDate: 1 });

export const FinanceComplianceDocument =
  (mongoose.models.FinanceComplianceDocument as mongoose.Model<any>) ||
  mongoose.model<any>("FinanceComplianceDocument", complianceDocumentSchema);

export default FinanceComplianceDocument;
