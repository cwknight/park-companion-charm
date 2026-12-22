// Generic park-day datasets for the Park Companion — one entry per
// park, usable on ANY park day. There are deliberately no dates, no
// trip tickets, no meetups and no party nights here: this file used
// to carry the Dec 10–13, 2026 Orlando Informer trip (dated days,
// party-night venues in the old nights.ts, a meetup, ticket
// footnotes, a travel day) and all of that was removed when the trip
// ended, at the user's request.
//
// Times are minutes since midnight in the PARK's own timezone.
// Park hours vary by date at every resort, so no fixed open/close
// hours are claimed: `info` carries a single pointer to the official
// calendar for the day, dayStart/dayEnd are just the display window
// for the ring and the time scrubber, and parkOpen/parkClose are the
// same window (food rows no longer claim "open now" from them).
//
// This is a reference guide, not an itinerary: rides and food are
// listed by land so the app can show what is around the user in the
// land they are in. Nothing here prescribes an order or a time to
// visit anything. `draw` is a general popularity note shown as
// information, never as a ranking.
//
// Ride names match the ThemeParks.wiki live feed names for each park
// (verified against the live feed on 2026-12-21 — see DATA-PLAN.md),
// so live waits attach by normalized name.

export type ParkKey =
  | "epic"
  | "usfioa"
  | "disneyland"
  | "dca"
  | "mk"
  | "epcot"
  | "hs"
  | "ak";

// Kept as an alias: older code calls a park dataset a "Day".
export type DayKey = ParkKey;

export interface Ride {
  n: string;
  land: number;
  draw: 0 | 1 | 2;
  tag?: string;
}

export interface FoodPlace {
  n: string;
  land: number;
  detail: string; // what kind of place it is
  note?: string; // menu / useful notes, information only
}

export interface InfoLine {
  t: number;
  label: string;
  sub: string;
}

export interface ParkDay {
  key: ParkKey;
  parkLabel: string;
  resortLabel: string;
  timezone: string;
  zones: string[];
  zoneNames: string[];
  rides: Ride[];
  foods: FoodPlace[];
  info: InfoLine[];
  ticks: number[];
  dayStart: number;
  dayEnd: number;
  parkOpen: number;
  parkClose: number;
  footnote: string;
}

// Kept as an alias for the same reason as DayKey.
export type Day = ParkDay;

const GENERIC_INFO: InfoLine[] = [
  {
    t: 540,
    label: "Today's hours vary",
    sub: "Open, close and show times are set per date — check the official park app or calendar for today",
  },
];

const GENERIC_FOOTNOTE =
  "Park hours, show times and individual place hours vary by date and are not listed here — check the official park app or calendar for the day you're there. Food places are listed by land for reference only.";

function genericDay(
  partial: Omit<
    ParkDay,
    "info" | "ticks" | "dayStart" | "dayEnd" | "parkOpen" | "parkClose" | "footnote"
  >,
): ParkDay {
  return {
    ...partial,
    info: GENERIC_INFO,
    ticks: GENERIC_INFO.map((d) => d.t),
    dayStart: 480,
    dayEnd: 1320,
    parkOpen: 480,
    parkClose: 1320,
    footnote: GENERIC_FOOTNOTE,
  };
}

/* ================= Universal Orlando — Epic Universe ================= */

const EPIC_LANDS = [
  "Celestial Park",
  "Dark Universe",
  "Ministry of Magic",
  "Isle of Berk",
  "Super Nintendo World",
];

