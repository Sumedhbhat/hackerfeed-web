# HackerFeed Web

HackerFeed is a TanStack Start app for reading Hacker News stories, saving
favorites, and browsing the latest ingested Hugging Face Daily Papers edition.
It runs as two Cloudflare Workers: the web app (`apps/web`) and its API
(`apps/api`), which owns the D1 database.

## Stack

- TanStack Start, TanStack Router, TanStack Query, React 19
- Cloudflare Workers: the web app via `@cloudflare/vite-plugin`, the API via Wrangler
- Cloudflare D1 with Drizzle ORM migrations
- oRPC for the browser-to-API boundary, contract-first
- WorkOS AuthKit for authentication
- Sentry for browser and Worker observability
- Biome and Vitest for quality checks
- Nx and Bun workspaces for project boundaries and dependency-aware checks

## Getting Started

Install dependencies and start the local dev server:

```bash
bun install
bun run dev
```

The dev server listens on port 3000.

## Workspace

The repository is an Nx workspace of Bun workspace packages. HackerFeed
deploys two Workers, `hackerfeed-web` (`apps/web`) and `hackerfeed-api`
(`apps/api`); the packages give each part a public interface and its own
checks.

| Project | Path | What it holds |
|---|---|---|
| `web` | `apps/web` | The frontend Worker (TanStack Start): routes, pages, hooks, demo data, Vite and Wrangler config |
| `api` | `apps/api` | The API Worker: origin check, CORS, the D1 binding, the papers cron, Wrangler config |
| `ui` | `packages/ui` | Atoms, molecules and the design tokens stylesheet |
| `runtime` | `packages/runtime` | Logger, trace headers and client-trace linking, Sentry data policy, HTTP client |
| `api-pipeline` | `packages/api/pipeline` | ③ The HTTP API and the demo's in-memory API: batching, a Sentry span per procedure, domain-error mapping |
| `api-features` | `packages/api/features` | ② Every domain as a folder (controller, service, repository) and the router that implements the contract |
| `api-auth` | `packages/api/auth` | ① WorkOS token check, the reader's principal and role, the `authed` builder controllers start from |
| `api-database` | `packages/api/database` | The Drizzle client for D1 and the demo's SQLite, and the migrations |
| `entity-state` | `packages/entity-state` | Every model the web app and the API share, one folder per domain: Zod schemas and types (`models.ts`), the API contract (`contract.ts`), Drizzle tables (`tables.ts`), feature-flag names |
| `error-policy` | `packages/error-policy` | Turns any failure into a named kind, a message a reader can read and one log entry |
| `infra` | `infra` | The Alchemy stack: the D1 database, GitHub settings and the preview upload token |
| `workspace` | `tools/workspace` | Tests for the Biome layer rules |

