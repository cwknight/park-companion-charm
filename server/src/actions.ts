// Actions for the Park Companion.
//
// - getRideStatuses: live status + standby wait times from the public
//   ThemeParks.wiki API. Ride rows in the UI show the wait time when a
//   ride is running, or CLOSED/DOWN — never the word "operating".
// - getWeather: rain / thunderstorm proxy for the parks from the
//   National Weather Service (api.weather.gov alerts + hourly forecast)
//   with Open-Meteo as backup. There is no free real-time lightning
//   strike feed, so thunderstorm state is inferred from NWS alerts and
//   thunderstorm conditions — never presented as a measured strike
//   distance. Universal does not publish a lightning radius; the UI
//   labels the ~10-mile figure as an industry-practice estimate.
// - getState / setContext / reportLocation / togglePin: the shared
//   context (park, day/night mode, current land, pins, last phone
//   location fix) that keeps the phone and Charm views in sync.

import {
defineAction,
z,
type ActionsModule,
type Ctx,
} from "@hatch/space-sdk";
import { eq } from "drizzle-orm";
import * as schema from "./schema";

/* ================= ride statuses + waits ================= */

type ParkGroupKey =
  | "epic"
  | "usfioa"
  | "disneyland"
  | "dca"
  | "mk"
  | "epcot"
  | "hs"
  | "ak";

const ALL_GROUPS: ParkGroupKey[] = [
  "epic",
  "usfioa",
  "disneyland",
  "dca",
  "mk",
  "epcot",
  "hs",
  "ak",
];

const parkGroupEnum = z.enum([
  "epic",
  "usfioa",
  "disneyland",
  "dca",
  "mk",
  "epcot",
  "hs",
  "ak",
]);

// ThemeParks.wiki entity IDs — the Universal IDs were proven by the
// original app; the Disney IDs were read from the live
// /v1/destinations listing on 2026-12-21 (see DATA-PLAN.md).
const PARK_IDS: Record<ParkGroupKey, string[]> = {
  epic: ["12dbb85b-265f-44e6-bccf-f1faa17211fc"],
  usfioa: [
    "eb3f4560-2383-4a36-9152-6b3e5ed6bc57",
    "267615cc-8943-4c2a-ae2c-5da728ca591f",
  ],
  disneyland: ["7340550b-c14d-4def-80bb-acdb51d49a66"],
  dca: ["832fcd51-ea19-4e77-85c7-75d5843b127c"],
  mk: ["75ea578a-adc8-4116-a54d-dccb60765ef9"],
  epcot: ["47f90d2c-e191-4239-a466-5892ef59a88b"],
  hs: ["288747d1-8b4f-4a64-867e-ea7c9b27bad8"],
  ak: ["1c84a229-8862-4648-9c71-378ddd2c7693"],
};

// Ride names mirror the client datasets (client/src/days.ts); names
// were verified against each park's live feed on 2026-12-21.
const GROUP_RIDES: Record<ParkGroupKey, string[]> = {
  epic: [
    "Monsters Unchained",
    "Stardust Racers",
    "Constellation Carousel",
    "Curse of the Werewolf",
    "Battle at the Ministry",
    "Hiccup's Wing Gliders",
    "Dragon Racer's Rally",
    "Fyre Drill",
    "Mario Kart: Bowser's Challenge",
    "Mine-Cart Madness",
    "Yoshi's Adventure",
  ],
  usfioa: [
    "Despicable Me Minion Mayhem",
    "MEN IN BLACK Alien Attack",
    "TRANSFORMERS: The Ride-3D",
    "Revenge of the Mummy",
    "Harry Potter and the Escape from Gringotts",
    "The Simpsons Ride",
    "E.T. Adventure",
    "The Cat in the Hat",
    "Caro-Seuss-el",
    "One Fish, Two Fish, Red Fish, Blue Fish",
    "The High in the Sky Seuss Trolley Train Ride",
    "Hagrid's Magical Creatures Motorbike Adventure",
    "Harry Potter and the Forbidden Journey",
    "Jurassic World VelociCoaster",
    "The Incredible Hulk Coaster",
    "The Amazing Adventures of Spider-Man",
  ],
  disneyland: [
    "Disneyland Railroad",
    "Indiana Jones Adventure",
    "Jungle Cruise",
    "Walt Disney's Enchanted Tiki Room",
    "Pirates of the Caribbean",
    "Haunted Mansion",
    "Tiana's Bayou Adventure",
    "The Many Adventures of Winnie the Pooh",
    "Big Thunder Mountain Railroad",
    "Peter Pan's Flight",
    "Matterhorn Bobsleds",
    "it's a small world",
    "Alice in Wonderland",
    "Mr. Toad's Wild Ride",
    "Snow White's Enchanted Wish",
    "Pinocchio's Daring Journey",
    "Dumbo the Flying Elephant",
    "King Arthur Carrousel",
    "Mad Tea Party",
    "Storybook Land Canal Boats",
    "Mickey & Minnie's Runaway Railway",
    "Roger Rabbit's Car Toon Spin",
    "Chip 'n' Dale's GADGETcoaster",
    "Space Mountain",
    "Star Tours - The Adventures Continue",
    "Buzz Lightyear Astro Blasters",
    "Autopia",
    "Finding Nemo Submarine Voyage",
    "Astro Orbitor",
    "Star Wars: Rise of the Resistance",
    "Millennium Falcon: Smugglers Run",
  ],
  dca: [
    "Monsters, Inc. Mike & Sulley to the Rescue!",
    "Mickey's PhilharMagic",
    "Turtle Talk with Crush",
    "WEB SLINGERS: A Spider-Man Adventure",
    "Guardians of the Galaxy - Mission: BREAKOUT!",
    "Radiator Springs Racers",
    "Incredicoaster",
    "Toy Story Midway Mania!",
    "Pixar Pal-A-Round - Non-Swinging",
    "Jessie's Critter Carousel",
    "Inside Out Emotional Whirlwind",
    "The Little Mermaid - Ariel's Undersea Adventure",
    "Goofy's Sky School",
    "Golden Zephyr",
    "Jumpin' Jellyfish",
    "Silly Symphony Swings",
    "Soarin'",
    "Grizzly River Run",
    "Redwood Creek Challenge Trail",
  ],
  mk: [
    "Walt Disney World Railroad",
    "Pirates of the Caribbean",
    "Jungle Cruise",
    "Walt Disney's Enchanted Tiki Room",
    "The Magic Carpets of Aladdin",
    "Big Thunder Mountain Railroad",
    "Tiana's Bayou Adventure",
    "Country Bear Musical Jamboree",
    "Haunted Mansion",
    "The Hall of Presidents",
    "Seven Dwarfs Mine Train",
    "Peter Pan's Flight",
    "it's a small world",
    "Under the Sea - Journey of The Little Mermaid",
    "The Many Adventures of Winnie the Pooh",
    "Mad Tea Party",
    "Dumbo the Flying Elephant",
    "The Barnstormer",
    "Prince Charming Regal Carrousel",
    "Mickey's PhilharMagic",
    "TRON Lightcycle / Run",
    "Space Mountain",
    "Buzz Lightyear's Space Ranger Spin",
    "Tomorrowland Transit Authority PeopleMover",
    "Astro Orbiter",
    "Tomorrowland Speedway",
    "Monsters, Inc. Laugh Floor",
    "Walt Disney's Carousel of Progress",
  ],
  epcot: [
    "Spaceship Earth",
    "Journey Into Imagination With Figment",
    "Journey of Water, Inspired by Moana",
    "Soarin'",
    "Living with the Land",
    "The Seas with Nemo & Friends",
    "Turtle Talk With Crush",
    "Guardians of the Galaxy: Cosmic Rewind",
    "Test Track",
    "Mission: SPACE",
    "Remy's Ratatouille Adventure",
    "Frozen Ever After",
    "Gran Fiesta Tour Starring The Three Caballeros",
    "The American Adventure",
    "Reflections of China",
    "Impressions de France",
  ],
  hs: [
    "Mickey & Minnie's Runaway Railway",
    "Star Tours - The Adventures Continue",
    "Star Wars: Rise of the Resistance",
    "Millennium Falcon: Smugglers Run",
    "Slinky Dog Dash",
    "Toy Story Mania!",
    "Alien Swirling Saucers",
    "Walt Disney Presents",
    "The Twilight Zone Tower of Terror",
    "Rock 'n' Roller Coaster",
  ],
  ak: [
    "Zootopia: Better Zoogether!",
    "Discovery Island Trails",
    "Avatar Flight of Passage",
    "Na'vi River Journey",
    "Kilimanjaro Safaris",
    "Gorilla Falls Exploration Trail",
    "Expedition Everest - Legend of the Forbidden Mountain",
    "Kali River Rapids",
    "Maharajah Jungle Trek",
    "Wildlife Express Train",
  ],
};

