import mongoose, { Schema, Document } from "mongoose";
import { tourProgressSchema } from "./schemas/tourProgressSchema.js";

export interface ITenantEmployee extends Document {
  tenantCompanyId: mongoose.Types.ObjectId;
  workspaceId: mongoose.Types.ObjectId;
  id: string;
  name: string;
  email: string;
  phone: string;
  department: string;
  // The department this employee had before being made company Admin (whose
  // own department is always "All") — restored when they're later demoted.
  departmentBeforeAdmin?: string;
  designation: string;
  userId?: mongoose.Types.ObjectId | null;
  inviteId?: mongoose.Types.ObjectId | null;
  inviteToken?: string | null;
  inviteTokenExpiresAt?: Date | null;
  inviteStatus: string;
  invitedAt?: Date | null;
  inviteSentAt?: Date | null;
  inviteAcceptedAt?: Date | null;
  registeredAt?: Date | null;
  lastLoginAt?: Date | null;
  tenantRole: string;
  tenantCompanyName: string;
  role: "Admin" | "Employee" | "Manager";
  status: "Active" | "Inactive";
  tourProgress?: Map<string, { version: number; status: "completed" | "skipped"; updatedAt: Date }>;
  createdAt?: Date;
  updatedAt?: Date;
}

const tenantEmployeeSchema = new Schema<ITenantEmployee>(
  {
    tenantCompanyId: {
      type: Schema.Types.ObjectId,
      ref: "TenantCompany",
      required: true,
      index: true,
    },
    workspaceId: {
      type: Schema.Types.ObjectId,
      ref: "Workspace",
      required: true,
      index: true,
    },
    id: {
      type: String,
      default: () => `TE-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      trim: true,
      index: true,
    },
    name: { type: String, default: "", trim: true, maxlength: 140 },
    email: { type: String, default: "", trim: true, lowercase: true, maxlength: 160, index: true },
    phone: { type: String, default: "", trim: true, maxlength: 40 },
    department: { type: String, default: "", trim: true, maxlength: 120, index: true },
    departmentBeforeAdmin: { type: String, default: "", trim: true, maxlength: 120 },
    designation: { type: String, default: "", trim: true, maxlength: 120 },
    userId: { type: Schema.Types.ObjectId, ref: "HostUser", default: null, index: true },
    inviteId: { type: Schema.Types.ObjectId, ref: "MemberInvite", default: null, index: true },
    inviteToken: { type: String, default: null, trim: true, index: true },
    inviteTokenExpiresAt: { type: Date, default: null },
    inviteStatus: { type: String, default: "Invited", trim: true, maxlength: 40 },
    invitedAt: { type: Date, default: null },
    inviteSentAt: { type: Date, default: null },
    inviteAcceptedAt: { type: Date, default: null },
    registeredAt: { type: Date, default: null },
    lastLoginAt: { type: Date, default: null },
    tenantRole: { type: String, default: "", trim: true, maxlength: 40 },
    tenantCompanyName: { type: String, default: "", trim: true, maxlength: 160 },
    role: { type: String, default: "Employee", trim: true, enum: ["Admin", "Employee", "Manager"] },
    status: { type: String, default: "Active", trim: true, enum: ["Active", "Inactive"] },
    tourProgress: { type: Map, of: tourProgressSchema, default: {}, select: false },
  },
  { timestamps: true }
);

tenantEmployeeSchema.index({ workspaceId: 1, email: 1 });
tenantEmployeeSchema.index({ tenantCompanyId: 1, department: 1, role: 1 });

export const TenantEmployee =
  (mongoose.models.TenantEmployee as mongoose.Model<ITenantEmployee>) ||
  mongoose.model<ITenantEmployee>("TenantEmployee", tenantEmployeeSchema);

export default TenantEmployee;
