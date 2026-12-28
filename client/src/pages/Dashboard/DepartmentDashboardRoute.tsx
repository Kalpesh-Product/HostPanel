import { useParams } from "react-router-dom";
import ModuleCardsLanding from "./FrontendDashboard/ModuleCardsLanding";
import SalesWorkspaceDashboardPage from "../Sales/SalesWorkspaceDashboardPage";
import HRWorkspaceDashboardPage from "../HR/HRWorkspaceDashboardPage";
import AdministrationWorkspaceDashboardPage from "../Administration/AdministrationWorkspaceDashboardPage";
import FinanceWorkspaceDashboardPage from "../Finance/FinanceWorkspaceDashboardPage";
import MaintenanceWorkspaceDashboardPage from "../Maintenance/MaintenanceWorkspaceDashboardPage";
import TechWorkspaceDashboardPage from "../Tech/TechWorkspaceDashboardPage";
import ITWorkspaceDashboardPage from "../IT/ITWorkspaceDashboardPage";
import useDashboardAccess from "../../hooks/useDashboardAccess";
import { isModuleAllowedForMember } from "../../routes/ModuleAccessGuard";
import AccessDeniedPage from "../AccessDeniedPage";

const WORKSPACE_DASHBOARD_BY_DEPARTMENT_ID = {
  "hr-department": HRWorkspaceDashboardPage,
  "administration-department": AdministrationWorkspaceDashboardPage,
  "finance-department": FinanceWorkspaceDashboardPage,
  "maintenance-department": MaintenanceWorkspaceDashboardPage,
  "tech-department": TechWorkspaceDashboardPage,
  "it-department": ITWorkspaceDashboardPage,
} as const;

// The module-access system (gatedModuleRoutes.ts) only maps each department's
// own sub-pages to a moduleId, never the bare dashboard-overview route itself
// (e.g. /department-accesses/administration-department with no further path),
// so that overview page was reachable - and its widgets' live data visible -
// to any logged-in member regardless of department, the same gap Sidebar.tsx
// already closes when deciding whether to show a department group at all.
// Mirror that here: the dashboard only renders once the member holds at
// least one of its department's own module ids (checked the same way
// ModuleAccessGuard checks a single module id).
const DEPARTMENT_MODULE_IDS: Record<string, string[]> = {
  "sales-department": [
    "leads-management", "tenant-companies-sales", "virtual-office-sales",
    "resource-pricing", "sales-architecture",
  ],
  "hr-department": [
    "employee-management", "hr-documents", "recruitment",
    "leave-request-processing", "attendance-review", "payroll-management", "exit-management",
  ],
  "administration-department": [
    "tenant-companies-admin", "bookings", "visitors-management",
    "resource-management", "house-keeping", "printout-management",
  ],
  "finance-department": ["finance-budget", "billing-payments", "accounting", "landlord-payables"],
  "maintenance-department": ["maintenance-repair-logs", "amc-maintenance-scheduler"],
  "tech-department": ["tech-website-builder", "website-leads", "website-review"],
  "it-department": ["it-repair-logs", "it-system-access"],
};

export default function DepartmentDashboardRoute() {
  const { departmentId = "" } = useParams();
  const { plan, grantedModuleIds, workspaceEnabledModuleIds, roleBand, isLoading } = useDashboardAccess();

  const moduleIds = DEPARTMENT_MODULE_IDS[departmentId];
  if (moduleIds) {
    if (isLoading) {
      return <div className="h-48 animate-pulse rounded-2xl border border-slate-100 bg-white" />;
    }
    const allowed = moduleIds.some((moduleId) =>
      isModuleAllowedForMember({ moduleId, roleBand, grantedModuleIds, workspaceEnabledModuleIds }, plan),
    );
    if (!allowed) {
      return <AccessDeniedPage />;
    }
  }

  if (departmentId === "sales-department") {
    return <SalesWorkspaceDashboardPage />;
  }

  const Dashboard =
    WORKSPACE_DASHBOARD_BY_DEPARTMENT_ID[
      departmentId as keyof typeof WORKSPACE_DASHBOARD_BY_DEPARTMENT_ID
    ];

  if (Dashboard) {
    return <Dashboard />;
  }

  // Custom departments retain their existing module-card dashboard.
  return <ModuleCardsLanding section="department-accesses" />;
}
