// @ts-nocheck
import { Router } from "express";
import { resolveRequestedWorkspaceId } from "../utils/workspaceScope.js";
import {
    createHousekeepingTask,
    getHousekeepingTasks,
    getHousekeepingTaskById,
    updateHousekeepingTask,
    updateHousekeepingTaskRequirements,
    completeHousekeepingTask,
    deleteHousekeepingTask,
    createHousekeepingStaff,
    getHousekeepingStaff,
    getHousekeepingStaffById,
    updateHousekeepingStaff,
    toggleHousekeepingStaffAttendance,
    deleteHousekeepingStaff,
    getHousekeepingStaffPerformance,
    getHousekeepingEmployees,
} from "../controllers/housekeepingController.js";

const router = Router();

// The dashboard unit switcher reads one unit at a time by passing its id as
// `workspaceId`. Only a founder of more than one unit may widen that, only on
// reads, and only to a unit they actually belong to — every write keeps the
// session's workspace.
const housekeepingReadUnitScope = async (req: any, _res: any, next: any) => {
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

router.use(housekeepingReadUnitScope);

router.get("/employees", getHousekeepingEmployees);

router.get("/tasks", getHousekeepingTasks);
router.post("/tasks", createHousekeepingTask);
router.get("/tasks/:taskId", getHousekeepingTaskById);
router.patch("/tasks/:taskId", updateHousekeepingTask);
router.patch("/tasks/:taskId/requirements", updateHousekeepingTaskRequirements);
router.patch("/tasks/:taskId/complete", completeHousekeepingTask);
router.delete("/tasks/:taskId", deleteHousekeepingTask);

router.get("/staff/performance", getHousekeepingStaffPerformance);
router.get("/staff", getHousekeepingStaff);
router.post("/staff", createHousekeepingStaff);
router.get("/staff/:staffId", getHousekeepingStaffById);
router.patch("/staff/:staffId", updateHousekeepingStaff);
router.patch("/staff/:staffId/attendance", toggleHousekeepingStaffAttendance);
router.delete("/staff/:staffId", deleteHousekeepingStaff);

export default router;

