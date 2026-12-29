import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { randomBytes } from "node:crypto";
import { Address, Keypair, Networks } from "@stellar/stellar-sdk";
import { route } from "./deployment.js";
import { compareSwap, decodeSwap } from "../.local/codepin/sdk/src/index.js";
import { d, wasm } from "./network.js";
import { confirm, deltas, locked, nextStep, read, save, type Attempt } from "./journal.js";
import { initial, pins, signSwap } from "./swap.js";
import { funded, paid } from "./settle.js";

const { checkOrder, nextAction, replacement } = route.adapter;
const contract = () => Address.contract(randomBytes(32)).toString();
const signer = Keypair.random();
const owner = contract();
const t = { owner, receiver: owner, router: contract(), pool: contract(), guard: d.guard,
  input: contract(), output: contract(), amount: "100", maxDebit: "100", minCredit: "200" };
const profile = { owner, network: Networks.TESTNET, guard: d.guard, rule: 0, verifier: contract(),
  key: Buffer.from(signer.rawPublicKey()).toString("hex") };
const old = pins(t, false), fresh = pins(t, true);
const { encoded, meta } = await signSwap(t, false, profile, signer, 100);
const signed = decodeSwap(encoded, profile);
const snapshot = (changed = false) => Object.fromEntries(pins(t, changed).map(p => [p.address, p.code]));
const observed = { before: snapshot(), after: snapshot(), ledger: 101, start: ["100", "0"] as [string, string] };
const stale: Attempt = { step: "original", status: "refused", hash: null, ...meta };
const swap: Attempt = { step: "fund", status: "SUCCESS", hash: "a".repeat(64) };
const pay: Attempt = { step: "pay", status: "SUCCESS", hash: "b".repeat(64) };
const balances = { input: 0, bill: 201, poolInput: 100, poolBill: 799, vendor: 0, receipt: 0 };

test("unchanged route matches the signed tree, payer, nonce and exact limits", () => {
  const result = checkOrder(encoded, profile, t, old, 101);
  assert.equal(result.nonce, meta.nonce);
  assert.equal(result.expiry, meta.expiry);
  assert.equal(compareSwap(signed, { ...observed, end: ["0", "200"] }).status, "consistent");
  deltas(100, 200, 100, 200);
});

test("same router with changed pool stops the old order", () => {
  const diff = compareSwap(signed, { ...observed, before: snapshot(true) });
  assert.equal(diff.status, "changed-before");
  assert.deepEqual(diff.pre, [t.pool]);
  assert.throws(() => checkOrder(encoded, profile, t, fresh, 101), /terms changed/);
  assert.throws(() => replacement(t, old, fresh.map((p, i) => i ? p : { ...p, code: wasm.pool }), wasm.replacement), /more than/);
});

test("scripted test consent accepts only the full replacement and gets a new nonce", async () => {
  for (const wrong of ["", "yes", wasm.pool, wasm.replacement.slice(0, 10)]) {
    assert.throws(() => confirm(wrong, wasm.replacement), /approval/);
  }
  assert.equal(nextStep([stale], 0, meta.expiry), "wait");
  assert.equal(nextStep([stale], 0, meta.expiry + 1), "review");
  confirm(wasm.replacement, wasm.replacement);
  assert.equal(replacement(t, old, fresh, wasm.replacement).address, t.pool);
  const renewed = await signSwap(t, true, profile, signer, meta.expiry + 1);
  assert.notEqual(checkOrder(renewed.encoded, profile, t, fresh, 114).nonce, meta.nonce);
});

test("changed receiver, rule, owner and economic terms are refused", () => {
  for (const patch of [{ receiver: contract() }, { owner: contract() }, { maxDebit: "101" }, { minCredit: "199" }])
    assert.throws(() => checkOrder(encoded, profile, { ...t, ...patch }, old, 101), /terms changed/);
  assert.throws(() => checkOrder(encoded, { ...profile, rule: 1 }, t, old, 101), /signature or rule/);
});

test("expired approval fails locally even on unchanged code", () => {
  assert.throws(() => checkOrder(encoded, profile, t, old, meta.expiry + 1), /Expired order/);
});

test("maximum debit equality and one over, holding credit constant", () => {
  deltas(100, 201, 100, 200);
  assert.throws(() => deltas(101, 201, 100, 200), /Debit/);
  assert.equal(compareSwap(signed, { ...observed, start: ["101", "0"], end: ["0", "201"] }).status, "excess-debit");
});

test("minimum credit equality and one short, holding debit constant", () => {
  deltas(99, 200, 100, 200);
  assert.throws(() => deltas(99, 199, 100, 200), /Credit/);
  assert.equal(compareSwap(signed, { ...observed, end: ["1", "199"] }).status, "short-credit");
});

test("mid-call changes differ from stale code and missing diagnostics stay unattributed", () => {
  assert.equal(compareSwap(signed, { ...observed, after: snapshot(true) }).status, "changed-after");
  assert.equal(nextAction("simulation", []).kind, "hold");
  assert.equal(nextAction("simulation", ["4204"]).kind, "hold");
});

test("unknown funding or payment blocks retry even with an invoice receipt", () => {
  assert.equal(nextAction("unknown", []).kind, "lookup-receipt");
  assert.equal(nextStep([stale, { ...swap, status: "unknown" }], 0, 150), "lookup");
  assert.equal(nextStep([stale, swap, { ...pay, status: "unknown" }], 1, 150), "lookup");
});

test("failed payment leaves a funded invoice and only the payment may resume", () => {
  funded(initial, balances);
  const attempts: Attempt[] = [stale, swap, { ...pay, status: "FAILED" }];
  assert.equal(nextStep(attempts, 0, 150), "pay");
  assert.equal(nextStep(attempts, 1, 150), "investigate");
  assert.throws(() => funded(initial, { ...balances, bill: 199 }), /Credit/);
});

test("duplicate requests stop after settlement and mismatched receipts block", () => {
  paid(balances, { ...balances, bill: 1, vendor: 200, receipt: 1 });
  assert.equal(nextStep([stale, swap, pay], 1, 150), "paid");
  assert.equal(nextStep([stale, swap, pay], 0, 150), "investigate");
  assert.equal(nextStep([stale, swap], 1, 150), "investigate");
});

test("concurrent writer fails and a restarted reader sees the pending hash", async () => {
  const dir = mkdtempSync(join(tmpdir(), "relay-test-"));
  const path = join(dir, "journal.json");
  await locked(dir, async () => {
    save(path, [{ ...swap, status: "unknown" }]);
    assert.equal(statSync(path).mode & 0o777, 0o600);
    await assert.rejects(locked(dir, async () => {}), { code: "EEXIST" });
  });
  await locked(dir, async () => {
    assert.equal(read(path)[0].hash, swap.hash);
    assert.equal(nextStep(read(path), 0, 150), "lookup");
  });
});
