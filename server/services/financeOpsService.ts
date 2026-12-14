import mongoose from "mongoose";
import FinanceIncomeEntry from "../models/FinanceIncomeEntry.js";
import FinanceLandlordRent from "../models/FinanceLandlordRent.js";
import FinanceStatutoryObligation from "../models/FinanceStatutoryObligation.js";
import FinanceExpense from "../models/FinanceExpense.js";
import DepartmentFinancePlan from "../models/DepartmentFinancePlan.js";
import FinanceVendor from "../models/FinanceVendor.js";
import PayrollPayment from "../models/PayrollPayment.js";
import TenantRent from "../models/TenantRent.js";
import { Resource } from "../models/Resource.js";
import { assertFinancePaymentActor, getActorName } from "./incomeLedgerService.js";
import { recordFinanceAudit } from "./financeAuditService.js";
import {
  formatDateLabel,
  httpError,
  lastMonthKeys,
  monthBounds,
  parseDate,
  periodKeyFromDate,
  periodLabelFromKey,
  round2,
  safeNumber,
  safeString,
  startOfTodayUtc,
} from "./financePeriodUtils.js";

/**
 * Finance operations service: the views that sit ON TOP of the ledgers that
 * already exist (income entries, landlord rent, payroll payments, department
 * expenses, statutory register).
 *
 * Why a separate service instead of more endpoints on financeController:
 *  - Every read here is finance-privileged. Front-desk and department staff must
 *    never see company-wide cash position, vendor spend or payroll totals.
 *  - Nothing here writes money. These are read models plus vendor-master edits,
 *    so a bug can show a wrong number but can never move funds.
 */

const EXPENSE_PAID_HINTS = ["done", "paid", "shared"];

function isExpensePaid(status: any): boolean {
  const value = String(status || "").toLowerCase();
  return EXPENSE_PAID_HINTS.some((hint) => value.includes(hint));
}

function isIncomeCounted(status: any): boolean {
  const value = String(status || "");
  return value === "Received" || value === "Confirmed" || value === "Reversal";
}

function activePayments(rent: any): any[] {
  return (Array.isArray(rent?.payments) ? rent.payments : []).filter((payment: any) => !payment?.voided);
}

function verifiedTenantPaid(rent: any): number {
  return round2(
    (Array.isArray(rent?.payments) ? rent.payments : [])
      .filter((payment: any) => String(payment?.status || "") === "Verified")
      .reduce((sum: number, payment: any) => sum + safeNumber(payment?.amount), 0),
  );
}

function emptyBreakdown() {
  return {
    tenantRent: 0,
    virtualOfficeRent: 0,
    workation: 0,
    alternate: 0,
    otherIncome: 0,
    landlordRent: 0,
    payroll: 0,
    statutory: 0,
    expenses: 0,
  };
}

// ── Cashflow ────────────────────────────────────────────────────────────────

