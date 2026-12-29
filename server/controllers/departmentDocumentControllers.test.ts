// @ts-nocheck
import assert from "node:assert/strict";
import HostUser from "../models/HostUser.js";
import Workspace from "../models/Workspace.js";
import WorkspaceMember from "../models/WorkspaceMember.js";
import Department from "../models/Department.js";
import DepartmentDocument from "../models/DepartmentDocument.js";
import { getDepartmentDocuments } from "./departmentDocumentControllers.js";

const ACTIVE = "64b000000000000000000001";
const OTHER = "64b000000000000000000002";
const DEPARTMENT = "64b000000000000000000003";

const query = (value) => {
    const chain = { exec: async () => value, then: (ok, fail) => Promise.resolve(value).then(ok, fail) };
    for (const method of ["lean", "select", "sort", "populate"]) chain[method] = () => chain;
    return chain;
};

let otherUnitRole = null;
let searchedWorkspace = null;
HostUser.findById = () => query({ _id: "user", primaryWorkspace: ACTIVE });
Workspace.findById = (id) => query({ _id: String(id) });
WorkspaceMember.findOne = ({ workspace }) =>
    query(String(workspace) === OTHER ? otherUnitRole && { role: { name: otherUnitRole } } : { role: { name: "founder" } });
Department.find = () => query([]);
DepartmentDocument.find = ({ workspaceId }) => {
    searchedWorkspace = workspaceId;
    return query([]);
};

const request = async (workspaceId) => {
    searchedWorkspace = null;
    let status = 0;
    const res = { status: (code) => ((status = code), res), json: () => res };
    const req = {
        user: "user",
        workspaceMembership: { workspace: ACTIVE, role: "founder" },
        query: { departmentId: DEPARTMENT, docType: "sop", workspaceId },
    };
    await getDepartmentDocuments(req, res, (error) => { throw error; });
    return { status, searchedWorkspace };
};

// No unit given: the active unit.
assert.deepEqual(await request(undefined), { status: 200, searchedWorkspace: ACTIVE });

// A unit the caller also runs: that unit, not the active one.
otherUnitRole = "founder";
assert.deepEqual(await request(OTHER), { status: 200, searchedWorkspace: OTHER });

// Only an employee there, not a member at all, or a bad id: refused, no fallback.
otherUnitRole = "employee";
assert.deepEqual(await request(OTHER), { status: 403, searchedWorkspace: null });
otherUnitRole = null;
assert.deepEqual(await request(OTHER), { status: 403, searchedWorkspace: null });
assert.deepEqual(await request("not-an-id"), { status: 403, searchedWorkspace: null });

console.log("departmentDocumentControllers: unit access checks passed");
process.exit(0);
