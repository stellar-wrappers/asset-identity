import { describe, expect, it, vi } from "vitest";
import { resolveAssetsBatch, resolveContractsBatch } from "../src/batch.js";

describe("resolveAssetsBatch", () => {
  it("resolves all and surfaces errors per item", async () => {
    const mockFetch = vi
      .fn()
      .mockResolvedValueOnce({ ok: true, json: async () => ({ home_domain: "a.com", subentry_count: 1, flags: {} }) })
      .mockResolvedValueOnce({ ok: false, status: 404 });
    const issuer = "G" + "A".repeat(55);
    const res = await resolveAssetsBatch(
      [{ code: "USDC", issuer }, { code: "BAD", issuer }],
      { fetchImpl: mockFetch as unknown as typeof fetch, concurrency: 2 },
    );
    expect(res).toHaveLength(2);
    expect(res[0].error).toBeNull();
    expect(res[0].metadata?.homeDomain).toBe("a.com");
    expect(res[1].error).not.toBeNull();
    expect(res[1].metadata).toBeNull();
  });
});

describe("resolveContractsBatch", () => {
  it("returns one result per contract", async () => {
    const contract = "C" + "A".repeat(55);
    const mockFetch = vi.fn().mockResolvedValue({ ok: false, status: 503 });
    const res = await resolveContractsBatch([contract], { fetchImpl: mockFetch as unknown as typeof fetch });
    expect(res).toHaveLength(1);
    expect(res[0].contract).toBe(contract);
    expect(res[0].metadata?.name).toBeNull();
  });
});
