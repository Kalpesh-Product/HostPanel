// @ts-nocheck
import { Resource } from "../models/Resource.js";
import TenantRent from "../models/TenantRent.js";
import { TenantCompany } from "../models/TenantCompany.js";
import TenantAgreementDocument from "../models/TenantAgreementDocument.js";
import FinanceLandlord from "../models/FinanceLandlord.js";
import FinanceUtilityMeter from "../models/FinanceUtilityMeter.js";
import { assertFinancePaymentActor, getActorName } from "./incomeLedgerService.js";
import { recordFinanceAudit } from "./financeAuditService.js";
import { getFinanceCashflow } from "./financeOpsService.js";
import {
  formatDateLabel,
  httpError,
  isPeriodKey,
  lastMonthKeys,
  parseDate,
  periodLabelFromKey,
  round2,
  safeNumber,
  safeString,
  startOfTodayUtc,
} from "./financePeriodUtils.js";

/**
 * Finance portfolio service: the property-level views that sit on top of the
 * unit master (Resource), the rent receivable ledger and the meter register.
 *
 * Three surfaces live here because they all answer "what does the physical
 * space cost, and what does it earn?":
 *
 *  1. Per-sq-ft metrics  — revenue, expense and profit per square foot.
 *  2. Agreement vault    — where every tenant lease and landlord lease lives.
 *  3. Utility meters     — sub-meter readings turned into computed bills.
 *
 * Honesty rules:
 *  - Area is only counted where it has been recorded on the unit master. An
 *    unmeasured space is listed as a gap, never guessed from seat count.
 *  - Operating cost has no per-building allocation in the ledger, so the
 *    building-level expense figure is a SQ-FT-PROPORTIONAL allocation of real
 *    cost, and is labelled as an allocation everywhere it appears.
 *  - A utility bill is units x tariff + fixed charge, computed from the reading
 *    delta; nothing is typed in as a total.
 */

function idString(value: any): string {
  if (!value) return "";
  if (typeof value === "string") return value.trim();
  if (typeof value?.toHexString === "function") return String(value.toHexString());
  return String(value);
}

/** Twelve month keys for an Indian fiscal year starting in April. */
function fiscalYearKeys(startYear: number): string[] {
  return Array.from({ length: 12 }, (_, index) => {
    const date = new Date(Date.UTC(startYear, 3 + index, 1, 12, 0, 0));
    return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
  });
}

function currentFiscalYearStart(now: Date = new Date()): number {
  return now.getUTCMonth() >= 3 ? now.getUTCFullYear() : now.getUTCFullYear() - 1;
}

function fiscalYearLabel(startYear: number): string {
  return `FY ${startYear}-${String(startYear + 1).slice(-2)}`;
}

// ── Per-sq-ft metrics ───────────────────────────────────────────────────────

