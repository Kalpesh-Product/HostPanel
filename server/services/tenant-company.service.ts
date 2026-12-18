// @ts-nocheck
import crypto from "crypto";
import mongoose from "mongoose";
import { TenantCompany } from "../models/TenantCompany.js";
import { PlansPricing } from "../models/PlansPricing.js";
import HostUser from "../models/HostUser.js";
import WorkspaceMember from "../models/WorkspaceMember.js";
import Workspace from "../models/Workspace.js";
import { uploadFileToS3 } from "../config/s3config.js";
import { resolveFrontendBaseUrl } from "../utils/frontendUrl.js";
import Department from "../models/Department.js";
import TenantEmployee from "../models/TenantEmployee.js";
import TenantCreditRequest from "../models/TenantCreditRequest.js";
import TenantCreditLedger from "../models/TenantCreditLedger.js";
import TenantAgreementDocument from "../models/TenantAgreementDocument.js";
import { Resource } from "../models/Resource.js";
import { ResourceSeat } from "../models/ResourceSeat.js";
import VisitorLog from "../models/VisitorLog.js";
import { createNotification } from "../utils/notify.js";
import { parseFiscalYearRange } from "../utils/fiscalYear.js";
import { getAccessibleWorkspaceIds } from "../utils/resolveMembership.js";

const isFounderRole = (role) => {
  const r = String(role || "").trim().toLowerCase().replace(/[\s-]+/g, "_");
  return r === "owner" || r === "founder" || r === "super_admin" || r === "superadmin";
};

// Resolves which workspace(s) a tenant-companies list should run against: the
// caller's own active unit (default), one specific other unit they belong to,
// or every unit they belong to (unitScope=all) — the last two only for a
// founder/super-admin, same rule as assetController/inventoryController.
async function resolveTenantCompanyScopeIds(access, unitScope) {
  if (!unitScope || unitScope === "current" || !isFounderRole(access.role)) {
    return [access.workspaceId];
  }
  const accessibleWorkspaceIds = await getAccessibleWorkspaceIds(access.user._id);
  if (unitScope === "all") {
    return accessibleWorkspaceIds.length ? accessibleWorkspaceIds : [access.workspaceId];
  }
  return accessibleWorkspaceIds.includes(String(unitScope)) ? [unitScope] : [access.workspaceId];
}
import TenantRent from "../models/TenantRent.js";
import {
  ensureCurrentMonthRentRecordForCompany,
  formatTenantRentRecord,
  resolveTenantMonthlyRent,
  getRentPaymentWindow,
} from "./tenantRentService.js";
import { reconcileTenantSeatAssignments, releaseAllSeatsForTenant } from "./resourceSeatService.js";

const TENANT_COMPANIES_SALES_MODULE = "tenant-companies-sales";
const TENANT_COMPANIES_ADMIN_MODULE = "tenant-companies-admin";
const ADMIN_ROLES = new Set(["owner", "super_admin", "founder"]);

function toId(value) {
  return value ? String(value) : "";
}

function normalizeText(value = "") {
  return String(value || "").trim();
}

function escapeRegex(value = "") {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function combineFilters(...filters) {
  const valid = filters.filter(Boolean);
  if (valid.length === 0) return {};
  if (valid.length === 1) return valid[0];
  return { $and: valid };
}

// Mirrors deriveTenantStatus()'s day-boundary logic as a query condition, so
// server-side status filtering/counting stays consistent with the status the
// API actually returns (which is always derived fresh from contractEnd, not
// read off the possibly-stale stored `status` field).
function buildTenantStatusFilter(status, now = new Date()) {
  const soon = new Date(now.getTime() + 30 * 86400000);
  // "Inactive" is a manual override that wins over the date-derived status
  // (see formatTenantCompany) — a company deactivated early (post lock-in,
  // before its contractEnd) or left Inactive after expiring must not also
  // count as Active/Expiring Soon/Expired just because its dates say so.
  switch (status) {
    case "Active":
      return { contractEnd: { $gt: soon }, status: { $ne: "Inactive" } };
    case "Expiring Soon":
      return { contractEnd: { $gte: now, $lte: soon }, status: { $ne: "Inactive" } };
    case "Expired":
      return { contractEnd: { $lt: now }, status: { $ne: "Inactive" } };
    case "Pending Space Assignment":
      return { $or: [{ contractEnd: null }, { contractEnd: { $exists: false } }] };
    case "Inactive":
      // The only status that isn't date-derived — a manual override, so it's
      // filtered off the stored field instead of contractEnd.
      return { status: "Inactive" };
    default:
      return null;
  }
}

function roundNumber(value = 0) {
  const num = Number(value);
  return Number.isFinite(num) ? Math.round(num) : 0;
}

function toNumber(value, fallback = 0) {
  const num = Number(value);
  return Number.isFinite(num) ? num : fallback;
}

function toDateOrNull(value) {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function getInitials(name = "") {
  return normalizeText(name)
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0] || "")
    .join("")
    .toUpperCase();
}

function buildTenantCode(tenantNumber) {
  return `TC-${String(tenantNumber).padStart(3, "0")}`;
}

function deriveTenantStatus(contractEnd, now = new Date()) {
  const end = toDateOrNull(contractEnd);
  if (!end) return "Pending Space Assignment";
  const diffDays = Math.ceil((end.getTime() - now.getTime()) / 86400000);
  if (diffDays < 0) return "Expired";
  if (diffDays <= 30) return "Expiring Soon";
  return "Active";
}

function buildContractEndDate(start, durationMonths) {
  const startDate = toDateOrNull(start);
  if (!startDate) return null;
  const end = new Date(startDate);
  end.setMonth(end.getMonth() + Number(durationMonths || 0));
  end.setDate(end.getDate() - 1);
  return end;
}

// End of the lock-in commitment — contractStart + lockInPeriod months. Unlike
// buildContractEndDate this has no "-1 day" adjustment: it's a running period,
// not an inclusive calendar range. Returns null when there's no lock-in set.
function buildLockInEndDate(contractStart, lockInMonths) {
  const startDate = toDateOrNull(contractStart);
  const months = Math.max(0, Number(lockInMonths || 0));
  if (!startDate || months <= 0) return null;
  const end = new Date(startDate);
  end.setMonth(end.getMonth() + months);
  return end;
}

function isTenantLockInOver(company, now = new Date()) {
  const lockInEnd = buildLockInEndDate(company?.contractStart, company?.agreementDetails?.lockInPeriod);
  if (!lockInEnd) return true;
  return now.getTime() >= lockInEnd.getTime();
}

// Next date the annual rent increment kicks in — contract start plus whole
// years elapsed, rolled forward to the next anniversary. No increment percent
// set means no increment date.
function computeNextAnnualIncrementDate(contractStart, annualIncrementPercent, now = new Date()) {
  const start = toDateOrNull(contractStart);
  if (!start || Number(annualIncrementPercent || 0) <= 0) return null;
  const next = new Date(start);
  next.setFullYear(next.getFullYear() + 1);
  while (next <= now) {
    next.setFullYear(next.getFullYear() + 1);
  }
  return next;
}

function formatFileSize(bytes = 0) {
  const value = Number(bytes || 0);
  return value ? `${(value / 1024).toFixed(1)} KB` : "";
}

function normalizeTenantCompanyEmployeeRole(value = "") {
  const normalized = normalizeText(value);
  if (normalized === "Admin") return "Admin";
  if (normalized === "Manager") return "Manager";
  return "Employee";
}

function getTenantRoleKey(role = "Employee") {
  const normalized = normalizeTenantCompanyEmployeeRole(role);
  if (normalized === "Admin") return "tenant-admin";
  if (normalized === "Manager") return "tenant-manager";
  return "tenant-employee";
}

function normalizeTenantEmployeeDepartment(value = "", role = "Employee") {
  return normalizeTenantCompanyEmployeeRole(role) === "Admin" ? "All" : normalizeText(value);
}

function mergeTenantDepartments(company, ...values) {
  const existing = Array.isArray(company?.departments) ? company.departments : [];
  return Array.from(new Set([...existing, ...values].map((value) => normalizeText(value)).filter(Boolean)));
}

function validateRequiredTenantEmployeeInput(input = {}) {
  const requiredFields = [
    ["name", "Name"],
    ["email", "Email"],
    ["phone", "Phone"],
    ["designation", "Designation"],
    ["role", "Role"],
  ];
  const missingFields = requiredFields
    .filter(([key]) => !normalizeText(input[key]))
    .map(([, label]) => label);

  if (missingFields.length > 0) {
    const err = new Error(`${missingFields.join(", ")} ${missingFields.length === 1 ? "is" : "are"} required.`);
    err.statusCode = 400;
    throw err;
  }

  const email = normalizeText(input.email).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    const err = new Error("Enter a valid employee email address.");
    err.statusCode = 400;
    throw err;
  }

  const normalizedRole = normalizeTenantCompanyEmployeeRole(input.role);
  if (!["Admin", "Employee", "Manager"].includes(normalizedRole)) {
    const err = new Error("Select a valid employee role.");
    err.statusCode = 400;
    throw err;
  }

  if (normalizedRole === "Manager" && !normalizeText(input.department)) {
    const err = new Error("Department is required for manager role.");
    err.statusCode = 400;
    throw err;
  }
}

function validateRequiredTenantCompanyOnboardingInput(input = {}) {
  if (input.draftMode === true) return;
  const customer = input.customerDetails || {}, company = input.companyDetails || {}, poc = input.pocDetails || {}, agreement = input.agreementDetails || {};
  const required = [[input.companyName, "Company name"], [input.businessType, "Business type"], [input.contactName, "Contact person"], [input.email, "Email"], [input.phone, "Phone number"], [customer.sector, "Company sector"], [customer.hoCountry, "Head-office country"], [customer.hoState, "Head-office state"], [customer.hoCity, "Head-office city"], [company.buildingName, "Location"], [poc.localPocName, "Local POC name"], [poc.localPocEmail, "Local POC email"], [poc.localPocPhone, "Local POC phone"], [input.contractStart || agreement.startDate, "Agreement start date"], [input.endDate || agreement.endDate, "Agreement end date"]];
  const missing = required.filter(([value]) => !normalizeText(value)).map(([, label]) => label);
  if (missing.length) { const err = new Error(`${missing.join(", ")} ${missing.length === 1 ? "is" : "are"} required.`); err.statusCode = 400; throw err; }
  const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/, phonePattern = /^\+?[\d\s()-]{7,15}$/;
  if (!emailPattern.test(normalizeText(input.email).toLowerCase()) || !emailPattern.test(normalizeText(poc.localPocEmail).toLowerCase())) { const err = new Error("Enter valid company and local POC email addresses."); err.statusCode = 400; throw err; }
  if (!phonePattern.test(normalizeText(input.phone)) || !phonePattern.test(normalizeText(poc.localPocPhone))) { const err = new Error("Enter valid company and local POC phone numbers."); err.statusCode = 400; throw err; }
  const openDesks = Number(company.openDesks || 0), cabinDesks = Number(company.cabinDesks || 0), duration = Number(input.contractDurationMonths || agreement.lockInPeriod || 0);
  const startDate = new Date(input.contractStart || agreement.startDate), endDate = new Date(input.endDate || agreement.endDate);
  let message = "";
  if (openDesks <= 0 && cabinDesks <= 0) message = "Assign at least one open desk or cabin desk."; else if (!normalizeText(company.floor)) message = "Select a floor for the assigned desks."; else if (openDesks > 0 && Number(company.ratePerOpenDesk || 0) <= 0) message = "Open desk rate must be greater than zero."; else if (cabinDesks > 0 && Number(company.ratePerCabinDesk || 0) <= 0) message = "Cabin desk rate must be greater than zero."; else if (duration < 3) message = "Contract duration must be at least 3 months."; else if (Number.isNaN(startDate.getTime()) || Number.isNaN(endDate.getTime()) || endDate < startDate) message = "Agreement end date must be after the start date.";
  if (message) { const err = new Error(message); err.statusCode = 400; throw err; }
}
function findEmployeeIndex(employees = [], employeeId = "") {
  const lookup = normalizeText(employeeId).toLowerCase();
  if (!lookup) return -1;
  return employees.findIndex((emp) => {
    const id = normalizeText(emp.id).toLowerCase();
    const email = normalizeText(emp.email).toLowerCase();
    const userId = normalizeText((emp.userId?.toString?.() || emp.userId) || "").toLowerCase();
    return id === lookup || email === lookup || userId === lookup;
  });
}

function formatDate(value) {
  if (!value) return "";
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) return "";
  return new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Kolkata", month: "short", day: "2-digit", year: "numeric",
  }).format(d);
}

function getTenantBaseCredits(company = {}) {
  return Math.max(0, roundNumber(
    company?.packageDetails?.monthlyTotalCredits
    || company?.packageDetails?.monthlyCredits
    || company?.creditConfiguration?.monthlyTotalCredits
    || 0
  ));
}

function getTenantPurchasedCredits(company = {}) {
  const allocatedCredits = Math.max(0, roundNumber(company?.creditsAllocated || 0));
  const storedPurchasedCredits = Math.max(0, roundNumber(company?.addOnCredits?.purchasedCredits || 0));
  const derivedPurchasedCredits = Math.max(0, allocatedCredits - getTenantBaseCredits(company));
  return Math.max(storedPurchasedCredits, derivedPurchasedCredits);
}

function formatUsageCreditHistoryEntries(historyEntries = []) {
  return (Array.isArray(historyEntries) ? historyEntries : [])
    .map((history) => {
      const dateAt = history?.date || history?.createdAt || null;
      return {
        ...history,
        date: dateAt,
        dateAt,
        remainingCredits: Number(history?.remainingCredits || 0),
        used: Number(history?.used || history?.debited || 0),
        credited: Number(history?.credited || 0),
      };
    })
    .sort((left, right) => new Date(right.dateAt || 0).getTime() - new Date(left.dateAt || 0).getTime());
}

