// @ts-nocheck
import { Router } from "express";
import upload from "../config/multerConfig.js";
import {
    createAssetRequest,
    fulfillAssetRequest,
    getAssetRequests,
    updateAssetRequestStatus,
} from "../controllers/assetRequestController.js";import {
    createAsset,
    deleteAsset,
    getAssetById,
    getAssetSummary,
    getAssets,
    releaseAssetAllocation,
    transferAsset,
    updateAsset
} from "../controllers/assetController.js";
import {
    createCategory,
    createSubCategory,
    getCategories,
    getSubCategories,
    updateCategory,
    updateSubCategory,
} from "../controllers/assetCategoryController.js";
import requireModule, { requireModuleInSessionUnit } from "../middlewares/requireModule.js";

const router = Router();

// Module locks: at least one of these must be switched on.
const assetsInUnit = requireModule("assets");
const assetUsers = requireModule(
  "amc-maintenance-scheduler",
  "assets",
  "it-repair-logs",
  "it-system-access",
  "maintenance-repair-logs",
  "tickets",
);
const assetsOrSystemAccess = requireModule("assets", "it-system-access");
const assets = requireModuleInSessionUnit("assets");
const assetList = requireModuleInSessionUnit(
  "amc-maintenance-scheduler",
  "assets",
  "it-repair-logs",
  "it-system-access",
  "maintenance-repair-logs",
  "tickets",
);

const assetFileUpload = upload.fields([
    { name: "assetImage", maxCount: 1 },
    { name: "warrantyDocument", maxCount: 1 },
]);

router.get("/requests", assets, getAssetRequests);
router.post("/requests", assets, createAssetRequest);
router.patch("/requests/:requestId/status", assets, updateAssetRequestStatus);
router.post("/requests/:requestId/fulfill", assets, fulfillAssetRequest);router.get("/summary", assetsInUnit, getAssetSummary);

router.get("/get-category", assetsInUnit, getCategories);
router.post("/create-asset-category", assetsInUnit, createCategory);
router.patch("/update-asset-category", assetUsers, updateCategory);
router.get("/get-subcategory", assetsInUnit, getSubCategories);
router.post("/create-asset-subcategory", assetsInUnit, createSubCategory);
router.patch("/update-asset-subcategory", assetUsers, updateSubCategory);

router.get("/", assetList, getAssets);
router.post("/", assetFileUpload, assetsInUnit, createAsset);
router.get("/:assetId", assetUsers, getAssetById);
router.patch("/:assetId", assetFileUpload, assetsOrSystemAccess, updateAsset);
router.patch("/:assetId/transfer", assetsInUnit, transferAsset);
router.patch("/:assetId/allocations/:allocationId/release", assetsInUnit, releaseAssetAllocation);
router.delete("/:assetId", assetUsers, deleteAsset);
export default router;