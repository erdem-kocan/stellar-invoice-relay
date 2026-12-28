import { settle } from "./settle.js";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { Address, Keypair } from "@stellar/stellar-sdk";
import { net } from "../src/testnet.js";
import { profile, trial } from "./swap.js";
import { dir, journal, keys, setup, network, lookup, type State } from "./network.js";
import { locked, read, save } from "./journal.js";

async function main() {
  const [, , command, optIn] = process.argv;
  assert.equal(optIn, "--disposable-testnet", "Explicit Testnet opt-in required");
  const git = (...args: string[]) => execFileSync("git", ["-C", ".local/codepin", ...args], { encoding: "utf8" }).trim();
  assert.equal(git("rev-parse", "HEAD"), "c18c6f964778a304e6080cd2d037a024a88fb824");
  assert.equal(git("status", "--porcelain", "--untracked-files=no"), "");
  await locked(dir, async () => {
    if (command === "init") {
      assert(!existsSync(journal) && !existsSync(keys), "Trial exists. Use the existing journal.");
      return setup();
    }
    const s: State = read(journal);
    assert.equal(s.orderId, "INV-201");
    const guard = await network();
    assert.equal(guard.id, s.guardV1);
    assert.equal(guard.wasm, s.guardV1Hash);
    for (const attempt of s.attempts.filter(a => a.status === "unknown")) {
      await lookup(attempt);
      save(journal, s);
    }
    assert(s.attempts.some(a => a.step === "mint-BILL" && a.status === "SUCCESS"), "Incomplete setup");
    const local = read(keys);
    const [owner, payer, admin] = [local.owner, local.relayer, local.admin].map(x => Keypair.fromSecret(x));
    assert.equal(payer.publicKey(), s.relayer);
    const p = await profile(s, owner, payer);
    if (command === "hold") {
      const created = s.attempts.find(a => a.step === "pool");
      assert(created?.hash);
      const result = await net.server.getTransaction(created.hash);
      assert(result.status === "SUCCESS" && result.returnValue);
      assert.equal(Address.fromScVal(result.returnValue).toString(), s.pool);
      assert.equal(s.pool === "CDDVXGNRSGTUHMYSPZVHWO3DYOZNDTLHPMZSIKT7VCMVI7Y4B7CEO5AE", false);
      return trial(s, payer, admin, owner, p);
    }
    return settle(command, s, payer, owner);
  });
}

main().catch(e => {
  // Never print RPC request bodies, signed XDR or key material.
  console.error("Stopped", e.name, String(e.message).split("\n")[0].replace(/[\w+/=]{48,}/g, "[redacted]").slice(0, 150));
  process.exitCode = 1;
});
