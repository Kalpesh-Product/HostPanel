// @ts-nocheck
import express from "express";
import {
  listInventory,
  createInventory,
  updateInventory,
  allocateInventory,
  transferInventory,
  deleteInventory,
} from "../controllers/inventoryController.js";
import requireModule from "../middlewares/requireModule.js";

const router = express.Router();

// Module locks: at least one of these must be switched on.
const inventory = requireModule("department-inventory", "inventory");

router.get("/", inventory, listInventory);
router.post("/", inventory, createInventory);
router.patch("/:inventoryId", inventory, updateInventory);
router.patch("/:inventoryId/allocate", inventory, allocateInventory);
router.patch("/:inventoryId/transfer", inventory, transferInventory);
router.delete("/:inventoryId", inventory, deleteInventory);

export default router;

