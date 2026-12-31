import express from "express";
import { getMyCalendar, createCalendarEvent, respondToCalendarEvent } from "../controllers/calendarController.js";
import { requireModuleInSessionUnit } from "../middlewares/requireModule.js";

const router = express.Router();

// Module locks: at least one of these must be switched on.
const calendar = requireModuleInSessionUnit("calendar");

router.get("/my-calendar", calendar, getMyCalendar);
router.post("/events", calendar, createCalendarEvent);
router.post("/events/:id/respond", calendar, respondToCalendarEvent);

export default router;