function buildCreditPurchaseHistoryEntries(creditRequests = [], currentCreditsAllocated = 0) {
  return (Array.isArray(creditRequests) ? creditRequests : [])
    .filter((request) => ["CREDITS_ADDED", "COMPLETED"].includes(request.status) || request.creditsAddedAt)
    .map((request) => {
      const credited = roundNumber(request.approvedCredits || request.requestedCredits || 0);
      const dateAt = request.creditsAddedAt || request.completedAt || request.invoiceGeneratedAt || request.financeVerifiedAt || request.updatedAt || request.requestedAt || null;
      return {
        id: `credit-purchase-${request.id}`,
        date: dateAt,
        dateAt,
        type: "Purchased Credits",
        resource: "Extra Credits Purchase",
        bookedBy: request.creditsAddedByName || request.requestedByName || request.requestedByEmail || "",
        bookingCode: request.id || "",
        roomName: "Extra Credits Purchase",
        location: "Tenant account",
        wing: "",
        startTime: "",
        endTime: "",
        status: "Credits Added",
        remainingCredits: Math.max(0, roundNumber(currentCreditsAllocated || 0)),
        used: 0,
        credited,
        transactionId: request.paymentTransactionId || "",
        invoiceNumber: request.invoiceNumber || "",
        invoiceFileUrl: request.invoiceFileUrl || "",
      };
    });
}

async function getNextTenantNumber(workspaceId) {
  const latest = await TenantCompany.findOne({ workspaceId })
    .sort({ tenantNumber: -1 })
    .select("tenantNumber")
    .lean();
  return (latest?.tenantNumber || 100) + 1;
}

async function buildWorkspaceAccess(userId, workspaceId) {
  const user = await HostUser.findById(userId).lean();
  const workspace = await Workspace.findById(workspaceId).lean();
  return { user, workspace };
}

async function resolveWorkspaceAccess(userId) {
  const user = await HostUser.findById(userId).lean();
  if (!user) {
    const err = new Error("User not found.");
    err.statusCode = 401;
    throw err;
  }
  const member = await WorkspaceMember.findOne({
    user: user._id,
    isActive: true,
    ...(user.primaryWorkspace ? { workspace: user.primaryWorkspace } : {}),
  })
    .populate("role", "name")
    .sort({ isPrimary: -1, createdAt: 1 })
    .lean();

  if (!member) {
    const err = new Error("No active workspace membership found.");
    err.statusCode = 403;
    throw err;
  }

  const workspace = await Workspace.findById(member.workspace).lean();
  if (!workspace) {
    const err = new Error("Workspace not found.");
    err.statusCode = 404;
    throw err;
  }

  const roleName = member.role && typeof member.role === "object"
    ? normalizeText(member.role.name).toLowerCase()
    : normalizeText(member.role).toLowerCase();
  const isAdmin = ADMIN_ROLES.has(roleName);
  const grantedModules = (member.grantedModules || []).map((m) => normalizeText(m).toLowerCase());

  const departmentIds = (member.departments || []).filter(Boolean);
  let departmentNames = [];
  let departmentModuleIds = [];
  if (departmentIds.length > 0) {
    const validDeptIds = departmentIds.filter((id) => mongoose.isValidObjectId(id));
    const depts = validDeptIds.length > 0
      ? await Department.find({ _id: { $in: validDeptIds } }).select("name moduleIds").lean()
      : [];
    departmentNames = depts.map((d) => normalizeText(d.name).toLowerCase());
    departmentModuleIds = depts.flatMap((d) => (d.moduleIds || []).map((m) => normalizeText(m).toLowerCase()));
  }

  const hasSalesAccess = isAdmin || grantedModules.includes(TENANT_COMPANIES_SALES_MODULE)
    || departmentModuleIds.includes(TENANT_COMPANIES_SALES_MODULE)
    || departmentNames.some((d) => d.includes("sales"));
  const hasAdminAccess = isAdmin || grantedModules.includes(TENANT_COMPANIES_ADMIN_MODULE)
    || departmentModuleIds.includes(TENANT_COMPANIES_ADMIN_MODULE)
    || departmentNames.some((d) => d.includes("administration") || d.includes("admin"));

  return {
    user,
    workspace,
    member,
    workspaceId: toId(member.workspace),
    role: roleName,
    isAdmin,
    hasSalesAccess,
    hasAdminAccess,
    grantedModules,
    departments: departmentNames,
  };
}

// Resolves the calling user's tenant identity directly from TenantEmployee.
// Tenant employees are linked to a HostUser by email (set during registration)
// and do NOT have a WorkspaceMember record, so resolveWorkspaceAccess() cannot
// be used for tenant self-service endpoints.
async function resolveTenantEmployeeForCurrentUser(userId) {
  const user = await HostUser.findById(userId).lean();
  if (!user) {
    const err = new Error("User not found.");
    err.statusCode = 401;
    throw err;
  }

  const employee = await TenantEmployee.findOne({
    userId: user._id,
    status: "Active",
  }).lean();

  if (!employee) {
    const err = new Error("No active tenant employee record is linked to your account.");
    err.statusCode = 403;
    throw err;
  }

  const workspaceId = toId(employee.workspaceId);
  const tenantRole = getTenantRoleKey(employee.role).toLowerCase();
  const canManage = ["tenant-admin", "admin", "manager"].some((r) => tenantRole.includes(r));

  return { user, employee, workspaceId, tenantCompanyId: toId(employee.tenantCompanyId), tenantRole, canManage };
}

function ensureTenantCompanyExists(company, workspaceId) {
  if (!company || toId(company.workspaceId) !== workspaceId) {
    const err = new Error("Tenant company not found.");
    err.statusCode = 404;
    throw err;
  }
}

async function sendEmployeeInviteEmail(email, name, invitedByName, role, companyName, inviteUrl) {
  try {
    const { sendMail } = await import("../config/mailer.js");
    const { renderNotificationEmail } = await import("../utils/emailTemplates.js");
    await sendMail({
      to: email,
      subject: `You're invited to join ${companyName} as a ${role}`,
      html: renderNotificationEmail({
        heroTitle: "You're Invited to WONO",
        heroSubtitle: `Join ${companyName} as a ${role}`,
        greetingHtml: `
          <p style="margin:0 0 4px;">Hello ${name},</p>
          <p class="email-text" style="margin:0;"><strong>${invitedByName}</strong> has invited you to join <b class="email-heading">${companyName}</b> as a <strong>${role}</strong>. Click the button below to set up your account and get started.</p>
        `,
        detailsTitle: "Invitation Details",
        detailRows: [
          ["Company", companyName],
          ["Role", role],
          ["Invited By", invitedByName],
        ],
        ctaButton: {
          label: "Accept Invitation",
          href: inviteUrl,
          caption: "Your name and email will be prefilled — you only need to set your password and verify OTP.",
        },
        noteHtml:
          "This invite link expires in 7 days.<br/>This invitation is intended only for you — for your security, do not share this link with anyone.<br/>This is an automated invitation. Please do not reply to this email.",
        signOffHtml: `<strong>${companyName}</strong><br/>Powered by WONO`,
      }),
    });
  } catch (err) {
    console.error("[tenant-company] invite email failed:", err?.message);
  }
}

async function sendEmployeeAccessEmail(email, name, companyName, loginUrl) {
  try {
    const { sendMail } = await import("../config/mailer.js");
    const { renderNotificationEmail } = await import("../utils/emailTemplates.js");
    await sendMail({
      to: email,
      subject: `Access granted to ${companyName}`,
      html: renderNotificationEmail({
        heroTitle: "Your Access Is Ready",
        heroSubtitle: `You now have access to ${companyName}`,
        greetingHtml: `
          <p style="margin:0 0 4px;">Hello ${name},</p>
          <p class="email-text" style="margin:0;">You now have access to <b class="email-heading">${companyName}</b> as a team member. Sign in with your existing credentials to continue.</p>
        `,
        detailsTitle: "Access Details",
        detailRows: [
          ["Company", companyName],
          ["Status", "Active"],
        ],
        ctaButton: {
          label: "Sign In",
          href: loginUrl,
          caption: "Use your existing WONO credentials to access your company workspace.",
        },
        whatNextItems: [
          `Sign in with your credentials to access ${companyName}.`,
          "Explore the tenant dashboard to manage bookings, tickets and credits.",
        ],
        noteHtml: `This is an automated notification. If you did not expect this email, please contact support at response@wono.co.`,
        signOffHtml: `<strong>${companyName}</strong><br/>Powered by WONO`,
      }),
    });
  } catch (err) {
    console.error("[tenant-company] access email failed:", err?.message);
  }
}

function formatPricingPackage(pkg) {
  if (!pkg) return null;
  const openDesks = Number(pkg.openDesks || 0);
  const cabinDesks = Number(pkg.cabinDesks || 0);
  const breakdownSeats = openDesks + cabinDesks;
  const totalSeats = breakdownSeats > 0 ? breakdownSeats : (Number(pkg.totalSeats || pkg.seatsIncluded || 0));
  const creditsPerSeat = roundNumber(pkg.creditsPerSeat || 0);
  const monthlyCredits = Number(
    (pkg.monthlyCredits || pkg.creditsIncluded || 0) ||
    (totalSeats > 0 && creditsPerSeat > 0 ? roundNumber(totalSeats * creditsPerSeat) : 0),
  );
  return {
    recordId: pkg._id,
    id: pkg.packageCode,
    packageCode: pkg.packageCode,
    _id: pkg._id,
    category: pkg.category,
    name: pkg.name,
    creditsIncluded: roundNumber(pkg.creditsIncluded || 0),
    price: Number(pkg.price || 0),
    durationMonths: Number(pkg.durationMonths || 0),
    seatsIncluded: Number(pkg.seatsIncluded || 0),
    totalSeats,
    openDesks,
    cabinDesks,
    ratePerOpenDesk: roundNumber(pkg.ratePerOpenDesk || 0),
    ratePerCabinDesk: roundNumber(pkg.ratePerCabinDesk || 0),
    creditsPerSeat,
    monthlyCredits,
    locationMappings: Array.isArray(pkg.locationMappings) ? pkg.locationMappings.map((m) => ({
      floor: normalizeText(m.floor || ""),
      wing: normalizeText(m.wing || ""),
      locationCode: normalizeText(m.locationCode || ""),
      label: normalizeText(m.label || ""),
      seatType: m.seatType || "mixed",
      seatsAllocated: Number(m.seatsAllocated || 0),
    })) : [],
    description: pkg.description || "",
    features: Array.isArray(pkg.features) ? pkg.features : [],
    isRecommended: Boolean(pkg.isRecommended),
    isCustom: Boolean(pkg.isCustom),
    sourceTenantCompanyId: pkg.sourceTenantCompanyId || null,
    assignedTenantCompanyId: pkg.assignedTenantCompanyId || null,
    assignedTenantCompanyName: normalizeText(pkg.assignedTenantCompanyName || ""),
    status: pkg.status || "Active",
    sortOrder: Number(pkg.sortOrder || 0),
    createdAt: pkg.createdAt,
    updatedAt: pkg.updatedAt,
  };
}