const EPIC_RIDES: Ride[] = [
  { n: "Monsters Unchained", land: 1, draw: 2 },
  { n: "Stardust Racers", land: 0, draw: 2 },
  { n: "Constellation Carousel", land: 0, draw: 0 },
  { n: "Curse of the Werewolf", land: 1, draw: 1 },
  { n: "Battle at the Ministry", land: 2, draw: 2 },
  { n: "Hiccup's Wing Gliders", land: 3, draw: 1 },
  { n: "Dragon Racer's Rally", land: 3, draw: 1 },
  { n: "Fyre Drill", land: 3, draw: 1 },
  { n: "Mario Kart: Bowser's Challenge", land: 4, draw: 2 },
  { n: "Mine-Cart Madness", land: 4, draw: 2 },
  { n: "Yoshi's Adventure", land: 4, draw: 0 },
];

const EPIC_FOODS: FoodPlace[] = [
  { n: "Pizza Moon", land: 0, detail: "Pizza, pasta & salads · indoor seating" },
  { n: "Atlantic", land: 0, detail: "Seafood & steaks · table service" },
  { n: "Das Stakehaus", land: 1, detail: "Steaks & hearty plates · themed dining hall" },
  { n: "The Burning Blade Tavern", land: 1, detail: "Burgers, pretzels & drinks · quick service" },
  { n: "Café L'air De La Sirène", land: 2, detail: "French café · quiches, salads & pastries" },
  { n: "Le Gobelet Noir", land: 2, detail: "Soups, salads & hearty mains · quieter room" },
  { n: "Mead Hall", land: 3, detail: "Meats, fish & salads · big hall seating" },
  { n: "Spit Fyre Grill", land: 3, detail: "Bowls & skewers · quick service" },
  {
    n: "Toadstool Cafe",
    land: 4,
    detail: "Sit-down · Super Nintendo World",
    note: "Super Mushroom Soup · Piranha Plant Caprese · Cheesy garlic knots. No vegetarian entrée — the soup, caprese and knots are the vegetarian picks.",
  },
  { n: "Yoshi's Snack Island", land: 4, detail: "Snacks & drinks · quick stop" },
];

/* ============ Universal Orlando — USF & Islands of Adventure ============ */

const USF_ZONES = [
  "Production Central & Minions",
  "New York",
  "San Francisco",
  "Diagon Alley",
  "Springfield & Hollywood",
  "Port of Entry & Seuss Landing",
  "Hogsmeade",
  "Jurassic Park",
  "Toon Lagoon",
  "Marvel Super Hero Island",
];

const USF_RIDES: Ride[] = [
  { n: "Despicable Me Minion Mayhem", land: 0, draw: 1 },
  { n: "MEN IN BLACK Alien Attack", land: 0, draw: 1 },
  { n: "TRANSFORMERS: The Ride-3D", land: 0, draw: 1 },
  { n: "Revenge of the Mummy", land: 1, draw: 1 },
  { n: "Harry Potter and the Escape from Gringotts", land: 3, draw: 2 },
  { n: "The Simpsons Ride", land: 4, draw: 0 },
  { n: "E.T. Adventure", land: 4, draw: 0 },
  { n: "The Cat in the Hat", land: 5, draw: 0 },
  { n: "Caro-Seuss-el", land: 5, draw: 0 },
  { n: "One Fish, Two Fish, Red Fish, Blue Fish", land: 5, draw: 0 },
  { n: "The High in the Sky Seuss Trolley Train Ride", land: 5, draw: 0 },
  { n: "Hagrid's Magical Creatures Motorbike Adventure", land: 6, draw: 2 },
  { n: "Harry Potter and the Forbidden Journey", land: 6, draw: 1 },
  { n: "Jurassic World VelociCoaster", land: 7, draw: 2 },
  { n: "The Incredible Hulk Coaster", land: 9, draw: 2 },
  { n: "The Amazing Adventures of Spider-Man", land: 9, draw: 1 },
];

