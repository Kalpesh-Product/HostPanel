// @ts-nocheck
import express from "express";
import upload, { uploadDocuments } from "../config/multerConfig.js";
import requireModule from "../middlewares/requireModule.js";
import { resolveRequestedWorkspaceId } from "../utils/workspaceScope.js";
import {
  getComplianceDocuments,
  createComplianceDocumentHandler,
  updateComplianceDocumentHandler,
  archiveComplianceDocumentHandler,
  uploadComplianceDocumentFile,
  getComplianceDocumentFile,
  getAgreementVault,
} from "../controllers/financeComplianceController.js";
import { uploadLandlordAgreement } from "../controllers/landlordController.js";
import {
  getDepartmentFinance,
  submitBudgetRequest,
  addMonthlyExpense,
  updateMonthlyExpenseStatus,
  recordAdditionalExpensePayment,
  upsertReminder,
  importFinanceSnapshot,
  submitVendor,
  submitExtraBudget,
  uploadInvoice,
  sendReminder,
  resetRejectedAnnualBudget,
  listFinanceSnapshot,
  getTenantBillingSnapshot,
  markTenantSecurityDepositPaid,
  generateTenantSecurityDepositInvoice,
  sendTenantSecurityDepositInvoice,
  resetTenantSecurityDepositInvoice,
  applyFinanceApprovalDecision,
  getPayrollSnapshot,
  getMyPayslips,
  processPayrollPayment,
  generatePayslip,
  sendPayslip,
  retryPayslipEmails,
  listVendors,
  createVendorQuick,
  getTenantRentRecords,
  markTenantRentPaid,
  returnTenantRentProof,
  getVirtualOfficeRentRecords,
  markVirtualOfficeRentPaid,
  getIncomeLedgerRecords,
  getBookingPayoutRevenue,
  listRevenueEntries,
  createRevenueEntry,
  confirmRevenueEntry,
  reverseRevenueEntry,
} from "../controllers/financeController.js";
import {
  getLandlords,
  createLandlord,
  updateLandlord,
  archiveLandlord,
  getLandlordRent,
  createLandlordRent,
  generateLandlordRent,
  updateLandlordRent,
  recordLandlordRentPaymentHandler,
  voidLandlordRentPaymentHandler,
  applyLandlordRentEscalation,
} from "../controllers/landlordController.js";
import {
  getCashflow,
  getPnlTrend,
  getCashflowProjection,
  getDepartmentProjection,
  getPaymentCalendar,
  getVendorLedgerList,
  getVendorLedgerDetail,
  updateVendorHandler,
  archiveVendorHandler,
  getFinanceAuditTrail,
  getMultiYearSnapshot,
} from "../controllers/financeOpsController.js";
import {
  getSqftMetrics,
  getUtilityMeters,
  createUtilityMeterHandler,
  recordUtilityReadingHandler,
  archiveUtilityMeterHandler,
} from "../controllers/financeSpaceController.js";
import {
  getClientInvoices,
  getClientInvoice,
  createClientInvoiceHandler,
  updateClientInvoiceHandler,
  issueClientInvoiceHandler,
  recordClientInvoicePaymentHandler,
  voidClientInvoicePaymentHandler,
  cancelClientInvoiceHandler,
  downloadClientInvoicePdf,
} from "../controllers/financeInvoiceController.js";
import {
  getStatutoryObligations,
  createStatutory,
  updateStatutory,
  payStatutory,
  cancelStatutory,
  getFinanceSops,
  createSop,
  updateSop,
  archiveSop,
} from "../controllers/financeComplianceController.js";

const router = express.Router();

// The dashboard unit switcher reads one unit at a time by passing its id as
// `workspaceId`. Only a founder of more than one unit may widen that (the same
// rule financeController already applies), only on reads, and only to a unit
// they actually belong to — every write keeps the session's workspace.
const financeReadUnitScope = async (req: any, _res: any, next: any) => {
  try {
    const requested = req.query?.workspaceId;
    const active = req.workspaceMembership?.workspace;
    if (req.method === "GET" && requested && active && String(requested) !== String(active)) {
      const scoped = await resolveRequestedWorkspaceId(req);
      if (scoped) req.workspaceMembership.workspace = scoped;
    }
    next();
  } catch (error) {
    next(error);
  }
};

router.use(financeReadUnitScope);

// Module locks. Any one of the listed modules unlocks the route; a finance
// page also opens from its parent module, as in the sidebar. Only an employee's
// own payslips stay open.
const billing = requireModule("billing-payments");
const clientInvoices = requireModule("client-invoices", "billing-payments");
const landlordPayables = requireModule("landlord-payables", "billing-payments");
const landlordRentReads = requireModule("landlord-payables", "billing-payments", "accounting");
const statutory = requireModule("statutory-payments", "billing-payments");
const insights = requireModule("insights", "accounting");
const cashflow = requireModule("cashflow", "accounting");
const vendors = requireModule("vendors", "finance-budget");
const vendorPicker = requireModule("vendors", "finance-budget", "assets");
const budget = requireModule("finance-budget", "finance-management");
const departmentFinance = requireModule("finance-management");
const payroll = requireModule("payroll-management");
const financeReads = requireModule("accounting", "billing-payments", "finance-budget");
const financeSnapshot = requireModule("accounting", "billing-payments", "finance-budget", "finance-management");

