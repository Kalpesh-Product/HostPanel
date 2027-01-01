import { createPortal } from "react-dom";
import {
  Calendar,
  CheckCircle2,
  BarChart,
  ChevronDown,
  Bed,
  Boxes,
  BriefcaseBusiness,
  Building,
  Building2,
  CalendarCheck,
  CalendarClock,
  Calculator,
  Clock,
  Printer,
  ContactRound,
  FileChartColumn,
  FileSearch,
  Globe,
  HandCoins,
  CreditCard,
  KeyRound,
  Laptop,
  Landmark,
  LayoutDashboard,
  ListChecks,
  Lock,
  Magnet,
  MessageSquareCode,
  MonitorCog,
  NotebookText,
  Package,
  Receipt,
  ReceiptText,
  LogOut,
  ScanSearch,
  Settings,
  ShieldCheck,
  ShoppingCart,
  Tag,
  Ticket,
  TrendingUp,
  UtensilsCrossed,
  WalletCards,
  Home,
  X,
  UserCog,
  UserMinus,
  UserPlus,
  Users,
  UsersRound,
  Wallet,
  Warehouse,
  Wrench,
} from "lucide-react";
import type { ElementType, ReactNode } from "react";
import { useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import DashboardModuleCard from "../../../components/DashboardModuleCard";
import PageFrame from "../../../components/Pages/PageFrame";
import PrimaryButton from "../../../components/PrimaryButton";
import useAuth from "../../../hooks/useAuth";
import useAxiosPrivate from "../../../hooks/useAxiosPrivate";
import { payForProfessionalUpgrade } from "../../../utils/planUpgradePayment";
import PlanBillingCycleToggle from "../../../components/PlanBillingCycleToggle";
import {
  formatProfessionalPriceLabel,
  useProfessionalPlanPricing,
} from "../../WorkspaceSetup/useProfessionalPlanPrice";
import { getProfileTabItemsForPlan } from "../../Profile/profileAccess";
import { getUpgradePlanOptions } from "../../WorkspaceSetup/workspaceSetupPlans";
import CustomPlanModuleSelectionModal from "../../../components/CustomPlanModuleSelectionModal";
import { getEnabledModuleIdsForPlan, getWorkspaceCount } from "../../../utils/workspacePlanAccess";
import { normalizeLegacyRoute } from "../../../utils/legacyRouteMap";
import { resolveDepartmentIcon } from "../../../utils/departmentIcons";
import { toast } from "sonner";

type PlanType = "basic" | "professional" | "custom";

type SectionType =
  | "common-modules"
  | "extra-common-modules"
  | "key-apps"
  | "profile"
  | "founder-core-modules"
  | "department-accesses"
  | "add-ons";

type LandingCard = {
  id: string;
  title: string;
  route?: string;
  icon?: ReactNode;
  isEnabled: boolean;
  isInteractive?: boolean;
  upgradeLocked?: boolean;
  disabledTitle?: string;
  helperText?: string;
  state?: Record<string, unknown>;
};

type AddOnModuleCard = LandingCard & {
  groupLabel: string;
  unlocked: boolean;
};

type AddOnGroup = {
  key: string;
  label: string;
  roman: string;
  cards: AddOnModuleCard[];
  departments?: Array<{
    key: string;
    label: string;
    cards: AddOnModuleCard[];
  }>;
};

const ADD_ON_GROUP_ORDER = [
  { key: "common-modules", label: "Common Modules", roman: "I" },
  { key: "extra-common-modules", label: "Extra Common Modules", roman: "II" },
  { key: "key-apps", label: "Key Apps", roman: "III" },
  { key: "founder-core-modules", label: "Core Modules", roman: "IV" },
  { key: "department-accesses", label: "Department Modules", roman: "V" },
] as const;

const ADD_ON_DEPARTMENT_ORDER = [
  "HR Department",
  "Administration Department",
  "Sales Department",
  "Finance Department",
  "Maintenance Department",
  "Tech Department",
  "IT Department",
];

type WorkspaceSetupState = {
  selectedPlan?: PlanType;
  enabledModuleIds?: string[];
};

type WorkspaceModuleTab = {
  id?: string;
  label?: string;
  route?: string;
  implemented?: boolean;
  unlockedInWorkspace?: boolean;
  _parentDept?: string;
  _parentDeptId?: string;
};

type WorkspaceModuleItem = {
  id?: string;
  label?: string;
  route?: string;
  implemented?: boolean;
  unlockedInWorkspace?: boolean;
  tabs?: WorkspaceModuleTab[];
};

type WorkspaceModuleSection = {
  sectionId?: string;
  sectionLabel?: string;
  items?: WorkspaceModuleItem[];
};

type WorkspaceAccessMapState = {
  selectedPlan?: PlanType;
  enabledModuleIds?: string[];
  currentMemberGrantedModules?: string[];
  moduleMap?: {
    sections?: WorkspaceModuleSection[];
  };
};

type RoleAccessContext = {
  role: string;
  grantedModules: string[];
  departmentNames: string[];
};

type WorkspaceDepartmentAccess = {
  id: string;
  name: string;
  moduleIds: string[];
};

const MASTER_PANEL_BASE_URL = String(import.meta.env.VITE_MASTER_PANEL_BE_URL || "").trim() || "https://masterpanel.wono.co";

const SECTION_TITLES: Record<SectionType, string> = {
  "common-modules": "Common Modules",
  "extra-common-modules": "Extra Common Modules",
  "key-apps": "Key Apps",
  "profile": "Profile",
  "founder-core-modules": "Core Modules",
  "department-accesses": "Department Accesses",
  "add-ons": "Add-Ons",
};

// Section order on the Add-Ons page; department modules follow after these.
const ADD_ON_SECTION_ORDER: SectionType[] = [
  "common-modules",
  "extra-common-modules",
  "key-apps",
  "founder-core-modules",
];

export const DEFAULT_SECTION_ROUTES: Record<string, string> = {
  dashboard: "/dashboard",
  tickets: "/common-modules/tickets",
  "company-profile": "/profile/company-profile",
  "my-profile": "/profile/my-profile",
  "change-password": "/profile/change-password",
  "plan-billing": "/profile/plan-billing",
  "assigned-assets": "/profile/assigned-assets",
  payslips: "/profile/payslips",
  "exit-request": "/profile/resignation-request",
  "meeting-room-system": "/common-modules/meeting-room-booking",
  "printouts": "/common-modules/printouts",
  "customer-support": "/common-modules/customer-support",
  tasks: "/common-modules/tasks",
  "leave-requests": "/common-modules/leave-requests",
  attendance: "/common-modules/attendance",
  calendar: "/common-modules/calendar",
  assets: "/extra-common-modules/assets",
  inventory: "/extra-common-modules/inventory",
  "department-inventory": "/extra-common-modules/department-inventory",
  "finance-management": "/extra-common-modules/finance-management",
  reports: "/extra-common-modules/reports",
  // Department module routes, mirroring the sidebar's ROUTE_BY_ID.
  "employee-management": "/department-accesses/hr-department/company-management",
  "hr-documents": "/department-accesses/hr-department/documents",
  "attendance-review": "/department-accesses/hr-department/attendance-review",
  "leave-request-processing": "/department-accesses/hr-department/leave-request-processing",
  recruitment: "/department-accesses/hr-department/recruitment",
  "payroll-management": "/department-accesses/hr-department/payroll-management",
  "exit-management": "/department-accesses/hr-department/resignation-management",
  "tenant-companies-admin": "/department-accesses/administration-department/tenant-companies",
  bookings: "/department-accesses/administration-department/bookings",
  "visitors-management": "/visitors/dashboard",
  "resource-management": "/department-accesses/administration-department/resource-management",
  "house-keeping": "/department-accesses/administration-department/house-keeping",
  "printout-management": "/department-accesses/administration-department/printouts",
  "leads-management": "/department-accesses/sales-department/leads-management",
  "tenant-companies-sales": "/department-accesses/sales-department/tenant-companies",
  "virtual-office-sales": "/department-accesses/sales-department/virtual-offices",
  "resource-pricing": "/department-accesses/sales-department/resource-pricing",
  "sales-architecture": "/department-accesses/sales-department/sales-architecture",
  "finance-budget": "/department-accesses/finance-department/expenses-budget",
  "billing-payments": "/department-accesses/finance-department/billing-payments",
  accounting: "/department-accesses/finance-department/accounting",
  "landlord-payables": "/department-accesses/finance-department/landlord-payables",
  "statutory-payments": "/department-accesses/finance-department/statutory-payments",
  cashflow: "/department-accesses/finance-department/cashflow",
  vendors: "/department-accesses/finance-department/vendors",
  "client-invoices": "/department-accesses/finance-department/client-invoices",
  insights: "/department-accesses/finance-department/insights",
  "maintenance-repair-logs": "/department-accesses/maintenance-department/repair-logs",
  "amc-maintenance-scheduler": "/department-accesses/maintenance-department/amc-scheduler",
  "tech-website-builder": "/key-apps/website-builder",
  "website-leads": "/key-apps/website-builder/leads",
  "website-review": "/key-apps/website-builder/dynamic/reviews",
  "it-repair-logs": "/department-accesses/it-department/repair-logs",
  "it-system-access": "/department-accesses/it-department/system-access",
};

export const ICON_BY_ID: Record<string, ElementType> = {
  dashboard: LayoutDashboard,
  "company-profile": Building2,
  "my-profile": UserCog,
  "change-password": KeyRound,
  "plan-billing": CreditCard,
  "assigned-assets": BriefcaseBusiness,
  payslips: Receipt,
  "exit-request": LogOut,
  "customer-support": MessageSquareCode,
  attendance: Clock,
  tasks: ListChecks,
  tickets: Ticket,
  "leave-requests": CalendarClock,
  "meeting-room-system": CalendarClock,
  "printouts": Printer,
  calendar: Calendar,
  assets: Package,
  inventory: Warehouse,
  "department-inventory": Warehouse,
  "finance-management": Wallet,
  "team-management": UsersRound,
  reports: FileChartColumn,
  "website-builder": Globe,
  "wono-nomad": ShieldCheck,
  "website-leads": Magnet,
  "website-review": CheckCircle2,
  "organization-management": Building,
  "module-management": Boxes,
  "access-grants": UserCog,
  "workspace-settings": Settings,
  "workspace-management": MonitorCog,
  analytics: BarChart,
  "visitor-management": ContactRound,
  "visitors-management": ContactRound,
  "hr-department": Users,
  "administration-department": Building2,
  "sales-department": BriefcaseBusiness,
  "finance-department": Wallet,
  "maintenance-department": Wrench,
  "tech-department": Laptop,
  "it-department": MonitorCog,
  "employee-management": Users,
  "hr-documents": NotebookText,
  recruitment: UserPlus,
  "leave-request-processing": CalendarCheck,
  "attendance-review": ContactRound,
  "payroll-management": Wallet,
  "exit-management": UserMinus,
  "tenant-companies-admin": Building2,
  bookings: Bed,
  "resource-management": HandCoins,
  "house-keeping": Wrench,
  "printout-management": Printer,
  "workspace-layout": LayoutDashboard,
  "leads-management": Magnet,
  "tenant-companies-sales": Building2,
  "virtual-office-sales": Building2,
  "resource-pricing": Tag,
  "sales-architecture": ShoppingCart,
  "finance-budget": Wallet,
  "billing-payments": Receipt,
  accounting: Calculator,
  "landlord-payables": Landmark,
  "statutory-payments": Receipt,
  cashflow: TrendingUp,
  vendors: WalletCards,
  "client-invoices": Receipt,
  insights: TrendingUp,
  "maintenance-repair-logs": ScanSearch,
  "amc-maintenance-scheduler": CalendarClock,
  "tech-website-builder": Globe,
  "it-repair-logs": FileSearch,
  "co-working-management": BriefcaseBusiness,
  "meeting-room-management": Users,
  "cafe-management": UtensilsCrossed,
  "hostel-management": Bed,
  "co-living-management": Home,
  "cafe-orders": ReceiptText,
  "hostel-booking": Bed,
  "room-booking": Home,
};

const SECTION_FALLBACKS: Record<SectionType, WorkspaceModuleSection> = {
  "common-modules": {
    sectionId: "common-modules",
    sectionLabel: "Common Modules",
    items: [
      { id: "dashboard", label: "Dashboard", route: "/dashboard", implemented: true, unlockedInWorkspace: true },
      { id: "customer-support", label: "Customer Support", route: "/common-modules/customer-support", implemented: true, unlockedInWorkspace: true },
      { id: "attendance", label: "Attendance", route: "/common-modules/attendance", implemented: true, unlockedInWorkspace: true },
      { id: "tasks", label: "Tasks", route: "/common-modules/tasks", implemented: true, unlockedInWorkspace: true },
      { id: "tickets", label: "Tickets", route: "/common-modules/tickets", implemented: true, unlockedInWorkspace: true },
      { id: "leave-requests", label: "Leave Requests", route: "/common-modules/leave-requests", implemented: true, unlockedInWorkspace: true },
      { id: "meeting-room-system", label: "Meeting Room Booking", route: "/common-modules/meeting-room-booking", implemented: true, unlockedInWorkspace: true },
      { id: "printouts", label: "Printouts", route: "/common-modules/printouts", implemented: true, unlockedInWorkspace: true },
      { id: "calendar", label: "Calendar", route: "/common-modules/calendar", implemented: true, unlockedInWorkspace: true },
    ],
  },
  "extra-common-modules": {
    sectionId: "extra-common-modules",
    sectionLabel: "Extra Common Modules",
    items: [
      { id: "assets", label: "Assets", implemented: false, unlockedInWorkspace: false },
      { id: "inventory", label: "Inventory", implemented: false, unlockedInWorkspace: false },
      { id: "finance-management", label: "Finance Management", implemented: false, unlockedInWorkspace: false },
      { id: "reports", label: "Reports", implemented: false, unlockedInWorkspace: false },
      { id: "tasks", label: "Tasks", route: "/common-modules/tasks", implemented: true, unlockedInWorkspace: true },
    ],
  },
  "key-apps": {
    sectionId: "key-apps",
    sectionLabel: "Key Apps",
    items: [
      { id: "website-builder", label: "Website Builder", route: "/key-apps/website-builder", implemented: true, unlockedInWorkspace: true },
      { id: "wono-nomad", label: "Nomad Listings", route: "/key-apps/wono-nomad", implemented: true, unlockedInWorkspace: true },
      { id: "website-leads", label: "All Leads", route: "/key-apps/all-leads", implemented: true, unlockedInWorkspace: true },
      { id: "visitor-management", label: "Visitor Management", route: "/visitors/dashboard", implemented: true, unlockedInWorkspace: true },
    ],
  },
  "profile": {
    sectionId: "profile",
    sectionLabel: "Profile",
    items: [
      { id: "company-profile", label: "Company Profile", route: "/profile/company-profile", implemented: true, unlockedInWorkspace: true },
      { id: "my-profile", label: "My Profile", route: "/profile/my-profile", implemented: true, unlockedInWorkspace: true },
      { id: "change-password", label: "Change Password", route: "/profile/change-password", implemented: true, unlockedInWorkspace: true },
      { id: "plan-billing", label: "Plan & Billing", route: "/profile/plan-billing", implemented: true, unlockedInWorkspace: true },
      { id: "assigned-assets", label: "Assigned Assets", route: "/profile/assigned-assets", implemented: true, unlockedInWorkspace: true },
      { id: "payslips", label: "Payslips", route: "/profile/payslips", implemented: true, unlockedInWorkspace: true },
      { id: "exit-request", label: "Resignation Request", route: "/profile/resignation-request", implemented: true, unlockedInWorkspace: true },
    ],
  },
  "founder-core-modules": {
    sectionId: "founder-core-modules",
    sectionLabel: "Core Modules",
    items: [
      { id: "organization-management", label: "Organization Management", route: "/core-modules/organization-management", implemented: true, unlockedInWorkspace: true },
      { id: "access-grants", label: "Access Grants", route: "/core-modules/access-grants", implemented: true, unlockedInWorkspace: true },
      { id: "workspace-settings", label: "Unit Settings", route: "/core-modules/workspace-settings", implemented: true, unlockedInWorkspace: false },
      { id: "workspace-management", label: "Unit Management", route: "/core-modules/workspace-management", implemented: true, unlockedInWorkspace: false },
      { id: "analytics", label: "Analytics", route: "/core-modules/analytics", implemented: true, unlockedInWorkspace: true },
    ],
  },
  "department-accesses": {
    sectionId: "department-accesses",
    sectionLabel: "Department Accesses",
    items: [
      { id: "hr-department", label: "HR Department", tabs: [] },
      { id: "administration-department", label: "Administration Department", tabs: [] },
      { id: "sales-department", label: "Sales Department", tabs: [] },
      { id: "finance-department", label: "Finance Department", tabs: [] },
      { id: "maintenance-department", label: "Maintenance Department", tabs: [] },
      {
        id: "tech-department",
        label: "Tech Department",
        tabs: [
          { id: "tech-website-builder", label: "Website Builder", route: "/key-apps/website-builder", implemented: true, unlockedInWorkspace: true },
          { id: "website-leads", label: "Website Leads", route: "/key-apps/website-builder/leads", implemented: true, unlockedInWorkspace: true },
          { id: "website-review", label: "Website Review", route: "/key-apps/website-builder/dynamic/reviews", implemented: true, unlockedInWorkspace: true },
        ],
      },
      { id: "it-department", label: "IT Department", tabs: [] },
    ],
  },
  // The Add-Ons page derives its groups from the sections above, so it has no
  // fallback items of its own.
  "add-ons": {
    sectionId: "add-ons",
    sectionLabel: "Add-Ons",
    items: [],
  },
};

const readWorkspaceSetup = (): WorkspaceSetupState => {
  try {
    const raw = localStorage.getItem("workspace_setup");
    if (!raw) return { selectedPlan: "basic", enabledModuleIds: [] };
    const parsed = JSON.parse(raw) as WorkspaceSetupState;
    return {
      selectedPlan: parsed?.selectedPlan || "basic",
      enabledModuleIds: Array.isArray(parsed?.enabledModuleIds) ? parsed.enabledModuleIds : [],
    };
  } catch {
    return { selectedPlan: "basic", enabledModuleIds: [] };
  }
};

// Single accent color for every module tile — DashboardModuleCard's own
// default blue, matching the other dashboards' module-card grids.
const MODULE_CARD_COLOR = "#2563EB";

// Locked variant styled like DashboardModuleCard so the grid doesn't mix two
// different card families depending on access state.
const LockedDashboardModuleCard = ({
  title,
  icon,
  color,
  helperText,
  onClick,
}: {
  title: ReactNode;
  icon?: ReactNode;
  color: string;
  helperText?: string;
  onClick?: () => void;
}) => (
  <button
    type="button"
    onClick={onClick}
    className="group relative flex min-h-[64px] min-w-0 cursor-not-allowed flex-col items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-white p-3 text-center md:min-h-[154px] md:px-4 md:py-5 max-md:flex-row max-md:justify-start max-md:gap-3 max-md:text-left opacity-80 shadow-[0_2px_8px_rgba(15,23,42,0.06)]"
  >
    <span aria-hidden="true" className="absolute inset-x-0 top-0 h-1 opacity-80 max-md:hidden" style={{ backgroundColor: color }} />
    <span className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2 py-1 text-[9px] font-pmedium text-amber-700 max-md:static max-md:order-last max-md:shrink-0">
      <Lock size={11} />
      Locked
    </span>
    <span
      className="flex h-11 w-11 shrink-0 md:mb-3 items-center justify-center rounded-xl"
      style={{ backgroundColor: `${color}12`, color }}
    >
      {icon}
    </span>
    <span className="min-w-0 flex-1 md:contents">
      <span className="block max-w-full text-[13px] font-pmedium leading-[1.35] text-slate-900 [overflow-wrap:anywhere]">
        {title}
      </span>
      {helperText ? (
        <span className="line-clamp-2 text-[11px] font-pmedium leading-4 text-slate-500 md:mt-1.5 md:max-w-[190px] md:text-[9px] md:text-slate-400">
          {helperText}
        </span>
      ) : null}
    </span>
  </button>
);

// Static (enabled but non-navigable, e.g. no mapped route yet) variant,
// same visual family minus the hover-lift/arrow affordance.
const StaticDashboardModuleCard = ({
  title,
  icon,
  color,
}: {
  title: ReactNode;
  icon?: ReactNode;
  color: string;
}) => (
  <div className="relative flex min-h-[64px] min-w-0 flex-col items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-white p-3 text-center md:min-h-[154px] md:px-4 md:py-5 max-md:flex-row max-md:justify-start max-md:gap-3 max-md:text-left shadow-[0_2px_8px_rgba(15,23,42,0.06)]">
    <span aria-hidden="true" className="absolute inset-x-0 top-0 h-1 opacity-80 max-md:hidden" style={{ backgroundColor: color }} />
    <span
      className="flex h-11 w-11 shrink-0 md:mb-3 items-center justify-center rounded-xl"
      style={{ backgroundColor: `${color}12`, color }}
    >
      {icon}
    </span>
    <span className="max-w-full text-[13px] font-pmedium leading-[1.35] text-slate-900 [overflow-wrap:anywhere]">
      {title}
    </span>
  </div>
);

const CompactAddOnCard = ({
  title,
  icon,
  locked = false,
  route,
  state,
  onClick,
}: {
  title: string;
  icon?: ReactNode;
  locked?: boolean;
  route?: string;
  state?: Record<string, unknown>;
  onClick?: () => void;
}) => {
  const navigate = useNavigate();

  const handleClick = () => {
    if (locked) {
      onClick?.();
      return;
    }
    if (onClick) {
      onClick();
      return;
    }
    if (route) {
      navigate(route, state ? { state } : undefined);
    }
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      className={`relative flex h-full min-h-[92px] w-full sm:min-h-[104px] flex-col items-center justify-center rounded-xl border border-slate-200 bg-white px-2.5 py-3 text-center shadow-sm transition-all hover:border-slate-300 hover:shadow-md ${
        locked ? "cursor-not-allowed" : "cursor-pointer"
      }`}
    >
      <div className="flex min-w-0 flex-col items-center gap-2">
        {icon ? (
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-[17px] text-slate-700">
            {icon}
          </div>
        ) : null}
        <span className="w-full break-words text-[11px] font-pmedium leading-[1.25] text-slate-800">
          {title}
        </span>
      </div>
      {locked ? <Lock size={13} className="absolute right-2.5 top-2.5 text-slate-500" /> : null}
    </button>
  );
};

const resolveSectionId = (rawSection?: string): SectionType => {
  const normalized = String(rawSection || "").trim() as SectionType;
  if (normalized in SECTION_TITLES) return normalized;
  return "common-modules";
};

const BASIC_PLAN_HARD_LOCK_IDS = new Set(["workspace-settings", "workspace-management"]);
const ORG_CHILD_KEYS = new Set([
  "org-tab-users",
  "org-tab-departments",
  "org-users-invite-member",
  "org-users-change-role",
  "org-users-toggle-access",
  "org-departments-create",
  "org-departments-edit",
  "org-departments-assign-manager",
  "org-departments-assign-acting-manager",
  "org-departments-remove-acting-manager",
]);

const normalizeRole = (value = "") =>
  String(value || "")
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, "_");

