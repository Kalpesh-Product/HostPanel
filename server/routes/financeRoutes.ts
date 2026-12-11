// @ts-nocheck
import express from "express";
import upload, { uploadDocuments } from "../config/multerConfig.js";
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

router.get("/vendors", listVendors);
router.post("/vendors", createVendorQuick);

router.get("/department", getDepartmentFinance);
router.post("/department/budget-request", submitBudgetRequest);
router.post("/department/month-expense", addMonthlyExpense);
router.patch("/department/month-expense/status", updateMonthlyExpenseStatus);
router.patch("/department/expense/additional-payment", recordAdditionalExpensePayment);
router.post("/department/reminder", upsertReminder);
router.post("/department/import-snapshot", importFinanceSnapshot);
router.post("/department/vendor", submitVendor);
router.post("/department/extra-budget-request", submitExtraBudget);
router.post("/department/invoice", upload.single("file"), uploadInvoice);
router.post("/department/send-reminder", sendReminder);
router.post("/department/reset-rejected", resetRejectedAnnualBudget);

router.get("/snapshot", listFinanceSnapshot);
router.get("/booking-payout-revenue", getBookingPayoutRevenue);

router.get("/tenant-billing", getTenantBillingSnapshot);
router.patch("/tenant-billing/:tenantCompanyId", markTenantSecurityDepositPaid);
router.post("/tenant-billing/:tenantCompanyId/invoice/generate", generateTenantSecurityDepositInvoice);
router.post("/tenant-billing/:tenantCompanyId/invoice/send", sendTenantSecurityDepositInvoice);
router.post("/tenant-billing/:tenantCompanyId/invoice/reset", resetTenantSecurityDepositInvoice);

// Tenant rent receivables (monthly) — list for the finance tab + verify/close.
router.get("/tenant-rent", getTenantRentRecords);
router.patch("/tenant-rent/:rentId/mark-paid", upload.single("receipt"), markTenantRentPaid);
router.patch("/tenant-rent/:rentId/return-proof", returnTenantRentProof);

// Virtual office rent — snapshot of each contract's current billing period.
router.get("/virtual-office-rent", getVirtualOfficeRentRecords);
router.patch("/virtual-office-rent/:recordId/mark-paid", upload.single("receipt"), markVirtualOfficeRentPaid);

// Landlord rent PAYABLES — the mirror of tenant rent: what the workspace owes
// the owners of the spaces it operates. Reads and writes are finance-privileged
// only (segregation of duties) and scoped to the active or authorized unit.
router.get("/landlords", getLandlords);
router.post("/landlords", createLandlord);
router.patch("/landlords/:landlordId", updateLandlord);
router.patch("/landlords/:landlordId/archive", archiveLandlord);

// Standing-rent escalation is an explicit, audited action — never automatic.
router.patch("/landlords/:landlordId/escalation", applyLandlordRentEscalation);

router.get("/landlord-rent", getLandlordRent);
router.post("/landlord-rent", createLandlordRent);
router.post("/landlord-rent/generate", generateLandlordRent);
router.patch("/landlord-rent/:rentId", updateLandlordRent);
router.patch("/landlord-rent/:rentId/payment", recordLandlordRentPaymentHandler);
router.delete("/landlord-rent/:rentId/payment/:paymentId", voidLandlordRentPaymentHandler);

// ── Client invoices (accounts receivable) ───────────────────────────────────
// A numbered legal document: issue → collect → void/cancel. Every collection
// posts NET revenue to the income ledger so AR reaches P&L and cashflow.
router.get("/invoices", getClientInvoices);
router.post("/invoices", createClientInvoiceHandler);
router.get("/invoices/:invoiceId", getClientInvoice);
router.patch("/invoices/:invoiceId", updateClientInvoiceHandler);
router.patch("/invoices/:invoiceId/issue", issueClientInvoiceHandler);
router.patch("/invoices/:invoiceId/payment", recordClientInvoicePaymentHandler);
router.delete("/invoices/:invoiceId/payment/:paymentId", voidClientInvoicePaymentHandler);
router.patch("/invoices/:invoiceId/cancel", cancelClientInvoiceHandler);

// Printable document for a single invoice (pdfkit render of the stored record).
router.get("/invoices/:invoiceId/pdf", downloadClientInvoicePdf);

