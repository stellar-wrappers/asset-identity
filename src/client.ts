import type { HorizonAccount } from "./types.js";

const DEFAULT_HORIZON = "https://horizon.stellar.org";
const TIMEOUT_MS = 10_000;

export interface HorizonClientOptions {
  baseUrl?: string;
  fetchImpl?: typeof fetch;
}

export class HorizonError extends Error {
  constructor(message: string, public readonly status?: number) {
    super(message);
    this.name = "HorizonError";
  }
}

export async function fetchAccount(
  accountId: string,
  opts: HorizonClientOptions = {},
): Promise<HorizonAccount> {
  const base = opts.baseUrl ?? DEFAULT_HORIZON;
  const f = opts.fetchImpl ?? fetch;
  const url = `${base}/accounts/${accountId}`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await f(url, { signal: controller.signal });
    if (!res.ok) {
      throw new HorizonError(`Horizon account lookup failed (${res.status})`, res.status);
    }
    return (await res.json()) as HorizonAccount;
  } catch (err) {
    if (err instanceof HorizonError) throw err;
    const msg = err instanceof Error ? err.message : "unknown error";
    throw new HorizonError(msg.replace(/(secret|token|key)=[^&\s]+/gi, "$1=[redacted]"));
  } finally {
    clearTimeout(timer);
  }
}
