// @ts-nocheck
// Run: npx tsx --test controllers/externalClients.test.ts
import assert from "node:assert/strict";
import test from "node:test";
import { Client } from "../models/Client.js";
import WorkspaceMember from "../models/WorkspaceMember.js";
import { createExternalClient, getExternalClients } from "./meetingRoomBookingController.js";

const MINE = "64b000000000000000000001";
const MY_OTHER_UNIT = "64b000000000000000000002";
const THEIRS = "64b000000000000000000003";
const USER = "64b0000000000000000000f1";

// Replaces only the database driver, so Mongoose still builds the real queries.
const useDatabase = (t) => {
  const clients = [MINE, MY_OTHER_UNIT, THEIRS].map((workspaceId, index) => ({
    _id: `64b0000000000000000000a${index}`, workspaceId, name: `Client ${index}`, email: "same@example.com", phone: "",
  }));
  const matches = (filter) => clients.filter((client) =>
    Object.entries(filter).every(([key, value]) => String(client[key]) === String(value)));
  t.mock.method(Client.collection, "findOne", async (filter) => matches(filter)[0] || null);
  t.mock.method(Client.collection, "find", (filter) => ({ toArray: async () => matches(filter) }));
  t.mock.method(Client.collection, "insertOne", async (doc) => { clients.push(doc); return { insertedId: doc._id }; });

  const memberships = [MINE, MY_OTHER_UNIT].map((_id) => ({ workspace: { _id }, isActive: true }));
  const chain = { exec: async () => memberships };
  for (const method of ["select", "lean", "sort", "populate"]) chain[method] = () => chain;
  t.mock.method(WorkspaceMember, "find", () => chain);
  return clients;
};

const call = (handler, { query = {}, body = {}, role = "founder", ...session } = {}) =>
  new Promise((resolve) => {
    const res = {
      status(code) { this.code = code; return this; },
      json(data) { resolve({ status: this.code, ...data }); },
    };
    handler({ query, body, user: USER, workspaceMembership: { workspace: MINE, role }, ...session }, res);
  });
const unitsSeen = ({ data }) => [...new Set(data.map((client) => String(client.workspaceId)))];

test("only the company's own clients are listed", async (t) => {
  useDatabase(t);
  assert.deepEqual(unitsSeen(await call(getExternalClients, { query: { workspaceId: MINE } })), [MINE]);
  assert.deepEqual(unitsSeen(await call(getExternalClients)), [MINE]);
  // A founder's other unit works; another company and an employee's guess fall back to their own unit.
  assert.deepEqual(unitsSeen(await call(getExternalClients, { query: { workspaceId: MY_OTHER_UNIT } })), [MY_OTHER_UNIT]);
  assert.deepEqual(unitsSeen(await call(getExternalClients, { query: { workspaceId: THEIRS } })), [MINE]);
  assert.deepEqual(unitsSeen(await call(getExternalClients, { query: { workspaceId: { $ne: null } } })), [MINE]);
  assert.deepEqual(unitsSeen(await call(getExternalClients, { query: { workspaceId: MY_OTHER_UNIT }, role: "member" })), [MINE]);
});

test("a client is never added to, or returned from, another company", async (t) => {
  const clients = useDatabase(t);
  const added = await call(createExternalClient, { body: { workspaceId: THEIRS, name: "New", email: "new@example.com" } });
  assert.equal(added.status, 201);
  assert.equal(String(clients.at(-1).workspaceId), MINE);

  const same = await call(createExternalClient, { body: { workspaceId: THEIRS, name: "Same", email: "same@example.com" } });
  assert.equal(same.existed, true);
  assert.equal(String(same.data.workspaceId), MINE);
});

test("tenant staff can't reach the operator's clients", async (t) => {
  const clients = useDatabase(t);
  const tenant = { role: "member", tenantEmployeeId: "tenant-1" };
  assert.equal((await call(getExternalClients, tenant)).status, 403);
  assert.equal((await call(createExternalClient, { ...tenant, body: { name: "New", phone: "9999999999" } })).status, 403);
  assert.equal(clients.length, 3);
});

test("the Add Client form saves without a unit or an email", async (t) => {
  const clients = useDatabase(t);
  const form = { name: "Asha", phone: "9876543210", email: "", company: "", notes: "Prefers mornings" };
  assert.equal((await call(createExternalClient, { body: form })).status, 201);
  const saved = clients.at(-1);
  assert.deepEqual([String(saved.workspaceId), saved.phone, saved.email, saved.notes], [MINE, "9876543210", "", "Prefers mornings"]);

  // Same phone again is the same client; a different phone is a new one.
  assert.equal((await call(createExternalClient, { body: form })).existed, true);
  assert.equal((await call(createExternalClient, { body: { ...form, phone: "9876543211" } })).status, 201);
  assert.equal((await call(createExternalClient, { body: { name: "Nobody" } })).status, 400);
});
