// Read-only RPC check. A simulation has no receipt and is never counted here.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { Address, Asset, Networks, StrKey, Transaction, scValToNative } from "@stellar/stellar-sdk";
import { net } from "../dist/src/testnet.js";
import { sha256 } from "../dist/src/approval.js";

const args = process.argv.slice(2);
assert(args.every(a => ["--attested", "--local", "--through-upgrade", "--through-fund"].includes(a)),
  "Unknown verification option");
assert(!(args.includes("--through-upgrade") && args.includes("--through-fund")));
const local = args.includes("--local");
const attested = args.includes("--attested");
const invoiceId = attested ? 202 : 201;
const read = path => JSON.parse(readFileSync(path, "utf8"));
const evidence = local && attested ? null : read(attested ? "docs/inv-202.json" : "docs/codepin-v2-evidence.json");
const s = local ? read(`.local/INV-${invoiceId}/journal.json`) : evidence.trial;
const target = attested && !local ? evidence.through : "pay";
assert(["upgrade", "fund", "pay"].includes(target));
const through = args.includes("--through-upgrade") ? "upgrade" : args.includes("--through-fund") ? "fund" : target;
function attestedManifest() {
  const revision = readFileSync("funding/codepin-revision", "utf8").trim();
  if (!local) assert.equal(evidence.codepin, revision);
  return JSON.parse(execFileSync("git", ["-C", ".local/codepin", "show",
    revision + ":deployments/testnet-v2-attested.json"], { encoding: "utf8" }));
}
const { guard, wasm } = attested ? attestedManifest() : evidence.manifest;
if (attested || s.swapGuard !== undefined) assert.equal(s.swapGuard, guard);
assert.equal((await net.server.getNetwork()).passphrase, Networks.TESTNET);
assert.equal(s.orderId, "INV-" + invoiceId);
assert.equal(new Asset("IN", s.admin).contractId(Networks.TESTNET), s.input);
assert.equal(new Asset("BILL", s.admin).contractId(Networks.TESTNET), s.bill);
const address = id => Address.fromScAddress(id).toString();
const hex = data => Buffer.from(data).toString("hex");
const key = account => StrKey.encodeEd25519PublicKey(account.value.value);
const successful = new Set();
let total = 0n, last = 0, transfers = 0;
const old = s.attempts.find(a => a.step === "original");
assert(old.status === "refused" && old.hash === null);
if (through !== "upgrade") assert(s.replacementLedger > old.expiry);
const stop = s.attempts.findIndex(a => a.step === through && a.status === "SUCCESS");
assert(stop >= 0, "Missing successful " + through);

function checkBalances(op, attempt) {
  const { step } = attempt;
  const changes = [];
  for (const { type, value } of op.changes) {
    const line = value.data?.trustLine;
    if (line) {
      assert.equal(key(line.accountId), s.vendor);
      assert.equal(line.asset.value.assetCode.toString(), "BILL");
      assert.equal(key(line.asset.value.issuer), s.admin);
      changes.push([type, "vendor", line.balance]);
    }
    const cd = value.data?.contractData;
    if (!cd || cd.key.type !== "scvVec") continue;
    const contract = address(cd.contract);
    const [tag, holder] = scValToNative(cd.key);
    if (contract === s.invoice) {
      assert.deepEqual([tag, holder], [s.owner, invoiceId]);
      const version = scValToNative(cd.val);
      changes.push([type, "receipt", version]);
      if (attested && !local) {
        assert.deepEqual(evidence.receipt, {
          transaction: attempt.hash, ledger: attempt.ledger, contract, payer: tag,
          invoiceId: holder, version, keyXdr: cd.key.toXDR("base64"), valueXdr: cd.val.toXDR("base64"),
        });
      }
    } else if (tag === "Balance") {
      const asset = contract === s.bill ? "bill" : contract === s.input ? "input" : "?";
      const who = holder === s.pool ? "pool" : holder === s.owner ? "owner" : "?";
      changes.push([type, who + "/" + asset, scValToNative(cd.val).amount]);
    }
  }
  const state = "ledgerEntryState", update = "ledgerEntryUpdated", create = "ledgerEntryCreated";
  const expected = step === "fund" ? [
    [state, "pool/bill", 1000n], [update, "pool/bill", 799n], [create, "pool/input", 100n],
    [create, "owner/bill", 201n], [state, "owner/input", 100n], [update, "owner/input", 0n],
  ] : [
    [state, "vendor", 0n], [update, "vendor", 200n], [create, "receipt", 1],
    [state, "owner/bill", 201n], [update, "owner/bill", 1n],
  ];
  assert.deepEqual(changes.sort(), expected.sort());
}

