import {
  Account,
  BASE_FEE,
  Contract,
  Keypair,
  nativeToScVal,
  scValToNative,
  TransactionBuilder,
  xdr,
} from "@stellar/stellar-sdk";
import type {
  ContractMappingResult,
  ContractTokenMetadata,
  HorizonAccount,
  HorizonClientOptions,
  RetryOptions,
  SorobanClientOptions,
} from "./types.js";
import { parseAssetId, parseContractAddress, toAssetMetadata, toContractTokenMetadata } from "./mappers.js";

const DEFAULT_HORIZON = "https://horizon.stellar.org";
const DEFAULT_RPC = "https://soroban-rpc.stellar.org";
const DEFAULT_NETWORK_PASSPHRASE = "Public Global Stellar Network ; September 2015";
const RETRY_DEFAULTS: Required<RetryOptions> = {
  maxRetries: 3,
  baseDelayMs: 250,
  timeoutMs: 10_000,
  retryOnStatus: (s: number) => s === 429 || (s >= 500 && s <= 599),
};

function resolveRetry(opts?: RetryOptions): Required<RetryOptions> {
  return {
    maxRetries: opts?.maxRetries ?? RETRY_DEFAULTS.maxRetries,
    baseDelayMs: opts?.baseDelayMs ?? RETRY_DEFAULTS.baseDelayMs,
    timeoutMs: opts?.timeoutMs ?? RETRY_DEFAULTS.timeoutMs,
    retryOnStatus: opts?.retryOnStatus ?? RETRY_DEFAULTS.retryOnStatus,
  };
}

export class HorizonError extends Error {
  constructor(message: string, public readonly status?: number) {
    super(message);
    this.name = "HorizonError";
  }
}

export class SorobanError extends Error {
  constructor(message: string, public readonly status?: number) {
    super(message);
    this.name = "SorobanError";
  }
}

function redact(msg: string): string {
  return msg.replace(/(secret|token|key|password)=[^&\s]+/gi, "$1=[redacted]");
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function fetchWithRetry(
  url: string,
  init: RequestInit,
  f: typeof fetch,
  retry: Required<RetryOptions>,
): Promise<Response> {
  let lastErr: unknown;
  for (let attempt = 0; attempt <= retry.maxRetries; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), retry.timeoutMs);
    try {
      const res = await f(url, { ...init, signal: controller.signal });
      if (res.ok) {
        clearTimeout(timer);
        return res;
      }
      if (attempt < retry.maxRetries && retry.retryOnStatus(res.status)) {
        clearTimeout(timer);
        const delay = retry.baseDelayMs * Math.pow(2, attempt);
        await sleep(delay);
        continue;
      }
      clearTimeout(timer);
      throw new HorizonError(`HTTP ${res.status}`, res.status);
    } catch (err) {
      clearTimeout(timer);
      if (err instanceof HorizonError) {
        // Non-retryable HTTP status: fail immediately, no backoff.
        if (err.status !== undefined && !retry.retryOnStatus(err.status)) throw err;
        if (attempt >= retry.maxRetries) throw err;
        lastErr = err;
        if (attempt < retry.maxRetries) {
          await sleep(retry.baseDelayMs * Math.pow(2, attempt));
          continue;
        }
        throw err;
      }
      const msg = err instanceof Error ? err.message : "unknown error";
      lastErr = new HorizonError(redact(msg));
      if (attempt < retry.maxRetries) {
        await sleep(retry.baseDelayMs * Math.pow(2, attempt));
        continue;
      }
      throw lastErr;
    }
  }
  throw (lastErr instanceof Error ? lastErr : new HorizonError("request failed"));
}

export async function fetchAccount(
  accountId: string,
  opts: HorizonClientOptions = {},
): Promise<HorizonAccount> {
  const base = opts.baseUrl ?? DEFAULT_HORIZON;
  const f = opts.fetchImpl ?? fetch;
  const retry = resolveRetry(opts.retry);
  const url = `${base}/accounts/${accountId}`;
  const res = await fetchWithRetry(url, { method: "GET" }, f, retry);
  // fetchWithRetry already throws on non-ok; res is ok here.
  return (await res.json()) as HorizonAccount;
}

export async function fetchAssetIdentity(
  code: string,
  issuer: string,
  opts: HorizonClientOptions = {},
) {
  const id = parseAssetId(code, issuer);
  if (!id) throw new HorizonError("invalid asset id");
  const account = await fetchAccount(issuer, opts);
  return toAssetMetadata(id, account);
}

// ---------- Soroban (SEP-41 / SEP-57) ----------

function resolveSorobanRetry(opts?: RetryOptions): Required<RetryOptions> {
  return resolveRetry(opts);
}

