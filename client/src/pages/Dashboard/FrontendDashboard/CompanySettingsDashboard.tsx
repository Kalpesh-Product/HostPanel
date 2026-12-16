/**
 * CompanySettingsDashboard — main dashboard orchestrator (/dashboard index).
 * Picks the correct plan-tier dashboard and wires up the upgrade-plan modal.
 */
import { useEffect, useMemo, useState } from "react";
import { CalendarClock } from "lucide-react";
import { useLocation, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import DashboardMasthead from "@/components/page/DashboardMasthead";
import PageFrame from "../../../components/Pages/PageFrame";
import useAuth from "../../../hooks/useAuth";
import useAxiosPrivate from "../../../hooks/useAxiosPrivate";
import useDashboardAccess from "../../../hooks/useDashboardAccess";
import useWorkspacePreferences from "../../../hooks/useWorkspacePreferences";
import { PlanBadge } from "./dashboard/DashboardShared";
import { getGreeting } from "./dashboard/dashboardUtils";
import BasicDashboard from "./dashboard/BasicDashboard";
import ProfessionalDashboard from "./dashboard/ProfessionalDashboard";
import CustomDashboard from "./dashboard/CustomDashboard";
import ModuleAccessDashboard from "./dashboard/ModuleAccessDashboard";
import PlanDashboardSkeleton from "./dashboard/PlanDashboardSkeleton";
import { UpgradePlanModal } from "./ModuleCardsLanding";
import PlanRenewModal from "../../../components/PlanRenewModal";

const WorkspaceClock = ({
  timezone,
  location,
}: {
  timezone: string;
  location: string;
}) => {
  const [tick, setTick] = useState(new Date());

  useEffect(() => {
    const timer = setInterval(() => setTick(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const timeLabel = useMemo(() => {
    try {
      return new Intl.DateTimeFormat("en-US", {
        timeZone: timezone,
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hour12: true,
      }).format(tick);
    } catch {
      return "";
    }
  }, [tick, timezone]);

  if (!timeLabel) return null;

  return (
    <>
      {` | `}
      <span className="inline-block whitespace-nowrap" aria-label={timeLabel}>
        {timeLabel.split("").map((ch, i) =>
          /[0-9]/.test(ch) ? (
            <span key={i} className="inline-block w-[0.665em] text-center">
              {ch}
            </span>
          ) : (
            <span key={i}>{ch}</span>
          ),
        )}
      </span>
      {location ? ` - ${location}` : ""}
    </>
  );
};

const DEFAULT_WORKSPACE_DEPARTMENT_NAMES = new Set([
  "hr",
  "administration",
  "sales",
  "finance",
  "maintenance",
  "technology",
  "it",
]);
const CompanySettingsDashboard = () => {
  const { auth } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const access = useDashboardAccess();
  const workspacePreferences = useWorkspacePreferences();
  const axiosPrivate = useAxiosPrivate();
  const [now, setNow] = useState(new Date());
  const [showUpgradeModal, setShowUpgradeModal] = useState(false);
  const [showRenewModal, setShowRenewModal] = useState(false);

  // Drives the free-trial day-count callout below the greeting banner's plan
  // badge — this dashboard is where founders actually land, so the trial
  // status belongs here rather than tucked away in Company Profile.
  const { data: planSummary } = useQuery({
    queryKey: ["planBillingSummary"],
    queryFn: async () => {
      const res = await axiosPrivate.get("/api/plan-billing/summary");
      return res?.data?.data;
    },
  });
  const trialDaysLeft = (() => {
    if (!planSummary?.isTrialing || !planSummary?.trialEndAt) return null;
    const diffMs = new Date(planSummary.trialEndAt).getTime() - Date.now();
    return Math.max(0, Math.ceil(diffMs / (24 * 60 * 60 * 1000)));
  })();
  const professionalPlanDaysLeft = (() => {
    if (access.plan !== "professional") return null;
    if (trialDaysLeft != null) return trialDaysLeft;
    if (!planSummary?.planExpiryDate) return null;

    const expiryTime = new Date(planSummary.planExpiryDate).getTime();
    if (Number.isNaN(expiryTime)) return null;

    return Math.max(
      0,
      Math.ceil((expiryTime - Date.now()) / (24 * 60 * 60 * 1000)),
    );
  })();

  const downgradedPlanLabel =
    String(planSummary?.purchasedPlan || "").toLowerCase() === "custom"
      ? "Custom"
      : String(planSummary?.purchasedPlan || "").toLowerCase() ===
          "professional"
        ? "Professional"
        : "Paid";

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    setNow(new Date());
  }, [workspacePreferences.timezone, access.workspaceName]);

  const founderName = useMemo(() => {
    const user = (auth?.user || {}) as {
      firstName?: string;
      lastName?: string;
      name?: string;
    };
    const full = `${user.firstName || ""} ${user.lastName || ""}`.trim();
    return full || user.name || "Founder";
  }, [auth?.user]);

  const { greeting, todayLabel } = useMemo(() => {
    const timezone = workspacePreferences.timezone;

    try {
      const hourPart = new Intl.DateTimeFormat("en-US", {
        timeZone: timezone,
        hour: "2-digit",
        hourCycle: "h23",
      })
        .formatToParts(now)
        .find((part) => part.type === "hour")?.value;
      const workspaceHour = Number(hourPart);

      return {
        greeting: `${getGreeting(Number.isFinite(workspaceHour) ? workspaceHour : now.getHours())}, ${founderName}`,
        todayLabel: new Intl.DateTimeFormat("en-IN", {
          timeZone: timezone,
          weekday: "long",
          day: "numeric",
          month: "long",
          year: "numeric",
        }).format(now),
      };
    } catch {
      return {
        greeting: `${getGreeting(now.getHours())}, ${founderName}`,
        todayLabel: now.toLocaleDateString("en-IN", {
          weekday: "long",
          day: "numeric",
          month: "long",
          year: "numeric",
        }),
      };
    }
  }, [founderName, now, workspacePreferences.timezone]);

  const isCompanySettings = location.pathname.startsWith("/company-settings");
  const pageTitle = isCompanySettings ? "Company Settings" : "Dashboard";

  // Only founder/super_admin see the plan-tier dashboard and the upgrade nudge.
  const isFounderOrSuperAdmin =
    access.roleBand === "owner" || access.roleBand === "super_admin";
  const isPlanDashboardHome = !isCompanySettings && isFounderOrSuperAdmin;
  const customDepartments = useMemo(
    () =>
      access.departments.filter(
        (department) =>
          !DEFAULT_WORKSPACE_DEPARTMENT_NAMES.has(
            String(department.name || "")
              .trim()
              .toLowerCase(),
          ),
      ),
    [access.departments],
  );
  const customDepartmentGrantedModuleIds = useMemo(
    () =>
      new Set([
        ...access.grantedModuleIds,
        ...customDepartments.flatMap((department) => department.moduleIds),
      ]),
    [access.grantedModuleIds, customDepartments],
  );
  // Custom plan has no upgrade path
  const canUpgrade = isFounderOrSuperAdmin && access.plan !== "custom";

  if (access.isLoading) {
    return (
      <PlanDashboardSkeleton
        plan={access.plan === "professional" ? "professional" : "basic"}
        includeHeader
      />
    );
  }

  const planLabel = access.plan === "custom" ? "Custom" : access.plan === "professional" ? "Professional" : "Basic";

  return (
    <div
      className={
        isPlanDashboardHome
          ? "min-h-full flex flex-col gap-5"
          : "flex flex-col gap-5"
      }
    >
      <div
        className={
          isPlanDashboardHome
            ? "flex flex-col gap-5"
            : "contents"
        }
      >
      {/* Every founder plan dashboard shares the same masthead system. */}
      {isPlanDashboardHome ? (
        <DashboardMasthead
          tourId="dashboard-greeting"
          label={`${planLabel} Unit dashboard`}
          badge={`${planLabel} Plan`}
          greeting={greeting}
          heading="h2"
          detail={
            <>
              {todayLabel}
              <WorkspaceClock
                timezone={workspacePreferences.timezone}
                location={workspacePreferences.location}
              />
            </>
          }
          action={
            professionalPlanDaysLeft != null && (
              <div className="flex w-fit shrink-0 items-center gap-3 rounded-2xl border border-blue-100 bg-white/90 px-4 py-3 shadow-sm backdrop-blur-sm">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-[#2563EB]">
                  <CalendarClock size={18} />
                </div>
                <div>
                  <p className="text-2xl font-pmedium leading-none text-[#1E3D73]">
                    {professionalPlanDaysLeft}
                  </p>
                  <p className="mt-1 text-[9px] font-pmedium uppercase tracking-[0.16em] text-slate-500">
                    {planSummary?.isTrialing
                      ? "Trial days left"
                      : "Plan days left"}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    if (planSummary?.isTrialing) {
                      navigate("/profile/plan-billing");
                      return;
                    }
                    setShowRenewModal(true);
                  }}
                  className="ml-1 rounded-full bg-[#2563EB] px-3.5 py-2 text-[9px] font-pmedium uppercase tracking-widest text-white transition-colors hover:bg-[#1E3D73]"
                >
                  {planSummary?.isTrialing ? "Manage plan" : "Renew"}
                </button>
              </div>
            )
          }
        />
      ) : (
        <PageFrame>
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="flex flex-col gap-1">
              <div className="flex items-center gap-3 flex-wrap">
                <h2 className="inline-flex items-center text-title font-pmedium text-primary uppercase">
                  {pageTitle}
                </h2>
                {isFounderOrSuperAdmin && (
                  <button
                    type="button"
                    onClick={
                      canUpgrade ? () => setShowUpgradeModal(true) : undefined
                    }
                    className={canUpgrade ? "cursor-pointer" : "cursor-default"}
                    title={
                      canUpgrade ? "Click to upgrade your plan" : undefined
                    }
                  >
                    <PlanBadge plan={access.plan} clickable={canUpgrade} />
                  </button>
                )}
              </div>
              <p className="text-subtitle font-pmedium text-gray-700">
                {greeting} 👋
              </p>
              <p className="text-content font-pmedium text-gray-700">
                {todayLabel}
                <WorkspaceClock
                  timezone={workspacePreferences.timezone}
                  location={workspacePreferences.location}
                />
              </p>
            </div>
          </div>
        </PageFrame>
      )}

      {/* Founder/Super Admin: plan-tier dashboard. Everyone else: their own granted modules. */}
      {isFounderOrSuperAdmin ? (
        <>
          {access.plan === "basic" && (
            <BasicDashboard
              onUpgradeClick={() => setShowUpgradeModal(true)}
              isExpiredDowngrade={
                planSummary?.planStatus === "expired_downgraded"
              }
              downgradedPlanLabel={downgradedPlanLabel}
              activeMembers={access.metrics.activeMembers}
              totalMembers={access.metrics.totalMembers}
              moduleMap={access.moduleMap}
              grantedModuleIds={access.grantedModuleIds}
              enabledModuleIds={access.enabledModuleIds}
            />
          )}
          {access.plan === "professional" && (
            <ProfessionalDashboard
              onUpgradeClick={() => setShowUpgradeModal(true)}
              enabledModuleIds={access.enabledModuleIds}
              grantedModuleIds={access.grantedModuleIds}
              verticalKeys={access.verticalKeys}
              activeMembers={access.metrics.activeMembers}
              totalMembers={access.metrics.totalMembers}
              trialDaysLeft={trialDaysLeft}
              isTrialExpiringSoon={planSummary?.planStatus === "expiring_soon"}
            />
          )}
          {access.plan === "custom" && <CustomDashboard access={access} />}
          {access.plan === "custom" && customDepartments.length > 0 && (
            <ModuleAccessDashboard
              moduleMap={access.moduleMap}
              grantedModuleIds={customDepartmentGrantedModuleIds}
              roleBand={access.roleBand}
              departments={customDepartments}
              showCommonModules={false}
            />
          )}
        </>
      ) : (
        <ModuleAccessDashboard
          moduleMap={access.moduleMap}
          grantedModuleIds={access.grantedModuleIds}
          roleBand={access.roleBand}
          departments={access.departments}
        />
      )}
      </div>

      {/* Upgrade plan modal */}
      {showUpgradeModal && canUpgrade && (
        <UpgradePlanModal
          currentPlan={access.plan}
          onClose={() => setShowUpgradeModal(false)}
        />
      )}

      {showRenewModal && (
        <PlanRenewModal
          planId={String(planSummary?.selectedPlan || "professional")}
          planLabel="Professional Plan"
          companyId={planSummary?.companyId}
          planExpiryDate={planSummary?.planExpiryDate}
          onClose={() => setShowRenewModal(false)}
        />
      )}
    </div>
  );
};

export default CompanySettingsDashboard;
