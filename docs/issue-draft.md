# Draft — Clean codepin-sdk 0.1.1 install resolves an Axios version flagged by npm audit

Unsubmitted. This comes from an AI-assisted Testnet integration evaluation requested by an acquaintance of the CODEPIN repository owner.

## Reproduction

Use Node 24.22.2 and npm 11.19.1 in a fresh directory with the public npm registry and no dependency overrides.

```sh
mkdir codepin-install-check
cd codepin-install-check
npm init -y
npm install codepin-sdk@0.1.1
npm ls axios
npm view @stellar/stellar-sdk@17.4.0 dependencies.axios
npm audit --omit=dev
```

## Observed dependency path

`codepin-sdk@0.1.1 → @stellar/stellar-sdk@17.4.0 → axios@1.20.0`

npm attributed [GHSA-6746-99mh-37fc](https://github.com/advisories/GHSA-6746-99mh-37fc) and [GHSA-26pv-57r2-4g6r](https://github.com/advisories/GHSA-26pv-57r2-4g6r) to Axios. See the [dated install record](test-log.md#local-host-on-2026-12-27-utc). Advisory data can change. Reports propagated to parent packages are not additional distinct advisories. I have no evidence that either affected path is reachable through CODEPIN.

## Requested change

Please track the upstream Stellar SDK pin and test a release resolving an unaffected Axios version when available. In the meantime, document whether a consumer-side override is supported and how to verify compatibility. I used an npm root override of Axios 1.23.0 for the invoice experiment. That narrow run cannot establish general compatibility or safety.
