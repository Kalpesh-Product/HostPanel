import { useState } from "react";
import { toast } from "sonner";
import useAxiosPrivate from "./useAxiosPrivate";
import StartTrialConfirmModal from "../components/StartTrialConfirmModal";
import type { ModuleGroup } from "../components/PlanModuleList";
import { celebrateOnDashboard } from "../utils/planCelebration";

type PlanSummary = {
  selectedPlan?: string;
  renewPlan?: string | null;
  planExpiryDate?: string | null;
  lostModuleGroups?: ModuleGroup[];
  bonusTrialOffer?: { active?: boolean; durationDays?: number | null; claimedAt?: string | null };
};

/**
 * Free days WoNo staff offered this company, and claiming them. Null when there
 * is nothing to claim. `openClaim` opens the same confirm step as the first-time
 * free trial (render `claimModal`); claiming opens the dashboard with the
 * celebration popup.
 */
export default function useFreeDaysClaim(summary?: PlanSummary | null) {
  const axiosPrivate = useAxiosPrivate();
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);
  const [isClaiming, setIsClaiming] = useState(false);

  const offer = summary?.bonusTrialOffer;
  if (!offer?.active || offer.claimedAt) return null;

  const planLabel = summary?.renewPlan === "custom" ? "Custom" : "Professional";
  const days = Number(offer.durationDays) || 30;
  const daysLabel = `${days} free day${days === 1 ? "" : "s"}`;
  // Days are added to the time left on a plan that is still running.
  const runsUntil =
    summary?.selectedPlan !== "basic" && summary?.planExpiryDate
      ? new Date(summary.planExpiryDate).getTime()
      : 0;
  const endsOn = new Date(
    Math.max(Date.now(), runsUntil) + days * 24 * 60 * 60 * 1000,
  ).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });

  const handleClaim = async () => {
    // Claiming free days is a plan-billing write; a staff "View As"
    // session can never complete it, so fail here instead of firing the
    // request and showing a raw server error.
    if (document.body.dataset.readonlySession === "true") {
      toast.error(
        "This is a read-only staff view session and cannot make changes.",
        { id: "readonly-staff-view" },
      );
      return;
    }
    try {
      setIsClaiming(true);
      const { data } = await axiosPrivate.post("/api/plan-billing/claim-bonus-trial");
      const plan = planLabel.toLowerCase();
      const wasOnBasic = summary?.selectedPlan === "basic";
      celebrateOnDashboard({
        fromPlan: wasOnBasic ? "basic" : plan,
        plan,
        title: wasOnBasic ? `Your ${planLabel} Plan is back!` : `${daysLabel} added!`,
        message: `A gift from WoNo: all modules and team access until ${endsOn}, no payment needed.`,
        groups: (wasOnBasic && summary?.lostModuleGroups) || [],
        invoiceUrl: data?.invoiceUrl,
      });
    } catch (error: any) {
      toast.error(
        error?.response?.data?.message || "Failed to claim the free days",
      );
      setIsClaiming(false);
    }
  };

  return {
    days,
    daysLabel,
    endsOn,
    planLabel,
    openClaim: () => setIsConfirmOpen(true),
    claimModal: (
      <StartTrialConfirmModal
        open={isConfirmOpen}
        durationDays={null}
        isStarting={isClaiming}
        onConfirm={handleClaim}
        onLater={() => !isClaiming && setIsConfirmOpen(false)}
        title={`Claim your ${daysLabel}?`}
        subtitle={`A gift from WoNo. Your ${planLabel} plan will run until ${endsOn}.`}
        confirmLabel="Claim now"
        confirmingLabel="Claiming..."
        bullets={[
          `Your ${planLabel} modules and team access stay on, or come back if the plan had expired.`,
          "This offer can only be claimed once.",
          "Renew before it ends to keep your modules and access active.",
        ]}
      />
    ),
  };
}
