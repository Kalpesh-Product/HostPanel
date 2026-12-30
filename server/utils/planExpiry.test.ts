// @ts-nocheck
// Run: npx tsx --test utils/planExpiry.test.ts
import assert from "node:assert/strict";
import test from "node:test";
import HostUser from "../models/HostUser.js";
import Workspace from "../models/Workspace.js";
import WorkspaceMember from "../models/WorkspaceMember.js";
import { toggleOrganizationMemberStatus } from "../controllers/organizationControllers.js";
import { getPlanExpiryState } from "./planExpiry.js";

const now = new Date("2027-01-10T00:00:00.000Z");
const yesterday = new Date("2027-01-09T00:00:00.000Z");

test("an expired paid plan still works until the downgrade job runs", () => {
  const state = getPlanExpiryState({ selectedPlan: "custom", planExpiryDate: yesterday }, null, now);
  assert.equal(state.expiryState, "grace");
  assert.equal(state.renewPlan, "custom");
});

test("a live card subscription is not shown as expired, a failed one is", () => {
  const workspace = { selectedPlan: "professional", planExpiryDate: yesterday };
  const lead = (subscriptionStatus) => ({ stripeSubscriptionId: "sub_1", subscriptionStatus });
  assert.equal(getPlanExpiryState(workspace, lead("active"), now).expiryState, null);
  assert.equal(getPlanExpiryState(workspace, lead("past_due"), now).expiryState, "grace");
  assert.equal(getPlanExpiryState(workspace, lead("canceling"), now).expiryState, "grace");
});

test("after the drop to Basic the plan to renew is the one that lapsed", () => {
  const workspace = { selectedPlan: "basic", planStatus: "expired_downgraded" };
  assert.equal(getPlanExpiryState({ ...workspace, purchasedPlan: "custom" }, null, now).renewPlan, "custom");
  assert.equal(getPlanExpiryState({ ...workspace, purchasedPlan: null }, null, now).renewPlan, "professional");
  assert.equal(getPlanExpiryState(workspace, null, now).expiryState, "expired");
});

test("Basic by choice, and a running plan, show nothing", () => {
  assert.equal(getPlanExpiryState({ selectedPlan: "basic", planStatus: "none" }, null, now).expiryState, null);
  assert.equal(
    getPlanExpiryState({ selectedPlan: "custom", planExpiryDate: new Date("2027-02-01") }, null, now).expiryState,
    null,
  );
});

const query = (value) => {
  const chain = { exec: async () => value, then: (...args) => Promise.resolve(value).then(...args) };
  for (const method of ["select", "lean", "sort", "populate"]) chain[method] = () => chain;
  return chain;
};

// Tries to enable a locked member on Basic; "saved" means every check passed.
const enable = async (t, { role, actor = "founder", activeUsers = ["founder"] }) => {
  const workspace = { _id: "ws-1", owner: "founder", selectedPlan: "basic" };
  const member = {
    _id: "m-1",
    user: "user-2",
    role: { name: role },
    isActive: false,
    disabledByPlanExpiry: true,
    departments: [],
    grantedModules: ["dashboard"],
    save: async () => { throw new Error("saved"); },
  };
  t.mock.method(HostUser, "findById", () => query({ _id: actor, primaryWorkspace: "ws-1" }));
  t.mock.method(Workspace, "findById", () => query(workspace));
  t.mock.method(Workspace, "find", () => query([workspace]));
  t.mock.method(WorkspaceMember, "findOne", (filter) => query(filter._id ? member : { role: { name: actor } }));
  t.mock.method(WorkspaceMember, "distinct", async () => activeUsers);
  t.mock.method(WorkspaceMember, "exists", async () => null);
  return new Promise((resolve) => {
    const res = {
      status(code) { this.code = code; return this; },
      json(body) { resolve({ status: this.code, body }); },
    };
    toggleOrganizationMemberStatus(
      { user: actor, params: { memberId: "m-1" }, body: { action: "enable" }, query: {} },
      res,
      (error) => resolve({ status: error.message, member }),
    );
  });
};

test("on Basic the founder can enable one Super Admin and nobody else", async (t) => {
  const allowed = await enable(t, { role: "super_admin" });
  assert.equal(allowed.status, "saved");
  assert.equal(allowed.member.disabledByPlanExpiry, false);
  t.mock.restoreAll();
  assert.equal((await enable(t, { role: "manager" })).status, 400);
  t.mock.restoreAll();
  assert.equal((await enable(t, { role: "super_admin", activeUsers: ["founder", "user-3"] })).status, 400);
  t.mock.restoreAll();
  assert.equal((await enable(t, { role: "super_admin", actor: "user-3" })).status, 403);
});
