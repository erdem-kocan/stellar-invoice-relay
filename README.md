# Stellar Invoice Relay

A finance signer approves a vendor invoice against a specific Soroban Wasm build. A separate relayer pays the network fee. What happens if the operator upgrades the invoice contract before submission?

This TypeScript application evaluates [CODEPIN](https://github.com/karagozemin/CODEPIN) using [codepin-sdk 0.1.1 from npm](https://www.npmjs.com/package/codepin-sdk) and a small [invoice contract](contract/src/lib.rs) built here. It runs only on Stellar Testnet. The original V1 experiment requires no CODEPIN checkout, browser wallet, API key or stored identity.

**Disclosure** — An acquaintance of CODEPIN's repository owner requested this AI-assisted external integration evaluation. It is a disposable experiment. It makes no claim of production adoption, independent security auditing, customer use or endorsement.

[Original 13 Testnet transactions](docs/test-log.md) · [Balances and receipts](docs/test-log.md#payment-outcomes) · [Developer review](docs/review.md) · [Dependency issue](https://github.com/karagozemin/CODEPIN/issues/1)

## Would Fleet help Invoice Relay?

**Yes, when a signed funding order sits in a queue.** A better quote still needs review if the code behind the pool changed. In the [Fleet demo](https://codepin-app.vercel.app/#/fleet/held), five pools share code but the held order selects just one. A relay should check the pins on each queued route and leave unrelated orders alone.

### Follow-up on guard selection

The [original finding](https://github.com/erdem-kocan/stellar-invoice-relay/blob/45263b1e43a668c91e2918d6edb6504241429c1d/README.md#would-fleet-help-invoice-relay) is resolved for this integration. We now use [CODEPIN’s adapter factory](https://github.com/karagozemin/CODEPIN/blob/c50e3aef7b5bcdeaa729f78c6eaf231a7ee3e864/sdk/review/invoice.ts) in the funding CLI. The two guards have identical Wasm hashes and different addresses. Selecting the address up front lets us route a recognized version error back to finance while keeping an identical error from the other deployment on hold.

| CLI | Invoice | Funding adapter | Local journal directory |
| --- | --- | --- | --- |
| `npm run fund` | INV-201 | Experimental | `.local/INV-201` |
| `npm run fund:attested` | INV-202 | Attested | `.local/INV-202` |

The [deployment selection](funding/deployment.ts) applies to quotes, signed orders, pool replacements and diagnostics. Each command checks the order identity when resuming. An unknown submission still needs a receipt lookup. If the treasury already received BILL, retrying a failed vendor payment must skip the swap.

**What still costs integration time** is explaining a hold. `nextAction` returns the same `hold` for missing diagnostics and an unfamiliar guard. Our [simulation code](funding/swap.ts) also calls `relayDecision` to capture the emitter and reason for the operator. Returning that detail alongside the action would save a second decode. Packaging the adapter with the SDK would also remove the pinned source checkout and separate build.

This requested, AI-operated Testnet exercise uses a disposable single-signer OZ account. It covers funding and a separate V1 payment path. A treasury that requires both to happen atomically needs a different design.

[INV-202 funding receipt and balances](docs/test-log.md#inv-202-funding-receipt) · [Integration checks and reproduction](docs/test-log.md#attested-invoice-adapter) · [Earlier Fleet replay](docs/test-log.md#fleet-review)

## Optional V2 funding for invoice 201

CODEPIN’s builder requested this AI-assisted follow-up through an acquaintance. An AI agent ran the CLI. The requester confirmed the replacement hash and vendor payment separately. The treasury exchanged 100 IN for 201 BILL, paid the vendor 200 BILL through V1 and retained one base unit. These were separate Testnet transactions.

Run these checks from the repository root on `main`. They do not submit transactions. The optional setup fetches CODEPIN at a fixed revision and installs two isolated dependency trees.

```sh
npm ci
npm run setup:funding
npm run test:funding
npm run verify:funding
npm run check:mcp
```

| Source | Result |
| --- | --- |
| New Testnet receipts | [Funding](https://stellar.expert/explorer/testnet/tx/f9423b0939b0a04664574139d59f2f04d01824fbf56768b7f1fe7ae4c36dfa86) and [one payment](https://stellar.expert/explorer/testnet/tx/6d4a4d03dfa8499f571e3006cd9b31955f8393bf3bc46397c73c43c43055160d) verified |
| Enforcing simulations | Exact limits accepted, stale and mid-call changes and both limit violations rejected |
| Offline relay tests | 12 new, 4 original passed |
| CODEPIN archive | 16 records checked, three hosted MCP receipts matched |

See the [trial report and opt-in write commands](docs/codepin-v2-review.md) and [evidence JSON](docs/codepin-v2-evidence.json). The original V1 demo below is a separate scenario. Do not run it to resume invoice 201.

## What we tested in the original relay

We tested one-off guarded payments with one Ed25519 signer on an OpenZeppelin smart account. The signer, fee payer and upgrade administrator used separate keys in one process. The experiment compared a held V1 approval with a separately signed direct payment and a new V2 approval. We checked balances, receipt versions and the source of the rejection. The scope excluded multisig, passkeys, session policies and mainnet.

## Reproduce

Use Git, a POSIX shell and Node.js 22.12 or newer with npm. Start in an empty parent directory.

```sh
git clone https://github.com/erdem-kocan/stellar-invoice-relay.git
cd stellar-invoice-relay
npm ci
npm test
# Optional read-only check against Testnet
npm run verify
```

The verifier uses public Testnet RPC and reads the transaction and digest tables in [the log](docs/test-log.md). Historical data can expire. A missing record makes verification inconclusive. You can still run a new experiment while the public deployments are available.

For a fresh run, install [rustup](https://rustup.rs/) and [Stellar CLI](https://developers.stellar.org/docs/tools/cli). The following versions match the build environment. If you already have the matching CLI, skip the Cargo install and PATH commands. Keep the same working directory.

```sh
rustup toolchain install 1.95.0 --profile minimal --target wasm32v1-none
# If needed, install a matching CLI into an isolated directory.
cargo +1.95.0 install --locked stellar-cli --version 27.0.0 --root "$HOME/.local/stellar-cli-27"
export PATH="$HOME/.local/stellar-cli-27/bin:$PATH"
stellar --version
npm run build
npm run testnet
```

The build uses `stellar contract build --locked` twice. The application hashes the two local outputs in `build/` before uploading them. Inspect the source and rebuild before running. The demo treats these local artifacts as reviewed. It does not verify their provenance.

## What to look for

1. The relayer obtains test XLM from Friendbot and creates the admin and vendor accounts. The vendor signs a BILL trustline. The admin deploys both the invoice contract and an OpenZeppelin account with an external Ed25519 verifier. It issues 1,000 BILL base units to the account.
2. Invoice 101 should transfer 125 units through the guard and record a V1 receipt.
3. The app queues two separate approvals for 250 each. It prepares guarded invoice 102 before the admin upgrades the same address to V2. Invoice 103 is an explicitly unprotected control.
4. The app expects simulation of 102 to fail after the upgrade. It deliberately sends the held envelope once to check the guard's error on chain. **A normal relayer should stop at failed simulation.** Network status FAILED is expected only for this submission. A generic transaction failure cannot satisfy the test.
5. The relayer prepares 103 against V2. A fresh guarded approval of 102 then tests recovery. Each checkpoint asserts the payer balance, vendor balance and all three receipt versions. Any unexpected result exits nonzero.

Each invocation generates new in-memory keys, contract IDs, issuer and transaction hashes. BILL amounts are integers in base units, with seven decimal places per asset unit. V2 changes the receipt version only. No funds are redirected. The program prints public identifiers, hashes and balances. Never supply production credentials.

## Implementation and boundaries

- [Approval](src/approval.ts) builds a guard → pay → transfer tree. The transfer recipient is the vendor. A real signer authorizes all three contexts using the account's default rule. A queue item carries the signed operation as base64 XDR, an entry digest and an expiration ledger.
- [Relay](src/relay.ts) accepts that item and a separate fee key. The signer and relay share a process for this experiment. Jobs are trusted in memory. An exposed service would need independent payload validation, fee limits, durable storage and sequence coordination.
- [Testnet setup](src/testnet.ts) checks the guard via `liveDeployment` and requires two existing OZ Wasm hashes from the [public quickstart](https://github.com/karagozemin/CODEPIN/blob/main/examples/quickstart/quickstart.mjs). There is no fallback to arbitrary live code. After a reset or archival, confirm new published references before retrying. Check Friendbot, the public RPC and network connectivity if setup fails. The program cannot resume with old keys.
- [Scenario](src/demo.ts) uses a 300-ledger authorization window. The prepared envelope also has its own timeout. Run without pausing. A timeout, stale sequence or unavailable diagnostics is insufficient evidence of a code mismatch.
- The pin covers one top-level executable. It does not certify the Wasm, freeze state, cover downstream contracts or forbid direct signatures. The invoice fixture stores a version by payer and invoice ID. It has no full invoice registry, approval workflow, archival management or financial reconciliation.

The lockfile includes an application-level Axios override. See the [dependency draft](docs/issue-draft.md) before reusing it.
