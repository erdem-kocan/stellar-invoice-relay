# Stellar Invoice Relay

A finance signer approves a vendor invoice against a specific Soroban Wasm build. A separate relayer pays the network fee. What happens if the operator upgrades the invoice contract before submission?

This command-line application uses [codepin-sdk](https://www.npmjs.com/package/codepin-sdk) from npm and a small [invoice contract](contract/src/lib.rs) built here. It runs only on Stellar Testnet. It requires no CODEPIN checkout, browser wallet, API key or stored identity.

**Disclosure** — An acquaintance of CODEPIN's repository owner requested this AI-assisted external integration evaluation. It is a disposable experiment. It makes no claim of production adoption, independent security auditing, customer use or endorsement.

[Transaction log and balances](docs/test-log.md) · [Developer review](docs/review.md) · [Unsubmitted dependency issue](docs/issue-draft.md)

## Reproduce

Use a POSIX shell and Node.js 22.12 or newer with npm. With this repository as the working directory, run the offline checks and optionally query the recorded transactions.

```sh
npm ci
npm test
npm run verify
```

The verifier uses public Testnet RPC and reads the transaction and digest tables in [the log](docs/test-log.md). Historical data can expire. A missing record makes verification inconclusive. You can still run a new experiment while the public deployments are available.

For a fresh run, install [rustup](https://rustup.rs/) and [Stellar CLI](https://developers.stellar.org/docs/tools/cli). The following versions match the build environment. If you already have the CLI, check its version before installing another copy.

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
