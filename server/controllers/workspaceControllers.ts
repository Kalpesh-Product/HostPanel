// @ts-nocheck
import Company from "../models/Company.js";
import HostUser from "../models/HostUser.js";
import Workspace from "../models/Workspace.js";
import WorkspaceMember from "../models/WorkspaceMember.js";
import { Role } from "../models/Role.js";
import Department from "../models/Department.js";
import { MeetingRoomBooking } from "../models/MeetingRoomBooking.js";
import { Ticket } from "../models/Ticket.js";
import { buildWorkspaceModuleCatalog, buildWorkspaceModulesStructure, getEffectiveEnabledModuleIds, getWorkspaceVerticalKeys } from "../config/workspaceModuleCatalog.js";
import { ensureEmployeeProfileForMember } from "../services/core/hr.service.js";
import { sendMail } from "../config/mailer.js";
import { getCountryBillingDefaults, normalizeBillingConfig } from "../utils/workspaceBilling.js";
import { recalcResourceDailyPricesForWorkspace } from "../services/resourceService.js";
import { resolveRequestedWorkspaceId } from "../utils/workspaceScope.js";
import { isValidCurrency, isValidTimeZone, normalizeCurrency, normalizeTimeZone } from "../utils/workspaceLocalization.js";
import {
  resolveAccountPlan,
  syncAccountWorkspacePlans,
  getWorkspaceLimitForPlan,
  getActiveWorkspaceLimitForPlan,
  countAccountWorkspaces,
  countActiveAccountWorkspaces,
  resolveMainWorkspaceId,
} from "../utils/accountPlan.js";
import HostLeadCompany from "../models/HostLeadCompany.js";
import { uploadFileToS3 } from "../config/s3config.js";

// Resolves the plan-billing-cycle fields for a brand-new workspace at the
// moment it's created. Plan is an account-level entitlement (see the
// isAdditionalWorkspaceMode note above `completeWorkspaceSetup`), so:
//  - Basic never has a cycle (free, no expiry).
//  - An additional unit on an already-paying account inherits the existing
//    cycle from another active workspace under the same owner, rather than
//    starting a fresh one — no new payment happens for it.
//  - The very first (primary) workspace on a paid plan reads its payment
//    confirmation from HostLeadCompany, set by MasterPanel's plan-payment
//    webhook before the invite was ever unlocked (see hostUserControllers.js
//    sendInviteEmail's payment gate) — so by the time registration reaches
//    here, a Professional/Custom plan is expected to already be paid.
const resolvePlanLifecycleFields = async ({
  effectivePlan,
  companyId,
  ownerId,
  isAdditionalWorkspaceMode,
}: {
  effectivePlan: string;
  companyId: string;
  ownerId: any;
  isAdditionalWorkspaceMode: boolean;
}) => {
  if (effectivePlan === "basic") {
    return {
      purchasedPlan: "basic",
      planStatus: "none",
      planStartDate: null,
      planExpiryDate: null,
      planLastPaidAt: null,
      billingCycle: "monthly",
      customPlanModuleIds: [],
      customPlanMonthlyPriceUsd: null,
    };
  }

  if (isAdditionalWorkspaceMode) {
    const sibling = await Workspace.findOne({
      owner: ownerId,
      selectedPlan: effectivePlan,
      planStatus: { $in: ["active", "expiring_soon"] },
    })
      .select("purchasedPlan planStatus planStartDate planExpiryDate planLastPaidAt billingCycle customPlanModuleIds customPlanMonthlyPriceUsd")
      .lean();
    if (sibling) {
      return {
        purchasedPlan: sibling.purchasedPlan || effectivePlan,
        planStatus: sibling.planStatus || "active",
        planStartDate: sibling.planStartDate || new Date(),
        planExpiryDate: sibling.planExpiryDate || null,
        planLastPaidAt: sibling.planLastPaidAt || null,
        billingCycle: sibling.billingCycle || "monthly",
        customPlanModuleIds: sibling.customPlanModuleIds || [],
        customPlanMonthlyPriceUsd: sibling.customPlanMonthlyPriceUsd ?? null,
      };
    }
    // Fall through to the HostLeadCompany lookup below if no active sibling
    // was found (shouldn't normally happen, but keeps this workspace from
    // silently having no cycle at all).
  }

  const lead = await HostLeadCompany.findOne({ companyId }).lean();
  if (lead?.paymentStatus) {
    const now = lead.paymentConfirmedAt ? new Date(lead.paymentConfirmedAt) : new Date();
    const expiry = new Date(now);
    const isAnnual = String(lead?.billingCycle || "").toLowerCase() === "annual";
    if (isAnnual) {
      expiry.setFullYear(expiry.getFullYear() + 1);
    } else {
      expiry.setMonth(expiry.getMonth() + 1);
    }
    return {
      purchasedPlan: effectivePlan,
      planStatus: "active",
      planStartDate: now,
      planExpiryDate: expiry,
      planLastPaidAt: now,
      billingCycle: isAnnual ? "annual" : "monthly",
      customPlanModuleIds: lead.customPlanModuleIds || [],
      customPlanMonthlyPriceUsd: null,
    };
  }

  // Paid plan selected but no confirmed payment on record — shouldn't be
  // reachable given the invite gate, but default to an unstarted cycle
  // rather than silently granting free access.
  return {
    purchasedPlan: effectivePlan,
    planStatus: "none",
    planStartDate: null,
    planExpiryDate: null,
    planLastPaidAt: null,
    billingCycle: "monthly",
    customPlanModuleIds: [],
    customPlanMonthlyPriceUsd: null,
  };
};

const _getRoleName = (role: any) => {
  if (!role) return "";
  if (typeof role === "object" && role.name) return String(role.name);
  return String(role);
};
const _normalizeRole = (role = "") => {
  const n = _getRoleName(role)
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, "_");
  if (n === "founder") return "owner";
  if (n === "superadmin") return "super_admin";
  return n || "employee";
};
const _getRoleBand = (role: any) => {
  const n = _normalizeRole(_getRoleName(role));
  if (n === "owner") return "owner";
  if (n === "super_admin") return "super_admin";
  if (n === "admin" || n === "admin_manager") return "admin";
  if (n === "manager") return "manager";
  return "employee";
};

// Performance is derived from what the plan actually operates on. Professional
// plan units run Tickets and Meeting Room Bookings, so their score is a blend
// of ticket resolution and booking completion. Resolved = Resolved + Closed;
// "completed" bookings only count when they were NOT rescheduled or cancelled.
const RESOLVED_TICKET_STATUSES = new Set(["Resolved", "Closed"]);
const PENDING_TICKET_STATUSES = new Set(["Open", "In Progress"]);

const computePerformanceMetrics = (tickets: any[] = [], bookings: any[] = []) => {
  const totalTickets = tickets.length;
  const resolvedTickets = tickets.filter((ticket: any) => RESOLVED_TICKET_STATUSES.has(String(ticket?.status || ""))).length;
  const pendingTickets = tickets.filter((ticket: any) => PENDING_TICKET_STATUSES.has(String(ticket?.status || ""))).length;

  const totalBookings = bookings.length;
  const completedBookings = bookings.filter((booking: any) => String(booking?.status || "") === "completed" && String(booking?.scheduleChangeType || "") !== "rescheduled").length;

  const ticketResolutionRate = totalTickets > 0 ? Math.round((resolvedTickets / totalTickets) * 100) : 0;
  const bookingCompletionRate = totalBookings > 0 ? Math.round((completedBookings / totalBookings) * 100) : 0;

  // Blend the two rates, but only over the modules that actually have data —
  // a unit that has tickets but no bookings (or vice versa) shouldn't be
  // penalized by the other module sitting at 0%.
  const overallScore =
    totalTickets > 0 && totalBookings > 0 ? Math.round((ticketResolutionRate + bookingCompletionRate) / 2) : totalTickets > 0 ? ticketResolutionRate : totalBookings > 0 ? bookingCompletionRate : 0;

  return {
    totalTickets,
    resolvedTickets,
    pendingTickets,
    totalBookings,
    completedBookings,
    ticketResolutionRate,
    bookingCompletionRate,
    overallScore,
  };
};

const normalizeStringArray = (value: unknown) => {
  const input = Array.isArray(value)
    ? value
    : String(value || "")
        .split(",")
        .map((item) => item.trim())
        .filter(Boolean);
  return input.map((item) => String(item).trim()).filter(Boolean);
};

const derivePrimaryVertical = (businessTypes: string[] = []) => {
  const normalized = businessTypes.map((item) =>
    String(item || "")
      .trim()
      .toLowerCase(),
  );
  if (normalized.includes("co-working")) return "co-working";
  if (normalized.includes("co-living")) return "co-living";
  if (normalized.includes("workation")) return "workation";
  if (normalized.includes("hostels") || normalized.includes("hostel")) return "hostel";
  if (normalized.includes("meeting rooms") || normalized.includes("meeting-rooms")) return "meeting-rooms";
  if (normalized.includes("cafe")) return "cafe";
  return "";
};

const formatIndustryFromBusinessTypes = (businessTypes: string[] = []) =>
  businessTypes
    .map((item) => String(item || "").trim())
    .filter(Boolean)
    .join(", ");

