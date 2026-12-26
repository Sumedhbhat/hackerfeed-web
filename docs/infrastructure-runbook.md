# Infrastructure runbook

Alchemy (`infra/`) declares HackerFeed's Cloudflare resources, its WorkOS
sign-in settings and its GitHub settings, and only CI applies them. A few
credentials have to exist before Alchemy can run; this runbook creates them,
moves production over from Terraform, and lists what stays manual. None of
these values may be committed to `.env*`, `.dev.vars` or the repository, and
none comes from a developer's own Wrangler or WorkOS login.

## Credentials

| Credential | Stored in | Used by |
| --- | --- | --- |
| Cloudflare token for dev | `dev` secret `CLOUDFLARE_API_TOKEN` | Alchemy, dev stage |
| Cloudflare token for production | `production` secret `CLOUDFLARE_API_TOKEN` | Alchemy, prod stage and repository stack |
| WorkOS staging API key | `dev` secret `WORKOS_API_KEY` | dev sign-in settings |
| WorkOS production API key | `production` secret `WORKOS_API_KEY` | prod sign-in settings |
| GitHub App | `production` variables `ALCHEMY_GITHUB_APP_CLIENT_ID`, `ALCHEMY_GITHUB_APP_ID`, secret `ALCHEMY_GITHUB_APP_PRIVATE_KEY` | repository stack, Manage access |
| `hackerfeed-ci-preview` | minted by `infra/src/github/preview.ts` into `preview` secret `CLOUDFLARE_API_TOKEN` | PR preview uploads |