export async function getFinanceCashflow(input: {
  workspaceId: any;
  userId: any;
  months?: any;
  unitLabel?: any;
}) {
  const { workspaceId, userId } = input;
  await assertFinancePaymentActor(workspaceId, userId);

  const months = Math.min(Math.max(Math.trunc(safeNumber(input.months, 6)) || 6, 3), 12);
  const keys = lastMonthKeys(months);
  const windowStart = monthBounds(keys[0])?.start || new Date();
  const now = new Date();
  const unitFilter = safeString(input.unitLabel);

  // Cash IN — the append-only income ledger. Only money already recognised as
  // received/confirmed counts; a Pending manual entry is a promise, not cash.
  const incomeEntries: any[] = await FinanceIncomeEntry.find({
    workspaceId,
    status: { $in: ["Received", "Confirmed", "Reversal"] },
    postedAt: { $gte: windowStart, $lte: now },
  })
    .select("source amount periodKey postedAt entityName status")
    .limit(5000)
    .lean();

  // Cash OUT — landlord rent payments (append-only, voided excluded).
  const landlordRentDocs: any[] = await FinanceLandlordRent.find({
    workspaceId,
    "payments.paidOn": { $gte: windowStart, $lte: now },
  })
    .select("landlordName propertyName unitLabel periodKey totalAmount paidAmount payments dueDate status")
    .limit(3000)
    .lean();

  // Cash OUT — payroll actually disbursed.
  const payrollPayments: any[] = await PayrollPayment.find({
    workspaceId,
    paymentStatus: "Paid",
    paidAt: { $gte: windowStart, $lte: now },
  })
    .select("amount cycleKey paidAt department")
    .limit(5000)
    .lean();

  // Cash OUT — statutory deposits.
  const statutoryPaid: any[] = await FinanceStatutoryObligation.find({
    workspaceId,
    status: "Paid",
    paidOn: { $gte: windowStart, $lte: now },
  })
    .select("obligationType periodKey amount penaltyAmount paidAmount paidOn")
    .limit(2000)
    .lean();

  // Cash OUT — department/vendor expenses. FinanceExpense has no per-payment
  // date, so a closed expense belongs to the month it was budgeted for, which
  // is also how the P&L already reads it.
  const expenseDocs: any[] = await FinanceExpense.find({
    workspaceId,
    monthKey: { $in: keys },
  })
    .select("monthKey actualAmount paymentStatus vendorName expenseTag")
    .limit(6000)
    .lean();

  const rowsByKey = new Map<string, any>();
  keys.forEach((key) => {
    rowsByKey.set(key, {
      periodKey: key,
      periodLabel: periodLabelFromKey(key),
      inflow: 0,
      outflow: 0,
      net: 0,
      breakdown: emptyBreakdown(),
    });
  });

  let otherIncomeTotal = 0;
  incomeEntries.forEach((entry: any) => {
    if (!isIncomeCounted(entry?.status)) return;
    const key = safeString(entry?.periodKey) || periodKeyFromDate(entry?.postedAt);
    const row = rowsByKey.get(key);
    if (!row) return;
    const amount = round2(safeNumber(entry?.amount));
    const source = safeString(entry?.source).toLowerCase();
    if (source.includes("tenant")) row.breakdown.tenantRent += amount;
    else if (source.includes("virtual")) row.breakdown.virtualOfficeRent += amount;
    else if (source.includes("workation")) row.breakdown.workation += amount;
    else if (source.includes("alternate")) row.breakdown.alternate += amount;
    else row.breakdown.otherIncome += amount;
    row.inflow += amount;
  });

  const unitMap = new Map<string, { label: string; amount: number; count: number }>();
  landlordRentDocs.forEach((rent: any) => {
    activePayments(rent).forEach((payment: any) => {
      const paidOn = parseDate(payment?.paidOn);
      if (!paidOn || paidOn.getTime() < windowStart.getTime() || paidOn.getTime() > now.getTime()) return;
      if (unitFilter) {
        const unit = safeString(rent?.unitLabel) || safeString(rent?.propertyName) || "Unassigned";
        if (unit.toLowerCase() !== unitFilter.toLowerCase()) return;
      }
      const amount = round2(safeNumber(payment?.amount));
      if (amount <= 0) return;
      const key = periodKeyFromDate(paidOn);
      const row = rowsByKey.get(key);
      if (row) {
        row.breakdown.landlordRent += amount;
        row.outflow += amount;
      }
      const unitLabel = safeString(rent?.unitLabel) || safeString(rent?.propertyName) || "Unassigned";
      const unitEntry = unitMap.get(unitLabel) || { label: unitLabel, amount: 0, count: 0 };
      unitEntry.amount = round2(unitEntry.amount + amount);
      unitEntry.count += 1;
      unitMap.set(unitLabel, unitEntry);
    });
  });

  payrollPayments.forEach((payment: any) => {
    const paidAt = parseDate(payment?.paidAt);
    if (!paidAt) return;
    const key = periodKeyFromDate(paidAt);
    const row = rowsByKey.get(key);
    if (!row) return;
    const amount = round2(safeNumber(payment?.amount));
    row.breakdown.payroll += amount;
    row.outflow += amount;
  });

  statutoryPaid.forEach((entry: any) => {
    const paidOn = parseDate(entry?.paidOn);
    if (!paidOn) return;
    const key = periodKeyFromDate(paidOn);
    const row = rowsByKey.get(key);
    if (!row) return;
    const amount = round2(safeNumber(entry?.paidAmount) || safeNumber(entry?.amount) + safeNumber(entry?.penaltyAmount));
    row.breakdown.statutory += amount;
    row.outflow += amount;
  });

  expenseDocs.forEach((expense: any) => {
    if (!isExpensePaid(expense?.paymentStatus)) return;
    const row = rowsByKey.get(safeString(expense?.monthKey));
    if (!row) return;
    const amount = round2(safeNumber(expense?.actualAmount));
    row.breakdown.expenses += amount;
    row.outflow += amount;
  });

  // Current position, deliberately separate from the monthly window: a finance
  // head needs "what is still owed to us / by us RIGHT NOW", not just history.
  const unpaidRentDocs: any[] = await TenantRent.find({
    workspaceId,
    status: { $ne: "Paid" },
  })
    .select("amount payments dueDate status")
    .limit(3000)
    .lean();
  const receivablesOutstanding = round2(
    unpaidRentDocs.reduce((sum: number, rent: any) => {
      const balance = safeNumber(rent?.amount) - verifiedTenantPaid(rent);
      return sum + Math.max(0, balance);
    }, 0),
  );

  const openLandlordDocs: any[] = await FinanceLandlordRent.find({
    workspaceId,
    status: { $ne: "Paid" },
  })
    .select("totalAmount amount paidAmount")
    .limit(3000)
    .lean();
  const landlordOutstanding = round2(
    openLandlordDocs.reduce((sum: number, rent: any) => {
      const total = safeNumber(rent?.totalAmount ?? rent?.amount);
      return sum + Math.max(0, total - safeNumber(rent?.paidAmount));
    }, 0),
  );

  const openStatutory: any[] = await FinanceStatutoryObligation.find({
    workspaceId,
    status: "Pending",
  })
    .select("amount penaltyAmount dueDate")
    .limit(2000)
    .lean();
  const statutoryPending = round2(
    openStatutory.reduce((sum: number, entry: any) => sum + safeNumber(entry?.amount) + safeNumber(entry?.penaltyAmount), 0),
  );

  const rows = keys.map((key) => {
    const row = rowsByKey.get(key);
    const breakdown = Object.fromEntries(
      Object.entries(row.breakdown).map(([name, value]) => [name, round2(value as number)]),
    );
    const net = round2(row.inflow - row.outflow);
    return {
      ...row,
      inflow: round2(row.inflow),
      outflow: round2(row.outflow),
      net,
      breakdown,
      isPositive: net >= 0,
    };
  });

  const totalIn = round2(rows.reduce((sum, row) => sum + row.inflow, 0));
  const totalOut = round2(rows.reduce((sum, row) => sum + row.outflow, 0));
  const avgOut = round2(totalOut / Math.max(rows.length, 1));
  const avgNet = round2((totalIn - totalOut) / Math.max(rows.length, 1));
  const current = rows[rows.length - 1];

  return {
    months,
    rows,
    byUnit: Array.from(unitMap.values())
      .map((unit) => ({ ...unit, amount: round2(unit.amount) }))
      .sort((a, b) => b.amount - a.amount),
    summary: {
      totalIn,
      totalOut,
      net: round2(totalIn - totalOut),
      avgMonthlyIn: round2(totalIn / Math.max(rows.length, 1)),
      avgMonthlyOut: avgOut,
      avgMonthlyNet: avgNet,
      currentInflow: current?.inflow || 0,
      currentOutflow: current?.outflow || 0,
      currentNet: current?.net || 0,
      receivablesOutstanding,
      landlordOutstanding,
      statutoryPending,
      payablesOutstanding: round2(landlordOutstanding + statutoryPending),
      // No bank-balance model exists, so a runway figure would be invented.
      // Monthly burn is reported instead, which is measurable from real data.
      isCashPositive: totalIn - totalOut >= 0,
    },
  };
}

// ── Payment calendar ────────────────────────────────────────────────────────

