import { useEffect, useMemo, useState } from "react";
import {
  Banknote,
  CalendarClock,
  CheckCircle2,
  History,
  MinusCircle,
  PlusCircle,
  ReceiptText,
  Send,
  ShieldCheck,
  Users,
  WalletCards,
} from "lucide-react";
import ReactApexChart from "react-apexcharts";
import MetricCardGrid from "@/components/page/MetricCardGrid";
import ModuleGridSection from "@/components/page/ModuleGridSection";
import DonutChart from "@/pages/Dashboard/FrontendDashboard/dashboard/InsightDonutChart";
import PageFrame from "@/components/Pages/PageFrame";
import hrBannerImage from "@/assets/hr-dashboard-banner.webp";
import { getPayrollSnapshot } from "@/services/hr";
import { DEFAULT_WORKSPACE_CURRENCY } from "@/lib/workspaceLocalization";
import { getStoredUser } from "@/lib/auth-session";
import UnitScopeSelector, { useUnitScopeOptions, type UnitScope } from "@/components/UnitScopeSelector";
import {
  DashboardBanner,
  DashboardSection,
} from "../Administration/AdministrationModuleDashboardShared";

const isFounderRole = (rawRole: unknown) => {
  const role = String(rawRole || "").trim().toLowerCase().replace(/[\s-]+/g, "_");
  return role === "owner" || role === "founder" || role === "super_admin" || role === "superadmin";
};

type PayrollRow = Record<string, any>;

type PayrollDashboardData = {
  cycle: PayrollRow | null;
  history: PayrollRow[];
  currency: string;
};

const EMPTY: PayrollDashboardData = {
  cycle: null,
  history: [],
  currency: DEFAULT_WORKSPACE_CURRENCY,
};

const MODULES = [
  {
    title: "Payroll Master",
    section: "master",
    icon: ReceiptText,
    color: "#2563EB",
    description: "Run the current cycle, apply adjustments, and prepare handoff",
  },
  {
    title: "Payroll History",
    section: "history",
    icon: History,
    color: "#16A34A",
    description: "Review every past cycle handed over to Finance",
  },
] as const;

const rows = (value: unknown): PayrollRow[] => (Array.isArray(value) ? value : []);
const normalize = (value: unknown) => String(value || "").trim().toLowerCase();
const numeric = (value: unknown) =>
  Number(String(value ?? "0").replace(/[^0-9.-]/g, "")) || 0;

const titleCase = (value: unknown, fallback = "Pending") =>
  String(value || fallback)
    .replace(/[_-]+/g, " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());

const dateLabel = (value: unknown) => {
  if (!value) return "—";
  const date = new Date(String(value));
  return Number.isNaN(date.getTime())
    ? "—"
    : date.toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      });
};

const statusClass = (status: string) => {
  const value = normalize(status);
  if (value === "paid" || value.includes("paid")) return "bg-emerald-50 text-emerald-700";
  if (value.includes("processing") || value.includes("prepared")) return "bg-blue-50 text-blue-700";
  if (value.includes("finance")) return "bg-violet-50 text-violet-700";
  return "bg-amber-50 text-amber-700";
};

