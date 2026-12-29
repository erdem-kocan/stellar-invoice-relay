import assert from "node:assert/strict";
import experimental from "../.local/codepin/deployments/testnet-experiment.json" with { type: "json" };
import attested from "../.local/codepin/deployments/testnet-v2-attested.json" with { type: "json" };
import { createInvoiceAdapter } from "../.local/codepin/sdk/review/invoice.js";

// Local operator choice only. Never pick a guard from an event, invoice or journal.
export function configure(name: string) {
  assert(name === "experimental" || name === "attested", "Unknown funding deployment");
  const manifest = name === "attested" ? attested : experimental;
  const invoiceId = name === "attested" ? 202 : 201;
  const orderId = name === "attested" ? "INV-202" : "INV-201";
  const adapter = createInvoiceAdapter(name);
  return { name, manifest, invoiceId, orderId, adapter } as const;
}

export const route = configure(process.env.RELAY_DEPLOYMENT ?? "experimental");

export function checkJournal(s: { orderId: string; swapGuard?: string }) {
  assert.equal(s.orderId, route.orderId, "Unexpected order");
  // The original INV-201 journal predates the explicit guard field.
  if (route.name === "experimental" && s.swapGuard === undefined) return;
  assert.equal(s.swapGuard, route.manifest.guard, "Unexpected journal guard");
}

// The published Stellar client returns decoded events. Cross the SDK boundary as XDR.
export function fundingAction(stage: "simulation" | "failed" | "unknown",
  events: readonly { toXDR(format: "base64"): string }[] = []) {
  return route.adapter.nextAction(stage, events.map(event => event.toXDR("base64")));
}
