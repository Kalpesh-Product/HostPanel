/**
 * "Your plan expired, renew now" popup, shown over any page to the people who
 * can renew (founder, Super Admin), both right after the expiry and after the
 * drop to Basic, with the modules lost per category. "Later" hides it
 * for the rest of the day in this browser. It comes back sooner only when the
 * plan drops to Basic or WoNo offers free days.
 */
import { useState } from "react";
import { createPortal } from "react-dom";
import { MotionConfig, motion } from "framer-motion";
import { Gift, Lock, Package, TrendingDown, X, Zap } from "lucide-react";
import PlanModuleList, { countModules, type ModuleGroup } from "./PlanModuleList";
import PlanRenewModal from "./PlanRenewModal";
import useFreeDaysClaim from "../hooks/useFreeDaysClaim";

type PlanSummary = {
  companyId?: string;
  selectedPlan?: string;
  renewPlan?: string | null;
  expiryState?: "grace" | "expired" | null;
  planExpiryDate?: string | null;
  canRenewPlan?: boolean;
  lostModuleGroups?: ModuleGroup[];
  bonusTrialOffer?: { active?: boolean; durationDays?: number | null; claimedAt?: string | null };
};

type Dismissal = { companyId?: string; day: string; state: string; freeDays: number };

const readDismissal = (key: string): Dismissal | null => {
  try {
    return JSON.parse(localStorage.getItem(key) || "null");
  } catch {
    return null;
  }
};