export async function getFinanceSqftMetrics(input: { workspaceId: any; userId: any }) {
  const { workspaceId, userId } = input;
  await assertFinancePaymentActor(workspaceId, userId);

  // A rolling 12-month window matches how the cashflow page reads money, so a
  // per-sq-ft figure can never disagree with the P&L for the same period.
  const months = 12;
  const keys = lastMonthKeys(months);

  const [resources, rentDocs, cashflow] = await Promise.all([
    Resource.find({ workspaceId, isActive: { $ne: false } })
      .select(
        "name resourceCode type resourceCategory floor wing location sqft capacity assignedTenantCompanyId assignedTenantCompanyName assignedVirtualOfficeNames assignedDepartmentName status",
      )
      .limit(3000)
      .lean(),
    TenantRent.find({ workspaceId, periodKey: { $in: keys } })
      .select("tenantCompanyId companyName amount periodKey")
      .limit(6000)
      .lean(),
    getFinanceCashflow({ workspaceId, userId, months }),
  ]);

  const revenueByCompanyId = new Map<string, number>();
  const revenueByCompanyName = new Map<string, number>();
  rentDocs.forEach((rent: any) => {
    const amount = round2(safeNumber(rent?.amount));
    const companyId = idString(rent?.tenantCompanyId);
    if (companyId) revenueByCompanyId.set(companyId, round2((revenueByCompanyId.get(companyId) || 0) + amount));
    const name = safeString(rent?.companyName).toLowerCase();
    if (name) revenueByCompanyName.set(name, round2((revenueByCompanyName.get(name) || 0) + amount));
  });

  const rentRevenue = round2(rentDocs.reduce((sum: number, rent: any) => sum + safeNumber(rent?.amount), 0));

  const rows = (Array.isArray(resources) ? resources : []).map((resource: any) => {
    const sqft = Math.min(Math.max(0, safeNumber(resource?.sqft)), 1000000);
    const companyId = idString(resource?.assignedTenantCompanyId);
    const companyName = safeString(resource?.assignedTenantCompanyName).toLowerCase();
    const virtualOfficeNames = Array.isArray(resource?.assignedVirtualOfficeNames)
      ? resource.assignedVirtualOfficeNames.filter(Boolean)
      : [];
    const departmentName = safeString(resource?.assignedDepartmentName);
    // Assignment key drives BOTH occupancy and revenue attribution, so the two
    // can never tell different stories about the same space.
    const companyKey = companyId
      ? `id:${companyId}`
      : companyName
        ? `name:${companyName}`
        : virtualOfficeNames.length
          ? "virtual-office"
          : departmentName
            ? `dept:${departmentName.toLowerCase()}`
            : "";
    return {
      id: idString(resource?._id),
      name: safeString(resource?.name, "Space"),
      code: safeString(resource?.resourceCode),
      type: safeString(resource?.type) || safeString(resource?.resourceCategory),
      building: safeString(resource?.location) || "Unassigned building",
      floor: safeString(resource?.floor),
      wing: safeString(resource?.wing),
      sqft: round2(sqft),
      seatCapacity: safeNumber(resource?.capacity),
      tenantLabel:
        safeString(resource?.assignedTenantCompanyName) ||
        virtualOfficeNames.join(", ") ||
        departmentName ||
        "",
      occupied: Boolean(companyKey),
      companyKey,
      companyId,
      companyName,
    };
  });

  // A company can hold several spaces; its rent is split by measured area, and
  // equally when none of its spaces has an area on file.
  const siblingsByKey = new Map<string, any[]>();
  rows.forEach((row: any) => {
    if (!row.companyKey) return;
    const list = siblingsByKey.get(row.companyKey) || [];
    list.push(row);
    siblingsByKey.set(row.companyKey, list);
  });

  const revenueByRow = new Map<string, number>();
  rows.forEach((row: any) => {
    if (!row.companyKey) return;
    if (row.companyKey === "virtual-office") return;
    const listed = row.companyKey.startsWith("id:")
      ? revenueByCompanyId.get(row.companyKey.slice(3))
      : row.companyKey.startsWith("name:")
        ? revenueByCompanyName.get(row.companyKey.slice(5))
        : 0;
    if (!listed) return;
    const siblings = siblingsByKey.get(row.companyKey) || [row];
    const totalSqft = siblings.reduce((sum: number, entry: any) => sum + entry.sqft, 0);
    const weight = totalSqft > 0 ? row.sqft / totalSqft : 1 / siblings.length;
    revenueByRow.set(row.id, round2(listed * weight));
  });

  const measured = rows.filter((row: any) => row.sqft > 0);
  const totalSqft = round2(measured.reduce((sum: number, row: any) => sum + row.sqft, 0));
  const occupiedSqft = round2(
    measured.filter((row: any) => row.occupied).reduce((sum: number, row: any) => sum + row.sqft, 0),
  );

  const operatingCost = round2(
    (Array.isArray(cashflow?.rows) ? cashflow.rows : []).reduce(
      (sum: number, row: any) =>
        sum +
        safeNumber(row?.breakdown?.landlordRent) +
        safeNumber(row?.breakdown?.payroll) +
        safeNumber(row?.breakdown?.expenses),
      0,
    ),
  );

  const allocatedRevenue = round2(
    Array.from(revenueByRow.values()).reduce((sum: number, value: number) => sum + value, 0),
  );

  const buildingMap = new Map<string, any>();
  rows.forEach((row: any) => {
    const entry = buildingMap.get(row.building) || {
      name: row.building,
      sqft: 0,
      occupiedSqft: 0,
      revenue: 0,
      resourceCount: 0,
      measuredCount: 0,
      tenants: new Set<string>(),
    };
    entry.resourceCount += 1;
    entry.sqft = round2(entry.sqft + row.sqft);
    if (row.sqft > 0) entry.measuredCount += 1;
    if (row.occupied && row.sqft > 0) entry.occupiedSqft = round2(entry.occupiedSqft + row.sqft);
    entry.revenue = round2(entry.revenue + safeNumber(revenueByRow.get(row.id)));
    if (row.tenantLabel) entry.tenants.add(row.tenantLabel);
    buildingMap.set(row.building, entry);
  });

  const expensePerSqft = totalSqft > 0 ? round2(operatingCost / totalSqft) : 0;

  const buildings = Array.from(buildingMap.values())
    .map((entry: any) => {
      const revenuePerSqft = entry.sqft > 0 ? round2(entry.revenue / entry.sqft) : 0;
      // Allocation, not a ledger fact: the ledger records company-wide cost and
      // has no per-building cost centre, so cost is split by measured area.
      const allocatedExpense = round2(entry.sqft * expensePerSqft);
      const profit = round2(entry.revenue - allocatedExpense);
      return {
        name: entry.name,
        sqft: entry.sqft,
        occupiedSqft: entry.occupiedSqft,
        occupancyPct: entry.sqft > 0 ? round2((entry.occupiedSqft / entry.sqft) * 100) : 0,
        revenue: entry.revenue,
        allocatedExpense,
        profit,
        revenuePerSqft,
        expensePerSqft,
        profitPerSqft: entry.sqft > 0 ? round2(profit / entry.sqft) : 0,
        resourceCount: entry.resourceCount,
        measuredCount: entry.measuredCount,
        tenantCount: entry.tenants.size,
      };
    })
    .sort((a: any, b: any) => b.sqft - a.sqft);

  const spaces = rows
    .map((row: any) => {
      const revenue = round2(safeNumber(revenueByRow.get(row.id)));
      return {
        id: row.id,
        name: row.name,
        code: row.code,
        type: row.type,
        building: row.building,
        floor: row.floor,
        wing: row.wing,
        sqft: row.sqft,
        seatCapacity: row.seatCapacity,
        tenantLabel: row.tenantLabel,
        occupied: row.occupied,
        revenue,
        revenuePerSqft: row.sqft > 0 ? round2(revenue / row.sqft) : 0,
      };
    })
    .sort((a: any, b: any) => {
      if (a.sqft === 0 && b.sqft > 0) return 1;
      if (b.sqft === 0 && a.sqft > 0) return -1;
      return b.revenue - a.revenue || b.sqft - a.sqft;
    });

  const unmeasured = rows
    .filter((row: any) => row.sqft <= 0)
    .map((row: any) => ({
      id: row.id,
      name: row.name,
      code: row.code,
      building: row.building,
      type: row.type,
      tenantLabel: row.tenantLabel,
    }));

  return {
    window: { months, fromKey: keys[0], toKey: keys[keys.length - 1] },
    totals: {
      sqft: totalSqft,
      occupiedSqft,
      vacancySqft: round2(Math.max(0, totalSqft - occupiedSqft)),
      occupancyPct: totalSqft > 0 ? round2((occupiedSqft / totalSqft) * 100) : 0,
      rentRevenue,
      allocatedRevenue,
      otherRevenue: round2(Math.max(0, safeNumber(cashflow?.summary?.totalIn) - rentRevenue)),
      operatingCost,
      revenuePerSqft: totalSqft > 0 ? round2(rentRevenue / totalSqft) : 0,
      expensePerSqft,
      profitPerSqft: totalSqft > 0 ? round2((rentRevenue - operatingCost) / totalSqft) : 0,
      resourceCount: rows.length,
      measuredCount: measured.length,
      unmeasuredCount: unmeasured.length,
      occupiedCount: rows.filter((row: any) => row.occupied).length,
    },
    buildings,
    spaces,
    unmeasured,
  };
}

