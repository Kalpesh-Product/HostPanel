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
import { requireModuleInSessionUnit } from "../middlewares/requireModule.js";

const router = Router();

// Module locks: at least one of these must be switched on.
const houseKeeping = requireModuleInSessionUnit("house-keeping");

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

router.get("/employees", houseKeeping, getHousekeepingEmployees);

router.get("/tasks", houseKeeping, getHousekeepingTasks);
router.post("/tasks", houseKeeping, createHousekeepingTask);
router.get("/tasks/:taskId", houseKeeping, getHousekeepingTaskById);
router.patch("/tasks/:taskId", houseKeeping, updateHousekeepingTask);
router.patch("/tasks/:taskId/requirements", houseKeeping, updateHousekeepingTaskRequirements);
router.patch("/tasks/:taskId/complete", houseKeeping, completeHousekeepingTask);
router.delete("/tasks/:taskId", houseKeeping, deleteHousekeepingTask);

router.get("/staff/performance", houseKeeping, getHousekeepingStaffPerformance);
router.get("/staff", houseKeeping, getHousekeepingStaff);
router.post("/staff", houseKeeping, createHousekeepingStaff);
router.get("/staff/:staffId", houseKeeping, getHousekeepingStaffById);
router.patch("/staff/:staffId", houseKeeping, updateHousekeepingStaff);
router.patch("/staff/:staffId/attendance", houseKeeping, toggleHousekeepingStaffAttendance);
router.delete("/staff/:staffId", houseKeeping, deleteHousekeepingStaff);

export default router;

