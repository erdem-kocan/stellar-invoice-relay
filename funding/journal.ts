import type { fundingAction } from "./deployment.js";
import { mkdirSync, readFileSync, renameSync, rmdirSync, writeFileSync } from "node:fs";
import { randomUUID } from "node:crypto";

export type Attempt = {
  step: string;
  status: "unknown" | "SUCCESS" | "FAILED" | "held" | "refused";
  hash: string | null;
  nonce?: string;
  expiry?: number;
  ledger?: number;
  feeStroops?: string;
  action?: ReturnType<typeof fundingAction>;
  entryDigest?: string;
};

export function save(path: string, data: unknown) {
  const tmp = path + "." + randomUUID();
  writeFileSync(tmp, JSON.stringify(data, null, 2) + "\n", { mode: 0o600, flag: "wx", flush: true });
  renameSync(tmp, path);
}

export function read(path: string) {
  return JSON.parse(readFileSync(path, "utf8"));
}

export async function locked<T>(dir: string, run: () => Promise<T>) {
  mkdirSync(dir, { recursive: true, mode: 0o700 });
  const lock = dir + "/lock";
  mkdirSync(lock, { mode: 0o700 });
  try { return await run(); }
  finally { rmdirSync(lock); }
}

export function nextStep(attempts: Attempt[], receipt: number, current: number) {
  if (attempts.some(a => a.status === "unknown")) return "lookup";
  const done = (step: string) => attempts.some(a => a.step === step && a.status === "SUCCESS");
  if (receipt || done("pay")) return receipt === 1 && done("pay") ? "paid" : "investigate";
  if (done("fund")) return "pay";
  const old = attempts.find(a => a.step === "original");
  if (!old || old.status !== "refused" || !old.expiry) return "investigate";
  if (current <= old.expiry) return "wait";
  if (attempts.some(a => a.step === "fund")) return "investigate";
  return "review";
}

export function confirm(actual: string, expected: string) {
  if (!expected || actual !== expected) throw Error("Explicit matching approval required");
}

export function deltas(debit: number, credit: number, max: number, min: number) {
  if (![debit, credit, max, min].every(Number.isSafeInteger)) throw Error("Invalid units");
  if (debit < 0 || debit > max) throw Error("Debit outside limit");
  if (credit < min) throw Error("Credit below minimum");
}