const USF_FOODS: FoodPlace[] = [
  { n: "Minion Cafe", land: 0, detail: "Sandwiches, salads & banana treats · quick service" },
  { n: "Finnegan's Bar & Grill", land: 1, detail: "Pub food · burgers, salads & fish · table service" },
  { n: "Louie's Italian Restaurant", land: 1, detail: "Pizza & pasta · quick service" },
  { n: "Lombard's Seafood Grille", land: 2, detail: "Seafood & salads · table service, waterfront" },
  { n: "The Leaky Cauldron", land: 3, detail: "British pub food · soups, salads & mains" },
  { n: "Fast Food Boulevard", land: 4, detail: "Burgers, chicken & salads · food court" },
  { n: "Mel's Drive-In", land: 4, detail: "Burgers & shakes · quick service" },
  { n: "Confisco Grille", land: 5, detail: "Burgers, salads & pasta · table service near the entrance" },
  { n: "Green Eggs and Ham Cafe", land: 5, detail: "Tots & breakfast-style snacks · quick service" },
  { n: "Three Broomsticks", land: 6, detail: "British pub food · soups, salads & roasted plates" },
  { n: "Thunder Falls Terrace", land: 7, detail: "Bowls, salads & grilled plates · big seating area" },
  { n: "Comic Strip Cafe", land: 8, detail: "Burgers, pizza & salads · food court" },
  { n: "Captain America Diner", land: 9, detail: "Burgers, salads & shakes · quick service" },
];

/* ================= Disneyland Resort — Disneyland Park ================= */

const DL_LANDS = [
  "Main Street, U.S.A.",
  "Adventureland",
  "New Orleans Square",
  "Bayou Country",
  "Frontierland",
  "Fantasyland",
  "Mickey's Toontown",
  "Tomorrowland",
  "Star Wars: Galaxy's Edge",
];

const DL_RIDES: Ride[] = [
  { n: "Disneyland Railroad", land: 0, draw: 0 },
  { n: "Indiana Jones Adventure", land: 1, draw: 2 },
  { n: "Jungle Cruise", land: 1, draw: 1 },
  { n: "Walt Disney's Enchanted Tiki Room", land: 1, draw: 0 },
  { n: "Pirates of the Caribbean", land: 2, draw: 2 },
  { n: "Haunted Mansion", land: 2, draw: 1 },
  { n: "Tiana's Bayou Adventure", land: 3, draw: 2 },
  { n: "The Many Adventures of Winnie the Pooh", land: 3, draw: 0 },
  { n: "Big Thunder Mountain Railroad", land: 4, draw: 2 },
  { n: "Peter Pan's Flight", land: 5, draw: 2 },
  { n: "Matterhorn Bobsleds", land: 5, draw: 1 },
  { n: "it's a small world", land: 5, draw: 1 },
  { n: "Alice in Wonderland", land: 5, draw: 0 },
  { n: "Mr. Toad's Wild Ride", land: 5, draw: 0 },
  { n: "Snow White's Enchanted Wish", land: 5, draw: 0 },
  { n: "Pinocchio's Daring Journey", land: 5, draw: 0 },
  { n: "Dumbo the Flying Elephant", land: 5, draw: 0 },
  { n: "King Arthur Carrousel", land: 5, draw: 0 },
  { n: "Mad Tea Party", land: 5, draw: 0 },
  { n: "Storybook Land Canal Boats", land: 5, draw: 0 },
  { n: "Mickey & Minnie's Runaway Railway", land: 6, draw: 1 },
  { n: "Roger Rabbit's Car Toon Spin", land: 6, draw: 0 },
  { n: "Chip 'n' Dale's GADGETcoaster", land: 6, draw: 0 },
  { n: "Space Mountain", land: 7, draw: 2 },
  { n: "Star Tours - The Adventures Continue", land: 7, draw: 1 },
  { n: "Buzz Lightyear Astro Blasters", land: 7, draw: 1 },
  { n: "Autopia", land: 7, draw: 0 },
  { n: "Finding Nemo Submarine Voyage", land: 7, draw: 0 },
  { n: "Astro Orbitor", land: 7, draw: 0 },
  { n: "Star Wars: Rise of the Resistance", land: 8, draw: 2 },
  { n: "Millennium Falcon: Smugglers Run", land: 8, draw: 1 },
];

