import { buildFilterGroups, type FilterGroup } from "../realty/realtyFilters";

type Items = Parameters<typeof buildFilterGroups>[0];

/** Up to three dropdowns for the room finder. One or two rooms need no finder, so they get none. */
export const finderGroups = (items: Items): FilterGroup[] => {
  if (items.length < 3) return [];
  const isBath = (option: string) => /\bbath/i.test(option);
  return buildFilterGroups(items)
    .flatMap((group) =>
      group.title === "Type"
        ? [
            { title: "Type", options: group.options.filter((option) => !isBath(option)) },
            { title: "Bathroom", options: group.options.filter(isBath) },
          ]
        : [group],
    )
    .filter((group) => group.options.length)
    .slice(0, 3);
};

/** Reads the choices made in the home page finder, ignoring anything this room list does not offer. */
export const readFinderChoice = (groups: FilterGroup[], search: string): Record<string, string> => {
  const params = new URLSearchParams(search);
  return Object.fromEntries(
    groups
      .map((group) => [group.title, params.get(group.title) || ""])
      .filter(([title, value]) => groups.find((group) => group.title === title)?.options.includes(value)),
  );
};
