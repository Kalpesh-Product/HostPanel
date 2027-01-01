/**
 * Dashboard banner for the verified badge's lifecycle. Only appears when there
 * is something to act on:
 *  - the free 3-month period has about a month (30 days) or less left,
 *  - a paid period is within 5 days of ending,
 *  - the badge has expired,
 *  - an auto-pay charge failed (opens Stripe to update the card).
 * Auto-pay that is working needs nothing, so it shows nothing.
 * Opens the renew picker in place (VerifyBusinessPlanModal) instead of
 * navigating to Verify Business first — only the actual payment step leaves
 * to Stripe.
 */
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, ArrowRight, BadgeCheck } from "lucide-react";
import useAxiosPrivate from "../../../../hooks/useAxiosPrivate";
import { useBadgeAutopayPortal } from "../../../../hooks/useBadgeAutopay";
import VerifyBusinessPlanModal from "../../../../components/VerifyBusinessPlanModal";

const FREE_PERIOD_NOTICE_DAYS = 30;
const PAID_PERIOD_NOTICE_DAYS = 5;

const formatDate = (value?: string | null) => {
  if (!value) return "--";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "--";
  return date.toLocaleDateString("en-US", { month: "short", day: "2-digit", year: "numeric" });
};

const VerifiedBadgeNotice = () => {
  const axiosPrivate = useAxiosPrivate();
  const [modalOpen, setModalOpen] = useState(false);
  const autopayPortal = useBadgeAutopayPortal();

  const { data } = useQuery({
    queryKey: ["verify-business-summary"],
    queryFn: async () => (await axiosPrivate.get("/api/verify-business/summary")).data,
    retry: false,
    staleTime: 5 * 60 * 1000,
  });

  const verification = data?.verification;
  const endsAt: string | null = verification?.verificationExpiresAt || null;
  if (
    !verification ||
    verification.status !== "approved" ||
    verification.paymentStatus !== "paid" ||
    !endsAt
  ) {
    return null;
  }

  const daysLeft = Math.ceil((new Date(endsAt).getTime() - Date.now()) / (24 * 60 * 60 * 1000));
  const expired = daysLeft <= 0;
  const isFree = Boolean(verification.isFreePeriod);
  const autopayStatus = verification.autopay?.status;
  const chargeFailed = autopayStatus === "past_due";
  const showEnding =
    !expired && daysLeft <= (isFree ? FREE_PERIOD_NOTICE_DAYS : PAID_PERIOD_NOTICE_DAYS);
  if (autopayStatus === "active" || (!chargeFailed && !expired && !showEnding)) return null;

  const openAction = () => {
    if (!chargeFailed) setModalOpen(true);
    else if (!autopayPortal.isPending) autopayPortal.mutate();
  };

  const message = chargeFailed ? (
    <>
      Your <strong>verified badge payment failed</strong>. Update your card to{" "}
      {expired ? "bring the badge back on" : "keep the badge on"} your listings.
    </>
  ) : expired ? (
    <>
      Your <strong>verified badge expired</strong> on {formatDate(endsAt)}. Turn on auto-pay to bring it back
      on your listings.
    </>
  ) : isFree ? (
    <>
      Your <strong>free verified badge ends on {formatDate(endsAt)}</strong> ({daysLeft} day
      {daysLeft === 1 ? "" : "s"} left). Turn on auto-pay to keep it
      {verification.autopay?.firstChargeAt ? ": it's $0 today" : ""}.
    </>
  ) : (
    <>
      Your <strong>verified badge ends on {formatDate(endsAt)}</strong> ({daysLeft} day
      {daysLeft === 1 ? "" : "s"} left). Renew to keep it.
    </>
  );

  const isUrgent = expired || chargeFailed;
  const tone = isUrgent
    ? "border-rose-300/60 bg-rose-50 hover:bg-rose-100 text-rose-800"
    : "border-amber-400/50 bg-amber-50 hover:bg-amber-100 text-amber-800";
  const pill = isUrgent ? "bg-rose-500 border-rose-500" : "bg-amber-500 border-amber-500";
  const iconClass = isUrgent ? "text-rose-600" : "text-amber-600";

  return (
    <>
      <div
        data-tour="dashboard-verified-badge-notice"
        role="button"
        tabIndex={0}
        onClick={openAction}
        onKeyDown={(event) => {
          if (event.key === "Enter") openAction();
        }}
        className={`flex cursor-pointer items-center gap-3 rounded-xl border-2 max-sm:flex-wrap p-4 transition-colors ${tone}`}
      >
        {isUrgent ? (
          <AlertTriangle size={18} className={`flex-shrink-0 ${iconClass}`} />
        ) : (
          <BadgeCheck size={18} className={`flex-shrink-0 ${iconClass}`} />
        )}
        <p className="min-w-0 text-content font-pmedium max-sm:flex-1 max-sm:basis-4/5">{message}</p>
        <span
          className={`ml-auto flex-shrink-0 whitespace-nowrap max-sm:ml-[30px] rounded-full border px-3 py-1 text-[10px] font-pmedium uppercase tracking-widest text-white ${pill}`}
        >
          {chargeFailed ? "Update Card" : isFree || expired ? "Turn On" : "Renew"}
        </span>
        <ArrowRight size={14} className={`flex-shrink-0 ${iconClass}`} />
      </div>

      {modalOpen ? (
        <VerifyBusinessPlanModal
          companyName={data?.companyName}
          verification={verification}
          onClose={() => setModalOpen(false)}
        />
      ) : null}
    </>
  );
};

export default VerifiedBadgeNotice;
