# Architecture

## Components

- `src/types.ts` — domain types.
- `src/client.ts` — Horizon HTTP client (timeout, redacted errors).
- `src/mappers.ts` — pure mapping from Horizon payloads to domain types.
- `src/index.ts` — public entry point.

## Data flow

Caller → client (fetch) → mapper (pure) → domain types. No global state; time and config injected via options.
