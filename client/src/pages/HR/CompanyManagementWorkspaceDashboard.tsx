import { useEffect, useMemo, useState } from "react";
import {
  Building2,
  Cake,
  CheckCircle2,
  CircleDashed,
  ClipboardList,
  FileText,
  LayoutList,
  ShieldCheck,
  UserMinus,
  Users,
  UserSquare,
} from "lucide-react";
import ReactApexChart from "react-apexcharts";
import MetricCardGrid from "@/components/page/MetricCardGrid";
import ModuleGridSection from "@/components/page/ModuleGridSection";
import DonutChart from "@/pages/Dashboard/FrontendDashboard/dashboard/InsightDonutChart";
import PageFrame from "@/components/Pages/PageFrame";
import companyManagementBannerImage from "@/assets/company-management-dashboard-banner.png";
import useDashboardAccess from "@/hooks/useDashboardAccess";
import { getEmployeeManagementOverview } from "@/services/hr";
import UnitScopeSelector from "@/components/UnitScopeSelector";
import useHrUnitScope from "@/hooks/useHrUnitScope";
import { tagUnitRows } from "@/utils/unitScopeReads";
import {
  DashboardBanner,
  DashboardSection,

} from "../Administration/AdministrationModuleDashboardShared";

type EmployeeRecord = Record<string, any>;

