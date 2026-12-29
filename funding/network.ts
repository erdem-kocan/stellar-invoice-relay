import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";
import { Address, Asset, Keypair, Networks, Operation, TransactionBuilder, scValToNative, xdr, type Transaction } from "@stellar/stellar-sdk";
import { ed25519Signer, executableOf, friendbot, i128, invokeOp, liveDeployment, signerScVal } from "codepin-sdk";
import { route, fundingAction } from "./deployment.js";
import { addr, sha256 } from "../src/approval.js";
import { net } from "../src/testnet.js";
import { save, type Attempt } from "./journal.js";

export const dir = ".local/" + route.orderId;
export const journal = dir + "/journal.json";
export const keys = dir + "/disposable.key";
export const d = route.manifest;
export const wasm = d.wasm;
export const invoiceCode = () => readFileSync("build/v1/invoice.wasm");
export type State = {
  orderId: typeof route.orderId;
  swapGuard?: string;
  replacementLedger?: number;
  attempts: Attempt[];
  admin: string; vendor: string; relayer: string;
  verifier: string; owner: string; router: string; pool: string;
  invoice: string; invoiceHash: string; input: string; bill: string;
  guardV1: string; guardV1Hash: string;
  simulations: Record<string, unknown>[];
  snapshots: Record<string, Balances>;
};
export type Balances = { input: number; bill: number; poolInput: number; poolBill: number; vendor: number; receipt: number };

export async function network(requireSwap = true) {
  const { passphrase } = await net.server.getNetwork();
  assert.equal(passphrase, Networks.TESTNET);
  assert.equal(d.network, Networks.TESTNET);
  if (requireSwap) assert.equal(await executableOf(net, d.guard), "wasm:" + wasm.guard);
  const v1 = await liveDeployment(net, "guard");
  assert(v1, "V1 guard unavailable");
  return v1;
}

export async function lookup(a: Attempt) {
  assert(a.hash);
  const result = await net.server.getTransaction(a.hash);
  if (result.status === "NOT_FOUND") throw Error("Unknown outcome. Keep locked against retry.");
  assert.equal(result.txHash, a.hash);
  if (a.step === "fund" && result.status === "FAILED") {
    a.action = fundingAction("failed", result.diagnosticEventsXdr);
    console.log("Funding stopped", a.action);
  }
  a.status = result.status;
  a.ledger = result.ledger;
  a.feeStroops = String(result.resultXdr.feeCharged);
  return result;
}

export async function send(s: State, step: string, tx: Transaction, approval?: Pick<Attempt, "nonce" | "expiry" | "entryDigest">) {
  assert(!s.attempts.some(a => a.status === "unknown" || (a.step === step && a.status !== "FAILED")));
  const hash = Buffer.from(tx.hash()).toString("hex");
  const a: Attempt = { step, status: "unknown", hash, ...approval };
  s.attempts.push(a);
  save(journal, s);
  console.log("Tracking", step, hash);
  const submitted = await net.server.sendTransaction(tx);
  assert.equal(submitted.hash, hash);
  if (submitted.status !== "PENDING" && submitted.status !== "DUPLICATE") throw Error("Submission uncertain");
  await net.server.pollTransaction(hash, { attempts: 30 });
  const result = await lookup(a);
  save(journal, s);
  console.log(step, result.status, result.ledger, a.feeStroops, "stroops");
  assert(result.status === "SUCCESS", step + " failed on ledger");
  return result.returnValue;
}

export async function sourceTx(s: State, admin: Keypair, step: string, op: xdr.Operation) {
  assert.equal(admin.publicKey(), s.admin);
  const { tx } = await net.prepare(admin, op, "record");
  return send(s, step, tx);
}

