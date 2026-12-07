import type { SorobanTokenId, StellarAssetId } from "./types.js";

export type LinkAsset = StellarAssetId | SorobanTokenId | string;

function isContract(input: LinkAsset): input is SorobanTokenId | string {
  if (typeof input === "string") return /^C[A-Z2-7]{55}$/.test(input);
  return "contract" in input && typeof (input as SorobanTokenId).contract === "string";
}

function contractAddress(input: LinkAsset): string {
  if (typeof input === "string") return input;
  return (input as SorobanTokenId).contract;
}

function classicParts(input: StellarAssetId): { code: string; issuer: string } {
  return { code: input.code, issuer: input.issuer };
}

export function stellarExpertUrl(asset: LinkAsset): string {
  if (isContract(asset)) {
    return `https://stellar.expert/explorer/public/contract/${contractAddress(asset)}`;
  }
  const { code, issuer } = classicParts(asset as StellarAssetId);
  return `https://stellar.expert/explorer/public/asset/${code}-${issuer}`;
}

export function stellarXUrl(asset: LinkAsset): string {
  if (isContract(asset)) {
    return `https://stellarx.com/contract/${contractAddress(asset)}`;
  }
  const { code, issuer } = classicParts(asset as StellarAssetId);
  return `https://stellarx.com/markets/${code}:${issuer}`;
}

export function lobstrUrl(asset: LinkAsset): string {
  if (isContract(asset)) {
    return `https://lobstr.co/contract/${contractAddress(asset)}`;
  }
  const { code, issuer } = classicParts(asset as StellarAssetId);
  return `https://lobstr.co/trade/${code}:${issuer}`;
}