/**
 * Department plan vs spend.
 *
 * This is the department dimension the workspace-level forecast cannot show:
 * for the latest fiscal year on file, each department's planned budget against
 * what was actually spent, month by month. It reads the frozen plan rows, so it
 * cannot invent a forecast — and it deliberately reports variance instead of a
 * "predicted" figure, because a predicted number nobody can reconcile is worse
 * than no number.
 */
export async function getFinanceDepartmentPlanOverview(input: { workspaceId: any; months?: any }) {
  const workspaceId = input.workspaceId;
  const monthLimit = Math.min(Math.max(Number(input.months) || 12, 1), 12);

  const plans: any[] = await DepartmentFinancePlan.find({
    workspaceId,
    isHistorical: { $ne: true },
  })
    .sort({ fiscalYear: -1, department: 1 })
    .lean();

  const fiscalYears = Array.from(
    new Set(plans.map((plan: any) => safeString(plan?.fiscalYear)).filter(Boolean)),
  ).sort((a: any, b: any) => String(b).localeCompare(String(a)));
  const fiscalYear = fiscalYears[0] || "";
  const scoped = plans.filter((plan: any) => safeString(plan?.fiscalYear) === fiscalYear);

  const monthOrder: { monthKey: string; month: string }[] = [];
  const departments = scoped
    .map((plan: any) => {
      const monthRows = (Array.isArray(plan?.monthlyPlan) ? plan.monthlyPlan : [])
        .slice()
        .sort((a: any, b: any) => Number(a?.displayOrder || 0) - Number(b?.displayOrder || 0))
        .slice(0, monthLimit)
        .map((month: any) => {
          const monthKey = safeString(month?.monthKey);
          const label = safeString(month?.month, monthKey);
          const planned = round2(safeNumber(month?.projectedBudget));
          const actual = round2(safeNumber(month?.actualSpent));
          if (monthKey && !monthOrder.some((entry) => entry.monthKey === monthKey)) {
            monthOrder.push({ monthKey, month: label });
          }
          return { monthKey, month: label, planned, actual, variance: round2(planned - actual) };
        });

      const plannedTotal = round2(monthRows.reduce((sum: number, row: any) => sum + row.planned, 0));
      const actualTotal = round2(monthRows.reduce((sum: number, row: any) => sum + row.actual, 0));

      return {
        planId: idString(plan?._id),
        department: safeString(plan?.department, "Unassigned"),
        managerName: safeString(plan?.managerName),
        status: safeString(plan?.status, "Draft"),
        approvedAnnualBudget: round2(safeNumber(plan?.approvedAnnualBudget)),
        months: monthRows,
        plannedTotal,
        actualTotal,
        variance: round2(plannedTotal - actualTotal),
        utilization: plannedTotal > 0 ? round2((actualTotal / plannedTotal) * 100) : 0,
      };
    })
    .sort((a: any, b: any) => b.plannedTotal - a.plannedTotal);

  const plannedTotal = round2(departments.reduce((sum: number, row: any) => sum + row.plannedTotal, 0));
  const actualTotal = round2(departments.reduce((sum: number, row: any) => sum + row.actualTotal, 0));

  return {
    fiscalYear,
    months: monthOrder,
    departments,
    summary: {
      fiscalYear,
      departmentCount: departments.length,
      plannedTotal,
      actualTotal,
      variance: round2(plannedTotal - actualTotal),
      utilization: plannedTotal > 0 ? round2((actualTotal / plannedTotal) * 100) : 0,
      overBudgetCount: departments.filter((row: any) => row.actualTotal > row.plannedTotal + 0.009).length,
    },
  };
}

