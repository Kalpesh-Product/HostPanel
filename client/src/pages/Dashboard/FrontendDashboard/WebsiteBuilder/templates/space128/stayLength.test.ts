// Run: npx tsx src/pages/Dashboard/FrontendDashboard/WebsiteBuilder/templates/space128/stayLength.test.ts
import assert from "node:assert/strict";
import { lengthText, lengthUnit, totalFor, withLength } from "./stayLength";

assert.equal(lengthUnit("per hour"), "hour");
assert.equal(lengthUnit("/ Night"), "night");
assert.equal(lengthUnit("per person"), null);
assert.equal(lengthUnit("holiday"), null);
assert.equal(lengthUnit(""), null);

assert.equal(totalFor("₹1,200", 3), 3600);
assert.equal(totalFor("$19.99", 3), 59.97);
assert.equal(totalFor("On request", 3), null);

assert.equal(lengthText(1, "hour"), "1 hour");
assert.equal(withLength("", 2, "hour"), "Length: 2 hours.");
assert.equal(withLength("Length: 2 hours. We need a projector", 1, "day"), "Length: 1 day. We need a projector");

console.log("stayLength ok");
