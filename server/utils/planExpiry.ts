// @ts-nocheck
const PAID_PLANS = ["professional", "custom"];

/**
 * Where an expired plan stands: "grace" (expired, still working for a few days
 * hosts are not told about), "expired" (moved to Basic by MasterPanel's downgrade job) or
 * null. `renewPlan` is the plan a renewal should buy.
 */
export const getPlanExpiryState = (workspace: any, lead: any, now = new Date()) => {
  const onPaidPlan = PAID_PLANS.includes(workspace.selectedPlan);
  const isDowngraded = !onPaidPlan && workspace.planStatus === "expired_downgraded";
  const renewPlan = onPaidPlan
    ? workspace.selectedPlan
    : isDowngraded
      ? // A lapsed free trial never had a purchased plan.
        PAID_PLANS.includes(workspace.purchasedPlan) ? workspace.purchasedPlan : "professional"
      : null;
  const expiry = workspace.planExpiryDate ? new Date(workspace.planExpiryDate) : null;
  // A live card subscription renews itself, so our date passing does not mean
  // it expired. MasterPanel's downgrade job checks the real state with Stripe.
  const renewsItself =
    Boolean(lead?.stripeSubscriptionId) &&
    !["past_due", "canceling", "canceled"].includes(lead?.subscriptionStatus);
  const isInGrace = onPaidPlan && Boolean(expiry) && expiry < now && !renewsItself;

  return {
    renewPlan,
    expiryState: isDowngraded ? "expired" : isInGrace ? "grace" : null,
  };
};
