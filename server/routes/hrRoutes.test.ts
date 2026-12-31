// @ts-nocheck
// Run: npx tsx --test routes/hrRoutes.test.ts
import assert from "node:assert/strict";
import test, { after, before } from "node:test";
import express from "express";
import Workspace from "../models/Workspace.js";
import WorkspaceMember from "../models/WorkspaceMember.js";
import hrRoutes from "./hrRoutes.js";
import { publicRouter } from "./recruitmentRoutes.js";

const EXIT_ADMIN = [
  "GET /requests", "GET /settings", "PATCH /settings", "GET /requests/r1", "PATCH /requests/r1/review", "PATCH /requests/r1/decision",
  "PATCH /requests/r1/checklist", "PATCH /requests/r1/extend-notice", "POST /requests/r1/complete",
];
const EXIT_SELF = ["GET /requests/me", "POST /requests", "PATCH /requests/r1"];
const under = (prefix, list) => list.map((item) => item.replace(" ", ` ${prefix}`));

const LOCKS = {
  "employee-management": [
    "GET /employees/banks", "POST /employees/bank-account/verify", "POST /employees/documents/upload",
    "POST /employees", "PATCH /employees/e1", "PATCH /employees/e1/toggle-status", "POST /employees/e1/resend-invite",
    "GET /recruitment/jobs/posted",
  ],
  "house-keeping": ["POST /employees", "PATCH /employees/e1", "PATCH /employees/e1/toggle-status"],
  recruitment: ["GET /recruitment/jobs/posted"],
  "payroll-management": [
    "GET /payroll/payslip-template-preview/t1", "POST /payroll/payslip-template", "POST /payroll/prepare",
    "PATCH /payroll/cycles/c1/status", "POST /payroll/cycles/c1/employees/p1/adjustments",
    "POST /payroll/cycles/c1/employees/p1/adjustments/undo", "PATCH /payroll/cycles/c1/employees/p1/exclude",
    "PATCH /payroll/statutory-settings", "GET /payroll/snapshot",
  ],
  "hr-documents": ["GET /documents/vault"],
  "exit-management": [...under("/resignation-management", EXIT_ADMIN), ...under("/exit-management", [...EXIT_ADMIN, ...EXIT_SELF])],
};
const LOCKED = [...new Set(Object.values(LOCKS).flat())];
const OPEN = [
  // My Profile
  "GET /company-management/overview", "PATCH /my-profile", "PATCH /my-profile/avatar", "DELETE /my-profile/avatar",
  ...under("/resignation-management", EXIT_SELF),
  // Website Builder > Careers
  "GET /recruitment", "GET /recruitment/jobs", "POST /recruitment/jobs", "POST /recruitment/jobs/bulk-upload",
  "PATCH /recruitment/jobs/j1", "POST /recruitment/candidates", "PATCH /recruitment/candidates/c1",
  "POST /recruitment/candidates/c1/send-email",
];

// Keep the real routing and locks, but answer instead of touching the database.
const stubHandlers = (router) =>
  router.stack.reduce((count, layer) => {
    if (layer.route) {
      layer.route.stack.at(-1).handle = (_req, res) => res.json({ reached: true });
      return count + 1;
    }
    return layer.handle?.stack ? count + stubHandlers(layer.handle) : count;
  }, 0);

let server;
let base;
let routeCount;
let session;
before(async () => {
  routeCount = stubHandlers(hrRoutes);
  stubHandlers(publicRouter);
  const app = express();
  app.use(express.json());
  app.use("/public", publicRouter);
  app.use((req, _res, next) => {
    Object.assign(req, { user: "user-1", workspaceMembership: { ...session } });
    next();
  }, hrRoutes);
  await new Promise((resolve) => { server = app.listen(0, "127.0.0.1", resolve); });
  base = `http://127.0.0.1:${server.address().port}`;
});
after(() => server.close());

const query = (value) => {
  const chain = { exec: async () => value };
  for (const method of ["select", "lean", "sort", "populate"]) chain[method] = () => chain;
  return chain;
};
const useUnits = (t, units, active = { workspace: "u1", role: "founder" }) => {
  session = active;
  t.mock.method(Workspace, "findById", (id) => query(units.find((unit) => unit._id === String(id)) || null));
  t.mock.method(WorkspaceMember, "find", () => query(units.map((workspace) => ({ workspace, isActive: true }))));
};
const unit = (_id, selectedPlan, enabledModuleIds = []) => ({ _id, selectedPlan, enabledModuleIds, businessTypes: ["cafe"] });
const status = async (name, suffix = "", body) => {
  const [method, path] = name.split(" ");
  const json = body && { body: JSON.stringify(body), headers: { "content-type": "application/json" } };
  return (await fetch(`${base}${path}${suffix}`, { method, ...json })).status;
};
const opened = async (names) => {
  const open = [];
  for (const name of names) if ((await status(name)) === 200) open.push(name);
  return open;
};

test("every HR route is listed as locked or open", () => {
  assert.equal(LOCKED.length, 39);
  // The exit-management alias shares its 12 routes with resignation-management.
  assert.equal(LOCKED.length + OPEN.length, routeCount);
});

test("Basic: only profile and careers open", async (t) => {
  useUnits(t, [unit("u1", "basic")]);
  assert.deepEqual(await opened(OPEN), OPEN);
  assert.deepEqual(await opened(LOCKED), []);
});

test("Professional: Housekeeping can still manage its staff", async (t) => {
  useUnits(t, [unit("u1", "professional")]);
  assert.deepEqual(await opened(OPEN), OPEN);
  assert.deepEqual(await opened(LOCKED), LOCKS["employee-management"].filter((name) => LOCKS["house-keeping"].includes(name)));
});

// Basic is used so that no plan default (such as Housekeeping) opens anything else.
for (const [moduleId, names] of Object.entries(LOCKS)) {
  test(`${moduleId} opens exactly its own routes`, async (t) => {
    useUnits(t, [unit("u1", "basic", [moduleId])]);
    assert.deepEqual((await opened(LOCKED)).sort(), [...names].sort());
  });
}

test("the unit being used decides", async (t) => {
  useUnits(t, [unit("u1", "custom", ["payroll-management", "exit-management"]), unit("u2", "custom")]);
  assert.equal(await status("POST /payroll/prepare", "", { workspaceId: "u2" }), 403);
  assert.equal(await status("GET /resignation-management/settings", "?workspaceId=u2"), 403);

  // Resignation writes always act on the session's unit, whatever is requested.
  session = { workspace: "u2", role: "founder" };
  assert.equal(await status("PATCH /resignation-management/settings", "", { workspaceId: "u1" }), 403);
  assert.equal(await status("PATCH /resignation-management/settings", "?workspaceId=u1"), 403);
  assert.equal(await status("POST /payroll/prepare", "", { workspaceId: "u1" }), 200);
});

test("the public careers page needs no session or module", async () => {
  assert.equal(await status("GET /public/jobs/public"), 200);
  assert.equal(await status("POST /public/jobs/apply"), 200);
});
