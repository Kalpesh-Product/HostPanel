import { parsePriceNumber } from "../leadForms";
import type { ServiceItem } from "../serviceAdapter";

type Room = Pick<ServiceItem, "title" | "description" | "category" | "chips" | "features" | "price" | "priceUnit">;

export interface RoomChoice {
  text: string;
  type: string;
  need: string;
  /** Highest price; 0 means any price. */
  max: number;
}

export const ANY_ROOM: RoomChoice = { text: "", type: "", need: "", max: 0 };

/** Values that only some of the rooms have. One that every room shares narrows nothing. */
const telling = (rooms: Room[], read: (room: Room) => string[]) =>
  [...new Set(rooms.flatMap(read).filter(Boolean))].filter((value) => !rooms.every((room) => read(room).includes(value)));

/** What the search bar can really ask about this list. */
export const choicesFor = (rooms: Room[]) => {
  const categories = telling(rooms, (room) => [room.category]);
  // Counts and dates ("6 beds", "Up to 8 people", "Min 3 months") are facts about one room, not kinds of room.
  const kinds = telling(rooms, (room) => room.chips).filter((chip) => !/\d/.test(chip));
  const bath = (chip: string) => /\bbath/i.test(chip);
  const sameUnit = new Set(rooms.filter((room) => room.price).map((room) => room.priceUnit)).size === 1;
  const prices = sameUnit ? [...new Set(rooms.map((room) => parsePriceNumber(room.price)).filter((price): price is number => price !== null))].sort((a, b) => a - b) : [];
  return {
    types: categories.length ? categories : kinds.filter((chip) => !bath(chip)),
    needs: [...kinds.filter(bath), ...telling(rooms, (room) => room.features)].slice(0, 9),
    prices: prices.length > 1 ? prices : [],
  };
};

/** Rooms that match every choice. A room without a price stays in, because we cannot say it costs too much. */
export const findRooms = <T extends Room>(rooms: T[], { text, type, need, max }: RoomChoice): T[] => {
  const words = text.toLowerCase().split(/\s+/).filter(Boolean);
  return rooms.filter((room) => {
    const has = [room.category, ...room.chips, ...room.features];
    const all = [room.title, room.description, ...has].join(" ").toLowerCase();
    const price = parsePriceNumber(room.price);
    return (!type || has.includes(type)) && (!need || has.includes(need)) && (!max || price === null || price <= max) && words.every((word) => all.includes(word));
  });
};

export const writeChoice = ({ text, type, need, max }: RoomChoice): Record<string, string> =>
  Object.fromEntries(Object.entries({ find: text.trim(), type, need, max: max ? String(max) : "" }).filter(([, value]) => value));

/** Reads a choice back from the address bar, ignoring anything this list does not offer. */
export const readChoice = (rooms: Room[], query: string): RoomChoice => {
  const params = new URLSearchParams(query);
  const { types, needs, prices } = choicesFor(rooms);
  const offered = (key: string, options: string[]) => (options.includes(params.get(key) || "") ? params.get(key)! : "");
  const max = Number(params.get("max")) || 0;
  return { text: params.get("find") || "", type: offered("type", types), need: offered("need", needs), max: prices.includes(max) ? max : 0 };
};
