import {
  BadgeCheck,
  BadgeIndianRupee,
  Building2,
  CreditCard,
  KeyRound,
  LogOut,
  Mail,
  MapPin,
  PackageCheck,
  Phone,
  ShieldCheck,
  UserRound,
} from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import PageShell from "../../components/page/PageShell";
import HeroBanner from "../../components/page/HeroBanner";
import MetricCardGrid, { type MetricCard } from "../../components/page/MetricCardGrid";
import ModuleGridSection, { type ModuleGridItem } from "../../components/page/ModuleGridSection";
import profileDashboardBanner from "../../assets/profile-dashboard-banner.png";
import useAuth from "../../hooks/useAuth";
import useAxiosPrivate from "../../hooks/useAxiosPrivate";
import useDashboardAccess from "../../hooks/useDashboardAccess";
import useWorkspacePreferences from "../../hooks/useWorkspacePreferences";
import { getAssets } from "../../services/assets";
import { getMyPayslips } from "../../services/finance";
import {
  DashboardSection,
} from "../Administration/AdministrationModuleDashboardShared";
import { canRequestResignation, getProfileTabItemsForPlan, type ProfileTabId } from "./profileAccess";

const ICONS: Record<ProfileTabId, typeof UserRound> = {
  "company-profile": Building2,
  "my-profile": UserRound,
  "change-password": KeyRound,
  "assigned-assets": PackageCheck,
  payslips: BadgeIndianRupee,
  "exit-request": LogOut,
  "plan-billing": CreditCard,
};

const MODULE_COPY: Record<ProfileTabId, string> = {
  "company-profile": "Maintain unit identity, branding, location and unit preferences",
  "my-profile": "Review personal, contact and employment information",
  "change-password": "Update account credentials and password security",
  "assigned-assets": "View equipment and assets currently assigned to you",
  payslips: "Open available salary statements and payroll records",
  "exit-request": "Submit and track your resignation request workflow",
  "plan-billing": "Review the active plan, billing cycle and renewals",
};

const MODULE_COLORS: Record<ProfileTabId, string> = {
  "company-profile": "#2563EB",
  "my-profile": "#0D9488",
  "change-password": "#7C3AED",
  "assigned-assets": "#EA580C",
  payslips: "#059669",
  "exit-request": "#E11D48",
  "plan-billing": "#0891B2",
};

const CUSTOM_MODULE_IDS = new Set<ProfileTabId>([
  "assigned-assets",
  "payslips",
  "exit-request",
]);

