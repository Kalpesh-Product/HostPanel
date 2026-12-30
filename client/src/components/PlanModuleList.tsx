/**
 * Modules grouped by category: pills on top (All first), and a list with a
 * fixed height, so switching category never resizes the screen around it.
 */
import { useState } from "react";
import { motion } from "framer-motion";
import type { LucideIcon } from "lucide-react";

export type ModuleGroup = { section: string; modules: string[] };

export const countModules = (groups: ModuleGroup[]) =>
  groups.reduce((total, group) => total + group.modules.length, 0);

const PlanModuleList = ({
  title,
  groups,
  icon: Icon,
  iconClassName,
  listClassName,
}: {
  title: string;
  groups: ModuleGroup[];
  icon: LucideIcon;
  iconClassName: string;
  /** The list's height. */
  listClassName: string;
}) => {
  // "" is All.
  const [openSection, setOpenSection] = useState("");

  if (!groups.length) return null;

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 text-left">
      <p className="text-[12px] font-pmedium text-slate-900">{title}</p>
      <div className="mt-3 flex gap-1.5 overflow-x-auto pb-1 sm:flex-wrap sm:overflow-visible sm:pb-0">
        {[
          { section: "", count: countModules(groups) },
          ...groups.map((group) => ({ section: group.section, count: group.modules.length })),
        ].map(({ section, count }) => {
          const isOpen = section === openSection;
          return (
            <button
              key={section}
              type="button"
              aria-pressed={isOpen}
              onClick={() => setOpenSection(section)}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11px] font-pmedium transition-colors ${
                isOpen
                  ? "border-[#2563EB] bg-[#2563EB] text-white"
                  : "border-slate-200 bg-white text-slate-600 hover:border-blue-300 hover:text-[#2563EB]"
              }`}
            >
              {section ? section.replace(" Department", "") : "All"}
              <span
                className={`rounded-full px-1.5 text-[10px] ${isOpen ? "bg-white/20" : "bg-slate-100 text-slate-500"}`}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>
      <motion.div
        key={openSection}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.2 }}
        tabIndex={0}
        role="region"
        aria-label="Modules"
        className={`mt-3 space-y-3 overflow-y-auto border-t border-slate-100 pr-1 pt-3 ${listClassName}`}
      >
        {groups
          .filter((group) => !openSection || group.section === openSection)
          .map((group) => (
            <div key={group.section}>
              {openSection ? null : (
                <p className="mb-1.5 text-[10px] font-pmedium uppercase tracking-widest text-slate-400">
                  {group.section}
                </p>
              )}
              <ul className="grid grid-cols-1 gap-x-4 gap-y-2 sm:grid-cols-2">
                {group.modules.map((label) => (
                  <li key={label} className="flex items-center gap-2 text-[12px] text-slate-600">
                    <Icon size={12} className={`shrink-0 ${iconClassName}`} />
                    {label}
                  </li>
                ))}
              </ul>
            </div>
          ))}
      </motion.div>
    </div>
  );
};

export default PlanModuleList;
