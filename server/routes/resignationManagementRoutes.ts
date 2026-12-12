import { Router } from "express";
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

router.get("/settings", getResignationSettings);
router.patch("/settings", updateResignationSettings);
router.get("/requests", listResignationRequests);
router.get("/requests/me", getMyResignationRequests);
router.get("/requests/:requestId", getResignationRequest);
router.post("/requests", createResignationRequest);
router.patch("/requests/:requestId", updateResignationRequest);
router.patch("/requests/:requestId/review", reviewResignationRequest);
router.patch("/requests/:requestId/decision", reviewResignationRequest);
router.patch("/requests/:requestId/checklist", updateResignationChecklist);
router.patch("/requests/:requestId/extend-notice", extendResignationNotice);
router.post("/requests/:requestId/complete", completeResignationRequest);

export default router;