// `preloaded` lets bulk callers (e.g. listTenantCompaniesForCurrentUser) hand in
// results already fetched via a single batched $in query per collection, instead
// of this function issuing its own 5 queries per company (N+1 on list pages).
async function formatTenantCompany(company, preloaded = null) {
  if (!company) return null;

  const [employees, creditRequests, agreementDocuments, creditHistory, assignedResources, assignedSeatDocs] = preloaded
    ? [
        preloaded.employees || [],
        preloaded.creditRequests || [],
        preloaded.agreementDocuments || [],
        preloaded.creditHistory || [],
        preloaded.assignedResources || [],
        preloaded.assignedSeatDocs || [],
      ]
    : await Promise.all([
        TenantEmployee.find({ tenantCompanyId: company._id }).lean().exec(),
        TenantCreditRequest.find({ tenantCompanyId: company._id }).sort({ requestedAt: -1 }).lean().exec(),
        TenantAgreementDocument.find({ tenantCompanyId: company._id }).sort({ uploadedAt: -1 }).lean().exec(),
        TenantCreditLedger.find({ tenantCompanyId: company._id }).sort({ date: -1 }).lean().exec(),
        // Legacy whole-block assignment — still populated for tenants onboarded
        // before per-seat tracking existed.
        Resource.find({
          workspaceId: company.workspaceId,
          assignedTenantCompanyId: company._id,
        }).sort({ floor: 1, wing: 1, name: 1 }).lean().exec(),
        // Current per-seat assignment — what tenant onboarding/edit now writes.
        ResourceSeat.find({
          workspaceId: company.workspaceId,
          assignedTenantCompanyId: company._id,
        }).lean().exec(),
      ]);

  const managerEmployee = company.managerEmployeeId
    ? employees.find((e) => e.id === company.managerEmployeeId) || null
    : employees.find((e) => e.role === "Manager") || null;
  const tenantDepartments = mergeTenantDepartments(company, ...employees.map((employee) => employee.department));
  // "Inactive" is a manual override (company declined to renew an expired
  // contract) — everything else is always re-derived from contractEnd so the
  // stored value can never go stale.
  const status = company.status === "Inactive" ? "Inactive" : deriveTenantStatus(company.contractEnd);
  const creditsAllocated = Number(company.creditsAllocated || 0);
  const creditsUsed = Number(company.creditsUsed || 0);
  const creditsRemaining = Math.max(0, creditsAllocated - creditsUsed);
  const purchasedCredits = getTenantPurchasedCredits(company);
  const usageCreditHistory = formatUsageCreditHistoryEntries(creditHistory || []);
  const purchaseCreditHistory = buildCreditPurchaseHistoryEntries(creditRequests || [], creditsAllocated);
  const combinedCreditHistory = [...purchaseCreditHistory, ...usageCreditHistory].sort(
    (left, right) => new Date(right.dateAt || right.date || 0).getTime() - new Date(left.dateAt || left.date || 0).getTime()
  );
  const packageDetails = company.packageDetails?.toObject
    ? company.packageDetails.toObject()
    : { ...(company.packageDetails || {}) };
  const locationMappings = Array.isArray(packageDetails.locationMappings)
    ? packageDetails.locationMappings.map((mapping) => ({
        ...(mapping?.toObject ? mapping.toObject() : mapping),
        floor: normalizeText(mapping?.floor),
        wing: normalizeText(mapping?.wing),
        locationCode: normalizeText(mapping?.locationCode),
        label: normalizeText(mapping?.label),
        resourceCode: normalizeText(mapping?.resourceCode),
        resourceCategory: normalizeText(mapping?.resourceCategory),
        inventoryMode: normalizeText(mapping?.inventoryMode),
        seatType: normalizeText(mapping?.seatType) || "mixed",
        seatsAllocated: Number(mapping?.seatsAllocated || 0),
      }))
    : [];
  const assignedResourceLabels = assignedResources
    .map((resource) => normalizeText(
      resource.location || [resource.floor, resource.wing].filter(Boolean).join(" ") || resource.name || resource.resourceCode,
    ))
    .filter(Boolean);
  const companyDetailsLocationLabel = normalizeText(
    [company.companyDetails?.floor, company.companyDetails?.wing].filter(Boolean).join(" "),
  );
  const packageLocationLabels = [...new Set(
    (locationMappings.length > 0
      ? locationMappings.map((mapping) => mapping.label || mapping.locationCode || [mapping.floor, mapping.wing].filter(Boolean).join(" "))
      : assignedResourceLabels.length > 0
        ? assignedResourceLabels
        : [companyDetailsLocationLabel]
    ).map(normalizeText).filter(Boolean),
  )];
  const assignedSeats = [...new Set([
    ...assignedResources.map((resource) => normalizeText(resource.name || resource.resourceCode)),
    ...assignedSeatDocs.map((seat) => normalizeText(seat.seatLabel)),
  ].filter(Boolean))];
  const mappedFloor = locationMappings.find((mapping) => mapping.floor)?.floor || "";
  const resourceFloor = assignedResources.find((resource) => normalizeText(resource.floor))?.floor || "";
  const primaryFloor = normalizeText(company.space?.floor || company.companyDetails?.floor || mappedFloor || resourceFloor);
  // Sum both sources: legacy whole-block Resource assignment (older tenants)
  // plus live per-seat ResourceSeat assignment (current onboarding/edit flow).
  const legacyOpenDesks = assignedResources
    .filter((r) => r.type === "Open Desk")
    .reduce((sum, r) => sum + Number(r.capacity || 1), 0);
  const legacyCabinDesks = assignedResources
    .filter((r) => r.type === "Cabin Desk")
    .reduce((sum, r) => sum + Number(r.capacity || 1), 0);
  const seatOpenDesks = assignedSeatDocs.filter((seat) => seat.resourceCategory === "open_desk").length;
  const seatCabinDesks = assignedSeatDocs.filter((seat) => seat.resourceCategory === "cabin_desk").length;
  const openDesks = legacyOpenDesks + seatOpenDesks;
  const cabinDesks = legacyCabinDesks + seatCabinDesks;
  const totalSeats = openDesks + cabinDesks;
  const existingSeats = Array.isArray(company.space?.seats) ? company.space.seats : [];
  const space = {
    ...(company.space?.toObject ? company.space.toObject() : company.space || {}),
    floor: primaryFloor,
    primaryFloor,
    seats: existingSeats.length > 0 ? existingSeats : assignedSeats,
    assignedDate: company.space?.assignedDate || assignedResources.find((resource) => resource.assignedAt)?.assignedAt || null,
  };
  const spaceAssigned = {
    area: primaryFloor,
    primaryFloor,
    locationLabels: packageLocationLabels,
    assignedSeats: space.seats,
    openDesks,
    cabinDesks,
    totalSeats,
  };

  return {
    recordId: company._id,
    id: company.tenantCode,
    // Host workspace this tenant belongs to — tenant-portal pages need it to
    // fetch workspace-scoped data (bookings, business hours) since tenant
    // logins have no primaryWorkspace of their own.
    workspaceId: company.workspaceId ? String(company.workspaceId) : "",
    tenantNumber: company.tenantNumber,
    tenantCode: company.tenantCode,
    companyName: company.companyName,
    contactName: company.contactName,
    email: company.email || "",
    phone: company.phone || "",
    businessType: company.businessType || "",
    pricingPackageId: company.pricingPackageId || null,
    planType: company.planType,
    packageName: company.packageDetails?.packageName || company.planType || "",
    package: company.packageDetails?.packageName || company.planType || "",
    contractStart: company.contractStart ? formatDate(company.contractStart) : "",
    contractEnd: company.contractEnd ? formatDate(company.contractEnd) : "",
    contractStartAt: company.contractStart || null,
    contractEndAt: company.contractEnd || null,
    contractDurationMonths: Number(company.contractDurationMonths || 0),
    lockInEndDate: formatDate(buildLockInEndDate(company.contractStart, company.agreementDetails?.lockInPeriod)),
    lockInEndAt: buildLockInEndDate(company.contractStart, company.agreementDetails?.lockInPeriod),
    lockInOver: isTenantLockInOver(company),
    creditsAllocated,
    creditsUsed,
    creditsRemaining,
    status,
    notes: company.notes || "",
    managerEmployeeId: company.managerEmployeeId || null,
    departments: tenantDepartments,
    managerEmployee,
    customerDetails: company.customerDetails || {},
    companyDetails: { ...(company.companyDetails || {}), status },
    agreementDetails: company.agreementDetails
      ? Object.fromEntries(
          Object.entries(
            company.agreementDetails.toObject ? company.agreementDetails.toObject() : company.agreementDetails
          ).filter(([k]) => k !== 'rentDate' && k !== 'nextIncrement')
        )
      : {},
    ...(company.creditsAllocated !== undefined
      ? { agreementDetails: { ...(company.agreementDetails ? Object.fromEntries(Object.entries(company.agreementDetails.toObject ? company.agreementDetails.toObject() : company.agreementDetails).filter(([k]) => k !== 'rentDate' && k !== 'nextIncrement')) : {}), totalMeetingCredits: Number(company.creditsAllocated || 0) } }
      : {}),
    billingDetails: company.billingDetails || {},
    invoiceDetails: company.invoiceDetails || {},
    pocDetails: company.pocDetails || {},
    packageDetails: { ...packageDetails, locationMappings },
    packageLocationLabels,
    creditConfiguration: company.creditConfiguration || {},
    ratePerCredit: Number(company.creditConfiguration?.ratePerCredit ?? 10) || 10,
    addOnCredits: {
      ...(company.addOnCredits || {}),
      purchasedCredits,
      remainingCredits: creditsRemaining,
    },
    spaceAssigned,
    space,
    employees: employees || [],
    creditRequests: creditRequests || [],
    creditRequestSummary: {
      total: creditRequests.length,
      pending: creditRequests.filter((r) => r.status === "PENDING_SALES_APPROVAL").length,
      completed: creditRequests.filter((r) => r.status === "COMPLETED").length,
      rejected: creditRequests.filter((r) => ["REJECTED", "PAYMENT_FAILED", "PAYMENT_REJECTED"].includes(r.status)).length,
    },
    agreementDocuments: agreementDocuments || [],
    creditHistory: combinedCreditHistory,
    initials: getInitials(company.companyName),
    createdAt: company.createdAt,
    updatedAt: company.updatedAt,
  };
}
export async function listTenantCompaniesForCurrentUser(userId, query = {}) {
  const access = await resolveWorkspaceAccess(userId);
  const workspaceIds = await resolveTenantCompanyScopeIds(access, query.unitScope);
  const isMultiUnit = workspaceIds.length > 1;

  // baseFilter scopes the workspace (+ optional fiscal year window) and is what
  // the dashboard summary counts are computed against — those stay global
  // regardless of the current search/status/package filter. listFilter layers
  // the page's active filters on top, for the paginated rows only.
  const baseFilter = isMultiUnit ? { workspaceId: { $in: workspaceIds } } : { workspaceId: workspaceIds[0] };
  const fiscalYearRange = parseFiscalYearRange(query.fiscalYear);
  if (fiscalYearRange) {
    // A tenant belongs to a fiscal year if its contract overlaps that FY's date range.
    // No contractEnd yet (still active) counts as open-ended, so only contractStart needs to be before the FY's end.
    baseFilter.contractStart = { $lte: fiscalYearRange.end };
    baseFilter.$or = [{ contractEnd: null }, { contractEnd: { $exists: false } }, { contractEnd: { $gte: fiscalYearRange.start } }];
  }

  const now = new Date();
  const search = normalizeText(query.search || "");
  const statusValue = normalizeText(query.status || "");
  const packageValue = normalizeText(query.packageFilter || "");

  const searchCond = search
    ? {
        $or: [
          { companyName: new RegExp(escapeRegex(search), "i") },
          { contactName: new RegExp(escapeRegex(search), "i") },
          { tenantCode: new RegExp(escapeRegex(search), "i") },
        ],
      }
    : null;
  const statusCond = statusValue && statusValue !== "All Status" ? buildTenantStatusFilter(statusValue, now) : null;
  const packageCond = packageValue && packageValue !== "All Packages"
    ? { $or: [{ "packageDetails.packageName": packageValue }, { planType: packageValue }] }
    : null;

  const listFilter = combineFilters(baseFilter, searchCond, statusCond, packageCond);

  const page = Math.max(1, parseInt(query.page) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(query.limit) || 50));
  const skip = (page - 1) * limit;

  const [total, companies, packages, totalTenants, activeContracts, expiringSoon, expired] = await Promise.all([
    TenantCompany.countDocuments(listFilter),
    (async () => {
      // Ordering: Active (incl. Expiring Soon) on top, then Expired, then the
      // rest (Pending Setup / Pending Space Assignment). Within each group sort
      // alphabetically by company name. We only pull the sort keys first, then
      // fetch the exact page's docs in that order.
      const sortCandidates = await TenantCompany.find(listFilter, {
        _id: 1,
        status: 1,
        companyName: 1,
      })
        .lean()
        .exec();
      const statusRank = (s) =>
        s === "Active" || s === "Expiring Soon" ? 1 : s === "Expired" ? 2 : 3;
      sortCandidates.sort(
        (a, b) =>
          statusRank(a.status) - statusRank(b.status) ||
          String(a.companyName || "").localeCompare(String(b.companyName || ""), undefined, { sensitivity: "base" }),
      );
      const pageIds = sortCandidates.slice(skip, skip + limit).map((d) => d._id);
      if (!pageIds.length) return [];
      const pageDocs = await TenantCompany.find({ _id: { $in: pageIds } }).lean().exec();
      const byId = new Map(pageDocs.map((c) => [String(c._id), c]));
      return pageIds.map((id) => byId.get(String(id))).filter(Boolean);
    })(),
    PlansPricing.find({
      workspaceId: isMultiUnit
        ? { $in: workspaceIds.map((id) => new mongoose.Types.ObjectId(id)) }
        : new mongoose.Types.ObjectId(workspaceIds[0]),
      category: "Tenant",
    })
      .sort({ sortOrder: 1, name: 1 })
      .lean(),
    TenantCompany.countDocuments(baseFilter),
    TenantCompany.countDocuments(combineFilters(baseFilter, buildTenantStatusFilter("Active", now))),
    TenantCompany.countDocuments(combineFilters(baseFilter, buildTenantStatusFilter("Expiring Soon", now))),
    TenantCompany.countDocuments(combineFilters(baseFilter, buildTenantStatusFilter("Expired", now))),
  ]);

  const companyIds = companies.map((c) => c._id);

  const [allEmployees, allCreditRequests, allAgreementDocuments, allCreditHistory, allAssignedResources, allAssignedSeats] =
    companyIds.length
      ? await Promise.all([
          TenantEmployee.find({ tenantCompanyId: { $in: companyIds } }).lean().exec(),
          TenantCreditRequest.find({ tenantCompanyId: { $in: companyIds } })
            .sort({ requestedAt: -1 })
            .lean()
            .exec(),
          TenantAgreementDocument.find({ tenantCompanyId: { $in: companyIds } })
            .sort({ uploadedAt: -1 })
            .lean()
            .exec(),
          TenantCreditLedger.find({ tenantCompanyId: { $in: companyIds } })
            .sort({ date: -1 })
            .lean()
            .exec(),
          Resource.find({
            workspaceId: isMultiUnit ? { $in: workspaceIds } : workspaceIds[0],
            assignedTenantCompanyId: { $in: companyIds },
          })
            .sort({ floor: 1, wing: 1, name: 1 })
            .lean()
            .exec(),
          ResourceSeat.find({
            workspaceId: isMultiUnit ? { $in: workspaceIds } : workspaceIds[0],
            assignedTenantCompanyId: { $in: companyIds },
          })
            .lean()
            .exec(),
        ])
      : [[], [], [], [], [], []];

  const groupById = (docs, key) => {
    const map = new Map();
    for (const doc of docs) {
      const k = String(doc[key] || "");
      if (!map.has(k)) map.set(k, []);
      map.get(k).push(doc);
    }
    return map;
  };

  const employeesByCompany = groupById(allEmployees, "tenantCompanyId");
  const creditRequestsByCompany = groupById(allCreditRequests, "tenantCompanyId");
  const agreementDocumentsByCompany = groupById(allAgreementDocuments, "tenantCompanyId");
  const creditHistoryByCompany = groupById(allCreditHistory, "tenantCompanyId");
  const assignedResourcesByCompany = groupById(allAssignedResources, "assignedTenantCompanyId");
  const assignedSeatsByCompany = groupById(allAssignedSeats, "assignedTenantCompanyId");

  const unitNamesById = isMultiUnit
    ? new Map(
        (await Workspace.find({ _id: { $in: workspaceIds } }).select("workspaceName").lean().exec()).map(
          (w) => [String(w._id), w.workspaceName],
        ),
      )
    : null;

  const tenants = await Promise.all(
    companies.map((c) => {
      const cid = String(c._id);
      return formatTenantCompany(c, {
        employees: employeesByCompany.get(cid) || [],
        creditRequests: creditRequestsByCompany.get(cid) || [],
        agreementDocuments: agreementDocumentsByCompany.get(cid) || [],
        creditHistory: creditHistoryByCompany.get(cid) || [],
        assignedResources: assignedResourcesByCompany.get(cid) || [],
        assignedSeatDocs: assignedSeatsByCompany.get(cid) || [],
      }).then((formatted) =>
        unitNamesById ? { ...formatted, unitName: unitNamesById.get(String(c.workspaceId)) || "" } : formatted,
      );
    }),
  );

  return {
    tenants,
    packages: packages.map(formatPricingPackage),
    total,
    page,
    limit,
    totalPages: Math.ceil(total / limit),
    summary: {
      totalTenants,
      activeContracts,
      expiringSoon,
      expired,
    },
  };
}

