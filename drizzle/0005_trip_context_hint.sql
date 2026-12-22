ALTER TABLE `shared_state` ADD COLUMN `trip_resort` text;
--> statement-breakpoint
ALTER TABLE `shared_state` ADD COLUMN `trip_label` text;
--> statement-breakpoint
ALTER TABLE `shared_state` ADD COLUMN `trip_starts_at` integer;
--> statement-breakpoint
ALTER TABLE `shared_state` ADD COLUMN `trip_ends_at` integer;