export async function getFinancePaymentCalendar(input: {
  workspaceId: any;
  userId: any;
  from?: any;
  to?: any;
}) {
  const { workspaceId, userId } = input;
  await assertFinancePaymentActor(workspaceId, userId);

  const now = new Date();
  const from = parseDate(input.from) || new Date(startOfTodayUtc(now));
  const to = parseDate(input.to) || new Date(from.getTime() + 45 * 86_400_000);
  const spanDays = Math.ceil((to.getTime() - from.getTime()) / 86_400_000);
  if (spanDays < 0) throw httpError("The calendar end date cannot be before the start date.", 400);
  if (spanDays > 400) throw httpError("The payment calendar covers at most 400 days at a time.", 400);

  const today = startOfTodayUtc(now);
  const events: any[] = [];

  // Money IN — tenant rent still open.
  const tenantRent: any[] = await TenantRent.find({
    workspaceId,
    status: { $ne: "Paid" },
    dueDate: { $gte: from, $lte: to },
  })
    .select("id tenantCode companyName periodKey periodLabel dueDate amount status payments")
    .limit(1500)
    .lean();

  tenantRent.forEach((rent: any) => {
    const due = parseDate(rent?.dueDate);
    const balance = round2(Math.max(0, safeNumber(rent?.amount) - verifiedTenantPaid(rent)));
    if (!due || balance <= 0) return;
    events.push({
      id: `tenant-rent:${safeString(rent?.id) || String(rent?._id || "")}`,
      date: due.toISOString(),
      dateLabel: formatDateLabel(due),
      direction: "in",
      category: "Tenant Rent",
      title: safeString(rent?.companyName, "Tenant"),
      party: safeString(rent?.tenantCode),
      amount: balance,
      status: safeString(rent?.status, "Due"),
      periodLabel: safeString(rent?.periodLabel) || periodLabelFromKey(safeString(rent?.periodKey)),
      overdue: due.getTime() < today,
      reference: safeString(rent?.id),
    });
  });

  // Money OUT — landlord rent still open.
  const landlordRent: any[] = await FinanceLandlordRent.find({
    workspaceId,
    status: { $ne: "Paid" },
    dueDate: { $gte: from, $lte: to },
  })
    .select("id landlordName propertyName unitLabel periodKey periodLabel dueDate amount totalAmount paidAmount status")
    .limit(1500)
    .lean();

  landlordRent.forEach((rent: any) => {
    const due = parseDate(rent?.dueDate);
    const balance = round2(
      Math.max(0, safeNumber(rent?.totalAmount ?? rent?.amount) - safeNumber(rent?.paidAmount)),
    );
    if (!due || balance <= 0) return;
    events.push({
      id: `landlord-rent:${safeString(rent?.id) || String(rent?._id || "")}`,
      date: due.toISOString(),
      dateLabel: formatDateLabel(due),
      direction: "out",
      category: "Landlord Rent",
      title: safeString(rent?.landlordName, "Landlord"),
      party: safeString(rent?.unitLabel) || safeString(rent?.propertyName),
      amount: balance,
      status: safeString(rent?.status, "Due"),
      periodLabel: safeString(rent?.periodLabel) || periodLabelFromKey(safeString(rent?.periodKey)),
      overdue: due.getTime() < today,
      reference: safeString(rent?.id),
    });
  });

  // Money OUT — statutory filings.
  const statutory: any[] = await FinanceStatutoryObligation.find({
    workspaceId,
    status: "Pending",
    dueDate: { $gte: from, $lte: to },
  })
    .select("obligationType label periodKey dueDate amount penaltyAmount status")
    .limit(1500)
    .lean();

  statutory.forEach((entry: any) => {
    const due = parseDate(entry?.dueDate);
    if (!due) return;
    const label = safeString(entry?.label) || periodLabelFromKey(safeString(entry?.periodKey));
    events.push({
      id: `statutory:${String(entry?._id || "")}`,
      date: due.toISOString(),
      dateLabel: formatDateLabel(due),
      direction: "out",
      category: "Statutory",
      title: `${safeString(entry?.obligationType, "Tax")}${label ? ` — ${label}` : ""}`,
      party: safeString(entry?.label),
      amount: round2(safeNumber(entry?.amount) + safeNumber(entry?.penaltyAmount)),
      status: "Pending",
      periodLabel: periodLabelFromKey(safeString(entry?.periodKey)),
      overdue: due.getTime() < today,
      reference: String(entry?._id || ""),
    });
  });

  // Money OUT — unpaid vendor bills (expense claims with a due date).
  const monthKeys = new Set<string>();
  for (let cursor = new Date(from.getTime()); cursor.getTime() <= to.getTime(); cursor = new Date(cursor.getTime() + 86_400_000)) {
    const key = periodKeyFromDate(cursor);
    if (key) monthKeys.add(key);
  }
  const bills: any[] = await FinanceExpense.find({
    workspaceId,
    monthKey: { $in: Array.from(monthKeys) },
  })
    .select("expenseKey title dueDate monthKey actualAmount projectedAmount paymentStatus vendorName expenseTag")
    .limit(4000)
    .lean();

  bills.forEach((bill: any) => {
    if (isExpensePaid(bill?.paymentStatus)) return;
    const due = parseDate(bill?.dueDate);
    if (!due || due.getTime() < from.getTime() || due.getTime() > to.getTime()) return;
    events.push({
      id: `vendor-bill:${safeString(bill?.expenseKey) || String(bill?._id || "")}`,
      date: due.toISOString(),
      dateLabel: formatDateLabel(due),
      direction: "out",
      category: "Vendor Bill",
      title: safeString(bill?.vendorName) || safeString(bill?.title, "Expense"),
      party: safeString(bill?.expenseTag),
      amount: round2(safeNumber(bill?.actualAmount) || safeNumber(bill?.projectedAmount)),
      status: safeString(bill?.paymentStatus, "Payment Pending"),
      periodLabel: periodLabelFromKey(safeString(bill?.monthKey)),
      overdue: due.getTime() < today,
      reference: safeString(bill?.expenseKey),
    });
  });

  const sorted = events
    .filter((event) => event.amount > 0)
    .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

  const inflowDue = round2(sorted.filter((e) => e.direction === "in").reduce((sum, e) => sum + e.amount, 0));
  const outflowDue = round2(sorted.filter((e) => e.direction === "out").reduce((sum, e) => sum + e.amount, 0));

  return {
    from: from.toISOString(),
    to: to.toISOString(),
    events: sorted,
    summary: {
      total: sorted.length,
      inflowDue,
      outflowDue,
      net: round2(inflowDue - outflowDue),
      overdueCount: sorted.filter((e) => e.overdue).length,
      overdueAmount: round2(sorted.filter((e) => e.overdue).reduce((sum, e) => sum + e.amount, 0)),
      dueWithin7Days: sorted.filter((e) => {
        const diff = new Date(e.date).getTime() - today;
        return diff >= 0 && diff <= 7 * 86_400_000;
      }).length,
    },
  };
}

// ── P&L trend ───────────────────────────────────────────────────────────────

/**
 * Month-by-month operating result, derived from the SAME read model as the
 * cashflow page (income ledger vs landlord rent, payroll and closed bills).
 *
 * It is deliberately labelled a CASH-BASIS operating result: HostPanel has no
 * accrual/periodisation engine, so calling it "net profit" would be a claim the
 * data cannot support. Statutory deposits are shown but excluded from cost,
 * because GST/TDS are liabilities, not expenses.
 */
