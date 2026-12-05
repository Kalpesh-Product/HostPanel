import {
  createBrowserRouter,
  Navigate,
  Outlet,
  useLocation,
  useParams,
} from "react-router-dom";
import { getStoredUser } from "../lib/auth-session";
import MainLayout from "../layouts/MainLayout";
import AuthLayout from "../layouts/AuthLayout";
import LoginPage from "../pages/LoginPage/LoginPage";
import PersistLogin from "../layouts/PersistLogin";

// Import main pages
import { ReportsPage } from "../pages/Reports";
import ReportsWorkspaceDashboard from "../pages/Reports/ReportsWorkspaceDashboard";
import TeamManagementPage from "../pages/TeamManagement/TeamManagementPage";
import TeamManagementWorkspaceDashboard from "../pages/TeamManagement/TeamManagementWorkspaceDashboard";
import TeamManagementTab from "../pages/TeamManagement/TeamManagementTab";
import DepartmentSopTab from "../pages/TeamManagement/DepartmentSopTab";
import DepartmentPolicyTab from "../pages/TeamManagement/DepartmentPolicyTab";
import { CalendarPage } from "../pages/Calendar/CalendarPage";
import CalendarWorkspaceDashboard from "../pages/Calendar/CalendarWorkspaceDashboard";
import Access from "../pages/Access/Access";
import AccessProfile from "../pages/Access/AccessProfile";
import Chat from "../pages/Chat";

// Test page
import TestPage from "../pages/Test/TestPage";
import DashboardLayout from "../pages/Dashboard/DashboardLayout";
import DashboardIndex from "../pages/Dashboard/DashboardIndex";
// import Attendance from "../pages/Dashboard/Attendance/Attendance"; // OLD - moved to extra-common-modules
import { AttendancePage } from "../pages/Attendance/AttendancePage";
import AttendanceDashboard from "../pages/Attendance/AttendanceDashboard";
import FrontendDashboard from "../pages/Dashboard/FrontendDashboard/FrontendDashboard";
import { MeetingRoomsPage } from "../pages/Meetings/MeetingRoomsPage";
import MeetingRoomBookingDashboard from "../pages/Meetings/MeetingRoomBookingDashboard";
import FrontendLayout from "../pages/Dashboard/FrontendDashboard/FrontendLayout";
import FrontendData from "../pages/Dashboard/FrontendDashboard/Data/FrontendData";
import FrontendLeads from "../pages/Dashboard/FrontendDashboard/Data/FrontendLeads";
import FrontendWebsiteIssueReports from "../pages/Dashboard/FrontendDashboard/Data/FrontendWebsiteIssueReports";
import FrontendFinLayout from "../pages/Dashboard/FrontendDashboard/FrontendFinance/FrontendFinLayout";
import ThemeGrid from "../pages/Dashboard/FrontendDashboard/WebsiteBuilder/ThemeGrid";
import ViewTheme from "../pages/Dashboard/FrontendDashboard/WebsiteBuilder/ViewTheme";
import PageDemo from "../pages/Dashboard/FrontendDashboard/WebsiteBuilder/PageDemo";
import FrontendSettings from "../pages/Dashboard/FrontendDashboard/FrontendSettings/FrontendSettings";
import AssetsLayout from "../pages/Assets/AssetsLayout";
import AssetsDashboard from "../pages/Assets/AssetsDashboard";
import AssignAssets from "../pages/Assets/ManageAssets/AssignAssets";
import ManageAssets from "../pages/Assets/ManageAssets/ManageAssets";
import AssignedAssets from "../pages/Assets/ManageAssets/AssignedAssets";
import Approvals from "../pages/Assets/ManageAssets/Approvals";
import AssetReports from "../pages/Assets/Reports/AssetReports";
import AssetsCategoriesLayout from "../pages/Assets/AssetsCategory/AssetsCategoriesLayout";
import AssetsCategories from "../pages/Assets/AssetsCategory/AssetsCategories";
import AssetsSubCategories from "../pages/Assets/AssetsCategory/AssetsSubCategories";
import ListOfAssets from "../pages/Assets/AssetsCategory/ListOfAssets";
import AssetsSettings from "../pages/Assets/AssetsSettings/AssetsSettings";
import AssetsBulkUpload from "../pages/Assets/AssetsSettings/BulkUpload";
import TasksLayout from "../pages/Tasks/TasksLayout";
import TasksDashboard from "../pages/Tasks/TasksDashboard";
import MyTaskListLayout from "../pages/Tasks/My-Tasklist/MyTaskListLayout";
import DailyTasks from "../pages/Tasks/My-Tasklist/DailyTasks";
import TeamMember from "../pages/Tasks/TeamMembers/TeamMember";
import ProjectList from "../pages/Tasks/ProjectList/ProjectList";
import EditProject from "../pages/Tasks/ProjectList/EditProject";
import TaskReportLayout from "../pages/Tasks/TaskReports/TaskReportLayout";
import MyTaskReports from "../pages/Tasks/TaskReports/MyTaskReports";
import AssignedTaskReports from "../pages/Tasks/TaskReports/AssignedTaskReports";
import DepartmentTaskReports from "../pages/Tasks/TaskReports/DepartmentTaskReports";
import HREmployeeManagementPage from "../pages/HR/HREmployeeManagementPage";
import CompanyManagementWorkspaceDashboard from "../pages/HR/CompanyManagementWorkspaceDashboard";
import HRDocumentsPage from "../pages/HR/HRDocumentsPage";
import HRDocumentsWorkspaceDashboard from "../pages/HR/HRDocumentsWorkspaceDashboard";
import HRAttendanceReviewPage from "../pages/HR/HRAttendanceReviewPage";
import HRAttendanceReviewWorkspaceDashboard from "../pages/HR/HRAttendanceReviewWorkspaceDashboard";
import HREmployeeAttendanceDetailPage from "../pages/HR/HREmployeeAttendanceDetailPage";
import HRLeaveRequestsProcessingPage from "../pages/HR/HRLeaveRequestsProcessingPage";
import HRLeaveRequestsProcessingWorkspaceDashboard from "../pages/HR/HRLeaveRequestsProcessingWorkspaceDashboard";
import HRRecruitmentPage from "../pages/HR/HRRecruitmentPage";
import HRRecruitmentWorkspaceDashboard from "../pages/HR/HRRecruitmentWorkspaceDashboard";
import HRPayrollPage from "../pages/HR/HRPayrollPage";
import HRPayrollWorkspaceDashboard from "../pages/HR/HRPayrollWorkspaceDashboard";
import HRResignationManagementPage from "../pages/HR/HRResignationManagementPage";
import HRResignationManagementWorkspaceDashboard from "../pages/HR/HRResignationManagementWorkspaceDashboard";
import { ExpensesBudgetPage } from "../pages/Finance/ExpensesBudgetPage";
import ExpensesBudgetWorkspaceDashboard from "../pages/Finance/ExpensesBudgetWorkspaceDashboard";
import { FinanceBudgetReviewPage } from "../pages/Finance/FinanceBudgetReviewPage";
import { FinanceMonthExpensesPage } from "../pages/Finance/FinanceMonthExpensesPage";
import { FinanceDepartmentOverviewPage } from "../pages/Finance/FinanceDepartmentOverviewPage";
import { BillingPaymentsPage } from "../pages/Finance/BillingPaymentsPage";
import BillingPaymentsWorkspaceDashboard from "../pages/Finance/BillingPaymentsWorkspaceDashboard";
import AccountingPage from "../pages/Finance/AccountingPage";
import AccountingWorkspaceDashboard from "../pages/Finance/AccountingWorkspaceDashboard";
import LandlordPayablesPage from "../pages/Finance/LandlordPayablesPage";
import StatutoryCompliancePage from "../pages/Finance/StatutoryCompliancePage";
import CashflowPage from "../pages/Finance/CashflowPage";
import VendorsPage from "../pages/Finance/VendorsPage";
import ClientInvoicesPage from "../pages/Finance/ClientInvoicesPage";
import LandlordPayablesWorkspaceDashboard from "../pages/Finance/LandlordPayablesWorkspaceDashboard";
import StatutoryComplianceWorkspaceDashboard from "../pages/Finance/StatutoryComplianceWorkspaceDashboard";
import VendorsWorkspaceDashboard from "../pages/Finance/VendorsWorkspaceDashboard";
import ClientInvoicesWorkspaceDashboard from "../pages/Finance/ClientInvoicesWorkspaceDashboard";
import FinanceInsightsWorkspaceDashboard from "../pages/Finance/FinanceInsightsWorkspaceDashboard";
import CashflowWorkspaceDashboard from "../pages/Finance/CashflowWorkspaceDashboard";
import FinanceInsightsPage from "../pages/Finance/FinanceInsightsPage";
import VendorTable from "../components/Pages/VendorTable";
import AssetsHome from "../pages/Assets/AssetsHome";
import ManageAssetsHome from "../pages/Assets/ManageAssetsHome";
import { AssetsPage } from "../pages/Assets/AssetsPage";
import AssetsWorkspaceDashboard from "../pages/Assets/AssetsWorkspaceDashboard";
import LogPage from "../pages/LogPage";
import AccessPages from "../pages/Access/AccessPages";
import ModulePermissions from "../pages/Access/ModulePermissions";
import CreateWebsite from "../pages/Dashboard/FrontendDashboard/WebsiteBuilder/CreateWebsite";
import EditWebsite from "../pages/Dashboard/FrontendDashboard/WebsiteBuilder/EditWebsite";
import SelectWebsiteTemplate from "../pages/Dashboard/FrontendDashboard/WebsiteBuilder/SelectWebsiteTemplate";
import Websites from "../pages/Dashboard/FrontendDashboard/WebsiteBuilder/Websites";
import WebsitesLayout from "../pages/Dashboard/FrontendDashboard/WebsiteBuilder/WebsitesLayout";
import InActiveWebsites from "../pages/Dashboard/FrontendDashboard/WebsiteBuilder/InActiveWebsites";
import WebsiteBuilderTypeActions from "../pages/Dashboard/FrontendDashboard/WebsiteBuilder/WebsiteBuilderTypeActions";
import WebsiteBuilderDashboard from "../pages/Dashboard/FrontendDashboard/WebsiteBuilder/WebsiteBuilderDashboard";
import WebsiteBuilderReviews from "../pages/Dashboard/FrontendDashboard/WebsiteBuilder/WebsiteBuilderReviews";
import WebsiteBuilderCareers from "../pages/Dashboard/FrontendDashboard/WebsiteBuilder/WebsiteBuilderCareers";
import VerticalPicker from "../components/VerticalPicker";

