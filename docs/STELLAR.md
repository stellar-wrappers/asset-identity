# Stellar asset primer

This document explains the Stellar asset model that `asset-identity` is built
around. Read it before touching the identity or mapping code.

## 1. Identity: code + issuer

On Stellar, an asset is uniquely identified by the pair `(code, issuer)`:

- **code** — 1 to 12 ASCII characters (e.g. `USDC`, `EURC`, `yXLM`).
- **issuer** — a 56-character `G...` account that issued the asset.

The same code can be issued by many different issuers. `USDC` issued by Circle
and `USDC` issued by an anchor are *different assets*. This is the "wrapper"
phenomenon: the code is the label, the issuer is the identity.

`asset-identity` exposes `parseAssetId(code, issuer)` to validate this pair and
`fetchAssetIdentity(code, issuer)` to fetch the issuer's Horizon account
metadata (home domain, auth/clawback flags, trustline count, last-modified).

## 2. Trustlines

An account can only hold an asset after it has established a **trustline** to
that asset's issuer. Trustlines are the mechanism by which Stellar prevents
spam assets from polluting every account.

- `numAccounts` in `AssetMetadata` reflects the issuer's subentry count, a
  proxy for how many trustlines/accounts reference the asset.
- A thin or empty order book is normal for long-tail assets.

## 3. Anchors and `stellar.toml`

Anchors are issuers that represent off-chain value (fiat, treasuries, RWAs).
They publish a `stellar.toml` file on their home domain:

```
https://<home_domain>/.well-known/stellar.toml
```

The TOML declares the asset's code, issuer, name, image, and description. The
home domain is surfaced by Horizon on the issuer account (`home_domain`), which
`toAssetMetadata` maps to `homeDomain`.

Verification (fetch + parse + compare against on-chain data) is tracked as a
separate, higher-complexity issue (H3). This library currently exposes the
home domain only.

## 4. Classic vs. contract (Soroban) tokens

Stellar has two token families:

1. **Classic assets** — issued by a `G...` account, transferred via Stellar
   operations, identified by `(code, issuer)`.
2. **Soroban contract tokens** — SEP-41 (token interface) / SEP-57 (metadata)
   contracts deployed on Soroban, identified by a single `C...` contract
   address.

`asset-identity` supports both:

- Classic: `parseAssetId`, `fetchAssetIdentity`, `AssetMetadata`.
- Contract: `parseContractAddress`, `fetchContractMetadata`,
  `fetchSorobanTokenIdentity`, `ContractTokenMetadata`.

Contract metadata (name, symbol, decimals, metadata URI) is read via Soroban
RPC `simulateTransaction` against the contract's SEP-41 methods. Reads degrade
gracefully: a missing method or unavailable RPC yields `null` fields rather
than throwing.

## 5. D10 boundary (important)

Venue/DEX data (order books, AMM pools) is **context only**. It must never be
used as a reference price or as input to a comparison score. See the
`venue-context` package and the Wrapper Check architecture decision D10.

## 6. Error handling and redaction

All HTTP errors are redacted: substrings matching `secret=`, `token=`,
`key=`, `password=` are replaced with `[redacted]`. Clients should never log
raw error messages containing credentials.

## 7. Retry and rate limits

Horizon and Soroban RPC are public and rate-limited. Both clients apply
exponential backoff on `429` and `5xx` responses (configurable via
`retry.baseDelayMs`, `retry.maxRetries`, `retry.timeoutMs`). Non-retryable
statuses (e.g. `404`) fail immediately.

## 8. Further reading

- Stellar asset model: https://developers.stellar.org/docs/tokens/anatomy-of-an-asset
- SEP-41 (Soroban token): https://github.com/stellar/stellar-protocol/blob/master/ecosystem/sep-0041.md
- SEP-57 (token metadata): https://github.com/stellar/stellar-protocol/blob/master/ecosystem/sep-0057.md
- Horizon API: https://developers.stellar.org/api/horizon
