// @ts-nocheck
import mongoose from "mongoose";
import { uploadFileToS3 } from "../config/s3config.js";
import Attendance from "../models/Attendance.js";
import LeaveRequest from "../models/LeaveRequest.js";
import Holiday from "../models/Holiday.js";
import Department from "../models/Department.js";
import EmployeeProfile from "../models/EmployeeProfile.js";
import HostUser from "../models/HostUser.js";
import Workspace from "../models/Workspace.js";
import WorkspaceMember from "../models/WorkspaceMember.js";
import { resolveMembershipByWorkspace } from "../utils/resolveMembership.js";
import { findApprovedLeaveOnDate } from "./core/leave.service.js";
import {
  DEFAULT_WORKSPACE_TIMEZONE,
  getZonedDateKey,
  getZonedDateTimeParts,
  normalizeTimeZone,
  parseWorkspaceDateTime,
} from "../utils/workspaceLocalization.js";
import {
  findAttendanceShift,
  getConfiguredAttendanceShifts,
  getShiftDurationMinutes,
  isOvernightShift,
  parseShiftTimeMinutes,
  toShiftTimelineMinutes,
} from "../utils/attendanceShifts.js";

// Fallback thresholds used only for records created before per-workspace
// attendance settings existed (record.workStartMinutes/halfDayThresholdSeconds
// are null). New records snapshot resolved values from workspace.attendanceSettings.
const DEFAULT_WORK_HOUR_START = 9;
const DEFAULT_LATE_MINUTES = 30;
const HALF_DAY_MINUTES = 4 * 60;
// Checking in at or after 1:20 PM always counts as a half day, regardless of
// hours worked afterward.
const HALF_DAY_CHECKIN_CUTOFF_MINUTES = 13 * 60 + 20;

const toId = (value = "") => String(value || "").trim();

const parseHHMM = (value) => {
  const match = /^(\d{1,2}):(\d{2})$/.exec(String(value || "").trim());
  if (!match) return null;
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  if (!Number.isFinite(hour) || !Number.isFinite(minute) || hour < 0 || hour > 23 || minute < 0 || minute > 59) {
    return null;
  }
  return hour * 60 + minute;
};

const formatLocationLabel = (latitude, longitude, distanceMeters) => {
  const lat = toFiniteNumber(latitude);
  const lng = toFiniteNumber(longitude);
  if (lat == null || lng == null) return "";
  const distanceLabel = Number.isFinite(Number(distanceMeters))
    ? ` · ${Math.round(Number(distanceMeters))}m from geofence center`
    : "";
  return `${lat.toFixed(6)}, ${lng.toFixed(6)}${distanceLabel}`;
};

const getLocalDate = (value = new Date(), timezone = DEFAULT_WORKSPACE_TIMEZONE) => {
  const dateKey = getZonedDateKey(value, timezone);
  return parseWorkspaceDateTime(`${dateKey}T00:00:00`, timezone);
};

const toDateKey = (value = new Date(), timezone = DEFAULT_WORKSPACE_TIMEZONE) =>
  getZonedDateKey(value, timezone);

const toMonthBounds = (monthKey = "") => {
  const nowKey = getZonedDateKey(new Date(), DEFAULT_WORKSPACE_TIMEZONE);
  const fallbackMonthKey = nowKey.slice(0, 7);
  const normalized = /^\d{4}-\d{2}$/.test(String(monthKey || "").trim())
    ? String(monthKey).trim()
    : fallbackMonthKey;
  const [yearStr, monthStr] = normalized.split("-");
  const year = Number.parseInt(yearStr, 10);
  const month = Number.parseInt(monthStr, 10) - 1;
  const start = new Date(Date.UTC(year, month, 1));
  const end = new Date(Date.UTC(year, month + 1, 0));
  return { start, end, monthKey: `${year}-${String(month + 1).padStart(2, "0")}` };
};

const toTimeLabel = (value, timezone = DEFAULT_WORKSPACE_TIMEZONE) => {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("en-US", {
    timeZone: normalizeTimeZone(timezone),
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  }).format(date);
};

const toDateLabel = (value) => {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toISOString().slice(0, 10);
};

const formatDuration = (seconds = 0) => {
  const safeSeconds = Math.max(0, Number(seconds) || 0);
  if (!safeSeconds) return "--";
  const hours = Math.floor(safeSeconds / 3600);
  const minutes = Math.round((safeSeconds % 3600) / 60);
  if (hours === 0) return `${minutes}m`;
  if (minutes === 0) return `${hours}h`;
  return `${hours}h ${minutes}m`;
};

const getStatusLabel = (status = "") => {
  const normalized = String(status || "").trim().toLowerCase();
  switch (normalized) {
    case "present_late":
      return "late";
    case "half_day":
      return "half-day";
    case "on_break":
      return "present";
    case "wfh":
      return "present";
    default:
      return normalized || "absent";
  }
};

const getDisplayStatus = (status = "") => {
  const normalized = String(status || "").trim().toLowerCase();
  switch (normalized) {
    case "present_late":
      return "Present Late";
    case "half_day":
      return "Half Day";
    case "on_break":
      return "On Break";
    case "sunday_off":
      return "Sunday Off";
    default:
      return normalized.replace(/_/g, " ").replace(/\b\w/g, (ch) => ch.toUpperCase()) || "Absent";
  }
};

const getRoleName = (role = "") => {
  if (!role) return "";
  if (typeof role === "object" && role?.name) return String(role.name);
  return String(role);
};

const normalizeRole = (role = "") =>
  getRoleName(role).trim().toLowerCase().replace(/[\s-]+/g, "_");

const getRoleBand = (role = "") => {
  const normalized = normalizeRole(role);
  if (normalized === "founder") return "owner";
  if (normalized === "super_admin" || normalized === "superadmin") return "super_admin";
  if (normalized === "admin" || normalized === "admin_manager") return "admin";
  // HR roles (e.g. "HR Manager", "HR") get workspace-wide attendance visibility,
  // consistent with canManageAttendanceGeofence's existing "hr" carve-out below.
  if (normalized.includes("hr")) return "admin";
  if (normalized === "manager") return "manager";
  return "employee";
};

// Owner/super-admin have workspace-wide reach, so their "department" is every
// department rather than whatever they happen to be assigned to for testing.
// Everyone else shows every department they're actually linked to, not just
// the first one — an admin or manager can be assigned to more than one.
const resolveDepartmentDisplayLabel = (roleName = "", departmentNames = []) => {
  const roleBand = getRoleBand(roleName);
  if (roleBand === "owner" || roleBand === "super_admin") return "All Departments";
  const names = Array.from(
    new Set((departmentNames || []).map((name) => String(name || "").trim()).filter(Boolean)),
  );
  return names.length > 0 ? names.join(" / ") : "General";
};

const getWorkspaceIdFromUser = async (userId, workspaceOverride = null) => {
  const normalizedUserId = toId(userId?.userId || userId?.id || userId?._id || userId);
  const user = await HostUser.findById(normalizedUserId)
    .select("_id name email primaryWorkspace hasCompletedWorkspaceSetup")
    .lean()
    .exec();

  if (!user) {
    const error = new Error("User not found.");
    error.statusCode = 404;
    throw error;
  }

  let workspaceId = workspaceOverride || user.primaryWorkspace || null;
  if (!workspaceId) {
    const membership = await WorkspaceMember.findOne({ user: user._id, isActive: true })
      .sort({ isPrimary: -1, createdAt: 1 })
      .select("workspace")
      .lean()
      .exec();
    workspaceId = membership?.workspace || null;
  }

  if (!workspaceId || !mongoose.isValidObjectId(workspaceId)) {
    const error = new Error("Workspace not found for this user.");
    error.statusCode = 404;
    throw error;
  }

  const workspace = await Workspace.findById(workspaceId).lean().exec();
  if (!workspace) {
    const error = new Error("Workspace not found for this user.");
    error.statusCode = 404;
    throw error;
  }

  const membership = await resolveMembershipByWorkspace(workspace._id, user._id, "role departments grantedModules isPrimary isActive status");
  if (!membership) {
    const error = new Error("You do not have workspace access.");
    error.statusCode = 403;
    throw error;
  }

  return { user, workspace, membership };
};

const canManageAttendanceGeofence = (membership) => {
  const roleName = String(getRoleName(membership?.role || "")).trim().toLowerCase();
  const roleBand = getRoleBand(roleName);
  return (
    roleBand === "owner" ||
    roleBand === "super_admin" ||
    roleBand === "admin" ||
    roleBand === "manager" ||
    roleName.includes("hr")
  );
};

const formatGeofence = (workspace) => {
  const source = workspace?.attendanceGeofence || {};
  return {
    enabled: Boolean(source.enabled),
    latitude: source.latitude ?? null,
    longitude: source.longitude ?? null,
    radiusMeters: Number.isFinite(Number(source.radiusMeters)) ? Number(source.radiusMeters) : 150,
    updatedAt: source.updatedAt || null,
    updatedBy: source.updatedBy || null,
  };
};

const toFiniteNumber = (value) => {
  const next = Number(value);
  return Number.isFinite(next) ? next : null;
};

const getDistanceMeters = (from = {}, to = {}) => {
  const lat1 = toFiniteNumber(from.lat);
  const lng1 = toFiniteNumber(from.lng);
  const lat2 = toFiniteNumber(to.lat);
  const lng2 = toFiniteNumber(to.lng);
  if ([lat1, lng1, lat2, lng2].some((value) => value == null)) return null;

  const toRadians = (degrees) => (degrees * Math.PI) / 180;
  const earthRadius = 6371000;
  const deltaLat = toRadians(lat2 - lat1);
  const deltaLng = toRadians(lng2 - lng1);
  const sinLat = Math.sin(deltaLat / 2);
  const sinLng = Math.sin(deltaLng / 2);
  const a = sinLat * sinLat + Math.cos(toRadians(lat1)) * Math.cos(toRadians(lat2)) * sinLng * sinLng;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(earthRadius * c);
};

const assertWithinAttendanceGeofence = (workspace, input = {}, actionLabel = "attendance") => {
  const geofence = formatGeofence(workspace);
  if (!geofence.enabled) {
    throw Object.assign(new Error("Attendance geofence is disabled or not configured."), { statusCode: 400 });
  }

  if (toFiniteNumber(geofence.latitude) == null || toFiniteNumber(geofence.longitude) == null) {
    throw Object.assign(new Error("Attendance geofence is not configured."), { statusCode: 400 });
  }

  const latitude = toFiniteNumber(input?.latitude);
  const longitude = toFiniteNumber(input?.longitude);
  if (latitude == null || longitude == null) {
    throw Object.assign(new Error("Location access is required before clocking attendance."), { statusCode: 400 });
  }

  const distance = getDistanceMeters(
    { lat: latitude, lng: longitude },
    { lat: geofence.latitude, lng: geofence.longitude },
  );

  if (distance == null) {
    throw Object.assign(new Error("Unable to validate attendance location."), { statusCode: 400 });
  }

  const radiusMeters = Number(geofence.radiusMeters || 150);
  if (distance > radiusMeters) {
    const overBy = distance - radiusMeters;
    throw Object.assign(
      new Error(
        `You are ${distance}m from the configured ${actionLabel} location — the allowed radius is ${radiusMeters}m, so you are ${overBy}m outside the geofence.`,
      ),
      { statusCode: 400 },
    );
  }

  return { latitude, longitude, distance, geofence };
};

const sanitizeGeofenceInput = (input = {}) => {
  const enabled = input.enabled === true || String(input.enabled).toLowerCase() === "true";
  const latitude = input.latitude === "" || input.latitude == null ? null : Number(input.latitude);
  const longitude = input.longitude === "" || input.longitude == null ? null : Number(input.longitude);
  const radiusMeters = input.radiusMeters === "" || input.radiusMeters == null ? null : Number(input.radiusMeters);

  if (enabled) {
    if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
      throw Object.assign(new Error("Latitude and longitude are required when geofence is enabled."), { statusCode: 400 });
    }
    if (!Number.isFinite(radiusMeters) || radiusMeters < 25 || radiusMeters > 5000) {
      throw Object.assign(new Error("Radius must be between 25 and 5000 meters."), { statusCode: 400 });
    }
  }

  return {
    enabled,
    latitude: Number.isFinite(latitude) ? latitude : null,
    longitude: Number.isFinite(longitude) ? longitude : null,
    radiusMeters: Number.isFinite(radiusMeters) ? radiusMeters : 150,
  };
};

const formatAttendanceSettings = (workspace) => {
  const source = workspace?.attendanceSettings || {};
  const shifts = getConfiguredAttendanceShifts(source);
  return {
    weeklyWorkingHours: Number.isFinite(Number(source.weeklyWorkingHours)) ? Number(source.weeklyWorkingHours) : null,
    workingHoursStart: source.workingHoursStart || null,
    workingHoursEnd: source.workingHoursEnd || null,
    breakDurationMinutes: Number.isFinite(Number(source.breakDurationMinutes)) ? Number(source.breakDurationMinutes) : null,
    // Optional — when unset, checkInAttendance/computeAttendanceThresholds
    // fall back to the historical hardcoded defaults (30 min grace, 1:20 PM
    // half-day cutoff) so existing workspaces keep behaving the same until
    // HR opts into configuring these explicitly.
    lateMarkAfter: source.lateMarkAfter || null,
    halfDayMarkAfter: source.halfDayMarkAfter || null,
    shifts,
    updatedAt: source.updatedAt || null,
    updatedBy: source.updatedBy || null,
  };
};

const sanitizeAttendanceSettingsInput = (input = {}) => {
  const sourceShifts = Array.isArray(input?.shifts) && input.shifts.length > 0 ? input.shifts : [{
    id: "day-shift", name: "Day Shift", startTime: input.workingHoursStart, endTime: input.workingHoursEnd,
    breakDurationMinutes: input.breakDurationMinutes, weeklyWorkingHours: input.weeklyWorkingHours,
    lateMarkAfter: input.lateMarkAfter, halfDayMarkAfter: input.halfDayMarkAfter,
  }];
  const seenIds = new Set();
  const seenNames = new Set();
  const shifts = sourceShifts.map((rawShift, index) => {
    const id = String(rawShift?.id || `shift-${index + 1}`).trim().toLowerCase().replace(/[^a-z0-9_-]+/g, "-").replace(/^-+|-+$/g, "");
    const name = String(rawShift?.name || "").trim();
    const startTime = String(rawShift?.startTime || "").trim();
    const endTime = String(rawShift?.endTime || "").trim();
    const breakDurationMinutes = Number(rawShift?.breakDurationMinutes);
    const weeklyWorkingHours = Number(rawShift?.weeklyWorkingHours);
    const lateMarkAfter = String(rawShift?.lateMarkAfter ?? (index === 0 ? input?.lateMarkAfter : "") ?? "").trim();
    const halfDayMarkAfter = String(rawShift?.halfDayMarkAfter ?? (index === 0 ? input?.halfDayMarkAfter : "") ?? "").trim();
    const startMinutes = parseShiftTimeMinutes(startTime);
    const endMinutes = parseShiftTimeMinutes(endTime);
    const durationMinutes = getShiftDurationMinutes({ startTime, endTime });
    if (!id || !name) throw Object.assign(new Error(`Shift ${index + 1} requires a name.`), { statusCode: 400 });
    if (seenIds.has(id) || seenNames.has(name.toLowerCase())) throw Object.assign(new Error("Shift names must be unique."), { statusCode: 400 });
    seenIds.add(id);
    seenNames.add(name.toLowerCase());
    if (startMinutes == null || endMinutes == null || durationMinutes <= 0) throw Object.assign(new Error(`${name} requires valid, different start and end times.`), { statusCode: 400 });
    if (!Number.isFinite(breakDurationMinutes) || breakDurationMinutes < 0 || breakDurationMinutes > 480 || breakDurationMinutes >= durationMinutes) throw Object.assign(new Error(`${name} break duration must be shorter than the shift.`), { statusCode: 400 });
    if (!Number.isFinite(weeklyWorkingHours) || weeklyWorkingHours < 1 || weeklyWorkingHours > 168) throw Object.assign(new Error(`${name} weekly working hours must be between 1 and 168.`), { statusCode: 400 });
    const endTimeline = toShiftTimelineMinutes(endMinutes, startMinutes);
    const validateCutoff = (value, label) => {
      if (!value) return null;
      const minutes = parseShiftTimeMinutes(value);
      const timeline = minutes == null ? null : toShiftTimelineMinutes(minutes, startMinutes);
      if (timeline == null || timeline <= startMinutes || timeline >= endTimeline) throw Object.assign(new Error(`${name} ${label} must fall inside the shift.`), { statusCode: 400 });
      return timeline;
    };
    const lateTimeline = validateCutoff(lateMarkAfter, "late cutoff");
    const halfDayTimeline = validateCutoff(halfDayMarkAfter, "half-day cutoff");
    if (lateTimeline != null && halfDayTimeline != null && halfDayTimeline < lateTimeline) throw Object.assign(new Error(`${name} half-day cutoff must be after its late cutoff.`), { statusCode: 400 });
    return { id, name, startTime, endTime, breakDurationMinutes, weeklyWorkingHours, lateMarkAfter: lateMarkAfter || null, halfDayMarkAfter: halfDayMarkAfter || null };
  });
  if (shifts.length === 0) throw Object.assign(new Error("Add at least one attendance shift."), { statusCode: 400 });
  const primary = shifts[0];
  return {
    weeklyWorkingHours: primary.weeklyWorkingHours, workingHoursStart: primary.startTime, workingHoursEnd: primary.endTime,
    breakDurationMinutes: primary.breakDurationMinutes, lateMarkAfter: primary.lateMarkAfter, halfDayMarkAfter: primary.halfDayMarkAfter,
    shifts,
  };
};

