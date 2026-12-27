# CLAUDE.md

## Product

HackerFeed is my personal tech-news reader, built on Hacker News. I made it because Hacker News didn't look the way I wanted, so this is my own take on it, shaped to fit how I like to read. It should keep me informed about what's happening in tech each day, and show me statistics on how much I'm using it.

I added papers later to keep up with the research side of tech too. I find research papers hard to understand, so the papers features should make them easier for me to digest, or let me consult AI to understand them.

### The one goal

Reading articles and papers is the most important thing the app does. Around that, I need to be able to:

- find articles and save them for later
- work with AI to sort through them
- search for papers, open them on their own sites, and use AI to explain a paper when I don't understand it well enough
- see stats on my own reading

Every feature should serve this goal.

### Priorities

- **Security and privacy.** This is one of the most important things. A person's data is their own, and only they should be able to see or work with it. No one should ever get access to another user's data. Every feature you build must keep the user's data protected.
- **Recoverable.** Every feature needs a way back if it goes wrong, and every merge should be revertable if I want to undo it. That is why the project uses database migrations and Alchemy.
- **Fast.** The app should feel snappy. If a feature adds 1% convenience but costs 30% more time or compute, leave it out.
- **Easy to use.** Finding, saving and reading an article/paper should be quick and obvious.
- **Works as well on mobile as on desktop.** Neither is secondary; check UI changes at both sizes.
- **Customisable.** Other people should be able to make the app their own. Themes are the first way to do that, and more configuration options are planned, so build UI that the theme can restyle rather than hard-coding its look.

## Architecture

HackerFeed is a Bun + Nx monorepo deployed as two Cloudflare Workers.

- **`apps/web`** is the frontend: TanStack Start (SSR React) with TanStack Router, Query and Store. It never holds API code or routes; it gets the API's types from the contract in `@hackerfeed/entity-state`, and its client (`apps/web/src/lib/rpc/`, over the transport in `entity-state`'s `rpc-call.ts` that the API's tests share) only carries requests there. The demo build is the one exception: it runs the API in the browser over an in-memory SQLite, through `@hackerfeed/api-pipeline/in-memory`.
- **`apps/api`** is the API Worker (Sentry, CORS, the papers cron). It is the only Worker that talks to the database (Cloudflare D1, through `effect/sql`).
- **`packages/api/`** holds the libraries only the API uses, one per request layer:
  - `auth` ① verifies the WorkOS token and resolves the reader once per request into a principal (`appUserId`, `workosUserId`, `role`). WorkOS only proves identity; every reader has the `base-user` role until roles are stored in D1. It provides `CurrentReader`, the service every handler takes its reader from; its SQL is in `repository.ts`.
  - `features` ② holds every domain as a folder named after its `entity-state` folder, each with `controller.ts` (the RPC handlers), `repository.ts` (its SQL; fragments several domains share are in `activity/` and `sql.ts`) and, when there is logic beyond the queries, `service.ts`. Services and repositories are Effect services that take `appUserId`. Plus `router.ts`, which lists the controllers.
  - `pipeline` ③ turns that router into the HTTP API and the demo's in-memory API: batching, a Sentry span per procedure, and internal errors.
  - `database` holds the migrations and the two `SqlClient` providers: D1 (`./client`) for production and the preview's in-memory SQLite (`./in-memory`). Write statements that belong together with `sql.batch`, which is all-or-nothing on both; `sql.withTransaction` doesn't work on D1. The compiler doesn't check SQL, so decode every row with `rowDecoder`.
- **`packages/`** also holds code both sides use: `entity-state` (every shared model, one folder per domain: Effect schemas, the `effect/rpc` contract, Drizzle tables for migrations, feature-flag names) and `runtime` (logger and similar), and web-only code: `ui` (atoms and molecules) and `error-policy` (turns a failure into what the reader sees, logged once). Packages import each other only through their `package.json` `exports`, never by relative path.
- **Boundaries**: every Nx project has a `scope:` tag (`api`, `web`, `shared`, `infra`, `tooling`) and a `type:` tag that ranks it: app, pipeline, feature, auth, database, util, contract. A project may depend only on ranks below its own, and web reaches the API only through the pipeline. `@nx/conformance` will enforce this once Nx is on 24.1 (ADR 0002). Fix a conflict by restructuring, never with an exception.

