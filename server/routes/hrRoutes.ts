// @ts-nocheck
import { Router } from "express";
import {
  createEmployeeRecord,
  getEmployeeDocumentsVault,
  getEmployeeManagementOverview,
  getEmployeeBankDirectory,
  verifyEmployeeBankAccount,
  uploadEmployeeDocuments,
  toggleEmployeeStatus,
  resendInviteToEmployee,
  updateEmployeeRecord,
  updateMyEmployeeProfile,
  updateMyProfilePicture,
  removeMyProfilePicture,
  getPayrollSnapshot,
  previewPayrollPayslipTemplate,
  selectPayrollPayslipTemplate,
  preparePayroll,
  updatePayrollStatus,
  createPayrollAdjustment,
  undoPayrollAdjustment,
  togglePayrollEmployeeExclusion,
  updatePayrollStatutorySettings,
} from "../controllers/hrControllers.js";
import recruitmentRoutes from "./recruitmentRoutes.js";
import resignationManagementRoutes from "./resignationManagementRoutes.js";
import upload from "../config/multerConfig.js";
import requireModule from "../middlewares/requireModule.js";

const router = Router();

// Module locks. The routes left without one are also used by My Profile,
// Website Builder > Careers or the dashboards, on every plan.
const employees = requireModule("employee-management");
const staffRecords = requireModule("employee-management", "house-keeping"); // Housekeeping manages its own staff.
const payroll = requireModule("payroll-management");
const hrDocuments = requireModule("hr-documents");
const exitManagement = requireModule("exit-management");

router.get("/company-management/overview", getEmployeeManagementOverview);
router.get("/employees/banks", employees, getEmployeeBankDirectory);
router.post("/employees/bank-account/verify", employees, verifyEmployeeBankAccount);
router.patch("/my-profile", updateMyEmployeeProfile);
router.patch("/my-profile/avatar", upload.single("avatar"), updateMyProfilePicture);
router.delete("/my-profile/avatar", removeMyProfilePicture);
router.get("/documents/vault", hrDocuments, getEmployeeDocumentsVault);
router.post(
  "/employees/documents/upload",
  upload.fields([
    { name: "identityProof", maxCount: 1 },
    { name: "addressProof", maxCount: 1 },
    { name: "bankProof", maxCount: 1 },
    { name: "otherDocuments", maxCount: 10 },
  ]),
  employees,
  uploadEmployeeDocuments,
);
router.post("/employees", staffRecords, createEmployeeRecord);
router.patch("/employees/:employeeId", staffRecords, updateEmployeeRecord);
router.patch("/employees/:employeeId/toggle-status", staffRecords, toggleEmployeeStatus);
router.post("/employees/:employeeId/resend-invite", employees, resendInviteToEmployee);
router.get("/payroll/snapshot", payroll, getPayrollSnapshot);
router.get("/payroll/payslip-template-preview/:templateId", payroll, previewPayrollPayslipTemplate);
router.post("/payroll/payslip-template", payroll, selectPayrollPayslipTemplate);
router.post("/payroll/prepare", payroll, preparePayroll);
router.patch("/payroll/cycles/:cycleId/status", payroll, updatePayrollStatus);
router.post("/payroll/cycles/:cycleId/employees/:profileId/adjustments", payroll, createPayrollAdjustment);
router.post("/payroll/cycles/:cycleId/employees/:profileId/adjustments/undo", payroll, undoPayrollAdjustment);
router.patch("/payroll/cycles/:cycleId/employees/:profileId/exclude", payroll, togglePayrollEmployeeExclusion);
router.patch("/payroll/statutory-settings", payroll, updatePayrollStatutorySettings);
router.use("/resignation-management", resignationManagementRoutes);
router.use("/exit-management", exitManagement, resignationManagementRoutes); // Legacy API compatibility.
router.use("/recruitment", recruitmentRoutes);

export default router;
