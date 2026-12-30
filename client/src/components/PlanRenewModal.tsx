/**
 * Renew-the-current-plan popup — same self-serve flow Plan & Billing's own
 * "Renew Now" button uses (MasterPanel mints a real Stripe Payment Link on
 * the spot). Shared so the dashboard's PlanExpiringNotice banner can open it
 * in place instead of navigating to Plan & Billing first. A Custom plan also
 * lists the modules it doesn't have yet, to add them to the same payment.
 */
import { useState } from "react";
import { createPortal } from "react-dom";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { ArrowRight, Loader2, X } from "lucide-react";
import useAxiosPrivate from "../hooks/useAxiosPrivate";

const MASTER_PANEL_BASE_URL =
  String(import.meta.env.VITE_MASTER_PANEL_BE_URL || "").trim() || "https://masterpanel.wono.co";

const formatDate = (value?: string | Date | null) => {
  if (!value) return "--";
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "--";
  return date.toLocaleDateString("en-US", { month: "short", day: "2-digit", year: "numeric" });
};

const formatUsd = (value: number) =>
  `$${Number(value).toLocaleString("en-US", { maximumFractionDigits: 2 })}`;

type AvailableModule = {
  itemId: string;
  itemType: "module" | "department";
  label: string;
  includesModuleIds: string[];
  addedMonthlyPriceUsd: number;
};

type RenewalQuote = {
  currentModules: { itemId: string; label: string }[];
  currentMonthlyUsd: number;
  availableModules: AvailableModule[];
  customModuleIds: string[];
  monthlyTotalUsd: number;
  annualTotalUsd: number;
};

interface PlanRenewModalProps {
  planId: string;
  planLabel: string;
  companyId?: string | null;
  planExpiryDate?: string | null;
  onClose: () => void;
}

