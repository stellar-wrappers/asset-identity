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

// Generic retry/backoff/timeout wrapper shared by Horizon (GET) and Soroban (POST).
async function fetchWithRetry(
  url: string,
  init: RequestInit,
  f: typeof fetch,
  retry: Required<RetryOptions>,
  makeError: (msg: string, status?: number) => Error,
): Promise<Response> {
  let lastErr: Error = makeError("request failed");
  for (let attempt = 0; attempt <= retry.maxRetries; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), retry.timeoutMs);
    try {
      const res = await f(url, { ...init, signal: controller.signal });
      clearTimeout(timer);
      if (res.ok) return res;
      if (attempt < retry.maxRetries && retry.retryOnStatus(res.status)) {
        await sleep(retry.baseDelayMs * Math.pow(2, attempt));
        lastErr = makeError(`HTTP ${res.status}`, res.status);
        continue;
      }
      throw makeError(`HTTP ${res.status}`, res.status);
    } catch (err) {
      clearTimeout(timer);
      const status = (err as { status?: number } | null)?.status;
      if (status !== undefined) {
        // Typed HTTP error thrown from the response handling above.
        if (!retry.retryOnStatus(status) || attempt >= retry.maxRetries) throw err as Error;
        lastErr = err as Error;
        await sleep(retry.baseDelayMs * Math.pow(2, attempt));
        continue;
      }
      // Network / timeout error.
      const msg = err instanceof Error ? err.message : "unknown error";
      lastErr = makeError(redact(msg));
      if (attempt < retry.maxRetries) {
        await sleep(retry.baseDelayMs * Math.pow(2, attempt));
        continue;
      }
      throw lastErr;
    }
  }
  throw lastErr;
}

export async function fetchAccount(
  accountId: string,
  opts: HorizonClientOptions = {},
): Promise<HorizonAccount> {
  const base = opts.baseUrl ?? DEFAULT_HORIZON;
  const f = opts.fetchImpl ?? fetch;
  const retry = resolveRetry(opts.retry);
  const url = `${base}/accounts/${accountId}`;
  const res = await fetchWithRetry(url, { method: "GET" }, f, retry, (m, s) => new HorizonError(m, s));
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

async function rpcCall(
  method: string,
  params: unknown,
  opts: SorobanClientOptions = {},
): Promise<unknown> {
  const rpcUrl = opts.rpcUrl ?? DEFAULT_RPC;
  const f = opts.fetchImpl ?? fetch;
  const retry = resolveRetry(opts.retry);
  const body = JSON.stringify({ jsonrpc: "2.0", id: 1, method, params });
  const res = await fetchWithRetry(
    rpcUrl,
    { method: "POST", headers: { "content-type": "application/json" }, body },
    f,
    retry,
    (m, s) => new SorobanError(m, s),
  );
  const json = (await res.json()) as { result?: unknown; error?: { message?: string; code?: number } };
  if (json.error) {
    throw new SorobanError(redact(json.error.message ?? "rpc error"));
  }
  return json.result;
}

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
  const scVal = xdr.ScVal.fromXDR(retval, "base64");
  return scValToNative(scVal);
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
  const [name, symbol, decimals, metadataUriRaw, uriRaw] = await Promise.all([
    read("name"),
    read("symbol"),
    read("decimals"),
    read("metadata_uri"),
    read("uri"),
  ]);
  const metadataUri = metadataUriRaw ?? uriRaw;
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
