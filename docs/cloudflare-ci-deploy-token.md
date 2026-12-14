# Cloudflare CI tokens

GitHub stores one Cloudflare token: the Alchemy token, in the `production`
environment. Alchemy (`infra/alchemy.run.ts`) uses it to mint every other token
CI needs, so they are created, scoped, rotated and revoked in code. This runbook
creates the Alchemy token and the GitHub App that lets Alchemy write the
preview environment's secret. Both are for GitHub Actions only; do not reuse a
developer's local Wrangler OAuth session or put its credentials in GitHub.

| Credential | Defined in | Stored in | Used by |
| --- | --- | --- | --- |
| Alchemy token | this runbook | GitHub `production` secret `CLOUDFLARE_API_TOKEN` | Alchemy, its state store |
| GitHub App | this runbook | `production` variable `ALCHEMY_GITHUB_APP_CLIENT_ID`, secret `ALCHEMY_GITHUB_APP_PRIVATE_KEY` | Alchemy, to write the preview secret |
| `hackerfeed-ci-deploy` | `infra/alchemy.run.ts` | Alchemy state (production only) | migrations, Worker deploys |
| `hackerfeed-ci-preview` | `infra/alchemy.run.ts` | GitHub `preview` secret `CLOUDFLARE_API_TOKEN` | PR version uploads |

## What the workflow does

On pushes to `master` (and manual dispatch), the workflow first runs the checks
(audit, lint, typecheck, tests) without approval. Then one `production` job,
the only one that waits for approval:

1. Mints a one-hour GitHub App token that can only write this repository's
   environment secrets.
2. Bootstraps or signs in to Alchemy's state store, plans the `prod` stage into
   the run summary, then deploys it: the database `hackerfeed`, both tokens
   and the preview secret.
3. Builds the app, then reads the database identity and the deploy token from
   the stack's outputs. Later steps use the deploy token, not the stored one.
4. Applies remote migrations and deploys `hackerfeed-api`, then
   `hackerfeed-web`, with their production secrets.

`.github/workflows/preview.yaml` uses the `preview` environment for same-repo,
non-Dependabot pull requests. It builds a static fixture demo and uploads only
`dist/client` as a version of `hackerfeed-web` with `wrangler.preview.jsonc`,
using the preview token, which holds the per-Worker Editor role on
`hackerfeed-web` and nothing else. The workflow never deploys the version,
though Editor would allow it. Pull requests never
read Alchemy state: its store has no read-only access.

## Create the Alchemy token

1. In Cloudflare, go to **Manage Account** > **Account API Tokens** >
   **Create Token** > **Custom token**. An account-owned token survives its
   creator leaving. Name it, for example, `github-hackerfeed-alchemy`.
2. Add exactly these account permissions:

   | Permission | Why it is needed |
   | --- | --- |
   | **Account API Tokens: Edit** | Mints, rotates and revokes the deploy and preview tokens. |
   | **Workers Scripts: Edit** | Deploys and upgrades Alchemy's state store Worker, and lets Alchemy grant Workers access to the minted tokens. |
   | **Secrets Store: Edit** | Reads the state store's bearer token and encryption key. Alchemy creates them on first run. |
   | **D1: Edit** | Adopts and manages the D1 database, and lets Alchemy grant D1 access. |

3. Under **Account Resources**, include only the account that owns
   `hackerfeed-web`. Leave **Zone Resources** empty.
4. Set the expiration to **90 days**, create the token and copy it once.

## Create the GitHub App

1. Under your GitHub account's **Settings** > **Developer settings** >
   **GitHub Apps**, create an app with no webhook and one repository
   permission: **Environments: Read and write**.
2. Install it on this repository only.
3. Generate a private key.

The app is not a person, its installation tokens last an hour, and it can't
push code, read secrets or change environment protection rules: Alchemy
writes secrets only, and the environments themselves stay configured by hand.
Managing them in code too would need **Administration: write**, which can
change any repository setting.

## Store them in GitHub

- `production` (deploy job only, `master` only, with a required reviewer):
  secret `CLOUDFLARE_API_TOKEN`, secret `ALCHEMY_GITHUB_APP_PRIVATE_KEY`,
  variable `ALCHEMY_GITHUB_APP_CLIENT_ID` (the app's client ID), and the app secrets `VITE_SENTRY_DSN`,
  `VITE_WORKOS_CLIENT_ID` and `SENTRY_AUTH_TOKEN`.
- `preview`: `CLOUDFLARE_ACCOUNT_ID` only. Alchemy writes its
  `CLOUDFLARE_API_TOKEN`; never set it by hand, and never add the Alchemy
  token here: it can mint any token.
- Both: `CLOUDFLARE_ACCOUNT_ID`, an identifier rather than a secret.

Do not commit any of these values to `.env*`, `.dev.vars` or the repository.

## First run (moving from Terraform)

1. Give the stored token **Secrets Store: Edit** and add the GitHub App.
2. Run the deploy workflow. The first run deploys the state store Worker
   (`alchemy-state-store`), adopts `hackerfeed` by name, mints new deploy and
   preview tokens and writes the preview secret.
3. Check that the API still binds the same database UUID as before, and open
   a PR to check that its preview upload works with the per-Worker preview
   token. Cloudflare documents `wrangler versions upload` with that role, but
   not yet together with `--preview-alias`.
4. Keep everything Terraform used until you are sure you won't revert: the
   older `hackerfeed-ci-deploy` and `hackerfeed-ci-preview` tokens, the state
   Worker `hackerfeed-terraform-state` and its D1 database. A revert runs
   Terraform's pre-approval plan with the old preview token from its state, so
   revoking that token first breaks the revert.
5. When the rollback window closes, export the Terraform state database
   (`wrangler d1 export hackerfeed-terraform-state --remote --output terraform-state.sql`),
   encrypt the file and keep it offline, then revoke the two older tokens and
   delete the Worker and the database.

## Rotate or revoke

Alchemy replaces each minted token on the first production run of every 30-day
period (`infra/src/ci-token.ts`), and each expires 90 days after its period
starts, so a token only lapses if production goes about 60 days without a run.
To replace one now, delete it in Cloudflare and run the deploy workflow with
**force** checked: a normal run compares against state and would not notice
the token is gone.

Rotate the Alchemy token and the GitHub App key by hand: create the replacement,
update the `production` secret, run the workflow, then revoke the old one. If a
credential is exposed, revoke it immediately, replace it as above, and review
recent workflow runs and Cloudflare audit activity.

## When this must change

Add permissions to a minted token in `infra/alchemy.run.ts` whenever a workflow
uses a new Cloudflare resource. The Alchemy token needs every permission it
grants, and its own permissions change here, by hand.

## References

- [Alchemy: CI](https://alchemy.run/environments/ci)
- [Alchemy: Cloudflare state store](https://alchemy.run/state-store)
- [Alchemy: GitHub Actions config](https://alchemy.run/github/actions-config)
- [Cloudflare: GitHub Actions deployments](https://developers.cloudflare.com/workers/ci-cd/external-cicd/github-actions/)
- [GitHub: create-github-app-token](https://github.com/actions/create-github-app-token)
