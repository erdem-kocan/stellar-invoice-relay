import assert from "node:assert/strict";
import { Asset, Keypair, Networks, rpc, scValToNative, xdr } from "@stellar/stellar-sdk";
import { executableOf, fetchAccountSnapshot, i128, invokeOp } from "codepin-sdk";
import {
  ed25519Signer, invokeOp as candidateOp, randomNonce, relayDecision,
  signOzAuthEntry, swapV2, type SwapTerms, type ReviewAccount,
} from "../.local/codepin/sdk/src/index.js";
import { route } from "./deployment.js";
import { net } from "../src/testnet.js";
import { sha256 } from "../src/approval.js";
import { d, journal, snapshot, sourceTx, wasm, type State } from "./network.js";
import { save } from "./journal.js";

const { checkOrder, invoiceQuote, nextAction, replacement } = route.adapter;

export const terms = (s: State): SwapTerms => ({
  guard: d.guard, owner: s.owner, receiver: s.owner, router: s.router, pool: s.pool,
  input: s.input, output: s.bill, amount: "100", maxDebit: "100", minCredit: "200",
});
export const pins = (t: SwapTerms, fresh: boolean) => [
  { address: t.router, code: wasm.router },
  { address: t.pool, code: fresh ? wasm.replacement : wasm.pool },
  { address: t.input, code: "sac" }, { address: t.output, code: "sac" },
];

export async function profile(s: State, owner: Keypair, payer: Keypair): Promise<ReviewAccount> {
  const key = Buffer.from(owner.rawPublicKey()).toString("hex");
  const info = await fetchAccountSnapshot(net, payer, s.owner, [], []);
  assert.equal(info.gaps.length, 0);
  assert.deepEqual(info.rules, [{ id: 0, type: { kind: "Default" },
    signers: ["ext:" + s.verifier + ":" + key], policies: [] }]);
  for (const [id, hash] of [[s.verifier, wasm.verifier], [s.owner, wasm.account], [s.invoice, s.invoiceHash]])
    assert.equal(await executableOf(net, id), "wasm:" + hash);
  for (const [code, id] of [["IN", s.input], ["BILL", s.bill]]) {
    assert.equal(new Asset(code, s.admin).contractId(Networks.TESTNET), id);
    assert.equal(await executableOf(net, id), "stellar_asset");
    assert.equal(scValToNative(await net.read(payer, id, "decimals")), 7);
  }
  return { owner: s.owner, key, verifier: s.verifier, network: Networks.TESTNET, guard: d.guard, rule: 0 };
}

export async function review(s: State, payer: Keypair, fresh: boolean) {
  const t = terms(s);
  for (let attempt = 0; ; attempt++) {
    try {
      const quote = await invoiceQuote(payer, t);
      const call = quote.draft(pins(t, fresh));
      const output = Number(scValToNative(await net.read(payer, t.pool, "quote")));
      assert.equal(output, fresh ? 201 : 200);
      const change = fresh ? replacement(t, pins(t, false), call.selected, wasm.replacement) : undefined;
      console.log({ order: s.orderId, ledger: quote.report.ledger, terms: t, selected: call.selected, change, output });
      return;
    } catch (e) {
      if (attempt >= 4 || !(e instanceof Error && e.message.includes("crossed a ledger"))) throw e;
    }
  }
}

export async function signSwap(t: SwapTerms, fresh: boolean, p: ReviewAccount, owner: Keypair, ledger: number) {
  assert.equal(t.guard, d.guard);
  assert.equal(p.guard, d.guard);
  const selected = pins(t, fresh);
  const call = swapV2(t, selected);
  const nonce = randomNonce();
  const expiry = ledger + 12;
  const entry = await signOzAuthEntry({
    account: p.owner, invocation: call.invocation, nonce, expirationLedger: expiry,
    signers: [ed25519Signer(p.verifier, owner)], ruleIds: Array(call.contexts).fill(p.rule),
    networkPassphrase: Networks.TESTNET,
  });
  const encoded = entry.toXDR("base64");
  const checked = checkOrder(encoded, p, t, selected, ledger);
  assert.equal(checked.nonce, String(nonce));
  assert.equal(checked.expiry, expiry);
  // Only XDR crosses the boundary between the candidate and published dependencies.
  const op = xdr.Operation.fromXDR(candidateOp(call.contract, call.fn, call.args, [entry]).toXDR());
  return { encoded, op, meta: { nonce: String(nonce), expiry, entryDigest: sha256(entry.toXDR()) } };
}