const label = (value: unknown, fallback = "Not assigned") => {
  const text = String(value || "").trim();
  if (!text) return fallback;
  return text
    .replace(/[_-]+/g, " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
};

const employeeStatus = (employee: EmployeeRecord) =>
  String(employee.statusKey || employee.status || "pending").toLowerCase();

const dateValue = (value: unknown) => {
  const date = new Date(String(value || ""));
  return Number.isNaN(date.getTime()) ? null : date;
};

export default function CompanyManagementWorkspaceDashboard() {
  const { plan } = useDashboardAccess();
  const isCustomPlan = String(plan || "").trim().toLowerCase() === "custom";
  const [employees, setEmployees] = useState<EmployeeRecord[]>([]);
  const [departments, setDepartments] = useState<Record<string, any>[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const { unitScope, setUnitScope, isFounder, reads } = useHrUnitScope();

  useEffect(() => {
    let cancelled = false;
    setIsLoading(true);
    Promise.allSettled(
      reads.map((read) =>
        getEmployeeManagementOverview(
          read.workspaceId ? { workspaceId: read.workspaceId } : undefined,
        ),
      ),
    )
      .then((results) => {
        if (cancelled) return;
        const employeeRows = results.flatMap((result, index) => {
          if (result.status !== "fulfilled") return [];
          const payload = result.value?.data?.data || result.value?.data || {};
          const list = Array.isArray(payload.employees) ? payload.employees : [];
          return tagUnitRows(
            list.filter(
              (employee: EmployeeRecord) => employee?.source !== "tenant-company",
            ),
            reads[index]?.unitName,
          );
        });
        const departmentRows = results.flatMap((result, index) => {
          if (result.status !== "fulfilled") return [];
          const payload = result.value?.data?.data || result.value?.data || {};
          return tagUnitRows(
            Array.isArray(payload.departments) ? payload.departments : [],
            reads[index]?.unitName,
          );
        });
        setEmployees(employeeRows);
        setDepartments(departmentRows);
        setLoadError(
          results.some((result) => result.status === "rejected")
            ? "Workforce data could not be refreshed just now."
            : "",
        );
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [unitScope, isFounder, reads.length]);

  const stats = useMemo(() => {
    const active = employees.filter(
      (employee) => employeeStatus(employee) === "active",
    ).length;
    const probation = employees.filter(
      (employee) => employeeStatus(employee) === "probation",
    ).length;
    const pending = employees.filter((employee) =>
      ["pending", "invite_sent"].includes(employeeStatus(employee)),
    ).length;
    const inactive = employees.filter((employee) =>
      ["inactive", "terminated", "disabled"].includes(employeeStatus(employee)),
    ).length;
    const managers = employees.filter((employee) =>
      ["manager", "admin", "super_admin", "owner", "founder"].includes(
        String(employee.rawRole || employee.workspaceRole || employee.role || "")
          .toLowerCase()
          .replace(/[\s-]+/g, "_"),
      ),
    ).length;
    return {
      total: employees.length,
      active,
      probation,
      pending,
      inactive,
      managers,
      departments: departments.length,
      documented: employees.filter(
        (employee) => Array.isArray(employee.documents) && employee.documents.length,
      ).length,
    };
  }, [departments.length, employees]);

  const departmentRows = useMemo(() => {
    const groups = new Map<string, number>();
    employees.forEach((employee) => {
      const names = Array.isArray(employee.departments)
        ? employee.departments
            .map((department: any) => department?.name || department)
            .filter(Boolean)
        : [employee.department].filter(Boolean);
      (names.length ? names : ["Not assigned"]).forEach((name) => {
        const key = label(name);
        groups.set(key, (groups.get(key) || 0) + 1);
      });
    });
    return [...groups.entries()].sort((left, right) => right[1] - left[1]);
  }, [employees]);

  const statusRows = useMemo(() => {
    const groups = new Map<string, number>();
    employees.forEach((employee) => {
      const key = label(employeeStatus(employee));
      groups.set(key, (groups.get(key) || 0) + 1);
    });
    return [...groups.entries()].sort((left, right) => right[1] - left[1]);
  }, [employees]);

  const monthlyGrowth = useMemo(() => {
    const now = new Date();
    const months = Array.from({ length: 6 }, (_, index) => {
      const date = new Date(now.getFullYear(), now.getMonth() - (5 - index), 1);
      return {
        key: `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`,
        label: date.toLocaleDateString("en-IN", { month: "short", year: "2-digit" }),
        joined: 0,
      };
    });
    const byMonth = new Map(months.map((month) => [month.key, month]));
    employees.forEach((employee) => {
      const date = dateValue(employee.joiningDate || employee.createdAt);
      if (!date) return;
      const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
      const month = byMonth.get(key);
      if (month) month.joined += 1;
    });
    return months;
  }, [employees]);

  const departmentCoverage = useMemo(() => {
    const groups = new Map<string, { total: number; active: number }>();
    employees.forEach((employee) => {
      const names = Array.isArray(employee.departments)
        ? employee.departments.map((department: any) => department?.name || department).filter(Boolean)
        : [employee.department].filter(Boolean);
      (names.length ? names : ["Not assigned"]).forEach((name) => {
        const key = label(name);
        const values = groups.get(key) || { total: 0, active: 0 };
        values.total += 1;
        if (employeeStatus(employee) === "active") values.active += 1;
        groups.set(key, values);
      });
    });
    return [...groups.entries()]
      .map(([department, values]) => ({
        department,
        coverage: values.total ? Math.round((values.active / values.total) * 100) : 0,
      }))
      .sort((left, right) => right.coverage - left.coverage)
      .slice(0, 8);
  }, [employees]);

  const attentionEmployees = useMemo(
    () =>
      employees
        .filter((employee) => {
          const status = employeeStatus(employee);
          if (["inactive", "terminated", "disabled"].includes(status)) return false;
          const hasDocuments = Array.isArray(employee.documents) && employee.documents.length > 0;
          return ["pending", "invite_sent", "probation"].includes(status) || !hasDocuments;
        })
        .sort((left, right) => {
          const priority = (employee: EmployeeRecord) => {
            const status = employeeStatus(employee);
            if (["pending", "invite_sent"].includes(status)) return 0;
            if (status === "probation") return 1;
            return 2;
          };
          return priority(left) - priority(right);
        })
        .slice(0, 6),
    [employees],
  );

  const growthChartOptions = useMemo(
    () => ({
      chart: { toolbar: { show: false }, zoom: { enabled: false }, fontFamily: "Poppins-SemiBold, sans-serif" },
      colors: ["#2563EB"],
      dataLabels: { enabled: false },
      stroke: { curve: "smooth" as const, width: 3 },
      fill: { type: "gradient", gradient: { opacityFrom: 0.28, opacityTo: 0.04, stops: [0, 95, 100] } },
      grid: { borderColor: "#E2E8F0", strokeDashArray: 4 },
      xaxis: { categories: monthlyGrowth.map((month) => month.label), labels: { style: { colors: "#64748B", fontSize: "10px" } }, axisBorder: { show: false }, axisTicks: { show: false } },
      yaxis: { min: 0, forceNiceScale: true, labels: { style: { colors: "#64748B", fontSize: "10px" }, formatter: (value: number) => String(Math.round(value)) } },
      tooltip: { y: { formatter: (value: number) => `${value} employees joined` } },
    }),
    [monthlyGrowth],
  );

  const coverageChartOptions = useMemo(
    () => ({
      chart: { toolbar: { show: false }, fontFamily: "Poppins-SemiBold, sans-serif" },
      colors: ["#0D9488"],
      plotOptions: { bar: { horizontal: true, borderRadius: 5, barHeight: "48%" } },
      dataLabels: { enabled: true, formatter: (value: number) => `${Math.round(value)}%`, style: { colors: ["#FFFFFF"], fontSize: "10px" } },
      grid: { borderColor: "#E2E8F0", strokeDashArray: 4 },
      xaxis: { categories: departmentCoverage.map((row) => row.department), min: 0, max: 100, tickAmount: 4, labels: { style: { colors: "#64748B", fontSize: "10px" }, formatter: (value: string) => `${Math.round(Number(value))}%` } },
      yaxis: { labels: { maxWidth: 135, style: { colors: "#475569", fontSize: "10px" } } },
      tooltip: { y: { formatter: (value: number) => `${Math.round(value)}% active` } },
    }),
    [departmentCoverage],
  );

  const recentEmployees = useMemo(
    () =>
      [...employees]
        .sort(
          (left, right) =>
            new Date(right.createdAt || right.joiningDate || 0).getTime() -
            new Date(left.createdAt || left.joiningDate || 0).getTime(),
        )
        .slice(0, 8),
    [employees],
  );

  return (
    <div className="min-h-full font-pmedium text-[12px] text-slate-900">
      <PageFrame>
        <DashboardBanner dataTour="company-management-banner"
          title="Company Management"
          description="A live workforce view across employee status, departments, leadership coverage, onboarding, and company records."
          tags={["Employees", "Departments", "Onboarding", "Access"]}
          image={companyManagementBannerImage}
          moduleCount={isCustomPlan ? 4 : 2}
          rightSlot={
            isFounder ? (
              <div data-tour="hr-company-management-unit-scope">
                <UnitScopeSelector
                  value={unitScope}
                  onChange={setUnitScope}
                  variant="banner"
                />
              </div>
            ) : undefined
          }
        />

        {loadError && !isLoading ? (
          <div data-tour="company-management-load-error" className="mb-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-[11px] text-amber-800">
            {loadError}
          </div>
        ) : null}

        {isLoading ? (
          <div className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {Array.from({ length: 8 }, (_, index) => (
              <div key={index} className="h-[112px] animate-pulse rounded-xl bg-slate-100" />
            ))}
          </div>
        ) : (
          <div className="mb-6">
            <MetricCardGrid
              tourId="company-management-stats"
              columns={4}
              cards={[
                { label: "Total Employees", value: stats.total, note: "People in the company directory", badge: "Headcount", progress: stats.total ? 100 : 0, icon: Users, tone: "blue" },
                { label: "Active", value: stats.active, note: "Employees currently active", badge: "Active", progress: stats.total ? Math.round((stats.active / stats.total) * 100) : 0, icon: CheckCircle2, tone: "emerald" },
                { label: "Pending / Invited", value: stats.pending, note: "Onboarding still in progress", badge: "Pending", progress: stats.total ? Math.round((stats.pending / stats.total) * 100) : 0, icon: CircleDashed, tone: "amber" },
                { label: "Leadership", value: stats.managers, note: "Managers and unit leaders", badge: "Leadership", progress: stats.total ? Math.round((stats.managers / stats.total) * 100) : 0, icon: ShieldCheck, tone: "violet" },
                { label: "Departments", value: stats.departments, note: "Active company departments", badge: "Units", progress: 100, icon: Building2, tone: "cyan" },
                { label: "Probation", value: stats.probation, note: "Employees in probation", badge: "Probation", progress: stats.total ? Math.round((stats.probation / stats.total) * 100) : 0, icon: UserSquare, tone: "amber" },
                { label: "Inactive", value: stats.inactive, note: "Inactive or terminated records", badge: "Inactive", progress: stats.total ? Math.round((stats.inactive / stats.total) * 100) : 0, icon: UserMinus, tone: "rose" },
                { label: "With Documents", value: stats.documented, note: "Employees with files on record", badge: "Files", progress: stats.total ? Math.round((stats.documented / stats.total) * 100) : 0, icon: LayoutList, tone: "slate" },
              ]}
            />
          </div>
        )}

        <div className="mb-6">
          <ModuleGridSection
            tourId="company-management-modules"
            title="Company management modules"
            description="Open the exact workspace area for employees, company documents, policies, or birthday planning."
            columns={4}
            items={[
              {
                icon: <LayoutList size={19} />,
                title: "Employee Management",
                route: "/department-accesses/hr-department/company-management/employee-management",
                description: "Onboard employees, maintain profiles, roles, access, and employment records",
                color: "#2563EB",
                meta: `${stats.total} employees`,
              },
              ...(isCustomPlan
                ? [
                    {
                      icon: <ClipboardList size={19} />,
                      title: "Company SOP",
                      route: "/department-accesses/hr-department/company-management/company-sop",
                      description: "Create and maintain company-wide standard operating procedures",
                      color: "#0D9488",
                    },
                    {
                      icon: <FileText size={19} />,
                      title: "Company Policies",
                      route: "/department-accesses/hr-department/company-management/company-policies",
                      description: "Manage active and archived company policies for the workforce",
                      color: "#7C3AED",
                    },
                  ]
                : []),
              {
                icon: <Cake size={19} />,
                title: "Month-wise Birthdays",
                route: "/department-accesses/hr-department/company-management/birthdays",
                description: "Review upcoming employee birthdays month by month",
                color: "#EA580C",
              },
            ]}
          />
        </div>

        {!isLoading ? (
          <>
            <div className="mb-4 grid grid-cols-1 gap-4 xl:grid-cols-2">
              <DashboardSection dataTour="company-management-departments" title="Workforce by department" subtitle="Employee coverage across active company departments.">
                {departmentRows.length ? (
                  <DonutChart centerLabel="Employees" labels={departmentRows.map(([name]) => name)} series={departmentRows.map(([, value]) => value)} colors={["#2563EB", "#0D9488", "#7C3AED", "#F59E0B", "#06B6D4", "#94A3B8"]} tooltipValue={departmentRows.map(([, value]) => `${value} employees`)} wrapLabels />
                ) : <div className="flex h-[280px] items-center justify-center text-[11px] text-slate-500">No department assignments recorded yet.</div>}
              </DashboardSection>
              <DashboardSection dataTour="company-management-employment-status" title="Employment status" subtitle="Current workforce status and onboarding mix.">
                {statusRows.length ? (
                  <DonutChart centerLabel="Employees" labels={statusRows.map(([name]) => name)} series={statusRows.map(([, value]) => value)} colors={["#10B981", "#F59E0B", "#2563EB", "#EF4444", "#7C3AED", "#94A3B8"]} tooltipValue={statusRows.map(([, value]) => `${value} employees`)} wrapLabels />
                ) : <div className="flex h-[280px] items-center justify-center text-[11px] text-slate-500">No employee status data recorded yet.</div>}
              </DashboardSection>
            </div>

            <div className="mb-4 grid grid-cols-1 gap-4 xl:grid-cols-2">
              <DashboardSection dataTour="company-management-growth" title="Six-month workforce growth" subtitle="Employees added to the company directory by joining month.">
                <ReactApexChart type="area" height={310} options={growthChartOptions} series={[{ name: "Employees joined", data: monthlyGrowth.map((month) => month.joined) }]} />
              </DashboardSection>
              <DashboardSection dataTour="company-management-active-coverage" title="Active coverage by department" subtitle="Share of department records currently marked active.">
                {departmentCoverage.length ? <ReactApexChart type="bar" height={310} options={coverageChartOptions} series={[{ name: "Active coverage", data: departmentCoverage.map((row) => row.coverage) }]} /> : <div className="flex h-[310px] items-center justify-center text-[11px] text-slate-500">No department coverage data is available yet.</div>}
              </DashboardSection>
            </div>

            <DashboardSection dataTour="company-management-onboarding" title="Onboarding attention" subtitle="Employee records still awaiting activation, probation completion, or document coverage." bodyClassName="p-0">
              {attentionEmployees.length ? <div className="divide-y divide-slate-100">{attentionEmployees.map((employee, index) => {
                const status = employeeStatus(employee);
                const hasDocuments = Array.isArray(employee.documents) && employee.documents.length > 0;
                const attention = ["pending", "invite_sent"].includes(status) ? "Activation pending" : status === "probation" ? "In probation" : "Documents missing";
                return <div key={employee.id || employee._id || index} className="grid gap-3 px-5 py-4 transition-colors hover:bg-slate-50/70 sm:grid-cols-[minmax(0,1fr)_190px_150px] sm:items-center">
                  <div className="min-w-0"><p className="truncate text-[11px] font-pmedium text-slate-900">{employee.fullName || employee.name || "Employee"}</p><p className="mt-1 truncate text-[9px] text-slate-500">{employee.department || "Not assigned"} · {label(employee.jobTitle || employee.workspaceRole || employee.role, "Employee")}</p></div>
                  <p className="text-[10px] text-slate-600">{hasDocuments ? `${employee.documents.length} files on record` : "No files on record"}</p>
                  <div className="sm:text-right"><span className="inline-flex rounded-full bg-amber-50 px-2.5 py-1 text-[9px] font-pmedium uppercase text-amber-700">{attention}</span></div>
                </div>;
              })}</div> : <div className="flex min-h-[145px] items-center justify-center px-5 py-10 text-[11px] text-slate-500">No workforce records currently require onboarding attention.</div>}
            </DashboardSection>

            <div className="mt-4">
            <DashboardSection dataTour="company-management-recent" title="Recent workforce records" subtitle="Latest employees added to the company directory." bodyClassName="max-h-[420px] overflow-auto p-0 max-lg:max-h-none">
              <table className="phone-cards w-full lg:min-w-[760px] table-fixed border-collapse text-left">
                <thead className="sticky top-0 z-10 bg-slate-50 text-[9px] uppercase tracking-[0.08em] text-slate-500"><tr><th className="w-[30%] px-5 py-3 font-pmedium">Employee</th><th className="w-[20%] px-3 py-3 font-pmedium">Department</th><th className="w-[20%] px-3 py-3 font-pmedium">Role</th><th className="w-[15%] px-3 py-3 font-pmedium">Work Mode</th><th className="w-[15%] px-3 py-3 text-center font-pmedium">Status</th></tr></thead>
                <tbody className="divide-y divide-slate-100">
                  {recentEmployees.length ? recentEmployees.map((employee, index) => (
                    <tr key={employee.id || employee._id || index} className="bg-white text-[11px] text-slate-600">
                      <td data-label="Employee" className="px-5 py-3"><p className="truncate font-pmedium text-slate-900">{employee.fullName || employee.name || "Employee"}</p><p className="mt-0.5 truncate text-[9px] text-slate-400">{employee.employeeId || employee.email || "Employee record"}</p></td>
                      <td data-label="Department" className="truncate px-3 py-3">{employee.department || "Not assigned"}</td>
                      <td data-label="Role" className="truncate px-3 py-3">{label(employee.jobTitle || employee.workspaceRole || employee.role, "Employee")}</td>
                      <td data-label="Work Mode" className="px-3 py-3">{label(employee.workMode, "Not set")}</td>
                      <td data-label="Status" className="px-3 py-3 text-center"><span className="rounded-full bg-slate-100 px-2 py-1 text-[9px] font-pmedium uppercase text-slate-600">{label(employeeStatus(employee))}</span></td>
                    </tr>
                  )) : <tr><td colSpan={5} className="px-5 py-12 text-center text-[11px] text-slate-500">No employees recorded yet.</td></tr>}
                </tbody>
              </table>
            </DashboardSection>
            </div>
          </>
        ) : null}
      </PageFrame>
    </div>
  );
}
