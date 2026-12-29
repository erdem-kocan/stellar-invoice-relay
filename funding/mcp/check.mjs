import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";

// Never accept a user-supplied entry, journal or endpoint.
const revision = readFileSync("funding/codepin-revision", "utf8").trim();
function published(name) {
  return JSON.parse(execFileSync("git", [
    "-C", ".local/codepin", "show", revision + ":docs/review/" + name + ".json",
  ], { encoding: "utf8" }));
}
const summary = published("v2");
const sample = published("client")["tools/call"];
const entry = published("swaps").find(row => row.case === "exact").entry;
const client = new Client({ name: "invoice-relay-archive-check", version: "1.0.0" });
async function call(name, args) {
  const result = await client.callTool({ name, arguments: args });
  assert(!result.isError && result.content[0].type === "text", name);
  return JSON.parse(result.content[0].text);
}
try {
  const url = new URL("https://codepin-mcp.niftyhome64.chatgpt.site/api/mcp");
  await client.connect(new StreamableHTTPClientTransport(url));
  const names = (await client.listTools()).tools.map(t => t.name);
  console.log("Initialized", names);
  for (const name of published("client")["tools/list"]) assert(names.includes(name));
  for (const key of ["exact", "before", "fresh"]) {
    const row = await call("explain_record", { id: "testnet_" + key });
    assert.deepEqual(row.receipt, summary.receipts[key]);
    for (const name of ["guard", "router", "routerHash", "pool"]) assert.equal(row[name], summary[name]);
    assert.equal(row.approvedPoolHash, key === "fresh" ? summary.replacementHash : summary.originalHash);
    assert.equal(row.poolHashAtCall, key === "exact" ? summary.originalHash : summary.replacementHash);
    console.log(key, row.receipt.hash, row.receipt.ledger, row.receipt.status, row.receipt.wallet);
  }
  const comparison = await call("compare_swap", sample.args);
  const decoded = await call("inspect_approval", { entry });
  assert.deepEqual(comparison, sample.diff);
  assert.deepEqual(decoded.approval, sample.decoded.approval);
  console.log("Public samples", comparison.status, decoded.approval.maxDebit, decoded.approval.minCredit);
} finally {
  await client.close();
}
