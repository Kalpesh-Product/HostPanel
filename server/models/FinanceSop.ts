// @ts-nocheck
import mongoose, { Schema } from "mongoose";

// Finance SOP / policy register.
//
// WoNoV kept finance SOPs as uploaded files inside Finance Settings; HostPanel
// had no finance-owned home for them, so process documents lived in someone's
// Drive and nobody knew which version was current. This is a REGISTER, not a
// file store: each entry names the document, its version, who owns it, when it
// must be reviewed and where the canonical copy lives. That keeps the money
// code free of file-storage coupling while still making "what is our current
// vendor-payment SOP?" answerable inside the product.

const financeSopSchema = new Schema(
  {
    workspaceId: { type: Schema.Types.ObjectId, ref: "Workspace", required: true, index: true },

    title: { type: String, required: true, trim: true, maxlength: 160 },
    // "SOP" | "Policy" | "Checklist" | "Template"
    category: { type: String, default: "SOP", trim: true, maxlength: 40, index: true },
    version: { type: String, default: "1.0", trim: true, maxlength: 20 },
    ownerName: { type: String, default: "", trim: true, maxlength: 160 },

    // Where the authoritative copy lives (Drive/Notion/doc portal). Optional so a
    // register entry can be created before the document is uploaded anywhere.
    documentUrl: { type: String, default: "", trim: true, maxlength: 2048 },

    reviewDate: { type: Date, default: null, index: true },
    isActive: { type: Boolean, default: true, index: true },
    notes: { type: String, default: "", trim: true, maxlength: 600 },

    createdByUserId: { type: Schema.Types.ObjectId, ref: "HostUser", default: null },
    createdByName: { type: String, default: "", trim: true, maxlength: 160 },
    updatedByUserId: { type: Schema.Types.ObjectId, ref: "HostUser", default: null },
    updatedByName: { type: String, default: "", trim: true, maxlength: 160 },
  },
  { timestamps: true },
);

financeSopSchema.index({ workspaceId: 1, isActive: 1, category: 1, title: 1 });

export const FinanceSop =
  (mongoose.models.FinanceSop as mongoose.Model<any>) ||
  mongoose.model<any>("FinanceSop", financeSopSchema);

export default FinanceSop;
