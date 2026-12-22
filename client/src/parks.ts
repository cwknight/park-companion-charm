// Park geography + reference data for the Park Companion.
// Land centroids are approximate centers of each land, used only for
// nearest-land detection from the phone's GPS fix. Detection always
// shows its accuracy and age, and manual selection always wins.
//
// Resorts: Universal Orlando (Epic Universe, USF & Islands of
// Adventure), Disneyland Resort (Disneyland Park, Disney California
// Adventure) and Walt Disney World (Magic Kingdom, EPCOT, Hollywood
// Studios, Animal Kingdom). Official map crops are loaded for all
// nine parks: Universal's official park maps and Disney's official
// guidemaps (Walt Disney World editions dated May–July 2026;
// Disneyland Resort editions dated January 2026), each cut into a
// full-park image plus per-land crops — never redrawn.

import mapEpic from "./assets/map-epic.jpg";
import mapUsf from "./assets/map-usf.jpg";
import mapIoa from "./assets/map-ioa.jpg";
import mapEpic0 from "./assets/map-epic-0.jpg";
import mapEpic1 from "./assets/map-epic-1.jpg";
import mapEpic2 from "./assets/map-epic-2.jpg";
import mapEpic3 from "./assets/map-epic-3.jpg";
import mapEpic4 from "./assets/map-epic-4.jpg";
import mapUsf0 from "./assets/map-usf-0.jpg";
import mapUsf1 from "./assets/map-usf-1.jpg";
import mapUsf2 from "./assets/map-usf-2.jpg";
import mapUsf3 from "./assets/map-usf-3.jpg";
import mapUsf4 from "./assets/map-usf-4.jpg";
import mapIoa5 from "./assets/map-ioa-5.jpg";
import mapIoa6 from "./assets/map-ioa-6.jpg";
import mapIoa7 from "./assets/map-ioa-7.jpg";
import mapIoa8 from "./assets/map-ioa-8.jpg";
import mapIoa9 from "./assets/map-ioa-9.jpg";
import mapDl from "./assets/map-dl.jpg";
import mapDl0 from "./assets/map-dl-0.jpg";
import mapDl1 from "./assets/map-dl-1.jpg";
import mapDl2 from "./assets/map-dl-2.jpg";
import mapDl3 from "./assets/map-dl-3.jpg";
import mapDl4 from "./assets/map-dl-4.jpg";
import mapDl5 from "./assets/map-dl-5.jpg";
import mapDl6 from "./assets/map-dl-6.jpg";
import mapDl7 from "./assets/map-dl-7.jpg";
import mapDl8 from "./assets/map-dl-8.jpg";
import mapDca from "./assets/map-dca.jpg";
import mapDca0 from "./assets/map-dca-0.jpg";
import mapDca1 from "./assets/map-dca-1.jpg";
import mapDca2 from "./assets/map-dca-2.jpg";
import mapDca3 from "./assets/map-dca-3.jpg";
import mapDca4 from "./assets/map-dca-4.jpg";
import mapDca5 from "./assets/map-dca-5.jpg";
import mapDca6 from "./assets/map-dca-6.jpg";
import mapDca7 from "./assets/map-dca-7.jpg";
import mapMk from "./assets/map-mk.jpg";
import mapMk0 from "./assets/map-mk-0.jpg";
import mapMk1 from "./assets/map-mk-1.jpg";
import mapMk2 from "./assets/map-mk-2.jpg";
import mapMk3 from "./assets/map-mk-3.jpg";
import mapMk4 from "./assets/map-mk-4.jpg";
import mapMk5 from "./assets/map-mk-5.jpg";
import mapEpcot from "./assets/map-epcot.jpg";
import mapEpcot0 from "./assets/map-epcot-0.jpg";
import mapEpcot1 from "./assets/map-epcot-1.jpg";
import mapEpcot2 from "./assets/map-epcot-2.jpg";
import mapEpcot3 from "./assets/map-epcot-3.jpg";
import mapHs from "./assets/map-hs.jpg";
import mapHs0 from "./assets/map-hs-0.jpg";
import mapHs1 from "./assets/map-hs-1.jpg";
import mapHs2 from "./assets/map-hs-2.jpg";
import mapHs3 from "./assets/map-hs-3.jpg";
import mapHs4 from "./assets/map-hs-4.jpg";
import mapHs5 from "./assets/map-hs-5.jpg";
import mapHs6 from "./assets/map-hs-6.jpg";
import mapAk from "./assets/map-ak.jpg";
import mapAk0 from "./assets/map-ak-0.jpg";
import mapAk1 from "./assets/map-ak-1.jpg";
import mapAk2 from "./assets/map-ak-2.jpg";
import mapAk3 from "./assets/map-ak-3.jpg";
import mapAk4 from "./assets/map-ak-4.jpg";
import mapAk5 from "./assets/map-ak-5.jpg";
import mapAk6 from "./assets/map-ak-6.jpg";

