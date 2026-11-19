# PAI API Gateway (`pai-api-gateway`)

Cloudflare Worker API Gateway built with Hono, JWT authentication, Durable Object rate limiting, edge caching, and companion routing workers for `api.axiomid.app`.

> Ecosystem note: [`pai-list/pai-gateways`](https://github.com/pai-list/pai-gateways) experiments with consolidating `pai-api-gateway` and `pai-mcp`; this repository holds the active `pai-api-gateway` worker and companion routers.

## Source & Worker Layout

| Component | Path | Purpose |
|---|---|---|
| **Main API Gateway** | [`src/index.ts`](./src/index.ts) | Hono Worker (`wrangler.jsonc`: `pai-api-gateway`, `api.axiomid.app/*`) with Durable Object `RATE_LIMITER` and KV stores (`RATE_LIMIT_STORE`, `CACHE_STORE`, `SESSION_STORE`) |
| **Middleware** | [`src/middleware/`](./src/middleware/) | `aip-auth.ts`, `auth.ts`, `cache.ts`, `cors.ts`, `logging.ts`, `rate-limit.ts` |
| **Routes** | [`src/routes/`](./src/routes/) | `api.ts`, `auth.ts`, `health.ts`, `heartbeat.ts`, `payments.ts`, `skills.ts`, `users.ts` |
| **Companion Workers** | [`workers/`](./workers/) | `workers/pai-7loop-router` (`al-mizan` routing) and `workers/subdomain-redirect` |
| **Unit Tests** | [`src/__tests__/gateway.test.ts`](./src/__tests__/gateway.test.ts) | Vitest gateway suite (+ `workers/pai-7loop-router/src/al-mizan-algorithm.test.ts`) |

## Dependencies & Scripts (`package.json`)

Workspace packages `@axiomid/crypto`, `@axiomid/sdk`, `@pai/identity`, `@pai/verify`, and `@pai/wallet` are resolved via `workspace:*`.

```bash
pnpm install       # inside monorepo / pnpm workspace
npm run dev        # wrangler dev
npm run typecheck  # tsc --noEmit (or `npm run check`)
npm run lint       # eslint src --ext .ts
npm test           # vitest run
npm run deploy     # wrangler deploy (requires provisioned KV IDs & secrets)
```

> Note: Replace the `<RATE_LIMIT_KV_ID>`, `<CACHE_KV_ID>`, and `<SESSION_KV_ID>` placeholders in `wrangler.jsonc` with provisioned Cloudflare KV namespace IDs before deploying.

## License

Part of [PAI Universe (`pai-list`)](https://github.com/pai-list).
