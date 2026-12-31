// @ts-nocheck
// Run: npx tsx --test controllers/bookingInvoice.test.ts
import assert from "node:assert/strict";
import test from "node:test";
import nodemailer from "nodemailer";
import { MeetingRoomBooking } from "../models/MeetingRoomBooking.js";
import Workspace from "../models/Workspace.js";
import WorkspaceMember from "../models/WorkspaceMember.js";
import {
  generateBookingInvoice, resetBookingInvoice, sendBookingInvoice, sendExternalBookingConfirmation,
} from "./meetingRoomBookingController.js";

// No real email: the mailer is loaded on first send and gets this transport.
process.env.EMAIL_USER = process.env.EMAIL_PASS = "test";
const outbox = [];
let mailFails = false;
nodemailer.createTransport = () => ({
  sendMail: async (mail) => { if (mailFails) throw new Error("rejected"); outbox.push(mail); },
});

const MINE = "64b000000000000000000001";
const MY_OTHER_UNIT = "64b000000000000000000002";
const THEIRS = "64b000000000000000000003";
const ID = "64b0000000000000000000a1";

const setup = (t, fields = {}) => {
  outbox.length = 0;
  mailFails = false;
  t.mock.method(console, "error", () => {});
  const booking = {
    _id: ID, workspaceId: MY_OTHER_UNIT, bookingType: "External", bookingCode: "BK-7", roomName: "Blue", bookedByName: "<b>Ann</b>",
    bookedByEmail: "ann@example.com", start: new Date(), end: new Date(), totalAmount: 1180, baseAmount: 1000, gstAmount: 180, currency: "INR", ...fields,
  };
  const { collection } = MeetingRoomBooking;
  t.mock.method(collection, "findOne", async (filter) =>
    String(filter._id) === ID && filter.workspaceId.$in.map(String).includes(booking.workspaceId) ? { ...booking } : null);
  t.mock.method(collection, "findOneAndUpdate", async (_filter, update) => Object.assign(booking, update.$set));
  const chain = (value) => {
    const c = { exec: async () => value, then: (ok, no) => Promise.resolve(value).then(ok, no) };
    for (const method of ["select", "lean", "sort", "populate"]) c[method] = () => c;
    return c;
  };
  t.mock.method(Workspace, "findById", () => chain(null));
  t.mock.method(WorkspaceMember, "find", () => chain([MINE, MY_OTHER_UNIT].map((_id) => ({ workspace: { _id } }))));
  return booking;
};
const call = (handler, session = {}) => new Promise((resolve, reject) => {
  const res = { status(code) { this.code = code; return this; }, json(body) { resolve({ status: this.code, ...body }); } };
  handler({ params: { id: ID }, body: {}, query: {}, user: "u1", workspaceMembership: { workspace: MINE, role: "founder" }, ...session }, res, reject);
});

test("generate, send and reset an invoice", async (t) => {
  const booking = setup(t);
  assert.equal((await call(sendBookingInvoice)).status, 409);

  const { data } = await call(generateBookingInvoice);
  assert.match(data.invoiceNumber, /^MR-BK-7-\d+$/);
  assert.equal(data.invoiceStatus, "Generated");
  assert.equal((await call(generateBookingInvoice)).data.invoiceNumber, data.invoiceNumber);

  mailFails = true;
  assert.equal((await call(sendBookingInvoice)).status, 502);
  assert.equal(booking.invoiceStatus, "Generated");

  mailFails = false;
  assert.equal((await call(sendBookingInvoice)).data.invoiceStatus, "Sent");
  assert.equal(outbox.length, 1);
  assert.equal(outbox[0].to, "ann@example.com");
  assert.ok(outbox[0].html.includes(data.invoiceNumber) && !outbox[0].html.includes("<b>Ann"));

  assert.equal((await call(resetBookingInvoice)).data.invoiceNumber, "");
  assert.equal(booking.invoiceStatus, "Pending");
});

test("nothing to invoice, or nowhere to send it", async (t) => {
  setup(t, { totalAmount: 0 });
  assert.equal((await call(generateBookingInvoice)).status, 409);
  t.mock.restoreAll();
  setup(t, { invoiceNumber: "MR-1", bookedByEmail: "" });
  assert.equal((await call(sendBookingInvoice)).status, 422);
});

test("another company, an employee of another unit and tenant staff can't reach the booking", async (t) => {
  const all = [generateBookingInvoice, sendBookingInvoice, resetBookingInvoice, sendExternalBookingConfirmation];
  const booking = setup(t, { invoiceNumber: "MR-1" });
  for (const handler of all) {
    assert.equal((await call(handler, { workspaceMembership: { workspace: MINE, role: "member" } })).status, 404);
    assert.equal((await call(handler, { tenantEmployeeId: "t1" })).status, 404);
  }
  booking.workspaceId = THEIRS;
  for (const handler of all) assert.equal((await call(handler)).status, 404);
  assert.equal(outbox.length, 0);
  assert.equal(booking.invoiceNumber, "MR-1");
});
