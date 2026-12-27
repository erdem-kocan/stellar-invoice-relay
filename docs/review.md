# Would I use CODEPIN for an invoice queue?

**For an OpenZeppelin smart account on Testnet, yes, with an explicit review step.** The useful boundary is the delay between finance signing a specific invoice and a relayer spending fees to submit it. An upgrade during that interval should send the invoice back to finance. The operator can change code independently of the signer. A versioned receipt makes that distinction observable without simulating theft.

An acquaintance of the CODEPIN repository owner requested this AI-assisted external integration evaluation. It covers a standalone prototype. No production adoption, customer integration, endorsement or independent security audit is implied.

## Scope and observed results

I checked existing Stellar projects for a natural fit. The native payment flow I found uses a signed transaction with payment and data operations. Other integrations use wallet-specific signing or an older Stellar SDK. I found no clear existing queue combining an OZ signer with a third-party upgradeable payment target. A forced migration would conflate wallet changes with evaluating the guard. I used a separate repo and no CODEPIN source checkout or internal imports.

The [payment outcomes](test-log.md#payment-outcomes) compare the original guarded payment, rejection, direct control and fresh approval. The [time to the first confirmed payment](test-log.md#timing) includes documentation review and construction of a new contract. [Local checks and install observations](test-log.md#local-host-on-2026-12-27-utc) include failures during development.

The practical distinction is between a rejected simulation, which the relayer can handle cheaply, and a submitted failure, which costs the relayer a fee. The guard fits the approval requirement. The direct control is a reason to constrain the wallet's available signing paths if every payment must be protected.

## Developer experience

- **Install.** I started with `npm install codepin-sdk` in an empty project, declared Stellar SDK 17.4.0 directly because my code imports it, and locked both. The package's ESM entry point and declarations were usable. The [transitive dependency warning](issue-draft.md) is worth resolving upstream. The override here is a consumer decision outside the SDK's pinned dependency set.
- **Documentation.** The [npm README](https://www.npmjs.com/package/codepin-sdk) explains the approval tree and the [public walkthrough](https://karagozemin.github.io/CODEPIN/) explains the threat. I needed the [quickstart](https://github.com/karagozemin/CODEPIN/blob/main/examples/quickstart/quickstart.mjs) to find the public OZ Wasm references and constructor shape. The [architecture](https://github.com/karagozemin/CODEPIN/blob/main/ARCHITECTURE.md) was more useful for interpreting errors. I did not exercise the [browser passkey demo](https://codepin-app.vercel.app/).
- **API.** Separating `guardedCall`, `signOzAuthEntry` and `Net.prepare` lets an application pass an opaque signed operation to a fee payer. `liveDeployment` provides a useful startup check. The caller must predict the transfer tree. Here the nested recipient is the vendor, unlike a router that pulls funds into itself. Repeating the default rule ID is specific to this account.
- **Friction.** The raw diagnostic events require XDR decoding. Finding contract error 1 alone is ambiguous. The application needs to identify the emitter, check account authorization and distinguish simulation from submission. The different JavaScript byte containers in my checker were a client integration mistake. I found no evidence of a guard defect in this scenario.

## Priorities before wider use

1. Publish a typed rejection classifier with tests for emitter identity, authorization failure and footprint errors. A queue needs a reliable choice between requesting a new approval, retrying infrastructure and escalating an unexplained failure.
2. Document a supported OZ bootstrap path, including verifier and account versions, deployment expiry and recovery after Testnet resets. Show a transfer to a third party and how to inspect a serialized approval before sponsorship.
3. Document the dependency update policy, independent artifact verification and the limits of per-call signing. A production review would also need wallet policy enforcement, key isolation, fee and sequence management, and evidence for the target code's provenance.

Only one signer and a short hold were exercised. The process controls all roles using different keys. The test says nothing about mainnet readiness, long queues, arbitrary nested calls, malicious dependencies, passkeys, session pins or multisig thresholds.
