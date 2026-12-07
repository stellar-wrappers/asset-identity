import { describe, expect, it, vi } from "vitest";
import { fetchAccount, fetchAssetIdentity } from "../src/client.js";
import { toAssetMetadata, parseAssetId } from "../src/mappers.js";

describe("fetchAccount", () => {
  it("returns account metadata", async () => {
    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        id: "GABC",
        home_domain: "example.com",
        subentry_count: 3,
        last_modified_time: "2026-01-01T00:00:00Z",
        flags: { auth_required: true, clawback_enabled: false },
      }),
    });
    const acc = await fetchAccount("GABC", { fetchImpl: mockFetch as unknown as typeof fetch });
    expect(acc.home_domain).toBe("example.com");
    expect(acc.subentry_count).toBe(3);
  });

  it("throws HorizonError on non-ok", async () => {
    const mockFetch = vi.fn().mockResolvedValue({ ok: false, status: 404 });
    await expect(fetchAccount("GNOPE", { fetchImpl: mockFetch as unknown as typeof fetch })).rejects.toThrow();
  });
});

describe("toAssetMetadata", () => {
  it("maps flags and counts", () => {
    const id = parseAssetId("USDC", "G" + "A".repeat(55))!;
    const meta = toAssetMetadata(id, {
      id: "G" + "A".repeat(55),
      home_domain: "anchor.example",
      subentry_count: 7,
      last_modified_time: "2026-02-02T00:00:00Z",
      flags: { auth_required: true, auth_revocable: true, auth_immutable: false, clawback_enabled: true },
    });
    expect(meta.homeDomain).toBe("anchor.example");
    expect(meta.numAccounts).toBe(7);
    expect(meta.lastModified).toBe("2026-02-02T00:00:00Z");
    expect(meta.authRequired).toBe(true);
    expect(meta.clawbackEnabled).toBe(true);
  });
});

describe("fetchAssetIdentity", () => {
  it("end-to-end maps account to metadata", async () => {
    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        id: "G" + "A".repeat(55),
        home_domain: "anchor.example",
        subentry_count: 2,
        last_modified_time: "2026-03-03T00:00:00Z",
        flags: {},
      }),
    });
    const meta = await fetchAssetIdentity("USDC", "G" + "A".repeat(55), { fetchImpl: mockFetch as unknown as typeof fetch });
    expect(meta.id.code).toBe("USDC");
    expect(meta.homeDomain).toBe("anchor.example");
    expect(meta.numAccounts).toBe(2);
  });

  it("rejects invalid asset id", async () => {
    await expect(fetchAssetIdentity("TOOLONGCODETOOLONG", "G" + "A".repeat(55))).rejects.toThrow();
  });
});
