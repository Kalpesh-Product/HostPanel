// @ts-nocheck
// Run: npx tsx --test controllers/subscriptionController.test.ts
import assert from "node:assert/strict";
import test from "node:test";
import Company from "../models/Company.js";
import HostUser from "../models/HostUser.js";
import WorkspaceMember from "../models/WorkspaceMember.js";
import WorkspaceSubscription from "../models/WorkspaceSubscription.js";
import { getSubscription } from "./subscriptionController.js";

const query = (value) => {
  const chain = { exec: async () => value };
  for (const method of ["select", "lean", "sort", "populate"]) chain[method] = () => chain;
  return chain;
};

const REACHED_CREDITS = new Error("reached the credit lookup");
const COMPANIES = [
  { _id: "c-own", companyId: "OWN" },
  { _id: "c-second", companyId: "SECOND" },
  { _id: "c-other", companyId: "OTHER" },
];

// Resolves to 403 when refused, or "allowed" once the credit lookup starts.
const request = async (t, { units, user = { company: "c-own", companyId: "OWN" }, id, query: params = {} }) => {
  t.mock.method(HostUser, "findById", () => query(user));
  t.mock.method(WorkspaceMember, "find", (filter) => {
    assert.equal(filter.isActive, true); // disabled memberships must not count
    return query(units.map((workspace) => ({ workspace })));
  });
  t.mock.method(Company, "find", (filter) => query(COMPANIES.filter((c) => filter.$or[0]._id.$in.includes(c._id) || filter.$or[1].companyId.$in.includes(c.companyId))));
  t.mock.method(WorkspaceSubscription, "findOne", () => { throw REACHED_CREDITS; });
  const create = t.mock.method(WorkspaceSubscription, "create", async () => ({}));

  let result;
  const res = { status: (code) => ({ json: () => { result = code; } }) };
  await getSubscription({ user: "user-1", params: { workspaceId: id }, query: params }, res, (error) => {
    if (error !== REACHED_CREDITS) throw error;
    result = "allowed";
  });
  assert.equal(create.mock.callCount(), 0);
  return result;
};

const unit = (_id, company, companyId) => ({ _id, company, companyId });
const one = [unit("ws-1", "c-own", "OWN")];
const several = [...one, unit("ws-2", "c-own", "OWN"), unit("ws-3", "c-second", "")];

test("a single-unit user reads their own company and unit", async (t) => {
  assert.equal(await request(t, { units: one, id: "OWN", query: { companyId: "OWN", workspaceId: "ws-1" } }), "allowed");
  assert.equal(await request(t, { units: one, id: "ws-1", query: { companyId: "", workspaceId: "ws-1" } }), "allowed");
});

test("a founder with several units reads each of them", async (t) => {
  for (const id of ["ws-1", "ws-2", "ws-3", "OWN", "SECOND"]) {
    assert.equal(await request(t, { units: several, id }), "allowed", id);
  }
});

test("another company is refused, wherever its id is placed", async (t) => {
  assert.equal(await request(t, { units: several, id: "OTHER" }), 403);
  assert.equal(await request(t, { units: several, id: "ws-other" }), 403);
  assert.equal(await request(t, { units: several, id: "OWN", query: { companyId: "OTHER" } }), 403);
  assert.equal(await request(t, { units: several, id: "OWN", query: { workspaceId: "ws-other" } }), 403);
});

test("companies whose ids differ only in the ending are not mixed up", async (t) => {
  const user = { companyId: "CMP-1734567890123" };
  assert.equal(await request(t, { units: [], user, id: "CMP-1734567890123" }), "allowed");
  assert.equal(await request(t, { units: [], user, id: "CMP-1734567890999" }), 403);
});

test("a user with no units or company is refused", async (t) => {
  assert.equal(await request(t, { units: [], user: null, id: "OWN" }), 403);
});