async function simulate(s: State, payer: Keypair, name: string, op: xdr.Operation, expected: number) {
  const r = await net.simulate(await net.build(payer, op), "enforce");
  const events = r.events.map(e => e.toXDR("base64"));
  const error = rpc.Api.isSimulationError(r);
  const decision = error ? relayDecision("simulation", events, "", undefined, d.guard) : null;
  const output = rpc.Api.isSimulationSuccess(r) && r.result ? Number(scValToNative(r.result.retval)) : null;
  const action = error ? nextAction("simulation", events) : null;
  const record = { name, stage: "simulation", ledger: r.latestLedger, hash: null,
    status: error ? "rejected" : "simulated", output, decision, action };
  console.log(record);
  s.simulations.push(record);
  save(journal, s);
  if (expected) {
    assert(error && decision?.emitter === d.guard && decision.code === expected, "Guard evidence missing or different");
    assert.deepEqual(action, { kind: "owner-review", code: expected });
  } else assert.equal(output, 200);
}

export const initial = { input: 100, bill: 0, poolInput: 0, poolBill: 1000, vendor: 0, receipt: 0 };
export async function trial(s: State, payer: Keypair, admin: Keypair, owner: Keypair, p: ReviewAccount) {
  assert(!s.attempts.some(a => a.step === "original" || a.step === "upgrade"), "Trial already started");
  const t = terms(s);
  const bytes = xdr.ScVal.scvBytes(Buffer.from(wasm.replacement, "hex"));
  const setPost = (on: boolean) => sourceTx(s, admin, on ? "post-on" : "post-off",
    invokeOp(s.pool, "set", [i128(200), on ? bytes : xdr.ScVal.scvVoid()]));
  s.snapshots.before = await snapshot(s, payer);
  assert.deepEqual(s.snapshots.before, initial);
  await review(s, payer, false);
  // Deliberate, unsent controls. Each has its own signed entry and expiry.
  const control = async (name: string, order: SwapTerms, code: number) => {
    const { op, meta } = await signSwap(order, false, p, owner, await net.latestLedger());
    s.attempts.push({ step: name, hash: null, status: "held", ...meta });
    await simulate(s, payer, name, op, code);
  };
  await control("cap-99", { ...t, maxDebit: "99" }, 4206);
  await control("floor-201", { ...t, minCredit: "201" }, 4207);
  await setPost(true);
  try { await control("mid-call", t, 4205); }
  finally { await setPost(false); }
  await review(s, payer, false);
  const held = await signSwap(t, false, p, owner, await net.latestLedger());
  const original = { step: "original", hash: null, status: "held" as const, ...held.meta };
  s.attempts.push(original);
  await simulate(s, payer, "exact", held.op, 0);
  await sourceTx(s, admin, "upgrade", invokeOp(s.pool, "upgrade", [bytes]));
  assert.equal(await executableOf(net, s.router), "wasm:" + wasm.router);
  assert.equal(await executableOf(net, s.pool), "wasm:" + wasm.replacement);
  checkOrder(held.encoded, p, t, pins(t, false), await net.latestLedger());
  await simulate(s, payer, "stale", held.op, 4204);
  s.snapshots.refused = await snapshot(s, payer);
  assert.deepEqual(s.snapshots.refused, initial);
  Object.assign(original, { status: "refused" });
  save(journal, s);
  await review(s, payer, true);
  console.log("Stopped before broadcast. Review replacement after ledger", original.expiry);
}
