// Stellar asset identity types.
// A Stellar asset is uniquely identified by (code, issuer). The same code can be
// issued by many anchors, which is exactly the "wrapper" phenomenon we track.
//
// Two identity families are supported:
//   - Classic assets: (code, issuer) where issuer is a G... account.
//   - Soroban contract tokens: a single C... contract address (SEP-41 / SEP-57).

export interface StellarAssetId {
  code: string;
  issuer: string; // G... account
}

export interface SorobanTokenId {
  contract: string; // C... contract address
}

export type AssetIdentity =
  | { kind: "classic"; id: StellarAssetId }
  | { kind: "contract"; id: SorobanTokenId };

export interface AssetMetadata {
  id: StellarAssetId;
  homeDomain: string | null;
  name: string | null;
  // Trustline / anchor flags surfaced by Horizon.
  authRequired: boolean;
  authRevocable: boolean;
  authImmutable: boolean;
  clawbackEnabled: boolean;
  numAccounts: number;
  // ISO timestamp of the last ledger modification, when available.
  lastModified: string | null;
}

export interface ContractTokenMetadata {
  contract: string; // C... contract address
  name: string | null;
  symbol: string | null;
  decimals: number | null;
  // SEP-57 metadata URI (token metadata off-chain), when exposed by the contract.
  metadataUri: string | null;
}

export interface MappingResult {
  asset: StellarAssetId;
  metadata: AssetMetadata | null;
  // Non-null when the mapping or lookup failed; the caller degrades gracefully.
  error: string | null;
}

export interface ContractMappingResult {
  contract: string;
  metadata: ContractTokenMetadata | null;
  error: string | null;
}

export interface HorizonAccount {
  id: string;
  account_id?: string;
  home_domain?: string;
  subentry_count?: number;
  last_modified_time?: string;
  flags?: {
    auth_required?: boolean;
    auth_revocable?: boolean;
    auth_immutable?: boolean;
    clawback_enabled?: boolean;
  };
}

// Retry / rate-limit policy options shared by the HTTP clients.
export interface RetryOptions {
  maxRetries?: number; // default 3
  baseDelayMs?: number; // default 250
  timeoutMs?: number; // default 10_000
  // Predicate deciding whether a response status should be retried.
  retryOnStatus?: (status: number) => boolean;
}

export interface HorizonClientOptions {
  baseUrl?: string;
  fetchImpl?: typeof fetch;
  retry?: RetryOptions;
}

export interface SorobanClientOptions {
  rpcUrl?: string;
  networkPassphrase?: string;
  fetchImpl?: typeof fetch;
  retry?: RetryOptions;
}