export async function getTenantCompanySectorsForCurrentUser(userId) {
  const access = await resolveWorkspaceAccess(userId);
  const raw = await TenantCompany.distinct("customerDetails.sector", {
    workspaceId: access.workspaceId,
    "customerDetails.sector": { $exists: true, $ne: "", $ne: null },
  });
  const sectors = (Array.isArray(raw) ? raw : [])
    .map((s) => String(s || "").trim())
    .filter(Boolean)
    .sort((a, b) => a.localeCompare(b));
  return { sectors };
}

export async function getTenantCompanyForCurrentUser(userId, tenantCompanyId) {
  const access = await resolveWorkspaceAccess(userId);
  if (!mongoose.isValidObjectId(tenantCompanyId)) {
    const err = new Error("Tenant company not found.");
    err.statusCode = 404;
    throw err;
  }
  const company = await TenantCompany.findById(tenantCompanyId).lean();
  ensureTenantCompanyExists(company, access.workspaceId);
  return { tenant: await formatTenantCompany(company) };
}

export async function getMyTenantCompanyForCurrentUser(userId, _userEmail) {
  const { tenantCompanyId } = await resolveTenantEmployeeForCurrentUser(userId);
  const company = await TenantCompany.findById(tenantCompanyId).lean().exec();
  if (!company) {
    const err = new Error("Tenant company not found.");
    err.statusCode = 404;
    throw err;
  }
  return { tenant: await formatTenantCompany(company) };
}

function formatTenantVisitorRequest(visitor) {
  return {
    id: toId(visitor._id),
    recordId: toId(visitor._id),
    fullName: visitor.fullName || "",
    phone: visitor.phone || "",
    email: visitor.email || "",
    company: visitor.company || "",
    purpose: visitor.purpose || "",
    reason: visitor.reason || "",
    tenantCompanyName: visitor.tenantCompanyName || "",
    status: visitor.status || "pending",
    statusKey: visitor.status || "pending",
    approvalStatus: visitor.approvalStatus || "pending",
    rejectionReason: visitor.rejectionReason || "",
    checkInAt: visitor.checkInAt || null,
    checkOutAt: visitor.checkOutAt || null,
    createdAt: visitor.createdAt || null,
    updatedAt: visitor.updatedAt || null,
  };
}

// Requests routed to this tenant employee (the company's designated manager,
// via VisitorLog.hostUser) for Standard Visitor > Tenant Company Visitor
// approval from Visitor Management's Frontdesk Action.
export async function getMyTenantCompanyVisitorRequestsForCurrentUser(userId) {
  const { employee, workspaceId } = await resolveTenantEmployeeForCurrentUser(userId);
  const visitors = await VisitorLog.find({
    workspace: workspaceId,
    hostUser: employee.userId,
    visitorType: "tenant",
  })
    .sort({ createdAt: -1 })
    .limit(50)
    .lean()
    .exec();
  return { visitors: visitors.map(formatTenantVisitorRequest) };
}

export async function reviewMyTenantCompanyVisitorRequestForCurrentUser(userId, visitorId, input = {}) {
  const { employee, workspaceId } = await resolveTenantEmployeeForCurrentUser(userId);
  const decision = String(input.decision || "").trim().toLowerCase();
  if (!["approved", "rejected"].includes(decision)) {
    const err = new Error("Decision must be approved or rejected.");
    err.statusCode = 400;
    throw err;
  }

  const visitor = await VisitorLog.findOne({ _id: visitorId, workspace: workspaceId });
  if (!visitor) {
    const err = new Error("Visitor request not found.");
    err.statusCode = 404;
    throw err;
  }
  if (!visitor.hostUser || String(visitor.hostUser) !== String(employee.userId)) {
    const err = new Error("This visitor request was not routed to you.");
    err.statusCode = 403;
    throw err;
  }

  if (visitor.status !== "pending") {
    return { visitor: formatTenantVisitorRequest(visitor) };
  }

  visitor.approvalStatus = decision;
  visitor.status = decision === "approved" ? "approved" : "rejected";
  visitor.rejectionReason = decision === "rejected" ? normalizeText(input.reason || "") : "";
  await visitor.save();

  if (visitor.createdByUser) {
    createNotification({
      workspaceId: String(workspaceId),
      recipientUserId: String(visitor.createdByUser),
      actorUserId: String(employee.userId),
      type: "visitor_request_decided",
      category: "system",
      title: decision === "approved" ? "Visitor Request Approved" : "Visitor Request Rejected",
      description: decision === "approved"
        ? `${visitor.fullName}'s visit request was approved. They can now be checked in.`
        : `${visitor.fullName}'s visit request was rejected.${visitor.rejectionReason ? ` Reason: ${visitor.rejectionReason}` : ""}`,
      entityType: "visitor",
      entityId: String(visitor._id),
      entityCode: visitor.visitorCode,
      data: { visitorType: visitor.visitorType, decision },
      priority: "normal",
      dedupeKey: `visitor-decision:${visitor._id}`,
      allowSelf: true,
    });
  }

  return { visitor: formatTenantVisitorRequest(visitor) };
}

export async function createTenantCompanyForCurrentUser(userId, input) {
  const access = await resolveWorkspaceAccess(userId);
  if (!access.isAdmin && !access.hasSalesAccess) {
    const err = new Error("You do not have permission to create tenant companies. Sales department access required.");
    err.statusCode = 403;
    throw err;
  }

  validateRequiredTenantCompanyOnboardingInput(input);

  const tenantNumber = await getNextTenantNumber(access.workspaceId);
  const tenantCode = buildTenantCode(tenantNumber);
  const contractStart = input.contractStart ? new Date(input.contractStart) : null;
  const parsedRentDueDate = input.billingDetails?.rentDueDate ? new Date(input.billingDetails.rentDueDate) : null;
  const validRentDueDate = parsedRentDueDate && !Number.isNaN(parsedRentDueDate.getTime()) ? parsedRentDueDate : null;
  const contractDurationMonths = Math.max(0, Number(input.contractDurationMonths || 0));
  const contractEnd = contractStart && contractDurationMonths > 0
    ? buildContractEndDate(contractStart, contractDurationMonths)
    : null;
  const status = contractEnd ? deriveTenantStatus(contractEnd) : "Pending Space Assignment";

  // Desk counts/rates and credits-per-seat are always submitted (manual form
  // and bulk upload alike), but only the manual form pre-computes the derived
  // monthlyRent/totalContractAmount/securityDepositAmount/credit totals and
  // sends them explicitly — bulk upload does not. Derive them here too, so a
  // bulk-uploaded tenant isn't silently created with Rs.0 rent and 0 credits.
  const cabinDesks = Math.max(0, Number(input.companyDetails?.cabinDesks || 0));
  const ratePerCabinDesk = Math.max(0, Number(input.companyDetails?.ratePerCabinDesk || 0));
  const openDesks = Math.max(0, Number(input.companyDetails?.openDesks || 0));
  const ratePerOpenDesk = Math.max(0, Number(input.companyDetails?.ratePerOpenDesk || 0));
  // Desk rates are entered as monthly rates, not daily — do not multiply by days in month.
  const deskMonthlyRent = Math.max(0, cabinDesks * ratePerCabinDesk + openDesks * ratePerOpenDesk);
  const monthlyRent = Math.max(0, Number(input.billingDetails?.monthlyRent || 0)) || deskMonthlyRent;
  const totalContractAmount = Math.max(0, Number(input.billingDetails?.totalContractAmount || 0)) || (monthlyRent * contractDurationMonths);
  const securityDepositPercent = Math.min(100, Math.max(0, Number(input.billingDetails?.securityDepositPercent ?? 25)));
  const securityDepositAmount = Math.max(0, Number(input.billingDetails?.securityDepositAmount || 0)) || Math.round(totalContractAmount * (securityDepositPercent / 100));

  const creditsPerSeat = Math.max(0, Number(input.packageDetails?.creditsPerSeat || 0));
  const derivedMonthlyTotalCredits = Math.max(0, creditsPerSeat * (openDesks + cabinDesks));
  const monthlyTotalCredits = Math.max(0, Number(input.packageDetails?.monthlyTotalCredits || 0)) || derivedMonthlyTotalCredits;
  const creditsAllocated = Math.max(0, Number(input.creditsAllocated || 0)) || monthlyTotalCredits;

  const pricingPackageId = input.pricingPackageId && input.pricingPackageId !== '__custom__'
    ? new mongoose.Types.ObjectId(String(input.pricingPackageId))
    : null;

  const company = await TenantCompany.create({
    workspaceId: access.workspaceId,
    ownerId: access.workspace.ownerId || userId,
    tenantNumber,
    tenantCode,
    pricingPackageId,
    companyName: normalizeText(input.companyName),
    contactName: normalizeText(input.contactName),
    email: normalizeText(input.email || "").toLowerCase(),
    phone: normalizeText(input.phone || ""),
    businessType: normalizeText(input.businessType || ""),
    planType: normalizeText(input.planType || "Active"),
    contractStart,
    contractEnd,
    contractDurationMonths,
    creditsAllocated,
    creditsUsed: 0,
    status,
    notes: normalizeText(input.notes || ""),
    customerDetails: {
      clientName: normalizeText(input.customerDetails?.clientName || input.companyName || ""),
      sector: normalizeText(input.customerDetails?.sector || input.businessType || ""),
      hoCountry: normalizeText(input.customerDetails?.hoCountry || ""),
      hoState: normalizeText(input.customerDetails?.hoState || ""),
      hoCity: normalizeText(input.customerDetails?.hoCity || ""),
    },
    companyDetails: {
      buildingName: normalizeText(input.companyDetails?.buildingName || ""),
      unitNo: normalizeText(input.companyDetails?.unitNo || ""),
      floor: normalizeText(input.companyDetails?.floor || ""),
      wing: normalizeText(input.companyDetails?.wing || ""),
      cabinDesks,
      ratePerCabinDesk,
      openDesks,
      ratePerOpenDesk,
    },
    agreementDetails: {
      annualIncrement: Math.max(0, Number(input.agreementDetails?.annualIncrement || 0)),
      annualIncrementPercent: Math.min(100, Math.max(0, Number(input.agreementDetails?.annualIncrementPercent ?? 10))),
      perDeskMeetingCredits: Math.max(0, Number(input.agreementDetails?.perDeskMeetingCredits || 0)),
      totalMeetingCredits: Math.max(0, Number(input.agreementDetails?.totalMeetingCredits || 0)),
      startDate: input.agreementDetails?.startDate ? new Date(input.agreementDetails.startDate) : contractStart,
      endDate: input.agreementDetails?.endDate ? new Date(input.agreementDetails.endDate) : contractEnd,
      lockInPeriod: Math.max(0, Number(input.agreementDetails?.lockInPeriod || 0)),
      annualIncrementDate: computeNextAnnualIncrementDate(
        contractStart,
        Math.min(100, Math.max(0, Number(input.agreementDetails?.annualIncrementPercent ?? 10))),
      ),
    },
    billingDetails: {
      contractDurationMonths: Math.max(0, Number(input.billingDetails?.contractDurationMonths || contractDurationMonths)),
      monthlyRent,
      totalContractAmount,
      securityDepositAmount,
      securityDepositPercent,
      securityDepositPaidStatus: normalizeText(input.billingDetails?.securityDepositPaidStatus || "Pending") === "Paid" ? "Paid" : "Pending",
      rentDueDate: validRentDueDate,
      rentDueDay: Math.min(31, Math.max(1, Math.round(
        validRentDueDate
          ? validRentDueDate.getUTCDate()
          : (Number(input.billingDetails?.rentDueDay) || 1),
      ))),
    },
    pocDetails: {
      localPocName: normalizeText(input.pocDetails?.localPocName || ""),
      localPocEmail: normalizeText(input.pocDetails?.localPocEmail || "").toLowerCase(),
      localPocPhone: normalizeText(input.pocDetails?.localPocPhone || ""),
      hoPocName: normalizeText(input.pocDetails?.hoPocName || ""),
      hoPocEmail: normalizeText(input.pocDetails?.hoPocEmail || "").toLowerCase(),
      hoPocPhone: normalizeText(input.pocDetails?.hoPocPhone || ""),
    },
    packageDetails: {
      packageName: normalizeText(input.packageDetails?.packageName || input.planType || ""),
      totalSeats: Math.max(0, Number(input.packageDetails?.totalSeats || 0)),
      openDesks: Math.max(0, Number(input.packageDetails?.openDesks || 0)),
      cabinDesks: Math.max(0, Number(input.packageDetails?.cabinDesks || 0)),
      ratePerOpenDesk: Math.max(0, Number(input.packageDetails?.ratePerOpenDesk || 0)),
      ratePerCabinDesk: Math.max(0, Number(input.packageDetails?.ratePerCabinDesk || 0)),
      seatTypeVariants: Array.isArray(input.packageDetails?.seatTypeVariants) ? input.packageDetails.seatTypeVariants : [],
      creditsPerSeat,
      monthlyTotalCredits,
      creditResetCycle: normalizeText(input.packageDetails?.creditResetCycle || "Monthly") || "Monthly",
      creditUsageTracking: normalizeText(input.packageDetails?.creditUsageTracking || ""),
      locationMappings: Array.isArray(input.packageDetails?.locationMappings)
        ? input.packageDetails.locationMappings.map((mapping) => ({
            floor: normalizeText(mapping?.floor),
            wing: normalizeText(mapping?.wing),
            locationCode: normalizeText(mapping?.locationCode),
            label: normalizeText(mapping?.label),
            resourceCode: normalizeText(mapping?.resourceCode),
            resourceCategory: normalizeText(mapping?.resourceCategory),
            inventoryMode: normalizeText(mapping?.inventoryMode),
            seatType: normalizeText(mapping?.seatType) || "mixed",
            seatsAllocated: Math.max(0, Number(mapping?.seatsAllocated || 0)),
          }))
        : [],
    },
    creditConfiguration: {
      monthlyTotalCredits: Math.max(0, Number(input.creditConfiguration?.monthlyTotalCredits || 0)) || monthlyTotalCredits,
      creditResetCycle: normalizeText(input.creditConfiguration?.creditResetCycle || "Monthly") || "Monthly",
      creditUsageTracking: normalizeText(input.creditConfiguration?.creditUsageTracking || ""),
      ratePerCredit: Math.max(0, Number(input.creditConfiguration?.ratePerCredit ?? 10)) || 10,
    },
    addOnCredits: {
      purchasedCredits: Math.max(0, Number(input.addOnCredits?.purchasedCredits || 0)),
      remainingCredits: Math.max(0, Number(input.addOnCredits?.remainingCredits || 0)),
    },
    space: { floor: "", seats: [], assignedDate: null },
  });

  // Assign real desk seats out of the floor+wing's ResourceSeat inventory.
  // If there isn't enough vacant capacity, roll the create back rather than
  // leaving a half-onboarded record sitting on the unique companyName index
  // (which would otherwise block the user from simply retrying). Skip
  // entirely for a tenant whose contract is already expired — it should
  // never hold live inventory in the first place.
  if (status !== "Expired" && company.companyDetails?.floor && (company.companyDetails.openDesks > 0 || company.companyDetails.cabinDesks > 0)) {
    try {
      await reconcileTenantSeatAssignments(
        access.workspaceId,
        access.workspace.ownerId || userId,
        company._id,
        company.companyName,
        company.companyDetails.floor,
        company.companyDetails.wing,
        company.companyDetails.openDesks,
        company.companyDetails.cabinDesks,
      );
    } catch (seatError: any) {
      await TenantCompany.deleteOne({ _id: company._id }).exec();
      throw seatError;
    }
  }

  // Generate the current month's rent receivable right away so Finance sees
  // it immediately — the scheduler covers subsequent months.
  try {
    await ensureCurrentMonthRentRecordForCompany(company);
  } catch (rentError: any) {
    console.error("Failed to generate first rent record for tenant:", rentError?.message || rentError);
  }

  return {
    tenant: await formatTenantCompany(company),
    message: "Tenant company created successfully.",
  };
}