const DL_FOODS: FoodPlace[] = [
  { n: "Plaza Inn", land: 0, detail: "Fried chicken & comfort plates · Main Street" },
  { n: "Jolly Holiday Bakery Cafe", land: 0, detail: "Sandwiches, salads & pastries · Main Street" },
  { n: "Bengal Barbecue", land: 1, detail: "Skewers & snacks · quick service" },
  { n: "Tiana's Palace", land: 2, detail: "Southern plates · New Orleans Square" },
  { n: "Cafe Orleans", land: 2, detail: "Table service · New Orleans Square" },
  { n: "Hungry Bear Barbecue Jamboree", land: 3, detail: "Barbecue & salads · big outdoor seating" },
  { n: "Stage Door Cafe", land: 4, detail: "Fritters & chicken tenders · quick stop" },
  { n: "Red Rose Taverne", land: 5, detail: "Flatbreads & burgers · quick service" },
  { n: "Cafe Daisy", land: 6, detail: "Hot dogs & pizza flops · Toontown quick service" },
  { n: "Alien Pizza Planet", land: 7, detail: "Pizza, pasta & salads · quick service" },
  { n: "Galactic Grill", land: 7, detail: "Burgers & salads · Tomorrowland" },
  { n: "Docking Bay 7 Food and Cargo", land: 8, detail: "Bowls & roasted plates · Galaxy's Edge" },
  { n: "Ronto Roasters", land: 8, detail: "Wraps · quick stop in Galaxy's Edge" },
];

/* ============ Disneyland Resort — Disney California Adventure ============ */

const DCA_LANDS = [
  "Buena Vista Street",
  "Hollywood Land",
  "Avengers Campus",
  "Cars Land",
  "Pixar Pier",
  "Paradise Gardens Park",
  "San Fransokyo Square",
  "Grizzly Peak",
];

const DCA_RIDES: Ride[] = [
  { n: "Monsters, Inc. Mike & Sulley to the Rescue!", land: 1, draw: 1 },
  { n: "Mickey's PhilharMagic", land: 1, draw: 0 },
  { n: "Turtle Talk with Crush", land: 1, draw: 0 },
  { n: "WEB SLINGERS: A Spider-Man Adventure", land: 2, draw: 2 },
  { n: "Guardians of the Galaxy - Mission: BREAKOUT!", land: 2, draw: 2 },
  { n: "Radiator Springs Racers", land: 3, draw: 2 },
  { n: "Incredicoaster", land: 4, draw: 2 },
  { n: "Toy Story Midway Mania!", land: 4, draw: 1 },
  { n: "Pixar Pal-A-Round - Non-Swinging", land: 4, draw: 0 },
  { n: "Jessie's Critter Carousel", land: 4, draw: 0 },
  { n: "Inside Out Emotional Whirlwind", land: 4, draw: 0 },
  { n: "The Little Mermaid - Ariel's Undersea Adventure", land: 5, draw: 0 },
  { n: "Goofy's Sky School", land: 5, draw: 1 },
  { n: "Golden Zephyr", land: 5, draw: 0 },
  { n: "Jumpin' Jellyfish", land: 5, draw: 0 },
  { n: "Silly Symphony Swings", land: 5, draw: 0 },
  { n: "Soarin'", land: 7, draw: 1 },
  { n: "Grizzly River Run", land: 7, draw: 1 },
  { n: "Redwood Creek Challenge Trail", land: 7, draw: 0 },
];

