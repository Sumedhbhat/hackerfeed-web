# Infrastructure runbook

Alchemy (`infra/`) declares Cloudflare, WorkOS sign-in and GitHub settings; only
CI applies them. This runbook creates the credentials Alchemy needs, moves
production off Terraform, and lists what stays manual. Never commit these values
(`.env*`, `.dev.vars`, the repo) or take them from a personal Wrangler or WorkOS
login.

## Credentials

| Credential | Stored in | Used by |
| --- | --- | --- |
| Cloudflare token, dev | `dev` secret `CLOUDFLARE_API_TOKEN` | dev stage |
| Cloudflare token, production | `production` secret `CLOUDFLARE_API_TOKEN` | prod stage, repository stack |
| WorkOS staging API key | `dev` secret `WORKOS_API_KEY` | dev sign-in |
| WorkOS production API key | `production` secret `WORKOS_API_KEY` | prod sign-in |
| GitHub App | `production` variables `ALCHEMY_GITHUB_APP_CLIENT_ID`, `ALCHEMY_GITHUB_APP_ID`, secret `ALCHEMY_GITHUB_APP_PRIVATE_KEY` | repository stack, Manage access |
| Preview minter | `preview-token` secret `CLOUDFLARE_API_TOKEN` | Upload preview `token` and `revoke` jobs |
| Preview sealing key | `preview` and `preview-token` secret `PREVIEW_TOKEN_KEY`, written by `infra/src/github/preview.ts` | handing each upload token between jobs |

