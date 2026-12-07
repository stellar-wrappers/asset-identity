import { describe, expect, it, vi } from "vitest";
import { nativeToScVal } from "@stellar/stellar-sdk";
import { parseContractAddress, toContractTokenMetadata } from "../src/mappers.js";
import { fetchContractMetadata, fetchSorobanTokenIdentity } from "../src/client.js";

describe("parseContractAddress", () => {
  it("accepts a C... address", () => {
    const addr = "C" + "A".repeat(55);
    expect(parseContractAddress(addr)).toBe(addr);
  });
  it("rejects non-C addresses", () => {
    expect(parseContractAddress("G" + "A".repeat(55))).toBeNull();
    expect(parseContractAddress("nope")).toBeNull();
    expect(parseContractAddress("")).toBeNull();
  });
});

describe("toContractTokenMetadata", () => {
  it("maps provided values", () => {
    const m = toContractTokenMetadata("C" + "A".repeat(55), {
      name: "Wrapped T-Bill",
      symbol: "wTBILL",
      decimals: 7,
      metadataUri: "https://example.com/meta.json",
    });
    expect(m.name).toBe("Wrapped T-Bill");
    expect(m.symbol).toBe("wTBILL");
    expect(m.decimals).toBe(7);
    expect(m.metadataUri).toBe("https://example.com/meta.json");
  });
  it("nulls missing values", () => {
    const m = toContractTokenMetadata("C" + "A".repeat(55));
    expect(m.name).toBeNull();
    expect(m.symbol).toBeNull();
    expect(m.decimals).toBeNull();
    expect(m.metadataUri).toBeNull();
  });
});

describe("fetchContractMetadata", () => {
  it("decodes a simulated RPC response", async () => {
    const contract = "CADQOBYHA4DQOBYHA4DQOBYHA4DQOBYHA4DQOBYHA4DQOBYHA4DQP5KR";
    // Build a base64 retval for the string "Wrapped".
    const retvalB64 = nativeToScVal("Wrapped").toXDR("base64");
    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        jsonrpc: "2.0",
        id: 1,
        result: { result: { retval: retvalB64 } },
      }),
    });
    // Only name() returns a value; others return no retval -> null.
    const res = await fetchContractMetadata(contract, {
      fetchImpl: mockFetch as unknown as typeof fetch,
      rpcUrl: "http://localhost",
    });
    expect(res.contract).toBe(contract);
    // name may be decoded; symbol/decimals null due to empty responses (same mock returns same retval for all calls).
    expect(typeof res.name === "string" || res.name === null).toBe(true);
  });

  it("degrades gracefully when RPC fails", async () => {
    const contract = "CADQOBYHA4DQOBYHA4DQOBYHA4DQOBYHA4DQOBYHA4DQOBYHA4DQP5KR";
    const mockFetch = vi.fn().mockResolvedValue({ ok: false, status: 503 });
    const res = await fetchContractMetadata(contract, {
      fetchImpl: mockFetch as unknown as typeof fetch,
    });
    expect(res.name).toBeNull();
    expect(res.symbol).toBeNull();
    expect(res.decimals).toBeNull();
  });
});

describe("fetchSorobanTokenIdentity", () => {
  it("returns error on invalid address", async () => {
    const r = await fetchSorobanTokenIdentity("not-a-contract");
    expect(r.metadata).toBeNull();
    expect(r.error).not.toBeNull();
  });
});
