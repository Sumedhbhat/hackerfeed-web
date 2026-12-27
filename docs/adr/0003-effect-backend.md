---
status: proposed
---

# The API on Effect

The API's request path is built from Effect 4: `effect/rpc` for the contract and server, `effect/sql` with `@effect/sql-d1` for the database, `Schema` for validation, and `Context.Service` with `Layer` for auth, services and repositories. It replaces oRPC, Zod and Drizzle queries. The four libraries and their ranks (ADR 0002) stay.

## Considered options

- **A framework on top of Effect.** Brick needs Bun with SQLite or Postgres, effect-start and Spools need Bun, and all are pre-1.0. None targets Workers with D1. Alchemy can host an Effect Worker, but it already owns deploys here and doesn't add an application structure.
- **`effect/http-api`.** It gives REST routes and OpenAPI, which nobody uses. `effect/rpc` keeps the API's shape: named procedures, one URL with one CORS preflight, and calls made together in one request.
- **`effect/jose` for tokens.** Rejected after a test in workerd: with its key set shared between requests, cancelling the request that was fetching the keys made later requests in that isolate hang until Workers killed them. `jose` handles this case. It stays, inside the `TokenVerifier` service.
- **`@effect/sql-sqlite-wasm` for the demo.** It loads its WebAssembly with `fetch`, which fails in Vitest. The demo keeps `sql.js` behind a `SqlConnection`.
- **Drizzle for queries too.** Drizzle's own Effect support is only in its 1.0 prereleases. Its tables stay as the source for generated migrations, demo fixtures and test assertions.

## Consequences

- Everything behind the token check is built per request. Workers can't share I/O between requests, and no service can outlive the reader it was built for.
- A handler gets its reader from `CurrentReader`, which only a verified token or the demo provides. Without it the code doesn't compile.
- Calls made together share one NDJSON request of at most 10, and each answer is sent as soon as it is ready. A body that isn't a list of whole calls is refused before any of them runs.
- Expected failures are errors in the contract. Contracts declare procedures with `procedure`, whose defect schema turns anything else, including stored data the contract rejects, into `InternalError`. It carries only a trace ID; the cause goes to Sentry.
- The compiler no longer checks SQL against the tables, as Drizzle did. Every row that leaves a repository is decoded by a schema instead, so a renamed column fails in the integration tests rather than in `tsc`.
- Request CPU rises. For `account.me` in Node with a stub database: about 1.6 ms to 4.5 ms warm, and 50 ms to 130 ms for an isolate's first request. The Worker grows from 352 KB to 489 KB gzipped (measured before notifications were added).
- The browser loads Effect in a separate chunk of about 64 KB gzipped on its first API call. The first load shrinks from 321 KB to 316 KB, as long as constants the pages use stay out of files that import `effect`.
- The wire format changes, so tabs open during the deploy, or during a revert, fail their API calls until they are reloaded.
- The `effect/rpc`, `effect/sql` and `effect/http` modules are marked unstable, so minor releases may break them. `effect` is pinned.

## Rollback

The API deploys before the web Worker, and each version of one works only with the same version of the other. There are no migrations to undo.

- **The API deployed but the web deploy failed:** the live site can't call the API, and reloading doesn't help. Rerun the deploy, or restore the API: find the version deployed before this change with `wrangler deployments list --name hackerfeed-api`, then run `wrangler rollback <that-version-id> --name hackerfeed-api`.
- **Both deployed:** restore both Workers the same way (`hackerfeed-api`, then `hackerfeed-web`), then revert the merge so the next deploy doesn't bring this change back.
