// Drizzle schema for the Park Companion.
//
// shared_state is a single-row table (id = 1) holding the context both
// views share: which park/mode/land is current, and the phone's last
// reported location fix (derived land + diagnostics — the Charm reads
// this, it has no GPS of its own). pins holds the user's pinned rides
// and food places, visible on both views.

import { integer, real, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const sharedState = sqliteTable("shared_state", {
  id: integer("id").primaryKey(),
  parkGroup: text("park_group").notNull().default("epic"),
  mode: text("mode", { enum: ["day", "night"] }).notNull().default("day"),
  zone: integer("zone").notNull().default(0),
  zoneSource: text("zone_source", { enum: ["auto", "manual"] })
    .notNull()
    .default("manual"),
  lat: real("lat"),
  lon: real("lon"),
  accuracyM: real("accuracy_m"),
  altitudeM: real("altitude_m"),
  altitudeAccuracyM: real("altitude_accuracy_m"),
  headingDeg: real("heading_deg"),
  speedMps: real("speed_mps"),
  fixAt: integer("fix_at", { mode: "timestamp_ms" }),
  pendingZone: integer("pending_zone"),
  pendingCount: integer("pending_count").notNull().default(0),
  // Last time any view of the Space was actually used (tap / scroll /
  // interaction heartbeat) while the land was set by hand. A manual
  // land choice expires back to automatic location after 5 minutes
  // with no activity; null on rows written before this column existed
  // (the server then falls back to updated_at).
  lastActivityAt: integer("last_activity_at", { mode: "timestamp_ms" }),
  // Home setting: the user's home location (lat/lon + radius in
  // metres), written via reportHome or from the in-app picker. While
  // the phone is near home, no resort is ever auto-picked — the app
  // shows its picker instead. Null when no home has been set, in
  // which case the home check never suppresses auto-selection.
  homeLat: real("home_lat"),
  homeLon: real("home_lon"),
  homeRadiusM: real("home_radius_m"),
  // Trip-awareness hint, written by the Muse agent (reportTripContext)
  // from the user's calendar / trip awareness — the same outside-in
  // pattern as reportLocation. When a hint covers today it names the
  // resort the app should open on; GPS only decides when there is no
  // active hint, and never while the phone is near home.
  tripResort: text("trip_resort"),
  tripLabel: text("trip_label"),
  tripStartsAt: integer("trip_starts_at", { mode: "timestamp_ms" }),
  tripEndsAt: integer("trip_ends_at", { mode: "timestamp_ms" }),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

export const pins = sqliteTable("pins", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  kind: text("kind", { enum: ["ride", "food"] }).notNull(),
  name: text("name").notNull(),
  parkGroup: text("park_group").notNull(),
  land: integer("land").notNull(),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});