export async function getFinancePnlTrend(input: { workspaceId: any; userId: any; months?: any }) {
  const cashflow: any = await getFinanceCashflow(input);

  const rows = (Array.isArray(cashflow?.rows) ? cashflow.rows : []).map((row: any) => {
    const breakdown = row?.breakdown || {};
    const revenue = round2(safeNumber(row?.inflow));
    const landlordRent = round2(safeNumber(breakdown.landlordRent));
    const payroll = round2(safeNumber(breakdown.payroll));
    const bills = round2(safeNumber(breakdown.expenses));
    const statutory = round2(safeNumber(breakdown.statutory));
    const operatingCost = round2(landlordRent + payroll + bills);
    const netOperating = round2(revenue - operatingCost);
    return {
      periodKey: safeString(row?.periodKey),
      periodLabel: safeString(row?.periodLabel),
      revenue,
      landlordRent,
      payroll,
      bills,
      statutory,
      operatingCost,
      netOperating,
      margin: revenue > 0 ? Math.round((netOperating / revenue) * 1000) / 10 : 0,
    };
  });

  const sum = (key: string) => round2(rows.reduce((total: number, row: any) => total + safeNumber(row?.[key]), 0));
  const revenue = sum("revenue");
  const operatingCost = sum("operatingCost");
  const netOperating = sum("netOperating");
  const currentYear = String(new Date().getUTCFullYear());
  const ytdRows = rows.filter((row: any) => safeString(row?.periodKey).startsWith(currentYear));
  const best = rows.reduce((top: any, row: any) => (safeNumber(row?.netOperating) > safeNumber(top?.netOperating) ? row : top), rows[0] || null);
  const worst = rows.reduce((low: any, row: any) => (safeNumber(row?.netOperating) < safeNumber(low?.netOperating) ? row : low), rows[0] || null);

  return {
    basis: "cash",
    months: rows,
    summary: {
      revenue,
      operatingCost,
      netOperating,
      margin: revenue > 0 ? Math.round((netOperating / revenue) * 1000) / 10 : 0,
      avgMonthlyRevenue: round2(revenue / Math.max(rows.length, 1)),
      avgMonthlyNet: round2(netOperating / Math.max(rows.length, 1)),
      ytdRevenue: round2(ytdRows.reduce((total: number, row: any) => total + safeNumber(row?.revenue), 0)),
      ytdNet: round2(ytdRows.reduce((total: number, row: any) => total + safeNumber(row?.netOperating), 0)),
      bestMonth: best ? { periodLabel: safeString(best.periodLabel), netOperating: round2(safeNumber(best.netOperating)) } : null,
      worstMonth: worst ? { periodLabel: safeString(worst.periodLabel), netOperating: round2(safeNumber(worst.netOperating)) } : null,
    },
  };
}

// ── Committed-dues projection ────────────────────────────────

/**
 * Forward view built ONLY from documents that already exist: unpaid tenant
 * rent, landlord payables, statutory filings and vendor bills, bucketed by the
 * month they fall due. No run-rate guessing is added into the monthly figures —
 * the 3-month run-rate is reported separately as context, because blending the
 * two produces a confident-looking number nobody can reconcile.
 */
export async function getFinanceCashflowProjection(input: {
  workspaceId: any;
  userId: any;
  months?: any;
}) {
  const requested = Math.trunc(safeNumber(input.months, 3)) || 3;
  const months = Math.min(Math.max(requested, 2), 6);
  const now = new Date();
  const from = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1, 0, 0, 0, 0));
  const to = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + months, 0, 23, 59, 59, 999));

  const calendar: any = await getFinancePaymentCalendar({
    workspaceId: input.workspaceId,
    userId: input.userId,
    from,
    to,
  });
  const cashflow: any = await getFinanceCashflow({
    workspaceId: input.workspaceId,
    userId: input.userId,
    months: 3,
  });

  const keys = lastMonthKeys(months, new Date(from.getTime() + 86_400_000));
  const buckets = new Map<string, any>();
  keys.forEach((key) => {
    buckets.set(key, {
      periodKey: key,
      periodLabel: periodLabelFromKey(key),
      committedIn: 0,
      committedOut: 0,
      inItems: 0,
      outItems: 0,
    });
  });

  (Array.isArray(calendar?.events) ? calendar.events : []).forEach((event: any) => {
    const key = periodKeyFromDate(event?.date);
    const bucket = buckets.get(key);
    if (!bucket) return;
    const amount = round2(safeNumber(event?.amount));
    if (amount <= 0) return;
    if (String(event?.direction) === "in") {
      bucket.committedIn = round2(bucket.committedIn + amount);
      bucket.inItems += 1;
    } else {
      bucket.committedOut = round2(bucket.committedOut + amount);
      bucket.outItems += 1;
    }
  });

  const rows = keys.map((key) => {
    const bucket = buckets.get(key);
    const netCommitted = round2(safeNumber(bucket?.committedIn) - safeNumber(bucket?.committedOut));
    return { ...bucket, netCommitted, isShortfall: netCommitted < 0 };
  });

  const totalCommittedIn = round2(rows.reduce((total: number, row: any) => total + safeNumber(row?.committedIn), 0));
  const totalCommittedOut = round2(rows.reduce((total: number, row: any) => total + safeNumber(row?.committedOut), 0));

  return {
    from: from.toISOString(),
    to: to.toISOString(),
    months: rows,
    runRate: {
      monthsUsed: 3,
      avgInflow: round2(safeNumber(cashflow?.summary?.avgMonthlyIn)),
      avgOutflow: round2(safeNumber(cashflow?.summary?.avgMonthlyOut)),
      avgNet: round2(safeNumber(cashflow?.summary?.avgMonthlyNet)),
      isCashPositive: Boolean(cashflow?.summary?.isCashPositive),
    },
    summary: {
      totalCommittedIn,
      totalCommittedOut,
      netCommitted: round2(totalCommittedIn - totalCommittedOut),
      shortfallMonths: rows.filter((row: any) => row.isShortfall).length,
      coverageRatio:
        totalCommittedOut > 0 ? Math.round((totalCommittedIn / totalCommittedOut) * 100) / 100 : null,
    },
  };
}

// ── Multi-year executive snapshot ───────────────────────────────────────────

/**
 * Fiscal-year comparison (Apr–Mar) for board / investor review.
 *
 * This is the same cash-basis operating result as the P&L trend, just bucketed
 * by Indian fiscal year instead of month. Two things it deliberately does NOT
 * do:
 *  - It does not project a fourth year. A forward year would be a guess dressed
 *    as a number; the Forecast tab already holds the only forward view, and that
 *    one counts committed documents only.
 *  - It does not value the real estate. HostPanel has no property-valuation
 *    ledger, so an "appreciation" figure would be invented. Occupancy is shown
 *    instead, which is measured from the unit master.
 */
