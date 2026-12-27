import { createHash } from "node:crypto";
import { Address, Networks, xdr } from "@stellar/stellar-sdk";
import {
  directCall, guardedCall, i128, invokeOp, randomNonce, signOzAuthEntry,
  type OzExternalSigner,
} from "codepin-sdk";

export const addr = (id: string) => Address.fromString(id).toScVal();
export const sha256 = (data: Uint8Array) => createHash("sha256").update(data).digest("hex");

export interface Invoice {
  account: string;
  target: string;
  token: string;
  vendor: string;
  id: number;
  amount: bigint;
}

export interface Review {
  guard: string;
  expectedWasm: string;
}

export function payment(invoice: Invoice, review: Review | "unprotected-control") {
  const { account, target, token, vendor, id, amount } = invoice;
  if (!Number.isInteger(id) || id < 1 || id > 0xffffffff) throw Error("Invalid invoice id");
  if (amount <= 0n || amount > 0x7fffffffffffffffn) throw Error("Invalid asset amount");
  if (vendor === account) throw Error("Self payment");
  const request = {
    account, target, fn: "pay",
    args: [addr(account), xdr.ScVal.scvU32(id), addr(token), addr(vendor), i128(amount)],
    transfers: [{ token, to: vendor, amount }],
  };
  if (review === "unprotected-control") return directCall(request);
  if (!/^[a-f0-9]{64}$/.test(review.expectedWasm)) throw Error("Invalid Wasm hash");
  return guardedCall({ ...request, ...review });
}

// The approver signs only the authorization tree. Its output can cross a queue.
export async function approve(
  invoice: Invoice, review: Review | "unprotected-control",
  signer: OzExternalSigner, expirationLedger: number,
) {
  const call = payment(invoice, review);
  const entry = await signOzAuthEntry({
    account: invoice.account, invocation: call.invocation,
    ruleIds: Array<number>(call.contexts).fill(0), signers: [signer],
    nonce: randomNonce(), expirationLedger, networkPassphrase: Networks.TESTNET,
  });
  return {
    operation: invokeOp(call.contract, call.fn, call.args, [entry]).toXDR("base64"),
    entryHash: sha256(entry.toXDR()), expirationLedger,
  };
}
