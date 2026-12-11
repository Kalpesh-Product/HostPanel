import React, { useState, useMemo, useEffect, useRef, useCallback } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import * as XLSX from 'xlsx';
import {
  Building, Search, Plus, Eye, Edit, CalendarDays, LayoutGrid,
  CheckCircle2, AlertTriangle, XCircle, Mail, Phone, Clock,
  CreditCard, X, ArrowRight, Save, RefreshCw, Briefcase,
  FileText, UserPlus, UploadCloud, Ban, UserCheck,
  Users, History, MapPin, Building2, Loader2, Tag
} from 'lucide-react';
import BulkUploadModal from '../../../components/BulkUploadModal';
import {
  addTenantCompanyEmployee,
  createTenantCompany,
  deleteTenantCompanyEmployee,
  getAllTenantCompanies,
  getTenantCompanies,
  getTenantCompanySectors,
  renewTenantCompany,
  deactivateTenantCompany,
  reactivateTenantCompany,
  uploadTenantCompanyAgreementDocuments,
  updateTenantCompanyCreditRequest,
  updateTenantCompany,
  updateTenantCompanyEmployee,
  updateTenantCompanyEmployeeStatus,
  updateTenantCompanyManager,
} from '../../../services/tenant-companies';
import { getResources, getResourceSeatSummary } from '../../../services/resources';
import { getPricingPackages } from '../../../services/pricing-packages';
import { getCountries, getStates, getCities } from '../../../utils/locationApi';
import { toast } from 'sonner';
import { useFreshCurrentUser } from '../../../hooks/useFreshCurrentUser';
import useAxiosPrivate from '../../../hooks/useAxiosPrivate';
import useDashboardAccess from '../../../hooks/useDashboardAccess';
import useWorkspacePreferences from '../../../hooks/useWorkspacePreferences';
import { canExportReports } from '../../../utils/workspacePlanAccess';
import { createReport } from '../../../services/reports';
import ExportReportModal, { type ExportParams } from "../../../components/ExportReportModal";
import ReportExportButton from "@/components/ReportExportButton";
import { downloadReportFile } from '../../../utils/report-download';
import { exportRowsAsCsv, exportRowsAsPdf, type ExportColumn } from '../../../utils/exportTable';
import PageFrame from '../../../components/Pages/PageFrame';
import { SalesTenantCompaniesSkeleton } from '../../../components/ui/SalesPageSkeletons';
import { formatWorkspaceCurrency } from '../../../lib/workspaceLocalization';

const tenantLocationOptions = [
  { floor: '', wing: '', locationCode: '', label: ' ' },
  { floor: '', wing: '', locationCode: '', label: ' ' },
  { floor: '', wing: '', locationCode: '', label: ' ' },
  { floor: '', wing: '', locationCode: '', label: ' ' },
  { floor: '', wing: '', locationCode: '', label: ' ' },
  { floor: '', wing: '', locationCode: '', label: ' ' },
];

const BULK_TEMPLATE_HEADERS = [
  'Company Name',
  'Status',
  'Contact Name',
  'Business Type',
  'Client Name',
  'Sector',
  'HO Country',
  'HO State',
  'HO City',
  'Location',
  'Floor',
  'Wing',
  'Open Desks',
  'Cabin Desks',
  'Rate Per Open Desk',
  'Rate Per Cabin Desk',
  'Credits Per Seat',
  'Total Meeting Credits',
  'Annual Increment Percent',
  'Lock-in Period (Months)',
  'Start Date',
  'End Date',
  'Local POC Name',
  'Local POC Email',
  'Local POC Phone',
  'HO POC Name',
  'HO POC Email',
  'HO POC Phone',
  'Email',
  'Phone',
  'Notes',
];

const BULK_COLUMN_ALIASES = {
  // 'company'/'building' are deliberately NOT bare aliases here — real data
  // exports from other systems often carry a same-named column holding an
  // internal ID reference (e.g. a legacy package or building _id), not the
  // human value this field wants. Only accept unambiguous header names.
  companyName: ['company name', 'tenant company', 'tenant company name'],
  status: ['status', 'is active', 'active'],
  contactName: ['contact name', 'contact person', 'primary contact', 'poc name'],
  businessType: ['business type', 'industry', 'sector'],
  clientName: ['client name', 'customer name', 'legal name'],
  sector: ['sector', 'customer sector'],
  hoCountry: ['ho country', 'head office country', 'country'],
  hoState: ['ho state', 'head office state'],
  hoCity: ['ho city', 'head office city', 'head office location city'],
  buildingName: ['location', 'building name', 'unit'],
  floor: ['floor'],
  wing: ['wing'],
  openDesks: ['open desks', 'open desk count'],
  cabinDesks: ['cabin desks', 'cabin desk count'],
  ratePerOpenDesk: ['rate per open desk', 'open desk rate'],
  ratePerCabinDesk: ['rate per cabin desk', 'cabin desk rate'],
  creditsPerSeat: ['credits per seat', 'per desk meeting credits'],
  creditsAllocated: ['credits allocated', 'total meeting credits', 'monthly total credits'],
  annualIncrementPercent: ['annual increment percent', 'annual increment', 'annual increment %'],
  lockInPeriod: ['lock-in period', 'lockin period', 'lock in period months'],
  startDate: ['start date', 'contract start', 'agreement start date'],
  endDate: ['end date', 'contract end', 'agreement end date'],
  localPocName: ['local poc name', 'local contact', 'local point of contact'],
  localPocEmail: ['local poc email', 'local email'],
  localPocPhone: ['local poc phone', 'local phone'],
  hoPocName: ['ho poc name', 'head office poc name', 'ho contact'],
  hoPocEmail: ['ho poc email', 'head office poc email'],
  hoPocPhone: ['ho poc phone', 'head office poc phone'],
  email: ['email', 'contact email'],
  phone: ['phone', 'contact phone', 'mobile'],
  notes: ['notes', 'remarks', 'comments'],
};

// Best-effort month count between two spreadsheet date cells/strings — used
// to reproduce an imported contract's real end date (contractEnd is always
// derived from contractStart + a duration, never stored as a raw end date).
function monthsBetweenBulkDates(startValue, endValue) {
  const start = startValue instanceof Date ? startValue : new Date(startValue);
  const end = endValue instanceof Date ? endValue : new Date(endValue);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return 0;
  let months = (end.getFullYear() - start.getFullYear()) * 12 + (end.getMonth() - start.getMonth());
  if (end.getDate() < start.getDate()) months -= 1;
  return Math.max(0, months);
}

function normalizeBulkHeader(value) {
  return String(value || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '');
}

function resolveBulkCellValue(row, aliases = []) {
  const entries = Object.entries(row || {});
  const normalizedEntries = entries.map(([key, value]) => [normalizeBulkHeader(key), value]);

  for (const alias of aliases) {
    const normalizedAlias = normalizeBulkHeader(alias);
    const match = normalizedEntries.find(([key]) => key === normalizedAlias);
    if (match && String(match[1] ?? '').trim()) {
      return match[1];
    }
  }

  return '';
}

function isBulkRowEmpty(row = {}) {
  return !Object.values(row).some((value) => String(value ?? '').trim());
}

const BULK_ACTIVE_STATUS_VALUES = new Set(['active', 'yes', 'true', '1']);

// Allowlist, not a blocklist: only a row explicitly marked "Active" (or left
// blank — active is the default) gets its Location/Floor/Wing sent through
// and desks actually assigned from real inventory. Anything else — Inactive,
// Contract Expired, Expired, Incomplete, or any other value someone writes in
// — still imports the rest of the row, but never touches live desk inventory.
function isBulkRowActive(row) {
  const raw = String(resolveBulkCellValue(row, BULK_COLUMN_ALIASES.status)).trim().toLowerCase();
  if (!raw) return true;
  return BULK_ACTIVE_STATUS_VALUES.has(raw);
}

async function readSpreadsheetRows(file) {
  const fileName = String(file?.name || '').toLowerCase();
  const isCsv = fileName.endsWith('.csv');
  const workbook = isCsv
    ? XLSX.read(await file.text(), { type: 'string', cellDates: true })
    : XLSX.read(await file.arrayBuffer(), { type: 'array', cellDates: true });

  const firstSheetName = workbook.SheetNames[0];
  if (!firstSheetName) {
    return [];
  }

  const sheet = workbook.Sheets[firstSheetName];
  return XLSX.utils.sheet_to_json(sheet, { defval: '' });
}

function buildBulkTenantPayload(row) {
  const clientNameRaw = String(resolveBulkCellValue(row, BULK_COLUMN_ALIASES.clientName)).trim();
  const companyName = String(resolveBulkCellValue(row, BULK_COLUMN_ALIASES.companyName)).trim() || clientNameRaw;
  if (!companyName) {
    return { payload: null, error: 'Missing company name.' };
  }

  const localPocName = String(resolveBulkCellValue(row, BULK_COLUMN_ALIASES.localPocName)).trim();
  const contactName = String(resolveBulkCellValue(row, BULK_COLUMN_ALIASES.contactName)).trim() || localPocName || companyName;
  const email = String(resolveBulkCellValue(row, BULK_COLUMN_ALIASES.email)).trim() || String(resolveBulkCellValue(row, BULK_COLUMN_ALIASES.localPocEmail)).trim();
  const phone = String(resolveBulkCellValue(row, BULK_COLUMN_ALIASES.phone)).trim() || String(resolveBulkCellValue(row, BULK_COLUMN_ALIASES.localPocPhone)).trim();
  const businessType = String(resolveBulkCellValue(row, BULK_COLUMN_ALIASES.businessType)).trim();
  const clientName = clientNameRaw || companyName;
  const sector = String(resolveBulkCellValue(row, BULK_COLUMN_ALIASES.sector)).trim() || businessType;
  const hoCity = String(resolveBulkCellValue(row, BULK_COLUMN_ALIASES.hoCity)).trim();
  const hoState = String(resolveBulkCellValue(row, BULK_COLUMN_ALIASES.hoState)).trim();
  // Location/Floor/Wing must match a real Resource & Pricing entry exactly
  // (same text) for desks to actually get reserved out of that inventory —
  // if they don't match, the row still imports everything else and just
  // reports "not enough vacant desks" for that row instead of failing silently.
  // A row marked Inactive/Incomplete never touches live inventory at all —
  // its Floor/Wing are dropped here regardless of what the sheet has, so no
  // seat gets reserved for it.
  const isActiveRow = isBulkRowActive(row);
  const buildingName = String(resolveBulkCellValue(row, BULK_COLUMN_ALIASES.buildingName)).trim();
  const floor = isActiveRow ? String(resolveBulkCellValue(row, BULK_COLUMN_ALIASES.floor)).trim() : '';
  const wing = isActiveRow ? String(resolveBulkCellValue(row, BULK_COLUMN_ALIASES.wing)).trim() : '';
  const openDesks = Math.max(0, Number(resolveBulkCellValue(row, BULK_COLUMN_ALIASES.openDesks)) || 0);
  const cabinDesks = Math.max(0, Number(resolveBulkCellValue(row, BULK_COLUMN_ALIASES.cabinDesks)) || 0);
  const ratePerOpenDesk = Math.max(0, Number(resolveBulkCellValue(row, BULK_COLUMN_ALIASES.ratePerOpenDesk)) || 0);
  const ratePerCabinDesk = Math.max(0, Number(resolveBulkCellValue(row, BULK_COLUMN_ALIASES.ratePerCabinDesk)) || 0);
  const creditsPerSeat = Math.max(0, Number(resolveBulkCellValue(row, BULK_COLUMN_ALIASES.creditsPerSeat)) || 0);
  const creditsAllocated = Math.max(0, Number(resolveBulkCellValue(row, BULK_COLUMN_ALIASES.creditsAllocated)) || 0);
  const annualIncrementRaw = String(resolveBulkCellValue(row, BULK_COLUMN_ALIASES.annualIncrementPercent)).trim();
  const annualIncrementPercent = annualIncrementRaw === '' ? null : Number(annualIncrementRaw);
  const lockInPeriod = Math.max(0, Number(resolveBulkCellValue(row, BULK_COLUMN_ALIASES.lockInPeriod)) || 0);
  const startDateValue = resolveBulkCellValue(row, BULK_COLUMN_ALIASES.startDate);
  const endDateValue = resolveBulkCellValue(row, BULK_COLUMN_ALIASES.endDate);
  const startDate = startDateValue instanceof Date ? startDateValue : new Date(String(startDateValue || ''));
  const hasValidStartDate = !Number.isNaN(startDate.getTime());
  const contractDurationMonths = hasValidStartDate && endDateValue ? monthsBetweenBulkDates(startDateValue, endDateValue) : 0;
  const notes = String(resolveBulkCellValue(row, BULK_COLUMN_ALIASES.notes)).trim();

  return {
    payload: {
      draftMode: true,
      companyName,
      contactName,
      email,
      phone,
      businessType,
      planType: 'Pending Setup',
      creditsAllocated,
      ...(hasValidStartDate ? { contractStart: startDate.toISOString() } : {}),
      ...(contractDurationMonths > 0 ? { contractDurationMonths } : {}),
      customerDetails: {
        clientName,
        sector,
        hoCity,
        hoState,
      },
      companyDetails: {
        buildingName,
        floor,
        wing,
        openDesks,
        cabinDesks,
        ratePerOpenDesk,
        ratePerCabinDesk,
        status: 'Active',
      },
      agreementDetails: {
        ...(annualIncrementPercent !== null && Number.isFinite(annualIncrementPercent) ? { annualIncrementPercent } : {}),
        lockInPeriod,
      },
      packageDetails: {
        creditsPerSeat,
      },
      pocDetails: {
        localPocName: localPocName || contactName,
        localPocEmail: String(resolveBulkCellValue(row, BULK_COLUMN_ALIASES.localPocEmail)).trim(),
        localPocPhone: String(resolveBulkCellValue(row, BULK_COLUMN_ALIASES.localPocPhone)).trim(),
        hoPocName: String(resolveBulkCellValue(row, BULK_COLUMN_ALIASES.hoPocName)).trim(),
        hoPocEmail: String(resolveBulkCellValue(row, BULK_COLUMN_ALIASES.hoPocEmail)).trim(),
        hoPocPhone: String(resolveBulkCellValue(row, BULK_COLUMN_ALIASES.hoPocPhone)).trim(),
      },
      notes,
    },
  };
}

// Drops blank-string leaves and any nested object left empty as a result, so a
// partially-filled bulk-upload row only touches the columns it actually set.
function stripBlankBulkFields(value) {
  if (Array.isArray(value)) {
    return value;
  }
  if (value && typeof value === 'object') {
    const result = {};
    for (const [key, nestedValue] of Object.entries(value)) {
      const stripped = stripBlankBulkFields(nestedValue);
      if (stripped && typeof stripped === 'object' && !Array.isArray(stripped)) {
        if (Object.keys(stripped).length > 0) {
          result[key] = stripped;
        }
      } else if (typeof stripped === 'string') {
        if (stripped.trim() !== '') {
          result[key] = stripped;
        }
      } else if (stripped !== undefined && stripped !== null) {
        result[key] = stripped;
      }
    }
    return result;
  }
  return value;
}

// Bulk upload doubles as an update path: a row whose Company Name matches an
// existing tenant updates it instead of failing on the unique-name index. Blank
// cells must NOT blank out existing data, so this strips empty columns and also
// drops the create-only defaults (draftMode / planType / companyDetails.status)
// that buildBulkTenantPayload hardcodes for brand-new companies.
function buildBulkTenantUpdatePayload(row) {
  const built = buildBulkTenantPayload(row);
  if (!built.payload) {
    return built;
  }

  const { draftMode, planType, companyDetails, ...rest } = built.payload;
  const { status: _createOnlyStatus, ...companyDetailsRest } = companyDetails || {};

  return {
    payload: stripBlankBulkFields({ ...rest, companyDetails: companyDetailsRest }),
  };
}

function normalizeBulkCompanyNameKey(value = '') {
  return String(value || '').trim().toLowerCase();
}

function buildTenantCompanyExportRows(company = {}) {
  const employees = Array.isArray(company.employees) ? company.employees : [];
  const creditHistory = Array.isArray(company.creditHistory) ? company.creditHistory : [];
  const totalCreditsAllocated = Number(company.totalCreditsAllocated ?? company.creditsAllocated ?? 0);
  const creditsUsed = Number(company.creditsUsed ?? 0);

  const rows = [
    { label: 'Company Name', value: company.companyName || '-' },
    { label: 'Company Status', value: company.status || '-' },
    { label: 'Business Type', value: company.businessType || '-' },
    { label: 'Contact Person', value: company.contactName || '-' },
    { label: 'Plan Type', value: company.planType || '-' },
    { label: 'Contract Start', value: company.contractStart || '-' },
    { label: 'Contract End', value: company.contractEnd || '-' },
    { label: 'Base Credits Allocated', value: String(company.baseCreditsAllocated ?? company.creditConfiguration?.monthlyTotalCredits ?? company.packageDetails?.monthlyTotalCredits ?? company.creditsAllocated ?? 0) },
    { label: 'Purchased Credits', value: String(company.purchasedCredits ?? company.addOnCredits?.purchasedCredits ?? 0) },
    { label: 'Total Usable Credits', value: String(totalCreditsAllocated) },
    { label: 'Credits Used', value: String(creditsUsed) },
    { label: 'Credits Remaining', value: String(Math.max(0, totalCreditsAllocated - creditsUsed)) },
    { label: 'Assigned Area', value: company.spaceAssigned?.area || company.space?.floor || 'Unassigned' },
    { label: 'Location Labels', value: Array.isArray(company.spaceAssigned?.locationLabels) && company.spaceAssigned.locationLabels.length > 0 ? company.spaceAssigned.locationLabels.join(', ') : 'N/A' },
    { label: 'Employees', value: String(employees.length) },
    { label: 'Credit History Entries', value: String(creditHistory.length) },
  ];

  employees.slice(0, 25).forEach((employee, index) => {
    rows.push({
      label: `Employee ${index + 1}`,
      value: [
        employee.name || employee.fullName || employee.email || 'Unnamed',
        employee.designation ? `Designation: ${employee.designation}` : '',
        employee.role ? `Role: ${employee.role}` : '',
        employee.status ? `Status: ${employee.status}` : '',
        employee.email ? `Email: ${employee.email}` : '',
        employee.phone ? `Phone: ${employee.phone}` : '',
      ].filter(Boolean).join(' | '),
    });
  });

  return rows;
}

// "Active"/"Expiring Soon" are the only lifecycle states still receiving
// service; the API never returns a separate boolean — Active/Inactive here
// is derived to match the badge convention used elsewhere on this page
// (see getStatusBadge below).
function getTenantActiveStatusLabel(status = '') {
  const raw = String(status || '').trim();
  return raw === 'Active' || raw === 'Expiring Soon' ? 'Active' : 'Inactive';
}

// Full column set for the tenant companies CSV/PDF export — mirrors every
// field the bulk upload template accepts (BULK_TEMPLATE_HEADERS above) plus
// status, credits, billing and POC data, so the export is a complete record
// of what's in the system rather than a truncated summary.
const TENANT_COMPANIES_EXPORT_COLUMNS: ExportColumn[] = [
  { header: 'Tenant Code', key: 'tenantCode' },
  { header: 'Company Name', key: 'companyName', width: 1.6 },
  { header: 'Status', key: 'status' },
  { header: 'Active/Inactive', key: 'activeStatus' },
  { header: 'Business Type', key: 'businessType' },
  { header: 'Client Name', key: 'clientName', width: 1.4 },
  { header: 'Sector', key: 'sector' },
  { header: 'Contact Name', key: 'contactName' },
  { header: 'Email', key: 'email', width: 1.4 },
  { header: 'Phone', key: 'phone' },
  { header: 'HO Country', key: 'hoCountry' },
  { header: 'HO State', key: 'hoState' },
  { header: 'HO City', key: 'hoCity' },
  { header: 'Location', key: 'buildingName' },
  { header: 'Unit No', key: 'unitNo' },
  { header: 'Floor', key: 'floor' },
  { header: 'Wing', key: 'wing' },
  { header: 'Open Desks', key: 'openDesks' },
  { header: 'Cabin Desks', key: 'cabinDesks' },
  { header: 'Rate Per Open Desk', key: 'ratePerOpenDesk' },
  { header: 'Rate Per Cabin Desk', key: 'ratePerCabinDesk' },
  { header: 'Package/Plan', key: 'planType' },
  { header: 'Contract Start', key: 'contractStart' },
  { header: 'Contract End', key: 'contractEnd' },
  { header: 'Contract Duration (Months)', key: 'contractDurationMonths' },
  { header: 'Lock-in Period (Months)', key: 'lockInPeriod' },
  { header: 'Annual Increment %', key: 'annualIncrementPercent' },
  { header: 'Credits Per Seat', key: 'creditsPerSeat' },
  { header: 'Total Meeting Credits', key: 'totalMeetingCredits' },
  { header: 'Credits Allocated', key: 'creditsAllocated' },
  { header: 'Credits Used', key: 'creditsUsed' },
  { header: 'Credits Remaining', key: 'creditsRemaining' },
  { header: 'Purchased Credits', key: 'purchasedCredits' },
  { header: 'Monthly Rent', key: 'monthlyRent' },
  { header: 'Total Contract Amount', key: 'totalContractAmount' },
  { header: 'Security Deposit Amount', key: 'securityDepositAmount' },
  { header: 'Security Deposit Status', key: 'securityDepositPaidStatus' },
  { header: 'Local POC Name', key: 'localPocName' },
  { header: 'Local POC Email', key: 'localPocEmail' },
  { header: 'Local POC Phone', key: 'localPocPhone' },
  { header: 'HO POC Name', key: 'hoPocName' },
  { header: 'HO POC Email', key: 'hoPocEmail' },
  { header: 'HO POC Phone', key: 'hoPocPhone' },
  { header: 'Assigned Area', key: 'assignedArea' },
  { header: 'Location Labels', key: 'locationLabels', width: 1.4 },
  { header: 'Employees', key: 'employeeCount' },
  { header: 'Manager', key: 'managerName' },
  { header: 'Notes', key: 'notes', width: 1.6 },
];

// Builds one flat row per tenant straight off the raw API objects (before any
// page-level normalization drops fields), so every uploaded/stored value —
// not just what's rendered in the table — makes it into the export.
function buildTenantCompaniesFullExportRows(companies = []) {
  return (Array.isArray(companies) ? companies : []).map((tenant) => {
    const customerDetails = tenant.customerDetails || {};
    const companyDetails = tenant.companyDetails || {};
    const agreementDetails = tenant.agreementDetails || {};
    const pocDetails = tenant.pocDetails || {};
    const packageDetails = tenant.packageDetails || {};
    const billingDetails = tenant.billingDetails || {};
    const addOnCredits = tenant.addOnCredits || {};
    const spaceAssigned = tenant.spaceAssigned || {};
    const employees = Array.isArray(tenant.employees) ? tenant.employees : [];
    const locationLabels = Array.isArray(tenant.packageLocationLabels) ? tenant.packageLocationLabels : [];
    const status = String(tenant.status || '');
    const creditsAllocated = Number(tenant.creditsAllocated || 0);
    const creditsUsed = Number(tenant.creditsUsed || 0);

    return {
      tenantCode: tenant.id || tenant.tenantCode || '',
      companyName: tenant.companyName || '',
      status: status || '-',
      activeStatus: getTenantActiveStatusLabel(status),
      businessType: tenant.businessType || '',
      clientName: customerDetails.clientName || '',
      sector: customerDetails.sector || '',
      contactName: tenant.contactName || '',
      email: tenant.email || '',
      phone: tenant.phone || '',
      hoCountry: customerDetails.hoCountry || '',
      hoState: customerDetails.hoState || '',
      hoCity: customerDetails.hoCity || '',
      buildingName: companyDetails.buildingName || '',
      unitNo: companyDetails.unitNo || '',
      floor: companyDetails.floor || '',
      wing: companyDetails.wing || '',
      openDesks: companyDetails.openDesks ?? '',
      cabinDesks: companyDetails.cabinDesks ?? '',
      ratePerOpenDesk: companyDetails.ratePerOpenDesk ?? '',
      ratePerCabinDesk: companyDetails.ratePerCabinDesk ?? '',
      planType: tenant.packageName || tenant.package || tenant.planType || '',
      contractStart: tenant.contractStart || '',
      contractEnd: tenant.contractEnd || '',
      contractDurationMonths: tenant.contractDurationMonths ?? '',
      lockInPeriod: agreementDetails.lockInPeriod ?? '',
      annualIncrementPercent: agreementDetails.annualIncrementPercent ?? '',
      creditsPerSeat: packageDetails.creditsPerSeat ?? '',
      totalMeetingCredits: agreementDetails.totalMeetingCredits ?? '',
      creditsAllocated,
      creditsUsed,
      creditsRemaining: tenant.creditsRemaining ?? Math.max(0, creditsAllocated - creditsUsed),
      purchasedCredits: addOnCredits.purchasedCredits ?? 0,
      monthlyRent: billingDetails.monthlyRent ?? '',
      totalContractAmount: billingDetails.totalContractAmount ?? '',
      securityDepositAmount: billingDetails.securityDepositAmount ?? '',
      securityDepositPaidStatus: billingDetails.securityDepositPaidStatus || '',
      localPocName: pocDetails.localPocName || '',
      localPocEmail: pocDetails.localPocEmail || '',
      localPocPhone: pocDetails.localPocPhone || '',
      hoPocName: pocDetails.hoPocName || '',
      hoPocEmail: pocDetails.hoPocEmail || '',
      hoPocPhone: pocDetails.hoPocPhone || '',
      assignedArea: spaceAssigned.area || '',
      locationLabels: locationLabels.join(', '),
      employeeCount: employees.length,
      managerName: tenant.managerEmployee?.name || '',
      notes: tenant.notes || '',
    };
  });
}

function formatInteger(value = 0) {
  return new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 }).format(Math.round(Number(value || 0)));
}

function formatCurrency(value = 0) {
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(Math.round(Number(value || 0)));
}

