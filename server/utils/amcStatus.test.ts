import assert from "node:assert/strict";
import { AMC_STATUSES, amcStatusFilter, getAmcStatus } from "./amcStatus.js";

const today = "2026-12-29";
const cases = [
    ["2026-12-28", "Scheduled", "Overdue"],
    ["2026-12-29", "Scheduled", "Due Soon"], // due today
    ["2027-01-05", "Scheduled", "Due Soon"], // 7 days away
    ["2027-01-06", "Scheduled", "Scheduled"], // 8 days away
    ["2027-03-01", "Overdue", "Scheduled"], // saved status is out of date
    ["2026-01-01", "Completed", "Completed"],
] as const;

const matches = (filter: any, plan: { status: string; nextServiceDate: string }) => {
    const statusOk = typeof filter.status === "string" ? plan.status === filter.status : plan.status !== filter.status.$ne;
    const { $gte = "", $lt = "9999" } = filter.nextServiceDate ?? {};
    return statusOk && plan.nextServiceDate >= $gte && plan.nextServiceDate < $lt;
};

for (const [nextServiceDate, status, expected] of cases) {
    const plan = { status, nextServiceDate };
    assert.equal(getAmcStatus(plan, today), expected);
    // Counts must agree with the list: exactly one filter matches each plan.
    assert.deepEqual(AMC_STATUSES.filter((item) => matches(amcStatusFilter(item, today), plan)), [expected]);
}