const PlanRenewModal = ({ planId, planLabel, companyId, planExpiryDate, onClose }: PlanRenewModalProps) => {
  const axiosPrivate = useAxiosPrivate();
  const [billingCycle, setBillingCycle] = useState<"monthly" | "annual">("monthly");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [extraIds, setExtraIds] = useState<string[]>([]);
  const isCustom = planId === "custom";

  const { data: pricing } = useQuery({
    queryKey: ["professionalPlanPrice"],
    queryFn: async () => (await axiosPrivate.get("/api/plan-billing/professional-price")).data,
    enabled: !isCustom,
  });

  // MasterPanel prices every pick, so the total shown is the total charged.
  const {
    data: quote,
    isFetching: isQuoting,
    isError: quoteFailed,
  } = useQuery<RenewalQuote>({
    queryKey: ["customRenewalQuote", companyId, extraIds],
    queryFn: async () =>
      (await axiosPrivate.post("/api/plan-billing/renewal-quote", { extraModuleIds: extraIds })).data,
    enabled: isCustom,
    placeholderData: keepPreviousData,
  });

  const rates = isCustom
    ? { monthly: quote?.monthlyTotalUsd, annual: quote?.annualTotalUsd }
    : {
        monthly: pricing?.professionalPlanPriceUsd,
        annual: pricing?.professionalAnnualPlanPriceUsd,
      };

  const availableModules = quote?.availableModules || [];
  // Modules that come with a picked department can't be picked on their own.
  const coveredIds = new Set(
    availableModules
      .filter((item) => item.itemType === "department" && extraIds.includes(item.itemId))
      .flatMap((item) => item.includesModuleIds),
  );
  const toggleExtra = (item: AvailableModule) =>
    setExtraIds((prev) =>
      prev.includes(item.itemId)
        ? prev.filter((id) => id !== item.itemId)
        : [...prev.filter((id) => !item.includesModuleIds.includes(id)), item.itemId],
    );
  const canSubmit = !isCustom || (Boolean(quote) && !isQuoting && !quoteFailed);

  // Same rule MasterPanel's computeProjectedPeriod uses when previewing a
  // payment-link email: extend from the current expiry if it's still in the
  // future (no paid time lost), otherwise start today.
  const renewPeriod = (() => {
    const currentExpiry = planExpiryDate ? new Date(planExpiryDate) : null;
    const start = currentExpiry && currentExpiry.getTime() > Date.now() ? currentExpiry : new Date();
    const end = new Date(start);
    if (billingCycle === "annual") {
      end.setFullYear(end.getFullYear() + 1);
    } else {
      end.setMonth(end.getMonth() + 1);
    }
    return { start, end };
  })();

  const handleSubmit = async () => {
    if (!companyId) {
      toast.error("Company id not found. Please refresh and try again.");
      return;
    }
    try {
      setIsSubmitting(true);
      const response = await axiosPrivate.post(
        `${MASTER_PANEL_BASE_URL}/api/hosts/plan-payments/send`,
        {
          companyId,
          plan: planId,
          billingCycle,
          ...(isCustom ? { customModuleIds: quote?.customModuleIds } : {}),
        },
      );
      if (response?.data?.paymentLinkUrl) {
        window.location.href = response.data.paymentLinkUrl;
      } else {
        toast.error("Payment link wasn't returned — please try again.");
      }
    } catch (error: any) {
      toast.error(error?.response?.data?.message || "Failed to start the payment.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[1400] flex items-center justify-center bg-slate-950/40 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className={`flex max-h-[90vh] w-full flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl ${isCustom ? "max-w-xl" : "max-w-md"}`}
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div>
            <p className="text-[10px] font-pmedium uppercase tracking-widest text-blue-600">Renew Plan</p>
            <h3 className="mt-1 text-sm font-pmedium text-slate-900">Renew {planLabel}</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            title="Close"
            aria-label="Close renew plan"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-500 transition-colors hover:bg-slate-50 hover:text-slate-800"
          >
            <X size={15} />
          </button>
        </div>
        <div className="p-5 space-y-3 overflow-y-auto">
          <p className="text-[12px] text-slate-500">Choose a billing cycle to continue on this plan.</p>
          <div className="grid grid-cols-2 gap-3">
            {(["monthly", "annual"] as const).map((cycle) => {
              const isSelected = billingCycle === cycle;
              const rate = rates[cycle];
              const priceLabel =
                rate != null ? `${formatUsd(rate)} ${cycle === "annual" ? "/year" : "/month"}` : "";
              return (
                <button
                  key={cycle}
                  type="button"
                  onClick={() => setBillingCycle(cycle)}
                  className={`rounded-xl border px-4 py-3 text-left transition ${
                    isSelected
                      ? "border-[#2563EB] bg-blue-50"
                      : "border-slate-200 bg-white hover:border-slate-300"
                  }`}
                >
                  <p className="text-[12px] font-pmedium text-slate-900 capitalize">{cycle}</p>
                  {priceLabel ? <p className="text-[11px] text-slate-500 mt-0.5">{priceLabel}</p> : null}
                </button>
              );
            })}
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-3 flex items-center justify-between gap-3 text-[12px]">
            <div>
              <p className="text-[9px] font-pmedium uppercase tracking-widest text-slate-400">Starts</p>
              <p className="font-pmedium text-slate-800 mt-0.5">{formatDate(renewPeriod.start)}</p>
            </div>
            <ArrowRight size={14} className="text-slate-300 shrink-0" />
            <div className="text-right">
              <p className="text-[9px] font-pmedium uppercase tracking-widest text-slate-400">Ends</p>
              <p className="font-pmedium text-slate-800 mt-0.5">{formatDate(renewPeriod.end)}</p>
            </div>
          </div>
          {isCustom && quote ? (
            <>
              <div>
                <p className="text-[9px] font-pmedium uppercase tracking-widest text-slate-400">
                  Modules you keep ({quote.currentModules.length})
                </p>
                <p className="mt-1 text-[12px] font-pmedium text-slate-700">
                  Everything in Professional
                  {quote.currentModules.length
                    ? `, ${quote.currentModules.map((item) => item.label).join(", ")}`
                    : ""}
                </p>
              </div>
              {availableModules.length ? (
                <fieldset>
                  <legend className="text-[9px] font-pmedium uppercase tracking-widest text-slate-400">
                    Add more modules
                  </legend>
                  <div className="mt-1.5 max-h-56 space-y-1.5 overflow-y-auto pr-1">
                    {availableModules.map((item) => {
                      const isCovered = coveredIds.has(item.itemId);
                      const isPicked = isCovered || extraIds.includes(item.itemId);
                      return (
                        <label
                          key={item.itemId}
                          className={`flex items-center gap-2.5 rounded-xl border px-3 py-2 text-[12px] ${
                            isPicked ? "border-[#2563EB] bg-blue-50" : "border-slate-200 bg-white"
                          } ${isCovered ? "" : "cursor-pointer hover:border-slate-300"}`}
                        >
                          <input
                            type="checkbox"
                            checked={isPicked}
                            disabled={isCovered}
                            onChange={() => toggleExtra(item)}
                            className="h-3.5 w-3.5 shrink-0 accent-[#2563EB]"
                          />
                          <span className="min-w-0 flex-1 font-pmedium text-slate-800">
                            {item.label}
                            {item.itemType === "department" ? (
                              <span className="text-slate-400">
                                {" "}
                                (department, {item.includesModuleIds.length} modules)
                              </span>
                            ) : null}
                          </span>
                          <span className="shrink-0 text-slate-500">
                            {isCovered ? "Included" : `+${formatUsd(item.addedMonthlyPriceUsd)} /month`}
                          </span>
                        </label>
                      );
                    })}
                  </div>
                </fieldset>
              ) : null}
              <div className="flex items-center justify-between rounded-xl bg-blue-50 px-3.5 py-3 text-[12px] font-pmedium text-slate-800">
                <span>
                  Total to pay{extraIds.length ? ` with ${extraIds.length} added` : ""}
                </span>
                <span className={`text-sm text-[#1E3D73] ${isQuoting ? "opacity-50" : ""}`}>
                  {formatUsd(rates[billingCycle] || 0)}
                </span>
              </div>
              {extraIds.length ? (
                <p className="text-[11px] text-slate-500">
                  Added modules unlock as soon as the payment is confirmed.
                </p>
              ) : null}
            </>
          ) : null}
          {quoteFailed ? (
            <p role="alert" className="text-[12px] text-rose-600">
              Couldn't load your plan's price. Close this and try again.
            </p>
          ) : null}
          <p className="text-[11px] text-slate-400">
            You'll be taken to a secure Stripe payment page to complete this renewal.
          </p>
        </div>
        <div className="border-t border-slate-100 px-5 py-4 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-200 px-4 py-2.5 text-[11px] font-pmedium text-slate-600 hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            type="button"
            data-readonly-write onClick={handleSubmit}
            disabled={isSubmitting || !canSubmit}
            className="inline-flex items-center gap-2 rounded-xl bg-[#2563EB] px-4 py-2.5 text-[11px] font-pmedium text-white transition-colors hover:bg-blue-700 disabled:opacity-50"
          >
            {isSubmitting ? <Loader2 size={14} className="animate-spin" /> : null}
            {isSubmitting ? "Redirecting..." : "Continue to Payment"}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
};

export default PlanRenewModal;