const buildAuthUserPayload = (user: any, company: any, workspaceMembership: any = null, workspaceCount = 1) => {
  // This payload is only built inside completeWorkspaceSetup, where the acting
  // user is always the workspace owner (assigned the "founder" role). Resolve
  // the role to its NAME — never leak the raw Role ObjectId to the client, and
  // never fall back to a generic label like "member".
  const membershipRoleName = workspaceMembership ? _getRoleName(workspaceMembership.role) || "founder" : null;
  const isFounderMembership = !!membershipRoleName && ["founder", "owner"].includes(String(membershipRoleName).trim().toLowerCase());

  return {
    ...user,
    companyId: company?.companyId || user?.companyId,
    effectiveNomadsCompanyId: company?.linkedNomadsCompanyId || company?.companyId || user?.companyId,
    companiesListingRequested: Boolean(company?.companiesListingRequestedAt),
    companyName: company?.companyName,
    logo: company?.logo,
    isWebsiteTemplate: company?.isWebsiteTemplate,
    hasCompletedWorkspaceSetup: Boolean(user?.hasCompletedWorkspaceSetup),
    primaryWorkspace: user?.primaryWorkspace || null,
    workspaceCount,
    isOwner: isFounderMembership,
    isFounder: isFounderMembership,
    workspaceMembership: workspaceMembership
      ? {
          role: membershipRoleName,
          isPrimary: workspaceMembership.isPrimary,
          isActive: workspaceMembership.isActive,
          isOwner: isFounderMembership,
          isFounder: isFounderMembership,
        }
      : user?.workspaceMembership || null,
  };
};

// ---------------------------------------------------------------------------
// Agreement + documents on Create Business Location
//
// Staff may attach an agreement PDF to the invite (stored on the company row).
// The founder reads it, ticks "I agree", and uploads a filled-in copy plus any
// business document. Files are uploaded as they are picked (so they survive
// the Back button between the two setup steps) and only their references are
// sent with the final setup request.
// ---------------------------------------------------------------------------
const SETUP_DOCUMENT_KINDS = ["signedAgreement", "businessDocument"];
const MAX_BUSINESS_DOCUMENTS = 5;

const setupDocumentPrefix = (companyId: string) => `host-setup-documents/${String(companyId || "").trim()}/`;

const toSafeFileName = (name: unknown) =>
  String(name || "document")
    .replace(/[^A-Za-z0-9._-]+/g, "_")
    .replace(/^_+|_+$/g, "") || "document";

// Only accept references that came from uploadSetupDocument for THIS company —
// the client sends them back verbatim, so never trust an arbitrary URL.
const normalizeSetupDocument = (doc: any, companyId: string) => {
  if (!doc || typeof doc !== "object") return null;
  const id = String(doc.id || "").trim();
  const url = String(doc.url || "").trim();
  if (!id || !url) return null;
  if (!id.startsWith(setupDocumentPrefix(companyId))) return null;
  if (!url.endsWith(`/${id}`)) return null;
  return {
    url,
    id,
    name:
      String(doc.name || "")
        .trim()
        .slice(0, 200) || toSafeFileName(id.split("/").pop()),
  };
};

const findCompanyAgreement = async (user: any) => {
  const company = (user?.companyId && (await Company.findOne({ companyId: user.companyId }).lean().exec())) || (user?.company && (await Company.findById(user.company).lean().exec())) || null;
  const agreement = (company as any)?.agreementDocument;
  return agreement?.url ? { url: agreement.url, name: agreement.name || "Agreement.pdf" } : null;
};

// GET /api/workspaces/setup-agreement
export const getSetupAgreement = async (req, res, next) => {
  try {
    const user = await HostUser.findById(req.user).select("companyId company").lean().exec();
    if (!user) return res.status(404).json({ message: "Host user not found." });
    return res.status(200).json({ agreement: await findCompanyAgreement(user) });
  } catch (error) {
    next(error);
  }
};

// POST /api/workspaces/setup-documents (multipart: file, kind)
export const uploadSetupDocument = async (req, res, next) => {
  try {
    const kind = String(req.body?.kind || "").trim();
    if (!SETUP_DOCUMENT_KINDS.includes(kind)) {
      return res.status(400).json({ message: "Unknown document type." });
    }
    if (!req.file) {
      return res.status(400).json({ message: "Choose a file to upload." });
    }
    const user = await HostUser.findById(req.user).select("companyId").lean().exec();
    if (!user?.companyId) {
      return res.status(404).json({ message: "Host user not found." });
    }

    const uploaded = await uploadFileToS3(`${setupDocumentPrefix(user.companyId)}${kind}/${Date.now()}_${toSafeFileName(req.file.originalname)}`, req.file);
    return res.status(201).json({
      document: {
        url: uploaded.url,
        id: uploaded.id,
        name: String(req.file.originalname || "").slice(0, 200) || "document",
      },
    });
  } catch (error) {
    next(error);
  }
};

