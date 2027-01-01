import { useMemo, useState } from "react";
import {
  ArrowDownRight,
  ArrowUpRight,
  BarChart3,
  Building2,
  Calculator,
  Landmark,
  Receipt,
  TrendingUp,
} from "lucide-react";
import MetricCardGrid from "@/components/page/MetricCardGrid";
import ModuleGridSection from "@/components/page/ModuleGridSection";
import DonutChart from "@/pages/Dashboard/FrontendDashboard/dashboard/InsightDonutChart";
import GroupedBarGraph from "@/components/graphs/GroupedBarGraph";
import useWorkspacePreferences from "@/hooks/useWorkspacePreferences";
import { formatWorkspaceCurrency } from "@/lib/workspaceLocalization";
import { getStoredUser } from "@/lib/auth-session";
import UnitScopeSelector, { type UnitScope } from "@/components/UnitScopeSelector";
import { isFounderFinanceRole } from "./FinanceManagementWorkspaceDashboard";
import accountingBannerImage from "@/assets/module-banners/accounting-finance-banner.png";
import {
  DashboardBanner,
  DashboardSection,
} from "../Administration/AdministrationModuleDashboardShared";
import {
  FinanceDashboardEmpty,
  FinanceDashboardFrame,
  FinanceDashboardLoading,
  financeAmount,
  financeDate,
  financeShare,
  financeStatus,
  formatDashboardDate,
  isSettled,
  numeric,
  prettyLabel,
  recentRows,
  rows,
  useFinanceModuleDashboardData,
} from "./FinanceModuleDashboardShared";

type LedgerRow = Record<string, any> & {
  ledgerType: "Income" | "Expense";
  ledgerSource: string;
  ledgerAmount: number;
  ledgerDate: string;
};

