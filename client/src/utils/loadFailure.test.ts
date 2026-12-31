// Run: npx tsx src/utils/loadFailure.test.ts
import assert from "node:assert/strict";
import { isLoadFailure } from "./loadFailure";

const rejected = (reason: unknown): PromiseSettledResult<unknown> => ({ status: "rejected", reason });

assert.equal(isLoadFailure({ status: "fulfilled", value: null }), false);
assert.equal(isLoadFailure(rejected({ response: { status: 403, data: { code: "MODULE_OFF" } } })), false);
assert.equal(isLoadFailure(rejected({ response: { status: 403, data: { message: "Workspace access denied" } } })), true);
assert.equal(isLoadFailure(rejected(new Error("Network Error"))), true);
assert.equal(isLoadFailure(rejected(undefined)), true);
