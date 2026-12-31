// axios.ts needs Vite's import.meta.env, so bundle first (from client/):
// npx esbuild src/utils/gatedModuleRoutes.test.ts --bundle --platform=node --define:import.meta.env={} --alias:@=./src --loader:.png=empty --loader:.webp=empty --outfile=node_modules/.cache/gated.cjs && node node_modules/.cache/gated.cjs
import assert from "node:assert/strict";
import { isModuleAllowedForMember } from "../routes/ModuleAccessGuard";
import { getGatedModuleIdForPath } from "./gatedModuleRoutes";

const FINANCE = "/department-accesses/finance-department";
const PAGES: Record<string, string> = {
  "/reports": "reports",
  "/key-apps/cafe-management/reservations": "cafe-management",
  "/key-apps/hostel-management/resource-pricing": "hostel-management",
  "/key-apps/co-living-management": "co-living-management",
  "/key-apps/co-working-management/day-passes": "co-working-management",
  "/key-apps/meeting-room-management": "meeting-room-management",
  "/common-modules/cafe-orders/list": "cafe-orders",
  "/common-modules/hostel-booking/list": "hostel-booking",
  "/common-modules/room-booking/list": "room-booking",
  "/department-accesses/administration-department/printouts/dashboard": "printout-management",
  [`${FINANCE}/landlord-payables/payables`]: "landlord-payables",
  [`${FINANCE}/statutory-payments`]: "statutory-payments",
  [`${FINANCE}/client-invoices/register`]: "client-invoices",
  [`${FINANCE}/cashflow/ledger`]: "cashflow",
  [`${FINANCE}/insights/trend`]: "insights",
  [`${FINANCE}/vendors/register`]: "vendors",
};

const canOpen = (path: string, roleBand: string, enabled: string[], granted: string[] = [], plan = "custom") =>
  isModuleAllowedForMember(
    {
      moduleId: String(getGatedModuleIdForPath(path)),
      roleBand,
      grantedModuleIds: new Set(granted),
      workspaceEnabledModuleIds: enabled,
    },
    plan,
  );

for (const [path, moduleId] of Object.entries(PAGES)) {
  assert.equal(getGatedModuleIdForPath(path), moduleId, path);
  for (const plan of ["basic", "professional", "custom"]) {
    assert.equal(canOpen(path, "owner", ["dashboard"], [], plan), false, `${path}: not enabled on ${plan}`);
    assert.equal(canOpen(path, "owner", [moduleId], [], plan), true, `${path}: founder on ${plan}`);
  }
  assert.equal(canOpen(path, "employee", [moduleId]), false, `${path}: member without the grant`);
  assert.equal(canOpen(path, "employee", [moduleId], [moduleId]), true, `${path}: member with the grant`);
}

// Finance pages open from their parent grant, and never the other way round.
for (const [child, parent] of [
  ["landlord-payables", "billing-payments"],
  ["statutory-payments", "billing-payments"],
  ["client-invoices", "billing-payments"],
  ["cashflow", "accounting"],
  ["insights", "accounting"],
  ["vendors", "finance-budget"],
]) {
  assert.equal(canOpen(`${FINANCE}/${child}`, "employee", [parent], [parent]), true, `${child} via ${parent}`);
}
assert.equal(canOpen(`${FINANCE}/cashflow`, "owner", ["finance-budget"]), false);
assert.equal(canOpen(`${FINANCE}/billing-payments`, "owner", ["client-invoices"]), false);

console.log("gated module route checks passed");
