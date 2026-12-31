import { Router } from "express";
import { requireModuleInSessionUnit } from "../middlewares/requireModule.js";
import { resolveRequestedWorkspaceId } from "../utils/workspaceScope.js";
import {
  completeResignationRequest,
  createResignationRequest,
  extendResignationNotice,
  getResignationRequest,
  getResignationSettings,
  getMyResignationRequests,
  listResignationRequests,
  reviewResignationRequest,
  updateResignationChecklist,
  updateResignationRequest,
  updateResignationSettings,
} from "../controllers/resignationManagementController.js";

const router = Router();

// The dashboard unit switcher reads one unit at a time by passing its id as
// `workspaceId`. Only a founder of more than one unit may widen that, only on
// reads, and only to a unit they actually belong to — every write keeps the
// session's workspace.
const resignationReadUnitScope = async (req: any, _res: any, next: any) => {
    try {
        const requested = req.query?.workspaceId;
        const active = req.workspaceMembership?.workspace;
        if (req.method === "GET" && requested && active && String(requested) !== String(active)) {
            const scoped = await resolveRequestedWorkspaceId(req);
            if (scoped && req.workspaceMembership) req.workspaceMembership.workspace = scoped;
        }
        next();
    } catch (error) {
        next(error);
    }
};

router.use(resignationReadUnitScope);

// Employees' own requests from Profile stay open.
const exitManagement = requireModuleInSessionUnit("exit-management");

router.get("/settings", exitManagement, getResignationSettings);
router.patch("/settings", exitManagement, updateResignationSettings);
router.get("/requests", exitManagement, listResignationRequests);
router.get("/requests/me", getMyResignationRequests);
router.get("/requests/:requestId", exitManagement, getResignationRequest);
router.post("/requests", createResignationRequest);
router.patch("/requests/:requestId", updateResignationRequest);
router.patch("/requests/:requestId/review", exitManagement, reviewResignationRequest);
router.patch("/requests/:requestId/decision", exitManagement, reviewResignationRequest);
router.patch("/requests/:requestId/checklist", exitManagement, updateResignationChecklist);
router.patch("/requests/:requestId/extend-notice", exitManagement, extendResignationNotice);
router.post("/requests/:requestId/complete", exitManagement, completeResignationRequest);

export default router;
