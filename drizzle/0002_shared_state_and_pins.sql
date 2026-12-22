DROP TABLE entries;
--> statement-breakpoint
CREATE TABLE shared_state (
  id INTEGER PRIMARY KEY,
  park_group TEXT NOT NULL DEFAULT 'epic',
  mode TEXT NOT NULL DEFAULT 'day',
  zone INTEGER NOT NULL DEFAULT 0,
  zone_source TEXT NOT NULL DEFAULT 'manual',
  lat REAL,
  lon REAL,
  accuracy_m REAL,
  altitude_m REAL,
  altitude_accuracy_m REAL,
  heading_deg REAL,
  speed_mps REAL,
  fix_at INTEGER,
  updated_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TABLE pins (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  kind TEXT NOT NULL,
  name TEXT NOT NULL,
  park_group TEXT NOT NULL,
  land INTEGER NOT NULL,
  created_at INTEGER NOT NULL
);
