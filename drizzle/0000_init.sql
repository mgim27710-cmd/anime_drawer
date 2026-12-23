CREATE TABLE `anime_cards` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`source` text NOT NULL,
	`source_id` text,
	`title_original` text NOT NULL,
	`title_english` text,
	`title_korean` text,
	`poster_url` text,
	`local_poster_path` text,
	`year` integer,
	`season` text,
	`episodes` integer,
	`synopsis` text,
	`status` text DEFAULT 'completed' NOT NULL,
	`rating` real,
	`one_line_review` text,
	`watched_at` text,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	CONSTRAINT "anime_cards_rating_check" CHECK("anime_cards"."rating" IS NULL OR ("anime_cards"."rating" >= 0 AND "anime_cards"."rating" <= 5 AND "anime_cards"."rating" * 2 = CAST("anime_cards"."rating" * 2 AS INTEGER)))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `anime_cards_source_unique` ON `anime_cards` (`source`,`source_id`);--> statement-breakpoint
CREATE INDEX `anime_cards_created_idx` ON `anime_cards` (`created_at`);--> statement-breakpoint
CREATE TABLE `collection_items` (
	`collection_id` integer NOT NULL,
	`card_id` integer NOT NULL,
	`sort_order` integer NOT NULL,
	PRIMARY KEY(`collection_id`, `card_id`),
	FOREIGN KEY (`collection_id`) REFERENCES `collections`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`card_id`) REFERENCES `anime_cards`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `collection_items_card_idx` ON `collection_items` (`card_id`);--> statement-breakpoint
CREATE TABLE `collections` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`name` text NOT NULL,
	`sort_order` integer NOT NULL,
	`created_at` integer NOT NULL
);