const feedStatus = z.enum(["OPERATING", "DOWN", "CLOSED", "REFURBISHMENT"]);
type FeedStatus = z.infer<typeof feedStatus>;

interface FeedRide {
  status: FeedStatus;
  wait: number | null;
}

function normalize(name: string): string {
  return name
    .toLowerCase()
    .replace(/[™®]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .replace(/\s+/g, " ");
}

const RIDE_CACHE_MS = 120_000;
const rideCache = new Map<
  string,
  { at: number; byName: Map<string, FeedRide> }
>();

async function fetchParkRides(
  parkId: string,
): Promise<Map<string, FeedRide> | null> {
  const hit = rideCache.get(parkId);
  if (hit && Date.now() - hit.at < RIDE_CACHE_MS) return hit.byName;
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 8000);
    let res: Response;
    try {
      res = await fetch(`https://api.themeparks.wiki/v1/entity/${parkId}/live`, {
        signal: ctrl.signal,
      });
    } finally {
      clearTimeout(timer);
    }
    if (!res.ok) return null;
    const data = (await res.json()) as {
      liveData?: Array<{
        name?: unknown;
        entityType?: unknown;
        status?: unknown;
        queue?: { STANDBY?: { waitTime?: unknown } } | null;
      }>;
    };
    const byName = new Map<string, FeedRide>();
    for (const entry of data.liveData ?? []) {
      if (entry.entityType !== "ATTRACTION") continue;
      if (typeof entry.name !== "string") continue;
      const parsed = feedStatus.safeParse(entry.status);
      if (!parsed.success) continue;
      const rawWait = entry.queue?.STANDBY?.waitTime;
      const wait =
        parsed.data === "OPERATING" && typeof rawWait === "number"
          ? rawWait
          : null;
      byName.set(normalize(entry.name), { status: parsed.data, wait });
    }
    if (byName.size === 0) return null;
    rideCache.set(parkId, { at: Date.now(), byName });
    return byName;
  } catch {
    return null;
  }
}

const rideStatusesResponse = z.object({
  ok: z.boolean(),
  updatedAt: z.string(),
  rides: z.array(
    z.object({
      name: z.string(),
      status: feedStatus.nullable(),
      wait: z.number().nullable(),
    }),
  ),
});

/* ================= park schedule (operating hours) ================= */
// Live operating hours from the same ThemeParks.wiki source as the
// ride feed: GET /v1/entity/{id}/schedule returns dated entries with
// openingTime / closingTime instants. The Charm's sun wash is driven
// by these — percent of TODAY's operating hours elapsed — so hours
// are never hardcoded or stored: a date with no OPERATING entry (or
// an unreachable feed) yields no day, and the wash stays in its
// neutral rim state rather than guessing. Per date, OPERATING
// entries win over EXTRA_HOURS; a group with two parks (USF & IOA)
// merges to the earliest open and latest close across both.

interface ScheduleDay {
  date: string;
  openAt: string;
  closeAt: string;
}

const SCHEDULE_CACHE_MS = 30 * 60_000;
const scheduleCache = new Map<
  string,
  { at: number; timezone: string; days: ScheduleDay[] }
>();

async function fetchParkSchedule(
  parkId: string,
): Promise<{ timezone: string; days: ScheduleDay[] } | null> {
  const hit = scheduleCache.get(parkId);
  if (hit && Date.now() - hit.at < SCHEDULE_CACHE_MS)
    return { timezone: hit.timezone, days: hit.days };
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 8000);
    let res: Response;
    try {
      res = await fetch(
        `https://api.themeparks.wiki/v1/entity/${parkId}/schedule`,
        { signal: ctrl.signal },
      );
    } finally {
      clearTimeout(timer);
    }
    if (!res.ok) return null;
    const data = (await res.json()) as {
      timezone?: unknown;
      schedule?: Array<{
        date?: unknown;
        type?: unknown;
        openingTime?: unknown;
        closingTime?: unknown;
      }>;
    };
    const byDate = new Map<
      string,
      Array<{ type: string; open: string; close: string }>
    >();
    for (const entry of data.schedule ?? []) {
      if (
        typeof entry.date !== "string" ||
        typeof entry.openingTime !== "string" ||
        typeof entry.closingTime !== "string"
      )
        continue;
      const list = byDate.get(entry.date) ?? [];
      list.push({
        type: typeof entry.type === "string" ? entry.type : "",
        open: entry.openingTime,
        close: entry.closingTime,
      });
      byDate.set(entry.date, list);
    }
    const days: ScheduleDay[] = [];
    for (const [date, entries] of byDate) {
      const ops = entries.filter((e) => e.type === "OPERATING");
      const use = ops.length > 0 ? ops : entries;
      let openAt: string | null = null;
      let closeAt: string | null = null;
      for (const e of use) {
        if (openAt === null || e.open < openAt) openAt = e.open;
        if (closeAt === null || e.close > closeAt) closeAt = e.close;
      }
      if (openAt && closeAt && closeAt > openAt)
        days.push({ date, openAt, closeAt });
    }
    days.sort((a, b) => (a.date < b.date ? -1 : 1));
    const trimmed = days.slice(0, 8);
    if (trimmed.length === 0) return null;
    const timezone =
      typeof data.timezone === "string" ? data.timezone : "";
    scheduleCache.set(parkId, { at: Date.now(), timezone, days: trimmed });
    return { timezone, days: trimmed };
  } catch {
    return null;
  }
}