Packages import each other only through their `package.json` `exports`, for
example `@hackerfeed/ui/atoms/Button`. Inside `apps/web`, `#/*` still maps to
`apps/web/src/*`. Installs are isolated (`bunfig.toml`), so a package can
import only the npm and workspace packages its own `package.json` declares (see
[Project boundaries](#project-boundaries)).

Run one project's targets with Nx, for example `bunx nx test api-pipeline` or
`bunx nx run-many -t typecheck,test -p ui,web`. `bunx nx graph` draws the
project graph.

To add a shared library, copy a small one such as `packages/error-policy`,
rename it in `package.json` and `project.json`, and run `bun install`. Nx finds
its `typecheck` and `test` targets, so CI checks it without workflow changes.

## Scripts

```bash
bun run dev              # Web app on port 3000 and API on port 8787
bun run dev:api          # Only the API, on port 8787
bun run build            # Production builds (apps/web/dist, apps/api/dist, migrations)
bun run build:dev        # The same for the dev stage
gh workflow run deploy.yaml  # Deploy dev, then prod after approval
bun run test             # Every project's tests, through Nx
bun run typecheck        # Every project's typecheck, through Nx
bun run e2e              # End-to-end tests against the demo build, headless
bun run e2e:ui           # The same tests in Playwright's UI mode
bun run e2e:headed       # The same tests in a visible Chromium, one at a time
bun run lint             # Run Biome lint and the unused UI check
bun run lint:ui          # Find UI components unused by the app
bun run format           # Run Biome format
bun run check            # Run Biome lint and format checks plus the unused UI check
bun run security:audit   # Audit dependencies at high severity and above
```

### Finding elements by role in tests

Tests find elements by ARIA role through `ui`, which has one method per role
and calls `getByRole` underneath, with the same options:

```ts
import { ui } from "@hackerfeed/ui/testing/roles"; // Vitest + Testing Library

ui.button({ name: /save/i });                 // getByRole("button", …)
ui.query.link({ name: "Saved" });             // queryByRole
await ui.find.dialog();                       // findByRole
ui.all.link({ name: /code/i });               // getAllByRole (also queryAll, findAll)
ui.within(dialog).button({ name: "Clear" });  // scoped to an element
```

Playwright specs get the same `ui` as a fixture from `./support/fixtures`
(`async ({ page, ui }) => …`), returning locators; `ui.within(locator)` scopes
it, and `roles(page)` from `./support/roles` serves helpers that only have a
page.

### Pre-push checks

`bun install` enables the tracked Git hook for this clone. Existing Git hook
configurations take precedence. Git runs the hook from the worktree where you
push, so push from the checkout you want to check.

The hook checks the frozen lockfile, then runs `bun run check:push` and blocks
the push if a check fails. The command runs the same Build checks as CI. It
needs Bun, Node.js 24, actionlint and ShellCheck on `PATH`. `bun install` downloads the Chromium build the
pinned Playwright drives, if it is missing. To use another Chromium, install
with `--ignore-scripts` and set `PLAYWRIGHT_CHROMIUM_PATH` to it. On Linux, install the browser's system libraries if
needed with `bun run --cwd apps/web-e2e playwright install-deps chromium`.

### Dependency overrides

The `overrides` in `package.json` pin transitive dependencies to versions that
fix security advisories their parents still allow. Dependabot never removes
them, and nothing in this repository removes them automatically. Removal will
be one central job across repositories, which isn't built yet. Until then,
check each override by hand whenever you work on dependencies, and remove it
once upstream resolves a fixed version without it.

## Environment

The web app validates its environment in `apps/web/src/env.ts`. Locally, the
Workers' settings come from `apps/web/wrangler.jsonc` and
`apps/api/wrangler.jsonc`; deployed, from `infra/src/cloudflare/workers.ts`.
The API reads its bindings and variables from its Worker environment and passes what the API needs to
`createHttpApi` in `apps/api/src/index.ts`; packages never read env
themselves. `VITE_API_URL` tells the web app where the API is
(`apps/web/.env.development` and `.env.production` set it), and the API's
`ALLOWED_ORIGIN` names the only origin it answers. `bun run dev` sets that to
`http://localhost:3000`.
Deployed builds take theirs from `.env.dev` and `.env.production`.

For local development, put values in each app's directory:

```bash
# apps/web/.env.local
VITE_WORKOS_CLIENT_ID=...
VITE_WORKOS_API_HOSTNAME=api.workos.com
VITE_APP_TITLE=Hacker Feed
VITE_SENTRY_DSN=...
VITE_SENTRY_ENVIRONMENT=development
VITE_SENTRY_TRACES_SAMPLE_RATE=0.1

# apps/web/.dev.vars
SENTRY_DSN=...
SENTRY_ENVIRONMENT=development
SENTRY_TRACES_SAMPLE_RATE=0.1

# apps/api/.dev.vars
WORKOS_CLIENT_ID=...   # the same client id as VITE_WORKOS_CLIENT_ID
SENTRY_DSN=...
SENTRY_ENVIRONMENT=development
SENTRY_TRACES_SAMPLE_RATE=0.1
```

`VITE_SENTRY_DSN` is a build-time browser value. `SENTRY_DSN` is read by each
Worker at runtime. Production deploys upload the required secrets in
`.github/workflows/deploy.yaml`.

After changing Cloudflare bindings or variables, regenerate Worker types:

```bash
bun run cf:typegen
```

## Database

Persistent data uses Cloudflare D1 through the API Worker's `DB` binding; the
web Worker has no database. Tables are defined in
`packages/entity-state/src/<domain>/tables.ts` and SQL migrations live in
`packages/api/database/migrations/`. Wrangler applies them locally; Alchemy
applies them to each stage's database when it deploys.

```bash
# After changing the Drizzle schema
bun run db:generate --name descriptive_migration_name

# Apply generated migrations
bun run db:migrate:local
gh workflow run deploy.yaml
```

The API Worker creates one typed `DatabaseContext` from its D1 binding. The
oRPC context, services, and repositories receive that Drizzle context; application
code must not access `env.DB` directly outside the Worker boundary.

## Activity analytics

Each action below is a row in the D1 `activity_events` table: who
(`appUserId`), what (`action`), which story or paper (`storyId` or `paperId`),
and when (`occurredAt`, UTC).

| `action` | Logged when the user |
| --- | --- |
| `story.read` | opens a story: its article, or the HN post when it has no article (Ask HN) |
| `story.discussion_opened` | opens the in-app comment thread from a story card |
| `story.chat_opened` | opens a story in the reader's AI chat (Chat with AI) |
| `story.favorited` / `story.unfavorited` | saves or removes a story (clearing logs one unfavorite per story) |
| `paper.read` | opens a paper |
| `paper.chat_opened` | opens a paper in the reader's AI chat (Chat with AI) |
| `paper.favorited` / `paper.unfavorited` | saves or removes a paper |

Favorite events are written in the same D1 batch as the favorite itself, and
only when something changed. Opens are reported by the browser without blocking
the link, so a dropped request loses an event instead of slowing the user down.
Importing favorites from an older local session is not logged.

These events also show which stories a reader has opened, on any device. A
story card's title is greyed like a visited link once the reader has a
`story.read` or `story.discussion_opened` event for it. `favorites.list` joins
each saved story's `lastViewedAt` in. The feed's stories come straight from
Hacker News, so the feed asks `views.storiesLastViewed` one page of IDs at a time.

Query production with `wrangler d1 execute hackerfeed --remote --command "…"`
or the D1 console in the Cloudflare dashboard:

```sql
-- Actions per day
SELECT date(occurredAt) AS day, action, count(*) AS events
FROM activity_events GROUP BY day, action ORDER BY day DESC, events DESC;

-- Most-read stories this week
SELECT s.title, count(*) AS reads
FROM activity_events e JOIN stories s ON s.id = e.storyId
WHERE e.action = 'story.read' AND e.occurredAt >= datetime('now', '-7 days')
GROUP BY s.id ORDER BY reads DESC LIMIT 20;
```

To log a new action, add it to `activityActions` in
`packages/entity-state/src/activity/tables.ts`. No migration is needed. Story actions must
start with `story.` and set `storyId`, and paper actions must start with
`paper.` and set `paperId`. A CHECK constraint enforces the prefix and the
matching column.

## Infrastructure

Everything HackerFeed runs on is declared in `infra/` with
[Alchemy](https://alchemy.run) and applied only by CI. Three stacks:

| Stack | File | Stages | Declares |
|---|---|---|---|
| `hackerfeed` | `infra/app.run.ts` | `dev`, `prod` | D1 database and its migrations, API and web Workers, WorkOS redirect URIs and CORS origins |
| `hackerfeed-repo` | `infra/repo.run.ts` | `main` | GitHub environments, the master ruleset, collaborators from `infra/people.json`, the preview sealing key |
| `hackerfeed-preview` | `infra/preview.run.ts` | `pr-<number>` | one pull request's preview version |

Each stage's names, URLs and sign-in settings live in `infra/src/stages.ts`:

| Stage | Workers | Database | GitHub environment | WorkOS |
|---|---|---|---|---|
| `dev` | `hackerfeed-api-dev`, `hackerfeed-web-dev` | `hackerfeed-dev` | `dev` | staging; also allows `localhost:3000` |
| `prod` | `hackerfeed-api`, `hackerfeed-web` | `hackerfeed` | `production` | production |

Every push to master deploys `dev` without approval, then `prod` once an admin
approves (`.github/workflows/deploy.yaml`, which calls `deploy-stage.yaml`
for each). A stage's job builds first, without any token, then Alchemy
applies migrations, uploads the API and then the web Worker, and syncs
WorkOS. The prod job also applies the repository stack. Workers are uploaded
from their builds (`apps/api/dist`, `apps/web/dist`), so the code that runs is
what Wrangler and Vite built; `apps/*/wrangler.jsonc` only configure local
development. The web app reads its build-time URLs from
`apps/web/.env.dev` and `.env.production`, which the infra tests check against
`stages.ts`.

Databases are adopted by name and protected: a plan that would delete or
replace one fails before anything is applied. Alchemy applies the `.sql`
files from `packages/api/database/migrations` in order and records them in
`__alchemy_migrations`. On its first run against a database Wrangler
migrated, it copies Wrangler's `d1_migrations` history instead of re-running
it; Wrangler's table is left frozen. Run remote migrations only through CI.

PR previews are static fixture demos uploaded as versions of
`hackerfeed-web-dev`, never production, without deploying them. The Preview
workflow builds them with no secrets; Upload preview, which runs master's
code, publishes the files. Branch aliases
and immutable commit URLs are reported on the PR. Every browser page gets a
fixed demo session; favorites and views reset on refresh. The API's own routes
run in the browser over an in-memory SQLite built from every migration; no
D1, WorkOS, AI connections, or production secrets are used. Run
`bun run dev:demo` locally, or see [private previews](docs/private-preview.md).

### Access

`infra/people.json` lists who can work on the repository: `contributors` can
push branches and open pull requests, and `admins` can also approve production
deploys. To change it, run **Manage access** from the Actions tab with a GitHub
username, a role and add or remove. Only the owner can run it, and it waits for
production approval. It commits the change to `people.json` and applies the
repository stack, which invites the person (they accept GitHub's email) or
removes their access. Editing `people.json` in a pull request works too; the
next production deploy applies it.

This is a personal repository, so GitHub offers no teams or finer roles: every
collaborator can push. Teams need the repository to move to an organization.
WorkOS dashboard members, and app roles, are not managed here; see the
[runbook](docs/infrastructure-runbook.md#what-stays-manual).

### Credentials

Each GitHub environment is limited to master, and master changes only through
pull requests the owner approved, so a branch or pull request can't read its
secrets. Stored by hand, per the [runbook](docs/infrastructure-runbook.md):

| Secret | Environment | Can |
|---|---|---|
| `CLOUDFLARE_API_TOKEN` | `dev` | deploy Workers and D1, read state; no token minting |
| `CLOUDFLARE_API_TOKEN` | `production` | the same |
| `CLOUDFLARE_API_TOKEN` | `preview-token` | create and delete API tokens, read Worker scripts |
| `WORKOS_API_KEY` | `dev` (staging key), `production` (live key) | manage that WorkOS environment |
| `ALCHEMY_GITHUB_APP_PRIVATE_KEY` | `production` | the app that applies repository settings |

No environment stores a token that can upload previews. Each Upload preview
run mints one in its own job: Cloudflare's per-Worker **Editor** role on
`hackerfeed-web-dev` only, plus read access to the account's Worker scripts,
expiring after five minutes and deleted once the upload finishes. It reaches
the upload job sealed with `PREVIEW_TOKEN_KEY`, which Alchemy writes to
`preview` and `preview-token`. See the
[runbook](docs/infrastructure-runbook.md#preview-uploads).

### State

Alchemy keeps state in its Cloudflare state store: a Worker with a Durable
Object (`alchemy-state-store`) that encrypts state at rest. Its bearer token and
encryption key live in the account's Secrets Store, so only a token that can
write Secrets Store can read state. There is no read-only access, so pull
requests never plan. Each deploy job writes its plan to the run summary before
applying; for prod that is after approval, so review infrastructure changes in
the PR diff and on the dev deploy, which runs first.

`bunx nx run-many -t typecheck,test -p infra` checks every stack offline. The
tests plan each stack and stage against in-memory state with fake Cloudflare,
GitHub and WorkOS providers, run the WorkOS provider against an in-memory
WorkOS, and run Alchemy's migration code against SQLite migrated the way
Wrangler migrates production. Nothing touches live infrastructure.

## Hugging Face Papers

The `/papers` route serves the latest successful Hugging Face Daily Papers
edition from D1. The API Worker runs ingestion from the Cloudflare cron
configured in `infra/src/cloudflare/workers.ts`:

```text
30 23 * * *  # 23:30 UTC / 05:00 Asia/Kolkata
```

There is intentionally no public HTTP ingestion route. Apply D1 migrations
before deploying a Worker version that enables ingestion.

Planning docs for this feature live in `docs/paper/`:

- `docs/paper/prd.md`
- `docs/paper/issue.md`
- `docs/paper/questions.md`

## Project boundaries

The frontend and the API are separate Workers at separate URLs. The API's
code is in `packages/api/`; `apps/api` is its only host.

- `apps/api` is the API Worker. It answers only requests whose `Origin` is
  `ALLOWED_ORIGIN` (the web app): any other origin, or none, gets `403`. Its
  CORS headers name that one origin, allow `authorization`, `content-type` and
  `x-client-trace`, expose `x-sentry-trace-id`, and let browsers cache the
  preflight for a day (`x-orpc-batch` is allowed too, for batched calls).
  Every other request goes to `createHttpApi`, which verifies the WorkOS
  access token in `Authorization: Bearer` before any route runs: without a
  valid one, the answer is `401`. The origin check stops
  other websites from calling the API from a visitor's browser; scripts can
  send any `Origin`, so the token is what protects the data.
- `apps/web` is the frontend Worker. It has no API routes, no database and no
  API code: TanStack Start's import protection (`apps/web/vite.config.ts`)
  fails both its client and server builds on any import from `packages/api/`.
  The demo build is the one exception: it runs the API in the browser over
  an in-memory SQLite (`apps/web/src/lib/rpc/demo.ts`), and deploys fail if
  that build reaches production. Its responses carry a `Content-Security-Policy` whose
  `connect-src` lists only the web app, the API, WorkOS, Hacker News and
  Sentry (`apps/web/src/server/content-security-policy.ts`).
- The browser reaches the API only over HTTP, through one client
  (`apps/web/src/lib/rpc/`) at `VITE_API_URL`. Calls made in the same tick
  share one request to `/api/rpc/__batch__`. The API's shape is the oRPC
  contract in `packages/entity-state`: `packages/api/features` implements it
  (`implement(contract)`), and the client takes its types from it, so the
  web side never imports API code.
- Every model used on both sides lives in `packages/entity-state`: schemas,
  the contract, the Drizzle tables and the feature-flag names. Code only one
  side uses stays on that side.
- `packages/ui` is presentational: no app code, workspace packages, API clients
  or auth.

Every project carries two Nx tags. `scope:` says which side it belongs to
(`api`, `web`, `shared`, `infra` or `tooling`); `type:` ranks it: `app`, then `pipeline`,
`feature`, `auth`, `database`, `util` and `contract` (`ui` and `e2e` sit
beside them). A project may depend only on ranks below its own, and web
reaches the API only through the pipeline, for the demo. The rules are in
ADR 0002; `@nx/conformance` checks them once Nx is on 24.1.

Which package may import which is also the `dependencies` in each
`package.json`: installs are isolated, so importing an undeclared npm or
workspace package fails `tsc`. `tsc` also rejects subpaths missing from a
package's `exports`. Review still has to catch relative imports into another
project, the root's devDependencies (`nx`, `wrangler`, `vitest`...) resolving
from any package, and imports between domain folders inside
`packages/api/features`. Nx's ESLint boundary rule isn't used:
typescript-eslint needs the TypeScript JS API, and TypeScript 7 doesn't ship
one.

The oRPC contract is the application boundary. Each domain's controller
adapts its procedures to the domain's service; the pipeline turns domain
errors into API errors by base class (`NotFoundError` → `NOT_FOUND`,
`InvalidInputError` → `BAD_REQUEST`); durable domain behavior belongs in
services, and database details belong in repositories. Each table is written
only by its owning folder; other folders may read it in a join.

Story freshness is refresh-on-favorite for this rollout. Stale-on-read story
refresh is intentionally deferred.

### Affected checks

PR builds still run every check on every project. They also record which
projects `nx show projects --affected` would select for the change
("Record affected projects" in the job summary), so the selection can be
compared with the full run before CI switches to it. Root manifests, the
lockfile, workflows, and Biome and lint rules count as inputs to every
project, so a change there selects everything.

Nx caches `typecheck` and Vitest `test` results locally. Biome lints the whole
repo from the root. Builds, Alchemy, migrations and deploys are never cached.
There is no remote cache.

## Observability

Sentry tracing and structured logs are enabled in the browser and in both
Cloudflare Workers. Application `logger` calls are attached to the active trace
so the events leading to an error can be inspected alongside it.

The browser and the Workers keep separate traces. A Worker never continues
trace headers from the internet: it strips `sentry-trace`, `baggage`,
`traceparent` and `tracestate`, then starts its own trace for each request, so
a client cannot choose a server trace ID or force sampling. The browser sends
its trace context as `x-client-trace` on API calls instead, and the API records it as a
span link plus a `client.trace_id` attribute on the request's root span. Every
response returns the server trace ID in `x-sentry-trace-id`. To go from one to
the other in Sentry, search `client.trace_id:<browser trace ID>` for the
server trace, or open the server trace and follow its link. Services added
behind the Worker should continue the Worker's trace, never the browser's.

Sentry ingests warning and error logs. Trace volume is controlled by
`SENTRY_TRACES_SAMPLE_RATE` and `VITE_SENTRY_TRACES_SAMPLE_RATE`; both default to
`0.1`, while error events are captured independently of trace sampling. The
browser and the Worker sample on their own, so a quoted trace ID always finds
its error, but its spans only when that side was sampled.

Production builds upload the browser's and the web Worker's source maps to Sentry when
`SENTRY_AUTH_TOKEN` (a Sentry organization token, stored as a GitHub secret) is
set, then delete the `.map` files so they are never deployed. Each deploy is
tagged with its commit SHA as the Sentry release (`SENTRY_RELEASE`). Builds
without the token skip source maps. The API Worker doesn't upload source maps
yet.

## Routing

Routes live in `apps/web/src/routes/`. `apps/web/src/routeTree.gen.ts` is
generated by the TanStack Router Vite plugin and should not be edited manually.
Add routes by creating files in `apps/web/src/routes/`; the plugin regenerates
the tree on the next dev server restart or build.

## Styling

Styling uses Tailwind CSS in `packages/ui/src/styles.css`, which the app loads
as `@hackerfeed/ui/styles.css`. Tailwind scans `packages/ui/src` through
`@source`; only atoms and molecules carry classes.

Colours are roles (`--paper`, `--ink`, `--accent`…), each a `light-dark()`
pair, registered as Tailwind colours (`bg-paper`, `text-ink`). Tailwind's own
palette is switched off, so only the roles compile.

### Modes and palettes

Readers choose light, dark or automatic mode and a colour palette on
`/settings`. Both are saved to their account and follow them to every device.
A palette is two picked colours (a background or a text colour, plus an
accent); `derivePalette` in `apps/web/src/lib/appearance/` works out the other
fifteen for light and dark mode and keeps text readable (4.5:1) whatever was
picked. Only the picked colours are stored, as `#RRGGBB`. The default palette
is the stylesheet itself, and a setting a reader never chose is stored as null,
so changing the default reaches them.

### AI chat

"Chat with AI" on stories and papers opens a new chat with a prompt about the
item already written. Readers pick the chat on `/settings` (ChatGPT, Claude,
Perplexity or Grok); the choice is `user_settings.chatProvider`, returned by
`settings.get`, so it follows them too. Providers and their prompt URLs live in
`@hackerfeed/entity-state/chat-providers`.
