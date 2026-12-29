// Read-only check of the original integration report with both deployments.
import assert from "node:assert/strict";
import { Keypair, Networks, Transaction } from "@stellar/stellar-sdk";
import fleet from "../.local/codepin/docs/review/fleet.json" with { type: "json" };
import { net } from "../src/testnet.js";
import { route, configure, fundingAction } from "./deployment.js";

const { stale, fresh, profile, terms, wasm } = fleet;
const { adapter } = route;
const legacy = configure("experimental").adapter;
assert.equal(route.name, "attested");
assert.equal((await net.server.getNetwork()).passphrase, Networks.TESTNET);

const held = await net.server.getTransaction(stale.receipt.hash);
assert.equal(held.status, "FAILED", "Expected a retained Fleet failure");
assert.equal(held.txHash, stale.receipt.hash);
assert.equal(held.ledger, stale.receipt.ledger);
const events = held.diagnosticEventsXdr ?? [];
const action = fundingAction("failed", events);
assert.deepEqual(action, { kind: "owner-review", code: 4204 });
assert.equal(legacy.nextAction("failed", events.map(e => e.toXDR("base64"))).kind, "hold");
console.log("Fleet receipt", held.ledger, action);

const result = await net.server.getTransaction(fresh.receipt.hash);
assert.equal(result.status, "SUCCESS", "Expected a retained Fleet replacement");
const envelope = new Transaction(result.envelopeXdr, Networks.TESTNET);
assert.equal(Buffer.from(envelope.hash()).toString("hex"), fresh.receipt.hash);
const [op] = envelope.operations;
assert(op.type === "invokeHostFunction" && op.auth?.length === 1);
const entry = op.auth[0].toXDR("base64");
// Historical validation at the receipt ledger. No authorization is resubmitted.
const args = [entry, profile, terms, fresh.approval.pins, result.ledger] as const;
assert.equal(adapter.checkOrder(...args).nonce, fresh.approval.nonce);
assert.throws(() => legacy.checkOrder(...args), /configuration/);

const source = Keypair.fromPublicKey(fresh.receipt.source);
for (let attempt = 0; ; attempt++) {
  try {
    const { report, draft } = await adapter.invoiceQuote(source, terms);
    assert(report.observed.some(p => p.address === terms.pool && p.shared));
    assert.throws(() => draft(stale.approval.pins), /Selected version/);
    const current = draft(fresh.approval.pins);
    const change = adapter.replacement(terms, stale.approval.pins, current.selected, wasm.replacement);
    assert.equal(change.address, terms.pool);
    console.log("Live shared pool", report.ledger, change);
    break;
  } catch (e) {
    if (attempt >= 4 || !(e instanceof Error && e.message.includes("crossed a ledger"))) throw e;
  }
}