export type ParkGroup =
  | "epic"
  | "usfioa"
  | "disneyland"
  | "dca"
  | "mk"
  | "epcot"
  | "hs"
  | "ak";

export type ResortId = "universal-orlando" | "disneyland" | "disney-world";

export interface ParkInfo {
  group: ParkGroup;
  label: string;
  resort: ResortId;
  lat: number;
  lon: number;
  timezone: string;
  fullMap: string | null;
}

export const PARKS: Record<ParkGroup, ParkInfo> = {
  epic: {
    group: "epic",
    label: "Epic Universe",
    resort: "universal-orlando",
    lat: 28.4436,
    lon: -81.4477,
    timezone: "America/New_York",
    fullMap: mapEpic,
  },
  usfioa: {
    group: "usfioa",
    label: "USF & Islands of Adventure",
    resort: "universal-orlando",
    lat: 28.4745,
    lon: -81.4675,
    timezone: "America/New_York",
    fullMap: mapUsf,
  },
  disneyland: {
    group: "disneyland",
    label: "Disneyland Park",
    resort: "disneyland",
    lat: 33.8121,
    lon: -117.919,
    timezone: "America/Los_Angeles",
    fullMap: mapDl,
  },
  dca: {
    group: "dca",
    label: "Disney California Adventure",
    resort: "disneyland",
    lat: 33.8061,
    lon: -117.9205,
    timezone: "America/Los_Angeles",
    fullMap: mapDca,
  },
  mk: {
    group: "mk",
    label: "Magic Kingdom",
    resort: "disney-world",
    lat: 28.4177,
    lon: -81.5812,
    timezone: "America/New_York",
    fullMap: mapMk,
  },
  epcot: {
    group: "epcot",
    label: "EPCOT",
    resort: "disney-world",
    lat: 28.3747,
    lon: -81.5494,
    timezone: "America/New_York",
    fullMap: mapEpcot,
  },
  hs: {
    group: "hs",
    label: "Hollywood Studios",
    resort: "disney-world",
    lat: 28.3575,
    lon: -81.5583,
    timezone: "America/New_York",
    fullMap: mapHs,
  },
  ak: {
    group: "ak",
    label: "Animal Kingdom",
    resort: "disney-world",
    lat: 28.359,
    lon: -81.5905,
    timezone: "America/New_York",
    fullMap: mapAk,
  },
};

export interface ResortInfo {
  id: ResortId;
  label: string;
  lat: number;
  lon: number;
  groups: ParkGroup[];
}

export const RESORTS: Record<ResortId, ResortInfo> = {
  "universal-orlando": {
    id: "universal-orlando",
    label: "Universal Orlando",
    lat: 28.4745,
    lon: -81.4675,
    groups: ["epic", "usfioa"],
  },
  disneyland: {
    id: "disneyland",
    label: "Disneyland Resort",
    lat: 33.8092,
    lon: -117.9197,
    groups: ["disneyland", "dca"],
  },
  "disney-world": {
    id: "disney-world",
    label: "Walt Disney World",
    lat: 28.3852,
    lon: -81.5639,
    groups: ["mk", "epcot", "hs", "ak"],
  },
};

export const RESORT_IDS: ResortId[] = [
  "universal-orlando",
  "disneyland",
  "disney-world",
];

export function resortOf(group: ParkGroup): ResortId {
  return PARKS[group].resort;
}

/* ================= home ================= */
// Home is a per-user setting (lat/lon + radius), stored in the
// Space's shared state — not a code constant. While the phone is
// near home the app must NOT auto-detect or guess a resort at all —
// it shows the resort picker and the user chooses. Trip-awareness /
// GPS auto-selection only applies away from home, in or near a
// resort area. When no home is set, the home check never suppresses
// auto-selection: the app behaves as if always away.
export interface HomeLocation {
  lat: number;
  lon: number;
  radiusM: number;
}
export const DEFAULT_HOME_RADIUS_M = 50_000;

