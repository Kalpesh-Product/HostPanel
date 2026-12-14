import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { Briefcase, Building2, Users } from "lucide-react";
import PageFrame from "../../components/Pages/PageFrame";
import DataTable, { type DataColumn } from "../../components/page/DataTable";
import MetricCardGrid from "../../components/page/MetricCardGrid";
import ModuleHeader from "../../components/page/ModuleHeader";
import PageShell from "../../components/page/PageShell";
import GroupedBarGraph from "../../components/graphs/GroupedBarGraph";
import useAxiosPrivate from "../../hooks/useAxiosPrivate";
import { getWorkspaceManagementOverview } from "../../services/unit-management";

type Employee = {
  id?: string;
  fullName?: string;
  email?: string;
  roleLabel?: string;
  employeeId?: string;
  departments?: string[];
};

type Workspace = {
  id: string;
  workspaceName?: string;
  businessName?: string;
  isDeleted?: boolean;
  metrics?: { totalEmployees?: number };
  details?: { employees?: Employee[] };
};

type Overview = {
  workspaces?: Workspace[];
  summary?: { totalEmployees?: number };
};

type EmployeeRow = Employee & { workspaceName: string; workspaceId: string };

export default function UnitEmployeesPage() {
  const axiosPrivate = useAxiosPrivate();
  const [overview, setOverview] = useState<Overview | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const response = await getWorkspaceManagementOverview(axiosPrivate);
        if (mounted) setOverview(response?.data?.data || null);
      } catch (error: any) {
        if (mounted) toast.error(error?.response?.data?.message || "Unable to load employee data.");
      } finally {
        if (mounted) setIsLoading(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, [axiosPrivate]);

  const workspaceList = useMemo(
    () => (Array.isArray(overview?.workspaces) ? overview.workspaces.filter((workspace) => !workspace.isDeleted) : []),
    [overview?.workspaces],
  );
  const totalEmployees = Number(overview?.summary?.totalEmployees || 0);
  const unitsWithEmployees = workspaceList.filter((workspace) => Number(workspace.metrics?.totalEmployees || 0) > 0).length;

  const employeeRows = workspaceList
    .map((workspace) => ({
      label: workspace.workspaceName || workspace.businessName || "Unnamed unit",
      value: Number(workspace.metrics?.totalEmployees || 0),
    }))
    .sort((left, right) => right.value - left.value);

  const employeeChartOptions = {
    chart: { toolbar: { show: false }, fontFamily: "Poppins-SemiBold" },
    plotOptions: { bar: { horizontal: true, borderRadius: 4, barHeight: "55%" } },
    dataLabels: {
      enabled: true,
      formatter: (value: number) => String(value),
      style: { fontSize: "11px", colors: ["#1E3D73"] },
      offsetX: 6,
    },
    colors: ["#2563EB"],
    xaxis: {
      categories: employeeRows.map((row) => row.label),
      min: 0,
      labels: { style: { fontSize: "10px" } },
    },
    yaxis: { labels: { style: { fontSize: "11px" } } },
    grid: { borderColor: "#EEF2F7" },
    tooltip: { theme: "light" },
  };

  const allEmployees = workspaceList.flatMap((workspace) =>
    (workspace.details?.employees || []).map((employee) => ({
      ...employee,
      workspaceName: workspace.workspaceName || workspace.businessName || "Unnamed unit",
      workspaceId: workspace.id,
    })),
  );

  const employeeColumns: DataColumn<EmployeeRow>[] = [
    { key: "employee", header: "Employee", render: (employee) => (
      <div><p className="text-slate-950">{employee.fullName || "Unnamed employee"}</p><p className="mt-0.5 text-[10px] text-slate-400">{employee.email || "—"}</p></div>
    ) },
    { key: "role", header: "Role", render: (employee) => employee.roleLabel || "—" },
    { key: "unit", header: "Unit", render: (employee) => employee.workspaceName },
    { key: "employeeId", header: "Employee ID", render: (employee) => employee.employeeId || "—" },
    { key: "departments", header: "Departments", render: (employee) => (employee.departments || []).join(", ") || "—" },
  ];

  return (
    <div className="min-h-full text-[#0F172A] font-sans text-[12px]">
      <PageFrame>
        {isLoading ? (
          <div className="bg-white/80 rounded-2xl border border-slate-100 shadow-sm min-h-[400px] animate-pulse" />
        ) : (
          <PageShell>
            <ModuleHeader icon={Users} title="Employees" subtitle="Employee allocation and people across every linked unit." tourId="unit-employees-header" />

            <MetricCardGrid tourId="unit-employees-stats" columns={3} cards={[
              { icon: Users, label: "Total employees", value: totalEmployees, note: "Across linked units", tone: "blue" },
              { icon: Building2, label: "Units with employees", value: unitsWithEmployees, note: `of ${workspaceList.length} linked units`, tone: "emerald" },
              { icon: Briefcase, label: "Average per unit", value: workspaceList.length ? Math.round(totalEmployees / workspaceList.length) : 0, note: "Mean employee count", tone: "violet" },
            ]} />

            <section data-tour="unit-employees-chart" className="overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-sm">
              <div className="border-b border-slate-100 px-5 py-4">
                <h3 className="text-[11px] font-pmedium uppercase tracking-[0.08em] text-[#1E3D73]">Employees by unit</h3>
                <p className="mt-1 text-[11px] text-slate-500">How the combined workforce is distributed.</p>
              </div>
              <div className="p-5">
                {employeeRows.length ? (
                  <GroupedBarGraph
                    options={employeeChartOptions}
                    series={[{ name: "Employees", data: employeeRows.map((item) => item.value) }]}
                  />
                ) : (
                  <div className="flex h-[200px] items-center justify-center text-[11px] text-slate-500">
                    No employee allocation data is available yet.
                  </div>
                )}
              </div>
            </section>

            <div data-tour="unit-employees-list">
              <DataTable columns={employeeColumns} rows={allEmployees as EmployeeRow[]} rowKey={(employee) => employee.id || `${employee.workspaceId}-${employee.email}`} emptyText="No workspace members found yet." stickyFirstColumn />
            </div>
          </PageShell>
        )}
      </PageFrame>
    </div>
  );
}
