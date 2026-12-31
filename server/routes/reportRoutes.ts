// @ts-nocheck
import { Router } from "express";
import { createReport, downloadReport, listReports, getReportFile } from "../controllers/reportController.js";
import { requireModuleInSessionUnit } from "../middlewares/requireModule.js";

const router = Router();

// Saving an export (POST /) and its file stay open: export buttons in other modules use them.
const reports = requireModuleInSessionUnit("reports");

router.get("/", reports, listReports);
router.post("/", createReport);
router.get("/file/:reportId", getReportFile);
router.post("/:reportId/download", reports, downloadReport);

export default router;

