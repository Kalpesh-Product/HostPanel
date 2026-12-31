// @ts-nocheck
import Company from "../models/Company.js";
import HostUser from "../models/HostUser.js";
import { resolveAccessibleWorkspaceMemberships } from "./resolveMembership.js";

/** Every unit the user is an active member of, and the company ids behind those units and their own account. */
export const getOwnIds = async (userId) => {
  const [user, memberships] = await Promise.all([
    HostUser.findById(userId).select("company companyId").lean().exec(),
    resolveAccessibleWorkspaceMemberships(userId),
  ]);
  const units = memberships.map((membership) => membership?.workspace).filter(Boolean);
  const holders = [user, ...units].filter(Boolean);
  // Some accounts only store the company's id text, not a reference to it.
  const companies = await Company.find({
    $or: [
      { _id: { $in: holders.map((item) => item.company).filter(Boolean) } },
      { companyId: { $in: holders.map((item) => item.companyId).filter(Boolean) } },
    ],
  })
    .select("companyId linkedNomadsCompanyId")
    .lean()
    .exec();
  const companyIds = [
    ...[...holders, ...companies].map((item) => item.companyId),
    // Nomads listings and leads are filed under the linked id.
    ...companies.map((company) => company.linkedNomadsCompanyId),
  ].map((id) => String(id || "").trim()).filter(Boolean);
  return { unitIds: units.map((unit) => String(unit._id)), companyIds: [...new Set(companyIds)] };
};

// Whole ids only: "CMP-<timestamp>" ids differ in nothing but the ending.
const getOwnIdSet = async (userId) => {
  const { unitIds, companyIds } = await getOwnIds(userId);
  return new Set([...unitIds, ...companyIds]);
};

/** True only when every id given is the user's own. Blank ids are ignored. */
export const ownsAllIds = async (userId, ids) => {
  const own = await getOwnIdSet(userId);
  return ids.filter(Boolean).every((id) => own.has(String(id).trim()));
};

/** The websites that belong to the user's company, or to one of their units when no company is saved on it. */
export const filterOwnWebsites = async (userId, websites) => {
  const own = await getOwnIdSet(userId);
  return websites.filter((site) => own.has(String(site?.companyId || site?.workspaceId || "").trim()));
};
