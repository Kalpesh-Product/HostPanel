import express from "express";
import {
    createPrintoutRequest,
    getPrintoutRequests,
    getPrintoutRequestById,
    updatePrintoutRequest,
} from "../controllers/printoutController.js";
import verifyJwt from "../middlewares/verifyJwt.js";
import { uploadDocuments } from "../config/multerConfig.js";
import { requireModuleInSessionUnit, unlessTenant } from "../middlewares/requireModule.js";

const router = express.Router();

// Module locks: at least one of these must be switched on.
const printouts = requireModuleInSessionUnit("printout-management", "printouts");
const printoutsOrTenant = unlessTenant(printouts);

router.use(verifyJwt);

router.post("/", printoutsOrTenant, uploadDocuments.array("attachments", 5), createPrintoutRequest); // POST /api/printouts
router.get("/", printoutsOrTenant, getPrintoutRequests);                                            // GET /api/printouts
router.get("/:id", printouts, getPrintoutRequestById);                                      // GET /api/printouts/:id
router.patch("/:id", printoutsOrTenant, updatePrintoutRequest);                                     // PATCH /api/printouts/:id

export default router;
