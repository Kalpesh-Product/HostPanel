// @ts-nocheck
import { Router } from "express";
import upload, { uploadImages } from "../config/multerConfig.js";
import { checkAndDeductCredit } from "../middlewares/creditCheck.js";
import ownCompanyOnly from "../middlewares/ownCompanyOnly.js";
import {
  acquireWebsiteEditLock,
  getWebsiteEditLock,
  releaseWebsiteEditLock,
} from "../controllers/websiteControllers/websiteEditLockControllers.js";

import {
  createTemplate,
  getTemplate,
  editTemplate,
  getTemplates,
  getInActiveTemplates,
  activateTemplate,
  getInActiveTemplate,
  saveTemplateDraft,
  publishWebsite,
} from "../controllers/websiteControllers/websiteTemplateControllers.js";
import {
  createTemplateChangeRequest,
  getTemplateChangeSummary,
  getTemplateAvailability,
} from "../controllers/websiteTemplateChangeController.js";

const router = Router();
router.use(ownCompanyOnly);
router.post("/editing-lock/acquire", acquireWebsiteEditLock);
router.get("/editing-lock", getWebsiteEditLock);
router.post("/editing-lock/release", releaseWebsiteEditLock);
router.post(
  "/create-website",
  uploadImages.any(),
  ownCompanyOnly,
  createTemplate,
);
router.patch(
  "/edit-website",
  uploadImages.any(),
  ownCompanyOnly,
  checkAndDeductCredit,
  editTemplate,
);
router.patch("/activate-website", activateTemplate);
router.get("/get-website/:companyName", getTemplate);
router.get("/get-websites", getTemplates);
router.get("/get-inactive-website", getInActiveTemplate);
router.get("/get-inactive-websites", getInActiveTemplates);
router.post("/save-website-draft", uploadImages.any(), ownCompanyOnly, saveTemplateDraft);
router.post("/publish-website", publishWebsite);
router.get("/template-change/summary", getTemplateChangeSummary);
router.get("/template-change/availability", getTemplateAvailability);
router.post("/template-change/requests", createTemplateChangeRequest);

export default router;

