import { describe, expect, it } from "vitest";
import { stellarExpertUrl, stellarXUrl, lobstrUrl } from "../src/links.js";

const issuer = "G" + "A".repeat(55);
const contract = "C" + "A".repeat(55);

describe("stellarExpertUrl", () => {
  it("classic asset", () => {
    expect(stellarExpertUrl({ code: "USDC", issuer })).toBe(
      `https://stellar.expert/explorer/public/asset/USDC-${issuer}`,
    );
  });
  it("contract", () => {
    expect(stellarExpertUrl(contract)).toBe(
      `https://stellar.expert/explorer/public/contract/${contract}`,
    );
  });
});

describe("stellarXUrl", () => {
  it("classic asset", () => {
    expect(stellarXUrl({ code: "USDC", issuer })).toContain("stellarx.com/markets/USDC:");
  });
  it("contract", () => {
    expect(stellarXUrl({ contract })).toContain("stellarx.com/contract/");
  });
});

describe("lobstrUrl", () => {
  it("classic asset", () => {
    expect(lobstrUrl({ code: "USDC", issuer })).toContain("lobstr.co/trade/USDC:");
  });
  it("contract", () => {
    expect(lobstrUrl({ contract })).toContain("lobstr.co/contract/");
  });
});