router.get("/vendors", vendorPicker, listVendors);
router.post("/vendors", vendorPicker, createVendorQuick);

router.get("/department", departmentFinance, getDepartmentFinance);
router.post("/department/budget-request", departmentFinance, submitBudgetRequest);
router.post("/department/month-expense", budget, addMonthlyExpense);
router.patch("/department/month-expense/status", budget, updateMonthlyExpenseStatus);
router.patch("/department/expense/additional-payment", departmentFinance, recordAdditionalExpensePayment);
router.post("/department/reminder", budget, upsertReminder);
router.post("/department/import-snapshot", budget, importFinanceSnapshot);
router.post("/department/vendor", departmentFinance, submitVendor);
router.post("/department/extra-budget-request", departmentFinance, submitExtraBudget);
router.post("/department/invoice", upload.single("file"), departmentFinance, uploadInvoice);
router.post("/department/send-reminder", departmentFinance, sendReminder);
router.post("/department/reset-rejected", departmentFinance, resetRejectedAnnualBudget);

router.get("/snapshot", financeSnapshot, listFinanceSnapshot);
router.get("/booking-payout-revenue", billing, getBookingPayoutRevenue);

router.get("/tenant-billing", financeReads, getTenantBillingSnapshot);
router.patch("/tenant-billing/:tenantCompanyId", billing, markTenantSecurityDepositPaid);
router.post("/tenant-billing/:tenantCompanyId/invoice/generate", billing, generateTenantSecurityDepositInvoice);
router.post("/tenant-billing/:tenantCompanyId/invoice/send", billing, sendTenantSecurityDepositInvoice);
router.post("/tenant-billing/:tenantCompanyId/invoice/reset", billing, resetTenantSecurityDepositInvoice);

// Tenant rent receivables (monthly) — list for the finance tab + verify/close.
router.get("/tenant-rent", financeReads, getTenantRentRecords);
router.patch("/tenant-rent/:rentId/mark-paid", upload.single("receipt"), billing, markTenantRentPaid);
router.patch("/tenant-rent/:rentId/return-proof", billing, returnTenantRentProof);

// Virtual office rent — snapshot of each contract's current billing period.
router.get("/virtual-office-rent", financeReads, getVirtualOfficeRentRecords);
router.patch("/virtual-office-rent/:recordId/mark-paid", upload.single("receipt"), billing, markVirtualOfficeRentPaid);

// Landlord rent PAYABLES — the mirror of tenant rent: what the workspace owes
// the owners of the spaces it operates. Reads and writes are finance-privileged
// only (segregation of duties) and scoped to the active or authorized unit.
router.get("/landlords", landlordPayables, getLandlords);
router.post("/landlords", landlordPayables, createLandlord);
router.patch("/landlords/:landlordId", landlordPayables, updateLandlord);
router.patch("/landlords/:landlordId/archive", landlordPayables, archiveLandlord);

// Standing-rent escalation is an explicit, audited action — never automatic.
router.patch("/landlords/:landlordId/escalation", landlordPayables, applyLandlordRentEscalation);

router.get("/landlord-rent", landlordRentReads, getLandlordRent);
router.post("/landlord-rent", landlordPayables, createLandlordRent);
router.post("/landlord-rent/generate", landlordPayables, generateLandlordRent);
router.patch("/landlord-rent/:rentId", landlordPayables, updateLandlordRent);
router.patch("/landlord-rent/:rentId/payment", landlordPayables, recordLandlordRentPaymentHandler);
router.delete("/landlord-rent/:rentId/payment/:paymentId", landlordPayables, voidLandlordRentPaymentHandler);

// ── Client invoices (accounts receivable) ───────────────────────────────────
// A numbered legal document: issue → collect → void/cancel. Every collection
// posts NET revenue to the income ledger so AR reaches P&L and cashflow.
router.get("/invoices", clientInvoices, getClientInvoices);
router.post("/invoices", clientInvoices, createClientInvoiceHandler);
router.get("/invoices/:invoiceId", clientInvoices, getClientInvoice);
router.patch("/invoices/:invoiceId", clientInvoices, updateClientInvoiceHandler);
router.patch("/invoices/:invoiceId/issue", clientInvoices, issueClientInvoiceHandler);
router.patch("/invoices/:invoiceId/payment", clientInvoices, recordClientInvoicePaymentHandler);
router.delete("/invoices/:invoiceId/payment/:paymentId", clientInvoices, voidClientInvoicePaymentHandler);
router.patch("/invoices/:invoiceId/cancel", clientInvoices, cancelClientInvoiceHandler);

