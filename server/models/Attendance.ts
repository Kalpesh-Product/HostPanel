import mongoose, { Document, Schema } from "mongoose";

export interface IAttendanceBreak {
    startAt: Date;
    endAt?: Date | null;
    durationSeconds: number;
}

export interface ICorrectionBreakAdjustment {
    breakIndex: number;
    originalStartAt?: Date | null;
    originalEndAt?: Date | null;
    requestedStartAt?: Date | null;
    requestedEndAt?: Date | null;
}

export interface ICorrectionRequest {
    requestedCheckInAt?: Date | null;
    requestedCheckOutAt?: Date | null;
    originalCheckInAt?: Date | null;
    originalCheckOutAt?: Date | null;
    requestedBreaks?: ICorrectionBreakAdjustment[];
    reason?: string;
    status: "pending" | "approved" | "rejected";
    reviewedByUserId?: mongoose.Types.ObjectId | null;
    reviewedByName?: string;
    requestedAt: Date;
    reviewedAt?: Date | null;
    reviewedReason?: string;
}

export interface IAttendancePunchSelfie {
    action: "check_in" | "break_start" | "break_end" | "check_out";
    url: string;
    publicId: string;
    folder: string;
    uploadedAt?: Date | null;
}

export interface IAttendance extends Document {
    workspaceId: mongoose.Types.ObjectId;
    ownerId: mongoose.Types.ObjectId;
    employeeUserId?: mongoose.Types.ObjectId | null;
    // Set instead of employeeUserId for staff onboarded with no login account
    // (e.g. housekeeping) — the attendance is entered on their behalf by an
    // admin, identified in markedByUserId.
    employeeProfileId?: mongoose.Types.ObjectId | null;
    markedByUserId?: mongoose.Types.ObjectId | null;
    employeeName: string;
    employeeRole: mongoose.Types.ObjectId;
    department?: mongoose.Types.ObjectId | null;
    attendanceDate: Date;
    dateKey: string; // YYYY-MM-DD in timezone
    timezone: string;
    mode: "office" | "wfh";
    status: "present" | "present_late" | "wfh" | "on_break" | "shortfall" | "half_day" | "absent" | "overtime" | "sunday_off" | "on_leave" | "holiday";
    checkInAt?: Date | null;
    checkInSelfieUrl?: string;
    checkInSelfiePublicId?: string;
    checkInSelfieFolder?: string;
    checkInSelfieUploadedAt?: Date | null;
    checkInLatitude?: number | null;
    checkInLongitude?: number | null;
    checkInDistanceMeters?: number | null;
    checkOutAt?: Date | null;
    checkOutSelfieUrl?: string;
    checkOutSelfiePublicId?: string;
    checkOutSelfieFolder?: string;
    checkOutSelfieUploadedAt?: Date | null;
    checkOutLatitude?: number | null;
    checkOutLongitude?: number | null;
    checkOutDistanceMeters?: number | null;
    autoCheckoutAt?: Date | null;
    // Snapshotted from workspace.attendanceSettings when this day's record is
    // created, so status calculations stay consistent even if HR edits the
    // settings mid-day.
    workStartMinutes?: number | null;
    halfDayThresholdSeconds?: number | null;
    lateThresholdMinutes?: number | null;
    halfDayCutoffMinutes?: number | null;
    shiftId?: string;
    shiftName?: string;
    shiftStartMinutes?: number | null;
    shiftEndMinutes?: number | null;
    expectedWorkSeconds?: number | null;
    isOvernightShift?: boolean;
    punchSelfies: IAttendancePunchSelfie[];
    isActiveBreak: boolean;
    activeBreakStartedAt?: Date | null;
    breakSeconds: number;
    workedSeconds: number;
    breakLogs: IAttendanceBreak[];
    correctionRequest?: ICorrectionRequest | null;
    reviewedReason?: string;
    createdAt?: Date;
    updatedAt?: Date;
}

const attendanceBreakSchema = new Schema<IAttendanceBreak>(
    {
        startAt: { type: Date, required: true },
        endAt: { type: Date, default: null },
        durationSeconds: { type: Number, min: 0, default: 0 },
    },
    { _id: false }
);

const correctionBreakAdjustmentSchema = new Schema<ICorrectionBreakAdjustment>(
    {
        breakIndex: { type: Number, required: true, min: 0 },
        originalStartAt: { type: Date, default: null },
        originalEndAt: { type: Date, default: null },
        requestedStartAt: { type: Date, default: null },
        requestedEndAt: { type: Date, default: null },
    },
    { _id: false }
);

const correctionRequestSchema = new Schema<ICorrectionRequest>(
    {
        requestedCheckInAt: { type: Date, default: null },
        requestedCheckOutAt: { type: Date, default: null },
        originalCheckInAt: { type: Date, default: null },
        originalCheckOutAt: { type: Date, default: null },
        requestedBreaks: { type: [correctionBreakAdjustmentSchema], default: [] },
        reason: { type: String, trim: true, default: "", maxlength: 1200 },
        status: { type: String, enum: ["pending", "approved", "rejected"], default: "pending" },
        reviewedByUserId: { type: Schema.Types.ObjectId, ref: "HostUser", default: null },
        reviewedByName: { type: String, trim: true, default: "", maxlength: 140 },
        requestedAt: { type: Date, default: Date.now },
        reviewedAt: { type: Date, default: null },
        reviewedReason: { type: String, trim: true, default: "", maxlength: 1200 },
    },
    { _id: false }
);

