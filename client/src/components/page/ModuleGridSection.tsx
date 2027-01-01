import { Children, type ReactNode } from "react";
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
 *
 * The column count defaults to the actual tile count (plan/role already
 * filtered it down before it gets here), capped at 4 and wrapping beyond
 * that, so a workspace with fewer enabled modules never shows a stretched
 * empty gap. Pass `columns` only to force a specific count instead.
 */
const ModuleGridSection = ({
  title,
  description,
  tourId,
  columns,
  items,
  children,
  headerActions,
}: {
  title: string;
  description?: string;
  /** Required for pages that have a guide; the wrapper is the tour target. */
  tourId?: string;
  /** Forces a fixed column count; omit to size from the tile count instead. */
  columns?: 1 | 2 | 3 | 4;
  /** Module tiles rendered with the shared card. */
  items?: ModuleGridItem[];
  children?: ReactNode;
  headerActions?: ReactNode;
}) => {
  const tileCount = items ? items.length : Children.count(children);
  const resolvedColumns = columns ?? (Math.min(Math.max(tileCount, 1), 4) as 1 | 2 | 3 | 4);
  const gridColumns =
    resolvedColumns === 4
      ? "grid-cols-1 sm:grid-cols-2 xl:grid-cols-4"
      : resolvedColumns === 3
        ? "grid-cols-1 md:grid-cols-3"
        : resolvedColumns === 2
          ? "grid-cols-1 sm:grid-cols-2"
          : "grid-cols-1";

  return (
    <section data-tour={tourId}>
      <div className="flex items-end justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-sm font-pmedium text-slate-900">{title}</h2>
          {description ? (
            <p className="mt-1 text-[11px] font-pmedium text-slate-500 lg:text-[10px]">
              {description}
            </p>
          ) : null}
        </div>
        {headerActions ? <div className="shrink-0">{headerActions}</div> : null}
      </div>
      <div className={`mt-3 grid gap-2.5 md:gap-4 ${gridColumns}`}>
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
