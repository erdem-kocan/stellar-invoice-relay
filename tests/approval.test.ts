import { test } from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { Address, Keypair, Networks, scValToNative, xdr } from "@stellar/stellar-sdk";
import { authDigest, ed25519Signer, signaturePayload } from "codepin-sdk";
import { approve, payment, sha256 } from "../src/approval.js";

const contract = () => Address.contract(randomBytes(32)).toString();
const invoice = {
  account: contract(), target: contract(), token: contract(),
  vendor: Keypair.random().publicKey(), id: 101, amount: 125n,
};
const review = { guard: contract(), expectedWasm: "ab".repeat(32) };

test("guard, invoice and exact vendor transfer form a single chain", () => {
  const call = payment(invoice, review);
  assert.equal(call.contexts, 3);
  assert.equal(call.contract, review.guard);
  const { account, id, token, vendor, amount, target } = invoice;
  assert.deepEqual(call.args.map(scValToNative), [
    account, target, ["Wasm", Buffer.from(review.expectedWasm, "hex")],
    "pay", [account, id, token, vendor, amount],
  ]);
  const [child] = call.invocation.subInvocations;
  const [transfer] = child.subInvocations;
  const fn = transfer.function;
  assert.equal(fn.type, "sorobanAuthorizedFunctionTypeContractFn");
  assert.equal(Address.fromScAddress(fn.contractFn.contractAddress).toString(), token);
  assert.equal(fn.contractFn.functionName.toString(), "transfer");
  assert.deepEqual(fn.contractFn.args.map(scValToNative), [account, vendor, amount]);
});

test("the serialized Ed25519 approval binds both invoice and reviewed version", async () => {
  const owner = Keypair.random();
  const job = await approve(invoice, review, ed25519Signer(contract(), owner), 999);
  const body = xdr.Operation.fromXDR(job.operation, "base64").body;
  assert.equal(body.type, "invokeHostFunction");
  const [entry] = body.invokeHostFunctionOp.auth;
  assert.equal(sha256(entry.toXDR()), job.entryHash);
  assert.equal(entry.credentials.type, "sorobanCredentialsAddress");
  const { nonce, signatureExpirationLedger, signature } = entry.credentials.address;
  assert.equal(signatureExpirationLedger, 999);
  const { context_rule_ids, signers } = scValToNative(signature);
  assert.deepEqual(context_rule_ids, [0, 0, 0]);
  const [sig] = Object.values(signers) as Buffer[];
  function valid(invocation: xdr.SorobanAuthorizedInvocation) {
    const payload = signaturePayload(Networks.TESTNET, nonce, signatureExpirationLedger, invocation);
    return owner.verify(authDigest(invoice.account, payload, context_rule_ids), sig);
  }
  assert(valid(entry.rootInvocation));
  assert(!valid(payment(invoice, { ...review, expectedWasm: "cd".repeat(32) }).invocation));
  assert(!valid(payment({ ...invoice, amount: 126n }, review).invocation));
});

test("invalid jobs fail before signing", () => {
  for (const id of [0, -1, 0x100000000, 1.5])
    assert.throws(() => payment({ ...invoice, id }, review), /invoice id/);
  for (const amount of [0n, -1n, 2n ** 63n])
    assert.throws(() => payment({ ...invoice, amount }, review), /amount/);
  assert.throws(() => payment({ ...invoice, vendor: invoice.account }, review), /Self/);
  assert.throws(() => payment(invoice, { ...review, expectedWasm: "ff" }), /Wasm/);
});

test("only an explicit control omits the guard", () => {
  const call = payment(invoice, "unprotected-control");
  assert.equal(call.contexts, 2);
  assert.equal(call.contract, invoice.target);
  assert.equal(call.fn, "pay");
});
