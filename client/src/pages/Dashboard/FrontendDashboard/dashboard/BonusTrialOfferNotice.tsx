/**
 * Banner for free days WoNo staff gave this company (Master Panel > Host
 * Companies or Plan Pricing). They extend the plan the company is on, or bring
 * back the one that expired. It takes the place of the dashboard's "plan
 * expired" card, so paying and claiming sit side by side. The plan-expired
 * popup has its own claim button (both use useFreeDaysClaim).
 *
 * Polls every 30s and refetches on tab focus so a staff-side toggle shows up
 * here on its own — the host doesn't have to refresh the page to see it.
 */
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, Gift, Sparkles } from "lucide-react";
import useAxiosPrivate from "../../../../hooks/useAxiosPrivate";
import useFreeDaysClaim from "../../../../hooks/useFreeDaysClaim";
import PlanRenewModal from "../../../../components/PlanRenewModal";

const BonusTrialOfferNotice = ({
  onUpgradeClick,
}: {
  /** Opens the plan comparison (Basic dashboard); elsewhere it offers a renewal. */
  onUpgradeClick?: () => void;
}) => {
  const axiosPrivate = useAxiosPrivate();
  const [isRenewOpen, setIsRenewOpen] = useState(false);

  const { data: summary } = useQuery({
    queryKey: ["bonus-trial-offer"],
    queryFn: async () => (await axiosPrivate.get("/api/plan-billing/summary")).data?.data ?? null,
    refetchInterval: 30_000,
    refetchOnWindowFocus: true,
  });
  const freeDays = useFreeDaysClaim(summary);

  if (!freeDays) return null;

  const { daysLabel, endsOn, planLabel, openClaim, claimModal } = freeDays;
  const isExpired = Boolean(summary.expiryState);
  const canRenew = isExpired || summary.planStatus === "expiring_soon";
  const secondary = onUpgradeClick
    ? { label: isExpired ? "Upgrade Now" : "View Plans", onClick: onUpgradeClick }
    : canRenew
      ? { label: "Renew Now", onClick: () => setIsRenewOpen(true) }
      : null;

  return (
    <>
      <div
        data-tour="dashboard-bonus-trial-notice"
        className="relative w-full overflow-hidden rounded-[1.75rem] bg-gradient-to-r from-[#1E3D73] via-[#2563EB] to-[#3B82F6] p-5 text-left text-white shadow-[0_14px_35px_rgba(37,99,235,0.24)] sm:p-6"
      >
        <div className="pointer-events-none absolute -right-8 -top-12 h-36 w-36 rounded-full bg-white/10" />
        <div className="pointer-events-none absolute -bottom-14 right-24 h-32 w-32 rounded-full bg-cyan-300/10" />

        <div className="relative flex flex-col gap-4 sm:flex-row sm:items-center">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white/15 ring-1 ring-white/25">
            <Gift size={23} />
          </div>

          <div className="min-w-0 flex-1">
            <span className="mb-1.5 inline-flex items-center gap-1 rounded-full bg-white/15 px-2.5 py-1 text-[9px] font-pmedium uppercase tracking-[0.18em] ring-1 ring-white/20">
              <Sparkles size={11} /> A gift from WoNo
            </span>
            <p className="text-lg font-pmedium sm:text-xl">
              {isExpired ? "Get your" : "Enjoy the"} {planLabel} Plan{isExpired ? " back" : ""} with{" "}
              <span className="text-cyan-200">{daysLabel}</span>
            </p>
            <p className="mt-1 text-xs font-pmedium leading-relaxed text-blue-100 sm:text-sm">
              {isExpired ? `Your ${planLabel} Plan expired. ` : ""}
              All modules and team access until {endsOn}, no payment needed.
            </p>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2 self-start sm:self-center">
            {secondary ? (
              <button
                type="button"
                onClick={secondary.onClick}
                className="inline-flex items-center justify-center rounded-full border border-white/35 bg-white/10 px-4 py-2.5 text-[10px] font-pmedium uppercase tracking-widest text-white transition hover:bg-white/20"
              >
                {secondary.label}
              </button>
            ) : null}
            <button
              type="button"
              data-readonly-write
              onClick={openClaim}
              className="group inline-flex items-center justify-center gap-2 rounded-full bg-white px-4 py-2.5 text-[10px] font-pmedium uppercase tracking-widest text-[#2563EB] shadow-lg transition hover:bg-blue-50"
            >
              Claim {daysLabel}
              <ArrowRight size={14} className="transition group-hover:translate-x-0.5" />
            </button>
          </div>
        </div>
      </div>

      {isRenewOpen ? (
        <PlanRenewModal
          planId={summary.renewPlan || "professional"}
          planLabel={`${planLabel} Plan`}
          companyId={summary.companyId}
          planExpiryDate={summary.planExpiryDate}
          onClose={() => setIsRenewOpen(false)}
        />
      ) : null}

      {claimModal}
    </>
  );
};

export default BonusTrialOfferNotice;
