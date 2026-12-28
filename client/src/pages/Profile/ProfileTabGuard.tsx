import type { ReactNode } from "react";
import { Navigate } from "react-router-dom";
import useDashboardAccess from "../../hooks/useDashboardAccess";
import { canRequestResignation, isProfileTabUnlockedForPlan, type ProfileTabId } from "./profileAccess";

/**
 * Route-level twin of the Profile hub's tab list: a self-service page the
 * plan doesn't include (or a Founder's own resignation) redirects to /profile
 * instead of opening when its URL is typed directly.
 */
export default function ProfileTabGuard({ tabId, children }: { tabId: ProfileTabId; children: ReactNode }) {
  const { plan, roleBand, isLoading } = useDashboardAccess();
  if (isLoading) return null;
  if (!isProfileTabUnlockedForPlan(plan, tabId) || (tabId === "exit-request" && !canRequestResignation(roleBand))) {
    return <Navigate to="/profile" replace />;
  }
  return <>{children}</>;
}
