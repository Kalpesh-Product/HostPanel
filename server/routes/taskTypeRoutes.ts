// @ts-nocheck
import { Router } from "express";
import { listTaskTypes, createTaskType } from "../controllers/taskTypeController.js";
import { requireModuleInSessionUnit } from "../middlewares/requireModule.js";

const router = Router();

// Module locks: at least one of these must be switched on.
const tasks = requireModuleInSessionUnit("tasks");

router.get("/", tasks, listTaskTypes);
router.post("/", tasks, createTaskType);

export default router;