export default function AccountingWorkspaceDashboard() {
  const [unitScope, setUnitScope] = useState<UnitScope>("current");
  const isFounder = isFounderFinanceRole(
    (getStoredUser() as any)?.workspaceMembership?.role || (getStoredUser() as any)?.role,
  );
  const { data, isLoading, loadError, refresh } = useFinanceModuleDashboardData(
    isFounder ? unitScope : "current",
  );
  const preferences = useWorkspacePreferences();
  const money = (value: number) =>
    formatWorkspaceCurrency(value, preferences.currency, {
      maximumFractionDigits: 0,
    });

  const departmentRows = useMemo(
    () =>
      rows(data.snapshot.departmentFinance).map((plan) => {
        const expenses = rows(plan.monthlyPlan).flatMap((month) =>
          rows(month.expenses),
        );
        const projected = expenses.reduce(
          (sum, expense) =>
            sum + numeric(expense.projectedAmount ?? expense.amount),
          0,
        );
        const actual = expenses.reduce(
          (sum, expense) =>
            sum + numeric(expense.actualAmount ?? expense.actualSpent),
          0,
        );
        return {
          name: String(plan.department || plan.departmentName || "Department"),
          unitName: String(plan.unitName || ""),
          projected,
          actual,
        };
      }),
    [data.snapshot],
  );

  const isAllUnitsView = isFounder && unitScope === "all";
  const byUnit = useMemo(() => {
    if (!isAllUnitsView) return [];
    const totals = new Map<string, { unitName: string; projected: number; actual: number }>();
    for (const plan of departmentRows) {
      const unitName = plan.unitName || "Unknown unit";
      const entry = totals.get(unitName) || { unitName, projected: 0, actual: 0 };
      entry.projected += plan.projected;
      entry.actual += plan.actual;
      totals.set(unitName, entry);
    }
    return Array.from(totals.values()).sort((a, b) => b.projected - a.projected);
  }, [isAllUnitsView, departmentRows]);

  const ledger = useMemo<LedgerRow[]>(() => {
    const income = [...data.income, ...data.revenue]
      .filter(
        (entry) =>
          data.income.includes(entry) || isSettled(financeStatus(entry)),
      )
      .map((entry) => ({
        ...entry,
        ledgerType: "Income" as const,
        ledgerSource: prettyLabel(
          entry.source || entry.category || entry.type || "Revenue",
        ),
        ledgerAmount: financeAmount(entry),
        ledgerDate: financeDate(entry),
      }));
    const budgetExpenses = rows(data.snapshot.departmentFinance).flatMap(
      (plan) =>
        rows(plan.monthlyPlan).flatMap((month) =>
          rows(month.expenses)
            .filter(
              (expense) =>
                numeric(expense.actualAmount ?? expense.actualSpent) > 0,
            )
            .map((expense) => ({
              ...expense,
              department: plan.department || plan.departmentName,
              ledgerType: "Expense" as const,
              ledgerSource: prettyLabel(
                expense.expenseTag || expense.category || "Department Expense",
              ),
              ledgerAmount: numeric(
                expense.actualAmount ?? expense.actualSpent,
              ),
              ledgerDate: String(
                expense.paidAt ||
                  expense.invoiceDate ||
                  expense.dueDate ||
                  month.monthKey ||
                  "",
              ),
            })),
        ),
    );
    const payrollExpenses = data.payroll
      .filter((employee) => isSettled(financeStatus(employee)))
      .map((employee) => ({
        ...employee,
        ledgerType: "Expense" as const,
        ledgerSource: "Payroll Expense",
        ledgerAmount: numeric(
          employee.financials?.netSalary ??
            employee.netSalary ??
            employee.netPayable,
        ),
        ledgerDate: financeDate(employee),
      }));
    return [...income, ...budgetExpenses, ...payrollExpenses];
  }, [data.income, data.payroll, data.revenue, data.snapshot]);

  const totalRevenue = ledger
    .filter((entry) => entry.ledgerType === "Income")
    .reduce((sum, entry) => sum + entry.ledgerAmount, 0);
  const totalExpenses = ledger
    .filter((entry) => entry.ledgerType === "Expense")
    .reduce((sum, entry) => sum + entry.ledgerAmount, 0);
  const netProfit = totalRevenue - totalExpenses;
  const margin = totalRevenue
    ? Math.round((netProfit / totalRevenue) * 100)
    : 0;
  const payrollExpense = ledger
    .filter((entry) => /payroll/i.test(entry.ledgerSource))
    .reduce((sum, entry) => sum + entry.ledgerAmount, 0);
  const departmentExpense = departmentRows.reduce(
    (sum, department) => sum + department.actual,
    0,
  );
  const pendingPayables = [...data.rents, ...data.virtualOffice]
    .filter((entry) => !isSettled(financeStatus(entry)))
    .reduce(
      (sum, entry) =>
        sum +
        numeric(
          entry.remaining ??
            entry.currentPeriod?.remaining ??
            financeAmount(entry),
        ),
      0,
    );

  const monthly = useMemo(() => {
    const now = new Date();
    const months = Array.from({ length: 12 }, (_, index) => {
      const date = new Date(
        now.getFullYear(),
        now.getMonth() - (11 - index),
        1,
      );
      return {
        key: `${date.getFullYear()}-${date.getMonth()}`,
        label: date.toLocaleDateString("en-IN", { month: "short" }),
        income: 0,
        expense: 0,
      };
    });
    ledger.forEach((entry) => {
      const date = new Date(entry.ledgerDate);
      const target = months.find(
        (month) => month.key === `${date.getFullYear()}-${date.getMonth()}`,
      );
      if (!Number.isNaN(date.getTime()) && target)
        target[entry.ledgerType === "Income" ? "income" : "expense"] +=
          entry.ledgerAmount;
    });
    return months;
  }, [ledger]);

  const trendOptions = {
    chart: { toolbar: { show: false }, fontFamily: "Poppins-SemiBold, sans-serif" },
    colors: ["#10B981", "#EF4444"],
    plotOptions: { bar: { borderRadius: 4, columnWidth: "48%" } },
    dataLabels: { enabled: false },
    grid: { borderColor: "#E2E8F0", strokeDashArray: 4 },
    xaxis: {
      categories: monthly.map((month) => month.label),
      labels: { style: { colors: "#64748B", fontSize: "10px" } },
      axisBorder: { show: false },
      axisTicks: { show: false },
    },
    yaxis: {
      labels: {
        style: { colors: "#64748B", fontSize: "10px" },
        formatter: (value: number) => money(value),
      },
    },
    tooltip: {
      shared: true,
      intersect: false,
      y: { formatter: (value: number) => money(value) },
    },
  };
  const departmentOptions = {
    chart: { toolbar: { show: false }, fontFamily: "Poppins-SemiBold, sans-serif" },
    colors: ["#2563EB", "#F59E0B"],
    plotOptions: {
      bar: { horizontal: true, borderRadius: 4, barHeight: "52%" },
    },
    dataLabels: { enabled: false },
    grid: { borderColor: "#E2E8F0", strokeDashArray: 4 },
    xaxis: {
      categories: departmentRows.slice(0, 8).map((row) => row.name),
      labels: {
        style: { colors: "#64748B", fontSize: "10px" },
        formatter: (value: string) => money(Number(value)),
      },
    },
    yaxis: {
      labels: { maxWidth: 145, style: { colors: "#475569", fontSize: "10px" } },
    },
    tooltip: {
      shared: true,
      intersect: false,
      y: { formatter: (value: number) => money(value) },
    },
  };
  const recentLedger = recentRows(
    ledger.map((entry) => ({ ...entry, createdAt: entry.ledgerDate })),
    10,
  ) as LedgerRow[];

  return (
    <FinanceDashboardFrame loadError={loadError} onRefresh={refresh}>
      <DashboardBanner
        dataTour="finance-accounting-banner"
        title="Accounting"
        description="A reconciled view of revenue, expenses, departmental spend, payroll costs, ledger movement, and profit performance."
        tags={["Ledger", "Departments", "Profit & Loss", "Reconciliation"]}
        image={accountingBannerImage}
        rightSlot={
          isFounder ? (
            <UnitScopeSelector tourId="finance-unit-scope" value={unitScope} onChange={setUnitScope} variant="banner" />
          ) : undefined
        }
      />
      {isLoading ? (
        <FinanceDashboardLoading />
      ) : (
        <div className="mb-6">
          <MetricCardGrid
            tourId="finance-accounting-stats"
            columns={4}
            cards={[
              {
                label: "Revenue",
                value: money(totalRevenue),
                note: "Posted and confirmed income",
                badge: "Income",
                icon: ArrowUpRight,
                tone: "emerald",
                progress: 100,
              },
              {
                label: "Expenses",
                value: money(totalExpenses),
                note: "Department and payroll costs",
                badge: `${financeShare(totalExpenses, totalRevenue)}% of revenue`,
                icon: ArrowDownRight,
                tone: "rose",
                progress: financeShare(totalExpenses, totalRevenue),
              },
              {
                label: "Net Profit",
                value: money(netProfit),
                note: "Revenue less recorded expenses",
                badge: netProfit >= 0 ? "Profit" : "Loss",
                icon: TrendingUp,
                tone: netProfit >= 0 ? "emerald" : "rose",
                progress: financeShare(Math.abs(netProfit), totalRevenue),
              },
              {
                label: "Margin",
                value: `${margin}%`,
                note: "Net profit as share of revenue",
                badge: "Margin",
                icon: BarChart3,
                tone: margin >= 0 ? "blue" : "rose",
                progress: financeShare(margin, 100),
              },
              {
                label: "Ledger Entries",
                value: ledger.length,
                note: "Income and expense postings",
                badge: "Ledger",
                icon: Receipt,
                tone: "violet",
                progress: ledger.length ? 100 : 0,
              },
              {
                label: "Payroll Expense",
                value: money(payrollExpense),
                note: "Processed employee payroll",
                badge: `${financeShare(payrollExpense, totalExpenses)}% of spend`,
                icon: Landmark,
                tone: "amber",
                progress: financeShare(payrollExpense, totalExpenses),
              },
              {
                label: "Department Spend",
                value: money(departmentExpense),
                note: `${departmentRows.length} department plans`,
                badge: "Plans",
                icon: Building2,
                tone: "cyan",
                progress: financeShare(departmentExpense, totalExpenses),
              },
              {
                label: "Pending Payables",
                value: money(pendingPayables),
                note: "Outstanding rent obligations",
                badge: pendingPayables ? "Open" : "Clear",
                icon: Calculator,
                tone: pendingPayables ? "amber" : "emerald",
                progress: financeShare(pendingPayables, totalExpenses),
              },
            ]}
          />
        </div>
      )}

      <div className="mb-6">
        <ModuleGridSection
          tourId="finance-accounting-modules"
          title="Accounting modules"
          description="Open the ledger, department reconciliation, or profit-and-loss workspace."
          items={[
            {
              icon: <Receipt size={19} />,
              title: "General Ledger",
              route: "/department-accesses/finance-department/accounting/ledger",
              description: "Review income and expense entries with source references",
              color: "#2563EB",
              meta: "Ledger",
            },
            {
              icon: <Building2 size={19} />,
              title: "Department Review",
              route: "/department-accesses/finance-department/accounting/departments",
              description: "Compare allocated budgets, spend, and utilisation",
              color: "#F59E0B",
              meta: "Departments",
            },
            {
              icon: <TrendingUp size={19} />,
              title: "Profit & Loss",
              route: "/department-accesses/finance-department/accounting/pnl",
              description: "Understand revenue, COGS, OPEX, margin, and net profit",
              color: "#10B981",
              meta: "P&L",
            },
          ]}
        />
      </div>

      {!isLoading ? (
        <>
          <div className="mb-4">
            <DashboardSection
              dataTour="finance-accounting-trend"
              title="Monthly revenue and expenses"
              subtitle="Twelve-month accounting movement from posted finance records."
            >
              <GroupedBarGraph
                options={trendOptions}
                series={[
                  {
                    name: "Revenue",
                    data: monthly.map((month) => month.income),
                  },
                  {
                    name: "Expenses",
                    data: monthly.map((month) => month.expense),
                  },
                ]}
              />
            </DashboardSection>
          </div>
          <div className="mb-4 grid grid-cols-1 gap-4 xl:grid-cols-2">
            <DashboardSection
              dataTour="finance-accounting-entry-mix"
              title="Entry mix"
              subtitle="Accounting ledger split between income and expense postings."
            >
              {ledger.length ? (
                <DonutChart
                  centerLabel="Entries"
                  labels={["Income", "Expenses"]}
                  series={[
                    ledger.filter((entry) => entry.ledgerType === "Income")
                      .length,
                    ledger.filter((entry) => entry.ledgerType === "Expense")
                      .length,
                  ]}
                  colors={["#10B981", "#EF4444"]}
                  tooltipValue={[
                    `${ledger.filter((entry) => entry.ledgerType === "Income").length} entries`,
                    `${ledger.filter((entry) => entry.ledgerType === "Expense").length} entries`,
                  ]}
                  wrapLabels
                />
              ) : (
                <FinanceDashboardEmpty>
                  No accounting entries are available yet.
                </FinanceDashboardEmpty>
              )}
            </DashboardSection>
            <DashboardSection
              dataTour="finance-accounting-departments"
              title="Department budget position"
              subtitle="Projected versus actual spend for the busiest department plans."
            >
              {departmentRows.length ? (
                <GroupedBarGraph
                  options={departmentOptions}
                  series={[
                    {
                      name: "Projected",
                      data: departmentRows
                        .slice(0, 8)
                        .map((row) => row.projected),
                    },
                    {
                      name: "Actual",
                      data: departmentRows.slice(0, 8).map((row) => row.actual),
                    },
                  ]}
                />
              ) : (
                <FinanceDashboardEmpty>
                  No department budget records are available yet.
                </FinanceDashboardEmpty>
              )}
            </DashboardSection>
          </div>

          {isAllUnitsView && byUnit.length > 0 ? (
            <div className="mb-4 grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)]">
              <DashboardSection
                title="Projected vs actual spend by unit"
                subtitle="How each unit's accounting position compares."
              >
                <GroupedBarGraph
                  options={{
                    ...departmentOptions,
                    xaxis: { ...departmentOptions.xaxis, categories: byUnit.map((unit) => unit.unitName) },
                  }}
                  series={[
                    { name: "Projected", data: byUnit.map((unit) => unit.projected) },
                    { name: "Actual", data: byUnit.map((unit) => unit.actual) },
                  ]}
                />
              </DashboardSection>
              <DashboardSection
                title="Actual spend share by unit"
                subtitle="Which units account for the most posted spend."
              >
                <DonutChart
                  centerLabel="Spend"
                  labels={byUnit.map((unit) => unit.unitName)}
                  series={byUnit.map((unit) => unit.actual)}
                  tooltipValue={byUnit.map((unit) => money(unit.actual))}
                  wrapLabels
                />
              </DashboardSection>
            </div>
          ) : null}

          <DashboardSection
            dataTour="finance-accounting-recent"
            title="Recent ledger activity"
            subtitle="Latest posted income and expense entries across finance sources."
            bodyClassName="max-h-[430px] overflow-y-auto p-0 max-lg:max-h-none"
          >
            {recentLedger.length ? (
              <table className="phone-cards w-full table-fixed border-collapse text-left">
                <thead className="sticky top-0 z-10 bg-slate-50 text-[9px] uppercase tracking-[0.08em] text-slate-500">
                  <tr>
                    <th className="w-[28%] px-5 py-3">Source</th>
                    <th className="w-[18%] px-3 py-3">Type</th>
                    <th className="w-[20%] px-3 py-3">Account</th>
                    <th className="w-[18%] px-3 py-3">Amount</th>
                    <th className="w-[16%] px-3 py-3">Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {recentLedger.map((entry, index) => (
                    <tr
                      key={entry.id || entry._id || index}
                      className="bg-white text-[11px] text-slate-600"
                    >
                      <td data-label="Source" className="truncate px-5 py-3 font-pmedium text-slate-900">
                        {entry.ledgerSource}
                      </td>
                      <td data-label="Type" className="px-3 py-3">
                        <span
                          className={`rounded-full px-2 py-1 text-[9px] ${entry.ledgerType === "Income" ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-700"}`}
                        >
                          {entry.ledgerType}
                        </span>
                      </td>
                      <td data-label="Account" className="truncate px-3 py-3">
                        {entry.department ||
                          entry.entityName ||
                          entry.companyName ||
                          entry.employeeName ||
                          entry.name ||
                          "Workspace"}
                      </td>
                      <td data-label="Amount" className="truncate px-3 py-3">
                        {money(entry.ledgerAmount)}
                      </td>
                      <td data-label="Date" className="truncate px-3 py-3">
                        {formatDashboardDate(entry.ledgerDate)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <FinanceDashboardEmpty>
                No recent accounting activity is available.
              </FinanceDashboardEmpty>
            )}
          </DashboardSection>
        </>
      ) : null}
    </FinanceDashboardFrame>
  );
}