const titleCase = (value: unknown) =>
  String(value || "")
    .trim()
    .replace(/[_-]+/g, " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());

const DetailRow = ({
  icon,
  label,
  value,
}: {
  icon: ReactNode;
  label: string;
  value: string;
}) => (
  <div className="flex min-h-[66px] items-center gap-3 border-b border-slate-100 px-5 py-3 last:border-b-0">
    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-700">
      {icon}
    </div>
    <div className="min-w-0 flex-1">
      <p className="text-[9px] font-pmedium uppercase tracking-[0.08em] text-slate-400">{label}</p>
      <p className="mt-1 truncate text-[11px] font-pmedium text-slate-800">{value}</p>
    </div>
  </div>
);

export default function ProfileDashboard() {
  const { auth } = useAuth();
  const axiosPrivate = useAxiosPrivate();
  const { plan, roleBand, departmentNames, isLoading } = useDashboardAccess();
  const { location: workspaceLocation } = useWorkspacePreferences();
  const user = (auth?.user || {}) as Record<string, any>;
  const normalizedPlan = String(plan || "basic").trim().toLowerCase();
  const displayName =
    String(user.name || "").trim() ||
    `${String(user.firstName || "").trim()} ${String(user.lastName || "").trim()}`.trim() ||
    "User";
  const email = String(user.email || "").trim() || "Not available";
  const phone = String(user.phone || user.mobile || "").trim() || "Not available";
  const rawRole = user.workspaceMembership?.role || user.role || roleBand || "member";
  const roleLabel = titleCase(String(rawRole).toLowerCase() === "owner" ? "founder" : rawRole);
  // Founders and super admins cover every department (same wording as My Profile).
  const departmentLabel = ["owner", "super_admin"].includes(String(roleBand))
    ? "All Departments"
    : departmentNames.length > 0
      ? departmentNames.join(", ")
      : titleCase(user.department || user.departmentName || "Not assigned");
  const workspaceLabel = String(
    user.workspaceMembership?.workspaceName ||
      user.workspace?.businessName ||
      user.companyName ||
      user.tenantCompanyName ||
      "Current unit",
  ).trim();
  // The unit's city/state/country from workspace settings (Company Profile's source).
  const locationLabel = String(
    workspaceLocation || user.workspace?.location || user.location || user.city || "Not available",
  ).trim();
  const modules = getProfileTabItemsForPlan(normalizedPlan, {
    roleBand,
    departmentNames,
  });
  const standardModules = modules.filter((item) => !CUSTOM_MODULE_IDS.has(item.id));
  const customModules = modules.filter((item) => CUSTOM_MODULE_IDS.has(item.id));
  const hasCustomProfileModules = customModules.length > 0;
  const userId = String(user._id || user.id || user.userId || "").trim();
  const profileFields = [displayName, email, phone, roleLabel, workspaceLabel];
  const completedFields = profileFields.filter(
    (value) => value && value !== "Not available" && value !== "Current unit",
  ).length;
  const profileReadiness = Math.round((completedFields / profileFields.length) * 100);
  const [customSummary, setCustomSummary] = useState<{
    assignedAssets: number | null;
    payslips: number | null;
    activeResignations: number | null;
  }>({ assignedAssets: null, payslips: null, activeResignations: null });
  const [isCustomSummaryLoading, setIsCustomSummaryLoading] = useState(false);

  useEffect(() => {
    if (!hasCustomProfileModules) {
      setCustomSummary({ assignedAssets: null, payslips: null, activeResignations: null });
      setIsCustomSummaryLoading(false);
      return;
    }

    let mounted = true;
    setIsCustomSummaryLoading(true);

    Promise.allSettled([
      getAssets(),
      getMyPayslips(),
      axiosPrivate.get("/api/hr/resignation-management/requests/me"),
    ]).then((results) => {
      if (!mounted) return;

      const [assetResult, payslipResult, resignationResult] = results;
      let assignedAssets: number | null = null;
      let payslips: number | null = null;
      let activeResignations: number | null = null;

      if (assetResult.status === "fulfilled") {
        const response = assetResult.value as any;
        const assets = Array.isArray(response?.data?.assets)
          ? response.data.assets
          : Array.isArray(response?.assets)
            ? response.assets
            : [];
        assignedAssets = assets.reduce((total: number, asset: any) => {
          const allocated = Array.isArray(asset?.allocations)
            ? asset.allocations
                .filter((allocation: any) => String(allocation?.userId || "") === userId)
                .reduce((sum: number, allocation: any) => sum + Number(allocation?.quantity || 0), 0)
            : 0;
          const legacyMatch =
            String(asset?.assignedToUserId || "") === userId ||
            String(asset?.assignedTo || "").trim().toLowerCase() === displayName.toLowerCase();
          return total + (allocated || (legacyMatch ? 1 : 0));
        }, 0);
      }

      if (payslipResult.status === "fulfilled") {
        const response = payslipResult.value as any;
        const list = Array.isArray(response?.payslips)
          ? response.payslips
          : Array.isArray(response)
            ? response
            : [];
        payslips = list.length;
      }

      if (resignationResult.status === "fulfilled") {
        const requests = resignationResult.value?.data?.data?.requests;
        const list = Array.isArray(requests) ? requests : [];
        activeResignations = list.filter((request: any) => {
          const status = String(request?.status || "").trim().toLowerCase();
          return !["rejected", "completed", "cancelled", "withdrawn"].includes(status);
        }).length;
      }

      setCustomSummary({ assignedAssets, payslips, activeResignations });
      setIsCustomSummaryLoading(false);
    });

    return () => {
      mounted = false;
    };
  }, [axiosPrivate, displayName, hasCustomProfileModules, userId]);

  const moduleItems = (items: typeof modules): ModuleGridItem[] =>
    items.map((item) => {
      const Icon = ICONS[item.id];
      return {
        icon: <Icon size={19} />,
        title: item.label,
        route: item.route,
        description: MODULE_COPY[item.id],
        color: MODULE_COLORS[item.id],
        state: { fromSection: "profile-dashboard", moduleTitle: item.label },
      };
    });

  const profileMetricCards: MetricCard[] = [
    {
      icon: UserRound,
      label: "My Profile",
      value: `${profileReadiness}%`,
      note: `${completedFields} of ${profileFields.length} essential details ready`,
      badge: profileReadiness === 100 ? "Complete" : "Review",
      progress: profileReadiness,
      tone: "blue",
    },
    {
      icon: Building2,
      label: "Unit Profile",
      value: workspaceLabel,
      note: "Identity, branding and unit details",
      badge: "Current unit",
      progress: workspaceLabel === "Current unit" ? 0 : 100,
      tone: "cyan",
    },
    {
      icon: KeyRound,
      label: "Password Security",
      value: "Available",
      note: "Password and credential controls",
      badge: "Secure",
      progress: 100,
      tone: "violet",
    },
    {
      icon: CreditCard,
      label: "Plan & Billing",
      value: titleCase(normalizedPlan),
      note: "Plan, billing cycle and renewal details",
      badge: "Active plan",
      progress: 100,
      tone: "emerald",
    },
  ];

  const selfServiceMetricCards: MetricCard[] = [
    {
      icon: PackageCheck,
      label: "Assigned Assets",
      value: isCustomSummaryLoading ? "..." : (customSummary.assignedAssets ?? "—"),
      note: "Asset units currently assigned to you",
      badge: "Assigned",
      progress: customSummary.assignedAssets ? 100 : 0,
      tone: "amber",
    },
    {
      icon: BadgeIndianRupee,
      label: "Payslips",
      value: isCustomSummaryLoading ? "..." : (customSummary.payslips ?? "—"),
      note: "Salary statements available in your profile",
      badge: "Available",
      progress: customSummary.payslips ? 100 : 0,
      tone: "emerald",
    },
    ...(canRequestResignation(roleBand) ? [{
      icon: LogOut,
      label: "Resignation Requests",
      value: isCustomSummaryLoading ? "..." : (customSummary.activeResignations ?? "—"),
      note: "Requests currently under review",
      badge: customSummary.activeResignations ? "In review" : "None",
      progress: customSummary.activeResignations ? 100 : 0,
      tone: "rose" as const,
    }] : []),
  ];

  return (
    <PageShell>
        <HeroBanner
          tourId="profile-hub-banner"
          image={profileDashboardBanner}
          titlePrimary="Profile"
          titleAccent="Dashboard"
          description="A single view of your identity, unit access, account security, billing, and employee self-service modules."
          tags={["Personal Details", "Unit Access", "Security", "Plan & Billing"]}
        />

        {isLoading ? (
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            {Array.from({ length: 4 }, (_, index) => (
              <div key={index} className="h-[112px] animate-pulse rounded-2xl bg-slate-100" />
            ))}
          </div>
        ) : (
          <MetricCardGrid tourId="profile-hub-stats" columns={4} cards={profileMetricCards} />
        )}

        {hasCustomProfileModules ? (
          <MetricCardGrid tourId="profile-hub-self-service" columns={canRequestResignation(roleBand) ? 3 : 2} cards={selfServiceMetricCards} />
        ) : null}

        <ModuleGridSection
          tourId="profile-hub-modules"
          title="Profile modules"
          description="Open the relevant profile module; the existing tabs and workflows remain unchanged."
          items={moduleItems(standardModules)}
        />

        {customModules.length > 0 ? (
          <div className="border-t border-slate-100 pt-4">
            <ModuleGridSection
              tourId="profile-hub-custom-modules"
              title="Custom plan modules"
              description="Employee self-service records and requests included with the Custom plan."
              items={moduleItems(customModules)}
            />
          </div>
        ) : null}

        <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
          <DashboardSection
            title="Account snapshot"
            dataTour="profile-hub-snapshot"
            subtitle="Current identity and unit details available to your profile."
            bodyClassName="p-0"
          >
            <DetailRow icon={<UserRound size={17} />} label="Full name" value={displayName} />
            <DetailRow icon={<Mail size={17} />} label="Email address" value={email} />
            <DetailRow icon={<Phone size={17} />} label="Phone number" value={phone} />
            <DetailRow icon={<Building2 size={17} />} label="Unit" value={workspaceLabel} />
          </DashboardSection>

          <DashboardSection
            title="Access and security"
            dataTour="profile-hub-access"
            subtitle="Plan, role, department, and credential controls for this account."
            bodyClassName="p-0"
          >
            <DetailRow icon={<ShieldCheck size={17} />} label="Unit role" value={roleLabel} />
            <DetailRow icon={<BadgeCheck size={17} />} label="Department access" value={departmentLabel} />
            <DetailRow icon={<MapPin size={17} />} label="Unit location" value={locationLabel} />
            <DetailRow icon={<KeyRound size={17} />} label="Password security" value="Password controls available" />
          </DashboardSection>
        </div>
    </PageShell>
  );
}
