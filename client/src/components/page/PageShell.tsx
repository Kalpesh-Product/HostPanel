import type { ReactNode } from "react";

/**
 * The one page body wrapper. The layout shell already draws the panel border,
 * rounding and the single p-4 inset, so a page only stacks its sections here.
 * Every module page renders: PageShell > ModuleHeader > MetricCardGrid > DataTable.
 */
const PageShell = ({
  children,
  className = "",
  tourId,
}: {
  children: ReactNode;
  className?: string;
  /** Optional data-tour hook for the page-content step. */
  tourId?: string;
}) => (
  <div
    data-tour={tourId}
    className={`flex min-h-full flex-col gap-3 md:gap-4 font-pmedium text-[12px] text-slate-900 ${className}`}
  >
    {children}
  </div>
);

export default PageShell;
