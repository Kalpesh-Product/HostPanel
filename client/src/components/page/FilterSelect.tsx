import type { ComponentPropsWithoutRef, ReactNode } from "react";
import { ChevronDown } from "lucide-react";

type FilterSelectProps = ComponentPropsWithoutRef<"select"> & {
  leadingIcon?: ReactNode;
};

export default function FilterSelect({ children, className, leadingIcon, ...props }: FilterSelectProps) {
  return (
    <div className="relative flex min-w-0 max-w-full shrink-0 items-center">
      {leadingIcon ? (
        <span aria-hidden="true" className="pointer-events-none absolute left-3 text-slate-400">
          {leadingIcon}
        </span>
      ) : null}
      <select
        {...props}
        className={`h-9 w-full lg:h-10 min-w-0 cursor-pointer appearance-none rounded-xl border border-slate-200 bg-white pr-9 text-[11px] font-pmedium text-slate-600 outline-none transition focus:border-[#2563EB] focus:ring-2 focus:ring-inset focus:ring-[#2563EB]/20 ${leadingIcon ? "pl-8" : "pl-3"} ${className ?? ""}`}
      >
        {children}
      </select>
      <ChevronDown size={13} aria-hidden="true" className="pointer-events-none absolute right-3 text-slate-400" />
    </div>
  );
}
