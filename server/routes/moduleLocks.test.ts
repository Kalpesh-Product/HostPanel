// @ts-nocheck
// Run: npx tsx --test routes/moduleLocks.test.ts
import assert from "node:assert/strict";
import test from "node:test";
import Workspace from "../models/Workspace.js";
import WorkspaceMember from "../models/WorkspaceMember.js";
import { getDefaultEnabledModuleIdsForPlan } from "../config/workspaceModuleCatalog.js";
import asset from "./assetRoutes.js";
import attendance from "./attendanceRoutes.js";
import cafe from "./cafeRoutes.js";
import calendar from "./calendarRoutes.js";
import departmentDocument from "./departmentDocumentRoutes.js";
import roomStay from "./roomStayRoutes.js";
import housekeeping from "./housekeepingRoutes.js";
import it from "./itRoutes.js";
import inventory from "./inventoryRoutes.js";
import leave from "./leaveRoutes.js";
import maintenance from "./maintenanceRoutes.js";
import meetingRoom from "./meetingRoomRoutes.js";
import plansPricing from "./plansPricing.routes.js";
import printout from "./printoutRoutes.js";
import report from "./reportRoutes.js";
import resource from "./resourceRoutes.js";
import taskType from "./taskTypeRoutes.js";
import task from "./taskRoutes.js";
import tenantCompany from "./tenant-company.routes.js";
import ticket from "./ticketRoutes.js";
import virtualOffice from "./virtualOffice.routes.js";

