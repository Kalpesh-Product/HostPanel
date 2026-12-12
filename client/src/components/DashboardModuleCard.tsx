import type { ReactNode } from "react";
import { ArrowRight, Lock } from "lucide-react";
import { useNavigate } from "react-router-dom";

type DashboardModuleCardProps = {
  icon: ReactNode;
  title: ReactNode;
  route: string;
  description?: string;
  color?: string;
  /** Short pill under the description, e.g. "3 active tickets". */
  meta?: string;
  /** Renders the same tile as a module the workspace has not unlocked. */
  locked?: boolean;
  /** Why the module is locked; shown in place of the description. */
  lockedReason?: string;
  state?: Record<string, unknown>;
  /**
   * Overrides the default navigation, e.g. a tile that opens a picker first,
   * or one that acts in place instead of routing away.
   */

  onClick?: () => void;
  // "compact" gives the smaller tile used on workspaces whose module grids
  // hold only a handful of cards (e.g. Nomad Listings) so they don't stretch
  // oversized like the dense sales grid does. Defaults to "default".
  size?: "default" | "compact";
};

export default function DashboardModuleCard({
  icon,
  title,
  route,
  description,
  color = "#2563EB",
  meta,
  locked = false,
  lockedReason,
  state,
  onClick,
  size = "default",
}: DashboardModuleCardProps) {
  const navigate = useNavigate();
  const isCompact = size === "compact";
  const descriptionText = locked ? lockedReason : description;

  return (
    <button
      type="button"
      disabled={locked}
      title={locked ? lockedReason : undefined}
      onClick={() => {
        if (locked) return;
        if (onClick) {
          onClick();
          return;
        }
        navigate(route, state ? { state } : undefined);
      }}
      className={`group relative flex w-full min-w-0 flex-col items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-white text-center shadow-[0_2px_8px_rgba(15,23,42,0.06)] transition duration-200 ${
        locked
          ? "cursor-not-allowed opacity-90"
          : "hover:-translate-y-0.5 hover:border-blue-200 hover:shadow-[0_10px_24px_rgba(37,99,235,0.12)]"
      } ${isCompact ? "min-h-[118px] px-4 py-4" : "min-h-[154px] px-4 py-5"}`}
    >
      <span
        aria-hidden="true"
        className="absolute inset-x-0 top-0 h-1 opacity-80"
        style={{ backgroundColor: color }}
      />
      {locked ? (
        <span className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-2 py-1 text-[9px] font-pmedium text-slate-500">
          <Lock size={11} />
          Locked
        </span>
      ) : (
        <ArrowRight
          size={14}
          className="absolute bottom-3 right-3 text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-blue-600"
        />
      )}
      <span
        className={`mb-3 flex shrink-0 items-center justify-center rounded-xl ${
          isCompact ? "h-9 w-9" : "h-11 w-11"
        } ${locked ? "opacity-60" : ""}`}
        style={{ backgroundColor: `${color}12`, color }}
      >
        {icon}
      </span>
      <span
        className={`max-w-full font-pmedium leading-[1.35] [overflow-wrap:anywhere] ${
          locked ? "text-slate-600" : "text-slate-900"
        } ${isCompact ? "text-[12px]" : "text-[13px]"}`}
      >
        {title}
      </span>
      {descriptionText ? (
        <span
          className={`mt-1.5 line-clamp-2 max-w-[190px] font-pmedium leading-4 text-slate-400 ${
            isCompact ? "text-[8.5px]" : "text-[9px]"
          }`}
        >
          {descriptionText}
        </span>
      ) : null}
      {meta && !locked ? (
        <span
          className="mt-3 rounded-full px-2.5 py-1 text-[9px] font-pmedium uppercase tracking-[0.06em]"
          style={{ backgroundColor: `${color}10`, color }}
        >
          {meta}
        </span>
      ) : null}
    </button>
  );
}
