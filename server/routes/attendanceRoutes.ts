import { Router } from "express";
import {
  checkIn,
  checkOut,
  createCorrectionRequest,
  endBreak,
  getAttendanceGeofenceConfig,
  getAttendanceSettingsConfig,
  getEmployeeAttendanceHistoryForTeam,
  getHrAttendanceReview,
  getMyAttendance,
  getTeamAttendance,
  reviewCorrectionRequest,
  resolveAttendanceGeofenceUrl,
  updateAttendanceGeofenceConfig,
  updateAttendanceSettingsConfig,
  startBreak,
  proxyCheckIn,
  proxyStartBreak,
  proxyEndBreak,
  proxyCheckOut,
  proxyGetToday,
  proxyGetMonth,
  proxyRequestCorrection,
} from "../controllers/attendanceController.js";
import { attendanceSelfieUpload } from "../middlewares/attendance-upload.middleware.js";
import { requireModuleInSessionUnit } from "../middlewares/requireModule.js";

const router = Router();

// Module locks: at least one of these must be switched on.
const attendanceUsers = requireModuleInSessionUnit(
  "attendance",
  "attendance-review",
  "house-keeping",
  "leave-request-processing",
);
const attendance = requireModuleInSessionUnit("attendance");
const attendanceReview = requireModuleInSessionUnit("attendance-review");
const attendanceRecords = requireModuleInSessionUnit("attendance", "attendance-review");
const houseKeeping = requireModuleInSessionUnit("house-keeping");
const attendanceHistory = requireModuleInSessionUnit("attendance", "leave-request-processing");

router.get("/my", attendance, getMyAttendance);
router.get("/team", attendanceHistory, getTeamAttendance);
router.get("/hr/review", attendanceReview, getHrAttendanceReview);
router.get("/geofence", attendanceRecords, getAttendanceGeofenceConfig);
router.post("/geofence/resolve", attendanceReview, resolveAttendanceGeofenceUrl);
router.patch("/geofence", attendanceReview, updateAttendanceGeofenceConfig);
router.get("/settings", getAttendanceSettingsConfig);
router.patch("/settings", updateAttendanceSettingsConfig);
router.get("/employee/:userId", attendanceRecords, getEmployeeAttendanceHistoryForTeam);
router.get("/team/:userId/history", attendanceHistory, getEmployeeAttendanceHistoryForTeam);
router.post("/check-in", attendance, attendanceSelfieUpload.single("selfie"), checkIn);
router.post("/check-out", attendance, attendanceSelfieUpload.single("selfie"), checkOut);
router.patch("/start-break", attendance, attendanceSelfieUpload.single("selfie"), startBreak);
router.patch("/end-break", attendance, attendanceSelfieUpload.single("selfie"), endBreak);
router.post("/correction/:recordId", attendance, createCorrectionRequest);
router.post("/:recordId/corrections", attendanceUsers, createCorrectionRequest);
router.patch("/correction/:recordId/review", attendanceReview, reviewCorrectionRequest);
router.patch("/hr/corrections/:recordId", attendanceReview, reviewCorrectionRequest);

router.get("/proxy/:employeeProfileId/today", houseKeeping, proxyGetToday);
router.get("/proxy/:employeeProfileId/month", houseKeeping, proxyGetMonth);
router.post("/proxy/:employeeProfileId/check-in", houseKeeping, proxyCheckIn);
router.patch("/proxy/:employeeProfileId/start-break", houseKeeping, proxyStartBreak);
router.patch("/proxy/:employeeProfileId/end-break", houseKeeping, proxyEndBreak);
router.post("/proxy/:employeeProfileId/check-out", houseKeeping, proxyCheckOut);
router.post("/proxy/:employeeProfileId/:recordId/correction", houseKeeping, proxyRequestCorrection);

export default router;
