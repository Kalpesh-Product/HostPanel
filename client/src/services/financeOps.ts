import { axiosPrivate } from '../utils/axios';

const unwrap = <T = any>(response: any): T =>
  response?.data?.data ?? response?.data ?? response;

// Finance ops surface (cashflow, due calendar, vendor ledger) + compliance
// register (statutory obligations, SOPs) + audit trail.
//
// Every endpoint behind these helpers is finance-privileged on the server and
// takes the workspace from the session, so nothing here can address another
// workspace. Kept in its own module so services/finance.ts stays the receivable
// / payable ledger API.

// ── Cashflow + calendar ─────────────────────────────────────────────────────

export const getFinanceCashflow = async (params?: Record<string, any>) => {
  const response = await axiosPrivate.get('/api/finance/cashflow', { params });
  return unwrap(response);
};

export const getFinancePnlTrend = async (params?: Record<string, any>) => {
  const response = await axiosPrivate.get('/api/finance/pnl-trend', { params });
  return unwrap(response);
};

export const getFinanceMultiYearSnapshot = async (params?: Record<string, any>) => {
  const response = await axiosPrivate.get('/api/finance/multi-year', { params });
  return unwrap(response);
};

// ── Space metrics + utility sub-meter billing ───────────────────────────────

export const getFinanceSqftMetrics = async () => {
  const response = await axiosPrivate.get('/api/finance/sqft-metrics');
  return unwrap(response);
};

export const getFinanceAgreementVault = async (params?: Record<string, any>) => {
  const response = await axiosPrivate.get('/api/finance/agreement-vault', { params });
  return unwrap(response);
};

export const getUtilityMeters = async (params?: Record<string, any>) => {
  const response = await axiosPrivate.get('/api/finance/utility-meters', { params });
  return unwrap(response);
};

export const createUtilityMeter = async (payload: Record<string, any>) => {
  const response = await axiosPrivate.post('/api/finance/utility-meters', payload);
  return unwrap(response);
};

export const recordUtilityReading = async (meterId: string, payload: Record<string, any>) => {
  const response = await axiosPrivate.post(`/api/finance/utility-meters/${meterId}/readings`, payload);
  return unwrap(response);
};

export const archiveUtilityMeter = async (meterId: string, archived = true) => {
  const response = await axiosPrivate.patch(`/api/finance/utility-meters/${meterId}/archive`, { archived });
  return unwrap(response);
};

export const getFinanceCashflowProjection = async (params?: Record<string, any>) => {
  const response = await axiosPrivate.get('/api/finance/cashflow-projection', { params });
  return unwrap(response);
};

// ── Client invoices (AR) ────────────────────────────────────────────────────

export const getClientInvoices = async (params?: Record<string, any>) => {
  const response = await axiosPrivate.get('/api/finance/invoices', { params });
  return unwrap(response);
};

export const getClientInvoice = async (invoiceId: string) => {
  const response = await axiosPrivate.get(`/api/finance/invoices/${invoiceId}`);
  return unwrap(response);
};

export const createClientInvoice = async (payload: Record<string, any>) => {
  const response = await axiosPrivate.post('/api/finance/invoices', payload);
  return unwrap(response);
};

export const updateClientInvoice = async (invoiceId: string, payload: Record<string, any>) => {
  const response = await axiosPrivate.patch(`/api/finance/invoices/${invoiceId}`, payload);
  return unwrap(response);
};

export const issueClientInvoice = async (invoiceId: string) => {
  const response = await axiosPrivate.patch(`/api/finance/invoices/${invoiceId}/issue`);
  return unwrap(response);
};

export const recordClientInvoicePayment = async (invoiceId: string, payload: Record<string, any>) => {
  const response = await axiosPrivate.patch(`/api/finance/invoices/${invoiceId}/payment`, payload);
  return unwrap(response);
};

export const voidClientInvoicePayment = async (invoiceId: string, paymentId: string, reason: string) => {
  const response = await axiosPrivate.delete(`/api/finance/invoices/${invoiceId}/payment/${paymentId}`, {
    data: { reason },
  });
  return unwrap(response);
};

export const cancelClientInvoice = async (invoiceId: string, reason: string) => {
  const response = await axiosPrivate.patch(`/api/finance/invoices/${invoiceId}/cancel`, { reason });
  return unwrap(response);
};

// ── Company compliance documents (registrations + director KYC) ─────────────

export const getFinanceDepartmentProjection = async (params?: Record<string, any>) => {
  const response = await axiosPrivate.get('/api/finance/department-projection', { params });
  return response.data?.data ?? response.data;
};

/**
 * Download a client invoice as a PDF. Uses a blob request (not a link) because
 * the route is bearer-token authenticated, so a plain anchor would arrive
 * unauthenticated and 401.
 */
export const downloadClientInvoicePdf = async (invoiceId: string, fileName?: string) => {
  const response = await axiosPrivate.get(`/api/finance/invoices/${invoiceId}/pdf`, {
    responseType: 'blob',
  });
  const blob = new Blob([response.data], { type: 'application/pdf' });
  const objectUrl = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = objectUrl;
  anchor.download = fileName || 'invoice.pdf';
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(objectUrl);
};