Each of `dev` and `production` also needs `CLOUDFLARE_ACCOUNT_ID` and the build
values `VITE_WORKOS_CLIENT_ID` (that WorkOS environment's client ID),
`VITE_SENTRY_DSN` and `SENTRY_AUTH_TOKEN`. `preview` needs only
`CLOUDFLARE_ACCOUNT_ID`; Alchemy writes its token.

`VAPID_PUBLIC_KEY` and `VAPID_PRIVATE_KEY` are optional, per environment. With
both set, the API Worker sends Web Push and the web build offers it; with either
missing, notifications stay in the in-app inbox. `production` has them; `dev`
does not, so dev has no push.

## Create the Cloudflare tokens

In Cloudflare, go to **Manage Account** > **Account API Tokens** > **Create
Token** > **Custom token**. Account-owned tokens survive their creator leaving.
Create two, each limited to the account that owns HackerFeed, with no zone
resources and a 90-day expiry:

| Permission | dev | production | Why |
| --- | --- | --- | --- |
| **Workers Scripts: Edit** | yes | yes | Uploads Workers and the state store Worker. Cloudflare's newer dashboards may call it Workers Admin. |
| **D1: Edit** | yes | yes | Creates or adopts the database and applies migrations. |
| **Secrets Store: Edit** | yes | yes | Reads the state store's bearer token and key. |
| **Account API Tokens: Edit** | no | yes | Mints and rotates the preview token. |

Both stages share one account and one state store, so the dev token can still
change production Workers and read production's database. Real isolation needs
a second Cloudflare account for dev: give the `dev` environment that account's
ID and token and set its workers.dev subdomain in `infra/src/stages.ts`.

## Create the WorkOS keys

In the WorkOS dashboard, copy the **staging** environment's API key into
`dev` and the **production** environment's key into `production`. WorkOS keys
can't be scoped: each is admin over its environment, users included, so it only
ever goes into a master-only environment.

## Create the GitHub App

1. Under **Settings** > **Developer settings** > **GitHub Apps**, create an
   app with no webhook and these repository permissions:
   **Administration: Read and write** (environments, the ruleset,
   collaborators), **Environments: Read and write** (the preview secret) and
   **Contents: Read and write** (Manage access commits `people.json`).
2. Install it on this repository only and generate a private key.
3. Store its client ID and app ID as `production` variables and the key as a
   `production` secret.

Installation tokens last an hour and are minted only in jobs that use the
`production` environment. The master ruleset lets this app push to master,
which only the Manage access workflow does.

## Guards

- Every environment accepts only master, and master only changes through
  pull requests the owner approved (`.github/CODEOWNERS`; a new push dismisses
  the approval). That includes Dependabot's: anyone who can push can add
  commits to its branches. Its security fixes merge automatically once the
  owner approves.
- `production` needs an admin's approval; admins are the owner and
  `infra/people.json`'s `admins`.
- Pull request code never runs next to a token. The Preview workflow builds
  the static demo with no secrets; Upload preview runs master's code, checks
  that the files came from the pull request's head, and uploads them with the
  preview token, which can only touch `hackerfeed-web-dev`.
- Each deploy job builds before any step holds a token, and passes each token
  only to the steps that use it.
- Manage access runs only for the owner, on master, after approval, and
  validates `people.json` before committing it. A production run whose commit
  is no longer master's head skips repository settings, so an old run approved
  late can't undo a newer access change.
- Stage names other than `dev` and `prod` fail before planning. Databases are
  protected from deletion and replacement; removing an environment from code
  leaves it and its secrets in place.

## First run (moving from Terraform)

1. Before adding any credential, protect the environments by hand, as
   Alchemy will declare them: `dev`, `production` and `preview` limited to the
   `master` branch, and `production` requiring the owner's review. A new
   environment accepts every branch until then. Alchemy adopts these settings
   on its first run. Delete `preview`'s `CLOUDFLARE_API_TOKEN` now: it is
   Terraform's preview token, which can deploy the production web Worker.
   Pull request previews stop working from here until the merge, so do this
   just before merging.
2. Create the credentials above, plus the GitHub App variables.
3. Merge. The `dev` job deploys the state store Worker (`alchemy-state-store`)
   and creates the dev database, Workers and WorkOS settings.
4. Approve `production`. Alchemy adopts `hackerfeed`, `hackerfeed-api`,
   `hackerfeed-web`, the environments and the master ruleset, copies Wrangler's
   migration history, mints the preview token for the dev web Worker and
   registers the production redirect URI and CORS origin in WorkOS, adopting
   them if they already exist.
5. Check that the API still binds the same database UUID, that sign-in works
   on both stages, and that a pull request gets a preview. Cloudflare documents
   version uploads with the per-Worker Editor role, but not the asset-upload
   call Alchemy makes with it; if the first preview fails there, widen the
   preview token in `infra/src/github/preview.ts`.
6. Revoke Terraform's tokens, `hackerfeed-ci-deploy` and the old
   `hackerfeed-ci-preview`, as soon as the first production run succeeds:
   Terraform's state server lets the `preview` environment read Terraform's
   state, which holds the deploy token. Keep the Worker
   `hackerfeed-terraform-state` and its database until you are sure you
   won't revert; a revert re-creates the tokens on its first apply.
7. When that window closes, export the Terraform state database
   (`wrangler d1 export hackerfeed-terraform-state --remote --output terraform-state.sql`),
   encrypt it and keep it offline, then delete the Worker and the database.

### Rolling back

Reverting the move makes Wrangler apply migrations again, and it reads only
`d1_migrations`, which Alchemy stops writing. Any migration Alchemy applied
after the move would run twice, so first copy those names across:

```sql
INSERT INTO d1_migrations (name)
SELECT name FROM __alchemy_migrations
WHERE name NOT IN (SELECT name FROM d1_migrations);
```

A Worker can be rolled back from the dashboard's deployment list. PR previews
no longer upload to production Workers, so the previous deployment there is
always the previous release.

## Rotate or revoke

Alchemy replaces the preview token on the first production run of each 30-day
period and deletes the old one. To replace it now, delete it in Cloudflare and
run the deploy workflow with **force** checked.

Rotate the stored Cloudflare tokens, WorkOS keys and the GitHub App key by
hand: create the replacement, update the secret, run the workflow, then revoke
the old one. If a credential is exposed, revoke it at once, replace it, and
review recent workflow runs and the Cloudflare, WorkOS and GitHub audit logs.

## What stays manual

| Setting | Why it isn't in code |
| --- | --- |
| WorkOS sign-out redirects, sign-in endpoint, branding, auth methods | No public API; only the dashboard. |
| WorkOS dashboard members, environments, API keys | Only WorkOS's gated Platform API. |
| App roles such as admin | The app gives every reader `base-user`; roles are planned in D1, not WorkOS. |
| GitHub teams and roles other than push | Personal repositories have neither; they need an organization. |
| The credentials in this runbook | Alchemy needs them to start. |
