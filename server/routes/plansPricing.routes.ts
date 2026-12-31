import express from "express";
import {
    createPricingPackage,
    deletePricingPackage,
    getAvailableTenantResources,
    listPricingPackages,
    updatePricingPackage,
} from "../controllers/plansPricing.controller.js";
import requireModule, { requireModuleInSessionUnit } from "../middlewares/requireModule.js";

const router = express.Router();

// Module locks: at least one of these must be switched on.
const pricing = requireModuleInSessionUnit(
  "co-living-management",
  "co-working-management",
  "hostel-management",
  "meeting-room-management",
  "resource-pricing",
);
const pricingOrTenants = requireModuleInSessionUnit(
  "co-living-management",
  "co-working-management",
  "hostel-management",
  "meeting-room-management",
  "resource-pricing",
  "tenant-companies-admin",
  "tenant-companies-sales",
);
const pricingInUnit = requireModule(
  "co-living-management",
  "co-working-management",
  "hostel-management",
  "meeting-room-management",
  "resource-pricing",
  "tenant-companies-admin",
  "tenant-companies-sales",
);

router.get("/", pricingInUnit, listPricingPackages);
router.get("/available-tenant-resources", pricingOrTenants, getAvailableTenantResources);
router.post("/", pricing, createPricingPackage);
router.patch("/:packageId", pricing, updatePricingPackage);
router.delete("/:packageId", pricing, deletePricingPackage);

export default router;