export async function updateTenantCompanyForCurrentUser(userId, tenantCompanyId, input) {
  const access = await resolveWorkspaceAccess(userId);
  if (!access.isAdmin && !access.hasSalesAccess && !access.hasAdminAccess) {
    const err = new Error("You do not have permission to update tenant companies.");
    err.statusCode = 403;
    throw err;
  }

  const company = await TenantCompany.findById(tenantCompanyId);
  ensureTenantCompanyExists(company, access.workspaceId);

  const updatableFields = [
    "companyName", "contactName", "email", "phone", "businessType",
    "planType", "notes", "creditsAllocated", "creditsUsed", "contractDurationMonths",
  ];
  for (const field of updatableFields) {
    if (input[field] !== undefined) {
      if (field === "email") {
        company[field] = normalizeText(input[field]).toLowerCase();
      } else if (["creditsAllocated", "creditsUsed", "contractDurationMonths"].includes(field)) {
        company[field] = Math.max(0, Number(input[field]));
      } else {
        company[field] = normalizeText(input[field]);
      }
    }
  }

  if (input.pricingPackageId !== undefined) {
    company.pricingPackageId = input.pricingPackageId && input.pricingPackageId !== '__custom__'
      ? new mongoose.Types.ObjectId(String(input.pricingPackageId))
      : null;
  }

  if (input.contractStart) {
    company.contractStart = new Date(input.contractStart);
    if (company.contractDurationMonths > 0) {
      company.contractEnd = buildContractEndDate(company.contractStart, company.contractDurationMonths);
    }
  }

  const nestedFields = ["customerDetails", "companyDetails", "agreementDetails", "billingDetails", "pocDetails", "packageDetails", "creditConfiguration", "addOnCredits", "invoiceDetails"];
  for (const field of nestedFields) {
    if (input[field] && typeof input[field] === "object") {
      const existing = company[field] || {};
      for (const [key, value] of Object.entries(input[field])) {
        if (value !== undefined) {
          existing[key] = value;
        }
      }
      company[field] = existing;
    }
  }

  if (company.agreementDetails) {
    delete company.agreementDetails.rentDate;
    delete company.agreementDetails.nextIncrement;
    company.agreementDetails.annualIncrementDate = computeNextAnnualIncrementDate(
      company.contractStart,
      company.agreementDetails.annualIncrementPercent,
    );
  }

  if (company.billingDetails) {
    const parsedRentDueDate = company.billingDetails.rentDueDate ? new Date(company.billingDetails.rentDueDate) : null;
    if (parsedRentDueDate && !Number.isNaN(parsedRentDueDate.getTime())) {
      company.billingDetails.rentDueDate = parsedRentDueDate;
      // The picked date's day-of-month is the recurring rent anchor.
      company.billingDetails.rentDueDay = Math.min(31, Math.max(1, parsedRentDueDate.getUTCDate()));
    } else {
      const rentDueDay = Math.round(Number(company.billingDetails.rentDueDay ?? 1));
      company.billingDetails.rentDueDay = Number.isFinite(rentDueDay)
        ? Math.min(31, Math.max(1, rentDueDay))
        : 1;
    }
  }

  // "Inactive" is a manual override (company declined to renew) — only that
  // exact value can bypass normal date-derived status; anything else always
  // re-derives from contractEnd so the stored value can't go stale.
  company.status = normalizeText(input.status) === "Inactive"
    ? "Inactive"
    : deriveTenantStatus(company.contractEnd);
  await company.save();

  // Desk counts, rate, or floor/wing may have changed — reconcile the tenant's
  // ResourceSeat assignments to match (assigns more vacant seats, releases
  // extras, or moves seats entirely when the floor/wing itself changed).
  if (input.companyDetails !== undefined) {
    await reconcileTenantSeatAssignments(
      access.workspaceId,
      access.workspace.ownerId || userId,
      company._id,
      company.companyName,
      company.companyDetails?.floor || "",
      company.companyDetails?.wing || "",
      company.companyDetails?.openDesks || 0,
      company.companyDetails?.cabinDesks || 0,
    );
  }

  // A tenant whose contract has now expired — or who declined to renew — should
  // not keep holding real desk inventory — release everything so a new tenant
  // can actually be assigned that space. Runs after reconciliation above so it
  // always wins.
  if (company.status === "Expired" || company.status === "Inactive") {
    await releaseAllSeatsForTenant(access.workspaceId, company._id);
  }

  // Contract or rent terms may have changed — refresh this month's receivable.
  try {
    await ensureCurrentMonthRentRecordForCompany(company);
  } catch (rentError: any) {
    console.error("Failed to refresh rent record for tenant:", rentError?.message || rentError);
  }

  return {
    tenant: await formatTenantCompany(company),
    message: "Tenant company updated successfully.",
  };
}

export async function renewTenantCompanyForCurrentUser(userId, tenantCompanyId, input) {
  const access = await resolveWorkspaceAccess(userId);
  if (!access.isAdmin && !access.hasSalesAccess && !access.hasAdminAccess) {
    const err = new Error("You do not have permission to renew tenant companies.");
    err.statusCode = 403;
    throw err;
  }

  const company = await TenantCompany.findById(tenantCompanyId);
  ensureTenantCompanyExists(company, access.workspaceId);

  const contractStart = input.contractStart ? new Date(input.contractStart) : new Date();
  const contractDurationMonths = Math.max(1, Number(input.contractDurationMonths || 12));
  const contractEnd = buildContractEndDate(contractStart, contractDurationMonths);

  company.contractStart = contractStart;
  company.contractEnd = contractEnd;
  company.contractDurationMonths = contractDurationMonths;

  if (input.creditsAllocated !== undefined) {
    company.creditsAllocated = Math.max(0, Number(input.creditsAllocated));
  }

  if (input.planType) company.planType = normalizeText(input.planType);
  if (input.notes !== undefined) company.notes = normalizeText(input.notes);

  company.creditsUsed = 0;
  company.status = "Active";

  if (input.agreementDetails && typeof input.agreementDetails === "object") {
    const ad = company.agreementDetails || {};
    for (const [key, value] of Object.entries(input.agreementDetails)) {
      if (value !== undefined) ad[key] = value;
    }
    company.agreementDetails = ad;
  }

  if (company.agreementDetails) {
    company.agreementDetails.annualIncrementDate = computeNextAnnualIncrementDate(
      company.contractStart,
      company.agreementDetails.annualIncrementPercent,
    );
  }

  if (input.billingDetails && typeof input.billingDetails === "object") {
    const bd = company.billingDetails || {};
    for (const [key, value] of Object.entries(input.billingDetails)) {
      if (value !== undefined) bd[key] = value;
    }
    company.billingDetails = { ...bd, securityDepositPaidStatus: "Pending" };
  }

  if (company.billingDetails) {
    const parsedRentDueDate = company.billingDetails.rentDueDate ? new Date(company.billingDetails.rentDueDate) : null;
    if (parsedRentDueDate && !Number.isNaN(parsedRentDueDate.getTime())) {
      company.billingDetails.rentDueDate = parsedRentDueDate;
      company.billingDetails.rentDueDay = Math.min(31, Math.max(1, parsedRentDueDate.getUTCDate()));
    } else {
      const rentDueDay = Math.round(Number(company.billingDetails.rentDueDay ?? 1));
      company.billingDetails.rentDueDay = Number.isFinite(rentDueDay)
        ? Math.min(31, Math.max(1, rentDueDay))
        : 1;
    }
  }

  await company.save();

  // Renewal may have moved the contract into a new period — refresh rent.
  try {
    await ensureCurrentMonthRentRecordForCompany(company);
  } catch (rentError: any) {
    console.error("Failed to refresh rent record after renewal:", rentError?.message || rentError);
  }

  return {
    tenant: await formatTenantCompany(company),
    message: "Tenant company renewed successfully.",
  };
}

export async function assignTenantCompanySpaceForCurrentUser(userId, tenantCompanyId, input) {
  const access = await resolveWorkspaceAccess(userId);
  if (!access.isAdmin && !access.hasSalesAccess && !access.hasAdminAccess) {
    const err = new Error("You do not have permission to assign tenant company space.");
    err.statusCode = 403;
    throw err;
  }

  const company = await TenantCompany.findById(tenantCompanyId);
  ensureTenantCompanyExists(company, access.workspaceId);

  company.space = {
    floor: normalizeText(input.floor || ""),
    seats: Array.isArray(input.seats) ? input.seats.map((s) => normalizeText(s)).filter(Boolean) : [],
    assignedDate: new Date(),
  };

  await company.save();

  return {
    tenant: await formatTenantCompany(company),
    message: "Tenant space assignment saved successfully.",
  };
}

// Early exit: an Active/Expiring-Soon tenant leaving after their lock-in has
// ended. Releases every desk they hold back to the vacant pool and marks them
// Inactive — reactivating later requires assigning them a fresh space (see
// reactivateTenantCompanyForCurrentUser).
export async function deactivateTenantCompanyForCurrentUser(userId, tenantCompanyId) {
  const access = await resolveWorkspaceAccess(userId);
  if (!access.isAdmin && !access.hasSalesAccess && !access.hasAdminAccess) {
    const err = new Error("You do not have permission to deactivate tenant companies.");
    err.statusCode = 403;
    throw err;
  }

  const company = await TenantCompany.findById(tenantCompanyId);
  ensureTenantCompanyExists(company, access.workspaceId);

  const currentStatus = company.status === "Inactive" ? "Inactive" : deriveTenantStatus(company.contractEnd);
  if (currentStatus !== "Active" && currentStatus !== "Expiring Soon") {
    const err = new Error("Only active tenants can be deactivated.");
    err.statusCode = 400;
    throw err;
  }

  if (!isTenantLockInOver(company)) {
    const err = new Error(
      `This tenant is locked in until ${formatDate(buildLockInEndDate(company.contractStart, company.agreementDetails?.lockInPeriod))}; it cannot be deactivated before then.`,
    );
    err.statusCode = 400;
    throw err;
  }

  await releaseAllSeatsForTenant(access.workspaceId, company._id);

  if (company.companyDetails) {
    company.companyDetails.openDesks = 0;
    company.companyDetails.cabinDesks = 0;
  }
  company.space = { floor: "", seats: [], assignedDate: null };
  company.status = "Inactive";
  company.inactivePeriods = [...(company.inactivePeriods || []), { from: new Date(), to: null }];

  await company.save();

  return {
    tenant: await formatTenantCompany(company),
    message: `${company.companyName || "Tenant company"} deactivated — assigned space released.`,
  };
}