export function haversineMeters(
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

export function isNearHome(
  lat: number,
  lon: number,
  home: HomeLocation | null | undefined,
): boolean {
  if (!home) return false;
  return (
    haversineMeters(lat, lon, home.lat, home.lon) <=
    (home.radiusM > 0 ? home.radiusM : DEFAULT_HOME_RADIUS_M)
  );
}

// The resort area a fix falls in, or null when the fix is not within
// maxDistM of any resort centre (or is near home — home is never
// a resort guess).
export function nearestResortArea(
  lat: number,
  lon: number,
  maxDistM: number,
  home?: HomeLocation | null,
): ResortId | null {
  if (isNearHome(lat, lon, home)) return null;
  let best: { id: ResortId; distM: number } | null = null;
  for (const id of RESORT_IDS) {
    const r = RESORTS[id];
    const d = haversineMeters(lat, lon, r.lat, r.lon);
    if (!best || d < best.distM) best = { id, distM: d };
  }
  return best && best.distM <= maxDistM ? best.id : null;
}

// The single park (group) whose centre is closest to a fix.
export function nearestParkGroupClient(
  lat: number,
  lon: number,
): ParkGroup | null {
  let best: { group: ParkGroup; distM: number } | null = null;
  for (const g of Object.keys(PARKS) as ParkGroup[]) {
    const p = PARKS[g];
    const d = haversineMeters(lat, lon, p.lat, p.lon);
    if (!best || d < best.distM) best = { group: g, distM: d };
  }
  return best ? best.group : null;
}

export const IOA_FULL_MAP = mapIoa;
export const MAPS_PAGE_URL =
  "https://www.universalorlando.com/web/en/us/plan-your-visit/resort-maps";
export const WDW_MAPS_PAGE_URL =
  "https://disneyworld.disney.go.com/attractions/map/#/sort=alpha/";

// Land centroids keyed `${group}:${zoneIndex}`.
export const LAND_CENTROIDS: Record<string, { lat: number; lon: number }> = {
  // Epic Universe (hub-and-spoke around Celestial Park)
  "epic:0": { lat: 28.4433, lon: -81.4475 }, // Celestial Park
  "epic:1": { lat: 28.4463, lon: -81.4498 }, // Dark Universe
  "epic:2": { lat: 28.4466, lon: -81.4451 }, // Ministry of Magic
  "epic:3": { lat: 28.4411, lon: -81.4453 }, // Isle of Berk
  "epic:4": { lat: 28.4416, lon: -81.4502 }, // Super Nintendo World
  // USF zones 0-4
  "usfioa:0": { lat: 28.4763, lon: -81.4698 }, // Production Central & Minions
  "usfioa:1": { lat: 28.4759, lon: -81.4669 }, // New York
  "usfioa:2": { lat: 28.4741, lon: -81.4654 }, // San Francisco
  "usfioa:3": { lat: 28.4746, lon: -81.4639 }, // Diagon Alley
  "usfioa:4": { lat: 28.4732, lon: -81.4649 }, // Springfield & Hollywood
  // IOA zones 5-9
  "usfioa:5": { lat: 28.4709, lon: -81.4713 }, // Port of Entry & Seuss Landing
  "usfioa:6": { lat: 28.4726, lon: -81.4756 }, // Hogsmeade
  "usfioa:7": { lat: 28.4701, lon: -81.4741 }, // Jurassic Park
  "usfioa:8": { lat: 28.4696, lon: -81.4701 }, // Toon Lagoon
  "usfioa:9": { lat: 28.4711, lon: -81.4681 }, // Marvel Super Hero Island
  // Disneyland Park
  "disneyland:0": { lat: 33.8095, lon: -117.919 }, // Main Street, U.S.A.
  "disneyland:1": { lat: 33.8115, lon: -117.9205 }, // Adventureland
  "disneyland:2": { lat: 33.8112, lon: -117.9215 }, // New Orleans Square
  "disneyland:3": { lat: 33.812, lon: -117.9225 }, // Bayou Country
  "disneyland:4": { lat: 33.8125, lon: -117.921 }, // Frontierland
  "disneyland:5": { lat: 33.813, lon: -117.9185 }, // Fantasyland
  "disneyland:6": { lat: 33.815, lon: -117.9185 }, // Mickey's Toontown
  "disneyland:7": { lat: 33.812, lon: -117.917 }, // Tomorrowland
  "disneyland:8": { lat: 33.8145, lon: -117.9215 }, // Star Wars: Galaxy's Edge
  // Disney California Adventure
  "dca:0": { lat: 33.8085, lon: -117.9195 }, // Buena Vista Street
  "dca:1": { lat: 33.8075, lon: -117.9175 }, // Hollywood Land
  "dca:2": { lat: 33.8065, lon: -117.917 }, // Avengers Campus
  "dca:3": { lat: 33.8045, lon: -117.919 }, // Cars Land
  "dca:4": { lat: 33.805, lon: -117.922 }, // Pixar Pier
  "dca:5": { lat: 33.806, lon: -117.923 }, // Paradise Gardens Park
  "dca:6": { lat: 33.807, lon: -117.9215 }, // San Fransokyo Square
  "dca:7": { lat: 33.808, lon: -117.921 }, // Grizzly Peak
  // Magic Kingdom
  "mk:0": { lat: 28.4165, lon: -81.5812 }, // Main Street, U.S.A.
  "mk:1": { lat: 28.418, lon: -81.583 }, // Adventureland
  "mk:2": { lat: 28.419, lon: -81.5835 }, // Frontierland
  "mk:3": { lat: 28.419, lon: -81.582 }, // Liberty Square
  "mk:4": { lat: 28.42, lon: -81.58 }, // Fantasyland
  "mk:5": { lat: 28.4185, lon: -81.5795 }, // Tomorrowland
  // EPCOT
  "epcot:0": { lat: 28.376, lon: -81.5495 }, // World Celebration
  "epcot:1": { lat: 28.3735, lon: -81.5515 }, // World Nature
  "epcot:2": { lat: 28.374, lon: -81.546 }, // World Discovery
  "epcot:3": { lat: 28.3705, lon: -81.5495 }, // World Showcase
  // Hollywood Studios
  "hs:0": { lat: 28.3585, lon: -81.5583 }, // Hollywood Boulevard
  "hs:1": { lat: 28.3568, lon: -81.5598 }, // Echo Lake
  "hs:2": { lat: 28.3558, lon: -81.5588 }, // Grand Avenue
  "hs:3": { lat: 28.3548, lon: -81.5608 }, // Star Wars: Galaxy's Edge
  "hs:4": { lat: 28.3562, lon: -81.5622 }, // Toy Story Land
  "hs:5": { lat: 28.3582, lon: -81.5608 }, // Animation Courtyard
  "hs:6": { lat: 28.3598, lon: -81.5598 }, // Sunset Boulevard
  // Animal Kingdom
  "ak:0": { lat: 28.3568, lon: -81.5902 }, // The Oasis
  "ak:1": { lat: 28.3592, lon: -81.5905 }, // Discovery Island
  "ak:2": { lat: 28.3608, lon: -81.5928 }, // Pandora
  "ak:3": { lat: 28.3618, lon: -81.5918 }, // Africa
  "ak:4": { lat: 28.3602, lon: -81.5878 }, // Asia
  "ak:5": { lat: 28.3568, lon: -81.5882 }, // DinoLand U.S.A.
  "ak:6": { lat: 28.3652, lon: -81.5918 }, // Rafiki's Planet Watch
};

// Per-land official-map crops keyed `${group}:${zoneIndex}` —
// every park, Universal and Disney alike.
export const LAND_MAPS: Record<string, string> = {
  "epic:0": mapEpic0,
  "epic:1": mapEpic1,
  "epic:2": mapEpic2,
  "epic:3": mapEpic3,
  "epic:4": mapEpic4,
  "usfioa:0": mapUsf0,
  "usfioa:1": mapUsf1,
  "usfioa:2": mapUsf2,
  "usfioa:3": mapUsf3,
  "usfioa:4": mapUsf4,
  "usfioa:5": mapIoa5,
  "usfioa:6": mapIoa6,
  "usfioa:7": mapIoa7,
  "usfioa:8": mapIoa8,
  "usfioa:9": mapIoa9,
  "disneyland:0": mapDl0,
  "disneyland:1": mapDl1,
  "disneyland:2": mapDl2,
  "disneyland:3": mapDl3,
  "disneyland:4": mapDl4,
  "disneyland:5": mapDl5,
  "disneyland:6": mapDl6,
  "disneyland:7": mapDl7,
  "disneyland:8": mapDl8,
  "dca:0": mapDca0,
  "dca:1": mapDca1,
  "dca:2": mapDca2,
  "dca:3": mapDca3,
  "dca:4": mapDca4,
  "dca:5": mapDca5,
  "dca:6": mapDca6,
  "dca:7": mapDca7,
  "mk:0": mapMk0,
  "mk:1": mapMk1,
  "mk:2": mapMk2,
  "mk:3": mapMk3,
  "mk:4": mapMk4,
  "mk:5": mapMk5,
  "epcot:0": mapEpcot0,
  "epcot:1": mapEpcot1,
  "epcot:2": mapEpcot2,
  "epcot:3": mapEpcot3,
  "hs:0": mapHs0,
  "hs:1": mapHs1,
  "hs:2": mapHs2,
  "hs:3": mapHs3,
  "hs:4": mapHs4,
  "hs:5": mapHs5,
  "hs:6": mapHs6,
  "ak:0": mapAk0,
  "ak:1": mapAk1,
  "ak:2": mapAk2,
  "ak:3": mapAk3,
  "ak:4": mapAk4,
  "ak:5": mapAk5,
  "ak:6": mapAk6,
};

// Rides that operate outdoors and typically pause for lightning /
// heavy weather. Everything not listed here is treated as indoor.
export const OUTDOOR_RIDES = new Set<string>([
  "Stardust Racers",
  "Constellation Carousel",
  "Curse of the Werewolf",
  "Hiccup's Wing Gliders",
  "Dragon Racer's Rally",
  "Fyre Drill",
  "Mine-Cart Madness",
  "Yoshi's Adventure",
  "Hagrid's Magical Creatures Motorbike Adventure",
  "Jurassic World VelociCoaster",
  "The Incredible Hulk Coaster",
  "Caro-Seuss-el",
  "One Fish, Two Fish, Red Fish, Blue Fish",
  "The High in the Sky Seuss Trolley Train Ride",
  "Big Thunder Mountain Railroad",
  "Matterhorn Bobsleds",
  "Dumbo the Flying Elephant",
  "Mad Tea Party",
  "King Arthur Carrousel",
  "Storybook Land Canal Boats",
  "Autopia",
  "Jungle Cruise",
  "Astro Orbitor",
  "Astro Orbiter",
  "Golden Zephyr",
  "Silly Symphony Swings",
  "Jumpin' Jellyfish",
  "Grizzly River Run",
  "Incredicoaster",
  "Pixar Pal-A-Round - Non-Swinging",
  "Jessie's Critter Carousel",
  "Radiator Springs Racers",
  "Goofy's Sky School",
  "Seven Dwarfs Mine Train",
  "The Barnstormer",
  "The Magic Carpets of Aladdin",
  "Tomorrowland Speedway",
  "TRON Lightcycle / Run",
  "Test Track",
  "Slinky Dog Dash",
  "Alien Swirling Saucers",
  "Kilimanjaro Safaris",
  "Kali River Rapids",
  "Expedition Everest - Legend of the Forbidden Mountain",
  "Wildlife Express Train",
]);

export function isOutdoorRide(name: string): boolean {
  return OUTDOOR_RIDES.has(name);
}

// Food places with a genuinely good vegetarian selection, keyed by
// dataset name. Derived from the menu notes already in the datasets
// (salads/soups/plant-based mains), shown as information only.
export const VEG_FRIENDLY = new Set<string>([
  "Pizza Moon",
  "Café L'air De La Sirène",
  "Le Gobelet Noir",
  "Mead Hall",
  "Spit Fyre Grill",
  "Minion Cafe",
  "Finnegan's Bar & Grill",
  "Louie's Italian Restaurant",
  "Lombard's Seafood Grille",
  "The Leaky Cauldron",
  "Leaky Cauldron",
  "Confisco Grille",
  "Three Broomsticks",
  "Thunder Falls Terrace",
  "Illumination's Minion Cafe",
  "Café La Bamba",
  "Plaza Inn",
  "Jolly Holiday Bakery Cafe",
  "Docking Bay 7 Food and Cargo",
  "Pym Test Kitchen",
  "Lamplight Lounge",
  "Flo's V8 Cafe",
  "Paradise Garden Grill",
  "Columbia Harbour House",
  "Pecos Bill Tall Tale Inn and Cafe",
  "Jungle Navigation Co. LTD Skipper Canteen",
  "Sunshine Seasons",
  "Garden Grill Restaurant",
  "Connections Eatery",
  "Satu'li Canteen",
]);

export interface QuietSpot {
  n: string;
  land: number;
  detail: string;
  indoor: boolean;
}

// Calmer, lower-stimulus places to reset — real spots in each park,
// listed as reference only.
export const QUIET_SPOTS: Record<ParkGroup, QuietSpot[]> = {
  epic: [
    { n: "Le Gobelet Noir", land: 2, detail: "Quieter dining room in the Ministry — the calmest sit-down in the park.", indoor: true },
    { n: "Celestial Park gardens & Astronomica", land: 0, detail: "Open lawns and water features in the hub; easy to find an edge away from the flow.", indoor: false },
    { n: "Café L'air De La Sirène upper seating", land: 2, detail: "French café; the upstairs tends to stay calmer than the portals.", indoor: true },
  ],
  usfioa: [
    { n: "Knockturn Alley", land: 3, detail: "Dark, covered, and usually quiet — Diagon Alley's side alley is a natural reset spot.", indoor: true },
    { n: "Central Park lagoon edge (USF)", land: 4, detail: "Benches along the water away from ride queues.", indoor: false },
    { n: "Jurassic Park Discovery Center", land: 7, detail: "Indoor, air-conditioned, museum pace — good for a longer sit-down reset.", indoor: true },
    { n: "The Lost Continent seating (IOA)", land: 5, detail: "Shaded seating near Port of Entry/Seuss with low foot traffic since the rides there closed.", indoor: false },
    { n: "If I Ran the Zoo (Seuss Landing)", land: 5, detail: "Play-area edges are set back from the main path and usually uncrowded.", indoor: false },
  ],
  disneyland: [
    { n: "The Disney Gallery", land: 0, detail: "Indoor gallery on Main Street — quiet, air-conditioned, easy to step into.", indoor: true },
    { n: "Pirate's Lair on Tom Sawyer Island", land: 4, detail: "Island paths and edges away from the main flow; a raft ride each way.", indoor: false },
    { n: "Snow White's Grotto & castle walkway", land: 5, detail: "Small shaded corner beside the castle, usually passed by.", indoor: false },
  ],
  dca: [
    { n: "Sorcerer's Workshop", land: 1, detail: "Indoor, dark and calm corner of the Animation building in Hollywood Land.", indoor: true },
    { n: "Redwood Creek Challenge Trail edges", land: 7, detail: "Wooded paths in Grizzly Peak, set back from the main walkways.", indoor: false },
    { n: "Paradise Gardens Park seating", land: 5, detail: "Tables and shade at the edge of the pier, away from ride queues.", indoor: false },
  ],
  mk: [
    { n: "Tom Sawyer Island", land: 2, detail: "Island paths away from the crowds; a raft ride each way.", indoor: false },
    { n: "Liberty Square riverboat landing seating", land: 3, detail: "Benches by the water, usually a calmer edge of the park.", indoor: false },
    { n: "Tomorrowland Transit Authority PeopleMover", land: 5, detail: "A slow, seated ride — a moving reset rather than a stop.", indoor: false },
  ],
  epcot: [
    { n: "SeaBase Aquarium", land: 1, detail: "Indoor aquarium in The Seas — dark, cool and museum-paced.", indoor: true },
    { n: "World Showcase lagoon benches", land: 3, detail: "Benches along the water between pavilions, away from ride queues.", indoor: false },
  ],
  hs: [
    { n: "Walt Disney Presents gallery", land: 5, detail: "Indoor exhibit gallery — quiet and air-conditioned.", indoor: true },
    { n: "Echo Lake benches", land: 1, detail: "Benches around the lake, away from the ride entrances.", indoor: false },
  ],
  ak: [
    { n: "Discovery Island Trails", land: 1, detail: "Shaded paths around the Tree of Life, usually uncrowded.", indoor: false },
    { n: "Conservation Station", land: 6, detail: "Indoor, museum-paced building at Rafiki's Planet Watch, reached by the Wildlife Express Train.", indoor: true },
    { n: "Maharajah Jungle Trek", land: 4, detail: "Walking trail at your own pace — easy to find a quiet stretch.", indoor: false },
  ],
};

// Nearest land for a fix, or null when the fix is too imprecise or
// too far from every land to call honestly.
export function nearestLand(
  group: ParkGroup,
  zoneCount: number,
  lat: number,
  lon: number,
  accuracyM: number | null,
): { zone: number; distM: number } | null {
  if (accuracyM !== null && accuracyM > 250) return null;
  let best: { zone: number; distM: number } | null = null;
  for (let z = 0; z < zoneCount; z++) {
    const c = LAND_CENTROIDS[`${group}:${z}`];
    if (!c) continue;
    const d = haversineMeters(lat, lon, c.lat, c.lon);
    if (!best || d < best.distM) best = { zone: z, distM: d };
  }
  if (!best || best.distM > 700) return null;
  return best;
}
