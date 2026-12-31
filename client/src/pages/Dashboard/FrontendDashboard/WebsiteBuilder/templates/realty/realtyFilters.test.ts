import assert from "node:assert/strict";
import { buildFilterGroups, filterItems } from "./realtyFilters";

const dorm = { category: "", chips: ["Shared dorm", "Mixed"], features: ["AC", "Locker", "Mixed"] };
const room = { category: "", chips: ["Private room"], features: ["AC", "Desk"] };
const items = [dorm, room];

// "AC" is on every item and "Mixed" is already a type, so neither is offered under Features.
assert.deepEqual(buildFilterGroups(items), [
  { title: "Type", options: ["Shared dorm", "Mixed", "Private room"] },
  { title: "Features", options: ["Locker", "Desk"] },
]);
assert.deepEqual(buildFilterGroups([dorm]), []);
assert.deepEqual(filterItems(items, []), items);
assert.deepEqual(filterItems(items, ["Shared dorm", "Locker"]), [dorm]);
assert.deepEqual(filterItems(items, ["Shared dorm", "Desk"]), []);
console.log("realtyFilters ok");