const parkScheduleResponse = z.object({
  ok: z.boolean(),
  timezone: z.string(),
  days: z.array(
    z.object({
      date: z.string(),
      openAt: z.string(),
      closeAt: z.string(),
    }),
  ),
  updatedAt: z.string(),
});

/* ================= weather (rain / thunderstorm proxy) ================= */

const PARK_COORDS: Record<ParkGroupKey, { lat: number; lon: number }> = {
  epic: { lat: 28.4436, lon: -81.4477 },
  usfioa: { lat: 28.4795, lon: -81.4698 },
  disneyland: { lat: 33.8121, lon: -117.919 },
  dca: { lat: 33.8061, lon: -117.9205 },
  mk: { lat: 28.4177, lon: -81.5812 },
  epcot: { lat: 28.3747, lon: -81.5494 },
  hs: { lat: 28.3575, lon: -81.5583 },
  ak: { lat: 28.359, lon: -81.5905 },
};

const PARK_TZ: Record<ParkGroupKey, string> = {
  epic: "America/New_York",
  usfioa: "America/New_York",
  disneyland: "America/Los_Angeles",
  dca: "America/Los_Angeles",
  mk: "America/New_York",
  epcot: "America/New_York",
  hs: "America/New_York",
  ak: "America/New_York",
};

const rainState = z.enum([
  "none",
  "soon",
  "raining",
  "thunderstorm",
  "clearing",
]);
type RainState = z.infer<typeof rainState>;

interface WeatherSnapshot {
  tempF: number | null;
  condition: string;
  precipChanceNow: number | null;
  thunder: boolean;
  raining: boolean;
  rainSoon: boolean;
  alertHeadline: string | null;
}

const WEATHER_CACHE_MS = 600_000;
const weatherCache = new Map<
  string,
  { at: number; snap: WeatherSnapshot }
>();
// Last time thunderstorm conditions were observed per park group —
// drives the "reopens ~30 min after activity ends" estimate. The clock
// resets whenever new activity is observed.
const lastThunderAt = new Map<string, number>();

async function fetchWithTimeout(
  url: string,
  ms: number,
  ua: string,
): Promise<Response | null> {
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), ms);
    try {
      return await fetch(url, {
        signal: ctrl.signal,
        headers: { "User-Agent": ua, Accept: "application/json" },
      });
    } finally {
      clearTimeout(timer);
    }
  } catch {
    return null;
  }
}

async function fetchWeather(
  group: ParkGroupKey,
): Promise<WeatherSnapshot | null> {
  const hit = weatherCache.get(group);
  if (hit && Date.now() - hit.at < WEATHER_CACHE_MS) return hit.snap;
  const { lat, lon } = PARK_COORDS[group];
  const ua = "ParkCompanion/1.0 (personal trip companion)";

  let tempF: number | null = null;
  let condition = "";
  let popNow: number | null = null;
  let thunder = false;
  let raining = false;
  let rainSoon = false;
  let alertHeadline: string | null = null;
  let anyOk = false;

  // NWS alerts for the park point.
  const alertsRes = await fetchWithTimeout(
    `https://api.weather.gov/alerts/active?point=${lat},${lon}`,
    8000,
    ua,
  );
  if (alertsRes?.ok) {
    anyOk = true;
    const data = (await alertsRes.json()) as {
      features?: Array<{
        properties?: { event?: unknown; headline?: unknown };
      }>;
    };
    for (const f of data.features ?? []) {
      const event =
        typeof f.properties?.event === "string" ? f.properties.event : "";
      const headline =
        typeof f.properties?.headline === "string"
          ? f.properties.headline
          : event;
      if (/thunderstorm|lightning/i.test(event)) {
        thunder = true;
        alertHeadline = headline || event;
      } else if (!alertHeadline && event) {
        alertHeadline = headline || event;
      }
    }
  }

  // NWS hourly forecast via the points → gridpoints chain.
  const pointsRes = await fetchWithTimeout(
    `https://api.weather.gov/points/${lat},${lon}`,
    8000,
    ua,
  );
  if (pointsRes?.ok) {
    const points = (await pointsRes.json()) as {
      properties?: { forecastHourly?: unknown };
    };
    const hourlyUrl =
      typeof points.properties?.forecastHourly === "string"
        ? points.properties.forecastHourly
        : null;
    if (hourlyUrl) {
      const hourlyRes = await fetchWithTimeout(hourlyUrl, 8000, ua);
      if (hourlyRes?.ok) {
        anyOk = true;
        const hourly = (await hourlyRes.json()) as {
          properties?: {
            periods?: Array<{
              temperature?: unknown;
              shortForecast?: unknown;
              probabilityOfPrecipitation?: { value?: unknown } | null;
            }>;
          };
        };
        const periods = hourly.properties?.periods ?? [];
        const first = periods[0];
        if (first) {
          if (typeof first.temperature === "number") tempF = first.temperature;
          if (typeof first.shortForecast === "string")
            condition = first.shortForecast;
          const pop = first.probabilityOfPrecipitation?.value;
          if (typeof pop === "number") popNow = pop;
        }
        const next3 = periods.slice(0, 3);
        for (const p of next3) {
          const sf =
            typeof p.shortForecast === "string" ? p.shortForecast : "";
          if (/thunder/i.test(sf)) thunder = true;
          if (/rain|shower|drizzle/i.test(sf)) raining = true;
          const pop = p.probabilityOfPrecipitation?.value;
          if (typeof pop === "number" && pop >= 50) rainSoon = true;
        }
        if (popNow !== null && popNow >= 50) raining = true;
      }
    }
  }

  // Open-Meteo cross-check (always consulted): thunderstorm weather
  // codes 95/96/99 and current precipitation merge into the NWS
  // picture, so either source alone can raise the thunderstorm state.
  {
    const omRes = await fetchWithTimeout(
      `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,precipitation,weather_code&hourly=precipitation_probability&forecast_days=1&timezone=${encodeURIComponent(PARK_TZ[group])}`,
      8000,
      ua,
    );
    if (omRes?.ok) {
      anyOk = true;
      const om = (await omRes.json()) as {
        current?: {
          temperature_2m?: unknown;
          precipitation?: unknown;
          weather_code?: unknown;
        };
        hourly?: { precipitation_probability?: Array<number | null> };
      };
      const code =
        typeof om.current?.weather_code === "number"
          ? om.current.weather_code
          : null;
      if (code !== null && code >= 95) thunder = true;
      if (
        typeof om.current?.precipitation === "number" &&
        om.current.precipitation > 0
      )
        raining = true;
      if (tempF === null && typeof om.current?.temperature_2m === "number") {
        tempF = Math.round((om.current.temperature_2m * 9) / 5 + 32);
      }
      if (condition === "" && code !== null) {
        condition =
          code >= 95
            ? "Thunderstorms"
            : code >= 51
              ? "Rain"
              : code >= 1
                ? "Partly cloudy"
                : "Clear";
      }
      const probs = om.hourly?.precipitation_probability ?? [];
      // The hourly array is in the park's own timezone (requested
      // above), so index it by the park's local hour, not the
      // server's.
      const hourIdx = Number(
        new Intl.DateTimeFormat("en-US", {
          timeZone: PARK_TZ[group],
          hour: "numeric",
          hourCycle: "h23",
        }).format(new Date()),
      ) % 24;
      const pNow = probs[hourIdx];
      if (popNow === null && typeof pNow === "number") popNow = pNow;
      if (typeof pNow === "number" && pNow >= 50) rainSoon = true;
    }
  }

  if (!anyOk) return null;
  const snap: WeatherSnapshot = {
    tempF,
    condition,
    precipChanceNow: popNow,
    thunder,
    raining,
    rainSoon,
    alertHeadline,
  };
  weatherCache.set(group, { at: Date.now(), snap });
  return snap;
}

