// @ts-nocheck
import { Router } from "express";
import { resolveRequestedWorkspaceId } from "../utils/workspaceScope.js";
import {
    createITRepairLog,
    getITRepairLogs,
    getITRepairLogById,
    updateITRepairLog,
    deleteITRepairLog,
    getITOverview,
} from "../controllers/itController.js";
import { requireModuleInSessionUnit } from "../middlewares/requireModule.js";

const router = Router();

// Module locks: at least one of these must be switched on.
const itRepairLogs = requireModuleInSessionUnit("it-repair-logs");

// The dashboard unit switcher reads one unit at a time by passing its id as
// `workspaceId`. Only a founder of more than one unit may widen that, only on
// reads, and only to a unit they actually belong to — every write keeps the
// session's workspace.
const itReadUnitScope = async (req: any, _res: any, next: any) => {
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

router.use(itReadUnitScope);

// ─── Overview ───────────────────────────────────────────────────────────────
router.get("/overview", itRepairLogs, getITOverview);

// ─── Repair Logs ────────────────────────────────────────────────────────────
router.get("/repair-logs", itRepairLogs, getITRepairLogs);
router.post("/repair-logs", itRepairLogs, createITRepairLog);
router.get("/repair-logs/:repairLogId", itRepairLogs, getITRepairLogById);
router.patch("/repair-logs/:repairLogId", itRepairLogs, updateITRepairLog);
router.delete("/repair-logs/:repairLogId", itRepairLogs, deleteITRepairLog);

export default router;