// ── Agreement vault ─────────────────────────────────────────────────────────

function leaseState(endDate: any, now: Date) {
  const end = parseDate(endDate);
  if (!end) return { label: "No end date", daysToExpiry: null as number | null };
  const days = Math.ceil((end.getTime() - startOfTodayUtc(now)) / 86_400_000);
  if (days < 0) return { label: "Expired", daysToExpiry: days };
  if (days <= 30) return { label: "Expires within 30 days", daysToExpiry: days };
  if (days <= 90) return { label: "Expires within 90 days", daysToExpiry: days };
  return { label: "Active", daysToExpiry: days };
}

/**
 * Single place to answer "where is the signed agreement?" for both sides of the
 * book. Tenant leases live on the onboarding flow and landlord leases on the
 * landlord master; finance should not have to visit two screens mid-audit.
 *
 * Read-only on purpose: documents are uploaded where the agreement is created
 * (tenant onboarding / landlord payables), so this register can never create a
 * lease that operations does not know about.
 */
export async function listFinanceAgreementVault(workspaceId: any, userId: any) {
  await assertFinancePaymentActor(workspaceId, userId);

  const now = new Date();
  const [documents, companies, landlords] = await Promise.all([
    TenantAgreementDocument.find({ workspaceId }).sort({ uploadedAt: -1 }).limit(3000).lean(),
    TenantCompany.find({ workspaceId })
      .select("companyName contractStart endDate agreementDetails billingDetails status")
      .limit(3000)
      .lean(),
    FinanceLandlord.find({ workspaceId, status: { $ne: "Archived" } })
      .select(
        "name propertyName unitLabel agreementNumber agreementStartDate agreementEndDate agreementDocumentName agreementDocumentUrl monthlyRent status",
      )
      .limit(1000)
      .lean(),
  ]);

  const documentsByCompany = new Map<string, any[]>();
  (Array.isArray(documents) ? documents : []).forEach((document: any) => {
    const key = idString(document?.tenantCompanyId);
    if (!key) return;
    const list = documentsByCompany.get(key) || [];
    list.push({
      id: idString(document?._id),
      name: safeString(document?.name, "Agreement document"),
      type: safeString(document?.type, "document"),
      url: safeString(document?.url),
      mimeType: safeString(document?.mimeType),
      size: safeString(document?.size),
      uploadedAt: document?.uploadedAt || document?.createdAt || null,
      uploadedAtLabel: formatDateLabel(document?.uploadedAt || document?.createdAt),
    });
    documentsByCompany.set(key, list);
  });

  const tenants = (Array.isArray(companies) ? companies : [])
    .map((company: any) => {
      const companyId = idString(company?._id);
      const docs = documentsByCompany.get(companyId) || [];
      const startDate = company?.agreementDetails?.startDate || company?.contractStart || null;
      const endDate = company?.agreementDetails?.endDate || company?.endDate || null;
      const state = leaseState(endDate, now);
      return {
        companyId,
        companyName: safeString(company?.companyName, "Tenant"),
        status: safeString(company?.status),
        startDate: startDate ? new Date(startDate).toISOString() : null,
        endDate: endDate ? new Date(endDate).toISOString() : null,
        startDateLabel: formatDateLabel(startDate),
        endDateLabel: formatDateLabel(endDate),
        leaseState: state.label,
        daysToExpiry: state.daysToExpiry,
        monthlyRent: round2(safeNumber(company?.billingDetails?.monthlyRent)),
        documentCount: docs.length,
        coverage: docs.length > 0 ? "Filed" : "Missing",
        documents: docs,
      };
    })
    .sort((a: any, b: any) => {
      const aMissing = a.coverage === "Missing" ? 0 : 1;
      const bMissing = b.coverage === "Missing" ? 0 : 1;
      return aMissing - bMissing || a.companyName.localeCompare(b.companyName);
    });

  const landlordRows = (Array.isArray(landlords) ? landlords : []).map((landlord: any) => {
    const state = leaseState(landlord?.agreementEndDate, now);
    const hasDocument = Boolean(safeString(landlord?.agreementDocumentUrl));
    return {
      id: idString(landlord?._id),
      name: safeString(landlord?.name, "Landlord"),
      propertyName: safeString(landlord?.propertyName),
      unitLabel: safeString(landlord?.unitLabel),
      agreementNumber: safeString(landlord?.agreementNumber),
      startDateLabel: formatDateLabel(landlord?.agreementStartDate),
      endDateLabel: formatDateLabel(landlord?.agreementEndDate),
      leaseState: state.label,
      daysToExpiry: state.daysToExpiry,
      monthlyRent: round2(safeNumber(landlord?.monthlyRent)),
      documentName: safeString(landlord?.agreementDocumentName),
      documentUrl: safeString(landlord?.agreementDocumentUrl),
      coverage: hasDocument ? "Filed" : "Missing",
    };
  });

  const expiringCount = (rows: any[]) =>
    rows.filter((row: any) => typeof row.daysToExpiry === "number" && row.daysToExpiry >= 0 && row.daysToExpiry <= 90)
      .length;
  const expiredCount = (rows: any[]) =>
    rows.filter((row: any) => typeof row.daysToExpiry === "number" && row.daysToExpiry < 0).length;

  return {
    tenants,
    landlords: landlordRows,
    summary: {
      tenantCount: tenants.length,
      tenantDocuments: tenants.reduce((sum: number, row: any) => sum + row.documentCount, 0),
      tenantsMissingDocuments: tenants.filter((row: any) => row.coverage === "Missing").length,
      landlords: landlordRows.length,
      landlordDocuments: landlordRows.filter((row: any) => row.coverage === "Filed").length,
      landlordsMissingDocuments: landlordRows.filter((row: any) => row.coverage === "Missing").length,
      tenantsExpiringIn90: expiringCount(tenants),
      landlordsExpiringIn90: expiringCount(landlordRows),
      expiredLeases: expiredCount(tenants) + expiredCount(landlordRows),
    },
  };
}

