// @ts-nocheck
import { Router } from "express";
import { resolveRequestedWorkspaceId } from "../utils/workspaceScope.js";
import {
    createMaintenanceSchedule,
    getMaintenanceSchedules,
    getMaintenanceScheduleById,
    updateMaintenanceSchedule,
    deleteMaintenanceSchedule,
    completeMaintenanceSchedule,
    getMaintenanceOverview,
    createMaintenanceRepairLog,
    getMaintenanceRepairLogs,
    getMaintenanceRepairLogById,
    updateMaintenanceRepairLog,
    deleteMaintenanceRepairLog,
} from "../controllers/maintenanceController.js";

const router = Router();

// The dashboard unit switcher reads one unit at a time by passing its id as
// `workspaceId`. Only a founder of more than one unit may widen that, only on
// reads, and only to a unit they actually belong to — every write keeps the
// session's workspace.
const maintenanceReadUnitScope = async (req: any, _res: any, next: any) => {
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

router.use(maintenanceReadUnitScope);

router.get("/overview", getMaintenanceOverview);

router.get("/schedules", getMaintenanceSchedules);
router.post("/schedules", createMaintenanceSchedule);
router.get("/schedules/:scheduleId", getMaintenanceScheduleById);
router.patch("/schedules/:scheduleId", updateMaintenanceSchedule);
router.patch("/schedules/:scheduleId/complete", completeMaintenanceSchedule);
router.delete("/schedules/:scheduleId", deleteMaintenanceSchedule);

router.get("/repair-logs", getMaintenanceRepairLogs);
router.post("/repair-logs", createMaintenanceRepairLog);
router.get("/repair-logs/:repairLogId", getMaintenanceRepairLogById);
router.patch("/repair-logs/:repairLogId", updateMaintenanceRepairLog);
router.delete("/repair-logs/:repairLogId", deleteMaintenanceRepairLog);

export default router;