export async function getFinanceMultiYearSnapshot(input: {
  workspaceId: any;
  userId: any;
  years?: any;
}) {
  const { workspaceId, userId } = input;
  await assertFinancePaymentActor(workspaceId, userId);

  const requested = Math.trunc(safeNumber(input.years, 3)) || 3;
  const count = Math.min(Math.max(requested, 2), 5);
  const now = new Date();
  const currentFyStart = now.getUTCMonth() >= 3 ? now.getUTCFullYear() : now.getUTCFullYear() - 1;

  const rows: any[] = [];
  for (let offset = count - 1; offset >= 0; offset -= 1) {
    const startYear = currentFyStart - offset;
    const start = new Date(Date.UTC(startYear, 3, 1, 0, 0, 0, 0));
    const end = new Date(Date.UTC(startYear + 1, 3, 0, 23, 59, 59, 999));
    const monthKeys = Array.from({ length: 12 }, (_, index) => {
      const date = new Date(Date.UTC(startYear, 3 + index, 1, 12, 0, 0));
      return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
    });

    const [incomeEntries, rentDocs, payrollPayments, expenseDocs, statutoryPaid] = await Promise.all([
      FinanceIncomeEntry.find({
        workspaceId,
        status: { $in: ["Received", "Confirmed", "Reversal"] },
        postedAt: { $gte: start, $lte: end },
      })
        .select("amount source")
        .limit(8000)
        .lean(),
      FinanceLandlordRent.find({ workspaceId, "payments.paidOn": { $gte: start, $lte: end } })
        .select("payments")
        .limit(4000)
        .lean(),
      PayrollPayment.find({ workspaceId, paymentStatus: "Paid", paidAt: { $gte: start, $lte: end } })
        .select("amount")
        .limit(5000)
        .lean(),
      FinanceExpense.find({ workspaceId, monthKey: { $in: monthKeys } })
        .select("actualAmount projectedAmount paymentStatus")
        .limit(6000)
        .lean(),
      FinanceStatutoryObligation.find({ workspaceId, status: "Paid", paidOn: { $gte: start, $lte: end } })
        .select("amount penaltyAmount paidAmount")
        .limit(2000)
        .lean(),
    ]);

    const revenue = round2(
      incomeEntries.reduce((sum: number, entry: any) => sum + safeNumber(entry?.amount), 0),
    );

    let landlordRent = 0;
    rentDocs.forEach((rent: any) => {
      activePayments(rent).forEach((payment: any) => {
        const paidOn = parseDate(payment?.paidOn);
        if (!paidOn || paidOn.getTime() < start.getTime() || paidOn.getTime() > end.getTime()) return;
        landlordRent += safeNumber(payment?.amount);
      });
    });
    landlordRent = round2(landlordRent);

    const payroll = round2(
      payrollPayments.reduce((sum: number, payment: any) => sum + safeNumber(payment?.amount), 0),
    );
    const bills = round2(
      expenseDocs
        .filter((expense: any) => isExpensePaid(expense?.paymentStatus))
        .reduce((sum: number, expense: any) => sum + safeNumber(expense?.actualAmount), 0),
    );
    const statutory = round2(
      statutoryPaid.reduce(
        (sum: number, entry: any) =>
          sum + (safeNumber(entry?.paidAmount) || safeNumber(entry?.amount) + safeNumber(entry?.penaltyAmount)),
        0,
      ),
    );
    const operatingCost = round2(landlordRent + payroll + bills);
    const netOperating = round2(revenue - operatingCost);

    rows.push({
      fiscalYear: `${startYear}-${String(startYear + 1).slice(-2)}`,
      label: `FY ${startYear}-${String(startYear + 1).slice(-2)}`,
      startYear,
      start: start.toISOString(),
      end: end.toISOString(),
      isCurrent: startYear === currentFyStart,
      revenue,
      landlordRent,
      payroll,
      bills,
      statutory,
      operatingCost,
      netOperating,
      margin: revenue > 0 ? Math.round((netOperating / revenue) * 1000) / 10 : 0,
      hasActivity: revenue > 0 || operatingCost > 0,
    });
  }

  const withGrowth = rows.map((row: any, index: number) => {
    const previous = index > 0 ? rows[index - 1] : null;
    const growth = (current: number, prior: number) =>
      prior > 0 ? Math.round(((current - prior) / prior) * 1000) / 10 : null;
    return {
      ...row,
      revenueGrowthPct: previous ? growth(row.revenue, previous.revenue) : null,
      netGrowthPct: previous ? growth(row.netOperating, previous.netOperating) : null,
    };
  });

  // Occupancy is an as-of-today measurement, not a per-year one: HostPanel keeps
  // the current assignment on the unit master and no assignment history.
  const resources: any[] = await Resource.find({ workspaceId, isActive: { $ne: false } })
    .select("sqft assignedTenantCompanyId assignedTenantCompanyName assignedVirtualOfficeNames assignedDepartmentName")
    .limit(3000)
    .lean();
  const measured = resources.filter((resource: any) => safeNumber(resource?.sqft) > 0);
  const measuredSqft = round2(measured.reduce((sum: number, resource: any) => sum + safeNumber(resource?.sqft), 0));
  const occupiedSqft = round2(
    measured
      .filter((resource: any) => {
        const virtualOffices = Array.isArray(resource?.assignedVirtualOfficeNames)
          ? resource.assignedVirtualOfficeNames.filter(Boolean)
          : [];
        return Boolean(
          resource?.assignedTenantCompanyId ||
            safeString(resource?.assignedTenantCompanyName) ||
            virtualOffices.length ||
            safeString(resource?.assignedDepartmentName),
        );
      })
      .reduce((sum: number, resource: any) => sum + safeNumber(resource?.sqft), 0),
  );

  const totalRevenue = round2(withGrowth.reduce((sum: number, row: any) => sum + row.revenue, 0));
  const totalNet = round2(withGrowth.reduce((sum: number, row: any) => sum + row.netOperating, 0));

  return {
    rows: withGrowth,
    occupancy: {
      asOf: new Date().toISOString(),
      measuredSqft,
      occupiedSqft,
      occupancyPct: measuredSqft > 0 ? round2((occupiedSqft / measuredSqft) * 100) : 0,
      unmeasuredCount: resources.length - measured.length,
    },
    summary: {
      years: withGrowth.length,
      totalRevenue,
      totalNet,
      averageNet: round2(totalNet / Math.max(withGrowth.length, 1)),
      bestYear: withGrowth.reduce(
        (best: any, row: any) => (!best || safeNumber(row?.netOperating) > safeNumber(best?.netOperating) ? row : best),
        null,
      ),
      lossYears: withGrowth.filter((row: any) => row.netOperating < 0).length,
    },
  };
}