export async function setup() {
  const v1 = await network();
  const code = invoiceCode();
  assert(!process.env.FRIENDBOT_URL, "Use the default Testnet Friendbot");
  const [admin, vendor, relayer, owner] = Array.from({ length: 4 }, () => Keypair.random());
  const input = new Asset("IN", admin.publicKey());
  const bill = new Asset("BILL", admin.publicKey());
  const s: State = {
    orderId: route.orderId, swapGuard: d.guard, attempts: [], simulations: [], snapshots: {},
    admin: admin.publicKey(), vendor: vendor.publicKey(), relayer: relayer.publicKey(),
    input: input.contractId(Networks.TESTNET), bill: bill.contractId(Networks.TESTNET),
    invoiceHash: sha256(code), guardV1: v1.id, guardV1Hash: v1.wasm,
    owner: "", verifier: "", invoice: "", router: "", pool: "",
  };
  save(journal, s);
  // Only disposable Testnet roles. Never export this file with the journal.
  save(keys, { admin: admin.secret(), owner: owner.secret(), relayer: relayer.secret() });
  await friendbot(s.relayer);
  const funding = new TransactionBuilder(await net.server.getAccount(s.relayer), {
    fee: "1000", networkPassphrase: Networks.TESTNET,
  }).addOperation(Operation.createAccount({ destination: s.admin, startingBalance: "100" }))
    .addOperation(Operation.createAccount({ destination: s.vendor, startingBalance: "10" }))
    .addOperation(Operation.changeTrust({ asset: bill, source: s.vendor }))
    .setTimeout(120).build();
  funding.sign(relayer, vendor);
  await send(s, "accounts", funding);
  const setupOp = (name: string, op: xdr.Operation) => sourceTx(s, admin, name, op);
  const uploaded = await setupOp("invoice-code", Operation.uploadContractWasm({ wasm: code }));
  assert(uploaded && Buffer.from(scValToNative(uploaded)).toString("hex") === s.invoiceHash);
  async function deploy(name: "invoice" | "owner" | "verifier" | "router" | "pool", hash: string, args: xdr.ScVal[] = []) {
    const result = await setupOp(name, Operation.createCustomContract({
      address: Address.fromString(s.admin), salt: randomBytes(32), wasmHash: Buffer.from(hash, "hex"), constructorArgs: args,
    }));
    assert(result);
    s[name] = Address.fromScVal(result).toString();
    save(journal, s);
  }
  await deploy("invoice", s.invoiceHash, [addr(s.admin)]);
  await deploy("verifier", wasm.verifier);
  await deploy("owner", wasm.account, [xdr.ScVal.scvString("finance"),
    xdr.ScVal.scvVec([signerScVal(ed25519Signer(s.verifier, owner))]), xdr.ScVal.scvMap([])]);
  await deploy("router", wasm.router);
  await deploy("pool", wasm.pool);
  for (const asset of [input, bill]) {
    const result = await setupOp(asset.code, Operation.createStellarAssetContract({ asset }));
    assert(result && Address.fromScVal(result).toString() === asset.contractId(Networks.TESTNET));
  }
  await setupOp("quote", invokeOp(s.pool, "set", [i128(200), xdr.ScVal.scvVoid()]));
  await setupOp("mint-IN", invokeOp(s.input, "mint", [addr(s.owner), i128(100)]));
  await setupOp("mint-BILL", invokeOp(s.bill, "mint", [addr(s.pool), i128(1000)]));
}

export async function snapshot(s: State, payer: Keypair): Promise<Balances> {
  const value = async (id: string, fn: string, args: xdr.ScVal[]) =>
    Number(scValToNative(await net.read(payer, id, fn, args)));
  const balance = (asset: string, who: string) => value(asset, "balance", [addr(who)]);
  const [input, bill, poolInput, poolBill, vendor, receipt] = await Promise.all([
    balance(s.input, s.owner), balance(s.bill, s.owner), balance(s.input, s.pool),
    balance(s.bill, s.pool), balance(s.bill, s.vendor),
    value(s.invoice, "receipt", [addr(s.owner), xdr.ScVal.scvU32(route.invoiceId)]),
  ]);
  return { input, bill, poolInput, poolBill, vendor, receipt };
}
