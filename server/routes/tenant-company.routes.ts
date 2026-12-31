// @ts-nocheck
import express from "express";
import multer from "multer";
import {
  listTenantCompanies,
  getTenantCompanySectors,
  getTenantCompany,
  getMyTenantCompany,
  createTenantCompany,
  updateTenantCompany,
  renewTenantCompany,
  deactivateTenantCompany,
  reactivateTenantCompany,
  assignTenantCompanySpace,
  addTenantCompanyEmployee,
  sendTenantCompanyEmployeeInvite,
  updateTenantCompanyEmployee,
  updateTenantCompanyEmployeeStatus,
  deleteTenantCompanyEmployee,
  assignTenantCompanyManager,
  assignTenantCompanyAdmin,
  getMyTenantCompanyVisitorRequests,
  reviewMyTenantCompanyVisitorRequest,
  uploadTenantCompanyAgreementDocuments,
  getMyTenantCompanyCreditRequests,
  createMyTenantCompanyCreditRequest,
  submitMyTenantCompanyCreditRequestPayment,
  updateTenantCompanyCreditRequest,
  confirmTenantCreditRequestPayment,
  getPendingPaymentVerifications,
  getMyTenantCompanyRent,
  submitMyTenantCompanyRentPayment,
} from "../controllers/tenant-company.controller.js";
import requireModule, { requireModuleInSessionUnit } from "../middlewares/requireModule.js";

const router = express.Router();

// Module locks: at least one of these must be switched on.
const tenantCompaniesSales = requireModuleInSessionUnit("tenant-companies-sales");
const tenantCompanyDetails = requireModuleInSessionUnit(
  "printout-management",
  "tenant-companies-admin",
  "tenant-companies-sales",
);
const tenantCompanies = requireModuleInSessionUnit("tenant-companies-admin", "tenant-companies-sales");
const creditRequests = requireModuleInSessionUnit("billing-payments", "tenant-companies-sales");
const tenantCompanyUsers = requireModuleInSessionUnit(
  "accounting",
  "billing-payments",
  "bookings",
  "co-working-management",
  "finance-budget",
  "meeting-room-system",
  "printout-management",
  "sales-architecture",
  "tenant-companies-admin",
  "tenant-companies-sales",
  "tickets",
);
const tenantCompanyUsersInUnit = requireModule(
  "accounting",
  "billing-payments",
  "bookings",
  "co-working-management",
  "finance-budget",
  "meeting-room-system",
  "printout-management",
  "sales-architecture",
  "tenant-companies-admin",
  "tenant-companies-sales",
  "tickets",
);
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024 } });

// Self-service routes for tenant users (must precede /:id routes)
router.get("/my", getMyTenantCompany);
router.get("/my/visitor-requests", getMyTenantCompanyVisitorRequests);
router.patch("/my/visitor-requests/:visitorId", reviewMyTenantCompanyVisitorRequest);
router.get("/my/credit-requests", getMyTenantCompanyCreditRequests);
router.post("/my/credit-requests", createMyTenantCompanyCreditRequest);
router.post("/my/credit-requests/:requestId/payment", upload.single("paymentProof"), submitMyTenantCompanyCreditRequestPayment);

// Tenant rent (self-service) — must precede /:id routes
router.get("/my/rent", getMyTenantCompanyRent);
router.post("/my/rent/:rentId/payment", upload.single("paymentProof"), submitMyTenantCompanyRentPayment);

// Pending payment verifications (must precede /:id routes)
router.get("/pending-payments", tenantCompanyUsersInUnit, getPendingPaymentVerifications);

// Sectors
router.get("/sectors", tenantCompanies, getTenantCompanySectors);

// CRUD
router.get("/", tenantCompanyUsers, listTenantCompanies);
router.post("/", tenantCompaniesSales, createTenantCompany);
router.get("/:id", tenantCompanyDetails, getTenantCompany);
router.patch("/:id", tenantCompanies, updateTenantCompany);

// Renew
router.post("/:id/renew", tenantCompanies, renewTenantCompany);

// Deactivate (early exit post lock-in) / Reactivate (new space assignment)
router.post("/:id/deactivate", tenantCompaniesSales, deactivateTenantCompany);
router.post("/:id/reactivate", tenantCompaniesSales, reactivateTenantCompany);

// Space
router.post("/:id/space", tenantCompanyUsers, assignTenantCompanySpace);

// Employees
router.post("/:id/employees", tenantCompanies, addTenantCompanyEmployee);
router.post("/:id/employees/:employeeId/send-invite", tenantCompanies, sendTenantCompanyEmployeeInvite);
router.patch("/:id/employees/:employeeId", tenantCompanies, updateTenantCompanyEmployee);
router.patch("/:id/employees/:employeeId/status", tenantCompanies, updateTenantCompanyEmployeeStatus);
router.delete("/:id/employees/:employeeId", tenantCompanies, deleteTenantCompanyEmployee);

// Manager (per-department) / Admin (company-wide, unique)
router.patch("/:id/manager", tenantCompaniesSales, assignTenantCompanyManager);
router.patch("/:id/admin", tenantCompanies, assignTenantCompanyAdmin);

// Agreement documents
router.post("/:id/agreement-documents", upload.array("documents"), tenantCompanies, uploadTenantCompanyAgreementDocuments);

// Credit requests
router.patch("/:id/credit-requests/:requestId", creditRequests, updateTenantCompanyCreditRequest);
router.patch("/:id/credit-requests/:requestId/confirm-payment", tenantCompanyUsers, confirmTenantCreditRequestPayment);

export default router;