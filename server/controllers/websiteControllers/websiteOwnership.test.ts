// @ts-nocheck
// Run: npx tsx --test controllers/websiteControllers/websiteOwnership.test.ts
import assert from "node:assert/strict";
import test from "node:test";
import axios from "axios";
import Company from "../../models/Company.js";
import HostUser from "../../models/HostUser.js";
import Workspace from "../../models/Workspace.js";
import WorkspaceMember from "../../models/WorkspaceMember.js";
import WorkspaceSubscription from "../../models/WorkspaceSubscription.js";
import WebsiteEditLock from "../../models/website/WebsiteEditLock.js";
import WebsiteTemplate from "../../models/website/WebsiteTemplate.js";
import { acquireWebsiteEditLock } from "./websiteEditLockControllers.js";
import {
  activateTemplate, createTemplate, editTemplate, getInActiveTemplates, getTemplate, getTemplates, publishWebsite, saveTemplateDraft,
} from "./websiteTemplateControllers.js";

const query = (value) => {
  const chain = { exec: async () => value, then: (ok, no) => Promise.resolve(value).then(ok, no) };
  for (const method of ["select", "lean", "sort", "populate"]) chain[method] = () => chain;
  return chain;
};
const run = (handle, req) => new Promise((resolve, reject) => {
  const res = { code: 200, status(code) { this.code = code; return this; }, json(body) { resolve({ status: this.code, body }); } };
  handle({ user: "user-1", body: {}, query: {}, params: {}, headers: {}, files: [], ...req }, res, reject);
});
const site = (fields) => new WebsiteTemplate({ searchKey: "acme", companyName: "Acme", isDraft: true, ...fields });

// The user's company is OWN with unit ws-1. `found` is what every website lookup returns.
const setup = (t, found) => {
  const saved = [];
  t.mock.method(HostUser, "findById", () => query({ companyId: "OWN" }));
  t.mock.method(WorkspaceMember, "find", () => query([{ workspace: { _id: "ws-1", companyId: "OWN" } }]));
  t.mock.method(Company, "find", () => query([{ companyId: "OWN" }]));
  t.mock.method(Company, "findOne", () => query({ _id: "c-own", companyId: "OWN", companyName: "Acme Registered" }));
  t.mock.method(Company, "findOneAndUpdate", (filter) => { saved.push(filter); return query({ companyId: "OWN", companyName: "Acme Registered" }); });
  t.mock.method(Workspace, "findOne", () => query(null));
  t.mock.method(WorkspaceSubscription, "findOne", () => query({ plan: "basic", save: async () => {} }));
  t.mock.method(WorkspaceSubscription, "findOneAndUpdate", () => query({}));
  t.mock.method(WebsiteEditLock, "findOne", () => query({ editorSessionId: "s1" }));
  t.mock.method(WebsiteEditLock, "findOneAndUpdate", async () => { saved.push("lock"); return { lockKey: "acme", editorSessionId: "s1" }; });
  t.mock.method(WebsiteTemplate, "findOne", () => query(found[0] || null));
  t.mock.method(WebsiteTemplate, "findById", () => query(found[0] || null));
  t.mock.method(WebsiteTemplate, "find", () => query(found));
  t.mock.method(WebsiteTemplate, "updateOne", async ({ _id }) => { saved.push(String(_id)); });
  t.mock.method(WebsiteTemplate.prototype, "save", async function () { saved.push(String(this._id)); return this; });
  for (const method of ["get", "post"]) t.mock.method(axios, method, async () => ({ data: [] }));
  const patch = t.mock.method(axios, "patch", async () => ({ data: {} }));
  return { saved, patch };
};

const body = { companyName: "Acme", searchKey: "acme", editorSessionId: "s1", lockKey: "acme", websiteId: "w1" };
const changes = { saveTemplateDraft, createTemplate, editTemplate, publishWebsite, activateTemplate, acquireWebsiteEditLock };

