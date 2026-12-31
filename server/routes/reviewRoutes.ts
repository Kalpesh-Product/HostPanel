// @ts-nocheck
import { Router } from "express";
import {
  getReviewsByCompany,
  updateReviewStatus,
} from "../controllers/reviewControllers.js";

import ownCompanyOnly from "../middlewares/ownCompanyOnly.js";

const router = Router();
router.use(ownCompanyOnly);
router.patch("/:reviewId", updateReviewStatus);
router.get("/", getReviewsByCompany);

export default router;

