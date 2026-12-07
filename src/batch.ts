import type { HorizonClientOptions, MappingResult, SorobanClientOptions, ContractMappingResult } from "./types.js";
import { fetchAssetIdentity } from "./client.js";
import { fetchSorobanTokenIdentity } from "./client.js";

export interface BatchOptions {
  concurrency?: number;
}

const DEFAULT_CONCURRENCY = 4;

// Run `tasks` with at most `concurrency` in flight, preserving input order.
async function runPool<T, R>(
  items: T[],
  worker: (item: T) => Promise<R>,
  concurrency: number,
): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let cursor = 0;
  const runners = Array.from({ length: Math.min(concurrency, items.length) }, async () => {
    while (true) {
      const index = cursor++;
      if (index >= items.length) return;
      const item = items[index] as T;
      results[index] = await worker(item);
    }
  });
  await Promise.all(runners);
  return results;
}

export async function resolveAssetsBatch(
  items: { code: string; issuer: string }[],
  opts: HorizonClientOptions & BatchOptions = {},
): Promise<MappingResult[]> {
  const { concurrency, ...clientOpts } = opts;
  const limit = Math.max(1, concurrency ?? DEFAULT_CONCURRENCY);
  return runPool(
    items,
    async (item) => {
      try {
        const metadata = await fetchAssetIdentity(item.code, item.issuer, clientOpts);
        return { asset: { code: item.code, issuer: item.issuer }, metadata, error: null };
      } catch (err) {
        const msg = err instanceof Error ? err.message : "unknown error";
        return { asset: { code: item.code, issuer: item.issuer }, metadata: null, error: msg };
      }
    },
    limit,
  );
}

export async function resolveContractsBatch(
  items: string[],
  opts: SorobanClientOptions & BatchOptions = {},
): Promise<ContractMappingResult[]> {
  const { concurrency, ...clientOpts } = opts;
  const limit = Math.max(1, concurrency ?? DEFAULT_CONCURRENCY);
  return runPool(
    items,
    async (item) => {
      const r = await fetchSorobanTokenIdentity(item, clientOpts);
      return r;
    },
    limit,
  );
}
