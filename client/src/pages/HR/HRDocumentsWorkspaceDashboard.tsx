import { useEffect, useMemo, useState } from "react";
import { Archive, CheckCircle2, FileCheck2, Files, FolderOpen, UserCheck, UserMinus, Users } from "lucide-react";
import ReactApexChart from "react-apexcharts";
import MetricCardGrid from "@/components/page/MetricCardGrid";
import ModuleGridSection from "@/components/page/ModuleGridSection";
import DonutChart from "@/pages/Dashboard/FrontendDashboard/dashboard/InsightDonutChart";
import PageFrame from "@/components/Pages/PageFrame";
import documentsBannerImage from "@/assets/hr-documents-dashboard-banner.png";
import { getEmployeeDocumentsVault } from "@/services/hr";
import UnitScopeSelector from "@/components/UnitScopeSelector";
import useHrUnitScope from "@/hooks/useHrUnitScope";
import { tagUnitRows } from "@/utils/unitScopeReads";
import { DashboardBanner, DashboardSection } from "../Administration/AdministrationModuleDashboardShared";

type EmployeeRecord = Record<string, any>;
type DocumentRecord = Record<string, any>;
const inactiveStatuses = new Set(["inactive", "terminated", "disabled"]);
const pretty = (value: unknown, fallback = "Document") => String(value || fallback).replace(/[_-]+/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
const documentType = (document: DocumentRecord) => {
  const type = String(document.type || "").toLowerCase();
  const name = String(document.name || "").toLowerCase();
  if (type.includes("medical") || name.includes("medical")) return "Medical Certificate";
  if (type.includes("pdf") || name.endsWith(".pdf")) return "PDF";
  if (type.includes("image") || /\.(png|jpe?g|webp|gif)$/i.test(name)) return "Image";
  if (type.includes("word") || /\.docx?$/i.test(name)) return "Word";
  if (type.includes("sheet") || /\.(xlsx?|csv)$/i.test(name)) return "Spreadsheet";
  return pretty(type);
};
const dateValue = (value: unknown) => { const date = new Date(String(value || "")); return Number.isNaN(date.getTime()) ? null : date; };

export default function HRDocumentsWorkspaceDashboard() {
  const [employees, setEmployees] = useState<EmployeeRecord[]>([]);
  const [documents, setDocuments] = useState<DocumentRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const { unitScope, setUnitScope, isFounder, reads } = useHrUnitScope();

  useEffect(() => {
    let cancelled = false;
    setIsLoading(true);
    Promise.allSettled(
      reads.map((read) =>
        getEmployeeDocumentsVault(
          read.workspaceId ? { workspaceId: read.workspaceId } : undefined,
        ),
      ),
    )
      .then((results) => {
        if (cancelled) return;
        const units = results.map((result, index) => {
          const payload =
            result.status === "fulfilled"
              ? result.value?.data?.data || result.value?.data || {}
              : {};
          const unitEmployees: EmployeeRecord[] = Array.isArray(payload.employees)
            ? payload.employees
            : [];
          const unitDocuments: DocumentRecord[] = Array.isArray(payload.documents)
            ? payload.documents
            : unitEmployees.flatMap((employee: EmployeeRecord) =>
                Array.isArray(employee.documents)
                  ? employee.documents.map((document: DocumentRecord) => ({ ...document, employeeId: employee.employeeId || employee.id, employeeName: employee.fullName || employee.name, employeeDepartment: employee.department }))
                  : [],
              );
          return {
            unitName: reads[index]?.unitName,
            employees: unitEmployees,
            documents: unitDocuments,
          };
        });
        setEmployees(units.flatMap((unit) => tagUnitRows(unit.employees, unit.unitName)));
        setDocuments(units.flatMap((unit) => tagUnitRows(unit.documents, unit.unitName)));
        setLoadError(
          results.some((result) => result.status === "rejected")
            ? "Document vault data could not be refreshed just now."
            : "",
        );
      })
      .finally(() => { if (!cancelled) setIsLoading(false); });
    return () => { cancelled = true; };
  }, [unitScope, isFounder, reads.length]);

  const stats = useMemo(() => {
    const activeEmployees = employees.filter((employee) => !inactiveStatuses.has(String(employee.statusKey || employee.status || "").toLowerCase()));
    const inactiveEmployees = employees.length - activeEmployees.length;
    const employeesWithDocuments = employees.filter((employee) => Array.isArray(employee.documents) && employee.documents.length > 0).length;
    const missingDocuments = Math.max(0, employees.length - employeesWithDocuments);
    const departments = new Set(employees.map((employee) => employee.department).filter(Boolean)).size;
    const medical = documents.filter((document) => documentType(document) === "Medical Certificate").length;
    return { employees: employees.length, activeEmployees: activeEmployees.length, inactiveEmployees, documents: documents.length, employeesWithDocuments, missingDocuments, departments, medical };
  }, [documents, employees]);

  const typeRows = useMemo(() => {
    const groups = new Map<string, number>();
    documents.forEach((document) => { const key = documentType(document); groups.set(key, (groups.get(key) || 0) + 1); });
    return [...groups.entries()].sort((left, right) => right[1] - left[1]);
  }, [documents]);

  const departmentRows = useMemo(() => {
    const groups = new Map<string, number>();
    documents.forEach((document) => { const key = String(document.employeeDepartment || "Not assigned"); groups.set(key, (groups.get(key) || 0) + 1); });
    return [...groups.entries()].sort((left, right) => right[1] - left[1]);
  }, [documents]);

  const monthlyUploads = useMemo(() => {
    const now = new Date();
    const months = Array.from({ length: 6 }, (_, index) => { const date = new Date(now.getFullYear(), now.getMonth() - (5 - index), 1); return { key: `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`, label: date.toLocaleDateString("en-IN", { month: "short", year: "2-digit" }), uploads: 0 }; });
    const byMonth = new Map(months.map((month) => [month.key, month]));
    documents.forEach((document) => { const date = dateValue(document.uploadedAt || document.createdAt || document.uploadDate); if (!date) return; const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`; const month = byMonth.get(key); if (month) month.uploads += 1; });
    return months;
  }, [documents]);

  const departmentCoverage = useMemo(() => {
    const groups = new Map<string, { total: number; covered: number }>();
    employees.forEach((employee) => { const department = String(employee.department || "Not assigned"); const values = groups.get(department) || { total: 0, covered: 0 }; values.total += 1; if (Array.isArray(employee.documents) && employee.documents.length > 0) values.covered += 1; groups.set(department, values); });
    return [...groups.entries()].map(([department, values]) => ({ department, coverage: values.total ? Math.round((values.covered / values.total) * 100) : 0 })).sort((left, right) => right.coverage - left.coverage).slice(0, 8);
  }, [employees]);

  const missingFileEmployees = useMemo(() => employees.filter((employee) => !inactiveStatuses.has(String(employee.statusKey || employee.status || "").toLowerCase()) && (!Array.isArray(employee.documents) || employee.documents.length === 0)).slice(0, 8), [employees]);

  const uploadChartOptions = useMemo(() => ({ chart: { toolbar: { show: false }, zoom: { enabled: false }, fontFamily: "Poppins-SemiBold, sans-serif" }, colors: ["#7C3AED"], dataLabels: { enabled: false }, stroke: { curve: "smooth" as const, width: 3 }, fill: { type: "gradient", gradient: { opacityFrom: 0.28, opacityTo: 0.04, stops: [0, 95, 100] } }, grid: { borderColor: "#E2E8F0", strokeDashArray: 4 }, xaxis: { categories: monthlyUploads.map((month) => month.label), labels: { style: { colors: "#64748B", fontSize: "10px" } }, axisBorder: { show: false }, axisTicks: { show: false } }, yaxis: { min: 0, forceNiceScale: true, labels: { style: { colors: "#64748B", fontSize: "10px" }, formatter: (value: number) => String(Math.round(value)) } }, tooltip: { y: { formatter: (value: number) => `${value} documents uploaded` } } }), [monthlyUploads]);

  const coverageChartOptions = useMemo(() => ({ chart: { toolbar: { show: false }, fontFamily: "Poppins-SemiBold, sans-serif" }, colors: ["#2563EB"], plotOptions: { bar: { horizontal: true, borderRadius: 5, barHeight: "48%" } }, dataLabels: { enabled: true, formatter: (value: number) => `${Math.round(value)}%`, style: { colors: ["#FFFFFF"], fontSize: "10px" } }, grid: { borderColor: "#E2E8F0", strokeDashArray: 4 }, xaxis: { categories: departmentCoverage.map((row) => row.department), min: 0, max: 100, tickAmount: 4, labels: { style: { colors: "#64748B", fontSize: "10px" }, formatter: (value: string) => `${Math.round(Number(value))}%` } }, yaxis: { labels: { maxWidth: 135, style: { colors: "#475569", fontSize: "10px" } } }, tooltip: { y: { formatter: (value: number) => `${Math.round(value)}% employees covered` } } }), [departmentCoverage]);

  const recentDocuments = useMemo(() => [...documents].sort((left, right) => new Date(right.uploadedAt || right.createdAt || 0).getTime() - new Date(left.uploadedAt || left.createdAt || 0).getTime()).slice(0, 10), [documents]);

  return (
    <div className="min-h-full font-pmedium text-[12px] text-slate-900">
      <PageFrame>
        <DashboardBanner dataTour="hr-documents-banner" title="Documents" description="A live view of employee files, document coverage, vault activity, departments, and records that still need attention." tags={["Vault", "Employee Files", "Coverage", "Compliance"]}           image={documentsBannerImage}
          rightSlot={
            isFounder ? (
              <div data-tour="hr-documents-unit-scope">
                <UnitScopeSelector
                  value={unitScope}
                  onChange={setUnitScope}
                  variant="banner"
                />
              </div>
            ) : undefined
          } moduleCount={2} />
        {loadError && !isLoading ? <div data-tour="hr-documents-load-error" className="mb-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-[11px] text-amber-800">{loadError}</div> : null}
        {isLoading ? <div className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">{Array.from({ length: 8 }, (_, index) => <div key={index} className="h-[112px] animate-pulse rounded-xl bg-slate-100" />)}</div> : (
          <div className="mb-6">
            <MetricCardGrid
              tourId="hr-documents-stats"
              columns={4}
              cards={[
                { label: "Total Documents", value: stats.documents, note: "Files stored in the employee vault", badge: "Vault", progress: stats.documents ? 100 : 0, icon: Files, tone: "blue" },
                { label: "Employees", value: stats.employees, note: "People represented in the vault", badge: "People", progress: stats.employees ? 100 : 0, icon: Users, tone: "cyan" },
                { label: "Active Employees", value: stats.activeEmployees, note: "Current employee records", badge: "Active", progress: stats.employees ? Math.round((stats.activeEmployees / stats.employees) * 100) : 0, icon: CheckCircle2, tone: "emerald" },
                { label: "Inactive Employees", value: stats.inactiveEmployees, note: "Archived workforce records", badge: "Archived", progress: stats.employees ? Math.round((stats.inactiveEmployees / stats.employees) * 100) : 0, icon: UserMinus, tone: "slate" },
                { label: "With Documents", value: stats.employeesWithDocuments, note: "Employees with at least one file", badge: "Covered", progress: stats.employees ? Math.round((stats.employeesWithDocuments / stats.employees) * 100) : 0, icon: FileCheck2, tone: "emerald" },
                { label: "Missing Files", value: stats.missingDocuments, note: "Employees without uploaded files", badge: "Missing", progress: stats.employees ? Math.round((stats.missingDocuments / stats.employees) * 100) : 0, icon: Archive, tone: "amber" },
                { label: "Departments", value: stats.departments, note: "Departments represented in the vault", badge: "Units", progress: 100, icon: FolderOpen, tone: "violet" },
                { label: "Medical Files", value: stats.medical, note: "Medical certificates on record", badge: "Medical", progress: stats.documents ? Math.round((stats.medical / stats.documents) * 100) : 0, icon: FileCheck2, tone: "rose" },
              ]}
            />
          </div>
        )}

        <div className="mb-6">
          <ModuleGridSection
            tourId="hr-documents-modules"
            title="Document vault modules"
            description="Open the active or archived employee record set directly."
            columns={2}
            items={[
              { icon: <UserCheck size={19} />, title: "Active Employee Documents", route: "/department-accesses/hr-department/documents/active-employees", description: "Review files for employees currently active in the unit", color: "#10B981", meta: `${stats.activeEmployees} employees` },
              { icon: <UserMinus size={19} />, title: "Inactive Employee Documents", route: "/department-accesses/hr-department/documents/inactive-employees", description: "Access document records for inactive and terminated employees", color: "#7C3AED", meta: `${stats.inactiveEmployees} employees` },
            ]}
          />
        </div>

        {!isLoading ? <>
          <div className="mb-4 grid grid-cols-1 gap-4 xl:grid-cols-2">
            <DashboardSection dataTour="hr-documents-types" title="Documents by type" subtitle="File-format and document-category mix across the vault.">{typeRows.length ? <DonutChart centerLabel="Documents" labels={typeRows.map(([name]) => name)} series={typeRows.map(([, value]) => value)} colors={["#7C3AED", "#2563EB", "#10B981", "#F59E0B", "#06B6D4", "#94A3B8"]} tooltipValue={typeRows.map(([, value]) => `${value} documents`)} wrapLabels /> : <div className="flex h-[280px] items-center justify-center text-[11px] text-slate-500">No documents uploaded yet.</div>}</DashboardSection>
            <DashboardSection dataTour="hr-documents-departments" title="Documents by department" subtitle="Vault coverage across company departments.">{departmentRows.length ? <DonutChart centerLabel="Documents" labels={departmentRows.map(([name]) => name)} series={departmentRows.map(([, value]) => value)} colors={["#2563EB", "#0D9488", "#7C3AED", "#F59E0B", "#EF4444", "#94A3B8"]} tooltipValue={departmentRows.map(([, value]) => `${value} documents`)} wrapLabels /> : <div className="flex h-[280px] items-center justify-center text-[11px] text-slate-500">No department document data recorded yet.</div>}</DashboardSection>
          </div>
          <div className="mb-4 grid grid-cols-1 gap-4 xl:grid-cols-2">
            <DashboardSection dataTour="hr-documents-uploads" title="Six-month upload activity" subtitle="Employee documents added to the vault by month.">
              <ReactApexChart type="area" height={310} options={uploadChartOptions} series={[{ name: "Documents uploaded", data: monthlyUploads.map((month) => month.uploads) }]} />
            </DashboardSection>
            <DashboardSection dataTour="hr-documents-coverage" title="Employee file coverage by department" subtitle="Share of employees with at least one document on record.">
              {departmentCoverage.length ? <ReactApexChart type="bar" height={310} options={coverageChartOptions} series={[{ name: "Employee coverage", data: departmentCoverage.map((row) => row.coverage) }]} /> : <div className="flex h-[310px] items-center justify-center text-[11px] text-slate-500">No department file coverage is available yet.</div>}
            </DashboardSection>
          </div>
          <DashboardSection dataTour="hr-documents-missing" title="Missing-file attention" subtitle="Employee records without any uploaded documents." bodyClassName="p-0">
            {missingFileEmployees.length ? <div className="divide-y divide-slate-100">{missingFileEmployees.map((employee, index) => <div key={employee.id || employee._id || index} className="grid gap-3 px-5 py-4 transition-colors hover:bg-slate-50/70 sm:grid-cols-[minmax(0,1fr)_190px_130px] sm:items-center"><div className="min-w-0"><p className="truncate text-[11px] font-pmedium text-slate-900">{employee.fullName || employee.name || "Employee"}</p><p className="mt-1 truncate text-[9px] text-slate-500">{employee.employeeId || employee.email || "Employee record"}</p></div><p className="truncate text-[10px] text-slate-600">{employee.department || "Not assigned"}</p><div className="sm:text-right"><span className="inline-flex rounded-full bg-amber-50 px-2.5 py-1 text-[9px] font-pmedium uppercase text-amber-700">Files missing</span></div></div>)}</div> : <div className="flex min-h-[145px] items-center justify-center px-5 py-10 text-[11px] text-slate-500">Every employee currently has at least one document on record.</div>}
          </DashboardSection>
          <div className="mt-4">
          <DashboardSection dataTour="hr-documents-recent" title="Recent documents" subtitle="Latest files added to employee records." bodyClassName="max-h-[420px] overflow-auto p-0 max-lg:max-h-none">
            <table className="phone-cards w-full lg:min-w-[760px] table-fixed border-collapse text-left"><thead className="sticky top-0 z-10 bg-slate-50 text-[9px] uppercase tracking-[0.08em] text-slate-500"><tr><th className="w-[32%] px-5 py-3 font-pmedium">Document</th><th className="w-[25%] px-3 py-3 font-pmedium">Employee</th><th className="w-[18%] px-3 py-3 font-pmedium">Department</th><th className="w-[15%] px-3 py-3 font-pmedium">Type</th><th className="w-[10%] px-3 py-3 text-center font-pmedium">Source</th></tr></thead><tbody className="divide-y divide-slate-100">
              {recentDocuments.length ? recentDocuments.map((document, index) => <tr key={document.id || document.publicId || index} className="bg-white text-[11px] text-slate-600"><td data-label="Document" className="px-5 py-3"><p className="truncate font-pmedium text-slate-900">{document.name || "Employee Document"}</p><p className="mt-0.5 truncate text-[9px] text-slate-400">{document.uploadDate || "Stored in document vault"}</p></td><td data-label="Employee" className="truncate px-3 py-3">{document.employeeName || "Employee"}</td><td data-label="Department" className="truncate px-3 py-3">{document.employeeDepartment || "Not assigned"}</td><td data-label="Type" className="px-3 py-3">{documentType(document)}</td><td data-label="Source" className="px-3 py-3 text-center"><span className="rounded-full bg-slate-100 px-2 py-1 text-[9px] font-pmedium uppercase text-slate-600">{document.source || "Vault"}</span></td></tr>) : <tr><td colSpan={5} className="px-5 py-12 text-center text-[11px] text-slate-500">No documents uploaded yet.</td></tr>}
            </tbody></table>
          </DashboardSection>
          </div>
        </> : null}
      </PageFrame>
    </div>
  );
}
