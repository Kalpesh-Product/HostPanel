import assert from "node:assert/strict";
import { normalizeMapUrl } from "./websiteTemplateControllers.js";

const embed = "https://www.google.com/maps/embed?pb=!1m18";
assert.equal(normalizeMapUrl(embed), embed);
assert.equal(normalizeMapUrl(`<iframe src="${embed}"></iframe>`), embed);
assert.equal(normalizeMapUrl("http://maps.google.com/maps/embed?pb=1"), "https://maps.google.com/maps/embed?pb=1");
// Substring tricks that used to pass the old includes() check:
assert.equal(normalizeMapUrl("https://evil.example/?x=google.com/maps/embed"), "");
assert.equal(normalizeMapUrl("https://google.com.evil.example/maps/embed"), "");
assert.equal(normalizeMapUrl("javascript:alert(1)//google.com/maps/embed"), "");
assert.equal(normalizeMapUrl("https://www.google.com/search?q=maps/embed"), "");
assert.equal(normalizeMapUrl("n/a"), "");
assert.equal(normalizeMapUrl(""), "");
console.log("normalizeMapUrl ok");