for (const [name, handle] of Object.entries(changes)) {
  test(`${name}: another company's website is refused and left untouched`, async (t) => {
    // The last one is another company's site that carries our unit, as an earlier overwrite could have left it.
    for (const owner of [{ companyId: "OTHER" }, { workspaceId: "ws-9" }, { companyId: "OTHER", workspaceId: "ws-1" }]) {
      const { saved } = setup(t, [site(owner)]);
      const { status } = await run(handle, { body });
      const refusal = { activateTemplate: 400, saveTemplateDraft: 409, createTemplate: 409 }[name] || 403;
      assert.equal(status, refusal, JSON.stringify(owner));
      assert.deepEqual(saved, []);
      t.mock.restoreAll();
    }
  });

  test(`${name}: our own website still works`, async (t) => {
    for (const owner of [{ companyId: "OWN" }, { workspaceId: "ws-1" }]) {
      const { saved } = setup(t, [site(owner)]);
      const result = await run(handle, { body });
      assert.ok([200, 201].includes(result.status), JSON.stringify(result).slice(0, 300));
      assert.ok(saved.length);
      t.mock.restoreAll();
    }
  });
}

test("a first website can be saved and created", async (t) => {
  const { saved, patch } = setup(t, []);
  const send = { body: { ...body, companyId: "OWN", workspaceId: "ws-1" } };
  assert.equal((await run(saveTemplateDraft, send)).status, 200);
  assert.equal((await run(createTemplate, send)).status, 201);
  assert.ok(saved.some((filter) => filter?._id === "c-own"));
  assert.equal(patch.mock.calls[0].arguments[1].companyName, "Acme Registered");
});

test("a website name another company uses is refused until a different one is chosen", async (t) => {
  // Also when the other site is an old one with no owner saved, or we share the name with them.
  for (const others of [[{ companyId: "OTHER" }], [{}], [{ companyId: "OTHER" }, { companyId: "OWN" }]]) {
    const { saved } = setup(t, []);
    let made;
    t.mock.method(WebsiteTemplate, "find", ({ searchKey }) => query(searchKey === "acme" ? others.map(site) : []));
    t.mock.method(WebsiteTemplate.prototype, "save", async function () { made = this.searchKey; return this; });
    for (const handle of [saveTemplateDraft, createTemplate]) {
      const send = { ...body, companyId: "OWN", workspaceId: "ws-1" };
      for (const searchKey of ["acme", "ACME", undefined, "acme-2"]) {
        const result = await run(handle, { body: { ...send, searchKey } });
        assert.deepEqual([result.status, result.body.code], [409, "WEBSITE_NAME_TAKEN"], searchKey);
      }
      assert.deepEqual([made, saved], [undefined, []]);
      assert.ok((await run(handle, { body: { ...send, searchKey: "acmemumbai" } })).status < 300);
      assert.equal(made, "acmemumbai");
      made = undefined; saved.length = 0;
    }
    t.mock.restoreAll();
  }
});

test("a website that already has a name keeps it, shared or chosen", async (t) => {
  for (const searchKey of ["acme", "acmemumbai"]) {
    const ours = site({ companyId: "OWN", searchKey });
    setup(t, [ours]);
    t.mock.method(WebsiteTemplate, "find", () => query([site({ companyId: "OTHER" })]));
    const send = { body: { ...body, companyId: "OWN", workspaceId: "ws-1" } };
    assert.equal((await run(saveTemplateDraft, send)).status, 200);
    assert.equal((await run(createTemplate, { body: { ...send.body, searchKey } })).status, 201);
    assert.equal(ours.searchKey, searchKey);
    t.mock.restoreAll();
  }
});

test("creating a website only looks up the user's own companies", async (t) => {
  setup(t, []);
  let filter;
  t.mock.method(Company, "findOne", (sent) => { filter = sent; return query(null); });
  assert.equal((await run(createTemplate, { body: { ...body, companyName: "Other Ltd" } })).status, 400);
  assert.deepEqual(filter.companyId, { $in: ["OWN"] });
});

test("two companies with the same website name: activate picks ours", async (t) => {
  const ours = site({ companyId: "OWN" });
  const { saved } = setup(t, [site({ companyId: "OTHER" }), ours]);
  assert.equal((await run(activateTemplate, { body })).status, 200);
  assert.deepEqual(saved, [String(ours._id)]);
});

test("lists and reads leave out other companies' websites", async (t) => {
  const plain = (fields) => site(fields).toObject();
  const names = ({ body: list }) => list.map((item) => item.companyId || "none");
  setup(t, [plain({ companyId: "OTHER" }), plain({ companyId: "OWN" }), plain({})]);
  assert.deepEqual(names(await run(getTemplates, {})), ["OWN"]);
  assert.deepEqual(names(await run(getTemplates, { query: { businessName: "Acme" } })), ["OWN", "none"]);
  assert.deepEqual(names(await run(getInActiveTemplates, {})), ["OWN"]);
  assert.deepEqual((await run(getTemplate, { params: { companyName: "acme" } })).body, []);
});
