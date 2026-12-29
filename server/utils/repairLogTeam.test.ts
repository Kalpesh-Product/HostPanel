import assert from "node:assert/strict";
import { repairLogTeamFilter, type RepairLogTeam } from "./repairLogTeam.js";

const sees = (team: RepairLogTeam, log: { team?: string; issueType: string }) =>
    repairLogTeamFilter(team).$and[0]!.$or.some((rule: any) =>
        rule.team === null
            ? log.team == null && !rule.issueType.$nin.includes(log.issueType)
            : log.team === rule.team,
    );
const seenBy = (log: { team?: string; issueType: string }) =>
    (["maintenance", "it"] as const).filter((team) => sees(team, log));

// Marked logs belong to one team, whatever their issue type.
assert.deepEqual(seenBy({ team: "it", issueType: "Other" }), ["it"]);
assert.deepEqual(seenBy({ team: "maintenance", issueType: "Software" }), ["maintenance"]);
// Older logs are split by issue type.
assert.deepEqual(seenBy({ issueType: "Software" }), ["it"]);
assert.deepEqual(seenBy({ issueType: "Electrical" }), ["maintenance"]);
// Older logs that cannot be split stay visible to both.
assert.deepEqual(seenBy({ issueType: "Other" }), ["maintenance", "it"]);
assert.deepEqual(seenBy({ issueType: "Something custom" }), ["maintenance", "it"]);
