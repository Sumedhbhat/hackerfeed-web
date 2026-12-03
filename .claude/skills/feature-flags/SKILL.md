---
name: feature-flags
description: Add, enable, disable, target or remove a HackerFeed feature flag. Use when a feature should be hidden, rolled out to specific users, turned on or off for everyone, or when a flag is no longer needed. Flags live in code (names in packages/entity-state/src/feature-flags/models.ts, rules in packages/api/features/src/feature-flags/config.ts); there is no flag service.
---

# Feature flags

HackerFeed's flags are a TypeScript object on the server. Changing one means
editing that object and deploying. There is no dashboard, no env var and no
third-party flag service, so don't add one.

## How it works

| Piece | File | Role |
| --- | --- | --- |
| Names | `packages/entity-state/src/feature-flags/models.ts` | `featureFlagNames`, the one list both sides type-check against. |
| Config | `packages/api/features/src/feature-flags/config.ts` | Every flag: `description`, `enabled`, optional `enabledForUserIds`. The API sends the browser only booleans, but the config isn't secret: the repo is public, and the demo build bundles whatever the oRPC router imports. |
| Evaluator | `packages/api/features/src/feature-flags/service.ts` | `evaluateFeatureFlags(workosUserId)` returns all flags for a reader. `isFeatureEnabled(name, workosUserId)` checks one flag inside API code. |
| API | `featureFlags.get` in the contract, served by `packages/api/features/src/feature-flags/controller.ts` | Returns `{ [name]: boolean }` for the signed-in reader. Like every procedure, it answers `401` without a valid token. `GET /api/feature-flags` returns the same flags as `{ flags }` for tabs opened before this procedure existed; remove it after the next release. |
| Client fetch | `apps/web/src/lib/feature-flags/client.ts` | `fetchFeatureFlags()` calls `featureFlags.get` through the app's API client, which sends the AuthKit bearer token. The flag names and types come from `@hackerfeed/entity-state/feature-flags`. |
| Hooks | `apps/web/src/hooks/useFeatureFlags.ts` | `useFeatureFlag(name)` returns a boolean. The query runs only once someone is signed in and is keyed by user id, so signing in again refetches. |
| Gate | `SessionGate` in `apps/web/src/routes/__root.tsx` | Holds every non-public page until both the auth state and that session's flags are known. |

How a flag evaluates: `enabled: true` turns it on for every signed-in user.
Otherwise it is on only for users listed in `enabledForUserIds`. Signed-out
visitors never get flags; every page but sign-in is behind `SessionGate`.

It fails closed. If the flags request fails or a name is missing from the
response, `useFeatureFlag` returns `false`. The app still loads, with every
flag off.

## Add a flag

1. Add the name, in camelCase after the feature, to `featureFlagNames` in
   `entity-state`. Then add its entry to `featureFlags` in `config.ts`; the
   config must have one for every name, so it won't compile until you do:
   ```ts
   newThing: {
   	description: "What it gates (routes, buttons) and why it's off.",
   	enabled: false,
   },
   ```
   The client and the server both type-check against that name.
2. **Enforce it on the server** for every endpoint the feature uses. Hiding UI
   only hides it; anyone can still call the API. In the domain's
   `controller.ts`, check
   `isFeatureEnabled("newThing", context.principal.workosUserId)` and, when
   it's off, throw `new ORPCError("NOT_FOUND")`. The browser sees `NOT_FOUND`.
3. Hide the UI with `const on = useFeatureFlag("newThing")`. Call the hook at
   the top of the component, before any early return. For a whole route, render
   `<Navigate to="/" replace />` when the flag is off.
4. Tests:
   - Server: inject the flag check, e.g. `isEnabled: () => false`, and assert
     the 404 plus that the service was never called. Evaluation tests pass a
     config object, as in `service.test.ts`. Don't assert on the live
     `featureFlags` values; they change on purpose.
   - Components: mock the hook so no real request is made:
     ```ts
     const flagsMock = vi.hoisted(() => ({ newThing: true }));
     vi.mock("#/hooks/useFeatureFlags", () => ({
     	useFeatureFlag: (name: keyof typeof flagsMock) => flagsMock[name],
     }));
     ```
     Any test that renders a component calling `useFeatureFlag` without this
     mock will try to call `featureFlags.get` (ECONNREFUSED noise, or
     "No QueryClient set").
5. Run `bun run check && bun run test`.

## Turn a flag on or off

- **For specific users:** add their WorkOS user id (`user_01…`) to
  `enabledForUserIds`. Find it in the WorkOS dashboard (Users), or on the
  `user.id` of their Sentry events. Leave a short comment saying who it is.
- **For everyone:** set `enabled: true`.
- **Off again:** set `enabled: false` and/or remove the ids.

Each of these takes effect on deploy. Open clients refetch flags on the next
sign-in, page load, or window focus once the 5-minute stale time has passed.

## Remove a flag

Once a feature is permanently on (or deleted):

1. Delete its name from `featureFlagNames` and its entry from `config.ts`.
   TypeScript then flags every `useFeatureFlag("name")` /
   `isFeatureEnabled("name", …)` call, giving you the full list of usages.
2. Delete the gating code. Keep the feature's code path if it shipped, or
   delete the feature if it didn't.
3. Drop the now-unused `isEnabled`-style dependencies and their flag-off tests.

## Rules

- Flags are not secrets and not permissions. Never gate access to someone
  else's data with a flag; use auth checks for that.
- Keep the config declarative, with no network calls or database reads, so
  `featureFlags.get` stays fast and app start isn't slowed down.
- `Header`/`Footer` render outside `SessionGate`, so flags may still be
  loading there. `useFeatureFlag` returns `false` until they arrive.
