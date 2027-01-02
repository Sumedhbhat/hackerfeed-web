---
status: accepted
---

# The API as four libraries, one per request layer, ranked by Nx tags

> Amended by [ADR 0003](0003-effect-backend.md): the libraries and their ranks stay, but the oRPC, `authed` and Drizzle client details below describe the API before Effect.

The API was one package, `backend`, next to `apps/api` (its Worker) and `api-client` (the browser's transport), and the three names didn't say who did what. It is now four libraries under `packages/api/`, one per stage a request passes through, and `apps/api` stays the only host:

| Library | Layer | Holds |
| --- | --- | --- |
| `pipeline` | ③ | The HTTP API and the demo's in-memory API: batching, a Sentry span per procedure, domain errors mapped to oRPC codes by base class |
| `features` | ② | Every domain as a folder named after its `entity-state` folder, each with `controller.ts`, `service.ts` and `repository.ts`; `router.ts` lists the controllers |
| `auth` | ① | The WorkOS token check and the reader's principal (`appUserId`, `workosUserId`, `role`), resolved once per request; `authed`, the builder every controller starts from |
| `database` | | The Drizzle client and the migrations |

`api-client` moved into `apps/web/src/lib/rpc/`: it runs in the browser, only web uses it, and it decides nothing. It carries the reader's token to the API, which checks it.

Every Nx project has a `scope:` tag (`api`, `web`, `shared`, `infra`, `tooling`) and a `type:` tag that ranks it. A project may depend only on ranks below its own:

| Rank | `type:` | May depend on |
| --- | --- | --- |
| 1 | `app` | anything below (never another app) |
| 2 | `pipeline` | feature, auth, database, util, contract |
| 3 | `feature` | auth, database, util, contract |
| 4 | `auth` | database, util, contract |
| 5 | `database` | util, contract |
| 6 | `util` | util, contract |
| 7 | `contract` | nothing |

`ui` depends only on `ui`, and `e2e` only on apps. `scope:api` and `scope:web` may use `scope:shared`; web reaches the API only through `type:pipeline`, which only the demo build does. `scope:infra` (the Alchemy stack in `infra`) and `scope:tooling` (`tools/workspace`) depend only on their own scope. `@nx/conformance`'s `enforce-project-boundaries` rule checks this: it reads the project graph, needs no ESLint and no Nx Cloud, and is free from Nx 24.1.0 (released 2026-11-27). The 14-day rule allows that upgrade from 2026-12-11, so until then the tags are declared and the graph satisfies them, but CI doesn't check them yet. The upgrade adds this to `nx.json`:

```json
"conformance": {
  "rules": [{
    "rule": "@nx/conformance/enforce-project-boundaries",
    "options": {
      "depConstraints": [
        { "sourceTag": "scope:api", "onlyDependOnProjectsWithTags": ["scope:api", "scope:shared"] },
        { "sourceTag": "scope:web", "onlyDependOnProjectsWithTags": ["scope:web", "scope:shared", "type:pipeline"] },
        { "sourceTag": "scope:shared", "onlyDependOnProjectsWithTags": ["scope:shared"] },
        { "sourceTag": "scope:infra", "onlyDependOnProjectsWithTags": ["scope:infra"] },
        { "sourceTag": "scope:tooling", "onlyDependOnProjectsWithTags": ["scope:tooling"] },
        { "sourceTag": "type:app", "notDependOnProjectsWithTags": ["type:app"] },
        { "sourceTag": "type:pipeline", "onlyDependOnProjectsWithTags": ["type:feature", "type:auth", "type:database", "type:util", "type:contract"] },
        { "sourceTag": "type:feature", "onlyDependOnProjectsWithTags": ["type:auth", "type:database", "type:util", "type:contract"] },
        { "sourceTag": "type:auth", "onlyDependOnProjectsWithTags": ["type:database", "type:util", "type:contract"] },
        { "sourceTag": "type:database", "onlyDependOnProjectsWithTags": ["type:util", "type:contract"] },
        { "sourceTag": "type:util", "onlyDependOnProjectsWithTags": ["type:util", "type:contract"] },
        { "sourceTag": "type:contract", "onlyDependOnProjectsWithTags": [] },
        { "sourceTag": "type:ui", "onlyDependOnProjectsWithTags": ["type:ui"] },
        { "sourceTag": "type:e2e", "onlyDependOnProjectsWithTags": ["type:app"] }
      ]
    }
  }]
}
```

This replaces ADR 0001's "boundaries from existing tools" choice and the Biome rule that kept `api-client` off the backend.

## Considered options

- **A library per domain.** Rejected as more structure than seven small domains need. The cost is that Nx checks rules between projects, not between folders: inside `features`, one domain importing another, or writing another's table, is left to review.
- **Fewer than four libraries.** `auth` reads `app_users`, so it needs the database; every controller in `features` starts from `auth`'s builder. With the database inside `features`, the two would depend on each other, which Nx rejects as a cycle.
- **Roles from WorkOS claims.** Rejected: WorkOS proves identity only. Every reader has the `base-user` role until roles are stored in D1, in tables `auth` will own.
- **Biome `noRestrictedImports` per folder.** Rejected: it matches import strings, not the project graph, and doesn't see `package.json` dependencies.

## Consequences

- Each table is written only by its owning folder in `features`, and other folders may read it in a join. `hacker-news/` is the only writer of `stories`.
- Services take `appUserId`; nothing below the controller sees a token or a WorkOS user.
- Calls the browser makes in the same tick share one request, and the API checks the token and looks up the reader once for all of them.
- `featureFlags.get` is part of the contract. `GET /api/feature-flags` answers the same for one release, for tabs opened before it. When that route goes, so does the `./feature-flags` export from `features`, which only the route uses.
- **Rolling back:** the old web bundle works with the new API, but the new bundle's batched calls fail against the old API. To undo this change, restore the web Worker first, to the last version deployed before this change: find its ID with `wrangler deployments list --name hackerfeed-web`, then run `wrangler rollback <that-version-id> --name hackerfeed-web`. Without an ID, `wrangler rollback` only steps back one version, which may still be a batching build. Revert the API only after the web rollback succeeds. Reverting the merge alone deploys the old API before the old web Worker, so a failed web deploy would leave the new bundle talking to the old API.
