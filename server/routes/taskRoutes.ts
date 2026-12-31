// @ts-nocheck
import { Router } from "express";
import {
  createTask,
  listTasks,
  getTaskById,
  updateTask,
  deleteTask,
  addTaskComment,
  addTaskAttachment,
  acceptTask,
  completeTask,
  uploadTaskAttachmentFiles,
} from "../controllers/taskController.js";
import upload from "../config/multerConfig.js";
import { requireModuleInSessionUnit } from "../middlewares/requireModule.js";

const router = Router();

// Module locks: at least one of these must be switched on.
const tasks = requireModuleInSessionUnit("tasks");

// Base CRUD
router.get("/", tasks, listTasks);
router.post("/", tasks, createTask);
router.get("/:taskId", tasks, getTaskById);
router.patch("/:taskId", tasks, updateTask);
router.delete("/:taskId", tasks, deleteTask);

// Sub-resources
router.post("/attachments", upload.array("files", 5), tasks, uploadTaskAttachmentFiles);
router.post("/:taskId/comments", tasks, addTaskComment);
router.post("/:taskId/attachments", tasks, addTaskAttachment);

// Workflow actions
router.post("/:taskId/accept", tasks, acceptTask);
router.post("/:taskId/complete", tasks, completeTask);

export default router;