const PlanExpiredPopup = ({ summary }: { summary?: PlanSummary | null }) => {
  const [isRenewing, setIsRenewing] = useState(false);
  const [dismissal, setDismissal] = useState<Dismissal | null>(null);
  const freeDays = useFreeDaysClaim(summary);

  if (!summary?.expiryState || !summary.canRenewPlan) return null;

  const planName = summary.renewPlan === "custom" ? "Custom" : "Professional";
  const planLabel = `${planName} Plan`;

  if (isRenewing) {
    return (
      <PlanRenewModal
        planId={String(summary.renewPlan)}
        planLabel={planLabel}
        companyId={summary.companyId}
        planExpiryDate={summary.planExpiryDate}
        onClose={() => setIsRenewing(false)}
      />
    );
  }

  const storageKey = `hostpanel_plan_expired_dismissed:${summary.companyId}`;
  const current: Dismissal = {
    companyId: summary.companyId,
    day: new Date().toDateString(),
    state: summary.expiryState,
    freeDays: freeDays?.days || 0,
  };
  const last = dismissal?.companyId === summary.companyId ? dismissal : readDismissal(storageKey);
  if (
    last?.day === current.day &&
    last.state === current.state &&
    (!current.freeDays || last.freeDays === current.freeDays)
  ) {
    return null;
  }

  const dismiss = () => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(current));
    } catch {
      // Storage unavailable: it just shows again on the next page load.
    }
    setDismissal(current);
  };

  const isInGrace = summary.expiryState === "grace";
  const groups = summary.lostModuleGroups || [];
  const lostCount = countModules(groups);
  const expiredOn = summary.planExpiryDate
    ? ` on ${new Date(summary.planExpiryDate).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })}`
    : "";

  return createPortal(
    <MotionConfig reducedMotion="user">
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        className="fixed inset-0 z-[1400] flex items-center justify-center bg-slate-950/40 p-4 backdrop-blur-sm"
      >
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-labelledby="plan-expired-title"
          initial={{ opacity: 0, y: 24, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ type: "spring", stiffness: 260, damping: 24 }}
          className="relative flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-[1.75rem] border border-slate-200 bg-white shadow-2xl"
        >
          <button
            type="button"
            onClick={dismiss}
            aria-label="Close"
            className="absolute right-4 top-4 z-10 inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500 transition-colors hover:bg-slate-50 hover:text-slate-800"
          >
            <X size={15} />
          </button>

          <div className="min-h-0 overflow-y-auto">
            <div className="bg-gradient-to-b from-blue-50 to-white px-5 pb-4 pt-12 sm:px-7 sm:pt-8">
              <div className="flex items-center justify-center">
                <motion.div
                  initial={{ filter: "grayscale(0)", scale: 1.05 }}
                  animate={{ filter: "grayscale(0.85)", scale: 0.96 }}
                  transition={{ delay: 0.6, duration: 0.6 }}
                  className="flex h-20 w-32 shrink-0 flex-col items-center justify-center gap-1.5 rounded-2xl bg-gradient-to-br from-[#1E3D73] to-[#2563EB] text-white shadow-lg"
                >
                  <Zap size={20} />
                  <span className="text-[13px] font-pmedium">{planName}</span>
                </motion.div>

                <div className="flex min-w-0 max-w-[110px] flex-1 items-center">
                  <motion.span
                    initial={{ scaleX: 0 }}
                    animate={{ scaleX: 1 }}
                    transition={{ delay: 0.8, duration: 0.25 }}
                    className="h-0.5 flex-1 origin-left bg-rose-200"
                  />
                  <motion.span
                    initial={{ scale: 0, rotate: -45 }}
                    animate={{ scale: 1, rotate: 0 }}
                    transition={{ delay: 1, type: "spring", stiffness: 320, damping: 16 }}
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-rose-50 text-rose-600 ring-1 ring-rose-200"
                  >
                    <TrendingDown size={17} />
                  </motion.span>
                  <motion.span
                    initial={{ scaleX: 0 }}
                    animate={{ scaleX: 1 }}
                    transition={{ delay: 1.15, duration: 0.25 }}
                    className="h-0.5 flex-1 origin-left bg-rose-200"
                  />
                </div>

                <motion.div
                  initial={{ opacity: 0, y: -28 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 1.35, type: "spring", stiffness: 240, damping: 15 }}
                  className={`flex h-20 w-32 shrink-0 flex-col items-center justify-center gap-1.5 rounded-2xl border-2 bg-white text-[#1E3D73] ${
                    isInGrace ? "border-dashed border-slate-300" : "border-blue-200 shadow-md"
                  }`}
                >
                  <Package size={20} />
                  <span className="text-[13px] font-pmedium">Basic</span>
                </motion.div>
              </div>
              <div className="mx-auto mt-2.5 flex max-w-[366px] justify-between text-center text-[10px] font-pmedium uppercase tracking-widest">
                <span className="w-32 text-rose-600">Expired</span>
                <span className="w-32 text-slate-500">{isInGrace ? "If not renewed" : "Current plan"}</span>
              </div>

              <h3 id="plan-expired-title" className="mt-4 text-center text-lg font-pmedium text-[#1E3D73]">
                Your {planLabel} has expired
              </h3>
              <p className="mx-auto mt-1.5 max-w-sm text-center text-[12px] leading-5 text-slate-600">
                {isInGrace
                  ? `It ended${expiredOn}. Renew now to keep all modules and access active. Otherwise your workspace moves to Basic, and your team and tenants can't sign in.`
                  : `It ended${expiredOn}. Your team and tenants can't sign in. Renew now to bring back all modules and access. Your data is safe.`}
              </p>
            </div>

            <div className="px-5 pb-4 sm:px-7">
              <PlanModuleList
                title={`${lostCount} module${lostCount === 1 ? "" : "s"} ${isInGrace ? "you would lose" : "turned off"}`}
                groups={groups}
                icon={Lock}
                iconClassName="text-slate-400"
                listClassName={
                  freeDays
                    ? "h-[clamp(5.5rem,calc(90vh-38rem),10rem)] sm:h-[clamp(5.5rem,calc(90vh-34rem),10rem)]"
                    : "h-[clamp(5.5rem,calc(90vh-33rem),10rem)]"
                }
              />
            </div>
          </div>

          <div className="flex shrink-0 flex-wrap items-center justify-end gap-2 border-t border-slate-100 px-5 py-4 sm:px-7">
            {freeDays ? (
              <p className="order-first w-full text-[11px] text-slate-500 sm:text-right">
                <strong className="text-[#1E3D73]">A gift from WoNo:</strong> {planLabel} free until{" "}
                {freeDays.endsOn}, no payment needed.
              </p>
            ) : null}
            <button
              type="button"
              onClick={dismiss}
              className="flex-1 rounded-xl border border-slate-200 px-4 py-2.5 text-[11px] font-pmedium text-slate-600 hover:bg-slate-50 sm:flex-none"
            >
              Later
            </button>
            {freeDays ? (
              <button
                type="button"
                data-readonly-write
                onClick={freeDays.openClaim}
                className="order-first inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-[#2563EB] bg-blue-50 px-4 py-2.5 text-[11px] font-pmedium text-[#2563EB] transition-colors hover:bg-blue-100 sm:order-none sm:w-auto"
              >
                <Gift size={13} />
                Claim {freeDays.daysLabel}
              </button>
            ) : null}
            <button
              type="button"
              autoFocus
              onClick={() => setIsRenewing(true)}
              className="flex-1 rounded-xl bg-[#2563EB] px-5 py-2.5 text-[11px] font-pmedium text-white transition-colors hover:bg-blue-700 sm:flex-none"
            >
              Renew now
            </button>
          </div>
        </motion.div>
      </motion.div>
      {freeDays?.claimModal}
    </MotionConfig>,
    document.body,
  );
};

export default PlanExpiredPopup;
