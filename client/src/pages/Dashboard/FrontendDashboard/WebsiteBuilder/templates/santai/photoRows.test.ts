// Run: npx tsx src/pages/Dashboard/FrontendDashboard/WebsiteBuilder/templates/santai/photoRows.test.ts
import assert from "node:assert/strict";
import { photoRows } from "./photoRows";

assert.deepEqual(photoRows([]), [[], []]);
assert.deepEqual(photoRows(["a"], 2), [["a", "a"], ["a", "a"]]);
assert.deepEqual(photoRows(["a", "", "b", "a", undefined, "c"], 2), [["a", "c"], ["b", "b"]]);
assert.ok(photoRows(["a", "b", "c"]).every((row) => row.length >= 5));

console.log("photoRows ok");
