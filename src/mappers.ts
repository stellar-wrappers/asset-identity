import type {
  AssetMetadata,
  ContractTokenMetadata,
  HorizonAccount,
  StellarAssetId,
} from "./types.js";

export function toAssetMetadata(
  id: StellarAssetId,
  account: HorizonAccount,
): AssetMetadata {
  const flags = account.flags ?? {};
  return {
    id,
    homeDomain: account.home_domain ?? null,
    name: null,
    authRequired: Boolean(flags.auth_required),
    authRevocable: Boolean(flags.auth_revocable),
    authImmutable: Boolean(flags.auth_immutable),
    clawbackEnabled: Boolean(flags.clawback_enabled),
    numAccounts: account.subentry_count ?? 0,
    lastModified: account.last_modified_time ?? null,
  };
}

export function parseAssetId(code: string, issuer: string): StellarAssetId | null {
  // Stellar asset codes are 1-12 chars; issuers are 56-char G... accounts.
  if (!code || code.length > 12) return null;
  if (!/^G[A-Z2-7]{55}$/.test(issuer)) return null;
  return { code, issuer };
}

export function parseContractAddress(address: string): string | null {
  // Soroban contract addresses are 56-char C... strkeys.
  if (typeof address !== "string") return null;
  if (!/^C[A-Z2-7]{55}$/.test(address)) return null;
  return address;
}

// Pure mapping from a SEP-41/SEP-57 simulation result (already decoded to native
// values) to a ContractTokenMetadata. Decoding happens in the client; this
// function stays side-effect free and null-tolerant.
export function toContractTokenMetadata(
  contract: string,
  values: {
    name?: unknown;
    symbol?: unknown;
    decimals?: unknown;
    metadataUri?: unknown;
  } = {},
): ContractTokenMetadata {
  const name = typeof values.name === "string" ? values.name : null;
  const symbol = typeof values.symbol === "string" ? values.symbol : null;
  const decimals =
    typeof values.decimals === "number" && Number.isFinite(values.decimals)
      ? values.decimals
      : null;
  const metadataUri =
    typeof values.metadataUri === "string" ? values.metadataUri : null;
  return { contract, name, symbol, decimals, metadataUri };
}

// Unified classifier: returns the identity family for a raw identifier string.
export function classifyAssetIdentifier(
  input: string,
): "classic-issuer" | "contract" | "unknown" {
  if (parseContractAddress(input)) return "contract";
  if (/^G[A-Z2-7]{55}$/.test(input)) return "classic-issuer";
  return "unknown";
}