const weatherResponse = z.object({
  ok: z.boolean(),
  tempF: z.number().nullable(),
  condition: z.string(),
  precipChanceNow: z.number().nullable(),
  rain: rainState,
  alertHeadline: z.string().nullable(),
  reopenEstimateAt: z.string().nullable(),
  updatedAt: z.string(),
});

/* ================= shared state + pins ================= */

// A land set by hand ("manual") is a temporary override, not a lock:
// it clears back to automatic location after this long with no use
// of the Space. Any tap or scroll in either view counts as use —
// views heartbeat it in through reportActivity — and the clock is
// enforced server-side (in getState and reportLocation), so the flag
// expires even while every view is closed.
const MANUAL_IDLE_MS = 5 * 60_000;

// The activity clock for a manual land: the last interaction
// heartbeat, falling back to the row's last write for rows written
// before last_activity_at existed.
function manualActivityMs(row: {
  lastActivityAt: Date | null;
  updatedAt: Date;
}): number {
  return (row.lastActivityAt ?? row.updatedAt).getTime();
}

function manualExpired(row: {
  zoneSource: "auto" | "manual";
  lastActivityAt: Date | null;
  updatedAt: Date;
}): boolean {
  return (
    row.zoneSource === "manual" &&
    Date.now() - manualActivityMs(row) > MANUAL_IDLE_MS
  );
}

const stateShape = z.object({
  parkGroup: z.string(),
  mode: z.enum(["day", "night"]),
  zone: z.number(),
  zoneSource: z.enum(["auto", "manual"]),
  lat: z.number().nullable(),
  lon: z.number().nullable(),
  accuracyM: z.number().nullable(),
  altitudeM: z.number().nullable(),
  altitudeAccuracyM: z.number().nullable(),
  headingDeg: z.number().nullable(),
  speedMps: z.number().nullable(),
  fixAt: z.string().nullable(),
  lastActivityAt: z.string().nullable(),
  manualExpiresAt: z.string().nullable(),
  homeLat: z.number().nullable(),
  homeLon: z.number().nullable(),
  homeRadiusM: z.number().nullable(),
  tripResort: z.string().nullable(),
  tripLabel: z.string().nullable(),
  tripStartsAt: z.string().nullable(),
  tripEndsAt: z.string().nullable(),
  updatedAt: z.string().nullable(),
});

const pinShape = z.object({
  id: z.number(),
  kind: z.enum(["ride", "food"]),
  name: z.string(),
  parkGroup: z.string(),
  land: z.number(),
});

const getStateResponse = z.object({
  state: stateShape,
  pins: z.array(pinShape),
});

type StateOut = z.infer<typeof stateShape>;
type PinOut = z.infer<typeof pinShape>;

