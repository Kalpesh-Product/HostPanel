// Run: npx tsx src/utils/shareInFlightGets.test.ts
import assert from "node:assert/strict";
import axios from "axios";
import { shareInFlightGets } from "./shareInFlightGets";

let sent: string[] = [];
let fail = false;
const adapter = async (config: any) => {
  sent.push(`${config.method} ${config.url}`);
  const id = sent.length;
  await new Promise((resolve) => setTimeout(resolve, 5));
  if (fail) throw new Error("offline");
  return { data: id, status: 200, statusText: "OK", headers: {}, config };
};
const client = axios.create({ adapter });
const login = axios.create({ adapter });
shareInFlightGets(client, [login], ["/me"]);
const count = async (run: () => Promise<unknown>) => {
  sent = [];
  await run();
  return sent.length;
};

// Overlapping loads are one request; the next one asks again.
assert.equal(await count(() => Promise.all([client.get("/me"), client.get("/me"), client.get("/me", { params: undefined })])), 1);
assert.equal(await count(async () => { await client.get("/me"); await client.get("/me"); }), 2);
// Different units, other urls and special options are never merged.
assert.equal(await count(() => Promise.all([client.get("/me", { params: { u: 1 } }), client.get("/me", { params: { u: 2 } })])), 2);
assert.equal(await count(() => Promise.all([client.get("/other"), client.get("/other")])), 2);
assert.equal(await count(() => Promise.all([client.get("/me"), client.get("/me", { headers: { a: "b" } })])), 2);
// After a save or a login, a load that was already running isn't reused.
for (const write of [() => client.post("/save"), () => login.post("/login")]) {
  const before = client.get("/me");
  const writing = write();
  await Promise.resolve();
  await Promise.resolve();
  const after = client.get("/me");
  assert.notEqual((await after).data, (await before).data);
  await writing;
}
// A failure reaches everyone waiting and doesn't stick.
fail = true;
assert.deepEqual((await Promise.allSettled([client.get("/me"), client.get("/me")])).map((r) => r.status), ["rejected", "rejected"]);
fail = false;
assert.equal((await client.get("/me")).status, 200);
console.log("shareInFlightGets: ok");
