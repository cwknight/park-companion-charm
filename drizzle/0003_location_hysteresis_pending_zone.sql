ALTER TABLE shared_state ADD COLUMN pending_zone INTEGER;
--> statement-breakpoint
ALTER TABLE shared_state ADD COLUMN pending_count INTEGER NOT NULL DEFAULT 0;
