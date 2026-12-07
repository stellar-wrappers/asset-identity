import type { AssetMetadata, HorizonAccount, StellarAssetId } from "./types.js";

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
    numAccounts: 0,
    lastModified: null,
  };
}

export function parseAssetId(code: string, issuer: string): StellarAssetId | null {
  // Stellar asset codes are 1-12 chars; issuers are 56-char G... accounts.
  if (!code || code.length > 12) return null;
  if (!/^G[A-Z2-7]{55}$/.test(issuer)) return null;
  return { code, issuer };
}
