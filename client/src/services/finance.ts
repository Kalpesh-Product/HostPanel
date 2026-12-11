import { axiosPrivate } from '../utils/axios';

const unwrap = <T = any>(response: any): T =>
  response?.data?.data ?? response?.data ?? response;

export interface BookingPayoutRevenue {
  id: string;
  bookingCode: string;
  bookingType: string;
  resourceName: string;
  guestName: string;
  amount: number;
  currency: string;
  status: 'Requested' | 'Paid';
  requestedAt: string;
  paidAt?: string | null;
  invoicePdfUrl: string;
}

export const getBookingPayoutRevenue = async (workspaceId?: string) => {
  const response = await axiosPrivate.get('/api/finance/booking-payout-revenue', {
    params: workspaceId ? { workspaceId } : undefined,
  });
  return unwrap<BookingPayoutRevenue[]>(response);
};

/**
 * Get the full finance snapshot for a given fiscal year.
 */
export const getFinanceSnapshot = async (fiscalYear: string, workspaceId?: string) => {
  const response = await axiosPrivate.get('/api/finance/snapshot', {
    params: { fiscalYear, ...(workspaceId ? { workspaceId } : {}) },
  });
  return unwrap(response);
};

/**
 * Apply an approval decision (Approved / Rejected / Discuss) on an annual or extra finance request.
 */
export const applyFinanceApprovalDecision = async (
  type: string,
  id: string,
  payload: { status: string; fiscalYear?: string; scope?: 'owner' | 'financeManager'; note?: string; temporaryFounderOverride?: boolean; workspaceId?: string },
) => {
  const response = await axiosPrivate.post('/api/finance/approval/decision', {
    requestId: id,
    requestType: type,
    decision: payload.status,
    scope: payload.scope,
    comment: payload.note,
    fiscalYear: payload.fiscalYear,
    temporaryFounderOverride: payload.temporaryFounderOverride === true,
    ...(payload.workspaceId ? { workspaceId: payload.workspaceId } : {}),
  });
  return unwrap(response);
};

/**
 * Mark a monthly expense as paid (or update its payment status).
 */
export const updateMonthlyExpenseStatus = async (payload: {
  planId: string;
  expenseKey: string;
  paymentStatus: string;
  actualAmount?: number;
  fiscalYear?: string;
  monthKey?: string;
  expenseId?: string;
  department?: string;
  status?: string;
  workspaceId?: string;
}) => {
  const response = await axiosPrivate.patch(
    '/api/finance/department/month-expense/status',
    payload,
  );
  return unwrap(response);
};

/**
 * Record an additional payment against an expense line while its projected
 * amount remains. The amount accumulates into the line's actualAmount and the
 * line re-enters "Payment Pending" until Finance executes the installment.
 */
export const recordAdditionalExpensePayment = async (payload: {
  planId: string;
  fiscalYear?: string;
  monthKey: string;
  expenseId: string;
  amount: number;
}) => {
  const response = await axiosPrivate.patch(
    '/api/finance/department/expense/additional-payment',
    payload,
  );
  return unwrap(response);
};

// --- Department Finance Page V2 ---

export const getDepartmentFinanceData = async (fiscalYear: string, department: string, workspaceId?: string) => {
  const response = await axiosPrivate.get('/api/finance/department', {
    params: { fiscalYear, department, ...(workspaceId ? { workspaceId } : {}) },
  });
  return unwrap(response);
};

/**
 * Add a new expense line to an APPROVED department plan's month.
 * Server enforces approval status + monthly budget cap (incl. approved extras).
 */
export const addMonthlyExpense = async (payload: Record<string, any>) => {
  const response = await axiosPrivate.post('/api/finance/department/month-expense', payload);
  return unwrap(response);
};

export const importFinanceSnapshot = async (payload: Record<string, any>) => {
  const response = await axiosPrivate.post('/api/finance/department/import-snapshot', payload);
  return unwrap(response);
};

export const resetRejectedAnnualBudget = async (payload: Record<string, any>) => {
  const response = await axiosPrivate.post('/api/finance/department/reset-rejected', payload);
  return unwrap(response);
};

export const sendReminder = async (payload: Record<string, any>) => {
  const response = await axiosPrivate.post('/api/finance/department/send-reminder', payload);
  return unwrap(response);
};

export const submitBudgetRequest = async (payload: Record<string, any>) => {
  const response = await axiosPrivate.post('/api/finance/department/budget-request', payload);
  return unwrap(response);
};

export const submitVendor = async (payload: Record<string, any>) => {
  const response = await axiosPrivate.post('/api/finance/department/vendor', payload);
  return unwrap(response);
};

