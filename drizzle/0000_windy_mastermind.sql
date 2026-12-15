CREATE TABLE `rooms` (
	`id` text PRIMARY KEY NOT NULL,
	`title` text NOT NULL,
	`host_token` text NOT NULL,
	`guest_token` text,
	`host_name` text NOT NULL,
	`guest_name` text,
	`host_club` text,
	`guest_club` text,
	`host_ready` integer DEFAULT 0 NOT NULL,
	`guest_ready` integer DEFAULT 0 NOT NULL,
	`status` text DEFAULT 'waiting' NOT NULL,
	`host_seen` integer NOT NULL,
	`guest_seen` integer,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`offer` text,
	`answer` text,
	`state` text,
	`input` text
);
--> statement-breakpoint
CREATE INDEX `rooms_updated_idx` ON `rooms` (`updated_at`);