import Companies from "../pages/Dashboard/FrontendDashboard/Companies";
import CompanyLeads from "../pages/Dashboard/FrontendDashboard/CompanyLeads";
import NomadListing from "../pages/Dashboard/FrontendDashboard/NomadListing";
import PocDetails from "../pages/Dashboard/FrontendDashboard/PocDetails";
import NomadListingsOverview from "../pages/Dashboard/FrontendDashboard/NomadListingsOverview";
import VerifyBusiness from "../pages/Dashboard/FrontendDashboard/VerifyBusiness";
import VerifyBusinessPaymentResult from "../pages/Dashboard/FrontendDashboard/VerifyBusinessPaymentResult";
import Services from "../pages/Services";
import EditNomadListing from "../pages/Dashboard/FrontendDashboard/EditNomadListing";
import ForgotPassword from "../pages/LoginPage/ForgotPassword";
import ResetPassword from "../pages/LoginPage/ResetPassword";
import RegisterPage from "../pages/LoginPage/RegisterPage";
import RegisterOtpVerification from "../pages/LoginPage/RegisterOtpVerification";
import PaymentSuccessPage from "../pages/LoginPage/PaymentSuccessPage";
import TrialSuccessPage from "../pages/LoginPage/TrialSuccessPage";
import StaffViewPage from "../pages/StaffView/StaffViewPage";
import FounderWorkspaceSelectionPage from "../pages/LoginPage/FounderWorkspaceSelectionPage";
import CompanyReviews from "../pages/Dashboard/FrontendDashboard/CompanyReviews";
import NomadsLeads from "../pages/Dashboard/FrontendDashboard/NomadsLeads";
import AllLeads from "../pages/Dashboard/FrontendDashboard/AllLeads";
import AllLeadsDashboard from "../pages/Dashboard/FrontendDashboard/AllLeadsDashboard";
import WonoNomad from "../pages/Dashboard/FrontendDashboard/WonoNomad";
import ModuleCardsLanding from "../pages/Dashboard/FrontendDashboard/ModuleCardsLanding";
import DepartmentDashboardRoute from "../pages/Dashboard/DepartmentDashboardRoute";
import AddModulesPage from "../pages/Dashboard/FrontendDashboard/AddModulesPage";
import CreateWorkspacePage from "../pages/WorkspaceSetup/CreateWorkspacePage";
import SetupModulesPage from "../pages/WorkspaceSetup/SetupModulesPage";
import FinalizeSetupPage from "../pages/WorkspaceSetup/FinalizeSetupPage";
import OrganizationPage from "../pages/Organization/OrganizationPage";
import OrganizationWorkspaceDashboard from "../pages/Organization/OrganizationWorkspaceDashboard";
import UnitSettingsPage from "../pages/UnitSettings/UnitSettingsPage";
import UnitSettingsDashboard from "../pages/UnitSettings/UnitSettingsDashboard";
import UnitBusinessHoursPage from "../pages/UnitSettings/UnitBusinessHoursPage";
import UnitFiscalYearPage from "../pages/UnitSettings/UnitFiscalYearPage";
import UnitBillingPage from "../pages/UnitSettings/UnitBillingPage";
import UnitManagementPage from "../pages/UnitSettings/UnitManagementPage";
import UnitManagementDashboard from "../pages/UnitSettings/UnitManagementDashboard";
import UnitEmployeesPage from "../pages/UnitSettings/UnitEmployeesPage";
import UnitRolesPage from "../pages/UnitSettings/UnitRolesPage";
import UnitWorkItemsPage from "../pages/UnitSettings/UnitWorkItemsPage";
import UnitDepartmentsPage from "../pages/UnitSettings/UnitDepartmentsPage";
import CustomerSupportPage from "../pages/CustomerSupport/CustomerSupportPage";
import CustomerSupportDashboard from "../pages/CustomerSupport/CustomerSupportDashboard";
import AnalyticsPage from "../pages/Analytics/AnalyticsPage";
import TenantCompaniesPage from "../pages/Sales/TenantCompanies/TenantCompaniesPage";
import TenantCompanyDetailPage from "../pages/Sales/TenantCompanies/TenantCompanyDetailPage";
import ResourcePricingPage from "../pages/Sales/ResourcePricing/Resource&Pricing";
import ResourcePricingDashboard from "../pages/Sales/ResourcePricing/ResourcePricingDashboard";
import CafeManagementPage from "../pages/Sales/CafeManagement/CafeManagementPage";
import CafeManagementDashboard from "../pages/Sales/CafeManagement/CafeManagementDashboard";
import CafeOrdersDashboard from "../pages/Sales/CafeOrders/CafeOrdersDashboard";
import CafeOrdersPage from "../pages/Sales/CafeOrders/CafeOrdersPage";
import CoLivingRoomBookingDashboard from "../pages/RoomStays/CoLivingRoomBookingDashboard";
import HostelBookingDashboard from "../pages/RoomStays/HostelBookingDashboard";
import RoomStayBookingPage from "../pages/RoomStays/RoomStayBookingPage";
import RoomManagementPage from "../pages/RoomManagement/RoomManagementPage";
import RoomStayManagementDashboard from "../pages/RoomManagement/RoomStayManagementDashboard";
import hostelBannerImage from "../assets/hostel-banner.jpg";
import coLivingBannerImage from "../assets/co-living-banner.jpg";
import CoworkingManagementPage from "../pages/CoworkingManagement/CoworkingManagementPage";
import MeetingRoomManagementPage from "../pages/MeetingRoomManagement/MeetingRoomManagementPage";
import LeadsManagementPage from "../pages/Sales/LeadsManagement/LeadsManagementPage";
import LeadsManagementDashboard from "../pages/Sales/LeadsManagement/LeadsManagementDashboard";
import SalesArchitecturePage from "../pages/Sales/SalesArchitecture/SalesArchitecturePage";
import SalesArchitectureWorkspaceDashboard from "../pages/Sales/SalesArchitecture/SalesArchitectureWorkspaceDashboard";
import VirtualOfficesPage from "../pages/Sales/VirtualOffices/VirtualOfficesPage";
import VirtualOfficesDashboard from "../pages/Sales/VirtualOffices/VirtualOfficesDashboard";
import VirtualOfficeDetailPage from "../pages/Sales/VirtualOffices/VirtualOfficeDetailPage";
import AdministrationTenantCompaniesPage from "../pages/Administration/TenantCompanies/TenantCompaniesPage";
import TenantCompaniesWorkspaceDashboard from "../pages/Administration/TenantCompanies/TenantCompaniesWorkspaceDashboard";
import AdministrationTenantCompanyDetailPage from "../pages/Administration/TenantCompanies/TenantCompanyDetailPage";
import AdministrationBookingsPage from "../pages/Administration/Bookings/BookingsPage";
import BookingsDashboard from "../pages/Administration/Bookings/BookingsDashboard";
import VerticalRoomBookingsPage from "../pages/Administration/Bookings/VerticalRoomBookingsPage";
import CafeBookingsPage from "../pages/Administration/Bookings/CafeBookingsPage";
import AllBookingHistoryPage from "../pages/Administration/Bookings/AllBookingHistoryPage";
import AdministrationResourceManagementPage from "../pages/Administration/ResourceManagement/ResourceManagementPage";
import ResourceManagementWorkspaceDashboard from "../pages/Administration/ResourceManagement/ResourceManagementWorkspaceDashboard";
import AdministrationHousekeepingPage from "../pages/Administration/HouseKeeping/HousekeepingPage";
import HousekeepingDashboard from "../pages/Administration/HouseKeeping/HousekeepingDashboard";
import RepairLogsPage from "../pages/Maintenance/RepairLogsPage";
import RepairLogsWorkspaceDashboard from "../pages/Maintenance/RepairLogsWorkspaceDashboard";
import AMCMaintenanceSchedulerPage from "../pages/Maintenance/AMCMaintenanceSchedulerPage";
import AMCMaintenanceSchedulerWorkspaceDashboard from "../pages/Maintenance/AMCMaintenanceSchedulerWorkspaceDashboard";
import ITRepairLogsPage from "../pages/IT/ITRepairLogsPage";
import ITRepairLogsWorkspaceDashboard from "../pages/IT/ITRepairLogsWorkspaceDashboard";
import SystemAccessManagementPage from "../pages/IT/SystemAccessManagementPage";
import { TicketsPage } from "../pages/Tickets/TicketsPage";
import TicketsWorkspaceDashboard from "../pages/Tickets/TicketsWorkspaceDashboard";
import PrintoutsPage from "../pages/Printouts/PrintoutsPage";
import PrintoutsDashboard from "../pages/Printouts/PrintoutsDashboard";
import PrintoutManagementPage from "../pages/Administration/Printouts/PrintoutManagementPage";
import PrintoutManagementDashboard from "../pages/Administration/Printouts/PrintoutManagementDashboard";
import TenantDashboardPage from "../pages/tenant/TenantDashboardPage";
import TenantMeetingRoomBookingPage from "../pages/tenant/TenantMeetingRoomBookingPage";
import TenantPrintoutsPage from "../pages/tenant/TenantPrintoutsPage";
import TenantBookingHistoryPage from "../pages/tenant/TenantBookingHistoryPage";
import TenantBuyCreditsPage from "../pages/tenant/TenantBuyCreditsPage";
import TenantRentPaymentsPage from "../pages/tenant/TenantRentPaymentsPage";
import TenantTicketsPage from "../pages/tenant/TenantTicketsPage";
import { InventoryPage } from "../pages/Inventory/InventoryPage";
import InventoryWorkspaceDashboard from "../pages/Inventory/InventoryWorkspaceDashboard";
import { DepartmentInventoryPage } from "../pages/Inventory/DepartmentInventoryPage";
import { FinancePage } from "../pages/Finance/FinancePage";
import { DepartmentFinancePageV2 } from "../pages/Finance/DepartmentFinancePageV2";
import FinanceManagementWorkspaceDashboard, {
  isFounderFinanceRole,
} from "../pages/Finance/FinanceManagementWorkspaceDashboard";
import { DepartmentMonthExpensesPage } from "../pages/Finance/DepartmentMonthExpensesPage";
import { TasksPage } from "../pages/Tasks/TasksPage";
import TasksWorkspaceDashboard from "../pages/Tasks/TasksWorkspaceDashboard";
import { LeaveRequestsPage } from "../pages/LeaveRequests/LeaveRequestsPage";
import LeaveRequestsDashboard from "../pages/LeaveRequests/LeaveRequestsDashboard";

