# Can an invoice survive a better quote on different code?

**Yes, for this specific Testnet route.** The treasury started with 100 IN and zero BILL. The old approval stopped at enforcing simulation. After separate confirmation of the replacement hash and expiry of the held entry, the treasury received 201 BILL. The subsequent guarded payment moved 200 of that same BILL to the vendor once. One base unit remained.

CODEPIN's builder requested this follow-up through an acquaintance. An AI agent wrote the extension, operated the CLI, read the records and composed this evaluation. The requester explicitly authorized disposable setup and the held order, selected the full replacement hash with the unchanged terms and separately confirmed the payment including its vendor. The agent entered those responses into the CLI. No other human code review, wallet operation or independent audit is claimed. There are no developer quotes, adoption claims or endorsements.

## Scope and reproducibility

The starting relay was [80aa5e3](https://github.com/erdem-kocan/stellar-invoice-relay/commit/80aa5e33f0d42c164d0e369b6ab21ee31520560d). The pinned [integration guide](https://github.com/karagozemin/CODEPIN/blob/c18c6f964778a304e6080cd2d037a024a88fb824/docs/review/invoice-relay.md), [manifest](https://github.com/karagozemin/CODEPIN/blob/c18c6f964778a304e6080cd2d037a024a88fb824/deployments/testnet-experiment.json) and candidate source use revision `c18c6f964778a304e6080cd2d037a024a88fb824`. Commits [a6b5226](https://github.com/erdem-kocan/stellar-invoice-relay/commit/a6b52269eba5ee3450d13717eb432fe76e04d578) and [6d3a88a](https://github.com/erdem-kocan/stellar-invoice-relay/commit/6d3a88af95e1236fafa3d908ee5a259d0ee91d56) capture setup and settlement code. The [machine-readable evidence](codepin-v2-evidence.json) includes full revisions, tool versions, all 17 submitted hashes with explorer links, fees, public IDs, simulated results and snapshots. Client observations include consent, the order of signing and simulation. The ledger cannot independently prove those events.

Use a fresh checkout of `main` with a POSIX shell, Git, Node 22.12+ and npm. For building the invoice use Rust 1.95.0, wasm32v1-none and Stellar CLI 27.0.0 as in the [relay setup](../README.md#reproduce). The CLI only builds the invoice Wasm. Check the network connection and tool versions before diagnosing SDK failures.

```sh
npm ci
npm test
npm run build
npm run verify
npm run setup:funding
npm run test:funding
npm run verify:funding
npm run check:mcp
```

Setup fetches the pinned revision to an ignored directory, installs exactly its SDK lockfile and builds it. The optional MCP client has its own lockfile. The root npm dependencies remain unchanged. Once installed, the two test commands are offline. Verification uses public Stellar Testnet RPC and can fail on retention or resets. MCP checks only archived examples and is optional. For the separate candidate baseline run these commands after setup.

```sh
(cd .local/codepin/sdk && node --import tsx --test test/validation-review.test.ts)
(cd .local/codepin && make verify-v2)
```

### Fresh trial with real Testnet writes

Use only disposable assets. The original pool fixture permits arbitrary updates and payouts. A fresh instance is created for each isolated trial. Never use the shared demonstration pool or rely on exclusive admin control. The accounts and newly created contract instances are disposable. The fee payer, issuer/upgrade operator, vendor and OZ approver have distinct keys but share a process during setup. Later CLI processes use the same private local state. The operator must control the filesystem and review the candidate code and hashes.

```sh
npm run fund -- init --disposable-testnet
npm run fund -- hold --disposable-testnet
npm run fund -- status --disposable-testnet
# Only after status says review and you have checked both hashes and terms
npm run fund -- replace --disposable-testnet
# Only after status says pay and you have checked the invoice
npm run fund -- pay --disposable-testnet
npm run verify:funding -- --local
```

- `init` requires Friendbot, public RPC, existing guard deployments and candidate Wasm availability. It creates the accounts and route, including a vendor trustline. It mints IN only to the treasury and BILL only to the pool. Both SACs use seven decimals. Every amount below is a base unit.
- `hold` signs controls for simulation, toggles a mid-call fixture on the new pool, restores it, signs the original order and upgrades that pool. It sends no swap. Inspect the unchanged router, pool address, both executable hashes, wallet as owner and receiver, issuer-derived assets, input of 100, maximum debit of 100 and minimum credit of 200. The quote is observational. A 201 quote leaves the signed minimum at 200.
- `status` reads RPC and reconciles local state. If it says wait, run it again after the displayed expiry ledger. A signature remains potentially usable if the old code returns. A replacement does not revoke it. `replace` requires the full new hash in a terminal and rechecks the route before signing a new nonce. It sends only the swap.
- `pay` requires its own terminal confirmation including the full vendor address. Verify the treasury, BILL issuer and SAC, amount, invoice ID, invoice Wasm and V1 guard separately. If funding succeeded but payment failed, reconcile the receipt and funding balances, then use only `pay` for a new payment attempt. Never solve a payment failure with a second swap. A mismatched state stops the flow.
- No command above replays invoice 102. The existing `npm run testnet` is a different historical scenario and is deliberately outside these instructions.

## Results on 28 December 2026 UTC

| Evidence | Observation | Boundary |
| --- | --- | --- |
| New transactions | 17 successful submissions, including one funding and one payment | V4 operation changes and contract events read from RPC |
| Fresh enforcing simulations | Exact 100/200 returned 200. Guard errors 4204 through 4207 attributed individually | Five simulations, no submission IDs or fees |
| Local relay tests | 4 original and 12 new tests passed | Signed orders, scripted consent, failures, locking and restart decisions |
| Earlier relay evidence | 13 recorded transactions rechecked, including the expected failure | Read-only, no expired record observed |
| Candidate baseline | 2 adapter tests passed, 16 records checked by make verify-v2 | Archive checks do not establish fresh ledger inclusion |
| Hosted MCP | Three archived receipts and two public sample calls matched | No fresh invoice data sent |

### Fresh on-ledger actions

| Action | Ledger | Network result | XLM fee in stroops |
| --- | ---: | --- | ---: |
| [Upgrade newly deployed pool](https://stellar.expert/explorer/testnet/tx/8994342dfa5caca2f1ed4572621b1a909a4a087fe1b5bf0d3668e2b3802126e8) | 6491555 | SUCCESS | 3,602 |
| [V2 funding](https://stellar.expert/explorer/testnet/tx/f9423b0939b0a04664574139d59f2f04d01824fbf56768b7f1fe7ae4c36dfa86) | 6491574 | SUCCESS | 649,325 |
| [V1 payment](https://stellar.expert/explorer/testnet/tx/6d4a4d03dfa8499f571e3006cd9b31955f8393bf3bc46397c73c43c43055160d) | 6491585 | SUCCESS | 37,651 |

Funding and payment cost 686,976 stroops combined. All 17 app submissions cost 1,489,965 stroops (0.1489965 XLM) including setup and controls. Friendbot funding is external to this total. Fees are separate from the asset amounts.

| Checkpoint | Treasury IN | Treasury BILL | Pool IN | Pool BILL | Vendor BILL | Receipt for 201 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Before / after refusal | 100 | 0 | 0 | 1,000 | 0 | 0 |
| Funded | 0 | 201 | 100 | 799 | 0 | 0 |
| Paid | 0 | 1 | 100 | 799 | 200 | 1 |

The receipt value 1 is this invoice contract's implementation version. It is distinct from the CODEPIN guard version and from a payment count. The vendor's single transfer, its trustline change from 0 to 200, the treasury's decrease and creation of the receipt together establish one payment in the supplied records. The swap output and vendor transfer both used `CCLJWPIX3BHDPN2C2JZNXGUGLRKAG6U3CHLBRJUIWIW7IIOWER7KLQWA`, issued as BILL by `GDN3VQCRXYEKQZRKWYXX23OOMR4XG6MBJYF577INY6JXAU2ZAY7M6FTZ`. At seven decimals the surplus is 0.0000001 BILL.

### Simulation and authorization

| Ledger | Signed or observed condition | Enforcing simulation |
| ---: | --- | --- |
| 6491551 | Debit 100, cap 99, floor 200 | 4206 |
| 6491551 | Credit 200, floor 201, cap 100 | 4207 |
| 6491552 | Pool changes code during payout | 4205 |
| 6491553 | Debit 100, cap 100, credit 200, floor 200 | Returned 200 |
| 6491555 | Same signed entry after upgrade | 4204 |

All four errors came from the manifest guard `CBCNHNOZ4LNAPUOP5HREKXYCDDXCPQ3UQOWAGKUYIMSPTLW3775IZCTX` in RPC diagnostics. There is no transaction for these simulations. A bare error number would be inconclusive. The pool changed from `bc372e103fc47d293b99483f642d9de5bfd0107e7d6b71fb1674164fdcf3e02e` to `79fc04c8c4949fb99047071ae3ce07adfd010a1f948bf3354e12a198476f69f3`. The router stayed at `c933e56c540e4e5db33ff445905a22388d065ca8021d9c9e10a376b471420615`. The held authorization expired at 6491565. The client observed ledger 6491572 before signing the replacement.

### Limits and developer observations

A second local clone fetched the pinned source from GitHub and repeated npm installation, Wasm builds, offline tests, both RPC verification commands and the MCP check. It did not submit another trial. In that clone the agent set the payment status to unknown in a copy of the public record, removed its ledger, fee and final snapshot and ran `status` without any private keys. RPC returned the successful payment at 6491585. At 6491639 the client observed a paid receipt, 200 in the vendor trustline and one unit in the treasury. This was an injected recovery case. The live run did not encounter an outage.

The original relay bound an invoice tree and paid fees. Funding needed its own trusted order, code selection, nonce, expiration and pending transaction record. The candidate's single-external-Ed25519 adapter checked a real authorization against a locally configured default rule, which we also read from the deployed account. The npm payment path stayed intact. XDR serialization separated the two Stellar SDK installations.

A separate swap fits a treasury that can hold BILL while a payment waits. A business that requires immediate vendor delivery or automatic reversal on failure needs an atomic design. Here an unpaid, funded invoice is an intentional recoverable state. Payment failure and ambiguous outcomes were tested as controlled cases. No natural timeout or failed submitted payment occurred.

The local journal keeps one order under `.local/INV-201`. It writes the expected hash and unknown state before submitting. Reconciliation reads the hash and checks receipt and balances before another signature. A missing RPC record blocks retries. A failed funding attempt requires investigation. A duplicate payment command after settlement returned paid at ledger 6491621 without submitting. The directory lock coordinates cooperating processes in one worktree. After a crash, confirm the process is gone before clearing a stale lock, then reconcile. Never delete the journal to retry. An interrupted deployment may require manual investigation. No cross-device or arbitrary rollback protection is provided.

Disposable seeds live in a separate plaintext file with mode 0600 in an ignored directory with mode 0700 until confirmed settlement. The CLI then unlinks that file. This is local test storage, unsuitable for a shared or production host. No signed envelopes, seed data or private order inputs belong in published evidence.

The [reference walkthrough](https://karagozemin.github.io/CODEPIN/v2/) shows an on-ledger rejection. For a relay the useful stopping point was earlier, during simulation. The adapter examples pass base64 diagnostics for failed transactions. Our simulation provided decoded events, requiring conversion to base64 and an explicit emitter check. A documented simulation example returning the typed decision with emitter and ledger would remove that ambiguity. The candidate lockfile still produced npm warnings. [Issue 1](https://github.com/karagozemin/CODEPIN/issues/1) already covers the dependency maintenance topic. No separate reproducible SDK defect was established.

The official MCP SDK initialized Streamable HTTP and listed three tools. The archived exact, before and fresh responses matched the pinned receipts, ledger numbers, code hashes, fees and deltas. The published comparison returned short-credit and the public exact approval decoded to limits 100 and 200. The hosted service cannot authenticate this fresh run. The read-only verifier instead checks recorded RPC envelopes and ledger changes. It cannot reconstruct private consent, reproduce historical simulations or guarantee future availability.
