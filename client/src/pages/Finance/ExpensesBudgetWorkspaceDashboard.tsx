import { useMemo, useState } from "react";
import {
  AlertCircle,
  Building2,
  CheckCircle2,
  FileWarning,
  History,
  PiggyBank,
  Receipt,
  TrendingDown,
  Wallet,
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
import financeBannerImage from "@/assets/finance-dashboard-banner.png";
import {
  DashboardBanner,
  DashboardSection,
} from "../Administration/AdministrationModuleDashboardShared";
import {
  FinanceDashboardEmpty,
  FinanceDashboardFrame,
  FinanceDashboardLoading,
  financeShare,
  numeric,
  rows,
  useFinanceModuleDashboardData,
} from "./FinanceModuleDashboardShared";

type DepartmentBudget = {
  name: string;
  unitName?: string;
  projected: number;
  actual: number;
  requests: number;
};

export default function ExpensesBudgetWorkspaceDashboard() {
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

  const budget = useMemo(() => {
    const departments: DepartmentBudget[] = rows(
      data.snapshot.departmentFinance,
    ).map((plan) => {
      const months = rows(plan.monthlyPlan);
      const expenses = months.flatMap((month) => rows(month.expenses));
      const projected = months.reduce(
        (sum, month) =>
          sum +
          (rows(month.expenses).reduce(
            (value, expense) =>
              value + numeric(expense.projectedAmount ?? expense.amount),
            0,
          ) || numeric(month.projectedBudget ?? month.allocatedBudget)),
        0,
      );
      const actual = months.reduce(
        (sum, month) =>
          sum +
          (rows(month.expenses).reduce(
            (value, expense) =>
              value + numeric(expense.actualAmount ?? expense.actualSpent),
            0,
          ) || numeric(month.actualSpent ?? month.actualAmount)),
        0,
      );
      return {
        name: String(plan.department || plan.departmentName || "Department"),
        unitName: String(plan.unitName || ""),
        projected,
        actual,
        requests: expenses.length,
      };
    });
    const projected = departments.reduce(
      (sum, department) => sum + department.projected,
      0,
    );
    const actual = departments.reduce(
      (sum, department) => sum + department.actual,
      0,
    );
    return {
      departments,
      projected,
      actual,
      remaining: projected - actual,
      utilization: projected ? Math.round((actual / projected) * 100) : 0,
    };
  }, [data.snapshot]);

  const isAllUnitsView = isFounder && unitScope === "all";
  const byUnit = useMemo(() => {
    if (!isAllUnitsView) return [];
    const totals = new Map<string, { unitName: string; projected: number; actual: number }>();
    for (const department of budget.departments) {
      const unitName = department.unitName || "Unknown unit";
      const entry = totals.get(unitName) || { unitName, projected: 0, actual: 0 };
      entry.projected += department.projected;
      entry.actual += department.actual;
      totals.set(unitName, entry);
    }
    return Array.from(totals.values()).sort((a, b) => b.projected - a.projected);
  }, [isAllUnitsView, budget.departments]);

  const annualRequests = rows(data.snapshot.annualRequests);
  const extraRequests = rows(data.snapshot.extraRequests);
  const allRequests = [...annualRequests, ...extraRequests];
  const pendingRequests = allRequests.filter((request) =>
    /pending|review|discuss|changes requested/i.test(
      String(request.status || ""),
    ),
  );
  const approvedRequests = allRequests.filter((request) =>
    /approved|active/i.test(String(request.status || "")),
  );
  const rejectedRequests = allRequests.filter((request) =>
    /rejected/i.test(String(request.status || "")),
  );
  const expenseRows = rows(data.snapshot.departmentFinance).flatMap((plan) =>
    rows(plan.monthlyPlan).flatMap((month) =>
      rows(month.expenses).map((expense) => ({
        ...expense,
        department: plan.department || plan.departmentName,
        month: month.monthLabel || month.month || month.monthKey,
      })),
    ),
  );
  const invoicePending = expenseRows.filter(
    (expense) =>
      !expense.invoiceNumber &&
      !expense.invoiceUrl &&
      numeric(expense.actualAmount) > 0,
  ).length;

  const chartOptions = {
    chart: { toolbar: { show: false }, fontFamily: "Poppins-SemiBold, sans-serif" },
    colors: ["#2563EB", "#10B981"],
    dataLabels: { enabled: false },
    grid: { borderColor: "#E2E8F0", strokeDashArray: 4 },
    plotOptions: { bar: { borderRadius: 5, columnWidth: "46%" } },
    xaxis: {
      categories: budget.departments.map((department) => department.name),
      labels: { rotate: -30, style: { colors: "#64748B", fontSize: "10px" } },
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

  return (
    <FinanceDashboardFrame loadError={loadError} onRefresh={refresh}>
      <DashboardBanner
        dataTour="finance-expenses-banner"
        title="Expenses & Budget"
        description="Projected budgets, approval queues, actual spending, invoice readiness, and department utilisation in one working view."
        tags={[
          "Projected Budget",
          "Extra Requests",
          "Expense History",
          "Invoices",
        ]}
        image={financeBannerImage}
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
            tourId="finance-expenses-stats"
            columns={4}
            cards={[
              {
                label: "Projected Budget",
                value: money(budget.projected),
                note: "Approved department plans",
                badge: "Planned",
                icon: PiggyBank,
                tone: "blue",
                progress: 100,
              },
              {
                label: "Actual Spend",
                value: money(budget.actual),
                note: `${budget.utilization}% of projected budget`,
                badge: `${budget.utilization}% used`,
                icon: TrendingDown,
                tone: budget.utilization > 90 ? "rose" : "violet",
                progress: financeShare(budget.actual, budget.projected),
              },
              {
                label: "Budget Remaining",
                value: money(budget.remaining),
                note: "Projected less actual spend",
                badge: budget.remaining >= 0 ? "Left" : "Over",
                icon: Wallet,
                tone: budget.remaining >= 0 ? "emerald" : "rose",
                progress: financeShare(budget.remaining, budget.projected),
              },
              {
                label: "Departments",
                value: budget.departments.length,
                note: "Departments with finance plans",
                badge: "Plans",
                icon: Building2,
                tone: "cyan",
                progress: budget.departments.length ? 100 : 0,
              },
              {
                label: "Annual Requests",
                value: annualRequests.length,
                note: "Submitted projected budgets",
                badge: "Submitted",
                icon: Receipt,
                tone: "slate",
                progress: financeShare(
                  annualRequests.length,
                  annualRequests.length + extraRequests.length,
                ),
              },
              {
                label: "Extra Requests",
                value: extraRequests.length,
                note: "Additional budget requests",
                badge: "Extra",
                icon: AlertCircle,
                tone: "amber",
                progress: financeShare(
                  extraRequests.length,
                  annualRequests.length + extraRequests.length,
                ),
              },
              {
                label: "Pending Approval",
                value: pendingRequests.length,
                note: "Requests needing finance action",
                badge: pendingRequests.length ? "Action" : "Clear",
                icon: CheckCircle2,
                tone: pendingRequests.length ? "amber" : "emerald",
                progress: financeShare(
                  pendingRequests.length,
                  annualRequests.length + extraRequests.length,
                ),
              },
              {
                label: "Invoice Pending",
                value: invoicePending,
                note: "Spent entries without an invoice",
                badge: invoicePending ? "Missing" : "None",
                icon: FileWarning,
                tone: invoicePending ? "rose" : "emerald",
                progress: invoicePending ? 100 : 0,
              },
            ]}
          />
        </div>
      )}

      <div className="mb-6">
        <ModuleGridSection
          tourId="finance-expenses-modules"
          title="Expenses & Budget modules"
          description="Open each finance working area directly from this dashboard."
          items={[
            {
              icon: <PiggyBank size={19} />,
              title: "Projected Annual Budget",
              route: "/department-accesses/finance-department/expenses-budget/estimated",
              description: "Review department annual plans and monthly projections",
              color: "#2563EB",
              meta: "Annual plan",
            },
            {
              icon: <AlertCircle size={19} />,
              title: "Extra Budget Requests",
              route: "/department-accesses/finance-department/expenses-budget/extra",
              description: "Approve or return additional funding requests",
              color: "#F59E0B",
              meta: "Approvals",
            },
            {
              icon: <History size={19} />,
              title: "Expense History & Invoices",
              route: "/department-accesses/finance-department/expenses-budget/ledger",
              description: "Track actual spend, payment state, and invoices",
              color: "#0D9488",
              meta: "Spend",
            },
          ]}
        />
      </div>

      {!isLoading ? (
        <>
          <div className="mb-4 grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)]">
            <DashboardSection
              dataTour="finance-expenses-budget-control"
              title="Department budget control"
              subtitle="Projected versus actual spending for every department plan."
            >
              {budget.departments.length ? (
                <GroupedBarGraph
                  options={chartOptions}
                  series={[
                    {
                      name: "Projected",
                      data: budget.departments.map(
                        (department) => department.projected,
                      ),
                    },
                    {
                      name: "Actual",
                      data: budget.departments.map(
                        (department) => department.actual,
                      ),
                    },
                  ]}
                />
              ) : (
                <FinanceDashboardEmpty>
                  No department budget plan is available yet.
                </FinanceDashboardEmpty>
              )}
            </DashboardSection>
            <DashboardSection
              dataTour="finance-expenses-decisions"
              title="Request decisions"
              subtitle="Annual and extra-budget requests grouped by finance outcome."
            >
              {allRequests.length ? (
                <DonutChart
                  centerLabel="Requests"
                  labels={["Approved", "Pending", "Rejected"]}
                  series={[
                    approvedRequests.length,
                    pendingRequests.length,
                    rejectedRequests.length,
                  ]}
                  colors={["#10B981", "#F59E0B", "#EF4444"]}
                  tooltipValue={[
                    `${approvedRequests.length} requests`,
                    `${pendingRequests.length} requests`,
                    `${rejectedRequests.length} requests`,
                  ]}
                  wrapLabels
                />
              ) : (
                <FinanceDashboardEmpty>
                  No budget requests are available yet.
                </FinanceDashboardEmpty>
              )}
            </DashboardSection>
          </div>

          {isAllUnitsView && byUnit.length > 0 ? (
            <div className="mb-4 grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)]">
              <DashboardSection
                title="Projected vs actual spend by unit"
                subtitle="Budget control compared across every unit."
              >
                <GroupedBarGraph
                  options={{
                    ...chartOptions,
                    xaxis: { ...chartOptions.xaxis, categories: byUnit.map((unit) => unit.unitName) },
                  }}
                  series={[
                    { name: "Projected", data: byUnit.map((unit) => unit.projected) },
                    { name: "Actual", data: byUnit.map((unit) => unit.actual) },
                  ]}
                />
              </DashboardSection>
              <DashboardSection
                title="Actual spend share by unit"
                subtitle="Which units account for the most recorded spend."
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
            dataTour="finance-expenses-utilisation"
            title="Department utilisation"
            subtitle="Budget position, utilisation, and expense-entry volume by department."
            bodyClassName="max-h-[420px] overflow-y-auto p-0 max-lg:max-h-none"
          >
            {budget.departments.length ? (
              <table className="phone-cards w-full table-fixed border-collapse text-left">
                <thead className="sticky top-0 z-10 bg-slate-50 text-[9px] uppercase tracking-[0.08em] text-slate-500">
                  <tr>
                    <th className="w-[28%] px-5 py-3">Department</th>
                    <th className="w-[18%] px-3 py-3">Projected</th>
                    <th className="w-[18%] px-3 py-3">Actual</th>
                    <th className="w-[18%] px-3 py-3">Remaining</th>
                    <th className="w-[10%] px-3 py-3 text-center">Entries</th>
                    <th className="w-[8%] px-3 py-3 text-center">Used</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {budget.departments.map((department) => {
                    const usage = department.projected
                      ? Math.round(
                          (department.actual / department.projected) * 100,
                        )
                      : 0;
                    return (
                      <tr
                        key={department.name}
                        className="bg-white text-[11px] text-slate-600"
                      >
                        <td data-label="Department" className="truncate px-5 py-3 font-pmedium text-slate-900">
                          {department.name}
                        </td>
                        <td data-label="Projected" className="truncate px-3 py-3">
                          {money(department.projected)}
                        </td>
                        <td data-label="Actual" className="truncate px-3 py-3">
                          {money(department.actual)}
                        </td>
                        <td data-label="Remaining" className="truncate px-3 py-3">
                          {money(department.projected - department.actual)}
                        </td>
                        <td data-label="Entries" className="px-3 py-3 text-center">
                          {department.requests}
                        </td>
                        <td data-label="Used" className="px-3 py-3 text-center">
                          <span
                            className={`rounded-full px-2 py-1 text-[9px] ${usage >= 100 ? "bg-rose-50 text-rose-700" : usage >= 75 ? "bg-amber-50 text-amber-700" : "bg-emerald-50 text-emerald-700"}`}
                          >
                            {usage}%
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            ) : (
              <FinanceDashboardEmpty>
                No department budget utilisation is available yet.
              </FinanceDashboardEmpty>
            )}
          </DashboardSection>
        </>
      ) : null}
    </FinanceDashboardFrame>
  );
}