export default function HRPayrollWorkspaceDashboard() {
  const [data, setData] = useState<PayrollDashboardData>(EMPTY);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [unitScope, setUnitScope] = useState<UnitScope>("current");
  const storedUser = useMemo(() => getStoredUser(), []);
  const isFounder = isFounderRole(
    (storedUser as any)?.workspaceMembership?.role || (storedUser as any)?.role,
  );
  const { units: accessibleUnits } = useUnitScopeOptions();

  useEffect(() => {
    let cancelled = false;
    setIsLoading(true);
    setLoadError("");

    const toPayrollData = (payload: any): PayrollDashboardData => ({
      cycle: payload.currentCycle || null,
      history: rows(payload.history),
      currency: payload.settings?.currency || DEFAULT_WORKSPACE_CURRENCY,
    });
    const unwrap = (response: any) => {
      const envelope = response?.data || {};
      return envelope?.data || envelope || {};
    };

    if (isFounder && unitScope === "all" && accessibleUnits.length > 1) {
      Promise.allSettled(
        accessibleUnits.map((unit) => getPayrollSnapshot({ workspaceId: unit.id })),
      )
        .then((results) => {
          if (cancelled) return;
          const perUnit = results.flatMap((result, index) =>
            result.status === "fulfilled"
              ? [{ unitName: accessibleUnits[index].workspaceName, data: toPayrollData(unwrap(result.value)) }]
              : [],
          );
          const currency = perUnit.find((unit) => unit.data.currency)?.data.currency || DEFAULT_WORKSPACE_CURRENCY;
          setData({
            cycle: {
              employees: perUnit.flatMap(({ unitName, data: unitData }) =>
                rows(unitData.cycle?.employees).map((employee) => ({ ...employee, unitName })),
              ),
            },
            history: perUnit.flatMap(({ unitName, data: unitData }) =>
              unitData.history.map((entry) => ({ ...entry, unitName })),
            ),
            currency,
          });
          if (results.some((result) => result.status === "rejected")) {
            setLoadError("Some units' payroll data could not be refreshed. Available values are shown below.");
          }
        })
        .catch(() => {
          if (cancelled) return;
          setData(EMPTY);
          setLoadError("Payroll data could not be refreshed just now.");
        })
        .finally(() => {
          if (!cancelled) setIsLoading(false);
        });
      return () => {
        cancelled = true;
      };
    }

    getPayrollSnapshot(
      isFounder && unitScope !== "current" ? { workspaceId: unitScope } : undefined,
    )
      .then((response: any) => {
        if (cancelled) return;
        setData(toPayrollData(unwrap(response)));
        setLoadError("");
      })
      .catch((error: any) => {
        if (cancelled) return;
        setData(EMPTY);
        setLoadError(
          error?.message || "Payroll data could not be refreshed just now.",
        );
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isFounder, unitScope, accessibleUnits.length]);

  const currency = useMemo(
    () =>
      (value: number) =>
        new Intl.NumberFormat("en-IN", {
          style: "currency",
          currency: data.currency || DEFAULT_WORKSPACE_CURRENCY,
          notation: Math.abs(value) >= 100000 ? "compact" : "standard",
          maximumFractionDigits: Math.abs(value) >= 100000 ? 1 : 0,
        }).format(value || 0),
    [data.currency],
  );

  const employees = useMemo(
    () => rows(data.cycle?.employees),
    [data.cycle],
  );

  const isAllUnitsView = isFounder && unitScope === "all";
  const byUnit = useMemo(() => {
    if (!isAllUnitsView) return [];
    const totals = new Map<string, { unitName: string; payout: number; headcount: number }>();
    for (const employee of employees) {
      const unitName = String((employee as any).unitName || "Unknown unit");
      const entry = totals.get(unitName) || { unitName, payout: 0, headcount: 0 };
      entry.payout += numeric(employee.financials?.netSalary);
      entry.headcount += 1;
      totals.set(unitName, entry);
    }
    return Array.from(totals.values()).sort((a, b) => b.payout - a.payout);
  }, [isAllUnitsView, employees]);

  const stats = useMemo(() => {
    const payableEmployees = employees.filter(
      (employee) =>
        Number(employee.salaryPackage?.annualCtc || employee.salaryPackage?.grossAnnual || 0) > 0 &&
        numeric(employee.financials?.netSalary) > 0,
    );
    const totalPayout = payableEmployees.reduce(
      (sum, employee) => sum + numeric(employee.financials?.netSalary),
      0,
    );
    const totalBonus = payableEmployees.reduce(
      (sum, employee) => sum + numeric(employee.financials?.hrBonus),
      0,
    );
    const totalDeductions = payableEmployees.reduce(
      (sum, employee) => sum + numeric(employee.financials?.hrDeductions),
      0,
    );
    const paid = employees.filter((employee) =>
      normalize(
        employee.financials?.paymentStatus || employee.payment?.status,
      ).includes("paid"),
    ).length;
    const processing = employees.filter((employee) => {
      const status = normalize(
        employee.financials?.paymentStatus || employee.payment?.status,
      );
      return status.includes("processing") || status.includes("prepared");
    }).length;
    const totalDisbursed = data.history.reduce(
      (sum, cycle) => sum + numeric(cycle.totalAmount),
      0,
    );
    return {
      totalEmployees: employees.length,
      payableEmployees: payableEmployees.length,
      totalPayout,
      totalBonus,
      totalDeductions,
      paid,
      processing,
      pending: Math.max(0, employees.length - paid - processing),
      cycleStatus: titleCase(data.cycle?.status, "Pending"),
      cyclesProcessed: data.history.length,
      totalDisbursed,
      completionRate: employees.length
        ? Math.round((paid / employees.length) * 100)
        : 0,
    };
  }, [data.cycle, data.history, employees]);

  const paymentStatusRows = useMemo(() => {
    const groups = new Map<string, number>();
    employees.forEach((employee) => {
      const status = titleCase(
        employee.financials?.paymentStatus || employee.payment?.status,
        "Pending",
      );
      groups.set(status, (groups.get(status) || 0) + 1);
    });
    return [...groups.entries()].sort((left, right) => right[1] - left[1]);
  }, [employees]);

  const departmentRows = useMemo(() => {
    const groups = new Map<string, { employees: number; payout: number; paid: number }>();
    employees.forEach((employee) => {
      const name = String(employee.department || "Not assigned");
      const current = groups.get(name) || { employees: 0, payout: 0, paid: 0 };
      current.employees += 1;
      current.payout += numeric(employee.financials?.netSalary);
      if (normalize(employee.financials?.paymentStatus || employee.payment?.status).includes("paid")) {
        current.paid += 1;
      }
      groups.set(name, current);
    });
    return [...groups.entries()]
      .map(([name, value]) => ({ name, ...value }))
      .sort((left, right) => right.payout - left.payout);
  }, [employees]);

  const payoutTrend = useMemo(() => {
    const sorted = [...data.history].sort((left, right) => {
      const leftDate = new Date(left.sentToFinanceAt || left.processedOn || 0).getTime();
      const rightDate = new Date(right.sentToFinanceAt || right.processedOn || 0).getTime();
      return rightDate - leftDate || Number(right.year || 0) - Number(left.year || 0);
    });
    return sorted
      .slice(0, 6)
      .reverse()
      .map((cycle) => ({
        label: String(
          cycle.monthLabel || cycle.displayMonth || `M${Number(cycle.month || 0) + 1}`,
        ).slice(0, 8),
        amount: numeric(cycle.totalAmount),
        employees: Number(cycle.totalEmployees || 0),
      }));
  }, [data.history]);

  const payoutOptions = useMemo(
    () => ({
      chart: { toolbar: { show: false }, fontFamily: "Poppins-SemiBold, sans-serif" },
      colors: ["#2563EB"],
      dataLabels: { enabled: false },
      plotOptions: { bar: { borderRadius: 5, columnWidth: "48%" } },
      grid: { borderColor: "#E2E8F0", strokeDashArray: 4 },
      xaxis: {
        categories: payoutTrend.map((item) => item.label),
        labels: { style: { colors: "#64748B", fontSize: "10px" } },
        axisBorder: { show: false },
        axisTicks: { show: false },
      },
      yaxis: {
        min: 0,
        forceNiceScale: true,
        labels: {
          style: { colors: "#64748B", fontSize: "10px" },
          formatter: (value: number) => currency(value),
        },
      },
      tooltip: {
        y: {
          formatter: (value: number) => currency(value),
        },
      },
    }),
    [currency, payoutTrend],
  );

  const recentCycles = useMemo(
    () =>
      [...data.history]
        .sort((left, right) => {
          const leftDate = new Date(left.sentToFinanceAt || left.processedOn || 0).getTime();
          const rightDate = new Date(right.sentToFinanceAt || right.processedOn || 0).getTime();
          return rightDate - leftDate || Number(right.year || 0) - Number(left.year || 0);
        })
        .slice(0, 6),
    [data.history],
  );

  const topEmployees = useMemo(
    () =>
      [...employees]
        .sort(
          (left, right) =>
            numeric(right.financials?.netSalary) -
            numeric(left.financials?.netSalary),
        )
        .slice(0, 6),
    [employees],
  );

  return (
    <div className="min-h-full font-pmedium text-[12px] text-slate-900">
      <PageFrame>
        <DashboardBanner
          dataTour="hr-payroll-dashboard-header"
          title="Payroll Management"
          description="Track the live salary cycle, monthly disbursement, payment progress, and every cycle handed over to Finance."
          tags={["Salary Cycle", "Payouts", "Adjustments", "History"]}
          image={hrBannerImage}
          rightSlot={
            isFounder ? (
              <UnitScopeSelector value={unitScope} onChange={setUnitScope} variant="banner" tourId="hr-payroll-dashboard-unit-scope" />
            ) : undefined
          }
        />

        {loadError && !isLoading ? (
          <div data-tour="hr-payroll-load-error" className="mb-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-[11px] text-amber-800">
            {loadError} Existing values may be incomplete.
          </div>
        ) : null}

        {isLoading ? (
          <div className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {Array.from({ length: 8 }, (_, index) => (
              <div
                key={index}
                className="h-[112px] animate-pulse rounded-xl bg-slate-100"
              />
            ))}
          </div>
        ) : (
          <div className="mb-6">
            <MetricCardGrid
              tourId="hr-payroll-stats"
              columns={4}
              cards={[
                {
                  label: "Employees In Cycle",
                  value: stats.totalEmployees,
                  note: `${stats.payableEmployees} with payable CTC`,
                  badge: "Cycle",
                  progress: stats.totalEmployees ? 100 : 0,
                  icon: Users,
                  tone: "blue",
                },
                {
                  label: "Total Payout",
                  value: currency(stats.totalPayout),
                  note: `${data.cycle?.monthLabel || "Current"} ${data.cycle?.year || ""} net salary`.trim(),
                  badge: "Payout",
                  progress: stats.completionRate,
                  icon: WalletCards,
                  tone: "emerald",
                },
                {
                  label: "Employees Paid",
                  value: stats.paid,
                  note: `${stats.completionRate}% of the current cycle`,
                  badge: stats.paid ? "Paid" : "Due",
                  progress: stats.completionRate,
                  icon: CheckCircle2,
                  tone: stats.paid ? "emerald" : "amber",
                },
                {
                  label: "Total Disbursed",
                  value: currency(stats.totalDisbursed),
                  note: `Across ${stats.cyclesProcessed} processed cycles`,
                  badge: "History",
                  progress: 100,
                  icon: Banknote,
                  tone: "slate",
                },
                {
                  label: "Bonus Added",
                  value: currency(stats.totalBonus),
                  note: "HR bonuses in the current cycle",
                  badge: "Bonus",
                  progress: stats.totalPayout ? Math.round((stats.totalBonus / stats.totalPayout) * 100) : 0,
                  icon: PlusCircle,
                  tone: "amber",
                },
                {
                  label: "HR Deductions",
                  value: currency(stats.totalDeductions),
                  note: "Additional cycle deductions",
                  badge: "Deductions",
                  progress: stats.totalPayout ? Math.round((stats.totalDeductions / stats.totalPayout) * 100) : 0,
                  icon: MinusCircle,
                  tone: "rose",
                },
                {
                  label: "Cycle Status",
                  value: stats.cycleStatus,
                  note: `${stats.processing} processing, ${stats.pending} pending`,
                  badge: "Status",
                  progress: stats.completionRate,
                  icon: ShieldCheck,
                  tone: "violet",
                },
                {
                  label: "Cycles Processed",
                  value: stats.cyclesProcessed,
                  note: "Cycles handed to Finance so far",
                  badge: "Sent",
                  progress: stats.cyclesProcessed ? 100 : 0,
                  icon: Send,
                  tone: "cyan",
                },
              ]}
            />
          </div>
        )}

        <div className="mb-6">
          <ModuleGridSection
            tourId="hr-payroll-modules"
            title="Payroll modules"
            description="Open the payroll area you need — the live salary sheet or the archived cycle history."
            columns={2}
            items={MODULES.map((module) => {
              const Icon = module.icon;
              return {
                icon: <Icon size={19} />,
                title: module.title,
                route: `/department-accesses/hr-department/payroll-management/${module.section}`,
                description: module.description,
                color: module.color,
                meta: module.section === "history" ? `${stats.cyclesProcessed} cycles` : `${stats.totalEmployees} employees`,
              };
            })}
          />
        </div>

        {!isLoading ? (
          <>
            <div className="mb-4 grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)]">
              <DashboardSection
                dataTour="hr-payroll-disbursement-trend"
                title="Disbursement trend"
                subtitle="Amount handed to Finance for each of the latest processed cycles."
              >
                {payoutTrend.some((item) => item.amount > 0) ? (
                  <ReactApexChart
                    type="bar"
                    height={320}
                    options={payoutOptions}
                    series={[
                      {
                        name: "Disbursed",
                        data: payoutTrend.map((item) => item.amount),
                      },
                    ]}
                  />
                ) : (
                  <div className="flex h-[280px] items-center justify-center text-[11px] text-slate-500">
                    No completed payroll cycles recorded yet.
                  </div>
                )}
              </DashboardSection>
              <DashboardSection
                dataTour="hr-payroll-payment-progress"
                title="Payment progress"
                subtitle="Paid, processing, and pending employees in the current cycle."
              >
                {paymentStatusRows.length ? (
                  <DonutChart
                    centerLabel="Employees"
                    labels={paymentStatusRows.map(([name]) => name)}
                    series={paymentStatusRows.map(([, value]) => value)}
                    colors={["#10B981", "#2563EB", "#F59E0B", "#94A3B8"]}
                    tooltipValue={paymentStatusRows.map(
                      ([, value]) => `${value} employees`,
                    )}
                    wrapLabels
                  />
                ) : (
                  <div className="flex h-[280px] items-center justify-center text-[11px] text-slate-500">
                    No payroll employees in this cycle yet.
                  </div>
                )}
              </DashboardSection>
            </div>

            <div className="mb-4 grid grid-cols-1 gap-4 xl:grid-cols-2">
              <DashboardSection
                dataTour="hr-payroll-department-headcount"
                title="Headcount by department"
                subtitle="Employees included in the current salary cycle."
              >
                {departmentRows.length ? (
                  <DonutChart
                    centerLabel="Employees"
                    labels={departmentRows.map((row) => row.name)}
                    series={departmentRows.map((row) => row.employees)}
                    colors={[
                      "#2563EB",
                      "#10B981",
                      "#7C3AED",
                      "#F59E0B",
                      "#0D9488",
                      "#EF4444",
                      "#94A3B8",
                    ]}
                    tooltipValue={departmentRows.map(
                      (row) => `${row.employees} employees`,
                    )}
                    wrapLabels
                  />
                ) : (
                  <div className="flex h-[280px] items-center justify-center text-[11px] text-slate-500">
                    No department payroll data recorded yet.
                  </div>
                )}
              </DashboardSection>

              <DashboardSection
                dataTour="hr-payroll-department-payout"
                title="Payout by department"
                subtitle="Net salary and payment progress for each department."
                bodyClassName="max-h-[360px] overflow-y-auto p-0 max-lg:max-h-none"
              >
                {departmentRows.length ? (
                  <table className="phone-cards w-full table-fixed border-collapse text-left">
                    <thead className="sticky top-0 z-10 bg-slate-50 text-[9px] uppercase tracking-[0.08em] text-slate-500">
                      <tr>
                        <th className="w-[36%] px-5 py-3">Department</th>
                        <th className="w-[16%] px-3 py-3 text-center">Staff</th>
                        <th className="w-[24%] px-3 py-3 text-right">Net payout</th>
                        <th className="w-[24%] px-3 py-3 text-center">Paid</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {departmentRows.map((row) => (
                        <tr
                          key={row.name}
                          className="bg-white text-[11px] text-slate-600"
                        >
                          <td data-label="Department" className="truncate px-5 py-3 font-pmedium text-slate-900">
                            {row.name}
                          </td>
                          <td data-label="Staff" className="px-3 py-3 text-center">{row.employees}</td>
                          <td data-label="Net payout" className="px-3 py-3 text-right font-pmedium text-slate-900">
                            {currency(row.payout)}
                          </td>
                          <td data-label="Paid" className="px-3 py-3 text-center text-emerald-700">
                            {row.paid}/{row.employees}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                ) : (
                  <div className="flex h-[280px] items-center justify-center text-[11px] text-slate-500">
                    No department payroll data recorded yet.
                  </div>
                )}
              </DashboardSection>
            </div>

            {isAllUnitsView && byUnit.length > 0 ? (
              <div className="mb-4 grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)]">
                <DashboardSection
                  dataTour="hr-payroll-unit-cost"
                  title="Payroll cost by unit"
                  subtitle="Net salary payout and headcount compared across every unit."
                >
                  <ReactApexChart
                    type="bar"
                    height={280}
                    options={{
                      chart: { toolbar: { show: false }, fontFamily: "Poppins-SemiBold, sans-serif" },
                      colors: ["#2563EB"],
                      dataLabels: { enabled: false },
                      grid: { borderColor: "#E2E8F0", strokeDashArray: 4 },
                      plotOptions: { bar: { borderRadius: 5, columnWidth: "46%" } },
                      xaxis: {
                        categories: byUnit.map((unit) => unit.unitName),
                        labels: { rotate: -30, style: { colors: "#64748B", fontSize: "10px" } },
                      },
                      yaxis: { labels: { style: { colors: "#64748B", fontSize: "10px" }, formatter: (value: number) => currency(value) } },
                      tooltip: { y: { formatter: (value: number) => currency(value) } },
                    }}
                    series={[{ name: "Net payout", data: byUnit.map((unit) => unit.payout) }]}
                  />
                </DashboardSection>
                <DashboardSection
                  dataTour="hr-payroll-unit-share"
                  title="Payroll cost share by unit"
                  subtitle="Which units account for the most payroll spend."
                >
                  <DonutChart
                    centerLabel="Payout"
                    labels={byUnit.map((unit) => unit.unitName)}
                    series={byUnit.map((unit) => unit.payout)}
                    tooltipValue={byUnit.map((unit) => currency(unit.payout))}
                    wrapLabels
                  />
                </DashboardSection>
              </div>
            ) : null}

            <div className="mb-4 grid grid-cols-1 gap-4 xl:grid-cols-2">
              <DashboardSection
                dataTour="hr-payroll-recent-cycles"
                title="Recent payroll cycles"
                subtitle="The latest cycles processed and sent to Finance."
                bodyClassName="max-h-[360px] overflow-y-auto p-0 max-lg:max-h-none"
              >
                {recentCycles.length ? (
                  <table className="phone-cards w-full table-fixed border-collapse text-left">
                    <thead className="sticky top-0 z-10 bg-slate-50 text-[9px] uppercase tracking-[0.08em] text-slate-500">
                      <tr>
                        <th className="w-[28%] px-5 py-3">Cycle</th>
                        <th className="w-[20%] px-3 py-3 text-center">Staff</th>
                        <th className="w-[24%] px-3 py-3 text-right">Amount</th>
                        <th className="w-[28%] px-3 py-3 text-center">Status / handoff</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {recentCycles.map((cycle, index) => (
                        <tr
                          key={cycle.id || cycle.cycleKey || index}
                          className="bg-white text-[11px] text-slate-600"
                        >
                          <td data-label="Cycle" className="truncate px-5 py-3 font-pmedium text-slate-900">
                            {cycle.displayMonth ||
                              cycle.monthLabel ||
                              `Cycle ${index + 1}`}
                          </td>
                          <td data-label="Staff" className="px-3 py-3 text-center">
                            {cycle.totalEmployees || 0}
                          </td>
                          <td data-label="Amount" className="px-3 py-3 text-right font-pmedium text-slate-900">
                            {currency(numeric(cycle.totalAmount))}
                          </td>
                          <td data-label="Status / handoff" className="px-3 py-3 text-center">
                            <span
                              className={`inline-block rounded-full px-2 py-0.5 text-[9px] ${statusClass(titleCase(cycle.status, "Pending"))}`}
                            >
                              {titleCase(cycle.status, "Pending")}
                            </span>
                            <p className="mt-1 text-[9px] text-slate-400">
                              {dateLabel(cycle.sentToFinanceAt || cycle.processedOn)}
                            </p>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                ) : (
                  <div className="flex h-[280px] items-center justify-center text-[11px] text-slate-500">
                    No payroll cycles have been handed over yet.
                  </div>
                )}
              </DashboardSection>

              <DashboardSection
                dataTour="hr-payroll-top-payouts"
                title="Top net payouts"
                subtitle="Highest net salaries in the current salary cycle."
                bodyClassName="max-h-[360px] overflow-y-auto p-0 max-lg:max-h-none"
              >
                {topEmployees.length ? (
                  <table className="phone-cards w-full table-fixed border-collapse text-left">
                    <thead className="sticky top-0 z-10 bg-slate-50 text-[9px] uppercase tracking-[0.08em] text-slate-500">
                      <tr>
                        <th className="w-[44%] px-5 py-3">Employee</th>
                        <th className="w-[26%] px-3 py-3">Department</th>
                        <th className="w-[30%] px-3 py-3 text-right">Net salary</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {topEmployees.map((employee, index) => (
                        <tr
                          key={employee.profileId || employee.id || index}
                          className="bg-white text-[11px] text-slate-600"
                        >
                          <td data-label="Employee" className="truncate px-5 py-3 font-pmedium text-slate-900">
                            {employee.name || "Employee"}
                          </td>
                          <td data-label="Department" className="truncate px-3 py-3">
                            {employee.department || "Not assigned"}
                          </td>
                          <td data-label="Net salary" className="px-3 py-3 text-right font-pmedium text-slate-900">
                            {currency(numeric(employee.financials?.netSalary))}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                ) : (
                  <div className="flex h-[280px] items-center justify-center text-[11px] text-slate-500">
                    No employee payouts in this cycle yet.
                  </div>
                )}
              </DashboardSection>
            </div>

            <div className="mb-2 flex flex-wrap items-center gap-2 rounded-xl border border-blue-100 bg-blue-50/50 px-4 py-3 text-[10px] font-pmedium text-slate-600">
              <CalendarClock size={14} className="text-[#2563EB]" />
              Payroll figures reflect the latest snapshot for the selected cycle.
              Open Payroll Master to review the full salary sheet.
            </div>
          </>
        ) : null}
      </PageFrame>
    </div>
  );
}