// ── Vendor master + vendor ledger ───────────────────────────────────────────

/**
 * Mongo ids are BSON objects, not strings. `safeString` would return "" for
 * them, which silently collapses the whole vendor ledger to "unbilled" — so
 * ids are normalised explicitly.
 */
function idString(value: any): string {
  if (!value) return "";
  if (typeof value === "string") return value.trim();
  if (typeof value?.toHexString === "function") return String(value.toHexString());
  return String(value);
}

function vendorMatchKey(expense: any): string {
  const objectId = idString(expense?.vendorObjectId);
  if (objectId) return `id:${objectId}`;
  const name = safeString(expense?.vendorName).toLowerCase();
  return name ? `name:${name}` : "";
}

function formatVendor(vendor: any) {
  return {
    id: String(vendor?._id || ""),
    vendorKey: safeString(vendor?.vendorKey),
    name: safeString(vendor?.name, "Vendor"),
    vendorType: safeString(vendor?.vendorType, "Company"),
    contactPerson: safeString(vendor?.contactPerson),
    phone: safeString(vendor?.phone),
    email: safeString(vendor?.email),
    address: safeString(vendor?.address),
    paymentTerms: safeString(vendor?.paymentTerms),
    category: safeString(vendor?.category),
    gstin: safeString(vendor?.gstin),
    panNumber: safeString(vendor?.panNumber),
    bankName: safeString(vendor?.bankName),
    accountName: safeString(vendor?.accountName),
    accountNumber: safeString(vendor?.accountNumber),
    ifscCode: safeString(vendor?.ifscCode),
    upiId: safeString(vendor?.upiId),
    website: safeString(vendor?.website),
    notes: safeString(vendor?.notes),
    isActive: vendor?.isActive !== false,
    createdAt: vendor?.createdAt || null,
  };
}

export async function listVendorsWithLedger(workspaceId: any, userId: any, query: any = {}) {
  await assertFinancePaymentActor(workspaceId, userId);

  const includeArchived = String(query.includeArchived || "") === "true";
  const vendorFilter: any = { workspaceId };
  if (!includeArchived) vendorFilter.isActive = { $ne: false };

  const search = safeString(query.search);
  if (search) {
    const escaped = search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const rx = new RegExp(escaped, "i");
    vendorFilter.$or = [{ name: rx }, { category: rx }, { gstin: rx }, { contactPerson: rx }, { email: rx }];
  }

  const vendors: any[] = await FinanceVendor.find(vendorFilter).sort({ name: 1 }).limit(1000).lean();
  const expenses: any[] = await FinanceExpense.find({ workspaceId })
    .select(
      "expenseKey title monthKey date dueDate actualAmount projectedAmount paymentStatus vendorName vendorObjectId vendorCategory expenseTag",
    )
    .sort({ monthKey: -1 })
    .limit(5000)
    .lean();

  const ledger = new Map<string, any>();
  expenses.forEach((expense: any) => {
    const key = vendorMatchKey(expense);
    if (!key) return;
    const entry = ledger.get(key) || {
      billed: 0,
      paid: 0,
      billCount: 0,
      lastBill: null as Date | null,
      category: "",
    };
    const amount = safeNumber(expense?.actualAmount) || safeNumber(expense?.projectedAmount);
    entry.billed = round2(entry.billed + amount);
    if (isExpensePaid(expense?.paymentStatus)) entry.paid = round2(entry.paid + amount);
    entry.billCount += 1;
    const billDate = parseDate(expense?.date) || parseDate(expense?.dueDate);
    if (billDate && (!entry.lastBill || billDate.getTime() > entry.lastBill.getTime())) entry.lastBill = billDate;
    if (!entry.category) entry.category = safeString(expense?.vendorCategory);
    ledger.set(key, entry);
  });

  const masterNames = new Set(vendors.map((vendor: any) => safeString(vendor?.name).toLowerCase()));
  const unregistered = new Map<string, { name: string; billed: number; billCount: number }>();
  expenses.forEach((expense: any) => {
    if (idString(expense?.vendorObjectId)) return;
    const name = safeString(expense?.vendorName);
    if (!name || masterNames.has(name.toLowerCase())) return;
    const entry = unregistered.get(name.toLowerCase()) || { name, billed: 0, billCount: 0 };
    entry.billed = round2(entry.billed + (safeNumber(expense?.actualAmount) || safeNumber(expense?.projectedAmount)));
    entry.billCount += 1;
    unregistered.set(name.toLowerCase(), entry);
  });

  const rows = vendors.map((vendor: any) => {
    const stats = ledger.get(`id:${String(vendor?._id || "")}`) || ledger.get(`name:${safeString(vendor?.name).toLowerCase()}`);
    const billed = round2(safeNumber(stats?.billed));
    const paid = round2(safeNumber(stats?.paid));
    return {
      ...formatVendor(vendor),
      billed,
      paid,
      outstanding: round2(Math.max(0, billed - paid)),
      billCount: safeNumber(stats?.billCount),
      lastBillDate: stats?.lastBill ? stats.lastBill.toISOString() : null,
      lastBillDateLabel: stats?.lastBill ? formatDateLabel(stats.lastBill) : "",
    };
  });

  return {
    vendors: rows,
    unregisteredVendors: Array.from(unregistered.values())
      .map((entry) => ({ ...entry, billed: round2(entry.billed) }))
      .sort((a, b) => b.billed - a.billed)
      .slice(0, 50),
    summary: {
      total: rows.length,
      active: rows.filter((vendor) => vendor.isActive).length,
      totalBilled: round2(rows.reduce((sum, vendor) => sum + vendor.billed, 0)),
      totalOutstanding: round2(rows.reduce((sum, vendor) => sum + vendor.outstanding, 0)),
      vendorsWithDues: rows.filter((vendor) => vendor.outstanding > 0).length,
      unregisteredCount: unregistered.size,
    },
  };
}

