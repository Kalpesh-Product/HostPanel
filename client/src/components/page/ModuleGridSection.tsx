import type { ReactNode } from "react";
import DashboardModuleCard from "../DashboardModuleCard";

/** One module tile in a shared module grid. */
export type ModuleGridItem = {
  icon: ReactNode;
  title: string;
  route: string;
  description: string;
  /** Card rail colour, e.g. "#2563EB". */
  color?: string;
  /** Short pill under the description, e.g. "3 active tickets". */
  meta?: string;
  /** Renders the tile locked, with the reason in place of the description. */
  locked?: boolean;
  /** Why the module is locked, e.g. plan or permission. */
  lockedReason?: string;
  state?: Record<string, unknown>;
  /** Optional data-tour hook placed on this tile's wrapper. */
  tourId?: string;
  /** Overrides the card's navigation, e.g. a tile that opens a picker first. */
  onClick?: () => void;
};

/**
 * Shared dashboard module section: heading, one-line description and the card
 * grid. The data-tour hook lives on this wrapper (not the inner grid) so a page
 * guide highlights the heading together with its cards. Pass `items` to have
 * the shared module card rendered for you, or `children` for custom cards.
 */
const ModuleGridSection = ({
  title,
  description,
  tourId,
  columns = 1,
  items,
  children,
}: {
  title: string;
  description?: string;
  /** Required for pages that have a guide; the wrapper is the tour target. */
  tourId?: string;
  columns?: 1 | 2 | 3 | 4;
  /** Module tiles rendered with the shared card. */
  items?: ModuleGridItem[];
  children?: ReactNode;
}) => {
  const gridColumns =
    columns === 3
      ? "grid-cols-1 sm:grid-cols-2 xl:grid-cols-3"
      : columns === 4
        ? "grid-cols-1 sm:grid-cols-2 xl:grid-cols-4"
        : "grid-cols-1";

  return (
    <section data-tour={tourId}>
      <h2 className="text-sm font-pmedium text-slate-900">{title}</h2>
      {description ? (
        <p className="mt-1 text-[10px] font-pmedium text-slate-500">
          {description}
        </p>
      ) : null}
      <div className={`mt-3 grid gap-4 ${gridColumns}`}>
        {items
          ? items.map(({ tourId, ...item }) =>
              tourId ? (
                <div key={item.title} data-tour={tourId} className="grid">
                  <DashboardModuleCard {...item} />
                </div>
              ) : (
                <DashboardModuleCard key={item.title} {...item} />
              ),
            )
          : children}
      </div>
    </section>
  );
};

export default ModuleGridSection;