// ── Utility meters ──────────────────────────────────────────────────────────

const METER_TYPES = ["Electricity", "Water", "Gas", "Other"];

function formatMeter(meter: any, keys?: string[]) {
  const readings = (Array.isArray(meter?.readings) ? meter.readings : [])
    .slice()
    .sort((a: any, b: any) => String(b?.periodKey || "").localeCompare(String(a?.periodKey || "")));
  const scoped = keys ? readings.filter((reading: any) => keys.includes(safeString(reading?.periodKey))) : readings;
  return {
    id: idString(meter?._id),
    meterKey: safeString(meter?.meterKey),
    name: safeString(meter?.name, "Meter"),
    meterNumber: safeString(meter?.meterNumber),
    meterType: safeString(meter?.meterType, "Electricity"),
    building: safeString(meter?.building),
    floor: safeString(meter?.floor),
    unitLabel: safeString(meter?.unitLabel),
    ratePerUnit: round2(safeNumber(meter?.ratePerUnit)),
    fixedCharge: round2(safeNumber(meter?.fixedCharge)),
    openingReading: round2(safeNumber(meter?.openingReading)),
    readingUnit: safeString(meter?.readingUnit, "kWh"),
    notes: safeString(meter?.notes),
    isActive: meter?.isActive !== false,
    readingCount: readings.length,
    lastReading: readings[0]
      ? {
          periodKey: safeString(readings[0]?.periodKey),
          periodLabel: periodLabelFromKey(safeString(readings[0]?.periodKey)),
          currentReading: round2(safeNumber(readings[0]?.currentReading)),
          unitsConsumed: round2(safeNumber(readings[0]?.unitsConsumed)),
          amount: round2(safeNumber(readings[0]?.amount)),
        }
      : null,
    readings: scoped.map((reading: any) => ({
      readingKey: safeString(reading?.readingKey),
      periodKey: safeString(reading?.periodKey),
      periodLabel: periodLabelFromKey(safeString(reading?.periodKey)),
      readingDate: reading?.readingDate || null,
      readingDateLabel: formatDateLabel(reading?.readingDate),
      previousReading: round2(safeNumber(reading?.previousReading)),
      currentReading: round2(safeNumber(reading?.currentReading)),
      unitsConsumed: round2(safeNumber(reading?.unitsConsumed)),
      ratePerUnit: round2(safeNumber(reading?.ratePerUnit)),
      fixedCharge: round2(safeNumber(reading?.fixedCharge)),
      amount: round2(safeNumber(reading?.amount)),
      note: safeString(reading?.note),
      recordedByName: safeString(reading?.recordedByName),
    })),
    totals: {
      unitsConsumed: round2(scoped.reduce((sum: number, reading: any) => sum + safeNumber(reading?.unitsConsumed), 0)),
      amount: round2(scoped.reduce((sum: number, reading: any) => sum + safeNumber(reading?.amount), 0)),
      readingCount: scoped.length,
    },
  };
}

