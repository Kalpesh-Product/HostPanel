import type { ReactNode } from "react";
import { LayoutDashboard } from "lucide-react";

export default function DashboardMasthead({
  label,
  badge,
  greeting,
  detail,
  context,
  action,
  tourId,
  heading: Heading = "h1",
}: {
  label: string;
  badge: string;
  greeting: string;
  detail: ReactNode;
  context?: ReactNode;
  action?: ReactNode;
  tourId: string;
  heading?: "h1" | "h2";
}) {
  return (
    <section
      data-tour={tourId}
      className="relative overflow-hidden rounded-[1.75rem] border border-blue-100 bg-gradient-to-br from-blue-50/80 via-white to-white p-5 shadow-[0_12px_34px_rgba(37,99,235,0.08)] sm:p-6"
    >
      <div aria-hidden="true" className="pointer-events-none absolute -right-20 -top-24 h-64 w-64 rounded-full bg-blue-100/70" />
      <div aria-hidden="true" className="pointer-events-none absolute -bottom-24 right-40 h-56 w-56 rounded-full bg-blue-50/70" />
      <div className="relative flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-start gap-4">
          <div aria-hidden="true" className="hidden h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-blue-50 text-[#2563EB] ring-1 ring-blue-100 sm:flex">
            <LayoutDashboard size={21} />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-[9px] font-pmedium uppercase tracking-[0.22em] text-[#2563EB]">{label}</p>
              <span className="rounded-full border border-blue-100 bg-white px-2.5 py-1 text-[9px] font-pmedium uppercase tracking-widest text-[#2563EB] shadow-sm">{badge}</span>
            </div>
            <Heading className="mt-2 text-xl font-pmedium text-[#1E3D73] sm:text-2xl">
              {greeting} <span aria-hidden="true">👋</span>
            </Heading>
            <p className="mt-1 text-xs font-pmedium text-slate-500 sm:text-sm">{detail}</p>
            {context}
          </div>
        </div>
        {action}
      </div>
    </section>
  );
}
