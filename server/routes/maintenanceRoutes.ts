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
import { requireModuleInSessionUnit } from "../middlewares/requireModule.js";

const router = Router();

// Module locks: at least one of these must be switched on.
const maintenanceRepairLogs = requireModuleInSessionUnit("maintenance-repair-logs");
const maintenance = requireModuleInSessionUnit("amc-maintenance-scheduler", "maintenance-repair-logs");
const amcMaintenanceScheduler = requireModuleInSessionUnit("amc-maintenance-scheduler");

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

router.get("/overview", maintenance, getMaintenanceOverview);

router.get("/schedules", amcMaintenanceScheduler, getMaintenanceSchedules);
router.post("/schedules", amcMaintenanceScheduler, createMaintenanceSchedule);
router.get("/schedules/:scheduleId", maintenance, getMaintenanceScheduleById);
router.patch("/schedules/:scheduleId", maintenance, updateMaintenanceSchedule);
router.patch("/schedules/:scheduleId/complete", amcMaintenanceScheduler, completeMaintenanceSchedule);
router.delete("/schedules/:scheduleId", maintenance, deleteMaintenanceSchedule);

router.get("/repair-logs", maintenanceRepairLogs, getMaintenanceRepairLogs);
router.post("/repair-logs", maintenanceRepairLogs, createMaintenanceRepairLog);
router.get("/repair-logs/:repairLogId", maintenance, getMaintenanceRepairLogById);
router.patch("/repair-logs/:repairLogId", maintenanceRepairLogs, updateMaintenanceRepairLog);
router.delete("/repair-logs/:repairLogId", maintenance, deleteMaintenanceRepairLog);

export default router;