// Missing imports - added to fix ESLint errors
import EditTemplate from "../pages/Dashboard/FrontendDashboard/WebsiteBuilder/EditTemplate";
import DepartmentAssetCommon from "../components/Pages/DepartmentAssetCommon";
import MonthlyInvoiceCommon from "../components/Pages/MonthlyInvoiceCommon";
import Vendor from "../components/Vendor";
import ViewVendor from "../components/vendor/ViewVendor";
import PaymentScheduleCommon from "../components/Pages/PaymentScheduleCommon";
import Reimbursement from "../components/Pages/Reimbursement";
import BudgetPage from "../components/Pages/BudgetPage";
import SopUpload from "../components/Pages/SopUpload";
import PolicyUpload from "../components/Pages/PolicyUpload";
import AccessGrant from "../pages/Profile/AccessGrant";
import AccessGrantsDashboard from "../pages/Profile/AccessGrantsDashboard";
import ProfileLayout from "../pages/Profile/ProfileLayout";
import ProfileDashboard from "../pages/Profile/ProfileDashboard";
import UserDetails from "../pages/Profile/UserDetails";
import CompanyProfile from "../pages/Profile/CompanyProfile";
import CompanyProfileAccessGuard from "../pages/Profile/CompanyProfileAccessGuard";
import PlanBillingTab from "../pages/Profile/PlanBillingTab";
import PlanBillingWorkspaceDashboard from "../pages/Profile/PlanBillingWorkspaceDashboard";
import ChangePassword from "../pages/Profile/ChangePassword";
import { AssignedAssetsTab } from "../pages/Profile/AssignedAssetsTab";
import { PayslipsTab } from "../pages/Profile/PayslipsTab";
import { ResignationRequestWorkflowTab as ResignationRequestTab } from "../pages/Profile/ResignationRequestWorkflowTab";
import PerformanceLayout from "../pages/Performance/PerformanceLayout";
import PerformanceHome from "../pages/Performance/PerformanceHome";
import DepartmentPerformanceLayout from "../pages/Performance/DepartmentPerformanceLayout";
import PerformanceKra from "../pages/Performance/DepartmentDetails/PerformanceKra";
import PerformanceMonthly from "../pages/Performance/DepartmentDetails/PerformanceMonthly";
import PerformanceAnnual from "../pages/Performance/DepartmentDetails/PerformanceAnnual";
import DepartmentTasksLayout from "../pages/Tasks/DepartmentTasks/DepartmentTasksLayout";
import DepartmentTasks from "../pages/Tasks/DepartmentTasks/DepartmentTasks";
import TasksDepartmentLayout from "../pages/Tasks/DepartmentTasks/TasksDepartmentLayout";
import TasksViewDepartment from "../pages/Tasks/DepartmentTasks/TasksViewDepartment";
import VisitorLayout from "../pages/Visitors/VisitorLayout";
import VisitorManagement from "../pages/Visitors/VisitorManagement";
import VisitorsWorkspaceDashboard from "../pages/Visitors/VisitorsWorkspaceDashboard";
import AddVisitor from "../pages/Visitors/Forms/AddVisitor";
import AddClient from "../pages/Visitors/Forms/AddClient";
import ManageVisitorLayout from "../pages/Visitors/ManageVisitorLayout";
import ManageVisitors from "../pages/Visitors/ManageVisitors";
import ExternalClients from "../pages/Visitors/ExternalClients";
import VisitorTeamMembers from "../pages/Visitors/VisitorTeamMembers";
import VisitorReports from "../pages/Visitors/VisitorReports";
import VisitorReviews from "../pages/Visitors/VisitorReviews";
import VisitorSettings from "../pages/Visitors/VisitorSettings/VisitorSettings";
import VisitorBulkUpload from "../pages/Visitors/VisitorSettings/VisitorBulkUpload";
import Unauthorized from "../pages/Unauthorized";
import NotFoundPage from "../pages/NotFoundPage";

// Placeholder for DepartmentWiseBulkUpload (does not exist yet)
const DepartmentWiseBulkUpload = () => (
  <div>DepartmentWiseBulkUpload - Coming Soon</div>
);

const FINANCE_MANAGEMENT_PATH = "/extra-common-modules/finance-management";

type FinanceManagementPage =
  | "approvals"
  | "overview"
  | "projected"
  | "extra"
  | "history";

function isFounderFinancePage(
  page: FinanceManagementPage,
): page is "approvals" | "overview" {
  return page === "approvals" || page === "overview";
}

function FinanceManagementSubRoute({
  modulePage,
}: {
  modulePage: FinanceManagementPage;
}) {
  const user = getStoredUser();
  const role = String(
    user?.workspaceMembership?.role ||
      user?.role ||
      user?.designation ||
      "",
  );
  const founder = isFounderFinanceRole(role);

  if (isFounderFinancePage(modulePage)) {
    return founder ? (
      <FinancePage modulePage={modulePage} />
    ) : (
      <Navigate to={`${FINANCE_MANAGEMENT_PATH}/projected`} replace />
    );
  }
  return founder ? (
    <Navigate to={`${FINANCE_MANAGEMENT_PATH}/overview`} replace />
  ) : (
    <DepartmentFinancePageV2 modulePage={modulePage} />
  );
}

function FinanceRoute() {
  return <FinanceManagementWorkspaceDashboard />;
}

function VerticalPickerRoute() {
  const location = useLocation();
  const workspaceId =
    new URLSearchParams(location.search).get("workspaceId") || "";
  return <VerticalPicker workspaceId={workspaceId} />;
}

// Redirects a legacy URL to its new home, substituting any :param segments
// from the old route (e.g. "/key-apps/nomad-listings/:listingId").
function ParamRedirect({ to }: { to: string }) {
  const params = useParams();
  const resolved = to.replace(/:([A-Za-z0-9_]+)/g, (_match, key) =>
    encodeURIComponent(params[key] ?? ""),
  );
  return <Navigate to={resolved} replace />;
}

// Redirects a legacy URL tree (matched via a trailing "/*") to the same
// sub-path under its new parent, e.g.
// "/company-settings/website-builder/dynamic/leads" -> "/key-apps/website-builder/dynamic/leads".
function ParamWildcardRedirect({ to }: { to: string }) {
  const params = useParams();
  const rest = params["*"] ? `/${params["*"]}` : "";
  return <Navigate to={`${to}${rest}`} replace />;
}

// The old generic "/module-sections/:sectionId(/:departmentId)" routes now
// redirect to the section's new top-level URL for the sections that moved;
// sections that didn't move (add-ons, profile, general, tenant-portal) keep
// rendering the landing page directly, unchanged.
const MOVED_SECTION_URL_PREFIX: Record<string, string> = {
  "department-accesses": "/department-accesses",
  "key-apps": "/key-apps",
  "common-modules": "/common-modules",
  "extra-common-modules": "/extra-common-modules",
  "founder-core-modules": "/core-modules",
};

function ModuleSectionRedirect() {
  const { sectionId, departmentId } = useParams();
  const prefix = sectionId ? MOVED_SECTION_URL_PREFIX[sectionId] : undefined;
  if (prefix) {
    return (
      <Navigate
        to={departmentId ? `${prefix}/${departmentId}` : prefix}
        replace
      />
    );
  }
  return <ModuleCardsLanding />;
}

