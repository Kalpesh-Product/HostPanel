import { Outlet, useNavigate } from "react-router-dom";
import { useEffect, useState } from "react";
import { AlertTriangle, FileCheck2, FileText, ShieldCheck } from "lucide-react";
import PageShell from "@/components/page/PageShell";
import ModuleHeader from "@/components/page/ModuleHeader";
import UnitScopeSelector, { type UnitScope } from "@/components/UnitScopeSelector";
import { TeamManagementSkeleton } from "@/components/ui/Skeleton";
import useManagedDepartment from "@/hooks/useManagedDepartment";
import useDashboardAccess from "@/hooks/useDashboardAccess";

type TeamManagementPageProps = {
  title: string;
  description: string;
  requiresCustomPlan?: boolean;
};

const iconForTitle = (title: string) => {
  const normalized = title.toLowerCase();
  if (normalized.includes("sop")) return FileText;
  if (normalized.includes("policy")) return FileCheck2;
  return ShieldCheck;
};

const TeamManagementPage = ({ title, description, requiresCustomPlan = false }: TeamManagementPageProps) => {
  const navigate = useNavigate();
  const { isLoading, isManager, isOwnerOrSuperAdmin, managedDepartment } = useManagedDepartment();
  const { plan, roleBand } = useDashboardAccess();
  const isAdmin = roleBand === "admin";
  const isCustomPlan = String(plan || "basic").trim().toLowerCase() === "custom";
  // Team records live in one unit. A founder or owner with more than one unit can
  // switch the unit here, or pick All Units to read every unit at once. All Units
  // is read-only for access grants, shifts, SOPs, and policies.
  const canSwitchUnits = isOwnerOrSuperAdmin;
  const [unitScope, setUnitScope] = useState<UnitScope>("current");
  const scope: UnitScope = canSwitchUnits ? unitScope : "current";
  const isAllUnits = scope === "all";

  useEffect(() => {
    if (!isLoading && !isManager && !isOwnerOrSuperAdmin) {
      navigate("/dashboard", { replace: true });
    }
  }, [isLoading, isManager, isOwnerOrSuperAdmin, navigate]);

  useEffect(() => {
    if (!isLoading && requiresCustomPlan && !isCustomPlan) {
      navigate("/extra-common-modules/team-management", { replace: true });
    }
  }, [isCustomPlan, isLoading, navigate, requiresCustomPlan]);

  if (isLoading) return <TeamManagementSkeleton />;
  if (!isManager && !isOwnerOrSuperAdmin) return null;
  if (requiresCustomPlan && !isCustomPlan) return null;

  const Icon = iconForTitle(title);

  return (
    <PageShell>
      <ModuleHeader
        tourId="team-management-page-header"
        icon={Icon}
        title={title}
        subtitle={description}
        actions={isAdmin || isOwnerOrSuperAdmin ? (
          <div data-tour="team-management-unit-scope">
            <UnitScopeSelector value={scope} onChange={setUnitScope} />
          </div>
        ) : undefined}
      />

      {isAllUnits ? (
        <div data-tour="team-management-read-only" className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-amber-900">
          <AlertTriangle size={16} className="mt-0.5 shrink-0 text-amber-600" />
          <p className="text-[11px] font-pmedium">All units is read-only for access grants, shift changes, SOPs, and policies. Pick one unit before making changes.</p>
        </div>
      ) : null}

      {!isAllUnits && !managedDepartment && !isOwnerOrSuperAdmin ? (
        <div data-tour="team-management-no-department" className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-[11px] font-pmedium text-amber-800">
          No managed department is assigned to this account yet.
        </div>
      ) : null}

      <Outlet context={{ unitScope: scope, isAllUnits }} />
    </PageShell>
  );
};

export default TeamManagementPage;