export const completeWorkspaceSetup = async (req, res, next) => {
  try {
    const { workspaceDetails, selectedPlan, enabledModuleIds, additionalWorkspaceMode } = req.body;
    const isAdditionalWorkspaceMode = Boolean(additionalWorkspaceMode);

    if (!workspaceDetails || typeof workspaceDetails !== "object") {
      return res.status(400).json({ message: "Workspace details are required." });
    }
    if (!selectedPlan || !["basic", "professional", "custom"].includes(selectedPlan)) {
      return res.status(400).json({ message: "A valid selected plan is required." });
    }

    const user = await HostUser.findById(req.user);
    if (!user) {
      return res.status(404).json({ message: "Host user not found." });
    }

    if (user.primaryWorkspace && user.hasCompletedWorkspaceSetup && !isAdditionalWorkspaceMode) {
      return res.status(409).json({
        message: "Workspace setup is already completed for this user.",
      });
    }

    // Agreement + documents apply to the founder's first unit only — an
    // additional unit belongs to a company that already accepted.
    let agreementRecord = null;
    if (!isAdditionalWorkspaceMode) {
      const submitted = workspaceDetails.agreement || {};
      const sentAgreement = await findCompanyAgreement(user);
      const signedDocument = normalizeSetupDocument(submitted.signedDocument, user.companyId);
      const businessDocuments = (Array.isArray(submitted.businessDocuments) ? submitted.businessDocuments : [])
        .slice(0, MAX_BUSINESS_DOCUMENTS)
        .map((doc) => normalizeSetupDocument(doc, user.companyId))
        .filter(Boolean);

      if (businessDocuments.length === 0) {
        return res.status(400).json({
          message: "Please upload at least one business document to continue.",
        });
      }

      if (sentAgreement) {
        if (submitted.accepted !== true) {
          return res.status(400).json({
            message: "Please read and accept the agreement to continue.",
          });
        }
        if (!signedDocument) {
          return res.status(400).json({
            message: "Please upload the filled-in agreement to continue.",
          });
        }
      }

      agreementRecord = {
        accepted: Boolean(sentAgreement && submitted.accepted === true),
        acceptedAt: sentAgreement ? new Date() : null,
        agreementUrl: sentAgreement?.url || "",
        signedDocument: signedDocument || { url: "", id: "", name: "" },
        businessDocuments,
      };
    }

    // Plan is an account-level entitlement. When the founder adds another
    // workspace, it must adopt the account's plan (the highest tier among the
    // founder's existing workspaces) instead of a client-supplied/basic default
    // — this is what stops additional workspaces from landing on "basic" while
    // the account is on "professional".
    let effectivePlan = selectedPlan;
    if (isAdditionalWorkspaceMode) {
      const accountPlan = await resolveAccountPlan(user._id);
      if (accountPlan) {
        effectivePlan = accountPlan;
      }

      // Two caps: at most N units KEPT (delete to free a slot) and at most M
      // ACTIVE at once (disable one to free an active slot). A new unit is
      // created active, so both must have room.
      const keptLimit = getWorkspaceLimitForPlan(effectivePlan);
      const activeLimit = getActiveWorkspaceLimitForPlan(effectivePlan);
      const keptCount = await countAccountWorkspaces(user._id);
      const activeCount = await countActiveAccountWorkspaces(user._id);

      if (keptCount >= keptLimit) {
        return res.status(403).json({
          code: "WORKSPACE_LIMIT_REACHED",
          message: `Your ${effectivePlan} plan allows up to ${keptLimit} unit${keptLimit === 1 ? "" : "s"}. Delete a unit to add a new one.`,
        });
      }
      if (activeCount >= activeLimit) {
        return res.status(403).json({
          code: "ACTIVE_WORKSPACE_LIMIT_REACHED",
          message: `Only ${activeLimit} unit${activeLimit === 1 ? "" : "s"} can be active at a time on the ${effectivePlan} plan. Disable an active unit before adding another.`,
        });
      }
    }

    const normalizedWorkspaceName = normalizeWorkspaceName(workspaceDetails.workspaceName || "");
    const normalizedBusinessName = String(workspaceDetails.businessName || "").trim();
    const normalizedBrandName = String(workspaceDetails.brandName || "").trim();
    const requestedTimeZone = String(workspaceDetails.timezone || "").trim();
    const requestedCurrency = String(workspaceDetails.currency || "")
      .trim()
      .toUpperCase();
    const requestedCountryCode = String(workspaceDetails.countryCode || "")
      .trim()
      .toUpperCase();
    const requestedBilling = normalizeBillingConfig(workspaceDetails.billing, requestedCountryCode, workspaceDetails.state);

    if (!requestedTimeZone || !isValidTimeZone(requestedTimeZone)) {
      return res.status(400).json({
        message: "Select a valid timezone for this business location.",
      });
    }
    if (!requestedCurrency || !isValidCurrency(requestedCurrency)) {
      return res.status(400).json({
        message: "Select a valid ISO currency for this business location.",
      });
    }

    if (!normalizedWorkspaceName || !normalizedBusinessName) {
      return res.status(400).json({
        message: "Workspace name and business name are required.",
      });
    }

    const existingWorkspace = await Workspace.findOne({
      workspaceName: buildWorkspaceNameRegex(normalizedWorkspaceName),
      isActive: true,
    })
      .select("_id")
      .lean()
      .exec();
    if (existingWorkspace) {
      return res.status(409).json({ message: "Workspace name already taken." });
    }

    const normalizedBusinessTypes = normalizeStringArray(workspaceDetails.businessTypes);

    let company = (user.companyId && (await Company.findOne({ companyId: user.companyId }))) || (user.company && (await Company.findById(user.company)));

    if (!company) {
      company = await Company.create({
        companyId: user.companyId,
        companyName: normalizedBusinessName,
        companyCity: workspaceDetails.city || "",
        companyState: workspaceDetails.state || "",
        companyCountry: workspaceDetails.country || "",
        businessTypes: normalizedBusinessTypes,
        industry: formatIndustryFromBusinessTypes(normalizedBusinessTypes),
        verticalType: derivePrimaryVertical(normalizedBusinessTypes),
        vertical: derivePrimaryVertical(normalizedBusinessTypes),
        logo: null,
        isRegistered: true,
      });
      user.company = company._id;
    } else {
      company.companyName = normalizedBusinessName;
      company.companyCity = String(workspaceDetails.city || "").trim();
      company.companyState = String(workspaceDetails.state || "").trim();
      company.companyCountry = String(workspaceDetails.country || "").trim();
      company.businessTypes = normalizedBusinessTypes;
      company.industry = formatIndustryFromBusinessTypes(normalizedBusinessTypes);
      company.verticalType = derivePrimaryVertical(normalizedBusinessTypes);
      company.vertical = derivePrimaryVertical(normalizedBusinessTypes);
      // New workspaces should not inherit a stale logo from an unrelated company record.
      company.logo = null;
      company.isRegistered = true;
      await company.save();
    }

    const planLifecycleFields = await resolvePlanLifecycleFields({
      effectivePlan,
      companyId: user.companyId,
      ownerId: user._id,
      isAdditionalWorkspaceMode,
    });

    // A Custom plan's specific paid add-ons (staff-picked in Master Panel's
    // module picker, priced, and actually paid for — planLifecycleFields.
    // customPlanModuleIds) must land in enabledModuleIds too, not just be
    // recorded for billing — otherwise the host logs in after paying and
    // still can't see the modules they paid for.
    const normalizedRequestedEnabledIds = normalizeStringArray([
      ...(Array.isArray(enabledModuleIds) ? enabledModuleIds : []),
      ...(effectivePlan === "custom" ? planLifecycleFields.customPlanModuleIds || [] : []),
    ]);
    const verticalKeys = getWorkspaceVerticalKeys(normalizedBusinessTypes);
    const finalEnabledModuleIds = getEffectiveEnabledModuleIds({
      selectedPlan: effectivePlan,
      existingEnabledModuleIds: normalizedRequestedEnabledIds,
      verticalKeys,
    });
    const finalWorkspaceModules = buildWorkspaceModulesStructure({
      selectedPlan: effectivePlan,
      enabledModuleIds: finalEnabledModuleIds,
    });

    const workspace = await Workspace.create({
      owner: user._id,
      company: company?._id || null,
      companyId: user.companyId,
      workspaceName: normalizedWorkspaceName,
      businessName: normalizedBusinessName,
      brandName: normalizedBrandName,
      country: String(workspaceDetails.country || "").trim(),
      countryCode: requestedCountryCode,
      state: String(workspaceDetails.state || "").trim(),
      city: String(workspaceDetails.city || "").trim(),
      address: String(workspaceDetails.address || "").trim(),
      businessTypes: normalizedBusinessTypes,
      selectedPlan: effectivePlan,
      preferences: {
        timezone: requestedTimeZone,
        currency: requestedCurrency,
        dateFormat: "DD MMM YYYY",
        timeFormat: "12h",
        weekStartsOn: "monday",
        businessHours: { start: "09:00", end: "22:00" },
        billing: requestedBilling,
      },
      enabledModuleIds: finalEnabledModuleIds,
      modules: finalWorkspaceModules,
      isSetupComplete: true,
      isActive: true,
      ...(agreementRecord ? { agreement: agreementRecord } : {}),
      ...planLifecycleFields,
    });

    // Mirror onto the company row so staff can read it from the master panel.
    if (agreementRecord && company?._id) {
      await Company.updateOne(
        { _id: company._id },
        {
          $set: {
            agreementAcceptance: {
              ...agreementRecord,
              acceptedByName: user.name || "",
              acceptedByEmail: user.email || "",
            },
          },
        },
      );
    }

    let founderRole = await Role.findOne({ name: "founder" });
    if (!founderRole) {
      founderRole = await Role.create({
        name: "founder",
        isSystemRole: true,
        workspaceId: null,
        permissions: ["*"],
      });
    }

    const workspaceMembership = await WorkspaceMember.findOneAndUpdate(
      { workspace: workspace._id, user: user._id },
      {
        $set: {
          role: founderRole._id,
          isPrimary: !isAdditionalWorkspaceMode,
          // The very first unit a founder creates is their main unit (and it
          // matches the account-level main workspace that can't be deleted).
          // Additional units stay linked-only and are never main.
          isMainUnit: !isAdditionalWorkspaceMode,
          isActive: true,
        },
      },
      { upsert: true, new: true, setDefaultsOnInsert: true },
    );

    // findOneAndUpdate returns `role` as a raw ObjectId. Attach the resolved
    // founder Role document so buildAuthUserPayload emits the role NAME
    // ("founder") to the client instead of a raw ObjectId.
    if (workspaceMembership) {
      (workspaceMembership as any).role = founderRole;
    }

    await ensureEmployeeProfileForMember({
      workspace,
      member: workspaceMembership,
      user,
    });

    user.name = user.name || normalizedBrandName || normalizedBusinessName;
    if (!user.primaryWorkspace || !isAdditionalWorkspaceMode) {
      user.primaryWorkspace = workspace._id;
    }
    user.hasCompletedWorkspaceSetup = true;
    user.isActive = true;
    if (!user.joinedAt) {
      user.inviteStatus = "joined";
      user.joinedAt = new Date();
    }
    await user.save();

    const updatedUser = await HostUser.findById(user._id).lean().exec();
    const updatedCompany = (company?._id && (await Company.findById(company._id).lean().exec())) || null;

    const workspaceCount = await WorkspaceMember.countDocuments({
      user: user._id,
      isActive: true,
    });

    return res.status(201).json({
      message: "Unit created successfully.",
      workspace,
      user: buildAuthUserPayload(updatedUser, updatedCompany, workspaceMembership, workspaceCount),
    });
  } catch (error) {
    next(error);
  }
};

const toId = (value: unknown) => String(value || "");

const getCurrentWorkspaceContext = async (userId: string) => {
  const user = await HostUser.findById(userId);
  if (!user) return { user: null, workspace: null };

  let workspace = null;
  if (user.primaryWorkspace) {
    workspace = await Workspace.findById(user.primaryWorkspace);
  }

  if (!workspace) {
    const membership = await WorkspaceMember.findOne({
      user: user._id,
      isActive: true,
    })
      .sort({ isPrimary: -1, createdAt: 1 })
      .lean()
      .exec();
    if (membership?.workspace) {
      workspace = await Workspace.findById(membership.workspace);
    }
  }

  if (!workspace) {
    workspace = await Workspace.findOne({
      owner: user._id,
      isActive: true,
    }).sort({
      createdAt: 1,
    });
  }

  return { user, workspace };
};

const canManageWorkspaces = (workspaceMembership: any) => {
  const normalizedRole = String(workspaceMembership?.role || "")
    .trim()
    .toLowerCase();
  return normalizedRole === "owner" || normalizedRole === "founder" || normalizedRole === "super_admin";
};

