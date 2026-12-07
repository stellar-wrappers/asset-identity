# @stellar-wrappers/asset-identity

Stellar asset identity helpers: resolve a token to its Stellar `(code, issuer)`
pair (classic assets) or `C...` contract address (Soroban SEP-41/57 tokens),
fetch Horizon account metadata (home domain, auth/clawback flags), and validate
asset identifiers.

Part of the `stellar-wrappers` organization, used by `wrapper-check` and
`venue-context`.

## Install

```bash
pnpm add @stellar-wrappers/asset-identity
```

## Usage

Classic asset:

```ts
import { parseAssetId, fetchAccount, toAssetMetadata } from "@stellar-wrappers/asset-identity";

const id = parseAssetId("USDC", "G...issuer...");
if (id) {
  const account = await fetchAccount(id.issuer);
  const meta = toAssetMetadata(id, account);
}
```

Soroban contract token:

```ts
import { parseContractAddress, fetchContractMetadata } from "@stellar-wrappers/asset-identity";

const contract = parseContractAddress("C...contract...");
if (contract) {
  const meta = await fetchContractMetadata(contract);
  // meta.name, meta.symbol, meta.decimals, meta.metadataUri (null on miss)
}
```

## Design notes

- Read-only, server-side. No secrets; errors are redacted.
- Domain types are pure: no `fetch`, no env, no `Date.now()`.
- Retry/rate-limit: exponential backoff on `429`/`5xx` (configurable via
  `retry` option); non-retryable statuses fail immediately.
- One bad record never fails a batch: callers handle per-item errors.
- Contract reads degrade gracefully: missing methods / unavailable RPC yield
  `null` fields instead of throwing.

## Docs

See `docs/STELLAR.md` for the Stellar asset primer.

## License

MIT