export async function listUtilityMeters(workspaceId: any, userId: any, query: any = {}) {
  await assertFinancePaymentActor(workspaceId, userId);

  const startYear = Number(query?.fyStartYear);
  const fiscalStart = Number.isFinite(startYear) && startYear > 2000 ? Math.trunc(startYear) : currentFiscalYearStart();
  const keys = fiscalYearKeys(fiscalStart);

  const filter: any = { workspaceId };
  if (String(query?.includeArchived || "") !== "true") filter.isActive = { $ne: false };

  const meters: any[] = await FinanceUtilityMeter.find(filter).sort({ name: 1 }).limit(1000).lean();
  const formatted = meters.map((meter: any) => formatMeter(meter, keys));

  const months = keys.map((key) => {
    const entries = formatted
      .flatMap((meter: any) => meter.readings.filter((reading: any) => reading.periodKey === key))
      .filter(Boolean);
    return {
      periodKey: key,
      periodLabel: periodLabelFromKey(key),
      unitsConsumed: round2(entries.reduce((sum: number, reading: any) => sum + safeNumber(reading?.unitsConsumed), 0)),
      amount: round2(entries.reduce((sum: number, reading: any) => sum + safeNumber(reading?.amount), 0)),
      meterCount: entries.length,
    };
  });

  return {
    fiscalYear: {
      startYear: fiscalStart,
      label: fiscalYearLabel(fiscalStart),
      fromKey: keys[0],
      toKey: keys[keys.length - 1],
      startYears: [currentFiscalYearStart(), currentFiscalYearStart() - 1, currentFiscalYearStart() - 2, currentFiscalYearStart() - 3].map(
        (year) => ({ startYear: year, label: fiscalYearLabel(year) }),
      ),
    },
    meters: formatted,
    months,
    summary: {
      meterCount: formatted.length,
      activeCount: formatted.filter((meter: any) => meter.isActive).length,
      unitsConsumed: round2(formatted.reduce((sum: number, meter: any) => sum + meter.totals.unitsConsumed, 0)),
      billedAmount: round2(formatted.reduce((sum: number, meter: any) => sum + meter.totals.amount, 0)),
      metersWithoutReadings: formatted.filter((meter: any) => meter.totals.readingCount === 0).length,
    },
  };
}