export const submitExtraBudget = async (payload: Record<string, any>) => {
  const response = await axiosPrivate.post('/api/finance/department/extra-budget-request', payload);
  return unwrap(response);
};

export const uploadInvoice = async (formData: FormData) => {
  const response = await axiosPrivate.post('/api/finance/department/invoice', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return unwrap(response);
};

// --- Existing Services ---

export const getMyPayslips = async () => {
  const response = await axiosPrivate.get("/api/finance/payroll/my-payslips");
  return unwrap(response);
};

export const getTenantBillingSnapshot = async (params?: Record<string, any>) => {
  const response = await axiosPrivate.get("/api/finance/tenant-billing", { params });
  return unwrap(response);
};

export const markTenantSecurityDepositPaid = async (tenantId: string, payload: Record<string, any> = {}) => {
  const response = await axiosPrivate.patch(`/api/finance/tenant-billing/${tenantId}`, payload);
  return unwrap(response);
};

export const generateTenantSecurityDepositInvoice = async (tenantId: string) => {
  const response = await axiosPrivate.post(`/api/finance/tenant-billing/${tenantId}/invoice/generate`);
  return unwrap(response);
};

export const sendTenantSecurityDepositInvoice = async (tenantId: string) => {
  const response = await axiosPrivate.post(`/api/finance/tenant-billing/${tenantId}/invoice/send`);
  return unwrap(response);
};

export const resetTenantSecurityDepositInvoice = async (tenantId: string) => {
  const response = await axiosPrivate.post(`/api/finance/tenant-billing/${tenantId}/invoice/reset`);
  return unwrap(response);
};

// --- Tenant Rent (monthly receivables) ---

export const getTenantRentRecords = async (params?: Record<string, any>) => {
  const response = await axiosPrivate.get("/api/finance/tenant-rent", { params });
  return unwrap(response);
};

export const markTenantRentPaid = async (rentId: string, payload: Record<string, any> = {}, receipt?: File | null) => {
  if (receipt) {
    const formData = new FormData();
    Object.entries(payload).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== "") formData.append(key, value as any);
    });
    formData.append("receipt", receipt);
    const response = await axiosPrivate.patch(`/api/finance/tenant-rent/${rentId}/mark-paid`, formData, {
      headers: { "Content-Type": "multipart/form-data" },
    });
    return unwrap(response);
  }
  const response = await axiosPrivate.patch(`/api/finance/tenant-rent/${rentId}/mark-paid`, payload);
  return unwrap(response);
};

export const returnTenantRentProof = async (rentId: string, payload: Record<string, any> = {}) => {
  const response = await axiosPrivate.patch(`/api/finance/tenant-rent/${rentId}/return-proof`, payload);
  return unwrap(response);
};

// --- Virtual Office Rent (current billing periods) ---

export const getVirtualOfficeRentRecords = async (params?: Record<string, any>) => {
  const response = await axiosPrivate.get("/api/finance/virtual-office-rent", { params });
  return unwrap(response);
};

export const markVirtualOfficeRentPaid = async (recordId: string, payload: Record<string, any> = {}, receipt?: File | null) => {
  if (receipt) {
    const formData = new FormData();
    Object.entries(payload).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== "") formData.append(key, value as any);
    });
    formData.append("receipt", receipt);
    const response = await axiosPrivate.patch(`/api/finance/virtual-office-rent/${recordId}/mark-paid`, formData, {
      headers: { "Content-Type": "multipart/form-data" },
    });
    return unwrap(response);
  }
  const response = await axiosPrivate.patch(`/api/finance/virtual-office-rent/${recordId}/mark-paid`, payload);
  return unwrap(response);
};

// --- Income Ledger (append-only revenue register; feeds Accounting/P&L + History) ---

export const getFinanceIncomeLedger = async (params?: Record<string, any>) => {
  const response = await axiosPrivate.get("/api/finance/income-ledger", { params });
  return unwrap(response);
};

// --- Manual Revenue (Workation / Alternate) ---

export const getFinanceRevenueEntries = async (params?: Record<string, any>) => {
  const response = await axiosPrivate.get("/api/finance/revenue-entries", { params });
  return unwrap(response);
};

export const createFinanceRevenueEntry = async (payload: Record<string, any>) => {
  const formData = new FormData();
  Object.entries(payload).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== "") {
      formData.append(key, value as any);
    }
  });
  return axiosPrivate.post("/api/finance/revenue-entries", formData, {
    headers: { "Content-Type": "multipart/form-data" },
  });
};

