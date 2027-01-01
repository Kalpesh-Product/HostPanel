import { useEffect, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { MotionConfig, motion } from "framer-motion";
import { MdVerified } from "react-icons/md";
import useAxiosPrivate from "../../../hooks/useAxiosPrivate";
import ConfettiBurst from "../../../components/ConfettiBurst";
import PageShell from "../../../components/page/PageShell";
import ModuleHeader from "../../../components/page/ModuleHeader";
import {
  AlertTriangle,
  BadgeCheck,
  ExternalLink,
  Loader2,
} from "lucide-react";
import { TIER_OPTIONS } from "./verifyBusinessTiers";
import { isAutopayLive } from "../../../hooks/useBadgeAutopay";

const POLL_MS = 3000;
const MAX_WAIT_MS = 45000;
// A payment counts as "just now" if it was recorded shortly before this page
// opened (the webhook can beat the redirect) or at any time after.
const RECENT_PAYMENT_WINDOW_MS = 5 * 60 * 1000;

const formatDate = (value?: string | null) => {
  if (!value) return "--";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "--";
  return date.toLocaleDateString("en-US", {
    month: "long",
    day: "2-digit",
    year: "numeric",
  });
};

// Stripe only redirects here after a completed payment, but the verified
// status is switched on by a webhook a moment later — so this page confirms
// the payment against our own records instead of trusting the redirect.
const VerifyBusinessPaymentResult = () => {
  const axiosPrivate = useAxiosPrivate();
  const navigate = useNavigate();
  // Set when the host turned on auto-pay: adding the card usually costs $0, so
  // the switch itself is confirmed instead of a payment.
  const autopayTier = useSearchParams()[0].get("autopay");
  const openedAt = useRef(Date.now());
  const [timedOut, setTimedOut] = useState(false);
  const [attempt, setAttempt] = useState(0);

  const isConfirmed = (v: any) =>
    autopayTier
      ? isAutopayLive(v?.autopay) && v.autopay.tier === autopayTier
      : Boolean(
          v?.paymentStatus === "paid" &&
            v?.paidAt &&
            new Date(v.paidAt).getTime() >= openedAt.current - RECENT_PAYMENT_WINDOW_MS,
        );

  const { data: overview, refetch } = useQuery({
    queryKey: ["verify-business-payment-result", attempt],
    queryFn: async () => {
      const response = await axiosPrivate.get("/api/verify-business/overview");
      return response.data;
    },
    refetchInterval: (query) =>
      isConfirmed(query.state.data?.verification) || timedOut ? false : POLL_MS,
  });

  const verification = overview?.verification;
  const confirmed = isConfirmed(verification);

  useEffect(() => {
    if (confirmed) return;
    const timer = setTimeout(() => setTimedOut(true), MAX_WAIT_MS);
    return () => clearTimeout(timer);
  }, [confirmed, attempt]);

  const { data: history = [] } = useQuery({
    queryKey: ["verify-business-history", "payment-result"],
    queryFn: async () => {
      const response = await axiosPrivate.get("/api/verify-business/history");
      return response.data?.data || [];
    },
    enabled: confirmed && !autopayTier,
  });
  const latestInvoice = history.find(
    (h: any) => h.status === "paid" && (h.hostedInvoiceUrl || h.invoicePdfUrl),
  );

  const planLabel =
    TIER_OPTIONS.find((t) => t.value === verification?.activeTier)?.label ||
    verification?.activeTier ||
    "--";
  const autopay = verification?.autopay;
  const rows: [string, string][] = autopayTier
    ? [
        ["Plan", `$${autopay?.amount} every ${autopayTier === "1y" ? "year" : "month"}`],
        ["Next charge", formatDate(autopay?.nextChargeAt)],
      ]
    : [
        ["Plan", planLabel],
        ["Amount paid", verification?.activeAmountUsd != null ? `$${verification.activeAmountUsd}` : "--"],
        ["Paid on", formatDate(verification?.paidAt)],
        ["Valid till", formatDate(verification?.verificationExpiresAt)],
      ];

  const goBack = () => navigate("/key-apps/verify-business", { replace: true });

  const checkAgain = () => {
    openedAt.current = Date.now();
    setTimedOut(false);
    setAttempt((n) => n + 1);
    refetch();
  };

  return (
    <PageShell>
      <ModuleHeader
        icon={BadgeCheck}
        title="Verify Business"
        subtitle={autopayTier ? "Auto-pay for your verified badge." : "Payment for your verified badge."}
      />
      <div className="mx-auto flex max-w-lg flex-col items-center py-10 text-center">
        {confirmed ? (
          <MotionConfig reducedMotion="user">
            <div className="relative mb-4">
              <ConfettiBurst delay={0.4} />
              <motion.div
                initial={{ opacity: 0, scale: 0.3, rotate: -40 }}
                animate={{ opacity: 1, scale: 1, rotate: 0 }}
                transition={{ delay: 0.15, type: "spring", stiffness: 260, damping: 13 }}
                className="relative flex h-20 w-20 items-center justify-center rounded-full bg-sky-50 text-[#1d9bf0]"
              >
                <MdVerified size={52} aria-hidden="true" />
              </motion.div>
            </div>
            <h2 className="text-[18px] font-pmedium text-slate-900">
              {autopayTier ? "Auto-pay is on" : "Payment successful"}
            </h2>
            <p className="mt-1 text-[12px] font-pmedium text-slate-500">
              {autopayTier
                ? "Your verified badge now renews by itself. You can cancel anytime from Verify Business."
                : "Your business is now verified. The blue badge is live on your active, public listings."}
            </p>

            <div className="mt-6 w-full rounded-2xl border border-slate-100 bg-white p-5 text-left shadow-sm">
              <div className="flex items-center gap-2 pb-3">
                <BadgeCheck size={16} className="text-sky-500" />
                <p className="text-[13px] font-pmedium text-slate-900">
                  {overview?.companyName}
                </p>
              </div>
              <dl className="divide-y divide-slate-100/70 text-[12px] font-pmedium">
                {rows.map(([label, value]) => (
                  <div key={label} className="flex justify-between gap-4 py-2.5 [&>dd]:text-right">
                    <dt className="text-slate-500">{label}</dt>
                    <dd className={label === "Valid till" ? "text-emerald-700" : "text-slate-900"}>{value}</dd>
                  </div>
                ))}
              </dl>
            </div>

            <p className="mt-4 text-[11px] font-pmedium text-slate-400">
              {autopayTier ? "The details have" : "A confirmation with your invoice has"} been emailed to{" "}
              {verification?.email || "you"}.
            </p>

            <div className="mt-5 flex flex-wrap justify-center gap-2">
              {latestInvoice ? (
                <a
                  href={latestInvoice.hostedInvoiceUrl || latestInvoice.invoicePdfUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border border-slate-200 px-4 text-[12px] font-pmedium text-slate-700 hover:bg-slate-50"
                >
                  View Invoice <ExternalLink size={12} />
                </a>
              ) : null}
              <button
                type="button"
                onClick={goBack}
                className="inline-flex h-10 items-center justify-center rounded-xl bg-[#2563EB] px-4 text-[12px] font-pmedium text-white shadow-sm hover:bg-blue-700"
              >
                Back to Verify Business
              </button>
            </div>
          </MotionConfig>
        ) : timedOut ? (
          <>
            <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-amber-50 text-amber-600">
              <AlertTriangle size={34} />
            </div>
            <h2 className="text-[18px] font-pmedium text-slate-900">
              {autopayTier ? "Auto-pay isn't confirmed yet" : "We couldn't confirm your payment"}
            </h2>
            <p className="mt-1 text-[12px] font-pmedium text-slate-500">
              {autopayTier
                ? "It can take a few minutes. You'll get an email as soon as it's on."
                : "If you were charged, your verified badge will switch on automatically within a few minutes and you'll get a confirmation email. If the payment didn't go through, you can try again."}
            </p>
            <div className="mt-5 flex flex-wrap justify-center gap-2">
              <button
                type="button"
                onClick={checkAgain}
                className="inline-flex h-10 items-center justify-center rounded-xl border border-slate-200 px-4 text-[12px] font-pmedium text-slate-700 hover:bg-slate-50"
              >
                Check Again
              </button>
              <button
                type="button"
                onClick={goBack}
                className="inline-flex h-10 items-center justify-center rounded-xl bg-[#2563EB] px-4 text-[12px] font-pmedium text-white shadow-sm hover:bg-blue-700"
              >
                Back to Verify Business
              </button>
            </div>
          </>
        ) : (
          <>
            <Loader2 className="mb-4 animate-spin text-slate-300" size={40} />
            <h2 className="text-[16px] font-pmedium text-slate-900">
              {autopayTier ? "Turning on auto-pay..." : "Confirming your payment..."}
            </h2>
            <p className="mt-1 text-[12px] font-pmedium text-slate-500">
              Please don't close this page. This only takes a few seconds.
            </p>
          </>
        )}
      </div>
    </PageShell>
  );
};

export default VerifyBusinessPaymentResult;
