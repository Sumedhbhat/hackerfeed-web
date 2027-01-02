CREATE TABLE `rss_feeds` (
	`id` text PRIMARY KEY NOT NULL,
	`appUserId` text NOT NULL,
	`url` text NOT NULL,
	`title` text NOT NULL,
	`siteUrl` text,
	`description` text,
	`lastFetchedAt` text NOT NULL,
	`lastProblem` text,
	`enabled` integer DEFAULT true NOT NULL,
	`createdAt` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	FOREIGN KEY (`appUserId`) REFERENCES `app_users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `rss_feeds_appUserId_url_unique` ON `rss_feeds` (`appUserId`,`url`);--> statement-breakpoint
CREATE TABLE `rss_items` (
	`id` text PRIMARY KEY NOT NULL,
	`feedId` text NOT NULL,
	`guid` text NOT NULL,
	`title` text NOT NULL,
	`url` text,
	`summary` text,
	`author` text,
	`publishedAt` text,
	`fetchedAt` text NOT NULL,
	FOREIGN KEY (`feedId`) REFERENCES `rss_feeds`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `rss_items_feed_id_published_at_idx` ON `rss_items` (`feedId`,`publishedAt`);--> statement-breakpoint
CREATE UNIQUE INDEX `rss_items_feedId_guid_unique` ON `rss_items` (`feedId`,`guid`);--> statement-breakpoint
ALTER TABLE `user_settings` ADD `feedWindow` text;--> statement-breakpoint
ALTER TABLE `user_settings` ADD `feedSummaries` integer;--> statement-breakpoint
ALTER TABLE `user_settings` ADD `hackerNews` integer;--> statement-breakpoint
ALTER TABLE `user_settings` ADD `hackerNewsView` text;