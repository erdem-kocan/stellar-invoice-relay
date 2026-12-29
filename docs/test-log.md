# Integration evidence

## Stellar Testnet on 2026-12-27 UTC

Run 1 used the published guard, one disposable OZ signer and a separate fee payer. All asset amounts below are BILL base units. The relayer paid XLM fees. The admin issued BILL and controlled upgrades.

| Stage | Ledger | Network status | Fee in stroops | Transaction |
| --- | ---: | --- | ---: | --- |
| funding | 6478197 | SUCCESS | 300 | [b3807a350e](https://stellar.expert/explorer/testnet/tx/b3807a350ed4d0a9f13ace39280cd1250fb3bab133932d8c0875a363489128d0) |
| upload1 | 6478198 | SUCCESS | 2034669 | [0c8d91a85c](https://stellar.expert/explorer/testnet/tx/0c8d91a85cae22ef999ad234bc2056d18f00c8609234b683cd279d97278ad886) |
| upload2 | 6478199 | SUCCESS | 2034669 | [d2b8f13f27](https://stellar.expert/explorer/testnet/tx/d2b8f13f27afd1246818d8b469b5d62ff6df0400b48c065177bedf4f7a77d223) |
| invoice | 6478200 | SUCCESS | 22793 | [111c0c1f17](https://stellar.expert/explorer/testnet/tx/111c0c1f1700eee689c1a9ba842f966fb6cd5575b9c564553586861d719947d4) |
| verifier | 6478201 | SUCCESS | 15761 | [2520295ccf](https://stellar.expert/explorer/testnet/tx/2520295ccf42dd5595dffd1dd4f6df47d183ecdb9074ec3e249839c06ad99798) |
| account | 6478202 | SUCCESS | 110771 | [065ecd14d5](https://stellar.expert/explorer/testnet/tx/065ecd14d5548fd3c8de1d6af18ec9a121dc2db746e8e252963b6ac63b079164) |
| asset | 6478203 | SUCCESS | 54779 | [3e09b2386f](https://stellar.expert/explorer/testnet/tx/3e09b2386fb2c9ab61416d713103e5662427bc27d4fc8c330d4a9bd73c011a70) |
| mint | 6478204 | SUCCESS | 107998 | [651dc20ac2](https://stellar.expert/explorer/testnet/tx/651dc20ac2d4bf8cc3a1529db41a0df0a1033e481797dd8351e6d05bc2e4fa79) |
| v1 | 6478205 | SUCCESS | 220824 | [1b6cf41bb3](https://stellar.expert/explorer/testnet/tx/1b6cf41bb37a39db813f7cf6fa8700b9a4ff954f996927f6698a9740e448eba2) |
| upgrade | 6478207 | SUCCESS | 3842 | [41144e91d3](https://stellar.expert/explorer/testnet/tx/41144e91d3ad0196ae3120a39e48ac8bb4676b92d3f0d823e1d5272cad816c4c) |
| held | 6478208 | FAILED | 13564 | [cb9da5ed28](https://stellar.expert/explorer/testnet/tx/cb9da5ed288a66e37ee10cb88977e1a41dc362372adf7cd13a0dccdb70cdc3ba) |
| direct | 6478209 | SUCCESS | 28330 | [92a73f829e](https://stellar.expert/explorer/testnet/tx/92a73f829e5222f8d19323f38e9be2f0ce09962557881c686bc223290825ff89) |
| reapproved | 6478210 | SUCCESS | 29957 | [83cd0d67d8](https://stellar.expert/explorer/testnet/tx/83cd0d67d8ddc69ceabcb65f2997a1fa2d998a9a062cbefd2d7a93eda4a41262) |

### Public addresses and locally built Wasm SHA-256

```text
guard CCOONP6Z6K5426S4GEERMFEWRZ6JTAIMKC6VAAE65YSPDHRGBEL6YKNS
relayer GCCW5EO4UJANLFKXQTMPR2IKFLKVCG7HCDIXO7NXFAI5A77OR325OHIX
admin GDJAIR5VW6GMVKIHTSSUUJCN7TCLPE64EXZ23MPMLVDW5DUQ5TGLUZU2
vendor GBSXFCZBSWGBEQBWCDMODD2HKZEUH4LZL2QASZ6TYLVUFQ3HWAQXFEH2
token CCBMKNZI6UG2SSQ4S6ZWYHOZJFZ4GYYQ2G7PCCM34XNB7XQNG35LZMB6
v1 9e135afa7428067a528f045866fd6745a14281a29dbb8062e261c9cfc6ac4bf8
v2 0c2354cdfc45869739b77bc6c4d3bf4727ded4de894f3c9872cfd38c8fdb7d95
target CDMHVS4OF2BGBLF5ULKSSQVZCFOCV44RE52FPPEPJKQ4FAQTXAPDTFRO
verifier CAD5E67DIMNS63VDUMKUXHW3KF2JCAZ2S3AKIKQHZVOL465HSO6RNNEI
account CBUUO5WPV2ZYU74DCMA7LSECAHK5HXSM5CG7CWCPBKTPE5PT4TX4TGPB
approver GCWH4N6X4B2FN3VJBLYYA2L47TSTKZPZAP6Y7AXYRJLM6LKXTBXEQ5LG
```

### Signed entries

Each row gives the stage, invoice, last ledger seen immediately before signing and SHA-256 of the signed authorization entry XDR. The relayer submitted the entries later. Signing order is a client observation. Ledger inclusion alone cannot prove when an entry was signed.

```text
v1 101 6478204 85650987ef6e2134ff80e1b4556a7d1a64d1a744de7889230fa4a6d30781d5a2
held 102 6478205 9e7b6ba2cf75734bdee72b103cb4b1ac8572412689d72aa4d6028e245400d44e
direct 103 6478205 912849d6830e6756ecf0a2efe8b259b7adf052ea34608fdbaf9d6b77783b9b7f
reapproved 102 6478209 aff55e54228edc8f937c81dd3e98241442da1a3484a6cf5971d1e94e28cb8edb
```

### Payment outcomes

| After | Payer | Vendor | Receipt 101 | Receipt 102 | Receipt 103 |
| --- | ---: | ---: | ---: | ---: | ---: |
| Mint | 1,000 | 0 | 0 | 0 | 0 |
| Protected 101 on V1 | 875 | 125 | 1 | 0 | 0 |
| Held 102 after upgrade | 875 | 125 | 1 | 0 | 0 |
| Direct control 103 | 625 | 375 | 1 | 0 | 2 |
| Fresh V2 approval for 102 | 375 | 625 | 1 | 2 | 2 |

The client read both token balances and all three receipts via simulation at each checkpoint. Zero means unpaid. Receipt 1 or 2 identifies the code that settled that invoice. Both locally built hashes matched the uploaded bytes. The reported target executable matched V1 before the first payment and V2 after the admin upgrade.

- **Protected 101** transferred 125 with the original reviewed hash.
- **Held 102** authorized 250. The relayer prepared the envelope before the upgrade. Re-preparing the identical operation after the upgrade raised `SimulationError` with `HostError: Error(Contract, #1)`. This read-only attempt has no transaction hash. The demo then deliberately submitted the original prepared envelope. The network charged 13,564 stroops and returned FAILED. Diagnostics showed the verifier returning, then the account returning from `__check_auth`, then `error` with contract code 1 from the published guard. There was no `fn_call` for `pay`. That evidence supports [ExecutableMismatch](https://github.com/karagozemin/CODEPIN/blob/main/ARCHITECTURE.md). An expired entry, a failed account check or an outdated resource footprint would not establish that result.
- **Direct 103** authorized the same amount, vendor, token and target before the upgrade. The relayer prepared this separate entry after the upgrade. V2 returned 2 and recorded receipt 2. It used a different invoice ID, invocation and nonce. This is a functional control, not a fee benchmark.
- **Reapproved 102** used a new signed entry for V2. The same invoice paid exactly once. This controls for a broken replacement contract, a missing trustline and an insolvent payer.

The only submitted failure in the run was the intended rejection. All integration assertions held. Testnet RPC protocol was 30. The table covers every transaction sent by the app. Friendbot funded the relayer separately and the helper did not expose its transaction hash.

### Timing

The workspace clock showed 23:33:44 UTC at the initial environment check and 23:38:07 at the first confirmed protected payment, about **4 minutes 23 seconds**. The demo started at 23:37:16.803 and confirmed that payment after about 50 seconds. The last transaction was confirmed at 23:38:31.960. These are client observations in an AI-assisted session with a preinstalled toolchain and warm system caches. They should not be used to estimate a human developer's setup time.

### Read-only RPC verification

The first `npm run verify` failed locally at the V1 hash comparison. A locally constructed ScVal held a Buffer while RPC deserialization returned Uint8Array with identical bytes. Comparing hex values fixed the checker. A fresh invocation then verified all 13 transaction hashes, ledger numbers, statuses and fees. The four recorded entry digests matched the submitted authorizations. The checker also validated the upgrade argument, invoice terms, returned versions and rejection trace. It does not reconstruct historical balances or independently date signatures.

## Local host on 2026-12-27 UTC

Environment was macOS arm64, Node 24.22.2, npm 11.19.1, TypeScript 7.1.2, Rust 1.95.0, Soroban SDK 28.0.0 and Stellar CLI 27.0.0. The CLI only built Wasm. The TypeScript client submitted transactions.

- An empty npm project installed `codepin-sdk@0.1.1`. A second empty directory reproduced the default dependency path through Stellar SDK 17.4.0 to Axios 1.20.0. npm reported three high-severity entries along that path, with two distinct Axios advisories. This was a dependency report. No exploitability assessment was attempted. With the application's Axios 1.23.0 override, `npm ci` and `npm audit --omit=dev` reported zero known vulnerabilities at run time.
- Early TypeScript checks failed on Buffer-only assumptions and an invalid ScVal accessor in my client. Accepting Uint8Array, converting hashes explicitly and using `scValToNative` resolved them. The initial contract build warned about a deprecated deployer method. Switching to `update_current_contract` removed the warning. The final locked build produced two 1,536-byte artifacts.
- `npm test` compiled the client and passed 4 of 4 offline tests, including the real Ed25519 signature check and changed-version and changed-amount negatives. Repeated after `npm ci` with the same result. No mocked authorizations.
- A clean clone of integration commit `e9da51d` in a separate temporary directory reproduced both Wasm hashes with the installed CLI. It also passed `npm ci`, all four local tests and the 13-transaction RPC check. This was a read-only recheck of the original Testnet run. I did not reinstall the pre-existing compiler or CLI.

## Fleet review

On 2026-12-29 UTC an AI agent ran the requested review against Invoice Relay [cc965d6](https://github.com/erdem-kocan/stellar-invoice-relay/tree/cc965d65b6ceddd4a22e4867a72b662b94d2b15a) and CODEPIN [7c816de](https://github.com/karagozemin/CODEPIN/tree/7c816dee1b357b24346faa88fdda30ee400e3aad). No wallet setup, signing of new Testnet transactions or submissions.

### Local checks and hosted replay

- Invoice Relay passed 4 tests with `npm test` and 12 with `npm run test:funding`. The funding SDK stayed at [c18c6f9](https://github.com/karagozemin/CODEPIN/tree/c18c6f964778a304e6080cd2d037a024a88fb824).
- CODEPIN’s `make verify-fleet` checked the [archived XDR](https://github.com/karagozemin/CODEPIN/blob/7c816dee1b357b24346faa88fdda30ee400e3aad/docs/review/fleet.json) offline. In CODEPIN’s `e2e/`, `APP_URL=https://codepin-app.vercel.app/ FLEET_PAGES=https://karagozemin.github.io/CODEPIN/fleet/ npm run fleet` passed in Chrome at 320, 390, 1024 and 1440 px, including the replay and static fallback.
- With the recorded router and pool hashes, two SAC pins and wallet balances, the pinned SDK’s `compareSwap` flagged only pool 1 in the held route. The direct control and fresh route were consistent. Pools 2–5 were observations outside the signed route.
- Both revisions of `nextAction` returned `hold` for the held receipt. On the same diagnostics, `relayDecision` returned `investigate` with the experimental guard and `review` for version error 4204 with the attested guard. Empty diagnostics still returned `investigate`. The adapter safely stops on an unfamiliar emitter.

To reproduce the local comparison after `npm run setup:funding`, place CODEPIN at the revision above in a sibling directory named `CODEPIN`. Run from Invoice Relay. The guard ID comes from the deployment manifest, independently of the diagnostic events.

```sh
.local/codepin/sdk/node_modules/.bin/tsx --input-type=module <<'JS'
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { compareSwap, relayDecision } from "./.local/codepin/sdk/src/index.ts";
import { nextAction } from "./.local/codepin/sdk/review/invoice.ts";
const read = path => JSON.parse(readFileSync("../CODEPIN/" + path, "utf8"));
const f = read("docs/review/fleet.json");
const { guard } = read("deployments/testnet-v2-attested.json");
assert.equal(f.terms.guard, guard);
for (const step of [f.stale, f.unchanged, f.fresh]) {
  const { approval, receipt, before, after } = step;
  const codes = s => ({
    [approval.router]: s.router.slice(5), [approval.pool]: s.pool.slice(5),
    [approval.input]: "sac", [approval.output]: "sac"
  });
  const result = compareSwap(approval, {
    ledger: receipt.ledger, before: codes(before), after: codes(after),
    start: [before.input, before.output], end: [after.input, after.output]
  });
  console.log(receipt.ledger, result);
  assert.equal(result.status, step === f.stale ? "changed-before" : "consistent");
  assert.deepEqual(result.pre, step === f.stale ? [f.terms.pool] : []);
}
const events = f.stale.receipt.diagnostics;
assert.equal(nextAction("failed", events).kind, "hold");
const experiment = JSON.parse(readFileSync(".local/codepin/deployments/testnet-experiment.json", "utf8"));
assert.notEqual(experiment.guard, guard);
assert.equal(relayDecision("failed", events, "", undefined, experiment.guard).action, "investigate");
assert.equal(relayDecision("failed", [], "", undefined, guard).action, "investigate");
const d = relayDecision("failed", events, "", undefined, guard);
assert.equal(d.emitter, guard);
assert.equal(d.code, 4204);
assert.equal(d.action, "review");
JS
```

### Stellar Testnet, read only

CODEPIN’s `make verify-fleet-live` matched RPC receipts and current identities at ledger 6508918. The app’s current-state check matched all six pools, publisher, guard and router at 6508921. These identity reads do not refresh historical quotes.

| Recorded swap | Ledger | Wallet change in base units |
| --- | ---: | --- |
| [Held H1 on pool 1 after publication](https://stellar.expert/explorer/testnet/tx/3a54fa47c0016a3e704bea631de17a610e047f007e24686e54e61e45a201bfda) | 6504724 | SwapGuard #4204, zero swap movement, 17,820 stroops fee |
| [Separate direct H1 control](https://stellar.expert/explorer/testnet/tx/6fcda2a089ecd37284ca4b17704b236df96a02adcff793054a67f09874db75ac) | 6504726 | −100 IN, +200 OUT |
| [Fresh H2 on pool 1](https://stellar.expert/explorer/testnet/tx/b95194b04288c2ef234fd73d9afd1a5e614825f5b9c3fe7c948e252c50a37be9) | 6504756 | −100 IN, +201 OUT |

Separately, `npm run verify:funding` rechecked 17 existing INV-201 transactions and one vendor transfer. That trial used BILL and its own pool. Fleet’s OUT never funded this invoice.

## Attested invoice adapter

An AI agent integrated [CODEPIN c50e3ae](https://github.com/karagozemin/CODEPIN/commit/c50e3aef7b5bcdeaa729f78c6eaf231a7ee3e864) at the request of the project owner. Invoice Relay commits [1b07ab3](https://github.com/erdem-kocan/stellar-invoice-relay/commit/1b07ab3cd6ef5b39b80905a1d062b5dca6f64c6d) and [d487235](https://github.com/erdem-kocan/stellar-invoice-relay/commit/d487235e747d1de9cfa14e068efa117a51a2da1e) contain the integration and regression checks. We selected the [attested deployment manifest](https://github.com/karagozemin/CODEPIN/blob/c50e3aef7b5bcdeaa729f78c6eaf231a7ee3e864/deployments/testnet-v2-attested.json) and checked its direct Wasm hash through RPC. This exercise did not independently rebuild the guard or verify CI provenance.

### Local host and archived inputs

On 2026-12-29 UTC, Node 24.22.2 ran four V1 tests and 15 funding tests under each deployment. The funding tests include fresh Ed25519 signatures, cross-deployment rejection and restart checks. We decoded the actual archived failure diagnostics with the relay’s Stellar SDK and passed them to the selected adapter.

| Input | Experimental | Attested |
| --- | --- | --- |
| [Fleet failure](https://stellar.expert/explorer/testnet/tx/3a54fa47c0016a3e704bea631de17a610e047f007e24686e54e61e45a201bfda) | hold | owner-review 4204 |
| [Earlier swap failure](https://stellar.expert/explorer/testnet/tx/32b51594ad0861357c3da653a8593db857f240be6fc9a2fefcd3b81132a85f0f) | owner-review 4204 | hold |
| Unknown submission outcome | lookup-receipt | lookup-receipt |
| Missing events or malformed first event | hold | hold |

The two archived failures were submitted by CODEPIN. Neither belongs to INV-202. The hosted MCP check matched three historical receipts and two sample calls. It received no new order data.

### INV-202 on Stellar Testnet

The requester authorized a new disposable setup and a controlled upgrade. The relay used its own directly deployed pool, a new BILL issuer and the same attested SwapGuard address as Fleet. No shared Fleet pool was modified. The test pool permits unrestricted updates and payouts. Only disposable Testnet assets belong here.

The following were **enforcing RPC simulations**. No transaction was sent for any row. Each rejection had the configured SwapGuard as its diagnostic emitter.

| Ledger | Signed order or control, in base units | Adapter outcome |
| --- | --- | --- |
| 6512246 | Debit 100 with cap 99 | owner-review 4206 |
| 6512246 | Output 200 with floor 201 | owner-review 4207 |
| 6512248 | Pool changed during payout | owner-review 4205 |
| 6512249 | Debit 100, cap 100, floor 200 | Returned 200 |
| 6512250 | Same authorization after [pool upgrade](https://stellar.expert/explorer/testnet/tx/5a377239abc881b36de16454e6758d8686c224d2385d1c2f5c06f7d523b90452) | owner-review 4204 |

The new quote was 201. The treasury still held 100 IN and zero BILL, and the invoice receipt was zero. The CLI returned `wait` at expiry ledger 6512261 and `review` at 6512263. The old signature was never submitted.

The [INV-202 evidence](inv-202.json) lists transaction hashes and public trial identifiers. Through the upgrade, the verifier checked 15 submitted transactions, zero vendor transfers and 836,200 stroops in fees. This excludes Friendbot. Simulation results and timing of consent are client observations. RPC alone cannot establish them.

Separately, `npm run check:fleet` retrieved Fleet’s failed receipt at ledger 6504724 and routed its diagnostics as in the table. The attested adapter accepted the fresh authorization at its historical receipt ledger and the experimental adapter rejected that order. Live discovery at 6512286 identified the shared pool, rejected the stale pin set and accepted the replacement pins in an unsigned proposal.

### INV-202 funding receipt

**Funding checkpoint, before payment approval.** On 2026-12-29 UTC the requester authorized only the Testnet swap. The agent checked the replacement pool Wasm `79fc04c8c4949fb99047071ae3ce07adfd010a1f948bf3354e12a198476f69f3` and confirmed the full hash in the CLI. The receiver was the original treasury `CDYIZ44WSNQML5MX7XXPPXQSLYOMYMY63DLLWDUM6CX4Q3XZBCAON2QD`. The signed maximum debit stayed at 100 IN and the minimum credit at 200 BILL. Both the quote and enforcing simulation returned 201 BILL.

The relay observed ledger 6512441 before signing with a fresh nonce and expiry 6512453. The [funding transaction](https://stellar.expert/explorer/testnet/tx/4f7f7b1820e8edd2109893791a513204bdb4709f887e241a5c3c617ad17ba2fd) succeeded at ledger 6512442. The relayer paid 666,706 stroops. Fees across all 16 recorded transactions totaled 1,502,906 stroops, excluding Friendbot.

| Checkpoint, base units | Treasury IN | Treasury BILL | Pool IN | Pool BILL | Vendor BILL | Invoice receipt |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Before signing, 6512440 | 100 | 0 | 0 | 1,000 | 0 | 0 |
| After funding, 6512442 | 0 | 201 | 100 | 799 | 0 | 0 |
| Status recheck, 6512444 | 0 | 201 | 100 | 799 | 0 | 0 |

The RPC verifier checked the submitted envelope, authorization digest, route pins, transfer events and balance changes. It counted zero vendor transfers. The vendor balance and invoice receipt above are separate client reads. The CLI's `pay` status names the next available action. At that checkpoint no vendor payment had been signed or submitted. The [public evidence](inv-202.json) includes the balance snapshots and transaction identifiers.

### INV-202 vendor payment and receipt

**Paid on Stellar Testnet.** The requester separately authorized the 200 BILL payment. On 2026-12-29 UTC the agent ran the payment command against the existing treasury. The original [funding swap](https://stellar.expert/explorer/testnet/tx/4f7f7b1820e8edd2109893791a513204bdb4709f887e241a5c3c617ad17ba2fd) was not repeated.

Before signing, the agent matched the vendor against the [pre-payment record](https://github.com/erdem-kocan/stellar-invoice-relay/blob/9b1ba88fd079d3d8b5dad925e883574afb73d4b1/docs/inv-202.json) and the [account creation and BILL trustline](https://stellar.expert/explorer/testnet/tx/9c9634889e93ba3b3ea3d26612555dd16e1e97c812a47ae5842b2881e04d2037). The [invoice deployment](https://stellar.expert/explorer/testnet/tx/60bd3911ff1b34543853502e3c3ca2338b9bc24f7410c5df93afb731dce9c516) matched the target contract. The journal had no payment attempt or unresolved submission. The first 16 submitted transactions contained zero vendor transfers. The receipt for the treasury and invoice 202 was still zero immediately before signing.

| Evidence | Value |
| --- | --- |
| [Guarded payment](https://stellar.expert/explorer/testnet/tx/711953bc77b4ceda04b0ba7bcf37bccea6d8ee1fb15fba8945393359f2be4218) | SUCCESS at ledger 6512496, relayer fee 38,111 stroops |
| Vendor | `GAI2BJRSDDKQJWQVZCNAHFTZ5YOS4TWVHS36GVSZAHBD2YH6SC7NWRRI` |
| BILL asset contract | `CA2ETH3T2JYTY2EZYAWS3GIRDE5LPHTJV4XYBYE4WQ6WG47GSNXJL4TZ` |
| Invoice contract | `CBOHYKAPC63HULV3WZBCXGRJUV45E7QIH7JYOVI4NM74KXTHHYPRJI3L` |
| Receipt key | `[CDYIZ44WSNQML5MX7XXPPXQSLYOMYMY63DLLWDUM6CX4Q3XZBCAON2QD, 202]` |
| Receipt value | `1`, the invoice contract implementation version |

All token amounts are base units. The relayer paid the network fee in Testnet XLM.

| Checkpoint | Treasury IN | Treasury BILL | Pool IN | Pool BILL | Vendor BILL | Receipt |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Before payment, 6512494 | 0 | 201 | 100 | 799 | 0 | 0 |
| Payment confirmed, 6512496 | 0 | 1 | 100 | 799 | 200 | 1 |
| Keyless status check, 6512498 | 0 | 1 | 100 | 799 | 200 | 1 |

The payment operation created the receipt, reduced the treasury’s BILL balance by 200 and increased the vendor’s trustline by 200. Its transfer event named the same asset and vendor. The [public JSON](inv-202.json) includes the original receipt key and value as base64 XDR under `receipt`. The [verifier](../funding/verify.mjs) compares both against transaction metadata. It counted one funding swap and one vendor transfer across 17 recorded submissions, with 1,541,017 stroops in total fees excluding Friendbot. The receipt version alone cannot establish a payment count.

The disposable key file was absent after settlement. The CLI rechecked the paid state using public identifiers. Both local and published evidence passed RPC verification, including a separate replay through funding only. The earlier INV-201 evidence also passed. The local tests passed again for V1 (4), experimental funding (15) and attested funding (15).

### Reproduce without submitting transactions

From the repository root with Node 22.12+ and npm, run the following. The two test commands use local signatures. The last four commands require retained Testnet records. A missing record is inconclusive.

```sh
npm ci
npm run setup:funding
npm test
npm run test:funding
npm run check:fleet
npm run verify:funding
npm run verify:attested -- --through-fund
npm run verify:attested
```

Setup upgrades the previous clean detached CODEPIN checkout to the [pinned revision](../funding/codepin-revision). A clean second clone also installed both dependency trees and passed the four original tests and both sets of 15 funding tests. An early verifier revision assumed the published INV-201 evidence included private journal nonce fields. The comparison now runs only for `--local`. The public verifier rechecked all 17 INV-201 submissions and one vendor transfer.

### Optional new disposable run

Use a fresh checkout, build the invoice as in the [original setup](../README.md#reproduce), then use the [trial procedure](codepin-v2-review.md#fresh-trial-with-real-testnet-writes) with `npm run fund:attested` in place of `npm run fund`, and `npm run verify:attested -- --local` for a completed trial. This selects INV-202 throughout. The initial setup and held-order commands write to Testnet. Review the full replacement hash after reconciling the previous attempt and waiting for expiry. Approve funding and the vendor transfer separately. Stop on any unknown outcome. Never reuse a journal, delete it to retry or copy disposable keys into the evidence.