async function loadState(
  ctx: Ctx,
): Promise<{ state: StateOut; pins: PinOut[] }> {
  const db = ctx.db<typeof schema>();
  const rows = await db.select().from(schema.sharedState);
  let row = rows[0];
  // Enforce the 5-minute manual expiry on read: if the "set by hand"
  // flag has gone stale (no use of the Space since), clear it back
  // to automatic and re-derive the land from the last stored fix, so
  // the next thing every view sees is the auto-located land. The
  // write is persisted, not just presented.
  if (row && manualExpired(row)) {
    const group: ParkGroupKey = ALL_GROUPS.includes(
      row.parkGroup as ParkGroupKey,
    )
      ? (row.parkGroup as ParkGroupKey)
      : "epic";
    const detected =
      row.lat !== null && row.lon !== null
        ? nearestLandServer(group, row.lat, row.lon, row.accuracyM)
        : null;
    const patch = {
      zoneSource: "auto" as const,
      zone: detected ? detected.zone : row.zone,
      pendingZone: null,
      pendingCount: 0,
      updatedAt: new Date(),
    };
    await db
      .update(schema.sharedState)
      .set(patch)
      .where(eq(schema.sharedState.id, 1));
    row = { ...row, ...patch };
    ctx.invalidateQueries();
  }
  const pinRows = await db.select().from(schema.pins);
  const state: StateOut = row
    ? {
        parkGroup: row.parkGroup,
        mode: row.mode,
        zone: row.zone,
        zoneSource: row.zoneSource,
        lat: row.lat,
        lon: row.lon,
        accuracyM: row.accuracyM,
        altitudeM: row.altitudeM,
        altitudeAccuracyM: row.altitudeAccuracyM,
        headingDeg: row.headingDeg,
        speedMps: row.speedMps,
        fixAt: row.fixAt ? row.fixAt.toISOString() : null,
        lastActivityAt: row.lastActivityAt
          ? row.lastActivityAt.toISOString()
          : null,
        manualExpiresAt:
          row.zoneSource === "manual"
            ? new Date(manualActivityMs(row) + MANUAL_IDLE_MS).toISOString()
            : null,
        homeLat: row.homeLat ?? null,
        homeLon: row.homeLon ?? null,
        homeRadiusM: row.homeRadiusM ?? null,
        tripResort: row.tripResort ?? null,
        tripLabel: row.tripLabel ?? null,
        tripStartsAt: row.tripStartsAt
          ? row.tripStartsAt.toISOString()
          : null,
        tripEndsAt: row.tripEndsAt ? row.tripEndsAt.toISOString() : null,
        updatedAt: row.updatedAt ? row.updatedAt.toISOString() : null,
      }
    : {
        parkGroup: "epic",
        mode: "day",
        zone: 0,
        zoneSource: "manual",
        lat: null,
        lon: null,
        accuracyM: null,
        altitudeM: null,
        altitudeAccuracyM: null,
        headingDeg: null,
        speedMps: null,
        fixAt: null,
        lastActivityAt: null,
        manualExpiresAt: null,
        homeLat: null,
        homeLon: null,
        homeRadiusM: null,
        tripResort: null,
        tripLabel: null,
        tripStartsAt: null,
        tripEndsAt: null,
        updatedAt: null,
      };
  return {
    state,
    pins: pinRows.map((p) => ({
      id: p.id,
      kind: p.kind,
      name: p.name,
      parkGroup: p.parkGroup,
      land: p.land,
    })),
  };
}

/* ================= location derivation (server-side) ================= */
// The primary location source is the Muse agent: the user's phone is
// paired with Muse with always-on location permission, and the agent
// passes fixes (lat/long, accuracy, timestamp) into reportLocation.
// Land derivation happens here, server-side, so both the phone view
// and the Charm view read the same derived land from shared state.
// Land centroids are approximate centers of each land.

const LAND_CENTROIDS: Record<string, { lat: number; lon: number }> = {
  "epic:0": { lat: 28.4433, lon: -81.4475 },
  "epic:1": { lat: 28.4463, lon: -81.4498 },
  "epic:2": { lat: 28.4466, lon: -81.4451 },
  "epic:3": { lat: 28.4411, lon: -81.4453 },
  "epic:4": { lat: 28.4416, lon: -81.4502 },
  "usfioa:0": { lat: 28.4763, lon: -81.4698 },
  "usfioa:1": { lat: 28.4759, lon: -81.4669 },
  "usfioa:2": { lat: 28.4741, lon: -81.4654 },
  "usfioa:3": { lat: 28.4746, lon: -81.4639 },
  "usfioa:4": { lat: 28.4732, lon: -81.4649 },
  "usfioa:5": { lat: 28.4709, lon: -81.4713 },
  "usfioa:6": { lat: 28.4726, lon: -81.4756 },
  "usfioa:7": { lat: 28.4701, lon: -81.4741 },
  "usfioa:8": { lat: 28.4696, lon: -81.4701 },
  "usfioa:9": { lat: 28.4711, lon: -81.4681 },
  "disneyland:0": { lat: 33.8095, lon: -117.919 },
  "disneyland:1": { lat: 33.8115, lon: -117.9205 },
  "disneyland:2": { lat: 33.8112, lon: -117.9215 },
  "disneyland:3": { lat: 33.812, lon: -117.9225 },
  "disneyland:4": { lat: 33.8125, lon: -117.921 },
  "disneyland:5": { lat: 33.813, lon: -117.9185 },
  "disneyland:6": { lat: 33.815, lon: -117.9185 },
  "disneyland:7": { lat: 33.812, lon: -117.917 },
  "disneyland:8": { lat: 33.8145, lon: -117.9215 },
  "dca:0": { lat: 33.8085, lon: -117.9195 },
  "dca:1": { lat: 33.8075, lon: -117.9175 },
  "dca:2": { lat: 33.8065, lon: -117.917 },
  "dca:3": { lat: 33.8045, lon: -117.919 },
  "dca:4": { lat: 33.805, lon: -117.922 },
  "dca:5": { lat: 33.806, lon: -117.923 },
  "dca:6": { lat: 33.807, lon: -117.9215 },
  "dca:7": { lat: 33.808, lon: -117.921 },
  "mk:0": { lat: 28.4165, lon: -81.5812 },
  "mk:1": { lat: 28.418, lon: -81.583 },
  "mk:2": { lat: 28.419, lon: -81.5835 },
  "mk:3": { lat: 28.419, lon: -81.582 },
  "mk:4": { lat: 28.42, lon: -81.58 },
  "mk:5": { lat: 28.4185, lon: -81.5795 },
  "epcot:0": { lat: 28.376, lon: -81.5495 },
  "epcot:1": { lat: 28.3735, lon: -81.5515 },
  "epcot:2": { lat: 28.374, lon: -81.546 },
  "epcot:3": { lat: 28.3705, lon: -81.5495 },
  "hs:0": { lat: 28.3585, lon: -81.5583 },
  "hs:1": { lat: 28.3568, lon: -81.5598 },
  "hs:2": { lat: 28.3558, lon: -81.5588 },
  "hs:3": { lat: 28.3548, lon: -81.5608 },
  "hs:4": { lat: 28.3562, lon: -81.5622 },
  "hs:5": { lat: 28.3582, lon: -81.5608 },
  "hs:6": { lat: 28.3598, lon: -81.5598 },
  "ak:0": { lat: 28.3568, lon: -81.5902 },
  "ak:1": { lat: 28.3592, lon: -81.5905 },
  "ak:2": { lat: 28.3608, lon: -81.5928 },
  "ak:3": { lat: 28.3618, lon: -81.5918 },
  "ak:4": { lat: 28.3602, lon: -81.5878 },
  "ak:5": { lat: 28.3568, lon: -81.5882 },
  "ak:6": { lat: 28.3652, lon: -81.5918 },
};

const ZONE_COUNTS: Record<ParkGroupKey, number> = {
  epic: 5,
  usfioa: 10,
  disneyland: 9,
  dca: 8,
  mk: 6,
  epcot: 4,
  hs: 7,
  ak: 7,
};

