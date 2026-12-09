import { Outlet, useNavigate } from "react-router-dom";
import { useEffect, useState } from "react";
import { AlertTriangle, UsersRound } from "lucide-react";
import PageFrame from "@/components/Pages/PageFrame";
import UnitScopeSelector, { type UnitScope } from "@/components/UnitScopeSelector";
import { TeamManagementSkeleton } from "@/components/ui/Skeleton";
import useManagedDepartment from "@/hooks/useManagedDepartment";
import useDashboardAccess from "@/hooks/useDashboardAccess";

type TeamManagementPageProps = {
  title: string;
  description: string;
  requiresCustomPlan?: boolean;
};

const TeamManagementPage = ({ title, description, requiresCustomPlan = false }: TeamManagementPageProps) => {
  const navigate = useNavigate();
  const { isLoading, isManager, isOwnerOrSuperAdmin, managedDepartment } = useManagedDepartment();
  const { plan, roleBand } = useDashboardAccess();
  const isAdmin = roleBand === "admin";
  const isCustomPlan = String(plan || "basic").trim().toLowerCase() === "custom";
  // Team records live in one unit. A founder/owner can read another unit, or
  // every unit at once, which is read-only because a grant or a shift change
  // must land on one unit.
  const [unitScope, setUnitScope] = useState<UnitScope>("current");
  const isAllUnits = unitScope === "all";

  useEffect(() => {
    if (requiresCustomPlan && !isCustomPlan) {
      navigate("/extra-common-modules/team-management", { replace: true });
    }
  }, [isCustomPlan, navigate, requiresCustomPlan]);

  if (isLoading) {
    return <div className="min-h-full"><PageFrame><TeamManagementSkeleton /></PageFrame></div>;
  }

  if (!isManager && !isOwnerOrSuperAdmin && !isAdmin) {
    return (
      <div className="min-h-full">
        <PageFrame>
          <div className="flex flex-col items-center gap-2 py-16 text-center">
            <UsersRound className="text-slate-300" size={28} />
            <p className="text-[12px] font-pmedium text-slate-500">
              Team Management is available to founders, super admins, admins, and department managers with access.
            </p>
          </div>
        </PageFrame>
      </div>
    );
  }

  if (isManager && !managedDepartment) {
    return (
      <div className="min-h-full">
        <PageFrame>
          <div className="flex flex-col items-center gap-2 py-16 text-center">
            <UsersRound className="text-slate-300" size={28} />
            <p className="text-[12px] font-pmedium text-slate-500">
              You are not currently assigned as the manager of a department.
            </p>
          </div>
        </PageFrame>
      </div>
    );
  }

  return (
    <div className="min-h-full font-sans text-[12px] text-[#0F172A]">
      <PageFrame>
        <div className="flex flex-col gap-4">
          <div className="flex flex-col justify-between gap-2 md:flex-row md:items-end">
            <div>
              <h2 className="text-title flex items-center gap-1.5 font-pmedium uppercase text-primary">{title}</h2>
              <p className="mt-1 text-xs font-pmedium text-slate-500">
                {description}{isManager && managedDepartment?.name ? ` — ${managedDepartment.name}` : ""}
              </p>
            </div>
            <div data-tour="team-management-unit-scope" className="shrink-0">
              <UnitScopeSelector value={unitScope} onChange={setUnitScope} />
            </div>
          </div>
          {isAllUnits ? (
            <div className="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-[11px] font-pmedium text-amber-800">
              <AlertTriangle size={15} className="shrink-0" />
              All Units shows departments and members from every unit. Pick one unit to change access, shifts, SOPs, or policies.
            </div>
          ) : null}
          <Outlet context={{ unitScope, isAllUnits }} />
        </div>
      </PageFrame>
    </div>
  );
};

export default TeamManagementPage;
