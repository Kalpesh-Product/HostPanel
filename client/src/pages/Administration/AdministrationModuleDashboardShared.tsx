import type { ReactNode } from "react";
import HeroBanner from "../../components/page/HeroBanner";

export type DashboardTone =
  "blue" | "green" | "amber" | "violet" | "rose" | "cyan" | "slate";

export function DashboardBanner({
  title,
  description,
  tags,
  image,
  dataTour,
  rightSlot,
}: {
  title: string;
  description: string;
  tags: string[];
  image: string;
  moduleCount?: number;
  dataTour?: string;
  /** Extra content pinned to the banner's top-right corner, e.g. a unit switcher. */
  rightSlot?: ReactNode;
}) {
  return (
    <div className="mb-4 md:mb-6">
      <HeroBanner
        tourId={dataTour}
        image={image}
        titlePrimary={title}
        titleAccent="Dashboard"
        description={description}
        tags={tags}
        rightSlot={rightSlot}
      />
    </div>
  );
}

export function DashboardStatTile({
  icon,
  label,
  value,
  sub,
  tone,
}: {
  icon: ReactNode;
  label: string;
  value: string | number;
  sub: string;
  tone: DashboardTone;
}) {
  const styles = {
    blue: {
      hover: "hover:border-blue-200 hover:border-l-blue-600",
      icon: "bg-blue-50 text-blue-700",
    },
    green: {
      hover: "hover:border-emerald-200 hover:border-l-emerald-500",
      icon: "bg-emerald-50 text-emerald-700",
    },
    amber: {
      hover: "hover:border-amber-200 hover:border-l-amber-500",
      icon: "bg-amber-50 text-amber-700",
    },
    violet: {
      hover: "hover:border-violet-200 hover:border-l-violet-500",
      icon: "bg-violet-50 text-violet-700",
    },
    rose: {
      hover: "hover:border-rose-200 hover:border-l-rose-500",
      icon: "bg-rose-50 text-rose-700",
    },
    cyan: {
      hover: "hover:border-cyan-200 hover:border-l-cyan-500",
      icon: "bg-cyan-50 text-cyan-700",
    },
    slate: {
      hover: "hover:border-slate-300 hover:border-l-slate-500",
      icon: "bg-slate-100 text-slate-700",
    },
  }[tone];
  return (
    <div
      className={`flex min-h-[112px] items-center gap-4 rounded-xl border border-slate-200 border-l-4 border-l-transparent bg-white px-5 py-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition hover:shadow-md ${styles.hover}`}
    >
      <div
        className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-lg ${styles.icon}`}
      >
        {icon}
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-[11px] font-pmedium uppercase tracking-[0.08em] text-slate-500">
          {label}
        </p>
        <p className="mt-1 text-[22px] font-pmedium leading-none text-slate-900">
          {value}
        </p>
        <p className="mt-2 truncate text-[10px] text-slate-500">{sub}</p>
      </div>
    </div>
  );
}

export function DashboardSection({
  title,
  subtitle,
  children,
  bodyClassName = "p-3 sm:p-5",
  dataTour,
}: {
  title: string;
  subtitle: string;
  children: ReactNode;
  bodyClassName?: string;
  dataTour?: string;
}) {
  return (
    <section data-tour={dataTour} className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
      <div className="border-b border-slate-100 px-4 py-3 sm:px-5 sm:py-4">
        <h2 className="text-[11px] font-pmedium uppercase tracking-[0.08em] text-[#1E3D73]">
          {title}
        </h2>
        <p className="mt-1 text-[11px] text-slate-500">{subtitle}</p>
      </div>
      <div className={bodyClassName}>{children}</div>
    </section>
  );
}

