import assert from "node:assert/strict";
import { createInterface } from "node:readline/promises";
import { Keypair, scValToNative, xdr } from "@stellar/stellar-sdk";
import { ed25519Signer, SimulationError } from "codepin-sdk";
import { approve, sha256 } from "../src/approval.js";
import { prepareRelay } from "../src/relay.js";
import { net } from "../src/testnet.js";
import { route, fundingAction } from "./deployment.js";
import { confirm, deltas, nextStep, save } from "./journal.js";
import { invoiceCode, journal, lookup, send, snapshot, wasm, type State, type Balances } from "./network.js";
import { initial, profile, review, signSwap, terms } from "./swap.js";

async function consent(text: string, expected: string) {
  assert(process.stdin.isTTY, "Interactive confirmation required");
  const input = createInterface({ input: process.stdin, output: process.stdout });
  try { confirm(await input.question(text + "\n> "), expected); }
  finally { input.close(); }
}

export function funded(before: Balances, after: Balances) {
  assert.deepEqual(before, initial);
  deltas(before.input - after.input, after.bill - before.bill, 100, 200);
  assert.deepEqual(after, { input: 0, bill: 201, vendor: 0, receipt: 0, poolInput: 100, poolBill: 799 });
}

export function paid(before: Balances, after: Balances) {
  assert.deepEqual(after, { ...before, bill: before.bill - 200, vendor: before.vendor + 200, receipt: 1 });
  assert.equal(after.bill - initial.bill, 1);
}

export async function reconcile(s: State, payer: Keypair) {
  // A missing hash or an unavailable ledger blocks further writes.
  for (const a of s.attempts.filter(a => ["fund", "pay"].includes(a.step))) {
    const previous = a.status;
    await lookup(a);
    assert.equal(a.status, previous);
  }
  const now = await snapshot(s, payer);
  const ledger = await net.latestLedger();
  const action = nextStep(s.attempts, now.receipt, ledger);
  console.log(s.orderId, action, ledger, now);
  if (action === "paid") {
    paid(s.snapshots.funded, now);
    s.snapshots.paid = now;
  } else if (action === "pay") {
    funded(s.snapshots.before, now);
    s.snapshots.funded = now;
  } else if (action === "review") {
    assert.deepEqual(now, initial);
    assert.deepEqual(s.snapshots.refused, initial);
  }
  save(journal, s);
  return action;
}

export async function settle(command: string, s: State, payer: Keypair, owner: Keypair) {
  const action = await reconcile(s, payer);
  if (action === "paid") return;
  if (command === "replace") {
    assert.equal(action, "review", "Wait for expiry and reconcile the journal first");
    await review(s, payer, true);
    await consent("Keep the displayed terms for " + route.orderId + "? Type the complete replacement pool hash to sign and submit only the swap.", wasm.replacement);
    await review(s, payer, true);
    assert.equal(await reconcile(s, payer), "review");
    const p = await profile(s, owner, payer);
    const ledger = await net.latestLedger();
    assert(s.attempts.every(a => !a.expiry || a.expiry < ledger));
    const { op, meta } = await signSwap(terms(s), true, p, owner, ledger);
    assert(s.attempts.every(a => a.nonce !== meta.nonce));
    const { tx, sim } = await net.prepare(payer, op, "enforce").catch(error => {
      if (error instanceof SimulationError) {
        const action = fundingAction("simulation", error.sim.events);
        s.simulations.push({ name: "replacement", ledger: error.sim.latestLedger, hash: null, action });
        save(journal, s);
        console.log("Funding stopped before submission", action);
      }
      throw error;
    });
    assert.equal(Number(scValToNative(sim.result!.retval)), 201);
    s.replacementLedger = ledger;
    const result = await send(s, "fund", tx, meta);
    assert(result && Number(scValToNative(result)) === 201);
    assert.equal(await reconcile(s, payer), "pay");
    return;
  }

  assert.equal(command, "pay");
  assert.equal(action, "pay", "Require a confirmed funding receipt and an unpaid invoice");
  assert.equal(sha256(invoiceCode()), s.invoiceHash);
  const invoice = { account: s.owner, target: s.invoice, token: s.bill, vendor: s.vendor, id: route.invoiceId, amount: 200n };
  const reviewV1 = { guard: s.guardV1, expectedWasm: s.invoiceHash };
  console.log(invoice, reviewV1, "BILL issuer", s.admin);
  const text = "PAY " + invoice.id + " 200 BILL " + s.vendor;
  await consent("Approve this separate V1 payment in base units by typing " + text, text);
  assert.equal(await reconcile(s, payer), "pay");
  await profile(s, owner, payer);
  const expiry = (await net.latestLedger()) + 12;
  const job = await approve(invoice, reviewV1, ed25519Signer(s.verifier, owner), expiry);
  const body = xdr.Operation.fromXDR(job.operation, "base64").body;
  assert.equal(body.type, "invokeHostFunction");
  const [entry] = body.invokeHostFunctionOp.auth;
  assert.equal(entry.credentials.type, "sorobanCredentialsAddress");
  const nonce = String(entry.credentials.address.nonce);
  assert(s.attempts.every(a => a.nonce !== nonce));
  const tx = await prepareRelay(net, payer, job);
  await send(s, "pay", tx, { nonce, expiry, entryDigest: job.entryHash });
  assert.equal(await reconcile(s, payer), "paid");
}