async function rpcCall(
  method: string,
  params: unknown,
  opts: SorobanClientOptions = {},
): Promise<unknown> {
  const rpcUrl = opts.rpcUrl ?? DEFAULT_RPC;
  const f = opts.fetchImpl ?? fetch;
  const retry = resolveSorobanRetry(opts.retry);
  const body = JSON.stringify({ jsonrpc: "2.0", id: 1, method, params });
  const res = await fetchWithRetryRpc(rpcUrl, body, f, retry);
  const json = (await res.json()) as { result?: unknown; error?: { message?: string; code?: number } };
  if (json.error) {
    throw new SorobanError(redact(json.error.message ?? "rpc error"));
  }
  return json.result;
}

async function fetchWithRetryRpc(
  url: string,
  body: string,
  f: typeof fetch,
  retry: Required<RetryOptions>,
): Promise<Response> {
  let lastErr: unknown;
  for (let attempt = 0; attempt <= retry.maxRetries; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), retry.timeoutMs);
    try {
      const res = await f(url, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body,
        signal: controller.signal,
      });
      if (res.ok) {
        clearTimeout(timer);
        return res;
      }
      if (attempt < retry.maxRetries && retry.retryOnStatus(res.status)) {
        clearTimeout(timer);
        await sleep(retry.baseDelayMs * Math.pow(2, attempt));
        continue;
      }
      clearTimeout(timer);
      throw new SorobanError(`HTTP ${res.status}`, res.status);
    } catch (err) {
      clearTimeout(timer);
      if (err instanceof SorobanError) {
        if (err.status !== undefined && !retry.retryOnStatus(err.status)) throw err;
        if (attempt >= retry.maxRetries) throw err;
        lastErr = err;
        if (attempt < retry.maxRetries) {
          await sleep(retry.baseDelayMs * Math.pow(2, attempt));
          continue;
        }
        throw err;
      }
      const msg = err instanceof Error ? err.message : "unknown error";
      lastErr = new SorobanError(redact(msg));
      if (attempt < retry.maxRetries) {
        await sleep(retry.baseDelayMs * Math.pow(2, attempt));
        continue;
      }
      throw lastErr;
    }
  }
  throw (lastErr instanceof Error ? lastErr : new SorobanError("request failed"));
}

// Build an XDR transaction envelope invoking a read-only contract method.
function buildSimulationXdr(
  contractAddress: string,
  method: string,
  args: unknown[],
  networkPassphrase: string,
): string {
  const source = new Account(Keypair.random().publicKey(), "0");
  const contract = new Contract(contractAddress);
  const scArgs = args.map((a) => nativeToScVal(a));
  const tx = new TransactionBuilder(source, {
    fee: BASE_FEE,
    networkPassphrase,
  })
    .addOperation(contract.call(method, ...scArgs))
    .setTimeout(30)
    .build();
  return tx.toXDR();
}

async function readContractMethod(
  contractAddress: string,
  method: string,
  args: unknown[] = [],
  opts: SorobanClientOptions = {},
): Promise<unknown> {
  const passphrase = opts.networkPassphrase ?? DEFAULT_NETWORK_PASSPHRASE;
  const txXdr = buildSimulationXdr(contractAddress, method, args, passphrase);
  const result = (await rpcCall("simulateTransaction", { transaction: txXdr }, opts)) as {
    result?: { retval?: string };
    error?: string;
  };
  if (result?.error) {
    throw new SorobanError(redact(String(result.error)));
  }
  const retval = result?.result?.retval;
  if (!retval) return null;
  // retval is base64 XDR ScVal.
  const scVal = (xdr as unknown as { ScVal: { fromXDR: (b: string, f: string) => unknown } }).ScVal.fromXDR(
    retval,
    "base64",
  );
  return scValToNative(scVal as never);
}

export async function fetchContractMetadata(
  contractAddress: string,
  opts: SorobanClientOptions = {},
): Promise<ContractTokenMetadata> {
  const addr = parseContractAddress(contractAddress);
  if (!addr) throw new SorobanError("invalid contract address");
  // Degrade gracefully: read each method independently; a missing method yields null.
  const read = async (method: string): Promise<unknown> => {
    try {
      return await readContractMethod(addr, method, [], opts);
    } catch {
      return null;
    }
  };
  const [name, symbol, decimals, metadataUri] = await Promise.all([
    read("name"),
    read("symbol"),
    read("decimals"),
    read("metadata_uri").then((v) => (v === null ? read("uri") : v)),
  ]);
  return toContractTokenMetadata(addr, { name, symbol, decimals, metadataUri });
}

export async function fetchSorobanTokenIdentity(
  contractAddress: string,
  opts: SorobanClientOptions = {},
): Promise<ContractMappingResult> {
  const addr = parseContractAddress(contractAddress);
  if (!addr) {
    return { contract: contractAddress, metadata: null, error: "invalid contract address" };
  }
  try {
    const metadata = await fetchContractMetadata(addr, opts);
    return { contract: addr, metadata, error: null };
  } catch (err) {
    const msg = err instanceof Error ? err.message : "unknown error";
    return { contract: addr, metadata: null, error: redact(msg) };
  }
}
