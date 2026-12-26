# Interest alerts

## What it does

A reader follows topics (a word, a phrase, or a site such as `lwn.net`). Every
30 minutes, on the notification cron, a job fetches the last day's Hacker News
stories with at least 10 points (one request to HN's Algolia search) and, for
each reader who turned alerts on, records an alert for a fresh story (posted
in the last 24 hours) on a followed topic once it passes the reader's points
bar: 300, 150 or 50 points
("Only big stories", "Popular stories", "Anything rising"). At most one story
per topic per run, never more than the reader's daily limit (1 to 10, default
3), never a story already alerted or already opened, never a story on a topic
the reader hid. A topic pauses after two "Not for me" in 14 days. The default
bar is 300 points, the only level the offline test supports; 150 and 50 are
there for readers who want more, untested.

The feeds are untouched. Alerts only decide *when to tell the reader*, never
*what the reader sees*.

## Built on notifications

Alerts are delivered by the notification system, not beside it:

- Notification delivery, which runs right after the alerts job, turns each new
  `interest_alerts` row into a `story_alert` row in `notifications`, once (the
  dedupe key is the alert's ID), the same way it turns a papers edition into a
  `new_papers` notification.
- So a story alert shows in the notifications inbox with the papers, counts
  toward the bell's unread number, is marked read with the rest, and sends a
  Web Push to the reader's browsers when push is on.
- The inbox reads the story from `interest_alerts` with a join; deleting an
  alert deletes its notification (`on delete cascade`).
- The Alerts page (`/alerts`, linked as "Topics" from the inbox) only holds the
  settings, followed and hidden topics, and suggestions. A story alert is
  delivered at once whatever the papers setting is (off, instant or digest);
  the daily limit and the on/off switch on the Alerts page govern it.

Topics the reader opens more often than other popular stories are offered as
suggestions on the Alerts page. A suggestion never alerts until the reader
follows it. Stories the reader was alerted about don't count toward
suggestions, so alerts can't feed their own topics back (a degenerate
feedback loop, DMLS chapter 8).

## Why rules and not a learned model

We replayed the owner's real history (about 600 story reads, August to
December 2026) day by day against every HN story with 10+ points posted that
day, training only on events before each day (no leakage).

| Ranker | P@1 | P@3 | AUC |
| --- | --- | --- | --- |
| Random | 0.02 | 0.04 | 0.51 |
| Final HN points (optimistic: final, not live, points) | 0.50 | 0.37 | 0.92 |
| TF-IDF profile (Rocchio) | 0.09 | 0.07 | 0.57 |
| Naive Bayes lift over the day's stories | 0.09 | 0.08 | 0.58 |
| Per-reader logistic regression, title + site | 0.06 | 0.05 | 0.63 |
| Logistic regression, title + site + log points | 0.52 | 0.39 | 0.92 |

- What the owner reads is mostly what is popular, which is what the front page
  shows. Within points buckets, title words ranked reads at AUC 0.52 to 0.60.
- Adding content to points did not beat points alone at the same alert volume
  (precision about 0.40 for both), and the model's probabilities were
  overconfident (predicted 0.875, actual 0.52).
- Topics with a read rate well above the reader's base rate did help at high
  points on a time split: learn topics from the first two thirds, test on the
  last 47 days. At 500+ points, 35% of topic-matched stories were read against
  29% of all of them; at 300+ points, 26% against 22%. But the learned topics
  mix real interests (anthropic.com, openai.com, gpt, cloudflare) with noise
  ("slow", "self", "world"), so a person has to choose them.
- So, following Rules of ML #1 and #39 and DMLS chapter 6 (beat a baseline
  before adding a model): explicit, explainable rules; learned suggestions the
  reader confirms; and every alert logged with what it promised, so a model can
  be trained later on the labels that matter.

## Labels and monitoring

"Read" is a weak label: it is shaped by what was on screen. The alert itself
gives better labels:

- **opened**: the reader opened the story from its notification
  (`interest_alerts.openedAt`), not from a feed, shown per topic as "3 alerts,
  2 opened from the alert";
- **Useful** and **Not for me**, explicit feedback stored on the alert.

Each alert stores the story's title, URL, points and comment count when it was
sent, the topic, and `rule` (`followed-topic-points-v1`). A future rule or
model can be compared against these logs offline before it alerts anyone.
`interest_alert_settings.lastCheckedAt` shows when the job last ran for the
reader, so a stopped job is visible. Whether the reader saw an alert is the
notification's `readAt`. Each run logs counts only (stories,
readers, alerts, failures).

## Privacy

- Alerts are off until the reader turns them on.
- Topics, settings and alerts are rows keyed by `appUserId`, read and written
  only through `packages/api/features/src/interest-alerts`, and deleted with
  the account (`on delete cascade`). The API tests check that one reader can't
  read, mark or change another's alerts or topics.
- `interest_candidate_stories` holds public Hacker News stories only, no
  reader data, and is pruned after 90 days.
- Nothing leaves Cloudflare: no third-party model or analytics service. Algolia
  receives only a time range.

## Cost

Per run: 1 Algolia request (2 while the 90-day candidate history is being
filled, one UTC day further back per run, about two days in all), one
batched upsert that writes only stories whose points, comments or title
changed, and per opted-in reader one query if they follow nothing, a handful
of indexed queries if they do. Delivery then adds one insert-select over the
last two days of alerts. Filling a past day is best-effort: if it
fails, the run logs it and still alerts. A gap from an outage longer than a
day isn't refilled; it ages out of the 90 days. Suggestions are computed when
the Alerts page loads, over the reader's 90 days. The header asks only for
the notification inbox, as it already did for papers.

## Turning it off

- For everyone: in `packages/api/features/src/feature-flags/config.ts`, keep
  `interestAlerts.enabled` false and empty its `enabledForUserIds` (the owner
  and the demo reader are on through that list). The procedures answer
  `NOT_FOUND`, the page and the inbox's Topics link disappear, and the job
  skips readers the flag is off for. Story alerts already in the inbox stay
  until they age out after 90 days.
- For one reader: they switch alerts off on the page.
- Completely: revert the merge and add a migration that deletes the
  `story_alert` notifications, rebuilds `notifications` without
  `storyAlertId` (and with `editionDate` and `paperCount` required again), and
  drops `interest_alerts`, `interest_topics`, `interest_alert_settings` and
  `interest_candidate_stories`.

## Next

1. Run it for two or three weeks and read the per-topic opened rates and
   feedback. If topic alerts are opened less than the day's biggest stories,
   add a "big story" rule (any story past a high bar) next to topics.
2. Say what arrived in the push itself. Pushes carry no payload today, so the
   browser shows one generic line for papers and stories alike; an encrypted
   payload (RFC 8291) could name the story.
3. Once a few hundred alerts have feedback, fit a small per-reader logistic
   model on the logged alerts (opened or Useful = 1) and run it in shadow next
   to the rule, comparing what each would have sent.
