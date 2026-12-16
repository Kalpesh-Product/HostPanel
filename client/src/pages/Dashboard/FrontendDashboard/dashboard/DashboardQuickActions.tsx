import { QuickActionTile, type QuickLinkItem } from "./DashboardShared";

export default function DashboardQuickActions({
  items,
  tourId,
  eyebrow,
  description,
}: {
  items: QuickLinkItem[];
  tourId: string;
  eyebrow?: string;
  description?: string;
}) {
  return (
    <section
      data-tour={tourId}
      className="relative overflow-hidden rounded-[1.75rem] border border-blue-100 bg-gradient-to-br from-blue-50/80 via-white to-white p-5 shadow-[0_12px_34px_rgba(37,99,235,0.08)] sm:p-6"
    >
      <div aria-hidden="true" className="pointer-events-none absolute -right-20 -top-24 h-64 w-64 rounded-full bg-blue-100/70" />
      <div className="relative mb-5">
        {eyebrow && <p className="text-[9px] font-pmedium uppercase tracking-[0.2em] text-[#2563EB]">{eyebrow}</p>}
        <h2 className="mt-1 text-lg font-pmedium text-[#1E3D73]">Quick Actions</h2>
        {description && <p className="mt-1 text-xs font-pmedium text-slate-500">{description}</p>}
      </div>
      <div className="relative grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {items.map((item) => (
          <QuickActionTile key={item.route} {...item} />
        ))}
      </div>
    </section>
  );
}