const normalizeModuleToken = (value = "") =>
  String(value || "")
    .trim()
    .toLowerCase()
    .replace(/[_\s]+/g, "-");

const DEPARTMENT_LABELS: Record<string, string> = {
  "hr-department": "HR Department",
  "administration-department": "Administration Department",
  "sales-department": "Sales Department",
  "finance-department": "Finance Department",
  "maintenance-department": "Maintenance Department",
  "tech-department": "Tech Department",
  "it-department": "IT Department",
};

// Workspace-created departments matching these names are the built-in ones
// (already rendered as their own static cards below) — anything else is a
// custom department that should get its own dynamic card.
const DEFAULT_WORKSPACE_DEPARTMENT_NAMES = new Set([
  "hr",
  "administration",
  "sales",
  "finance",
  "maintenance",
  "technology",
  "it",
]);

const getUpgradeRequestStorageKey = (companyId: string) =>
  `hostpanel_upgrade_request_status_${companyId}`;

const MODULE_ID_EQUIVALENTS: Record<string, string[]> = {
  "visitor-management": ["visitor-management", "visitors-management"],
  "visitors-management": ["visitor-management", "visitors-management"],
};

const expandEquivalentModuleIds = (ids: Iterable<string>) => {
  const expanded = new Set<string>();
  Array.from(ids || []).forEach((raw) => {
    const id = String(raw || "").trim();
    if (!id) return;
    expanded.add(id);
    (MODULE_ID_EQUIVALENTS[id] || []).forEach((equivalentId) => expanded.add(equivalentId));
  });
  return expanded;
};

