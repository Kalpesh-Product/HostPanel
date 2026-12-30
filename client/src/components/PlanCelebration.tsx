/**
 * What a host sees right after a plan starts: the old plan turning into the new
 * one, the modules that unlocked, and a 10-second countdown to the dashboard.
 * Used by the payment and trial success pages, and by PlanCelebrationPopup
 * after claiming free days. The countdown stops as soon as the host looks at
 * the modules or the invoice.
 */
import { useEffect, useState } from "react";
import { MotionConfig, motion } from "framer-motion";
import { ArrowRight, CheckCircle2, ExternalLink, Package, TrendingUp, Zap } from "lucide-react";
import ConfettiBurst from "./ConfettiBurst";
import PlanModuleList, { countModules, type ModuleGroup } from "./PlanModuleList";

const COUNTDOWN_SECONDS = 10;

const planTitle = (plan: string) => plan.charAt(0).toUpperCase() + plan.slice(1);

const PlanCelebration = ({
  titleId,
  fromPlan,
  plan,
  title,
  message,
  groups = [],
  details = [],
  invoiceUrl,
  invoiceLabel = "View invoice",
  onDone,
}: {
  titleId?: string;
  fromPlan: string;
  plan: string;
  title: string;
  message: string;
  groups?: ModuleGroup[];
  details?: [string, string][];
  invoiceUrl?: string | null;
  invoiceLabel?: string;
  onDone: () => void;
}) => {
  const [secondsLeft, setSecondsLeft] = useState(COUNTDOWN_SECONDS);
  const [isStopped, setIsStopped] = useState(false);
  const stop = () => setIsStopped(true);

  useEffect(() => {
    if (isStopped) return undefined;
    const timer = setInterval(() => setSecondsLeft((seconds) => Math.max(seconds - 1, 0)), 1000);
    return () => clearInterval(timer);
  }, [isStopped]);

  useEffect(() => {
    if (secondsLeft === 0) onDone();
  }, [secondsLeft, onDone]);

  const isPlanChange = fromPlan !== plan;
  const lift = isPlanChange ? 1.1 : 0.2;
  const unlockedCount = countModules(groups);
  const NewPlanIcon = plan === "basic" ? Package : Zap;
  const OldPlanIcon = fromPlan === "basic" ? Package : Zap;

  return (
    <MotionConfig reducedMotion="user">
      <div className="text-center">
        <div className="flex items-center justify-center">
          {isPlanChange ? (
            <>
              <motion.div
                initial={{ opacity: 1, scale: 1.05 }}
                animate={{ opacity: 0.65, scale: 0.94 }}
                transition={{ delay: 0.5, duration: 0.5 }}
                className="flex h-20 w-28 shrink-0 flex-col items-center justify-center gap-1.5 rounded-2xl border-2 border-slate-200 bg-white text-slate-600 sm:w-32"
              >
                <OldPlanIcon size={20} />
                <span className="text-[13px] font-pmedium">{planTitle(fromPlan)}</span>
              </motion.div>
              <div className="flex min-w-0 max-w-[110px] flex-1 items-center">
                <motion.span
                  initial={{ scaleX: 0 }}
                  animate={{ scaleX: 1 }}
                  transition={{ delay: 0.5, duration: 0.25 }}
                  className="h-0.5 flex-1 origin-left bg-emerald-200"
                />
                <motion.span
                  initial={{ scale: 0, rotate: 45 }}
                  animate={{ scale: 1, rotate: 0 }}
                  transition={{ delay: 0.7, type: "spring", stiffness: 320, damping: 16 }}
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-emerald-600 ring-1 ring-emerald-200"
                >
                  {/* A move to a smaller plan is not an upgrade. */}
                  {unlockedCount || fromPlan === "basic" ? <TrendingUp size={17} /> : <ArrowRight size={17} />}
                </motion.span>
                <motion.span
                  initial={{ scaleX: 0 }}
                  animate={{ scaleX: 1 }}
                  transition={{ delay: 0.85, duration: 0.25 }}
                  className="h-0.5 flex-1 origin-left bg-emerald-200"
                />
              </div>
            </>
          ) : null}

          <div className="relative shrink-0">
            <ConfettiBurst delay={lift + 0.2} />
            <motion.div
              initial={{ opacity: 0, y: 28, scale: 0.7 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ delay: lift, type: "spring", stiffness: 260, damping: 13 }}
              className="relative flex h-20 w-28 flex-col items-center justify-center gap-1.5 rounded-2xl bg-gradient-to-br from-[#1E3D73] to-[#2563EB] text-white shadow-[0_12px_30px_rgba(37,99,235,0.4)] sm:w-32"
            >
              <NewPlanIcon size={20} />
              <span className="text-[13px] font-pmedium">{planTitle(plan)}</span>
              <motion.span
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                transition={{ delay: lift + 0.35, type: "spring", stiffness: 320, damping: 14 }}
                className="absolute -right-2 -top-2 rounded-full bg-white text-emerald-500"
              >
                <CheckCircle2 size={22} />
              </motion.span>
            </motion.div>
          </div>
        </div>

        <h1 id={titleId} className="mt-5 text-xl font-pmedium text-[#1E3D73] sm:text-2xl">
          {title}
        </h1>
        <p className="mx-auto mt-1.5 max-w-md text-[13px] leading-5 text-slate-600">{message}</p>

        {unlockedCount ? (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: lift + 0.4, duration: 0.35 }}
            onPointerDown={stop}
            onWheel={stop}
            onFocus={stop}
            className="mt-5"
          >
            <PlanModuleList
              title={`${unlockedCount} module${unlockedCount === 1 ? "" : "s"} unlocked`}
              groups={groups}
              icon={CheckCircle2}
              iconClassName="text-emerald-500"
              listClassName="h-[clamp(5.5rem,17vh,10rem)]"
            />
          </motion.div>
        ) : null}

        <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
          {invoiceUrl ? (
            <a
              href={invoiceUrl}
              target="_blank"
              rel="noreferrer"
              onClick={stop}
              className="inline-flex flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-[12px] font-pmedium text-[#2563EB] hover:bg-slate-50 sm:flex-none"
            >
              {invoiceLabel} <ExternalLink size={13} />
            </a>
          ) : null}
          <button
            type="button"
            onClick={onDone}
            className="flex-1 whitespace-nowrap rounded-xl bg-[#2563EB] px-5 py-2.5 text-[12px] font-pmedium text-white transition-colors hover:bg-blue-700 sm:flex-none"
          >
            Go to Dashboard
          </button>
        </div>
        {/* Same height once stopped, so nothing jumps. */}
        <p className="mt-3 h-5 text-[11px] text-slate-500">
          {isStopped ? null : (
            <>
              Opening your dashboard in {secondsLeft}s.{" "}
              <button type="button" onClick={stop} className="font-pmedium text-[#2563EB] underline">
                Stay here
              </button>
            </>
          )}
        </p>

        {details.length ? (
          <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-3 rounded-2xl border border-slate-200 bg-white p-4 text-left sm:grid-cols-3">
            {details.map(([label, value]) => (
              <div key={label} className="min-w-0">
                <dt className="text-[11px] text-slate-500">{label}</dt>
                <dd className="break-words text-[12px] font-pmedium text-[#1E3D73]">{value}</dd>
              </div>
            ))}
          </dl>
        ) : null}
      </div>
    </MotionConfig>
  );
};

export default PlanCelebration;
