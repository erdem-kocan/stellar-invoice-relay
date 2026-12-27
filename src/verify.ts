// Read the published log without credentials or any writes to Testnet.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Address, Networks, scValToNative, Transaction, xdr } from "@stellar/stellar-sdk";
import { sha256 } from "./approval.js";
import { net } from "./testnet.js";

const log = readFileSync("docs/test-log.md", "utf8");
const rows = [...log.matchAll(/^\| (\w+) \| (\d+) \| (SUCCESS|FAILED) \| (\d+) \| .*\/tx\/([a-f0-9]{64})\)/gm)];
const ids = Object.fromEntries([...log.matchAll(/^(\w+) (\w{56,64})$/gm)].map(([, k, v]) => [k, v]));
const entries = new Map([...log.matchAll(/^(\w+) (\d+) \d+ (\w{64})$/gm)]
  .map(([, k, id, hash]) => [k, { id: Number(id), hash }]));
assert.equal(rows.length, 13);
assert.equal(entries.size, 4);

function checkRejection(events: xdr.DiagnosticEvent[]) {
  const trace = events.map(({ event }) => ({
    emitter: event.contractId && Address.contract(event.contractId.value).toString(),
    topics: event.body.v0.topics.map(scValToNative),
  }));
  const auth = trace.findIndex(({ emitter, topics: t }) =>
    emitter === ids.account && t[0] === "fn_return" && t[1] === "__check_auth");
  const mismatch = trace.findIndex(({ emitter, topics: t }) =>
    emitter === ids.guard && t[0] === "error" && t[1]?.type === "contract" && t[1].code === 1);
  assert(auth >= 0 && mismatch > auth, "Expected account return then guard error #1");
  assert(!trace.some(({ topics: t }) => t[0] === "fn_call" && t[2] === "pay"));
}

let previousLedger = 0;
for (const [, stage, ledger, status, fee, hash] of rows) {
  const result = await net.server.getTransaction(hash);
  assert(result.status !== "NOT_FOUND", stage + " unavailable, check RPC retention or Testnet reset");
  assert.equal(result.status, status);
  assert.equal(result.ledger, Number(ledger));
  assert(result.ledger > previousLedger);
  previousLedger = result.ledger;
  assert.equal(result.resultXdr.feeCharged, BigInt(fee));
  const tx = new Transaction(result.envelopeXdr, Networks.TESTNET);
  assert.equal(Buffer.from(tx.hash()).toString("hex"), hash);
  const job = entries.get(stage);
  if (job || stage === "upgrade") {
    const [op] = tx.operations;
    assert.equal(tx.operations.length, 1);
    assert.equal(op.type, "invokeHostFunction");
    assert.equal(op.func.type, "hostFunctionTypeInvokeContract");
    const call = op.func.invokeContract;
    const target = Address.fromScAddress(call.contractAddress).toString();
    const args = call.args.map(scValToNative);
    if (!job) {
      assert.equal(tx.source, ids.admin);
      assert.equal(target, ids.target);
      assert.equal(call.functionName.toString(), "upgrade");
      assert.equal(args.length, 1);
      assert.equal(Buffer.from(args[0]).toString("hex"), ids.v2);
    } else {
      assert.equal(tx.source, ids.relayer);
      assert(op.auth && op.auth.length === 1);
      assert.equal(sha256(op.auth[0].toXDR()), job.hash);
      const terms = [ids.account, job.id, ids.token, ids.vendor, job.id === 101 ? 125n : 250n];
      const direct = stage === "direct";
      if (!direct) args[2][1] = Buffer.from(args[2][1]).toString("hex");
      const version = stage === "reapproved" ? ids.v2 : ids.v1;
      assert.equal(target, direct ? ids.target : ids.guard);
      assert.equal(call.functionName.toString(), direct ? "pay" : "call");
      assert.deepEqual(args, direct ? terms : [
        ids.account, ids.target, ["Wasm", version], "pay", terms,
      ]);
      if (stage === "held") {
        assert.equal(result.status, "FAILED");
        checkRejection(result.diagnosticEventsXdr ?? []);
      } else {
        assert.equal(result.status, "SUCCESS");
        assert(result.returnValue);
        assert.equal(scValToNative(result.returnValue), stage === "v1" ? 1 : 2);
      }
      entries.delete(stage);
    }
  }
  console.log(stage, result.status, result.ledger, hash);
}
assert.equal(entries.size, 0);
