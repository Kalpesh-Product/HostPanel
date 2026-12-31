// @ts-nocheck
// Run: npx tsx --test routes/financeRoutes.test.ts
import assert from "node:assert/strict";
import test from "node:test";
import Workspace from "../models/Workspace.js";
import WorkspaceMember from "../models/WorkspaceMember.js";
import router from "./financeRoutes.js";

const query = (value) => {
  const chain = { exec: async () => value };
  for (const method of ["select", "lean", "sort", "populate"]) chain[method] = () => chain;
  return chain;
};

const routes = router.stack
  .filter((layer) => layer.route)
  .map(({ route }) => ({
    name: `${Object.keys(route.methods)[0].toUpperCase()} ${route.path}`,
    guards: route.stack.slice(0, -1).map((layer) => layer.handle),
  }));

const OPEN_ON_EVERY_PLAN = ["GET /payroll/my-payslips"];

const unit = (_id, selectedPlan, enabledModuleIds = [], businessTypes = []) => ({ _id, selectedPlan, enabledModuleIds, businessTypes });

const mockUnits = (t, units) => {
  t.mock.method(Workspace, "findById", (id) => query(units.find((item) => item._id === String(id)) || null));
  t.mock.method(WorkspaceMember, "find", () => query(units.map((workspace) => ({ workspace, isActive: true }))));
};

// Runs everything before the real handler: "allowed" when it would be reached.
const reach = async (guards, { active = "u1", role = "founder", body = {}, params = {} } = {}) => {
  const req = { method: "GET", headers: {}, user: "user-1", workspaceMembership: { workspace: active, role }, body, query: params };
  for (const guard of guards) {
    const outcome = await new Promise((resolve, reject) => {
      const res = { status: (code) => ({ json: (payload) => resolve({ code, payload }) }) };
      Promise.resolve(guard(req, res, (error) => (error ? reject(error) : resolve(null)))).catch(reject);
    });
    if (outcome) return outcome;
  }
  return "allowed";
};

const openRoutes = async (options) => {
  const open = [];
  for (const { name, guards } of routes) if ((await reach(guards, options)) === "allowed") open.push(name);
  return open;
};
const guardsOf = (name) => routes.find((route) => route.name === name).guards;

for (const [label, plan, businessTypes] of [
  ["Basic", "basic", []],
  ["Professional", "professional", ["cafe", "co-working", "hostels"]],
  ["Custom without finance", "custom", ["cafe"]],
]) {
  test(`${label} reaches only an employee's own payslips`, async (t) => {
    mockUnits(t, [unit("u1", plan, [], businessTypes)]);
    assert.equal(routes.length, 91);
    assert.deepEqual((await openRoutes()).sort(), [...OPEN_ON_EVERY_PLAN].sort());
  });
}

test("Custom with every finance module reaches all routes", async (t) => {
  mockUnits(t, [unit("u1", "custom", ["billing-payments", "accounting", "finance-budget", "finance-management", "payroll-management"])]);
  assert.equal((await openRoutes()).length, 91);
});

test("a parent module opens its own pages and nothing else", async (t) => {
  mockUnits(t, [unit("u1", "custom", ["billing-payments"])]);
  const open = await openRoutes();
  for (const name of ["GET /invoices", "POST /landlords", "PATCH /statutory/:obligationId/pay", "POST /revenue-entries"]) {
    assert.ok(open.includes(name), name);
  }
  for (const name of ["GET /pnl-trend", "GET /vendor-ledger", "GET /payment-calendar", "POST /payroll/generate-payslip"]) {
    assert.ok(!open.includes(name), name);
  }
});

test("each finance module opens the reads its pages load", async (t) => {
  const shared = ["GET /tenant-billing", "GET /tenant-rent", "GET /virtual-office-rent", "GET /income-ledger", "GET /revenue-entries", "GET /payroll/snapshot"];
  const reads = [...shared, "GET /snapshot", "GET /department", "GET /cashflow"];
  for (const [moduleId, expected] of [
    ["billing-payments", [...shared, "GET /snapshot"]],
    ["finance-budget", [...shared, "GET /snapshot"]],
    ["accounting", [...shared, "GET /snapshot", "GET /cashflow"]],
    ["finance-management", ["GET /snapshot", "GET /department"]],
    ["cashflow", ["GET /cashflow"]],
  ]) {
    mockUnits(t, [unit("u1", "basic", [moduleId])]);
    const open = await openRoutes();
    assert.deepEqual(reads.filter((name) => open.includes(name)), expected, moduleId);
    t.mock.restoreAll();
  }
});

test("a single module switched on by staff works on Basic", async (t) => {
  mockUnits(t, [unit("u1", "basic", ["assets"])]);
  assert.equal(await reach(guardsOf("GET /vendors")), "allowed");
  assert.equal((await reach(guardsOf("GET /vendor-ledger"))).code, 403);
});

test("the unit being used decides, not the active one", async (t) => {
  mockUnits(t, [unit("u1", "custom", ["accounting"]), unit("u2", "custom")]);
  const guards = guardsOf("GET /pnl-trend");
  assert.equal(await reach(guards), "allowed");
  assert.equal((await reach(guards, { params: { workspaceId: "u2" } })).code, 403);
  assert.equal((await reach(guards, { body: { workspaceId: "u2" } })).code, 403);
  assert.equal(await reach(guards, { active: "u2", params: { workspaceId: "u1" } }), "allowed");
  // Two different units in one request, in either order.
  assert.equal((await reach(guards, { body: { workspaceId: "u1" }, params: { workspaceId: "u2" } })).code, 403);
  assert.equal((await reach(guards, { body: { workspaceId: "u2" }, params: { workspaceId: "u1" } })).code, 403);
  // A non-founder cannot borrow another unit's modules.
  assert.equal((await reach(guards, { active: "u2", role: "manager", params: { workspaceId: "u1" } })).code, 403);
});

test("a refusal carries only the code dashboards look for", async (t) => {
  mockUnits(t, [unit("u1", "basic")]);
  const refusal = await reach(guardsOf("GET /invoices"));
  assert.deepEqual([refusal.code, refusal.payload.code], [403, "MODULE_OFF"]);
  assert.equal((await reach(guardsOf("GET /invoices"), { active: "" })).code, 403);
});
