import { Keypair, xdr } from "@stellar/stellar-sdk";
import { Net } from "codepin-sdk";
import type { approve } from "./approval.js";

// Only accepts jobs from the in-process approver. No public relay endpoint.
export async function prepareRelay(
  net: Net, relayer: Keypair, job: Awaited<ReturnType<typeof approve>>,
) {
  if (await net.latestLedger() >= job.expirationLedger) throw Error("Expired approval");
  const op = xdr.Operation.fromXDR(job.operation, "base64");
  return (await net.prepare(relayer, op, "enforce")).tx;
}