function formatDateLabel(value = '') {
  if (!value) {
    return '--';
  }

  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) {
    return '--';
  }

  return new Intl.DateTimeFormat('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

function getCreditRequestStatusLabel(status = '') {
  const labels = {
    PENDING_SALES_APPROVAL: 'Pending Sales Approval',
    APPROVED_AWAITING_PAYMENT: 'Approved / Awaiting Payment',
    PAYMENT_SUBMITTED: 'Payment Submitted',
    PAYMENT_CONFIRMED: 'Payment Confirmed',
    INVOICE_GENERATED: 'Invoice Generated',
    CREDITS_ADDED: 'Credits Added',
    COMPLETED: 'Completed',
    REJECTED: 'Rejected',
    PAYMENT_FAILED: 'Payment Failed',
    PAYMENT_REJECTED: 'Payment Rejected',
  };
  return labels[status] || String(status || 'Pending');
}

function getCreditRequestStatusClass(status = '') {
  if (['PAYMENT_CONFIRMED', 'INVOICE_GENERATED', 'CREDITS_ADDED', 'COMPLETED'].includes(status)) {
    return 'border-emerald-200 bg-emerald-50 text-emerald-700';
  }
  if (['APPROVED_AWAITING_PAYMENT', 'PAYMENT_SUBMITTED'].includes(status)) {
    return 'border-blue-200 bg-blue-50 text-blue-700';
  }
  if (['REJECTED', 'PAYMENT_FAILED', 'PAYMENT_REJECTED'].includes(status)) {
    return 'border-rose-200 bg-rose-50 text-rose-700';
  }
  return 'border-amber-200 bg-amber-50 text-amber-700';
}

function normalizeLocationLabel(value = '') {
  const normalized = String(value || '').trim().toUpperCase().replace(/[\s_-]+/g, ' ');
  if (!normalized) {
    return '';
  }

  const compact = normalized.replace(/\s+/g, '');
  const match = compact.match(/^(\d{3})([AB])$/);
  return match ? `${match[1]} ${match[2]}` : normalized;
}

function normalizeCustomTenantPackageName(value = '') {
  const normalized = String(value || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

  if (!normalized) {
    return 'custom-package';
  }

  if (normalized === 'custom') {
    return 'custom-package';
  }

  return normalized.startsWith('custom') ? normalized : `custom-${normalized}`;
}

function getTenantArchitectureScope(tenant = {}) {
  const mappings = Array.isArray(tenant.packageDetails?.locationMappings) ? tenant.packageDetails.locationMappings : [];
  const firstMapping = mappings.find((item) => Boolean(item?.floor || item?.wing || item?.label || item?.locationCode)) || null;
  const packageLabels = Array.isArray(tenant.packageLocationLabels) ? tenant.packageLocationLabels : [];
  const normalizedLabel = normalizeLocationLabel(firstMapping?.label || firstMapping?.locationCode || packageLabels[0] || '');
  const labelParts = normalizedLabel.split(' ').filter(Boolean);

  const floor = String(firstMapping?.floor || tenant.space?.floor || labelParts[0] || '').trim();
  const wing = String(firstMapping?.wing || labelParts[labelParts.length - 1] || '').trim().toUpperCase();

  return {
    floor,
    wing,
  };
}

function getLocationMappingKey(mapping = {}) {
  const label = String(mapping?.label || mapping?.locationCode || mapping || '').trim().toUpperCase().replace(/[\s_-]+/g, ' ');
  const compactCode = String(mapping?.locationCode || label).trim().toUpperCase().replace(/[\s_-]+/g, '');
  return `${label}-${compactCode}`;
}

function dedupeLocationMappings(mappings = []) {
  const seen = new Set();

  return (Array.isArray(mappings) ? mappings : []).filter((mapping) => {
    const key = getLocationMappingKey(mapping);
    if (!key || seen.has(key)) {
      return false;
    }

    seen.add(key);
    return true;
  });
}

function buildSalesArchitectureLink(tenant = {}) {
  const { floor, wing } = getTenantArchitectureScope(tenant);
  const tenantId = String(tenant.recordId || tenant.id || '').trim();
  const params = new URLSearchParams();

  if (tenantId) {
    params.set('tenantCompanyId', tenantId);
  }
  if (floor) {
    params.set('floor', floor);
  }
  if (wing) {
    params.set('wing', wing);
  }

  const query = params.toString();
  return `/dashboard/department-accesses/sales-department/sales-architecture${query ? `?${query}` : ''}`;
}

function normalizeResourceKey(resource = {}) {
  return String(resource.resourceCode || resource.recordId || resource.id || resource.name || '').trim().toUpperCase().replace(/[\s_-]+/g, '');
}

function normalizeResourceLookupKey(value = '') {
  return String(value || '').trim().toUpperCase().replace(/[\s_-]+/g, '');
}

const assignableDeskCategories = new Set(['open_desk', 'cabin_desk']);
const tenantBlockMixOptions = [
  { value: 'all', label: 'All Blocks' },
  { value: 'open', label: 'Open Desk Blocks' },
  { value: 'cabin', label: 'Cabin Desk Blocks' },
];
const TENANT_BILLING_MONTH_DAYS = 30;

function resolveTenantDeskRate(companyValue = 0, packageValue = 0) {
  const companyRate = Math.round(Number(companyValue || 0));
  const packageRate = Math.round(Number(packageValue || 0));

  if (packageRate > 0 && companyRate > 0 && packageRate !== companyRate) {
    return packageRate;
  }

  return companyRate || packageRate || 0;
}

function buildLocationGroupKey(resource = {}) {
  return String(resource.locationLabel || [resource.floor, resource.wing].filter(Boolean).join(' ').trim() || '').trim().toUpperCase().replace(/[\s_-]+/g, '');
}

function getMappedDeskCounts(locationMappings = []) {
  const mappings = Array.isArray(locationMappings) ? locationMappings : [];
  const openDesks = mappings
    .filter((mapping) => {
      const seatType = String(mapping?.seatType || '').trim().toLowerCase();
      return seatType === 'open' || seatType.includes('open');
    })
    .reduce((sum, mapping) => sum + Number(mapping?.seatsAllocated || 0), 0);
  const cabinDesks = mappings
    .filter((mapping) => {
      const seatType = String(mapping?.seatType || '').trim().toLowerCase();
      return seatType === 'cabin' || seatType.includes('cabin');
    })
    .reduce((sum, mapping) => sum + Number(mapping?.seatsAllocated || 0), 0);
  const totalSeats = mappings.reduce((sum, mapping) => sum + Number(mapping?.seatsAllocated || 0), 0);

  return {
    openDesks,
    cabinDesks,
    totalSeats,
  };
}

function isTenantDeskResource(resource = {}) {
  return assignableDeskCategories.has(String(resource.resourceCategory || '').trim().toLowerCase());
}

function isTenantAreaDeskResource(resource = {}) {
  return isTenantDeskResource(resource) && String(resource.inventoryMode || 'area').trim().toLowerCase() === 'area';
}

function isTenantSingleOpenDeskResource(resource = {}) {
  const resourceCategory = String(resource.resourceCategory || '').trim().toLowerCase();
  const inventoryMode = String(resource.inventoryMode || '').trim().toLowerCase();
  const capacity = Number(resource.capacity || 0);

  return resourceCategory === 'open_desk' && (inventoryMode === 'single' || capacity <= 1);
}

function buildTenantResourceMapping(resource = {}) {
  const floor = String(resource.floor || '').trim();
  const wing = String(resource.wing || '').trim().toUpperCase();
  const label = String(resource.locationLabel || [floor, wing].filter(Boolean).join(' ').trim() || resource.name || resource.resourceCode || '').trim();
  const locationCode = String(resource.locationCode || resource.resourceCode || resource.id || label)
    .trim()
    .toUpperCase()
    .replace(/[\s_-]+/g, '');
  const seatType = String(resource.resourceCategory || '').trim().toLowerCase().includes('cabin') ? 'cabin' : 'open';

  return {
    floor,
    wing,
    label,
    locationCode,
    resourceCode: String(resource.resourceCode || resource.id || locationCode || '').trim(),
    resourceCategory: String(resource.resourceCategory || '').trim(),
    inventoryMode: String(resource.inventoryMode || 'area').trim(),
    seatType,
    seatsAllocated: Number(resource.capacity || resource.seatsAllocated || 1) || 1,
  };
}

function getTenantResourceSelectionKey(resource = {}) {
  return normalizeResourceLookupKey(resource.resourceCode || resource.locationCode || resource.id || resource.label || '');
}

function buildTenantArchitectureSnapshot(tenant = {}, workspaceResources = []) {
  const tenantId = String(tenant.recordId || tenant.id || '').trim();
  const assignedResources = Array.isArray(workspaceResources)
    ? workspaceResources.filter((resource) => String(resource.assignedTenantCompanyId || '').trim() === tenantId)
    : [];
  const floors = Array.from(new Set(assignedResources.map((resource) => String(resource.floor || '').trim()).filter(Boolean)));
  const wings = Array.from(new Set(assignedResources.map((resource) => String(resource.wing || '').trim()).filter(Boolean)));
  const primaryResource = assignedResources[0] || null;
  const primaryFloor = String(primaryResource?.floor || '').trim();
  const primaryWing = String(primaryResource?.wing || '').trim().toUpperCase();
  const primaryLocation = [primaryFloor, primaryWing].filter(Boolean).join(' ').trim();
  const resourceNames = assignedResources
    .map((resource) => resource.name || resource.resourceCode || resource.id || '')
    .filter(Boolean);
  const areaGroupsMap = assignedResources.reduce((acc, resource) => {
    const label = String(resource.locationLabel || [resource.floor, resource.wing].filter(Boolean).join(' ').trim() || 'Unassigned').trim();
    const key = buildLocationGroupKey(resource) || label.toUpperCase();
    if (!acc[key]) {
      acc[key] = {
        label,
        floor: String(resource.floor || '').trim(),
        wing: String(resource.wing || '').trim().toUpperCase(),
        seats: [],
      };
    }
    acc[key].seats.push(resource);
    return acc;
  }, {});
  const assignedAreaGroups = Object.values(areaGroupsMap).sort((a, b) => {
    const floorCompare = String(a.floor || '').localeCompare(String(b.floor || ''), undefined, { numeric: true });
    if (floorCompare !== 0) return floorCompare;
    return String(a.wing || '').localeCompare(String(b.wing || ''), undefined, { numeric: true });
  });

  return {
    tenantId,
    assignedResources,
    assignedAreaGroups,
    primaryResource,
    primaryFloor,
    primaryWing,
    primaryLocation,
    floors,
    wings,
    resourceNames,
  };
}

function deriveBillingDurationMonths(startDate, endDate, fallbackMonths = 0) {
  const start = startDate ? new Date(startDate) : null;
  const end = endDate ? new Date(endDate) : null;

  if (start && end && !Number.isNaN(start.getTime()) && !Number.isNaN(end.getTime()) && end >= start) {
    const normalizedStart = new Date(start);
    const normalizedEnd = new Date(end);
    normalizedStart.setHours(0, 0, 0, 0);
    normalizedEnd.setHours(0, 0, 0, 0);

    const yearMonthDiff = (normalizedEnd.getFullYear() - normalizedStart.getFullYear()) * 12
      + (normalizedEnd.getMonth() - normalizedStart.getMonth());
    const inclusiveMonths = yearMonthDiff + (normalizedEnd.getDate() >= normalizedStart.getDate() ? 1 : 0);
    return Math.max(1, inclusiveMonths);
  }

  const parsedFallback = Number(fallbackMonths);
  return Number.isFinite(parsedFallback) && parsedFallback > 0 ? parsedFallback : 1;
}

function addMonthsToDateString(dateValue, months) {
  if (!dateValue) return '';
  const date = new Date(dateValue);
  if (Number.isNaN(date.getTime())) return '';
  date.setMonth(date.getMonth() + Number(months || 0));
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function calculateTenantBillingSummary(form = {}) {
  const companyDetails = form.companyDetails || {};
  const agreementDetails = form.agreementDetails || {};
  const billingDetails = form.billingDetails || {};
  const packageDetails = form.packageDetails || {};
  const startDate = agreementDetails.startDate || form.startDate || '';
  const endDate = agreementDetails.endDate || form.endDate || '';
  const selectedDuration = (() => {
    const duration = String(form.contractDuration || '').trim().toLowerCase();
    if (duration === '1 month') return 1;
    if (duration === '3 months') return 3;
    if (duration === '6 months') return 6;
    if (duration === '1 year') return 12;
    if (duration === '2 years') return 24;
    if (duration === 'custom') {
      const parsed = Number(form.customDurationMonths);
      return Number.isFinite(parsed) && parsed > 0 ? parsed : 1;
    }
    if (Number.isFinite(Number(form.contractDurationMonths)) && Number(form.contractDurationMonths) > 0) {
      return Number(form.contractDurationMonths);
    }
    return 0;
  })();
  const durationMonths = deriveBillingDurationMonths(startDate, endDate, selectedDuration || 0);
  const cabinDesks = Number(companyDetails.cabinDesks || packageDetails.cabinDesks || 0);
  const openDesks = Number(companyDetails.openDesks || packageDetails.openDesks || 0);
  const ratePerCabinDesk = resolveTenantDeskRate(companyDetails.ratePerCabinDesk, packageDetails.ratePerCabinDesk);
  const ratePerOpenDesk = resolveTenantDeskRate(companyDetails.ratePerOpenDesk, packageDetails.ratePerOpenDesk);
  const dailyRent = Math.max(0, (cabinDesks * ratePerCabinDesk) + (openDesks * ratePerOpenDesk));
  const monthlyRent = dailyRent * TENANT_BILLING_MONTH_DAYS;
  const totalContractAmount = monthlyRent * durationMonths;

  // Security deposit can be driven either by percentage (of total contract
  // amount) or by a directly entered amount — whichever the user touched
  // last (tracked in billingDetails.securityDepositInputMode). The other
  // field is derived and shown read-only.
  const securityDepositInputMode = billingDetails.securityDepositInputMode === 'amount' ? 'amount' : 'percent';
  const parsedSecurityDepositAmount = Number(billingDetails.securityDepositAmount);
  let securityDepositPercent;
  let securityDepositAmount;
  if (securityDepositInputMode === 'amount' && Number.isFinite(parsedSecurityDepositAmount) && parsedSecurityDepositAmount >= 0) {
    securityDepositAmount = Math.round(parsedSecurityDepositAmount);
    securityDepositPercent = totalContractAmount > 0
      ? Math.round((securityDepositAmount / totalContractAmount) * 10000) / 100
      : 0;
  } else {
    const parsedSecurityDepositPercent = Number(billingDetails.securityDepositPercent);
    securityDepositPercent = Number.isFinite(parsedSecurityDepositPercent) && parsedSecurityDepositPercent >= 0
      ? parsedSecurityDepositPercent
      : 25;
    securityDepositAmount = Math.round(totalContractAmount * (securityDepositPercent / 100));
  }

  // Annual increment only applies once the contract runs past a full year.
  const incrementApplies = durationMonths > 12;
  const parsedAnnualIncrementPercent = Number(agreementDetails.annualIncrementPercent);
  const annualIncrementPercent = Number.isFinite(parsedAnnualIncrementPercent) && parsedAnnualIncrementPercent >= 0
    ? parsedAnnualIncrementPercent
    : 10;
  const annualIncrementAmount = incrementApplies ? Math.round(monthlyRent * (annualIncrementPercent / 100)) : 0;
  // Annual increment raises the monthly rent itself (not the total contract
  // value) at each contract anniversary — this is the date the first raise
  // takes effect.
  const annualIncrementDate = incrementApplies ? addMonthsToDateString(startDate, 12) : '';

  const securityDepositPaidStatus = String(billingDetails.securityDepositPaidStatus || 'Pending').toLowerCase() === 'paid' ? 'Paid' : 'Pending';
  const validationErrors = [];

  if (startDate && endDate) {
    const start = new Date(startDate);
    const end = new Date(endDate);
    if (!Number.isNaN(start.getTime()) && !Number.isNaN(end.getTime()) && end < start) {
      validationErrors.push('Start Date must be before End Date.');
    }
  }

  if (!durationMonths || durationMonths < 1) {
    validationErrors.push('Contract duration must be at least 1 month.');
  }

  if ([cabinDesks, openDesks, ratePerCabinDesk, ratePerOpenDesk].some((value) => Number(value) < 0)) {
    validationErrors.push('Desk counts and rates cannot be negative.');
  }

  return {
    durationMonths,
    monthlyRent,
    dailyRent,
    totalContractAmount,
    securityDepositInputMode,
    securityDepositPercent,
    securityDepositAmount,
    incrementApplies,
    annualIncrementPercent,
    annualIncrementAmount,
    annualIncrementDate,
    securityDepositPaidStatus,
    validationError: validationErrors[0] || '',
    hasValidationError: validationErrors.length > 0,
  };
}

function validateTenantCompanyOnboarding(form = {}, hasAgreementDocument = false) {
  const errors = {};
  const customerDetails = form.customerDetails || {}, companyDetails = form.companyDetails || {}, pocDetails = form.pocDetails || {}, agreementDetails = form.agreementDetails || {};
  const openDesks = Number(companyDetails.openDesks || 0), cabinDesks = Number(companyDetails.cabinDesks || 0);
  const email = String(form.email || '').trim(), phone = String(form.phone || '').trim();
  if (!String(form.companyName || '').trim()) errors.companyName = 'Company name is required.';
  if (!String(form.businessType || '').trim()) errors.businessType = 'Business type is required.';
  if (!String(form.contactName || '').trim()) errors.contactName = 'Contact person is required.';
  if (!email) errors.email = 'Email is required.'; else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errors.email = 'Enter a valid email address.';
  if (!phone) errors.phone = 'Phone number is required.'; else if (!/^\+?[\d\s()-]{7,15}$/.test(phone)) errors.phone = 'Enter a valid phone number.';
  if (!String(customerDetails.sector || '').trim()) errors.sector = 'Company sector is required.';
  if (!String(customerDetails.hoCountry || '').trim()) errors.hoCountry = 'Head-office country is required.';
  if (!String(customerDetails.hoState || '').trim()) errors.hoState = 'Head-office state is required.';
  if (!String(customerDetails.hoCity || '').trim()) errors.hoCity = 'Head-office city is required.';
  if (!String(companyDetails.buildingName || '').trim()) errors.buildingName = 'Select a location.';
  if (!String(pocDetails.localPocName || '').trim()) errors.localPocName = 'Local POC name is required.';
  const localPocEmail = String(pocDetails.localPocEmail || '').trim(), localPocPhone = String(pocDetails.localPocPhone || '').trim();
  if (!localPocEmail) errors.localPocEmail = 'Local POC email is required.'; else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(localPocEmail)) errors.localPocEmail = 'Enter a valid local POC email.';
  if (!localPocPhone) errors.localPocPhone = 'Local POC phone is required.'; else if (!/^\+?[\d\s()-]{7,15}$/.test(localPocPhone)) errors.localPocPhone = 'Enter a valid local POC phone.';
  if (openDesks <= 0 && cabinDesks <= 0) errors.deskCounts = 'Assign at least one open desk or cabin desk.';
  if (!String(companyDetails.floor || '').trim()) errors.floor = 'Select a floor for the assigned desks.';
  if (openDesks > 0 && Number(companyDetails.ratePerOpenDesk || 0) <= 0) errors.ratePerOpenDesk = 'Enter the open desk rate.';
  if (cabinDesks > 0 && Number(companyDetails.ratePerCabinDesk || 0) <= 0) errors.ratePerCabinDesk = 'Enter the cabin desk rate.';
  if (calculateTenantBillingSummary(form).durationMonths < 1) errors.contractDuration = 'Contract duration must be at least 1 month.';
  const startDate = String(agreementDetails.startDate || form.startDate || '').trim(), endDate = String(agreementDetails.endDate || form.endDate || '').trim();
  if (!startDate) errors.startDate = 'Agreement start date is required.';
  if (!endDate) errors.endDate = 'Agreement end date is required.';
  if (startDate && endDate && new Date(endDate) < new Date(startDate)) errors.endDate = 'Agreement end date must be after the start date.';
  if (!hasAgreementDocument) errors.agreementDocument = 'Upload at least one agreement document.';
  return errors;
}

function getTenantValidationSection(field) {
  if (['companyName', 'businessType', 'contactName', 'email', 'phone'].includes(field)) return 'profile';
  if (field === 'contractDuration') return 'billing';
  if (['sector', 'hoCountry', 'hoState', 'hoCity'].includes(field)) return 'customer';
  if (['buildingName', 'unitNo', 'floor', 'wing', 'deskCounts', 'ratePerOpenDesk', 'ratePerCabinDesk'].includes(field)) return 'company';
  if (['startDate', 'endDate'].includes(field)) return 'agreement';
  if (['localPocName', 'localPocEmail', 'localPocPhone'].includes(field)) return 'poc';
  return 'document';
}

function TenantFieldError({ message = '' }) {
  if (!message) return null;
  return <p className="text-[10px] font-pmedium text-rose-600">{message}</p>;
}
function formatDateTimeLabel(value) {
  if (!value) return '';
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Kolkata',
    month: 'short',
    day: '2-digit',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(date);
}

function getTenantEmployeeStatusMeta(employee = {}) {
  const employmentStatus = String(employee.status || '').toLowerCase();
  const accountStatus = String(employee.accountStatus || employee.inviteStatus || '').toLowerCase();
  if (employmentStatus === 'inactive') return { label: 'Inactive', className: 'bg-rose-100 text-rose-700 border-rose-200' };
  if (accountStatus.includes('logged in')) return { label: 'Logged In', className: 'bg-emerald-100 text-emerald-700 border-emerald-200' };
  if (accountStatus.includes('registered')) return { label: 'Registered', className: 'bg-blue-100 text-blue-700 border-blue-200' };
  if (accountStatus.includes('invited')) return { label: 'Invited', className: 'bg-violet-100 text-violet-700 border-violet-200' };
  if (accountStatus.includes('failed')) return { label: 'Invite Failed', className: 'bg-amber-100 text-amber-700 border-amber-200' };
  return { label: employee.status || 'Pending Invite', className: 'bg-slate-100 text-slate-600 border-slate-200' };
}

function buildEmployeeName(employee = {}) {
  return String(employee.name || employee.fullName || employee.email || 'Unnamed employee').trim();
}

function getEmployeeInitials(employee = {}) {
  const source = buildEmployeeName(employee);
  return source
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('') || 'E';
}

function normalizeTenantEmployees(employees = [], managerEmployeeId = '') {
  const seen = new Set();
  return (Array.isArray(employees) ? employees : [])
    .map((employee) => ({
      ...employee,
      name: String(employee.name || employee.fullName || '').trim(),
      email: String(employee.email || '').trim().toLowerCase(),
      designation: String(employee.designation || '').trim(),
      role: employee.role || (managerEmployeeId && String(managerEmployeeId) === String(employee.id) ? 'Manager' : 'Employee'),
      status: employee.status || 'Active',
      accountStatus: employee.accountStatus || employee.inviteStatus || '',
      inviteStatus: employee.inviteStatus || '',
      userId: employee.userId || '',
      inviteId: employee.inviteId || '',
      inviteSentAt: employee.inviteSentAt || null,
      inviteAcceptedAt: employee.inviteAcceptedAt || null,
      registeredAt: employee.registeredAt || null,
      lastLoginAt: employee.lastLoginAt || null,
      tenantRole: employee.tenantRole || '',
      tenantCompanyName: employee.tenantCompanyName || '',
    }))
    .filter((employee) => employee.name || employee.email)
    .filter((employee) => {
      const key = employee.email
        ? `email:${employee.email}`
        : employee.userId
          ? `user:${String(employee.userId)}`
          : employee.inviteId
            ? `invite:${String(employee.inviteId)}`
            : employee.id
              ? `employee:${String(employee.id)}`
              : `name:${employee.name.toLowerCase()}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
}

export default function TenantCompaniesPage() {
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isExportingReport, setIsExportingReport] = useState('');
  const [markingInactiveId, setMarkingInactiveId] = useState('');
  const [deactivateTarget, setDeactivateTarget] = useState(null);
  const [isDeactivating, setIsDeactivating] = useState(false);
  const [reactivateTarget, setReactivateTarget] = useState(null);
  const [reactivateForm, setReactivateForm] = useState({
    buildingName: '', floor: '', wing: '', openDesks: '', cabinDesks: '', ratePerOpenDesk: '', ratePerCabinDesk: '',
  });
  const [isReactivating, setIsReactivating] = useState(false);
  const [reactivateError, setReactivateError] = useState('');
  const [reactivateVacancy, setReactivateVacancy] = useState(null);
  const [showExportModal, setShowExportModal] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedSearchQuery, setDebouncedSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('All Status');
  const [packageFilter, setPackageFilter] = useState('All Packages');
  const [tenantsPage, setTenantsPage] = useState(1);
  const [tenantsTotalPages, setTenantsTotalPages] = useState(1);
  const [isLoadingMoreTenants, setIsLoadingMoreTenants] = useState(false);
  const [isFilteringTenants, setIsFilteringTenants] = useState(false);
  const [tenantsSummary, setTenantsSummary] = useState({ totalTenants: 0, activeContracts: 0, expiringSoon: 0, expired: 0 });
  const tenantsRequestIdRef = useRef(0);
  const loadMoreSentinelRef = useRef(null);
  const tenantsScrollContainerRef = useRef(null);
  const [activeTab, setActiveTab] = useState('companies');
  const [requestStatusFilter, setRequestStatusFilter] = useState('All Requests');
  const [activeModal, setActiveModal] = useState(null);
  const [showResourcePrerequisite, setShowResourcePrerequisite] = useState(false);
  const [selectedTenant, setSelectedTenant] = useState(null);
  const [availablePackages, setAvailablePackages] = useState([]);
  const [resources, setResources] = useState([]);
  const currentUser = useFreshCurrentUser();
  const { plan } = useDashboardAccess();
  // Report exports are normally Custom-plan only (canExportReports), but the
  // tenant companies CSV/PDF export is also offered on Professional — Sales
  // is a Professional-plan module (see PROFESSIONAL_EXTRA_IDS in
  // workspacePlanAccess.ts) and this listing export was specifically asked
  // for on that tier.
  const showReportExports = canExportReports(plan) || plan === 'professional';
  const navigate = useNavigate();
  const location = useLocation();
  const axiosPrivate = useAxiosPrivate();
  const workspacePreferences = useWorkspacePreferences();
  const formatCurrency = (value = 0) =>
    formatWorkspaceCurrency(Math.round(Number(value || 0)), workspacePreferences.currency, { maximumFractionDigits: 0 });

  const currentUserName = useMemo(
    () => currentUser?.fullName || currentUser?.name || currentUser?.displayName || 'Sales Manager',
    [currentUser],
  );

  // Debounce drives the server request (reduced from 400ms → 200ms for faster feel).
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearchQuery(searchQuery.trim()), 200);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  // Loads one page of the companies list (25 at a time) applying the current
  // search/status/package filters server-side. `replace: true` swaps the list
  // (a fresh search/filter or the initial load); otherwise the page is appended
  // for infinite scroll. A request-id guard drops stale responses if filters
  // change again before an in-flight request resolves.
  const loadTenantsPage = useCallback(async (pageNum, { replace = false } = {}) => {
    const requestId = ++tenantsRequestIdRef.current;
    if (replace) setIsFilteringTenants(true); else setIsLoadingMoreTenants(true);
    try {
      const response = await getTenantCompanies({
        page: pageNum,
        limit: 25,
        ...(debouncedSearchQuery ? { search: debouncedSearchQuery } : {}),
        ...(statusFilter !== 'All Status' ? { status: statusFilter } : {}),
        ...(packageFilter !== 'All Packages' ? { packageFilter } : {}),
      });
      if (tenantsRequestIdRef.current !== requestId) return;
      const payload = response?.data || {};
      const nextTenants = Array.isArray(payload.tenants) ? payload.tenants : [];
      setTenants((current) => (replace ? nextTenants : [...current, ...nextTenants]));
      setTenantsPage(Number(payload.page) || pageNum);
      setTenantsTotalPages(Math.max(1, Number(payload.totalPages) || 1));
      if (payload.summary) setTenantsSummary(payload.summary);
      return payload;
    } catch (error) {
      if (tenantsRequestIdRef.current === requestId) {
        toast.error(error.message || 'Failed to load tenant companies.');
        if (replace) setTenants([]);
      }
    } finally {
      if (tenantsRequestIdRef.current === requestId) {
        if (replace) setIsFilteringTenants(false); else setIsLoadingMoreTenants(false);
      }
    }
  }, [debouncedSearchQuery, statusFilter, packageFilter]);

  useEffect(() => {
    let isMounted = true;

    async function loadTenantCompanies() {
      let packagesFallback = [];
      try {
        const [tenantResult, resourceResult] = await Promise.allSettled([
          getTenantCompanies({ page: 1, limit: 25 }),
          getResources(),
        ]);
        if (!isMounted) return;
        if (tenantResult.status === 'fulfilled') {
          const payload = tenantResult.value?.data || {};
          setTenants(Array.isArray(payload.tenants) ? payload.tenants : []);
          setTenantsPage(Number(payload.page) || 1);
          setTenantsTotalPages(Math.max(1, Number(payload.totalPages) || 1));
          if (payload.summary) setTenantsSummary(payload.summary);
          packagesFallback = Array.isArray(payload.packages) ? payload.packages : [];
        } else {
          toast.error(tenantResult.reason?.message || 'Failed to load tenant companies.');
          setTenants([]);
        }

        try {
          const pkgResponse = await getPricingPackages();
          const allPkgs = pkgResponse?.data?.data?.packages || pkgResponse?.data?.packages || [];
          if (isMounted) setAvailablePackages(allPkgs);
        } catch {
          if (isMounted) setAvailablePackages(packagesFallback);
        }

        if (resourceResult.status === 'fulfilled') {
          const resourceBody = resourceResult.value?.data || {};
          const resourcePayload = resourceBody?.data || resourceBody;
          setResources(Array.isArray(resourcePayload.resources) ? resourcePayload.resources : []);
        } else {
          setResources([]);
        }
      } catch (error) {
        if (isMounted) {
          toast.error(error.message || 'Failed to load tenant companies.');
          setTenants([]);
          setAvailablePackages([]);
          setResources([]);
        }
      } finally {
        if (isMounted) setIsLoading(false);
      }
    }

    loadTenantCompanies();

    return () => {
      isMounted = false;
    };
  }, []);

  // Re-run the search from page 1 whenever the debounced search text or the
  // status/package filter changes — skip the very first run since the mount
  // effect above already loaded page 1.
  const didMountTenantFiltersRef = useRef(false);
  useEffect(() => {
    if (!didMountTenantFiltersRef.current) {
      didMountTenantFiltersRef.current = true;
      return;
    }
    loadTenantsPage(1, { replace: true });
  }, [debouncedSearchQuery, statusFilter, packageFilter, loadTenantsPage]);

  // Infinite scroll: observe a sentinel row at the bottom of the table and load
  // the next page once it scrolls into view.
  useEffect(() => {
    if (activeTab !== 'companies') return undefined;
    if (tenantsPage >= tenantsTotalPages) return undefined;
    const node = loadMoreSentinelRef.current;
    if (!node) return undefined;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting && !isLoadingMoreTenants) {
          loadTenantsPage(tenantsPage + 1, { replace: false });
        }
      },
      // Explicitly scope to the table's own scroll box — it's a nested
      // scrollable region (not the page/window), and IntersectionObserver
      // won't reliably fire against a distant ancestor's scroll position
      // without `root` pointing at the element that actually scrolls.
      { root: tenantsScrollContainerRef.current, rootMargin: '300px' },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [activeTab, tenantsPage, tenantsTotalPages, isLoadingMoreTenants, loadTenantsPage]);

  const loadCreditRequestTenants = useCallback(async () => {
    setIsLoadingCreditRequestTenants(true);
    try {
      const response = await getAllTenantCompanies();
      const payload = response?.data || {};
      setCreditRequestTenants(Array.isArray(payload.tenants) ? payload.tenants : []);
    } catch (error) {
      toast.error(error.message || 'Failed to load credit requests.');
    } finally {
      setIsLoadingCreditRequestTenants(false);
    }
  }, []);

  // Refetch the full tenant set (for credit-request aggregation) each time the
  // Requests tab is activated, rather than on every page load — most sessions
  // never touch this tab, and re-fetching on open keeps it from going stale
  // after edits made elsewhere (renewals, space assignment, etc).
  useEffect(() => {
    if (activeTab === 'requests') {
      loadCreditRequestTenants();
    }
  }, [activeTab, loadCreditRequestTenants]);

  const tenantPackages = useMemo(
    () => availablePackages.filter((item) => item.category === 'Tenant'),
    [availablePackages],
  );

  const tenantAssignablePackages = useMemo(
    () => tenantPackages.filter((item) => item.status === 'Active' && !item.assignedTenantCompanyId),
    [tenantPackages],
  );

  const packageLookup = useMemo(() => {
    return new Map(
      tenantPackages.flatMap((item) => {
        const keys = [
          item._id,
          item.recordId,
          item.id,
          item.packageCode,
        ]
          .map((value) => String(value || '').trim())
          .filter(Boolean);

        return keys.map((key) => [key, item]);
      }),
    );
  }, [tenantPackages]);

  const resourceLookup = useMemo(() => {
    return new Map(
      resources.map((resource) => [
        String(resource.resourceCode || resource.recordId || resource.id || '').trim().toUpperCase().replace(/[\s_-]+/g, ''),
        resource,
      ]),
    );
  }, [resources]);

  const durationLabelFromMonths = (months) => {
    const value = Number(months || 0);
    if (value === 1) return '1 month';
    if (value === 3) return '3 months';
    if (value === 6) return '6 months';
    if (value === 12) return '1 year';
    if (value === 24) return '2 years';
    return 'Custom';
  };

  const resolveDurationMonths = (duration, customMonths) => {
    const normalized = String(duration || '').trim().toLowerCase();
    if (normalized === '1 month') return 1;
    if (normalized === '3 months') return 3;
    if (normalized === '6 months') return 6;
    if (normalized === '1 year') return 12;
    if (normalized === '2 years') return 24;
    if (normalized === 'custom') return Math.max(1, Number(customMonths || 1) || 1);
    return 12;
  };

  const parseDateForInput = (value) => {
    if (!value) return '';

    if (typeof value === 'string') {
      const compactMatch = value.match(/^(\d{4})-(\d{2})-(\d{2})$/);
      if (compactMatch) {
        return value;
      }

      const dateValue = new Date(value);
      if (!Number.isNaN(dateValue.getTime())) {
        const year = dateValue.getFullYear();
        const month = String(dateValue.getMonth() + 1).padStart(2, '0');
        const day = String(dateValue.getDate()).padStart(2, '0');
        return `${year}-${month}-${day}`;
      }
    }

    if (value instanceof Date && !Number.isNaN(value.getTime())) {
      const year = value.getFullYear();
      const month = String(value.getMonth() + 1).padStart(2, '0');
      const day = String(value.getDate()).padStart(2, '0');
      return `${year}-${month}-${day}`;
    }

    return '';
  };

  const addDateOffset = (value, offsetMonths = 0, offsetDays = 0) => {
    const parsed = parseDateForInput(value);
    if (!parsed) return '';

    const [year, month, day] = parsed.split('-').map((part) => Number(part));
    if (![year, month, day].every((part) => Number.isFinite(part))) {
      return '';
    }

    const date = new Date(year, month - 1, day);
    if (offsetMonths) {
      date.setMonth(date.getMonth() + offsetMonths);
    }
    if (offsetDays) {
      date.setDate(date.getDate() + offsetDays);
    }

    return parseDateForInput(date);
  };

  const deriveAnnualIncrementAmount = (companyDetails = {}, packageDetails = {}, durationMonths = 1) => {
    const cabinDesks = toNumber(companyDetails.cabinDesks || packageDetails.cabinDesks || 0);
    const openDesks = toNumber(companyDetails.openDesks || packageDetails.openDesks || 0);
    const ratePerCabinDesk = resolveTenantDeskRate(companyDetails.ratePerCabinDesk, packageDetails.ratePerCabinDesk);
    const ratePerOpenDesk = resolveTenantDeskRate(companyDetails.ratePerOpenDesk, packageDetails.ratePerOpenDesk);
    const monthlyRent = Math.max(0, ((cabinDesks * ratePerCabinDesk) + (openDesks * ratePerOpenDesk)) * TENANT_BILLING_MONTH_DAYS);
    const contractMonths = Math.max(1, toNumber(durationMonths || 1));
    const totalContractAmount = monthlyRent * contractMonths;
    return Math.round(totalContractAmount * 0.1);
  };

  const toNumber = (value, fallback = 0) => {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : fallback;
  };

  const toTextList = (value) => {
    if (Array.isArray(value)) {
      return value.map((item) => String(item || '').trim()).filter(Boolean).join('\n');
    }

    return String(value || '');
  };

  const locationLabelsFromValue = (value) => {
    if (!Array.isArray(value)) {
      return [];
    }

    return Array.from(
      new Set(
        value
          .map((item) => String(item?.label || item?.locationCode || item || '').trim())
          .filter(Boolean),
      ),
    );
  };

  const normalizeLocationValue = (value) => {
    if (!value) {
      return null;
    }

    if (typeof value === 'string') {
      const label = value.trim().toUpperCase().replace(/[\s_-]+/g, ' ');
      const compact = label.replace(/\s+/g, '');
      const match = tenantLocationOptions.find((item) => item.locationCode === compact || item.label === label);
      return match || { label };
    }

    const label = String(value.label || value.locationCode || '').trim().toUpperCase().replace(/[\s_-]+/g, ' ');
    const compact = String(value.locationCode || label).trim().toUpperCase().replace(/[\s_-]+/g, '');
    const match = tenantLocationOptions.find((item) => item.locationCode === compact || item.label === label);
    return match || {
      floor: String(value.floor || '').trim(),
      wing: String(value.wing || '').trim(),
      locationCode: compact,
      label,
      seatType: String(value.seatType || 'mixed').trim(),
      seatsAllocated: toNumber(value.seatsAllocated || 0),
    };
  };

  const normalizeLocationMappings = (value) => {
    if (!Array.isArray(value)) {
      return [];
    }

    return dedupeLocationMappings(value.map((item) => normalizeLocationValue(item)).filter(Boolean));
  };

  const roundToTwoDecimals = (value) => Math.round(Number(value || 0) * 100) / 100;

  const getTenantPackageResourcePricingSummary = (locationMappings = []) => {
    const mappedResources = (Array.isArray(locationMappings) ? locationMappings : [])
      .map((mapping) => {
        const key = normalizeResourceLookupKey(mapping?.locationCode || mapping?.resourceCode || mapping?.id || mapping?.label || '');
        return resourceLookup.get(key) || null;
      })
      .filter(Boolean);

    const averageDailyRate = (items = []) => {
      if (items.length === 0) {
        return 0;
      }

      const total = items.reduce((sum, resource) => sum + Math.max(0, Number(resource.pricePerDay || 0)), 0);
      return Math.round(total / items.length);
    };

    const averageCredits = (items = []) => {
      if (items.length === 0) {
        return 0;
      }
      const total = items.reduce((sum, resource) => sum + Math.max(0, Number(resource.credits || 0)), 0);
      return Math.round(total / items.length);
    };

    return {
      mappedResources,
      ratePerOpenDesk: averageDailyRate(mappedResources.filter((resource) => resource.resourceCategory === 'open_desk')),
      ratePerCabinDesk: averageDailyRate(mappedResources.filter((resource) => resource.resourceCategory === 'cabin_desk')),
      avgCreditsPerSeat: averageCredits(mappedResources),
    };
  };

  const buildTenantPackageDefaults = (selectedPackage = null) => {
    if (!selectedPackage) {
      return {
        companyDetails: {
          unitNo: '',
          cabinDesks: '',
          openDesks: '',
          ratePerCabinDesk: '',
          ratePerOpenDesk: '',
        },
        agreementDetails: {
          annualIncrement: '',
          perDeskMeetingCredits: '',
          totalMeetingCredits: '',
        },
        packageDetails: {
          packageName: '',
          totalSeats: '',
          openDesks: '',
          cabinDesks: '',
          ratePerOpenDesk: '',
          ratePerCabinDesk: '',
          creditsPerSeat: '',
          monthlyTotalCredits: '',
          locationMappings: [],
          selectionFloor: '',
          selectionWing: '',
          selectionBlockMix: 'all',
        },
        creditConfiguration: {
          monthlyTotalCredits: '',
        },
      };
    }

    const normalizedLocationMappings = normalizeLocationMappings(selectedPackage.locationMappings || []);
    const locationLabels = locationLabelsFromValue(normalizedLocationMappings);
    const mappedDeskCounts = getMappedDeskCounts(normalizedLocationMappings);
    const totalSeats = Number(selectedPackage.totalSeats || selectedPackage.seatsIncluded || mappedDeskCounts.totalSeats || 0);
    const openDesks = Number(selectedPackage.openDesks || mappedDeskCounts.openDesks || 0);
    const cabinDesks = Number(selectedPackage.cabinDesks || mappedDeskCounts.cabinDesks || 0);
    const creditsPerSeat = Math.round(Number(selectedPackage.creditsPerSeat || 0));
    const monthlyTotalCredits = Math.round(Number(selectedPackage.monthlyCredits || selectedPackage.creditsIncluded || 0));
    const durationMonths = Number(selectedPackage.durationMonths || 0) || 1;
    const ratePerOpenDesk = Number(selectedPackage.ratePerOpenDesk || 0);
    const ratePerCabinDesk = Number(selectedPackage.ratePerCabinDesk || 0);
    const annualIncrement = deriveAnnualIncrementAmount(
      {
        cabinDesks,
        openDesks,
        ratePerCabinDesk,
        ratePerOpenDesk,
      },
      {},
      durationMonths,
    );

    return {
      companyDetails: {
        unitNo: locationLabels[0] || '',
        cabinDesks: cabinDesks ? String(cabinDesks) : '',
        openDesks: openDesks ? String(openDesks) : '',
        ratePerCabinDesk: ratePerCabinDesk ? String(ratePerCabinDesk) : '',
        ratePerOpenDesk: ratePerOpenDesk ? String(ratePerOpenDesk) : '',
      },
      agreementDetails: {
        annualIncrement: annualIncrement ? String(annualIncrement) : '',
        perDeskMeetingCredits: creditsPerSeat ? String(creditsPerSeat) : '',
        totalMeetingCredits: monthlyTotalCredits ? String(monthlyTotalCredits) : '',
      },
      packageDetails: {
        packageName: selectedPackage.name || '',
        totalSeats: totalSeats ? String(totalSeats) : '',
        openDesks: openDesks ? String(openDesks) : '',
        cabinDesks: cabinDesks ? String(cabinDesks) : '',
        creditsPerSeat: creditsPerSeat ? String(creditsPerSeat) : '',
        monthlyTotalCredits: monthlyTotalCredits ? String(monthlyTotalCredits) : '',
        ratePerCabinDesk: ratePerCabinDesk ? String(ratePerCabinDesk) : '',
        ratePerOpenDesk: ratePerOpenDesk ? String(ratePerOpenDesk) : '',
        locationMappings: normalizedLocationMappings,
        selectionFloor: normalizedLocationMappings[0]?.floor || '',
        selectionWing: normalizedLocationMappings[0]?.wing || '',
        selectionBlockMix: 'all',
      },
      creditConfiguration: {
        monthlyTotalCredits: monthlyTotalCredits ? String(monthlyTotalCredits) : '',
      },
    };
  };

  const toggleLocationMapping = (locationValue) => {
    if (selectedTenantPackage && selectedTenantPackageLocationLabels.length > 0) {
      return;
    }

    setCompanyForm((current) => {
      const currentMappings = Array.isArray(current.packageDetails?.locationMappings)
        ? current.packageDetails.locationMappings
        : [];
      const nextMapping = typeof locationValue === 'object' && locationValue
        ? buildTenantResourceMapping(locationValue)
        : normalizeLocationValue(locationValue);
      const nextKey = getTenantResourceSelectionKey(nextMapping);
      const nextMappings = currentMappings.some((item) => getTenantResourceSelectionKey(item) === nextKey)
        ? currentMappings.filter((item) => getTenantResourceSelectionKey(item) !== nextKey)
        : dedupeLocationMappings([...currentMappings, nextMapping]);
      const mappedDeskCounts = getMappedDeskCounts(nextMappings);
      const pricingSummary = getTenantPackageResourcePricingSummary(nextMappings);
      const nextOpenDeskRate = String(current.companyDetails?.ratePerOpenDesk || '').trim()
        || (pricingSummary.ratePerOpenDesk ? String(pricingSummary.ratePerOpenDesk) : '');
      const nextCabinDeskRate = String(current.companyDetails?.ratePerCabinDesk || '').trim()
        || (pricingSummary.ratePerCabinDesk ? String(pricingSummary.ratePerCabinDesk) : '');
      const nextCreditsPerSeat = String(current.packageDetails?.creditsPerSeat || '').trim()
        || (pricingSummary.avgCreditsPerSeat > 0 ? String(pricingSummary.avgCreditsPerSeat) : '');
      const nextCreditsPerSeatNum = toNumber(nextCreditsPerSeat || 0);
      const nextMonthlyTotal = nextCreditsPerSeatNum > 0 && mappedDeskCounts.totalSeats > 0
        ? String(Math.round(mappedDeskCounts.totalSeats * nextCreditsPerSeatNum))
        : '';

      return {
        ...current,
        companyDetails: {
          ...(current.companyDetails || {}),
          openDesks: mappedDeskCounts.openDesks ? String(mappedDeskCounts.openDesks) : '',
          cabinDesks: mappedDeskCounts.cabinDesks ? String(mappedDeskCounts.cabinDesks) : '',
          ratePerOpenDesk: nextOpenDeskRate,
          ratePerCabinDesk: nextCabinDeskRate,
        },
        packageDetails: {
          ...(current.packageDetails || {}),
          locationMappings: nextMappings,
          totalSeats: mappedDeskCounts.totalSeats ? String(mappedDeskCounts.totalSeats) : '',
          openDesks: mappedDeskCounts.openDesks ? String(mappedDeskCounts.openDesks) : '',
          cabinDesks: mappedDeskCounts.cabinDesks ? String(mappedDeskCounts.cabinDesks) : '',
          ratePerOpenDesk: String(current.packageDetails?.ratePerOpenDesk || '').trim() || nextOpenDeskRate,
          ratePerCabinDesk: String(current.packageDetails?.ratePerCabinDesk || '').trim() || nextCabinDeskRate,
          creditsPerSeat: nextCreditsPerSeat,
          monthlyTotalCredits: nextMonthlyTotal,
        },
        agreementDetails: {
          ...(current.agreementDetails || {}),
          perDeskMeetingCredits: nextCreditsPerSeat || String(current.agreementDetails?.perDeskMeetingCredits || ''),
          totalMeetingCredits: nextMonthlyTotal || String(current.agreementDetails?.totalMeetingCredits || ''),
        },
        creditConfiguration: {
          ...(current.creditConfiguration || {}),
          monthlyTotalCredits: nextMonthlyTotal || String(current.creditConfiguration?.monthlyTotalCredits || ''),
        },
        creditsAllocated: nextMonthlyTotal ? Number(nextMonthlyTotal) : current.creditsAllocated,
      };
    });
  };

  const parseTextList = (value) => String(value || '')
    .split(/\r?\n/)
    .map((item) => item.trim())
    .filter(Boolean);

  const calculatePackageMonthlyCredits = (packageDetails = {}) => {
    const totalSeats = toNumber(packageDetails.totalSeats);
    const openDesks = toNumber(packageDetails.openDesks);
    const cabinDesks = toNumber(packageDetails.cabinDesks);
    const creditsPerSeat = toNumber(packageDetails.creditsPerSeat);
    const seatTotal = totalSeats > 0 ? totalSeats : openDesks + cabinDesks;

    if (seatTotal > 0 && creditsPerSeat > 0) {
      return seatTotal * creditsPerSeat;
    }

    return toNumber(packageDetails.monthlyTotalCredits);
  };

  const calculateTotalAllocatedCredits = (form = {}) => {
    return calculatePackageMonthlyCredits(form.packageDetails) + toNumber(form.addOnCredits?.purchasedCredits);
  };

  const calculateRemainingCredits = (form = {}) => {
    return Math.max(0, calculateTotalAllocatedCredits(form) - toNumber(form.creditsUsed));
  };

  const buildDurationFields = (months) => {
    const parsedMonths = Number(months);
    if (!Number.isFinite(parsedMonths) || parsedMonths <= 0) {
      return { contractDuration: '', customDurationMonths: '' };
    }

    const resolvedMonths = Math.max(1, parsedMonths);
    if (resolvedMonths === 1) return { contractDuration: '1 month', customDurationMonths: '' };
    if (resolvedMonths === 3) return { contractDuration: '3 months', customDurationMonths: '' };
    if (resolvedMonths === 6) return { contractDuration: '6 months', customDurationMonths: '' };
    if (resolvedMonths === 12) return { contractDuration: '1 year', customDurationMonths: '' };
    if (resolvedMonths === 24) return { contractDuration: '2 years', customDurationMonths: '' };
    return { contractDuration: 'Custom', customDurationMonths: String(resolvedMonths || '') };
  };

  const initialCompanyForm = {
    companyName: '', contactName: '', email: '', phone: '', businessType: '',
    contractDuration: '', customDurationMonths: '',
    startDate: '', endDate: '', pricingPackageId: '', planType: 'Custom', creditsAllocated: 0,
    customerDetails: { clientName: '', sector: '', hoCountry: '', hoState: '', hoCity: '' },
    companyDetails: {
      buildingName: '', unitNo: '', floor: '', wing: '', cabinDesks: '', ratePerCabinDesk: '', openDesks: '', ratePerOpenDesk: '', status: 'Active',
    },
    agreementDetails: {
      annualIncrement: '', annualIncrementPercent: '10', perDeskMeetingCredits: '', totalMeetingCredits: '',
      startDate: '', endDate: '', lockInPeriod: '',
    },
    pocDetails: {
      localPocName: '', localPocEmail: '', localPocPhone: '',
      hoPocName: '', hoPocEmail: '', hoPocPhone: '',
    },
    packageDetails: {
      packageName: '', totalSeats: '', openDesks: '', cabinDesks: '',
      ratePerOpenDesk: '', ratePerCabinDesk: '',
      seatTypeVariants: '', creditsPerSeat: '', monthlyTotalCredits: '',
      locationMappings: [],
      selectionFloor: '',
      selectionWing: '',
      selectionBlockMix: 'all',
      creditResetCycle: 'Monthly', creditUsageTracking: '',
    },
    creditConfiguration: {
      monthlyTotalCredits: '', creditResetCycle: 'Monthly', creditUsageTracking: '',
      ratePerCredit: '10',
    },
    addOnCredits: { purchasedCredits: '', remainingCredits: '' },
    billingDetails: {
      securityDepositPaidStatus: 'Pending',
      securityDepositPercent: '25',
      rentDueDate: '',
    },
    creditsUsed: 0,
    notes: '',
    sourceLeadId: '',
  };
  const [companyForm, setCompanyForm] = useState(initialCompanyForm);
  const [employeeForm, setEmployeeForm] = useState({ name: '', email: '', phone: '', designation: '', role: '' });
  const [formError, setFormError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [hasAttemptedCompanySubmit, setHasAttemptedCompanySubmit] = useState(false);

  useEffect(() => {
    setFieldErrors({});
    setFormError('');
    setHasAttemptedCompanySubmit(false);
  }, [activeModal]);

  // Coworking / monthly-tenancy leads accepted in Company Leads can be
  // onboarded straight into a tenant company: that page navigates here with
  // the lead snapshot in router state. Open the Add modal pre-filled from the
  // lead, then clear the state so a refresh doesn't re-open the modal.
  useEffect(() => {
    const state = location.state || {};
    const prefill = state.prefillLead;
    if (!state.openAddModal || !prefill) {
      return;
    }

    const toDateInputValue = (value) => {
      if (!value) return '';
      const date = new Date(value);
      if (Number.isNaN(date.getTime())) return '';
      const month = String(date.getMonth() + 1).padStart(2, '0');
      const day = String(date.getDate()).padStart(2, '0');
      return `${date.getFullYear()}-${month}-${day}`;
    };

    setSelectedTenant(null);
    setAgreementFiles([]);
    setFormError('');
    setFieldErrors({});
    setHasAttemptedCompanySubmit(false);
    setCompanyForm({
      ...initialCompanyForm,
      companyName: String(prefill.companyName || ''),
      contactName: String(prefill.clientName || ''),
      email: String(prefill.email || ''),
      phone: String(prefill.contactNumber || ''),
      customerDetails: {
        ...initialCompanyForm.customerDetails,
        clientName: String(prefill.clientName || ''),
      },
      companyDetails: {
        ...initialCompanyForm.companyDetails,
        openDesks: Number(prefill.openDesks) > 0 ? Number(prefill.openDesks) : '',
      },
      agreementDetails: {
        ...initialCompanyForm.agreementDetails,
        startDate: toDateInputValue(prefill.startDate),
      },
      sourceLeadId: String(prefill.leadId || ''),
    });
    setActiveModal('add');

    navigate(location.pathname + location.search, { replace: true, state: {} });
  }, [location.state]); // eslint-disable-line react-hooks/exhaustive-deps
  const bulkUploadInputRef = useRef(null);
  const [isBulkUploadOpen, setIsBulkUploadOpen] = useState(false);
  const [bulkUploadFileName, setBulkUploadFileName] = useState('');
  const [bulkUploadRows, setBulkUploadRows] = useState([]);
  const [bulkUploadSummary, setBulkUploadSummary] = useState(null);
  const [isBulkImporting, setIsBulkImporting] = useState(false);
  const [bulkUploadError, setBulkUploadError] = useState('');

  const [employeeModalOpen, setEmployeeModalOpen] = useState(false);
  const [activeDetailTab, setActiveDetailTab] = useState('summary');
  const [agreementFiles, setAgreementFiles] = useState([]);
  const [isAgreementUploading, setIsAgreementUploading] = useState(false);
  const [selectedEmployee, setSelectedEmployee] = useState(null);
  const [editingEmployee, setEditingEmployee] = useState(null);
  const [employeeEditForm, setEmployeeEditForm] = useState({ name: '', phone: '', designation: '', role: 'Employee' });
  const selectedTenantHasManager = Boolean(selectedTenant?.managerEmployeeId)
    || normalizeTenantEmployees(selectedTenant?.employees, selectedTenant?.managerEmployeeId)
      .some((employee) => employee.role === 'Manager');

  const [tenants, setTenants] = useState([]);

  // Instant client-side filter — shows matching rows immediately while
  // the server request runs in the background for full pagination.
  const displayedTenants = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return tenants;
    return tenants.filter(t =>
      (t.companyName || '').toLowerCase().includes(q) ||
      (t.contactName || '').toLowerCase().includes(q) ||
      (t.tenantCode || '').toLowerCase().includes(q)
    );
  }, [tenants, searchQuery]);

  // The Requests tab needs credit requests aggregated across every tenant company,
  // not just the 25-at-a-time page loaded for the Companies tab, so it's backed by
  // its own full fetch instead of `tenants`.
  const [creditRequestTenants, setCreditRequestTenants] = useState([]);
  const [isLoadingCreditRequestTenants, setIsLoadingCreditRequestTenants] = useState(false);
  const [countries, setCountries] = useState([]);
  const [states, setStates] = useState([]);
  const [cities, setCities] = useState([]);
  const [loadingCountries, setLoadingCountries] = useState(false);
  const [loadingStates, setLoadingStates] = useState(false);
  const [loadingCities, setLoadingCities] = useState(false);
  const [availableSectors, setAvailableSectors] = useState([]);
  const [showCustomSector, setShowCustomSector] = useState(false);

  const SECTOR_OPTIONS = [
    'Technology', 'Finance & Banking', 'Healthcare', 'Real Estate & Construction',
    'Manufacturing', 'Education & Training', 'Retail & E-Commerce',
    'Media & Entertainment', 'Consulting', 'Legal', 'Travel & Hospitality',
    'Telecommunications', 'Energy & Utilities', 'Pharmaceuticals',
    'Insurance', 'Logistics & Transportation', 'Non-Profit',
  ];

  const allSectorOptions = useMemo(() => {
    const merged = new Set([...SECTOR_OPTIONS, ...availableSectors]);
    return Array.from(merged).sort((a, b) => a.localeCompare(b));
  }, [availableSectors]);

  useEffect(() => {
    if (activeModal === 'add' || activeModal === 'edit') {
      setLoadingCountries(true);
      getCountries()
        .then(setCountries)
        .catch(() => toast.error('Failed to load countries'))
        .finally(() => setLoadingCountries(false));
    }
    if (activeModal !== 'add' && activeModal !== 'edit') {
      setCountries([]);
      setStates([]);
      setCities([]);
    }
  }, [activeModal]);

  useEffect(() => {
    if (activeModal === 'add' || activeModal === 'edit') {
      setShowCustomSector(false);
      getTenantCompanySectors()
        .then((res) => setAvailableSectors(res?.data?.sectors || []))
        .catch(() => { });
    }
  }, [activeModal]);

  useEffect(() => {
    const country = companyForm.customerDetails?.hoCountry;
    if (!country || !(activeModal === 'add' || activeModal === 'edit')) {
      if (!country) { setStates([]); setCities([]); }
      return;
    }
    setLoadingStates(true);
    setCities([]);
    setCompanyForm((prev) => ({ ...prev, customerDetails: { ...prev.customerDetails, hoState: '', hoCity: '' } }));
    getStates(country)
      .then(setStates)
      .catch(() => toast.error('Failed to load states'))
      .finally(() => setLoadingStates(false));
  }, [companyForm.customerDetails?.hoCountry]);

  useEffect(() => {
    const country = companyForm.customerDetails?.hoCountry;
    const state = companyForm.customerDetails?.hoState;
    if (!country || !state || !(activeModal === 'add' || activeModal === 'edit')) { setCities([]); return; }
    setLoadingCities(true);
    getCities(country, state)
      .then(setCities)
      .catch(() => toast.error('Failed to load cities'))
      .finally(() => setLoadingCities(false));
  }, [companyForm.customerDetails?.hoState]);

  // Credits are per-seat, not a separately-typed total: multiply Credits Per
  // Seat by the tenant's assigned desk count (open + cabin) to get the
  // monthly total, and drive `creditsAllocated` from that automatically.
  // Recomputed whenever either the rate or the desk counts change, so the two
  // never drift out of sync. Pass `nextCreditsPerSeat` to change the rate in
  // the same update; omit it to just recompute after a desk-count change.
  const recomputeCreditsFromDeskSeats = (currentState, nextCreditsPerSeat = undefined) => {
    const totalSeats = toNumber(currentState.companyDetails?.openDesks || 0) + toNumber(currentState.companyDetails?.cabinDesks || 0);
    const creditsPerSeat = toNumber(nextCreditsPerSeat !== undefined ? nextCreditsPerSeat : currentState.packageDetails?.creditsPerSeat || 0);
    const monthlyTotalCredits = totalSeats > 0 && creditsPerSeat > 0
      ? String(Math.round(totalSeats * creditsPerSeat))
      : '';
    const resolvedCreditsPerSeat = nextCreditsPerSeat !== undefined ? nextCreditsPerSeat : currentState.packageDetails?.creditsPerSeat;

    return {
      ...currentState,
      packageDetails: {
        ...(currentState.packageDetails || {}),
        creditsPerSeat: resolvedCreditsPerSeat,
        monthlyTotalCredits,
      },
      agreementDetails: {
        ...(currentState.agreementDetails || {}),
        perDeskMeetingCredits: resolvedCreditsPerSeat,
        totalMeetingCredits: monthlyTotalCredits,
      },
      creditConfiguration: {
        ...(currentState.creditConfiguration || {}),
        monthlyTotalCredits,
        creditResetCycle: 'Monthly',
      },
      creditsAllocated: monthlyTotalCredits ? Number(monthlyTotalCredits) : 0,
    };
  };

  // Location/floor/wing options all come from the real open_desk/cabin_desk
  // Resource blocks (Resource & Pricing) rather than free text, so onboarding
  // can only point a tenant at a location that actually has desk inventory —
  // the same location list used when adding a Resource there.
  const isDeskResource = (resource) => ['open_desk', 'cabin_desk'].includes(resource.resourceCategory) && resource.status === 'Active';

  const deskResourceLocationOptions = useMemo(() => {
    const locations = new Set();
    resources.forEach((resource) => {
      if (isDeskResource(resource) && resource.location) {
        locations.add(String(resource.location).trim());
      }
    });
    return [...locations].sort();
  }, [resources]);

  const selectedDeskLocation = String(companyForm.companyDetails?.buildingName || '').trim();
  const selectedDeskFloor = String(companyForm.companyDetails?.floor || '').trim();
  const selectedDeskWing = String(companyForm.companyDetails?.wing || '').trim();

  const deskResourceFloorOptions = useMemo(() => {
    const floors = new Set();
    resources.forEach((resource) => {
      if (isDeskResource(resource) && String(resource.location || '').trim() === selectedDeskLocation && resource.floor) {
        floors.add(String(resource.floor).trim());
      }
    });
    return [...floors].sort();
  }, [resources, selectedDeskLocation]);

  const deskResourceWingOptions = useMemo(() => {
    const wings = new Set();
    resources.forEach((resource) => {
      if (isDeskResource(resource) && String(resource.location || '').trim() === selectedDeskLocation && String(resource.floor || '').trim() === selectedDeskFloor && resource.wing) {
        wings.add(String(resource.wing).trim());
      }
    });
    return [...wings].sort();
  }, [resources, selectedDeskLocation, selectedDeskFloor]);

  // The Resource block's own rate — used only to pre-fill the (editable) tenant
  // rate fields when a floor/wing is first picked, never to overwrite an
  // already-entered rate.
  const deskFloorRateByCategory = useMemo(() => {
    const rates = { open_desk: 0, cabin_desk: 0 };
    resources.forEach((resource) => {
      if (String(resource.location || '').trim() !== selectedDeskLocation) return;
      if (String(resource.floor || '').trim() !== selectedDeskFloor) return;
      if (String(resource.wing || '').trim() !== selectedDeskWing) return;
      if ((resource.resourceCategory === 'open_desk' || resource.resourceCategory === 'cabin_desk') && !rates[resource.resourceCategory]) {
        rates[resource.resourceCategory] = Number(resource.pricePerDay || 0);
      }
    });
    return rates;
  }, [resources, selectedDeskLocation, selectedDeskFloor, selectedDeskWing]);

  // Live vacant open/cabin desk counts at the selected floor+wing, fetched from
  // the real ResourceSeat inventory (not the tenant's own current assignment).
  const [deskVacancy, setDeskVacancy] = useState(null);
  useEffect(() => {
    if (!selectedDeskFloor) {
      setDeskVacancy(null);
      return undefined;
    }
    let cancelled = false;
    getResourceSeatSummary({ floor: selectedDeskFloor, wing: selectedDeskWing })
      .then((response) => {
        if (cancelled) return;
        const rows = response?.data?.data?.summary;
        const summaryRows = Array.isArray(rows) ? rows : [];
        setDeskVacancy({
          open_desk: summaryRows.find((row) => row.resourceCategory === 'open_desk')?.vacant ?? 0,
          cabin_desk: summaryRows.find((row) => row.resourceCategory === 'cabin_desk')?.vacant ?? 0,
        });
      })
      .catch(() => { if (!cancelled) setDeskVacancy(null); });
    return () => { cancelled = true; };
  }, [activeModal, selectedDeskFloor, selectedDeskWing]);

  const handleDeskLocationChange = (buildingName) => {
    setCompanyForm((prev) => ({
      ...prev,
      companyDetails: { ...(prev.companyDetails || {}), buildingName, floor: '', wing: '' },
    }));
  };

  // Reactivation ("Activate" on an Inactive tenant) picks a fresh space from
  // current availability — its own small form, independent of companyForm/
  // add-edit-renew, since that shared form carries a lot of validation
  // (agreement documents, contract duration, billing summary) that doesn't
  // apply here. Options mirror the desk-picker above but keyed off reactivateForm.
  const reactivateFloorOptions = useMemo(() => {
    const floors = new Set();
    resources.forEach((resource) => {
      if (isDeskResource(resource) && String(resource.location || '').trim() === reactivateForm.buildingName && resource.floor) {
        floors.add(String(resource.floor).trim());
      }
    });
    return [...floors].sort();
  }, [resources, reactivateForm.buildingName]);

  const reactivateWingOptions = useMemo(() => {
    const wings = new Set();
    resources.forEach((resource) => {
      if (
        isDeskResource(resource)
        && String(resource.location || '').trim() === reactivateForm.buildingName
        && String(resource.floor || '').trim() === reactivateForm.floor
        && resource.wing
      ) {
        wings.add(String(resource.wing).trim());
      }
    });
    return [...wings].sort();
  }, [resources, reactivateForm.buildingName, reactivateForm.floor]);

  const reactivateHasActiveDeskResource = (category) => resources.some((resource) =>
    resource.resourceCategory === category
    && isDeskResource(resource)
    && String(resource.location || '').trim() === reactivateForm.buildingName
    && String(resource.floor || '').trim() === reactivateForm.floor
    && String(resource.wing || '').trim() === reactivateForm.wing,
  );
  const reactivateMaxOpenDesks = reactivateVacancy ? (reactivateHasActiveDeskResource('open_desk') ? reactivateVacancy.open_desk : 0) : null;
  const reactivateMaxCabinDesks = reactivateVacancy ? (reactivateHasActiveDeskResource('cabin_desk') ? reactivateVacancy.cabin_desk : 0) : null;

  useEffect(() => {
    if (activeModal !== 'reactivateSpace' || !reactivateForm.floor) {
      setReactivateVacancy(null);
      return undefined;
    }
    let cancelled = false;
    getResourceSeatSummary({ floor: reactivateForm.floor, wing: reactivateForm.wing })
      .then((response) => {
        if (cancelled) return;
        const rows = response?.data?.data?.summary;
        const summaryRows = Array.isArray(rows) ? rows : [];
        setReactivateVacancy({
          open_desk: summaryRows.find((row) => row.resourceCategory === 'open_desk')?.vacant ?? 0,
          cabin_desk: summaryRows.find((row) => row.resourceCategory === 'cabin_desk')?.vacant ?? 0,
        });
      })
      .catch(() => { if (!cancelled) setReactivateVacancy(null); });
    return () => { cancelled = true; };
  }, [activeModal, reactivateForm.floor, reactivateForm.wing]);

  const openReactivateModal = (tenant) => {
    setReactivateTarget(tenant);
    setReactivateForm({
      buildingName: tenant.companyDetails?.buildingName || '',
      floor: tenant.companyDetails?.floor || '',
      wing: tenant.companyDetails?.wing || '',
      openDesks: '',
      cabinDesks: '',
      ratePerOpenDesk: tenant.companyDetails?.ratePerOpenDesk ? String(tenant.companyDetails.ratePerOpenDesk) : '',
      ratePerCabinDesk: tenant.companyDetails?.ratePerCabinDesk ? String(tenant.companyDetails.ratePerCabinDesk) : '',
    });
    setReactivateError('');
    setActiveModal('reactivateSpace');
  };

  const closeReactivateModal = () => {
    setActiveModal(null);
    setReactivateTarget(null);
    setReactivateError('');
  };

  const handleReactivateLocationChange = (buildingName) => setReactivateForm((prev) => ({ ...prev, buildingName, floor: '', wing: '' }));
  const handleReactivateFloorChange = (floor) => setReactivateForm((prev) => ({ ...prev, floor, wing: '' }));
  const handleReactivateWingChange = (wing) => setReactivateForm((prev) => ({ ...prev, wing }));
  const handleReactivateDeskCountChange = (field, maxAllowed, rawValue) => {
    const parsed = Math.max(0, parseInt(rawValue, 10) || 0);
    const clamped = Number.isFinite(maxAllowed) && maxAllowed !== null ? Math.min(parsed, maxAllowed) : parsed;
    setReactivateForm((prev) => ({ ...prev, [field]: String(clamped) }));
  };

  const reactivateMonthlyRentPreview = (
    Number(reactivateForm.cabinDesks || 0) * Number(reactivateForm.ratePerCabinDesk || 0)
    + Number(reactivateForm.openDesks || 0) * Number(reactivateForm.ratePerOpenDesk || 0)
  ) * 30;

  const handleDeactivateTenant = async () => {
    if (!deactivateTarget || isDeactivating) return;
    const tenantId = deactivateTarget.recordId || deactivateTarget.id;
    setIsDeactivating(true);
    try {
      const response = await deactivateTenantCompany(tenantId);
      syncTenantCollections(response?.data || {}, tenantId);
      adjustTenantsSummaryForStatusChange(deactivateTarget.status, response?.data?.tenant?.status);
      toast.success(response?.data?.message || `${deactivateTarget.companyName || 'Tenant company'} deactivated.`);
      setDeactivateTarget(null);
    } catch (error) {
      toast.error(error?.response?.data?.message || error.message || 'Unable to deactivate tenant company.');
    } finally {
      setIsDeactivating(false);
    }
  };

  const handleSubmitReactivate = async (event) => {
    event.preventDefault();
    if (isReactivating || !reactivateTarget) return;

    const openDesks = Math.max(0, Number(reactivateForm.openDesks || 0));
    const cabinDesks = Math.max(0, Number(reactivateForm.cabinDesks || 0));
    if (!reactivateForm.floor || (openDesks <= 0 && cabinDesks <= 0)) {
      setReactivateError('Select a floor and at least one desk.');
      return;
    }
    if ((openDesks > 0 && Number(reactivateForm.ratePerOpenDesk || 0) <= 0) || (cabinDesks > 0 && Number(reactivateForm.ratePerCabinDesk || 0) <= 0)) {
      setReactivateError('Set a rate for every desk type being assigned.');
      return;
    }

    setIsReactivating(true);
    setReactivateError('');
    try {
      const tenantId = reactivateTarget.recordId || reactivateTarget.id;
      const response = await reactivateTenantCompany(tenantId, {
        buildingName: reactivateForm.buildingName,
        floor: reactivateForm.floor,
        wing: reactivateForm.wing,
        openDesks,
        cabinDesks,
        ratePerOpenDesk: Number(reactivateForm.ratePerOpenDesk || 0),
        ratePerCabinDesk: Number(reactivateForm.ratePerCabinDesk || 0),
      });
      syncTenantCollections(response?.data || {}, tenantId);
      adjustTenantsSummaryForStatusChange(reactivateTarget.status, response?.data?.tenant?.status);
      toast.success(response?.data?.message || `${reactivateTarget.companyName || 'Tenant company'} reactivated.`);
      closeReactivateModal();
    } catch (error) {
      const message = error?.response?.data?.message || error.message || 'Unable to reactivate tenant company.';
      toast.error(message);
      setReactivateError(message);
    } finally {
      setIsReactivating(false);
    }
  };

  const handleDeskFloorChange = (floor) => {
    setCompanyForm((prev) => ({
      ...prev,
      companyDetails: { ...(prev.companyDetails || {}), floor, wing: '' },
    }));
  };

  const handleDeskWingChange = (wing) => {
    setCompanyForm((prev) => {
      const rates = deskFloorRateByCategory;
      return {
        ...prev,
        companyDetails: {
          ...(prev.companyDetails || {}),
          wing,
          ratePerOpenDesk: prev.companyDetails?.ratePerOpenDesk || (rates.open_desk ? String(rates.open_desk) : ''),
          ratePerCabinDesk: prev.companyDetails?.ratePerCabinDesk || (rates.cabin_desk ? String(rates.cabin_desk) : ''),
        },
      };
    });
  };

  // Seats this tenant already holds at the selected floor+wing (edit/renew
  // only, and only while floor+wing hasn't changed from what's saved — moving
  // location releases all of them, so the vacancy cap shouldn't include them).
  const isEditingSameDeskLocation = (activeModal === 'edit' || activeModal === 'renew')
    && String(selectedTenant?.companyDetails?.floor || '').trim() === selectedDeskFloor
    && String(selectedTenant?.companyDetails?.wing || '').trim() === selectedDeskWing;
  const ownHeldOpenDesks = isEditingSameDeskLocation ? Number(selectedTenant?.companyDetails?.openDesks || 0) : 0;
  const ownHeldCabinDesks = isEditingSameDeskLocation ? Number(selectedTenant?.companyDetails?.cabinDesks || 0) : 0;

  // getResourceSeatSummary aggregates ResourceSeat docs by floor+wing+category
  // only — it has no idea whether the Resource block those seats belong to is
  // still Active. If that block is now Under Maintenance/Disabled, its seats
  // must not count as assignable even though they're technically "vacant".
  const hasActiveDeskResource = (category) => resources.some((resource) =>
    resource.resourceCategory === category
    && isDeskResource(resource)
    && String(resource.location || '').trim() === selectedDeskLocation
    && String(resource.floor || '').trim() === selectedDeskFloor
    && String(resource.wing || '').trim() === selectedDeskWing,
  );
  const maxAssignableOpenDesks = deskVacancy
    ? (hasActiveDeskResource('open_desk') ? deskVacancy.open_desk : 0) + ownHeldOpenDesks
    : null;
  const maxAssignableCabinDesks = deskVacancy
    ? (hasActiveDeskResource('cabin_desk') ? deskVacancy.cabin_desk : 0) + ownHeldCabinDesks
    : null;

  const handleDeskCountChange = (field, maxAllowed, rawValue) => {
    const parsed = Math.max(0, parseInt(rawValue, 10) || 0);
    const clamped = Number.isFinite(maxAllowed) && maxAllowed !== null ? Math.min(parsed, maxAllowed) : parsed;
    setCompanyForm((prev) => recomputeCreditsFromDeskSeats({
      ...prev,
      companyDetails: { ...(prev.companyDetails || {}), [field]: String(clamped) },
    }));
  };

  const selectedTenantPackage = useMemo(() => {
    if (!companyForm.pricingPackageId || companyForm.pricingPackageId === '__custom__') {
      return null;
    }

    return packageLookup.get(String(companyForm.pricingPackageId)) || null;
  }, [companyForm.pricingPackageId, packageLookup]);

  const isCustomPackageSelected = companyForm.pricingPackageId === '__custom__';
  const isTenantPackageLocked = Boolean(selectedTenantPackage && activeModal !== 'add');

  const tenantPackageSelectionOptions = useMemo(() => {
    const options = [...tenantAssignablePackages];
    if (selectedTenantPackage) {
      const selectedKey = String(selectedTenantPackage.recordId || selectedTenantPackage.id);
      if (!options.some((item) => String(item.recordId || item.id) === selectedKey)) {
        options.unshift(selectedTenantPackage);
      }
    }

    return options;
  }, [selectedTenantPackage, tenantAssignablePackages]);

  const selectedTenantPackageLocationLabels = useMemo(
    () => Array.isArray(selectedTenantPackage?.locationMappings)
      ? selectedTenantPackage.locationMappings
        .map((item) => String(item?.label || item?.locationCode || item || '').trim())
        .filter(Boolean)
      : [],
    [selectedTenantPackage],
  );
  const customPackageFloor = String(companyForm.packageDetails?.selectionFloor || '').trim();
  const customPackageWing = String(companyForm.packageDetails?.selectionWing || '').trim().toUpperCase();
  const customPackageBlockMix = String(companyForm.packageDetails?.selectionBlockMix || 'all').trim().toLowerCase();
  const hasCustomPackageScopeSelection = Boolean(customPackageFloor);
  const customPackageDeskResources = useMemo(
    () => resources.filter((resource) =>
      isTenantDeskResource(resource)
      && !resource.assignedTenantCompanyId
      && resource.isActive
      && Number(resource.pricePerDay) > 0
      && Number(resource.credits) > 0
    ),
    [resources],
  );
  const hasActiveTenantDeskResources = useMemo(
    () => resources.some((resource) => isTenantDeskResource(resource) && resource.isActive),
    [resources],
  );
  const customPackageFloorOptions = useMemo(() => {
    const floors = Array.from(new Set(customPackageDeskResources.map((resource) => String(resource.floor || '').trim()).filter(Boolean)));
    return floors.length > 0 ? floors.sort((a, b) => a.localeCompare(b, undefined, { numeric: true })) : tenantLocationOptions.map((item) => item.floor).filter((value, index, list) => list.indexOf(value) === index);
  }, [customPackageDeskResources]);
  const customPackageWingOptions = useMemo(() => {
    const wings = Array.from(new Set(
      customPackageDeskResources
        .filter((resource) => !customPackageFloor || String(resource.floor || '').trim() === customPackageFloor)
        .map((resource) => String(resource.wing || '').trim().toUpperCase())
        .filter(Boolean),
    ));
    return wings.sort();
  }, [customPackageDeskResources, customPackageFloor]);
  const customPackageScopedResources = useMemo(() => {
    if (!hasCustomPackageScopeSelection) {
      return [];
    }

    return customPackageDeskResources.filter((resource) => {
      const matchesFloor = customPackageFloor ? String(resource.floor || '').trim() === customPackageFloor : true;
      const matchesWing = customPackageWing ? String(resource.wing || '').trim().toUpperCase() === customPackageWing : true;
      return matchesFloor && matchesWing;
    });
  }, [customPackageDeskResources, customPackageFloor, customPackageWing, hasCustomPackageScopeSelection]);
  const customPackageAreaResources = useMemo(
    () => customPackageScopedResources.filter((resource) => isTenantAreaDeskResource(resource)),
    [customPackageScopedResources],
  );
  const customPackageSingleOpenDeskResources = useMemo(
    () => customPackageScopedResources.filter((resource) => isTenantSingleOpenDeskResource(resource)),
    [customPackageScopedResources],
  );
  const customPackageOpenAreaResources = useMemo(
    () => customPackageAreaResources.filter((resource) => String(resource.resourceCategory || '').trim().toLowerCase() === 'open_desk'),
    [customPackageAreaResources],
  );
  const customPackageCabinAreaResources = useMemo(
    () => customPackageAreaResources.filter((resource) => String(resource.resourceCategory || '').trim().toLowerCase() === 'cabin_desk'),
    [customPackageAreaResources],
  );
  const customPackageVisibleOpenAreaResources = useMemo(
    () => (customPackageBlockMix === 'cabin' ? [] : customPackageOpenAreaResources),
    [customPackageOpenAreaResources, customPackageBlockMix],
  );
  const customPackageVisibleCabinAreaResources = useMemo(
    () => (customPackageBlockMix === 'open' ? [] : customPackageCabinAreaResources),
    [customPackageCabinAreaResources, customPackageBlockMix],
  );
  const customPackageVisibleSingleOpenDeskResources = useMemo(
    () => (customPackageBlockMix === 'cabin' ? [] : customPackageSingleOpenDeskResources),
    [customPackageSingleOpenDeskResources, customPackageBlockMix],
  );
  const customPackageSelectedResourceKeys = useMemo(
    () => new Set(
      Array.isArray(companyForm.packageDetails?.locationMappings)
        ? companyForm.packageDetails.locationMappings.map((mapping) => getTenantResourceSelectionKey(mapping)).filter(Boolean)
        : [],
    ),
    [companyForm.packageDetails?.locationMappings],
  );
  const customPackageOpenSelectedCount = useMemo(
    () => customPackageOpenAreaResources.filter((resource) => customPackageSelectedResourceKeys.has(getTenantResourceSelectionKey(resource))).length,
    [customPackageOpenAreaResources, customPackageSelectedResourceKeys],
  );
  const customPackageCabinSelectedCount = useMemo(
    () => customPackageCabinAreaResources.filter((resource) => customPackageSelectedResourceKeys.has(getTenantResourceSelectionKey(resource))).length,
    [customPackageCabinAreaResources, customPackageSelectedResourceKeys],
  );
  const selectedTenantArchitectureLink = useMemo(
    () => (selectedTenant ? buildSalesArchitectureLink(selectedTenant) : ''),
    [selectedTenant],
  );
  const selectedTenantArchitectureSnapshot = useMemo(
    () => (selectedTenant ? buildTenantArchitectureSnapshot(selectedTenant, resources) : {
      tenantId: '',
      assignedResources: [],
      primaryResource: null,
      primaryFloor: '',
      primaryWing: '',
      primaryLocation: '',
      floors: [],
      wings: [],
      resourceNames: [],
      assignedAreaGroups: [],
    }),
    [selectedTenant, resources],
  );
  const selectedTenantView = useMemo(() => {
    if (!selectedTenant) {
      return null;
    }

    if (activeModal !== 'view') {
      return selectedTenant;
    }

    return {
      ...selectedTenant,
      ...companyForm,
      companyDetails: {
        ...(selectedTenant.companyDetails || {}),
        ...(companyForm.companyDetails || {}),
      },
      agreementDetails: {
        ...(selectedTenant.agreementDetails || {}),
        ...(companyForm.agreementDetails || {}),
      },
      packageDetails: {
        ...(selectedTenant.packageDetails || {}),
        ...(companyForm.packageDetails || {}),
      },
      billingDetails: {
        ...(selectedTenant.billingDetails || {}),
        ...(companyForm.billingDetails || {}),
      },
      spaceAssigned: {
        ...(selectedTenant.spaceAssigned || {}),
        ...(companyForm.packageDetails?.totalSeats ? { totalSeats: Number(companyForm.packageDetails.totalSeats || 0) } : {}),
        ...(companyForm.packageDetails?.openDesks ? { openDesks: Number(companyForm.packageDetails.openDesks || 0) } : {}),
        ...(companyForm.packageDetails?.cabinDesks ? { cabinDesks: Number(companyForm.packageDetails.cabinDesks || 0) } : {}),
        ...(Array.isArray(selectedTenant.spaceAssigned?.assignedSeats) && selectedTenant.spaceAssigned.assignedSeats.length > 0
          ? { assignedSeats: selectedTenant.spaceAssigned.assignedSeats }
          : {}),
      },
      space: {
        ...(selectedTenant.space || {}),
        seats: Array.isArray(selectedTenant.space?.seats) && selectedTenant.space.seats.length > 0
          ? selectedTenant.space.seats
          : Array.isArray(selectedTenant.spaceAssigned?.assignedSeats)
            ? selectedTenant.spaceAssigned.assignedSeats
            : [],
      },
    };
  }, [activeModal, companyForm, selectedTenant]);
  const selectedTenantSeatLabels = useMemo(() => {
    const tenantForDisplay = selectedTenantView || selectedTenant;
    const collectSeatLabels = (items = []) => {
      if (!Array.isArray(items)) {
        return [];
      }

      return items
        .map((seat) => {
          if (typeof seat === 'string') {
            return seat.trim();
          }

          return String(seat?.name || seat?.resourceCode || seat?.id || seat?.label || '').trim();
        })
        .filter(Boolean);
    };

    const candidateSeatLists = [
      collectSeatLabels(tenantForDisplay?.spaceAssigned?.assignedSeats || []),
      collectSeatLabels(tenantForDisplay?.space?.seats || []),
      collectSeatLabels(selectedTenantArchitectureSnapshot.assignedResources || []),
    ].filter((items) => items.length > 0);

    if (candidateSeatLists.length === 0) {
      return [];
    }

    return candidateSeatLists
      .sort((a, b) => b.length - a.length)[0]
      .filter((seat, index, list) => list.indexOf(seat) === index);
  }, [selectedTenantView, selectedTenant, selectedTenantArchitectureSnapshot]);
  const selectedTenantBillingDisplay = useMemo(() => {
    const tenantForDisplay = selectedTenantView || selectedTenant;

    if (!tenantForDisplay) {
      return {
        openDeskCount: 0,
        cabinDeskCount: 0,
        totalSeats: 0,
        ratePerOpenDesk: 0,
        ratePerCabinDesk: 0,
        monthlyRent: 0,
        totalContractAmount: 0,
        securityDepositAmount: 0,
        annualIncrement: 0,
        durationMonths: 0,
      };
    }

    const packageDetails = tenantForDisplay.packageDetails || {};
    const companyDetails = tenantForDisplay.companyDetails || {};
    const spaceAssigned = tenantForDisplay.spaceAssigned || {};
    const packageDeskCounts = getMappedDeskCounts(packageDetails.locationMappings || []);
    const openDeskCount = toNumber(
      companyDetails.openDesks
      || spaceAssigned.openDesks
      || packageDetails.openDesks
      || packageDeskCounts.openDesks
      || 0,
    );
    const cabinDeskCount = toNumber(
      companyDetails.cabinDesks
      || spaceAssigned.cabinDesks
      || packageDetails.cabinDesks
      || packageDeskCounts.cabinDesks
      || 0,
    );
    const totalSeats = toNumber(
      spaceAssigned.totalSeats
      || selectedTenantSeatLabels.length
      || (toNumber(companyDetails.openDesks || 0) + toNumber(companyDetails.cabinDesks || 0))
      || packageDetails.totalSeats
      || packageDeskCounts.totalSeats
      || openDeskCount + cabinDeskCount
      || 0,
    );
    const ratePerOpenDesk = resolveTenantDeskRate(companyDetails.ratePerOpenDesk, packageDetails.ratePerOpenDesk);
    const ratePerCabinDesk = resolveTenantDeskRate(companyDetails.ratePerCabinDesk, packageDetails.ratePerCabinDesk);
    const dailyRent = Math.max(0, (openDeskCount * ratePerOpenDesk) + (cabinDeskCount * ratePerCabinDesk));
    const monthlyRent = dailyRent * TENANT_BILLING_MONTH_DAYS;
    const durationMonths = Math.max(1, toNumber(
      tenantForDisplay.billingDetails?.contractDurationMonths
      || tenantForDisplay.contractDurationMonths
      || tenantForDisplay.agreementDetails?.lockInPeriod
      || tenantForDisplay.packageDurationMonths
      || 1,
    ));
    const totalContractAmount = monthlyRent * durationMonths;
    const securityDepositAmount = Math.round(totalContractAmount * 0.25);
    const annualIncrement = toNumber(
      tenantForDisplay.agreementDetails?.annualIncrement
      || Math.round((monthlyRent * durationMonths) * 0.1),
    );

    const creditsAllocated = toNumber(
      tenantForDisplay.packageDetails?.monthlyTotalCredits || tenantForDisplay.creditsAllocated || tenantForDisplay.creditsTotal || 0,
    );
    const purchasedCredits = toNumber(tenantForDisplay.addOnCredits?.purchasedCredits || 0);
    const creditsUsed = toNumber(tenantForDisplay.creditsUsed || 0);
    const creditsRemaining = Math.max(0, creditsAllocated + purchasedCredits - creditsUsed);

    return {
      openDeskCount,
      cabinDeskCount,
      totalSeats,
      ratePerOpenDesk,
      ratePerCabinDesk,
      monthlyRent,
      totalContractAmount,
      securityDepositAmount,
      annualIncrement,
      durationMonths,
      credits: creditsAllocated,
      purchasedCredits,
      creditsUsed,
      creditsRemaining,
    };
  }, [selectedTenantView, selectedTenant, selectedTenantSeatLabels]);
  const billingSummary = useMemo(
    () => calculateTenantBillingSummary(companyForm),
    [companyForm],
  );

  const tenantAgreementDocuments = Array.isArray(selectedTenant?.agreementDocuments) ? selectedTenant.agreementDocuments : [];
  const hasExistingAgreementDocuments = tenantAgreementDocuments.length > 0;
  const canSaveTenantCompany = activeModal === 'add' || activeModal === 'renew' || hasExistingAgreementDocuments || agreementFiles.length > 0;
  const contractDurationMonthsValue = Number(billingSummary.durationMonths);
  const isContractDurationInvalid = !Number.isFinite(contractDurationMonthsValue) || contractDurationMonthsValue < 1;
  const onboardingValidationErrors = useMemo(
    () => validateTenantCompanyOnboarding(companyForm, hasExistingAgreementDocuments || agreementFiles.length > 0),
    [agreementFiles.length, companyForm, hasExistingAgreementDocuments],
  );

  const visibleCompanyErrors = activeModal === 'add' && hasAttemptedCompanySubmit
    ? onboardingValidationErrors
    : fieldErrors;

  // Companies list now loads 25-at-a-time via infinite scroll (server-side
  // search/status/package filtering), so `tenants` only holds what's been
  // scrolled into view — export needs the complete matching set regardless.
  const handleExportCompaniesReport = async ({ format }: ExportParams) => {
    const reportFormat = format === 'Excel' ? 'Excel' : 'PDF';
    setIsExportingReport(reportFormat);

    try {
      const exportResponse = await getAllTenantCompanies({
        ...(debouncedSearchQuery ? { search: debouncedSearchQuery } : {}),
        ...(statusFilter !== 'All Status' ? { status: statusFilter } : {}),
        ...(packageFilter !== 'All Packages' ? { packageFilter } : {}),
      });
      const exportTenants = Array.isArray(exportResponse?.data?.tenants) ? exportResponse.data.tenants : [];

      if (exportTenants.length === 0) {
        toast.error('There are no tenant companies to export.');
        return;
      }

      const rows = buildTenantCompaniesFullExportRows(exportTenants);
      const filename = `Tenant-Companies-${new Date().toISOString().slice(0, 10)}`;

      if (reportFormat === 'Excel') {
        exportRowsAsCsv(filename, TENANT_COMPANIES_EXPORT_COLUMNS, rows);
      } else {
        exportRowsAsPdf(filename, 'Tenant Companies', TENANT_COMPANIES_EXPORT_COLUMNS, rows);
      }

      toast.success(`Exported ${rows.length} tenant ${rows.length === 1 ? 'company' : 'companies'}.`);
    } catch (error) {
      toast.error(error?.message || 'Unable to export tenant companies report.');
    } finally {
      setIsExportingReport('');
    }
  };

  const handleExportCompanyReport = async (company, format = 'PDF') => {
    if (!company) return;

    const reportFormat = String(format).toLowerCase() === 'excel' ? 'Excel' : 'PDF';
    setIsExportingReport(reportFormat);

    try {
      const response = await createReport({
        title: `${company.companyName || 'Tenant Company'} Profile`,
        department: 'Sales',
        category: 'Other',
        dataWindow: 'Custom',
        reportMonth: new Date().toISOString().slice(0, 7),
        period: 'Tenant Company Profile',
        generatedBy: currentUserName,
        format: reportFormat,
        description: `${company.companyName || 'Tenant Company'} profile, contract and employee summary.`,
        sourceType: 'custom',
        sourceRef: String(company.recordId || company.id || company.companyName || '').trim(),
        reportRows: buildTenantCompanyExportRows(company),
        monthlyData: [],
      });

      await downloadReportFile(response?.data?.download?.url, { openInNewTab: false });

      const createdReportId = response?.data?.report?.recordId;
      window.dispatchEvent(new Event('reports:refresh'));
      toast.success(reportFormat === 'PDF' ? 'Company report saved to Reports.' : 'Company report saved to Reports. Preview it before downloading.');
      navigate(createdReportId ? `/dashboard/reports?reportId=${createdReportId}` : '/dashboard/reports');
    } catch (error) {
      toast.error(error?.message || 'Unable to export company report.');
    } finally {
      setIsExportingReport('');
    }
  };

  const creditRequests = useMemo(() => {
    return creditRequestTenants.flatMap((tenant) => {
      const tenantRequests = Array.isArray(tenant.creditRequests) ? tenant.creditRequests : [];
      return tenantRequests.map((request) => ({
        ...request,
        tenantCompanyId: tenant.recordId || tenant.id,
        tenantCompanyName: tenant.companyName,
        tenantCompanyCode: tenant.id,
        currentCredits: tenant.creditsRemaining,
      }));
    });
  }, [creditRequestTenants]);

  const displayedCreditRequests = useMemo(() => {
    const normalizedSearch = searchQuery.trim().toLowerCase();

    return creditRequests.filter((request) => {
      const matchesSearch = !normalizedSearch
        || String(request.tenantCompanyName || '').toLowerCase().includes(normalizedSearch)
        || String(request.requestedByName || '').toLowerCase().includes(normalizedSearch)
        || String(request.requestedReason || '').toLowerCase().includes(normalizedSearch)
        || String(request.invoiceNumber || '').toLowerCase().includes(normalizedSearch);
      const matchesStatus = requestStatusFilter === 'All Requests' || request.status === requestStatusFilter;

      return matchesSearch && matchesStatus;
    }).sort((left, right) => {
      const leftDate = new Date(left.requestedAtAt || left.requestedAt || 0).getTime();
      const rightDate = new Date(right.requestedAtAt || right.requestedAt || 0).getTime();
      return rightDate - leftDate;
    });
  }, [creditRequests, requestStatusFilter, searchQuery]);

  const creditRequestSummary = useMemo(() => {
    return creditRequests.reduce((accumulator, request) => {
      const status = String(request.status || 'PENDING_SALES_APPROVAL');
      accumulator.total += 1;
      accumulator.requestedCredits += Number(request.requestedCredits || 0);
      if (status === 'PENDING_SALES_APPROVAL') accumulator.pending += 1;
      if (status === 'APPROVED_AWAITING_PAYMENT') accumulator.salesApproved += 1;
      if (['PAYMENT_SUBMITTED', 'PAYMENT_CONFIRMED', 'INVOICE_GENERATED'].includes(status)) accumulator.sentToFinance += 1;
      if (['PAYMENT_CONFIRMED', 'INVOICE_GENERATED', 'CREDITS_ADDED', 'COMPLETED'].includes(status)) accumulator.paid += 1;
      if (['REJECTED', 'PAYMENT_FAILED', 'PAYMENT_REJECTED'].includes(status)) accumulator.rejected += 1;
      return accumulator;
    }, {
      total: 0,
      pending: 0,
      salesApproved: 0,
      sentToFinance: 0,
      paid: 0,
      rejected: 0,
      requestedCredits: 0,
    });
  }, [creditRequests]);

  const summaryCards = useMemo(() => {
    if (activeTab === 'requests') {
      return [
        {
          key: 'total-requests',
          icon: FileText,
          value: formatInteger(creditRequestSummary.total),
          label: 'Total Requests',
          tone: 'blue',
          cardClass: 'bg-white p-5 rounded-[2rem] border border-slate-100 shadow-sm flex justify-between items-center transition-all hover:shadow-md',
          iconClass: 'bg-blue-50 text-blue-600',
        },
        {
          key: 'pending-requests',
          icon: Clock,
          value: formatInteger(creditRequestSummary.pending),
          label: 'Pending',
          tone: 'amber',
          cardClass: 'bg-white p-5 rounded-[2rem] border border-slate-100 shadow-sm flex justify-between items-center transition-all hover:shadow-md border-l-4 border-l-amber-500',
          iconClass: 'bg-amber-50 text-amber-600',
        },
        {
          key: 'sent-to-finance',
          icon: ArrowRight,
          value: formatInteger(creditRequestSummary.sentToFinance),
          label: 'Sent to Finance',
          tone: 'blue',
          cardClass: 'bg-white p-5 rounded-[2rem] border border-slate-100 shadow-sm flex justify-between items-center transition-all hover:shadow-md border-l-4 border-l-blue-500',
          iconClass: 'bg-blue-50 text-blue-600',
        },
        {
          key: 'paid-requests',
          icon: CheckCircle2,
          value: formatInteger(creditRequestSummary.paid),
          label: 'Paid',
          tone: 'emerald',
          cardClass: 'bg-white p-5 rounded-[2rem] border border-slate-100 shadow-sm flex justify-between items-center transition-all hover:shadow-md border-l-4 border-l-emerald-500',
          iconClass: 'bg-emerald-50 text-emerald-600',
        },
      ];
    }

    return [
      {
        key: 'total-tenants',
        icon: Building,
        value: formatInteger(tenantsSummary.totalTenants),
        label: 'Total Tenants',
        tone: 'blue',
        cardClass: 'bg-white p-5 rounded-[2rem] border border-slate-100 shadow-sm flex justify-between items-center transition-all hover:shadow-md',
        iconClass: 'bg-blue-50 text-blue-600',
      },
      {
        key: 'active-contracts',
        icon: CheckCircle2,
        value: formatInteger(tenantsSummary.activeContracts),
        label: 'Active Contracts',
        tone: 'green',
        cardClass: 'bg-white p-5 rounded-[2rem] border border-slate-100 shadow-sm flex justify-between items-center transition-all hover:shadow-md border-l-4 border-l-green-500',
        iconClass: 'bg-green-50 text-green-600',
      },
      {
        key: 'expiring-contracts',
        icon: AlertTriangle,
        value: formatInteger(tenantsSummary.expiringSoon),
        label: 'Expiring Soon (30d)',
        tone: 'amber',
        cardClass: 'bg-white p-5 rounded-[2rem] border border-slate-100 shadow-sm flex justify-between items-center transition-all hover:shadow-md border-l-4 border-l-amber-500',
        iconClass: 'bg-amber-50 text-amber-600',
      },
      {
        key: 'expired-contracts',
        icon: XCircle,
        value: formatInteger(tenantsSummary.expired),
        label: 'Expired Contracts',
        tone: 'red',
        cardClass: 'bg-white p-5 rounded-[2rem] border border-slate-100 shadow-sm flex justify-between items-center transition-all hover:shadow-md border-l-4 border-l-red-500',
        iconClass: 'bg-red-50 text-red-600',
      },
    ];
  }, [activeTab, creditRequestSummary, tenantsSummary]);

  const handleCreditRequestAction = async (request, nextStatus) => {
    try {
      const tenantCompanyId = request.tenantCompanyId;
      const requestId = request.id || request._id;
      if (!tenantCompanyId || !requestId) {
        toast.error('Missing credit request details.');
        return;
      }

      const approvedCredits = nextStatus === 'REJECTED'
        ? 0
        : Number(request.approvedCredits || request.requestedCredits || 0);
      const salesNote = nextStatus === 'REJECTED'
        ? 'Rejected by Sales.'
        : nextStatus === 'COMPLETED'
          ? 'Credits allocated by Sales.'
          : nextStatus === 'PAYMENT_CONFIRMED'
            ? 'Payment verified by Sales.'
            : 'Approved by Sales.';
      const financeNote = nextStatus === 'PAYMENT_CONFIRMED' ? 'Payment verified successfully.' : undefined;

      const response = await updateTenantCompanyCreditRequest(tenantCompanyId, requestId, {
        status: nextStatus,
        approvedCredits,
        salesNote,
        financeNote,
      });

      const payload = response?.data || {};
      const updatedRequest = payload.creditRequest;
      // The Requests tab is backed by `creditRequestTenants` (a separate, complete
      // fetch — see loadCreditRequestTenants), not the paginated `tenants` list, so
      // both need patching to stay in sync with each other after this action.
      if (payload.tenant) {
        const applyTenantReplace = (current) => current.map((tenant) => {
          const currentTenantId = tenant.recordId || tenant.id;
          const updatedTenantId = payload.tenant.recordId || payload.tenant.id;
          return currentTenantId === updatedTenantId ? payload.tenant : tenant;
        });
        setTenants(applyTenantReplace);
        setCreditRequestTenants(applyTenantReplace);
      } else if (updatedRequest) {
        const applyCreditRequestPatch = (current) => current.map((tenant) => {
          const currentTenantId = String(tenant.recordId || tenant.id || '');
          if (currentTenantId !== String(tenantCompanyId)) {
            return tenant;
          }

          const nextRequests = Array.isArray(tenant.creditRequests)
            ? tenant.creditRequests.map((item) => {
              const itemRequestId = item.id || item._id;
              return String(itemRequestId) === String(requestId) ? { ...item, ...updatedRequest } : item;
            })
            : [];

          return { ...tenant, creditRequests: nextRequests };
        });
        setTenants(applyCreditRequestPatch);
        setCreditRequestTenants(applyCreditRequestPatch);
      }

      toast.success(nextStatus === 'REJECTED' ? 'Request rejected.' : nextStatus === 'PAYMENT_CONFIRMED' ? 'Payment verified.' : 'Request updated.');
    } catch (error) {
      toast.error(error.message || 'Failed to update credit request.');
    }
  };

  useEffect(() => {
    const startValue = companyForm.agreementDetails.startDate || companyForm.startDate;
    if (!startValue) {
      return;
    }

    const startDate = parseDateForInput(startValue);
    if (!startDate) {
      return;
    }

    const monthsToAdd = Math.max(1, toNumber(
      resolveDurationMonths(companyForm.contractDuration, companyForm.customDurationMonths) || 1,
    ));
    const endDate = addDateOffset(startDate, monthsToAdd, -1);
    const annualIncrement = billingSummary.monthlyRent > 0 ? String(Math.round(billingSummary.monthlyRent * 0.1)) : '';

    setCompanyForm((prev) => ({
      ...prev,
      startDate: startDate,
      endDate,
      agreementDetails: {
        ...(prev.agreementDetails || {}),
        startDate: startDate,
        endDate,
        annualIncrement,
      },
    }));
  }, [ // eslint-disable-line react-hooks/exhaustive-deps
    billingSummary.monthlyRent,
    companyForm.agreementDetails.startDate,
    companyForm.startDate,
    companyForm.contractDuration,
    companyForm.customDurationMonths,
  ]);

  useEffect(() => {
    if (!companyForm.pricingPackageId) {
      return;
    }

    const selectedPackage = packageLookup.get(String(companyForm.pricingPackageId));
    if (!selectedPackage) {
      return;
    }

    setCompanyForm((prev) => ({
      ...prev,
      planType: selectedPackage.name,
      contractDuration: durationLabelFromMonths(selectedPackage.durationMonths),
      creditsAllocated: Number(selectedPackage.creditsIncluded || 0),
      customDurationMonths: '',
      companyDetails: {
        ...(prev.companyDetails || {}),
        ...buildTenantPackageDefaults(selectedPackage).companyDetails,
      },
      agreementDetails: {
        ...(prev.agreementDetails || {}),
        ...buildTenantPackageDefaults(selectedPackage).agreementDetails,
      },
      packageDetails: {
        ...(prev.packageDetails || {}),
        ...buildTenantPackageDefaults(selectedPackage).packageDetails,
      },
      creditConfiguration: {
        ...(prev.creditConfiguration || {}),
        ...buildTenantPackageDefaults(selectedPackage).creditConfiguration,
      },
    }));
  }, [companyForm.pricingPackageId, packageLookup]); // eslint-disable-line react-hooks/exhaustive-deps

  const updateCompanySection = (section, field, value) => {
    setCompanyForm((current) => ({
      ...current,
      [section]: {
        ...(current?.[section] || {}),
        [field]: value,
      },
    }));
  };

  const handleSaveCompany = async (event) => {
    event.preventDefault();
    if (isSaving) return;
    setFormError('');

    if (activeModal === 'add') {
      setHasAttemptedCompanySubmit(true);
      setFieldErrors(onboardingValidationErrors);
      const firstField = Object.keys(onboardingValidationErrors)[0];
      if (firstField) {
        window.requestAnimationFrame(() => {
          const section = document.querySelector('[data-tenant-validation="' + getTenantValidationSection(firstField) + '"]');
          section?.scrollIntoView({ behavior: 'smooth', block: 'center' });
          section?.querySelector('input:not([disabled]), select:not([disabled]), textarea:not([disabled])')?.focus();
        });
        return;
      }
    } else if (activeModal !== 'renew') {
      const trimmedName = String(companyForm.companyName || '').trim();
      const trimmedContact = String(companyForm.contactName || '').trim();
      const trimmedEmail = String(companyForm.email || '').trim();
      const trimmedPhone = String(companyForm.phone || '').trim();

      const nextFieldErrors = {};
      if (!trimmedName) nextFieldErrors.companyName = 'Company name is required.';
      if (!trimmedContact) nextFieldErrors.contactName = 'Contact person is required.';
      if (!trimmedEmail) nextFieldErrors.email = 'Email is required.';
      else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) nextFieldErrors.email = 'Enter a valid email address.';
      if (!trimmedPhone) nextFieldErrors.phone = 'Phone number is required.';
      else if (!/^\+?[\d\s()-]{7,15}$/.test(trimmedPhone)) nextFieldErrors.phone = 'Enter a valid phone number.';

      setFieldErrors(nextFieldErrors);
      const firstError = Object.values(nextFieldErrors)[0];
      if (firstError) {
        setFormError(firstError);
        toast.error(firstError);
        return;
      }
    }

    if (isContractDurationInvalid) {
      const durationError = 'Contract duration must be at least 1 month.';
      setFormError(durationError);
      toast.error(durationError);
      return;
    }

    if (activeModal === 'renew') {
      const renewStartDate = companyForm.agreementDetails?.startDate || companyForm.startDate;
      if (!renewStartDate) {
        const startError = 'Select a start date to renew the contract.';
        setFormError(startError);
        toast.error(startError);
        return;
      }
    }

    if (activeModal !== 'renew' && !hasExistingAgreementDocuments && agreementFiles.length === 0) {
      const agreementError = 'At least one agreement document is required.';
      setFormError(agreementError);
      toast.error(agreementError);
      return;
    }

    if (billingSummary.hasValidationError) {
      setFormError(billingSummary.validationError);
      toast.error(billingSummary.validationError);
      return;
    }

    setIsSaving(true);
    try {
      const agreementMonths = Math.max(1, toNumber(
        resolveDurationMonths(companyForm.contractDuration, companyForm.customDurationMonths) || 1,
      ));
      const submissionForm = activeModal === 'renew'
        ? {
          // Renewal only ever changes the term (dates/duration), desks and
          // rent — total contract amount and security deposit stay whatever
          // they already were on the original contract; a renewal doesn't
          // re-collect a deposit.
          ...companyForm,
          startDate: companyForm.agreementDetails?.startDate || companyForm.startDate,
          endDate: companyForm.agreementDetails?.endDate || companyForm.endDate,
          contractStart: companyForm.agreementDetails?.startDate || companyForm.startDate || null,
          contractDurationMonths: agreementMonths,
          billingDetails: {
            ...(companyForm.billingDetails || {}),
            contractDurationMonths: agreementMonths,
            monthlyRent: billingSummary.monthlyRent,
          },
        }
        : {
          ...companyForm,
          ...buildDurationFields(agreementMonths),
          startDate: companyForm.agreementDetails?.startDate || companyForm.startDate,
          endDate: companyForm.agreementDetails?.endDate || companyForm.endDate,
          businessType: companyForm.businessType || companyForm.customerDetails?.sector || '',
          contractStart: companyForm.agreementDetails?.startDate || companyForm.startDate || null,
          contractDurationMonths: agreementMonths,
          billingDetails: {
            ...(companyForm.billingDetails || {}),
            contractDurationMonths: agreementMonths,
            monthlyRent: billingSummary.monthlyRent,
            totalContractAmount: billingSummary.totalContractAmount,
            securityDepositPercent: billingSummary.securityDepositPercent,
            securityDepositAmount: billingSummary.securityDepositAmount,
          },
          agreementDetails: {
            ...(companyForm.agreementDetails || {}),
            annualIncrementPercent: billingSummary.annualIncrementPercent,
            annualIncrement: billingSummary.annualIncrementAmount,
          },
        };
      if (activeModal === 'add' && submissionForm?.pricingPackageId === '__custom__') {
        submissionForm.packageDetails = {
          ...(submissionForm.packageDetails || {}),
          packageName: normalizeCustomTenantPackageName(
            submissionForm.packageDetails?.packageName || submissionForm.companyName || '',
          ),
        };
      }
      if (submissionForm.packageDetails) {
        delete submissionForm.packageDetails.seatTypeVariants;
        delete submissionForm.packageDetails.selectionFloor;
        delete submissionForm.packageDetails.selectionWing;
        delete submissionForm.packageDetails.selectionBlockMix;
      }
      let response = null;

      if (activeModal === 'add') {
        response = await createTenantCompany(submissionForm);
      } else if (activeModal === 'edit' && selectedTenant) {
        response = await updateTenantCompany(selectedTenant.recordId || selectedTenant.id, submissionForm);
      } else if (activeModal === 'renew' && selectedTenant) {
        response = await renewTenantCompany(selectedTenant.recordId || selectedTenant.id, submissionForm);
      }

      const payload = response?.data || {};
      const savedTenantId = payload?.tenant?.recordId || payload?.tenant?.id || selectedTenant?.recordId || selectedTenant?.id || '';
      syncTenantCollections(payload, savedTenantId);

      if (activeModal !== 'renew' && agreementFiles.length > 0 && savedTenantId) {
        try {
          const uploadResponse = await uploadTenantCompanyAgreementDocuments(savedTenantId, agreementFiles);
          syncTenantCollections(uploadResponse?.data || {}, savedTenantId);
        } catch (uploadError) {
          toast.error(uploadError.message || 'Tenant saved, but agreement documents could not be uploaded.');
        }
      }

      // A tenant onboarded from a coworking lead closes that lead so the
      // leads list reflects the conversion — best-effort: the tenant stands
      // even if the lead update can't be persisted upstream.
      if (activeModal === 'add' && companyForm.sourceLeadId) {
        try {
          await axiosPrivate.patch('/api/leads/update-lead', {
            leadId: companyForm.sourceLeadId,
            hostPanelStatus: 'Closed',
            comment: 'Converted to active tenant company',
          });
        } catch (leadUpdateError) {
          toast.error(
            leadUpdateError?.response?.data?.message
              || 'Tenant saved, but the originating lead could not be marked Converted.',
          );
        }
      }

      toast.success(
        activeModal === 'add'
          ? 'Tenant company added successfully.'
          : activeModal === 'renew'
            ? 'Contract renewed successfully.'
            : 'Tenant company updated successfully.',
      );
      setActiveModal(null);
      setSelectedTenant(null);
      setCompanyForm(initialCompanyForm);
      setAgreementFiles([]);
      setFormError('');
    } catch (error) {
      const errorMessage = error?.response?.data?.message || error.message || 'Unable to save tenant company.';
      toast.error(errorMessage);
      setFormError(errorMessage);
    } finally {
      setIsSaving(false);
    }
  };

  const handleAddEmployee = async (event) => {
    event.preventDefault();
    if (!selectedTenant || isSaving) return;

    const formPayload = Object.fromEntries(Object.entries(employeeForm).map(([key, value]) => [key, String(value || '').trim()]));
    if (Object.values(formPayload).some((value) => !value)) {
      toast.error('All employee fields are required.');
      return;
    }

    setIsSaving(true);
    try {
      const response = await addTenantCompanyEmployee(selectedTenant.recordId || selectedTenant.id, formPayload);
      const payload = response?.data || {};
      if (Array.isArray(payload.tenants)) {
        setTenants(payload.tenants);
        if (Array.isArray(payload.packages)) {
          setAvailablePackages(payload.packages);
        }
      } else if (payload.tenant) {
        setTenants((current) => current.map((tenant) => ((tenant.recordId || tenant.id) === (payload.tenant.recordId || payload.tenant.id) ? payload.tenant : tenant)));
      }
      toast.success('Employee added successfully.');
      setEmployeeModalOpen(false);
      setActiveModal('view');
      setEmployeeForm({ name: '', email: '', phone: '', designation: '', role: '' });
    } catch (error) {
      toast.error(error?.response?.data?.message || error.message || 'Unable to add employee.');
    } finally {
      setIsSaving(false);
    }
  };

  const downloadBulkTemplate = () => {
    const workbook = XLSX.utils.book_new();
    const tenantCompaniesSheet = XLSX.utils.aoa_to_sheet([
      BULK_TEMPLATE_HEADERS,
      Array(BULK_TEMPLATE_HEADERS.length).fill(''),
    ]);

    const requiredFieldsSheet = XLSX.utils.json_to_sheet([
      { Field: 'Company Name', Requirement: 'Required', Notes: 'Tenant company display name.' },
      { Field: 'Status', Requirement: 'Optional', Notes: 'Only "Active" (or blank) gets Floor/Wing desks assigned from live inventory. Any other value — Inactive, Contract Expired, Incomplete, etc. — still imports the row but never touches live inventory.' },
      { Field: 'Contact Name', Requirement: 'Optional', Notes: 'Primary contact; falls back to local POC or company name.' },
      { Field: 'Business Type', Requirement: 'Optional', Notes: 'Industry or business sector.' },
      { Field: 'Client Name', Requirement: 'Optional', Notes: 'Customer-facing company label.' },
      { Field: 'Sector', Requirement: 'Optional', Notes: 'Customer sector / vertical.' },
      { Field: 'HO Country', Requirement: 'Optional', Notes: 'Head office country.' },
      { Field: 'HO State', Requirement: 'Optional', Notes: 'Head office state.' },
      { Field: 'HO City', Requirement: 'Optional', Notes: 'Head office city.' },
      { Field: 'Location', Requirement: 'Optional', Notes: 'Must match an existing location from Resource & Pricing for desks to be assigned.' },
      { Field: 'Floor', Requirement: 'Optional', Notes: 'Must exactly match the floor text used in Resource & Pricing.' },
      { Field: 'Wing', Requirement: 'Optional', Notes: 'Must exactly match the wing text used in Resource & Pricing, if that block has one.' },
      { Field: 'Open Desks', Requirement: 'Optional', Notes: 'Number of open desks assigned to this tenant.' },
      { Field: 'Cabin Desks', Requirement: 'Optional', Notes: 'Number of cabin desks assigned to this tenant.' },
      { Field: 'Rate Per Open Desk', Requirement: 'Optional', Notes: 'Required by the app once Open Desks is above zero.' },
      { Field: 'Rate Per Cabin Desk', Requirement: 'Optional', Notes: 'Required by the app once Cabin Desks is above zero.' },
      { Field: 'Credits Per Seat', Requirement: 'Optional', Notes: 'Meeting-room credits per assigned desk, monthly. Can be 0.' },
      { Field: 'Total Meeting Credits', Requirement: 'Optional', Notes: 'Overrides the computed Credits Per Seat x desks total, if given.' },
      { Field: 'Annual Increment Percent', Requirement: 'Optional', Notes: 'Defaults to 10% if left blank.' },
      { Field: 'Lock-in Period (Months)', Requirement: 'Optional', Notes: 'Contract lock-in, independent of contract duration.' },
      { Field: 'Start Date', Requirement: 'Optional', Notes: 'Contract start date.' },
      { Field: 'End Date', Requirement: 'Optional', Notes: 'Contract end date — used with Start Date to compute contract duration.' },
      { Field: 'Local POC Name', Requirement: 'Optional', Notes: 'Local point of contact name.' },
      { Field: 'Local POC Email', Requirement: 'Optional', Notes: 'Local point of contact email.' },
      { Field: 'Local POC Phone', Requirement: 'Optional', Notes: 'Local point of contact phone.' },
      { Field: 'HO POC Name', Requirement: 'Optional', Notes: 'Head office point of contact name.' },
      { Field: 'HO POC Email', Requirement: 'Optional', Notes: 'Head office point of contact email.' },
      { Field: 'HO POC Phone', Requirement: 'Optional', Notes: 'Head office point of contact phone.' },
      { Field: 'Email', Requirement: 'Optional', Notes: 'General company email.' },
      { Field: 'Phone', Requirement: 'Optional', Notes: 'General company phone.' },
      { Field: 'Notes', Requirement: 'Optional', Notes: 'Free-text remarks.' },
    ], { header: ['Field', 'Requirement', 'Notes'] });

    const formatGuideSheet = XLSX.utils.json_to_sheet([
      { Field: 'Company Name', Format: 'Text', Example: 'TechTrove Innovations', Notes: 'Use the tenant company name.' },
      { Field: 'Status', Format: 'Text', Example: 'Active', Notes: 'Only "Active" is assigned real desks. Use Inactive, Contract Expired, etc. for anything that should skip space assignment. Leave blank for Active.' },
      { Field: 'Contact Name', Format: 'Text', Example: 'Ram Thakur', Notes: 'Optional if local POC is provided.' },
      { Field: 'Business Type', Format: 'Text', Example: 'Tech', Notes: 'Optional.' },
      { Field: 'Client Name', Format: 'Text', Example: 'TechTrove Innovations', Notes: 'Optional.' },
      { Field: 'Sector', Format: 'Text', Example: 'Technology', Notes: 'Optional.' },
      { Field: 'HO Country', Format: 'Text', Example: 'India', Notes: 'Optional.' },
      { Field: 'HO State', Format: 'Text', Example: 'Maharashtra', Notes: 'Optional.' },
      { Field: 'HO City', Format: 'Text', Example: 'Mumbai', Notes: 'Optional.' },
      { Field: 'Location', Format: 'Text', Example: 'Your Location Name', Notes: 'Must match a location already set up in Resource & Pricing.' },
      { Field: 'Floor', Format: 'Text', Example: '5', Notes: 'Must match exactly (same text) as Resource & Pricing.' },
      { Field: 'Wing', Format: 'Text', Example: 'A', Notes: 'Must match exactly (same text) as Resource & Pricing, if used.' },
      { Field: 'Open Desks', Format: 'Number', Example: '5', Notes: 'Optional.' },
      { Field: 'Cabin Desks', Format: 'Number', Example: '2', Notes: 'Optional.' },
      { Field: 'Rate Per Open Desk', Format: 'Number', Example: '9000', Notes: 'Optional.' },
      { Field: 'Rate Per Cabin Desk', Format: 'Number', Example: '15000', Notes: 'Optional.' },
      { Field: 'Credits Per Seat', Format: 'Number', Example: '3', Notes: 'Optional, can be 0.' },
      { Field: 'Total Meeting Credits', Format: 'Number', Example: '21', Notes: 'Optional.' },
      { Field: 'Annual Increment Percent', Format: 'Number', Example: '10', Notes: 'Optional.' },
      { Field: 'Lock-in Period (Months)', Format: 'Number', Example: '12', Notes: 'Optional.' },
      { Field: 'Start Date', Format: 'Date', Example: '2024-08-01', Notes: 'Optional.' },
      { Field: 'End Date', Format: 'Date', Example: '2026-08-01', Notes: 'Optional.' },
      { Field: 'Local POC Name', Format: 'Text', Example: '[sample person name]', Notes: 'Optional.' },
      { Field: 'Local POC Email', Format: 'Text', Example: '[sample email]', Notes: 'Optional.' },
      { Field: 'Local POC Phone', Format: 'Text', Example: '[sample phone]', Notes: 'Optional.' },
      { Field: 'HO POC Name', Format: 'Text', Example: '[sample person name]', Notes: 'Optional.' },
      { Field: 'HO POC Email', Format: 'Text', Example: '[sample email]', Notes: 'Optional.' },
      { Field: 'HO POC Phone', Format: 'Text', Example: '[sample phone]', Notes: 'Optional.' },
      { Field: 'Email', Format: 'Text', Example: '[sample company email]', Notes: 'Optional.' },
      { Field: 'Phone', Format: 'Text', Example: '[sample company phone]', Notes: 'Optional.' },
      { Field: 'Notes', Format: 'Text', Example: 'Priority tenant / special access', Notes: 'Optional free-text notes.' },
    ], { header: ['Field', 'Format', 'Example', 'Notes'] });

    const workflowGuideSheet = XLSX.utils.json_to_sheet([
      { Label: 'Draft tenant company onboarding', Notes: 'Company, contact, desks, rates, credits, and contract dates import directly. Location, Floor, and Wing must exactly match an existing Resource & Pricing entry for desks to actually get assigned to real seats — a row with a mismatch fails cleanly and can be corrected and re-uploaded. Mark a row Inactive to import it without touching live desk inventory at all.' },
    ], { header: ['Label', 'Notes'] });

    XLSX.utils.book_append_sheet(workbook, tenantCompaniesSheet, 'Tenant Companies');
    XLSX.utils.book_append_sheet(workbook, requiredFieldsSheet, 'Required Fields');
    XLSX.utils.book_append_sheet(workbook, formatGuideSheet, 'Format Guide');
    XLSX.utils.book_append_sheet(workbook, workflowGuideSheet, 'Workflow Guide');
    XLSX.writeFile(workbook, 'tenant-companies-bulk-template.xlsx');
  };

  const handleBulkUploadClick = () => {
    setBulkUploadError('');
    setBulkUploadSummary(null);
    setBulkUploadFileName('');
    setBulkUploadRows([]);
    setIsBulkUploadOpen(true);
    if (bulkUploadInputRef.current) {
      bulkUploadInputRef.current.value = '';
    }
  };

  const handleBulkFileSelected = async (event) => {
    const file = event.target.files?.[0];
    if (!file) {
      return;
    }

    setBulkUploadError('');
    setBulkUploadSummary(null);
    setBulkUploadFileName(file.name);
    setBulkUploadRows([]);
    setIsBulkImporting(true);

    try {
      const rows = await readSpreadsheetRows(file);
      const nonEmptyRows = rows.filter((row) => !isBulkRowEmpty(row));

      if (nonEmptyRows.length === 0) {
        throw new Error('No tenant rows found in the file.');
      }

      setBulkUploadRows(nonEmptyRows);
    } catch (error) {
      const message = error.message || 'Unable to read the uploaded file.';
      setBulkUploadError(message);
      toast.error(message);
      setBulkUploadFileName('');
    } finally {
      setIsBulkImporting(false);
      if (bulkUploadInputRef.current) {
        bulkUploadInputRef.current.value = '';
      }
    }
  };

  const handleBulkUploadChangeFile = () => {
    setBulkUploadFileName('');
    setBulkUploadRows([]);
    setBulkUploadError('');
    if (bulkUploadInputRef.current) {
      bulkUploadInputRef.current.value = '';
    }
  };

  const handleBulkUploadConfirmImport = async () => {
    if (bulkUploadRows.length === 0) return;

    setIsBulkImporting(true);
    setBulkUploadError('');

    let created = 0;
    let updated = 0;
    const failedRows = [];

    const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

    // A row whose Company Name matches an existing tenant updates that tenant
    // instead of failing on the workspace-unique companyName index. Load the
    // full existing list once up front so matching doesn't depend on which
    // page happens to be in view, and keep it updated as rows are imported so
    // duplicate names within the same sheet also update the record the batch
    // just created rather than colliding with it.
    const existingIdByName = new Map();
    try {
      const existingResponse = await getAllTenantCompanies();
      const existingTenants = existingResponse?.data?.tenants || [];
      existingTenants.forEach((tenant) => {
        const key = normalizeBulkCompanyNameKey(tenant?.companyName);
        const id = tenant?.recordId || tenant?.id;
        if (key && id) {
          existingIdByName.set(key, id);
        }
      });
    } catch (error) {
      setIsBulkImporting(false);
      setBulkUploadError(error.message || 'Unable to check existing tenant companies before import.');
      return;
    }

    for (const [index, row] of bulkUploadRows.entries()) {
      const built = buildBulkTenantPayload(row);
      if (!built.payload) {
        failedRows.push(`Row ${index + 2}: ${built.error}`);
        continue;
      }

      const nameKey = normalizeBulkCompanyNameKey(built.payload.companyName);
      const existingTenantId = existingIdByName.get(nameKey);
      const isUpdate = Boolean(existingTenantId);
      const updateBuilt = isUpdate ? buildBulkTenantUpdatePayload(row) : null;

      // "Network Error" (no response at all — a dropped connection or a dev-server
      // restart mid-batch) is transient, unlike a validation error the server
      // rejected with a response. Retry only the former, a few times with backoff,
      // so one bad beat in a 100+ row import doesn't strand otherwise-good rows.
      let lastError = null;
      let succeeded = false;
      for (let attempt = 1; attempt <= 3 && !succeeded; attempt += 1) {
        try {
          const response = isUpdate
            ? await updateTenantCompany(existingTenantId, updateBuilt.payload)
            : await createTenantCompany(built.payload);
          const payload = response?.data || {};
          const savedTenantId = payload?.tenant?.recordId || payload?.tenant?.id || existingTenantId || '';
          syncTenantCollections(payload, savedTenantId);
          if (isUpdate) {
            updated += 1;
          } else {
            created += 1;
            if (nameKey && savedTenantId) {
              existingIdByName.set(nameKey, savedTenantId);
            }
          }
          succeeded = true;
        } catch (error) {
          lastError = error;
          const isNetworkError = !error?.response;
          if (!isNetworkError || attempt === 3) break;
          await sleep(500 * attempt);
        }
      }

      if (!succeeded) {
        failedRows.push(`Row ${index + 2}: ${lastError?.message || `Unable to ${isUpdate ? 'update' : 'create'} tenant company.`}`);
      }
    }

    setBulkUploadSummary({
      fileName: bulkUploadFileName,
      created,
      updated,
      failed: failedRows.length,
      errors: failedRows,
    });

    // Each successful row was pushed onto `tenants` locally as it was created/updated
    // (syncTenantCollections), which drifts pagination/summary out of sync with
    // the server once dozens of rows land — reload page 1 fresh once the batch finishes.
    if (created > 0 || updated > 0) {
      loadTenantsPage(1, { replace: true });
      const parts = [];
      if (created > 0) parts.push(`created ${created} tenant compan${created === 1 ? 'y' : 'ies'}`);
      if (updated > 0) parts.push(`updated ${updated} tenant compan${updated === 1 ? 'y' : 'ies'}`);
      toast.success(`Bulk upload ${parts.join(' and ')}.`);
    }
    if (failedRows.length > 0) {
      setBulkUploadError(failedRows[0]);
    }
    setIsBulkImporting(false);
  };

  const handleAgreementFilesChange = (event) => {
    setAgreementFiles(Array.from(event.target.files || []));
  };

  const handleUploadAgreementDocuments = async () => {
    if (!selectedTenant || agreementFiles.length === 0 || isAgreementUploading) {
      return;
    }

    setIsAgreementUploading(true);
    try {
      const response = await uploadTenantCompanyAgreementDocuments(selectedTenant.recordId || selectedTenant.id, agreementFiles);
      const payload = response?.data || {};
      if (Array.isArray(payload.tenants)) {
        setTenants(payload.tenants);
        if (Array.isArray(payload.packages)) {
          setAvailablePackages(payload.packages);
        }
      }

      const updatedTenant = payload.tenant || (Array.isArray(payload.tenants)
        ? payload.tenants.find((tenant) => (tenant.recordId || tenant.id) === (selectedTenant.recordId || selectedTenant.id))
        : null);

      if (updatedTenant) {
        setSelectedTenant(updatedTenant);
      }

      toast.success('Agreement documents uploaded successfully.');
      setAgreementFiles([]);
    } catch (error) {
      toast.error(error.message || 'Unable to upload agreement documents.');
    } finally {
      setIsAgreementUploading(false);
    }
  };

  const handleAssignManager = async (employeeId) => {
    if (!selectedTenant || isSaving) return;
    setIsSaving(true);
    try {
      const response = await updateTenantCompanyManager(selectedTenant.recordId || selectedTenant.id, { employeeId });
      const payload = response?.data || {};
      if (Array.isArray(payload.tenants)) setTenants(payload.tenants);
      if (payload.tenant) setSelectedTenant((prev) => ({ ...prev, ...payload.tenant }));
      toast.success('Manager updated successfully.');
    } catch (error) {
      toast.error(error.message || 'Unable to update manager.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeactivateEmployee = async (employeeId) => {
    if (!selectedTenant || isSaving) return;
    setIsSaving(true);
    try {
      const response = await updateTenantCompanyEmployeeStatus(selectedTenant.recordId || selectedTenant.id, employeeId, { status: 'Inactive' });
      const payload = response?.data || {};
      if (Array.isArray(payload.tenants)) setTenants(payload.tenants);
      if (payload.tenant) setSelectedTenant((prev) => ({ ...prev, ...payload.tenant }));
      toast.success('Employee status updated.');
    } catch (error) {
      toast.error(error.message || 'Unable to update employee status.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteEmployee = async (employeeId) => {
    if (!selectedTenant || isSaving) return;
    setIsSaving(true);
    try {
      const response = await deleteTenantCompanyEmployee(selectedTenant.recordId || selectedTenant.id, employeeId);
      const payload = response?.data || {};
      if (Array.isArray(payload.tenants)) setTenants(payload.tenants);
      if (payload.tenant) setSelectedTenant((prev) => ({ ...prev, ...payload.tenant }));
      toast.success('Employee removed successfully.');
      setSelectedEmployee(null);
    } catch (error) {
      toast.error(error.message || 'Unable to remove employee.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleEmployeeEditSave = async (event) => {
    event.preventDefault();
    if (!selectedTenant || !editingEmployee || isSaving) return;
    setIsSaving(true);
    try {
      const response = await updateTenantCompanyEmployee(selectedTenant.recordId || selectedTenant.id, editingEmployee.id || '', employeeEditForm);
      const payload = response?.data || {};
      if (Array.isArray(payload.tenants)) setTenants(payload.tenants);
      if (payload.tenant) setSelectedTenant((prev) => ({ ...prev, ...payload.tenant }));
      toast.success('Employee details updated successfully.');
      setEditingEmployee(null);
      setSelectedEmployee(null);
      setEmployeeEditForm({ name: '', phone: '', designation: '', role: 'Employee' });
    } catch (error) {
      toast.error(error.message || 'Unable to update employee details.');
    } finally {
      setIsSaving(false);
    }
  };

  const syncTenantCollections = (payload = {}, preferredTenantId = '') => {
    if (Array.isArray(payload.tenants)) {
      setTenants(payload.tenants);
      if (Array.isArray(payload.packages)) {
        setAvailablePackages(payload.packages);
      }

      if (preferredTenantId) {
        return payload.tenants.find((tenant) => String(tenant.recordId || tenant.id) === String(preferredTenantId)) || payload.tenant || null;
      }

      return payload.tenant || null;
    }

    if (payload.tenant) {
      const nextTenant = payload.tenant;
      const nextTenantId = String(nextTenant.recordId || nextTenant.id);

      setTenants((current) => {
        const exists = current.some((tenant) => String(tenant.recordId || tenant.id) === nextTenantId);
        return exists
          ? current.map((tenant) => (String(tenant.recordId || tenant.id) === nextTenantId ? nextTenant : tenant))
          : [nextTenant, ...current];
      });

      return nextTenant;
    }

    return null;
  };

  // For a company whose contract has expired and isn't renewing — marks it
  // Inactive (a manual override the API respects instead of re-deriving
  // status from contractEnd; see formatTenantCompany server-side) and
  // releases whatever desks it was still holding.
  const handleMarkTenantInactive = async (tenant) => {
    const tenantId = tenant?.recordId || tenant?.id;
    if (!tenantId || markingInactiveId) return;
    setMarkingInactiveId(tenantId);
    try {
      const response = await updateTenantCompany(tenantId, { status: 'Inactive' });
      syncTenantCollections(response?.data || {}, tenantId);
      adjustTenantsSummaryForStatusChange(tenant.status, response?.data?.tenant?.status);
      toast.success(`${tenant.companyName || 'Tenant company'} marked inactive.`);
    } catch (error) {
      toast.error(error?.message || 'Unable to mark tenant company inactive.');
    } finally {
      setMarkingInactiveId('');
    }
  };

  // The "Active Contracts"/"Expiring Soon"/"Expired Contracts" stat cards come
  // from a summary computed once when the tenant list page loads (see
  // loadTenantsPage) — a status-changing action (deactivate/reactivate/mark
  // inactive) below doesn't re-fetch that page, so it must nudge the affected
  // bucket counts itself or the cards go stale until the next reload.
  const tenantsSummaryBucket = (status) => (
    status === 'Active' ? 'activeContracts'
      : status === 'Expiring Soon' ? 'expiringSoon'
        : status === 'Expired' ? 'expired'
          : null
  );
  const adjustTenantsSummaryForStatusChange = (oldStatus, newStatus) => {
    const oldBucket = tenantsSummaryBucket(oldStatus);
    const newBucket = tenantsSummaryBucket(newStatus);
    if (oldBucket === newBucket) return;
    setTenantsSummary((prev) => {
      const next = { ...prev };
      if (oldBucket) next[oldBucket] = Math.max(0, Number(next[oldBucket] || 0) - 1);
      if (newBucket) next[newBucket] = Number(next[newBucket] || 0) + 1;
      return next;
    });
  };

  const handlePackageSelection = (pricingPackageId) => {
    if (pricingPackageId === '__custom__') {
      if (isTenantPackageLocked) {
        toast.error('This tenant package is locked and cannot be cleared from the edit form.');
        return;
      }

      const clearedDefaults = buildTenantPackageDefaults(null);
      const clearedDurationFields = buildDurationFields();
      setCompanyForm((prev) => ({
        ...prev,
        pricingPackageId: '__custom__',
        planType: 'Custom',
        creditsAllocated: 0,
        ...clearedDurationFields,
        companyDetails: {
          ...(prev.companyDetails || {}),
          ...clearedDefaults.companyDetails,
        },
        agreementDetails: {
          ...(prev.agreementDetails || {}),
          ...clearedDefaults.agreementDetails,
        },
        packageDetails: {
          ...(prev.packageDetails || {}),
          ...clearedDefaults.packageDetails,
          selectionFloor: '',
          selectionWing: '',
          selectionBlockMix: 'all',
        },
        creditConfiguration: {
          ...(prev.creditConfiguration || {}),
          ...clearedDefaults.creditConfiguration,
        },
        billingDetails: {
          ...(prev.billingDetails || {}),
          securityDepositPaidStatus: prev.billingDetails?.securityDepositPaidStatus || 'Pending',
        },
      }));
      return;
    }

    if (!pricingPackageId) {
      if (isTenantPackageLocked) {
        toast.error('This tenant package is locked and cannot be cleared from the edit form.');
        return;
      }

      const clearedDefaults = buildTenantPackageDefaults(null);
      const clearedDurationFields = buildDurationFields();
      setCompanyForm((prev) => ({
        ...prev,
        pricingPackageId: '',
        planType: 'Custom',
        creditsAllocated: 0,
        ...clearedDurationFields,
        companyDetails: {
          ...(prev.companyDetails || {}),
          ...clearedDefaults.companyDetails,
        },
        agreementDetails: {
          ...(prev.agreementDetails || {}),
          ...clearedDefaults.agreementDetails,
        },
        packageDetails: {
          ...(prev.packageDetails || {}),
          ...clearedDefaults.packageDetails,
          selectionFloor: '',
          selectionWing: '',
          selectionBlockMix: 'all',
        },
        creditConfiguration: {
          ...(prev.creditConfiguration || {}),
          ...clearedDefaults.creditConfiguration,
        },
        billingDetails: {
          ...(prev.billingDetails || {}),
          securityDepositPaidStatus: prev.billingDetails?.securityDepositPaidStatus || 'Pending',
        },
      }));
      return;
    }

    const selectedPackage = packageLookup.get(String(pricingPackageId));
    if (!selectedPackage) {
      toast.error('Selected package is not available.');
      return;
    }

    const assignedCompanyId = String(selectedPackage.assignedTenantCompanyId || '').trim();
    const currentTenantId = String(selectedTenant?.recordId || selectedTenant?.id || '').trim();
    if (assignedCompanyId && assignedCompanyId !== currentTenantId) {
      toast.error('This package is already assigned to another tenant company.');
      return;
    }

    const packageDefaults = buildTenantPackageDefaults(selectedPackage);
    setCompanyForm((prev) => ({
      ...prev,
      pricingPackageId,
      planType: selectedPackage?.name || prev.planType,
      creditsAllocated: Number(selectedPackage?.creditsIncluded || prev.creditsAllocated || 0),
      contractDuration: durationLabelFromMonths(selectedPackage?.durationMonths),
      customDurationMonths: '',
      companyDetails: {
        ...(prev.companyDetails || {}),
        ...packageDefaults.companyDetails,
      },
      agreementDetails: {
        ...(prev.agreementDetails || {}),
        ...packageDefaults.agreementDetails,
      },
      packageDetails: {
        ...(prev.packageDetails || {}),
        ...packageDefaults.packageDetails,
      },
      creditConfiguration: {
        ...(prev.creditConfiguration || {}),
        ...packageDefaults.creditConfiguration,
      },
      billingDetails: {
        ...(prev.billingDetails || {}),
        securityDepositPaidStatus: prev.billingDetails?.securityDepositPaidStatus || 'Pending',
      },
    }));
  };

  const openAddCompanyModal = () => {
    if (!hasActiveTenantDeskResources) {
      setShowResourcePrerequisite(true);
      return;
    }

    setSelectedTenant(null);
    setEmployeeModalOpen(false);
    setAgreementFiles([]);
    setFormError('');
    setCompanyForm({
      ...initialCompanyForm,
      pricingPackageId: '',
      planType: 'Custom',
      creditsAllocated: 0,
      contractDuration: '',
      customDurationMonths: '',
      companyDetails: {
        ...initialCompanyForm.companyDetails,
      },
      agreementDetails: {
        ...initialCompanyForm.agreementDetails,
      },
      packageDetails: {
        ...initialCompanyForm.packageDetails,
      },
      creditConfiguration: {
        ...initialCompanyForm.creditConfiguration,
      },
      billingDetails: {
        ...initialCompanyForm.billingDetails,
        securityDepositPaidStatus: 'Pending',
      },
    });
    setActiveModal('add');
  };

  const goToAddTenantResource = () => {
    setShowResourcePrerequisite(false);
    navigate('/department-accesses/sales-department/resource-pricing/list', {
      state: {
        from: '/department-accesses/sales-department/tenant-companies',
        intent: 'add-tenant-inventory',
        openResourceModal: true,
        suppressPageTourAutoStart: true,
        preset: 'tenant_inventory',
        resourceCategory: 'open_desk',
        inventoryMode: 'area',
      },
    });
  };

  const prepareCompanyFormForTenant = (tenant) => {
    const rawPackageId = tenant.pricingPackageId || tenant.packageId || '';
    const matchedPackage = packageLookup.get(String(rawPackageId));
    const packageId = matchedPackage ? String(rawPackageId) : '';
    const savedTenantPackage = tenant.packageDetails?.packageName
      ? {
        _id: rawPackageId || tenant.packageId || tenant.pricingPackageId || '',
        recordId: rawPackageId || tenant.packageId || tenant.pricingPackageId || '',
        id: rawPackageId || tenant.packageId || tenant.pricingPackageId || '',
        name: tenant.packageDetails.packageName || tenant.packageName || tenant.planType || '',
        durationMonths: tenant.packageDurationMonths || tenant.contractDurationMonths || tenant.billingDetails?.contractDurationMonths || 12,
        creditsIncluded: tenant.packageDetails.monthlyTotalCredits || tenant.creditsTotal || 0,
        totalSeats: tenant.companyDetails?.openDesks || tenant.companyDetails?.cabinDesks
          ? Number(tenant.companyDetails?.openDesks || 0) + Number(tenant.companyDetails?.cabinDesks || 0)
          : (tenant.packageDetails.totalSeats || 0),
        openDesks: tenant.companyDetails?.openDesks || tenant.packageDetails.openDesks || 0,
        cabinDesks: tenant.companyDetails?.cabinDesks || tenant.packageDetails.cabinDesks || 0,
        ratePerOpenDesk: tenant.companyDetails?.ratePerOpenDesk || tenant.packageDetails.ratePerOpenDesk || 0,
        ratePerCabinDesk: tenant.companyDetails?.ratePerCabinDesk || tenant.packageDetails.ratePerCabinDesk || 0,
        creditsPerSeat: tenant.packageDetails.creditsPerSeat || 0,
        monthlyCredits: tenant.packageDetails.monthlyTotalCredits || tenant.creditsTotal || 0,
        locationMappings: dedupeLocationMappings(Array.isArray(tenant.packageDetails.locationMappings) ? tenant.packageDetails.locationMappings : []),
      }
      : null;
    const activePackage = savedTenantPackage
      ? {
        ...(matchedPackage || {}),
        ...savedTenantPackage,
      }
      : matchedPackage;
    const durationFields = buildDurationFields(tenant.contractDurationMonths || matchedPackage?.durationMonths || 12);
    const packageDefaults = buildTenantPackageDefaults(activePackage);
    const normalizedStartDate = parseDateForInput(tenant.agreementDetails?.startDate || tenant.contractStartAt || tenant.contractStart || tenant.startDate || '');
    const normalizedEndDate = parseDateForInput(tenant.agreementDetails?.endDate || tenant.contractEndAt || tenant.contractEnd || tenant.endDate || '');
    const annualIncrement = activePackage
      ? String(deriveAnnualIncrementAmount(packageDefaults.companyDetails, packageDefaults.packageDetails, activePackage.durationMonths || durationFields.durationMonths || 1))
      : String(tenant.agreementDetails?.annualIncrement || '');
    return {
      ...initialCompanyForm,
      companyName: tenant.companyName || '',
      contactName: tenant.contactName || '',
      email: tenant.email || '',
      phone: tenant.phone || '',
      businessType: tenant.businessType || tenant.customerDetails?.sector || '',
      pricingPackageId: packageId ? String(packageId) : '',
      planType: activePackage?.name || tenant.package || tenant.planType || 'Custom',
      creditsAllocated: Number(tenant.creditsTotal || tenant.creditsAllocated || activePackage?.creditsIncluded || 0),
      contractDuration: activePackage ? durationLabelFromMonths(activePackage.durationMonths) : durationFields.contractDuration,
      customDurationMonths: activePackage ? '' : durationFields.customDurationMonths,
      startDate: normalizedStartDate,
      endDate: normalizedEndDate,
      companyDetails: activePackage
        ? {
          ...packageDefaults.companyDetails,
          ...(tenant.companyDetails || {}),
        }
        : {
          buildingName: tenant.companyDetails?.buildingName || '',
          unitNo: tenant.companyDetails?.unitNo || '',
          cabinDesks: String(tenant.companyDetails?.cabinDesks || ''),
          ratePerCabinDesk: String(tenant.companyDetails?.ratePerCabinDesk || ''),
          openDesks: String(tenant.companyDetails?.openDesks || ''),
          ratePerOpenDesk: String(tenant.companyDetails?.ratePerOpenDesk || ''),
          status: tenant.companyDetails?.status || tenant.status || 'Active',
        },
      customerDetails: {
        clientName: tenant.customerDetails?.clientName || tenant.companyName || '',
        sector: tenant.customerDetails?.sector || tenant.businessType || '',
        hoCountry: tenant.customerDetails?.hoCountry || '',
        hoState: tenant.customerDetails?.hoState || '',
        hoCity: tenant.customerDetails?.hoCity || '',
      },
      agreementDetails: {
        ...(tenant.agreementDetails || {}),
        annualIncrement,
        annualIncrementPercent: String(tenant.agreementDetails?.annualIncrementPercent ?? 10),
        perDeskMeetingCredits: activePackage
          ? String(packageDefaults.agreementDetails.perDeskMeetingCredits || '')
          : String(tenant.agreementDetails?.perDeskMeetingCredits || ''),
        totalMeetingCredits: activePackage
          ? String(packageDefaults.agreementDetails.totalMeetingCredits || '')
          : String(tenant.agreementDetails?.totalMeetingCredits || tenant.creditsAllocated || ''),
        startDate: normalizedStartDate,
        endDate: normalizedEndDate,
        lockInPeriod: String(tenant.agreementDetails?.lockInPeriod || ''),
      },
      pocDetails: {
        localPocName: tenant.pocDetails?.localPocName || tenant.contactName || '',
        localPocEmail: tenant.pocDetails?.localPocEmail || tenant.email || '',
        localPocPhone: tenant.pocDetails?.localPocPhone || tenant.phone || '',
        hoPocName: tenant.pocDetails?.hoPocName || '',
        hoPocEmail: tenant.pocDetails?.hoPocEmail || '',
        hoPocPhone: tenant.pocDetails?.hoPocPhone || '',
      },
      packageDetails: {
        ...(tenant.packageDetails || {}),
        packageName: activePackage ? packageDefaults.packageDetails.packageName : (tenant.packageDetails?.packageName || tenant.packageName || tenant.planType || ''),
        totalSeats: activePackage
          ? packageDefaults.packageDetails.totalSeats
          : String((tenant.companyDetails?.openDesks || 0) + (tenant.companyDetails?.cabinDesks || 0) || tenant.packageDetails?.totalSeats || tenant.space?.seats?.length || ''),
        openDesks: activePackage ? packageDefaults.packageDetails.openDesks : String(tenant.companyDetails?.openDesks || tenant.packageDetails?.openDesks || ''),
        cabinDesks: activePackage ? packageDefaults.packageDetails.cabinDesks : String(tenant.companyDetails?.cabinDesks || tenant.packageDetails?.cabinDesks || ''),
        creditsPerSeat: activePackage ? packageDefaults.packageDetails.creditsPerSeat : String(tenant.packageDetails?.creditsPerSeat || ''),
        monthlyTotalCredits: activePackage ? packageDefaults.packageDetails.monthlyTotalCredits : String(tenant.packageDetails?.monthlyTotalCredits || tenant.creditConfiguration?.monthlyTotalCredits || tenant.creditsAllocated || 0),
        locationMappings: activePackage ? packageDefaults.packageDetails.locationMappings : normalizeLocationMappings(tenant.packageDetails?.locationMappings || []),
        selectionFloor: activePackage ? packageDefaults.packageDetails.selectionFloor : String(tenant.packageDetails?.selectionFloor || ''),
        selectionWing: activePackage ? packageDefaults.packageDetails.selectionWing : String(tenant.packageDetails?.selectionWing || ''),
        selectionBlockMix: activePackage ? packageDefaults.packageDetails.selectionBlockMix : String(tenant.packageDetails?.selectionBlockMix || 'all'),
        creditResetCycle: activePackage ? 'Monthly' : (tenant.packageDetails?.creditResetCycle || tenant.creditConfiguration?.creditResetCycle || 'Monthly'),
        creditUsageTracking: tenant.packageDetails?.creditUsageTracking || tenant.creditConfiguration?.creditUsageTracking || '',
      },
      creditConfiguration: {
        ...(tenant.creditConfiguration || {}),
        monthlyTotalCredits: activePackage ? packageDefaults.creditConfiguration.monthlyTotalCredits : String(tenant.creditConfiguration?.monthlyTotalCredits || tenant.packageDetails?.monthlyTotalCredits || tenant.creditsAllocated || 0),
        creditResetCycle: activePackage ? 'Monthly' : (tenant.creditConfiguration?.creditResetCycle || tenant.packageDetails?.creditResetCycle || 'Monthly'),
        creditUsageTracking: tenant.creditConfiguration?.creditUsageTracking || tenant.packageDetails?.creditUsageTracking || '',
        ratePerCredit: String(tenant.creditConfiguration?.ratePerCredit ?? tenant.ratePerCredit ?? 10),
      },
      billingDetails: {
        // Preserve saved billing fields (incl. rentDueDate/rentDueDay) —
        // rebuilding only securityDepositPaidStatus wiped the rent due date
        // from the form, so reopened edits showed empty and date changes
        // could never reach the server.
        ...(tenant.billingDetails || {}),
        securityDepositPaidStatus: tenant.billingDetails?.securityDepositPaidStatus || 'Pending',
        securityDepositPercent: String(tenant.billingDetails?.securityDepositPercent ?? 25),
        securityDepositAmount: String(tenant.billingDetails?.securityDepositAmount ?? ''),
        securityDepositInputMode: 'percent',
      },
      addOnCredits: {
        purchasedCredits: String(tenant.addOnCredits?.purchasedCredits || ''),
        remainingCredits: String(tenant.addOnCredits?.remainingCredits || tenant.creditsRemaining || ''),
      },
      creditsUsed: Number(tenant.creditsUsed || 0),
      notes: tenant.notes || '',
    };
  };

  const buildHydratedTenantSnapshot = (tenant) => {
    const hydratedForm = prepareCompanyFormForTenant(tenant);

    return {
      ...tenant,
      companyDetails: {
        ...(hydratedForm.companyDetails || {}),
        ...(tenant.companyDetails || {}),
      },
      agreementDetails: {
        ...(hydratedForm.agreementDetails || {}),
        ...(tenant.agreementDetails || {}),
      },
      packageDetails: {
        ...(hydratedForm.packageDetails || {}),
        ...(tenant.packageDetails || {}),
      },
      billingDetails: {
        ...(hydratedForm.billingDetails || {}),
        ...(tenant.billingDetails || {}),
      },
      spaceAssigned: {
        totalSeats: Number(hydratedForm.packageDetails?.totalSeats || tenant.spaceAssigned?.totalSeats || 0),
        openDesks: Number(hydratedForm.packageDetails?.openDesks || tenant.spaceAssigned?.openDesks || 0),
        cabinDesks: Number(hydratedForm.packageDetails?.cabinDesks || tenant.spaceAssigned?.cabinDesks || 0),
        ...(tenant.spaceAssigned || {}),
        assignedSeats: Array.isArray(tenant.spaceAssigned?.assignedSeats) && tenant.spaceAssigned.assignedSeats.length > 0
          ? tenant.spaceAssigned.assignedSeats
          : Array.isArray(tenant.space?.seats) && tenant.space.seats.length > 0
            ? tenant.space.seats
            : [],
      },
      space: {
        ...(tenant.space || {}),
        seats: Array.isArray(tenant.space?.seats) && tenant.space.seats.length > 0
          ? tenant.space.seats
          : Array.isArray(tenant.spaceAssigned?.assignedSeats)
            ? tenant.spaceAssigned.assignedSeats
            : [],
      },
    };
  };

  const getInitials = (name) => name.split(' ').map(n => n[0]).join('').toUpperCase().substring(0, 2);

  const getStatusBadge = (status) => {
    switch (status) {
      case 'Pending Setup': return <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-slate-50 text-slate-700 border border-slate-200 rounded-md text-[10px] font-pmedium uppercase tracking-wider"><Clock size={12} /> Pending Setup</span>;
      case 'Pending Space Assignment': return <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-slate-100 text-slate-600 border border-slate-200 rounded-md text-[10px] font-pmedium uppercase tracking-wider"><LayoutGrid size={12} /> Inactive</span>;
      case 'Active': return <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-green-50 text-green-700 border border-green-200 rounded-md text-[10px] font-pmedium uppercase tracking-wider"><CheckCircle2 size={12} /> Active</span>;
      case 'Expiring Soon': return <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-amber-50 text-amber-700 border border-amber-200 rounded-md text-[10px] font-pmedium uppercase tracking-wider"><AlertTriangle size={12} /> Expiring Soon</span>;
      case 'Expired': return <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-red-50 text-red-700 border border-red-200 rounded-md text-[10px] font-pmedium uppercase tracking-wider"><XCircle size={12} /> Contract Expired</span>;
      case 'Inactive': return <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-slate-100 text-slate-600 border border-slate-200 rounded-md text-[10px] font-pmedium uppercase tracking-wider"><Ban size={12} /> Inactive</span>;
      default: return null;
    }
  };

  // Renew re-orders the shared form (contract duration + dates first, then
  // desks, then credits) and drops fields that don't apply to a renewal
  // (total contract amount / security deposit — see handleSaveCompany).
  const isRenewMode = activeModal === 'renew';

  if (isLoading) return (
    <div className="min-h-full text-[#0F172A] font-sans text-[12px]">
      <PageFrame><SalesTenantCompaniesSkeleton /></PageFrame>
    </div>
  );

  return (
    <>
      <div className="min-h-full text-[#0F172A] font-sans text-[12px]">
        <PageFrame>
          <div className="mb-3 flex flex-col md:flex-row md:items-end justify-between gap-3 shrink-0">
            <div>
              <h2 className="text-title font-pmedium text-primary uppercase flex items-center gap-1.5">
                Sales Tenant Companies
              </h2>
              <p className="text-xs font-pmedium text-slate-500 mt-1">Manage client contracts, allocations and company profiles.</p>
            </div>
            <div className="flex flex-col gap-2 sm:flex-row">
              <button
                              type="button"
                              data-tour="sales-tenant-bulk-upload"
                              onClick={handleBulkUploadClick}
                              className="group relative p-2.5 rounded-xl bg-white border border-slate-200/60 hover:bg-blue-50 hover:border-blue-200 text-slate-500 transition-all active:scale-95 shadow-sm"
                              title="Bulk Upload"
                            >
                              <UploadCloud size={16} className="text-blue-500" />
                              <span className="absolute -bottom-0.5 left-1/2 -translate-x-1/2 translate-y-full text-[8px] font-pmedium whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity bg-[#2563EB] text-white px-1.5 py-0.5 rounded">BULK UPLOAD</span>
                            </button>
              {showReportExports && (
                <ReportExportButton onClick={() => setShowExportModal(true)} />
              )}
            </div>
          </div>
          {!hasActiveTenantDeskResources && (
            <div className="mb-3 mt-8 flex flex-col gap-3 rounded-2xl border border-amber-200 bg-amber-50/80 p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex min-w-0 items-start gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-amber-200 bg-white text-amber-700 shadow-sm">
                  <AlertTriangle size={16} />
                </div>
                <div>
                  <p className="text-[12px] font-pmedium text-amber-950">Add an open desk or cabin desk before onboarding a tenant company.</p>
                  <p className="mt-1 text-[10px] font-pmedium uppercase tracking-widest text-amber-700">Sales Dashboard &rarr; Resource &amp; Pricing</p>
                </div>
              </div>
              <button type="button" onClick={goToAddTenantResource} className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-white px-4 py-2 text-[10px] font-pmedium uppercase tracking-wider text-amber-800 shadow-sm ring-1 ring-amber-200 transition-all hover:bg-amber-100">
                <Tag size={13} /> Add Resources <ArrowRight size={13} />
              </button>
            </div>
          )}

          <div data-tour="sales-tenant-tabs" data-active-tab={activeTab} className={`${hasActiveTenantDeskResources ? 'mt-8' : ''} mb-8 flex flex-wrap gap-1.5 rounded-2xl border border-slate-100 bg-white p-1 shadow-sm`}>
            <button
              type="button"
              onClick={() => setActiveTab('companies')}
              className={`flex-1 rounded-xl px-4 py-2 text-[10px] font-pmedium uppercase tracking-widest transition-all ${activeTab === 'companies' ? 'bg-[#2563EB] text-white shadow-sm' : 'text-slate-500 hover:bg-slate-50 hover:text-slate-900'}`}
            >
              Tenant companies
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('requests')}
              className={`flex-1 rounded-xl px-4 py-2 text-[10px] font-pmedium uppercase tracking-widest transition-all ${activeTab === 'requests' ? 'bg-[#2563EB] text-white shadow-sm' : 'text-slate-500 hover:bg-slate-50 hover:text-slate-900'}`}
            >
              Extra credits requests
            </button>
          </div>
          <div data-tour="sales-tenant-summary" className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-8 shrink-0">
            {summaryCards.map((card) => {
              const Icon = card.icon;
              const labelToneClass = card.cardClass.includes('border-l')
                ? (card.iconClass.split(' ').find((cls) => cls.startsWith('text-')) || 'text-slate-400')
                : 'text-slate-400';

              return (
                <div key={card.key} className={card.cardClass}>
                  <div>
                    <p className={`text-[10px] font-pmedium ${labelToneClass} uppercase tracking-widest mb-1`}>{card.label}</p>
                    <p className="text-[15px] font-pmedium text-slate-900">{card.value}</p>
                  </div>
                  <div className={`p-2 rounded-2xl ${card.iconClass}`}><Icon size={16} /></div>
                </div>
              );
            })}
          </div>


          <div className="bg-white rounded-[2rem] border border-slate-100 shadow-sm overflow-hidden flex flex-col flex-1 min-h-110">

            <div className={`p-3 sm:p-4 lg:p-5 border-b border-slate-100/60 flex flex-col xl:flex-row justify-between items-start xl:items-center gap-3 sm:gap-4 shrink-0 bg-slate-50/50 ${activeTab === 'companies' ? '' : 'hidden'}`}>
              {/* LEFT: status sub-tab pills */}
              <div data-tour="sales-tenant-status-filters" className="flex items-center gap-1.5 overflow-x-auto [&::-webkit-scrollbar]:hidden">
                {['All Status', 'Active', 'Expiring Soon', 'Expired', 'Inactive'].map((status) => (
                  <button
                    key={status}
                    type="button"
                    onClick={() => setStatusFilter(status)}
                    className={`px-3 py-1.5 rounded-lg text-[11px] sm:text-[12px] font-pmedium whitespace-nowrap transition-all ${
                      statusFilter === status
                        ? 'bg-[#2563EB] text-white shadow-sm shadow-blue-200'
                        : 'bg-slate-100/70 text-slate-500 hover:bg-slate-200/70 hover:text-slate-700'
                    }`}
                  >
                    {status === 'All Status' ? 'All' : status}
                  </button>
                ))}
              </div>

              {/* RIGHT: search + package filter + add */}
              <div className="flex items-center gap-3 w-full xl:w-auto flex-wrap sm:flex-nowrap">
                <div className="relative flex-1 min-w-[180px]">
                  <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={15} />
                  <input data-tour="sales-tenant-search" type="text" placeholder="Search company or contact person..." className="w-full pl-9 pr-4 py-2.5 bg-white border border-slate-200/60 rounded-lg text-[12px] font-pmedium text-[#0F172A] focus:ring-2 focus:ring-[#2563EB]/20 focus:border-[#2563EB] outline-none transition-all placeholder:text-slate-500" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} />
                </div>
                <select data-tour="sales-tenant-package-filter" className="w-full sm:w-auto px-3 py-2.5 bg-white border border-slate-200/60 rounded-lg text-[12px] font-pmedium text-slate-700 focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/20 outline-none transition-all cursor-pointer" value={packageFilter} onChange={(e) => setPackageFilter(e.target.value)}>
                  <option>All Packages</option>
                  {tenantPackages.map((pkg) => <option key={pkg.recordId || pkg.id} value={pkg.name}>{pkg.name}</option>)}
                </select>
                <button
                  data-tour="sales-tenant-add-btn"
                  onClick={openAddCompanyModal}
                  className="bg-[#2563EB] text-white px-4 py-2.5 rounded-2xl font-pmedium text-[10px] flex items-center gap-1.5 shadow-sm hover:bg-blue-700 active:scale-95 transition-all whitespace-nowrap"
                >
                  <Plus size={13} strokeWidth={3} /> ONBOARD TENANT COMPANY
                </button>
              </div>
            </div>

            <div ref={tenantsScrollContainerRef} className={`overflow-x-auto flex-1 ${activeTab === 'companies' ? '' : 'hidden'}`}>
              <table data-tour="sales-tenant-table" className="w-full min-w-[1000px] text-left">
                <thead className="bg-white text-[10px] font-pmedium text-slate-400 uppercase tracking-[0.14em] border-b border-slate-100">
                  <tr>
                    <th className="px-3.5 py-2 w-[50px] text-center">Sr No</th>
                    <th className="px-3.5 py-2 min-w-[220px]">Company Info</th>
                    <th className="px-3.5 py-2 min-w-[180px]">Contact Details</th>
                    <th className="px-3.5 py-2">Contract Period</th>
                    <th className="px-3.5 py-2 text-center">Credits</th>
                    <th className="px-3.5 py-2 text-center">Status</th>
                    <th className="px-3.5 py-2 text-center w-[120px]">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-50">
                  {displayedTenants.map((tenant, idx) => (
                    <tr key={tenant.id} className="hover:bg-blue-50/30 transition-all group">
                      <td className="px-3.5 py-2 text-center text-[11px] font-pmedium text-slate-400">
                        {idx + 1}
                      </td>
                      <td className="px-3.5 py-2">
                        <div className="flex items-center gap-3">
                          <div>
                            <p className="font-pmedium text-xs text-slate-800 text-sm break-words" title={tenant.companyName}>{tenant.companyName}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-3.5 py-2 space-y-1">
                        <p className="font-pmedium text-slate-800 text-xs break-words">{tenant.contactName}</p>
                        <p className="text-[10px] font-pmedium text-slate-500 flex items-center gap-1.5"><Mail size={10} /> <span className="break-all">{tenant.email}</span></p>
                        <p className="text-[10px] font-pmedium text-slate-500 flex items-center gap-1.5"><Phone size={10} /> {tenant.phone}</p>
                      </td>
                      <td className="px-3.5 py-2">
                        <div className="flex items-center gap-2 mb-1">
                          <span className="w-2 h-2 rounded-full bg-green-500"></span>
                          <p className="text-xs font-pmedium text-slate-700">{tenant.contractStart}</p>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="w-2 h-2 rounded-full bg-red-500"></span>
                          <p className="text-xs font-pmedium text-slate-700">{tenant.contractEnd}</p>
                        </div>
                      </td>
                      <td className="px-3.5 py-2">
                        <div className="flex items-center gap-1 text-[11px] font-pmedium text-slate-800 whitespace-nowrap">
                          <CreditCard size={12} className="text-slate-600 shrink-0" /><span className="shrink-0">{tenant.creditsRemaining ?? 0}</span>/<span className="shrink-0">{tenant.creditsAllocated ?? 0}</span><span className="shrink-0"> Cr</span>
                        </div>
                      </td>
                      <td className="px-3.5 py-2 text-center">
                        {getStatusBadge(tenant.status)}
                      </td>
                      <td className="px-3.5 py-2">
                        <div className="flex items-center justify-center gap-1">
                          {tenant.status === 'Expired' ? (
                            <>
                              <button onClick={() => {
                                const hydratedTenant = buildHydratedTenantSnapshot(tenant);
                                const preparedForm = prepareCompanyFormForTenant(hydratedTenant);
                                // Renewal always starts from a blank date — the
                                // hydrated value is the *original* contract's
                                // start date, which doesn't apply to a new term.
                                setCompanyForm({
                                  ...preparedForm,
                                  startDate: '',
                                  endDate: '',
                                  agreementDetails: { ...(preparedForm.agreementDetails || {}), startDate: '', endDate: '' },
                                });
                                setSelectedTenant(hydratedTenant); setAgreementFiles([]); setActiveModal('renew');
                              }}
                                className="p-1.5 bg-white border border-slate-200 text-slate-500 hover:bg-green-50 hover:text-green-600 hover:border-green-200 rounded-md transition-all" title="Renew"
                              >
                                <RefreshCw size={13} />
                              </button>
                              <button
                                onClick={() => handleMarkTenantInactive(tenant)}
                                disabled={markingInactiveId === (tenant.recordId || tenant.id)}
                                data-readonly-write
                                className="p-1.5 bg-white border border-slate-200 text-slate-500 hover:bg-rose-50 hover:text-rose-600 hover:border-rose-200 rounded-md transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                                title="Mark Inactive"
                              >
                                <Ban size={13} />
                              </button>
                            </>
                          ) : tenant.status === 'Inactive' ? (
                            <>
                              <button onClick={() => navigate(`/department-accesses/sales-department/tenant-companies/${tenant.recordId || tenant.id}`)} className="p-1.5 bg-white border border-slate-200 text-slate-500 hover:bg-slate-50 hover:text-slate-900 rounded-md transition-all" title="View">
                                <Eye size={13} />
                              </button>
                              <button
                                onClick={() => openReactivateModal(tenant)}
                                className="p-1.5 bg-white border border-slate-200 text-slate-500 hover:bg-emerald-50 hover:text-emerald-600 hover:border-emerald-200 rounded-md transition-all"
                                title="Activate"
                              >
                                <UserCheck size={13} />
                              </button>
                            </>
                          ) : (tenant.status === 'Active' || tenant.status === 'Expiring Soon') ? (
                            <>
                              <button onClick={() => navigate(`/department-accesses/sales-department/tenant-companies/${tenant.recordId || tenant.id}`)} className="p-1.5 bg-white border border-slate-200 text-slate-500 hover:bg-slate-50 hover:text-slate-900 rounded-md transition-all" title="View">
                                <Eye size={13} />
                              </button>
                              <button onClick={() => {
                                const hydratedTenant = buildHydratedTenantSnapshot(tenant);
                                setCompanyForm(prepareCompanyFormForTenant(hydratedTenant));
                                setSelectedTenant(hydratedTenant); setAgreementFiles([]); setActiveModal('edit');
                              }}
                                className="p-1.5 bg-white border border-slate-200 text-slate-500 hover:bg-indigo-50 hover:text-indigo-600 hover:border-indigo-200 rounded-md transition-all" title="Edit"
                              >
                                <Edit size={13} />
                              </button>
                              <button
                                onClick={() => tenant.lockInOver && setDeactivateTarget(tenant)}
                                disabled={!tenant.lockInOver}
                                className="p-1.5 bg-white border border-slate-200 text-slate-500 hover:bg-rose-50 hover:text-rose-600 hover:border-rose-200 rounded-md transition-all disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-white disabled:hover:text-slate-500 disabled:hover:border-slate-200"
                                title={tenant.lockInOver ? 'Deactivate' : `Locked in until ${tenant.lockInEndDate}`}
                              >
                                <Ban size={13} />
                              </button>
                            </>
                          ) : (
                            <>
                              <button onClick={() => navigate(`/department-accesses/sales-department/tenant-companies/${tenant.recordId || tenant.id}`)} className="p-1.5 bg-white border border-slate-200 text-slate-500 hover:bg-slate-50 hover:text-slate-900 rounded-md transition-all" title="View">
                                <Eye size={13} />
                              </button>
                              <button onClick={() => {
                                const hydratedTenant = buildHydratedTenantSnapshot(tenant);
                                setCompanyForm(prepareCompanyFormForTenant(hydratedTenant));
                                setSelectedTenant(hydratedTenant); setAgreementFiles([]); setActiveModal('edit');
                              }}
                                className="p-1.5 bg-white border border-slate-200 text-slate-500 hover:bg-indigo-50 hover:text-indigo-600 hover:border-indigo-200 rounded-md transition-all" title="Edit"
                              >
                                <Edit size={13} />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                  {displayedTenants.length === 0 && tenants.length > 0 && searchQuery.trim() && !isFilteringTenants && (
                    <tr><td colSpan={7} className="text-center py-20 text-slate-400 font-pmedium bg-slate-50/50">No companies match your search.</td></tr>
                  )}
                  {tenants.length === 0 && !isFilteringTenants && (
                    <tr><td colSpan={7} className="text-center py-20 text-slate-400 font-pmedium bg-slate-50/50">No companies match the current filters.</td></tr>
                  )}
                  {isFilteringTenants && (
                    <tr><td colSpan={7} className="text-center py-16 text-slate-400 font-pmedium bg-slate-50/50">
                      <span className="inline-flex items-center gap-1.5"><Loader2 size={14} className="animate-spin" /> Searching...</span>
                    </td></tr>
                  )}
                  {tenants.length > 0 && tenantsPage < tenantsTotalPages && (
                    <tr>
                      <td colSpan={7} ref={loadMoreSentinelRef} className="text-center py-6 text-slate-400 text-[11px] font-pmedium">
                        {isLoadingMoreTenants ? (
                          <span className="inline-flex items-center gap-1.5"><Loader2 size={14} className="animate-spin" /> Loading more...</span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => loadTenantsPage(tenantsPage + 1, { replace: false })}
                            className="text-[11px] font-pmedium uppercase tracking-widest text-[#2563EB] hover:text-blue-700 transition-colors"
                          >
                            Load more companies
                          </button>
                        )}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
            {activeTab === 'requests' && (
              <>
                <div className="p-3 sm:p-4 lg:p-5 border-b border-slate-100/60 flex flex-col xl:flex-row justify-between items-start xl:items-center gap-3 sm:gap-4 bg-slate-50/50 shrink-0">
                  {/* LEFT: status sub-tab pills */}
                  <div data-tour="sales-tenant-request-filters" className="flex items-center gap-1.5 overflow-x-auto [&::-webkit-scrollbar]:hidden">
                    {[
                      { key: 'All Requests', label: 'All' },
                      { key: 'COMPLETED', label: 'Completed' },
                      { key: 'REJECTED', label: 'Rejected' },
                    ].map(({ key, label }) => (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setRequestStatusFilter(key)}
                        className={`px-3 py-1.5 rounded-lg text-[11px] sm:text-[12px] font-pmedium whitespace-nowrap transition-all ${
                          requestStatusFilter === key
                            ? 'bg-[#2563EB] text-white shadow-sm shadow-blue-200'
                            : 'bg-slate-100/70 text-slate-500 hover:bg-slate-200/70 hover:text-slate-700'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>

                  {/* RIGHT: search */}
                  <div className="flex items-center gap-3 w-full xl:w-auto flex-wrap sm:flex-nowrap">
                    <div className="relative flex-1 min-w-[180px]">
                      <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={15} />
                      <input
                        type="text"
                        data-tour="sales-tenant-request-search"
                        placeholder="Search requests..."
                        className="w-full pl-9 pr-4 py-2.5 bg-white border border-slate-200/60 rounded-lg text-[12px] font-pmedium text-[#0F172A] focus:ring-2 focus:ring-[#2563EB]/20 focus:border-[#2563EB] outline-none transition-all placeholder:text-slate-500"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                      />
                    </div>
                  </div>
                </div>

                <div className="overflow-x-auto flex-1">
                    <table data-tour="sales-tenant-request-table" className="w-full text-left">
                      <thead className="bg-white text-[10px] font-pmedium text-slate-400 uppercase tracking-[0.14em] border-b border-slate-100">
                        <tr>
                          <th className="px-3.5 py-2">Tenant</th>
                          <th className="px-3.5 py-2">Requested credits</th>
                          <th className="px-3.5 py-2">Status</th>
                          <th className="px-3.5 py-2">Invoice</th>
                          <th className="px-3.5 py-2">Requested by</th>
                          <th className="px-3.5 py-2 text-center">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-50">
                        {displayedCreditRequests.map((request) => (
                          <tr key={request.id || `${request.tenantCompanyId}-${request.requestedAtAt}`} className="hover:bg-blue-50/30 transition-all group">
                            <td className="px-3.5 py-2">
                              <div className="flex items-center gap-3">
                                <div className="w-10 h-10 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center text-[11px] font-black shadow-sm shrink-0 border border-slate-200">
                                  {getInitials(request.tenantCompanyName || 'TC')}
                                </div>
                                <div>
                                  <p className="font-black text-slate-900 text-sm max-w-45 truncate" title={request.tenantCompanyName}>{request.tenantCompanyName}</p>
                                  <p className="text-[10px] font-pmedium text-blue-600 uppercase tracking-widest mt-0.5">{request.tenantCompanyCode}</p>
                                </div>
                              </div>
                            </td>
                            <td className="px-3.5 py-2">
                              <div className="space-y-1.5">
                                <p className="text-lg font-black text-slate-950">{formatInteger(request.requestedCredits)} <span className="text-xs text-slate-400">CR</span></p>
                                <p className="text-[10px] font-pmedium uppercase tracking-widest text-blue-600">{formatCurrency(request.totalAmount || 0)} at {formatCurrency(request.ratePerCredit || 0)} / CR</p>
                                <p className="text-[10px] font-pmedium uppercase tracking-widest text-slate-400">Current balance: {formatInteger(request.currentCredits || 0)} CR</p>
                              </div>
                            </td>
                            <td className="px-3.5 py-2">
                              <span className={`inline-flex rounded-full border px-3 py-1.5 text-[10px] font-pmedium uppercase tracking-widest ${getCreditRequestStatusClass(request.status)}`}>
                                {getCreditRequestStatusLabel(request.status)}
                              </span>
                              <p className="mt-2 text-[10px] font-pmedium uppercase tracking-widest text-slate-400">Invoice {request.invoiceStatus || 'Pending'}</p>
                              {request.paymentTransactionId && (
                                <p className="mt-1 text-[10px] font-pmedium uppercase tracking-widest text-slate-400">TXN {request.paymentTransactionId}</p>
                              )}
                            </td>
                            <td className="px-3.5 py-2">
                              <p className="font-pmedium text-slate-800 text-xs">{request.invoiceNumber || 'Pending'}</p>
                              {request.invoiceFileUrl ? (
                                <a href={request.invoiceFileUrl} target="_blank" rel="noreferrer" className="mt-1 inline-flex text-[10px] font-pmedium uppercase tracking-widest text-blue-600 hover:underline">View invoice</a>
                              ) : (
                                <p className="mt-1 text-[10px] font-pmedium text-slate-400">Finance will attach the invoice file here.</p>
                              )}
                              {request.paymentProofFileUrl && (
                                <a href={request.paymentProofFileUrl} target="_blank" rel="noreferrer" className="mt-2 block text-[10px] font-pmedium uppercase tracking-widest text-slate-400 hover:text-slate-700">View proof</a>
                              )}
                            </td>
                            <td className="px-3.5 py-2">
                              <p className="font-pmedium text-slate-800 text-xs">{request.requestedByName || '--'}</p>
                              <p className="mt-1 text-[10px] font-pmedium text-slate-400">{formatDateLabel(request.requestedAtAt || request.requestedAt)}</p>
                            </td>
                            <td className="px-3.5 py-2">
                              <div className="flex flex-wrap items-center justify-center gap-2 transition-opacity">
                                {request.status === 'PENDING_SALES_APPROVAL' && (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() => handleCreditRequestAction(request, 'APPROVED_AWAITING_PAYMENT')}
                                      data-readonly-write
                                      className="rounded-lg border border-green-200 bg-green-50 px-3 py-2 text-[10px] font-pmedium uppercase tracking-widest text-green-700 transition-all hover:bg-green-100"
                                    >
                                      Approve
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => handleCreditRequestAction(request, 'REJECTED')}
                                      data-readonly-write
                                      className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-[10px] font-pmedium uppercase tracking-widest text-rose-700 transition-all hover:bg-rose-100"
                                    >
                                      Reject
                                    </button>
                                  </>
                                )}
                                {request.status === 'PAYMENT_SUBMITTED' && (
                                  <button
                                    type="button"
                                    onClick={() => handleCreditRequestAction(request, 'PAYMENT_CONFIRMED')}
                                    data-readonly-write
                                    className="rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-[10px] font-pmedium uppercase tracking-widest text-blue-700 transition-all hover:bg-blue-100"
                                  >
                                    Verify payment
                                  </button>
                                )}
                                {['PAYMENT_CONFIRMED', 'INVOICE_GENERATED'].includes(request.status) && (
                                  <button
                                    type="button"
                                    onClick={() => handleCreditRequestAction(request, 'COMPLETED')}
                                    data-readonly-write
                                    className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-[10px] font-pmedium uppercase tracking-widest text-emerald-700 transition-all hover:bg-emerald-100"
                                  >
                                    Add credits
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        ))}
                        {displayedCreditRequests.length === 0 && !isLoadingCreditRequestTenants && (
                          <tr>
                            <td colSpan={6} className="text-center py-20 text-slate-400 font-pmedium bg-slate-50/50">No credit requests match the current filters.</td>
                          </tr>
                        )}
                        {isLoadingCreditRequestTenants && (
                          <tr>
                            <td colSpan={6} className="text-center py-16 text-slate-400 font-pmedium bg-slate-50/50">
                              <span className="inline-flex items-center gap-1.5"><Loader2 size={14} className="animate-spin" /> Loading requests...</span>
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                </div>
              </>
            )}
          </div>

          <BulkUploadModal
            open={isBulkUploadOpen}
            onClose={() => { setIsBulkUploadOpen(false); setBulkUploadError(''); setBulkUploadSummary(null); setBulkUploadFileName(''); setBulkUploadRows([]); }}
            title="Upload Tenant Companies"
            description="Imports company, contact, location, desk counts, rates, credits, and contract dates directly."
            fileInputRef={bulkUploadInputRef}
            onFileChange={handleBulkFileSelected}
            onDownloadTemplate={downloadBulkTemplate}
            rules={[
              'Use one row per tenant company.',
              'Location, Floor, and Wing must exactly match an existing Resource & Pricing entry for desks to actually get assigned.',
              'Open/cabin desks, rates, credits, and contract dates import directly if present.',
              "If Floor/Wing don't have enough vacant desks (or don't match real inventory), that whole row fails so you can fix it and re-upload — other rows are unaffected.",
              'Only Status = Active gets real desks assigned — Inactive, Contract Expired, or anything else still imports the row but skips space assignment.',
              'A Company Name matching an existing tenant updates it instead of creating a duplicate.',
              'Blank cells on an update are ignored — they never clear existing data.',
            ]}
            fileName={bulkUploadFileName}
            isImporting={isBulkImporting}
            staged={bulkUploadRows.length > 0 && !bulkUploadSummary}
            stagedInfo={`${bulkUploadRows.length} row${bulkUploadRows.length === 1 ? '' : 's'} detected`}
            onConfirmImport={handleBulkUploadConfirmImport}
            onChangeFile={handleBulkUploadChangeFile}
            importLabel={`Import ${bulkUploadRows.length} Row${bulkUploadRows.length === 1 ? '' : 's'}`}
            summary={bulkUploadSummary}
            error={bulkUploadError}
          />

          {showResourcePrerequisite && (
            <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-[#0F172A]/40 p-4 backdrop-blur-sm">
              <div className="relative w-full max-w-md overflow-hidden rounded-[2rem] border border-white/70 bg-white p-6 text-center shadow-2xl sm:p-8" onClick={(event) => event.stopPropagation()}>
                <button type="button" onClick={() => setShowResourcePrerequisite(false)} className="absolute right-4 top-4 flex h-8 w-8 items-center justify-center rounded-xl bg-slate-50 text-slate-400 transition-all hover:bg-slate-100 hover:text-slate-700"><X size={16} /></button>
                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-blue-100 bg-blue-50 text-[#2563EB] shadow-sm"><Building2 size={24} /></div>
                <p className="mt-5 text-base font-pmedium text-slate-950">No tenant desk resources are available yet</p>
                <p className="mx-auto mt-2 max-w-sm text-[12px] font-pmedium leading-relaxed text-slate-500">Add an active Open Desk or Cabin Desk before onboarding a tenant company. Other resource categories do not satisfy this requirement.</p>
                <button type="button" onClick={goToAddTenantResource} className="mt-6 inline-flex items-center justify-center gap-2 rounded-xl bg-[#2563EB] px-5 py-3 text-[10px] font-pmedium uppercase tracking-wider text-white shadow-sm transition-all hover:bg-blue-700 active:scale-[0.98]">
                  <Tag size={14} /> Add Resources <ArrowRight size={14} />
                </button>
                <button type="button" onClick={() => setShowResourcePrerequisite(false)} className="mt-3 block w-full text-[10px] font-pmedium uppercase tracking-wider text-slate-400 transition-colors hover:text-slate-700">Close</button>
              </div>
            </div>
          )}
          {deactivateTarget && (
            <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-[#0F172A]/40 backdrop-blur-sm">
              <div className="bg-white rounded-[2rem] w-full max-w-md shadow-2xl overflow-hidden border border-white/70">
                <div className="p-5 space-y-3">
                  <div className="flex items-center gap-2.5">
                    <span className="p-2 rounded-xl bg-rose-100 text-rose-600 shrink-0"><Ban size={16} /></span>
                    <h2 className="text-base font-pmedium text-primary">Deactivate {deactivateTarget.companyName}?</h2>
                  </div>
                  <p className="text-[12px] font-pmedium text-slate-500 leading-relaxed">
                    This releases every desk currently assigned to this tenant back to the vacant pool and marks the company Inactive.
                    They can be reactivated later, but a new space will need to be assigned at that time.
                  </p>
                </div>
                <div className="p-4 border-t border-slate-100 flex items-center justify-end gap-2">
                  <button
                    onClick={() => setDeactivateTarget(null)}
                    disabled={isDeactivating}
                    className="px-4 py-2 rounded-xl text-[12px] font-pmedium text-slate-600 hover:bg-slate-50 transition-all disabled:opacity-50"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={handleDeactivateTenant}
                    disabled={isDeactivating}
                    data-readonly-write
                    className="px-4 py-2 rounded-xl text-[12px] font-pmedium bg-rose-600 text-white hover:bg-rose-700 transition-all disabled:opacity-50 flex items-center gap-1.5"
                  >
                    {isDeactivating && <Loader2 size={13} className="animate-spin" />} Deactivate &amp; Release Space
                  </button>
                </div>
              </div>
            </div>
          )}

          {activeModal === 'reactivateSpace' && reactivateTarget && (
            <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-[#0F172A]/40 backdrop-blur-sm">
              <div className="bg-white rounded-[2.5rem] w-full max-w-lg shadow-2xl overflow-hidden flex flex-col max-h-[95vh] border border-white/70">
                <div className="p-4 sm:p-5 border-b border-slate-100 flex items-center justify-between shrink-0">
                  <div>
                    <h2 className="text-base font-pmedium text-primary flex items-center gap-2"><UserCheck size={18} /> Assign Space &amp; Activate</h2>
                    <p className="text-[10px] font-pmedium text-slate-400 uppercase tracking-widest mt-0.5">Reactivating: {reactivateTarget.companyName}</p>
                  </div>
                  <button onClick={closeReactivateModal} className="w-8 h-8 bg-slate-50 rounded-xl flex items-center justify-center text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-all"><X size={16} /></button>
                </div>

                <form onSubmit={handleSubmitReactivate} className="p-4 sm:p-5 overflow-y-auto flex flex-1 flex-col gap-3 bg-slate-50/30">
                  <p className="text-[11px] font-pmedium text-slate-500 leading-relaxed">
                    This tenant currently holds no space. Assign a floor/wing and desk counts from what's available now — rent is recalculated from this new assignment. The security deposit is unaffected; it's only settled at contract end.
                  </p>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="text-[10px] font-pmedium text-slate-500 uppercase tracking-widest">Location <span className="text-red-400">*</span></label>
                      <select
                        className="w-full px-3 py-2.5 bg-white border border-slate-200 rounded-xl text-[12px] font-pmedium text-slate-700 focus:border-[#2563EB] focus:ring-4 focus:ring-blue-500/10 outline-none transition-all cursor-pointer"
                        value={reactivateForm.buildingName}
                        onChange={(e) => handleReactivateLocationChange(e.target.value)}
                      >
                        <option value="">Select location</option>
                        {deskResourceLocationOptions.map((location) => <option key={location} value={location}>{location}</option>)}
                      </select>
                    </div>
                    <div className="space-y-1">
                      <label className="text-[10px] font-pmedium text-slate-500 uppercase tracking-widest">Floor <span className="text-red-400">*</span></label>
                      <select
                        className="w-full px-3 py-2.5 bg-white border border-slate-200 rounded-xl text-[12px] font-pmedium text-slate-700 focus:border-[#2563EB] focus:ring-4 focus:ring-blue-500/10 outline-none transition-all cursor-pointer"
                        value={reactivateForm.floor}
                        onChange={(e) => handleReactivateFloorChange(e.target.value)}
                        disabled={!reactivateForm.buildingName}
                      >
                        <option value="">Select floor</option>
                        {reactivateFloorOptions.map((floor) => <option key={floor} value={floor}>{floor}</option>)}
                      </select>
                    </div>
                    <div className="space-y-1">
                      <label className="text-[10px] font-pmedium text-slate-500 uppercase tracking-widest">Wing (Optional)</label>
                      <select
                        className="w-full px-3 py-2.5 bg-white border border-slate-200 rounded-xl text-[12px] font-pmedium text-slate-700 focus:border-[#2563EB] focus:ring-4 focus:ring-blue-500/10 outline-none transition-all cursor-pointer"
                        value={reactivateForm.wing}
                        onChange={(e) => handleReactivateWingChange(e.target.value.toUpperCase())}
                        disabled={!reactivateForm.floor}
                      >
                        <option value="">Select wing</option>
                        {reactivateWingOptions.map((wing) => <option key={wing} value={wing}>{wing}</option>)}
                      </select>
                    </div>
                    {reactivateForm.floor && (
                      <div className="space-y-1 md:col-span-2">
                        <p className="text-[10px] font-pmedium text-slate-500">
                          {reactivateVacancy
                            ? `${reactivateMaxOpenDesks} open desk${reactivateMaxOpenDesks === 1 ? '' : 's'} / ${reactivateMaxCabinDesks} cabin desk${reactivateMaxCabinDesks === 1 ? '' : 's'} available on Floor ${reactivateForm.floor}${reactivateForm.wing ? ` Wing ${reactivateForm.wing}` : ''}.`
                            : 'Checking availability...'}
                        </p>
                      </div>
                    )}
                    <div className="space-y-1">
                      <label className="text-[10px] font-pmedium text-slate-500 uppercase tracking-widest">Cabin Desks</label>
                      <input type="number" min="0" max={reactivateMaxCabinDesks ?? undefined} className="w-full px-3 py-2.5 bg-white border border-slate-200 rounded-xl text-[12px] font-pmedium text-slate-900 focus:border-[#2563EB] focus:ring-4 focus:ring-blue-500/10 outline-none transition-all" value={reactivateForm.cabinDesks} onChange={(e) => handleReactivateDeskCountChange('cabinDesks', reactivateMaxCabinDesks, e.target.value)} />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[10px] font-pmedium text-slate-500 uppercase tracking-widest">Rate Per Cabin Desk</label>
                      <input type="number" min="0" className="w-full px-3 py-2.5 bg-white border border-slate-200 rounded-xl text-[12px] font-pmedium text-slate-900 focus:border-[#2563EB] focus:ring-4 focus:ring-blue-500/10 outline-none transition-all" value={reactivateForm.ratePerCabinDesk} onChange={(e) => setReactivateForm((prev) => ({ ...prev, ratePerCabinDesk: e.target.value }))} />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[10px] font-pmedium text-slate-500 uppercase tracking-widest">Open Desks</label>
                      <input type="number" min="0" max={reactivateMaxOpenDesks ?? undefined} className="w-full px-3 py-2.5 bg-white border border-slate-200 rounded-xl text-[12px] font-pmedium text-slate-900 focus:border-[#2563EB] focus:ring-4 focus:ring-blue-500/10 outline-none transition-all" value={reactivateForm.openDesks} onChange={(e) => handleReactivateDeskCountChange('openDesks', reactivateMaxOpenDesks, e.target.value)} />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[10px] font-pmedium text-slate-500 uppercase tracking-widest">Rate Per Open Desk</label>
                      <input type="number" min="0" className="w-full px-3 py-2.5 bg-white border border-slate-200 rounded-xl text-[12px] font-pmedium text-slate-900 focus:border-[#2563EB] focus:ring-4 focus:ring-blue-500/10 outline-none transition-all" value={reactivateForm.ratePerOpenDesk} onChange={(e) => setReactivateForm((prev) => ({ ...prev, ratePerOpenDesk: e.target.value }))} />
                    </div>
                  </div>

                  <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-2.5 flex items-center justify-between">
                    <span className="text-[11px] font-pmedium text-emerald-700 uppercase tracking-wider">New Monthly Rent</span>
                    <span className="text-sm font-pmedium text-emerald-800">{formatCurrency(reactivateMonthlyRentPreview)}</span>
                  </div>

                  {reactivateError && <p className="text-[11px] font-pmedium text-rose-600">{reactivateError}</p>}

                  <div className="flex items-center justify-end gap-2 pt-1">
                    <button type="button" onClick={closeReactivateModal} disabled={isReactivating} className="px-4 py-2 rounded-xl text-[12px] font-pmedium text-slate-600 hover:bg-slate-100 transition-all disabled:opacity-50">
                      Cancel
                    </button>
                    <button data-readonly-write type="submit" disabled={isReactivating} className="px-4 py-2 rounded-xl text-[12px] font-pmedium bg-emerald-600 text-white hover:bg-emerald-700 transition-all disabled:opacity-50 flex items-center gap-1.5">
                      {isReactivating && <Loader2 size={13} className="animate-spin" />} Activate Tenant
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}

          {(activeModal === 'add' || activeModal === 'edit' || activeModal === 'renew') && (
            <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-[#0F172A]/40 backdrop-blur-sm">
              <div className="bg-white rounded-[2.5rem] w-full max-w-2xl shadow-2xl overflow-hidden flex flex-col max-h-[95vh] border border-white/70">
                <div className="p-4 sm:p-5 border-b border-slate-100 flex items-center justify-between shrink-0">
                  <div>
                    <h2 className="text-base font-pmedium text-primary flex items-center gap-2">
                      {activeModal === 'add' ? <> Add Tenant Company</> : activeModal === 'edit' ? <><Edit size={18} /> Edit Tenant Details</> : <><RefreshCw size={18} /> Renew Contract</>}
                    </h2>
                    <p className="text-[10px] font-pmedium text-slate-400 uppercase tracking-widest mt-0.5">
                      {activeModal === 'renew' && selectedTenant ? `Renewing: ${selectedTenant.companyName}` : activeModal === 'edit' && selectedTenant ? `Editing: ${selectedTenant.companyName}` : 'Register a new corporate client'}
                    </p>
                  </div>
                  <button onClick={() => { setActiveModal(null); setSelectedTenant(null); setCompanyForm(initialCompanyForm); setAgreementFiles([]); setFormError(''); }} className="w-8 h-8 bg-slate-50 rounded-xl flex items-center justify-center text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-all"><X size={16} /></button>
                </div>

                <form onSubmit={handleSaveCompany} noValidate className="p-3 sm:p-4 overflow-y-auto flex flex-1 flex-col gap-4 bg-slate-50/30">

                  {activeModal !== 'renew' && (
                    <div data-tenant-validation="profile" className="order-1 rounded-2xl border border-slate-200 bg-white p-4 space-y-3">
                      <h4 className="flex items-center gap-2.5 border-b border-slate-200/80 pb-2"><span className="p-1.5 rounded-lg bg-blue-100 text-blue-700 shrink-0"><Users size={16} /></span><span className="text-[12px] font-pmedium text-primary uppercase tracking-[0.16em]">1. Profile &amp; Contact</span></h4>
                      <div className="space-y-1">
                        <label className="text-[10px] font-pmedium uppercase tracking-widest text-slate-400">Company Name <span className="text-red-400">*</span></label>
                        <input type="text" placeholder="Enter company name" className={`w-full px-3 py-2.5 bg-slate-50 border rounded-xl text-[12px] font-pmedium text-slate-900 focus:bg-white focus:border-[#2563EB] focus:ring-4 focus:ring-blue-500/10 outline-none transition-all ${visibleCompanyErrors.companyName ? 'border-rose-300 bg-rose-50/40' : 'border-slate-200'}`} value={companyForm.companyName} onChange={e => { setCompanyForm({ ...companyForm, companyName: e.target.value }); if (visibleCompanyErrors.companyName) setFieldErrors((prev) => ({ ...prev, companyName: '' })); }} />
                        {visibleCompanyErrors.companyName && <p className="text-[10px] font-pmedium text-rose-600">{visibleCompanyErrors.companyName}</p>}
                      </div>
                      <div className="space-y-1">
                        <label className="text-[10px] font-pmedium uppercase tracking-widest text-slate-400">Business Type <span className="text-red-400">*</span></label>
                        <input type="text" className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-[12px] font-pmedium text-slate-900 focus:bg-white focus:border-[#2563EB] focus:ring-4 focus:ring-blue-500/10 outline-none transition-all" value={companyForm.businessType} onChange={e => setCompanyForm({ ...companyForm, businessType: e.target.value })} />
                        <TenantFieldError message={visibleCompanyErrors.businessType} />
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                        <div className="space-y-1">
                          <label className="block text-[10px] font-pmedium uppercase tracking-widest text-slate-400">Contact Person <span className="text-red-400">*</span></label>
                          <input type="text" placeholder="Full name" className={`w-full px-3 py-2.5 bg-slate-50 border rounded-xl text-[12px] font-pmedium text-slate-900 focus:bg-white focus:border-[#2563EB] focus:ring-4 focus:ring-blue-500/10 outline-none transition-all ${visibleCompanyErrors.contactName ? 'border-rose-300 bg-rose-50/40' : 'border-slate-200'}`} value={companyForm.contactName} onChange={e => { setCompanyForm({ ...companyForm, contactName: e.target.value }); if (visibleCompanyErrors.contactName) setFieldErrors((prev) => ({ ...prev, contactName: '' })); }} />
                          {visibleCompanyErrors.contactName && <p className="text-[10px] font-pmedium text-rose-600">{visibleCompanyErrors.contactName}</p>}
                        </div>
                        <div className="space-y-1">
                          <label className="block text-[10px] font-pmedium uppercase tracking-widest text-slate-400">Email <span className="text-red-400">*</span></label>
                          <input type="email" placeholder="name@company.com" className={`w-full px-3 py-2.5 bg-slate-50 border rounded-xl text-[12px] font-pmedium text-slate-900 focus:bg-white focus:border-[#2563EB] focus:ring-4 focus:ring-blue-500/10 outline-none transition-all ${visibleCompanyErrors.email ? 'border-rose-300 bg-rose-50/40' : 'border-slate-200'}`} value={companyForm.email} onChange={e => { setCompanyForm({ ...companyForm, email: e.target.value }); if (visibleCompanyErrors.email) setFieldErrors((prev) => ({ ...prev, email: '' })); }} />
                          {visibleCompanyErrors.email && <p className="text-[10px] font-pmedium text-rose-600">{visibleCompanyErrors.email}</p>}
                        </div>
                        <div className="space-y-1">
                          <label className="block text-[10px] font-pmedium uppercase tracking-widest text-slate-400">Phone <span className="text-red-400">*</span></label>
                          <input type="tel" placeholder="+91 00000 00000" className={`w-full px-3 py-2.5 bg-slate-50 border rounded-xl text-[12px] font-pmedium text-slate-900 focus:bg-white focus:border-[#2563EB] focus:ring-4 focus:ring-blue-500/10 outline-none transition-all ${visibleCompanyErrors.phone ? 'border-rose-300 bg-rose-50/40' : 'border-slate-200'}`} value={companyForm.phone} onChange={e => { setCompanyForm({ ...companyForm, phone: e.target.value }); if (visibleCompanyErrors.phone) setFieldErrors((prev) => ({ ...prev, phone: '' })); }} />
                          {visibleCompanyErrors.phone && <p className="text-[10px] font-pmedium text-rose-600">{visibleCompanyErrors.phone}</p>}
                        </div>
                      </div>
                    </div>
                  )}

                  <div data-tenant-validation="billing" className={`${isRenewMode ? 'order-1' : 'order-6'} rounded-2xl border border-slate-200 bg-white p-4 space-y-3`}>
                    <h4 className="flex items-center gap-2.5 border-b border-slate-200/80 pb-2"><span className="p-1.5 rounded-lg bg-blue-100 text-blue-700 shrink-0"><CreditCard size={16} /></span><span className="text-[12px] font-pmedium text-primary uppercase tracking-[0.16em]">{isRenewMode ? '1. Contract Duration & Billing' : '6. Billing Details'}</span></h4>
                    <p className="text-[10px] font-pmedium text-slate-400">
                      {isRenewMode
                        ? 'Pick the new term\'s start date — the end date and rent are calculated automatically.'
                        : 'Monthly rent is calculated from desk allocation. Security deposit can be set by percentage or amount — the other auto-calculates.'}
                    </p>
                    {formError && (
                      <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-[10px] font-pmedium uppercase tracking-widest text-rose-700">
                        {formError}
                      </div>
                    )}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <label className="text-[10px] font-pmedium text-slate-500 uppercase tracking-widest">Contract Duration (Months) <span className="text-red-400">*</span></label>
                        <input
                          type="number"
                          min="0"
                          className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-[12px] font-pmedium text-slate-900 focus:bg-white focus:border-[#2563EB] focus:ring-4 focus:ring-blue-500/10 outline-none transition-all"
                          value={companyForm.customDurationMonths || (companyForm.contractDuration ? resolveDurationMonths(companyForm.contractDuration, companyForm.customDurationMonths) : '')}
                          onChange={(e) => {
                            const nextDurationMonths = e.target.value;
                            const nextDurationLabel = durationLabelFromMonths(nextDurationMonths);

                            setCompanyForm((prev) => ({
                              ...prev,
                              contractDuration: nextDurationLabel,
                              customDurationMonths: nextDurationLabel === 'Custom' ? String(nextDurationMonths) : '',
                            }));
                          }}
                        />
                        <TenantFieldError message={visibleCompanyErrors.contractDuration} />
                      </div>
                      {isRenewMode && (
                        <>
                          <div className="space-y-1">
                            <label className="text-[10px] font-pmedium text-slate-500 uppercase tracking-widest">Start Date <span className="text-red-400">*</span></label>
                            <input
                              type="date"
                              className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-[12px] font-pmedium text-slate-900 focus:bg-white focus:border-[#2563EB] focus:ring-4 focus:ring-blue-500/10 outline-none transition-all"
                              value={companyForm.agreementDetails.startDate}
                              onChange={(e) => setCompanyForm((prev) => ({
                                ...prev,
                                startDate: e.target.value,
                                agreementDetails: {
                                  ...(prev.agreementDetails || {}),
                                  startDate: e.target.value,
                                },
                              }))}
                            />
                            <TenantFieldError message={visibleCompanyErrors.startDate} />
                          </div>
                          <div className="space-y-1">
                            <label className="text-[10px] font-pmedium text-slate-500 uppercase tracking-widest">End Date</label>
                            <input type="date" className="w-full px-3 py-2.5 bg-slate-100 border border-transparent rounded-xl text-[12px] font-pmedium text-slate-500 outline-none cursor-not-allowed" value={companyForm.agreementDetails.endDate} readOnly />
                          </div>
                        </>
                      )}
                      <div className="space-y-1">
                        <label className="text-[10px] font-pmedium text-slate-500 uppercase tracking-widest">Monthly Rent</label>
                        <input
                          type="text"
                          className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-[12px] font-pmedium text-slate-900 outline-none"
                          value={formatCurrency(billingSummary.monthlyRent)}
                          readOnly
                        />
                      </div>
                      {!isRenewMode && (
                        <div className="space-y-1">
                          <label className="text-[10px] font-pmedium text-slate-500 uppercase tracking-widest">Total Contract Amount</label>
                          <input
                            type="text"
                            className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-[12px] font-pmedium text-slate-900 outline-none"
                            value={formatCurrency(billingSummary.totalContractAmount)}
                            readOnly
                          />
                        </div>
                      )}
                      {!isRenewMode && (
                        <div className="space-y-1">
                          <label className="text-[10px] font-pmedium text-slate-500 uppercase tracking-widest">Security Deposit (%)</label>
                          <input
                            type="number"
                            min="0"
                            max="100"
                            className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-[12px] font-pmedium text-slate-900 focus:bg-white focus:border-[#2563EB] focus:ring-4 focus:ring-blue-500/10 outline-none transition-all"
                            value={billingSummary.securityDepositInputMode === 'amount'
                              ? billingSummary.securityDepositPercent
                              : (companyForm.billingDetails?.securityDepositPercent ?? '')}
                            onChange={(e) => setCompanyForm((prev) => ({
                              ...prev,
                              billingDetails: {
                                ...(prev.billingDetails || {}),
                                securityDepositPercent: e.target.value,
                                securityDepositInputMode: 'percent',
                              },
                            }))}
                          />
                          <p className="text-[9px] font-pregular text-slate-400">Enter either the % or the amount — the other auto-calculates.</p>
                        </div>
                      )}
                      {!isRenewMode && (
                        <div className="space-y-1">
                          <label className="text-[10px] font-pmedium text-slate-500 uppercase tracking-widest">Security Deposit Amount</label>
                          <input
                            type="number"
                            min="0"
                            className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-[12px] font-pmedium text-slate-900 focus:bg-white focus:border-[#2563EB] focus:ring-4 focus:ring-blue-500/10 outline-none transition-all"
                            value={billingSummary.securityDepositInputMode === 'percent'
                              ? billingSummary.securityDepositAmount
                              : (companyForm.billingDetails?.securityDepositAmount ?? '')}
                            onChange={(e) => setCompanyForm((prev) => ({
                              ...prev,
                              billingDetails: {
                                ...(prev.billingDetails || {}),
                                securityDepositAmount: e.target.value,
                                securityDepositInputMode: 'amount',
                              },
                            }))}
                          />
                        </div>
                      )}
                      <div className="space-y-1">
                        <label className="text-[10px] font-pmedium text-slate-500 uppercase tracking-widest">Rent Due Date</label>
                        <input
                          type="date"
                          className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-[12px] font-pmedium text-slate-900 focus:bg-white focus:border-[#2563EB] focus:ring-4 focus:ring-blue-500/10 outline-none transition-all"
                          value={String(companyForm.billingDetails?.rentDueDate || '').slice(0, 10)}
                          onChange={(e) => updateCompanySection('billingDetails', 'rentDueDate', e.target.value)}
                        />
                        <p className="text-[9px] font-pregular text-slate-400">First rent due date — rent then recurs on this day every month (short months use the last day).</p>
                      </div>
                      {!isRenewMode && (
                        <div className="space-y-1 md:col-span-2">
                          <label className="text-[10px] font-pmedium text-slate-500 uppercase tracking-widest">Security Deposit Paid</label>
                          <select
                            className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-[12px] font-pmedium text-slate-700 focus:bg-white focus:border-[#2563EB] focus:ring-4 focus:ring-blue-500/10 outline-none transition-all cursor-pointer"
                            value={companyForm.billingDetails?.securityDepositPaidStatus || 'Pending'}
                            onChange={(e) => updateCompanySection('billingDetails', 'securityDepositPaidStatus', e.target.value)}
                          >
                            <option value="Pending">Pending</option>
                            <option value="Paid">Paid</option>
                          </select>
                        </div>
                      )}
                    </div>
                    {/* <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                         <div className="space-y-1">
                           <label className="text-[10px] font-pmedium uppercase tracking-widest text-indigo-500">Floor <span className="text-red-400">*</span></label>
                           <select
                             className="w-full rounded-xl border-2 border-indigo-200 bg-white px-4 py-3.5 text-sm font-pmedium text-indigo-900 outline-none"
                             value={customPackageFloor}
                             onChange={(e) => setCompanyForm((prev) => ({
                               ...prev,
                               packageDetails: {
                                 ...(prev.packageDetails || {}),
                                 selectionFloor: e.target.value,
                                 selectionWing: '',
                               },
                             }))}
                           >
                             <option value="">Select floor</option>
                             {customPackageFloorOptions.map((floor) => <option key={floor} value={floor}>{floor}</option>)}
                           </select>
                         </div>
                         <div className="space-y-1">
                           <label className="text-[10px] font-pmedium uppercase tracking-widest text-indigo-500">Wing</label>
                           <select
                             className="w-full rounded-xl border-2 border-indigo-200 bg-white px-4 py-3.5 text-sm font-pmedium text-indigo-900 outline-none"
                             value={customPackageWing}
                             onChange={(e) => setCompanyForm((prev) => ({
                               ...prev,
                               packageDetails: {
                                 ...(prev.packageDetails || {}),
                                 selectionWing: e.target.value.toUpperCase(),
                               },
                             }))}
                           >
                             <option value="">Select wing</option>
                             {customPackageWingOptions.map((wing) => <option key={wing} value={wing}>{wing}</option>)}
                           </select>
                         </div>
                         <div className="space-y-1">
                           <label className="text-[10px] font-pmedium uppercase tracking-widest text-indigo-500">Block Mix</label>
                           <select
                             className="w-full rounded-xl border-2 border-indigo-200 bg-white px-4 py-3.5 text-sm font-pmedium text-indigo-900 outline-none"
                             value={customPackageBlockMix}
                             onChange={(e) => setCompanyForm((prev) => ({
                               ...prev,
                               packageDetails: {
                                 ...(prev.packageDetails || {}),
                                 selectionBlockMix: e.target.value,
                               },
                             }))}
                           >
                             {tenantBlockMixOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
                           </select>
                         </div>
                       </div> */}
                    {/* <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                         <div className="rounded-2xl border border-emerald-100 bg-emerald-50/60 p-4">
                           <div className="mb-3 flex items-center justify-between gap-3">
                             <p className="text-[10px] font-pmedium uppercase tracking-widest text-emerald-700">Open Desk Blocks</p>
                             <span className="rounded-full border border-emerald-200 bg-white px-2.5 py-1 text-[9px] font-pmedium uppercase tracking-widest text-emerald-700">{customPackageVisibleOpenAreaResources.length}</span>
                           </div>
                           <div className="max-h-56 space-y-2 overflow-y-auto pr-1">
                             {customPackageVisibleOpenAreaResources.length > 0 ? customPackageVisibleOpenAreaResources.map((resource) => {
                               const resourceKey = getTenantResourceSelectionKey(resource);
                               const selected = customPackageSelectedResourceKeys.has(resourceKey);
                               return (
                                 <button key={resourceKey || resource.resourceCode} type="button" onClick={() => toggleLocationMapping(resource)} className={`w-full rounded-xl border px-3 py-2.5 text-left transition-all ${selected ? 'border-emerald-300 bg-white shadow-sm' : 'border-emerald-100 bg-white/80 hover:border-emerald-200'}`}>
                                   <div className="flex items-center justify-between gap-3">
                                     <div>
                                       <p className="text-[10px] font-pmedium uppercase tracking-widest text-emerald-700">{resource.name || resource.locationLabel || resource.resourceCode}</p>
                                       <p className="mt-0.5 text-[9px] font-pmedium uppercase tracking-widest text-emerald-500">{resource.floor || '--'} / {resource.wing || '--'} - {resource.inventoryMode === 'single' ? 'Single' : 'Area'}</p>
                                     </div>
                                     <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2 py-1 text-[9px] font-pmedium uppercase tracking-widest text-emerald-700">{selected ? 'Selected' : `${Number(resource.capacity || 1)} seats`}</span>
                                   </div>
                                 </button>
                               );
                             }) : (
                               <div className="rounded-xl border border-dashed border-emerald-200 bg-white px-3 py-4 text-center text-xs font-pmedium text-emerald-700">No open desk blocks found in this scope.</div>
                             )}
                           </div>
                         </div>
                         <div className="rounded-2xl border border-blue-100 bg-blue-50/60 p-4">
                           <div className="mb-3 flex items-center justify-between gap-3">
                             <p className="text-[10px] font-pmedium uppercase tracking-widest text-blue-700">Cabin Desk Blocks</p>
                             <span className="rounded-full border border-blue-200 bg-white px-2.5 py-1 text-[9px] font-pmedium uppercase tracking-widest text-blue-700">{customPackageVisibleCabinAreaResources.length}</span>
                           </div>
                           <div className="max-h-56 space-y-2 overflow-y-auto pr-1">
                             {customPackageVisibleCabinAreaResources.length > 0 ? customPackageVisibleCabinAreaResources.map((resource) => {
                               const resourceKey = getTenantResourceSelectionKey(resource);
                               const selected = customPackageSelectedResourceKeys.has(resourceKey);
                               return (
                                 <button key={resourceKey || resource.resourceCode} type="button" onClick={() => toggleLocationMapping(resource)} className={`w-full rounded-xl border px-3 py-2.5 text-left transition-all ${selected ? 'border-blue-300 bg-white shadow-sm' : 'border-blue-100 bg-white/80 hover:border-blue-200'}`}>
                                   <div className="flex items-center justify-between gap-3">
                                     <div>
                                       <p className="text-[10px] font-pmedium uppercase tracking-widest text-blue-700">{resource.name || resource.locationLabel || resource.resourceCode}</p>
                                       <p className="mt-0.5 text-[9px] font-pmedium uppercase tracking-widest text-blue-500">{resource.floor || '--'} / {resource.wing || '--'} - {resource.inventoryMode === 'single' ? 'Single' : 'Area'}</p>
                                     </div>
                                     <span className="rounded-full border border-blue-200 bg-blue-50 px-2 py-1 text-[9px] font-pmedium uppercase tracking-widest text-blue-700">{selected ? 'Selected' : `${Number(resource.capacity || 1)} seats`}</span>
                                   </div>
                                 </button>
                               );
                             }) : (
                               <div className="rounded-xl border border-dashed border-blue-200 bg-white px-3 py-4 text-center text-xs font-pmedium text-blue-700">No cabin desk blocks found in this scope.</div>
                             )}
                           </div>
                         </div>
                       </div> */}
                    {/* <div className="rounded-2xl border border-sky-100 bg-sky-50/40 p-4">
                         <div className="flex items-center justify-between gap-3">
                           <p className="text-[10px] font-pmedium uppercase tracking-widest text-sky-700">Single Open Desks</p>
                           <span className="rounded-full border border-sky-200 bg-white px-2.5 py-1 text-[9px] font-pmedium uppercase tracking-widest text-sky-700">{customPackageVisibleSingleOpenDeskResources.length}</span>
                         </div>
                         <div className="mt-3 max-h-56 space-y-2 overflow-y-auto pr-1">
                           {customPackageVisibleSingleOpenDeskResources.length > 0 ? customPackageVisibleSingleOpenDeskResources.map((resource) => {
                             const resourceKey = getTenantResourceSelectionKey(resource);
                             const selected = customPackageSelectedResourceKeys.has(resourceKey);
                             return (
                               <button key={resourceKey || resource.resourceCode} type="button" onClick={() => toggleLocationMapping(resource)} className={`w-full rounded-xl border px-3 py-2.5 text-left transition-all ${selected ? 'border-sky-300 bg-white shadow-sm' : 'border-sky-100 bg-white/80 hover:border-sky-200'}`}>
                                 <div className="flex items-center justify-between gap-3">
                                   <div>
                                     <p className="text-[10px] font-pmedium uppercase tracking-widest text-sky-700">{resource.name || resource.locationLabel || resource.resourceCode}</p>
                                     <p className="mt-0.5 text-[9px] font-pmedium uppercase tracking-widest text-sky-500">{resource.floor || '--'} / {resource.wing || '--'} - Single open desk</p>
                                   </div>
                                   <span className="rounded-full border border-sky-200 bg-sky-50 px-2 py-1 text-[9px] font-pmedium uppercase tracking-widest text-sky-700">{selected ? 'Selected' : 'Add'}</span>
                                 </div>
                               </button>
                             );
                           }) : (
                             <div className="rounded-xl border border-dashed border-sky-200 bg-white px-3 py-4 text-center text-xs font-pmedium text-sky-700">No single open desks found in this scope.</div>
                           )}
                         </div>
                        </div> */}
                  </div>

                  {activeModal !== 'renew' && (
                    <div data-tenant-validation="customer" className="order-2 rounded-2xl border border-slate-200 bg-white p-4 space-y-3">
                      <h4 className="flex items-center gap-2.5 border-b border-slate-200/80 pb-2"><span className="p-1.5 rounded-lg bg-blue-100 text-blue-700 shrink-0"><MapPin size={16} /></span><span className="text-[12px] font-pmedium text-primary uppercase tracking-[0.16em]">2. Customer Details</span></h4>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        <div className="space-y-1 md:col-span-2">
                          <label className="text-[10px] font-pmedium text-slate-500 uppercase tracking-widest">HO POC Name</label>
                          <input type="text" className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-[12px] font-pmedium text-slate-900 focus:bg-white focus:border-[#2563EB] focus:ring-4 focus:ring-blue-500/10 outline-none transition-all" value={companyForm.pocDetails.hoPocName} onChange={(e) => updateCompanySection('pocDetails', 'hoPocName', e.target.value)} />
                        </div>
                        <div className="space-y-1">
                          <label className="text-[10px] font-pmedium text-slate-500 uppercase tracking-widest">HO POC Email</label>
                          <input type="email" className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-[12px] font-pmedium text-slate-900 focus:bg-white focus:border-[#2563EB] focus:ring-4 focus:ring-blue-500/10 outline-none transition-all" value={companyForm.pocDetails.hoPocEmail} onChange={(e) => updateCompanySection('pocDetails', 'hoPocEmail', e.target.value)} />
                        </div>
                        <div className="space-y-1">
                          <label className="text-[10px] font-pmedium text-slate-500 uppercase tracking-widest">HO POC Phone</label>
                          <input type="text" className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-[12px] font-pmedium text-slate-900 focus:bg-white focus:border-[#2563EB] focus:ring-4 focus:ring-blue-500/10 outline-none transition-all" value={companyForm.pocDetails.hoPocPhone} onChange={(e) => updateCompanySection('pocDetails', 'hoPocPhone', e.target.value)} />
                        </div>
                        <div className="space-y-1">
                          <label className="text-[10px] font-pmedium text-slate-500 uppercase tracking-widest">Sector <span className="text-red-400">*</span></label>
                          {!showCustomSector ? (
                            <div className="space-y-2">
                              <select
                                className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-[12px] font-pmedium text-slate-700 focus:bg-white focus:border-[#2563EB] focus:ring-4 focus:ring-blue-500/10 outline-none transition-all cursor-pointer"
                                value={allSectorOptions.includes(companyForm.customerDetails.sector) ? companyForm.customerDetails.sector : ''}
                                onChange={(e) => {
                                  setShowCustomSector(false);
                                  updateCompanySection('customerDetails', 'sector', e.target.value);
                                }}
                              >
                                <option value="">Select sector</option>
                                {allSectorOptions.map((s) => <option key={s} value={s}>{s}</option>)}
                              </select>
                              <button
                                type="button"
                                onClick={() => { setShowCustomSector(true); updateCompanySection('customerDetails', 'sector', ''); }}
                                className="text-[10px] font-pmedium text-[#2563EB] hover:text-blue-700 transition-colors"
                              >
                                + Add custom sector
                              </button>
                            </div>
                          ) : (
                            <div className="space-y-2">
                              <input
                                required
                                type="text"
                                placeholder="Type new sector name"
                                className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-[12px] font-pmedium text-slate-900 focus:bg-white focus:border-[#2563EB] focus:ring-4 focus:ring-blue-500/10 outline-none transition-all"
                                value={companyForm.customerDetails.sector}
                                onChange={(e) => updateCompanySection('customerDetails', 'sector', e.target.value)}
                              />
                              <button
                                type="button"
                                onClick={() => { setShowCustomSector(false); updateCompanySection('customerDetails', 'sector', ''); }}
                                className="text-[10px] font-pmedium text-slate-500 hover:text-slate-700 transition-colors"
                              >
                                Cancel &amp; pick from list
                              </button>
                            </div>
                          )}
                          <TenantFieldError message={visibleCompanyErrors.sector} />
                          {!showCustomSector && companyForm.customerDetails.sector === '' && (
                            <p className="text-[9px] font-pmedium text-slate-400">Select or add a sector</p>
                          )}
                        </div>
                        <div className="space-y-1">
                          <label className="text-[10px] font-pmedium text-slate-500 uppercase tracking-widest">HO Country <span className="text-red-400">*</span></label>
                          <select
                            className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-[12px] font-pmedium text-slate-700 focus:bg-white focus:border-[#2563EB] focus:ring-4 focus:ring-blue-500/10 outline-none transition-all cursor-pointer disabled:cursor-not-allowed disabled:opacity-60"
                            value={companyForm.customerDetails.hoCountry}
                            onChange={(e) => updateCompanySection('customerDetails', 'hoCountry', e.target.value)}
                            disabled={loadingCountries}
                          >
                            <option value="">{loadingCountries ? 'Loading countries...' : 'Select country'}</option>
                            {countries.map((c) => <option key={c} value={c}>{c}</option>)}
                          </select>
                          <TenantFieldError message={visibleCompanyErrors.hoCountry} />
                        </div>
                        <div className="space-y-1">
                          <label className="text-[10px] font-pmedium text-slate-500 uppercase tracking-widest">HO State <span className="text-red-400">*</span></label>
                          <select
                            className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-[12px] font-pmedium text-slate-700 focus:bg-white focus:border-[#2563EB] focus:ring-4 focus:ring-blue-500/10 outline-none transition-all cursor-pointer disabled:cursor-not-allowed disabled:opacity-60"
                            value={companyForm.customerDetails.hoState}
                            onChange={(e) => updateCompanySection('customerDetails', 'hoState', e.target.value)}
                            disabled={!companyForm.customerDetails.hoCountry || loadingStates}
                          >
                            <option value="">{loadingStates ? 'Loading states...' : companyForm.customerDetails.hoCountry ? 'Select state' : 'Select country first'}</option>
                            {states.map((s) => <option key={s} value={s}>{s}</option>)}
                          </select>
                          <TenantFieldError message={visibleCompanyErrors.hoState} />
                        </div>
                        <div className="space-y-1">
                          <label className="text-[10px] font-pmedium text-slate-500 uppercase tracking-widest">HO City <span className="text-red-400">*</span></label>
                          <select
                            className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-[12px] font-pmedium text-slate-700 focus:bg-white focus:border-[#2563EB] focus:ring-4 focus:ring-blue-500/10 outline-none transition-all cursor-pointer disabled:cursor-not-allowed disabled:opacity-60"
                            value={companyForm.customerDetails.hoCity}
                            onChange={(e) => updateCompanySection('customerDetails', 'hoCity', e.target.value)}
                            disabled={!companyForm.customerDetails.hoState || loadingCities}
                          >
                            <option value="">{loadingCities ? 'Loading cities...' : companyForm.customerDetails.hoState ? 'Select city' : 'Select state first'}</option>
                            {cities.map((c) => <option key={c} value={c}>{c}</option>)}
                          </select>
                          <TenantFieldError message={visibleCompanyErrors.hoCity} />
                        </div>
                      </div>
                    </div>
                  )}

                  <div data-tenant-validation="company" className={`${isRenewMode ? 'order-2' : 'order-4'} rounded-2xl border border-slate-200 bg-white p-4 space-y-3`}>
                      <h4 className="flex items-center gap-2.5 border-b border-slate-200/80 pb-2"><span className="p-1.5 rounded-lg bg-blue-100 text-blue-700 shrink-0"><Building size={16} /></span><span className="text-[12px] font-pmedium text-primary uppercase tracking-[0.16em]">{isRenewMode ? '2. Desks Assignment' : '4. Location Details'}</span></h4>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        <div className="space-y-1">
                          <label className="text-[10px] font-pmedium text-slate-500 uppercase tracking-widest">Location <span className="text-red-400">*</span></label>
                          <select
                            className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-[12px] font-pmedium text-slate-700 focus:bg-white focus:border-[#2563EB] focus:ring-4 focus:ring-blue-500/10 outline-none transition-all cursor-pointer"
                            value={selectedDeskLocation}
                            onChange={(e) => handleDeskLocationChange(e.target.value)}
                          >
                            <option value="">Select location</option>
                            {deskResourceLocationOptions.map((location) => <option key={location} value={location}>{location}</option>)}
                          </select>
                          <TenantFieldError message={visibleCompanyErrors.buildingName} />
                        </div>
                        <div className="space-y-1">
                          <label className="text-[10px] font-pmedium text-slate-500 uppercase tracking-widest">Floor {(Number(companyForm.companyDetails.openDesks || 0) > 0 || Number(companyForm.companyDetails.cabinDesks || 0) > 0) && <span className="text-red-400">*</span>}</label>
                          <select
                            className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-[12px] font-pmedium text-slate-700 focus:bg-white focus:border-[#2563EB] focus:ring-4 focus:ring-blue-500/10 outline-none transition-all cursor-pointer"
                            value={selectedDeskFloor}
                            onChange={(e) => handleDeskFloorChange(e.target.value)}
                            disabled={!selectedDeskLocation}
                          >
                            <option value="">Select floor</option>
                            {deskResourceFloorOptions.map((floor) => <option key={floor} value={floor}>{floor}</option>)}
                          </select>
                          <TenantFieldError message={visibleCompanyErrors.floor} />
                        </div>
                        <div className="space-y-1">
                          <label className="text-[10px] font-pmedium text-slate-500 uppercase tracking-widest">Wing (Optional)</label>
                          <select
                            className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-[12px] font-pmedium text-slate-700 focus:bg-white focus:border-[#2563EB] focus:ring-4 focus:ring-blue-500/10 outline-none transition-all cursor-pointer"
                            value={selectedDeskWing}
                            onChange={(e) => handleDeskWingChange(e.target.value.toUpperCase())}
                            disabled={!selectedDeskFloor}
                          >
                            <option value="">Select wing</option>
                            {deskResourceWingOptions.map((wing) => <option key={wing} value={wing}>{wing}</option>)}
                          </select>
                        </div>
                        {selectedDeskFloor && (
                          <div className="space-y-1 md:col-span-2">
                            <p className="text-[10px] font-pmedium text-slate-500">
                              {deskVacancy
                                ? `${maxAssignableOpenDesks} open desk${maxAssignableOpenDesks === 1 ? '' : 's'} / ${maxAssignableCabinDesks} cabin desk${maxAssignableCabinDesks === 1 ? '' : 's'} available on Floor ${selectedDeskFloor}${selectedDeskWing ? ` Wing ${selectedDeskWing}` : ''}${isEditingSameDeskLocation ? ' (including what this tenant already holds)' : ''}.`
                                : 'Checking availability...'}
                            </p>
                          </div>
                        )}
                        <div className="space-y-1">
                          <label className="text-[10px] font-pmedium text-slate-500 uppercase tracking-widest">Cabin Desks</label>
                          <input type="number" min="0" max={maxAssignableCabinDesks ?? undefined} className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-[12px] font-pmedium text-slate-900 focus:bg-white focus:border-[#2563EB] focus:ring-4 focus:ring-blue-500/10 outline-none transition-all" value={companyForm.companyDetails.cabinDesks} onChange={(e) => handleDeskCountChange('cabinDesks', maxAssignableCabinDesks, e.target.value)} />
                          <TenantFieldError message={visibleCompanyErrors.deskCounts} />
                        </div>
                        <div className="space-y-1">
                          <label className="text-[10px] font-pmedium text-slate-500 uppercase tracking-widest">Rate Per Cabin Desk {Number(companyForm.companyDetails.cabinDesks || 0) > 0 && <span className="text-red-400">*</span>}</label>
                          <input
                            type="number"
                            min="0"
                            className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-[12px] font-pmedium text-slate-900 focus:bg-white focus:border-[#2563EB] focus:ring-4 focus:ring-blue-500/10 outline-none transition-all"
                            value={companyForm.companyDetails.ratePerCabinDesk}
                            onChange={(e) => updateCompanySection('companyDetails', 'ratePerCabinDesk', e.target.value)}
                          />
                          <TenantFieldError message={visibleCompanyErrors.ratePerCabinDesk} />
                        </div>
                        <div className="space-y-1">
                          <label className="text-[10px] font-pmedium text-slate-500 uppercase tracking-widest">Open Desks</label>
                          <input type="number" min="0" max={maxAssignableOpenDesks ?? undefined} className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-[12px] font-pmedium text-slate-900 focus:bg-white focus:border-[#2563EB] focus:ring-4 focus:ring-blue-500/10 outline-none transition-all" value={companyForm.companyDetails.openDesks} onChange={(e) => handleDeskCountChange('openDesks', maxAssignableOpenDesks, e.target.value)} />
                        </div>
                        <div className="space-y-1">
                          <label className="text-[10px] font-pmedium text-slate-500 uppercase tracking-widest">Rate Per Open Desk {Number(companyForm.companyDetails.openDesks || 0) > 0 && <span className="text-red-400">*</span>}</label>
                          <input
                            type="number"
                            min="0"
                            className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-[12px] font-pmedium text-slate-900 focus:bg-white focus:border-[#2563EB] focus:ring-4 focus:ring-blue-500/10 outline-none transition-all"
                            value={companyForm.companyDetails.ratePerOpenDesk}
                            onChange={(e) => updateCompanySection('companyDetails', 'ratePerOpenDesk', e.target.value)}
                          />
                          <TenantFieldError message={visibleCompanyErrors.ratePerOpenDesk} />
                        </div>
                        <div className="space-y-1 md:col-span-2">
                          <label className="text-[10px] font-pmedium text-slate-500 uppercase tracking-widest">Status</label>
                          <select className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-[12px] font-pmedium text-slate-700 focus:bg-white focus:border-[#2563EB] focus:ring-4 focus:ring-blue-500/10 outline-none transition-all cursor-pointer" value={companyForm.companyDetails.status} onChange={(e) => updateCompanySection('companyDetails', 'status', e.target.value)}>
                            <option>Active</option>
                            <option>Expiring Soon</option>
                            <option>Expired</option>
                          </select>
                        </div>
                      </div>
                  </div>

                  {activeModal !== 'renew' && (
                    <div data-tenant-validation="agreement" className="order-7 rounded-2xl border border-slate-200 bg-white p-4 space-y-3">
                      <h4 className="flex items-center gap-2.5 border-b border-slate-200/80 pb-2"><span className="p-1.5 rounded-lg bg-blue-100 text-blue-700 shrink-0"><FileText size={16} /></span><span className="text-[12px] font-pmedium text-primary uppercase tracking-[0.16em]">7. Agreement Details</span></h4>
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                        {billingSummary.incrementApplies && (
                          <>
                            <div className="space-y-1">
                              <label className="text-[10px] font-pmedium text-slate-500 uppercase tracking-widest">Annual Increment (%)</label>
                              <input
                                type="number"
                                min="0"
                                max="100"
                                className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-[12px] font-pmedium text-slate-900 focus:bg-white focus:border-[#2563EB] focus:ring-4 focus:ring-blue-500/10 outline-none transition-all"
                                value={companyForm.agreementDetails?.annualIncrementPercent ?? ''}
                                onChange={(e) => updateCompanySection('agreementDetails', 'annualIncrementPercent', e.target.value)}
                              />
                            </div>
                            <div className="space-y-1">
                              <label className="text-[10px] font-pmedium text-slate-500 uppercase tracking-widest">Annual Increment Amount</label>
                              <input type="text" readOnly className="w-full px-3 py-2.5 bg-slate-100 border border-transparent rounded-xl text-[12px] font-pmedium text-slate-500 outline-none cursor-not-allowed" value={formatCurrency(billingSummary.annualIncrementAmount)} />
                            </div>
                            <div className="space-y-1">
                              <label className="text-[10px] font-pmedium text-slate-500 uppercase tracking-widest">Annual Increment Date</label>
                              <input type="text" readOnly className="w-full px-3 py-2.5 bg-slate-100 border border-transparent rounded-xl text-[12px] font-pmedium text-slate-500 outline-none cursor-not-allowed" value={formatDateLabel(billingSummary.annualIncrementDate)} />
                              <p className="text-[9px] font-pregular text-slate-400">First anniversary of the start date — the increment raises the monthly rent from this date onward.</p>
                            </div>
                          </>
                        )}
                        <div className="space-y-1">
                          <label className="text-[10px] font-pmedium text-slate-500 uppercase tracking-widest">Per Desk Meeting Credits</label>
                          <input type="number" min="0" className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-[12px] font-pmedium text-slate-900 focus:bg-white focus:border-[#2563EB] focus:ring-4 focus:ring-blue-500/10 outline-none transition-all" value={companyForm.agreementDetails.perDeskMeetingCredits} onChange={(e) => updateCompanySection('agreementDetails', 'perDeskMeetingCredits', e.target.value)} />
                        </div>
                        <div className="space-y-1">
                          <label className="text-[10px] font-pmedium text-slate-500 uppercase tracking-widest">Total Meeting Credits</label>
                          <input type="number" min="0" className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-[12px] font-pmedium text-slate-900 focus:bg-white focus:border-[#2563EB] focus:ring-4 focus:ring-blue-500/10 outline-none transition-all" value={companyForm.agreementDetails.totalMeetingCredits} onChange={(e) => updateCompanySection('agreementDetails', 'totalMeetingCredits', e.target.value)} />
                        </div>
                        <div className="space-y-1">
                          <label className="text-[10px] font-pmedium text-slate-500 uppercase tracking-widest">Start Date <span className="text-red-400">*</span></label>
                          <input type="date" className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-[12px] font-pmedium text-slate-900 focus:bg-white focus:border-[#2563EB] focus:ring-4 focus:ring-blue-500/10 outline-none transition-all" value={companyForm.agreementDetails.startDate} onChange={(e) => setCompanyForm((prev) => ({
                            ...prev,
                            startDate: e.target.value,
                            agreementDetails: {
                              ...(prev.agreementDetails || {}),
                              startDate: e.target.value,
                            },
                          }))} />
                          <TenantFieldError message={visibleCompanyErrors.startDate} />
                        </div>
                        <div className="space-y-1">
                          <label className="text-[10px] font-pmedium text-slate-500 uppercase tracking-widest">End Date <span className="text-red-400">*</span></label>
                          <input type="date" className="w-full px-3 py-2.5 bg-slate-100 border border-transparent rounded-xl text-[12px] font-pmedium text-slate-500 outline-none cursor-not-allowed" value={companyForm.agreementDetails.endDate} readOnly />
                          <TenantFieldError message={visibleCompanyErrors.endDate} />
                        </div>
                        <div className="space-y-1">
                          <label className="text-[10px] font-pmedium text-slate-500 uppercase tracking-widest">Lock-in Period (Months)</label>
                          <input
                            type="number"
                            min="0"
                            className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-[12px] font-pmedium text-slate-900 focus:bg-white focus:border-[#2563EB] focus:ring-4 focus:ring-blue-500/10 outline-none transition-all"
                            value={companyForm.agreementDetails.lockInPeriod}
                            onChange={(e) => updateCompanySection('agreementDetails', 'lockInPeriod', e.target.value)}
                          />
                          <p className="text-[9px] font-pregular text-slate-400">Entered manually — independent of the contract duration.</p>
                        </div>

                      </div>
                    </div>
                  )}

                  {activeModal !== 'renew' && (
                    <div data-tenant-validation="poc" className="order-3 rounded-2xl border border-slate-200 bg-white p-4 space-y-3">
                      <h4 className="flex items-center gap-2.5 border-b border-slate-200/80 pb-2"><span className="p-1.5 rounded-lg bg-blue-100 text-blue-700 shrink-0"><Phone size={16} /></span><span className="text-[12px] font-pmedium text-primary uppercase tracking-[0.16em]">3. POC Details</span></h4>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        <div className="space-y-1">
                          <label className="text-[10px] font-pmedium text-slate-500 uppercase tracking-widest">Local POC Name <span className="text-red-400">*</span></label>
                          <input type="text" className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-[12px] font-pmedium text-slate-900 focus:bg-white focus:border-[#2563EB] focus:ring-4 focus:ring-blue-500/10 outline-none transition-all" value={companyForm.pocDetails.localPocName} onChange={(e) => updateCompanySection('pocDetails', 'localPocName', e.target.value)} />
                          <TenantFieldError message={visibleCompanyErrors.localPocName} />
                        </div>
                        <div className="space-y-1">
                          <label className="text-[10px] font-pmedium text-slate-500 uppercase tracking-widest">Local POC Email <span className="text-red-400">*</span></label>
                          <input type="email" className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-[12px] font-pmedium text-slate-900 focus:bg-white focus:border-[#2563EB] focus:ring-4 focus:ring-blue-500/10 outline-none transition-all" value={companyForm.pocDetails.localPocEmail} onChange={(e) => updateCompanySection('pocDetails', 'localPocEmail', e.target.value)} />
                          <TenantFieldError message={visibleCompanyErrors.localPocEmail} />
                        </div>
                        <div className="space-y-1">
                          <label className="text-[10px] font-pmedium text-slate-500 uppercase tracking-widest">Local POC Phone <span className="text-red-400">*</span></label>
                          <input type="text" className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-[12px] font-pmedium text-slate-900 focus:bg-white focus:border-[#2563EB] focus:ring-4 focus:ring-blue-500/10 outline-none transition-all" value={companyForm.pocDetails.localPocPhone} onChange={(e) => updateCompanySection('pocDetails', 'localPocPhone', e.target.value)} />
                          <TenantFieldError message={visibleCompanyErrors.localPocPhone} />
                        </div>
                      </div>
                    </div>
                  )}

                  <div data-tenant-validation="space" className={`${isRenewMode ? 'order-3' : 'order-5'} rounded-2xl border border-slate-200 bg-white p-4 space-y-4`}>
                    <h4 className="flex items-center gap-2.5 border-b border-slate-200/80 pb-2"><span className="p-1.5 rounded-lg bg-blue-100 text-blue-700 shrink-0"><Briefcase size={16} /></span><span className="text-[12px] font-pmedium text-primary uppercase tracking-[0.16em]">{isRenewMode ? '3. Credits Allocation' : '5. Credits Allocation'}</span></h4>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3 p-5 bg-slate-50 border border-slate-200 rounded-2xl">
                      <div className="space-y-1">
                        <label className="text-[10px] font-pmedium text-slate-500 uppercase tracking-widest">Credits Per Seat</label>
                        <input
                          type="number"
                          min="0"
                          className="w-full px-3 py-2.5 bg-white border border-slate-200 rounded-xl text-[12px] font-pmedium text-slate-900 focus:bg-white focus:border-[#2563EB] focus:ring-4 focus:ring-blue-500/10 outline-none transition-all"
                          value={companyForm.packageDetails.creditsPerSeat}
                          onChange={(e) => setCompanyForm((prev) => recomputeCreditsFromDeskSeats(prev, e.target.value))}
                        />
                        <p className="text-[9px] font-pmedium text-slate-400 mt-1">Can be left at 0 — meeting credits are optional.</p>
                      </div>
                      <div className="space-y-1">
                        <label className="text-[10px] font-pmedium text-slate-500 uppercase tracking-widest">Monthly Total Credits</label>
                        <input
                          type="text"
                          readOnly
                          className="w-full px-3 py-2.5 bg-slate-100 border border-transparent rounded-xl text-[12px] font-pmedium text-slate-500 outline-none cursor-not-allowed"
                          value={companyForm.creditsAllocated || 0}
                        />
                        <p className="text-[9px] font-pmedium text-slate-400 mt-1">Credits per seat &times; assigned desks (Location Details).</p>
                      </div>
                      <div className="space-y-1">
                        <label className="text-[10px] font-pmedium text-slate-500 uppercase tracking-widest">Rate Per Credit (Purchase)</label>
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          className="w-full px-3 py-2.5 bg-white border border-slate-200 rounded-xl text-[12px] font-pmedium text-slate-900 focus:bg-white focus:border-[#2563EB] focus:ring-4 focus:ring-blue-500/10 outline-none transition-all"
                          value={companyForm.creditConfiguration.ratePerCredit ?? '10'}
                          onChange={(e) => updateCompanySection('creditConfiguration', 'ratePerCredit', e.target.value)}
                          placeholder="Price per credit when buying more (default 10)"
                        />
                        <p className="text-[9px] font-pmedium text-slate-400 mt-1">Used on the tenant Buy Credits page.</p>
                      </div>
                    </div>
                  </div>

                  {activeModal !== 'renew' && (
                    <div data-tenant-validation="document" className="order-8 rounded-2xl border border-slate-200 bg-white p-4 space-y-4">
                      <h4 className="flex items-center gap-2.5 border-b border-slate-200/80 pb-2"><span className="p-1.5 rounded-lg bg-blue-100 text-blue-700 shrink-0"><FileText size={16} /></span><span className="text-[12px] font-pmedium text-primary uppercase tracking-[0.16em]">8. Upload Document</span></h4>
                      <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5">
                        <div className="space-y-3">
                          <label className="block text-[10px] font-pmedium text-slate-500 uppercase tracking-widest">Upload Agreement Document *</label>
                          <div className="rounded-xl border border-slate-200 bg-white p-3 shadow-sm">
                            <input
                              type="file"
                              multiple
                              accept=".pdf,.doc,.docx,image/png,image/jpeg,image/jpg"
                              onChange={handleAgreementFilesChange}
                              className="block w-full text-sm font-pmedium text-slate-700 border-none outline-none focus:ring-0 file:mr-4 file:rounded-lg file:border-0 file:bg-[#2563EB] file:px-4 file:py-2 file:text-xs file:font-pmedium file:uppercase file:tracking-wider file:text-white hover:file:bg-blue-700"
                            />
                          </div>
                          <TenantFieldError message={visibleCompanyErrors.agreementDocument} />
                          <p className="text-[10px] font-pmedium uppercase tracking-widest text-slate-500">
                            {hasExistingAgreementDocuments
                              ? `${tenantAgreementDocuments.length} existing document${tenantAgreementDocuments.length === 1 ? '' : 's'} attached`
                              : 'One agreement document is required before saving.'}
                          </p>
                        </div>
                        {agreementFiles.length > 0 && (
                          <div className="mt-4 flex flex-wrap gap-2">
                            {agreementFiles.map((file) => (
                              <span key={`${file.name}-${file.lastModified}`} className="rounded-full border border-slate-200 bg-white px-3 py-1.5 text-[10px] font-pmedium uppercase tracking-widest text-slate-700">
                                {file.name}
                              </span>
                            ))}
                          </div>
                        )}
                        {!hasExistingAgreementDocuments && agreementFiles.length === 0 && (
                          <p className="mt-3 text-[10px] font-pmedium uppercase tracking-widest text-slate-500">
                            Upload one agreement document to enable saving.
                          </p>
                        )}
                      </div>
                    </div>
                  )}

                  <div className="order-9 sticky bottom-0 bg-white border-t border-slate-100 p-3 sm:p-4 flex gap-3">
                    <button type="button" onClick={() => { setActiveModal(null); setSelectedTenant(null); setCompanyForm(initialCompanyForm); setAgreementFiles([]); setFormError(''); }} className="flex-1 py-2.5 bg-white border border-slate-200 text-slate-600 rounded-xl font-pmedium text-[11px] hover:bg-slate-50 transition-all shadow-sm">CANCEL</button>
                    <button data-readonly-write type="submit" disabled={isSaving} className="flex-1 py-2.5 bg-[#2563EB] text-white rounded-xl font-pmedium text-[11px] shadow-sm hover:bg-blue-700 transition-all flex items-center justify-center gap-2 disabled:cursor-not-allowed disabled:opacity-60">
                      {isSaving ? <><Loader2 size={14} className="animate-spin" /> SAVING...</> : <>SUBMIT &amp; SEND TO FINANCE <Save size={14} /></>}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}

          {/* VIEW MODAL — disabled; detail page used instead
          <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-[#0F172A]/40 backdrop-blur-sm">
            <div className="bg-white rounded-[2.5rem] w-full max-w-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh] border border-white/70">
              
              <div className="p-4 sm:p-5 bg-slate-50 border-b border-slate-100 flex justify-between items-start shrink-0">
                 <div className="flex items-center gap-3">
                   <div className="w-10 h-10 rounded-xl bg-[#0F172A] text-white flex items-center justify-center text-sm font-black shadow-sm">
                      {getInitials(selectedTenant.companyName)}
                   </div>
                   <div>
                     <div className="flex items-center gap-2">
                       <h2 className="text-base font-pmedium text-primary">{selectedTenant.companyName}</h2>
                       {getStatusBadge(selectedTenant.status)}
                     </div>
                     <p className="text-[10px] font-pmedium text-slate-400 uppercase tracking-widest mt-0.5">Tenant ID: {selectedTenant.id}</p>
                   </div>
                 </div>
                 <div className="flex items-center gap-2">
                   <button onClick={() => {setActiveModal(null); setSelectedTenant(null); setAgreementFiles([]);}} className="w-8 h-8 bg-white rounded-xl flex items-center justify-center text-slate-400 shadow-sm hover:text-red-500 transition-all"><X size={16}/></button>
                 </div>
              </div>
              
              <div className="flex gap-4 border-b border-slate-100 bg-white px-4 pt-3">
                {[
                  { id: 'summary', label: 'Company Summary', icon: <LayoutGrid size={16} /> },
                  { id: 'employees', label: 'Employees', icon: <Users size={16} /> },
                  { id: 'credits', label: 'Credit Usage', icon: <History size={16} /> },
                  { id: 'space', label: 'Space Assignment', icon: <MapPin size={16} /> },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    onClick={() => setActiveDetailTab(tab.id)}
                    className={`flex items-center gap-2 border-b-2 pb-4 text-sm font-pmedium transition-all ${
                      activeDetailTab === tab.id ? 'border-blue-600 text-blue-600' : 'border-transparent text-slate-400 hover:text-slate-600'
                    }`}
                  >
                    {tab.icon}
                    {tab.label}
                  </button>
                ))}
              </div>

              <div className="flex-1 overflow-y-auto bg-slate-50/30 p-4">
                {activeDetailTab === 'summary' && (
                  <div className="space-y-3">
                    <div className="grid grid-cols-2 gap-2 lg:grid-cols-7">
                      <div className="rounded-xl border border-slate-100 bg-white p-3 shadow-sm">
                        <p className="mb-0.5 text-[9px] font-pmedium uppercase tracking-widest text-slate-400">Contract Start</p>
                        <p className="text-xs font-pmedium text-slate-900">{selectedTenant.contractStart || selectedTenant.agreementDetails?.startDate || 'N/A'}</p>
                      </div>
                      <div className="rounded-xl border border-slate-100 bg-white p-3 shadow-sm">
                        <p className="mb-0.5 text-[9px] font-pmedium uppercase tracking-widest text-slate-400">Contract End</p>
                        <p className="text-xs font-pmedium text-slate-900">{selectedTenant.contractEnd || selectedTenant.agreementDetails?.endDate || 'N/A'}</p>
                      </div>
                      <div className="rounded-xl border border-slate-100 bg-white p-3 shadow-sm">
                        <p className="mb-0.5 text-[9px] font-pmedium uppercase tracking-widest text-blue-500">Base Credits</p>
                        <p className="text-base font-black text-blue-600">{selectedTenant.packageDetails?.monthlyTotalCredits ?? selectedTenant.creditsTotal ?? selectedTenantBillingDisplay.credits ?? 0}</p>
                      </div>
                      <div className="rounded-xl border border-slate-100 bg-white p-3 shadow-sm">
                        <p className="mb-0.5 text-[9px] font-pmedium uppercase tracking-widest text-violet-500">Purchased</p>
                        <p className="text-base font-black text-violet-600">+{selectedTenantBillingDisplay.purchasedCredits ?? 0}</p>
                      </div>
                      <div className="rounded-xl border border-slate-100 bg-white p-3 shadow-sm">
                        <p className="mb-0.5 text-[9px] font-pmedium uppercase tracking-widest text-emerald-500">Credits Used</p>
                        <p className="text-base font-black text-emerald-600">{selectedTenantBillingDisplay.creditsUsed ?? 0}</p>
                      </div>
                      <div className="rounded-xl border border-slate-100 bg-white p-3 shadow-sm">
                        <p className="mb-0.5 text-[9px] font-pmedium uppercase tracking-widest text-slate-500">Credits Remaining</p>
                        <p className="text-base font-black text-slate-900">{formatInteger(selectedTenantBillingDisplay.creditsRemaining ?? 0)}</p>
                      </div>
                      <div className="rounded-xl border border-slate-100 bg-white p-3 shadow-sm">
                        <p className="mb-0.5 text-[9px] font-pmedium uppercase tracking-widest text-slate-400">Assigned Area</p>
                        <p className="text-xs font-pmedium text-slate-900">{selectedTenantArchitectureSnapshot.primaryFloor || selectedTenant.spaceAssigned?.area || 'Unassigned'}</p>
                      </div>
                    </div>

                    <div className="grid gap-3 lg:grid-cols-2">
                      <div className="rounded-xl border border-slate-100 bg-white p-4 shadow-sm">
                        <h3 className="mb-3 border-b border-slate-100 pb-2 text-xs font-pmedium uppercase tracking-wider text-slate-900">Sales Package Summary</h3>
                        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                          <div><p className="mb-0.5 text-[10px] font-pmedium text-slate-400">Plan Type</p><p className="text-xs font-pmedium text-slate-900">{selectedTenant.packageName || selectedTenant.package || 'N/A'}</p></div>
                          <div><p className="mb-0.5 text-[10px] font-pmedium text-slate-400">Package Name</p><p className="text-xs font-pmedium text-slate-900">{selectedTenant.packageName || selectedTenant.packageDetails?.packageName || selectedTenant.package || 'N/A'}</p></div>
                          <div><p className="mb-0.5 text-[10px] font-pmedium text-slate-400">Location Blocks</p><p className="text-xs font-pmedium text-slate-900">{selectedTenant.packageLocationLabels?.length ? selectedTenant.packageLocationLabels.join(', ') : 'N/A'}</p></div>
                          <div><p className="mb-0.5 text-[10px] font-pmedium text-slate-400">Total Seats</p><p className="text-xs font-pmedium text-slate-900">{formatInteger(selectedTenant.packageDetails?.totalSeats || 0)}</p></div>
                        </div>
                      </div>

                      <div className="rounded-xl border border-slate-100 bg-white p-4 shadow-sm">
                        <h3 className="mb-3 border-b border-slate-100 pb-2 text-xs font-pmedium uppercase tracking-wider text-slate-900">Billing Snapshot</h3>
                        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                          <div><p className="mb-0.5 text-[10px] font-pmedium text-slate-400">Monthly Rent</p><p className="text-xs font-pmedium text-slate-900">{formatCurrency(selectedTenantBillingDisplay.monthlyRent || 0)}</p></div>
                          <div><p className="mb-0.5 text-[10px] font-pmedium text-slate-400">Total Contract Amount</p><p className="text-xs font-pmedium text-slate-900">{formatCurrency(selectedTenantBillingDisplay.totalContractAmount || selectedTenant.packagePrice || 0)}</p></div>
                          <div><p className="mb-0.5 text-[10px] font-pmedium text-slate-400">Security Deposit</p><p className="text-xs font-pmedium text-slate-900">{formatCurrency(selectedTenantBillingDisplay.securityDepositAmount || 0)}</p></div>
                          <div><p className="mb-0.5 text-[10px] font-pmedium text-slate-400">Deposit Status</p><p className="text-xs font-pmedium text-slate-900">{selectedTenant.billingDetails?.securityDepositPaidStatus || 'Pending'}</p></div>
                        </div>
                      </div>
                    </div>

                    <div className="grid gap-3 lg:grid-cols-2">
                      <div className="rounded-xl border border-slate-100 bg-white p-4 shadow-sm">
                        <h3 className="mb-3 border-b border-slate-100 pb-2 text-xs font-pmedium uppercase tracking-wider text-slate-900">Customer Profile</h3>
                        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                          <div><p className="mb-0.5 text-[10px] font-pmedium text-slate-400">Company Name</p><p className="text-xs font-pmedium text-slate-900">{selectedTenant.customerDetails?.clientName || selectedTenant.companyName}</p></div>
                          <div><p className="mb-0.5 text-[10px] font-pmedium text-slate-400">Sector</p><p className="text-xs font-pmedium text-slate-900">{selectedTenant.customerDetails?.sector || selectedTenant.businessType || 'N/A'}</p></div>
                          <div><p className="mb-0.5 text-[10px] font-pmedium text-slate-400">HO Country</p><p className="text-xs font-pmedium text-slate-900">{selectedTenant.customerDetails?.hoCountry || 'N/A'}</p></div>
                          <div><p className="mb-0.5 text-[10px] font-pmedium text-slate-400">HO State</p><p className="text-xs font-pmedium text-slate-900">{selectedTenant.customerDetails?.hoState || 'N/A'}</p></div>
                          <div><p className="mb-0.5 text-[10px] font-pmedium text-slate-400">HO City</p><p className="text-xs font-pmedium text-slate-900">{selectedTenant.customerDetails?.hoCity || 'N/A'}</p></div>
                        </div>
                      </div>

                      <div className="rounded-xl border border-slate-100 bg-white p-4 shadow-sm">
                        <h3 className="mb-3 border-b border-slate-100 pb-2 text-xs font-pmedium uppercase tracking-wider text-slate-900">Manager Assignment</h3>
                        <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
                          <div>
                            <p className="text-[10px] font-pmedium text-slate-400">Current Manager</p>
                            <p className="text-xs font-pmedium text-slate-900">{selectedTenant.contactName || 'No manager assigned'}</p>
                            <p className="text-[10px] text-slate-500">{selectedTenant.email || 'Assign one manager from the employee list below.'}</p>
                          </div>
                          <span className="inline-flex w-max rounded-lg border border-blue-200 bg-blue-50 px-2 py-1 text-[9px] font-pmedium uppercase tracking-wider text-blue-600">
                            {selectedTenant.contactName ? 'Manager Active' : 'Pending Assignment'}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="grid gap-3 lg:grid-cols-2">
                      <div className="rounded-2xl border border-slate-100 bg-white p-6 shadow-sm">
                        <h3 className="mb-4 border-b border-slate-100 pb-2 text-sm font-pmedium uppercase tracking-wider text-slate-900">Company Details</h3>
                        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                          <div><p className="mb-1 text-xs font-pmedium text-slate-400">Building</p><p className="text-sm font-pmedium text-slate-900">{selectedTenant.companyDetails?.buildingName || 'N/A'}</p></div>
                          <div><p className="mb-1 text-xs font-pmedium text-slate-400">Unit No.</p><p className="text-sm font-pmedium text-slate-900">{selectedTenant.companyDetails?.unitNo || 'N/A'}</p></div>
                          <div><p className="mb-1 text-xs font-pmedium text-slate-400">Open Desks</p><p className="text-sm font-pmedium text-slate-900">{selectedTenantBillingDisplay.openDeskCount || selectedTenant.companyDetails?.openDesks || 0}</p></div>
                          <div><p className="mb-1 text-xs font-pmedium text-slate-400">Cabin Desks</p><p className="text-sm font-pmedium text-slate-900">{selectedTenantBillingDisplay.cabinDeskCount || selectedTenant.companyDetails?.cabinDesks || 0}</p></div>
                          <div><p className="mb-1 text-xs font-pmedium text-slate-400">Open Desk Rate</p><p className="text-sm font-pmedium text-slate-900">{formatCurrency(selectedTenantBillingDisplay.ratePerOpenDesk || 0)}</p></div>
                          <div><p className="mb-1 text-xs font-pmedium text-slate-400">Cabin Desk Rate</p><p className="text-sm font-pmedium text-slate-900">{formatCurrency(selectedTenantBillingDisplay.ratePerCabinDesk || 0)}</p></div>
                        </div>
                      </div>

                      <div className="rounded-2xl border border-slate-100 bg-white p-6 shadow-sm">
                        <h3 className="mb-4 border-b border-slate-100 pb-2 text-sm font-pmedium uppercase tracking-wider text-slate-900">Package & Credits</h3>
                        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                          <div><p className="mb-1 text-xs font-pmedium text-slate-400">Plan Type</p><p className="text-sm font-pmedium text-slate-900">{selectedTenant.packageName || selectedTenant.package || 'N/A'}</p></div>
                          <div><p className="mb-1 text-xs font-pmedium text-slate-400">Package Name</p><p className="text-sm font-pmedium text-slate-900">{selectedTenant.packageDetails?.packageName || selectedTenant.packageName || selectedTenant.package || 'N/A'}</p></div>
                          <div><p className="mb-1 text-xs font-pmedium text-slate-400">Monthly Credits</p><p className="text-sm font-pmedium text-slate-900">{selectedTenant.packageDetails?.monthlyTotalCredits || selectedTenant.creditsTotal || 0}</p></div>
                          <div><p className="mb-1 text-xs font-pmedium text-slate-400">Credits / Seat</p><p className="text-sm font-pmedium text-slate-900">{selectedTenant.packageDetails?.creditsPerSeat || 0}</p></div>
                          <div><p className="mb-1 text-xs font-pmedium text-slate-400">Credit Reset</p><p className="text-sm font-pmedium text-slate-900">Monthly</p></div>
                          <div><p className="mb-1 text-xs font-pmedium text-slate-400">Usage Tracking</p><p className="text-sm font-pmedium text-slate-900">Per Booking</p></div>
                        </div>
                      </div>
                    </div>

                    <div className="grid gap-4 lg:grid-cols-2">
                      <div className="rounded-2xl border border-slate-100 bg-white p-6 shadow-sm">
                        <h3 className="mb-4 border-b border-slate-100 pb-2 text-sm font-pmedium uppercase tracking-wider text-slate-900">POC Details</h3>
                        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                          <div><p className="mb-1 text-xs font-pmedium text-slate-400">Local POC Name</p><p className="text-sm font-pmedium text-slate-900">{selectedTenant.pocDetails?.localPocName || 'N/A'}</p></div>
                          <div><p className="mb-1 text-xs font-pmedium text-slate-400">Local POC Email</p><p className="text-sm font-pmedium text-slate-900 break-all">{selectedTenant.pocDetails?.localPocEmail || 'N/A'}</p></div>
                          <div><p className="mb-1 text-xs font-pmedium text-slate-400">Local POC Phone</p><p className="text-sm font-pmedium text-slate-900">{selectedTenant.pocDetails?.localPocPhone || 'N/A'}</p></div>
                          <div><p className="mb-1 text-xs font-pmedium text-slate-400">HO POC Name</p><p className="text-sm font-pmedium text-slate-900">{selectedTenant.pocDetails?.hoPocName || 'N/A'}</p></div>
                          <div><p className="mb-1 text-xs font-pmedium text-slate-400">HO POC Email</p><p className="text-sm font-pmedium text-slate-900 break-all">{selectedTenant.pocDetails?.hoPocEmail || 'N/A'}</p></div>
                          <div><p className="mb-1 text-xs font-pmedium text-slate-400">HO POC Phone</p><p className="text-sm font-pmedium text-slate-900">{selectedTenant.pocDetails?.hoPocPhone || 'N/A'}</p></div>
                        </div>
                      </div>

                      <div className="rounded-2xl border border-slate-100 bg-white p-6 shadow-sm">
                        <h3 className="mb-4 border-b border-slate-100 pb-2 text-sm font-pmedium uppercase tracking-wider text-slate-900">Agreement Details</h3>
                        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                          <div><p className="mb-1 text-xs font-pmedium text-slate-400">Annual Increment</p><p className="text-sm font-pmedium text-slate-900">{formatCurrency(selectedTenantBillingDisplay.annualIncrement || selectedTenant.agreementDetails?.annualIncrement || 0)}</p></div>
                          <div><p className="mb-1 text-xs font-pmedium text-slate-400">Annual Increment Date</p><p className="text-sm font-pmedium text-slate-900">{formatDateLabel(selectedTenant.agreementDetails?.annualIncrementDate)}</p></div>
                          <div><p className="mb-1 text-xs font-pmedium text-slate-400">Meeting Credits</p><p className="text-sm font-pmedium text-slate-900">{selectedTenant.packageDetails?.monthlyTotalCredits || 0}</p></div>
                          <div><p className="mb-1 text-xs font-pmedium text-slate-400">Lock-in Period</p><p className="text-sm font-pmedium text-slate-900">{selectedTenant.agreementDetails?.lockInPeriod || selectedTenant.contractDurationMonths || 0} Months</p></div>
                          <div><p className="mb-1 text-xs font-pmedium text-slate-400">Status</p><p className="text-sm font-pmedium text-slate-900">{selectedTenant.status}</p></div>
                        </div>
                      </div>
                    </div>

                    <div className="rounded-xl border border-slate-100 bg-white p-4 shadow-sm">
                      <div className="mb-3 flex flex-col gap-2 border-b border-slate-100 pb-2 lg:flex-row lg:items-end lg:justify-between">
                        <h3 className="text-xs font-pmedium uppercase tracking-wider text-slate-900">Agreement Documents</h3>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <label className="cursor-pointer rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-[10px] font-pmedium uppercase tracking-widest text-slate-700 transition-all hover:border-blue-200 hover:bg-blue-50 hover:text-blue-600">
                            Choose File(s)
                            <input type="file" multiple accept=".pdf,.doc,.docx,image/png,image/jpeg,image/jpg" className="hidden" onChange={handleAgreementFilesChange} />
                          </label>
                          <button type="button" onClick={handleUploadAgreementDocuments} disabled={!agreementFiles.length || isAgreementUploading}
                            className="rounded-xl bg-blue-600 px-3 py-1.5 text-[10px] font-pmedium uppercase tracking-widest text-white transition-all hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
                          >{isAgreementUploading ? 'Uploading...' : 'Upload'}</button>
                        </div>
                      </div>
                      {agreementFiles.length > 0 && (
                        <p className="mb-3 text-[9px] font-pmedium uppercase tracking-widest text-blue-600">Selected {agreementFiles.length} file{agreementFiles.length > 1 ? 's' : ''}</p>
                      )}
                      {(selectedTenant.agreementDocuments || []).length > 0 ? (
                        <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
                          {(selectedTenant.agreementDocuments || []).map((document) => (
                            <a key={`${document.publicId || document.url || document.name}`} href={document.url} target="_blank" rel="noreferrer"
                              className="rounded-xl border border-slate-200 bg-slate-50 p-3 transition-all hover:border-blue-200 hover:bg-blue-50/50"
                            >
                              <div className="flex items-start gap-2">
                                <div className="rounded-xl bg-blue-50 p-1.5 text-blue-600"><FileText size={14} /></div>
                                <div className="min-w-0 flex-1">
                                  <p className="truncate text-xs font-pmedium text-slate-900">{document.name}</p>
                                  <p className="mt-0.5 text-[9px] font-pmedium uppercase tracking-widest text-slate-400">{document.type || 'document'}{document.size ? ` | ${document.size}` : ''}</p>
                                </div>
                              </div>
                            </a>
                          ))}
                        </div>
                      ) : (
                        <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-4 text-center text-xs font-pmedium text-slate-400">No agreement documents uploaded yet.</div>
                      )}
                    </div>

                    <div className="flex gap-2 pt-2">
                      <span className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-[10px] font-pmedium text-slate-500">Contract details are view-only for administration.</span>
                    </div>
                  </div>
                )}

                {activeDetailTab === 'employees' && (
                  <div className="space-y-3">
                    <div className="mb-2 flex items-center justify-between">
                      <h3 className="text-xs font-pmedium uppercase tracking-wider text-slate-900">Managed Employees</h3>
                      <button onClick={() => setEmployeeModalOpen(true)} className="flex items-center gap-1.5 rounded-lg bg-blue-50 px-3 py-1.5 text-[10px] font-pmedium text-blue-600 transition-all hover:bg-blue-100">
                        <Plus size={12} /> Add Employee
                      </button>
                    </div>

                    <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3">
                      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <p className="text-[9px] font-pmedium uppercase tracking-widest text-slate-500">Employee Directory</p>
                          <p className="mt-0.5 text-xs font-pmedium text-slate-900">{normalizeTenantEmployees(selectedTenant.employees, selectedTenant.managerEmployeeId).length} managed {normalizeTenantEmployees(selectedTenant.employees, selectedTenant.managerEmployeeId).length === 1 ? 'employee' : 'employees'}</p>
                        </div>
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-blue-100 bg-white px-2 py-0.5 text-[9px] font-pmedium uppercase tracking-widest text-blue-600"><Users size={11} /> Active roster</span>
                      </div>

                      {normalizeTenantEmployees(selectedTenant.employees, selectedTenant.managerEmployeeId).length > 0 ? (
                        <div className="grid gap-2">
                          {normalizeTenantEmployees(selectedTenant.employees, selectedTenant.managerEmployeeId).map((employee) => {
                            const statusMeta = getTenantEmployeeStatusMeta(employee);
                            const isManager = employee.role === 'Manager';
                            return (
                              <div key={employee.id || employee.email || employee.name} className="rounded-xl border border-slate-200 bg-white p-3 shadow-sm transition-all hover:border-blue-200 hover:shadow-md">
                                <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                                  <div className="flex min-w-0 items-start gap-2">
                                    <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-xs font-black ${isManager ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-600'}`}>
                                      {getEmployeeInitials(employee)}
                                    </div>
                                    <div className="min-w-0">
                                      <div className="flex flex-wrap items-center gap-1.5">
                                        <h4 className="text-xs font-black text-slate-950">{buildEmployeeName(employee)}</h4>
                                        <span className={`inline-flex rounded-full px-2 py-0.5 text-[9px] font-pmedium uppercase tracking-wider ${isManager ? 'bg-blue-50 text-blue-700' : 'bg-slate-100 text-slate-600'}`}>{employee.role || 'Employee'}</span>
                                        <span className={`inline-flex rounded-full border px-2 py-0.5 text-[9px] font-pmedium uppercase tracking-wider ${statusMeta.className}`}>{statusMeta.label}</span>
                                      </div>
                                      <div className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-[10px] font-pmedium text-slate-500">
                                        <span className="inline-flex items-center gap-1"><Mail size={11} /> {employee.email || 'No email'}</span>
                                        {employee.phone && <span className="inline-flex items-center gap-1"><Phone size={11} /> {employee.phone}</span>}
                                        <span className="inline-flex items-center gap-1"><Briefcase size={11} /> {employee.designation || 'No designation'}</span>
                                      </div>
                                    </div>
                                  </div>

                                  <div className="flex flex-wrap justify-start gap-1.5 lg:justify-end">
                                    <button onClick={() => setSelectedEmployee(employee)} className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-[9px] font-pmedium uppercase tracking-wider text-slate-600 transition-colors hover:border-blue-200 hover:bg-blue-50 hover:text-blue-700">View Profile</button>
                                    {employee.status === 'Active' && !isManager && (
                                      <button onClick={() => handleAssignManager(employee.id)} data-readonly-write className="rounded-lg border border-blue-200 bg-blue-50 px-2 py-1.5 text-[9px] font-pmedium uppercase tracking-wider text-blue-700 transition-colors hover:bg-blue-100">Set Manager</button>
                                    )}
                                    {employee.status === 'Active' && isManager && (
                                      <span className="inline-flex items-center rounded-lg border border-blue-200 bg-blue-50 px-2 py-1.5 text-[9px] font-pmedium uppercase tracking-wider text-blue-700">Current Manager</span>
                                    )}
                                    {employee.status === 'Active' && (
                                      <button onClick={() => handleDeactivateEmployee(employee.id)} data-readonly-write className="rounded-lg border border-red-200 bg-red-50 px-2 py-1.5 text-[9px] font-pmedium uppercase tracking-wider text-red-600 transition-colors hover:bg-red-100 hover:text-red-700">Deactivate</button>
                                    )}
                                  </div>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      ) : (
                        <div className="rounded-xl border border-dashed border-slate-300 bg-white px-3 py-8 text-center">
                          <Users className="mx-auto mb-2 text-slate-300" size={24} />
                          <p className="text-xs font-pmedium text-slate-500">No employees found for this tenant company.</p>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {activeDetailTab === 'credits' && (
                  <div className="space-y-3">
                    <div className="grid grid-cols-1 gap-2 md:grid-cols-4">
                      <div className="rounded-xl border border-slate-200 bg-white p-3"><p className="text-[9px] font-black uppercase text-slate-500">Base Allocated</p><p className="text-base font-black text-slate-900">{selectedTenant.packageDetails?.monthlyTotalCredits ?? selectedTenant.creditsTotal ?? selectedTenantBillingDisplay.credits ?? 0}</p></div>
                      <div className="rounded-xl border border-slate-200 bg-white p-3"><p className="text-[9px] font-black uppercase text-violet-500">Purchased Add-ons</p><p className="text-base font-black text-violet-600">+{selectedTenantBillingDisplay.purchasedCredits ?? 0}</p></div>
                      <div className="rounded-xl border border-slate-200 bg-white p-3"><p className="text-[9px] font-black uppercase text-blue-500">Credits Used</p><p className="text-base font-black text-blue-600">{selectedTenantBillingDisplay.creditsUsed ?? 0}</p></div>
                      <div className="rounded-xl border border-slate-200 bg-white p-3"><p className="text-[9px] font-black uppercase text-green-500">Remaining Balance</p><p className="text-base font-black text-green-600">{formatInteger(Math.max(0, (selectedTenantBillingDisplay.credits ?? 0) + (selectedTenantBillingDisplay.purchasedCredits ?? 0) - (selectedTenantBillingDisplay.creditsUsed ?? 0)))}</p></div>
                    </div>

                    {Array.isArray(selectedTenant.creditHistory) && selectedTenant.creditHistory.length > 0 && (
                      <div className="rounded-xl border border-blue-100 bg-blue-50/70 p-3 shadow-sm">
                        <div className="flex items-center justify-between gap-2">
                          <div>
                            <p className="text-[9px] font-pmedium uppercase tracking-widest text-blue-500">Latest Credit Entry</p>
                            <h4 className="mt-0.5 text-sm font-black text-blue-950">{selectedTenant.creditHistory[0]?.roomName || selectedTenant.creditHistory[0]?.resource || selectedTenant.creditHistory[0]?.type || 'Meeting Room Booking'}</h4>
                          </div>
                          <span className="rounded-full border border-blue-200 bg-white px-2 py-0.5 text-[9px] font-pmedium uppercase tracking-widest text-blue-700">{selectedTenant.creditHistory[0]?.bookingCode || 'No code'}</span>
                        </div>
                        <div className="mt-2 grid gap-2 md:grid-cols-4 text-[10px] font-pmedium text-blue-900">
                          <div className="rounded-xl bg-white px-2 py-1.5 border border-blue-100">Scheduled Date: {selectedTenant.creditHistory[0]?.scheduledDate || selectedTenant.creditHistory[0]?.date || '—'}</div>
                          <div className="rounded-xl bg-white px-2 py-1.5 border border-blue-100">Booked By: {selectedTenant.creditHistory[0]?.bookedBy || '—'}</div>
                          <div className="rounded-xl bg-white px-2 py-1.5 border border-blue-100">Schedule: {selectedTenant.creditHistory[0]?.startTime || '—'} - {selectedTenant.creditHistory[0]?.endTime || '—'}</div>
                          <div className="rounded-xl bg-white px-2 py-1.5 border border-blue-100">Location: {selectedTenant.creditHistory[0]?.location || '—'}{selectedTenant.creditHistory[0]?.wing ? ` • Wing ${selectedTenant.creditHistory[0]?.wing}` : ''}</div>
                          <div className="rounded-xl bg-white px-2 py-1.5 border border-blue-100">Credits: {selectedTenant.creditHistory[0]?.credited || selectedTenant.creditHistory[0]?.debited || 0}</div>
                        </div>
                      </div>
                    )}

                    {Array.isArray(selectedTenant.creditHistory) && selectedTenant.creditHistory.length > 0 ? (
                      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
                        <table className="w-full text-left">
                          <thead className="border-b border-slate-200 bg-slate-50 text-[9px] font-pmedium uppercase text-slate-500">
                            <tr>
                              <th className="px-3 py-2">Booked On</th>
                              <th className="px-3 py-2">Booking / Room</th>
                              <th className="px-3 py-2">Scheduled For</th>
                              <th className="px-3 py-2">Location / Wing</th>
                              <th className="px-3 py-2">Status</th>
                              <th className="px-3 py-2 text-right">Credits</th>
                              <th className="px-3 py-2 text-right">Remaining</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {selectedTenant.creditHistory.map((history) => (
                              <tr key={history.id}>
                                <td className="px-3 py-2 text-[10px] font-pmedium text-slate-500">{history.date}</td>
                                <td className="px-3 py-2">
                                  <p className="text-xs font-pmedium text-slate-900">{history.roomName || history.resource || history.type}</p>
                                  <p className="text-[10px] text-slate-500">{history.bookingCode || history.type}</p>
                                  <p className="text-[10px] text-slate-400">{history.resource ? `Resource: ${history.resource}` : 'Meeting room credit entry'}</p>
                                </td>
                                <td className="px-3 py-2 text-[10px] font-pmedium text-slate-600">
                                  <p className="font-pmedium text-slate-800">{history.scheduledDate || history.date || '—'}</p>
                                  <p className="font-pmedium text-slate-800">{history.startTime || '—'} - {history.endTime || '—'}</p>
                                  <p className="text-[10px] text-slate-500">{history.bookedBy || '—'}</p>
                                </td>
                                <td className="px-3 py-2 text-[10px] font-pmedium text-slate-600">{history.location || '—'}{history.wing ? ` • Wing ${history.wing}` : ''}</td>
                                <td className="px-3 py-2">
                                  <span className={`inline-flex rounded-full border px-2 py-0.5 text-[8px] font-pmedium uppercase tracking-widest ${history.status === 'Active' || history.status === 'Completed' ? 'border-emerald-200 bg-emerald-50 text-emerald-700' : history.status === 'Cancelled' ? 'border-red-200 bg-red-50 text-red-700' : 'border-amber-200 bg-amber-50 text-amber-700'}`}>{history.status || 'Booked'}</span>
                                </td>
                                <td className={`px-3 py-2 text-right text-xs font-black ${Number(history.credited || 0) > 0 ? 'text-emerald-600' : 'text-red-500'}`}>{Number(history.credited || 0) > 0 ? `+${history.credited}` : history.credited || history.debited || 0}</td>
                                <td className="px-3 py-2 text-right text-xs font-black text-emerald-600">{formatInteger(history.remainingCredits ?? selectedTenantBillingDisplay.creditsRemaining ?? 0)}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    ) : (
                      <div className="rounded-xl border border-dashed border-slate-200 bg-white px-3 py-8 text-center"><p className="text-xs font-pmedium text-slate-500">No credit usage recorded yet.</p></div>
                    )}
                  </div>
                )}

                {activeDetailTab === 'space' && (
                  <div className="space-y-3">
                    <h3 className="mb-1 text-xs font-pmedium uppercase tracking-wider text-slate-900">Tenant Occupied Area</h3>
                    <div className="grid grid-cols-1 gap-2 md:grid-cols-4">
                      <div className="flex flex-col items-center justify-center rounded-xl border border-slate-100 bg-white p-4 text-center shadow-sm">
                        <MapPin className="mb-1 text-amber-500" size={18} />
                        <p className="px-2 text-xs font-pmedium text-slate-900">{selectedTenantArchitectureSnapshot.primaryFloor || selectedTenant.spaceAssigned?.area || 'Unassigned'}</p>
                        <p className="mt-0.5 text-[9px] font-pmedium uppercase tracking-widest text-slate-500">Area</p>
                      </div>
                      <div className="flex flex-col items-center justify-center rounded-xl border border-slate-100 bg-white p-4 text-center shadow-sm">
                        <LayoutGrid className="mb-1 text-blue-500" size={18} />
                        <p className="text-2xl font-black text-slate-900">{selectedTenantBillingDisplay.openDeskCount ?? selectedTenant.spaceAssigned?.openDesks ?? 0}</p>
                        <p className="mt-0.5 text-[9px] font-pmedium uppercase tracking-widest text-slate-500">Open Desks</p>
                      </div>
                      <div className="flex flex-col items-center justify-center rounded-xl border border-slate-100 bg-white p-4 text-center shadow-sm">
                        <Building2 className="mb-1 text-purple-500" size={18} />
                        <p className="text-2xl font-black text-slate-900">{selectedTenantBillingDisplay.cabinDeskCount ?? selectedTenant.spaceAssigned?.cabinDesks ?? 0}</p>
                        <p className="mt-0.5 text-[9px] font-pmedium uppercase tracking-widest text-slate-500">Cabin Desks</p>
                      </div>
                      <div className="flex flex-col items-center justify-center rounded-xl border border-slate-100 bg-white p-4 text-center shadow-sm">
                        <Users className="mb-1 text-sky-500" size={18} />
                        <p className="text-2xl font-black text-slate-900">{selectedTenantBillingDisplay.totalSeats ?? selectedTenant.spaceAssigned?.totalSeats ?? 0}</p>
                        <p className="mt-0.5 text-[9px] font-pmedium uppercase tracking-widest text-slate-500">Total Seats</p>
                      </div>
                    </div>

                    <div className="grid gap-3 md:grid-cols-2">
                      <div className="rounded-xl border border-slate-100 bg-white p-4 shadow-sm">
                        <h3 className="mb-3 border-b border-slate-100 pb-2 text-xs font-pmedium uppercase tracking-wider text-slate-900">Assigned Space Breakdown</h3>
                        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                          <div><p className="mb-0.5 text-[10px] font-pmedium text-slate-400">Assigned Floor</p><p className="text-xs font-pmedium text-slate-900">{selectedTenantArchitectureSnapshot.primaryFloor || 'N/A'}</p></div>
                          <div>
                            <p className="mb-0.5 text-[10px] font-pmedium text-slate-400">Assigned Seats</p>
                            <div className="mt-0.5 flex flex-wrap gap-1.5">
                              {(selectedTenantSeatLabels.length > 0 ? selectedTenantSeatLabels : selectedTenantArchitectureSnapshot.assignedResources.map((r) => r.name || r.resourceCode || r.id).filter(Boolean)).length > 0 ? (selectedTenantSeatLabels.length > 0 ? selectedTenantSeatLabels : selectedTenantArchitectureSnapshot.assignedResources.map((r) => r.name || r.resourceCode || r.id).filter(Boolean)).map((seat) => (
                                <span key={seat} className="inline-flex rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 text-[9px] font-pmedium uppercase tracking-widest text-slate-700">{seat}</span>
                              )) : (
                                <span className="text-xs font-pmedium text-slate-300">N/A</span>
                              )}
                            </div>
                          </div>
                        </div>
                      </div>

                      <div className="rounded-xl border border-slate-100 bg-white p-4 shadow-sm">
                        <h3 className="mb-3 border-b border-slate-100 pb-2 text-xs font-pmedium uppercase tracking-wider text-slate-900">Location Labels</h3>
                        <div className="flex flex-wrap gap-1.5">
                          {Array.isArray(selectedTenant.packageLocationLabels) && selectedTenant.packageLocationLabels.length > 0 ? selectedTenant.packageLocationLabels.map((label) => (
                            <span key={label} className="inline-flex rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 text-[9px] font-pmedium uppercase tracking-widest text-slate-600">{label}</span>
                          )) : (
                            <span className="text-xs font-pmedium text-slate-400">No assigned location labels.</span>
                          )}
                        </div>
                      </div>
                    </div>

                    {selectedTenantArchitectureSnapshot.assignedResources.length > 0 && (
                      <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                        <h3 className="mb-3 text-[9px] font-pmedium uppercase tracking-widest text-slate-500">Assigned Seats by Area</h3>
                        <div className="space-y-3">
                          {selectedTenantArchitectureSnapshot.assignedAreaGroups.map((group) => (
                            <div key={`${group.label}-${group.floor}-${group.wing}`} className="rounded-xl border border-orange-100 bg-orange-50/50 p-2.5">
                              <div className="flex items-center justify-between gap-3">
                                <p className="text-[9px] font-pmedium uppercase tracking-widest text-orange-600">{group.label}</p>
                                <span className="rounded-full bg-white px-2 py-0.5 text-[9px] font-pmedium uppercase tracking-widest text-orange-700 shadow-sm">
                                  {formatInteger(group.seats.length || selectedTenantSeatLabels.length || selectedTenantBillingDisplay.totalSeats || 0)} seats
                                </span>
                              </div>
                              <div className="mt-2 flex flex-wrap gap-1.5">
                                {(group.seats.length > 0 ? group.seats.map((r) => r.name || r.resourceCode || r.id).filter(Boolean) : selectedTenantSeatLabels).map((seatLabel) => (
                                  <span key={seatLabel} className="rounded-lg border border-orange-200 bg-white px-2.5 py-1 text-[10px] font-pmedium text-orange-800 shadow-sm">{seatLabel}</span>
                                ))}
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {employeeModalOpen && (
                <div className="fixed inset-0 z-[99999] flex items-center justify-center bg-[#0F172A]/40 backdrop-blur-sm">
                  <div className="bg-white rounded-2xl w-full max-w-md shadow-2xl overflow-hidden border border-white/70">
                    <div className="flex items-center justify-between p-4 border-b border-slate-100">
                      <h3 className="text-sm font-black text-slate-900">Add Employee</h3>
                      <button onClick={() => { setEmployeeModalOpen(false); setEmployeeForm({ name: '', email: '', phone: '', designation: '', role: '' }); }} className="w-7 h-7 bg-slate-100 rounded-lg flex items-center justify-center text-slate-400 hover:text-red-500 transition-colors"><X size={14}/></button>
                    </div>
                    <form onSubmit={handleAddEmployee} className="p-4 space-y-4">
                      <div>
                        <label className="text-[10px] font-pmedium text-slate-500 uppercase tracking-widest">Name *</label>
                        <input type="text" value={employeeForm.name} onChange={(e) => setEmployeeForm({ ...employeeForm, name: e.target.value })} required
                          className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-pmedium text-slate-900 placeholder-slate-400 focus:border-blue-300 focus:outline-none focus:ring-2 focus:ring-blue-100" placeholder="Employee name" />
                      </div>
                      <div>
                        <label className="text-[10px] font-pmedium text-slate-500 uppercase tracking-widest">Email *</label>
                        <input type="email" value={employeeForm.email} onChange={(e) => setEmployeeForm({ ...employeeForm, email: e.target.value })} required
                          className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-pmedium text-slate-900 placeholder-slate-400 focus:border-blue-300 focus:outline-none focus:ring-2 focus:ring-blue-100" placeholder="employee@company.com" />
                      </div>
                      <div>
                        <label className="text-[10px] font-pmedium text-slate-500 uppercase tracking-widest">Phone *</label>
                        <input type="tel" value={employeeForm.phone} onChange={(e) => setEmployeeForm({ ...employeeForm, phone: e.target.value })} required
                          className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-pmedium text-slate-900 placeholder-slate-400 focus:border-blue-300 focus:outline-none focus:ring-2 focus:ring-blue-100" placeholder="Phone number" />
                      </div>
                      <div>
                        <label className="text-[10px] font-pmedium text-slate-500 uppercase tracking-widest">Designation *</label>
                        <input type="text" value={employeeForm.designation} onChange={(e) => setEmployeeForm({ ...employeeForm, designation: e.target.value })} required
                          className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-pmedium text-slate-900 placeholder-slate-400 focus:border-blue-300 focus:outline-none focus:ring-2 focus:ring-blue-100" placeholder="Designation" />
                      </div>
                      <div>
                        <label className="text-[10px] font-pmedium text-slate-500 uppercase tracking-widest">Role *</label>
                        <select value={employeeForm.role} onChange={(e) => setEmployeeForm({ ...employeeForm, role: e.target.value })} required
                          className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-pmedium text-slate-900 focus:border-blue-300 focus:outline-none focus:ring-2 focus:ring-blue-100">
                          <option value="" disabled>Select role</option>
                          <option value="Manager" disabled={selectedTenantHasManager}>Manager{selectedTenantHasManager ? ' (Already assigned)' : ''}</option>
                          <option value="Employee">Employee</option>
                        </select>
                        {selectedTenantHasManager && <p className="mt-1.5 text-[10px] font-pmedium text-slate-500">Use Change Manager from the tenant detail page to assign a different manager.</p>}
                      </div>
                      <div className="flex justify-end gap-2 pt-2">
                        <button type="button" onClick={() => { setEmployeeModalOpen(false); setEmployeeForm({ name: '', email: '', phone: '', designation: '', role: '' }); }}
                          className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-[10px] font-pmedium text-slate-600 transition-all hover:bg-slate-50">Cancel</button>
                        <button data-readonly-write type="submit" disabled={isSaving}
                          className="flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-[10px] font-pmedium uppercase tracking-widest text-white transition-all hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60">
                          {isSaving && <Loader2 size={14} className="animate-spin" />}
                          {isSaving ? 'Adding...' : 'Add Employee'}
                        </button>
                      </div>
                    </form>
                  </div>
                </div>
              )}

              {selectedEmployee && (
                <div className="fixed inset-0 z-[99999] flex items-center justify-center bg-slate-900/35 p-4 backdrop-blur-md">
                  <div className="w-full max-w-lg overflow-hidden rounded-2xl bg-white shadow-2xl">
                    <div className="flex items-start justify-between border-b border-slate-100 bg-slate-50/70 p-4">
                      <div>
                        <p className="text-[9px] font-pmedium uppercase tracking-widest text-slate-400">Employee Profile</p>
                        <h3 className="mt-0.5 text-xl font-black text-slate-900">{selectedEmployee.name}</h3>
                        <p className="mt-0.5 text-xs font-pmedium text-slate-500">{selectedEmployee.designation || 'Tenant Employee'}</p>
                      </div>
                      <button onClick={() => { setSelectedEmployee(null); setEditingEmployee(null); }} className="rounded-xl border border-slate-200 bg-white p-1.5 text-slate-400 transition-colors hover:bg-slate-100"><X size={16} /></button>
                    </div>

                    <div className="grid gap-3 p-4 md:grid-cols-2">
                      <div className="rounded-xl border border-slate-100 bg-slate-50 p-3"><p className="text-[9px] font-pmedium uppercase tracking-widest text-slate-400">Email</p><p className="mt-0.5 break-all text-xs font-pmedium text-slate-900">{selectedEmployee.email}</p></div>
                      <div className="rounded-xl border border-slate-100 bg-slate-50 p-3"><p className="text-[9px] font-pmedium uppercase tracking-widest text-slate-400">Role</p><p className="mt-0.5 text-xs font-pmedium text-slate-900">{selectedEmployee.role || 'Employee'}</p></div>
                      <div className="rounded-xl border border-slate-100 bg-slate-50 p-3"><p className="text-[9px] font-pmedium uppercase tracking-widest text-slate-400">Account Status</p><p className="mt-0.5 text-xs font-pmedium text-slate-900">{getTenantEmployeeStatusMeta(selectedEmployee).label}</p></div>
                      <div className="rounded-xl border border-slate-100 bg-slate-50 p-3"><p className="text-[9px] font-pmedium uppercase tracking-widest text-slate-400">Current Access</p><p className="mt-0.5 text-xs font-pmedium text-slate-900">{selectedEmployee.status || 'Active'}</p></div>
                      <div className="rounded-xl border border-slate-100 bg-slate-50 p-3"><p className="text-[9px] font-pmedium uppercase tracking-widest text-slate-400">Invited At</p><p className="mt-0.5 text-xs font-pmedium text-slate-900">{formatDateTimeLabel(selectedEmployee.invitedAt || selectedEmployee.inviteSentAt) || 'N/A'}</p></div>
                      <div className="rounded-xl border border-slate-100 bg-slate-50 p-3"><p className="text-[9px] font-pmedium uppercase tracking-widest text-slate-400">Registered At</p><p className="mt-0.5 text-xs font-pmedium text-slate-900">{formatDateTimeLabel(selectedEmployee.registeredAt) || 'N/A'}</p></div>
                      <div className="rounded-xl border border-slate-100 bg-slate-50 p-3"><p className="text-[9px] font-pmedium uppercase tracking-widest text-slate-400">Last Login</p><p className="mt-0.5 text-xs font-pmedium text-slate-900">{formatDateTimeLabel(selectedEmployee.lastLoginAt) || 'Never'}</p></div>
                      <div className="rounded-xl border border-slate-100 bg-slate-50 p-3"><p className="text-[9px] font-pmedium uppercase tracking-widest text-slate-400">Tenant Link</p><p className="mt-0.5 text-xs font-pmedium text-slate-900">{selectedEmployee.tenantCompanyName || selectedTenant?.companyName || 'Tenant Company'}</p></div>
                    </div>

                    <div className="flex items-center justify-end gap-2 border-t border-slate-100 bg-white p-4">
                      <button onClick={() => { setEditingEmployee(selectedEmployee); setEmployeeEditForm({ name: selectedEmployee?.name || '', phone: selectedEmployee?.phone || '', designation: selectedEmployee?.designation || '', role: selectedEmployee?.role || 'Employee' }); }} className="rounded-xl border border-blue-200 bg-blue-50 px-3 py-1.5 text-[10px] font-pmedium uppercase tracking-widest text-blue-600 transition-all hover:bg-blue-100">Edit</button>
                      <button onClick={() => { if (selectedEmployee?.status === 'Active') handleDeactivateEmployee(selectedEmployee.id); }}
                        disabled={selectedEmployee?.status !== 'Active'}
                        data-readonly-write
                        className="rounded-xl border border-red-200 bg-red-50 px-3 py-1.5 text-[10px] font-pmedium uppercase tracking-widest text-red-600 transition-all hover:bg-red-100 disabled:cursor-not-allowed disabled:opacity-50"
                      >Deactivate</button>
                      <button onClick={() => handleDeleteEmployee(selectedEmployee.id)} data-readonly-write className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-1.5 text-[10px] font-pmedium uppercase tracking-widest text-amber-700 transition-all hover:bg-amber-100">Delete</button>
                      <button onClick={() => { setSelectedEmployee(null); setEditingEmployee(null); }} className="rounded-xl bg-slate-900 px-3 py-1.5 text-[10px] font-pmedium uppercase tracking-widest text-white transition-all hover:bg-slate-800">Close</button>
                    </div>
                  </div>
                </div>
              )}

              {editingEmployee && (
                <div className="fixed inset-0 z-[99999] flex items-center justify-center bg-slate-900/35 p-4 backdrop-blur-md">
                  <div className="w-full max-w-md overflow-hidden rounded-3xl bg-white shadow-2xl">
                    <div className="flex items-center justify-between border-b border-slate-100 p-5">
                      <h3 className="text-lg font-black text-slate-900">Edit Employee</h3>
                      <button onClick={() => { setEditingEmployee(null); setEmployeeEditForm({ name: '', phone: '', designation: '', role: 'Employee' }); }} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"><X size={18} /></button>
                    </div>
                    <form onSubmit={handleEmployeeEditSave} className="space-y-4 p-6">
                      <div>
                        <label className="mb-1.5 block text-[10px] font-pmedium uppercase tracking-wider text-slate-500">Full Name</label>
                        <input required type="text" className="w-full rounded-xl border border-slate-200 bg-slate-50 p-2.5 text-sm font-pmedium outline-none" value={employeeEditForm.name} onChange={(e) => setEmployeeEditForm({ ...employeeEditForm, name: e.target.value })} />
                      </div>
                      <div>
                        <label className="mb-1.5 block text-[10px] font-pmedium uppercase tracking-wider text-slate-500">Phone (Optional)</label>
                        <input type="text" className="w-full rounded-xl border border-slate-200 bg-slate-50 p-2.5 text-sm font-pmedium outline-none" value={employeeEditForm.phone} onChange={(e) => setEmployeeEditForm({ ...employeeEditForm, phone: e.target.value })} />
                      </div>
                      <div>
                        <label className="mb-1.5 block text-[10px] font-pmedium uppercase tracking-wider text-slate-500">Designation</label>
                        <input type="text" className="w-full rounded-xl border border-slate-200 bg-slate-50 p-2.5 text-sm font-pmedium outline-none" value={employeeEditForm.designation} onChange={(e) => setEmployeeEditForm({ ...employeeEditForm, designation: e.target.value })} />
                      </div>
                      <div>
                        <label className="mb-1.5 block text-[10px] font-pmedium uppercase tracking-wider text-slate-500">Tenant Role</label>
                        <select className="w-full rounded-xl border border-slate-200 bg-slate-50 p-2.5 text-sm font-pmedium outline-none" value={employeeEditForm.role} onChange={(e) => setEmployeeEditForm({ ...employeeEditForm, role: e.target.value })}>
                          <option value="Employee">Employee</option>
                          <option value="Manager">Manager</option>
                        </select>
                      </div>
                      <button data-readonly-write type="submit" disabled={isSaving} className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 py-3 text-sm font-pmedium text-white transition-all hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60">
                        {isSaving ? <><Loader2 size={16} className="animate-spin" /> Saving...</> : <><Save size={16} /> Save Employee</>}
                      </button>
                    </form>
                  </div>
                </div>
              )}
            </div>
          </div>
        */}
        </PageFrame>
      </div>

      <ExportReportModal
        isOpen={showExportModal}
        onClose={() => setShowExportModal(false)}
        title="Export Tenant Companies"
        subtitle="Select format and date range to export."
        department="Sales"
        category="Other"
        sourceRef="sales-tenant-companies"
        reportTitle="Sales Tenant Companies"
        defaultDataWindow="Custom"
        onExport={handleExportCompaniesReport}
      />
    </>
  );
}
