CREATE TABLE `interest_alert_settings` (
	`appUserId` text PRIMARY KEY NOT NULL,
	`enabled` integer DEFAULT false NOT NULL,
	`sensitivity` text DEFAULT 'focused' NOT NULL,
	`dailyLimit` integer DEFAULT 3 NOT NULL,
	`lastCheckedAt` text,
	`updatedAt` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	FOREIGN KEY (`appUserId`) REFERENCES `app_users`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "interest_alert_settings_sensitivity_check" CHECK("interest_alert_settings"."sensitivity" in ('focused', 'balanced', 'broad')),
	CONSTRAINT "interest_alert_settings_daily_limit_check" CHECK("interest_alert_settings"."dailyLimit" between 1 and 10)
);
--> statement-breakpoint
CREATE INDEX `interest_alert_settings_enabled_idx` ON `interest_alert_settings` (`enabled`);--> statement-breakpoint
CREATE TABLE `interest_alerts` (
	`id` text PRIMARY KEY NOT NULL,
	`appUserId` text NOT NULL,
	`hnStoryId` integer NOT NULL,
	`title` text NOT NULL,
	`url` text,
	`points` integer NOT NULL,
	`commentCount` integer NOT NULL,
	`postedAt` text NOT NULL,
	`topic` text NOT NULL,
	`rule` text NOT NULL,
	`createdAt` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	`openedAt` text,
	`feedback` text,
	`feedbackAt` text,
	FOREIGN KEY (`appUserId`) REFERENCES `app_users`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "interest_alerts_feedback_check" CHECK("interest_alerts"."feedback" is null or "interest_alerts"."feedback" in ('useful', 'not_interested'))
);
--> statement-breakpoint
CREATE INDEX `interest_alerts_app_user_id_created_at_idx` ON `interest_alerts` (`appUserId`,`createdAt`);--> statement-breakpoint
CREATE INDEX `interest_alerts_created_at_idx` ON `interest_alerts` (`createdAt`);--> statement-breakpoint
CREATE UNIQUE INDEX `interest_alerts_appUserId_hnStoryId_unique` ON `interest_alerts` (`appUserId`,`hnStoryId`);--> statement-breakpoint
CREATE TABLE `interest_candidate_stories` (
	`hnStoryId` integer PRIMARY KEY NOT NULL,
	`title` text NOT NULL,
	`url` text,
	`points` integer NOT NULL,
	`commentCount` integer NOT NULL,
	`postedAt` text NOT NULL,
	`lastSeenAt` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `interest_candidate_stories_posted_at_idx` ON `interest_candidate_stories` (`postedAt`);--> statement-breakpoint
CREATE TABLE `interest_topics` (
	`id` text PRIMARY KEY NOT NULL,
	`appUserId` text NOT NULL,
	`label` text NOT NULL,
	`kind` text NOT NULL,
	`normalized` text NOT NULL,
	`status` text NOT NULL,
	`createdAt` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	FOREIGN KEY (`appUserId`) REFERENCES `app_users`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "interest_topics_kind_check" CHECK("interest_topics"."kind" in ('term', 'site')),
	CONSTRAINT "interest_topics_status_check" CHECK("interest_topics"."status" in ('followed', 'muted'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `interest_topics_appUserId_kind_normalized_unique` ON `interest_topics` (`appUserId`,`kind`,`normalized`);--> statement-breakpoint
CREATE TABLE `__new_notifications` (
	`id` text PRIMARY KEY NOT NULL,
	`appUserId` text NOT NULL,
	`kind` text NOT NULL,
	`dedupeKey` text NOT NULL,
	`editionDate` text,
	`paperCount` integer,
	`createdAt` text NOT NULL,
	`readAt` text,
	`storyAlertId` text,
	FOREIGN KEY (`appUserId`) REFERENCES `app_users`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`storyAlertId`) REFERENCES `interest_alerts`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "notifications_kind_check" CHECK(("__new_notifications"."kind" in ('new_papers', 'daily_digest') and "__new_notifications"."editionDate" is not null and "__new_notifications"."paperCount" is not null and "__new_notifications"."storyAlertId" is null) or ("__new_notifications"."kind" = 'story_alert' and "__new_notifications"."storyAlertId" is not null))
);
--> statement-breakpoint
INSERT INTO `__new_notifications`("id", "appUserId", "kind", "dedupeKey", "editionDate", "paperCount", "createdAt", "readAt", "storyAlertId") SELECT "id", "appUserId", "kind", "dedupeKey", "editionDate", "paperCount", "createdAt", "readAt", NULL FROM `notifications`;--> statement-breakpoint
DROP TABLE `notifications`;--> statement-breakpoint
ALTER TABLE `__new_notifications` RENAME TO `notifications`;--> statement-breakpoint
CREATE INDEX `notifications_app_user_id_created_at_idx` ON `notifications` (`appUserId`,`createdAt`);--> statement-breakpoint
CREATE INDEX `notifications_created_at_idx` ON `notifications` (`createdAt`);--> statement-breakpoint
CREATE UNIQUE INDEX `notifications_appUserId_dedupeKey_unique` ON `notifications` (`appUserId`,`dedupeKey`);