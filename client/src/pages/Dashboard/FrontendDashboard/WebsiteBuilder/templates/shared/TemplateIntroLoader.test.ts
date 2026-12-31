// Run: npx tsx src/pages/Dashboard/FrontendDashboard/WebsiteBuilder/templates/shared/TemplateIntroLoader.test.ts
import assert from "node:assert/strict";
import { introDelay, replaysIntro } from "./TemplateIntroLoader";

for (const path of ["/website-preview", "/website-preview/", "/website-preview/page/home"])
  assert.equal(replaysIntro("realty", path), true, path);
for (const path of ["/website-preview/page/about", "/website-preview/page/products/home-stay"])
  assert.equal(replaysIntro("realty", path), false, path);
assert.equal(replaysIntro("commons", "/website-preview"), false, "other templates play once per page load");
assert.equal(introDelay("realty"), 1.6);
assert.equal(introDelay("commons"), 0);
console.log("TemplateIntroLoader ok");