function haversineMeters(
  aLat: number,
  aLon: number,
  bLat: number,
  bLon: number,
): number {
  const R = 6371000;
  const dLat = ((bLat - aLat) * Math.PI) / 180;
  const dLon = ((bLon - aLon) * Math.PI) / 180;
  const s =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((aLat * Math.PI) / 180) *
      Math.cos((bLat * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  return 2 * R * Math.asin(Math.sqrt(s));
}

function nearestLandServer(
  group: ParkGroupKey,
  lat: number,
  lon: number,
  accuracyM: number | null,
): { zone: number; distM: number } | null {
  if (accuracyM !== null && accuracyM > 250) return null;
  let best: { zone: number; distM: number } | null = null;
  for (let z = 0; z < ZONE_COUNTS[group]; z++) {
    const c = LAND_CENTROIDS[`${group}:${z}`];
    if (!c) continue;
    const d = haversineMeters(lat, lon, c.lat, c.lon);
    if (!best || d < best.distM) best = { zone: z, distM: d };
  }
  if (!best || best.distM > 700) return null;
  return best;
}

// Home is a per-user setting stored in shared state (homeLat /
// homeLon / homeRadiusM, set via reportHome or the in-app picker).
// A fix near home must NEVER auto-select a resort — the app shows
// its picker there and the user chooses. Resort auto-selection only
// applies away from home, near a resort. When no home is set, the
// home check never suppresses auto-selection.
const DEFAULT_HOME_RADIUS_M = 50_000;

interface HomeSetting {
  lat: number;
  lon: number;
  radiusM: number;
}

function homeFromRow(row: {
  homeLat: number | null;
  homeLon: number | null;
  homeRadiusM: number | null;
} | null | undefined): HomeSetting | null {
  if (!row || row.homeLat === null || row.homeLon === null) return null;
  return {
    lat: row.homeLat,
    lon: row.homeLon,
    radiusM:
      row.homeRadiusM && row.homeRadiusM > 0
        ? row.homeRadiusM
        : DEFAULT_HOME_RADIUS_M,
  };
}

function isNearHome(
  lat: number,
  lon: number,
  home: HomeSetting | null,
): boolean {
  if (!home) return false;
  return haversineMeters(lat, lon, home.lat, home.lon) <= home.radiusM;
}

function nearestParkGroup(
  lat: number,
  lon: number,
  home: HomeSetting | null,
): ParkGroupKey | null {
  if (isNearHome(lat, lon, home)) return null;
  let best: { group: ParkGroupKey; distM: number } | null = null;
  for (const g of ALL_GROUPS) {
    const c = PARK_COORDS[g];
    const d = haversineMeters(lat, lon, c.lat, c.lon);
    if (!best || d < best.distM) best = { group: g, distM: d };
  }
  return best && best.distM < 3000 ? best.group : null;
}

const okResponse = z.object({ ok: z.literal(true) });

export const Actions = {
  getRideStatuses: defineAction({
    description:
      "Returns live ThemeParks.wiki status and standby wait minutes for the headliner rides of one park group ('epic', 'usfioa', 'disneyland', 'dca', 'mk', 'epcot', 'hs' or 'ak'). ok=false means the live feed was unreachable and no statuses are known.",
    request: z.object({ parkGroup: parkGroupEnum }),
    response: rideStatusesResponse,
    async handler(_ctx, args): Promise<z.infer<typeof rideStatusesResponse>> {
      const parkIds = PARK_IDS[args.parkGroup];
      const results = await Promise.all(parkIds.map(fetchParkRides));
      const merged = new Map<string, FeedRide>();
      let anyOk = false;
      for (const result of results) {
        if (!result) continue;
        anyOk = true;
        for (const [name, ride] of result) merged.set(name, ride);
      }
      const rides = GROUP_RIDES[args.parkGroup].map((name) => {
        if (!anyOk) return { name, status: null, wait: null };
        const norm = normalize(name);
        let found: FeedRide | null = merged.get(norm) ?? null;
        if (!found) {
          for (const [feedName, ride] of merged) {
            if (feedName.includes(norm) || norm.includes(feedName)) {
              found = ride;
              break;
            }
          }
        }
        return {
          name,
          status: found?.status ?? null,
          wait: found?.wait ?? null,
        };
      });
      return { ok: anyOk, updatedAt: new Date().toISOString(), rides };
    },
  }),

  getParkSchedule: defineAction({
    description:
      "Returns live operating hours (open/close instants per date) for one park group ('epic', 'usfioa', 'disneyland', 'dca', 'mk', 'epcot', 'hs' or 'ak') from the ThemeParks.wiki schedule feed. ok=false means the feed was unreachable and no hours are known — callers must not guess hours. Drives the Charm sun wash (percent of the park day elapsed).",
    request: z.object({ parkGroup: parkGroupEnum }),
    response: parkScheduleResponse,
    async handler(_ctx, args): Promise<z.infer<typeof parkScheduleResponse>> {
      const parkIds = PARK_IDS[args.parkGroup];
      const results = await Promise.all(parkIds.map(fetchParkSchedule));
      const byDate = new Map<string, ScheduleDay>();
      let timezone = "";
      let anyOk = false;
      for (const result of results) {
        if (!result) continue;
        anyOk = true;
        if (!timezone && result.timezone) timezone = result.timezone;
        for (const day of result.days) {
          const existing = byDate.get(day.date);
          if (!existing) {
            byDate.set(day.date, { ...day });
          } else {
            if (day.openAt < existing.openAt) existing.openAt = day.openAt;
            if (day.closeAt > existing.closeAt)
              existing.closeAt = day.closeAt;
          }
        }
      }
      const days = [...byDate.values()].sort((a, b) =>
        a.date < b.date ? -1 : 1,
      );
      return {
        ok: anyOk,
        timezone,
        days,
        updatedAt: new Date().toISOString(),
      };
    },
  }),

  getWeather: defineAction({
    description:
      "Returns current weather and a rain/thunderstorm state for one park group ('epic', 'usfioa', 'disneyland', 'dca', 'mk', 'epcot', 'hs' or 'ak') from the National Weather Service with Open-Meteo backup. Thunderstorm state is a proxy from NWS alerts and forecast conditions — there is no live strike-distance feed. rain='clearing' carries reopenEstimateAt, an estimate of 30 minutes after the last observed thunderstorm activity.",
    request: z.object({ parkGroup: parkGroupEnum }),
    response: weatherResponse,
    async handler(_ctx, args): Promise<z.infer<typeof weatherResponse>> {
      const snap = await fetchWeather(args.parkGroup);
      const now = Date.now();
      if (!snap) {
        return {
          ok: false,
          tempF: null,
          condition: "",
          precipChanceNow: null,
          rain: "none" as RainState,
          alertHeadline: null,
          reopenEstimateAt: null,
          updatedAt: new Date().toISOString(),
        };
      }
      let rain: RainState = "none";
      let reopenEstimateAt: string | null = null;
      if (snap.thunder) {
        rain = "thunderstorm";
        lastThunderAt.set(args.parkGroup, now);
      } else {
        const last = lastThunderAt.get(args.parkGroup);
        if (last && now - last < 30 * 60_000) {
          rain = "clearing";
          reopenEstimateAt = new Date(last + 30 * 60_000).toISOString();
        } else if (snap.raining) {
          rain = "raining";
        } else if (snap.rainSoon) {
          rain = "soon";
        }
      }
      return {
        ok: true,
        tempF: snap.tempF,
        condition: snap.condition,
        precipChanceNow: snap.precipChanceNow,
        rain,
        alertHeadline: snap.alertHeadline,
        reopenEstimateAt,
        updatedAt: new Date().toISOString(),
      };
    },
  }),

  getState: defineAction({
    description:
      "Returns the shared companion state (current park group, day/night mode, current land and how it was set, the phone's last location fix with accuracy and age data, and — while the land is set by hand — when that manual flag expires back to automatic) plus all pins. Both the phone and Charm views read this to stay in sync. Reading state also enforces the manual flag's 5-minute idle expiry.",
    request: z.object({}),
    response: getStateResponse,
    async handler(ctx): Promise<z.infer<typeof getStateResponse>> {
      return await loadState(ctx);
    },
  }),

  setContext: defineAction({
    description:
      "Sets the shared park group, day/night mode, and/or current land (with whether the land was chosen manually or auto-detected). Omitted fields keep their current values. A manual land is an override that expires back to automatic after 5 minutes with no use of the Space; this write itself counts as use and restarts that clock while the land is manual.",
    request: z.object({
      parkGroup: parkGroupEnum.optional(),
      mode: z.enum(["day", "night"]).optional(),
      zone: z.number().int().min(0).max(10).optional(),
      zoneSource: z.enum(["auto", "manual"]).optional(),
    }),
    response: okResponse,
    async handler(ctx, args): Promise<z.infer<typeof okResponse>> {
      const db = ctx.db<typeof schema>();
      const rows = await db.select().from(schema.sharedState);
      const cur = rows[0];
      const next = {
        parkGroup: args.parkGroup ?? cur?.parkGroup ?? "epic",
        mode: args.mode ?? cur?.mode ?? ("day" as const),
        zone: args.zone ?? cur?.zone ?? 0,
        zoneSource: args.zoneSource ?? cur?.zoneSource ?? ("manual" as const),
      };
      // Any context write from a view is use of the Space: while the
      // land is set by hand it restarts the 5-minute idle clock.
      const activity =
        next.zoneSource === "manual" ? { lastActivityAt: new Date() } : {};
      if (cur) {
        await db
          .update(schema.sharedState)
          .set({ ...next, ...activity, updatedAt: new Date() })
          .where(eq(schema.sharedState.id, 1));
      } else {
        await db
          .insert(schema.sharedState)
          .values({ id: 1, ...next, ...activity, updatedAt: new Date() });
      }
      ctx.invalidateQueries();
      return { ok: true as const };
    },
  }),

  reportActivity: defineAction({
    description:
      "Heartbeat from a view of the Space (tap, scroll, any interaction) recording that the Space is in use. While the land is set by hand, each heartbeat restarts the manual flag's 5-minute idle clock; once the flag has already expired, a heartbeat does not revive it — it stays on automatic location. Views throttle heartbeats, so this is cheap to call.",
    request: z.object({}),
    response: okResponse,
    async handler(ctx): Promise<z.infer<typeof okResponse>> {
      const db = ctx.db<typeof schema>();
      const rows = await db.select().from(schema.sharedState);
      const cur = rows[0];
      if (cur && cur.zoneSource === "manual" && !manualExpired(cur)) {
        await db
          .update(schema.sharedState)
          .set({ lastActivityAt: new Date() })
          .where(eq(schema.sharedState.id, 1));
      }
      return { ok: true as const };
    },
  }),

  reportLocation: defineAction({
    description:
      "PRIMARY location entry point, designed for the Muse agent to call from outside the Space with the phone's reported location (the phone is paired with Muse with always-on location permission). Stores the fix in shared state and derives the current park and land server-side with hysteresis: a new land is adopted after two agreeing fixes, or immediately when the new land is clearly closer; a manual land choice is respected while it is fresh but expires back to automatic after 5 minutes with no use of the Space (location reports do not count as use); fixes with accuracy worse than ~250m are stored but never move the land. Both the phone view and the Charm view read the result via getState.",
    request: z.object({
      lat: z.number().min(-90).max(90),
      lon: z.number().min(-180).max(180),
      accuracyM: z.number().nonnegative().nullable().optional(),
      altitudeM: z.number().nullable().optional(),
      altitudeAccuracyM: z.number().nullable().optional(),
      headingDeg: z.number().nullable().optional(),
      speedMps: z.number().nullable().optional(),
      fixTimestamp: z.string().nullable().optional(),
    }),
    response: okResponse,
    async handler(ctx, args): Promise<z.infer<typeof okResponse>> {
      const db = ctx.db<typeof schema>();
      const rows = await db.select().from(schema.sharedState);
      const cur = rows[0];
      const accuracyM = args.accuracyM ?? null;
      const fixDate = args.fixTimestamp
        ? new Date(args.fixTimestamp)
        : new Date();
      const fix = {
        lat: args.lat,
        lon: args.lon,
        accuracyM,
        altitudeM: args.altitudeM ?? null,
        altitudeAccuracyM: args.altitudeAccuracyM ?? null,
        headingDeg: args.headingDeg ?? null,
        speedMps: args.speedMps ?? null,
        fixAt: Number.isNaN(fixDate.getTime()) ? new Date() : fixDate,
        updatedAt: new Date(),
      };
      if (!cur) {
        const group = nearestParkGroup(args.lat, args.lon, null) ?? "epic";
        const detected = nearestLandServer(group, args.lat, args.lon, accuracyM);
        await db.insert(schema.sharedState).values({
          id: 1,
          parkGroup: group,
          mode: "day",
          zone: detected?.zone ?? 0,
          zoneSource: detected ? "auto" : "manual",
          pendingZone: null,
          pendingCount: 0,
          ...fix,
        });
        ctx.invalidateQueries();
        return { ok: true as const };
      }
      const set: Partial<typeof schema.sharedState.$inferInsert> = { ...fix };
      // Derivation respects a manual land choice — but only while
      // that choice is fresh. A manual flag idle for over 5 minutes
      // (no use of the Space; location reports are the agent's, not
      // the user's, so they never refresh the clock) expires here:
      // it flips back to auto and this very fix re-derives the land.
      const manualActive =
        cur.zoneSource === "manual" && !manualExpired(cur);
      if (cur.zoneSource === "manual" && !manualActive) {
        set.zoneSource = "auto";
        set.pendingZone = null;
        set.pendingCount = 0;
      }
      if (!manualActive) {
        const group =
          nearestParkGroup(args.lat, args.lon, homeFromRow(cur)) ??
          (ALL_GROUPS.includes(cur.parkGroup as ParkGroupKey)
            ? (cur.parkGroup as ParkGroupKey)
            : "epic");
        const detected = nearestLandServer(group, args.lat, args.lon, accuracyM);
        if (detected) {
          if (group !== cur.parkGroup || detected.zone === cur.zone) {
            // Arrived at a different park, or confirmed current land.
            if (group !== cur.parkGroup) {
              set.parkGroup = group;
              set.zone = detected.zone;
              set.zoneSource = "auto";
            }
            set.pendingZone = null;
            set.pendingCount = 0;
          } else {
            // Hysteresis: switch immediately when the candidate land
            // is clearly closer than the current land's center,
            // otherwise require two agreeing fixes in a row.
            const curCentroid = LAND_CENTROIDS[`${group}:${cur.zone}`];
            const curDist = curCentroid
              ? haversineMeters(args.lat, args.lon, curCentroid.lat, curCentroid.lon)
              : null;
            const clearlyCloser =
              curDist !== null && detected.distM + 60 < curDist;
            const pendingCount =
              cur.pendingZone === detected.zone ? cur.pendingCount + 1 : 1;
            if (clearlyCloser || pendingCount >= 2) {
              set.zone = detected.zone;
              set.zoneSource = "auto";
              set.pendingZone = null;
              set.pendingCount = 0;
            } else {
              set.pendingZone = detected.zone;
              set.pendingCount = pendingCount;
            }
          }
        }
      }
      await db
        .update(schema.sharedState)
        .set(set)
        .where(eq(schema.sharedState.id, 1));
      ctx.invalidateQueries();
      return { ok: true as const };
    },
  }),

  togglePin: defineAction({
    description:
      "Pins or unpins a ride or food place by name for a park group. Pins are shared: pinned on the phone, they appear on the Charm, where a pinned ride that was down gets flagged when it reopens and a pinned food place gets flagged before it closes.",
    request: z.object({
      kind: z.enum(["ride", "food"]),
      name: z.string().min(1).max(120),
      parkGroup: parkGroupEnum,
      land: z.number().int().min(0).max(10),
    }),
    response: z.object({ pinned: z.boolean() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const existing = await db.select().from(schema.pins);
      const match = existing.find(
        (p) => p.parkGroup === args.parkGroup && p.name === args.name,
      );
      if (match) {
        await db.delete(schema.pins).where(eq(schema.pins.id, match.id));
        ctx.invalidateQueries();
        return { pinned: false };
      }
      await db.insert(schema.pins).values({
        kind: args.kind,
        name: args.name,
        parkGroup: args.parkGroup,
        land: args.land,
      });
      ctx.invalidateQueries();
      return { pinned: true };
    },
  }),

  reportHome: defineAction({
    description:
      "Home-setting entry point, designed for the Muse agent to call from outside the Space (and also called by the in-app 'Set current location as home' control) to set the user's home location: lat/lon plus an optional radius in metres (default 50 km). While the phone's fix is near home, no resort is auto-picked — the app shows its picker instead. Pass lat=null and lon=null to clear the home setting; with no home set, the home check never suppresses auto-selection.",
    request: z.object({
      lat: z.number().min(-90).max(90).nullable(),
      lon: z.number().min(-180).max(180).nullable(),
      radiusM: z.number().positive().max(200_000).nullable().optional(),
    }),
    response: okResponse,
    async handler(ctx, args): Promise<z.infer<typeof okResponse>> {
      const db = ctx.db<typeof schema>();
      const clearing = args.lat === null || args.lon === null;
      const patch = {
        homeLat: clearing ? null : args.lat,
        homeLon: clearing ? null : args.lon,
        homeRadiusM: clearing
          ? null
          : (args.radiusM ?? DEFAULT_HOME_RADIUS_M),
        updatedAt: new Date(),
      };
      const rows = await db.select().from(schema.sharedState);
      if (rows[0]) {
        await db
          .update(schema.sharedState)
          .set(patch)
          .where(eq(schema.sharedState.id, 1));
      } else {
        await db.insert(schema.sharedState).values({ id: 1, ...patch });
      }
      ctx.invalidateQueries();
      return { ok: true as const };
    },
  }),

  reportTripContext: defineAction({
    description:
      "Trip-awareness entry point, designed for the Muse agent to call from outside the Space with what the user's calendar/trip awareness says about an upcoming or current park trip: which resort ('universal-orlando', 'disneyland' or 'disney-world'), an optional label, and the trip's start/end instants. While a hint covers today, the app opens on that resort by default; GPS only decides when no hint is active, and never near home, where the app shows its picker instead. Pass resort=null to clear the hint.",
    request: z.object({
      resort: z
        .enum(["universal-orlando", "disneyland", "disney-world"])
        .nullable(),
      label: z.string().max(120).nullable().optional(),
      startsAt: z.string().nullable().optional(),
      endsAt: z.string().nullable().optional(),
    }),
    response: okResponse,
    async handler(ctx, args): Promise<z.infer<typeof okResponse>> {
      const db = ctx.db<typeof schema>();
      const parse = (s: string | null | undefined): Date | null => {
        if (!s) return null;
        const d = new Date(s);
        return Number.isNaN(d.getTime()) ? null : d;
      };
      const patch = {
        tripResort: args.resort,
        tripLabel: args.resort ? (args.label ?? null) : null,
        tripStartsAt: args.resort ? parse(args.startsAt) : null,
        tripEndsAt: args.resort ? parse(args.endsAt) : null,
        updatedAt: new Date(),
      };
      const rows = await db.select().from(schema.sharedState);
      if (rows[0]) {
        await db
          .update(schema.sharedState)
          .set(patch)
          .where(eq(schema.sharedState.id, 1));
      } else {
        await db.insert(schema.sharedState).values({ id: 1, ...patch });
      }
      ctx.invalidateQueries();
      return { ok: true as const };
    },
  }),
} satisfies ActionsModule;