const DCA_FOODS: FoodPlace[] = [
  { n: "Carthay Circle Restaurant", land: 0, detail: "Table service · Buena Vista Street" },
  { n: "Fiddler, Fifer & Practical Cafe", land: 0, detail: "Bakery & sandwiches · Buena Vista Street" },
  { n: "Award Wieners", land: 1, detail: "Hot dogs · quick service" },
  { n: "Schmoozies!", land: 1, detail: "Smoothies & shakes · Hollywood Land" },
  { n: "Pym Test Kitchen", land: 2, detail: "Inventive plates · Avengers Campus" },
  { n: "Shawarma Palace", land: 2, detail: "Wraps · quick stop in Avengers Campus" },
  { n: "Flo's V8 Cafe", land: 3, detail: "Comfort plates & salads · Cars Land" },
  { n: "Cozy Cone Motel", land: 3, detail: "Snacks & soft-serve cones · Cars Land" },
  { n: "Lamplight Lounge", land: 4, detail: "Table service · Pixar Pier" },
  { n: "Adorable Snowman Frosted Treats", land: 4, detail: "Soft-serve · quick stop on Pixar Pier" },
  { n: "Paradise Garden Grill", land: 5, detail: "Mediterranean plates & salads · Paradise Gardens" },
  { n: "Cocina Cucamonga Mexican Grill", land: 6, detail: "Mexican plates · San Fransokyo Square" },
  { n: "Lucky Fortune Cookery", land: 6, detail: "Asian bowls · San Fransokyo Square" },
  { n: "Smokejumpers Grill", land: 7, detail: "Burgers & salads · Grizzly Peak" },
];

/* ================= Walt Disney World — Magic Kingdom ================= */

const MK_LANDS = [
  "Main Street, U.S.A.",
  "Adventureland",
  "Frontierland",
  "Liberty Square",
  "Fantasyland",
  "Tomorrowland",
];

const MK_RIDES: Ride[] = [
  { n: "Walt Disney World Railroad", land: 0, draw: 0 },
  { n: "Pirates of the Caribbean", land: 1, draw: 2 },
  { n: "Jungle Cruise", land: 1, draw: 1 },
  { n: "Walt Disney's Enchanted Tiki Room", land: 1, draw: 0 },
  { n: "The Magic Carpets of Aladdin", land: 1, draw: 0 },
  { n: "Big Thunder Mountain Railroad", land: 2, draw: 2 },
  { n: "Tiana's Bayou Adventure", land: 2, draw: 2 },
  { n: "Country Bear Musical Jamboree", land: 2, draw: 0 },
  { n: "Haunted Mansion", land: 3, draw: 2 },
  { n: "The Hall of Presidents", land: 3, draw: 0 },
  { n: "Seven Dwarfs Mine Train", land: 4, draw: 2 },
  { n: "Peter Pan's Flight", land: 4, draw: 2 },
  { n: "it's a small world", land: 4, draw: 1 },
  { n: "Under the Sea - Journey of The Little Mermaid", land: 4, draw: 1 },
  { n: "The Many Adventures of Winnie the Pooh", land: 4, draw: 1 },
  { n: "Mad Tea Party", land: 4, draw: 0 },
  { n: "Dumbo the Flying Elephant", land: 4, draw: 0 },
  { n: "The Barnstormer", land: 4, draw: 0 },
  { n: "Prince Charming Regal Carrousel", land: 4, draw: 0 },
  { n: "Mickey's PhilharMagic", land: 4, draw: 0 },
  { n: "TRON Lightcycle / Run", land: 5, draw: 2 },
  { n: "Space Mountain", land: 5, draw: 2 },
  { n: "Buzz Lightyear's Space Ranger Spin", land: 5, draw: 1 },
  { n: "Tomorrowland Transit Authority PeopleMover", land: 5, draw: 0 },
  { n: "Astro Orbiter", land: 5, draw: 0 },
  { n: "Tomorrowland Speedway", land: 5, draw: 0 },
  { n: "Monsters, Inc. Laugh Floor", land: 5, draw: 0 },
  { n: "Walt Disney's Carousel of Progress", land: 5, draw: 0 },
];

