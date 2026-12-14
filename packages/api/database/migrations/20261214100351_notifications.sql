CREATE TABLE `notification_schedules` (
	`appUserId` text PRIMARY KEY NOT NULL,
	`nextDigestAt` text,
	`lastDigestDate` text,
	`digestCursor` text,
	`instantSince` text,
	`updatedAt` text NOT NULL,
	FOREIGN KEY (`appUserId`) REFERENCES `app_users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `notification_schedules_next_digest_at_idx` ON `notification_schedules` (`nextDigestAt`);--> statement-breakpoint
CREATE TABLE `notifications` (
	`id` text PRIMARY KEY NOT NULL,
	`appUserId` text NOT NULL,
	`kind` text NOT NULL,
	`dedupeKey` text NOT NULL,
	`editionDate` text NOT NULL,
	`paperCount` integer NOT NULL,
	`createdAt` text NOT NULL,
	`readAt` text,
	FOREIGN KEY (`appUserId`) REFERENCES `app_users`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "notifications_kind_check" CHECK("notifications"."kind" in ('new_papers', 'daily_digest'))
);
--> statement-breakpoint
CREATE INDEX `notifications_app_user_id_created_at_idx` ON `notifications` (`appUserId`,`createdAt`);--> statement-breakpoint
CREATE INDEX `notifications_created_at_idx` ON `notifications` (`createdAt`);--> statement-breakpoint
CREATE UNIQUE INDEX `notifications_appUserId_dedupeKey_unique` ON `notifications` (`appUserId`,`dedupeKey`);--> statement-breakpoint
CREATE TABLE `push_subscriptions` (
	`id` text PRIMARY KEY NOT NULL,
	`appUserId` text NOT NULL,
	`endpoint` text NOT NULL,
	`createdAt` text NOT NULL,
	FOREIGN KEY (`appUserId`) REFERENCES `app_users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `push_subscriptions_endpoint_unique` ON `push_subscriptions` (`endpoint`);--> statement-breakpoint
CREATE INDEX `push_subscriptions_app_user_id_created_at_idx` ON `push_subscriptions` (`appUserId`,`createdAt`);--> statement-breakpoint
CREATE TABLE `user_settings` (
	`appUserId` text PRIMARY KEY NOT NULL,
	`theme` text,
	`paletteId` text,
	`chatProvider` text,
	`paperNotifications` text,
	`digestTime` text,
	`timeZone` text,
	`updatedAt` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	FOREIGN KEY (`appUserId`) REFERENCES `app_users`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "user_settings_theme_check" CHECK("user_settings"."theme" in ('light', 'dark', 'auto')),
	CONSTRAINT "user_settings_chat_provider_check" CHECK("user_settings"."chatProvider" in ('chatgpt', 'claude', 'perplexity', 'grok')),
	CONSTRAINT "user_settings_paper_notifications_check" CHECK("user_settings"."paperNotifications" in ('off', 'instant', 'digest')),
	CONSTRAINT "user_settings_digest_time_check" CHECK(("user_settings"."digestTime" glob '[01][0-9]:[0-5][0-9]' or "user_settings"."digestTime" glob '2[0-3]:[0-5][0-9]'))
);
--> statement-breakpoint
CREATE INDEX `user_settings_paper_notifications_idx` ON `user_settings` (`paperNotifications`);--> statement-breakpoint
CREATE INDEX `hf_daily_paper_entries_created_at_idx` ON `hf_daily_paper_entries` (`createdAt`);--> statement-breakpoint
INSERT INTO `user_settings` (`appUserId`, `theme`, `paletteId`, `chatProvider`, `updatedAt`) SELECT `appUserId`, `mode`, `paletteId`, `chatProvider`, `updatedAt` FROM `user_preferences`;