All four environments need the variable `CLOUDFLARE_ACCOUNT_ID`; an account ID
isn't a secret. `dev` and `production` also need the secrets
`VITE_WORKOS_CLIENT_ID` (that WorkOS environment's client ID), `VITE_SENTRY_DSN`
and `SENTRY_AUTH_TOKEN`. No environment stores a token that can upload previews.

`VAPID_PUBLIC_KEY` and `VAPID_PRIVATE_KEY` are optional: with both, the API
sends Web Push and the web build offers it; otherwise notifications stay in the
in-app inbox. Only `production` has them.

## Cloudflare tokens

Create each under **Manage Account** > **Account API Tokens** > **Custom token**
(account-owned tokens outlive their creator): this account only, no zones,
90-day expiry.

| Permission | dev | production | preview minter | Why |
| --- | --- | --- | --- | --- |
| **Workers Scripts: Edit** | yes | yes | no | Uploads Workers and the state store Worker (newer dashboards: Workers Admin). |
| **D1: Edit** | yes | yes | no | Creates or adopts the database, applies migrations. |
| **Secrets Store: Edit** | yes | yes | no | Reads the state store's token and key. |
| **Account API Tokens: Edit** | no | no | yes | Creates and deletes each upload token. |
| **Workers Scripts: Read** | no | no | yes | Finds the dev web Worker's ID for the token policy. |

### Preview uploads

The minter can create any token, so it is the most powerful credential. It lives
only in `preview-token`, never meets pull request files, and is made by hand so
it stays out of Alchemy's state (readable with the dev token). Any step can read
every secret in its job, so Upload preview splits the work into three jobs:

1. `token` (`preview-token`): checks out only `.github/actions/check-pull-request`
   and `.github/actions/preview-token`, installs nothing, pins actions by commit.
   It mints only if the pull request is open against master, its head is still
   the built commit, and the demo artifact exists; re-running this job
   re-checks. It creates
   `hackerfeed-preview-pr-<number>` (Individual Workers Editor on
   `hackerfeed-web-dev`, plus Workers Scripts Read), expiring in five minutes,
   and passes it on sealed with AES-256-GCM, since GitHub drops outputs that
   hold secrets.
2. `upload` (`preview`): opens the token and uploads the demo.
3. `revoke` (`preview-token`): always deletes the token, then any expired
   `hackerfeed-preview-pr-*` tokens left by earlier runs.

Limits and risks:

- The upload token can also deploy, configure and set secrets on
  `hackerfeed-web-dev`, and read every Worker's code; the old stored token
  could too.
- The key opens nothing alone, but the upload job can read it and sealed tokens
  appear in public logs, so a stolen key opens each run's token while it lives.
  If it leaks, rotate it (below).
- Minting is open to whoever can change master's workflows: the owner, admins
  (who can merge without code-owner review) and the Manage access app. No other
  workflow may use `environment: preview-token`.
- A cancelled run's token expires; the next `revoke` deletes it. Retry with
  **Re-run all jobs**; re-running only `upload` reuses a revoked token.

Both stages share one account and state store, so the dev token can still change
production Workers and read production's database. To isolate them, give `dev` a
second Cloudflare account's ID and token and set its workers.dev subdomain in
`infra/src/stages.ts`.

## WorkOS keys

Copy the **staging** API key into `dev` and the **production** key into
`production`. WorkOS keys can't be scoped (each is admin over its environment),
so they go only in master-only environments.

## GitHub App

1. Under **Settings** > **Developer settings** > **GitHub Apps**, create an app
   without a webhook and these repository permissions, read and write:
   **Administration** (environments, ruleset, collaborators), **Environments**
   (preview secret), **Contents** (Manage access commits `people.json`).
2. Install it on this repository only; generate a private key.
3. Store the client ID and app ID as `production` variables and the key as a
   `production` secret.

Its tokens last an hour and are minted only in `production` jobs. The ruleset
lets it push to master, which only Manage access does.

## Guards

- Every environment accepts only master, which changes only through pull
  requests the owner approved (`.github/CODEOWNERS`; new pushes dismiss
  approval), Dependabot's included. Its security fixes auto-merge once approved.
- `production` needs approval from an admin: the owner or `infra/people.json`'s
  `admins`.
- Pull request code never runs beside a token: Preview builds the demo without
  secrets, and Upload preview runs master's code on those files with the
  five-minute token above. The minter never shares a runner with them.
- Deploy jobs build before any step holds a token, and give each token only to
  the steps that use it.
- Manage access runs only for the owner, on master, after approval, and
  validates `people.json` first. A production run whose commit is no longer
  master's head skips repository settings, so a late approval can't undo a
  newer access change.
- Stages other than `dev` and `prod` fail before planning. Databases can't be
  deleted or replaced; removing an environment from code keeps it and its
  secrets.

## First run (from Terraform)

1. Before adding credentials, limit `dev`, `production`, `preview` and
   `preview-token` to master by hand and make `production` require the owner's
   review; new environments accept every branch until then. Alchemy adopts
   these settings. Just before merging, delete `preview`'s
   `CLOUDFLARE_API_TOKEN` (Terraform's, which can deploy production's web
   Worker); previews stop until the merge.
2. Create the credentials above and the GitHub App variables.
3. Merge. `dev` deploys the state store Worker (`alchemy-state-store`) and the
   dev database, Workers and WorkOS settings.
4. Approve `production`. Alchemy adopts `hackerfeed`, `hackerfeed-api`,
   `hackerfeed-web`, the environments and the ruleset, copies Wrangler's
   migration history, writes the sealing key, and registers (or adopts) the
   production redirect URI and CORS origin in WorkOS.
5. Check the API binds the same database UUID, sign-in works on both stages,
   and a pull request gets a preview. Cloudflare doesn't document the
   asset-upload call under the per-Worker Editor role; if the first preview
   fails there, widen `previewPolicies` in
   `.github/actions/preview-token/src/preview-token.ts`.
6. Once production succeeds, revoke Terraform's `hackerfeed-ci-deploy` and
   `hackerfeed-ci-preview`: `preview` can read Terraform's state, which holds
   the deploy token. Keep `hackerfeed-terraform-state` and its database while a
   revert is possible; a revert re-creates the tokens.
7. Then export that database
   (`wrangler d1 export hackerfeed-terraform-state --remote --output terraform-state.sql`),
   encrypt it offline, and delete the Worker and database.

### Rolling back

Wrangler reads only `d1_migrations`, which Alchemy stops writing, so after a
revert it would re-run migrations Alchemy applied. Copy their names first:

```sql
INSERT INTO d1_migrations (name)
SELECT name FROM __alchemy_migrations
WHERE name NOT IN (SELECT name FROM d1_migrations);
```

Roll a Worker back from the dashboard's deployment list. Previews no longer
upload to production Workers, so the previous deployment is the previous
release.

## Turn on minted previews

In order; until step 1, any pusher could read a minter stored in
`preview-token`.

1. Create `preview-token` limited to master (or let a production deploy create
   it) and confirm its branch policy under **Settings** > **Environments**.
2. Approve a production deploy to write `PREVIEW_TOKEN_KEY`.
3. Create the preview minter and store it in `preview-token`, next to the
   `CLOUDFLARE_ACCOUNT_ID` variable.
4. Remove **Account API Tokens: Edit** from the production token.
5. Check a pull request gets a preview and no `hackerfeed-preview-pr-*` token
   remains.

## Rotate or revoke

Preview tokens are deleted after their upload and expire in five minutes. If the
sealing key may have leaked, change the `Random` id in
`infra/src/github/preview.ts`, deploy production, and delete any live
`hackerfeed-preview-pr-*` token (the old key opens tokens already sealed with
it).

Rotate the stored Cloudflare tokens (minter included), WorkOS keys and GitHub
App key by hand: create the new one, update the secret, run the workflow, revoke
the old one. If one is exposed, revoke it at once, replace it, and check recent
runs and the Cloudflare, WorkOS and GitHub audit logs.

## What stays manual

| Setting | Why |
| --- | --- |
| WorkOS sign-out redirects, sign-in endpoint, branding, auth methods | Dashboard only. |
| WorkOS members, environments, API keys | Only WorkOS's gated Platform API. |
| App roles such as admin | Every reader is `base-user`; roles are planned in D1. |
| GitHub teams and non-push roles | Need an organization. |
| The credentials above | Alchemy needs them to start. |