// Router -> modules (any one is enough) -> the routes they unlock.
const LOCKS = [
  [asset, {
    "assets": [
      "POST /", "PATCH /:assetId/allocations/:allocationId/release", "PATCH /:assetId/transfer",
      "POST /create-asset-category", "POST /create-asset-subcategory", "GET /get-category", "GET /get-subcategory",
      "GET /requests", "POST /requests", "POST /requests/:requestId/fulfill", "PATCH /requests/:requestId/status",
      "GET /summary",
    ],
    "amc-maintenance-scheduler assets it-repair-logs it-system-access maintenance-repair-logs tickets": [
      "DELETE /:assetId", "GET /:assetId", "PATCH /update-asset-category", "PATCH /update-asset-subcategory",
    ],
    "assets it-system-access": [
      "PATCH /:assetId",
    ],
    "amc-maintenance-scheduler assets it-system-access it-repair-logs maintenance-repair-logs tickets": [
      "GET /",
    ],
  }],
  [attendance, {
    "attendance": [
      "GET /my", "POST /check-in", "POST /check-out", "PATCH /start-break", "PATCH /end-break",
      "POST /correction/:recordId",
    ],
    "attendance attendance-review house-keeping leave-request-processing": [
      "POST /:recordId/corrections",
    ],
    "attendance-review": [
      "GET /hr/review", "PATCH /correction/:recordId/review", "PATCH /geofence", "POST /geofence/resolve",
      "PATCH /hr/corrections/:recordId",
    ],
    "attendance attendance-review": [
      "GET /employee/:userId", "GET /geofence",
    ],
    "house-keeping": [
      "POST /proxy/:employeeProfileId/:recordId/correction", "POST /proxy/:employeeProfileId/check-in",
      "POST /proxy/:employeeProfileId/check-out", "PATCH /proxy/:employeeProfileId/end-break",
      "GET /proxy/:employeeProfileId/month", "PATCH /proxy/:employeeProfileId/start-break",
      "GET /proxy/:employeeProfileId/today",
    ],
    "attendance leave-request-processing": [
      "GET /team", "GET /team/:userId/history",
    ],
  }],
  [cafe, {
    "cafe-management cafe-orders": [
      "GET /analytics", "GET /menu-items", "PATCH /orders/:orderId/bill",
      "PATCH /orders/:orderId/rounds/:roundNumber/items/:menuItemId", "PATCH /orders/:orderId/status",
      "GET /reservations", "POST /reservations", "PATCH /reservations/:reservationId/seat",
      "PATCH /reservations/:reservationId/status",
    ],
    "cafe-management": [
      "GET /categories", "POST /categories", "DELETE /categories/:categoryId", "POST /menu-items",
      "DELETE /menu-items/:itemId", "PATCH /menu-items/:itemId", "POST /menu-items/bulk", "POST /tables",
      "DELETE /tables/:tableId", "PATCH /tables/:tableId",
    ],
    "bookings cafe-management cafe-orders": [
      "GET /orders",
    ],
    "cafe-management cafe-orders sales-architecture": [
      "GET /tables",
    ],
    "cafe-orders": [
      "POST /orders", "PATCH /orders/:orderId/details",
    ],
    "bookings cafe-management cafe-orders sales-architecture": [
      "PATCH /orders/:orderId/rounds/:roundNumber",
    ],
  }],
  [calendar, {
    "calendar": [
      "GET /my-calendar", "POST /events", "POST /events/:id/respond",
    ],
  }],
  [departmentDocument, {
    "employee-management team-management": [
      "POST /", "PATCH /:documentId", "PATCH /:documentId/status",
    ],
    "team-management": [
      "PATCH /:documentId/visibility",
    ],
  }],
  [roomStay, {
    "co-living-management hostel-booking hostel-management room-booking": [
      "GET /analytics", "POST /bookings", "PATCH /bookings/:bookingId/check-in", "PATCH /bookings/:bookingId/status",
      "GET /check-times", "GET /rooms",
    ],
    "hostel-booking room-booking": [
      "GET /availability", "PATCH /bookings/:bookingId/check-out", "PATCH /bookings/:bookingId/extend",
    ],
    "bookings co-living-management hostel-booking hostel-management room-booking": [
      "GET /bookings", "POST /bookings/:bookingId/send-confirmation",
    ],
    "co-living-management hostel-management": [
      "PUT /check-times",
    ],
  }],
  [housekeeping, {
    "house-keeping": [
      "GET /employees", "GET /staff", "GET /tasks", "POST /staff", "DELETE /staff/:staffId", "GET /staff/:staffId", "PATCH /staff/:staffId",
      "PATCH /staff/:staffId/attendance", "GET /staff/performance", "POST /tasks", "DELETE /tasks/:taskId",
      "GET /tasks/:taskId", "PATCH /tasks/:taskId", "PATCH /tasks/:taskId/complete",
      "PATCH /tasks/:taskId/requirements",
    ],
  }],
  [it, {
    "it-repair-logs": [
      "GET /overview", "GET /repair-logs", "POST /repair-logs", "DELETE /repair-logs/:repairLogId",
      "GET /repair-logs/:repairLogId", "PATCH /repair-logs/:repairLogId",
    ],
  }],
  [inventory, {
    "department-inventory inventory": [
      "GET /", "POST /", "DELETE /:inventoryId", "PATCH /:inventoryId", "PATCH /:inventoryId/allocate",
      "PATCH /:inventoryId/transfer",
    ],
  }],
  [leave, {
    "leave-requests": [
      "POST /", "POST /:leaveRequestId/certificate", "POST /certificate",
    ],
    "leave-request-processing leave-requests": [
      "GET /", "PATCH /:leaveRequestId", "GET /holidays",
    ],
    "leave-request-processing": [
      "POST /holidays", "DELETE /holidays/:holidayId", "PATCH /holidays/:holidayId", "POST /leave-types",
      "PATCH /leave-types/:leaveTypeId", "GET /quotas", "PATCH /quotas/:userId",
    ],
    "house-keeping leave-request-processing": [
      "GET /leave-types",
    ],
    "house-keeping": [
      "GET /proxy/:employeeProfileId", "POST /proxy/:employeeProfileId", "GET /proxy/:employeeProfileId/balance",
    ],
  }],
  [maintenance, {
    "maintenance-repair-logs": [
      "GET /repair-logs", "POST /repair-logs", "PATCH /repair-logs/:repairLogId",
    ],
    "amc-maintenance-scheduler maintenance-repair-logs": [
      "GET /overview",
      "DELETE /repair-logs/:repairLogId", "GET /repair-logs/:repairLogId", "DELETE /schedules/:scheduleId",
      "GET /schedules/:scheduleId", "PATCH /schedules/:scheduleId",
    ],
    "amc-maintenance-scheduler": [
      "GET /schedules", "POST /schedules", "PATCH /schedules/:scheduleId/complete",
    ],
  }],
  [meetingRoom, {
    "accounting billing-payments bookings calendar finance-budget meeting-room-management meeting-room-system tenant-companies-admin tenant-companies-sales": [
      "POST /", "DELETE /:id", "GET /:id", "PUT /:id", "GET /bookings/my", "GET /bookings/:id", "GET /workspace/:workspaceId",
    ],
    "calendar meeting-room-system": [
      "POST /bookings/:id/respond",
    ],
    "meeting-room-system": [
      "POST /bookings/:id/invites",
    ],
    "billing-payments": [
      "POST /bookings/:id/generate-invoice", "POST /bookings/:id/send-invoice", "POST /bookings/:id/reset-invoice",
    ],
    "tenant-companies-admin tenant-companies-sales": [
      "GET /bookings/tenant-company/:tenantCompanyId",
    ],
  }],
  [plansPricing, {
    "co-living-management co-working-management hostel-management meeting-room-management resource-pricing": [
      "POST /", "DELETE /:packageId", "PATCH /:packageId",
    ],
    "co-living-management co-working-management hostel-management meeting-room-management resource-pricing tenant-companies-admin tenant-companies-sales": [
      "GET /", "GET /available-tenant-resources",
    ],
  }],
  [printout, {
    "printout-management printouts": [
      "POST /", "GET /", "GET /:id", "PATCH /:id",
    ],
  }],
  [report, {
    "reports": [
      "GET /", "POST /:reportId/download",
    ],
  }],
  [resource, {
    "co-living-management co-working-management hostel-management meeting-room-management resource-management resource-pricing": [
      "POST /", "PATCH /:resourceId",
    ],
    "resource-management": [
      "DELETE /:resourceId",
    ],
    "sales-architecture": [
      "DELETE /:resourceId/assignment", "PATCH /:resourceId/assignment", "GET /:resourceId/seats",
      "DELETE /:resourceId/seats/:seatNumber/assignment", "PATCH /:resourceId/seats/:seatNumber/assignment",
      "GET /seat-assignments",
    ],
    "tenant-companies-sales": [
      "GET /seat-summary",
    ],
  }],
  [taskType, {
    "tasks": [
      "GET /", "POST /",
    ],
  }],
  [task, {
    "tasks": [
      "GET /", "POST /", "DELETE /:taskId", "GET /:taskId", "PATCH /:taskId", "POST /:taskId/accept",
      "POST /:taskId/attachments", "POST /:taskId/comments", "POST /:taskId/complete", "POST /attachments",
    ],
  }],
  [tenantCompany, {
    "tenant-companies-sales": [
      "POST /", "POST /:id/deactivate", "PATCH /:id/manager", "POST /:id/reactivate",
    ],
    "printout-management tenant-companies-admin tenant-companies-sales": [
      "GET /:id",
    ],
    "tenant-companies-admin tenant-companies-sales": [
      "PATCH /:id", "PATCH /:id/admin", "POST /:id/agreement-documents", "POST /:id/employees",
      "DELETE /:id/employees/:employeeId", "PATCH /:id/employees/:employeeId",
      "POST /:id/employees/:employeeId/send-invite", "PATCH /:id/employees/:employeeId/status", "POST /:id/renew",
      "GET /sectors",
    ],
    "billing-payments tenant-companies-sales": [
      "PATCH /:id/credit-requests/:requestId",
    ],
    "accounting billing-payments bookings co-working-management finance-budget meeting-room-system printout-management sales-architecture tenant-companies-admin tenant-companies-sales tickets": [
      "GET /", "PATCH /:id/credit-requests/:requestId/confirm-payment", "POST /:id/space", "GET /pending-payments",
    ],
  }],
  [ticket, {
    "assets printouts tasks tickets": [
      "DELETE /:id", "GET /:id", "PUT /:id",
    ],
    "assets tickets": [
      "POST /",
    ],
    "tickets": [
      "GET /", "GET /issue-suggestions", "PATCH /:id", "POST /issues", "POST /issues/usage",
    ],
  }],
  [virtualOffice, {
    "sales-architecture virtual-office-sales": [
      "GET /",
    ],
    "virtual-office-sales": [
      "POST /", "DELETE /:id", "GET /:id", "PATCH /:id", "POST /:id/rent-payments",
    ],
  }],
];
// Everything else in these files is used by Profile, the tenant portal or open
// modules, and has to stay reachable on every plan.
// Tenant staff reach these whatever their landlord has switched on.
const TENANT_ROUTES = [
  [meetingRoom, "POST /bookings/:id/respond"],
  [printout, "POST /"], [printout, "GET /"], [printout, "PATCH /:id"],
  [ticket, "POST /"], [ticket, "GET /"], [ticket, "GET /issue-suggestions"],
];
const OPEN_ROUTE_COUNT = 26;

