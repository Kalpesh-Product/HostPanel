export type RepairLogTeam = "maintenance" | "it";

// Issue types each team's form offers. "Other" is on both forms, so it is left out.
const TEAM_ISSUE_TYPES: Record<RepairLogTeam, string[]> = {
    maintenance: ["Electrical", "Mechanical", "Plumbing", "Furniture", "HVAC", "Housekeeping"],
    it: ["Hardware", "Software", "Network", "Peripheral", "Infrastructure", "Security"],
};

/**
 * Mongo filter for one team's repair logs. Logs saved before `team` existed are
 * matched by issue type; when that cannot tell the teams apart, both see the log
 * so no older record disappears.
 */
export const repairLogTeamFilter = (team: RepairLogTeam) => ({
    $and: [
        {
            $or: [
                { team },
                { team: null, issueType: { $nin: TEAM_ISSUE_TYPES[team === "it" ? "maintenance" : "it"] } },
            ],
        },
    ],
});
