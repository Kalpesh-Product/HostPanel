// @ts-nocheck
// Run: npx tsx --test utils/companyAccess.test.ts
import assert from "node:assert/strict";
import test from "node:test";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import Company from "../models/Company.js";
import HostUser from "../models/HostUser.js";
import { TenantCompany } from "../models/TenantCompany.js";
import TenantEmployee from "../models/TenantEmployee.js";
import Workspace from "../models/Workspace.js";
import WorkspaceMember from "../models/WorkspaceMember.js";
import { login } from "../controllers/authControllers.js";
import refreshTokenController from "../controllers/refreshTokenController.js";
import verifyJwt from "../middlewares/verifyJwt.js";

process.env.ACCESS_TOKEN_SECRET = "test-access";
process.env.REFRESH_TOKEN_SECRET = "test-refresh";

const query = (value) => {
  const chain = { exec: async () => value, then: (...args) => Promise.resolve(value).then(...args) };
  for (const method of ["select", "lean", "sort", "populate"]) chain[method] = () => chain;
  return chain;
};

// kind: "member" | "tenant" | "setup" (no workspace yet)
const stub = (t, { kind = "member", disabledCompanyId = "", planStatus = "active", membership: lastMembership = null }) => {
  const user = {
    _id: "user-1",
    email: "a@example.com",
    password: bcrypt.hashSync("right", 4),
    // A tenant's own companyId is not the host's, so only the workspace can match.
    companyId: kind === "tenant" ? "OTHER" : "HOST",
    hasCompletedWorkspaceSetup: kind === "member",
  };
  const tenant = kind === "tenant" ? { _id: "te-1", tenantCompanyId: "tc-1", workspaceId: "ws-1" } : null;
  const membership = kind === "member" ? lastMembership || { workspace: "ws-1", role: "founder" } : null;

  t.mock.method(HostUser, "findOne", () => query({ ...user }));
  t.mock.method(HostUser, "findById", () => query({ ...user }));
  t.mock.method(HostUser, "findOneAndUpdate", () => query(null));
  t.mock.method(TenantEmployee, "findOne", () => query(tenant));
  t.mock.method(TenantEmployee, "updateOne", () => query(null));
  t.mock.method(TenantCompany, "findById", () => query({ _id: "tc-1", workspaceId: "ws-1" }));
  // Locked rows are invisible to the active-membership lookup, like the real filter.
  t.mock.method(WorkspaceMember, "findOne", (filter = {}) =>
    query(filter.isActive === true && membership?.isActive === false ? null : membership));
  t.mock.method(WorkspaceMember, "find", () => query([]));
  t.mock.method(WorkspaceMember, "countDocuments", () => query(1));
  t.mock.method(Workspace, "find", () => query([]));
  t.mock.method(Workspace, "findOne", () => query(null));
  t.mock.method(Workspace, "findById", () => query({ companyId: "HOST", planStatus }));
  t.mock.method(Company, "findOne", () => query({ companyId: "HOST" }));
  t.mock.method(Company, "exists", async ({ isAccessDisabled, $or }) =>
    isAccessDisabled === true && $or.some((link) => link.companyId === disabledCompanyId) ? { _id: "c" } : null);
};

const call = (handler, req) =>
  new Promise((resolve, reject) => {
    const res = {
      statusCode: 200,
      status(code) { this.statusCode = code; return this; },
      sendStatus(code) { resolve({ status: code }); },
      json(body) { resolve({ status: this.statusCode, body }); },
      cookie() {},
      clearCookie() {},
    };
    Promise.resolve(handler(req, res, (err) => (err ? reject(err) : resolve({ status: "next" })))).catch(reject);
  });

const payload = { userInfo: { _id: "user-1" } };
const request = (extra = {}) =>
  call(verifyJwt, {
    headers: { authorization: `Bearer ${jwt.sign({ ...payload, ...extra }, "test-access")}` },
  });
const refresh = () =>
  call(refreshTokenController, {
    cookies: {},
    headers: { "x-refresh-token": jwt.sign(payload, "test-refresh") },
  });
const signIn = (password = "right") =>
  call(login, { body: { email: "a@example.com", password }, headers: {} });

for (const kind of ["member", "tenant", "setup"]) {
  test(`${kind}: blocked everywhere when the company is disabled`, async (t) => {
    stub(t, { kind, disabledCompanyId: "HOST" });
    for (const result of [await signIn(), await refresh(), await request()]) {
      if (kind === "tenant") assert.match(result.body.message, /company's access is disabled/);
      assert.equal(result.status, 403);
      assert.equal(result.body.code, "ACCOUNT_DISABLED");
    }
  });

  test(`${kind}: unaffected when another company is disabled`, async (t) => {
    stub(t, { kind, disabledCompanyId: "SOMEONE-ELSE" });
    assert.equal((await signIn()).status, 200);
    assert.equal((await refresh()).status, 200);
    assert.equal((await request()).status, "next");
  });
}

test("an expired host plan blocks tenants everywhere", async (t) => {
  stub(t, { kind: "tenant", planStatus: "expired_downgraded" });
  for (const result of [await signIn(), await refresh(), await request()]) {
    assert.equal(result.status, 403);
    assert.equal(result.body.code, "ACCOUNT_DISABLED");
    assert.match(result.body.message, /host's WoNo plan has expired/);
  }
});

test("an expired plan does not block the founder", async (t) => {
  stub(t, { planStatus: "expired_downgraded" });
  assert.equal((await signIn()).status, 200);
  assert.equal((await refresh()).status, 200);
  assert.equal((await request()).status, "next");
});

test("a member locked by the expiry is told why, one the founder disabled is not", async (t) => {
  const locked = { workspace: "ws-1", isActive: false, disabledByPlanExpiry: true, status: "joined" };
  stub(t, { membership: locked });
  for (const result of [await signIn(), await refresh(), await request()]) {
    assert.equal(result.status, 403);
    assert.match(result.body.message, /plan has expired/);
  }
  t.mock.restoreAll();
  stub(t, { membership: { ...locked, status: "disabled" } });
  assert.match((await request()).body.message, /disabled by founder/);
});

test("a wrong password does not reveal that the company is disabled", async (t) => {
  stub(t, { disabledCompanyId: "HOST" });
  assert.equal((await signIn("wrong")).status, 400);
});

test("staff View As still works for a disabled company", async (t) => {
  stub(t, { disabledCompanyId: "HOST" });
  assert.equal((await request({ impersonation: true })).status, "next");
});
