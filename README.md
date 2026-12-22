# Park Companion for Muse Charm

A theme park companion built for the Muse Charm's round 480×480 screen — and for the phone in your pocket on the walk between lands.

Open it in the morning and it already knows where your park day is: the waits that matter in the land you're standing in, the sun washing in from the edges of the glass as the day fills up, and nothing you have to dig for. It's a reference, not an itinerary — it shows you what's around you and lets you pick.

## What it is

- Nine parks across three resorts: Universal Orlando (Epic Universe, Universal Studios Florida, Islands of Adventure), Disneyland Resort (Disneyland Park, Disney California Adventure), and Walt Disney World (Magic Kingdom, EPCOT, Hollywood Studios, Animal Kingdom).
- Live wait times and park hours from ThemeParks.wiki, with rides, food, and quiet spots organized by land.
- Official park maps — the Universal guidemaps and all six Disney park maps, as a full-park map plus a cut-out for every land.
- A Charm view molded to the round glass: a sun-wash background gradient that fills in from the edges as a percentage of the park's operating hours elapses — gold at open, amber in the last quarter, deep blue-purple after close — with the whole interface floating above it.
- Eight-button edge navigation on the Charm: Floating Sliver corner buttons and edge-centre Around / Food / Rides / Times tabs, with Around split around the camera lens (ARO · UND) so the band runs straight over the cutout instead of dodging it.
- Resort auto-selection: home is a per-user setting — near home it doesn't guess, it opens a simple picker. Away from home, it opens on the resort from trip awareness first, then GPS.
- Pins for the rides you care about, shared between the phone and Charm views.
- A responsive phone view, and a home-screen widget showing the current land and its top waits.

## Screenshots

The Charm view — sun wash filling in from the edges, eight-button edge navigation, and Around split around the camera lens:

<img src="screenshots/charm-around.png" alt="Park Companion on the Muse Charm" height="360">

The phone view — the resort picker shown near home, with the home setting controls:

<img src="screenshots/phone-resort-picker.png" alt="Park Companion phone view" height="480">

## Install / use

This is a Muse Space — a fullstack TypeScript app (React client in `client/src`, server actions in `server/src`). The source is published for reference and remixing.

1. Add it as a Space in Muse from this source — or ask your Muse to install it for you.
2. Open it on your Charm or your phone. At a resort it opens on the right park; at home it offers the picker.
3. Live waits and park hours come from ThemeParks.wiki's public API; the maps are the parks' own official guidemap images, bundled under `client/src/assets`.

## Setting your home

Park Companion never guesses a resort while you're near home — and "home" is yours to define. It's a per-user setting stored in the app; nothing about anyone's home is baked into the code.

Two ways to set it:

1. **In the app:** while you're at home, open the resort picker and tap **Set current location as home**. The same place has a **Clear home** button if you ever want to remove it.
2. **Ask your Muse:** your Muse can write your home into the app for you — the app exposes a `reportHome` action for the agent, the same way trip hints are written.

What it does: within your home radius (50 km by default), the app shows the resort picker and never auto-picks — not even from a trip your Muse knows about. Away from home, a trip hint wins first, then being near a resort. If no home is set, the app simply never applies the home rule.

## Author

Chris Knight ([@cwknight on Threads](https://www.threads.com/@cwknight))