for (const a of through === "pay" ? s.attempts : s.attempts.slice(0, stop + 1)) {
  if (!a.hash) continue;
  const r = await net.server.getTransaction(a.hash);
  assert(r.status !== "NOT_FOUND", a.step + " unavailable. Check Testnet retention.");
  const tx = new Transaction(r.envelopeXdr, Networks.TESTNET);
  assert.equal(hex(tx.hash()), a.hash);
  assert.equal(r.status, a.status);
  assert.equal(r.ledger, a.ledger);
  assert.equal(String(r.resultXdr.feeCharged), a.feeStroops);
  assert(r.ledger > last);
  last = r.ledger;
  total += r.resultXdr.feeCharged;
  console.log(a.step, r.ledger, r.status, a.feeStroops, "https://stellar.expert/explorer/testnet/tx/" + a.hash);
  if (r.status !== "SUCCESS") continue;
  assert(!successful.has(a.step));
  successful.add(a.step);
  assert.equal(tx.source, ["accounts", "fund", "pay"].includes(a.step) ? s.relayer : s.admin);
  if (attested && a.step === "accounts") {
    const [, vendor, trust] = tx.operations;
    assert.equal(vendor.type, "createAccount");
    assert.equal(vendor.destination, s.vendor);
    assert.equal(trust.type, "changeTrust");
    assert.equal(trust.source, s.vendor);
    assert.equal(trust.line.code, "BILL");
    assert.equal(trust.line.issuer, s.admin);
  }
  assert.equal(r.resultMetaXdr.type, "v4");
  const [meta] = r.resultMetaXdr.value.operations;
  const versions = { invoice: s.invoiceHash, router: wasm.router, pool: wasm.pool, owner: wasm.account, verifier: wasm.verifier };
  if (Object.hasOwn(versions, a.step) || a.step === "upgrade") {
    const id = a.step === "upgrade" ? s.pool : s[a.step];
    const versionsSeen = meta.changes.flatMap(c => {
      const cd = c.value.data?.contractData;
      return cd && address(cd.contract) === id && cd.key.type === "scvLedgerKeyContractInstance"
        ? [cd.val.instance.executable.value.toString()] : [];
    });
    assert.deepEqual(versionsSeen, a.step === "upgrade" ? [wasm.pool, wasm.replacement] : [versions[a.step]]);
  }
  const moves = meta.events.filter(e => scValToNative(e.body.v0.topics[0]) === "transfer").map(e =>
    [Address.contract(e.contractId.value).toString(), ...e.body.v0.topics.slice(1).map(scValToNative), scValToNative(e.body.v0.data)]);
  transfers += moves.filter(m => m[2] === s.vendor).length;
  if (a.step !== "fund" && a.step !== "pay") continue;
  assert.equal(tx.operations.length, 1);
  const [op] = tx.operations;
  assert.equal(op.auth.length, 1);
  assert.equal(sha256(op.auth[0].toXDR()), a.entryDigest);
  const credential = op.auth[0].credentials.address;
  assert.equal(credential.signatureExpirationLedger, a.expiry);
  assert(r.ledger <= a.expiry);
  const call = op.func.invokeContract;
  const args = call.args.map(scValToNative);
  assert.equal(address(credential.address), s.owner);
  assert.deepEqual(call.toXDR(), op.auth[0].rootInvocation.function.contractFn.toXDR());
  if (a.step === "fund") {
    assert(r.ledger >= s.replacementLedger && successful.has("upgrade"));
    // Published records omit the nonce of the unsent authorization.
    if (local) {
      assert.equal(typeof old.nonce, "string");
      assert.notEqual(a.nonce, old.nonce);
      assert.equal(String(credential.nonce), a.nonce);
    }
    assert.equal(address(call.contractAddress), guard);
    assert.equal(call.functionName.toString(), "swap_v2");
    assert.deepEqual(args.slice(0, 3), [s.owner, s.router, {
      input: s.input, output: s.bill, receiver: s.owner, pool: s.pool, amount: 100n, max_debit: 100n, min_credit: 200n,
    }]);
    assert.equal(args[3].length, 4);
    const pins = Object.fromEntries(args[3].map(([id, [kind, hash]]) => [id, kind === "Wasm" ? hex(hash) : kind]));
    assert.deepEqual(pins, { [s.router]: wasm.router, [s.pool]: wasm.replacement, [s.input]: "StellarAsset", [s.bill]: "StellarAsset" });
    assert.deepEqual(moves, [
      [s.input, s.owner, s.pool, "IN:" + s.admin, 100n],
      [s.bill, s.pool, s.owner, "BILL:" + s.admin, 201n],
    ]);
    assert.equal(scValToNative(r.returnValue), 201n);
  } else {
    assert(successful.has("fund"));
    assert.equal(address(call.contractAddress), s.guardV1);
    assert.equal(call.functionName.toString(), "call");
    args[2][1] = hex(args[2][1]);
    assert.deepEqual(args, [s.owner, s.invoice, ["Wasm", s.invoiceHash], "pay", [s.owner, invoiceId, s.bill, s.vendor, 200n]]);
    assert.deepEqual(moves, [[s.bill, s.owner, s.vendor, "BILL:" + s.admin, 200n]]);
    assert.equal(scValToNative(r.returnValue), 1);
  }
  checkBalances(meta, a);
}
for (const step of ["accounts", "invoice-code", "invoice", "verifier", "owner", "router", "pool",
  "IN", "BILL", "quote", "mint-IN", "mint-BILL", "post-on", "post-off", "upgrade"]) {
  assert(successful.has(step), "Missing setup step " + step);
}
assert.equal(successful.has("fund"), through !== "upgrade");
assert.equal(successful.has("pay"), through === "pay");
assert.equal(transfers, through === "pay" ? 1 : 0);
if (attested && through === "pay") {
  assert.deepEqual(s.snapshots.funded, { input: 0, bill: 201, poolInput: 100, poolBill: 799, vendor: 0, receipt: 0 });
  assert.deepEqual(s.snapshots.paid, { ...s.snapshots.funded, bill: 1, vendor: 200, receipt: 1 });
}
if (!local && through === target) {
  assert.equal(total.toString(), evidence.fees.totalStroops);
  assert.equal(s.attempts.at(-1).step, target);
}
console.log(s.orderId, "through", through, "vendor transfers", transfers, "fees in stroops", String(total));
