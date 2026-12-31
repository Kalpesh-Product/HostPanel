import { Router } from "express";
import {
  attachLeaveCertificate,
  createHoliday,
  createLeaveRequest,
  createLeaveRequestProxy,
  listLeaveRequestsProxy,
  getLeaveBalanceProxy,
  createLeaveType,
  deleteHoliday,
  listHolidays,
  listLeaveQuotas,
  listLeaveRequests,
  listLeaveTypes,
  updateHoliday,
  updateLeaveQuota,
  updateLeaveRequest,
  updateLeaveType,
  uploadLeaveCertificate,
} from "../controllers/leaveControllers.js";
import upload from "../config/multerConfig.js";
import { requireModuleInSessionUnit } from "../middlewares/requireModule.js";

const router = Router();

// Module locks: at least one of these must be switched on.
const leaveRequests = requireModuleInSessionUnit("leave-requests");
const leave = requireModuleInSessionUnit("leave-request-processing", "leave-requests");
const leaveRequestProcessing = requireModuleInSessionUnit("leave-request-processing");
const leaveTypes = requireModuleInSessionUnit("house-keeping", "leave-request-processing");
const houseKeeping = requireModuleInSessionUnit("house-keeping");

router.get("/", leave, listLeaveRequests);
router.post("/", leaveRequests, createLeaveRequest);
router.post("/certificate", upload.single("file"), leaveRequests, uploadLeaveCertificate);
router.post("/:leaveRequestId/certificate", upload.single("file"), leaveRequests, attachLeaveCertificate);

router.get("/leave-types", leaveTypes, listLeaveTypes);
router.post("/leave-types", leaveRequestProcessing, createLeaveType);
router.patch("/leave-types/:leaveTypeId", leaveRequestProcessing, updateLeaveType);

router.get("/quotas", leaveRequestProcessing, listLeaveQuotas);
router.patch("/quotas/:userId", leaveRequestProcessing, updateLeaveQuota);

router.get("/holidays", leave, listHolidays);
router.post("/holidays", leaveRequestProcessing, createHoliday);
router.patch("/holidays/:holidayId", leaveRequestProcessing, updateHoliday);
router.delete("/holidays/:holidayId", leaveRequestProcessing, deleteHoliday);

router.get("/proxy/:employeeProfileId/balance", houseKeeping, getLeaveBalanceProxy);
router.get("/proxy/:employeeProfileId", houseKeeping, listLeaveRequestsProxy);
router.post("/proxy/:employeeProfileId", houseKeeping, createLeaveRequestProxy);

router.patch("/:leaveRequestId", leave, updateLeaveRequest);

export default router;