const hasEquivalentModuleId = (ids: Set<string>, moduleId: string) => {
  const equivalents = expandEquivalentModuleIds([moduleId]);
  return Array.from(equivalents).some((id) => ids.has(id));
};

const fallbackTitleFromId = (value = "") =>
  String(value || "")
    .trim()
    .replace(/[-_]+/g, " ")
    .replace(/\b\w/g, (char) => char.toUpperCase());

// A custom department id is "custom-department-<mongo id>" — title-casing
// that just turns the raw id into ugly hex text. Until the real name loads,
// show a generic placeholder instead of exposing the id.
const departmentTitleFallback = (value = "") => {
  const trimmed = String(value || "").trim();
  const withoutPrefix = trimmed.startsWith("custom-department-")
    ? trimmed.slice("custom-department-".length)
    : trimmed;
  if (/^[a-f0-9]{12,}$/i.test(withoutPrefix)) return "Department";
  return fallbackTitleFromId(trimmed);
};

// Shared upgrade-plan modal, also used by the dashboard's PlanBadge.
export const UpgradePlanModal = ({
  currentPlan,
  onClose,
}: {
  currentPlan: PlanType;
  onClose: () => void;
}) => {
  const { auth } = useAuth();
  const axiosPrivate = useAxiosPrivate();
  const [isUpgradeSubmitting, setIsUpgradeSubmitting] = useState(false);
  const [submittingPlanKey, setSubmittingPlanKey] = useState("");
  const [requestedUpgradePlan, setRequestedUpgradePlan] = useState("");
  const [trialOffer, setTrialOffer] = useState({
    freeTrialEnabled: false,
    hasUsedTrial: false,
    isTrialing: false,
    freeTrialDurationDays: null as number | null,
  });
  const [isStartingTrial, setIsStartingTrial] = useState(false);

  const upgradePlanCards = getUpgradePlanOptions(currentPlan);
  const [upgradeBillingCycle, setUpgradeBillingCycle] = useState<"monthly" | "annual">("monthly");
  const professionalPricing = useProfessionalPlanPricing();

  // Same trial-eligibility read AddModulesPage.tsx uses — both hit
  // HostPanel's own backend, which reads the master toggle (Master Panel >
  // Plan Pricing) and this company's one-time-claim state.
  useEffect(() => {
    let active = true;
    const loadTrialOffer = async () => {
      try {
        const [priceResult, summaryResult] = await Promise.allSettled([
          axiosPrivate.get("/api/plan-billing/professional-price"),
          axiosPrivate.get("/api/plan-billing/summary"),
        ]);
        if (!active) return;
        const priceData = priceResult.status === "fulfilled" ? priceResult.value?.data : null;
        const summaryData =
          summaryResult.status === "fulfilled" ? summaryResult.value?.data?.data : null;
        setTrialOffer({
          freeTrialEnabled: Boolean(priceData?.freeTrialEnabled),
          hasUsedTrial: Boolean(summaryData?.hasUsedTrial),
          isTrialing: Boolean(summaryData?.isTrialing),
          freeTrialDurationDays:
            priceData?.freeTrialDurationDays != null ? Number(priceData.freeTrialDurationDays) : null,
        });
      } catch {
        if (!active) return;
      }
    };
    void loadTrialOffer();
    return () => {
      active = false;
    };
  }, [axiosPrivate]);

  const handleStartTrial = async () => {
    // Starting a trial opens a Stripe checkout and flips the plan — a write.
    if (document.body.dataset.readonlySession === "true") {
      toast.error(
        "This is a read-only staff view session and cannot make changes.",
        { id: "readonly-staff-view" },
      );
      return;
    }
    try {
      setIsStartingTrial(true);
      // Card-backed trial: Stripe collects the card and an optional promo
      // code on its own hosted page, charges $0 now, and auto-charges the
      // real Professional rate the moment the trial ends. The plan only
      // actually flips to active once MasterPanel's webhook confirms the
      // checkout — not here — so leave the browser to finish on Stripe's
      // page instead of reloading immediately.
      const { data } = await axiosPrivate.post("/api/plan-billing/start-trial-checkout");
      if (data?.checkoutUrl) {
        window.location.href = data.checkoutUrl;
        return;
      }
      toast.error("Could not start checkout — please try again.");
    } catch (error: any) {
      toast.error(error?.response?.data?.message || "Failed to start free trial.");
    } finally {
      setIsStartingTrial(false);
    }
  };

  const resolveMasterCompanyId = async () => {
    const authUser = auth.user as
      | {
          company?: string | { _id?: string; id?: string };
          companyId?: string;
          hostLeadCompanyId?: string;
          companyName?: string;
        }
      | null;
    const directCompanyId = String(
      authUser?.hostLeadCompanyId ||
        (typeof authUser?.company === "string"
          ? authUser.company
          : authUser?.company?._id || authUser?.company?.id) ||
        authUser?.companyId ||
        "",
    ).trim();
    const legacyCompanyId = String(authUser?.companyId || "").trim();
    const companyNameHint = String(authUser?.companyName || "").trim().toLowerCase();

    try {
      const hostCompaniesResponse = await axiosPrivate.get(`${MASTER_PANEL_BASE_URL}/api/hosts/host-companies`);
      const hostCompanies = (Array.isArray(hostCompaniesResponse?.data)
        ? hostCompaniesResponse.data
        : Array.isArray(hostCompaniesResponse?.data?.data)
          ? hostCompaniesResponse.data.data
          : Array.isArray(hostCompaniesResponse?.data?.companies)
            ? hostCompaniesResponse.data.companies
            : []) as Array<Record<string, unknown>>;

      let matchedCompany = hostCompanies.find((company) => {
        const leadId = String(company?.leadId || "").trim();
        const companyId = String(company?.companyId || "").trim();
        return legacyCompanyId && (leadId === legacyCompanyId || companyId === legacyCompanyId);
      });

      if (!matchedCompany && companyNameHint) {
        matchedCompany = hostCompanies.find((company) => {
          const name = String(company?.companyName || "").trim().toLowerCase();
          return name && name === companyNameHint;
        });
      }

      if (matchedCompany?.companyId) {
        return String(matchedCompany.companyId).trim();
      }
    } catch {
      // Fallback below.
    }

    if (directCompanyId && !/^[a-f0-9]{24}$/i.test(directCompanyId)) {
      return directCompanyId;
    }
    return "";
  };

  useEffect(() => {
    let mounted = true;
    const syncUpgradeRequest = async () => {
      const companyId = await resolveMasterCompanyId();
      if (!mounted || !companyId) return;
      try {
        const raw = localStorage.getItem(getUpgradeRequestStorageKey(companyId));
        if (!raw) return;
        const parsed = JSON.parse(raw) as { requestedPlan?: string; status?: string };
        if (
          parsed?.status === "pending" &&
          parsed?.requestedPlan &&
          String(parsed.requestedPlan).toLowerCase() !== currentPlan
        ) {
          setRequestedUpgradePlan(String(parsed.requestedPlan).toLowerCase());
        }
      } catch {
        // Ignore invalid local state.
      }
    };

    void syncUpgradeRequest();
    return () => {
      mounted = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [auth.user]);

  const handleUpgradePlanRequest = async (plan: string, customModuleIds?: string[], billingCycle?: "monthly" | "annual") => {
    // Deliberately NOT returning early when requestedUpgradePlan === plan —
    // that flag is sourced from localStorage only (never verified against
    // the server) and can drift stale, which previously caused a genuine
    // resend to silently never reach MasterPanel. The backend call is safe
    // to repeat (it just restarts the review cycle for this plan).

    try {
      setIsUpgradeSubmitting(true);
      const companyId = await resolveMasterCompanyId();
      if (!companyId) {
        toast.error("Company id not found. Please re-login and try again.");
        return;
      }

      const response = await axiosPrivate.patch(`${MASTER_PANEL_BASE_URL}/api/hosts/request-upgrade-plan`, {
        companyId,
        requestedPlan: plan,
        ...(customModuleIds ? { customModuleIds } : {}),
        ...(billingCycle ? { billingCycle } : {}),
      });
      localStorage.setItem(
        getUpgradeRequestStorageKey(companyId),
        JSON.stringify({
          companyId,
          requestedPlan: plan,
          status: "pending",
          requestedAt: new Date().toISOString(),
        }),
      );
      toast.success(response?.data?.message || "Request sent. Sales team will contact you soon.");
      setRequestedUpgradePlan(plan);
      setIsCustomModuleModalOpen(false);
      onClose();
    } catch (error: any) {
      toast.error(error?.response?.data?.message || "Failed to send upgrade request.");
    } finally {
      setIsUpgradeSubmitting(false);
    }
  };

  const [isCustomModuleModalOpen, setIsCustomModuleModalOpen] = useState(false);
  const handleUpgradeToProfessional = async () => {
    try {
      setIsUpgradeSubmitting(true);
      const companyId = await resolveMasterCompanyId();
      if (!companyId) {
        toast.error("Company id not found. Please re-login and try again.");
        return;
      }
      const paymentLinkUrl = await payForProfessionalUpgrade(axiosPrivate, companyId, upgradeBillingCycle);
      window.location.href = paymentLinkUrl;
    } catch (error: any) {
      toast.error(error?.response?.data?.message || error?.message || "Failed to start payment.");
      setIsUpgradeSubmitting(false);
    }
  };
  const handlePlanCardAction = (plan: string) => {
    setSubmittingPlanKey(plan);
    if (plan === "custom") {
      setIsCustomModuleModalOpen(true);
      return;
    }
    if (plan === "professional") {
      void handleUpgradeToProfessional();
      return;
    }
    void handleUpgradePlanRequest(plan);
  };

  if (upgradePlanCards.length === 0) return null;

  // One persistent backdrop div for the whole "Upgrade Plan" <-> "Custom
  // module picker" flow — only the inner card swaps. Mounting a second,
  // separate backdrop-blur div for the custom picker (even gated so only one
  // was ever in the DOM at a time) still caused a visible flash: a freshly
  // inserted backdrop-blur element can render its first frame in Chromium
  // without the blur applied yet, which reads as a flash when it pops in.
  return createPortal(
    <div className="fixed inset-0 z-[1400] bg-[#0f172a]/45 backdrop-blur-[2px] px-4 py-6 flex items-center justify-center">
      {isCustomModuleModalOpen ? (
        <CustomPlanModuleSelectionModal
          open={isCustomModuleModalOpen}
          onClose={() => setIsCustomModuleModalOpen(false)}
          onSubmit={(selectedModuleIds, billingCycle) => handleUpgradePlanRequest("custom", selectedModuleIds, billingCycle)}
          isSubmitting={isUpgradeSubmitting}
        />
      ) : (
        <div className="w-full max-w-4xl max-h-[90dvh] overflow-y-auto rounded-2xl bg-[linear-gradient(180deg,#ffffff_0%,#f7faff_100%)] border border-[#dbe5f2] shadow-[0_20px_80px_rgba(15,23,42,0.28)] p-5 sm:p-6">
          <div className="flex items-start justify-between gap-4 mb-4">
            <div>
              <h2 className="font-['Poppins'] text-[22px] sm:text-[26px] md:text-[30px] font-bold text-[#111b33] uppercase mb-2 tracking-normal">
                Upgrade Plan
              </h2>
              <p className="text-[14px] text-[#63738d] mt-1">
                Choose the plan that best fits your workspace.
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="h-9 w-9 rounded-full border border-[#d7dfeb] text-[#5c6d84] inline-flex items-center justify-center"
            >
              <X size={16} />
            </button>
          </div>

          {upgradePlanCards.some((plan) => plan.key === "professional") ? (
            <PlanBillingCycleToggle
              value={upgradeBillingCycle}
              onChange={setUpgradeBillingCycle}
              savePercent={professionalPricing.savePercent}
            />
          ) : null}
          <div
            className={`grid grid-cols-1 ${
              upgradePlanCards.length > 1 ? "md:grid-cols-2" : ""
            } gap-4 mx-auto ${
              upgradePlanCards.length > 1 ? "max-w-[700px]" : "max-w-[320px]"
            }`}
          >
            {upgradePlanCards.map((plan) => (
              <div
                key={plan.key}
                className="w-full max-w-[300px] rounded-[30px] max-md:mx-auto bg-[#eef2f7] p-4 border border-[#d9e1ec] shadow-[0_4px_18px_rgba(15,27,53,0.05)] flex flex-col"
              >
                <h3 className="text-[18px] font-bold text-[#0f1b35] text-center mt-1">
                  {plan.title}
                </h3>
                <p className="text-[11px] text-[#667791] text-center mt-2 min-h-[30px]">
                  {plan.subtitle}
                </p>
                <p className="text-center mt-3 mb-3 text-[#0f1b35] font-bold text-[18px]">
                  {plan.key === "professional"
                    ? formatProfessionalPriceLabel(upgradeBillingCycle, professionalPricing)
                    : plan.priceLabel}
                </p>

                <div className="h-px bg-[#d8e0ea] mb-3" />

                <div className="space-y-2 flex-1 rounded-2xl border border-[#dce4ee] bg-[#f7f9fc] px-3 py-2">
                  {plan.moduleGroups.flatMap((group) => group.items || []).map((item) => (
                    <div key={`${plan.key}-${item}`} className="flex items-start gap-2">
                      <CheckCircle2 size={12} className="text-[#23c35c] mt-0.5" />
                      <span className="text-[11px] text-[#4f627d]">{item}</span>
                    </div>
                  ))}
                </div>

                <div className="h-px bg-[#d8e0ea] mt-3 mb-2" />
                <p className="text-[11px] text-[#9aa8bc] text-center mb-2">{plan.note}</p>

                <div className="w-full space-y-2">
                  {plan.key === "professional" &&
                  trialOffer.freeTrialEnabled &&
                  !trialOffer.hasUsedTrial &&
                  !trialOffer.isTrialing ? (
                    <PrimaryButton
                      title={
                        isStartingTrial
                          ? "Starting..."
                          : trialOffer.freeTrialDurationDays
                            ? `Start ${trialOffer.freeTrialDurationDays}-Day Free Trial`
                            : "Start Free Trial"
                      }
                      handleSubmit={handleStartTrial}
                      disabled={isStartingTrial || isUpgradeSubmitting}
                      className="w-full rounded-full"
                      padding="py-2"
                    />
                  ) : null}
                  <PrimaryButton
                    title={
                      isUpgradeSubmitting && submittingPlanKey === plan.key
                        ? plan.key === "professional"
                          ? "Redirecting..."
                          : "Sending..."
                        : plan.key === "custom" && requestedUpgradePlan === plan.key
                          ? "Requested — Resend"
                          : `Upgrade to ${plan.title}`
                    }
                    handleSubmit={() => {
                      handlePlanCardAction(plan.key);
                    }}
                    disabled={isUpgradeSubmitting || isStartingTrial}
                    className={`w-full rounded-full${
                      plan.key === "professional" &&
                      trialOffer.freeTrialEnabled &&
                      !trialOffer.hasUsedTrial &&
                      !trialOffer.isTrialing
                        ? " !bg-transparent !text-[#2563eb] !border !border-[#2563eb]"
                        : ""
                    }`}
                    padding="py-2"
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>,
    document.body,
  );
};

const ModuleCardsLanding = ({ section }: { section?: SectionType }) => {
  const params = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const { auth } = useAuth();
  const axiosPrivate = useAxiosPrivate();
  const [workspaceAccessMap, setWorkspaceAccessMap] = useState<WorkspaceAccessMapState | null>(null);
  const [isCardsHydrated, setIsCardsHydrated] = useState(false);
  const [roleAccessContext, setRoleAccessContext] = useState<RoleAccessContext>({
    role: "",
    grantedModules: [],
    departmentNames: [],
  });
  const [workspaceDepartments, setWorkspaceDepartments] = useState<WorkspaceDepartmentAccess[]>([]);
  const [isUpgradeModalOpen, setIsUpgradeModalOpen] = useState(false);
  // Accordion state for the Add-Ons page: everything starts closed, and only
  // one group (and one department inside Department Modules) is open at once.
  const [openAddOnGroup, setOpenAddOnGroup] = useState("");
  const [openAddOnDepartment, setOpenAddOnDepartment] = useState("");
  const workspaceSetup = readWorkspaceSetup();
  const sectionId = resolveSectionId(section || params.sectionId);
  const departmentId = params.departmentId;

  useEffect(() => {
    let active = true;
    setIsCardsHydrated(false);
    const loadWorkspaceAccessMap = async () => {
      try {
        const [moduleMapResult, orgResult] = await Promise.allSettled([
          axiosPrivate.get("/api/workspaces/module-access-map"),
          axiosPrivate.get("/api/organization/overview"),
        ]);
        const payload =
          moduleMapResult.status === "fulfilled"
            ? moduleMapResult.value?.data?.data || {}
            : {};
        const orgPayload =
          orgResult.status === "fulfilled" ? orgResult.value?.data?.data || {} : {};
        const teamMembers = Array.isArray(orgPayload?.teamMembers) ? orgPayload.teamMembers : [];
        const departments = Array.isArray(orgPayload?.departments) ? orgPayload.departments : [];
        const currentUserId = String(
          (auth.user as { id?: string; _id?: string } | null)?.id ||
            (auth.user as { id?: string; _id?: string } | null)?._id ||
            "",
        ).trim();
        const currentUserEmail = String((auth.user as { email?: string } | null)?.email || "")
          .trim()
          .toLowerCase();
        const me =
          teamMembers.find((member: any) => {
            const memberUserId = String(member?.userId || member?.id || "").trim();
            const memberEmail = String(member?.email || "").trim().toLowerCase();
            return (
              (memberUserId && memberUserId === currentUserId) ||
              (currentUserEmail && memberEmail === currentUserEmail)
            );
          }) || null;
        if (!active) return;
        setWorkspaceDepartments(
          departments.map((department: any) => ({
            id: String(department?.id || department?._id || "").trim(),
            name: String(department?.name || "").trim(),
            moduleIds: Array.isArray(department?.moduleIds)
              ? department.moduleIds.map((id: any) => String(id || "").trim()).filter(Boolean)
              : [],
          })),
        );
        setWorkspaceAccessMap({
          selectedPlan: payload?.selectedPlan || "basic",
          enabledModuleIds: Array.isArray(payload?.enabledModuleIds) ? payload.enabledModuleIds : [],
          currentMemberGrantedModules: Array.isArray(payload?.currentMemberGrantedModules)
            ? payload.currentMemberGrantedModules
            : [],
          moduleMap: payload?.moduleMap || { sections: [] },
        });
        const memberGranted = Array.isArray(payload?.currentMemberGrantedModules)
          ? payload.currentMemberGrantedModules
          : [];
        setRoleAccessContext({
          role: String(
            me?.role ||
              (auth.user as { workspaceMembership?: { role?: string }; role?: string } | null)
                ?.workspaceMembership?.role ||
              (auth.user as { workspaceMembership?: { role?: string }; role?: string } | null)
                ?.role ||
              "",
          ),
          grantedModules: memberGranted,
          departmentNames: Array.isArray(me?.departmentNames) ? me.departmentNames : [],
        });
      } catch {
        if (!active) return;
        setWorkspaceAccessMap(null);
        setWorkspaceDepartments([]);
        setRoleAccessContext({
          role: String(
            (auth.user as { workspaceMembership?: { role?: string }; role?: string } | null)
              ?.workspaceMembership?.role ||
              (auth.user as { workspaceMembership?: { role?: string }; role?: string } | null)
                ?.role ||
              "",
          ),
          grantedModules: [],
          departmentNames: Array.isArray((auth.user as { departmentNames?: string[] } | null)?.departmentNames)
            ? (auth.user as { departmentNames?: string[] }).departmentNames || []
            : [],
        });
      } finally {
        if (active) {
          setIsCardsHydrated(true);
        }
      }
    };
    void loadWorkspaceAccessMap();
    return () => {
      active = false;
    };
  }, [auth.user, axiosPrivate]);

  const planLabel =
    workspaceAccessMap?.selectedPlan || workspaceSetup.selectedPlan || "basic";
  const workspaceCount = getWorkspaceCount(
    (auth.user as { workspaceCount?: number } | null)?.workspaceCount,
  );
  const enabledIds = useMemo(
    () =>
      new Set([
        ...getEnabledModuleIdsForPlan(planLabel, workspaceCount),
        ...(workspaceAccessMap?.enabledModuleIds || workspaceSetup.enabledModuleIds || []),
      ]),
    [planLabel, workspaceAccessMap?.enabledModuleIds, workspaceCount, workspaceSetup.enabledModuleIds],
  );
  const currentRole = normalizeRole(roleAccessContext.role);
  const isFounderRole = currentRole === "founder" || currentRole === "owner";
  const isSuperAdmin = currentRole === "super_admin";
  const upgradePlanCards = getUpgradePlanOptions(planLabel as PlanType);

  const roleAllowedModuleIds = useMemo(() => {
    const sections = Array.isArray(workspaceAccessMap?.moduleMap?.sections)
      ? workspaceAccessMap.moduleMap.sections
      : [];

    const canonicalIds = new Set<string>();
    const aliasToCanonical = new Map<string, string>();

    sections.forEach((sectionItem) => {
      (Array.isArray(sectionItem?.items) ? sectionItem.items : []).forEach((item) => {
        const addAlias = (id: string) => {
          const canonical = String(id || "").trim();
          if (!canonical) return;
          canonicalIds.add(canonical);
          aliasToCanonical.set(normalizeModuleToken(canonical), canonical);
        };

        addAlias(String(item?.id || ""));
        (Array.isArray(item?.tabs) ? item.tabs : []).forEach((tab) => {
          addAlias(String(tab?.id || ""));
        });
      });
    });

    const grantedEnabled = (roleAccessContext.grantedModules || [])
      .map((item) => String(item || "").trim())
      .filter((item) => item && !item.toLowerCase().startsWith("disabled:"))
      .map((item) => {
        if (canonicalIds.has(item)) return item;
        const normalized = normalizeModuleToken(item);
        const direct = aliasToCanonical.get(normalized);
        if (direct) return direct;
        if (normalized === "administration-visitor-management") {
          const deptVisitor = aliasToCanonical.get("visitors-management");
          if (deptVisitor) return deptVisitor;
        }
        if (normalized === "housekeeping") {
          const housekeeping = aliasToCanonical.get("house-keeping");
          if (housekeeping) return housekeeping;
        }
        return item;
      })
      .filter((item) => canonicalIds.has(item));

    const grantedNormalized = new Set(
      (roleAccessContext.grantedModules || [])
        .map((item) => normalizeModuleToken(String(item || "")))
        .filter(Boolean),
    );
    const hasAnyOrgChild = Array.from(ORG_CHILD_KEYS).some((key) => grantedNormalized.has(key));

    if (isFounderRole) {
      return expandEquivalentModuleIds(canonicalIds);
    }

    const allowed = new Set<string>(grantedEnabled);
    if (hasAnyOrgChild) {
      allowed.add("organization-management");
      allowed.add("org_tab_users");
    }
    if (planLabel === "basic") {
      allowed.delete("workspace-settings");
      allowed.delete("workspace-management");
    }
    return expandEquivalentModuleIds(allowed);
  }, [isFounderRole, planLabel, roleAccessContext.grantedModules, workspaceAccessMap?.moduleMap?.sections]);

  const workspaceEnabledCanonicalIds = useMemo(() => {
    const sections = Array.isArray(workspaceAccessMap?.moduleMap?.sections)
      ? workspaceAccessMap.moduleMap.sections
      : [];
    const aliasToCanonical = new Map<string, string>();
    const canonicalIds = new Set<string>();

    const addAlias = (id: string) => {
      const canonical = String(id || "").trim();
      if (!canonical) return;
      canonicalIds.add(canonical);
      aliasToCanonical.set(normalizeModuleToken(canonical), canonical);
    };

    sections.forEach((sectionItem) => {
      (Array.isArray(sectionItem?.items) ? sectionItem.items : []).forEach((item) => {
        addAlias(String(item?.id || ""));
        (Array.isArray(item?.tabs) ? item.tabs : []).forEach((tab) => {
          addAlias(String(tab?.id || ""));
        });
      });
    });

    const resolveCanonical = (raw: string) => {
      const rawTrimmed = String(raw || "").trim();
      if (canonicalIds.has(rawTrimmed)) return rawTrimmed;
      const normalized = normalizeModuleToken(raw);
      const direct = aliasToCanonical.get(normalized);
      if (direct) return direct;
      if (normalized === "administration-visitor-management") {
        const deptVisitor = aliasToCanonical.get("visitors-management");
        if (deptVisitor) return deptVisitor;
      }
      if (normalized === "housekeeping") {
        const housekeeping = aliasToCanonical.get("house-keeping");
        if (housekeeping) return housekeeping;
      }
      return rawTrimmed;
    };

    const enabledRaw = (workspaceAccessMap?.enabledModuleIds || workspaceSetup.enabledModuleIds || [])
      .map((item) => String(item || "").trim())
      .filter(Boolean);
    const enabledNormalized = new Set(enabledRaw.map((item) => normalizeModuleToken(item)));
    const hasAnyOrgChildEnabled = Array.from(ORG_CHILD_KEYS).some((key) => enabledNormalized.has(key));
    if (hasAnyOrgChildEnabled) {
      enabledRaw.push("organization-management", "org_tab_users");
    }

    return expandEquivalentModuleIds(
      enabledRaw.map(resolveCanonical).map((item) => String(item || "").trim()).filter(Boolean),
    );
  }, [workspaceAccessMap?.enabledModuleIds, workspaceAccessMap?.moduleMap?.sections, workspaceSetup.enabledModuleIds]);

  const matchedWorkspaceSection = useMemo(() => {
    const mappedSections = workspaceAccessMap?.moduleMap?.sections || [];
    return mappedSections.find(
      (item) => String(item?.sectionId || "").trim() === sectionId,
    );
  }, [sectionId, workspaceAccessMap?.moduleMap?.sections]);

  const isUsingWorkspaceSection = Boolean(matchedWorkspaceSection);

  const sectionData = useMemo(() => {
    if (matchedWorkspaceSection) return matchedWorkspaceSection;
    if (!isCardsHydrated) return null;
    return SECTION_FALLBACKS[sectionId];
  }, [isCardsHydrated, matchedWorkspaceSection, sectionId]);

  const moduleDisplayById = useMemo(() => {
    const map = new Map<string, WorkspaceModuleTab>();
    const sections = [
      ...(workspaceAccessMap?.moduleMap?.sections || []),
      ...Object.values(SECTION_FALLBACKS),
    ];
    sections.forEach((moduleSection) => {
      (Array.isArray(moduleSection?.items) ? moduleSection.items : []).forEach((item) => {
        const itemId = String(item?.id || "").trim();
        if (itemId && !map.has(itemId)) map.set(itemId, item);
        (Array.isArray(item?.tabs) ? item.tabs : []).forEach((tab) => {
          const tabId = String(tab?.id || "").trim();
          if (tabId && !map.has(tabId)) map.set(tabId, tab);
        });
      });
    });
    return map;
  }, [workspaceAccessMap?.moduleMap?.sections]);

  const routeStateDepartmentLabel = useMemo(() => {
    const currentState = (location.state as Record<string, unknown>) || {};
    if (
      currentState.fromSection === "department-accesses" &&
      currentState.departmentId === departmentId
    ) {
      return String(currentState.departmentLabel || "").trim();
    }
    return "";
  }, [departmentId, location.state]);

  const selectedDepartmentItem = useMemo(() => {
    if (!departmentId || sectionId !== "department-accesses") return null;
    const sectionItems = Array.isArray(sectionData?.items) ? sectionData.items : [];
    const mappedDepartment = sectionItems.find(
      (item) => String(item?.id || "").trim() === departmentId,
    );
    if (mappedDepartment) return mappedDepartment;
    const normalizedDynamicId = departmentId.startsWith("custom-department-")
      ? departmentId.slice("custom-department-".length)
      : departmentId;
    const workspaceDepartment = workspaceDepartments.find(
      (department) =>
        department.id === normalizedDynamicId ||
        normalizeModuleToken(department.name) === normalizedDynamicId,
    );
    if (workspaceDepartment) {
      return {
        id: departmentId,
        label: workspaceDepartment.name,
        tabs: workspaceDepartment.moduleIds.map((moduleId) => ({
          ...(moduleDisplayById.get(moduleId) || {}),
          id: moduleId,
          label: moduleDisplayById.get(moduleId)?.label || fallbackTitleFromId(moduleId),
        })),
      };
    }
    // The org-overview fetch that resolves custom department names hasn't
    // finished yet. If the click that got us here already knew the name
    // (sidebar, another card, a breadcrumb link), use it immediately instead
    // of falling back to the raw department id while we wait.
    if (routeStateDepartmentLabel) {
      return { id: departmentId, label: routeStateDepartmentLabel, tabs: [] };
    }
    return null;
  }, [departmentId, moduleDisplayById, routeStateDepartmentLabel, sectionData?.items, sectionId, workspaceDepartments]);

  // Custom departments created in Organization Management aren't part of the
  // static catalogue, so they don't come back from the workspace module map.
  // Turn them into cards here from the same org-overview fetch that backs
  // the sidebar's dynamic department section, so a newly created department
  // shows up on this page without a separate change per department.
  const customDepartmentItems = useMemo(() => {
    if (sectionId !== "department-accesses" || departmentId) return [];
    const assignedDepartmentNames = new Set(
      roleAccessContext.departmentNames
        .map((name) => String(name || "").trim().toLowerCase())
        .filter(Boolean),
    );
    const canSeeDepartmentAccess =
      isFounderRole ||
      isSuperAdmin ||
      currentRole === "admin" ||
      currentRole === "manager" ||
      assignedDepartmentNames.size > 0;
    if (!canSeeDepartmentAccess) return [];
    return workspaceDepartments
      .filter((department) => {
        const normalizedName = department.name.trim().toLowerCase();
        if (!normalizedName || DEFAULT_WORKSPACE_DEPARTMENT_NAMES.has(normalizedName)) return false;
        return (
          isFounderRole ||
          isSuperAdmin ||
          currentRole === "admin" ||
          currentRole === "manager" ||
          assignedDepartmentNames.has(normalizedName)
        );
      })
      .map((department) => ({
        id: "custom-department-" + (department.id || normalizeModuleToken(department.name)),
        label: department.name,
        tabs: department.moduleIds.map((moduleId) => ({ id: moduleId })),
      }));
  }, [
    currentRole,
    departmentId,
    isFounderRole,
    isSuperAdmin,
    roleAccessContext.departmentNames,
    sectionId,
    workspaceDepartments,
  ]);

  useEffect(() => {
    if (!departmentId || sectionId !== "department-accesses" || !selectedDepartmentItem?.label) return;
    const currentState = (location.state as Record<string, unknown>) || {};
    if (
      currentState.fromSection === "department-accesses" &&
      currentState.departmentId === departmentId &&
      currentState.departmentLabel === selectedDepartmentItem.label
    ) {
      return;
    }
    navigate(location.pathname + location.search, {
      replace: true,
      state: {
        ...currentState,
        fromSection: "department-accesses",
        departmentId,
        departmentLabel: selectedDepartmentItem.label,
      },
    });
  }, [departmentId, location.pathname, location.search, location.state, navigate, sectionId, selectedDepartmentItem?.label]);

  const cards = useMemo(() => {
    if (sectionId === "add-ons") return [];
    const profilePlanTabs = sectionId === "profile"
      ? getProfileTabItemsForPlan(planLabel, {
          roleBand: roleAccessContext.role,
          departmentNames: roleAccessContext.departmentNames,
        })
      : [];
    const rawItems = Array.isArray(sectionData?.items) ? sectionData.items : [];
    const itemsWithAttendance = sectionId === "common-modules"
      ? (rawItems.some((i) => String(i?.id || "").trim() === "attendance")
          ? rawItems
          : [...rawItems, { id: "attendance", label: "Attendance", route: "/common-modules/attendance", implemented: true, unlockedInWorkspace: true }])
      : rawItems;
    const filteredItems = sectionId === "extra-common-modules"
      ? itemsWithAttendance.filter((item) => {
          const itemId = String(item?.id || "").trim();
          return itemId !== "attendance";
        })
      : itemsWithAttendance;
    const remappedItems = filteredItems.map((item) => {
      const itemId = String(item?.id || "").trim();
      if (itemId === "website-leads" && sectionId === "key-apps")
        return { ...item, label: "All Leads", route: "/key-apps/all-leads" };
      if (itemId === "website-leads")
        return { ...item, label: "Website Leads", route: "/key-apps/website-builder/leads" };
      if (itemId === "resource-pricing")
        return { ...item, label: "Resource & Pricing" };
      return item;
    });

    const items = departmentId && sectionId === "department-accesses"
      ? (() => {
          const dept = selectedDepartmentItem || remappedItems.find(i => String(i?.id || "").trim() === departmentId);
          const tabs = dept && Array.isArray(dept.tabs) ? dept.tabs : [];
          return tabs.map(t => ({ ...t, _parentDept: dept?.label || departmentId, _parentDeptId: dept?.id || departmentId }));
        })()
      : sectionId === "department-accesses"
        ? [...remappedItems, ...customDepartmentItems]
        : remappedItems;

    return items
      .map((item): LandingCard | null => {
        const itemId = String(item?.id || "").trim();
        const itemLabel = String(item?.label || moduleDisplayById.get(itemId)?.label || fallbackTitleFromId(itemId)).trim();
        const Icon =
          ICON_BY_ID[itemId] ||
          (itemId.startsWith("custom-department-") ? resolveDepartmentIcon(itemLabel) : undefined);
        const iconNode = Icon ? <Icon size={26} /> : undefined;
        const routedItem = normalizeLegacyRoute(String(item?.route || DEFAULT_SECTION_ROUTES[itemId] || "").trim()) || undefined;
        const parentDepartmentLabel = String(item?._parentDept || "").trim();
        const parentDepartmentId = String(item?._parentDeptId || "").trim();
        const departmentRouteState = parentDepartmentLabel
          ? {
              fromSection: "department-accesses",
              departmentId: parentDepartmentId,
              departmentLabel: parentDepartmentLabel,
              moduleId: itemId,
            }
          : undefined;

        if (sectionId === "profile") {
          const profileTab = profilePlanTabs.find((tab) => tab.id === itemId);
          if (!profileTab) return null;
          const isEnabled = profileTab.unlocked;
          return {
            id: itemId,
            title: itemLabel,
            route: isEnabled ? routedItem : undefined,
            icon: iconNode,
            isEnabled,
            isInteractive: isEnabled && Boolean(routedItem),
            upgradeLocked: !isEnabled,
          };
        }

        if (sectionId === "department-accesses" && !departmentId) {
          const tabs = Array.isArray(item?.tabs) ? item.tabs : [];
          const unlockedChildren = tabs.filter((tab) => {
            const tabId = String(tab?.id || "").trim();
            const workspaceUnlocked = isUsingWorkspaceSection
              ? hasEquivalentModuleId(workspaceEnabledCanonicalIds, tabId)
              : hasEquivalentModuleId(workspaceEnabledCanonicalIds, tabId) || hasEquivalentModuleId(enabledIds, tabId);
            const roleUnlocked = hasEquivalentModuleId(roleAllowedModuleIds, tabId);
            return Boolean(workspaceUnlocked && roleUnlocked);
          });
          const hasUnlockedChildren = unlockedChildren.length > 0;
          return {
            id: itemId,
            title: itemLabel,
            route: hasUnlockedChildren ? `/department-accesses/${itemId}` : undefined,
            icon: iconNode,
            state: {
              fromSection: "department-accesses",
              departmentId: itemId,
              departmentLabel: itemLabel,
            },
            isEnabled: hasUnlockedChildren,
            isInteractive: hasUnlockedChildren,
            upgradeLocked: !hasUnlockedChildren,
            disabledTitle: !hasUnlockedChildren ? "Upgrade plan to unlock this" : undefined,
            helperText:
              unlockedChildren.length > 0
                ? `${unlockedChildren.length} active module${unlockedChildren.length > 1 ? "s" : ""} inside`
                : "Department modules",
          };
        }

        const basicPlanLocked = planLabel === "basic" && BASIC_PLAN_HARD_LOCK_IDS.has(itemId);
        const workspaceUnlocked = isUsingWorkspaceSection
          ? (hasEquivalentModuleId(workspaceEnabledCanonicalIds, itemId) || (sectionId === "common-modules" && hasEquivalentModuleId(enabledIds, itemId)))
          : hasEquivalentModuleId(workspaceEnabledCanonicalIds, itemId) || hasEquivalentModuleId(enabledIds, itemId);
        const roleUnlocked = hasEquivalentModuleId(roleAllowedModuleIds, itemId);
        const isEnabled = Boolean(workspaceUnlocked && roleUnlocked && !basicPlanLocked);
        const upgradeLocked = Boolean(basicPlanLocked || !workspaceUnlocked);
        return {
          id: itemId,
          title: itemLabel,
          route: routedItem,
          icon: iconNode,
          state: departmentRouteState,
          isEnabled,
          isInteractive: Boolean(routedItem),
          upgradeLocked,
          disabledTitle:
            upgradeLocked
              ? "Upgrade plan to unlock this"
              : !roleUnlocked
                ? "You do not have access to this module"
                : undefined,
        };
      })
      .filter(Boolean) as LandingCard[];
  }, [
    departmentId,
    roleAccessContext.departmentNames,
    customDepartmentItems,
    enabledIds,
    isUsingWorkspaceSection,
    planLabel,
    roleAllowedModuleIds,
    sectionData,
    moduleDisplayById,
    selectedDepartmentItem,
    sectionId,
    roleAccessContext.role,
    workspaceEnabledCanonicalIds,
  ]);

  // Add-Ons page: every module with its group label — sections first (Common
  // Modules, Extra Common Modules, Key Apps, Core Modules), then each
  // department's modules labelled with the department name. The accordion
  // below groups these by label, so a module living in two places (e.g.
  // Website Builder in Key Apps and Tech Department) appears inside both of
  // its dropdowns.
  const addOnModules = useMemo(() => {
    if (sectionId !== "add-ons") return [] as AddOnModuleCard[];

    const mappedSections = Array.isArray(workspaceAccessMap?.moduleMap?.sections)
      ? workspaceAccessMap.moduleMap.sections
      : [];
    const findSection = (id: SectionType): WorkspaceModuleSection =>
      mappedSections.find((item) => String(item?.sectionId || "").trim() === id) ||
      SECTION_FALLBACKS[id];

    const isItemUnlocked = (itemId: string) => {
      const basicPlanLocked = planLabel === "basic" && BASIC_PLAN_HARD_LOCK_IDS.has(itemId);
      const workspaceUnlocked =
        hasEquivalentModuleId(workspaceEnabledCanonicalIds, itemId) || hasEquivalentModuleId(enabledIds, itemId);
      const roleUnlocked = hasEquivalentModuleId(roleAllowedModuleIds, itemId);
      return Boolean(workspaceUnlocked && roleUnlocked && !basicPlanLocked);
    };

    const GROUP_LABELS: Record<string, string> = {
      "common-modules": "Common Modules",
      "extra-common-modules": "Extra Common Modules",
      "key-apps": "Key Apps",
      "founder-core-modules": "Core Modules",
    };

    const entries: AddOnModuleCard[] = [];
    const pushModule = (
      item: WorkspaceModuleItem | WorkspaceModuleTab,
      groupLabel: string,
      departmentContext?: { departmentId: string; departmentLabel: string },
    ) => {
      const itemId = String(item?.id || "").trim();
      if (!itemId) return;
      const Icon = ICON_BY_ID[itemId];
      const unlocked = isItemUnlocked(itemId);
      const route =
        normalizeLegacyRoute(String(item?.route || DEFAULT_SECTION_ROUTES[itemId] || "").trim()) || undefined;
      entries.push({
        id: itemId,
        title: String(item?.label || itemId).trim(),
        icon: Icon ? <Icon size={26} /> : undefined,
        isEnabled: unlocked,
        upgradeLocked: !unlocked,
        route: unlocked ? route : undefined,
        state: departmentContext
          ? {
              fromSection: "department-accesses",
              departmentId: departmentContext.departmentId,
              departmentLabel: departmentContext.departmentLabel,
              moduleId: itemId,
            }
          : undefined,
        groupLabel,
        unlocked,
      });
    };

    ADD_ON_SECTION_ORDER.forEach((secId) => {
      const secData = findSection(secId);
      const rawItems = Array.isArray(secData?.items) ? secData.items : [];
      // Mirror the section pages: Attendance lives under Common Modules and
      // Website Leads keeps the website-facing label everywhere.
      const items = (secId === "extra-common-modules"
        ? rawItems.filter((item) => String(item?.id || "").trim() !== "attendance")
        : rawItems
      ).map((item) =>
        String(item?.id || "").trim() === "website-leads"
          ? { ...item, label: "Website Leads" }
          : item,
      );
      items.forEach((item) => pushModule(item, GROUP_LABELS[secId]));
    });

    const deptSection = findSection("department-accesses");
    (Array.isArray(deptSection?.items) ? deptSection.items : []).forEach((dept) => {
      const deptId = String(dept?.id || "").trim();
      const deptLabel = String(dept?.label || DEPARTMENT_LABELS[deptId] || deptId).trim();
      (Array.isArray(dept?.tabs) ? dept.tabs : []).forEach((tab) => pushModule(tab, deptLabel, {
        departmentId: deptId,
        departmentLabel: deptLabel,
      }));
    });

    return entries;
  }, [
    enabledIds,
    planLabel,
    roleAllowedModuleIds,
    sectionId,
    workspaceAccessMap?.moduleMap?.sections,
    workspaceEnabledCanonicalIds,
  ]);

  const addOnGroups = useMemo(() => {
    if (sectionId !== "add-ons") return [] as AddOnGroup[];

    const grouped = new Map<string, AddOnModuleCard[]>();
    addOnModules.forEach((card) => {
      const key = card.groupLabel;
      if (!grouped.has(key)) grouped.set(key, []);
      grouped.get(key)?.push(card);
    });

    const groupCards = (label: string) => grouped.get(label) || [];
    const sectionLabels = new Set<string>(
      ADD_ON_GROUP_ORDER.map((group) => group.label),
    );

    const groups: AddOnGroup[] = ADD_ON_GROUP_ORDER
      .map((group) => {
        if (group.key !== "department-accesses") {
          return { key: group.key, label: group.label, roman: group.roman, cards: groupCards(group.label) };
        }

        // Department cards carry their department's name as groupLabel, so
        // bucket by that. Always list all 7 departments, even ones with no
        // modules yet.
        const departments = ADD_ON_DEPARTMENT_ORDER.map((deptLabel) => ({
          key: deptLabel,
          label: deptLabel,
          cards: groupCards(deptLabel),
        })).sort((a, b) => {
          const enabledDelta = b.cards.filter((card) => card.unlocked).length - a.cards.filter((card) => card.unlocked).length;
          if (enabledDelta !== 0) return enabledDelta;
          const cardDelta = b.cards.length - a.cards.length;
          if (cardDelta !== 0) return cardDelta;
          return a.label.localeCompare(b.label);
        });
        grouped.forEach((deptCards, label) => {
          if (sectionLabels.has(label)) return;
          if (!departments.some((item) => item.key === label)) {
            departments.push({ key: label, label, cards: deptCards });
          }
        });

        return { key: group.key, label: group.label, roman: group.roman, cards: [], departments };
      })
      .filter((group) => (group.departments ? group.departments.length > 0 : group.cards.length > 0));

    return groups;
  }, [addOnModules, sectionId]);

  const pageTitle = departmentId && sectionId === "department-accesses"
    ? String(selectedDepartmentItem?.label || DEPARTMENT_LABELS[departmentId] || departmentTitleFallback(departmentId))
    : SECTION_TITLES[sectionId];

  return (
    <PageFrame>
      <div className="md:p-6">
        <div
          className="mb-4 md:mb-6"
          data-tour={
            sectionId === "add-ons" && isCardsHydrated
              ? "addons-overview"
              : undefined
          }
        >
          <h2 className="text-title font-pmedium uppercase text-primary">{pageTitle}</h2>
          {sectionId === "add-ons" ? (
            <p className="mt-1 text-sm text-slate-500">
              {isCardsHydrated ? addOnModules.filter((module) => module.unlocked).length : 0} enabled &middot;{" "}
              {isCardsHydrated ? addOnModules.filter((module) => !module.unlocked).length : 0} locked
            </p>
          ) : null}
        </div>
        {!isCardsHydrated && !sectionData ? (
          sectionId === "add-ons" ? (
            <div className="space-y-5 animate-pulse">
              {Array.from({ length: 5 }).map((_, index) => (
                <div
                  key={`addons-skeleton-${index}`}
                  className="h-[76px] rounded-3xl border border-slate-200 bg-gray-200"
                />
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 animate-pulse">
              {Array.from({ length: 6 }).map((_, index) => (
                <div key={`cards-skeleton-${index}`} className="h-60 rounded-2xl bg-gray-200" />
              ))}
            </div>
          )
        ) : sectionId === "add-ons" ? (
          addOnGroups.length === 0 ? (
            <p className="text-sm text-slate-500">
              Nothing here — every module available to you is already unlocked.
            </p>
          ) : (
            <div
              className="space-y-5"
              data-tour={isCardsHydrated ? "addons-groups" : undefined}
            >
              {addOnGroups.map((group) => {
                const isDeptGroup = group.key === "department-accesses";
                const enabledCards = [...group.cards].filter((card) => card.unlocked).sort((a, b) => a.title.localeCompare(b.title));
                const disabledCards = [...group.cards].filter((card) => !card.unlocked).sort((a, b) => a.title.localeCompare(b.title));
                const departments = group.departments || [];
                const enabledDepartmentCount = departments.filter((department) =>
                  department.cards.some((card) => card.unlocked),
                ).length;
                const lockedDepartmentCount = departments.length - enabledDepartmentCount;

                return (
                  <div
                    key={group.key}
                    className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm"
                    data-tour={
                      isCardsHydrated
                        ? `addons-group-${group.key}`
                        : undefined
                    }
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setOpenAddOnGroup((prev) => (prev === group.key ? "" : group.key));
                        setOpenAddOnDepartment("");
                      }}
                      className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left sm:px-5 sm:py-4"
                    >
                      <div>
                        <h3 className="text-[15px] font-pmedium uppercase tracking-wide text-slate-800">
                          {group.roman}. {group.label}
                        </h3>
                        <p className="mt-1 text-[11px] text-slate-500">
                          {isDeptGroup ? enabledDepartmentCount : enabledCards.length} enabled &middot;{" "}
                          {isDeptGroup ? lockedDepartmentCount : disabledCards.length} locked
                          {isDeptGroup ? ` · ${departments.length} departments` : ""}
                        </p>
                      </div>
                      <ChevronDown
                        className={`h-4 w-4 shrink-0 text-slate-500 transition-transform duration-200 ${
                          openAddOnGroup === group.key ? "rotate-180" : ""
                        }`}
                      />
                    </button>

                    {openAddOnGroup === group.key ? (
                      <div className="border-t border-slate-200 p-3 sm:p-5">
                        {!isDeptGroup ? (
                          <div className="space-y-5">
                            <div className={enabledCards.length > 0 ? "space-y-3" : "hidden"}>
                              <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-emerald-600">Enabled</p>
                              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3 lg:grid-cols-4 xl:grid-cols-5">
                                {enabledCards.map((card) => {
                                  return (
                                    <CompactAddOnCard
                                      key={`addon-enabled-${card.id}`}
                                      title={card.title}
                                      icon={card.icon}
                                      route={card.route}
                                      state={{ fromSection: "add-ons" }}
                                    />
                                  );
                                })}
                              </div>
                            </div>

                            {disabledCards.length > 0 ? (
                              <div className="space-y-3">
                                <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-slate-400">Locked</p>
                                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3 lg:grid-cols-4 xl:grid-cols-5">
                                  {disabledCards.map((card) => (
                                    <CompactAddOnCard
                                      key={`addon-disabled-${card.id}`}
                                      title={card.title}
                                      icon={card.icon}
                                      locked
                                      onClick={upgradePlanCards.length > 0 ? () => setIsUpgradeModalOpen(true) : undefined}
                                    />
                                  ))}
                                </div>
                              </div>
                            ) : null}
                          </div>
                        ) : (
                          <div className="space-y-4">
                            {[...(group.departments || [])]
                              .sort((a, b) => {
                                const enabledDelta =
                                  b.cards.filter((card) => card.unlocked).length -
                                  a.cards.filter((card) => card.unlocked).length;
                                if (enabledDelta !== 0) return enabledDelta;
                                const cardDelta = b.cards.length - a.cards.length;
                                if (cardDelta !== 0) return cardDelta;
                                return a.label.localeCompare(b.label);
                              })
                              .map((department) => {
                              const deptOpen = openAddOnDepartment === department.key;
                              const enabledDeptCards = [...department.cards]
                                .filter((card) => card.unlocked)
                                .sort((a, b) => a.title.localeCompare(b.title));
                              const disabledDeptCards = [...department.cards]
                                .filter((card) => !card.unlocked)
                                .sort((a, b) => a.title.localeCompare(b.title));

                              return (
                                <div key={department.key} className="overflow-hidden rounded-2xl border border-slate-200 bg-slate-50">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setOpenAddOnDepartment((prev) =>
                                        prev === department.key ? "" : department.key,
                                      )
                                    }
                                    className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left"
                                  >
                                    <div>
                                      <h4 className="text-sm font-pmedium uppercase tracking-wide text-slate-700">
                                        {department.label}
                                      </h4>
                                      <p className="mt-1 text-[11px] text-slate-500">
                                        {enabledDeptCards.length} enabled &middot; {disabledDeptCards.length} locked
                                      </p>
                                    </div>
                                    <ChevronDown
                                      className={`h-4 w-4 shrink-0 text-slate-500 transition-transform duration-200 ${
                                        deptOpen ? "rotate-180" : ""
                                      }`}
                                    />
                                  </button>

                                  {deptOpen ? (
                                    <div className="border-t border-slate-200 p-3 sm:p-4">
                                      <div className="space-y-5">
                                        <div className={enabledDeptCards.length > 0 ? "space-y-3" : "hidden"}>
                                        <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-emerald-600">Enabled</p>
                                        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3 lg:grid-cols-4 xl:grid-cols-5">
                                          {enabledDeptCards.map((card) => {
                                              return (
                                                <CompactAddOnCard
                                                  key={`dept-enabled-${card.id}`}
                                                  title={card.title}
                                                  icon={card.icon}
                                                  route={card.route}
                                                  state={card.state || { fromSection: "add-ons" }}
                                                />
                                              );
                                            })}
                                        </div>
                                        </div>

                                        {disabledDeptCards.length > 0 ? (
                                          <div className="space-y-3">
                                            <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-slate-400">Locked</p>
                                            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3 lg:grid-cols-4 xl:grid-cols-5">
                                              {disabledDeptCards.map((card) => (
                                                <CompactAddOnCard
                                                  key={`dept-disabled-${card.id}`}
                                                  title={card.title}
                                                  icon={card.icon}
                                                  locked
                                                  onClick={upgradePlanCards.length > 0 ? () => setIsUpgradeModalOpen(true) : undefined}
                                                />
                                              ))}
                                            </div>
                                          </div>
                                        ) : null}
                                      </div>
                                    </div>
                                  ) : null}
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    ) : null}
                  </div>
                );
              })}
            </div>
          )
        ) : (
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 md:gap-4 lg:grid-cols-3 xl:grid-cols-4">
            {cards.map((card) => (
              <div key={card.id} className="grid">
                {card.isEnabled && card.route ? (
                  <DashboardModuleCard
                    icon={card.icon}
                    title={card.title}
                    route={card.route}
                    description={card.helperText}
                    color={MODULE_CARD_COLOR}
                    state={card.state || { fromSection: sectionId }}
                  />
                ) : card.isEnabled ? (
                  <StaticDashboardModuleCard title={card.title} icon={card.icon} color={MODULE_CARD_COLOR} />
                ) : (
                  <LockedDashboardModuleCard
                    title={card.title}
                    icon={card.icon}
                    color={MODULE_CARD_COLOR}
                    helperText={card.helperText}
                    onClick={
                      card.upgradeLocked && upgradePlanCards.length > 0
                        ? () => setIsUpgradeModalOpen(true)
                        : undefined
                    }
                  />
                )}
              </div>
            ))}
          </div>
        )}
      </div>
      {isUpgradeModalOpen ? (
        <UpgradePlanModal
          currentPlan={planLabel as PlanType}
          onClose={() => setIsUpgradeModalOpen(false)}
        />
      ) : null}
    </PageFrame>
  );
};

export default ModuleCardsLanding;
