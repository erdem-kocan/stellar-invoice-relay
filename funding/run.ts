import { reconcile, settle } from "./settle.js";
import assert from "node:assert/strict";
import { checkJournal } from "./deployment.js";
import { existsSync, readFileSync, unlinkSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { Address, Keypair } from "@stellar/stellar-sdk";
import { net } from "../src/testnet.js";
import { profile, trial } from "./swap.js";
import { dir, journal, keys, setup, network, lookup, type State } from "./network.js";
import { locked, read, save } from "./journal.js";

async function main() {
  const [, , command, optIn] = process.argv;
  assert.equal(optIn, "--disposable-testnet", "Explicit Testnet opt-in required");
  assert(["init", "hold", "replace", "pay", "status"].includes(command), "Unknown command");
  const git = (...args: string[]) => execFileSync("git", ["-C", ".local/codepin", ...args], { encoding: "utf8" }).trim();
  assert.equal(git("rev-parse", "HEAD"), readFileSync("funding/codepin-revision", "utf8").trim());
  assert.equal(git("status", "--porcelain", "--untracked-files=no"), "");
  await locked(dir, async () => {
    if (command === "init") {
      assert(!existsSync(journal) && !existsSync(keys), "Trial exists. Use the existing journal.");
      return setup();
    }
    const s: State = read(journal);
    checkJournal(s);
    const guard = await network(command === "hold" || command === "replace");
    assert.equal(guard.id, s.guardV1);
    assert.equal(guard.wasm, s.guardV1Hash);
    for (const attempt of s.attempts.filter(a => a.status === "unknown")) {
      await lookup(attempt);
      save(journal, s);
    }
    assert(s.attempts.some(a => a.step === "mint-BILL" && a.status === "SUCCESS"), "Incomplete setup");
    // Status and duplicate calls can reconcile even after disposable keys are retired.
    if (command === "status" || s.attempts.some(a => a.step === "pay" && a.status === "SUCCESS")) {
      const result = await reconcile(s, Keypair.fromPublicKey(s.relayer));
      if (result === "paid" && existsSync(keys)) unlinkSync(keys);
      return;
    }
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
    await settle(command, s, payer, owner);
    if (s.snapshots.paid && existsSync(keys)) unlinkSync(keys);
  });
}

main().catch(e => {
  // Never print RPC request bodies, signed XDR or key material.
  console.error("Stopped", e.name, String(e.message).split("\n")[0].replace(/[\w+/=]{48,}/g, "[redacted]").slice(0, 150));
  process.exitCode = 1;
});
