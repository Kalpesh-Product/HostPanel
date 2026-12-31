import express from "express";
import upload from "../config/multerConfig.js";
import {
    createMeetingRoom,
    getMeetingRooms,
    getMeetingRoomById,
    updateMeetingRoom,
    deleteMeetingRoom,
} from "../controllers/meetingRoomController.js";

import {
    createBooking,
    getBookings,
    getMyBookings,
    getBookingById,
    getBookingsByTenantCompany,
    cancelBooking,
    updateBooking,
    respondToInvite,
    addBookingInvites,
    getExternalClients,
    createExternalClient,
    sendExternalBookingConfirmation,
    generateBookingInvoice,
    sendBookingInvoice,
    resetBookingInvoice,
} from "../controllers/meetingRoomBookingController.js";
import { requireModuleInSessionUnit, unlessTenant } from "../middlewares/requireModule.js";

const router = express.Router();

// Module locks: at least one of these must be switched on.
const meetingRooms = requireModuleInSessionUnit(
  "accounting",
  "billing-payments",
  "bookings",
  "calendar",
  "finance-budget",
  "meeting-room-management",
  "meeting-room-system",
  "tenant-companies-admin",
  "tenant-companies-sales",
);
const meetingRoomSystem = requireModuleInSessionUnit("meeting-room-system");
const inviteReplies = unlessTenant(requireModuleInSessionUnit("calendar", "meeting-room-system"));
const billing = requireModuleInSessionUnit("billing-payments");
const tenantCompanies = requireModuleInSessionUnit("tenant-companies-admin", "tenant-companies-sales");

// ======================
// MEETING ROOMS ROUTES
// ======================

// Room Management — named/prefixed routes first
router.post("/", meetingRooms, createMeetingRoom);                    // Create new room
router.get("/workspace/:workspaceId", meetingRooms, getMeetingRooms); // Get all rooms in workspace

// ======================
// MEETING ROOM BOOKINGS ROUTES
// ======================

// Client lookup for External Bookings — must come before /:id to avoid route conflict
router.get("/clients", getExternalClients);             // Get external clients (with optional search)
router.post("/clients", createExternalClient);          // Create external client (or return existing)

// Booking Management — all /bookings/* routes before /:id wildcard
router.post("/bookings", upload.fields([
    { name: "paymentProof", maxCount: 1 },
    { name: "idProofFile", maxCount: 1 },
]), createBooking); // Create booking
router.get("/bookings", getBookings); // All bookings in the active workspace
router.get("/bookings/workspace/:workspaceId", getBookings); // All bookings in workspace
router.get("/bookings/my", meetingRooms, getMyBookings);                  // Current user's bookings
router.get("/bookings/tenant-company/:tenantCompanyId", tenantCompanies, getBookingsByTenantCompany); // Bookings by tenant company
router.get("/bookings/:id", meetingRooms, getBookingById);                // Single booking details
router.patch("/bookings/:id", updateBooking);                  // Reschedule or extend booking
router.patch("/bookings/:id/cancel", cancelBooking);           // Cancel booking
router.post("/bookings/:id/invites", meetingRoomSystem, addBookingInvites);       // Add invitees after booking
router.post("/bookings/:id/respond", inviteReplies, respondToInvite);         // Accept or reject invite
router.post("/bookings/:id/send-confirmation", sendExternalBookingConfirmation); // Email confirmation to external client
router.post("/bookings/:id/generate-invoice", billing, generateBookingInvoice);
router.post("/bookings/:id/send-invoice", billing, sendBookingInvoice);
router.post("/bookings/:id/reset-invoice", billing, resetBookingInvoice);

// Room Management — wildcard /:id routes last to avoid shadowing named routes above
router.get("/:id", meetingRooms, getMeetingRoomById);                 // Get single room
router.put("/:id", meetingRooms, updateMeetingRoom);                  // Update room
router.delete("/:id", meetingRooms, deleteMeetingRoom);               // Soft delete room

export default router;
