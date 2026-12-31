import type { ServiceItem } from "../serviceAdapter";

type Room = Pick<ServiceItem, "category" | "capacity" | "features">;

export interface RoomSearch {
  people: number;
  date: string;
  start: string;
  end: string;
  category: string;
  feature: string;
}

export const EMPTY_SEARCH: RoomSearch = { people: 0, date: "", start: "", end: "", category: "", feature: "" };

/** Headings for the list: the owner's categories when there are several, then (meeting rooms only) how many people fit. */
export const groupRooms = <T extends Room>(items: T[], bySize: boolean): { key: string; items: T[] }[] => {
  const byCategory = new Set(items.map((item) => item.category).filter(Boolean)).size > 1;
  const keyOf = (item: T) => {
    if (byCategory) return item.category || "other";
    if (!bySize || !item.capacity) return "other";
    return item.capacity <= 4 ? "small" : item.capacity <= 10 ? "medium" : "large";
  };
  const groups = new Map<string, T[]>();
  // Size groups always read small to large, whatever order the rooms were added in.
  if (!byCategory) ["small", "medium", "large", "other"].forEach((key) => groups.set(key, []));
  items.forEach((item) => groups.set(keyOf(item), [...(groups.get(keyOf(item)) || []), item]));
  return [...groups].filter(([, list]) => list.length).map(([key, list]) => ({ key, items: list }));
};

/** Which search fields this list can really answer. A choice every room shares is not worth asking for. */
export const searchOptions = (items: Room[]) => {
  const some = (read: (item: Room) => string[]) =>
    [...new Set(items.flatMap(read).filter(Boolean))].filter((value) => !items.every((item) => read(item).includes(value)));
  return {
    people: items.some((item) => item.capacity),
    categories: some((item) => [item.category]),
    features: some((item) => item.features).slice(0, 12),
  };
};

/** The smallest room everyone fits in, or the largest one when the group is bigger than all of them. */
export const bestFit = <T extends Room>(items: T[], people: number): T | undefined =>
  items
    .filter((item) => item.capacity)
    .reduce<T | undefined>((best, item) => {
      if (!best) return item;
      const [size, held] = [item.capacity!, best.capacity!];
      if (held < people) return size > held ? item : best;
      return size >= people && size < held ? item : best;
    }, undefined);

/** A room with no capacity entered stays in the list, because we cannot say it is too small. */
export const findRooms = <T extends Room>(items: T[], search: RoomSearch): T[] =>
  items.filter(
    (item) =>
      (!search.people || !item.capacity || item.capacity >= search.people) &&
      (!search.category || item.category === search.category) &&
      (!search.feature || item.features.includes(search.feature)),
  );

export const readSearch = (query: string): RoomSearch => {
  const params = new URLSearchParams(query);
  const match = (key: string, pattern: RegExp) => (pattern.test(params.get(key) || "") ? params.get(key)! : "");
  return {
    people: Math.max(0, Math.floor(Number(params.get("people")) || 0)),
    date: match("date", /^\d{4}-\d{2}-\d{2}$/),
    start: match("start", /^\d{2}:\d{2}$/),
    end: match("end", /^\d{2}:\d{2}$/),
    category: params.get("category") || "",
    feature: params.get("feature") || "",
  };
};

export const writeSearch = (search: RoomSearch): Record<string, string> =>
  Object.fromEntries(Object.entries(search).filter(([, value]) => value).map(([key, value]) => [key, String(value)]));

/** Carries the search into the booking form. An end time that is not after the start is left for the guest to fill in. */
export const searchPrefill = ({ people, date, start, end }: RoomSearch) => ({
  form: { ...(people ? { people: String(people) } : {}), ...(date ? { startDate: date } : {}) } as Record<string, string>,
  extras: { ...(start ? { time: start } : {}), ...(end > start ? { endTime: end } : {}) } as Record<string, string>,
});
