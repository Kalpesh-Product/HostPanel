import express from "express";
import upload from "../config/multerConfig.js";
import {
    checkInRoomStayBooking,
    checkOutRoomStayBooking,
    createRoomBooking,
    extendRoomBooking,
    getRoomAvailability,
    getRoomStayAnalytics,
    getRoomStayCheckTimes,
    listGuestRooms,
    listRoomBookings,
    sendRoomStayConfirmation,
    updateRoomBookingStatus,
    updateRoomStayCheckTimes,
} from "../controllers/roomStayController.js";
import { requireModuleInSessionUnit } from "../middlewares/requireModule.js";

const router = express.Router();

// Module locks: at least one of these must be switched on.
const roomStays = requireModuleInSessionUnit(
  "co-living-management",
  "hostel-booking",
  "hostel-management",
  "room-booking",
);
const roomBooking = requireModuleInSessionUnit("hostel-booking", "room-booking");
const roomStaysOrBookings = requireModuleInSessionUnit(
  "bookings",
  "co-living-management",
  "hostel-booking",
  "hostel-management",
  "room-booking",
);
const roomStayManagement = requireModuleInSessionUnit("co-living-management", "hostel-management");

// Room/Dorm inventory itself (add/edit/delete) is managed through the shared
// Resource & Pricing endpoints (/api/v1/resources) now — this route stays
// read-only, used by the room picker when creating a reservation/booking.
router.get("/rooms", roomStays, listGuestRooms);
router.get("/availability", roomBooking, getRoomAvailability);
router.get("/analytics", roomStays, getRoomStayAnalytics);
router.get("/check-times", roomStays, getRoomStayCheckTimes);
router.put("/check-times", roomStayManagement, updateRoomStayCheckTimes);
router.get("/bookings", roomStaysOrBookings, listRoomBookings);
router.post(
    "/bookings",
    upload.fields([
        { name: "idProofFile", maxCount: 1 },
        { name: "securityDepositProof", maxCount: 1 },
    ]),
    roomStays,
    createRoomBooking
);
router.post("/bookings/:bookingId/send-confirmation", roomStaysOrBookings, sendRoomStayConfirmation);
router.patch("/bookings/:bookingId/status", roomStays, updateRoomBookingStatus);
router.patch(
    "/bookings/:bookingId/check-in",
    upload.fields([
        { name: "idProofFile", maxCount: 1 },
        { name: "securityDepositProof", maxCount: 1 },
    ]),
    roomStays,
    checkInRoomStayBooking
);
router.patch("/bookings/:bookingId/check-out", roomBooking, checkOutRoomStayBooking);
router.patch("/bookings/:bookingId/extend", roomBooking, extendRoomBooking);

export default router;