const normalizeWorkspaceName = (value: unknown) => String(value || "").trim();
const buildWorkspaceNameRegex = (value: string) => new RegExp(`^${value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, "i");

export const validateWorkspaceName = async (req, res, next) => {
  try {
    const workspaceName = normalizeWorkspaceName(req.query?.workspaceName);
    const excludeWorkspaceId = String(req.query?.excludeWorkspaceId || "").trim();
    if (!workspaceName) {
      return res.status(400).json({ message: "Workspace name is required." });
    }

    const query: any = {
      workspaceName: buildWorkspaceNameRegex(workspaceName),
      isActive: true,
    };
    if (excludeWorkspaceId) {
      query._id = { $ne: excludeWorkspaceId };
    }
    const existing = await Workspace.findOne(query).select("_id").lean().exec();
    return res.status(200).json({
      message: existing ? "Workspace name already taken." : "Workspace name is available.",
      data: { available: !existing },
    });
  } catch (error) {
    next(error);
  }
};

export const getWorkspaceManagementOverview = async (req, res, next) => {
  try {
    const { user, workspace } = await getCurrentWorkspaceContext(req.user);
    if (!user || !workspace) {
      return res.status(404).json({ message: "Workspace not found for this user." });
    }
    if (!canManageWorkspaces(req.workspaceMembership)) {
      return res.status(403).json({ message: "Only founders can access workspace management." });
    }

    const ownerId = workspace.owner;
    // Include disabled AND deleted workspaces so the founder can see disabled
    // ones (to re-enable) and deleted ones (locked, with a recovery request).
    const ownerWorkspaces = await Workspace.find({ owner: ownerId }).sort({ createdAt: 1 }).lean().exec();

    // The account's main (registration) workspace can never be disabled or
    // deleted — it is the earliest-created non-deleted workspace.
    const mainWorkspaceId = await resolveMainWorkspaceId(ownerId);
    const accountPlan = await resolveAccountPlan(ownerId);
    const keptLimit = getWorkspaceLimitForPlan(accountPlan);
    const activeLimit = getActiveWorkspaceLimitForPlan(accountPlan);
    const keptWorkspaceCount = ownerWorkspaces.filter((item) => item.isDeleted !== true).length;
    const activeWorkspaceCount = ownerWorkspaces.filter((item) => item.isDeleted !== true && item.isActive !== false).length;

    const workspaceIds = ownerWorkspaces.map((item) => item._id);
    const membershipCounts = await WorkspaceMember.aggregate([{ $match: { workspace: { $in: workspaceIds }, isActive: true } }, { $group: { _id: "$workspace", count: { $sum: 1 } } }]);
    const memberMap = new Map(membershipCounts.map((item) => [toId(item._id), Number(item.count || 0)]));

    const allDepartments = await Department.find({
      workspaceId: { $in: workspaceIds },
      isActive: true,
    })
      .lean()
      .exec();

    const departmentsByWorkspace = new Map<string, any[]>();
    for (const dept of allDepartments) {
      const wId = String(dept.workspaceId);
      const current = departmentsByWorkspace.get(wId) || [];
      current.push(dept);
      departmentsByWorkspace.set(wId, current);
    }

    // Build a lookup map from Department ObjectId → name so we can resolve
    // member.department entries even when the DB contains plain strings (e.g. "HR")
    // instead of ObjectIds.
    const departmentNameById = new Map<string, string>();
    for (const dept of allDepartments) {
      departmentNameById.set(String(dept._id), dept.name || "");
    }

    const allBookings = await MeetingRoomBooking.find({
      workspaceId: { $in: workspaceIds },
    })
      .sort({ start: -1 })
      .limit(500)
      .lean()
      .exec();

    const bookingsByWorkspace = new Map<string, any[]>();
    for (const booking of allBookings) {
      const wId = String(booking.workspaceId);
      const current = bookingsByWorkspace.get(wId) || [];
      current.push(booking);
      bookingsByWorkspace.set(wId, current);
    }

    const allTickets = await Ticket.find({
      workspaceId: { $in: workspaceIds },
    })
      .sort({ createdAt: -1 })
      .limit(500)
      .lean()
      .exec();

    const ticketsByWorkspace = new Map<string, any[]>();
    for (const ticket of allTickets) {
      const wId = String(ticket.workspaceId);
      const current = ticketsByWorkspace.get(wId) || [];
      current.push(ticket);
      ticketsByWorkspace.set(wId, current);
    }

    const activeMemberships = await WorkspaceMember.find({
      workspace: { $in: workspaceIds },
      isActive: true,
    })
      .populate("user", "name email")
      .populate("role")
      .lean()
      .exec();

    const membersByWorkspace = new Map<string, any[]>();
    for (const membership of activeMemberships) {
      const workspaceId = toId(membership?.workspace);
      const current = membersByWorkspace.get(workspaceId) || [];
      current.push(membership);
      membersByWorkspace.set(workspaceId, current);
    }

    // Hand-synced with the client's isDepartmentAllowedForPlan in
    // client/src/utils/workspacePlanAccess.ts — keep both in lockstep.
    // Basic workspaces have no real departments (Founder/Super Admin only);
    // Professional includes Sales + Technology + Administration plus workspace-created departments; Custom is unrestricted.
    const DEFAULT_DEPARTMENT_NAMES = new Set(["hr", "administration", "sales", "finance", "maintenance", "technology", "it"]);
    const PROFESSIONAL_DEPARTMENT_NAMES = new Set(["sales", "technology", "administration"]);
    const isDepartmentAllowedForWorkspacePlan = (plan: unknown, name: unknown) => {
      const normalizedPlan = String(plan || "basic")
        .trim()
        .toLowerCase();
      if (normalizedPlan === "basic") return false;
      if (normalizedPlan === "professional") {
        const normalizedName = String(name || "")
          .trim()
          .toLowerCase();
        return PROFESSIONAL_DEPARTMENT_NAMES.has(normalizedName) || !DEFAULT_DEPARTMENT_NAMES.has(normalizedName);
      }
      return true;
    };

    const allowedDepartmentNames = new Set<string>();

    const list = ownerWorkspaces.map((item) => {
      const workspaceId = toId(item._id);
      const workspaceMembers = membersByWorkspace.get(workspaceId) || [];
      const departments = (departmentsByWorkspace.get(workspaceId) || []).filter((dept: any) => isDepartmentAllowedForWorkspacePlan(item.selectedPlan, dept?.name));
      departments.forEach((dept: any) => {
        if (dept?.name) allowedDepartmentNames.add(dept.name);
      });
      const roleCountsMap = new Map<string, number>();
      const employees = workspaceMembers.map((member: any) => {
        // member.role is populated (see activeMemberships query above) into a
        // full Role document, not a plain string — _getRoleName handles both
        // shapes (previously this stringified the document itself, producing
        // "[object Object]" for the employee role badge and the Roles tab).
        const roleName = _getRoleName(member?.role) || "Member";
        roleCountsMap.set(roleName, Number(roleCountsMap.get(roleName) || 0) + 1);
        return {
          id: toId(member?._id),
          fullName: String(member?.user?.name || "Member"),
          email: String(member?.user?.email || ""),
          roleLabel: roleName,
          status: String(member?.status || "active"),
          departments: Array.isArray(member?.departments)
            ? member.departments.map((d: any) => {
                const str = String(d?._id || d);
                return departmentNameById.get(str) || str;
              })
            : [],
          employeeId: "",
        };
      });
      const roles = Array.from(roleCountsMap.entries()).map(([roleName, count]) => ({
        role: roleName.toLowerCase().replace(/\s+/g, "_"),
        label: roleName,
        count,
      }));

      const workspaceBookings = bookingsByWorkspace.get(workspaceId) || [];
      const bookingStatusCounts = new Map<string, number>();
      workspaceBookings.forEach((booking: any) => {
        const status = String(booking?.status || "confirmed");
        bookingStatusCounts.set(status, Number(bookingStatusCounts.get(status) || 0) + 1);
      });
      const bookingsByStatus = Array.from(bookingStatusCounts.entries()).map(([status, count]) => ({
        status,
        count,
      }));
      const recentBookings = workspaceBookings.slice(0, 10).map((booking: any) => ({
        id: toId(booking._id),
        code: booking.bookingCode || "",
        roomName: booking.roomName || "",
        startTime: booking.start ? new Date(booking.start).toLocaleString() : "--:--",
        endTime: booking.end ? new Date(booking.end).toLocaleString() : "--:--",
        status: booking.status || "confirmed",
        department: booking.department || "",
        bookingType: booking.bookingType || "Internal",
        bookedByName: booking.bookedByName || "",
      }));

      const workspaceTickets = ticketsByWorkspace.get(workspaceId) || [];
      const ticketStatusCounts = new Map<string, number>();
      workspaceTickets.forEach((ticket: any) => {
        const status = String(ticket?.status || "Open");
        ticketStatusCounts.set(status, Number(ticketStatusCounts.get(status) || 0) + 1);
      });
      const ticketsByStatus = Array.from(ticketStatusCounts.entries()).map(([status, count]) => ({
        status,
        count,
      }));
      const recentTickets = workspaceTickets.slice(0, 10).map((ticket: any) => ({
        id: toId(ticket._id),
        code: ticket.ticketCode || "",
        title: ticket.title || "",
        status: ticket.status || "Open",
        department: ticket.department || "",
        assignedTo: ticket.assignedTo || "",
        priority: ticket.priority || "Medium",
      }));
      const performance = computePerformanceMetrics(workspaceTickets, workspaceBookings);

      const departmentEmployeeCounts = new Map<string, number>();
      employees.forEach((employee) => {
        (employee.departments || []).forEach((departmentName: string) => {
          const key = String(departmentName || "")
            .trim()
            .toLowerCase();
          if (!key) return;
          departmentEmployeeCounts.set(key, Number(departmentEmployeeCounts.get(key) || 0) + 1);
        });
      });
      const departmentBookingCounts = new Map<string, number>();
      workspaceBookings.forEach((booking: any) => {
        const key = String(booking?.department || "")
          .trim()
          .toLowerCase();
        if (!key) return;
        departmentBookingCounts.set(key, Number(departmentBookingCounts.get(key) || 0) + 1);
      });
      const departmentTicketCounts = new Map<string, number>();
      workspaceTickets.forEach((ticket: any) => {
        const key = String(ticket?.department || "")
          .trim()
          .toLowerCase();
        if (!key) return;
        departmentTicketCounts.set(key, Number(departmentTicketCounts.get(key) || 0) + 1);
      });

      return {
        id: workspaceId,
        workspaceName: item.workspaceName || "",
        businessName: item.businessName || "",
        brandName: item.brandName || "",
        city: item.city || "",
        state: item.state || "",
        country: item.country || "",
        countryCode: item.countryCode || "",
        address: item.address || "",
        location: [item.city, item.state, item.country].filter(Boolean).join(", "),
        industry: "",
        businessType: Array.isArray(item.businessTypes) ? item.businessTypes.join(", ") : "",
        businessTypes: Array.isArray(item.businessTypes) ? item.businessTypes : [],
        timezone: item.preferences?.timezone || "",
        currency: item.preferences?.currency || "",
        selectedPlan: String(item.selectedPlan || "basic")
          .trim()
          .toLowerCase(),
        status: item.isDeleted === true ? "deleted" : item.isActive === false ? "inactive" : "active",
        isActiveWorkspace: item.isDeleted !== true && workspaceId === toId(user.primaryWorkspace || workspace._id),
        isMain: workspaceId === mainWorkspaceId,
        isDeleted: item.isDeleted === true,
        isDisabled: item.isDeleted !== true && item.isActive === false,
        // Deleted units are locked: no enable/disable/delete/switch, only a
        // recovery request to the WONO team.
        canDisable: item.isDeleted !== true && workspaceId !== mainWorkspaceId && item.isActive !== false,
        canEnable: item.isDeleted !== true && item.isActive === false,
        canDelete: item.isDeleted !== true && workspaceId !== mainWorkspaceId,
        canRequestRecovery: item.isDeleted === true && !item.recoveryRequestedAt,
        recoveryRequested: Boolean(item.recoveryRequestedAt),
        recoveryRequestedAt: item.recoveryRequestedAt || null,
        deletedAt: item.deletedAt || null,
        createdAt: item.createdAt,
        metrics: {
          totalEmployees: memberMap.get(workspaceId) || 0,
          totalDepartments: departments.length,
          totalTickets: performance.totalTickets,
          totalTasks: 0,
          totalAssets: 0,
          totalInventory: 0,
          totalMeetingBookings: performance.totalBookings,
          performance: {
            taskCompletionRate: 0,
            ticketResolutionRate: performance.ticketResolutionRate,
            bookingCompletionRate: performance.bookingCompletionRate,
            overallScore: performance.overallScore,
            tickets: {
              total: performance.totalTickets,
              resolved: performance.resolvedTickets,
              pending: performance.pendingTickets,
            },
            bookings: {
              total: performance.totalBookings,
              completed: performance.completedBookings,
            },
          },
        },
        details: {
          employees,
          roles,
          departments: departments.map((department: any) => {
            const key = String(department?.name || "")
              .trim()
              .toLowerCase();
            return {
              name: department?.name || "",
              totalEmployees: departmentEmployeeCounts.get(key) || 0,
              totalTickets: departmentTicketCounts.get(key) || 0,
              totalTasks: 0,
              totalMeetingBookings: departmentBookingCounts.get(key) || 0,
            };
          }),
          tickets: { byStatus: ticketsByStatus, recent: recentTickets },
          tasks: { byStatus: [], recent: [] },
          bookings: { byStatus: bookingsByStatus, recent: recentBookings },
        },
      };
    });

    const summaryAgg = list.reduce(
      (acc, item) => {
        acc.totalEmployees += Number(item.metrics.totalEmployees || 0);
        acc.totalDepartments += Number(item.metrics.totalDepartments || 0);
        acc.totalTickets += Number(item.metrics.totalTickets || 0);
        acc.totalTasks += Number(item.metrics.totalTasks || 0);
        acc.totalAssets += Number(item.metrics.totalAssets || 0);
        acc.totalInventory += Number(item.metrics.totalInventory || 0);
        acc.totalMeetingBookings += Number(item.metrics.totalMeetingBookings || 0);
        acc.resolvedTickets += Number(item.metrics.performance?.tickets?.resolved || 0);
        acc.pendingTickets += Number(item.metrics.performance?.tickets?.pending || 0);
        acc.completedBookings += Number(item.metrics.performance?.bookings?.completed || 0);
        return acc;
      },
      {
        totalEmployees: 0,
        totalDepartments: 0,
        totalTickets: 0,
        totalTasks: 0,
        totalAssets: 0,
        totalInventory: 0,
        totalMeetingBookings: 0,
        resolvedTickets: 0,
        pendingTickets: 0,
        completedBookings: 0,
      },
    );

    // Merged (across all linked units) performance, weighted by the actual
    // resolved/completed counts so one busy unit can't be skewed by a quiet one.
    const mergedTicketResolutionRate = summaryAgg.totalTickets > 0 ? Math.round((summaryAgg.resolvedTickets / summaryAgg.totalTickets) * 100) : 0;
    const mergedBookingCompletionRate = summaryAgg.totalMeetingBookings > 0 ? Math.round((summaryAgg.completedBookings / summaryAgg.totalMeetingBookings) * 100) : 0;
    const mergedOverallScore =
      summaryAgg.totalTickets > 0 && summaryAgg.totalMeetingBookings > 0
        ? Math.round((mergedTicketResolutionRate + mergedBookingCompletionRate) / 2)
        : summaryAgg.totalTickets > 0
          ? mergedTicketResolutionRate
          : summaryAgg.totalMeetingBookings > 0
            ? mergedBookingCompletionRate
            : 0;

    const summary = {
      totalEmployees: summaryAgg.totalEmployees,
      totalDepartments: summaryAgg.totalDepartments,
      totalTickets: summaryAgg.totalTickets,
      totalTasks: summaryAgg.totalTasks,
      totalAssets: summaryAgg.totalAssets,
      totalInventory: summaryAgg.totalInventory,
      totalMeetingBookings: summaryAgg.totalMeetingBookings,
      performance: {
        taskCompletionRate: 0,
        ticketResolutionRate: mergedTicketResolutionRate,
        bookingCompletionRate: mergedBookingCompletionRate,
        overallScore: mergedOverallScore,
        tickets: {
          total: summaryAgg.totalTickets,
          resolved: summaryAgg.resolvedTickets,
          pending: summaryAgg.pendingTickets,
        },
        bookings: {
          total: summaryAgg.totalMeetingBookings,
          completed: summaryAgg.completedBookings,
        },
      },
    };

    return res.status(200).json({
      message: "Workspace management loaded successfully.",
      data: {
        workspaceCount: list.length,
        workspaceManagement: { enabled: list.length > 1 },
        accountPlan,
        // null == unlimited (custom plan).
        workspaceLimit: Number.isFinite(keptLimit) ? keptLimit : null,
        activeWorkspaceLimit: Number.isFinite(activeLimit) ? activeLimit : null,
        keptWorkspaceCount,
        activeWorkspaceCount,
        // Room to add a new (active) unit needs both a kept slot and an active slot.
        canAddWorkspace: keptWorkspaceCount < keptLimit && activeWorkspaceCount < activeLimit,
        mainWorkspaceId,
        selectedDepartment: "All departments",
        departments: ["All departments", ...Array.from(allowedDepartmentNames).sort()],
        summary,
        workspaces: list,
      },
    });
  } catch (error) {
    next(error);
  }
};

export const updateManagedWorkspace = async (req, res, next) => {
  try {
    const { user, workspace } = await getCurrentWorkspaceContext(req.user);
    if (!user || !workspace) {
      return res.status(404).json({ message: "Workspace not found for this user." });
    }
    if (!canManageWorkspaces(req.workspaceMembership)) {
      return res.status(403).json({ message: "Only founders can update workspaces." });
    }

    const target = await Workspace.findOne({
      _id: req.params.workspaceId,
      owner: workspace.owner,
      isActive: true,
    });
    if (!target) {
      return res.status(404).json({ message: "Workspace not found." });
    }

    const profile = req.body?.profile || {};
    const nextWorkspaceName = normalizeWorkspaceName(profile.workspaceName || target.workspaceName);
    if (!nextWorkspaceName) {
      return res.status(400).json({ message: "Workspace name is required." });
    }
    const existingWorkspace = await Workspace.findOne({
      _id: { $ne: target._id },
      workspaceName: buildWorkspaceNameRegex(nextWorkspaceName),
      isActive: true,
    })
      .select("_id")
      .lean()
      .exec();
    if (existingWorkspace) {
      return res.status(409).json({ message: "Workspace name already taken." });
    }
    target.workspaceName = nextWorkspaceName;

    // Location fields are updated individually so the combined location shown
    // in dropdowns ("unit name - city, state, country") stays in sync with
    // what the founder edits in Unit Management.
    if (profile.city !== undefined) {
      target.city = String(profile.city || "").trim();
    }
    if (profile.state !== undefined) {
      target.state = String(profile.state || "").trim();
    }
    if (profile.country !== undefined) {
      target.country = String(profile.country || "").trim();
    }
    if (profile.countryCode !== undefined) {
      target.countryCode = String(profile.countryCode || "")
        .trim()
        .toUpperCase();
    }
    if (profile.address !== undefined) {
      target.address = String(profile.address || "").trim();
    }
    if (profile.brandName !== undefined) {
      target.brandName = String(profile.brandName || "").trim();
    }
    // Verticals (businessTypes) are edited per-unit, so only this workspace's
    // list changes — the account-level company record is shared across units
    // and is intentionally left untouched.
    if (profile.businessTypes !== undefined) {
      target.businessTypes = normalizeStringArray(profile.businessTypes);
      const verticalKeys = getWorkspaceVerticalKeys(target.businessTypes);
      target.enabledModuleIds = getEffectiveEnabledModuleIds({
        selectedPlan: target.selectedPlan,
        existingEnabledModuleIds: Array.isArray(target.enabledModuleIds) ? target.enabledModuleIds : [],
        verticalKeys,
      });
      target.modules = buildWorkspaceModulesStructure({
        selectedPlan: target.selectedPlan,
        enabledModuleIds: target.enabledModuleIds,
      });
    }
    if (profile.timezone !== undefined) {
      const nextTimezone = String(profile.timezone || "").trim();
      if (!nextTimezone || !isValidTimeZone(nextTimezone)) {
        return res.status(400).json({
          message: "Select a valid timezone for this business location.",
        });
      }
      target.preferences = {
        ...(target.preferences?.toObject?.() || target.preferences || {}),
        timezone: normalizeTimeZone(nextTimezone),
      };
    }
    if (profile.currency !== undefined) {
      const nextCurrency = String(profile.currency || "")
        .trim()
        .toUpperCase();
      if (!nextCurrency || !isValidCurrency(nextCurrency)) {
        return res.status(400).json({
          message: "Select a valid ISO currency for this business location.",
        });
      }
      target.preferences = {
        ...(target.preferences?.toObject?.() || target.preferences || {}),
        currency: normalizeCurrency(nextCurrency),
      };
    }
    await target.save();

    return res.status(200).json({
      message: "Workspace updated successfully.",
      data: {
        workspace: {
          id: String(target._id),
          workspaceName: target.workspaceName,
          brandName: target.brandName || "",
          address: target.address || "",
          city: target.city || "",
          state: target.state || "",
          country: target.country || "",
          countryCode: target.countryCode || "",
          location: [target.city, target.state, target.country].filter(Boolean).join(", "),
          timezone: target.preferences?.timezone || "",
          currency: target.preferences?.currency || "",
          businessTypes: Array.isArray(target.businessTypes) ? target.businessTypes : [],
        },
      },
    });
  } catch (error) {
    next(error);
  }
};

// Move the founder off a workspace that is being disabled/deleted, back onto
// the account's main workspace, so they never end up "active" on an
// unavailable workspace.
const reassignPrimaryToMain = async (user: any, mainWorkspaceId: string) => {
  if (!mainWorkspaceId) return;
  user.primaryWorkspace = mainWorkspaceId;
  await user.save();
  await WorkspaceMember.updateMany({ user: user._id }, { $set: { isPrimary: false } });
  await WorkspaceMember.updateOne({ user: user._id, workspace: mainWorkspaceId }, { $set: { isPrimary: true, isActive: true } });
};

export const setWorkspaceActiveStatus = async (req, res, next) => {
  try {
    const { user, workspace } = await getCurrentWorkspaceContext(req.user);
    if (!user || !workspace) {
      return res.status(404).json({ message: "Workspace not found for this user." });
    }
    if (!canManageWorkspaces(req.workspaceMembership)) {
      return res.status(403).json({ message: "Only founders can enable or disable workspaces." });
    }

    const desiredActive = Boolean(req.body?.isActive);
    const target = await Workspace.findOne({
      _id: req.params.workspaceId,
      owner: workspace.owner,
      isDeleted: { $ne: true },
    });
    if (!target) {
      return res.status(404).json({ message: "Workspace not found." });
    }

    const mainWorkspaceId = await resolveMainWorkspaceId(workspace.owner);
    const isMainWorkspace = String(target._id) === mainWorkspaceId;

    if (isMainWorkspace && !desiredActive) {
      return res.status(400).json({
        message: "The main workspace created at registration cannot be disabled.",
      });
    }

    if (Boolean(target.isActive) === desiredActive) {
      return res.status(200).json({
        message: `Workspace is already ${desiredActive ? "enabled" : "disabled"}.`,
      });
    }

    // Enabling consumes an ACTIVE slot — block it if the account already has
    // the max number of units active at once (disable another one first).
    if (desiredActive) {
      const accountPlan = (await resolveAccountPlan(workspace.owner)) || target.selectedPlan;
      const activeLimit = getActiveWorkspaceLimitForPlan(accountPlan);
      const activeWorkspaceCount = await countActiveAccountWorkspaces(workspace.owner);
      if (activeWorkspaceCount >= activeLimit) {
        return res.status(403).json({
          code: "ACTIVE_WORKSPACE_LIMIT_REACHED",
          message: `Only ${activeLimit} unit${activeLimit === 1 ? "" : "s"} can be active at a time on the ${accountPlan} plan. Disable another active unit first.`,
        });
      }
    }

    target.isActive = desiredActive;
    await target.save();

    // A disabled unit revokes every member's access in that unit (membership
    // isActive is what auth resolves). When the unit is re-enabled, only the
    // founder's access comes back — every other member stays off until the
    // founder enables them individually from the unit's Access page.
    if (!desiredActive) {
      await WorkspaceMember.updateMany({ workspace: target._id }, { $set: { isActive: false, status: "disabled" } });
    } else {
      await WorkspaceMember.updateMany({ workspace: target._id, user: { $ne: workspace.owner } }, { $set: { isActive: false, status: "disabled" } });
      await WorkspaceMember.updateOne({ workspace: target._id, user: workspace.owner }, { $set: { isActive: true, status: "joined" } });
    }

    if (!desiredActive && String(user.primaryWorkspace || "") === String(target._id)) {
      await reassignPrimaryToMain(user, mainWorkspaceId);
    }

    if (desiredActive) {
      // Bring the re-enabled workspace up to the account plan (upgrade-only).
      try {
        await syncAccountWorkspacePlans(workspace.owner);
      } catch {
        // Best-effort.
      }
    }

    return res.status(200).json({
      message: desiredActive ? "Workspace enabled successfully." : "Workspace disabled successfully.",
      data: { workspaceId: String(target._id), isActive: desiredActive },
    });
  } catch (error) {
    next(error);
  }
};

export const deleteManagedWorkspace = async (req, res, next) => {
  try {
    const { user, workspace } = await getCurrentWorkspaceContext(req.user);
    if (!user || !workspace) {
      return res.status(404).json({ message: "Workspace not found for this user." });
    }
    if (!canManageWorkspaces(req.workspaceMembership)) {
      return res.status(403).json({ message: "Only founders can delete workspaces." });
    }

    const target = await Workspace.findOne({
      _id: req.params.workspaceId,
      owner: workspace.owner,
      isDeleted: { $ne: true },
    });
    if (!target) {
      return res.status(404).json({ message: "Workspace not found." });
    }

    const mainWorkspaceId = await resolveMainWorkspaceId(workspace.owner);
    if (String(target._id) === mainWorkspaceId) {
      return res.status(400).json({
        message: "The main workspace created at registration cannot be deleted.",
      });
    }

    // Soft delete: stays in the DB (visible but locked) and revokes every
    // member's access. Only the WONO team can recover it later.
    target.isActive = false;
    target.isDeleted = true;
    target.deletedAt = new Date();
    target.recoveryRequestedAt = null;
    await target.save();
    await WorkspaceMember.updateMany({ workspace: target._id }, { $set: { isActive: false } });

    if (String(user.primaryWorkspace || "") === String(target._id)) {
      await reassignPrimaryToMain(user, mainWorkspaceId);
    }

    return res.status(200).json({
      message: "Workspace deleted successfully.",
      data: { workspaceId: String(target._id) },
    });
  } catch (error) {
    next(error);
  }
};

// Founder-facing: request the WONO team to recover a soft-deleted unit. The
// founder cannot restore it themselves — this records the request and notifies
// the WONO team, who perform the actual recovery from the master panel.
export const requestWorkspaceRecovery = async (req, res, next) => {
  try {
    const { user, workspace } = await getCurrentWorkspaceContext(req.user);
    if (!user || !workspace) {
      return res.status(404).json({ message: "Workspace not found for this user." });
    }
    if (!canManageWorkspaces(req.workspaceMembership)) {
      return res.status(403).json({ message: "Only founders can request unit recovery." });
    }

    const target = await Workspace.findOne({
      _id: req.params.workspaceId,
      owner: workspace.owner,
      isDeleted: true,
    });
    if (!target) {
      return res.status(404).json({ message: "Deleted unit not found." });
    }

    if (target.recoveryRequestedAt) {
      return res.status(200).json({
        message: "Recovery has already been requested. The WONO team will reach out.",
        data: {
          workspaceId: String(target._id),
          recoveryRequestedAt: target.recoveryRequestedAt,
        },
      });
    }

    target.recoveryRequestedAt = new Date();
    await target.save();

    // Notify the WONO team. Best-effort: the request is recorded regardless of
    // whether the email dispatch succeeds.
    const supportEmail = String(process.env.WONO_SUPPORT_EMAIL || process.env.SUPPORT_EMAIL || "").trim();
    if (supportEmail) {
      try {
        const ownerRecord = await HostUser.findById(target.owner).select("name email companyId").lean().exec();
        await sendMail({
          to: supportEmail,
          subject: `Unit recovery requested: ${target.workspaceName || target._id}`,
          html: `
            <p>A founder has requested recovery of a soft-deleted unit.</p>
            <ul>
              <li><b>Unit:</b> ${target.workspaceName || ""} (${String(target._id)})</li>
              <li><b>Business:</b> ${target.businessName || ""}</li>
              <li><b>Company ID:</b> ${target.companyId || ownerRecord?.companyId || ""}</li>
              <li><b>Founder:</b> ${ownerRecord?.name || ""} (${ownerRecord?.email || ""})</li>
              <li><b>Deleted at:</b> ${target.deletedAt ? new Date(target.deletedAt).toISOString() : "unknown"}</li>
              <li><b>Requested at:</b> ${new Date().toISOString()}</li>
            </ul>
            <p>Recover it from the master panel when appropriate.</p>
          `,
        });
      } catch (mailError) {
        console.error("Failed to send recovery request email:", mailError?.message);
      }
    }

    return res.status(200).json({
      message: "Recovery requested. The WONO team will review and restore this unit.",
      data: {
        workspaceId: String(target._id),
        recoveryRequestedAt: target.recoveryRequestedAt,
      },
    });
  } catch (error) {
    next(error);
  }
};

export const switchWorkspace = async (req, res, next) => {
  try {
    const { user, workspace } = await getCurrentWorkspaceContext(req.user);
    if (!user || !workspace) {
      return res.status(404).json({ message: "Workspace not found for this user." });
    }
    const workspaceId = String(req.body?.workspaceId || "").trim();
    if (!workspaceId) {
      return res.status(400).json({ message: "Workspace id is required." });
    }

    const targetMembership = await WorkspaceMember.findOne({
      user: user._id,
      workspace: workspaceId,
      isActive: true,
    })
      .lean()
      .exec();
    if (!targetMembership) {
      return res.status(403).json({ message: "You do not have access to this workspace." });
    }
    const targetWorkspace = await Workspace.findOne({
      _id: workspaceId,
      isActive: true,
    });
    if (!targetWorkspace) return res.status(404).json({ message: "Selected workspace not found." });

    user.primaryWorkspace = targetWorkspace._id;
    await user.save();

    // Keep every workspace on the account's plan (upgrade-only). Fixes extra
    // workspaces that were created on a lower tier than the account plan.
    try {
      await syncAccountWorkspacePlans(user._id);
    } catch {
      // Best-effort: never block a workspace switch on plan alignment.
    }

    await WorkspaceMember.updateMany({ user: user._id }, { $set: { isPrimary: false } });
    await WorkspaceMember.updateOne({ user: user._id, workspace: targetWorkspace._id }, { $set: { isPrimary: true, isActive: true } });

    const memberships = await WorkspaceMember.find({
      user: user._id,
      isActive: true,
    })
      .populate("workspace")
      .lean()
      .exec();
    const accessibleWorkspaces = memberships
      .filter((membership: any) => membership?.workspace && membership.workspace.isActive !== false && membership.workspace.isDeleted !== true)
      .map((membership: any) => ({
        id: toId(membership.workspace?._id),
        workspaceName: membership.workspace?.workspaceName || "Workspace",
        businessName: membership.workspace?.businessName || "",
        location: [membership.workspace?.city, membership.workspace?.state, membership.workspace?.country].filter(Boolean).join(", "),
        isPrimary: Boolean(membership?.isPrimary),
        isMain: Boolean(membership?.isMainUnit),
      }));
    return res.status(200).json({
      message: "Workspace switched successfully.",
      data: {
        activeWorkspaceId: toId(targetWorkspace._id),
        workspaceCount: accessibleWorkspaces.length,
        accessibleWorkspaces,
      },
    });
  } catch (error) {
    next(error);
  }
};

// Full, unscoped workspace roster (name/role/departments) — used by
// cross-department features like Task routing, where a department manager
// needs to see other departments to hand work to them. Deliberately not
// restricted the way getOrganizationOverview's team-management view is
// (that endpoint scopes a manager down to their own department, which is
// correct for managing rosters but wrong for routing tasks elsewhere).
export const getWorkspaceMembers = async (req, res, next) => {
  try {
    const workspaceId = req.workspaceMembership?.workspace;
    if (!workspaceId) return res.status(400).json({ message: "Workspace is required" });

    const members = await WorkspaceMember.find({
      workspace: workspaceId,
      isActive: true,
    })
      .populate("user", "name email")
      .populate("role", "name")
      .populate("departments", "name")
      .lean()
      .exec();

    const formatted = members.map((member) => ({
      userId: String(member.user?._id || member.user || ""),
      // Both keys: TasksPage.tsx's resolveMemberName only checks fullName,
      // other existing (previously-dead-code) consumers check name/fullName
      // interchangeably — cover both rather than guessing which wins.
      name: member.user?.name || "",
      fullName: member.user?.name || "",
      email: member.user?.email || "",
      role: _normalizeRole(member.role?.name || "employee"),
      departments: Array.isArray(member.departments) ? member.departments.map((department: any) => department?.name).filter(Boolean) : [],
    }));

    return res.status(200).json({
      message: "Members loaded successfully",
      data: { members: formatted },
    });
  } catch (error) {
    next(error);
  }
};

export const getWorkspaceSettings = async (req, res, next) => {
  try {
    // Prefer the workspace verifyJwt already resolved (req.workspaceMembership) —
    // for tenant users that is the host's workspace (via TenantEmployee →
    // TenantCompany), which getCurrentWorkspaceContext cannot resolve. A
    // founder/super-admin can ask for another of their units with workspaceId.
    const requestedWorkspaceId = await resolveRequestedWorkspaceId(req);
    let workspace = requestedWorkspaceId ? await Workspace.findById(requestedWorkspaceId) : null;
    if (!workspace) {
      ({ workspace } = await getCurrentWorkspaceContext(req.user));
    }
    if (!workspace) {
      return res.status(404).json({ message: "Workspace not found for this user." });
    }

    const preferences = workspace.preferences || {};
    const billing = preferences.billingCustomized
      ? normalizeBillingConfig(preferences.billing, workspace.countryCode, workspace.state)
      : getCountryBillingDefaults(workspace.countryCode, workspace.state);
    const branding = workspace.branding || {};
    return res.status(200).json({
      message: "Workspace settings loaded successfully.",
      data: {
        settings: {
          id: workspace._id,
          profile: {
            workspaceName: workspace.workspaceName || "",
            businessName: workspace.businessName || "",
            location: [workspace.city, workspace.state, workspace.country].filter(Boolean).join(", "),
            industry: "",
            businessType: Array.isArray(workspace.businessTypes) ? workspace.businessTypes.join(", ") : "",
          },
          preferences: {
            timezone: preferences.timezone || "Asia/Kolkata",
            currency: preferences.currency || "INR",
            fiscalYearStartMonth: Number(preferences.fiscalYearStartMonth) || 4,
            dateFormat: preferences.dateFormat || "DD MMM YYYY",
            timeFormat: preferences.timeFormat || "12h",
            weekStartsOn: preferences.weekStartsOn || "monday",
            businessHours: {
              start: preferences.businessHours?.start || "09:00",
              end: preferences.businessHours?.end || "22:00",
              is24Hours: Boolean(preferences.businessHours?.is24Hours),
            },
            billing,
          },
          branding: {
            primaryColor: branding.primaryColor || "#2563EB",
            logoUrl: branding.logoUrl || "",
          },
        },
      },
    });
  } catch (error) {
    next(error);
  }
};

export const getWorkspaceModuleAccessMap = async (req, res, next) => {
  try {
    const { workspace } = await getCurrentWorkspaceContext(req.user);
    if (!workspace) {
      return res.status(404).json({ message: "Workspace not found for this user." });
    }

    const selectedPlan = String(workspace.selectedPlan || "basic")
      .trim()
      .toLowerCase();
    const verticalKeys = getWorkspaceVerticalKeys(workspace.businessTypes);
    const storedEnabledModuleIds = Array.isArray(workspace.enabledModuleIds) ? workspace.enabledModuleIds : [];
    const enabledModuleIds = Array.from(new Set([
      ...storedEnabledModuleIds,
      ...getEffectiveEnabledModuleIds({
        selectedPlan,
        existingEnabledModuleIds: storedEnabledModuleIds,
        verticalKeys,
      }),
    ]));

    // Landlord Payables is the payable mirror of Billing & Payments (tenant rent)
    // and rides on the billing-payments grant.
    if (enabledModuleIds.includes("billing-payments") && !enabledModuleIds.includes("landlord-payables")) {
      enabledModuleIds.push("landlord-payables");
    }
    // Always rebuilt from the current plan/enabledModuleIds rather than
    // trusting the stored workspace.modules, which goes stale the moment a
    // plan changes (its active flags are computed at write time, not read time).
    const modules = buildWorkspaceModulesStructure({
      selectedPlan,
      enabledModuleIds,
    });
    const catalog = buildWorkspaceModuleCatalog({
      selectedPlan,
      enabledModuleIds,
      verticalKeys,
    });
    const currentUserId = String(req.user?.id || req.user?._id || req.user || "").trim();
    const currentMember = currentUserId
      ? await WorkspaceMember.findOne({
          workspace: workspace._id,
          user: currentUserId,
          isActive: true,
        })
          .populate("role")
          .lean()
          .exec()
      : null;

    const roleBand = _getRoleBand(currentMember?.role);
    const explicitGrants: string[] = Array.isArray(currentMember?.grantedModules) ? currentMember.grantedModules.map((m) => String(m).trim()).filter(Boolean) : [];
    if (explicitGrants.includes("billing-payments") && !explicitGrants.includes("landlord-payables")) {
      explicitGrants.push("landlord-payables");
    }
    // Modules granted specifically through the Add-ons catalogue. Kept
    // separate from grantedModules so the sidebar can render them only inside
    // the expandable Add-ons section instead of duplicating them in their
    // normal section. They still count toward the effective permission union.
    const explicitAddOnGrants: string[] = Array.isArray(currentMember?.addOnGrantedModules) ? currentMember.addOnGrantedModules.map((m) => String(m).trim()).filter(Boolean) : [];

    let baseModules: string[] = [];

    if (roleBand === "owner") {
      // Plan-gated features are capped by the workspace's own plan
      // (enabledModuleIds) — a Basic-plan owner should not see
      // Professional-only features just because of their role. Org-management
      // / role-capability ids (invite member, access grants, departments tab,
      // etc.) are already part of every plan's default set (see
      // BASIC_DEFAULT_IDS in workspaceModuleCatalog.ts), so they stay
      // available without needing a separate always-on bypass here.
      baseModules = enabledModuleIds;
    } else {
      // super_admin, admin, manager, employee: baseline access (common
      // modules, extra-common modules, department modules, super-admin
      // defaults) is already merged into grantedModules in the DB — at
      // invite time and on every department/role change, via
      // mergeGrantedModules()/BASELINE_MODULE_IDS in
      // organizationControllers.ts. explicitGrants (the stored value) is
      // therefore the sole source of truth for these bands. Re-deriving
      // COMMON_MODULE_IDS/EXTRA_COMMON_MODULE_IDS/department moduleIds again
      // here and unioning them back in would silently undo any individual
      // module a master panel admin explicitly revoked for one member via
      // Employee Access (updateMemberWorkspaceAccess writes straight to this
      // same grantedModules field)
      baseModules = [];
    }

    // Founder can add extra access on top of the role base — but everything
    // is still capped by the workspace's own enabledModuleIds, so a module
    // toggled off at the workspace level in master panel can never leak
    // through via a stale per-member grant or a department's moduleIds.
    const enabledSet = new Set(enabledModuleIds);
    const effectiveGrantedModules = Array.from(new Set([...baseModules, ...explicitGrants, ...explicitAddOnGrants])).filter((id) => enabledSet.has(id));

    return res.status(200).json({
      message: "Workspace module access map loaded successfully.",
      data: {
        workspaceId: String(workspace._id),
        workspaceName: workspace.workspaceName || "",
        selectedPlan,
        enabledModuleIds,
        verticalKeys,
        modules,
        moduleMap: catalog,
        currentMemberGrantedModules: effectiveGrantedModules,
        currentMemberNormalGrantedModules: explicitGrants.filter((id) => enabledSet.has(id)),
        currentMemberAddOnGrantedModules: explicitAddOnGrants.filter((id) => enabledSet.has(id)),
        currentMemberEnabledModules: Array.isArray(currentMember?.enabledModules) ? currentMember.enabledModules : [],
      },
    });
  } catch (error) {
    next(error);
  }
};

export const updateWorkspaceSettings = async (req, res, next) => {
  try {
    // Same unit switch as the GET: founders/super-admins can save settings for
    // another unit they belong to by sending workspaceId in the body.
    const requestedWorkspaceId = await resolveRequestedWorkspaceId(req);
    let workspace = requestedWorkspaceId ? await Workspace.findById(requestedWorkspaceId) : null;
    if (!workspace) {
      ({ workspace } = await getCurrentWorkspaceContext(req.user));
    }
    if (!workspace) {
      return res.status(404).json({ message: "Workspace not found for this user." });
    }
    if (!canManageWorkspaces(req.workspaceMembership)) {
      return res.status(403).json({ message: "Only founders can edit workspace settings." });
    }

    const payload = req.body || {};
    const profile = payload.profile || {};
    const preferences = payload.preferences || {};
    const branding = payload.branding || {};

    if (preferences.timezone !== undefined && !isValidTimeZone(preferences.timezone)) {
      return res.status(400).json({ message: "A valid IANA timezone is required." });
    }
    if (preferences.currency !== undefined && !isValidCurrency(preferences.currency)) {
      return res.status(400).json({ message: "A valid ISO currency is required." });
    }
    if (preferences.fiscalYearStartMonth !== undefined) {
      const fiscalYearStartMonth = Number(preferences.fiscalYearStartMonth);
      if (!Number.isInteger(fiscalYearStartMonth) || fiscalYearStartMonth < 1 || fiscalYearStartMonth > 12) {
        return res.status(400).json({
          message: "Fiscal year start month must be between 1 and 12.",
        });
      }
    }
    const normalizedPreferences = {
      ...preferences,
      ...(preferences.timezone !== undefined ? { timezone: normalizeTimeZone(preferences.timezone) } : {}),
      ...(preferences.currency !== undefined ? { currency: normalizeCurrency(preferences.currency) } : {}),
      ...(preferences.fiscalYearStartMonth !== undefined ? { fiscalYearStartMonth: Number(preferences.fiscalYearStartMonth) } : {}),
      ...(preferences.billing !== undefined
        ? {
            billing: normalizeBillingConfig(preferences.billing, workspace.countryCode, workspace.state),
          }
        : {}),
    };

    // Recalc on every save that includes businessHours (not only on change):
    // it is idempotent, and it lets a plain re-save heal resources whose daily
    // price was stored under a different span (e.g. the old hourly × 24 formula).
    const shouldRecalcResourcePrices = Boolean(preferences.businessHours);

    workspace.workspaceName = String(profile.workspaceName || workspace.workspaceName).trim();
    workspace.businessName = String(profile.businessName || workspace.businessName || "").trim();
    // Location is stored as individual fields (city/state/country). The
    // combined location string shown in dropdowns is derived at read time.
    if (profile.city !== undefined) {
      workspace.city = String(profile.city).trim();
    }
    if (profile.state !== undefined) {
      workspace.state = String(profile.state).trim();
    }
    if (profile.country !== undefined) {
      workspace.country = String(profile.country).trim();
    }
    if (profile.address !== undefined) {
      workspace.address = String(profile.address).trim();
    }
    if (profile.location) {
      // Back-compat: a plain location string used to be stored into city.
      workspace.city = String(profile.location).trim();
    }
    if (profile.businessType) {
      workspace.businessTypes = String(profile.businessType)
        .split(",")
        .map((item) => item.trim())
        .filter(Boolean);
    }
    workspace.preferences = {
      ...(workspace.preferences?.toObject?.() || workspace.preferences || {}),
      ...normalizedPreferences,
      businessHours: {
        ...(workspace.preferences?.businessHours?.toObject?.() || workspace.preferences?.businessHours || {}),
        ...(preferences.businessHours || {}),
      },
      billing: preferences.billing !== undefined ? normalizedPreferences.billing : workspace.preferences?.billing?.toObject?.() || workspace.preferences?.billing,
      // Once a founder saves billing explicitly, the stored config becomes the
      // source of truth for this location (overriding country-derived
      // defaults). This lives under preferences (matching the schema path at
      // Workspace.ts preferences.billingCustomized) — it was previously set
      // as a top-level workspace field that the schema doesn't define, so it
      // was silently dropped on save and getWorkspaceSettings always fell
      // back to country defaults.
      billingCustomized: preferences.billing !== undefined ? true : Boolean(workspace.preferences?.billingCustomized),
    };
    workspace.branding = {
      ...(workspace.branding?.toObject?.() || workspace.branding || {}),
      ...branding,
    };
    await workspace.save();

    if (shouldRecalcResourcePrices) {
      const recalced = await recalcResourceDailyPricesForWorkspace(String(workspace._id));
      console.log(`[workspace-settings] business hours saved — recalculated daily prices for ${recalced} resource(s) in workspace ${workspace._id}`);
    }

    return res.status(200).json({
      message: "Workspace settings updated successfully.",
      data: { settings: { id: workspace._id } },
    });
  } catch (error) {
    next(error);
  }
};

export const getCurrentHostCompanyIdentity = async (req, res, next) => {
  try {
    const user = await HostUser.findById(req.user).select("company companyId").lean().exec();
    if (!user) {
      return res.status(404).json({ message: "Host user not found." });
    }

    let companyRecord = null;
    if (user.company) {
      companyRecord = await Company.findById(user.company).select("_id companyId companyName").lean().exec();
    }

    if (!companyRecord && user.companyId) {
      companyRecord = await Company.findOne({ companyId: user.companyId }).select("_id companyId companyName").lean().exec();
    }

    if (!companyRecord) {
      return res.status(404).json({ message: "Host company not found for this user." });
    }

    return res.status(200).json({
      message: "Host company loaded successfully.",
      data: {
        companyObjectId: String(companyRecord._id),
        companyId: companyRecord.companyId || "",
        companyName: companyRecord.companyName || "",
      },
    });
  } catch (error) {
    next(error);
  }
};

export const backfillWorkspaceModules = async (req, res, next) => {
  try {
    const actorRole = String(req.workspaceMembership?.role || "")
      .trim()
      .toLowerCase()
      .replace(/-/g, "_");
    const isAllowedActor = actorRole === "owner" || actorRole === "founder" || actorRole === "super_admin";
    if (!isAllowedActor) {
      return res.status(403).json({
        message: "Only founder or super admin can run workspace module backfill.",
      });
    }

    const force =
      String(req.query?.force || "")
        .trim()
        .toLowerCase() === "true";
    const workspaces = await Workspace.find({ isActive: true }).exec();
    let updatedCount = 0;

    for (const workspace of workspaces) {
      const selectedPlan = String(workspace.selectedPlan || "basic")
        .trim()
        .toLowerCase();
      const existingEnabled = Array.isArray(workspace.enabledModuleIds) ? workspace.enabledModuleIds : [];
      const nextEnabled = getEffectiveEnabledModuleIds({
        selectedPlan,
        existingEnabledModuleIds: existingEnabled,
        verticalKeys: getWorkspaceVerticalKeys(workspace.businessTypes),
      });
      const nextModules = buildWorkspaceModulesStructure({
        selectedPlan,
        enabledModuleIds: nextEnabled,
      });

      const shouldWriteModules = force || !Array.isArray(workspace.modules) || workspace.modules.length === 0;
      const shouldWriteEnabled = force || JSON.stringify(existingEnabled) !== JSON.stringify(nextEnabled);

      if (!shouldWriteModules && !shouldWriteEnabled) {
        continue;
      }

      workspace.enabledModuleIds = nextEnabled;
      if (shouldWriteModules || force) {
        workspace.modules = nextModules;
      }
      await workspace.save();
      updatedCount += 1;
    }

    return res.status(200).json({
      message: "Workspace module backfill completed.",
      data: {
        totalWorkspaces: workspaces.length,
        updatedWorkspaces: updatedCount,
      },
    });
  } catch (error) {
    next(error);
  }
};