const MK_FOODS: FoodPlace[] = [
  { n: "Tony's Town Square Restaurant", land: 0, detail: "Italian · table service on Main Street" },
  { n: "The Plaza Restaurant", land: 0, detail: "Sandwiches & salads · table service" },
  { n: "Jungle Navigation Co. LTD Skipper Canteen", land: 1, detail: "Table service · Adventureland" },
  { n: "Aloha Isle", land: 1, detail: "Dole Whip & soft-serve · Adventureland" },
  { n: "Pecos Bill Tall Tale Inn and Cafe", land: 2, detail: "Mexican plates & salads · Frontierland" },
  { n: "Columbia Harbour House", land: 3, detail: "Seafood, salads & bowls · Liberty Square" },
  { n: "Liberty Tree Tavern", land: 3, detail: "Table service · Liberty Square" },
  { n: "Be Our Guest Restaurant", land: 4, detail: "Table service · Fantasyland" },
  { n: "Pinocchio Village Haus", land: 4, detail: "Flatbreads & salads · Fantasyland" },
  { n: "Gaston's Tavern", land: 4, detail: "Snacks & cinnamon rolls · Fantasyland" },
  { n: "Cosmic Ray's Starlight Cafe", land: 5, detail: "Burgers, chicken & salads · Tomorrowland" },
  { n: "The Lunching Pad", land: 5, detail: "Snacks · Tomorrowland" },
];

/* ================= Walt Disney World — EPCOT ================= */

const EPCOT_LANDS = [
  "World Celebration",
  "World Nature",
  "World Discovery",
  "World Showcase",
];

const EPCOT_RIDES: Ride[] = [
  { n: "Spaceship Earth", land: 0, draw: 1 },
  { n: "Journey Into Imagination With Figment", land: 0, draw: 0 },
  { n: "Journey of Water, Inspired by Moana", land: 0, draw: 0 },
  { n: "Soarin'", land: 1, draw: 1 },
  { n: "Living with the Land", land: 1, draw: 0 },
  { n: "The Seas with Nemo & Friends", land: 1, draw: 0 },
  { n: "Turtle Talk With Crush", land: 1, draw: 0 },
  { n: "Guardians of the Galaxy: Cosmic Rewind", land: 2, draw: 2 },
  { n: "Test Track", land: 2, draw: 2 },
  { n: "Mission: SPACE", land: 2, draw: 1 },
  { n: "Remy's Ratatouille Adventure", land: 3, draw: 2 },
  { n: "Frozen Ever After", land: 3, draw: 2 },
  { n: "Gran Fiesta Tour Starring The Three Caballeros", land: 3, draw: 0 },
  { n: "The American Adventure", land: 3, draw: 0 },
  { n: "Reflections of China", land: 3, draw: 0 },
  { n: "Impressions de France", land: 3, draw: 0 },
];

const EPCOT_FOODS: FoodPlace[] = [
  { n: "Connections Eatery", land: 0, detail: "Burgers, pizza & salads · World Celebration" },
  { n: "Sunshine Seasons", land: 1, detail: "Bowls, salads & grilled plates · The Land" },
  { n: "Garden Grill Restaurant", land: 1, detail: "Table service · The Land" },
  { n: "Coral Reef Restaurant", land: 1, detail: "Seafood & salads · The Seas" },
  { n: "Space 220 Restaurant", land: 2, detail: "Table service · World Discovery" },
  { n: "Regal Eagle Smokehouse", land: 3, detail: "Barbecue & salads · American Adventure" },
  { n: "Via Napoli Ristorante e Pizzeria", land: 3, detail: "Pizza & pasta · Italy pavilion" },
  { n: "La Hacienda de San Angel", land: 3, detail: "Mexican · table service in the Mexico pavilion" },
  { n: "Les Halles Boulangerie-Patisserie", land: 3, detail: "Bakery & sandwiches · France pavilion" },
  { n: "Tangierine Cafe", land: 3, detail: "Mediterranean plates · Morocco pavilion" },
];

