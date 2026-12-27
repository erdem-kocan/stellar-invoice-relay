import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";
import {
  Address, Asset, Keypair, Networks, Operation, TransactionBuilder, scValToNative, xdr,
  type Transaction,
} from "@stellar/stellar-sdk";
import {
  Net, ed25519Signer, executableOf, friendbot, i128, invokeOp,
  liveDeployment, signerScVal,
} from "codepin-sdk";
import { addr, sha256 } from "./approval.js";

// Public Testnet OZ examples referenced by the published CODEPIN quickstart.
const oz = {
  account: "0f9489e1a2cd45ef90bbaf38b8b3d439f1aced270224bbfe37985f3435ae69d3",
  verifier: "7b813eae23b0f181ab813c77cf78585249cd5f23ac14da3ab56e57cf602d4e0d",
};

export const net = new Net("https://soroban-testnet.stellar.org", Networks.TESTNET);

export async function submit(label: string, tx: Transaction, expected: "SUCCESS" | "FAILED" = "SUCCESS") {
  console.log(label, "sending", Buffer.from(tx.hash()).toString("hex"));
  const result = await net.send(tx);
  console.log(label, result.status, result.ledger, result.hash, "fee", result.feeCharged, new Date().toISOString());
  assert.equal(result.hash, Buffer.from(tx.hash()).toString("hex"));
  assert.equal(result.status, expected, label + " " + result.resultCode);
  return result;
}

async function setupTx(label: string, source: Keypair, op: xdr.Operation) {
  const { tx } = await net.prepare(source, op, "record");
  return (await submit(label, tx)).returnValue;
}

export async function setup() {
  const first = readFileSync("build/v1/invoice.wasm");
  const second = readFileSync("build/v2/invoice.wasm");
  const v1 = sha256(first), v2 = sha256(second);
  assert.notEqual(v1, v2);
  const guard = await liveDeployment(net, "guard");
  assert(guard, "Published guard unavailable or changed on Testnet");
  const keys = Object.values(oz).map(hash => xdr.LedgerKey.contractCode(
    new xdr.LedgerKeyContractCode({ hash: Buffer.from(hash, "hex") }),
  ));
  assert.equal((await net.server.getLedgerEntries(...keys)).entries.length, 2, "Missing OZ Testnet Wasm");

  const relayer = Keypair.random(), admin = Keypair.random(), vendorKey = Keypair.random();
  const vendor = vendorKey.publicKey();
  const asset = new Asset("BILL", admin.publicKey());
  const token = asset.contractId(Networks.TESTNET);
  console.log({ guard: guard.id, relayer: relayer.publicKey(), admin: admin.publicKey(), vendor, token, v1, v2 });
  await friendbot(relayer.publicKey());
  const funding = new TransactionBuilder(await net.server.getAccount(relayer.publicKey()), {
    fee: "1000", networkPassphrase: Networks.TESTNET,
  })
    .addOperation(Operation.createAccount({ destination: admin.publicKey(), startingBalance: "100" }))
    .addOperation(Operation.createAccount({ destination: vendor, startingBalance: "10" }))
    .addOperation(Operation.changeTrust({ asset, source: vendor }))
    .setTimeout(180).build();
  funding.sign(relayer, vendorKey);
  await submit("funding", funding);

  for (const wasm of [first, second]) {
    const uploaded = await setupTx("upload", admin, Operation.uploadContractWasm({ wasm }));
    assert(uploaded);
    assert.equal(Buffer.from(scValToNative(uploaded)).toString("hex"), sha256(wasm));
  }

  async function deploy(label: string, hash: string, constructorArgs: xdr.ScVal[]) {
    const result = await setupTx(label, admin, Operation.createCustomContract({
      address: Address.fromString(admin.publicKey()), salt: randomBytes(32),
      wasmHash: Buffer.from(hash, "hex"), constructorArgs,
    }));
    assert(result);
    return Address.fromScVal(result).toString();
  }
  const target = await deploy("invoice", v1, [addr(admin.publicKey())]);
  const verifier = await deploy("verifier", oz.verifier, []);
  const owner = Keypair.random();
  const signer = ed25519Signer(verifier, owner);
  const account = await deploy("account", oz.account, [
    xdr.ScVal.scvString("finance"), xdr.ScVal.scvVec([signerScVal(signer)]), xdr.ScVal.scvMap([]),
  ]);
  console.log({ target, verifier, account, approver: owner.publicKey() });
  await setupTx("asset", admin, Operation.createStellarAssetContract({ asset }));
  await setupTx("mint", admin, invokeOp(token, "mint", [addr(account), i128(1000n)]));
  assert.equal(await executableOf(net, target), "wasm:" + v1);

  async function upgrade() {
    await setupTx("upgrade", admin, invokeOp(target, "upgrade", [xdr.ScVal.scvBytes(Buffer.from(v2, "hex"))]));
    assert.equal(await executableOf(net, target), "wasm:" + v2);
  }
  return { relayer, signer, upgrade, v1, v2, guard: guard.id, invoice: { account, vendor, target, token } };
}
