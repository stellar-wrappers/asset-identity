// Stellar asset identity types.
// A Stellar asset is uniquely identified by (code, issuer). The same code can be
// issued by many anchors, which is exactly the "wrapper" phenomenon we track.

export interface StellarAssetId {
  code: string;
  issuer: string; // G... account
}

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

export interface MappingResult {
  asset: StellarAssetId;
  metadata: AssetMetadata | null;
  // Non-null when the mapping or lookup failed; the caller degrades gracefully.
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
