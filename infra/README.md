# infra

Everything HackerFeed deploys, as [Alchemy](https://alchemy.run) code. Only CI
applies it; see the [runbook](../docs/infrastructure-runbook.md) for
credentials and the [README](../README.md#infrastructure) for how deploys run.

| File | What it declares |
| --- | --- |
| `app.run.ts` | One stage of the app: database, Workers, WorkOS sign-in. Composes `src/cloudflare` and `src/workos`. |
| `repo.run.ts` | GitHub: environments, the master ruleset, collaborators, the preview sealing key. Composes `src/github`. |
| `preview.run.ts` | One pull request's preview version. |
| `preview-token.ts` | Mints, opens and revokes the five-minute token each preview upload uses (`src/cloudflare/preview-token.ts`). Imports nothing from `node_modules`, so Upload preview runs it without installing. |
| `src/stages.ts` | Everything that differs between `dev` and `prod`: names, URLs, sign-in origins. |
| `people.json` | Who has access. The owner changes it with **Manage access**; anyone else proposes a change in a pull request. |
| `tests/` | Offline plans of every stack against fake providers (`fakes.ts`), plus provider and migration tests. |

Alchemy's API is not documented here; its source is in
`infra/node_modules/@alchemy.run/cloudflare/src` (one folder per Cloudflare product,
e.g. `KV/Namespace.ts`) and `infra/node_modules/@alchemy.run/github/src`. Each
resource's doc comment has examples.

## Adding a resource to the app

Use the database (`src/cloudflare/database.ts`) as the template.

1. If its name differs per stage, add it to `define` in `src/stages.ts`.
2. Declare it in a file under `src/cloudflare/`, one per concern. Pipe
   `Alchemy.RemovalPolicy.protect()` onto anything holding data.
3. Create it in `app.run.ts` and pass it to the Worker that needs it in
   `src/cloudflare/workers.ts`; a resource in `env` becomes a binding. Only
   the API Worker may hold data bindings.
4. Give its resource type an inert provider in `tests/fakes.ts`, or planning
   fails with "Provider not found".
5. Test what matters in `tests/app.test.ts` for both stages: its name, its
   removal policy, and which Worker binds it (`bindingsOf` in
   `tests/plan.ts`; the type string is the resource's, e.g.
   `Cloudflare.D1Database`).
6. Add the same binding to `apps/api/wrangler.jsonc` so local development
   has it.
7. If it's a new kind of Cloudflare resource, add its permission to the dev
   and production tokens in the runbook's table, and tell the owner: the tokens are
   changed by hand, and the next deploy fails until they are.

Run `bunx tsc --noEmit -p . && bunx vitest run` here, and `bun run check` at
the root.
