// @ts-nocheck
// Run: npx tsx --test routes/ownCompanyOnly.test.ts
import assert from "node:assert/strict";
import test from "node:test";
import axios from "axios";
import Company from "../models/Company.js";
import HostUser from "../models/HostUser.js";
import SupportTicket from "../models/SupportTicket.js";
import WebsiteLead from "../models/WebsiteLead.js";
import WebsiteReview from "../models/WebsiteReview.js";
import WorkspaceMember from "../models/WorkspaceMember.js";
import { updateLeads } from "../controllers/leadsControllers.js";
import { deleteListing } from "../controllers/listingControllers.js";
import { updateReviewStatus } from "../controllers/reviewControllers.js";
import { closeSupportTicket } from "../controllers/supportTicketControllers.js";
import leads from "./leadsRoutes.js";
import listings from "./listingRoutes.js";
import reviews from "./reviewRoutes.js";
import websites from "./websiteTemplateRoutes.js";

const ID = "64b0000000000000000000a1";
const query = (value) => {
  const chain = { exec: async () => value, then: (ok, no) => Promise.resolve(value).then(ok, no) };
  for (const method of ["select", "lean", "sort", "populate"]) chain[method] = () => chain;
  return chain;
};
// One founder with two units; the company is only known by its id text and is linked to a Nomads one.
const useOwner = (t) => {
  t.mock.method(HostUser, "findById", () => query({ companyId: "OWN" }));
  t.mock.method(WorkspaceMember, "find", () => query([{ workspace: { _id: "ws-1", companyId: "OWN" } }, { workspace: { _id: "ws-2" } }]));
  t.mock.method(Company, "find", ({ $or }) =>
    query($or[1].companyId.$in.includes("OWN") ? [{ companyId: "OWN", linkedNomadsCompanyId: "LINKED" }] : []));
};
const session = { user: "user-1", workspaceMembership: { workspace: "ws-1", role: "founder" }, headers: {} };
const run = (handle, req) => new Promise((resolve, reject) => {
  const res = {
    status(code) { this.code = code; return this; },
    json(body) { resolve({ status: this.code, body }); },
    reached: () => resolve({ status: 200 }),
  };
  handle({ ...session, body: {}, query: {}, params: {}, ...req }, res, (error) => reject(error || new Error("no route")));
});

const routes = [leads, listings, reviews, websites].flatMap((router) => router.stack.filter((layer) => layer.route).map(({ route }) => {
  // Form fields only exist after multer, so the check has to run again behind it.
  if (route.stack.length > 1 && route.path !== "/existing-company/claim") {
    assert.equal(route.stack[1].name, "ownCompanyOnly", route.path);
  }
  // The credit check behind it reads the database.
  for (const layer of route.stack.slice(2)) layer.handle = (_req, _res, next) => next();
  route.stack.at(-1).handle = (_req, res) => res.reached();
  return { router, method: Object.keys(route.methods)[0].toUpperCase(), url: route.path.replace(/:\w+/g, "x1") };
}));
const call = ({ router, ...route }, sent) => run((req, res, next) => router.handle(req, res, next), { ...route, ...sent });

test("own company, linked company and every own unit are accepted", async (t) => {
  useOwner(t);
  for (const route of routes) {
    for (const body of [{}, { companyId: "OWN", workspaceId: "ws-2" }, { companyId: "LINKED" }]) {
      assert.equal((await call(route, { body })).status, 200, route.url);
    }
  }
});

test("another company's id is refused on every route, wherever it is placed", async (t) => {
  useOwner(t);
  for (const route of routes) {
    for (const sent of [
      { body: { companyId: "OTHER" } }, { body: { workspaceId: "ws-9" } }, { query: { companyId: "OTHER" } },
      { body: { workspaceId: "ws-1" }, query: { workspaceId: "ws-9" } }, { body: { workspaceId: { $ne: null } } },
      { tenantEmployeeId: "tenant-1" },
    ]) assert.equal((await call(route, sent)).status, 403, `${route.url} ${JSON.stringify(sent)}`);
  }
});

test("another company's lead can't be closed or commented on", async (t) => {
  useOwner(t);
  const lead = { workspaceId: "ws-9", save: async () => assert.fail("saved") };
  t.mock.method(WebsiteLead, "findById", () => query(lead));
  const patch = t.mock.method(axios, "patch", async () => ({ data: { lead: { _id: ID } } }));
  assert.equal((await run(updateLeads, { body: { leadId: ID, comment: "hi" } })).status, 403);
  assert.equal((await run(updateLeads, { body: { leadId: ID, hostPanelStatus: "Closed" } })).status, 403);
  assert.equal(patch.mock.callCount(), 0);
  for (const workspaceId of ["ws-1", "ws-2"]) {
    Object.assign(lead, { workspaceId, save: async () => {} });
    assert.equal((await run(updateLeads, { body: { leadId: ID, comment: "hi" } })).status, 200);
  }
});

test("another company's review can't be approved", async (t) => {
  useOwner(t);
  const review = { workspaceId: "ws-9", companyId: "OTHER", save: async () => {}, toObject() { return this; } };
  const find = t.mock.method(WebsiteReview, "findById", () => query(review));
  const send = { params: { reviewId: ID }, body: { status: "approved" } };
  assert.equal((await run(updateReviewStatus, send)).status, 404);
  assert.equal(review.status, undefined);
  review.workspaceId = "ws-2";
  assert.equal((await run(updateReviewStatus, send)).status, 200);
  assert.equal(review.status, "approved");
  // Nomads reviews only exist upstream. The handler calls axios(config), which goes through the default adapter.
  find.mock.mockImplementation(() => query(null));
  const sent = [];
  const adapter = axios.defaults.adapter;
  t.after(() => { axios.defaults.adapter = adapter; });
  let listed = [];
  axios.defaults.adapter = async (config) => {
    sent.push(config.method);
    if (config.params?.companyId === "OWN") throw new axios.AxiosError("x", "x", config, {}, { status: 404 });
    return { data: config.method === "get" ? listed : { review: {} }, status: 200, headers: {}, config };
  };
  assert.equal((await run(updateReviewStatus, send)).status, 404);
  assert.ok(!sent.includes("patch"));
  listed = [{ _id: ID }];
  assert.equal((await run(updateReviewStatus, send)).status, 200);
  assert.ok(sent.includes("patch"));
});

test("another company's support ticket can't be closed", async (t) => {
  useOwner(t);
  const ticket = { status: "Resolved", workspace: "ws-9", requestedBy: "user-9", save: async () => {} };
  t.mock.method(SupportTicket, "findById", () => query(ticket));
  assert.equal((await run(closeSupportTicket, { params: { ticketId: ID } })).status, 404);
  assert.equal(ticket.status, "Resolved");
  ticket.workspace = "ws-2";
  assert.equal((await run(closeSupportTicket, { params: { ticketId: ID } })).status, 200);
});

test("a company with no Nomads listings gets 'not found', not an outage", async (t) => {
  t.mock.method(console, "error", () => {});
  t.mock.method(Company, "findOne", async ({ linkedNomadsCompanyId }) => (linkedNomadsCompanyId ? { companyId: "OWN", linkedNomadsCompanyId } : null));
  let status = 404;
  t.mock.method(axios, "get", async () => { throw new axios.AxiosError("x", "x", {}, {}, { status }); });
  const send = { body: { companyId: "LINKED", businessId: "b1" } };
  assert.equal((await run(deleteListing, send)).status, 404);
  status = 500;
  assert.equal((await run(deleteListing, send)).status, 502);
});
