// Run: npx tsx src/pages/Dashboard/FrontendDashboard/WebsiteBuilder/templates/housemarket/roomFinder.test.ts
import assert from "node:assert/strict";
import { ANY_ROOM, choicesFor, findRooms, readChoice, writeChoice } from "./roomFinder";

const room = (title: string, price: string, chips: string[], features: string[], priceUnit = "per night") => ({ title, description: "", category: "", price, priceUnit, chips, features });
const rooms = [
  room("Pine Dorm", "₹750", ["Shared dorm", "6 beds", "Shared bath"], ["Wi-Fi", "Locker"]),
  room("Lake Double", "₹2,600", ["Private room", "Attached bath"], ["Wi-Fi", "Balcony"]),
  room("Attic", "", ["Private room", "Shared bath"], ["Wi-Fi"]),
];
const names = (choice: object) => findRooms(rooms, { ...ANY_ROOM, ...choice }).map((entry) => entry.title);

const offered = choicesFor(rooms);
assert.deepEqual(offered.types, ["Shared dorm", "Private room"], "counts and bathrooms are not kinds of room");
assert.deepEqual(offered.needs, ["Shared bath", "Attached bath", "Locker", "Balcony"], "Wi-Fi is in every room, so it is not offered");
assert.deepEqual(offered.prices, [750, 2600]);
assert.deepEqual(choicesFor([rooms[0], room("Month stay", "₹9,000", [], [], "per month")]).prices, [], "different units cannot be compared");

assert.deepEqual(names({}), ["Pine Dorm", "Lake Double", "Attic"]);
assert.deepEqual(names({ type: "Private room", need: "Shared bath" }), ["Attic"]);
assert.deepEqual(names({ max: 750 }), ["Pine Dorm", "Attic"], "a room without a price stays in");
assert.deepEqual(names({ text: "  lake BALCONY " }), ["Lake Double"]);

const choice = { text: "lake", type: "Private room", need: "", max: 2600 };
assert.deepEqual(readChoice(rooms, new URLSearchParams(writeChoice(choice)).toString()), choice);
assert.deepEqual(readChoice(rooms, "type=Castle&max=3"), ANY_ROOM, "unknown values are ignored");
console.log("roomFinder ok");
