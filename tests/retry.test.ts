import { describe, expect, it, vi } from "vitest";
import { fetchAccount } from "../src/client.js";

describe("fetchAccount retry", () => {
  it("retries on 429 then succeeds", async () => {
    const mockFetch = vi
      .fn()
      .mockResolvedValueOnce({ ok: false, status: 429 })
      .mockResolvedValueOnce({ ok: false, status: 429 })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ id: "GABC", home_domain: "x.com", subentry_count: 1 }),
      });
    const acc = await fetchAccount("GABC", {
      fetchImpl: mockFetch as unknown as typeof fetch,
      retry: { baseDelayMs: 1, maxRetries: 3 },
    });
    expect(acc.home_domain).toBe("x.com");
    expect(mockFetch).toHaveBeenCalledTimes(3);
  });

  it("does not retry on 404", async () => {
    const mockFetch = vi.fn().mockResolvedValue({ ok: false, status: 404 });
    await expect(
      fetchAccount("GNOPE", { fetchImpl: mockFetch as unknown as typeof fetch, retry: { baseDelayMs: 1 } }),
    ).rejects.toThrow();
    expect(mockFetch).toHaveBeenCalledTimes(1);
  });

  it("retries on network error then succeeds", async () => {
    const mockFetch = vi
      .fn()
      .mockRejectedValueOnce(new TypeError("fetch failed"))
      .mockRejectedValueOnce(new TypeError("fetch failed"))
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ id: "GABC", home_domain: "x.com", subentry_count: 1 }),
      });
    const acc = await fetchAccount("GABC", {
      fetchImpl: mockFetch as unknown as typeof fetch,
      retry: { baseDelayMs: 1, maxRetries: 3 },
    });
    expect(acc.home_domain).toBe("x.com");
    expect(mockFetch).toHaveBeenCalledTimes(3);
  });

  it("gives up after maxRetries on persistent network error", async () => {
    const mockFetch = vi.fn().mockRejectedValue(new TypeError("fetch failed"));
    await expect(
      fetchAccount("GNOPE", { fetchImpl: mockFetch as unknown as typeof fetch, retry: { baseDelayMs: 1, maxRetries: 2 } }),
    ).rejects.toThrow(/fetch failed|request failed/);
    expect(mockFetch).toHaveBeenCalledTimes(3);
  });
});
