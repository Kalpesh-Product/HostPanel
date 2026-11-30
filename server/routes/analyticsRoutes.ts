import { Router } from "express";
import { getAnalyticsOverview, getAnalyticsUnits } from "../controllers/analyticsController.js";

const router = Router();

router.get("/overview", getAnalyticsOverview);
router.get("/units", getAnalyticsUnits);

export default router;
