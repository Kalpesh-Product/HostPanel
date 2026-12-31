import express from "express";
import {
    assignResource,
    assignResourceSeat,
    createResource,
    deleteResource,
    getResourceSeatAssignments,
    getResourceSeatSummary,
    listResources,
    listResourceSeats,
    releaseResourceAssignment,
    releaseResourceSeatAssignment,
    updateResource,
} from "../controllers/resourceController.js";
import requireModule, { requireModuleInSessionUnit } from "../middlewares/requireModule.js";

const router = express.Router();

// Module locks: at least one of these must be switched on.
const resources = requireModuleInSessionUnit(
  "co-living-management",
  "co-working-management",
  "hostel-management",
  "meeting-room-management",
  "resource-management",
  "resource-pricing",
);
const resourceManagement = requireModuleInSessionUnit("resource-management");
const salesArchitecture = requireModuleInSessionUnit("sales-architecture");
const salesArchitectureInUnit = requireModule("sales-architecture");
const tenantCompaniesSales = requireModule("tenant-companies-sales");

router.get("/", listResources);
router.post("/", resources, createResource);
router.get("/seat-summary", tenantCompaniesSales, getResourceSeatSummary);
router.get("/seat-assignments", salesArchitectureInUnit, getResourceSeatAssignments);
router.get("/:resourceId/seats", salesArchitecture, listResourceSeats);
router.patch("/:resourceId/seats/:seatNumber/assignment", salesArchitecture, assignResourceSeat);
router.delete("/:resourceId/seats/:seatNumber/assignment", salesArchitecture, releaseResourceSeatAssignment);
router.patch("/:resourceId", resources, updateResource);
router.patch("/:resourceId/assignment", salesArchitecture, assignResource);
router.delete("/:resourceId/assignment", salesArchitecture, releaseResourceAssignment);
router.delete("/:resourceId", resourceManagement, deleteResource);

export default router;