export async function createUtilityMeter(input: { workspaceId: any; userId: any; body?: any }) {
  const { workspaceId, userId, body = {} } = input;
  await assertFinancePaymentActor(workspaceId, userId);

  const name = safeString(body?.name);
  if (!name) throw httpError("Meter name is required.", 400);
  const meterType = safeString(body?.meterType, "Electricity");
  if (!METER_TYPES.includes(meterType)) {
    throw httpError("Meter type must be Electricity, Water, Gas or Other.", 400);
  }
  const ratePerUnit = safeNumber(body?.ratePerUnit);
  const fixedCharge = safeNumber(body?.fixedCharge);
  const openingReading = safeNumber(body?.openingReading);
  if (ratePerUnit < 0 || fixedCharge < 0 || openingReading < 0) {
    throw httpError("Tariff, fixed charge and opening reading cannot be negative.", 400);
  }

  const meter = await FinanceUtilityMeter.create({
    workspaceId,
    meterKey: `UTM-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`,
    name: name.slice(0, 160),
    meterNumber: safeString(body?.meterNumber).slice(0, 80),
    meterType,
    building: safeString(body?.building).slice(0, 160),
    floor: safeString(body?.floor).slice(0, 60),
    unitLabel: safeString(body?.unitLabel).slice(0, 80),
    ratePerUnit,
    fixedCharge,
    openingReading,
    readingUnit: safeString(body?.readingUnit, meterType === "Water" ? "kL" : "kWh").slice(0, 20),
    notes: safeString(body?.notes).slice(0, 300),
    isActive: true,
    readings: [],
  });

  await recordFinanceAudit({
    workspaceId,
    userId,
    action: "utility-meter.created",
    entityType: "utility-meter",
    entityId: idString(meter?._id),
    entityLabel: name,
    nextValue: { meterType, ratePerUnit, fixedCharge, building: safeString(body?.building) },
    note: "Utility meter added to the finance register.",
  });

  return { meter: formatMeter(meter.toObject ? meter.toObject() : meter) };
}

