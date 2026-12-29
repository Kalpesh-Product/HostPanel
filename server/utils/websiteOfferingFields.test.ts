import assert from "node:assert/strict";
import { sanitizeItemExtras } from "./websiteOfferingFields.js";

assert.equal(sanitizeItemExtras("subProduct", { seats: 4 }).seats, 4);
for (const seats of [-5, 0, "", "abc"]) assert.equal("seats" in sanitizeItemExtras("subProduct", { seats }), false);
assert.equal("capacity" in sanitizeItemExtras("meeting", { capacity: -1 }), false);
assert.equal("minStayMonths" in sanitizeItemExtras("coLiving", { minStayMonths: -1 }), false);
console.log("websiteOfferingFields ok");