export const getComplianceDocuments = async (params?: Record<string, any>) => {
  const response = await axiosPrivate.get('/api/finance/compliance-documents', { params });
  return unwrap(response);
};

export const createComplianceDocument = async (payload: Record<string, any>) => {
  const response = await axiosPrivate.post('/api/finance/compliance-documents', payload);
  return unwrap(response);
};

export const updateComplianceDocument = async (documentId: string, payload: Record<string, any>) => {
  const response = await axiosPrivate.patch(`/api/finance/compliance-documents/${documentId}`, payload);
  return unwrap(response);
};

export const archiveComplianceDocument = async (documentId: string, archived = true) => {
  const response = await axiosPrivate.patch(`/api/finance/compliance-documents/${documentId}/archive`, {
    archived,
  });
  return unwrap(response);
};

// Attachments stay private in S3 and are opened through the finance API.
export const uploadComplianceDocumentFile = async (documentId: string, file: File) => {
  const formData = new FormData();
  formData.append('file', file);
  const response = await axiosPrivate.post(`/api/finance/compliance-documents/${documentId}/attachment`, formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return unwrap(response);
};

export const getComplianceDocumentFile = async (documentId: string) => {
  const response = await axiosPrivate.get<Blob>(`/api/finance/compliance-documents/${documentId}/attachment`, {
    responseType: 'blob',
  });
  return response.data;
};

export const uploadLandlordAgreement = async (landlordId: string, file: File) => {
  const formData = new FormData();
  formData.append('agreement', file);
  const response = await axiosPrivate.post(`/api/finance/landlords/${landlordId}/agreement`, formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return unwrap(response);
};

export const getFinancePaymentCalendar = async (params?: Record<string, any>) => {
  const response = await axiosPrivate.get('/api/finance/payment-calendar', { params });
  return unwrap(response);
};

// ── Vendor ledger ───────────────────────────────────────────────────────────

export const getFinanceVendorLedger = async (params?: Record<string, any>) => {
  const response = await axiosPrivate.get('/api/finance/vendor-ledger', { params });
  return unwrap(response);
};

export const getFinanceVendorDetail = async (vendorId: string) => {
  const response = await axiosPrivate.get(`/api/finance/vendor-ledger/${vendorId}`);
  return unwrap(response);
};

export const updateFinanceVendor = async (vendorId: string, payload: Record<string, any>) => {
  const response = await axiosPrivate.patch(`/api/finance/vendors/${vendorId}`, payload);
  return unwrap(response);
};

export const archiveFinanceVendor = async (vendorId: string, archived = true) => {
  const response = await axiosPrivate.patch(`/api/finance/vendors/${vendorId}/archive`, { archived });
  return unwrap(response);
};

// ── Statutory obligations ───────────────────────────────────────────────────

export const getStatutoryObligations = async (params?: Record<string, any>) => {
  const response = await axiosPrivate.get('/api/finance/statutory', { params });
  return unwrap(response);
};

export const createStatutoryObligation = async (payload: Record<string, any>) => {
  const response = await axiosPrivate.post('/api/finance/statutory', payload);
  return unwrap(response);
};

export const updateStatutoryObligation = async (obligationId: string, payload: Record<string, any>) => {
  const response = await axiosPrivate.patch(`/api/finance/statutory/${obligationId}`, payload);
  return unwrap(response);
};

export const payStatutoryObligation = async (obligationId: string, payload: Record<string, any>) => {
  const response = await axiosPrivate.patch(`/api/finance/statutory/${obligationId}/pay`, payload);
  return unwrap(response);
};

export const cancelStatutoryObligation = async (obligationId: string, reason: string) => {
  const response = await axiosPrivate.patch(`/api/finance/statutory/${obligationId}/cancel`, { reason });
  return unwrap(response);
};

// ── Finance SOP / policy register ───────────────────────────────────────────

export const getFinanceSops = async (params?: Record<string, any>) => {
  const response = await axiosPrivate.get('/api/finance/sops', { params });
  return unwrap(response);
};

export const createFinanceSop = async (payload: Record<string, any>) => {
  const response = await axiosPrivate.post('/api/finance/sops', payload);
  return unwrap(response);
};

export const updateFinanceSop = async (sopId: string, payload: Record<string, any>) => {
  const response = await axiosPrivate.patch(`/api/finance/sops/${sopId}`, payload);
  return unwrap(response);
};

export const archiveFinanceSop = async (sopId: string, archived = true) => {
  const response = await axiosPrivate.patch(`/api/finance/sops/${sopId}/archive`, { archived });
  return unwrap(response);
};

// ── Audit trail ─────────────────────────────────────────────────────────────

export const getFinanceAuditTrail = async (params?: Record<string, any>) => {
  const response = await axiosPrivate.get('/api/finance/audit-trail', { params });
  return unwrap(response);
};

// ── Landlord escalation ─────────────────────────────────────────────────────

export const applyFinanceLandlordEscalation = async (landlordId: string) => {
  const response = await axiosPrivate.patch(`/api/finance/landlords/${landlordId}/escalation`);
  return unwrap(response);
};