// Brings an Inactive tenant back, assigning them a (possibly new) space from
// current availability and recalculating rent off that space — the security
// deposit and original contract dates/lock-in are untouched here; the deposit
// is only settled at true contract end.
export async function reactivateTenantCompanyForCurrentUser(userId, tenantCompanyId, input = {}) {
  const access = await resolveWorkspaceAccess(userId);
  if (!access.isAdmin && !access.hasSalesAccess && !access.hasAdminAccess) {
    const err = new Error("You do not have permission to reactivate tenant companies.");
    err.statusCode = 403;
    throw err;
  }

  const company = await TenantCompany.findById(tenantCompanyId);
  ensureTenantCompanyExists(company, access.workspaceId);

  if (company.status !== "Inactive") {
    const err = new Error("Only inactive tenants can be reactivated.");
    err.statusCode = 400;
    throw err;
  }

  const floor = normalizeText(input.floor || "");
  const wing = normalizeText(input.wing || "");
  const buildingName = normalizeText(input.buildingName || company.companyDetails?.buildingName || "");
  const openDesks = Math.max(0, Number(input.openDesks || 0));
  const cabinDesks = Math.max(0, Number(input.cabinDesks || 0));
  const ratePerOpenDesk = Math.max(0, Number(input.ratePerOpenDesk || 0));
  const ratePerCabinDesk = Math.max(0, Number(input.ratePerCabinDesk || 0));

  if (!floor || (openDesks <= 0 && cabinDesks <= 0)) {
    const err = new Error("Select a floor and at least one desk to reactivate this tenant.");
    err.statusCode = 400;
    throw err;
  }
  if ((openDesks > 0 && ratePerOpenDesk <= 0) || (cabinDesks > 0 && ratePerCabinDesk <= 0)) {
    const err = new Error("Set a rate for every desk type being assigned.");
    err.statusCode = 400;
    throw err;
  }

  // Throws a 409 if the floor/wing doesn't have enough vacant desks — nothing
  // below has mutated the company doc yet, so a failure here leaves it as-is.
  await reconcileTenantSeatAssignments(
    access.workspaceId,
    access.workspace.ownerId || userId,
    company._id,
    company.companyName,
    floor,
    wing,
    openDesks,
    cabinDesks,
  );

  company.companyDetails = {
    ...(company.companyDetails || {}),
    buildingName,
    floor,
    wing,
    openDesks,
    ratePerOpenDesk,
    cabinDesks,
    ratePerCabinDesk,
  };
  company.space = { floor, seats: [], assignedDate: new Date() };
  company.status = "Active";

  const openPeriod = [...(company.inactivePeriods || [])].reverse().find((period) => !period.to);
  if (openPeriod) openPeriod.to = new Date();

  if (company.billingDetails) {
    company.billingDetails.monthlyRent = resolveTenantMonthlyRent(company);
  }

  await company.save();

  try {
    await ensureCurrentMonthRentRecordForCompany(company);
  } catch (rentError) {
    console.error("Failed to refresh rent record after reactivation:", rentError?.message || rentError);
  }

  return {
    tenant: await formatTenantCompany(company),
    message: `${company.companyName || "Tenant company"} reactivated with new space assignment.`,
  };
}

