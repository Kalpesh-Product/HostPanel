import express from "express";
import {
    createTicket,
    getTickets,
    getTicketById,
    updateTicket,
    deleteTicket,
    getIssueSuggestions,
    createTicketIssue,
    recordIssueUsage,
} from "../controllers/ticketController.js";
import verifyJwt from "../middlewares/verifyJwt.js";
import upload from "../config/multerConfig.js";
import { proxyTicketAttachment } from "../controllers/attachmentProxyController.js";
import { requireModuleInSessionUnit, unlessTenant } from "../middlewares/requireModule.js";

const router = express.Router();

// Module locks: at least one of these must be switched on.
const ticketUsers = requireModuleInSessionUnit("assets", "printouts", "tasks", "tickets");
const tickets = requireModuleInSessionUnit("tickets");
const ticketsOrTenant = unlessTenant(tickets);
const newTickets = unlessTenant(requireModuleInSessionUnit("assets", "tickets")); // Assigned Assets raises issues too.

// Apply auth middleware to all ticket routes
router.use(verifyJwt);

router.get("/attachments/file", proxyTicketAttachment);       // GET /api/tickets/attachments/file
router.post("/", newTickets, upload.array("attachments", 5), createTicket); // POST /api/tickets
router.get("/", ticketsOrTenant, getTickets);                                 // GET /api/tickets
router.get("/issue-suggestions", ticketsOrTenant, getIssueSuggestions);       // GET /api/tickets/issue-suggestions
router.post("/issues", tickets, createTicketIssue);                   // POST /api/tickets/issues (custom issue)
router.post("/issues/usage", tickets, recordIssueUsage);              // POST /api/tickets/issues/usage
router.get("/:id", ticketUsers, getTicketById);                           // GET /api/tickets/:id
router.put("/:id", ticketUsers, updateTicket);                            // PUT /api/tickets/:id
router.patch("/:id", tickets, updateTicket);                          // PATCH /api/tickets/:id
router.delete("/:id", ticketUsers, deleteTicket);                         // DELETE /api/tickets/:id

export default router;