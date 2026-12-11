import { Router } from "express";
import {
  checkPublicBookingAvailability,
} from "../controllers/leadsControllers.js";

const router = Router();
router.post("/availability", checkPublicBookingAvailability);

export default router;
