// @ts-nocheck
import {
  checkInAttendance,
  checkOutAttendance,
  endBreakAttendance,
  getAttendanceGeofence,
  getAttendanceSettings,
  getEmployeeAttendanceHistory,
  getMyAttendanceHistory,
  getTeamAttendanceSnapshot,
  requestAttendanceCorrection,
  reviewAttendanceCorrection,
  resolveAttendanceGeofenceLocation,
  updateAttendanceGeofence,
  updateAttendanceSettings,
  startBreakAttendance,
  checkInAttendanceForProfile,
  startBreakAttendanceForProfile,
  endBreakAttendanceForProfile,
  checkOutAttendanceForProfile,
  getTodayAttendanceForProfile,
  getEmployeeAttendanceHistoryForProfile,
  requestAttendanceCorrectionForProfile,
} from "../services/attendanceService.js";
import { createNotification } from "../utils/notify.js";
import { resolveWorkspaceScopeIds } from "../utils/workspaceScope.js";

const resolveWorkspaceId = (request) =>
  request.workspaceMembership?.workspace ||
  request.user?.activeWorkspaceId ||
  request.query?.workspaceId ||
  request.body?.workspaceId;

export async function proxyCheckIn(request, response, next) {
  try {
    const workspaceId = resolveWorkspaceId(request);
    const result = await checkInAttendanceForProfile(request.params.employeeProfileId, workspaceId, request.user);
    response.status(200).json({ success: true, message: "Checked in successfully.", data: result });
  } catch (error) {
    next(error);
  }
}

export async function proxyStartBreak(request, response, next) {
  try {
    const workspaceId = resolveWorkspaceId(request);
    const result = await startBreakAttendanceForProfile(request.params.employeeProfileId, workspaceId, request.user);
    response.status(200).json({ success: true, message: "Break started successfully.", data: result });
  } catch (error) {
    next(error);
  }
}

export async function proxyEndBreak(request, response, next) {
  try {
    const workspaceId = resolveWorkspaceId(request);
    const result = await endBreakAttendanceForProfile(request.params.employeeProfileId, workspaceId, request.user);
    response.status(200).json({ success: true, message: "Break ended successfully.", data: result });
  } catch (error) {
    next(error);
  }
}

export async function proxyCheckOut(request, response, next) {
  try {
    const workspaceId = resolveWorkspaceId(request);
    const result = await checkOutAttendanceForProfile(request.params.employeeProfileId, workspaceId, request.user);
    response.status(200).json({ success: true, message: "Checked out successfully.", data: result });
  } catch (error) {
    next(error);
  }
}

export async function proxyGetToday(request, response, next) {
  try {
    const workspaceId = resolveWorkspaceId(request);
    const result = await getTodayAttendanceForProfile(request.params.employeeProfileId, workspaceId);
    response.status(200).json({ success: true, message: "Attendance loaded successfully.", data: result });
  } catch (error) {
    next(error);
  }
}

export async function proxyGetMonth(request, response, next) {
  try {
    const result = await getEmployeeAttendanceHistoryForProfile(request.user, request.params.employeeProfileId, request.query);
    response.status(200).json({ success: true, message: "Attendance history loaded successfully.", data: result });
  } catch (error) {
    next(error);
  }
}

export async function proxyRequestCorrection(request, response, next) {
  try {
    const result = await requestAttendanceCorrectionForProfile(request.user, request.params.recordId, request.params.employeeProfileId, request.body);
    response.status(200).json({ success: true, message: "Correction request submitted.", data: result });
  } catch (error) {
    next(error);
  }
}

export async function checkIn(request, response, next) {
  try {
    const result = await checkInAttendance(request.user, request.body, request.file || null);
    response.status(200).json({
      success: true,
      message: "Checked in successfully.",
      data: result,
    });
  } catch (error) {
    next(error);
  }
}

export async function checkOut(request, response, next) {
  try {
    const result = await checkOutAttendance(request.user, request.body, request.file || null);
    response.status(200).json({
      success: true,
      message: "Checked out successfully.",
      data: result,
    });
  } catch (error) {
    next(error);
  }
}

export async function startBreak(request, response, next) {
  try {
    const result = await startBreakAttendance(request.user, request.file || null);
    response.status(200).json({
      success: true,
      message: "Break started successfully.",
      data: result,
    });
  } catch (error) {
    next(error);
  }
}

export async function endBreak(request, response, next) {
  try {
    const result = await endBreakAttendance(request.user, request.file || null);
    response.status(200).json({
      success: true,
      message: "Break ended successfully.",
      data: result,
    });
  } catch (error) {
    next(error);
  }
}

export async function getMyAttendance(request, response, next) {
  try {
    const workspaceIds = await resolveWorkspaceScopeIds(request);
    const results = await Promise.all(workspaceIds.map((workspaceId) =>
      getMyAttendanceHistory(request.user, { ...request.query, workspaceId })
    ));
    const result = results.length === 1 ? results[0] : {
      ...results[0],
      records: results.flatMap((entry) => entry.records || []),
    };
    response.status(200).json({
      success: true,
      message: "Attendance history loaded successfully.",
      data: result,
    });
  } catch (error) {
    next(error);
  }
}

export async function getTeamAttendance(request, response, next) {
  try {
    const workspaceIds = await resolveWorkspaceScopeIds(request);
    const results = await Promise.all(workspaceIds.map((workspaceId) =>
      getTeamAttendanceSnapshot(request.user, { ...request.query, workspaceId })
    ));
    const result = results.length === 1 ? results[0] : {
      ...results[0],
      records: results.flatMap((entry) => entry.records || []),
      allRecords: results.flatMap((entry) => entry.allRecords || entry.records || []),
    };
    response.status(200).json({
      success: true,
      message: "Team attendance loaded successfully.",
      data: result,
    });
  } catch (error) {
    next(error);
  }
}

