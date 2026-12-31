import type { ServiceItem } from "../serviceAdapter";

type Filterable = Pick<ServiceItem, "category" | "chips" | "features">;
export interface FilterGroup {
  title: string;
  options: string[];
}

/** Distinct values that only some of the items have; a value every item shares filters nothing. */
const distinguishing = (items: Filterable[], read: (item: Filterable) => string[]) => {
  const counts = new Map<string, number>();
  items.forEach((item) => new Set(read(item).filter(Boolean)).forEach((value) => counts.set(value, (counts.get(value) || 0) + 1)));
  return [...counts].filter(([, count]) => count < items.length).map(([value]) => value);
};

export const buildFilterGroups = (items: Filterable[]): FilterGroup[] => {
  const category = distinguishing(items, (item) => [item.category]);
  const type = distinguishing(items, (item) => item.chips).filter((value) => !category.includes(value));
  const features = distinguishing(items, (item) => item.features)
    .filter((value) => !category.includes(value) && !type.includes(value))
    .slice(0, 8);
  return [
    { title: "Category", options: category },
    { title: "Type", options: type },
    { title: "Features", options: features },
  ].filter((group) => group.options.length);
};

/** Items that match every selected value. */
export const filterItems = <T extends Filterable>(items: T[], selected: string[]): T[] =>
  items.filter((item) => selected.every((value) => [item.category, ...item.chips, ...item.features].includes(value)));
