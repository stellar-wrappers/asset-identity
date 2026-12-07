# @stellar-wrappers/asset-identity

[![CI](https://github.com/stellar-wrappers/asset-identity/actions/workflows/ci.yml/badge.svg)](https://github.com/stellar-wrappers/asset-identity/actions/workflows/ci.yml)
[![Scorecard](https://github.com/stellar-wrappers/asset-identity/actions/workflows/scorecard.yml/badge.svg)](https://github.com/stellar-wrappers/asset-identity/actions/workflows/scorecard.yml)

Stellar asset identity helpers: resolve a token to its Stellar `(code, issuer)` pair
(classic assets) or `C...` contract address (Soroban SEP-41/SEP-57 tokens), fetch
Horizon account metadata (home domain, auth/clawback flags, trustline count), and
validate asset identifiers.

Part of the `stellar-wrappers` organization, consumed by `wrapper-check` and
`venue-context`. Pure TypeScript library, zero runtime dependencies beyond
`@stellar/stellar-sdk` (Soroban reads).

## Overview

On Stellar, an asset is uniquely identified by `(code, issuer)` — the same code
can be issued by many anchors, which is exactly the "wrapper" phenomenon this
ecosystem tracks. `asset-identity` is the read-only identity layer:

- **Classic assets** (`G...` issuers): `parseAssetId`, `fetchAssetIdentity`, `AssetMetadata`.
- **Soroban contract tokens** (`C...` addresses, SEP-41/SEP-57): `parseContractAddress`,
  `fetchContractMetadata`, `fetchSorobanTokenIdentity`, `ContractTokenMetadata`.
- **HTTP clients** with timeout, redacted errors, and exponential-backoff retry on
  `429`/`5xx`.
- **Pure mappers** with no `fetch`, no env, no `Date.now()`.

Venue/DEX data is **context only** (decision D10) and lives in `venue-context`.

## Install

```bash
pnpm add @stellar-wrappers/asset-identity
```

Requires Node.js >= 22.

## Usage

Classic asset:

```ts
import { parseAssetId, fetchAccount, toAssetMetadata } from "@stellar-wrappers/asset-identity";

const id = parseAssetId("USDC", "G...issuer...");
if (id) {
  const account = await fetchAccount(id.issuer);
  const meta = toAssetMetadata(id, account);
  console.log(meta.homeDomain, meta.numAccounts, meta.clawbackEnabled);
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

Custom Horizon / RPC endpoints and retry policy:

```ts
const account = await fetchAccount("G...", {
  baseUrl: "https://horizon-testnet.stellar.org",
  retry: { maxRetries: 5, baseDelayMs: 100, timeoutMs: 15_000 },
});

const meta = await fetchContractMetadata("C...", {
  rpcUrl: "https://soroban-rpc.stellar.org",
  retry: { baseDelayMs: 250 },
});
```

## API reference

| Export | Kind | Description |
|---|---|---|
| `parseAssetId(code, issuer)` | function | Validate a classic `(code, issuer)` pair. |
| `parseContractAddress(address)` | function | Validate a `C...` Soroban contract address. |
| `classifyAssetIdentifier(input)` | function | Classify a raw string as `classic-issuer` / `contract` / `unknown`. |
| `fetchAccount(id, opts?)` | async | Horizon account metadata. |
| `fetchAssetIdentity(code, issuer, opts?)` | async | Classic asset metadata end-to-end. |
| `fetchContractMetadata(contract, opts?)` | async | SEP-41/57 metadata via Soroban RPC. |
| `fetchSorobanTokenIdentity(contract, opts?)` | async | Contract identity with graceful error result. |
| `toAssetMetadata(id, account)` | function | Pure mapper: Horizon account → `AssetMetadata`. |
| `toContractTokenMetadata(contract, values)` | function | Pure mapper: decoded values → `ContractTokenMetadata`. |
| `HorizonError`, `SorobanError` | class | Typed errors (with optional `status`). |
| `StellarAssetId`, `SorobanTokenId`, `AssetIdentity` | type | Identity types. |
| `AssetMetadata`, `ContractTokenMetadata` | type | Metadata types. |
| `HorizonClientOptions`, `SorobanClientOptions`, `RetryOptions` | type | Client options. |
| `stellarExpertUrl`, `stellarXUrl`, `lobstrUrl` | function | Explorer deep links (classic + contract). |
| `resolveAssetsBatch`, `resolveContractsBatch` | function | Batch resolution with bounded concurrency. |

## Design notes

- **Read-only, server-side.** No secrets; errors are redacted (`secret=`, `token=`,
  `key=`, `password=` → `[redacted]`).
- **Pure domain types.** No `fetch`, no env, no `Date.now()` in mappers; time and config
  are injected via options.
- **Retry/rate-limit.** Exponential backoff on `429`/`5xx`; non-retryable statuses fail
  immediately. Configurable per call.
- **Graceful degradation.** Contract reads return `null` fields on missing methods or
  unavailable RPC instead of throwing; `fetchSorobanTokenIdentity` returns an
  `{ error }` result.
- **One bad record never fails a batch** (see issue M1 for the batch helper).
- **No magic numbers** in domain code; thresholds live in config.

## Testing

```bash
pnpm install
pnpm typecheck     # tsc --noEmit
pnpm test          # vitest
pnpm build         # tsc
pnpm lint          # eslint
```

Tests use mocked `fetchImpl`; no network or secrets required. Run the full gate before
declaring a change done:

```bash
pnpm lint && pnpm typecheck && pnpm test && pnpm build
```

## CI

`.github/workflows/ci.yml` runs typecheck, tests, and build on every push and pull
request. Actions are currently tag-pinned; SHA-pinning is tracked as issue T4.

## Layout

```
src/
  types.ts      domain types (classic + Soroban, retry options)
  mappers.ts    pure mappers and parsers
  client.ts     Horizon + Soroban RPC HTTP clients
  index.ts      public entry point
tests/          vitest unit tests (mocked fetch)
docs/           STELLAR.md (asset primer)
```

Docs index: [`docs/STELLAR.md`](docs/STELLAR.md) (Stellar asset primer, D10 boundary,
retry/rate-limit notes).

Organization docs site: <https://stellar-wrappers.github.io/>.

## Rules the code follows

- The browser never calls Horizon/Soroban RPC directly; all access is server-side.
- Wire types stay in `src/lib`-equivalent client code; map to domain types at the boundary.
- No external source for an underlying price (decision D10); venue data is context only.
- Language: "dispersion"/"spread"; never "arbitrage"/"premium"/"discount"/"mispriced".
- No accounts, database, or composite scores (PRD "will not do").

## Disclaimer

Informational only. Not financial advice. Asset identity metadata is derived from
public Horizon/Soroban RPC responses; verify with the issuer before transacting.

## License

MIT
