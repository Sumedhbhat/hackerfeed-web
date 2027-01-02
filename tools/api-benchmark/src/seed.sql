-- A reader with a few months of use, and today's edition of 30 papers.
WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n WHERE i < 400)
INSERT INTO stories (id, hnStoryId, title, url, score, hnPostedAt, authorUsername, commentCount, commentIds)
SELECT 'story-' || i, i, 'A story about databases, part ' || i, 'https://example.com/posts/' || i, i, '2026-06-20 12:00:00', 'author' || i, 2, '[1,2]' FROM n;

INSERT INTO app_users (id, workosUserId) VALUES ('reader', 'user_reader');
INSERT INTO user_settings (appUserId, theme, paletteId, chatProvider, timeZone) VALUES ('reader', 'dark', 'palette-1', 'claude', 'Asia/Kolkata');
INSERT INTO palettes (id, appUserId, name, baseRole, baseColor, accentColor) VALUES ('palette-1', 'reader', 'Sunset', 'background', '#FFF6D5', '#7C3AED');

INSERT INTO favorites (id, appUserId, storyId, createdAt)
SELECT 'favorite-' || hnStoryId, 'reader', id, datetime('2026-06-01', hnStoryId || ' minutes') FROM stories WHERE hnStoryId <= 50;

WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n WHERE i < 1000)
INSERT INTO activity_events (appUserId, action, storyId, occurredAt, lastUpdatedBy)
SELECT 'reader', 'story.read', 'story-' || (1 + i % 400), datetime('now', '-' || i || ' hours'), 'reader' FROM n;

WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n WHERE i < 30)
INSERT INTO hf_papers (id, arxivId, title, summary, aiSummary, paperPublishedAt, upvotes, discussionId, createdAt, updatedAt)
SELECT 'paper-' || i, printf('2606.%05d', i), 'A paper about language models, part ' || i, printf('%.1200c', 'x'), printf('%.300c', 'y'), '2026-06-19T00:00:00.000Z', i, 'discussion-' || i, '2026-06-20', '2026-06-20' FROM n;

INSERT INTO hf_daily_paper_entries (id, editionDate, paperId, entryPublishedAt, rank, createdAt, updatedAt)
SELECT 'entry-' || upvotes, '2026-06-20', id, '2026-06-20T00:00:00.000Z', upvotes, '2026-06-20', '2026-06-20' FROM hf_papers;

INSERT INTO hf_ingestion_runs (id, editionDate, status, startedAt, finishedAt, sourceUrl, limitValue, sortValue, createdAt, updatedAt)
VALUES ('run', '2026-06-20', 'success', '2026-06-20', '2026-06-20', 'https://huggingface.co/api/daily_papers', 100, 'trending', '2026-06-20', '2026-06-20');

WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n WHERE i < 150)
INSERT INTO hf_authors (id, hfAuthorId, name, createdAt, updatedAt)
SELECT 'author-' || i, 'author-' || i, 'Author ' || i, '2026-06-20', '2026-06-20' FROM n;

INSERT INTO hf_paper_authors (id, paperId, authorId, position, createdAt, updatedAt)
SELECT id, 'paper-' || (1 + rowid % 30), id, 1 + rowid / 30, '2026-06-20', '2026-06-20' FROM hf_authors;

INSERT INTO hf_paper_keywords (id, paperId, keywordOriginal, keywordNormalized, position, createdAt, updatedAt)
SELECT 'keyword-' || rowid, 'paper-' || (1 + rowid % 30), 'Keyword ' || rowid, 'keyword ' || (rowid % 41), 1 + rowid / 30, '2026-06-20', '2026-06-20' FROM hf_authors;
