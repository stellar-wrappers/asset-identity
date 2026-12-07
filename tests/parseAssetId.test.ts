import { describe, expect, it } from "vitest";
import { parseAssetId } from "../src/mappers.js";

describe("parseAssetId", () => {
  it("accepts a well-formed code + issuer", () => {
    const issuer = "G" + "A".repeat(55);
    const result = parseAssetId("USDC", issuer);
    expect(result).toEqual({ code: "USDC", issuer });
  });

  it("rejects empty code", () => {
    expect(parseAssetId("", "G" + "A".repeat(55))).toBeNull();
  });

  it("rejects code longer than 12 chars", () => {
    expect(parseAssetId("A".repeat(13), "G" + "A".repeat(55))).toBeNull();
  });

  it("rejects issuer that is not a G... account", () => {
    expect(parseAssetId("USDC", "not-an-issuer")).toBeNull();
  });
});
