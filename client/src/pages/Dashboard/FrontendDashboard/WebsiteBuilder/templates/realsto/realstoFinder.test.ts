// Run: npx tsx src/pages/Dashboard/FrontendDashboard/WebsiteBuilder/templates/realsto/realstoFinder.test.ts
import assert from "node:assert/strict";
import { finderGroups, readFinderChoice } from "./realstoFinder";

const room = (chips: string[], features: string[] = []) => ({ category: "", chips, features });
const rooms = [
  room(["Private room", "Attached bath"], ["Desk"]),
  room(["Shared dorm", "Shared bath"], ["Locker"]),
  room(["Shared dorm", "Attached bath"], ["Locker"]),
];

const groups = finderGroups(rooms);
assert.deepEqual(groups.map((group) => group.title), ["Type", "Bathroom", "Features"]);
assert.deepEqual(groups[0].options, ["Private room", "Shared dorm"]);
assert.deepEqual(finderGroups(rooms.slice(0, 2)), []);
assert.deepEqual(readFinderChoice(groups, "?Type=Shared+dorm&Bathroom=Nope&x=1"), { Type: "Shared dorm" });
assert.deepEqual(readFinderChoice(groups, ""), {});
console.log("realstoFinder ok");
