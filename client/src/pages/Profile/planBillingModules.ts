// Shared by the Plan & Billing dashboard and the Included Modules page so both
// count the same modules: internal sub-permission flags (org_tab_users,
// visitors_tab_daily, ...) are hidden and repeated entries are shown once.
export type IncludedModule = {
  id?: string;
  label?: string;
  section?: string;
  source?: string;
};

const INTERNAL_MODULE_PREFIXES = ["org_", "org-", "visitors_", "visitors-"];

export const isDisplayableModule = (module: IncludedModule) => {
  const id = String(module?.id || "").trim().toLowerCase();
  const label = String(module?.label || "").trim();
  if (!id || !label) return false;
  if (INTERNAL_MODULE_PREFIXES.some((prefix) => id.startsWith(prefix))) return false;
  if (label === module.id && /[_]/.test(label)) return false;
  return true;
};

export const getModuleKey = (module: IncludedModule) =>
  `${String(module?.section || "Other").trim().toLowerCase()}::${String(module?.label || module?.id || "")
    .trim()
    .toLowerCase()}`;

/** Displayable modules, one per section + label, in their original order. */
export const uniqueDisplayableModules = (modules: IncludedModule[]) => {
  const unique = new Map<string, IncludedModule>();
  modules.filter(isDisplayableModule).forEach((module) => {
    const key = getModuleKey(module);
    if (!unique.has(key)) unique.set(key, module);
  });
  return Array.from(unique.values());
};