// Printable document for a single invoice (pdfkit render of the stored record).
router.get("/invoices/:invoiceId/pdf", clientInvoices, downloadClientInvoicePdf);

// ── Finance ops read models ─────────────────────────────────────────────────
// Cashflow, due calendar and vendor ledger are derived from the ledgers above.
// All finance-privileged; nothing here moves money.
router.get("/cashflow", cashflow, getCashflow);
router.get("/pnl-trend", insights, getPnlTrend);
router.get("/cashflow-projection", insights, getCashflowProjection);
router.get("/department-projection", insights, getDepartmentProjection);
router.get("/payment-calendar", cashflow, getPaymentCalendar);
router.get("/audit-trail", statutory, getFinanceAuditTrail);

// Fiscal-year comparison (Apr–Mar) and the agreement vault (tenant + landlord
// leases). Both are finance-privileged read models: no money moves here.
router.get("/multi-year", insights, getMultiYearSnapshot);
router.get("/agreement-vault", statutory, getAgreementVault);

// ── Space metrics + utility sub-meter billing ───────────────────────────────
// Revenue/expense/profit per sq ft from the unit master, and a meter register
// whose bills are computed from reading deltas (never typed in).
router.get("/sqft-metrics", insights, getSqftMetrics);
router.get("/utility-meters", insights, getUtilityMeters);
router.post("/utility-meters", insights, createUtilityMeterHandler);
router.post("/utility-meters/:meterId/readings", insights, recordUtilityReadingHandler);
router.patch("/utility-meters/:meterId/archive", insights, archiveUtilityMeterHandler);

// Vendor master (list + quick-create above) is completed here with edit,
// archive and a per-vendor ledger.
router.get("/vendor-ledger", vendors, getVendorLedgerList);
router.get("/vendor-ledger/:vendorId", vendors, getVendorLedgerDetail);
router.patch("/vendors/:vendorId", vendors, updateVendorHandler);
router.patch("/vendors/:vendorId/archive", vendors, archiveVendorHandler);

// ── Statutory compliance register ───────────────────────────────────────────
router.get("/statutory", statutory, getStatutoryObligations);
router.post("/statutory", statutory, createStatutory);
router.patch("/statutory/:obligationId", statutory, updateStatutory);
router.patch("/statutory/:obligationId/pay", statutory, payStatutory);
router.patch("/statutory/:obligationId/cancel", statutory, cancelStatutory);

// ── Finance SOP / policy register ───────────────────────────────────────────
router.get("/sops", statutory, getFinanceSops);
router.post("/sops", statutory, createSop);
router.patch("/sops/:sopId/archive", statutory, archiveSop);
router.patch("/sops/:sopId", statutory, updateSop);

// ── Company compliance documents (statutory papers + director KYC) ──────────
router.get("/compliance-documents", statutory, getComplianceDocuments);
router.post("/compliance-documents", statutory, createComplianceDocumentHandler);
router.patch("/compliance-documents/:documentId", statutory, updateComplianceDocumentHandler);
router.patch("/compliance-documents/:documentId/archive", statutory, archiveComplianceDocumentHandler);
// The scanned paper itself, kept in a private bucket. The read route answers
// through the authenticated finance API.
router.post("/compliance-documents/:documentId/attachment", uploadDocuments.single("file"), statutory, uploadComplianceDocumentFile);
router.get("/compliance-documents/:documentId/attachment", statutory, getComplianceDocumentFile);

// Landlord agreement copy — the executed lease, stored so finance never has to
// ask operations for a PDF before releasing a payment.
router.post("/landlords/:landlordId/agreement", upload.single("agreement"), landlordPayables, uploadLandlordAgreement);

// Income ledger — append-only revenue register read by Accounting/P&L & History.
router.get("/income-ledger", financeReads, getIncomeLedgerRecords);

// Manual revenue (Workation / Alternate) — finance-created, Pending → Received,
// corrections via reversal entries.
router.get("/revenue-entries", financeReads, listRevenueEntries);
router.post("/revenue-entries", upload.single("document"), billing, createRevenueEntry);
router.patch("/revenue-entries/:entryId/confirm", billing, confirmRevenueEntry);
router.post("/revenue-entries/:entryId/reverse", billing, reverseRevenueEntry);

router.post("/approval/decision", budget, applyFinanceApprovalDecision);

router.get("/payroll/snapshot", financeReads, getPayrollSnapshot);
router.get("/payroll/my-payslips", getMyPayslips);
router.post("/payroll/process-payment", billing, processPayrollPayment);
router.post("/payroll/generate-payslip", payroll, generatePayslip);
router.post("/payroll/send-payslip", payroll, sendPayslip);
router.post("/payroll/retry-payslip-emails", payroll, retryPayslipEmails);

export default router;