const locked = LOCKS.flatMap(([router, groups]) =>
  Object.entries(groups).flatMap(([modules, names]) => names.map((name) => ({ router, name, modules: modules.split(" ") }))),
);
const isLocked = (router, name) => locked.some((entry) => entry.router === router && entry.name === name);

// Keep the real routing and locks, but answer with the route that was reached.
const open = [];
for (const [router] of LOCKS) {
  for (const layer of router.stack) {
    if (layer.name === "verifyJwt") layer.handle = (_req, _res, next) => next();
    if (!layer.route) continue;
    const name = `${Object.keys(layer.route.methods)[0].toUpperCase()} ${layer.route.path}`;
    layer.route.stack.at(-1).handle = (_req, res) => res.reached(name);
    if (!isLocked(router, name)) open.push({ router, name });
  }
}

const query = (value) => {
  const chain = { exec: async () => value };
  for (const method of ["select", "lean", "sort", "populate"]) chain[method] = () => chain;
  return chain;
};
const useUnits = (t, units) => {
  t.mock.method(Workspace, "findById", (id) => query(units.find((unit) => unit._id === String(id)) || null));
  t.mock.method(WorkspaceMember, "find", () => query(units.map((workspace) => ({ workspace, isActive: true }))));
};
const unit = (_id, selectedPlan, enabledModuleIds = [], businessTypes = []) => ({ _id, selectedPlan, enabledModuleIds, businessTypes });