const attendancePunchSelfieSchema = new Schema<IAttendancePunchSelfie>(
    {
        action: {
            type: String,
            required: true,
            trim: true,
            enum: ["check_in", "break_start", "break_end", "check_out"],
            index: true,
        },
        url: { type: String, trim: true, default: "" },
        publicId: { type: String, trim: true, default: "" },
        folder: { type: String, trim: true, default: "" },
        uploadedAt: { type: Date, default: null },
    },
    { _id: false }
);

const attendanceSchema = new Schema<IAttendance>(
    {
        workspaceId: {
            type: Schema.Types.ObjectId,
            ref: "Workspace",
            required: true,
            index: true,
        },
        ownerId: {
            type: Schema.Types.ObjectId,
            ref: "HostUser",
            required: true,
            index: true,
        },
        employeeUserId: {
            type: Schema.Types.ObjectId,
            ref: "HostUser",
            default: null,
            index: true,
        },
        employeeProfileId: {
            type: Schema.Types.ObjectId,
            ref: "EmployeeProfile",
            default: null,
            index: true,
        },
        markedByUserId: {
            type: Schema.Types.ObjectId,
            ref: "HostUser",
            default: null,
        },
        employeeName: {
            type: String,
            required: true,
            trim: true,
            maxlength: 140,
            index: true,
        },
        employeeRole: {
            type: Schema.Types.ObjectId,
            ref: "Role",
            required: true,
            index: true,
        },
        department: {
            type: Schema.Types.ObjectId,
            ref: "Department",
            default: null,
            index: true,
        },
        attendanceDate: {
            type: Date,
            required: true,
            index: true,
        },
        dateKey: {
            type: String,
            required: true,
            trim: true,
            match: /^\d{4}-\d{2}-\d{2}$/,
            index: true,
        },
        timezone: { type: String, required: true, default: "Asia/Kolkata", trim: true },
        mode: {
            type: String,
            enum: ["office", "wfh"],
            default: "office",
            required: true,
            index: true,
        },
        status: {
            type: String,
            enum: [
                "present",
                "present_late",
                "wfh",
                "on_break",
                "shortfall",
                "half_day",
                "absent",
                "overtime",
                "sunday_off",
                "on_leave",
                "holiday",
            ],
            default: "absent",
            required: true,
            index: true,
        },
        checkInAt: { type: Date, default: null },
        checkInSelfieUrl: { type: String, trim: true, default: "" },
        checkInSelfiePublicId: { type: String, trim: true, default: "" },
        checkInSelfieFolder: { type: String, trim: true, default: "" },
        checkInSelfieUploadedAt: { type: Date, default: null },
        checkInLatitude: { type: Number, default: null },
        checkInLongitude: { type: Number, default: null },
        checkInDistanceMeters: { type: Number, default: null },
        checkOutAt: { type: Date, default: null },
        checkOutSelfieUrl: { type: String, trim: true, default: "" },
        checkOutSelfiePublicId: { type: String, trim: true, default: "" },
        checkOutSelfieFolder: { type: String, trim: true, default: "" },
        checkOutSelfieUploadedAt: { type: Date, default: null },
        checkOutLatitude: { type: Number, default: null },
        checkOutLongitude: { type: Number, default: null },
        checkOutDistanceMeters: { type: Number, default: null },
        autoCheckoutAt: { type: Date, default: null },
        workStartMinutes: { type: Number, default: null },
        halfDayThresholdSeconds: { type: Number, default: null },
        lateThresholdMinutes: { type: Number, default: null },
        halfDayCutoffMinutes: { type: Number, default: null },
        shiftId: { type: String, trim: true, default: "", index: true },
        shiftName: { type: String, trim: true, default: "" },
        shiftStartMinutes: { type: Number, default: null },
        shiftEndMinutes: { type: Number, default: null },
        expectedWorkSeconds: { type: Number, default: null },
        isOvernightShift: { type: Boolean, default: false },
        punchSelfies: { type: [attendancePunchSelfieSchema], default: [] },
        isActiveBreak: { type: Boolean, default: false },
        activeBreakStartedAt: { type: Date, default: null },
        breakSeconds: { type: Number, min: 0, default: 0 },
        workedSeconds: { type: Number, min: 0, default: 0 },
        breakLogs: { type: [attendanceBreakSchema], default: [] },
        correctionRequest: { type: correctionRequestSchema, default: null },
        reviewedReason: { type: String, trim: true, default: "", maxlength: 1200 },
    },
    {
        timestamps: true,
    }
);

attendanceSchema.index(
    { workspaceId: 1, employeeUserId: 1, dateKey: 1 },
    { unique: true, partialFilterExpression: { employeeUserId: { $type: "objectId" } } }
);
attendanceSchema.index(
    { workspaceId: 1, employeeProfileId: 1, dateKey: 1 },
    { unique: true, partialFilterExpression: { employeeProfileId: { $type: "objectId" } } }
);
attendanceSchema.index({ workspaceId: 1, dateKey: -1, employeeName: 1 });

export const Attendance = (mongoose.models.Attendance as mongoose.Model<IAttendance>) ||
    mongoose.model<IAttendance>("Attendance", attendanceSchema);
export default Attendance;

// Older databases still have this unique index without its filter. It counts every
// employee with no login as the same "null" user, so only one could clock in per day.
export async function migrateAttendanceUserIndex(): Promise<void> {
    const collection = Attendance.collection;
    const stale = (await collection.indexes()).find((index: any) =>
        index.unique && index.key?.employeeUserId === 1 && index.key?.dateKey === 1 && !index.partialFilterExpression,
    );
    if (!stale?.name) return;
    await collection.dropIndex(stale.name);
    await collection.createIndex(
        { workspaceId: 1, employeeUserId: 1, dateKey: 1 },
        { unique: true, partialFilterExpression: { employeeUserId: { $type: "objectId" } } },
    );
}