export async function addTenantCompanyEmployeeForCurrentUser(userId, tenantCompanyId, input) {
  const access = await resolveWorkspaceAccess(userId);
  if (!access.isAdmin && !access.hasSalesAccess && !access.hasAdminAccess) {
    const err = new Error("You do not have permission to add employees.");
    err.statusCode = 403;
    throw err;
  }

  const company = await TenantCompany.findById(tenantCompanyId);
  ensureTenantCompanyExists(company, access.workspaceId);

  validateRequiredTenantEmployeeInput(input);

  const name = normalizeText(input.name);
  const email = normalizeText(input.email || "").toLowerCase();
  const phone = normalizeText(input.phone || "");
  const role = normalizeTenantCompanyEmployeeRole(input.role || "Employee");
  const department = normalizeTenantEmployeeDepartment(input.department || "", role);
  const designation = normalizeText(input.designation || "");

  const existingEmployee = email
    ? await TenantEmployee.findOne({ tenantCompanyId: company._id, email }).lean().exec()
    : null;

  if (email) {
    const existingUser = await HostUser.findOne({ email }).lean().exec();
    if (existingUser) {
      const err = new Error("This email is already registered. Please use a different email address.");
      err.statusCode = 409;
      throw err;
    }
  }

  if (role === "Admin") {
    // Company-wide, unlike Manager below — a tenant company has exactly one
    // Admin, who doubles as the company's primary contact / manager slot.
    const existingAdmin = await TenantEmployee.findOne({
      tenantCompanyId: company._id,
      role: "Admin",
      ...(existingEmployee?.id ? { id: { $ne: existingEmployee.id } } : {}),
    }).lean().exec();
    if (existingAdmin) {
      const err = new Error(`${company.companyName || "This company"} already has an Admin (${existingAdmin.name}). Change their role first if you want to reassign it.`);
      err.statusCode = 409;
      throw err;
    }
  }

  if (role === "Manager") {
    const existingManager = await TenantEmployee.findOne({
      tenantCompanyId: company._id,
      role: "Manager",
      department,
      ...(existingEmployee?.id ? { id: { $ne: existingEmployee.id } } : {}),
    }).lean().exec();
    if (existingManager) {
      const err = new Error(`A manager is already assigned for ${department}.`);
      err.statusCode = 409;
      throw err;
    }
  }

  const employeeId = existingEmployee ? existingEmployee.id : `TE-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const employeeData = {
    tenantCompanyId: company._id,
    workspaceId: company.workspaceId,
    id: employeeId,
    name,
    email,
    phone,
    department,
    designation,
    role,
    status: "Active",
    inviteStatus: existingEmployee?.inviteStatus || "Pending",
    invitedAt: existingEmployee?.invitedAt || null,
    inviteSentAt: existingEmployee?.inviteSentAt || null,
    inviteAcceptedAt: existingEmployee?.inviteAcceptedAt || null,
    registeredAt: existingEmployee?.registeredAt || null,
    lastLoginAt: existingEmployee?.lastLoginAt || null,
    inviteToken: existingEmployee?.inviteToken || null,
    inviteTokenExpiresAt: existingEmployee?.inviteTokenExpiresAt || null,
    tenantRole: getTenantRoleKey(role),
    tenantCompanyName: company.companyName,
    userId: existingEmployee?.userId || null,
    inviteId: existingEmployee?.inviteId || null,
  };

  const inviteSent = false;

  let employeeDoc;
  if (existingEmployee) {
    employeeDoc = await TenantEmployee.findOneAndUpdate(
      { tenantCompanyId: company._id, email },
      { $set: employeeData },
      { new: true }
    );
  } else {
    employeeDoc = await TenantEmployee.create(employeeData);
  }

  company.departments = mergeTenantDepartments(company, department);

  // Admin always claims the company's primary-contact/manager slot (there's
  // only ever one). Manager only claims it as a fallback while no Admin
  // exists yet — the uniqueness check above means this can never collide.
  if (role === "Admin") {
    company.managerEmployeeId = employeeId;
    await company.save();
  } else if (role === "Manager" && !company.managerEmployeeId) {
    company.managerEmployeeId = employeeId;
    await company.save();
  } else if (company.managerEmployeeId === employeeId) {
    company.managerEmployeeId = null;
    await company.save();
  } else if (company.isModified?.("departments")) {
    await company.save();
  }

  return {
    tenant: await formatTenantCompany(company),
    employee: employeeDoc,
    inviteSent,
    message: "Tenant employee added successfully.",
  };
}

const TENANT_EMPLOYEE_INVITE_BLOCKED_STATUSES = new Set(["registered", "logged in"]);

export async function sendTenantCompanyEmployeeInviteForCurrentUser(userId, tenantCompanyId, employeeId) {
  const access = await resolveWorkspaceAccess(userId);
  if (!access.isAdmin && !access.hasSalesAccess && !access.hasAdminAccess) {
    const err = new Error("You do not have permission to send invites.");
    err.statusCode = 403;
    throw err;
  }

  const company = await TenantCompany.findById(tenantCompanyId);
  ensureTenantCompanyExists(company, access.workspaceId);

  const employee = await TenantEmployee.findOne({ tenantCompanyId: company._id, id: employeeId });
  if (!employee) {
    const err = new Error("Tenant employee not found.");
    err.statusCode = 404;
    throw err;
  }

  if (TENANT_EMPLOYEE_INVITE_BLOCKED_STATUSES.has(String(employee.inviteStatus || "").toLowerCase())) {
    const err = new Error("This employee has already registered and no longer needs an invite.");
    err.statusCode = 409;
    throw err;
  }

  const email = normalizeText(employee.email || "").toLowerCase();
  if (!email) {
    const err = new Error("Employee has no email on file to send the invite to.");
    err.statusCode = 400;
    throw err;
  }

  const rawToken = crypto.randomBytes(32).toString("hex");
  const now = new Date();
  const frontendBase = resolveFrontendBaseUrl("http://localhost:3006");
  const inviteUrl = `${frontendBase}/register?inviteToken=${rawToken}&email=${encodeURIComponent(email)}&fullName=${encodeURIComponent(employee.name)}`;

  await sendEmployeeInviteEmail(email, employee.name, access.user?.name || "Administration", employee.role, company.companyName, inviteUrl);

  employee.inviteToken = rawToken;
  employee.inviteTokenExpiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  employee.inviteStatus = "Invited";
  employee.invitedAt = employee.invitedAt || now;
  employee.inviteSentAt = now;
  await employee.save();

  return {
    tenant: await formatTenantCompany(company),
    employee,
    message: "Invite sent successfully.",
  };
}

export async function updateTenantCompanyEmployeeForCurrentUser(userId, tenantCompanyId, employeeId, input) {
  const access = await resolveWorkspaceAccess(userId);
  if (!access.isAdmin && !access.hasSalesAccess && !access.hasAdminAccess) {
    const err = new Error("You do not have permission to update employees.");
    err.statusCode = 403;
    throw err;
  }

  const company = await TenantCompany.findById(tenantCompanyId);
  ensureTenantCompanyExists(company, access.workspaceId);

  const employee = await TenantEmployee.findOne({ tenantCompanyId: company._id, id: employeeId });
  if (!employee) {
    const err = new Error("Tenant employee not found.");
    err.statusCode = 404;
    throw err;
  }

  if (input.name !== undefined) employee.name = normalizeText(input.name);
  if (input.phone !== undefined) employee.phone = normalizeText(input.phone);
  const nextRole = input.role !== undefined ? normalizeTenantCompanyEmployeeRole(input.role) : normalizeTenantCompanyEmployeeRole(employee.role);
  if (input.department !== undefined || input.role !== undefined) {
    employee.department = normalizeTenantEmployeeDepartment(input.department ?? employee.department, nextRole);
    company.departments = mergeTenantDepartments(company, employee.department);
  }
  if (input.designation !== undefined) employee.designation = normalizeText(input.designation);
  if (input.role !== undefined) {
    const newRole = nextRole;
    if (newRole === "Admin" && employee.role !== "Admin") {
      // Company-wide, unlike Manager below — a tenant company has exactly
      // one Admin, who doubles as the company's primary contact / manager slot.
      const existingAdmin = await TenantEmployee.findOne({
        tenantCompanyId: company._id,
        role: "Admin",
        id: { $ne: employee.id },
      }).lean().exec();
      if (existingAdmin) {
        const err = new Error(`${company.companyName || "This company"} already has an Admin (${existingAdmin.name}). Change their role first if you want to reassign it.`);
        err.statusCode = 409;
        throw err;
      }
    }
    if (newRole === "Manager" && (employee.role !== "Manager" || normalizeText(input.department || ""))) {
      const existingManager = await TenantEmployee.findOne({
        tenantCompanyId: company._id,
        role: "Manager",
        department: employee.department,
        id: { $ne: employee.id },
      }).lean().exec();
      if (existingManager) {
        const err = new Error(`A manager is already assigned for ${employee.department}.`);
        err.statusCode = 409;
        throw err;
      }
    }
    employee.role = newRole;
    employee.tenantRole = getTenantRoleKey(newRole);
    // Admin always claims the company's primary-contact/manager slot (there's
    // only ever one). Manager only claims it as a fallback while no Admin
    // exists yet — the uniqueness check above means this can never collide.
    if (newRole === "Admin") {
      company.managerEmployeeId = employee.id;
      await company.save();
    } else if (newRole === "Manager") {
      if (!company.managerEmployeeId) {
        company.managerEmployeeId = employee.id;
        await company.save();
      }
    } else if (company.managerEmployeeId === employee.id) {
      company.managerEmployeeId = null;
      await company.save();
    }
  }
  if (company.isModified?.("departments")) await company.save();
  await employee.save();

  return {
    tenant: await formatTenantCompany(company),
    employee,
    message: "Tenant employee updated successfully.",
  };
}

export async function updateTenantCompanyEmployeeStatusForCurrentUser(userId, tenantCompanyId, employeeId, input) {
  const access = await resolveWorkspaceAccess(userId);
  if (!access.isAdmin && !access.hasSalesAccess && !access.hasAdminAccess) {
    const err = new Error("You do not have permission to update employee status.");
    err.statusCode = 403;
    throw err;
  }

  const company = await TenantCompany.findById(tenantCompanyId);
  ensureTenantCompanyExists(company, access.workspaceId);

  const employee = await TenantEmployee.findOne({ tenantCompanyId: company._id, id: employeeId });
  if (!employee) {
    const err = new Error("Tenant employee not found.");
    err.statusCode = 404;
    throw err;
  }

  employee.status = input.status === "Inactive" ? "Inactive" : "Active";
  if (input.status === "Inactive" && company.managerEmployeeId === employee.id) {
    company.managerEmployeeId = null;
    employee.role = "Employee";
    employee.tenantRole = getTenantRoleKey("Employee");
    await company.save();
  }
  await employee.save();

  return {
    tenant: await formatTenantCompany(company),
    employee,
    message: "Tenant employee status updated successfully.",
  };
}

export async function deleteTenantCompanyEmployeeForCurrentUser(userId, tenantCompanyId, employeeId) {
  const access = await resolveWorkspaceAccess(userId);
  if (!access.isAdmin && !access.hasSalesAccess && !access.hasAdminAccess) {
    const err = new Error("You do not have permission to remove employees.");
    err.statusCode = 403;
    throw err;
  }

  const company = await TenantCompany.findById(tenantCompanyId);
  ensureTenantCompanyExists(company, access.workspaceId);

  const employee = await TenantEmployee.findOne({ tenantCompanyId: company._id, id: employeeId });
  if (!employee) {
    const err = new Error("Tenant employee not found.");
    err.statusCode = 404;
    throw err;
  }

  await TenantEmployee.deleteOne({ tenantCompanyId: company._id, id: employeeId });

  if (company.managerEmployeeId === employeeId) {
    company.managerEmployeeId = null;
    await company.save();
  }

  return {
    tenant: await formatTenantCompany(company),
    removedEmployee: employee,
    message: "Tenant employee removed successfully.",
  };
}

export async function assignTenantCompanyManagerForCurrentUser(userId, tenantCompanyId, input) {
  const access = await resolveWorkspaceAccess(userId);
  if (!access.isAdmin && !access.hasSalesAccess && !access.hasAdminAccess) {
    const err = new Error("You do not have permission to assign manager.");
    err.statusCode = 403;
    throw err;
  }

  const company = await TenantCompany.findById(tenantCompanyId);
  ensureTenantCompanyExists(company, access.workspaceId);

  const targetEmployee = await TenantEmployee.findOne({ tenantCompanyId: company._id, id: input.employeeId });
  if (!targetEmployee) {
    const err = new Error("Tenant employee not found.");
    err.statusCode = 404;
    throw err;
  }

  if (targetEmployee.status === "Inactive") {
    const err = new Error("Inactive employees cannot be assigned as manager.");
    err.statusCode = 400;
    throw err;
  }

  const managerDepartment = normalizeTenantEmployeeDepartment(input.department || targetEmployee.department, "Manager");
  if (!managerDepartment) {
    const err = new Error("Department is required to assign a manager.");
    err.statusCode = 400;
    throw err;
  }

  await TenantEmployee.updateMany(
    { tenantCompanyId: company._id, department: managerDepartment, id: { $ne: input.employeeId }, role: "Manager" },
    { $set: { role: "Employee", tenantRole: getTenantRoleKey("Employee") } }
  );

  targetEmployee.department = managerDepartment;
  targetEmployee.role = "Manager";
  targetEmployee.tenantRole = getTenantRoleKey("Manager");
  await targetEmployee.save();

  if (!company.managerEmployeeId) company.managerEmployeeId = targetEmployee.id;
  company.departments = mergeTenantDepartments(company, managerDepartment);
  await company.save();

  return {
    tenant: await formatTenantCompany(company),
    manager: targetEmployee,
    message: "Tenant company manager updated successfully.",
  };
}

// Admin is company-wide and unique (unlike Manager above, which is
// per-department) — reassigning it means demoting whoever currently holds it.
export async function assignTenantCompanyAdminForCurrentUser(userId, tenantCompanyId, input) {
  const access = await resolveWorkspaceAccess(userId);
  if (!access.isAdmin && !access.hasSalesAccess && !access.hasAdminAccess) {
    const err = new Error("You do not have permission to assign admin.");
    err.statusCode = 403;
    throw err;
  }

  const company = await TenantCompany.findById(tenantCompanyId);
  ensureTenantCompanyExists(company, access.workspaceId);

  const targetEmployee = await TenantEmployee.findOne({ tenantCompanyId: company._id, id: input.employeeId });
  if (!targetEmployee) {
    const err = new Error("Tenant employee not found.");
    err.statusCode = 404;
    throw err;
  }

  if (targetEmployee.status === "Inactive") {
    const err = new Error("Inactive employees cannot be assigned as admin.");
    err.statusCode = 400;
    throw err;
  }

  if (targetEmployee.role !== "Admin") {
    // The previous Admin's department ("All") means nothing to a demoted
    // Employee — restore the department they had before becoming Admin.
    const previousAdmins = await TenantEmployee.find({
      tenantCompanyId: company._id, role: "Admin", id: { $ne: input.employeeId },
    });
    await Promise.all(previousAdmins.map((emp) =>
      TenantEmployee.updateOne(
        { _id: emp._id },
        { $set: { role: "Employee", department: emp.departmentBeforeAdmin || "", tenantRole: getTenantRoleKey("Employee") } }
      )
    ));

    targetEmployee.departmentBeforeAdmin = targetEmployee.department;
    targetEmployee.department = "All";
    targetEmployee.role = "Admin";
    targetEmployee.tenantRole = getTenantRoleKey("Admin");
    await targetEmployee.save();
  }

  company.managerEmployeeId = targetEmployee.id;
  await company.save();

  return {
    tenant: await formatTenantCompany(company),
    admin: targetEmployee,
    message: "Tenant company admin updated successfully.",
  };
}

export async function uploadTenantCompanyAgreementDocumentsForCurrentUser(userId, tenantCompanyId, files) {
  const access = await resolveWorkspaceAccess(userId);
  if (!access.isAdmin && !access.hasSalesAccess && !access.hasAdminAccess) {
    const err = new Error("You do not have permission to upload documents.");
    err.statusCode = 403;
    throw err;
  }

  const normalizedFiles = Array.isArray(files) ? files.filter(Boolean) : [];
  if (normalizedFiles.length === 0) {
    const err = new Error("No agreement documents uploaded.");
    err.statusCode = 400;
    throw err;
  }

  const company = await TenantCompany.findById(tenantCompanyId);
  ensureTenantCompanyExists(company, access.workspaceId);

  const uploadedDocuments = await Promise.all(
    normalizedFiles.map(async (file) => {
      const timestamp = Date.now();
      const safeName = (file.originalname || "document").replace(/[^a-zA-Z0-9._-]/g, "_");
      const route = `tenant-companies/${access.workspaceId}/${tenantCompanyId}/${timestamp}-${safeName}`;
      let s3Result;
      try {
        s3Result = await uploadFileToS3(route, file);
      } catch {
        s3Result = { id: route, url: "" };
      }
      return await TenantAgreementDocument.create({
        tenantCompanyId: company._id,
        workspaceId: company.workspaceId,
        name: file.originalname || "document",
        type: file.mimetype || "document",
        mimeType: file.mimetype || "",
        size: formatFileSize(file.size),
        url: s3Result.url || "",
        publicId: s3Result.id || route,
        uploadedAt: new Date(),
      });
    }),
  );

  return {
    tenant: await formatTenantCompany(company),
    agreementDocuments: uploadedDocuments,
    message: "Tenant company agreement documents uploaded successfully.",
  };
}

export async function getMyTenantCompanyCreditRequestsForCurrentUser(userId) {
  const { tenantCompanyId } = await resolveTenantEmployeeForCurrentUser(userId);

  const tenantCompany = await TenantCompany.findById(tenantCompanyId).lean();
  if (!tenantCompany) {
    return { tenant: null, creditRequests: [], creditRequestSummary: { total: 0, pending: 0, completed: 0, rejected: 0 } };
  }

  const creditRequests = await TenantCreditRequest.find({ tenantCompanyId: tenantCompany._id }).sort({ requestedAt: -1 }).lean().exec();
  const formattedTenant = await formatTenantCompany(tenantCompany);

  return {
    tenant: formattedTenant,
    creditRequests,
    creditRequestSummary: {
      total: creditRequests.length,
      pending: creditRequests.filter((r) => r.status === "PENDING_SALES_APPROVAL").length,
      completed: creditRequests.filter((r) => r.status === "COMPLETED").length,
      rejected: creditRequests.filter((r) => ["REJECTED", "PAYMENT_FAILED", "PAYMENT_REJECTED"].includes(r.status)).length,
    },
  };
}

export async function createMyTenantCompanyCreditRequestForCurrentUser(userId, input) {
  const { user, employee, tenantCompanyId, canManage } = await resolveTenantEmployeeForCurrentUser(userId);

  if (!canManage) {
    const err = new Error("Only tenant admins and managers can request credits.");
    err.statusCode = 403;
    throw err;
  }

  const company = await TenantCompany.findById(tenantCompanyId);
  if (!company) {
    const err = new Error("Tenant company not found for your account.");
    err.statusCode = 404;
    throw err;
  }

  const requestedCredits = Math.max(1, Math.min(100000, Number(input.requestedCredits || 0)));
  // Rate is negotiated per company on the tenant record (Sales sets it from
  // the tenant company form). Fall back to the standard 10 for legacy
  // companies created before the field existed.
  const ratePerCredit = Number(company.creditConfiguration?.ratePerCredit ?? 10) > 0
    ? Number(company.creditConfiguration.ratePerCredit)
    : 10;
  const now = new Date();
  const request = await TenantCreditRequest.create({
    tenantCompanyId: company._id,
    workspaceId: company.workspaceId,
    id: `CRQ-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    requestedCredits,
    approvedCredits: 0,
    ratePerCredit,
    totalAmount: roundNumber(requestedCredits * ratePerCredit),
    status: "PENDING_SALES_APPROVAL",
    invoiceStatus: "Pending",
    requestedReason: normalizeText(input.requestedReason || ""),
    requestedByUserId: userId,
    requestedByName: normalizeText(user?.name || employee?.name || ""),
    requestedByEmail: normalizeText(user?.email || "").toLowerCase(),
    actionHistory: [{
      action: "REQUEST_CREATED",
      status: "PENDING_SALES_APPROVAL",
      note: normalizeText(input.requestedReason || ""),
      actorUserId: userId,
      actorName: normalizeText(user?.name || employee?.name || ""),
      at: now,
    }],
    requestedAt: now,
  });

  return {
    creditRequest: request,
    message: "Tenant credit request submitted successfully.",
  };
}

export async function submitMyTenantCompanyCreditRequestPaymentForCurrentUser(userId, requestId, input, file) {
  if (!file?.buffer?.length) {
    const err = new Error("Payment proof screenshot is required.");
    err.statusCode = 400;
    throw err;
  }

  const user = await HostUser.findById(userId).lean();

  // Use tenant-specific resolver (not workspace membership)
  const employee = await TenantEmployee.findOne({
    status: "Active",
    $or: [
      { userId: user?._id },
      { email: normalizeText(user?.email || "").toLowerCase() },
    ],
  }).lean();

  if (!employee) {
    const err = new Error("No active tenant employee record found for your account.");
    err.statusCode = 403;
    throw err;
  }

  const request = await TenantCreditRequest.findOne({ tenantCompanyId: employee.tenantCompanyId, id: requestId });
  if (!request) {
    const err = new Error("Credit request not found.");
    err.statusCode = 404;
    throw err;
  }

  if (request.status !== "APPROVED_AWAITING_PAYMENT") {
    const err = new Error("This credit request is not ready for payment submission.");
    err.statusCode = 409;
    throw err;
  }

  // Upload the payment proof to S3 (mirrors the agreement-document upload pattern).
  const timestamp = Date.now();
  const safeName = (file.originalname || "payment-proof").replace(/[^a-zA-Z0-9._-]/g, "_");
  const route = `tenant-companies/${employee.workspaceId}/${employee.tenantCompanyId}/credit-requests/${request.id || requestId}/${timestamp}-${safeName}`;
  let s3Result;
  try {
    s3Result = await uploadFileToS3(route, file);
  } catch {
    s3Result = { id: route, url: "" };
  }

  const now = new Date();
  request.status = "PAYMENT_SUBMITTED";
  request.paymentTransactionId = normalizeText(input?.transactionId || "");
  request.paymentProofFileName = file.originalname || "payment-proof";
  request.paymentProofFileUrl = s3Result.url || "";
  request.paymentProofPublicId = s3Result.id || route;
  request.paymentSubmittedAt = now;
  request.updatedAt = now;
  request.actionHistory.push({
    action: "PAYMENT_SUBMITTED",
    status: "PAYMENT_SUBMITTED",
    note: normalizeText(input?.transactionId ? `Transaction ID: ${input.transactionId}` : "Payment proof uploaded."),
    actorUserId: userId,
    actorName: normalizeText(user?.name || ""),
    at: now,
  });

  await request.save();

  return {
    creditRequest: request,
    message: "Payment proof submitted successfully.",
  };
}

// ============================================================================
// Tenant rent (self-service)
// ============================================================================

