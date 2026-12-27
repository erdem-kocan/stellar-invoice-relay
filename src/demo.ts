import assert from "node:assert/strict";
import { Address, scValToNative, xdr } from "@stellar/stellar-sdk";
import { SimulationError } from "codepin-sdk";
import { addr, approve, type Review } from "./approval.js";
import { prepareRelay } from "./relay.js";
import { net, setup, submit } from "./testnet.js";

async function main() {
  console.log("Testnet start", new Date().toISOString());
  const { relayer, signer, invoice, v1, v2, guard, upgrade } = await setup();
  const { account, vendor, target, token } = invoice;
  const balance = async (who: string) =>
    scValToNative(await net.read(relayer, token, "balance", [addr(who)]));
  const receipt = async (id: number) =>
    scValToNative(await net.read(relayer, target, "receipt", [addr(account), xdr.ScVal.scvU32(id)]));
  async function check(paid: bigint, receipts: number[]) {
    const state = await Promise.all([balance(account), balance(vendor), ...[101, 102, 103].map(receipt)]);
    console.log("payer, vendor, receipts", state);
    assert.deepEqual(state, [1000n - paid, paid, ...receipts]);
  }

  async function queue(id: number, amount: bigint, review: Review | "unprotected-control") {
    const ledger = await net.latestLedger();
    const job = await approve({ ...invoice, id, amount }, review, signer, ledger + 300);
    console.log("signed", id, ledger, job.entryHash);
    return job;
  }
  await check(0n, [0, 0, 0]);
  const original = { guard, expectedWasm: v1 };
  const first = await queue(101, 125n, original);
  await submit("v1", await prepareRelay(net, relayer, first));
  await check(125n, [1, 0, 0]);

  const held = await queue(102, 250n, original);
  const control = await queue(103, 250n, "unprotected-control");
  const envelope = await prepareRelay(net, relayer, held);
  // The admin has its own sequence number. The prepared envelope stays usable.
  await upgrade();
  await assert.rejects(prepareRelay(net, relayer, held), (e: unknown) => {
    if (!(e instanceof SimulationError)) return false;
    console.log("fresh simulation", e.message.slice(0, 250));
    return /contract.{0,10}#?1\b/i.test(e.message);
  });

  // Test-only forced submission to distinguish a guard error from a stale footprint.
  const failed = await submit("held", envelope, "FAILED");
  const errors = failed.diagnostics.flatMap(d => {
    const { event } = xdr.DiagnosticEvent.fromXDR(d, "base64");
    const emitter = event.contractId && Address.contract(Buffer.from(event.contractId.value)).toString();
    return event.body.v0.topics.map(scValToNative)
      .filter(t => t?.type === "contract").map(t => ({ emitter, code: t.code }));
  });
  console.log("diagnostic errors", errors);
  assert(errors.some(e => e.emitter === guard && e.code === 1), "Missing guard error #1");
  await check(125n, [1, 0, 0]);

  await submit("direct", await prepareRelay(net, relayer, control));
  await check(375n, [1, 0, 2]);
  const fresh = await queue(102, 250n, { guard, expectedWasm: v2 });
  await submit("reapproved", await prepareRelay(net, relayer, fresh));
  await check(625n, [1, 2, 2]);
  console.log("All Testnet assertions held");
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.stack : "Unexpected failure");
  process.exitCode = 1;
});
