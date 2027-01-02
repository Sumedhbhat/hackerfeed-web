# Demo data

What previews and tests show. Nothing here comes from production (no user
data); the stories, comments and papers keep real public Hacker News and
Hugging Face titles, links and text, so the UI is judged on what readers
actually see.

## Entities

`entities/` has one file per entity. Each file has:

- the entity's type,
- its demo defaults (`demoStories`, `demoPaper`, `demoUser`, ...), which hold
  every field that doesn't matter to what the UI shows (ids, authors, times,
  scores),
- `createFrom`, which builds one from only the fields that matter. An entity
  stored from another one is created from it: `stories.createFrom(thread)`
  makes the saved copy of a Hacker News story, `favorites.createFrom(story)`
  a favorite of it, and `papers.createFrom(dailyPaper)` the stored paper,
- `rows` (or the feed lists), the instances previews use.

```ts
createFrom({
	kind: "showHn",
	title: "Tidepool",
	text: "...",
	comments: [{ text: "Love it.", replies: [{ text: "Thanks!" }] }],
});
```

- `hn-stories.ts` and `hn-comments.ts`: the Top, New and Best rankings, each an
  array of `createFrom` calls in ranking order, as
  `HackerNewsStoryRecord` and `HackerNewsCommentRecord` from
  `@hackerfeed/entity-state/hacker-news`. Show HN and Ask HN
  posts are the same story type made from the `showHn` or `askHn` template.
  A story in two rankings is declared once above the lists. The feed is newest
  first, so the demo API dates items by id: the higher, the later, ending a few
  minutes ago. Every story and
  comment arrives after a simulated network delay (`DEMO_ITEM_LATENCY_MS` in
  `src/lib/hacker-news/demo-api.ts`), so previews and e2e tests show the same
  loading states readers see.
- `daily-papers.ts`: the demo day's Hugging Face papers, in ranking order, as
  `HuggingFaceDailyPaper` (what ingestion validates and stores).
- The other files are the D1 tables, typed from
  `@hackerfeed/entity-state/tables` and derived from those (papers, authors,
  organizations, keywords, the day's edition) plus the demo reader's own rows
  (saved stories and papers, activity, a palette). `entities/index.ts` lists
  every table with its rows.
- `rss-feeds.ts`: made-up blogs on example domains (unlike the stories and
  papers, no real site's posts are invented). The demo API's `fetch` serves
  them as RSS or Atom, with post times counting back from now; any other
  address goes to the network, where CORS usually stops it, so previews show
  a failed check too. `entities/rss-feeds.ts` and `entities/rss-items.ts`
  hold the two feeds the demo reader already follows; the demo database moves
  their times up to now.
- `hacker-news.ts` serves the feeds as those records, which the app's
  normalization of API responses leaves unchanged; preview builds (`VITE_DEMO_DATA=true`) answer Hacker News requests from it
  (`src/lib/hacker-news/demo-api.ts`). `defaults.ts` holds the demo day
  everything is dated on.

## Where it is used

Cloudflare PR previews and `bun run preview:private` build a static SPA with
`VITE_DEMO_DATA=true`. The demo link (`src/lib/rpc/demo.ts`) runs the API's
own router in the browser, over the database layer's in-memory SQLite
(`@hackerfeed/api-database/in-memory`, built from every migration), which
`src/lib/rpc/demo-database.ts` fills with these rows. Hacker News requests use `src/lib/hacker-news/demo-api.ts`.

Every page starts as Demo Reader (`demo@example.com`) with seeded story and
paper favorites. Changes live in browser memory, shared across client
instances on that page. Refreshing or choosing **Reset demo** restores the
fixtures. There is no WorkOS sign-in, server database or AI connection. AI
stays disabled. Local favorites from an earlier app session
are not imported.

Only `dist/client` is uploaded, as an undeployed version of `hackerfeed-web-dev`
(`infra/preview.run.ts`). Its SPA
fallback supports direct links to stories, papers, favorites, and profiles.
Production keeps SSR, WorkOS, and D1; production builds exclude demo fixtures.

These previews check UI behavior with fixed data. They do not rehearse
migrations, validate D1 queries, or test authentication and AI providers.
Run the backend tests and review the production infrastructure plan in the deploy run separately.
`packages/api/database/src/providers.test.ts` checks that the in-memory
database answers the API's kinds of queries and batches the way local D1 does.

## When the schema changes

`tsc` flags rows missing a new column, since every row is typed from the
schema. `bun run test` also checks the rows (`src/demo-data/fixtures.test.ts`)
and fails, naming the table, row and column, when:

- a column is added and some row lacks it (use `null` only if the column is
  nullable),
- a value has the wrong type, is not one of an enum's values, or is not a
  date in a `...At` / `...Date` column,
- a row references a row that does not exist,
- a table is missing from `entities/index.ts`.

So adding a column usually means adding it to that entity's `createFrom`
(from its source entity where that has it, otherwise a default).

## Checking against the live APIs

`bun run demo-data:compare` fetches a few live Hacker News items and reports
fields the live API returns that no demo item has, or whose type differs.
