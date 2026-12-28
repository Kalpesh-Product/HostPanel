import useDashboardAccess from "./useDashboardAccess";
import { isModuleAllowedForMember } from "../routes/ModuleAccessGuard";
import { getGatedModuleIdForPath } from "../utils/gatedModuleRoutes";

/** Same check the route guard makes, so links never lead to Access Denied. */
export default function useCanOpenRoute() {
  const { plan, grantedModuleIds, workspaceEnabledModuleIds, roleBand, isLoading } = useDashboardAccess();

  return (route: string): boolean => {
    const moduleId = getGatedModuleIdForPath(route);
    if (!moduleId) return true;
    return !isLoading && isModuleAllowedForMember({ moduleId, roleBand, grantedModuleIds, workspaceEnabledModuleIds }, plan);
  };
}
