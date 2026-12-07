# @stellar-wrappers/asset-identity

Stellar asset identity helpers: resolve a token to its Stellar `(code, issuer)` pair,
fetch Horizon account metadata (home domain, auth/clawback flags), and validate
asset identifiers.

Part of the `stellar-wrappers` organization, used by `wrapper-check` and
`venue-context`.

## Install

```bash
pnpm add @stellar-wrappers/asset-identity
```

## Usage

```ts
import { parseAssetId, fetchAccount, toAssetMetadata } from "@stellar-wrappers/asset-identity";

const id = parseAssetId("USDC", "G...issuer...");
if (id) {
  const account = await fetchAccount(id.issuer);
  const meta = toAssetMetadata(id, account);
}
```

## Design notes

- Read-only, server-side. No secrets; errors are redacted.
- Domain types are pure: no `fetch`, no env, no `Date.now()`.
- One bad record never fails a batch: callers handle per-item errors.

## License

MIT
EOF