export async function getMyTenantCompanyRentForCurrentUser(userId) {
  const { tenantCompanyId } = await resolveTenantEmployeeForCurrentUser(userId);

  const [company, records] = await Promise.all([
    TenantCompany.findById(tenantCompanyId).lean(),
    TenantRent.find({ tenantCompanyId }).sort({ dueDate: -1 }).limit(120).lean().exec(),
  ]);
  if (!company) {
    const err = new Error("Tenant company not found.");
    err.statusCode = 404;
    throw err;
  }

  const now = new Date();
  const rentRecords = (records || []).map((record) => formatTenantRentRecord(record, now));

  return {
    company: {
      id: company._id?.toString?.() || "",
      companyName: company.companyName || "",
      tenantCode: company.tenantCode || "",
      monthlyRent: resolveTenantMonthlyRent(company),
      rentDueDate: company?.billingDetails?.rentDueDate || null,
      rentDueDay: Math.min(31, Math.max(1, Math.round(Number(company?.billingDetails?.rentDueDay) || 1))),
    },
    rentRecords,
    message: "Tenant rent records loaded successfully.",
  };
}

export async function submitMyTenantCompanyRentPaymentForCurrentUser(userId, rentId, input = {}, file) {
  if (!file?.buffer?.length) {
    const err = new Error("Payment proof screenshot is required.");
    err.statusCode = 400;
    throw err;
  }

  const user = await HostUser.findById(userId).lean();

  // Use tenant-specific resolver (not workspace membership) — same as the
  // credit-request payment submission.
  const employee = await TenantEmployee.findOne({
    status: "Active",
    $or: [
      { userId: user?._id },
      { email: normalizeText(user?.email || "").toLowerCase() },
    ],
  }).lean();

  if (!employee) {
    const err = new Error("No active tenant employee record found for your account.");
    err.statusCode = 403;
    throw err;
  }

  const tenantRole = getTenantRoleKey(employee.role).toLowerCase();
  const canManage = ["tenant-admin", "admin", "manager"].some((r) => tenantRole.includes(r));
  if (!canManage) {
    const err = new Error("Only tenant admins and managers can submit rent payments.");
    err.statusCode = 403;
    throw err;
  }

  const rent = await TenantRent.findOne({ tenantCompanyId: employee.tenantCompanyId, id: rentId });
  if (!rent) {
    const err = new Error("Rent record not found.");
    err.statusCode = 404;
    throw err;
  }

  if (rent.status === "Paid") {
    const err = new Error("This rent is already fully paid.");
    err.statusCode = 409;
    throw err;
  }
  if (rent.status !== "Due" && rent.status !== "Proof Submitted") {
    const err = new Error("This rent record is not open for payment submission.");
    err.statusCode = 409;
    throw err;
  }

  // Payment window opens on the 1st of the billing month. Per business
  // decision it no longer CLOSES — an overdue month stays submittable in any
  // later month (Finance still verifies every installment), so only payments
  // BEFORE the window opens are rejected here.
  const paymentWindow = getRentPaymentWindow(rent.dueDate);
  if (paymentWindow && Date.now() < paymentWindow.start.getTime()) {
    const fmt = (d: Date) => d.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
    const err = new Error(`Payments for this rent open on ${fmt(paymentWindow.start)} (due ${fmt(new Date(rent.dueDate))}).`);
    err.statusCode = 403;
    throw err;
  }

  // Installment amount: default remaining balance, but tenants may pay in
  // chunks — amount must be positive and cannot exceed what is still owed.
  const amount = Math.max(0, Number(input?.amount || 0));
  const verifiedTotal = (Array.isArray(rent.payments) ? rent.payments : [])
    .filter((p) => p?.status === "Verified")
    .reduce((s, p) => s + Number(p?.amount || 0), 0);
  const remaining = Math.max(0, Number(rent.amount || 0) - verifiedTotal);
  if (!(amount > 0)) {
    const err = new Error("A payment amount greater than zero is required.");
    err.statusCode = 400;
    throw err;
  }
  if (amount > remaining) {
    const err = new Error(`Payment amount cannot exceed the remaining rent of ${remaining}.`);
    err.statusCode = 409;
    throw err;
  }

  // Upload the payment proof to S3 (mirrors the credit-request proof upload).
  const timestamp = Date.now();
  const safeName = (file.originalname || "rent-payment-proof").replace(/[^a-zA-Z0-9._-]/g, "_");
  const route = `tenant-companies/${employee.workspaceId}/${employee.tenantCompanyId}/rent/${rent.id || rentId}/${timestamp}-${safeName}`;
  let s3Result;
  try {
    s3Result = await uploadFileToS3(route, file);
  } catch {
    s3Result = { id: route, url: "" };
  }

  const now = new Date();
  if (!Array.isArray(rent.payments)) rent.payments = [];
  rent.payments.push({
    id: `RTP-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    amount,
    transactionReference: normalizeText(input?.transactionReference || ""),
    proof: {
      fileName: file.originalname || "rent-payment-proof",
      fileUrl: s3Result.url || "",
      publicId: s3Result.id || route,
      mimeType: file.mimetype || "",
      size: file.size ? String(file.size) : "",
    },
    status: "Submitted",
    submittedById: userId,
    submittedByName: normalizeText(user?.name || user?.fullName || ""),
    submittedAt: now,
  });
  // Back-compat: mirror the latest proof onto the top-level fields.
  rent.status = "Proof Submitted";
  rent.transactionReference = normalizeText(input?.transactionReference || "");
  rent.paymentProof = rent.payments[rent.payments.length - 1].proof;
  rent.submittedById = userId;
  rent.submittedByName = normalizeText(user?.name || user?.fullName || "");
  rent.submittedAt = now;
  rent.rejection = { reason: "", rejectedById: null, rejectedByName: "", rejectedAt: null };
  rent.actionHistory.push({
    action: "PAYMENT_SUBMITTED",
    status: "Proof Submitted",
    note: normalizeText(input?.transactionReference ? `Transaction reference: ${input.transactionReference}` : "Payment proof uploaded."),
    actorUserId: userId,
    actorName: normalizeText(user?.name || ""),
    at: now,
  });

  await rent.save();

  return {
    rentRecord: formatTenantRentRecord(rent.toObject(), now),
    message: "Rent payment proof submitted. Awaiting finance verification.",
  };
}

export async function confirmTenantCreditRequestPaymentForCurrentUser(userId, tenantCompanyId, requestId, input = {}) {
  const access = await resolveWorkspaceAccess(userId);

  if (!access.isAdmin && !access.hasSalesAccess) {
    const err = new Error("You do not have permission to confirm payments. Sales access required.");
    err.statusCode = 403;
    throw err;
  }

  const request = await TenantCreditRequest.findOne({
    tenantCompanyId,
    id: requestId,
  });

  if (!request) {
    const err = new Error("Credit request not found.");
    err.statusCode = 404;
    throw err;
  }

  if (request.status !== "PAYMENT_SUBMITTED") {
    const err = new Error("Only requests with status PAYMENT_SUBMITTED can be confirmed.");
    err.statusCode = 409;
    throw err;
  }

  const now = new Date();
  const actorName = normalizeText(access.user?.name || "");

  request.status = "PAYMENT_CONFIRMED";
  request.financeVerifiedByUserId = userId;
  request.financeVerifiedByName = actorName;
  request.financeVerifiedAt = now;
  request.paidAt = now;

  if (input.financeNote !== undefined) {
    request.financeNote = normalizeText(input.financeNote);
  }

  request.actionHistory.push({
    action: "PAYMENT_CONFIRMED",
    status: "PAYMENT_CONFIRMED",
    note: normalizeText(input.financeNote || "Payment confirmed by finance/sales."),
    actorUserId: userId,
    actorName,
    at: now,
  });

  request.updatedAt = now;
  await request.save();

  return {
    creditRequest: request,
    message: "Payment confirmed successfully. Status changed to PAYMENT_CONFIRMED.",
  };
}

export async function updateTenantCompanyCreditRequestForCurrentUser(userId, tenantCompanyId, requestId, input) {
  const access = await resolveWorkspaceAccess(userId);
  if (!access.isAdmin && !access.hasSalesAccess) {
    const err = new Error("You do not have permission to update credit requests. Sales department access required.");
    err.statusCode = 403;
    throw err;
  }

  const company = await TenantCompany.findById(tenantCompanyId);
  ensureTenantCompanyExists(company, access.workspaceId);

  const request = await TenantCreditRequest.findOne({ tenantCompanyId: company._id, id: requestId });
  if (!request) {
    const err = new Error("Credit request not found.");
    err.statusCode = 404;
    throw err;
  }

  const now = new Date();
  const actorName = normalizeText(access.user?.name || "");
  const previousStatus = request.status;

  // --- Allowed forward state transitions (state machine) ---
  const allowedTransitions = {
    LOW_CREDITS_ALERT: ["PENDING_SALES_APPROVAL", "REJECTED"],
    PENDING_SALES_APPROVAL: ["APPROVED_AWAITING_PAYMENT", "REJECTED"],
    APPROVED_AWAITING_PAYMENT: ["PAYMENT_SUBMITTED", "REJECTED", "PAYMENT_REJECTED"],
    PAYMENT_SUBMITTED: ["PAYMENT_CONFIRMED", "PAYMENT_FAILED", "PAYMENT_REJECTED"],
    PAYMENT_CONFIRMED: ["INVOICE_GENERATED", "CREDITS_ADDED", "COMPLETED"],
    INVOICE_GENERATED: ["CREDITS_ADDED", "COMPLETED"],
    CREDITS_ADDED: ["COMPLETED"],
    COMPLETED: [],
    REJECTED: [],
    PAYMENT_FAILED: ["PAYMENT_SUBMITTED", "PAYMENT_REJECTED", "REJECTED"],
    PAYMENT_REJECTED: ["APPROVED_AWAITING_PAYMENT", "REJECTED"],
  };

  let nextStatus = previousStatus;
  if (input.status && input.status !== previousStatus) {
    const permitted = allowedTransitions[previousStatus] || [];
    if (!permitted.includes(input.status)) {
      const err = new Error(`Invalid status transition from ${previousStatus} to ${input.status}.`);
      err.statusCode = 409;
      throw err;
    }
    nextStatus = input.status;
    request.status = nextStatus;
  }

  // --- Apply editable fields ---
  if (input.salesNote !== undefined) request.salesNote = normalizeText(input.salesNote);
  if (input.financeNote !== undefined) request.financeNote = normalizeText(input.financeNote);
  if (input.approvedCredits !== undefined) request.approvedCredits = Math.max(0, Number(input.approvedCredits));
  if (input.paymentTransactionId !== undefined) request.paymentTransactionId = normalizeText(input.paymentTransactionId);
  if (input.paymentFailureReason !== undefined) request.paymentFailureReason = normalizeText(input.paymentFailureReason);

  // --- Recalculate totalAmount whenever approved credits or rate change ---
  const effectiveCredits = Number(request.approvedCredits || 0) || Number(request.requestedCredits || 0);
  request.totalAmount = Math.max(0, roundNumber(effectiveCredits * (request.ratePerCredit || 0)));

  // --- Side effects for specific transitions ---
  if (nextStatus === "APPROVED_AWAITING_PAYMENT") {
    request.reviewedByUserId = userId;
    request.reviewedByName = actorName;
    request.reviewedAt = now;
    // Lock in the approved credit count if not explicitly provided.
    if (!request.approvedCredits) request.approvedCredits = Number(request.requestedCredits || 0);
  }

  if (nextStatus === "PAYMENT_CONFIRMED") {
    request.financeVerifiedByUserId = userId;
    request.financeVerifiedByName = actorName;
    request.financeVerifiedAt = now;
    request.paidAt = now;
  }

  // --- Credits addition with idempotency guard ---
  // Only add credits once: when transitioning into CREDITS_ADDED/COMPLETED
  // from a state that has not yet credited the tenant.
  if (["CREDITS_ADDED", "COMPLETED"].includes(nextStatus) && !request.creditsAddedAt) {
    const addCredits = roundNumber(request.approvedCredits || request.requestedCredits || 0);
    company.creditsAllocated = Math.max(0, roundNumber(company.creditsAllocated || 0) + addCredits);
    company.addOnCredits = {
      ...(company.addOnCredits || {}),
      purchasedCredits: Math.max(0, roundNumber(company.addOnCredits?.purchasedCredits || 0) + addCredits),
      remainingCredits: Math.max(0, roundNumber(company.addOnCredits?.remainingCredits || 0) + addCredits),
    };
    request.creditsAddedAt = now;
    request.creditsAddedByUserId = userId;
    request.creditsAddedByName = actorName;
    request.completedAt = now;
    request.status = "COMPLETED";
    nextStatus = "COMPLETED";
    await company.save();
  }

  // --- Audit trail: record an action entry for every transition + note edits ---
  if (nextStatus !== previousStatus || input.salesNote !== undefined || input.financeNote !== undefined) {
    request.actionHistory.push({
      action: nextStatus !== previousStatus ? nextStatus : "NOTE_UPDATED",
      status: nextStatus,
      note: normalizeText(input.salesNote || input.financeNote || input.paymentFailureReason || ""),
      actorUserId: userId,
      actorName,
      at: now,
    });
  }

  request.updatedAt = now;
  await request.save();

  return {
    creditRequest: request,
    message: "Tenant credit request updated successfully.",
  };
}

export async function getPendingPaymentVerificationsForCurrentUser(userId, requestedWorkspaceId = "") {
  const access = await resolveWorkspaceAccess(userId);
  if (!access.isAdmin && !access.hasSalesAccess) {
    const err = new Error("You do not have permission to view pending payments. Sales access required.");
    err.statusCode = 403;
    throw err;
  }

  // The caller passes a unit id only after the route checked it belongs to
  // them; otherwise the read stays on the active workspace.
  const workspaceId = String(requestedWorkspaceId || access.workspaceId);

  const requests = await TenantCreditRequest.find({
    workspaceId,
    status: "PAYMENT_SUBMITTED",
  })
    .sort({ paymentSubmittedAt: -1 })
    .lean()
    .exec();

  return {
    data: requests,
    message: "Pending payment verifications fetched successfully.",
  };
}