export async function getEmployeeAttendanceHistoryForTeam(request, response, next) {
  try {
    const result = await getEmployeeAttendanceHistory(request.user, request.params.userId, request.query);
    response.status(200).json({
      success: true,
      message: "Employee attendance history loaded successfully.",
      data: result,
    });
  } catch (error) {
    next(error);
  }
}

export async function createCorrectionRequest(request, response, next) {
  try {
    const result = await requestAttendanceCorrection(request.user, request.params.recordId, request.body);

    // Notify HR/admins about the correction request
    const workspaceMembership = request.workspaceMembership;
    if (workspaceMembership?.workspace) {
      try {
        const mongoose = await import("mongoose");
        const workspaceMembers = await mongoose.default.model("WorkspaceMember").find({
          workspace: workspaceMembership.workspace,
          isActive: true,
          "role.name": { $in: ["owner", "founder", "admin"] },
        }).select("user").lean();

        const actorId = String(request.user || "");
        for (const member of workspaceMembers) {
          const adminId = String(member.user);
          if (adminId !== actorId) {
            createNotification({
              workspaceId: workspaceMembership.workspace,
              recipientUserId: adminId,
              actorUserId: actorId,
              type: "attendance_correction_requested",
              category: "system",
              title: "Attendance Correction Requested",
              description: `An employee has requested an attendance correction. Please review the request.`,
              entityType: "attendance",
              entityId: request.params.recordId,
              targetUrl: `/app/attendance`,
              data: { recordId: request.params.recordId, reason: request.body?.reason || "" },
              priority: "normal",
              isActionRequired: true,
              dedupeKey: `attendance-correction:${request.params.recordId}:${adminId}:${Date.now()}`,
            });
          }
        }
      } catch (e) {
        console.error("Attendance correction notification failed:", e);
      }
    }

    response.status(200).json({
      success: true,
      message: "Attendance correction request submitted.",
      data: result,
    });
  } catch (error) {
    next(error);
  }
}

export async function reviewCorrectionRequest(request, response, next) {
  try {
    const result = await reviewAttendanceCorrection(request.user, request.params.recordId, request.body);

    // Notify the employee about the correction decision
    const attendance = result?.attendance;
    if (attendance?.employeeUserId && workspaceMembership?.workspace) {
      const decision = result.decision || request.body?.action || request.body?.decision;
      createNotification({
        workspaceId: request.workspaceMembership?.workspace,
        recipientUserId: String(attendance.employeeUserId),
        actorUserId: request.user,
        type: "attendance_correction_reviewed",
        category: "system",
        title: `Attendance Correction ${decision === "approved" ? "Approved" : "Rejected"}`,
        description: `Your attendance correction request has been ${decision}. ${result?.reviewerRole ? `Reviewed by ${result.reviewerRole}.` : ""}`,
        entityType: "attendance",
        entityId: request.params.recordId,
        targetUrl: `/app/attendance`,
        data: { recordId: request.params.recordId, decision },
        priority: decision === "approved" ? "normal" : "high",
        dedupeKey: `attendance-review:${request.params.recordId}:${attendance.employeeUserId}:${Date.now()}`,
      });
    }

    response.status(200).json({
      success: true,
      message: "Attendance correction reviewed successfully.",
      data: result,
    });
  } catch (error) {
    next(error);
  }
}

export async function getHrAttendanceReview(request, response, next) {
  try {
    const workspaceIds = await resolveWorkspaceScopeIds(request);
    const results = await Promise.all(workspaceIds.map((workspaceId) =>
      getTeamAttendanceSnapshot(request.user, { ...request.query, workspaceId })
    ));
    const result = results.length === 1 ? results[0] : {
      ...results[0],
      records: results.flatMap((entry) => entry.records || []),
      allRecords: results.flatMap((entry) => entry.allRecords || entry.records || []),
    };
    response.status(200).json({
      success: true,
      message: "HR attendance review loaded successfully.",
      data: result,
    });
  } catch (error) {
    next(error);
  }
}

export async function getAttendanceGeofenceConfig(request, response, next) {
  try {
    const result = await getAttendanceGeofence(request.user);
    response.status(200).json({
      success: true,
      message: "Attendance geofence loaded successfully.",
      data: result,
    });
  } catch (error) {
    next(error);
  }
}

export async function resolveAttendanceGeofenceUrl(request, response, next) {
  try {
    const result = await resolveAttendanceGeofenceLocation(request.user, request.body);
    response.status(200).json({
      success: true,
      message: "Attendance geofence location resolved successfully.",
      data: result,
    });
  } catch (error) {
    next(error);
  }
}

export async function updateAttendanceGeofenceConfig(request, response, next) {
  try {
    const result = await updateAttendanceGeofence(request.user, request.body);
    response.status(200).json({
      success: true,
      message: "Attendance geofence updated successfully.",
      data: result,
    });
  } catch (error) {
    next(error);
  }
}

export async function getAttendanceSettingsConfig(request, response, next) {
  try {
    const result = await getAttendanceSettings(request.user);
    response.status(200).json({
      success: true,
      message: "Attendance settings loaded successfully.",
      data: result,
    });
  } catch (error) {
    next(error);
  }
}

export async function updateAttendanceSettingsConfig(request, response, next) {
  try {
    const result = await updateAttendanceSettings(request.user, request.body);
    response.status(200).json({
      success: true,
      message: "Attendance settings updated successfully.",
      data: result,
    });
  } catch (error) {
    next(error);
  }
}
