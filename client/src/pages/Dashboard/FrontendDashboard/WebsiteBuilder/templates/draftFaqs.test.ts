import assert from "node:assert/strict";
import { keepShownFaqs } from "./draftFaqs";

const good = { question: "Q", answer: "A" };
const faqs = [good, { question: "Q", answer: "  " }, { question: "Q", answer: "A", enabled: false }];
const result = keepShownFaqs({ title: "T", faqs, productDropdownPages: [{ slug: "desk", faqs }, { slug: "room" }], productPages: [{ faqs }] });
assert.deepEqual(result, {
  title: "T",
  faqs: [good],
  productDropdownPages: [{ slug: "desk", faqs: [good] }, { slug: "room" }],
  productPages: [{ faqs: [good] }],
});
assert.equal(keepShownFaqs(null), null);
console.log("draftFaqs ok");