export async function recordUtilityReading(input: {
  workspaceId: any;
  userId: any;
  meterId: any;
  body?: any;
}) {
  const { workspaceId, userId, meterId, body = {} } = input;
  await assertFinancePaymentActor(workspaceId, userId);

  const meter: any = await FinanceUtilityMeter.findOne({ _id: meterId, workspaceId }).lean();
  if (!meter) throw httpError("Meter not found in this workspace.", 404);
  if (meter?.isActive === false) throw httpError("This meter is archived; create a new meter instead.", 409);

  const periodKey = safeString(body?.periodKey);
  if (!isPeriodKey(periodKey)) throw httpError("Billing period must be in YYYY-MM format.", 400);

  const duplicate = (Array.isArray(meter?.readings) ? meter.readings : []).some(
    (reading: any) => safeString(reading?.periodKey) === periodKey,
  );
  if (duplicate) {
    throw httpError(`A reading for ${periodLabelFromKey(periodKey)} already exists on this meter.`, 409);
  }

  const previous = (Array.isArray(meter?.readings) ? meter.readings : [])
    .slice()
    .sort((a: any, b: any) => String(b?.periodKey || "").localeCompare(String(a?.periodKey || "")))[0];
  const previousReading = previous ? safeNumber(previous?.currentReading) : safeNumber(meter?.openingReading);
  const currentReading = safeNumber(body?.currentReading);
  if (!Number.isFinite(currentReading) || currentReading < 0) {
    throw httpError("Current reading must be a number of 0 or more.", 400);
  }
  if (currentReading < previousReading) {
    throw httpError(
      `Current reading cannot be below the previous reading (${previousReading}). Meters only move forward; correct a wrong reading with a later entry.`,
      400,
    );
  }

  const ratePerUnit = body?.ratePerUnit === undefined ? safeNumber(meter?.ratePerUnit) : safeNumber(body?.ratePerUnit);
  const fixedCharge = body?.fixedCharge === undefined ? safeNumber(meter?.fixedCharge) : safeNumber(body?.fixedCharge);
  if (ratePerUnit < 0 || fixedCharge < 0) throw httpError("Tariff and fixed charge cannot be negative.", 400);

  const unitsConsumed = round2(currentReading - previousReading);
  const amount = round2(unitsConsumed * ratePerUnit + fixedCharge);
  const readingDate = parseDate(body?.readingDate) || new Date();

  const updated: any = await FinanceUtilityMeter.findOneAndUpdate(
    { _id: meterId, workspaceId, "readings.periodKey": { $ne: periodKey } },
    {
      $push: {
        readings: {
          readingKey: `UTR-${Date.now().toString(36).toUpperCase()}`,
          periodKey,
          readingDate,
          previousReading,
          currentReading,
          unitsConsumed,
          ratePerUnit,
          fixedCharge,
          amount,
          note: safeString(body?.note).slice(0, 300),
          recordedById: userId,
          recordedByName: await getActorName(userId),
          recordedAt: new Date(),
        },
      },
    },
    { new: true },
  ).lean();

  if (!updated) {
    throw httpError(`A reading for ${periodLabelFromKey(periodKey)} already exists on this meter.`, 409);
  }

  await recordFinanceAudit({
    workspaceId,
    userId,
    action: "utility-meter.reading-recorded",
    entityType: "utility-meter",
    entityId: String(meterId),
    entityLabel: safeString(meter?.name),
    amount,
    nextValue: { periodKey, previousReading, currentReading, unitsConsumed, ratePerUnit, fixedCharge },
    note: "Utility reading recorded; bill computed from meter movement.",
  });

  return { meter: formatMeter(updated) };
}

export async function archiveUtilityMeter(input: {
  workspaceId: any;
  userId: any;
  meterId: any;
  archived?: boolean;
}) {
  const { workspaceId, userId, meterId } = input;
  await assertFinancePaymentActor(workspaceId, userId);

  const archived = input.archived !== false;
  const updated: any = await FinanceUtilityMeter.findOneAndUpdate(
    { _id: meterId, workspaceId },
    { $set: { isActive: !archived } },
    { new: true },
  ).lean();
  if (!updated) throw httpError("Meter not found in this workspace.", 404);

  await recordFinanceAudit({
    workspaceId,
    userId,
    action: archived ? "utility-meter.archived" : "utility-meter.reactivated",
    entityType: "utility-meter",
    entityId: String(meterId),
    entityLabel: safeString(updated?.name),
    note: archived ? "Meter archived; historic readings retained." : "Meter reactivated.",
  });

  return { meter: formatMeter(updated) };
}
