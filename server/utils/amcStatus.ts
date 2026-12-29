import { getZonedDateKey } from "./workspaceLocalization.js";

export const AMC_STATUSES = ["Scheduled", "Due Soon", "Overdue", "Completed"] as const;
export type AmcStatus = (typeof AMC_STATUSES)[number];

const DUE_SOON_DAYS = 7;

// shortcut: "today" uses the default India timezone, pass the unit's own date key once units abroad use AMC.
const dateLimits = (today = getZonedDateKey()) => {
    const afterDueSoon = new Date(`${today}T00:00:00Z`);
    afterDueSoon.setUTCDate(afterDueSoon.getUTCDate() + DUE_SOON_DAYS + 1);
    return { today, afterDueSoon: afterDueSoon.toISOString().slice(0, 10) };
};

/** The live status of a plan. Only "Completed" is trusted from the saved record. */
export const getAmcStatus = (
    schedule: { status?: string; nextServiceDate: string },
    todayKey?: string,
): AmcStatus => {
    const { today, afterDueSoon } = dateLimits(todayKey);
    if (schedule.status === "Completed") return "Completed";
    if (schedule.nextServiceDate < today) return "Overdue";
    return schedule.nextServiceDate < afterDueSoon ? "Due Soon" : "Scheduled";
};

/** Mongo filter matching the plans getAmcStatus gives this status. */
export const amcStatusFilter = (status: AmcStatus, todayKey?: string) => {
    const { today, afterDueSoon } = dateLimits(todayKey);
    if (status === "Completed") return { status: "Completed" };
    const nextServiceDate = {
        Overdue: { $lt: today },
        "Due Soon": { $gte: today, $lt: afterDueSoon },
        Scheduled: { $gte: afterDueSoon },
    }[status];
    return { status: { $ne: "Completed" }, nextServiceDate };
};
