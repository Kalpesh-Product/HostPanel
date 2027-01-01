import type { ReactNode } from "react";

export default function DashboardChartCard({
  title,
  description,
  tourId,
  children,
}: {
  title: string;
  description: string;
  tourId: string;
  children: ReactNode;
}) {
  return (
    <section data-tour={tourId} className="min-w-0 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
      <div className="border-b border-slate-100 px-4 py-3 sm:px-5 sm:py-4">
        <h2 className="text-[11px] font-pmedium uppercase tracking-[0.08em] text-[#1E3D73]">{title}</h2>
        <p className="mt-1 text-[11px] text-slate-500">{description}</p>
      </div>
      <div className="p-3 sm:p-5">{children}</div>
    </section>
  );
}
