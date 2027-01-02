// Run: npx tsx src/pages/Dashboard/FrontendDashboard/WebsiteBuilder/templates/flex/roomSearch.test.ts
import assert from "node:assert/strict";
import { bestFit, EMPTY_SEARCH, findRooms, groupRooms, readSearch, searchOptions, searchPrefill, writeSearch } from "./roomSearch";

const room = (title: string, capacity?: number, features: string[] = [], category = "") => ({ title, capacity, features, category });
const rooms = [room("Hall", 40, ["Stage", "Wi-Fi"]), room("Booth", 2, ["Wi-Fi"]), room("Studio", 8, ["Screen", "Wi-Fi"]), room("Mystery", undefined, ["Wi-Fi"])];
const names = (list: { title: string }[]) => list.map((item) => item.title).join();

assert.deepEqual(groupRooms(rooms, true).map((group) => [group.key, names(group.items)]), [["small", "Booth"], ["medium", "Studio"], ["large", "Hall"], ["other", "Mystery"]]);
assert.deepEqual(groupRooms([room("A", 2, [], "Bandra"), room("B", 3, [], "Colaba"), room("C", 2, [], "Bandra")], true).map((group) => [group.key, names(group.items)]), [["Bandra", "A,C"], ["Colaba", "B"]]);
assert.deepEqual(groupRooms([], true), []);
assert.deepEqual(groupRooms(rooms, false).map((group) => group.key), ["other"]);

assert.equal(names(findRooms(rooms, { ...EMPTY_SEARCH, people: 6 })), "Hall,Studio,Mystery");
assert.equal(names(findRooms(rooms, { ...EMPTY_SEARCH, people: 6, feature: "Screen" })), "Studio");
assert.equal(findRooms(rooms, EMPTY_SEARCH).length, 4);
assert.deepEqual(searchOptions(rooms), { people: true, categories: [], features: ["Stage", "Screen"] });

assert.deepEqual([1, 2, 3, 8, 9, 40, 90].map((people) => bestFit(rooms, people)?.title), ["Booth", "Booth", "Studio", "Studio", "Hall", "Hall", "Hall"]);
assert.equal(bestFit([room("Mystery")], 4), undefined);

const search = { ...EMPTY_SEARCH, people: 6, date: "2027-01-04", start: "10:00", end: "12:00" };
assert.deepEqual(readSearch(new URLSearchParams(writeSearch(search)).toString()), search);
assert.deepEqual(readSearch("people=-3&date=soon&start=9"), EMPTY_SEARCH);
assert.deepEqual(searchPrefill(search), { form: { people: "6", startDate: "2027-01-04" }, extras: { time: "10:00", endTime: "12:00" } });
assert.deepEqual(searchPrefill({ ...search, end: "09:00" }).extras, { time: "10:00" });
console.log("roomSearch ok");