export async function getVendorLedger(workspaceId: any, userId: any, vendorId: any) {
  await assertFinancePaymentActor(workspaceId, userId);
  if (!mongoose.isValidObjectId(String(vendorId || ""))) {
    throw httpError("Vendor not found in this workspace.", 404);
  }
  const vendor: any = await FinanceVendor.findOne({ _id: vendorId, workspaceId }).lean();
  if (!vendor) throw httpError("Vendor not found in this workspace.", 404);

  const name = safeString(vendor?.name);
  const bills: any[] = await FinanceExpense.find({
    workspaceId,
    $or: [
      { vendorObjectId: vendor._id },
      ...(name ? [{ vendorName: new RegExp(`^${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, "i") }] : []),
    ],
  })
    .select("expenseKey title monthKey date dueDate actualAmount projectedAmount paymentStatus expenseTag")
    .sort({ monthKey: -1 })
    .limit(500)
    .lean();

  const rows = bills.map((bill: any) => ({
    id: safeString(bill?.expenseKey) || String(bill?._id || ""),
    title: safeString(bill?.title, "Expense"),
    monthKey: safeString(bill?.monthKey),
    monthLabel: periodLabelFromKey(safeString(bill?.monthKey)),
    date: parseDate(bill?.date)?.toISOString() || "",
    dueDate: parseDate(bill?.dueDate)?.toISOString() || "",
    amount: round2(safeNumber(bill?.actualAmount) || safeNumber(bill?.projectedAmount)),
    status: safeString(bill?.paymentStatus, "Planned"),
    paid: isExpensePaid(bill?.paymentStatus),
    tag: safeString(bill?.expenseTag),
  }));

  const billed = round2(rows.reduce((sum, row) => sum + row.amount, 0));
  const paid = round2(rows.filter((row) => row.paid).reduce((sum, row) => sum + row.amount, 0));

  return {
    vendor: formatVendor(vendor),
    bills: rows,
    summary: {
      billCount: rows.length,
      billed,
      paid,
      outstanding: round2(Math.max(0, billed - paid)),
    },
  };
}

const VENDOR_TEXT_FIELDS: Array<[string, number]> = [
  ["name", 160],
  ["contactPerson", 120],
  ["phone", 40],
  ["email", 180],
  ["address", 300],
  ["paymentTerms", 120],
  ["category", 100],
  ["gstin", 40],
  ["panNumber", 40],
  ["bankName", 120],
  ["accountName", 120],
  ["accountNumber", 80],
  ["ifscCode", 40],
  ["upiId", 120],
  ["website", 180],
  ["notes", 300],
];

export async function updateVendor(input: {
  workspaceId: any;
  userId: any;
  vendorId: any;
  body?: any;
}) {
  const { workspaceId, userId, vendorId, body = {} } = input;
  await assertFinancePaymentActor(workspaceId, userId);
  if (!mongoose.isValidObjectId(String(vendorId || ""))) {
    throw httpError("Vendor not found in this workspace.", 404);
  }
  const vendor: any = await FinanceVendor.findOne({ _id: vendorId, workspaceId }).lean();
  if (!vendor) throw httpError("Vendor not found in this workspace.", 404);

  const updates: any = {};
  VENDOR_TEXT_FIELDS.forEach(([field, limit]) => {
    if (body?.[field] !== undefined) updates[field] = safeString(body[field]).slice(0, limit);
  });
  if (updates.name !== undefined && !updates.name) {
    throw httpError("Vendor name cannot be empty.", 400);
  }
  if (body?.vendorType !== undefined) {
    const type = safeString(body.vendorType, "Company");
    if (!["Company", "Individual", "Government"].includes(type)) {
      throw httpError("Vendor type must be Company, Individual or Government.", 400);
    }
    updates.vendorType = type;
  }
  if (body?.isActive !== undefined) updates.isActive = body.isActive !== false;

  if (!Object.keys(updates).length) throw httpError("No vendor fields were provided to update.", 400);

  const updated: any = await FinanceVendor.findOneAndUpdate(
    { _id: vendorId, workspaceId },
    { $set: updates },
    { new: true },
  ).lean();

  await recordFinanceAudit({
    workspaceId,
    userId,
    action: "vendor.updated",
    entityType: "vendor",
    entityId: String(vendorId),
    entityLabel: safeString(updated?.name || vendor?.name),
    previousValue: { name: safeString(vendor?.name), gstin: safeString(vendor?.gstin), vendorType: safeString(vendor?.vendorType) },
    nextValue: { name: safeString(updated?.name), gstin: safeString(updated?.gstin), vendorType: safeString(updated?.vendorType) },
    note: "Vendor master edited (contact, tax or bank details).",
  });

  return { vendor: formatVendor(updated) };
}

/** Soft archive — historic bills must keep resolving the vendor name. */
export async function archiveVendor(input: { workspaceId: any; userId: any; vendorId: any; archived?: boolean }) {
  const { workspaceId, userId, vendorId } = input;
  await assertFinancePaymentActor(workspaceId, userId);
  if (!mongoose.isValidObjectId(String(vendorId || ""))) {
    throw httpError("Vendor not found in this workspace.", 404);
  }
  const archived = input.archived !== false;
  const updated: any = await FinanceVendor.findOneAndUpdate(
    { _id: vendorId, workspaceId },
    { $set: { isActive: !archived } },
    { new: true },
  ).lean();
  if (!updated) throw httpError("Vendor not found in this workspace.", 404);

  await recordFinanceAudit({
    workspaceId,
    userId,
    action: archived ? "vendor.archived" : "vendor.reactivated",
    entityType: "vendor",
    entityId: String(vendorId),
    entityLabel: safeString(updated?.name),
    note: archived ? "Vendor archived; historic bills retained." : "Vendor reactivated.",
  });

  return { vendor: formatVendor(updated) };
}
