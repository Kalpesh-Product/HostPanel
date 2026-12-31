// @ts-nocheck
import { Router } from "express";
import {
  getDepartmentDocuments,
  uploadDepartmentDocument,
  updateDepartmentDocument,
  toggleDepartmentDocumentStatus,
  updateDepartmentDocumentVisibility,
  downloadDepartmentDocument,
} from "../controllers/departmentDocumentControllers.js";
import upload from "../config/multerConfig.js";
import requireModule from "../middlewares/requireModule.js";

const router = Router();

// Module locks: at least one of these must be switched on.
const departmentDocuments = requireModule("employee-management", "team-management");
const teamManagement = requireModule("team-management");

router.get("/", getDepartmentDocuments);
router.get("/:documentId/download", downloadDepartmentDocument);
router.post("/", upload.single("file"), departmentDocuments, uploadDepartmentDocument);
router.patch("/:documentId", upload.single("file"), departmentDocuments, updateDepartmentDocument);
router.patch("/:documentId/status", departmentDocuments, toggleDepartmentDocumentStatus);
router.patch("/:documentId/visibility", teamManagement, updateDepartmentDocumentVisibility);

export default router;