export const routes = createBrowserRouter([
  {
    path: "/",
    element: <LoginPage />,
  },
  {
    path: "/forgot-password",
    element: <ForgotPassword />,
  },
  {
    path: "/forgot-password/verify",
    element: <RegisterOtpVerification />,
  },
  {
    path: "/forgot-password/reset",
    element: <ResetPassword />,
  },
  {
    path: "/reset-password/:token",
    element: <ResetPassword />,
  },
  {
    path: "/register/:token",
    element: <RegisterPage />,
  },
  {
    path: "/register",
    element: <RegisterPage />,
  },
  {
    path: "/register/:token/verify",
    element: <RegisterOtpVerification />,
  },
  {
    path: "/register/verify",
    element: <RegisterOtpVerification />,
  },
  {
    path: "/select-workspace",
    element: <FounderWorkspaceSelectionPage />,
  },
  {
    // Public — Stripe redirects a first-time payer here before they have an account.
    path: "/payment-success",
    element: <PaymentSuccessPage />,
  },
  {
    // Public, same reasoning as /payment-success — Stripe's startTrialCheckout
    // success_url redirects here.
    path: "/trial-success",
    element: <TrialSuccessPage />,
  },
  {
    path: "/signup/:token",
    element: <RegisterPage />,
  },
  {
    path: "/signup/:token/verify",
    element: <RegisterOtpVerification />,
  },
  {
    path: "/staff-view/:token",
    element: <StaffViewPage />,
  },
  {
    path: "/website-preview",
    element: <PageDemo />,
  },
  {
    path: "/website-preview/*",
    element: <PageDemo />,
  },

  {
    element: <PersistLogin />,
    children: [
      {
        element: <AuthLayout />,
        children: [
          {
            path: "/create-workspace",
            element: <CreateWorkspacePage />,
          },
          {
            path: "/create-workspace/modules",
            element: <SetupModulesPage />,
          },
          {
            path: "/create-workspace/finalize",
            element: <FinalizeSetupPage />,
          },
          {
            path: "/",
            // path: "/host",
            element: <MainLayout />,
            children: [
              {
                path: "dashboard",
                element: <DashboardLayout />,
                children: [
                  {
                    index: true, // login lands here
                    element: <DashboardIndex />,
                  },
                  // {
                  //   path: "attendance",
                  //   element: <Attendance />, // OLD - moved to extra-common-modules
                  // },
                  {
                    path: "nomad-listings",
                    element: <NomadListingsOverview />,
                  },
                  {
                    path: "nomad-listings/add",
                    element: <NomadListing />,
                  },
                  {
                    path: "nomad-listings/:listingId",
                    element: <EditNomadListing />,
                  },
                  {
                    path: "website-builder",
                    element: <FrontendLayout />,
                    children: [
                      {
                        index: true,
                        element: <WebsiteBuilderDashboard />,
                      },
                      { path: "select-theme", element: <ThemeGrid /> },
                      { path: "view-theme", element: <ViewTheme /> },
                      { path: "leads", element: <CompanyLeads /> },
                      { path: "live-demo", element: <PageDemo /> },
                      { path: "edit-website", element: <EditWebsite /> }, // no param
                      {
                        path: "edit-website/:website",
                        element: <EditWebsite />,
                      }, // with param
                      {
                        path: "dynamic",
                        element: <WebsiteBuilderTypeActions type="dynamic" />,
                      },
                      {
                        path: "dynamic/select-template",
                        element: <SelectWebsiteTemplate />,
                      },
                      {
                        path: "dynamic/create-website",
                        element: <CreateWebsite />,
                      },
                      { path: "dynamic/leads", element: <CompanyLeads /> },
                      {
                        path: "dynamic/reviews",
                        element: <WebsiteBuilderReviews />,
                      },
                      {
                        path: "dynamic/careers",
                        element: <WebsiteBuilderCareers />,
                      },
                      // Dynamic-only mode:
                      // { path: "static", element: <WebsiteBuilderTypeActions type="static" /> },
                      // { path: "static/select-vertical", element: <VerticalPickerRoute /> },
                      // { path: "static/create-website", element: <CreateWebsite /> },
                      // { path: "static/leads", element: <CompanyLeads /> },
                      {
                        path: "edit-website/:website",
                        element: <EditWebsite />,
                      },

                      {
                        path: "edit-theme/:templateName/:pageName",
                        element: <EditTemplate />,
                      },
                      {
                        path: "data",
                        element: <FrontendData />,
                        children: [
                          {
                            index: true,
                            path: "leads",
                            element: <FrontendLeads />,
                          },
                          {
                            path: "asset-list",
                            element: <DepartmentAssetCommon />,
                          },
                          {
                            path: "website-issue-reports",
                            element: <FrontendWebsiteIssueReports />,
                          },
                          {
                            path: "monthly-invoice-reports",
                            element: <MonthlyInvoiceCommon />,
                          },
                          { path: "vendor", element: <VendorTable /> },
                          {
                            path: "vendor/vendor-onboard",
                            element: <Vendor />,
                          },
                          { path: "vendor/:id", element: <ViewVendor /> },
                        ],
                      },
                      {
                        path: "settings",
                        element: <FrontendSettings />,
                        children: [
                          {
                            path: "bulk-upload",
                            element: <DepartmentWiseBulkUpload />,
                          },
                          { path: "sops", element: <SopUpload /> },
                          { path: "policies", element: <PolicyUpload /> },
                        ],
                      },
                      {
                        path: "finance",
                        element: <FrontendFinLayout />,
                        children: [
                          { path: "budget", element: <BudgetPage /> },
                          {
                            path: "payment-schedule",
                            element: <PaymentScheduleCommon />,
                          },
                          { path: "voucher", element: <Reimbursement /> },
                        ],
                      },
                    ],
                  },
                  {
                    path: "poc-details",
                    element: <PocDetails />,
                  },
                  {
                    path: "tenant",
                    children: [
                      { index: true, element: <TenantDashboardPage /> },
                      {
                        path: "meeting-room-booking",
                        element: <TenantMeetingRoomBookingPage />,
                      },
                      { path: "printouts", element: <TenantPrintoutsPage /> },
                      {
                        path: "booking-history",
                        element: <TenantBookingHistoryPage />,
                      },
                      {
                        path: "buy-credits",
                        element: <TenantBuyCreditsPage />,
                      },
                      {
                        path: "rent-payments",
                        element: <TenantRentPaymentsPage />,
                      },
                      { path: "tickets", element: <TenantTicketsPage /> },
                      {
                        path: "profile",
                        element: <Navigate to="/profile/my-profile" replace />,
                      },
                    ],
                  },
                ],
              },

              {
                path: "company-reviews",
                element: <CompanyReviews />,
              },

              // Legacy "/company-settings/*" URLs — kept working via redirects
              // below. The real pages now live under /key-apps, /core-modules,
              // and /common-modules, matching the breadcrumb hierarchy.
              {
                path: "company-settings/wono-nomad",
                element: <Navigate to="/key-apps/wono-nomad" replace />,
              },
              {
                path: "company-settings/all-leads",
                element: <Navigate to="/key-apps/all-leads" replace />,
              },
              {
                path: "company-settings/nomad-listings",
                element: <Navigate to="/key-apps/nomad-listings" replace />,
              },
              {
                path: "company-settings/nomad-listings/add",
                element: <Navigate to="/key-apps/nomad-listings/add" replace />,
              },
              {
                path: "company-settings/nomad-listings/:listingId",
                element: (
                  <ParamRedirect to="/key-apps/nomad-listings/:listingId" />
                ),
              },
              {
                path: "company-settings/reviews",
                element: <Navigate to="/key-apps/reviews" replace />,
              },
              {
                path: "company-settings/nomads-leads",
                element: <Navigate to="/key-apps/nomads-leads" replace />,
              },
              {
                path: "company-settings/poc-details",
                element: <Navigate to="/key-apps/poc-details" replace />,
              },
              {
                path: "company-settings/website-builder/*",
                element: (
                  <ParamWildcardRedirect to="/key-apps/website-builder" />
                ),
              },
              {
                path: "company-settings/website-builder",
                element: <Navigate to="/key-apps/website-builder" replace />,
              },
              {
                path: "company-settings/organization-management",
                element: (
                  <Navigate
                    to="/core-modules/organization-management"
                    replace
                  />
                ),
              },
              {
                path: "company-settings/access-grants",
                element: <Navigate to="/core-modules/access-grants" replace />,
              },
              {
                path: "company-settings/workspace-settings",
                element: (
                  <Navigate to="/core-modules/workspace-settings" replace />
                ),
              },
              {
                path: "company-settings/workspace-management",
                element: (
                  <Navigate to="/core-modules/workspace-management" replace />
                ),
              },
              {
                path: "company-settings/analytics",
                element: <Navigate to="/core-modules/analytics" replace />,
              },
              {
                path: "company-settings/customer-support",
                element: (
                  <Navigate to="/common-modules/customer-support" replace />
                ),
              },
              {
                path: "company-settings",
                element: <Navigate to="/key-apps" replace />,
              },

              // Key Apps
              {
                path: "key-apps",
                element: <ModuleCardsLanding section="key-apps" />,
              },
              {
                path: "key-apps/wono-nomad",
                element: <WonoNomad />,
              },
              {
                path: "key-apps/verify-business",
                element: <VerifyBusiness />,
              },
              {
                path: "key-apps/verify-business/payment-result",
                element: <VerifyBusinessPaymentResult />,
              },
              {
                path: "key-apps/all-leads",
                element: <AllLeadsDashboard />,
              },
              {
                path: "key-apps/all-leads/list",
                element: <AllLeads />,
              },
              {
                path: "key-apps/nomad-listings",
                element: <NomadListingsOverview />,
              },
              {
                path: "key-apps/nomad-listings/add",
                element: <NomadListing />,
              },
              {
                path: "key-apps/nomad-listings/:listingId",
                element: <EditNomadListing />,
              },
              {
                path: "key-apps/reviews",
                element: <CompanyReviews />,
              },
              {
                path: "key-apps/nomads-leads",
                element: <NomadsLeads />,
              },
              {
                path: "key-apps/poc-details",
                element: <PocDetails />,
              },
              {
                path: "key-apps/website-builder",
                element: <FrontendLayout />,
                children: [
                  {
                    index: true,
                    element: <WebsiteBuilderDashboard />,
                  },
                  { path: "select-theme", element: <ThemeGrid /> },
                  { path: "view-theme", element: <ViewTheme /> },
                  { path: "leads", element: <CompanyLeads /> },
                  { path: "live-demo", element: <PageDemo /> },
                  { path: "edit-website", element: <EditWebsite /> }, // no param
                  {
                    path: "edit-website/:website",
                    element: <EditWebsite />,
                  }, // with param
                  {
                    path: "dynamic",
                    element: <WebsiteBuilderTypeActions type="dynamic" />,
                  },
                  {
                    path: "dynamic/select-template",
                    element: <SelectWebsiteTemplate />,
                  },
                  {
                    path: "dynamic/create-website",
                    element: <CreateWebsite />,
                  },
                  { path: "dynamic/leads", element: <CompanyLeads /> },
                  {
                    path: "dynamic/reviews",
                    element: <WebsiteBuilderReviews />,
                  },
                  {
                    path: "dynamic/careers",
                    element: <WebsiteBuilderCareers />,
                  },
                  // Dynamic-only mode:
                  // { path: "static", element: <WebsiteBuilderTypeActions type="static" /> },
                  // { path: "static/select-vertical", element: <VerticalPickerRoute /> },
                  // { path: "static/create-website", element: <CreateWebsite /> },
                  // { path: "static/leads", element: <CompanyLeads /> },
                  {
                    path: "edit-theme/:templateName/:pageName",
                    element: <EditTemplate />,
                  },
                  {
                    path: "data",
                    element: <FrontendData />,
                    children: [
                      {
                        index: true,
                        path: "leads",
                        element: <FrontendLeads />,
                      },
                      {
                        path: "asset-list",
                        element: <DepartmentAssetCommon />,
                      },
                      {
                        path: "website-issue-reports",
                        element: <FrontendWebsiteIssueReports />,
                      },
                      {
                        path: "monthly-invoice-reports",
                        element: <MonthlyInvoiceCommon />,
                      },
                      { path: "vendor", element: <VendorTable /> },
                      {
                        path: "vendor/vendor-onboard",
                        element: <Vendor />,
                      },
                      { path: "vendor/:id", element: <ViewVendor /> },
                    ],
                  },
                  {
                    path: "settings",
                    element: <FrontendSettings />,
                    children: [
                      {
                        path: "bulk-upload",
                        element: <DepartmentWiseBulkUpload />,
                      },
                      { path: "sops", element: <SopUpload /> },
                      { path: "policies", element: <PolicyUpload /> },
                    ],
                  },
                  {
                    path: "finance",
                    element: <FrontendFinLayout />,
                    children: [
                      { path: "budget", element: <BudgetPage /> },
                      {
                        path: "payment-schedule",
                        element: <PaymentScheduleCommon />,
                      },
                      { path: "voucher", element: <Reimbursement /> },
                    ],
                  },
                ],
              },

              {
                path: "add-modules",
                element: <AddModulesPage />,
              },

              // Core Modules
              {
                path: "core-modules",
                element: <ModuleCardsLanding section="founder-core-modules" />,
              },
              {
                path: "core-modules/organization-management",
                element: <OrganizationWorkspaceDashboard />,
              },
              {
                path: "core-modules/organization-management/list",
                element: <OrganizationPage />,
              },
              {
                path: "core-modules/organization-management/users",
                element: <OrganizationPage modulePage="users" />,
              },
              {
                path: "core-modules/organization-management/departments",
                element: <OrganizationPage modulePage="departments" />,
              },
              {
                path: "core-modules/access-grants",
                element: <AccessGrantsDashboard />,
              },
              {
                path: "core-modules/access-grants/list",
                element: <AccessGrant />,
              },
              {
                path: "core-modules/workspace-settings",
                element: <UnitSettingsDashboard />,
              },
              {
                path: "core-modules/workspace-settings/list",
                element: <UnitSettingsPage />,
              },
              {
                path: "core-modules/workspace-settings/business-hours",
                element: <UnitBusinessHoursPage />,
              },
              {
                path: "core-modules/workspace-settings/fiscal-year",
                element: <UnitFiscalYearPage />,
              },
              {
                path: "core-modules/workspace-settings/billing",
                element: <UnitBillingPage />,
              },
              {
                path: "core-modules/workspace-management",
                element: <UnitManagementDashboard />,
              },
              {
                path: "core-modules/workspace-management/list",
                element: <UnitManagementPage />,
              },
              {
                path: "core-modules/workspace-management/employees",
                element: <UnitEmployeesPage />,
              },
              {
                path: "core-modules/workspace-management/roles",
                element: <UnitRolesPage />,
              },
              {
                path: "core-modules/workspace-management/work-items",
                element: <UnitWorkItemsPage />,
              },
              {
                path: "core-modules/workspace-management/departments",
                element: <UnitDepartmentsPage />,
              },
              {
                path: "core-modules/analytics",
                element: <AnalyticsPage />,
              },

              // Common Modules
              {
                path: "common-modules",
                element: <ModuleCardsLanding section="common-modules" />,
              },
              {
                path: "common-modules/customer-support",
                element: <CustomerSupportDashboard />,
              },
              {
                path: "common-modules/customer-support/list",
                element: <CustomerSupportPage />,
              },
              {
                path: "common-modules/customer-support/raised",
                element: <CustomerSupportPage modulePage="raised" />,
              },
              {
                path: "common-modules/customer-support/resolved",
                element: <CustomerSupportPage modulePage="resolved" />,
              },
              {
                path: "common-modules/attendance",
                element: <AttendanceDashboard />,
              },
              {
                path: "common-modules/attendance/manage",
                element: <AttendancePage />,
              },
              {
                path: "common-modules/attendance/my-attendance",
                element: <AttendancePage />,
              },
              {
                path: "common-modules/attendance/team-attendance",
                element: <AttendancePage />,
              },
              {
                path: "common-modules/attendance/corrections",
                element: <AttendancePage />,
              },
              {
                path: "common-modules/tickets",
                element: <TicketsWorkspaceDashboard />,
              },
              {
                path: "common-modules/tickets/list",
                element: <TicketsPage />,
              },
              {
                path: "common-modules/leave-requests",
                element: <LeaveRequestsDashboard />,
              },
              {
                path: "common-modules/leave-requests/manage",
                element: <LeaveRequestsPage />,
              },
              {
                path: "common-modules/leave-requests/my-leaves",
                element: <LeaveRequestsPage />,
              },
              {
                path: "common-modules/leave-requests/approval-queue",
                element: <LeaveRequestsPage />,
              },
              {
                path: "common-modules/leave-requests/assigned-department-leaves",
                element: <LeaveRequestsPage />,
              },
              {
                path: "common-modules/leave-requests/company-leaves",
                element: <LeaveRequestsPage />,
              },
              {
                path: "common-modules/meeting-room-booking",
                element: <MeetingRoomBookingDashboard />,
              },
              {
                path: "common-modules/meeting-room-booking/list",
                element: <MeetingRoomsPage />,
              },
              {
                path: "common-modules/printouts",
                element: <PrintoutsDashboard />,
              },
              {
                path: "common-modules/printouts/list",
                element: <PrintoutsPage />,
              },
              {
                path: "common-modules/calendar",
                element: <CalendarWorkspaceDashboard />,
              },
              {
                path: "common-modules/calendar/manage",
                element: <CalendarPage />,
              },
              {
                path: "key-apps/cafe-management",
                element: <CafeManagementDashboard />,
              },
              {
                path: "key-apps/cafe-management/dashboard",
                element: <CafeManagementPage />,
              },
              {
                path: "key-apps/cafe-management/reservations",
                element: <CafeManagementPage lockedTabs={["reservations"]} />,
              },
              {
                path: "key-apps/cafe-management/orders",
                element: <CafeManagementPage lockedTabs={["orders"]} />,
              },
              {
                path: "key-apps/cafe-management/tables-menu",
                element: <CafeManagementPage lockedTabs={["tables", "menu"]} />,
              },
              {
                path: "key-apps/cafe-management/order-history",
                element: <CafeManagementPage lockedTabs={["history"]} />,
              },
              {
                path: "key-apps/cafe-management/reports-settings",
                element: (
                  <CafeManagementPage lockedTabs={["reports", "settings"]} />
                ),
              },
              {
                path: "key-apps/hostel-management",
                element: (
                  <RoomStayManagementDashboard
                    roomType="Dorm"
                    title="Hostel Management"
                    noun="Dorm"
                    bannerImage={hostelBannerImage}
                    description="Live bed availability, guest movement, occupancy, collections, and revenue across every dorm."
                    tags={["Dorms", "Beds", "Guests", "Revenue"]}
                    managementRoute="/key-apps/hostel-management/dashboard"
                    bookingRoute="/common-modules/hostel-booking"
                    resourcePricingRoute="/key-apps/hostel-management/resource-pricing"
                  />
                ),
              },
              {
                path: "key-apps/hostel-management/dashboard",
                element: (
                  <RoomManagementPage
                    roomType="Dorm"
                    title="Hostel Management"
                    noun="Dorm"
                  />
                ),
              },
              {
                path: "key-apps/hostel-management/resource-pricing",
                element: <ResourcePricingPage allowedCategories={["dorm"]} />,
              },
              {
                path: "key-apps/co-living-management",
                element: (
                  <RoomStayManagementDashboard
                    roomType="Room"
                    title="Co-living Management"
                    noun="Room"
                    bannerImage={coLivingBannerImage}
                    description="Live room availability, resident movement, occupancy, collections, and revenue across every co-living room."
                    tags={["Rooms", "Keys", "Residents", "Revenue"]}
                    managementRoute="/key-apps/co-living-management/dashboard"
                    bookingRoute="/common-modules/room-booking"
                    resourcePricingRoute="/key-apps/co-living-management/resource-pricing"
                  />
                ),
              },
              {
                path: "key-apps/co-living-management/dashboard",
                element: (
                  <RoomManagementPage
                    roomType="Room"
                    title="Reservations & Reports "
                    noun="Room"
                  />
                ),
              },
              {
                path: "key-apps/co-living-management/resource-pricing",
                element: <ResourcePricingPage allowedCategories={["room"]} />,
              },
              {
                path: "key-apps/co-working-management",
                element: <CoworkingManagementPage />,
              },
              {
                path: "key-apps/co-working-management/resource-pricing",
                element: (
                  <ResourcePricingPage
                    allowedCategories={[
                      "open_desk",
                      "cabin_desk",
                      "virtual_office",
                    ]}
                  />
                ),
              },
              {
                path: "key-apps/meeting-room-management",
                element: <MeetingRoomManagementPage />,
              },
              {
                path: "key-apps/meeting-room-management/resource-pricing",
                element: (
                  <ResourcePricingPage
                    allowedCategories={["meeting_room", "conference_room"]}
                  />
                ),
              },
              {
                path: "common-modules/cafe-orders",
                element: <CafeOrdersDashboard />,
              },
              {
                path: "common-modules/cafe-orders/list",
                element: <CafeOrdersPage />,
              },
              {
                path: "common-modules/hostel-booking",
                element: <HostelBookingDashboard />,
              },
              {
                path: "common-modules/hostel-booking/list",
                element: (
                  <RoomStayBookingPage
                    roomType="Dorm"
                    title="Hostel Booking"
                    noun="Dorm"
                  />
                ),
              },
              {
                path: "common-modules/room-booking",
                element: <CoLivingRoomBookingDashboard />,
              },
              {
                path: "common-modules/room-booking/list",
                element: (
                  <RoomStayBookingPage
                    roomType="Room"
                    title="Co-living Room Booking"
                    noun="Room"
                  />
                ),
              },
              {
                path: "common-modules/tasks",
                element: <TasksWorkspaceDashboard />,
              },
              {
                path: "common-modules/tasks/company-tasks",
                element: <TasksPage />,
              },
              {
                path: "common-modules/tasks/my-tasks",
                element: <TasksPage />,
              },
              {
                path: "common-modules/tasks/my-assigned-tasks",
                element: <TasksPage />,
              },
              {
                path: "common-modules/tasks/assigned-department-tasks",
                element: <TasksPage />,
              },
              {
                path: "common-modules/tasks/department-tasks",
                element: <TasksPage />,
              },
              {
                path: "extra-common-modules/attendance",
                element: <Navigate to="/common-modules/attendance" replace />,
              },
              {
                path: "extra-common-modules/tasks",
                element: <Navigate to="/common-modules/tasks" replace />,
              },
              {
                path: "leave-requests",
                element: (
                  <Navigate to="/common-modules/leave-requests" replace />
                ),
              },
              {
                path: "tickets",
                element: <Navigate to="/common-modules/tickets" replace />,
              },
              {
                path: "calendar",
                element: <Navigate to="/common-modules/calendar" replace />,
              },
              {
                path: "meetings/meeting-rooms",
                element: (
                  <Navigate to="/common-modules/meeting-room-booking" replace />
                ),
              },

              // Extra Common Modules
              {
                path: "extra-common-modules",
                element: <ModuleCardsLanding section="extra-common-modules" />,
              },
              {
                path: "extra-common-modules/assets",
                element: <AssetsWorkspaceDashboard />,
              },
              {
                path: "extra-common-modules/assets/overall-assets",
                element: <AssetsPage />,
              },
              {
                path: "extra-common-modules/assets/asset-requests",
                element: <AssetsPage />,
              },
              {
                path: "extra-common-modules/inventory",
                element: <InventoryWorkspaceDashboard />,
              },
              {
                path: "extra-common-modules/inventory/manage",
                element: <InventoryPage />,
              },
              {
                path: "extra-common-modules/department-inventory",
                element: <DepartmentInventoryPage />,
              },
              {
                path: "extra-common-modules/finance-management",
                element: <FinanceRoute />,
              },
              {
                path: "extra-common-modules/finance-management/list",
                element: (
                  <Navigate to="/extra-common-modules/finance-management" replace />
                ),
              },
              {
                path: "extra-common-modules/finance-management/approvals",
                element: <FinanceManagementSubRoute modulePage="approvals" />,
              },
              {
                path: "extra-common-modules/finance-management/overview",
                element: <FinanceManagementSubRoute modulePage="overview" />,
              },
              {
                path: "extra-common-modules/finance-management/projected",
                element: <FinanceManagementSubRoute modulePage="projected" />,
              },
              {
                path: "extra-common-modules/finance-management/extra",
                element: <FinanceManagementSubRoute modulePage="extra" />,
              },
              {
                path: "extra-common-modules/finance-management/history",
                element: <FinanceManagementSubRoute modulePage="history" />,
              },
              {
                path: "extra-common-modules/finance-management/month/:monthKey",
                element: <DepartmentMonthExpensesPage />,
              },
              {
                path: "extra-common-modules/finance-management/review/annual/:requestId",
                element: <FinanceBudgetReviewPage />,
              },
              {
                path: "extra-common-modules/finance-management/review/annual/:requestId/month/:monthKey",
                element: <FinanceMonthExpensesPage />,
              },
              {
                path: "extra-common-modules/team-management",
                element: <TeamManagementWorkspaceDashboard />,
              },
              {
                path: "extra-common-modules/team-management/access-control",
                element: (
                  <TeamManagementPage
                    title="Team Access Control"
                    description="Choose a department, review its team, and control employee module access."
                  />
                ),
                children: [{ index: true, element: <TeamManagementTab /> }],
              },
              {
                path: "extra-common-modules/team-management/sops",
                element: (
                  <TeamManagementPage
                    title="Department SOPs"
                    description="Publish operating procedures and control their visibility by department."
                    requiresCustomPlan
                  />
                ),
                children: [{ index: true, element: <DepartmentSopTab /> }],
              },
              {
                path: "extra-common-modules/team-management/policies",
                element: (
                  <TeamManagementPage
                    title="Department Policies"
                    description="Maintain policy documents and assign them to the right departments and employees."
                    requiresCustomPlan
                  />
                ),
                children: [{ index: true, element: <DepartmentPolicyTab /> }],
              },
              {
                path: "extra-common-modules/reports",
                element: <ReportsWorkspaceDashboard />,
              },
              {
                path: "extra-common-modules/reports/manage",
                element: <ReportsPage />,
              },

              // Department Accesses
              {
                path: "department-accesses",
                element: <ModuleCardsLanding section="department-accesses" />,
              },
              {
                path: "department-accesses/:departmentId",
                element: <DepartmentDashboardRoute />,
              },
              {
                path: "module-sections/:sectionId/:departmentId",
                element: <ModuleSectionRedirect />,
              },
              {
                path: "module-sections/:sectionId",
                element: <ModuleSectionRedirect />,
              },

              {
                path: "services",
                element: <Services />,
              },
              {
                path: "reports",
                element: <ReportsPage />,
              },
              {
                path: "access",
                element: <Access />,
              },
              {
                path: "access/permissions",
                element: <AccessProfile />,
              },
              {
                path: "access/permissions/:module",
                element: <ModulePermissions />,
              },
              {
                path: "access/permissions/pages",
                element: <AccessPages />,
              },
              {
                path: "chat",
                element: <Chat />,
              },
              {
                // Standalone Plan & Billing dashboard — reachable straight
                // from the sidebar without the Profile tab bar.
                path: "plan-billing",
                element: (
                  <CompanyProfileAccessGuard>
                    <PlanBillingWorkspaceDashboard />
                  </CompanyProfileAccessGuard>
                ),
              },
              {
                path: "plan-billing/modules",
                element: (
                  <div className="p-4">
                    <CompanyProfileAccessGuard>
                      <PlanBillingTab modulePage="modules" />
                    </CompanyProfileAccessGuard>
                  </div>
                ),
              },
              {
                path: "plan-billing/payments",
                element: (
                  <div className="p-4">
                    <CompanyProfileAccessGuard>
                      <PlanBillingTab modulePage="payments" />
                    </CompanyProfileAccessGuard>
                  </div>
                ),
              },
              {
                path: "profile",
                element: <ProfileLayout />,
                children: [
                  {
                    index: true,
                    element: <ProfileDashboard />,
                  },
                  {
                    path: "my-profile",
                    element: <UserDetails />,
                  },
                  {
                    path: "company-profile",
                    element: (
                      <CompanyProfileAccessGuard>
                        <CompanyProfile />
                      </CompanyProfileAccessGuard>
                    ),
                  },
                  {
                    // Plan & Billing now lives on its own page. Keep the old
                    // profile URL working for saved links / existing redirects.
                    path: "plan-billing",
                    element: <Navigate to="/plan-billing" replace />,
                  },
                  {
                    // Stripe's payment-link redirect target (see
                    // planPaymentControllers.js createAndSendPlanPaymentLink)
                    // — webhook processing may still be in flight, so just
                    // land the host back on the page that reflects it.
                    path: "plan-billing/payment-result",
                    element: <Navigate to="/plan-billing" replace />,
                  },
                  {
                    path: "change-password",
                    element: <ChangePassword pageTitle="Change Password" />,
                  },
                  {
                    path: "assigned-assets",
                    element: <AssignedAssetsTab />,
                  },
                  {
                    path: "payslips",
                    element: <PayslipsTab />,
                  },
                  {
                    path: "resignation-request",
                    element: <ResignationRequestTab />,
                  },
                  {
                    path: "exit-request",
                    element: (
                      <Navigate to="/profile/resignation-request" replace />
                    ),
                  },
                  // {
                  //   path: "permissions",
                  //   element: <AccessGrant />,
                  // },
                  // {
                  //   path: "HR",
                  //   element: <HrCommonLayout />,
                  //   children: [
                  //     {
                  //       path: "attendance",
                  //       element: <HrCommonAttendance />,
                  //     },
                  //     {
                  //       path: "attendance-correction-requests",
                  //       element: <HrCommonAttandenceRequests />,
                  //     },
                  //     {
                  //       path: "leaves",
                  //       element: <HrCommonLeaves />,
                  //     },
                  //     {
                  //       path: "agreements",
                  //       element: <HrCommonAgreements />,
                  //     },
                  //     {
                  //       path: "company-handbook",
                  //       element: <HrCommonHandbook />,
                  //     },
                  //     {
                  //       path: "company-handbook/:department",
                  //       element: <HrCommonDocuments />,
                  //     },
                  //     {
                  //       path: "payslips",
                  //       element: <HrCommonPayslips />,
                  //     },
                  //   ],
                  // },
                  // {
                  //   path: "my-assets",
                  //   element: <MyAssets />,
                  // },
                  // {
                  //   path: "my-meetings",
                  //   element: <MeetingRoomCredits />,
                  // },
                  // {
                  //   path: "tickets-history",
                  //   element: <TicketsHistory />,
                  // },
                ],
              },
              {
                path: "test",
                element: <TestPage />,
              },

              {
                path: "tickets-center",
                element: <Navigate to="/common-modules/tickets" replace />,
              },
              {
                path: "assets",
                element: <AssetsLayout />,
                children: [
                  {
                    path: "",
                    element: <AssetsDashboard />,
                  },
                  {
                    path: "view-assets",
                    element: <AssetsHome />,
                  },
                  {
                    path: "view-assets/:department",
                    element: <AssetsCategoriesLayout />,
                    children: [
                      {
                        path: "assets-categories",
                        index: true,
                        element: <AssetsCategories />,
                      },
                      {
                        path: "assets-sub-categories",
                        element: <AssetsSubCategories />,
                      },
                      {
                        path: "list-of-assets",
                        element: <ListOfAssets />,
                      },
                    ],
                  },
                  {
                    path: "manage-assets",
                    element: <ManageAssetsHome />,
                  },
                  {
                    path: "manage-assets/:department",
                    element: <ManageAssets />,
                    children: [
                      {
                        path: "assign-assets",
                        element: <AssignAssets />,
                      },
                      {
                        path: "assigned-assets",
                        element: <AssignedAssets />,
                      },
                      {
                        path: "approvals",
                        element: <Approvals />,
                      },
                    ],
                  },

                  {
                    path: "reports",
                    element: <AssetReports />,
                  },
                  {
                    path: "settings",
                    element: <AssetsSettings />,
                    children: [
                      {
                        path: "bulk-upload",
                        element: <AssetsBulkUpload />,
                      },
                    ],
                  },
                ],
              },
              {
                path: "performance",
                element: <PerformanceLayout />,
                children: [
                  {
                    path: "",
                    element: <PerformanceHome />,
                    index: true,
                  },
                  {
                    path: ":department",
                    element: <DepartmentPerformanceLayout />,
                    children: [
                      {
                        path: "daily-KRA",
                        element: <PerformanceKra />,
                      },
                      {
                        path: "monthly-KPA",
                        element: <PerformanceMonthly />,
                      },
                      {
                        path: "annual-KPA",
                        element: <PerformanceAnnual />,
                      },
                    ],
                  },
                ],
              },
              {
                path: "tasks", // Parent path
                element: <TasksLayout />, // Parent component for tasks
                children: [
                  {
                    path: "", // Default route for /app/tasks
                    element: <TasksDashboard />, // Dashboard is rendered by default
                    index: true,
                  },
                  {
                    path: "department-tasks",
                    element: <DepartmentTasksLayout />,
                    children: [
                      {
                        path: "",
                        element: <DepartmentTasks />,
                        index: true,
                      },
                      {
                        path: ":department",
                        element: <TasksDepartmentLayout />,
                        children: [
                          {
                            path: "",
                            element: <TasksViewDepartment />,
                            index: true,
                          },
                          {
                            path: "monthly-KPA",
                            element: <PerformanceMonthly />,
                          },
                          {
                            path: "Annual-KRA",
                            element: <PerformanceAnnual />,
                          },
                        ],
                      },
                    ],
                  },
                  {
                    path: "project-list/edit-project",
                    element: <ProjectList />,
                  },
                  {
                    path: "project-list/edit-project/:id",
                    element: <EditProject />,
                  },
                  {
                    path: "my-tasks",
                    element: <MyTaskListLayout />, // This is your first page
                    children: [
                      {
                        path: "",
                        index: true,
                        element: <DailyTasks />,
                      },
                    ],
                  },
                  {
                    path: "team-members",
                    element: <TeamMember />,
                  },
                  {
                    path: "manage-assets",
                    element: <ManageAssets />,
                    children: [
                      {
                        path: "assign-assets",
                        element: <AssignAssets />,
                      },
                      {
                        path: "assigned-assets",
                        element: <AssignedAssets />,
                      },
                      {
                        path: "approvals",
                        element: <Approvals />,
                      },
                    ],
                  },

                  {
                    path: "reports",
                    element: <TaskReportLayout />,
                    children: [
                      {
                        path: "my-task-reports",
                        element: <MyTaskReports />,
                      },
                      {
                        path: "assigned-task-reports",
                        element: <AssignedTaskReports />,
                      },
                      {
                        path: "department-task-reports",
                        element: <DepartmentTaskReports />,
                      },
                    ],
                  },
                  {
                    path: "settings",
                    element: <AssetsSettings />,
                    children: [
                      {
                        path: "bulk-upload",
                        element: <AssetsBulkUpload />,
                      },
                    ],
                  },
                ],
              },
              {
                path: "visitors", // Parent path
                element: <VisitorLayout />, // Parent component for Visitors
                children: [
                  {
                    path: "", // Default route for /app/visitors
                    element: <VisitorManagement />,
                    index: true,
                  },
                  {
                    path: "dashboard",
                    element: <VisitorsWorkspaceDashboard />,
                  },
                  {
                    path: "add-visitor", // Page with form to Add a new Visitor
                    element: <AddVisitor />,
                  },
                  {
                    path: "add-client", // Page with form to Add a new Visitor
                    element: <AddClient />,
                  },
                  {
                    path: "visitor-management",
                    element: <VisitorManagement />,
                  },
                  {
                    path: "visitor-management/frontdesk-action",
                    element: <VisitorManagement />,
                  },
                  {
                    path: "visitor-management/daily",
                    element: <VisitorManagement modulePage="daily" />,
                  },
                  {
                    path: "visitor-management/history",
                    element: <VisitorManagement modulePage="history" />,
                  },
                  {
                    path: "visitor-management/bookings",
                    element: <VisitorManagement modulePage="bookings" />,
                  },
                  {
                    path: "visitor-management/clients",
                    element: <VisitorManagement modulePage="clients" />,
                  },
                  {
                    path: "manage-visitors",
                    element: <ManageVisitorLayout />,
                    children: [
                      {
                        path: "internal-visitors", // Page with table showing a list of all visitors
                        element: <ManageVisitors />,
                        index: true,
                      },
                      {
                        path: "external-clients", // Page with table showing a list of all visitors
                        element: <ExternalClients />,
                        index: true,
                      },
                    ],
                  },

                  {
                    path: "team-members", // Page with table showing a list of all the team members(receptionists)
                    element: <VisitorTeamMembers />,
                  },
                  {
                    path: "reports", // Page with table showing a list of all the visitor reports
                    element: <VisitorReports />,
                  },
                  {
                    path: "reviews", // Page with table showing a list of all the visitor reviews
                    element: <VisitorReviews />,
                  },
                  {
                    path: "settings",
                    element: <VisitorSettings />,
                    children: [
                      {
                        path: "bulk-upload",
                        element: <VisitorBulkUpload />,
                      },
                    ],
                  },
                ],
              },
              // Department Access — Sales
              {
                path: "department-accesses/sales-department/tenant-companies",
                element: <TenantCompaniesPage />,
              },
              {
                path: "department-accesses/sales-department/tenant-companies/:id",
                element: <TenantCompanyDetailPage />,
              },
              {
                path: "department-accesses/sales-department/virtual-offices",
                element: <VirtualOfficesDashboard />,
              },
              {
                path: "department-accesses/sales-department/virtual-offices/list",
                element: <VirtualOfficesPage />,
              },
              {
                path: "department-accesses/sales-department/virtual-offices/:id",
                element: <VirtualOfficeDetailPage />,
              },
              {
                path: "department-accesses/sales-department/resource-pricing",
                element: <ResourcePricingDashboard />,
              },
              {
                path: "department-accesses/sales-department/resource-pricing/list",
                element: <ResourcePricingPage />,
              },
              {
                path: "department-accesses/sales-department/leads-management",
                element: <LeadsManagementDashboard />,
              },
              {
                path: "department-accesses/sales-department/leads-management/list",
                element: <LeadsManagementPage />,
              },
              {
                path: "department-accesses/sales-department/leads-management/website-leads",
                element: <LeadsManagementPage lockedTab="website-leads" />,
              },
              {
                path: "department-accesses/sales-department/leads-management/unit-tour-leads",
                element: <LeadsManagementPage lockedTab="unit-tour" />,
              },
              {
                path: "department-accesses/sales-department/sales-architecture",
                element: <SalesArchitectureWorkspaceDashboard />,
              },
              {
                path: "department-accesses/sales-department/sales-architecture/architecture",
                element: <SalesArchitecturePage modulePage="architecture" />,
              },
              {
                path: "department-accesses/sales-department/sales-architecture/tenants",
                element: <SalesArchitecturePage modulePage="tenants" />,
              },
              {
                path: "department-accesses/sales-department/sales-architecture/virtual-offices",
                element: <SalesArchitecturePage modulePage="virtualOffices" />,
              },
              {
                path: "department-accesses/sales-department/sales-architecture/departments",
                element: <SalesArchitecturePage modulePage="departments" />,
              },
              {
                path: "sales-crm/*",
                element: (
                  <ParamWildcardRedirect to="/department-accesses/sales-department" />
                ),
              },

              // Department Access — Administration
              {
                path: "department-accesses/administration-department/tenant-companies",
                element: <TenantCompaniesWorkspaceDashboard />,
              },
              {
                path: "department-accesses/administration-department/tenant-companies/manage",
                element: <AdministrationTenantCompaniesPage />,
              },
              {
                path: "department-accesses/administration-department/tenant-companies/:id",
                element: <AdministrationTenantCompanyDetailPage />,
              },
              {
                path: "department-accesses/administration-department/bookings",
                element: <BookingsDashboard />,
              },
              {
                path: "department-accesses/administration-department/bookings/meeting-rooms",
                element: <AdministrationBookingsPage />,
              },
              {
                path: "department-accesses/administration-department/bookings/hostel",
                element: (
                  <VerticalRoomBookingsPage
                    roomType="Dorm"
                    title="Hostel Bookings"
                    noun="Dorm"
                  />
                ),
              },
              {
                path: "department-accesses/administration-department/bookings/co-living",
                element: (
                  <VerticalRoomBookingsPage
                    roomType="Room"
                    title="Co-living Bookings"
                    noun="Room"
                  />
                ),
              },
              {
                path: "department-accesses/administration-department/bookings/cafe",
                element: <CafeBookingsPage />,
              },
              {
                path: "department-accesses/administration-department/bookings/history",
                element: <AllBookingHistoryPage />,
              },
              {
                path: "department-accesses/administration-department/resource-management",
                element: <ResourceManagementWorkspaceDashboard />,
              },
              {
                path: "department-accesses/administration-department/resource-management/manage",
                element: <AdministrationResourceManagementPage />,
              },
              {
                path: "department-accesses/administration-department/house-keeping",
                element: <HousekeepingDashboard />,
              },
              {
                path: "department-accesses/administration-department/house-keeping/dashboard",
                element: <AdministrationHousekeepingPage />,
              },
              {
                path: "department-accesses/administration-department/house-keeping/staff",
                element: <AdministrationHousekeepingPage lockedTab="staff" />,
              },
              {
                path: "department-accesses/administration-department/house-keeping/scheduled-tasks",
                element: (
                  <AdministrationHousekeepingPage lockedTab="scheduled" />
                ),
              },
              {
                path: "department-accesses/administration-department/house-keeping/booking-tasks",
                element: <AdministrationHousekeepingPage lockedTab="auto" />,
              },
              {
                path: "department-accesses/administration-department/house-keeping/history",
                element: <AdministrationHousekeepingPage lockedTab="history" />,
              },
              {
                path: "department-accesses/administration-department/house-keeping/performance",
                element: (
                  <AdministrationHousekeepingPage lockedTab="performance" />
                ),
              },
              {
                path: "department-accesses/administration-department/printouts",
                element: <PrintoutManagementDashboard />,
              },
              {
                path: "department-accesses/administration-department/printouts/dashboard",
                element: <PrintoutManagementPage />,
              },
              {
                path: "administration/*",
                element: (
                  <ParamWildcardRedirect to="/department-accesses/administration-department" />
                ),
              },

              // Department Access — Maintenance
              {
                path: "department-accesses/maintenance-department/repair-logs",
                element: <RepairLogsWorkspaceDashboard />,
              },
              {
                path: "department-accesses/maintenance-department/repair-logs/team-active",
                element: <RepairLogsPage modulePage="team-active" />,
              },
              {
                path: "department-accesses/maintenance-department/repair-logs/my-work",
                element: <RepairLogsPage modulePage="my-work" />,
              },
              {
                path: "department-accesses/maintenance-department/repair-logs/history",
                element: <RepairLogsPage modulePage="history" />,
              },
              {
                path: "department-accesses/maintenance-department/amc-scheduler",
                element: <AMCMaintenanceSchedulerWorkspaceDashboard />,
              },
              {
                path: "department-accesses/maintenance-department/amc-scheduler/schedules",
                element: <AMCMaintenanceSchedulerPage modulePage="schedules" />,
              },
              {
                path: "department-accesses/maintenance-department/amc-scheduler/alerts",
                element: <AMCMaintenanceSchedulerPage modulePage="alerts" />,
              },
              {
                path: "maintenance/*",
                element: (
                  <ParamWildcardRedirect to="/department-accesses/maintenance-department" />
                ),
              },

              // Department Access — IT
              {
                path: "department-accesses/it-department/repair-logs",
                element: <ITRepairLogsWorkspaceDashboard />,
              },
              {
                path: "department-accesses/it-department/repair-logs/active",
                element: <ITRepairLogsPage modulePage="active" />,
              },
              {
                path: "department-accesses/it-department/repair-logs/my-work",
                element: <ITRepairLogsPage modulePage="my-work" />,
              },
              {
                path: "department-accesses/it-department/repair-logs/history",
                element: <ITRepairLogsPage modulePage="history" />,
              },
              {
                path: "department-accesses/it-department/system-access",
                element: <SystemAccessManagementPage />,
              },
              {
                path: "it/*",
                element: (
                  <ParamWildcardRedirect to="/department-accesses/it-department" />
                ),
              },

              // Department Access — HR
              {
                path: "department-accesses/hr-department/company-management",
                element: <CompanyManagementWorkspaceDashboard />,
              },
              {
                path: "department-accesses/hr-department/company-management/list",
                element: (
                  <Navigate
                    to="/department-accesses/hr-department/company-management/employee-management"
                    replace
                  />
                ),
              },
              {
                path: "department-accesses/hr-department/company-management/employee-management",
                element: <HREmployeeManagementPage modulePage="employees" />,
              },
              {
                path: "department-accesses/hr-department/company-management/company-sop",
                element: <HREmployeeManagementPage modulePage="sop" />,
              },
              {
                path: "department-accesses/hr-department/company-management/company-policies",
                element: <HREmployeeManagementPage modulePage="policies" />,
              },
              {
                path: "department-accesses/hr-department/company-management/birthdays",
                element: <HREmployeeManagementPage modulePage="birthdays" />,
              },
              {
                path: "department-accesses/hr-department/documents",
                element: <HRDocumentsWorkspaceDashboard />,
              },
              {
                path: "department-accesses/hr-department/documents/list",
                element: (
                  <Navigate
                    to="/department-accesses/hr-department/documents/active-employees"
                    replace
                  />
                ),
              },
              {
                path: "department-accesses/hr-department/documents/active-employees",
                element: <HRDocumentsPage modulePage="active" />,
              },
              {
                path: "department-accesses/hr-department/documents/inactive-employees",
                element: <HRDocumentsPage modulePage="inactive" />,
              },
              {
                path: "department-accesses/hr-department/attendance-review",
                element: <HRAttendanceReviewWorkspaceDashboard />,
              },
              {
                path: "department-accesses/hr-department/attendance-review/attendance-master",
                element: <HRAttendanceReviewPage modulePage="attendance-master" />,
              },
              {
                path: "department-accesses/hr-department/attendance-review/correction-requests",
                element: <HRAttendanceReviewPage modulePage="correction-requests" />,
              },
              {
                path: "department-accesses/hr-department/attendance-review/:userId",
                element: <HREmployeeAttendanceDetailPage />,
              },
              {
                path: "department-accesses/hr-department/leave-request-processing",
                element: <HRLeaveRequestsProcessingWorkspaceDashboard />,
              },
              {
                path: "department-accesses/hr-department/leave-request-processing/requests",
                element: <HRLeaveRequestsProcessingPage modulePage="requests" />,
              },
              {
                path: "department-accesses/hr-department/leave-request-processing/current",
                element: <HRLeaveRequestsProcessingPage modulePage="current" />,
              },
              {
                path: "department-accesses/hr-department/leave-request-processing/master",
                element: <HRLeaveRequestsProcessingPage modulePage="master" />,
              },
              {
                path: "department-accesses/hr-department/leave-request-processing/quotas",
                element: <HRLeaveRequestsProcessingPage modulePage="quotas" />,
              },
              {
                path: "department-accesses/hr-department/leave-request-processing/holidays",
                element: <HRLeaveRequestsProcessingPage modulePage="holidays" />,
              },
              {
                path: "department-accesses/hr-department/recruitment",
                element: <HRRecruitmentWorkspaceDashboard />,
              },
              {
                path: "department-accesses/hr-department/recruitment/list",
                element: (
                  <Navigate
                    to="/department-accesses/hr-department/recruitment/job-openings"
                    replace
                  />
                ),
              },
              {
                path: "department-accesses/hr-department/recruitment/job-openings",
                element: <HRRecruitmentPage modulePage="jobs" />,
              },
              {
                path: "department-accesses/hr-department/recruitment/candidates",
                element: <HRRecruitmentPage modulePage="candidates" />,
              },
              {
                path: "department-accesses/hr-department/payroll-management",
                element: <HRPayrollWorkspaceDashboard />,
              },
              {
                path: "department-accesses/hr-department/payroll-management/list",
                element: (
                  <Navigate
                    to="/department-accesses/hr-department/payroll-management/master"
                    replace
                  />
                ),
              },
              {
                path: "department-accesses/hr-department/payroll-management/master",
                element: <HRPayrollPage modulePage="master" />,
              },
              {
                path: "department-accesses/hr-department/payroll-management/history",
                element: <HRPayrollPage modulePage="history" />,
              },
              {
                path: "department-accesses/hr-department/resignation-management",
                element: <HRResignationManagementWorkspaceDashboard />,
              },
              {
                path: "department-accesses/hr-department/resignation-management/requests",
                element: <HRResignationManagementPage modulePage="requests" />,
              },
              {
                path: "department-accesses/hr-department/resignation-management/notice",
                element: <HRResignationManagementPage modulePage="notice" />,
              },
              {
                path: "department-accesses/hr-department/resignation-management/history",
                element: <HRResignationManagementPage modulePage="history" />,
              },
              {
                path: "department-accesses/hr-department/exit-management",
                element: (
                  <Navigate
                    to="/department-accesses/hr-department/resignation-management"
                    replace
                  />
                ),
              },
              {
                path: "hr/*",
                element: (
                  <ParamWildcardRedirect to="/department-accesses/hr-department" />
                ),
              },

              // Department Access — Finance
              {
                path: "department-accesses/finance-department/expenses-budget",
                element: <ExpensesBudgetWorkspaceDashboard />,
              },
              {
                path: "department-accesses/finance-department/expenses-budget/:section",
                element: <ExpensesBudgetPage />,
              },
              {
                path: "department-accesses/finance-department/expenses-budget/review/annual/:requestId",
                element: <FinanceBudgetReviewPage />,
              },
              {
                path: "department-accesses/finance-department/expenses-budget/review/annual/:requestId/month/:monthKey",
                element: <FinanceMonthExpensesPage />,
              },
              {
                path: "department-accesses/finance-department/billing-payments",
                element: <BillingPaymentsWorkspaceDashboard />,
              },
              {
                path: "department-accesses/finance-department/billing-payments/:section",
                element: <BillingPaymentsPage />,
              },
              {
                path: "department-accesses/finance-department/accounting",
                element: <AccountingWorkspaceDashboard />,
              },
              {
                path: "department-accesses/finance-department/accounting/:section",
                element: <AccountingPage />,
              },
              {
                // Rent PAYABLE to property owners (mirror of Tenant Rent).
                path: "department-accesses/finance-department/landlord-payables",
                element: <LandlordPayablesWorkspaceDashboard />,
              },
              {
                path: "department-accesses/finance-department/landlord-payables/:section",
                element: <LandlordPayablesPage />,
              },
              {
                // Statutory filings, finance SOP register and the audit trail.
                path: "department-accesses/finance-department/statutory-payments",
                element: <StatutoryComplianceWorkspaceDashboard />,
              },
              {
                path: "department-accesses/finance-department/statutory-payments/:section",
                element: <StatutoryCompliancePage />,
              },
              {
                // Cash in vs cash out, due calendar, cash-out by property/unit.
                path: "department-accesses/finance-department/cashflow",
                element: <CashflowWorkspaceDashboard />,
              },
              {
                path: "department-accesses/finance-department/cashflow/:section",
                element: <CashflowPage />,
              },
              {
                // Vendor master (editable) + per-vendor bill ledger.
                path: "department-accesses/finance-department/vendors",
                element: <VendorsWorkspaceDashboard />,
              },
              {
                path: "department-accesses/finance-department/vendors/:section",
                element: <VendorsPage />,
              },
              {
                // Client invoices (AR register) with collections + ageing.
                path: "department-accesses/finance-department/client-invoices",
                element: <ClientInvoicesWorkspaceDashboard />,
              },
              {
                path: "department-accesses/finance-department/client-invoices/:section",
                element: <ClientInvoicesPage />,
              },
              {
                // P&L trend + committed-dues forecast.
                path: "department-accesses/finance-department/insights",
                element: <FinanceInsightsWorkspaceDashboard />,
              },
              {
                path: "department-accesses/finance-department/insights/:section",
                element: <FinanceInsightsPage />,
              },
              {
                path: "finance/*",
                element: (
                  <ParamWildcardRedirect to="/department-accesses/finance-department" />
                ),
              },
            ],
          },
        ],
      },
      {
        path: "secret-logs",
        element: <LogPage />,
      },
      {
        path: "unauthorized",
        element: <Unauthorized />,
      },
    ],
  },
  {
    path: "*",
    element: <NotFoundPage />,
  },
]);
