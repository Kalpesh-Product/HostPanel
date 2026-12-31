// Run: npx tsx src/pages/Dashboard/FrontendDashboard/WebsiteBuilder/templates/shared/serviceFacts.test.ts
import assert from "node:assert/strict";
import { serviceFacts } from "./serviceFacts";

const draft = {
  stayPolicy: { checkInTime: "14:00", checkOutTime: "11:00", minStayNights: 2, houseRules: ["No smoking"], cancellationNote: "Free cancellation" },
  reservation: { enabled: true, maxGuests: 8, seatingOptions: ["Indoor", "Bar"], confirmationNote: "We'll call" },
};
const hours = [{ days: "Mon", hours: "8:00 AM – 10:00 PM" }];
const labels = (kind: any, item: any = { raw: {} }) => serviceFacts(draft, kind, item, hours).rows.map(([label]) => label);

assert.deepEqual(labels("hostel"), ["Check-in", "Check-out", "Minimum stay"]);
assert.deepEqual(labels("coLiving"), ["Check-in", "Check-out"]);
assert.deepEqual(labels("menu"), ["Seating", "Table bookings", "Mon"]);
assert.deepEqual(labels("meeting", { raw: {}, capacity: 8 }), ["Capacity", "Mon"]);
assert.deepEqual(labels("workspace", { raw: { seats: 1, accessHours: "24/7" } }), ["Seats", "Access"]);
for (const kind of ["menu", "meeting", "workspace", "workation"] as const) {
  const facts = serviceFacts(draft, kind, { raw: {} }, hours);
  assert.deepEqual(facts.rules, []);
  assert.ok(!facts.note.includes("cancellation"));
}
assert.deepEqual(serviceFacts({}, "meeting", { raw: undefined }, []), { rows: [], rules: [], note: "" });
console.log("serviceFacts ok");