const isAttendanceConfigured = (workspace) => {
  const geofence = formatGeofence(workspace);
  const geofenceReady = geofence.enabled
    && toFiniteNumber(geofence.latitude) != null
    && toFiniteNumber(geofence.longitude) != null;

  const settings = formatAttendanceSettings(workspace);
  const settingsReady = settings.shifts.length > 0;

  return geofenceReady && settingsReady;
};

const computeAttendanceThresholds = (workspace, assignedShift = null) => {
  const settings = formatAttendanceSettings(workspace);
  const shift = assignedShift || settings.shifts[0] || null;
  const workStartMinutes = parseHHMM(shift?.startTime || settings.workingHoursStart);
  const rawWorkEndMinutes = parseHHMM(shift?.endTime || settings.workingHoursEnd);
  const workEndMinutes = workStartMinutes != null && rawWorkEndMinutes != null
    ? toShiftTimelineMinutes(rawWorkEndMinutes, workStartMinutes)
    : null;
  const breakMinutes = Number.isFinite(Number(shift?.breakDurationMinutes)) ? Number(shift.breakDurationMinutes) : 0;
  let halfDayThresholdSeconds = null;
  if (workStartMinutes != null && workEndMinutes != null && workEndMinutes > workStartMinutes) {
    const expectedDailyMinutes = Math.max(0, (workEndMinutes - workStartMinutes) - breakMinutes);
    halfDayThresholdSeconds = Math.round((expectedDailyMinutes * 60) / 2);
  }
  const rawLateMinutes = parseHHMM(shift?.lateMarkAfter || settings.lateMarkAfter);
  const lateThresholdMinutes = rawLateMinutes != null && workStartMinutes != null
    ? toShiftTimelineMinutes(rawLateMinutes, workStartMinutes)
    : (workStartMinutes != null ? workStartMinutes + DEFAULT_LATE_MINUTES : null);
  const rawHalfDayMinutes = parseHHMM(shift?.halfDayMarkAfter || settings.halfDayMarkAfter);
  const halfDayCutoffMinutes = rawHalfDayMinutes != null && workStartMinutes != null
    ? toShiftTimelineMinutes(rawHalfDayMinutes, workStartMinutes)
    : (workStartMinutes != null && workEndMinutes != null
      ? workStartMinutes + Math.round((workEndMinutes - workStartMinutes) / 2)
      : HALF_DAY_CHECKIN_CUTOFF_MINUTES);
  return { workStartMinutes, workEndMinutes, halfDayThresholdSeconds, lateThresholdMinutes, halfDayCutoffMinutes };
};

// Single source of truth for the present/late/half-day decision, used at
// check-in, check-out, auto-checkout, and correction-approval time so the
// four call sites can't drift out of sync with each other.
const deriveAttendanceStatus = ({
  workedSeconds = null,
  checkInMinutes,
  halfDayThresholdSeconds,
  lateThresholdMinutes,
  halfDayCutoffMinutes,
}) => {
  const effectiveHalfDayThresholdSeconds = Number.isFinite(halfDayThresholdSeconds)
    ? halfDayThresholdSeconds
    : HALF_DAY_MINUTES * 60;
  const effectiveLateThresholdMinutes = Number.isFinite(lateThresholdMinutes)
    ? lateThresholdMinutes
    : DEFAULT_WORK_HOUR_START * 60 + DEFAULT_LATE_MINUTES;
  const effectiveHalfDayCutoffMinutes = Number.isFinite(halfDayCutoffMinutes)
    ? halfDayCutoffMinutes
    : HALF_DAY_CHECKIN_CUTOFF_MINUTES;

  const isHalfDayByWorkedSeconds = Number.isFinite(workedSeconds) && workedSeconds <= effectiveHalfDayThresholdSeconds;
  const isHalfDayByCheckIn = checkInMinutes >= effectiveHalfDayCutoffMinutes;
  if (isHalfDayByWorkedSeconds || isHalfDayByCheckIn) return "half_day";
  if (checkInMinutes > effectiveLateThresholdMinutes) return "present_late";
  return "present";
};

// The number of hours credited for a full-day paid leave or holiday — driven
// by the same working-hours-start/end settings as everywhere else (half-day
// threshold, "Today's Calculations"), not weeklyWorkingHours/5, which can
// land on an odd fractional value (e.g. 48/5 = 9.6h = "9h 36m") that doesn't
// match what the company actually configured as a work day.
//
// Unlike a normal worked day, this is NOT reduced by breakDurationMinutes:
// nobody was in the office to take a break, so there's no real break time to
// subtract. Total Time and Working Hours are the same figure here — the full
// configured window (e.g. 9:30-6:30 = 9h) — for both fields.
const computeDailyWorkingSeconds = (workspace, assignedShift = null) => {
  const settings = formatAttendanceSettings(workspace);
  const shift = assignedShift || settings.shifts[0] || null;
  const durationMinutes = getShiftDurationMinutes(shift || {});
  if (durationMinutes > 0) return durationMinutes * 60;
  const weeklyHours = Number(shift?.weeklyWorkingHours ?? settings.weeklyWorkingHours);
  return Math.round((Number.isFinite(weeklyHours) && weeklyHours > 0 ? weeklyHours / 5 : 8) * 3600);
};


const resolveEmployeeShiftAssignment = async (workspace, userId) => {
  const profile = await EmployeeProfile.findOne({ workspaceId: workspace?._id, linkedUserId: userId })
    .select("shiftId")
    .lean()
    .exec();
  const shiftId = String(profile?.shiftId || "").trim();
  const shift = findAttendanceShift(workspace, shiftId);
  return { shiftId, shift, isAssigned: Boolean(shift) };
};

const requireEmployeeShift = async (workspace, userId) => {
  const assignment = await resolveEmployeeShiftAssignment(workspace, userId);
  if (!assignment.shift) {
    throw Object.assign(
      new Error("Your attendance shift is not assigned or is no longer available. Contact your HR manager to add your shift data."),
      { statusCode: 409, code: "ATTENDANCE_SHIFT_REQUIRED" },
    );
  }
  return assignment.shift;
};

const getShiftAttendanceDateKey = (now, timezone, shift) => {
  const todayKey = toDateKey(now, timezone);
  if (!isOvernightShift(shift)) return todayKey;
  const localNow = getZonedDateTimeParts(now, timezone);
  const currentMinutes = localNow.hour * 60 + localNow.minute;
  const endMinutes = parseShiftTimeMinutes(shift?.endTime);
  return endMinutes != null && currentMinutes < endMinutes ? addDaysToDateKey(todayKey, -1) : todayKey;
};

const getShiftTimelineClockMinutes = (value, timezone, shiftStartMinutes, shiftEndMinutes = null, overnight = false) => {
  const local = getZonedDateTimeParts(value, timezone);
  const clockMinutes = local.hour * 60 + local.minute;
  if (!overnight || !Number.isFinite(shiftStartMinutes) || !Number.isFinite(shiftEndMinutes)) return clockMinutes;
  const endClockMinutes = Number(shiftEndMinutes) % (24 * 60);
  return clockMinutes <= endClockMinutes ? clockMinutes + 24 * 60 : clockMinutes;
};

const assertClockInWindow = (workspace, assignedShift, now = new Date()) => {
  const timezone = normalizeTimeZone(workspace?.preferences?.timezone);
  const thresholds = computeAttendanceThresholds(workspace, assignedShift);
  const currentMinutes = getShiftTimelineClockMinutes(
    now,
    timezone,
    thresholds.workStartMinutes,
    thresholds.workEndMinutes,
    isOvernightShift(assignedShift),
  );
  const earliestClockInMinutes = Number(thresholds.workStartMinutes) - 60;
  if (!Number.isFinite(currentMinutes) || !Number.isFinite(earliestClockInMinutes) || currentMinutes < earliestClockInMinutes) {
    throw Object.assign(
      new Error(`Clock-in opens one hour before your assigned ${assignedShift.name} at ${assignedShift.startTime}.`),
      { statusCode: 409, code: "ATTENDANCE_CLOCK_IN_TOO_EARLY" },
    );
  }
};
const findOpenAttendanceRecord = (workspaceId, userId) => Attendance.findOne({
  workspaceId,
  employeeUserId: userId,
  checkInAt: { $ne: null },
  checkOutAt: null,
}).sort({ checkInAt: -1 }).exec();
const decodeGeofenceValue = (value = "") => {
  try {
    return decodeURIComponent(String(value || "").replace(/\+/g, " "));
  } catch {
    return String(value || "");
  }
};

