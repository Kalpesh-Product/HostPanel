import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import useAxiosPrivate from "./useAxiosPrivate";

export interface BadgeAutopay {
  status: "off" | "active" | "canceling" | "past_due" | "canceled";
  tier: string | null;
  amount: number | null;
  nextChargeAt: string | null;
  /** First charge if turned on now; null means today. */
  firstChargeAt: string | null;
}

/** Stripe is going to charge the card again, so nothing can be paid by hand. */
export const isAutopayLive = (autopay?: BadgeAutopay | null) =>
  autopay?.status === "active" || autopay?.status === "past_due";

/** Opens Stripe's page to change the card, cancel or resume the badge's auto-pay. */
export const useBadgeAutopayPortal = () => {
  const axiosPrivate = useAxiosPrivate();
  return useMutation({
    mutationFn: async () => (await axiosPrivate.post("/api/verify-business/autopay/portal")).data,
    onSuccess: (data) => {
      window.location.href = data.url;
    },
    onError: (error: any) => {
      toast.error(error?.response?.data?.message || "Couldn't open auto-pay settings");
    },
  });
};