/* ============ Walt Disney World — Disney's Hollywood Studios ============ */

const HS_LANDS = [
  "Hollywood Boulevard",
  "Echo Lake",
  "Grand Avenue",
  "Star Wars: Galaxy's Edge",
  "Toy Story Land",
  "Animation Courtyard",
  "Sunset Boulevard",
];

const HS_RIDES: Ride[] = [
  { n: "Mickey & Minnie's Runaway Railway", land: 0, draw: 2 },
  { n: "Star Tours - The Adventures Continue", land: 1, draw: 1 },
  { n: "Star Wars: Rise of the Resistance", land: 3, draw: 2 },
  { n: "Millennium Falcon: Smugglers Run", land: 3, draw: 1 },
  { n: "Slinky Dog Dash", land: 4, draw: 2 },
  { n: "Toy Story Mania!", land: 4, draw: 1 },
  { n: "Alien Swirling Saucers", land: 4, draw: 0 },
  { n: "Walt Disney Presents", land: 5, draw: 0 },
  { n: "The Twilight Zone Tower of Terror", land: 6, draw: 2 },
  { n: "Rock 'n' Roller Coaster", land: 6, draw: 1 },
];

const HS_FOODS: FoodPlace[] = [
  { n: "The Hollywood Brown Derby", land: 0, detail: "Table service · Hollywood Boulevard" },
  { n: "The Trolley Car Cafe", land: 0, detail: "Bakery & coffee · Hollywood Boulevard" },
  { n: "Backlot Express", land: 1, detail: "Burgers & salads · Echo Lake" },
  { n: "Dockside Diner", land: 1, detail: "Hot dogs & shakes · Echo Lake" },
  { n: "BaseLine Tap House", land: 2, detail: "Small plates & drinks · Grand Avenue" },
  { n: "PizzeRizzo", land: 2, detail: "Pizza & salads · Grand Avenue" },
  { n: "Docking Bay 7 Food and Cargo", land: 3, detail: "Bowls & roasted plates · Galaxy's Edge" },
  { n: "Ronto Roasters", land: 3, detail: "Wraps · quick stop in Galaxy's Edge" },
  { n: "Woody's Lunch Box", land: 4, detail: "Sandwiches & tots · Toy Story Land" },
  { n: "ABC Commissary", land: 5, detail: "Bowls & sandwiches · Commissary Lane" },
  { n: "Sci-Fi Dine-In Theater Restaurant", land: 5, detail: "Table service · Commissary Lane" },
  { n: "Fairfax Fare", land: 6, detail: "Bowls & hot dogs · Sunset Boulevard" },
  { n: "Rosie's All-American Cafe", land: 6, detail: "Burgers & salads · Sunset Boulevard" },
];

/* ========= Walt Disney World — Disney's Animal Kingdom ========= */

const AK_LANDS = [
  "The Oasis",
  "Discovery Island",
  "Pandora - The World of Avatar",
  "Africa",
  "Asia",
  "DinoLand U.S.A.",
  "Rafiki's Planet Watch",
];

const AK_RIDES: Ride[] = [
  { n: "Zootopia: Better Zoogether!", land: 1, draw: 0 },
  { n: "Discovery Island Trails", land: 1, draw: 0 },
  { n: "Avatar Flight of Passage", land: 2, draw: 2 },
  { n: "Na'vi River Journey", land: 2, draw: 1 },
  { n: "Kilimanjaro Safaris", land: 3, draw: 2 },
  { n: "Gorilla Falls Exploration Trail", land: 3, draw: 0 },
  { n: "Expedition Everest - Legend of the Forbidden Mountain", land: 4, draw: 2 },
  { n: "Kali River Rapids", land: 4, draw: 1 },
  { n: "Maharajah Jungle Trek", land: 4, draw: 0 },
  { n: "Wildlife Express Train", land: 6, draw: 0 },
];