export const confirmFinanceRevenueEntry = async (entryId: string, payload: Record<string, any> = {}) => {
  const response = await axiosPrivate.patch(`/api/finance/revenue-entries/${entryId}/confirm`, payload);
  return unwrap(response);
};

export const reverseFinanceRevenueEntry = async (entryId: string, payload: Record<string, any> = {}) => {
  const response = await axiosPrivate.post(`/api/finance/revenue-entries/${entryId}/reverse`, payload);
  return unwrap(response);
};

export const getPayrollSnapshot = async (params?: Record<string, any>) => {
  const response = await axiosPrivate.get("/api/finance/payroll/snapshot", { params });
  return unwrap(response);
};

export const processPayrollPayment = async (cycleId: string, profileId: string, payload: Record<string, any> = {}) => {
  const response = await axiosPrivate.post("/api/finance/payroll/process-payment", { cycleId, profileId, ...payload });
  return unwrap(response);
};

export const generatePayrollPayslip = async (cycleId: string, profileId: string) => {
  const response = await axiosPrivate.post("/api/finance/payroll/generate-payslip", { cycleId, profileId });
  return unwrap(response);
};

export const sendPayrollPayslip = async (payslipId: string) => {
  const response = await axiosPrivate.post("/api/finance/payroll/send-payslip", { payslipId });
  return unwrap(response);
};

// ── Landlord rent payables (rent we owe property owners) ────────────────────
// Every endpoint is finance-privileged on the server: the workspace is taken
// from the session, never from these params, so the UI cannot reach another
// workspace's landlord ledger.

export const getFinanceLandlords = async (params?: Record<string, any>, workspaceId?: string) => {
  const response = await axiosPrivate.get("/api/finance/landlords", { params: { ...params, workspaceId: workspaceId ?? params?.workspaceId } });
  return unwrap(response);
};

export const createFinanceLandlord = async (payload: Record<string, any>, workspaceId?: string) => {
  const response = await axiosPrivate.post("/api/finance/landlords", payload, { params: { workspaceId } });
  return unwrap(response);
};

export const updateFinanceLandlord = async (landlordId: string, payload: Record<string, any>, workspaceId?: string) => {
  const response = await axiosPrivate.patch(`/api/finance/landlords/${landlordId}`, payload, { params: { workspaceId } });
  return unwrap(response);
};

/** Soft archive — payables already raised keep resolving this landlord's name. */
export const archiveFinanceLandlord = async (landlordId: string, archived = true, workspaceId?: string) => {
  const response = await axiosPrivate.patch(`/api/finance/landlords/${landlordId}/archive`, { archived }, { params: { workspaceId } });
  return unwrap(response);
};

export const getLandlordRentRecords = async (params?: Record<string, any>, workspaceId?: string) => {
  const response = await axiosPrivate.get("/api/finance/landlord-rent", { params: { ...params, workspaceId: workspaceId ?? params?.workspaceId } });
  return unwrap(response);
};

export const createLandlordRentRecord = async (payload: Record<string, any>, workspaceId?: string) => {
  const response = await axiosPrivate.post("/api/finance/landlord-rent", payload, { params: { workspaceId } });
  return unwrap(response);
};

/** Idempotent: re-running for a month never double-charges a landlord. */
export const generateLandlordRentMonth = async (periodKey: string, workspaceId?: string) => {
  const response = await axiosPrivate.post("/api/finance/landlord-rent/generate", { periodKey }, { params: { workspaceId } });
  return unwrap(response);
};

export const updateLandlordRentRecord = async (rentId: string, payload: Record<string, any>, workspaceId?: string) => {
  const response = await axiosPrivate.patch(`/api/finance/landlord-rent/${rentId}`, payload, { params: { workspaceId } });
  return unwrap(response);
};

export const recordLandlordRentPayment = async (rentId: string, payload: Record<string, any>, workspaceId?: string) => {
  const response = await axiosPrivate.patch(`/api/finance/landlord-rent/${rentId}/payment`, payload, { params: { workspaceId } });
  return unwrap(response);
};

/** Append-only reversal: the payment stays in the ledger as voided. */
export const voidLandlordRentPayment = async (rentId: string, paymentId: string, reason: string, workspaceId?: string) => {
  const response = await axiosPrivate.delete(`/api/finance/landlord-rent/${rentId}/payment/${paymentId}`, {
    params: { workspaceId },
    data: { reason },
  });
  return unwrap(response);
};

export const retryPayrollPayslipEmails = async (cycleId: string) => {
  const response = await axiosPrivate.post("/api/finance/payroll/retry-payslip-emails", { cycleId });
  return unwrap(response);
};
