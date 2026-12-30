import type { ModuleGroup } from "../components/PlanModuleList";

const STORAGE_KEY = "hostpanel_plan_celebration";

export type PlanCelebrationData = {
  fromPlan: string;
  plan: string;
  title: string;
  message: string;
  groups: ModuleGroup[];
  invoiceUrl?: string | null;
};

/**
 * Opens the dashboard with a full page load, so the new plan and modules show
 * everywhere, and has PlanCelebrationPopup celebrate there.
 */
export const celebrateOnDashboard = (data: PlanCelebrationData) => {
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Storage unavailable: the dashboard still opens, without the celebration.
  }
  window.location.assign("/dashboard");
};

export const readCelebration = (): PlanCelebrationData | null => {
  try {
    return JSON.parse(sessionStorage.getItem(STORAGE_KEY) || "null");
  } catch {
    return null;
  }
};

export const clearCelebration = () => {
  try {
    sessionStorage.removeItem(STORAGE_KEY);
  } catch {
    // Nothing was stored either.
  }
};