### How the pieces fit

- **Hacker News data** comes straight from the public HN API in the browser (`apps/web/src/lib/hacker-news/`). The app fetches the story ID list first, then fetches each story as needed.
- **Auth** uses WorkOS. The browser sends a bearer token, and the API checks it before any route runs. A user's ID always comes from the verified session, never from request input.
- **Per-user data** lives in D1: settings, palettes and reading activity. Every query is scoped to the signed-in user, and each table is written only by its owning folder in `packages/api/features` (another folder may read it in a join, never write it).
- **Settings** (`packages/api/features/src/settings/`): every reader choice (theme, palette, chat provider, paper notifications, digest time, time zone) is saved through one `settings.update`, a list of changes keyed by setting name, into `user_settings`. A domain that keeps state derived from a setting (like the digest schedule) recomputes it in the same batch, but never owns the setting.
- **Notifications** (`packages/api/features/src/notifications/`): readers pick off, one per new paper edition, or a daily digest at a local `HH:MM` in their IANA zone. Schedules (`notification_schedules`) are stored in UTC and recomputed from the wall-clock time, so DST never moves a digest. The API Worker's five-minute cron (and each nightly ingestion) runs `NotificationDelivery`, which is safe to rerun: a per-reader dedupe key makes every notification unique. The in-app inbox is the record; Web Push is an optional, payload-less nudge enabled by the `VAPID_*` keys.
- **Effect**: ADR 0003 has the reasons. Services and repositories are built once per isolate, so they must hold no reader and no I/O of a request; controllers are built for each request's reader. After changing the request path, compare its CPU time with `bun run bench:api`. Constants the web app uses at runtime stay in files that don't import `effect`, which loads as a separate chunk.
- **Errors**: an expected failure is a `Schema.TaggedError` in the domain's `contract.ts`, declared by each procedure that can fail with it. Declare procedures with `procedure`, not `Rpc.make`: anything else is a defect, which is reported and answered as `InternalError` with only a trace ID. The browser reads errors only through `@hackerfeed/error-policy`, never by status.
- **Feature flags** are code: names in `packages/entity-state/src/feature-flags/models.ts`, rules in `packages/api/features/src/feature-flags/config.ts`; the browser reads them through `featureFlags.get`. Use the `feature-flags` skill to change them.
- **Logging** goes through `logger` from `@hackerfeed/runtime/logger` (to Sentry and the console), never `console.*`.
- **UI** follows atomic design. Tailwind classes go only in `packages/ui` atoms and molecules. Organisms and pages in `apps/web/src/components/` compose them without styling of their own.

### Deploys and recovery

- Database changes go in migrations under `packages/api/database/migrations`; Alchemy applies them to each stage's database on deploy.
- Everything deployed is code in `infra/`, applied only by CI with Alchemy: the `dev` and `prod` stages (`infra/app.run.ts`: D1, both Workers, WorkOS sign-in URLs, configured in `infra/src/stages.ts`), the repository (`infra/repo.run.ts`: GitHub environments, master ruleset, collaborators from `infra/people.json`) and PR previews (`infra/preview.run.ts`). `apps/*/wrangler.jsonc` configure local development only. Master deploys dev, then prod after approval. To add a resource, follow `infra/README.md`; for credentials, `docs/infrastructure-runbook.md`. Access changes go in `infra/people.json` through a pull request; the owner can use the Manage access workflow instead.
- Files stay under 500 lines (Biome enforces it). Split by meaning, not by line count.

## Commands

```bash
bun run dev        # Web app on :3000 and API on :8787
bun run test       # All tests
bun run e2e        # End-to-end tests
bun run check      # Lint and format check
bun run typecheck  # Type check every project
bun run bench:api  # The API's CPU time per request, master against this checkout
```