const call = ({ router, name }, { active = "u1", role = "founder", ...sent } = {}) =>
  new Promise((resolve, reject) => {
    const [method, path] = name.split(" ");
    const req = {
      method, url: path.replace(/:\w+/g, "x1"), headers: {}, body: {}, query: {},
      user: "user-1", workspaceMembership: { workspace: active, role }, ...sent,
    };
    const res = {
      status(code) { this.code = code; return this; },
      json(body) { resolve({ status: this.code, body }); },
      reached: (route) => resolve({ status: 200, route }),
    };
    router.handle(req, res, (error) => reject(error || new Error(`No route for ${name}`)));
  });
const reachable = async (entries) => {
  const names = [];
  for (const entry of entries) {
    const { status, route } = await call(entry);
    if (status === 200) {
      assert.equal(route, entry.name, "another route answered this address");
      names.push(entry.name);
    }
  }
  return names;
};
const names = (entries) => entries.map(({ name }) => name);

test("the list covers every route once", () => {
  assert.equal(locked.length, 221);
  assert.equal(new Set(locked.map(({ router, name }) => `${LOCKS.findIndex(([r]) => r === router)} ${name}`)).size, 221);
  assert.equal(open.length, OPEN_ROUTE_COUNT);
  const total = LOCKS.reduce((sum, [router]) => sum + router.stack.filter((layer) => layer.route).length, 0);
  assert.equal(locked.length + open.length, total);
});

test("Basic: every locked route is refused, every other one still answers", async (t) => {
  useUnits(t, [unit("u1", "basic")]);
  assert.deepEqual(await reachable(locked), []);
  assert.deepEqual(await reachable(open), names(open));
  const { status, body } = await call(locked[0]);
  assert.equal(status, 403);
  // Any other code could sign the user out.
  assert.equal(body.code, "MODULE_OFF");
});

test("each module opens exactly the routes that list it", async (t) => {
  for (const moduleId of new Set(locked.flatMap(({ modules }) => modules))) {
    useUnits(t, [unit("u1", "basic", [moduleId])]);
    assert.deepEqual(await reachable(locked), names(locked.filter(({ modules }) => modules.includes(moduleId))), moduleId);
    t.mock.restoreAll();
  }
});

test("Professional reaches the routes of its default modules", async (t) => {
  useUnits(t, [unit("u1", "professional")]);
  const defaults = getDefaultEnabledModuleIdsForPlan("professional");
  const expected = names(locked.filter(({ modules }) => modules.some((id) => defaults.includes(id))));
  assert.ok(expected.length > 0 && expected.length < locked.length);
  assert.deepEqual(await reachable(locked), expected);
  assert.deepEqual(await reachable(open), names(open));
});

test("Custom with everything switched on reaches all of them", async (t) => {
  useUnits(t, [unit("u1", "custom", locked.flatMap(({ modules }) => modules))]);
  assert.deepEqual(await reachable(locked), names(locked));
});

test("tenant staff keep their portal and nothing else", async (t) => {
  useUnits(t, [unit("u1", "basic")]);
  const opened = [];
  for (const entry of locked) {
    if ((await call(entry, { role: "member", tenantEmployeeId: "tenant-1" })).status === 200) opened.push(entry);
  }
  assert.deepEqual(opened.map(({ router, name }) => [router, name]), TENANT_ROUTES);
});

test("a unit without the module can't borrow it from another unit", async (t) => {
  useUnits(t, [unit("full", "custom", locked.flatMap(({ modules }) => modules)), unit("bare", "basic")]);
  // Routes that act on the requested unit open for it. The rest stay with the session's unit.
  const opened = [];
  for (const entry of locked) {
    const { status } = await call(entry, { active: "bare", body: { workspaceId: "full" } });
    if (status === 200) opened.push(entry);
    // Asking for the unit without the module never works on those same routes.
    if (status === 200) assert.equal((await call(entry, { active: "full", body: { workspaceId: "bare" } })).status, 403, entry.name);
  }
  assert.deepEqual(
    [...new Set(opened.map(({ router }) => router))],
    [asset, departmentDocument, inventory, plansPricing, resource, tenantCompany, virtualOffice],
  );
  // An employee can't switch units this way at all.
  for (const entry of opened) {
    assert.equal((await call(entry, { active: "bare", role: "member", body: { workspaceId: "full" } })).status, 403, entry.name);
  }
});
