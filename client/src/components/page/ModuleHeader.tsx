import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";

/**
 * Shared module page header: icon badge + title + subtitle in a bordered white
 * card, with an optional right-hand slot for a status chip or primary action.
 * Every inside page starts with this so the top of a page looks the same
 * everywhere; a module only supplies the icon, copy and its actions.
 */
const ModuleHeader = ({
  icon: Icon,
  title,
  subtitle,
  actions,
  tourId,
}: {
  icon: LucideIcon;
  title: string;
  subtitle?: string;
  actions?: ReactNode;
  /** Optional data-tour hook so a page guide can highlight the header card. */
  tourId?: string;
}) => (
  <header
    data-tour={tourId}
    className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-sm sm:px-5 sm:py-4"
  >
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="min-w-0">
        <h1 className="flex items-center gap-2 text-[17px] font-pmedium leading-tight uppercase tracking-tight text-primary sm:text-[20px] sm:leading-normal">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-accent">
            <Icon size={16} />
          </span>
          {title}
        </h1>
        {subtitle ? (
          <p className="mt-1 text-[11px] font-pmedium text-slate-500">{subtitle}</p>
        ) : null}
      </div>
      {actions}
    </div>
  </header>
);

export default ModuleHeader;