const AK_FOODS: FoodPlace[] = [
  { n: "Pizzafari", land: 1, detail: "Pizza & salads · Discovery Island" },
  { n: "Flame Tree Barbecue", land: 1, detail: "Barbecue & salads · Discovery Island" },
  { n: "Creature Comforts", land: 1, detail: "Bakery & coffee · Discovery Island" },
  { n: "Satu'li Canteen", land: 2, detail: "Bowls · Pandora" },
  { n: "Pongu Pongu", land: 2, detail: "Drinks & snacks · Pandora" },
  { n: "Tusker House Restaurant", land: 3, detail: "Table service · Africa" },
  { n: "Harambe Market", land: 3, detail: "Bowls & grilled plates · Africa" },
  { n: "Yak & Yeti Restaurant", land: 4, detail: "Table service · Asia" },
  { n: "Restaurantosaurus", land: 5, detail: "Burgers · DinoLand U.S.A." },
];

/* ================= the record ================= */

export const DAYS: Record<ParkKey, ParkDay> = {
  epic: genericDay({
    key: "epic",
    parkLabel: "Epic Universe",
    resortLabel: "Universal Orlando",
    timezone: "America/New_York",
    zones: EPIC_LANDS,
    zoneNames: EPIC_LANDS,
    rides: EPIC_RIDES,
    foods: EPIC_FOODS,
  }),
  usfioa: genericDay({
    key: "usfioa",
    parkLabel: "USF & Islands of Adventure",
    resortLabel: "Universal Orlando",
    timezone: "America/New_York",
    zones: USF_ZONES,
    zoneNames: USF_ZONES,
    rides: USF_RIDES,
    foods: USF_FOODS,
  }),
  disneyland: genericDay({
    key: "disneyland",
    parkLabel: "Disneyland Park",
    resortLabel: "Disneyland Resort",
    timezone: "America/Los_Angeles",
    zones: DL_LANDS,
    zoneNames: DL_LANDS,
    rides: DL_RIDES,
    foods: DL_FOODS,
  }),
  dca: genericDay({
    key: "dca",
    parkLabel: "Disney California Adventure",
    resortLabel: "Disneyland Resort",
    timezone: "America/Los_Angeles",
    zones: DCA_LANDS,
    zoneNames: DCA_LANDS,
    rides: DCA_RIDES,
    foods: DCA_FOODS,
  }),
  mk: genericDay({
    key: "mk",
    parkLabel: "Magic Kingdom",
    resortLabel: "Walt Disney World",
    timezone: "America/New_York",
    zones: MK_LANDS,
    zoneNames: MK_LANDS,
    rides: MK_RIDES,
    foods: MK_FOODS,
  }),
  epcot: genericDay({
    key: "epcot",
    parkLabel: "EPCOT",
    resortLabel: "Walt Disney World",
    timezone: "America/New_York",
    zones: EPCOT_LANDS,
    zoneNames: EPCOT_LANDS,
    rides: EPCOT_RIDES,
    foods: EPCOT_FOODS,
  }),
  hs: genericDay({
    key: "hs",
    parkLabel: "Hollywood Studios",
    resortLabel: "Walt Disney World",
    timezone: "America/New_York",
    zones: HS_LANDS,
    zoneNames: HS_LANDS,
    rides: HS_RIDES,
    foods: HS_FOODS,
  }),
  ak: genericDay({
    key: "ak",
    parkLabel: "Animal Kingdom",
    resortLabel: "Walt Disney World",
    timezone: "America/New_York",
    zones: AK_LANDS,
    zoneNames: AK_LANDS,
    rides: AK_RIDES,
    foods: AK_FOODS,
  }),
};

export const PARK_KEYS: ParkKey[] = [
  "epic",
  "usfioa",
  "disneyland",
  "dca",
  "mk",
  "epcot",
  "hs",
  "ak",
];
