import assert from "node:assert/strict";
import { isPhoneNumber, isValidWhatsApp, keepPhoneCharacters, keepWhatsAppDigits } from "./contactNumbers";

assert.equal(isPhoneNumber("+91 98765 43210"), true);
assert.equal(isPhoneNumber("(022) 1234-567"), true);
for (const bad of ["-------", "98765abcde", "123456", "1234567890123456"]) assert.equal(isPhoneNumber(bad), false, bad);

assert.equal(keepPhoneCharacters("+91 98abc765"), "+91 98765");
assert.equal(keepWhatsAppDigits("https://wa.me/919876543210"), "919876543210");
assert.equal(keepWhatsAppDigits("hello"), "");

const link = (value: string, enabled = true) => isValidWhatsApp({ enabled, link: value });
assert.equal(link("919876543210"), true);
assert.equal(link("https://wa.me/919876543210"), true);
assert.equal(link(""), true);
assert.equal(link("98abc76543210"), false);
assert.equal(link("98abc", false), true);
console.log("contactNumbers ok");