// ── Finance ops read models ─────────────────────────────────────────────────
// Cashflow, due calendar and vendor ledger are derived from the ledgers above.
// All finance-privileged; nothing here moves money.
router.get("/cashflow", getCashflow);
router.get("/pnl-trend", getPnlTrend);
router.get("/cashflow-projection", getCashflowProjection);
router.get("/department-projection", getDepartmentProjection);
router.get("/payment-calendar", getPaymentCalendar);
router.get("/audit-trail", getFinanceAuditTrail);

// Fiscal-year comparison (Apr–Mar) and the agreement vault (tenant + landlord
// leases). Both are finance-privileged read models: no money moves here.
router.get("/multi-year", getMultiYearSnapshot);
router.get("/agreement-vault", getAgreementVault);

// ── Space metrics + utility sub-meter billing ───────────────────────────────
// Revenue/expense/profit per sq ft from the unit master, and a meter register
// whose bills are computed from reading deltas (never typed in).
router.get("/sqft-metrics", getSqftMetrics);
router.get("/utility-meters", getUtilityMeters);
router.post("/utility-meters", createUtilityMeterHandler);
router.post("/utility-meters/:meterId/readings", recordUtilityReadingHandler);
router.patch("/utility-meters/:meterId/archive", archiveUtilityMeterHandler);

// Vendor master (list + quick-create above) is completed here with edit,
// archive and a per-vendor ledger.
router.get("/vendor-ledger", getVendorLedgerList);
router.get("/vendor-ledger/:vendorId", getVendorLedgerDetail);
router.patch("/vendors/:vendorId", updateVendorHandler);
router.patch("/vendors/:vendorId/archive", archiveVendorHandler);

// ── Statutory compliance register ───────────────────────────────────────────
router.get("/statutory", getStatutoryObligations);
router.post("/statutory", createStatutory);
router.patch("/statutory/:obligationId", updateStatutory);
router.patch("/statutory/:obligationId/pay", payStatutory);
router.patch("/statutory/:obligationId/cancel", cancelStatutory);

// ── Finance SOP / policy register ───────────────────────────────────────────
router.get("/sops", getFinanceSops);
router.post("/sops", createSop);
router.patch("/sops/:sopId/archive", archiveSop);
router.patch("/sops/:sopId", updateSop);

// ── Company compliance documents (statutory papers + director KYC) ──────────
router.get("/compliance-documents", getComplianceDocuments);
router.post("/compliance-documents", createComplianceDocumentHandler);
router.patch("/compliance-documents/:documentId", updateComplianceDocumentHandler);
router.patch("/compliance-documents/:documentId/archive", archiveComplianceDocumentHandler);
// The scanned paper itself, kept in a private bucket. The read route answers
// through the authenticated finance API.
router.post("/compliance-documents/:documentId/attachment", uploadDocuments.single("file"), uploadComplianceDocumentFile);
router.get("/compliance-documents/:documentId/attachment", getComplianceDocumentFile);

// Landlord agreement copy — the executed lease, stored so finance never has to
// ask operations for a PDF before releasing a payment.
router.post("/landlords/:landlordId/agreement", upload.single("agreement"), uploadLandlordAgreement);

// Income ledger — append-only revenue register read by Accounting/P&L & History.
router.get("/income-ledger", getIncomeLedgerRecords);

// Manual revenue (Workation / Alternate) — finance-created, Pending → Received,
// corrections via reversal entries.
router.get("/revenue-entries", listRevenueEntries);
router.post("/revenue-entries", upload.single("document"), createRevenueEntry);
router.patch("/revenue-entries/:entryId/confirm", confirmRevenueEntry);
router.post("/revenue-entries/:entryId/reverse", reverseRevenueEntry);

router.post("/approval/decision", applyFinanceApprovalDecision);

router.get("/payroll/snapshot", getPayrollSnapshot);
router.get("/payroll/my-payslips", getMyPayslips);
router.post("/payroll/process-payment", processPayrollPayment);
router.post("/payroll/generate-payslip", generatePayslip);
router.post("/payroll/send-payslip", sendPayslip);
router.post("/payroll/retry-payslip-emails", retryPayslipEmails);

export default router;