const parseGeofenceCoordinates = (input = "") => {
  const value = String(input || "").trim();
  if (!value) return null;

  const coordinateMatch =
    value.match(/@(-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?)/i) ||
    value.match(/!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/i) ||
    value.match(/!4d(-?\d+(?:\.\d+)?)!3d(-?\d+(?:\.\d+)?)/i) ||
    value.match(/(?:^|[?&/])q=(-?\d+(?:\.\d+)?)%2C(-?\d+(?:\.\d+)?)/i) ||
    value.match(/(?:^|[?&/])q=(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/i) ||
    value.match(/(?:^|[?&/])ll=(-?\d+(?:\.\d+)?)%2C(-?\d+(?:\.\d+)?)/i) ||
    value.match(/(?:^|[?&/])center=(-?\d+(?:\.\d+)?)%2C(-?\d+(?:\.\d+)?)/i) ||
    value.match(/(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)/);

  if (coordinateMatch) {
    const latitude = Number(coordinateMatch[1]);
    const longitude = Number(coordinateMatch[2]);
    if (Number.isFinite(latitude) && Number.isFinite(longitude)) {
      return { latitude, longitude };
    }
  }

  try {
    const url = new URL(value);
    const query = url.searchParams.get("q") || url.searchParams.get("ll") || url.searchParams.get("center");
    if (query) {
      const parts = query.split(",").map((item) => Number(item.trim()));
      if (parts.length >= 2 && parts.every((part) => Number.isFinite(part))) {
        return { latitude: parts[0], longitude: parts[1] };
      }
    }

    const pathMatch = url.href.match(/@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/i);
    if (pathMatch) {
      const latitude = Number(pathMatch[1]);
      const longitude = Number(pathMatch[2]);
      if (Number.isFinite(latitude) && Number.isFinite(longitude)) {
        return { latitude, longitude };
      }
    }
  } catch {
    // ignore invalid URL parsing and fall through
  }

  return null;
};

const extractGeofenceSearchTerm = (input = "") => {
  const value = String(input || "").trim();
  if (!value) return "";

  try {
    const url = new URL(value);
    const query =
      url.searchParams.get("q") ||
      url.searchParams.get("query") ||
      url.searchParams.get("destination") ||
      url.searchParams.get("daddr") ||
      url.searchParams.get("ll") ||
      url.searchParams.get("center");
    if (query) return decodeGeofenceValue(query);

    const pathname = decodeGeofenceValue(url.pathname);
    const packedCoordinateMatch = pathname.match(/!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/i) || pathname.match(/!4d(-?\d+(?:\.\d+)?)!3d(-?\d+(?:\.\d+)?)/i);
    if (packedCoordinateMatch) return `${packedCoordinateMatch[1]},${packedCoordinateMatch[2]}`;

    const placeMatch = pathname.match(/\/place\/([^/]+)/i);
    if (placeMatch?.[1]) return decodeGeofenceValue(placeMatch[1]);

    const searchMatch = pathname.match(/\/search\/([^/]+)/i);
    if (searchMatch?.[1]) return decodeGeofenceValue(searchMatch[1]);

    const dirMatch = pathname.match(/\/dir\/([^/]+)/i);
    if (dirMatch?.[1]) return decodeGeofenceValue(dirMatch[1]);

    const coordinateMatch = pathname.match(/@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/i);
    if (coordinateMatch) return `${coordinateMatch[1]},${coordinateMatch[2]}`;
  } catch {
    // ignore and fall back to raw input
  }

  return value;
};

const buildGeofenceShareUrl = (latitude, longitude) => {
  if (!Number.isFinite(Number(latitude)) || !Number.isFinite(Number(longitude))) return "";
  return `https://www.google.com/maps?q=${latitude},${longitude}`;
};

const buildGeofenceEmbedUrl = (latitude, longitude) => {
  if (!Number.isFinite(Number(latitude)) || !Number.isFinite(Number(longitude))) return "";
  return `https://www.google.com/maps?q=${latitude},${longitude}&output=embed`;
};

const buildGeofenceSearchEmbedUrl = (searchTerm) => {
  const term = String(searchTerm || "").trim();
  if (!term) return "";
  return `https://www.google.com/maps?q=${encodeURIComponent(term)}&output=embed`;
};

export async function resolveAttendanceGeofenceLocation(user, input = {}) {
  const rawValue = String(input?.url || input?.value || "").trim();
  if (!rawValue) {
    const error = new Error("Map URL is required.");
    error.statusCode = 400;
    throw error;
  }

  const directCoordinates = parseGeofenceCoordinates(rawValue);
  if (directCoordinates) {
    return {
      input: rawValue,
      resolvedUrl: rawValue,
      latitude: directCoordinates.latitude,
      longitude: directCoordinates.longitude,
      shareUrl: buildGeofenceShareUrl(directCoordinates.latitude, directCoordinates.longitude),
      embedUrl: buildGeofenceEmbedUrl(directCoordinates.latitude, directCoordinates.longitude),
      source: "coordinates",
    };
  }

  let resolvedUrl = rawValue;
  try {
    const response = await fetch(rawValue, {
      redirect: "follow",
      method: "GET",
    });
    resolvedUrl = response?.url || rawValue;
  } catch {
    resolvedUrl = rawValue;
  }

  const resolvedCoordinates = parseGeofenceCoordinates(resolvedUrl);
  if (resolvedCoordinates) {
    return {
      input: rawValue,
      resolvedUrl,
      latitude: resolvedCoordinates.latitude,
      longitude: resolvedCoordinates.longitude,
      shareUrl: buildGeofenceShareUrl(resolvedCoordinates.latitude, resolvedCoordinates.longitude),
      embedUrl: buildGeofenceEmbedUrl(resolvedCoordinates.latitude, resolvedCoordinates.longitude),
      source: "resolved-url",
    };
  }

  const searchTerm = extractGeofenceSearchTerm(resolvedUrl) || extractGeofenceSearchTerm(rawValue);
  const embedUrl = buildGeofenceSearchEmbedUrl(searchTerm);
  if (!embedUrl) {
    const error = new Error("Unable to resolve map coordinates from the provided link.");
    error.statusCode = 400;
    throw error;
  }

  return {
    input: rawValue,
    resolvedUrl,
    latitude: null,
    longitude: null,
    shareUrl: resolvedUrl,
    embedUrl,
    source: "search",
  };
}

const getDepartmentNamesForMembership = async (membership) => {
  const departmentIds = Array.isArray(membership?.departments)
    ? membership.departments.map((dept) => toId(dept?._id || dept)).filter(Boolean)
    : [];

  if (!departmentIds.length) return [];

  const departments = await Department.find({ _id: { $in: departmentIds } })
    .select("name")
    .lean()
    .exec();

  return departments.map((dept) => dept?.name).filter(Boolean);
};

// Matches both "HR" and "Human Resources"/"Human Resource" spellings, in
// either a role name or a department name.
const isHrLabel = (value = "") => {
  const normalized = normalizeRole(String(value || ""));
  return normalized.includes("hr") || normalized.includes("human_resource");
};

// HR is treated as full-visibility even when the workspace's role naming
// doesn't literally include "hr" (e.g. a plain "Manager"/"Admin" role that's
// simply been assigned to the "HR" department). This mirrors real-world HR
// access, which spans the whole workspace rather than one department.
const hasHrDepartmentAccess = async (membership) => {
  const departmentNames = await getDepartmentNamesForMembership(membership);
  return departmentNames.some((name) => isHrLabel(name));
};

// "hr" is its own band, distinct from "admin" — HR always gets full
// workspace visibility (like owner/super-admin), while a plain admin is
// scoped to whatever department(s) are assigned to them (see
// getManagedDepartmentIds below) — even when HR happens to be one of those
// assigned departments. The department-based HR escalation below only
// applies to roles that aren't already explicitly "admin" (e.g. a plain
// "Manager"/"Employee" role simply assigned to the HR department) — an
// admin's role already decides their band, regardless of which departments
// they're assigned to.
const resolveAttendanceAccessBand = async (membership) => {
  const roleName = getRoleName(membership?.role || "");
  const normalizedRoleName = normalizeRole(roleName);
  if (normalizedRoleName === "founder") return "owner";
  if (normalizedRoleName === "super_admin" || normalizedRoleName === "superadmin") return "super_admin";
  if (isHrLabel(roleName)) return "hr";
  if (normalizedRoleName === "admin" || normalizedRoleName === "admin_manager") return "admin";
  if (await hasHrDepartmentAccess(membership)) return "hr";
  if (normalizedRoleName === "manager") return "manager";
  return "employee";
};

const getManagedDepartmentIds = async (workspaceId, membership, userId) => {
  const roleBand = await resolveAttendanceAccessBand(membership);
  // Founder/owner, super-admin, and HR see the whole workspace — HR
  // attendance oversight spans every department by design. A plain admin
  // and a manager are scoped to whatever department(s) are assigned to
  // them — an admin with no department assigned sees no team attendance.
  if (roleBand === "owner" || roleBand === "super_admin" || roleBand === "hr") {
    return null;
  }

  if (roleBand !== "manager" && roleBand !== "admin") return [];

  const assignedDepartmentIds = Array.isArray(membership?.departments)
    ? membership.departments.map((dept) => toId(dept?._id || dept)).filter(Boolean)
    : [];

  const managedDepartments = await Department.find({
    workspaceId,
    isActive: true,
    $or: [
      { _id: { $in: assignedDepartmentIds.length ? assignedDepartmentIds : [null] } },
      { managerUser: userId },
    ],
  })
    .select("_id")
    .lean()
    .exec();

  return Array.from(
    new Set(
      managedDepartments
        .map((dept) => toId(dept?._id))
        .filter(Boolean),
    ),
  );
};

const getAttendanceRecordStatus = (record) => {
  const checkInAt = record?.checkInAt ? new Date(record.checkInAt) : null;
  const checkOutAt = record?.checkOutAt ? new Date(record.checkOutAt) : null;
  const workedSeconds = Math.max(0, Number(record?.workedSeconds) || 0);
  const activeBreak = Boolean(record?.isActiveBreak);

  if (!checkInAt && !checkOutAt) {
    return getDisplayStatus(record?.status || "absent");
  }

  if (activeBreak) return "On Break";

  if (workedSeconds <= HALF_DAY_MINUTES * 60 && checkOutAt) {
    return "Half Day";
  }

  if (checkInAt) {
    const lateThreshold = new Date(checkInAt);
    lateThreshold.setHours(DEFAULT_WORK_HOUR_START, DEFAULT_LATE_MINUTES, 0, 0);
    if (checkInAt > lateThreshold && !checkOutAt) {
      return "Late";
    }
    if (checkInAt > lateThreshold && checkOutAt) {
      return "Late";
    }
  }

  return "Present";
};

const computeWorkedSeconds = (record, fallbackEnd = null) => {
  const checkInAt = record?.checkInAt ? new Date(record.checkInAt) : null;
  const checkOutAt = record?.checkOutAt ? new Date(record.checkOutAt) : fallbackEnd;
  if (!checkInAt || !checkOutAt) return Math.max(0, Number(record?.workedSeconds) || 0);
  const total = Math.max(0, Math.floor((checkOutAt.getTime() - checkInAt.getTime()) / 1000));
  const breakSeconds = Math.max(0, Number(record?.breakSeconds) || 0);
  return Math.max(0, total - breakSeconds);
};

const formatRecordForFrontend = async (record, membership = null) => {
  const plain = record?.toObject ? record.toObject() : { ...record };
  const timezone = normalizeTimeZone(plain?.timezone);
  const departments = await getDepartmentNamesForMembership(membership || plain?.__membership || {});
  const attendanceDate = plain?.attendanceDate || plain?.dateKey || null;
  // A correction request never pre-empts the actual punch times shown to the
  // user — reviewAttendanceCorrection() writes requestedCheckInAt/OutAt onto
  // checkInAt/checkOutAt directly once HR approves, so by the time approval
  // has happened plain.checkInAt/checkOutAt already reflect it. Substituting
  // the requested time here unconditionally would make a still-pending
  // request look like it had already taken effect.
  const effectiveCheckIn = plain?.checkInAt || null;
  const effectiveCheckOut = plain?.checkOutAt || null;

  // Live calculations: while a record is in progress (checked in but not yet
  // checked out) total time and break time are computed against "now" so the
  // UI can show running totals instead of stale zeros.
  const checkInDate = effectiveCheckIn ? new Date(effectiveCheckIn) : null;
  const checkOutDate = effectiveCheckOut ? new Date(effectiveCheckOut) : null;
  const now = new Date();
  const isInProgress = Boolean(checkInDate && !checkOutDate);
  const totalEnd = checkOutDate || (isInProgress ? now : null);

  let totalSeconds = 0;
  if (checkInDate && totalEnd) {
    totalSeconds = Math.max(0, Math.floor((totalEnd.getTime() - checkInDate.getTime()) / 1000));
  } else {
    totalSeconds = Math.max(0, Number(plain?.workedSeconds) || 0);
  }

  let breakSeconds = Math.max(0, Number(plain?.breakSeconds) || 0);
  if (isInProgress && plain?.isActiveBreak && plain?.activeBreakStartedAt) {
    breakSeconds += Math.max(0, Math.floor((now.getTime() - new Date(plain.activeBreakStartedAt).getTime()) / 1000));
  }

  const computedWorkedSeconds = Math.max(0, totalSeconds - breakSeconds);

  const employeeRole = membership
    ? getRoleName(membership?.role || "")
    : (plain?.roleLabel || "");

  return {
    recordId: toId(plain?._id),
    id: toId(plain?._id),
    userId: toId(plain?.employeeUserId),
    employeeName: plain?.employeeName || "",
    employeeId: plain?.employeeId || (membership?.employeeId || ""),
    shiftId: plain?.shiftId || "",
    shiftName: plain?.shiftName || "",
    employeeRole,
    department: resolveDepartmentDisplayLabel(
      employeeRole,
      departments.length ? departments : [plain?.department?.name || plain?.departmentLabel].filter(Boolean),
    ),
    date: plain?.dateKey || toDateLabel(attendanceDate),
    checkIn: toTimeLabel(effectiveCheckIn, timezone),
    checkOut: toTimeLabel(effectiveCheckOut, timezone),
    status: getStatusLabel(plain?.status || "absent"),
    source: plain?.mode || "office",
    checkInLocation: formatLocationLabel(plain?.checkInLatitude, plain?.checkInLongitude, plain?.checkInDistanceMeters),
    checkOutLocation: formatLocationLabel(plain?.checkOutLatitude, plain?.checkOutLongitude, plain?.checkOutDistanceMeters),
    checkInSelfie: plain?.checkInSelfieUrl || "",
    checkOutSelfie: plain?.checkOutSelfieUrl || "",
    punchSelfies: Array.isArray(plain?.punchSelfies)
      ? plain.punchSelfies.map((entry) => ({
        action: entry?.action || "",
        url: entry?.url || "",
        uploadedAt: entry?.uploadedAt ? toTimeLabel(entry.uploadedAt, timezone) : "",
      }))
      : [],
    workingHours: formatDuration(computedWorkedSeconds),
    totalHours: Number((computedWorkedSeconds / 3600).toFixed(2)),
    overtime: Number((Math.max(0, computedWorkedSeconds - Math.max(0, Number(plain?.expectedWorkSeconds) || 8 * 3600)) / 3600).toFixed(2)),
    checkInAt: effectiveCheckIn ? new Date(effectiveCheckIn).toISOString() : null,
    checkOutAt: effectiveCheckOut ? new Date(effectiveCheckOut).toISOString() : null,
    isInProgress,
    isActiveBreak: Boolean(plain?.isActiveBreak),
    activeBreakStartedAt: plain?.activeBreakStartedAt ? new Date(plain.activeBreakStartedAt).toISOString() : null,
    totalSeconds,
    breakSeconds,
    workedSeconds: computedWorkedSeconds,
    totalTime: formatDuration(totalSeconds),
    breakTime: formatDuration(breakSeconds),
    isPresent: Boolean(plain?.checkInAt || plain?.checkOutAt),
    isLate: getDisplayStatus(plain?.status || "") === "Present Late" || getStatusLabel(plain?.status || "") === "late",
    isEarlyDeparture: false,
    lateMinutes: 0,
    earlyMinutes: 0,
    breaks: Array.isArray(plain?.breakLogs)
      ? plain.breakLogs.map((entry) => {
        const breakStartDate = entry?.startAt ? new Date(entry.startAt) : null;
        const isActiveBreakEntry = isInProgress && Boolean(entry?.startAt) && !entry?.endAt;
        const breakEndDate = entry?.endAt ? new Date(entry.endAt) : null;
        let breakDurationSeconds = Math.max(0, Number(entry?.durationSeconds) || 0);
        if (isActiveBreakEntry && breakStartDate) {
          breakDurationSeconds = Math.max(0, Math.floor((now.getTime() - breakStartDate.getTime()) / 1000));
        }
        return {
          startTime: toTimeLabel(entry?.startAt, timezone),
          endTime: toTimeLabel(breakEndDate || (isActiveBreakEntry ? now : null), timezone),
          startAt: breakStartDate ? breakStartDate.toISOString() : null,
          endAt: breakEndDate ? breakEndDate.toISOString() : null,
          duration: Math.round(breakDurationSeconds / 60),
          type: "break",
        };
      })
      : [],
    // The auto-checkout sweep closes forgotten clock-outs so reports/payroll
    // never see a day stuck open, but the employee still owes the real time —
    // flag it until they file a correction (cleared the moment one exists,
    // pending or decided, so the prompt doesn't nag after they've acted).
    needsClockOutConfirmation: Boolean(plain?.autoCheckoutAt && !plain?.correctionRequest),
    correction: plain?.correctionRequest
      ? {
        requestedAt: plain.correctionRequest.requestedAt || "",
        status: plain.correctionRequest.status || "pending",
        reason: plain.correctionRequest.reason || "",
        type: "correction",
        // Only label a field "requested" when the employee actually asked to
        // change it — falling back to the current value here would make an
        // untouched field look like a fresh request for the same time.
        originalCheckIn: toTimeLabel(plain.correctionRequest.originalCheckInAt || plain.checkInAt, timezone),
        originalCheckOut: toTimeLabel(plain.correctionRequest.originalCheckOutAt || plain.checkOutAt, timezone),
        requestedCheckIn: toTimeLabel(plain.correctionRequest.requestedCheckInAt, timezone),
        requestedCheckOut: toTimeLabel(plain.correctionRequest.requestedCheckOutAt, timezone),
        breaks: Array.isArray(plain.correctionRequest.requestedBreaks)
          ? plain.correctionRequest.requestedBreaks.map((adjustment) => ({
            breakIndex: adjustment?.breakIndex ?? 0,
            originalStart: toTimeLabel(adjustment?.originalStartAt, timezone),
            originalEnd: toTimeLabel(adjustment?.originalEndAt, timezone),
            requestedStart: toTimeLabel(adjustment?.requestedStartAt, timezone),
            requestedEnd: toTimeLabel(adjustment?.requestedEndAt, timezone),
          }))
          : [],
        actionedBy: plain.correctionRequest.reviewedByName || "",
        rejectionReason: plain.correctionRequest.reviewedReason || "",
      }
      : null,
  };
};

const buildAttendanceDateMap = (records = []) => {
  const map = new Map();
  for (const record of records) {
    const key = String(record?.dateKey || toDateKey(record?.attendanceDate || new Date()));
    map.set(key, record);
  }
  return map;
};

const getMonthDateKeys = (monthKey = "") => {
  const { start, end, monthKey: normalizedMonthKey } = toMonthBounds(monthKey);
  const keys = [];
  const cursor = new Date(start);
  while (cursor <= end) {
    keys.push(cursor.toISOString().slice(0, 10));
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return { keys, start, end, monthKey: normalizedMonthKey };
};

const buildStats = (rows = []) => {
  const present = rows.filter((row) => row.status === "present").length;
  const absent = rows.filter((row) => row.status === "absent" || row.status === "sunday_off").length;
  const late = rows.filter((row) => row.status === "late").length;
  const halfDay = rows.filter((row) => row.status === "half-day").length;
  const workingDays = rows.filter((row) => row.status !== "sunday_off" && row.status !== "upcoming").length;
  const total = rows.length;
  return {
    present,
    absent,
    late,
    halfDay,
    total,
    workingDays,
    attendancePercentage: workingDays > 0 ? Math.round((present / workingDays) * 100) : 0,
  };
};

const buildMonthlyRowsForMember = async (memberUserId, employeeName, departmentName, monthKey, workspaceId, visibleMembership = null, todayKey = null) => {
  const { keys } = getMonthDateKeys(monthKey);
  const [start, end] = [keys[0], keys[keys.length - 1]];
  const records = await Attendance.find({
    workspaceId,
    employeeUserId: memberUserId,
    dateKey: { $gte: start, $lte: end },
  })
    .sort({ dateKey: 1, createdAt: 1 })
    .lean()
    .exec();

  const recordMap = buildAttendanceDateMap(records);
  const employeeRole = visibleMembership ? getRoleName(visibleMembership?.role || "") : "";
  const employeeIdFromMembership = visibleMembership?.employeeId || "";
  const rows = [];
  for (const dateKey of keys) {
    const existing = recordMap.get(dateKey);
    if (existing) {
      rows.push({
        ...(await formatRecordForFrontend(existing, visibleMembership)),
        employeeName: employeeName || existing.employeeName || "",
        department: departmentName || existing.department?.name || "General",
      });
      continue;
    }

    // A day that hasn't happened yet was never "absent" — give it a neutral
    // placeholder instead of painting the rest of the month red.
    if (todayKey && dateKey > todayKey) {
      rows.push({
        recordId: `upcoming-${memberUserId}-${dateKey}`,
        id: `upcoming-${memberUserId}-${dateKey}`,
        userId: toId(memberUserId),
        employeeName: employeeName || "",
        employeeId: employeeIdFromMembership,
        employeeRole,
        department: departmentName || "General",
        date: dateKey,
        checkIn: "",
        checkOut: "",
        status: "upcoming",
        source: "office",
        checkInLocation: "",
        checkOutLocation: "",
        checkInSelfie: "",
        checkOutSelfie: "",
        workingHours: "--",
        totalHours: 0,
        overtime: 0,
        isPresent: false,
        isLate: false,
        isEarlyDeparture: false,
        lateMinutes: 0,
        earlyMinutes: 0,
        breaks: [],
        correction: null,
      });
      continue;
    }

    const date = new Date(`${dateKey}T12:00:00.000Z`);
    rows.push({
      recordId: `absent-${memberUserId}-${dateKey}`,
      id: `absent-${memberUserId}-${dateKey}`,
      userId: toId(memberUserId),
      employeeName: employeeName || "",
      employeeId: employeeIdFromMembership,
      employeeRole,
      department: departmentName || "General",
      date: dateKey,
      checkIn: "",
      checkOut: "",
      status: date.getUTCDay() === 0 ? "sunday_off" : "absent",
      source: "office",
      checkInLocation: "",
      checkOutLocation: "",
      checkInSelfie: "",
      checkOutSelfie: "",
      workingHours: "--",
      totalHours: 0,
      overtime: 0,
      isPresent: false,
      isLate: false,
      isEarlyDeparture: false,
      lateMinutes: 0,
      earlyMinutes: 0,
      breaks: [],
      correction: null,
    });
  }

  return rows;
};

// Mirrors buildMonthlyRowsForMember for staff with no login account (e.g.
// housekeeping) — same row shape, sourced by employeeProfileId instead of
// employeeUserId.
const buildMonthlyRowsForEmployeeProfile = async (employeeProfileId, employeeName, departmentName, monthKey, workspace, todayKey = null, shiftId = "") => {
  const workspaceId = workspace._id;
  const { keys } = getMonthDateKeys(monthKey);
  const [start, end] = [keys[0], keys[keys.length - 1]];
  const records = await Attendance.find({
    workspaceId,
    employeeProfileId,
    dateKey: { $gte: start, $lte: end },
  })
    .sort({ dateKey: 1, createdAt: 1 })
    .lean()
    .exec();

  const shift = findAttendanceShift(workspace, String(shiftId || "").trim());
  const dailyWorkingSeconds = computeDailyWorkingSeconds(workspace, shift);

  const approvedLeaves = await LeaveRequest.find({
    workspaceId,
    requesterEmployeeProfileId: employeeProfileId,
    status: "approved",
    startDate: { $lte: new Date(`${end}T23:59:59.999Z`) },
    endDate: { $gte: new Date(`${start}T00:00:00.000Z`) },
  })
    .select("leaveMode startDate endDate")
    .lean()
    .exec();
  const leaveByDateKey = new Map();
  for (const leave of approvedLeaves) {
    if (String(leave.leaveMode || "full_day") !== "full_day") continue;
    const leaveStartKey = (leave.startDate ? new Date(leave.startDate) : new Date()).toISOString().slice(0, 10);
    const leaveEndKey = (leave.endDate ? new Date(leave.endDate) : new Date(leaveStartKey)).toISOString().slice(0, 10);
    const from = leaveStartKey < start ? start : leaveStartKey;
    const to = leaveEndKey > end ? end : leaveEndKey;
    const cursor = new Date(`${from}T12:00:00.000Z`);
    const last = new Date(`${to}T12:00:00.000Z`);
    while (cursor <= last) {
      const key = cursor.toISOString().slice(0, 10);
      if (!leaveByDateKey.has(key)) leaveByDateKey.set(key, leave);
      cursor.setUTCDate(cursor.getUTCDate() + 1);
    }
  }

  const recordMap = buildAttendanceDateMap(records);
  const profileId = toId(employeeProfileId);
  const rows = [];
  for (const dateKey of keys) {
    const existing = recordMap.get(dateKey);
    if (existing) {
      rows.push({
        ...(await formatRecordForFrontend(existing, null)),
        userId: profileId,
        employeeName: employeeName || existing.employeeName || "",
        employeeRole: "Housekeeping",
        department: departmentName || "Administration",
      });
      continue;
    }

    if (leaveByDateKey.has(dateKey)) {
      rows.push({
        recordId: `leave-${profileId}-${dateKey}`,
        id: `leave-${profileId}-${dateKey}`,
        userId: profileId,
        employeeName: employeeName || "",
        employeeId: "",
        employeeRole: "Housekeeping",
        department: departmentName || "Administration",
        date: dateKey,
        checkIn: "",
        checkOut: "",
        status: "on_leave",
        source: "system",
        checkInLocation: "",
        checkOutLocation: "",
        checkInSelfie: "",
        checkOutSelfie: "",
        workingHours: formatDuration(dailyWorkingSeconds),
        totalHours: Number((dailyWorkingSeconds / 3600).toFixed(2)),
        overtime: 0,
        isPresent: true,
        isLate: false,
        isEarlyDeparture: false,
        lateMinutes: 0,
        earlyMinutes: 0,
        breaks: [],
        correction: null,
      });
      continue;
    }

    if (todayKey && dateKey > todayKey) {
      rows.push({
        recordId: `upcoming-${profileId}-${dateKey}`,
        id: `upcoming-${profileId}-${dateKey}`,
        userId: profileId,
        employeeName: employeeName || "",
        employeeId: "",
        employeeRole: "Housekeeping",
        department: departmentName || "Administration",
        date: dateKey,
        checkIn: "",
        checkOut: "",
        status: "upcoming",
        source: "office",
        checkInLocation: "",
        checkOutLocation: "",
        checkInSelfie: "",
        checkOutSelfie: "",
        workingHours: "--",
        totalHours: 0,
        overtime: 0,
        isPresent: false,
        isLate: false,
        isEarlyDeparture: false,
        lateMinutes: 0,
        earlyMinutes: 0,
        breaks: [],
        correction: null,
      });
      continue;
    }

    const date = new Date(`${dateKey}T12:00:00.000Z`);
    rows.push({
      recordId: `absent-${profileId}-${dateKey}`,
      id: `absent-${profileId}-${dateKey}`,
      userId: profileId,
      employeeName: employeeName || "",
      employeeId: "",
      employeeRole: "Housekeeping",
      department: departmentName || "Administration",
      date: dateKey,
      checkIn: "",
      checkOut: "",
      status: date.getUTCDay() === 0 ? "sunday_off" : "absent",
      source: "office",
      checkInLocation: "",
      checkOutLocation: "",
      checkInSelfie: "",
      checkOutSelfie: "",
      workingHours: "--",
      totalHours: 0,
      overtime: 0,
      isPresent: false,
      isLate: false,
      isEarlyDeparture: false,
      lateMinutes: 0,
      earlyMinutes: 0,
      breaks: [],
      correction: null,
    });
  }

  return rows;
};

export async function getEmployeeAttendanceHistoryForProfile(actingUserId, employeeProfileId, query = {}) {
  const { workspace } = await getWorkspaceIdFromUser(actingUserId);
  if (!mongoose.isValidObjectId(employeeProfileId)) {
    throw Object.assign(new Error("Invalid employee id."), { statusCode: 400 });
  }
  const profile = await EmployeeProfile.findOne({ _id: employeeProfileId, workspaceId: workspace._id, isHousekeepingStaff: true })
    .populate("departments", "name")
    .lean()
    .exec();
  if (!profile) throw Object.assign(new Error("Employee not found."), { statusCode: 404 });

  const monthKey = query.month;
  const timezone = normalizeTimeZone(workspace?.preferences?.timezone);
  const todayKey = toDateKey(new Date(), timezone);
  const departmentName = (profile.departments || []).map((d) => d?.name).filter(Boolean).join(", ") || "Administration";
  const rows = await buildMonthlyRowsForEmployeeProfile(
    profile._id,
    profile.fullName || "Housekeeping Staff",
    departmentName,
    monthKey,
    workspace,
    todayKey,
    profile.shiftId,
  );

  return {
    employee: {
      userId: toId(profile._id),
      fullName: profile.fullName || "Housekeeping Staff",
      employeeId: profile.employeeId || "",
      role: "Housekeeping",
      department: departmentName,
      departments: (profile.departments || []).map((d) => d?.name).filter(Boolean),
    },
    records: rows,
    stats: { weeklyHours: null },
  };
}

// Admin-initiated correction request on behalf of a login-less employee
// (housekeeping), scoped by employeeProfileId ownership instead of the
// self-identity check requestAttendanceCorrection uses. Same
// correctionRequest shape; reviewAttendanceCorrection (approve/reject) is
// reused unmodified since it looks up by recordId alone.
export async function requestAttendanceCorrectionForProfile(actingUserId, recordId, employeeProfileId, input = {}) {
  const { workspace } = await getWorkspaceIdFromUser(actingUserId);
  if (!mongoose.isValidObjectId(recordId) || !mongoose.isValidObjectId(employeeProfileId)) {
    throw Object.assign(new Error("Invalid id."), { statusCode: 400 });
  }
  const profile = await EmployeeProfile.findOne({ _id: employeeProfileId, workspaceId: workspace._id, isHousekeepingStaff: true })
    .lean()
    .exec();
  if (!profile) throw Object.assign(new Error("Employee not found."), { statusCode: 404 });

  const record = await Attendance.findOne({ _id: recordId, workspaceId: workspace._id, employeeProfileId }).exec();
  if (!record) throw Object.assign(new Error("Attendance record not found."), { statusCode: 404 });

  const joiningDateKey = profile.joiningDate ? new Date(profile.joiningDate).toISOString().slice(0, 10) : "";
  if (joiningDateKey && record.dateKey < joiningDateKey) {
    throw Object.assign(new Error("Cannot request a correction for a date before this employee's joining date."), { statusCode: 400 });
  }

  const reason = String(input?.reason || "").trim();
  if (!reason) throw Object.assign(new Error("A reason is required."), { statusCode: 400 });

  const requestedCheckInAt = input?.requestedCheckIn ? parseWorkspaceDateTime(`${record.dateKey}T${input.requestedCheckIn}`, normalizeTimeZone(workspace?.preferences?.timezone)) : null;
  const requestedCheckOutAt = input?.requestedCheckOut ? parseWorkspaceDateTime(`${record.dateKey}T${input.requestedCheckOut}`, normalizeTimeZone(workspace?.preferences?.timezone)) : null;
  const requestedBreaks = Array.isArray(input?.breaks)
    ? input.breaks.map((b) => ({
      breakIndex: Number(b?.breakIndex ?? 0),
      originalStartAt: record.breakLogs?.[b?.breakIndex]?.startAt || null,
      originalEndAt: record.breakLogs?.[b?.breakIndex]?.endAt || null,
      requestedStartAt: b?.requestedStart ? parseWorkspaceDateTime(`${record.dateKey}T${b.requestedStart}`, normalizeTimeZone(workspace?.preferences?.timezone)) : null,
      requestedEndAt: b?.requestedEnd ? parseWorkspaceDateTime(`${record.dateKey}T${b.requestedEnd}`, normalizeTimeZone(workspace?.preferences?.timezone)) : null,
    }))
    : [];

  record.correctionRequest = {
    originalCheckInAt: record.checkInAt || null,
    originalCheckOutAt: record.checkOutAt || null,
    requestedCheckInAt,
    requestedCheckOutAt,
    requestedBreaks,
    reason,
    status: "pending",
    reviewedByName: "",
    requestedAt: new Date(),
    reviewedAt: null,
    reviewedReason: "",
  };
  await record.save();

  return { attendance: await formatRecordForFrontend(record, null) };
}

const saveSelfie = async (workspaceId, userId, action, file, dateKey) => {
  if (!file) {
    return {
      url: "",
      publicId: "",
      folder: "",
      uploadedAt: null,
      action,
    };
  }

  const safeName = String(file.originalname || `${action}.jpg`)
    .trim()
    .replace(/\s+/g, "-")
    .replace(/[^a-zA-Z0-9._-]/g, "");
  const folder = `attendance/${workspaceId}/${userId}/${dateKey}`;
  const route = `${folder}/${Date.now()}-${action}-${safeName}`;

  let uploaded;
  try {
    uploaded = await uploadFileToS3(route, file);
  } catch (uploadError) {
    console.error("Attendance selfie S3 upload failed:", {
      workspaceId: String(workspaceId || ""),
      userId: String(userId || ""),
      action,
      error: uploadError?.message || uploadError,
    });
    throw Object.assign(new Error("Failed to upload attendance photo. Please try again."), { statusCode: 502 });
  }

  return {
    url: uploaded.url || "",
    publicId: uploaded.id || "",
    folder,
    uploadedAt: new Date(),
    action,
  };
};

const getTodayRecord = async (workspace, user, assignedShift) => {
  const workspaceId = workspace?._id;
  const userId = user?._id;
  const timezone = normalizeTimeZone(workspace?.preferences?.timezone);
  const now = new Date();
  const dateKey = getShiftAttendanceDateKey(now, timezone, assignedShift);
  const attendanceDate = parseWorkspaceDateTime(`${dateKey}T00:00:00`, timezone);
  let record = await Attendance.findOne({ workspaceId, employeeUserId: userId, dateKey }).exec();
  if (!record) {
    const member = await resolveMembershipByWorkspace(workspaceId, userId, "role departments");
    const departmentId = Array.isArray(member?.departments) && member.departments.length > 0 ? member.departments[0]?._id || member.departments[0] : null;
    const departmentName = Array.isArray(member?.departments) && member.departments.length > 0 ? String(member.departments[0]?.name || "") : "";
    const roleName = getRoleName(member?.role || "");
    const { workStartMinutes, workEndMinutes, halfDayThresholdSeconds, lateThresholdMinutes, halfDayCutoffMinutes } = computeAttendanceThresholds(workspace, assignedShift);
    const durationMinutes = getShiftDurationMinutes(assignedShift);
    const expectedWorkSeconds = Math.max(0, durationMinutes - Number(assignedShift?.breakDurationMinutes || 0)) * 60;
    const employeeName = String(user?.name || user?.email || "Employee").trim();
    record = await Attendance.create({
      workspaceId, ownerId: workspace.owner, employeeUserId: userId, employeeName, employeeRole: member?.role || "",
      department: departmentId || null, attendanceDate, dateKey, timezone, mode: "office", status: "absent",
      checkInAt: null, checkOutAt: null, workStartMinutes, halfDayThresholdSeconds, lateThresholdMinutes, halfDayCutoffMinutes,
      shiftId: assignedShift.id, shiftName: assignedShift.name, shiftStartMinutes: workStartMinutes, shiftEndMinutes: workEndMinutes,
      expectedWorkSeconds, isOvernightShift: isOvernightShift(assignedShift),
      punchSelfies: [], isActiveBreak: false, activeBreakStartedAt: null, breakSeconds: 0, workedSeconds: 0, breakLogs: [],
      correctionRequest: null, reviewedReason: "", departmentLabel: departmentName, roleLabel: roleName,
    });
  }
  return record;
};

const recalculateAfterCorrection = (record) => {
  const checkInAt = record.checkInAt ? new Date(record.checkInAt) : null;
  const checkOutAt = record.checkOutAt ? new Date(record.checkOutAt) : null;
  if (!checkInAt || !checkOutAt) return;
  const grossSeconds = Math.max(0, Math.floor((checkOutAt.getTime() - checkInAt.getTime()) / 1000));
  const breakSeconds = Math.max(0, Number(record.breakSeconds) || 0);
  record.workedSeconds = Math.max(0, grossSeconds - breakSeconds);

  const checkInMinutes = getShiftTimelineClockMinutes(checkInAt, normalizeTimeZone(record.timezone), record.workStartMinutes, record.shiftEndMinutes, record.isOvernightShift);
  record.status = deriveAttendanceStatus({
    workedSeconds: record.workedSeconds,
    checkInMinutes,
    halfDayThresholdSeconds: record.halfDayThresholdSeconds,
    lateThresholdMinutes: record.lateThresholdMinutes,
    halfDayCutoffMinutes: record.halfDayCutoffMinutes,
  });
};

const canManageTeamAttendance = async (membership) => {
  const band = await resolveAttendanceAccessBand(membership);
  return band === "owner" || band === "super_admin" || band === "hr" || band === "admin" || band === "manager";
};

// Block clock-in when the user has an approved leave covering today. Full-day
// leaves block all day; half-day leaves block only during the affected
// session so the user can still clock in for the other half.
const assertNotOnHoliday = async (workspace, assignedShift = null) => {
  const timezone = normalizeTimeZone(workspace?.preferences?.timezone);
  const todayKey = assignedShift
    ? getShiftAttendanceDateKey(new Date(), timezone, assignedShift)
    : toDateKey(new Date(), timezone);
  const holiday = await Holiday.findOne({
    workspaceId: workspace._id,
    dateKey: todayKey,
    isActive: true,
    $or: [{ entryKind: "holiday" }, { entryKind: { $exists: false } }],
  })
    .select("name type")
    .lean()
    .exec();
  if (!holiday) return;
  const holidayLabel = holiday.type === "public" ? "Public Holiday" : "Company Holiday";
  throw Object.assign(
    new Error(`${holidayLabel}: ${holiday.name}. Clock-in is disabled today.`),
    { statusCode: 409 },
  );
};
const assertNotOnLeave = async (workspace, user, assignedShift) => {
  const timezone = normalizeTimeZone(workspace?.preferences?.timezone);
  const todayKey = getShiftAttendanceDateKey(new Date(), timezone, assignedShift);
  const approvedLeave = await findApprovedLeaveOnDate(workspace._id, user._id, todayKey);
  if (!approvedLeave) return;

  const mode = String(approvedLeave.leaveMode || "full_day");
  const dailyHours = computeDailyWorkingSeconds(workspace, assignedShift) / 3600;
  const leaveHours = Number(approvedLeave.leaveHours || 0);

  const isFullDayLeave = mode === "full_day" || (mode === "hours" && leaveHours >= dailyHours - 0.001);

  if (isFullDayLeave) {
    throw Object.assign(
      new Error(
        `You are on approved ${approvedLeave.leaveType} leave (${approvedLeave.leaveCode}) today, so clock-in is disabled until it ends.`,
      ),
      { statusCode: 409 },
    );
  }

  if (mode === "half_day" && approvedLeave.halfDaySession) {
    const thresholds = computeAttendanceThresholds(workspace, assignedShift);
    const minutes = getShiftTimelineClockMinutes(new Date(), timezone, thresholds.workStartMinutes, thresholds.workEndMinutes, isOvernightShift(assignedShift));
    const currentSession = minutes < thresholds.halfDayCutoffMinutes ? "morning" : "evening";
    if (approvedLeave.halfDaySession === currentSession) {
      throw Object.assign(
        new Error(
          `You are on approved ${approvedLeave.halfDaySession} leave (${approvedLeave.leaveCode}) right now. Please clock in during your ${currentSession === "morning" ? "evening" : "morning"} session.`,
        ),
        { statusCode: 409 },
      );
    }
  }
};

export async function checkInAttendance(userId, input = {}, selfieFile = null) {
  const { workspace, membership, user } = await getWorkspaceIdFromUser(userId);
  if (!isAttendanceConfigured(workspace)) {
    throw Object.assign(
      new Error("Attendance is not set up for this workspace yet. Ask HR to configure working hours and the geofence in Attendance Settings."),
      { statusCode: 400 },
    );
  }
  const assignedShift = await requireEmployeeShift(workspace, user._id);
  assertClockInWindow(workspace, assignedShift);
  await assertNotOnHoliday(workspace, assignedShift);
  await assertNotOnLeave(workspace, user, assignedShift);
  const geofenceResult = assertWithinAttendanceGeofence(workspace, input, "check-in");
  const record = await getTodayRecord(workspace, user, assignedShift);

  if (record.checkInAt && !record.checkOutAt) {
    const error = new Error("You are already checked in.");
    error.statusCode = 409;
    throw error;
  }

  // The server timestamp is authoritative. Its absolute UTC instant is safe on
  // Vercel; workspace-local calendar calculations use the saved IANA timezone.
  const now = new Date();
  const timezone = normalizeTimeZone(workspace?.preferences?.timezone);
  const selfie = await saveSelfie(workspace._id, user._id, "check_in", selfieFile, record.dateKey);

  record.employeeName = user.name || record.employeeName || user.email || "Employee";
  record.employeeRole = membership?.role || record.employeeRole || "";
  if (!record.department && Array.isArray(membership?.departments) && membership.departments.length > 0) {
    record.department = membership.departments[0]?._id || membership.departments[0] || null;
  }
  record.checkInAt = now;
  record.checkOutAt = null;
  record.checkInSelfieUrl = selfie.url;
  record.checkInSelfiePublicId = selfie.publicId;
  record.checkInSelfieFolder = selfie.folder;
  record.checkInSelfieUploadedAt = selfie.uploadedAt;
  record.checkInLatitude = geofenceResult.latitude;
  record.checkInLongitude = geofenceResult.longitude;
  record.checkInDistanceMeters = geofenceResult.distance;
  record.punchSelfies = Array.isArray(record.punchSelfies) ? record.punchSelfies : [];
  record.punchSelfies.push(selfie);
  record.isActiveBreak = false;
  record.activeBreakStartedAt = null;
  record.breakSeconds = 0;
  record.workedSeconds = 0;
  record.breakLogs = [];
  record.timezone = timezone;
  if (
    !Number.isFinite(record.workStartMinutes)
    || !Number.isFinite(record.halfDayThresholdSeconds)
    || !Number.isFinite(record.lateThresholdMinutes)
    || !Number.isFinite(record.halfDayCutoffMinutes)
  ) {
    const thresholds = computeAttendanceThresholds(workspace, assignedShift);
    record.workStartMinutes = thresholds.workStartMinutes;
    record.halfDayThresholdSeconds = thresholds.halfDayThresholdSeconds;
    record.lateThresholdMinutes = thresholds.lateThresholdMinutes;
    record.halfDayCutoffMinutes = thresholds.halfDayCutoffMinutes;
  }
  const checkInMinutes = getShiftTimelineClockMinutes(now, timezone, record.workStartMinutes, record.shiftEndMinutes, record.isOvernightShift);
  record.status = deriveAttendanceStatus({
    checkInMinutes,
    halfDayThresholdSeconds: record.halfDayThresholdSeconds,
    lateThresholdMinutes: record.lateThresholdMinutes,
    halfDayCutoffMinutes: record.halfDayCutoffMinutes,
  });
  await record.save();

  return {
    attendance: await formatRecordForFrontend(record, membership),
  };
}

export async function getAttendanceGeofence(userId) {
  const { workspace, membership } = await getWorkspaceIdFromUser(userId);
  return {
    geofence: formatGeofence(workspace),
    canEdit: canManageAttendanceGeofence(membership),
  };
}

export async function updateAttendanceGeofence(userId, input = {}) {
  const { workspace, membership, user } = await getWorkspaceIdFromUser(userId);
  if (!canManageAttendanceGeofence(membership)) {
    const error = new Error("You do not have permission to update the attendance geofence.");
    error.statusCode = 403;
    throw error;
  }

  const next = sanitizeGeofenceInput(input);
  const nextGeofence = {
    enabled: true,
    latitude: next.latitude,
    longitude: next.longitude,
    radiusMeters: next.radiusMeters,
    updatedAt: new Date(),
    updatedBy: user._id,
  };

  await Workspace.findByIdAndUpdate(
    workspace._id,
    { $set: { attendanceGeofence: nextGeofence } },
    { new: true, runValidators: true },
  ).exec();

  return {
    geofence: formatGeofence({ attendanceGeofence: nextGeofence }),
  };
}

export async function getAttendanceSettings(userId) {
  const { workspace, membership, user } = await getWorkspaceIdFromUser(userId);
  const assignment = await resolveEmployeeShiftAssignment(workspace, user._id);
  const workspaceConfigured = isAttendanceConfigured(workspace);
  return {
    settings: formatAttendanceSettings(workspace),
    canEdit: canManageAttendanceGeofence(membership),
    workspaceConfigured,
    isConfigured: workspaceConfigured && assignment.isAssigned,
    shiftAssignment: {
      shiftId: assignment.shiftId,
      shift: assignment.shift,
      isAssigned: assignment.isAssigned,
      isLocked: !assignment.isAssigned,
      message: assignment.isAssigned ? "" : "Your attendance shift is not assigned. Contact your HR manager to add your shift data.",
    },
  };
}

export async function updateAttendanceSettings(userId, input = {}) {
  const { workspace, membership, user } = await getWorkspaceIdFromUser(userId);
  if (!canManageAttendanceGeofence(membership)) {
    const error = new Error("You do not have permission to update attendance settings.");
    error.statusCode = 403;
    throw error;
  }

  const next = sanitizeAttendanceSettingsInput(input);
  const nextSettings = {
    ...next,
    updatedAt: new Date(),
    updatedBy: user._id,
  };

  await Workspace.findByIdAndUpdate(
    workspace._id,
    { $set: { attendanceSettings: nextSettings } },
    { new: true, runValidators: true },
  ).exec();

  const nextWorkspace = { ...workspace, attendanceSettings: nextSettings };
  return {
    settings: formatAttendanceSettings(nextWorkspace),
    isConfigured: isAttendanceConfigured(nextWorkspace),
  };
}

export async function checkOutAttendance(userId, input = {}, selfieFile = null) {
  const { workspace, membership, user } = await getWorkspaceIdFromUser(userId);
  const geofenceResult = assertWithinAttendanceGeofence(workspace, input, "check-out");
  const record = await findOpenAttendanceRecord(workspace._id, user._id);

  if (!record?.checkInAt) {
    const error = new Error("You must check in before checking out.");
    error.statusCode = 400;
    throw error;
  }

  if (record.checkOutAt) {
    const error = new Error("You are already checked out.");
    error.statusCode = 409;
    throw error;
  }

  const now = new Date();
  const selfie = await saveSelfie(workspace._id, user._id, "check_out", selfieFile, record.dateKey);

  if (record.isActiveBreak && record.activeBreakStartedAt) {
    const seconds = Math.max(0, Math.floor((now.getTime() - new Date(record.activeBreakStartedAt).getTime()) / 1000));
    const latestBreak = Array.isArray(record.breakLogs) ? record.breakLogs[record.breakLogs.length - 1] : null;
    if (latestBreak && !latestBreak.endAt) {
      latestBreak.endAt = now;
      latestBreak.durationSeconds = seconds;
    }
    record.breakSeconds = Math.max(0, Number(record.breakSeconds) + seconds);
    record.isActiveBreak = false;
    record.activeBreakStartedAt = null;
  }

  record.checkOutAt = now;
  record.checkOutSelfieUrl = selfie.url;
  record.checkOutSelfiePublicId = selfie.publicId;
  record.checkOutSelfieFolder = selfie.folder;
  record.checkOutSelfieUploadedAt = selfie.uploadedAt;
  record.checkOutLatitude = geofenceResult.latitude;
  record.checkOutLongitude = geofenceResult.longitude;
  record.checkOutDistanceMeters = geofenceResult.distance;
  record.punchSelfies = Array.isArray(record.punchSelfies) ? record.punchSelfies : [];
  record.punchSelfies.push(selfie);

  const workedSeconds = computeWorkedSeconds(record, now);
  record.workedSeconds = workedSeconds;

  const checkInMinutes = getShiftTimelineClockMinutes(record.checkInAt, normalizeTimeZone(record.timezone), record.workStartMinutes, record.shiftEndMinutes, record.isOvernightShift);

  record.status = deriveAttendanceStatus({
    workedSeconds,
    checkInMinutes,
    halfDayThresholdSeconds: record.halfDayThresholdSeconds,
    lateThresholdMinutes: record.lateThresholdMinutes,
    halfDayCutoffMinutes: record.halfDayCutoffMinutes,
  });

  await record.save();

  return {
    attendance: await formatRecordForFrontend(record, membership),
  };
}

const addDaysToDateKey = (dateKey, days) => {
  const [year, month, day] = String(dateKey || "").split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
};

// Day-shift employees who forget to clock out are closed at 12:00 AM
// workspace-local time. Overnight shifts are closed at their configured shift
// end (for example 9:00 AM) so the full night shift stays on one attendance
// record. Employees can then file a correction request if the recorded time
// needs HR/admin/manager review.
export async function runAttendanceAutoCheckoutSweep() {
  const now = new Date();
  const openRecords = await Attendance.find({
    checkInAt: { $ne: null },
    checkOutAt: null,
  }).exec();

  for (const record of openRecords) {
    const timezone = normalizeTimeZone(record.timezone);
    const snapshotEndMinutes = Number(record.shiftEndMinutes);
    let autoCheckoutMoment;
    if (record.isOvernightShift && Number.isFinite(snapshotEndMinutes)) {
      const dayOffset = Math.floor(snapshotEndMinutes / (24 * 60));
      const endClockMinutes = ((snapshotEndMinutes % (24 * 60)) + (24 * 60)) % (24 * 60);
      const endDateKey = addDaysToDateKey(record.dateKey, dayOffset);
      const endTime = `${String(Math.floor(endClockMinutes / 60)).padStart(2, "0")}:${String(endClockMinutes % 60).padStart(2, "0")}:00`;
      autoCheckoutMoment = parseWorkspaceDateTime(`${endDateKey}T${endTime}`, timezone);
    } else {
      const nextDateKey = addDaysToDateKey(record.dateKey, 1);
      autoCheckoutMoment = parseWorkspaceDateTime(`${nextDateKey}T00:00:00`, timezone);
    }
    if (Number.isNaN(autoCheckoutMoment.getTime()) || now < autoCheckoutMoment) continue;

    if (record.isActiveBreak && record.activeBreakStartedAt) {
      const seconds = Math.max(0, Math.floor((autoCheckoutMoment.getTime() - new Date(record.activeBreakStartedAt).getTime()) / 1000));
      const latestBreak = Array.isArray(record.breakLogs) ? record.breakLogs[record.breakLogs.length - 1] : null;
      if (latestBreak && !latestBreak.endAt) {
        latestBreak.endAt = autoCheckoutMoment;
        latestBreak.durationSeconds = seconds;
      }
      record.breakSeconds = Math.max(0, Number(record.breakSeconds) + seconds);
      record.isActiveBreak = false;
      record.activeBreakStartedAt = null;
    }

    record.checkOutAt = autoCheckoutMoment;
    record.autoCheckoutAt = autoCheckoutMoment;

    const workedSeconds = computeWorkedSeconds(record, autoCheckoutMoment);
    record.workedSeconds = workedSeconds;

    const checkInMinutes = getShiftTimelineClockMinutes(record.checkInAt, timezone, record.workStartMinutes, record.shiftEndMinutes, record.isOvernightShift);

    record.status = deriveAttendanceStatus({
      workedSeconds,
      checkInMinutes,
      halfDayThresholdSeconds: record.halfDayThresholdSeconds,
      lateThresholdMinutes: record.lateThresholdMinutes,
      halfDayCutoffMinutes: record.halfDayCutoffMinutes,
    });

    try {
      await record.save();
    } catch (err) {
      console.error(`Attendance auto-checkout failed for record ${record._id}:`, err?.message || err);
    }
  }
}

const AUTO_CHECKOUT_SWEEP_INTERVAL_MS = 5 * 60 * 1000;

/**
 * Sweeps for attendance records left open past their forgotten-clock-out
 * cutoff. Runs inside the long-lived Express process; safe to call once at
 * startup after MongoDB is connected.
 */
export const startAttendanceAutoCheckoutScheduler = () => {
  const tick = () => {
    runAttendanceAutoCheckoutSweep().catch((err) => {
      console.error("Attendance auto-checkout sweep failed:", err?.message || err);
    });
  };

  tick();
  const timer = setInterval(tick, AUTO_CHECKOUT_SWEEP_INTERVAL_MS);
  timer.unref?.();
  return timer;
};

export async function startBreakAttendance(userId, selfieFile = null) {
  const { workspace, membership, user } = await getWorkspaceIdFromUser(userId);
  const record = await findOpenAttendanceRecord(workspace._id, user._id);

  if (!record?.checkInAt || record.checkOutAt) {
    const error = new Error("You must be checked in to start break.");
    error.statusCode = 400;
    throw error;
  }

  if (record.isActiveBreak) {
    const error = new Error("Break is already active.");
    error.statusCode = 409;
    throw error;
  }

  const now = new Date();
  record.isActiveBreak = true;
  record.activeBreakStartedAt = now;
  record.status = "on_break";
  record.breakLogs = Array.isArray(record.breakLogs) ? record.breakLogs : [];
  record.breakLogs.push({
    startAt: now,
    endAt: null,
    durationSeconds: 0,
  });

  if (selfieFile) {
    const selfie = await saveSelfie(workspace._id, user._id, "break_start", selfieFile, record.dateKey);
    record.punchSelfies = Array.isArray(record.punchSelfies) ? record.punchSelfies : [];
    record.punchSelfies.push(selfie);
  }

  await record.save();

  return {
    attendance: await formatRecordForFrontend(record, membership),
  };
}

export async function endBreakAttendance(userId, selfieFile = null) {
  const { workspace, membership, user } = await getWorkspaceIdFromUser(userId);
  const record = await findOpenAttendanceRecord(workspace._id, user._id);

  if (!record?.isActiveBreak || !record.activeBreakStartedAt) {
    const error = new Error("No active break found.");
    error.statusCode = 400;
    throw error;
  }

  const now = new Date();
  const seconds = Math.max(0, Math.floor((now.getTime() - new Date(record.activeBreakStartedAt).getTime()) / 1000));
  const latestBreak = Array.isArray(record.breakLogs) ? record.breakLogs[record.breakLogs.length - 1] : null;
  if (latestBreak && !latestBreak.endAt) {
    latestBreak.endAt = now;
    latestBreak.durationSeconds = seconds;
  }

  record.breakSeconds = Math.max(0, Number(record.breakSeconds) + seconds);
  record.isActiveBreak = false;
  record.activeBreakStartedAt = null;
  record.status = record.checkInAt ? "present" : "absent";

  if (selfieFile) {
    const selfie = await saveSelfie(workspace._id, user._id, "break_end", selfieFile, record.dateKey);
    record.punchSelfies = Array.isArray(record.punchSelfies) ? record.punchSelfies : [];
    record.punchSelfies.push(selfie);
  }

  await record.save();

  return {
    attendance: await formatRecordForFrontend(record, membership),
  };
}

// ---------------------------------------------------------------------------
// Proxy attendance — for employees onboarded with no login account (e.g.
// housekeeping staff). An admin marks the punch on their behalf, so there's
// no geofence/selfie capture or shift-window enforcement (those exist to
// verify the EMPLOYEE's own device/location, which doesn't apply here). The
// same Attendance collection and dateKey convention are used so the record
// shows up alongside self-service attendance in shared HR reporting later.
// ---------------------------------------------------------------------------

const getWorkspaceAndProfile = async (employeeProfileId, workspaceId) => {
  if (!mongoose.isValidObjectId(employeeProfileId)) {
    throw Object.assign(new Error("Invalid employee id."), { statusCode: 400 });
  }
  const workspace = await Workspace.findById(workspaceId).lean().exec();
  if (!workspace) throw Object.assign(new Error("Workspace not found."), { statusCode: 404 });
  const profile = await EmployeeProfile.findOne({ _id: employeeProfileId, workspaceId: workspace._id }).exec();
  if (!profile) throw Object.assign(new Error("Employee profile not found."), { statusCode: 404 });
  return { workspace, profile };
};

const getOrCreateTodayProfileRecord = async (workspace, profile) => {
  const timezone = normalizeTimeZone(workspace?.preferences?.timezone);
  const shift = findAttendanceShift(workspace, String(profile.shiftId || "").trim());
  const now = new Date();
  const dateKey = getShiftAttendanceDateKey(now, timezone, shift);
  const attendanceDate = parseWorkspaceDateTime(`${dateKey}T00:00:00`, timezone);

  let record = await Attendance.findOne({ workspaceId: workspace._id, employeeProfileId: profile._id, dateKey }).exec();
  if (!record) {
    const { workStartMinutes, workEndMinutes, halfDayThresholdSeconds, lateThresholdMinutes, halfDayCutoffMinutes } = computeAttendanceThresholds(workspace, shift);
    const durationMinutes = getShiftDurationMinutes(shift);
    const expectedWorkSeconds = Math.max(0, durationMinutes - Number(shift?.breakDurationMinutes || 0)) * 60;
    record = await Attendance.create({
      workspaceId: workspace._id,
      ownerId: workspace.owner,
      employeeProfileId: profile._id,
      employeeName: profile.fullName || "Employee",
      employeeRole: profile.workspaceRole || null,
      department: Array.isArray(profile.departments) && profile.departments.length > 0 ? profile.departments[0] : null,
      attendanceDate,
      dateKey,
      timezone,
      mode: "office",
      status: "absent",
      workStartMinutes,
      halfDayThresholdSeconds,
      lateThresholdMinutes,
      halfDayCutoffMinutes,
      shiftId: shift?.id || "",
      shiftName: shift?.name || "",
      shiftStartMinutes: workStartMinutes,
      shiftEndMinutes: workEndMinutes,
      expectedWorkSeconds,
      isOvernightShift: isOvernightShift(shift),
      isActiveBreak: false,
      activeBreakStartedAt: null,
      breakSeconds: 0,
      workedSeconds: 0,
      breakLogs: [],
      punchSelfies: [],
    });
  }
  return record;
};

const formatProfileAttendanceRecord = (record) => {
  const plain = record?.toObject ? record.toObject() : { ...record };
  const checkInDate = plain.checkInAt ? new Date(plain.checkInAt) : null;
  const checkOutDate = plain.checkOutAt ? new Date(plain.checkOutAt) : null;
  const now = new Date();
  const isInProgress = Boolean(checkInDate && !checkOutDate);
  const totalEnd = checkOutDate || (isInProgress ? now : null);
  let totalSeconds = checkInDate && totalEnd
    ? Math.max(0, Math.floor((totalEnd.getTime() - checkInDate.getTime()) / 1000))
    : Math.max(0, Number(plain.workedSeconds) || 0);
  let breakSeconds = Math.max(0, Number(plain.breakSeconds) || 0);
  if (plain.isActiveBreak && plain.activeBreakStartedAt) {
    breakSeconds += Math.max(0, Math.floor((now.getTime() - new Date(plain.activeBreakStartedAt).getTime()) / 1000));
  }
  return {
    id: String(plain._id),
    employeeProfileId: String(plain.employeeProfileId || ""),
    dateKey: plain.dateKey,
    status: plain.status,
    checkInAt: plain.checkInAt || null,
    checkOutAt: plain.checkOutAt || null,
    isActiveBreak: Boolean(plain.isActiveBreak),
    breakLogs: plain.breakLogs || [],
    workedSeconds: Math.max(0, totalSeconds - breakSeconds),
    breakSeconds,
  };
};

export async function checkInAttendanceForProfile(employeeProfileId, workspaceId, markedByUserId) {
  const { workspace, profile } = await getWorkspaceAndProfile(employeeProfileId, workspaceId);
  const record = await getOrCreateTodayProfileRecord(workspace, profile);
  if (record.checkInAt && !record.checkOutAt) {
    throw Object.assign(new Error("This employee is already checked in."), { statusCode: 409 });
  }
  const now = new Date();
  const timezone = normalizeTimeZone(workspace?.preferences?.timezone);
  record.checkInAt = now;
  record.checkOutAt = null;
  record.isActiveBreak = false;
  record.activeBreakStartedAt = null;
  record.breakSeconds = 0;
  record.workedSeconds = 0;
  record.breakLogs = [];
  if (
    !Number.isFinite(record.workStartMinutes)
    || !Number.isFinite(record.halfDayThresholdSeconds)
    || !Number.isFinite(record.lateThresholdMinutes)
    || !Number.isFinite(record.halfDayCutoffMinutes)
  ) {
    const shift = findAttendanceShift(workspace, String(profile.shiftId || "").trim());
    const thresholds = computeAttendanceThresholds(workspace, shift);
    record.workStartMinutes = thresholds.workStartMinutes;
    record.shiftEndMinutes = thresholds.workEndMinutes;
    record.halfDayThresholdSeconds = thresholds.halfDayThresholdSeconds;
    record.lateThresholdMinutes = thresholds.lateThresholdMinutes;
    record.halfDayCutoffMinutes = thresholds.halfDayCutoffMinutes;
  }
  const checkInMinutes = getShiftTimelineClockMinutes(now, timezone, record.workStartMinutes, record.shiftEndMinutes, record.isOvernightShift);
  record.status = deriveAttendanceStatus({
    checkInMinutes,
    halfDayThresholdSeconds: record.halfDayThresholdSeconds,
    lateThresholdMinutes: record.lateThresholdMinutes,
    halfDayCutoffMinutes: record.halfDayCutoffMinutes,
  });
  record.markedByUserId = markedByUserId || null;
  await record.save();
  return { attendance: formatProfileAttendanceRecord(record) };
}

export async function startBreakAttendanceForProfile(employeeProfileId, workspaceId, markedByUserId) {
  const { workspace, profile } = await getWorkspaceAndProfile(employeeProfileId, workspaceId);
  const record = await getOrCreateTodayProfileRecord(workspace, profile);
  if (!record.checkInAt || record.checkOutAt) {
    throw Object.assign(new Error("This employee is not currently checked in."), { statusCode: 400 });
  }
  if (record.isActiveBreak) {
    throw Object.assign(new Error("A break is already in progress."), { statusCode: 409 });
  }
  record.isActiveBreak = true;
  record.activeBreakStartedAt = new Date();
  record.breakLogs = Array.isArray(record.breakLogs) ? record.breakLogs : [];
  record.breakLogs.push({ startAt: record.activeBreakStartedAt, endAt: null, durationSeconds: 0 });
  record.status = "on_break";
  record.markedByUserId = markedByUserId || null;
  await record.save();
  return { attendance: formatProfileAttendanceRecord(record) };
}

export async function endBreakAttendanceForProfile(employeeProfileId, workspaceId, markedByUserId) {
  const { workspace, profile } = await getWorkspaceAndProfile(employeeProfileId, workspaceId);
  const record = await getOrCreateTodayProfileRecord(workspace, profile);
  if (!record.isActiveBreak || !record.activeBreakStartedAt) {
    throw Object.assign(new Error("No active break found."), { statusCode: 400 });
  }
  const now = new Date();
  const seconds = Math.max(0, Math.floor((now.getTime() - new Date(record.activeBreakStartedAt).getTime()) / 1000));
  const latestBreak = Array.isArray(record.breakLogs) ? record.breakLogs[record.breakLogs.length - 1] : null;
  if (latestBreak && !latestBreak.endAt) {
    latestBreak.endAt = now;
    latestBreak.durationSeconds = seconds;
  }
  record.breakSeconds = Math.max(0, Number(record.breakSeconds) + seconds);
  record.isActiveBreak = false;
  record.activeBreakStartedAt = null;
  if (record.checkInAt) {
    const checkInMinutes = getShiftTimelineClockMinutes(record.checkInAt, normalizeTimeZone(record.timezone), record.workStartMinutes, record.shiftEndMinutes, record.isOvernightShift);
    record.status = deriveAttendanceStatus({
      checkInMinutes,
      halfDayThresholdSeconds: record.halfDayThresholdSeconds,
      lateThresholdMinutes: record.lateThresholdMinutes,
      halfDayCutoffMinutes: record.halfDayCutoffMinutes,
    });
  } else {
    record.status = "absent";
  }
  record.markedByUserId = markedByUserId || null;
  await record.save();
  return { attendance: formatProfileAttendanceRecord(record) };
}

export async function checkOutAttendanceForProfile(employeeProfileId, workspaceId, markedByUserId) {
  const { workspace, profile } = await getWorkspaceAndProfile(employeeProfileId, workspaceId);
  const record = await getOrCreateTodayProfileRecord(workspace, profile);
  if (!record.checkInAt || record.checkOutAt) {
    throw Object.assign(new Error("This employee is not currently checked in."), { statusCode: 400 });
  }
  const now = new Date();
  if (record.isActiveBreak && record.activeBreakStartedAt) {
    const seconds = Math.max(0, Math.floor((now.getTime() - new Date(record.activeBreakStartedAt).getTime()) / 1000));
    const latestBreak = record.breakLogs[record.breakLogs.length - 1];
    if (latestBreak && !latestBreak.endAt) {
      latestBreak.endAt = now;
      latestBreak.durationSeconds = seconds;
    }
    record.breakSeconds = Math.max(0, Number(record.breakSeconds) + seconds);
    record.isActiveBreak = false;
    record.activeBreakStartedAt = null;
  }
  record.checkOutAt = now;
  const workedSeconds = computeWorkedSeconds(record, now);
  record.workedSeconds = workedSeconds;
  const checkInMinutes = getShiftTimelineClockMinutes(record.checkInAt, normalizeTimeZone(record.timezone), record.workStartMinutes, record.shiftEndMinutes, record.isOvernightShift);
  record.status = deriveAttendanceStatus({
    workedSeconds,
    checkInMinutes,
    halfDayThresholdSeconds: record.halfDayThresholdSeconds,
    lateThresholdMinutes: record.lateThresholdMinutes,
    halfDayCutoffMinutes: record.halfDayCutoffMinutes,
  });
  record.markedByUserId = markedByUserId || null;
  await record.save();
  return { attendance: formatProfileAttendanceRecord(record) };
}

export async function getTodayAttendanceForProfile(employeeProfileId, workspaceId) {
  const { workspace, profile } = await getWorkspaceAndProfile(employeeProfileId, workspaceId);
  const record = await getOrCreateTodayProfileRecord(workspace, profile);
  return { attendance: formatProfileAttendanceRecord(record) };
}

const getWeekDateKeys = (referenceDate, timezone, weekStartsOn = "monday") => {
  const todayKey = getZonedDateKey(referenceDate, timezone);
  const [year, month, day] = todayKey.split("-").map(Number);
  const anchor = new Date(Date.UTC(year, month - 1, day));
  const jsDay = anchor.getUTCDay(); // 0=Sun..6=Sat
  const startOffset = weekStartsOn === "sunday" ? jsDay : (jsDay === 0 ? 6 : jsDay - 1);
  const keys = [];
  for (let i = -startOffset; i <= 6 - startOffset; i += 1) {
    const cursor = new Date(anchor);
    cursor.setUTCDate(cursor.getUTCDate() + i);
    keys.push(cursor.toISOString().slice(0, 10));
  }
  return { keys, todayKey };
};

const getWeeklyHoursSummary = async (workspace, userId, timezone) => {
  const assignment = await resolveEmployeeShiftAssignment(workspace, userId);
  const weekStartsOn = workspace?.preferences?.weekStartsOn === "sunday" ? "sunday" : "monday";
  const { keys, todayKey } = getWeekDateKeys(new Date(), timezone, weekStartsOn);
  const records = await Attendance.find({
    workspaceId: workspace._id,
    employeeUserId: userId,
    dateKey: { $gte: keys[0], $lte: keys[keys.length - 1] },
  })
    .select("dateKey workedSeconds breakSeconds checkInAt checkOutAt isActiveBreak activeBreakStartedAt")
    .lean()
    .exec();

  let workedSeconds = records.reduce((sum, record) => sum + Math.max(0, Number(record?.workedSeconds) || 0), 0);

  const todayRecord = records.find((record) => record.dateKey === todayKey);
  if (todayRecord?.checkInAt && !todayRecord?.checkOutAt) {
    const now = new Date();
    const elapsedSeconds = Math.max(0, Math.floor((now.getTime() - new Date(todayRecord.checkInAt).getTime()) / 1000));
    const activeBreakSeconds = todayRecord.isActiveBreak && todayRecord.activeBreakStartedAt
      ? Math.max(0, Math.floor((now.getTime() - new Date(todayRecord.activeBreakStartedAt).getTime()) / 1000))
      : 0;
    const savedBreakSeconds = Math.max(0, Number(todayRecord.breakSeconds) || 0);
    workedSeconds += Math.max(0, elapsedSeconds - savedBreakSeconds - activeBreakSeconds);
  }

  const settings = formatAttendanceSettings(workspace);
  return {
    workedHours: Number((workedSeconds / 3600).toFixed(1)),
    targetHours: assignment.shift?.weeklyWorkingHours ?? settings.weeklyWorkingHours,
  };
};

export async function getMyAttendanceHistory(userId, query = {}) {
  const { workspace, membership, user } = await getWorkspaceIdFromUser(userId, query.workspaceId);
  const timezone = normalizeTimeZone(workspace?.preferences?.timezone);
  const assignment = await resolveEmployeeShiftAssignment(workspace, user._id);
  const todayKey = toDateKey(new Date(), timezone);
  const { keys } = getMonthDateKeys(query.month);
  const records = await Attendance.find({
    workspaceId: workspace._id,
    employeeUserId: user._id,
    dateKey: { $gte: keys[0], $lte: keys[keys.length - 1] },
  })
    .sort({ dateKey: 1, createdAt: 1 })
    .lean()
    .exec();

  const recordMap = buildAttendanceDateMap(records);
  const myRoleName = getRoleName(membership?.role || "");
  const myDepartmentLabel = resolveDepartmentDisplayLabel(
    myRoleName,
    await getDepartmentNamesForMembership(membership),
  );

  const approvedLeaves = await LeaveRequest.find({
    workspaceId: workspace._id,
    requesterUserId: user._id,
    status: "approved",
    startDate: { $lte: new Date(`${keys[keys.length - 1]}T23:59:59.999Z`) },
    endDate: { $gte: new Date(`${keys[0]}T00:00:00.000Z`) },
  })
    .select("leaveCode leaveType leaveMode leaveHours halfDaySession startDate endDate")
    .lean()
    .exec();
  const holidays = await Holiday.find({
    workspaceId: workspace._id,
    isActive: true,
    dateKey: { $gte: keys[0], $lte: keys[keys.length - 1] },
    $or: [{ entryKind: "holiday" }, { entryKind: { $exists: false } }],
  })
    .select("name description dateKey type source")
    .lean()
    .exec();
  const holidayByDateKey = new Map(holidays.map((holiday) => [holiday.dateKey, holiday]));
  const dailyWorkingSeconds = computeDailyWorkingSeconds(workspace, assignment.shift);
  // Only a leave that covers the whole shift blocks the day outright — a
  // half-day or hour-based leave under the full shift length still leaves
  // working hours open, so it must not get the all-day "on_leave" status.
  const isLeaveFullDay = (leave: any): boolean => {
    if (!leave) return false;
    const mode = String(leave.leaveMode || "full_day");
    if (mode === "full_day") return true;
    if (mode === "hours") {
      const leaveHours = Number(leave.leaveHours || 0);
      return leaveHours >= dailyWorkingSeconds / 3600 - 0.001;
    }
    return false;
  };
  const leaveByDateKey = new Map();
  for (const leave of approvedLeaves) {
    const startKey = (leave.startDate ? new Date(leave.startDate) : new Date()).toISOString().slice(0, 10);
    const endKey = (leave.endDate ? new Date(leave.endDate) : new Date(startKey)).toISOString().slice(0, 10);
    const from = startKey < keys[0] ? keys[0] : startKey;
    const to = endKey > keys[keys.length - 1] ? keys[keys.length - 1] : endKey;
    const cursor = new Date(`${from}T12:00:00.000Z`);
    const last = new Date(`${to}T12:00:00.000Z`);
    while (cursor <= last) {
      const key = cursor.toISOString().slice(0, 10);
      if (!leaveByDateKey.has(key)) leaveByDateKey.set(key, leave);
      cursor.setUTCDate(cursor.getUTCDate() + 1);
    }
  }

  const rows = [];
  for (const dateKey of keys) {
    const existing = recordMap.get(dateKey);
    const activeLeave = leaveByDateKey.get(dateKey) || null;
    const activeHoliday = holidayByDateKey.get(dateKey) || null;
    if (activeHoliday) {
      rows.push({
        recordId: `holiday-${user._id}-${dateKey}`,
        id: `holiday-${user._id}-${dateKey}`,
        userId: toId(user._id),
        employeeName: user.name || "",
        employeeId: "",
        employeeRole: myRoleName,
        department: myDepartmentLabel,
        date: dateKey,
        checkIn: "",
        checkOut: "",
        status: "holiday",
        source: "system",
        checkInLocation: "",
        checkOutLocation: "",
        checkInSelfie: "",
        checkOutSelfie: "",
        workingHours: formatDuration(dailyWorkingSeconds),
        totalHours: Number((dailyWorkingSeconds / 3600).toFixed(2)),
        overtime: 0,
        isPresent: true,
        isLate: false,
        isEarlyDeparture: false,
        lateMinutes: 0,
        earlyMinutes: 0,
        breaks: [],
        correction: null,
        activeHoliday,
        activeLeave: null,
      });
      continue;
    }
    const isFullDayLeave = isLeaveFullDay(activeLeave);
    if (isFullDayLeave) {
      rows.push({
        recordId: `leave-${user._id}-${dateKey}`,
        id: `leave-${user._id}-${dateKey}`,
        userId: toId(user._id),
        employeeName: user.name || "",
        employeeId: "",
        employeeRole: myRoleName,
        department: myDepartmentLabel,
        date: dateKey,
        checkIn: "",
        checkOut: "",
        status: "on_leave",
        source: "system",
        checkInLocation: "",
        checkOutLocation: "",
        checkInSelfie: "",
        checkOutSelfie: "",
        workingHours: formatDuration(dailyWorkingSeconds),
        totalHours: Number((dailyWorkingSeconds / 3600).toFixed(2)),
        overtime: 0,
        isPresent: true,
        isLate: false,
        isEarlyDeparture: false,
        lateMinutes: 0,
        earlyMinutes: 0,
        breaks: [],
        correction: null,
        activeLeave,
        activeHoliday: null,
      });
      continue;
    }
    if (existing) {
      rows.push({
        ...(await formatRecordForFrontend(existing, membership)),
        activeLeave,
      });
      continue;
    }
    // A day that hasn't happened yet was never "absent" — that label only
    // makes sense in hindsight. Give it a neutral placeholder instead so the
    // month view/calendar don't paint the rest of the month red.
    if (dateKey > todayKey) {
      rows.push({
        recordId: `upcoming-${user._id}-${dateKey}`,
        id: `upcoming-${user._id}-${dateKey}`,
        userId: toId(user._id),
        employeeName: user.name || "",
        employeeId: "",
        employeeRole: myRoleName,
        department: myDepartmentLabel,
        date: dateKey,
        checkIn: "",
        checkOut: "",
        status: "upcoming",
        source: "office",
        checkInLocation: "",
        checkOutLocation: "",
        checkInSelfie: "",
        checkOutSelfie: "",
        workingHours: "--",
        totalHours: 0,
        overtime: 0,
        isPresent: false,
        isLate: false,
        isEarlyDeparture: false,
        lateMinutes: 0,
        earlyMinutes: 0,
        breaks: [],
        correction: null,
        activeLeave: null,
      });
      continue;
    }
    const date = new Date(`${dateKey}T12:00:00.000Z`);
    // A partial (half-day/hour-based) leave with no clock-in yet still has
    // working hours open today — only a full-day leave takes over the status.
    const isOnLeave = isLeaveFullDay(activeLeave);
    rows.push({
      recordId: isOnLeave ? `leave-${user._id}-${dateKey}` : `absent-${user._id}-${dateKey}`,
      id: isOnLeave ? `leave-${user._id}-${dateKey}` : `absent-${user._id}-${dateKey}`,
      userId: toId(user._id),
      employeeName: user.name || "",
      employeeId: "",
      employeeRole: myRoleName,
      department: myDepartmentLabel,
      date: dateKey,
      checkIn: "",
      checkOut: "",
      status: isOnLeave ? "on_leave" : date.getUTCDay() === 0 ? "sunday_off" : "absent",
      source: "office",
      checkInLocation: "",
      checkOutLocation: "",
      checkInSelfie: "",
      checkOutSelfie: "",
      workingHours: "--",
      totalHours: 0,
      overtime: 0,
      isPresent: false,
      isLate: false,
      isEarlyDeparture: false,
      lateMinutes: 0,
      earlyMinutes: 0,
      breaks: [],
      correction: null,
      activeLeave,
    });
  }

  const weeklyHours = await getWeeklyHoursSummary(workspace, user._id, timezone);

  return {
    records: rows,
    stats: { ...buildStats(rows), weeklyHours },
  };
}

export async function getTeamAttendanceSnapshot(userId, query = {}) {
  const { workspace, membership, user } = await getWorkspaceIdFromUser(userId, query.workspaceId);
  const visibleRoleBand = await resolveAttendanceAccessBand(membership);
  const timezone = normalizeTimeZone(workspace?.preferences?.timezone);
  const todayKey = toDateKey(new Date(), timezone);

  const isDateKey = (value) => /^\d{4}-\d{2}-\d{2}$/.test(String(value || "").trim());
  const explicitFrom = isDateKey(query.from) ? String(query.from).trim() : null;
  const explicitTo = isDateKey(query.to) ? String(query.to).trim() : null;
  const hasExplicitRange = Boolean(explicitFrom || explicitTo);
  const singleDateKey = isDateKey(query.date) ? String(query.date).trim() : null;
  // The day-by-day roster below only ever widens past a single day when the
  // caller explicitly asks for a range — a bare `month` must NOT expand it,
  // since other callers (e.g. the plain "who's in today" snapshot) expect
  // exactly one row per employee.
  let fromKey = explicitFrom || singleDateKey || todayKey;
  let toKey = explicitTo || singleDateKey || fromKey;
  if (fromKey > toKey) [fromKey, toKey] = [toKey, fromKey];

  // A custom range picked in the UI shouldn't be able to make this endpoint
  // generate an unbounded number of member x day roster rows below.
  const MAX_RANGE_DAYS = 366;
  const rangeDayCount = Math.floor(
    (new Date(`${toKey}T00:00:00Z`).getTime() - new Date(`${fromKey}T00:00:00Z`).getTime()) / 86400000,
  ) + 1;
  if (rangeDayCount > MAX_RANGE_DAYS) {
    const capped = new Date(`${fromKey}T00:00:00Z`);
    capped.setUTCDate(capped.getUTCDate() + MAX_RANGE_DAYS - 1);
    toKey = capped.toISOString().slice(0, 10);
  }

  const dateKeysInRange = [];
  {
    const cursor = new Date(`${fromKey}T00:00:00Z`);
    const last = new Date(`${toKey}T00:00:00Z`);
    while (cursor <= last) {
      dateKeysInRange.push(cursor.toISOString().slice(0, 10));
      cursor.setUTCDate(cursor.getUTCDate() + 1);
    }
  }

  // Kept for backward-compatible output fields (`date`/`month`) — callers
  // that only care about a single day still get sensible values.
  const requestedDateKey = fromKey;
  const { keys } = getMonthDateKeys(query.month || requestedDateKey.slice(0, 7));
  const managedDepartmentIds = await getManagedDepartmentIds(workspace._id, membership, user._id);

  const memberFilter = {
    workspace: workspace._id,
    isActive: true,
  };
  const members = await WorkspaceMember.find(memberFilter)
    .populate("user", "name email")
    .populate("departments")
    .populate("role")
    .lean()
    .exec();

  const visibleMembers = members.filter((member) => {
    // Everyone else uses "My Attendance" for their own record; the founder
    // has no one above them to monitor it, so they still see their own row
    // here.
    if (toId(member?.user?._id) === toId(user._id) && visibleRoleBand !== "owner") return false;
    if (managedDepartmentIds === null) return true;
    if (managedDepartmentIds.length === 0) return false;
    const memberDeptIds = Array.isArray(member?.departments)
      ? member.departments.map((dept) => toId(dept?._id || dept)).filter(Boolean)
      : [];
    return memberDeptIds.some((deptId) => managedDepartmentIds.includes(deptId));
  });
  const uniqueVisibleMembers = Array.from(
    new Map(
      visibleMembers
        .filter((member) => toId(member?.user?._id))
        .map((member) => [toId(member.user._id), member]),
    ).values(),
  );

  const memberIds = uniqueVisibleMembers
    .filter((m) => toId(m?._id))
    .map((m) => toId(m._id));
  const employeeProfiles = await EmployeeProfile.find({
    workspaceId: workspace._id,
    linkedWorkspaceMemberId: { $in: memberIds },
  })
    .select("employeeId linkedWorkspaceMemberId linkedUserId shiftId")
    .lean()
    .exec();
  const employeeIdByMemberId = new Map(
    employeeProfiles
      .filter((ep) => ep.linkedWorkspaceMemberId)
      .map((ep) => [toId(ep.linkedWorkspaceMemberId), ep.employeeId || ""]),
  );
  const employeeIdByUserId = new Map(
    employeeProfiles
      .filter((ep) => ep.linkedUserId)
      .map((ep) => [toId(ep.linkedUserId), ep.employeeId || ""]),
  );

  const shiftIdByUserId = new Map(
    employeeProfiles.filter((ep) => ep.linkedUserId).map((ep) => [toId(ep.linkedUserId), String(ep.shiftId || "")]),
  );
  const shiftIdByMemberId = new Map(
    employeeProfiles.filter((ep) => ep.linkedWorkspaceMemberId).map((ep) => [toId(ep.linkedWorkspaceMemberId), String(ep.shiftId || "")]),
  );
  const memberUserIds = uniqueVisibleMembers.map((m) => m.user._id);
  const memberByUserId = new Map(uniqueVisibleMembers.map((m) => [toId(m.user._id), m]));

  // Roster: a live "who's in" snapshot across the requested range (today by
  // default), one row per visible member per day in range — not a per-day
  // log for the whole month regardless of what was asked for, which used to
  // bury today's handful of real punches under a wall of "absent"
  // placeholders for every other day (including future ones).
  const rangeRecords = memberUserIds.length
    ? await Attendance.find({
      workspaceId: workspace._id,
      employeeUserId: { $in: memberUserIds },
      dateKey: { $gte: fromKey, $lte: toKey },
    }).lean().exec()
    : [];
  const recordByUserAndDate = new Map(
    rangeRecords.map((r) => [`${toId(r.employeeUserId)}:${r.dateKey}`, r]),
  );
  const approvedLeaves = memberUserIds.length
    ? await LeaveRequest.find({
      workspaceId: workspace._id,
      requesterUserId: { $in: memberUserIds },
      status: "approved",
      startDate: { $lte: new Date(`${toKey}T23:59:59.999Z`) },
      endDate: { $gte: new Date(`${fromKey}T00:00:00.000Z`) },
    })
      .select("leaveCode leaveType leaveMode leaveHours halfDaySession requesterUserId startDate endDate")
      .lean()
      .exec()
    : [];
  // Per (member, day) leave lookup, mirroring getMyAttendanceHistory's
  // day-expansion of each leave's [startDate, endDate] span.
  const leaveByUserAndDate = new Map();
  for (const leave of approvedLeaves) {
    const leaveUserId = toId(leave.requesterUserId);
    const startKey = (leave.startDate ? new Date(leave.startDate) : new Date()).toISOString().slice(0, 10);
    const endKey = (leave.endDate ? new Date(leave.endDate) : new Date(startKey)).toISOString().slice(0, 10);
    const spanFrom = startKey < fromKey ? fromKey : startKey;
    const spanTo = endKey > toKey ? toKey : endKey;
    const cursor = new Date(`${spanFrom}T12:00:00.000Z`);
    const last = new Date(`${spanTo}T12:00:00.000Z`);
    while (cursor <= last) {
      leaveByUserAndDate.set(`${leaveUserId}:${cursor.toISOString().slice(0, 10)}`, leave);
      cursor.setUTCDate(cursor.getUTCDate() + 1);
    }
  }

  const holidays = await Holiday.find({
    workspaceId: workspace._id,
    isActive: true,
    dateKey: { $gte: fromKey, $lte: toKey },
    $or: [{ entryKind: "holiday" }, { entryKind: { $exists: false } }],
  })
    .select("name description dateKey type source")
    .lean()
    .exec();
  const holidayByDateKey = new Map(holidays.map((holiday) => [holiday.dateKey, holiday]));

  const rows = [];
  for (const member of uniqueVisibleMembers) {
    const memberDepartmentName = resolveDepartmentDisplayLabel(
      getRoleName(member?.role || ""),
      Array.isArray(member?.departments) ? member.departments.map((dept) => dept?.name) : [],
    );
    const empId = employeeIdByMemberId.get(toId(member._id)) || employeeIdByUserId.get(toId(member.user?._id)) || "";
    const memberUserId = toId(member.user._id);
    const memberShiftId = shiftIdByUserId.get(memberUserId) || shiftIdByMemberId.get(toId(member._id)) || "";
    const memberShift = findAttendanceShift(workspace, memberShiftId);
    const dailyWorkingSeconds = computeDailyWorkingSeconds(workspace, memberShift);

    for (const dateKey of dateKeysInRange) {
      const dateIsSunday = new Date(`${dateKey}T12:00:00.000Z`).getUTCDay() === 0;
      const dateIsFuture = dateKey > todayKey;
      const existing = recordByUserAndDate.get(`${memberUserId}:${dateKey}`);
      const activeLeave = leaveByUserAndDate.get(`${memberUserId}:${dateKey}`) || null;
      const activeHoliday = holidayByDateKey.get(dateKey) || null;
      const isFullDayLeave = activeLeave && String(activeLeave.leaveMode || "full_day") === "full_day";
      if (activeHoliday || isFullDayLeave) {
        const creditedStatus = activeHoliday ? "holiday" : "on_leave";
        rows.push({
          recordId: `${creditedStatus}-${member.user._id}-${dateKey}`,
          id: `${creditedStatus}-${member.user._id}-${dateKey}`,
          userId: memberUserId,
          employeeName: member.user.name || member.user.email || "Unknown",
          employeeEmail: member.user.email || "",
          employeeId: empId,
          shiftId: memberShift?.id || "",
          shiftName: memberShift?.name || "Not assigned",
          employeeRole: getRoleName(member?.role || ""),
          department: memberDepartmentName,
          date: dateKey,
          checkIn: "",
          checkOut: "",
          status: creditedStatus,
          source: "system",
          checkInLocation: "",
          checkOutLocation: "",
          checkInSelfie: "",
          checkOutSelfie: "",
          workingHours: formatDuration(dailyWorkingSeconds),
          totalHours: Number((dailyWorkingSeconds / 3600).toFixed(2)),
          overtime: 0,
          isPresent: true,
          isLate: false,
          isEarlyDeparture: false,
          lateMinutes: 0,
          earlyMinutes: 0,
          breaks: [],
          correction: null,
          activeLeave: activeHoliday ? null : activeLeave,
          activeHoliday,
        });
        continue;
      }
      if (existing) {
        rows.push({
          // department is already resolved above from populated, in-memory
          // membership data — skip formatRecordForFrontend's own (DB-backed)
          // department lookup since its result gets overwritten below anyway.
          ...(await formatRecordForFrontend(existing, { ...member, employeeId: empId, departments: [] })),
          employeeName: member.user.name || member.user.email || "Unknown",
          employeeEmail: member.user.email || "",
          shiftId: existing.shiftId || memberShift?.id || "",
          shiftName: existing.shiftName || memberShift?.name || "Not assigned",
          department: memberDepartmentName,
          activeLeave,
        });
        continue;
      }
      const leavePlaceholder = activeLeave && !dateIsFuture;
      rows.push({
        recordId: leavePlaceholder ? `leave-${member.user._id}-${dateKey}` : `absent-${member.user._id}-${dateKey}`,
        id: leavePlaceholder ? `leave-${member.user._id}-${dateKey}` : `absent-${member.user._id}-${dateKey}`,
        userId: memberUserId,
        employeeName: member.user.name || member.user.email || "Unknown",
        employeeEmail: member.user.email || "",
        employeeId: empId,
        shiftId: memberShift?.id || "",
        shiftName: memberShift?.name || "Not assigned",
        employeeRole: getRoleName(member?.role || ""),
        department: memberDepartmentName,
        date: dateKey,
        checkIn: "",
        checkOut: "",
        status: leavePlaceholder ? "on_leave" : dateIsFuture ? "upcoming" : dateIsSunday ? "sunday_off" : "absent",
        source: "office",
        checkInLocation: "",
        checkOutLocation: "",
        checkInSelfie: "",
        checkOutSelfie: "",
        workingHours: "--",
        totalHours: 0,
        overtime: 0,
        isPresent: false,
        isLate: false,
        isEarlyDeparture: false,
        lateMinutes: 0,
        earlyMinutes: 0,
        breaks: [],
        correction: null,
        activeLeave,
      });
    }
  }

  // Housekeeping staff have no WorkspaceMember (no login), so they're
  // structurally invisible to the WorkspaceMember-driven roster above.
  // Append them here, in the same row shape, sourcing their Attendance
  // records by employeeProfileId instead of employeeUserId. Kept simpler
  // than the member loop above (no holiday/leave-credit day override) —
  // a first-cut gap, not a silent omission.
  const housekeepingFilter = { workspaceId: workspace._id, isHousekeepingStaff: true };
  const housekeepingProfiles = await EmployeeProfile.find(housekeepingFilter)
    .populate("departments")
    .select("fullName employeeId departments shiftId")
    .lean()
    .exec();
  const visibleHousekeepingProfiles = housekeepingProfiles.filter((profile) => {
    if (managedDepartmentIds === null) return true;
    if (managedDepartmentIds.length === 0) return false;
    const profileDeptIds = Array.isArray(profile?.departments)
      ? profile.departments.map((dept) => toId(dept?._id || dept)).filter(Boolean)
      : [];
    return profileDeptIds.some((deptId) => managedDepartmentIds.includes(deptId));
  });
  const housekeepingProfileIds = visibleHousekeepingProfiles.map((p) => p._id);
  const housekeepingRangeRecords = housekeepingProfileIds.length
    ? await Attendance.find({
      workspaceId: workspace._id,
      employeeProfileId: { $in: housekeepingProfileIds },
      dateKey: { $gte: fromKey, $lte: toKey },
    }).lean().exec()
    : [];
  const housekeepingRecordByIdAndDate = new Map(
    housekeepingRangeRecords.map((r) => [`${toId(r.employeeProfileId)}:${r.dateKey}`, r]),
  );

  for (const profile of visibleHousekeepingProfiles) {
    const profileId = toId(profile._id);
    const profileDepartmentName = (profile.departments || []).map((d) => d?.name).filter(Boolean).join(", ") || "Administration";
    const profileShift = findAttendanceShift(workspace, String(profile.shiftId || ""));

    for (const dateKey of dateKeysInRange) {
      const dateIsSunday = new Date(`${dateKey}T12:00:00.000Z`).getUTCDay() === 0;
      const dateIsFuture = dateKey > todayKey;
      const existing = housekeepingRecordByIdAndDate.get(`${profileId}:${dateKey}`);
      if (existing) {
        rows.push({
          ...(await formatRecordForFrontend(existing, null)),
          userId: profileId,
          employeeName: profile.fullName || "Housekeeping Staff",
          employeeId: profile.employeeId || "",
          employeeRole: "Housekeeping",
          department: profileDepartmentName,
          shiftId: existing.shiftId || profileShift?.id || "",
          shiftName: existing.shiftName || profileShift?.name || "Not assigned",
          isHousekeepingStaff: true,
        });
        continue;
      }
      rows.push({
        recordId: `absent-${profileId}-${dateKey}`,
        id: `absent-${profileId}-${dateKey}`,
        userId: profileId,
        employeeName: profile.fullName || "Housekeeping Staff",
        employeeEmail: "",
        employeeId: profile.employeeId || "",
        shiftId: profileShift?.id || "",
        shiftName: profileShift?.name || "Not assigned",
        employeeRole: "Housekeeping",
        department: profileDepartmentName,
        date: dateKey,
        checkIn: "",
        checkOut: "",
        status: dateIsFuture ? "upcoming" : dateIsSunday ? "sunday_off" : "absent",
        source: "office",
        checkInLocation: "",
        checkOutLocation: "",
        checkInSelfie: "",
        checkOutSelfie: "",
        workingHours: "--",
        totalHours: 0,
        overtime: 0,
        isPresent: false,
        isLate: false,
        isEarlyDeparture: false,
        lateMinutes: 0,
        earlyMinutes: 0,
        breaks: [],
        correction: null,
        activeLeave: null,
        isHousekeepingStaff: true,
      });
    }
  }

  // Corrections are filtered by when they were *submitted*
  // (correctionRequest.requestedAt), not by the attendance day they're
  // correcting — a request filed today about yesterday's shift is a "today"
  // item for HR's review queue even though the attendance date itself is
  // yesterday. Uses an explicit from/to range when the caller supplied one;
  // otherwise falls back to the whole month containing the roster date.
  const correctionsFromKey = hasExplicitRange ? fromKey : (keys[0] || fromKey);
  const correctionsToKey = hasExplicitRange ? toKey : (keys[keys.length - 1] || toKey);
  const rangeRecordsWithCorrections = memberUserIds.length
    ? await Attendance.find({
      workspaceId: workspace._id,
      employeeUserId: { $in: memberUserIds },
      correctionRequest: { $ne: null },
      "correctionRequest.requestedAt": {
        $gte: new Date(`${correctionsFromKey}T00:00:00.000Z`),
        $lte: new Date(`${correctionsToKey}T23:59:59.999Z`),
      },
    }).lean().exec()
    : [];

  const corrections = [];
  for (const record of rangeRecordsWithCorrections) {
    const member = memberByUserId.get(toId(record.employeeUserId));
    const empId = member ? (employeeIdByMemberId.get(toId(member._id)) || employeeIdByUserId.get(toId(member.user?._id)) || "") : "";
    const memberDepartmentName = member
      ? resolveDepartmentDisplayLabel(
        getRoleName(member?.role || ""),
        Array.isArray(member?.departments) ? member.departments.map((dept) => dept?.name) : [],
      )
      : "";
    const formatted = await formatRecordForFrontend(record, member ? { ...member, employeeId: empId, departments: [] } : null);
    if (!formatted.correction) continue;
    corrections.push({
      id: formatted.correction.requestedAt,
      correctionId: formatted.recordId || formatted.id,
      userId: formatted.userId,
      employeeName: formatted.employeeName || member?.user?.name || "",
      employeeId: formatted.employeeId || empId,
      employeeRole: formatted.employeeRole || "",
      department: memberDepartmentName || formatted.department || "",
      // `date` is the attendance day being corrected; `submittedOn` is the
      // (separate) day the correction request itself was filed — these can
      // differ whenever someone corrects a past day's punches.
      date: formatted.date || "",
      submittedOn: record.correctionRequest?.requestedAt
        ? toDateKey(record.correctionRequest.requestedAt, timezone)
        : "",
      requestedAt: formatted.correction?.requestedAt || "",
      type: "correction",
      reason: formatted.correction?.reason || "",
      status: formatted.correction?.status || "pending",
      originalCheckIn: formatted.correction?.originalCheckIn || formatted.checkIn,
      originalCheckOut: formatted.correction?.originalCheckOut || formatted.checkOut,
      requestedCheckIn: formatted.correction?.requestedCheckIn || "",
      requestedCheckOut: formatted.correction?.requestedCheckOut || "",
      breaks: formatted.correction?.breaks || [],
      actionedBy: formatted.correction?.actionedBy || "",
      rejectionReason: formatted.correction?.rejectionReason || "",
    });
  }

  const housekeepingRecordsWithCorrections = housekeepingProfileIds.length
    ? await Attendance.find({
      workspaceId: workspace._id,
      employeeProfileId: { $in: housekeepingProfileIds },
      correctionRequest: { $ne: null },
      "correctionRequest.requestedAt": {
        $gte: new Date(`${correctionsFromKey}T00:00:00.000Z`),
        $lte: new Date(`${correctionsToKey}T23:59:59.999Z`),
      },
    }).lean().exec()
    : [];
  const housekeepingProfileById = new Map(visibleHousekeepingProfiles.map((p) => [toId(p._id), p]));
  for (const record of housekeepingRecordsWithCorrections) {
    const profile = housekeepingProfileById.get(toId(record.employeeProfileId));
    const formatted = await formatRecordForFrontend(record, null);
    if (!formatted.correction) continue;
    corrections.push({
      id: formatted.correction.requestedAt,
      correctionId: formatted.recordId || formatted.id,
      userId: toId(record.employeeProfileId),
      employeeName: profile?.fullName || "Housekeeping Staff",
      employeeId: profile?.employeeId || "",
      employeeRole: "Housekeeping",
      department: (profile?.departments || []).map((d) => d?.name).filter(Boolean).join(", ") || "Administration",
      date: formatted.date || "",
      submittedOn: record.correctionRequest?.requestedAt ? toDateKey(record.correctionRequest.requestedAt, timezone) : "",
      requestedAt: formatted.correction?.requestedAt || "",
      type: "correction",
      reason: formatted.correction?.reason || "",
      status: formatted.correction?.status || "pending",
      originalCheckIn: formatted.correction?.originalCheckIn || formatted.checkIn,
      originalCheckOut: formatted.correction?.originalCheckOut || formatted.checkOut,
      requestedCheckIn: formatted.correction?.requestedCheckIn || "",
      requestedCheckOut: formatted.correction?.requestedCheckOut || "",
      breaks: formatted.correction?.breaks || [],
      actionedBy: formatted.correction?.actionedBy || "",
      rejectionReason: formatted.correction?.rejectionReason || "",
      isHousekeepingStaff: true,
    });
  }

  return {
    records: rows,
    allRecords: rows,
    corrections,
    stats: buildStats(rows),
    date: requestedDateKey,
    dateFrom: fromKey,
    dateTo: toKey,
    month: keys[0]?.slice(0, 7) || "",
    totalEmployees: uniqueVisibleMembers.length + visibleHousekeepingProfiles.length,
    canManageAttendance: visibleRoleBand !== "employee",
  };
}

export async function getEmployeeAttendanceHistory(userId, targetUserId, query = {}) {
  const { workspace, membership, user } = await getWorkspaceIdFromUser(userId);
  const actorBand = getRoleBand(membership?.role || "");
  if (!targetUserId || (!mongoose.isValidObjectId(targetUserId) && targetUserId !== toId(user._id))) {
    const error = new Error("Invalid userId.");
    error.statusCode = 400;
    throw error;
  }

  const targetUser = await HostUser.findById(targetUserId)
    .select("_id name email")
    .lean()
    .exec();

  const targetMembership = await resolveMembershipByWorkspace(workspace._id, targetUserId, "role departments");
  if (!targetMembership) {
    const error = new Error("The requested employee could not be found.");
    error.statusCode = 404;
    throw error;
  }

  if (actorBand === "employee" && toId(targetUserId) !== toId(user._id)) {
    const error = new Error("You do not have permission to view this employee's attendance.");
    error.statusCode = 403;
    throw error;
  }

  const monthKey = query.month;
  const timezone = normalizeTimeZone(workspace?.preferences?.timezone);
  const todayKey = toDateKey(new Date(), timezone);
  const rows = await buildMonthlyRowsForMember(
    targetUserId,
    targetMembership?.user?.name || targetMembership?.fullName || "",
    Array.isArray(targetMembership?.departments) && targetMembership.departments[0]
      ? String(targetMembership.departments[0]?.name || "General")
      : "General",
    monthKey,
    workspace._id,
    targetMembership,
    todayKey,
  );

  const targetDepartments = await getDepartmentNamesForMembership(targetMembership);

  const employeeProfileRecord = await EmployeeProfile.findOne({
    workspaceId: workspace._id,
    $or: [
      { linkedWorkspaceMemberId: targetMembership?._id },
      { linkedUserId: targetUserId },
    ],
  })
    .select("employeeId")
    .lean()
    .exec();
  const resolvedEmployeeId = employeeProfileRecord?.employeeId || "";

  const weeklyHours = await getWeeklyHoursSummary(workspace, targetUserId, timezone);

  return {
    employee: {
      userId: toId(targetUserId),
      fullName: targetUser?.name || targetUser?.email || "",
      employeeId: resolvedEmployeeId,
      role: getRoleName(targetMembership?.role || ""),
      department: resolveDepartmentDisplayLabel(getRoleName(targetMembership?.role || ""), targetDepartments),
      departments: targetDepartments,
    },
    records: rows,
    stats: { weeklyHours },
  };
}

export async function requestAttendanceCorrection(userId, recordId, input = {}) {
  const { workspace, membership, user } = await getWorkspaceIdFromUser(userId);
  if (!recordId || !mongoose.isValidObjectId(recordId)) {
    const error = new Error("Invalid recordId.");
    error.statusCode = 400;
    throw error;
  }

  const record = await Attendance.findOne({
    _id: recordId,
    workspaceId: workspace._id,
    employeeUserId: user._id,
  }).exec();

  if (!record) {
    const error = new Error("Attendance record not found.");
    error.statusCode = 404;
    throw error;
  }

  const existingStatus = String(record?.correctionRequest?.status || "").toLowerCase();
  if (existingStatus === "pending" || existingStatus === "approved") {
    const error = new Error("A correction request already exists for this attendance record.");
    error.statusCode = 409;
    throw error;
  }

  // The correction form's <input type="time"> only ever sends a bare
  // "HH:MM" (24-hour) value, with no date — anchor it to this record's own
  // day in the workspace's timezone. Full ISO datetime strings (from other
  // callers) still parse as-is.
  const recordTimezone = normalizeTimeZone(record.timezone);
  const parseCorrectionTime = (value) => {
    const raw = String(value || "").trim();
    if (!raw) return null;
    const bareTimeMatch = /^(\d{1,2}):(\d{2})$/.exec(raw);
    const parsed = bareTimeMatch
      ? parseWorkspaceDateTime(`${record.dateKey}T${raw}:00`, recordTimezone)
      : new Date(raw);
    if (Number.isNaN(parsed.getTime())) {
      const error = new Error("Invalid correction datetime value.");
      error.statusCode = 400;
      throw error;
    }
    return parsed;
  };

  const requestedCheckInAt = parseCorrectionTime(input?.requestedCheckIn);
  const requestedCheckOutAt = parseCorrectionTime(input?.requestedCheckOut);

  // A forgotten break-end also gets auto-clocked-out at midnight (see
  // runAttendanceAutoCheckoutSweep), so any break in this day's breakLogs can
  // be corrected the same way as check-in/check-out, addressed by its index.
  const breakLogs = Array.isArray(record.breakLogs) ? record.breakLogs : [];
  const requestedBreaksInput = Array.isArray(input?.breaks) ? input.breaks : [];
  const requestedBreaks = [];
  for (const entry of requestedBreaksInput) {
    const breakIndex = Number(entry?.breakIndex);
    if (!Number.isInteger(breakIndex) || breakIndex < 0 || breakIndex >= breakLogs.length) continue;
    const requestedStartAt = parseCorrectionTime(entry?.requestedStart);
    const requestedEndAt = parseCorrectionTime(entry?.requestedEnd);
    if (!requestedStartAt && !requestedEndAt) continue;
    const existingBreak = breakLogs[breakIndex];
    requestedBreaks.push({
      breakIndex,
      originalStartAt: existingBreak?.startAt || null,
      originalEndAt: existingBreak?.endAt || null,
      requestedStartAt,
      requestedEndAt,
    });
  }

  record.correctionRequest = {
    originalCheckInAt: record.checkInAt || null,
    originalCheckOutAt: record.checkOutAt || null,
    requestedCheckInAt,
    requestedCheckOutAt,
    requestedBreaks,
    reason: String(input?.reason || "").trim(),
    status: "pending",
    reviewedByName: "",
    requestedAt: new Date(),
    reviewedAt: null,
    reviewedReason: "",
  };

  await record.save();

  return {
    attendance: await formatRecordForFrontend(record, membership),
  };
}

export async function reviewAttendanceCorrection(userId, recordId, input = {}) {
  const { workspace, membership } = await getWorkspaceIdFromUser(userId);
  const actorBand = getRoleBand(membership?.role || "");
  if (!(await canManageTeamAttendance(membership))) {
    const error = new Error("You do not have permission to review attendance corrections.");
    error.statusCode = 403;
    throw error;
  }

  const targetId = String(recordId || "").trim();
  if (!targetId || !mongoose.isValidObjectId(targetId)) {
    const error = new Error("Invalid recordId.");
    error.statusCode = 400;
    throw error;
  }

  const decision = String(input?.action || input?.decision || "").trim().toLowerCase();
  if (!["approved", "rejected"].includes(decision)) {
    const error = new Error("Decision must be approved or rejected.");
    error.statusCode = 400;
    throw error;
  }

  const record = await Attendance.findOne({ _id: targetId, workspaceId: workspace._id }).exec();
  if (!record) {
    const error = new Error("Attendance record not found.");
    error.statusCode = 404;
    throw error;
  }

  if (!record.correctionRequest || record.correctionRequest.status !== "pending") {
    const error = new Error("This correction request is not pending review.");
    error.statusCode = 400;
    throw error;
  }

  if (decision === "approved") {
    const nextCheckInAt = record.correctionRequest.requestedCheckInAt || record.checkInAt || null;
    const nextCheckOutAt = record.correctionRequest.requestedCheckOutAt || record.checkOutAt || null;
    record.checkInAt = nextCheckInAt;
    record.checkOutAt = nextCheckOutAt;

    const breakAdjustments = Array.isArray(record.correctionRequest.requestedBreaks)
      ? record.correctionRequest.requestedBreaks
      : [];
    if (breakAdjustments.length && Array.isArray(record.breakLogs)) {
      for (const adjustment of breakAdjustments) {
        const breakEntry = record.breakLogs[adjustment.breakIndex];
        if (!breakEntry) continue;
        if (adjustment.requestedStartAt) breakEntry.startAt = adjustment.requestedStartAt;
        if (adjustment.requestedEndAt) breakEntry.endAt = adjustment.requestedEndAt;
        breakEntry.durationSeconds = breakEntry.startAt && breakEntry.endAt
          ? Math.max(0, Math.floor((new Date(breakEntry.endAt).getTime() - new Date(breakEntry.startAt).getTime()) / 1000))
          : 0;
      }
      // Every break correction touches the day's total break time, so working
      // hours come out right whichever break(s) were adjusted.
      record.breakSeconds = record.breakLogs.reduce(
        (sum, breakEntry) => sum + Math.max(0, Number(breakEntry?.durationSeconds) || 0),
        0,
      );
    }

    recalculateAfterCorrection(record);
  }

  record.correctionRequest.status = decision;
  record.correctionRequest.reviewedByName = "HR";
  record.correctionRequest.reviewedAt = new Date();
  record.correctionRequest.reviewedReason = String(input?.reason || "").trim();
  record.reviewedReason = String(input?.reason || "").trim();
  await record.save();

  return {
    attendance: await formatRecordForFrontend(record, membership),
    decision,
    reviewerRole: actorBand,
  };
}
