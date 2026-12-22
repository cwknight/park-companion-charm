// The widget: a glanceable park-day view that adapts to the three
// iOS widget families (Apple HIG point sizes: Small ~158–170 square,
// Medium ~338–364 × 158–170 wide, Large ~338–364 × 354–382 tall):
//
//   Small   the current land, the weather line, and the top 1–2 waits
//   Medium  a wide two-column layout: land + weather on the left,
//           more of the land's rides on the right
//   Large   the fullest ride list for the land, plus the next of the
//           day's fixed times (show times / party deadlines)
//
// All content comes from the shared state both the phone and Charm
// views read (current park/mode/land), the live ThemeParks.wiki waits,
// and the existing day/night datasets. Tapping opens the Space; there
// are no controls here by design.
//
// Park Companion is a dark-only design, so the widget paints the
// Space's own surface (WidgetFrame surface) instead of the host's:
// the pale-on-dark palette then reads the same whether the host
// places the widget on a light or dark home screen. Rows are rendered
// directly with a per-size count rather than the kit's height-fitted
// Rows component — in the Medium box that component's fit logic
// starved to zero visible rows (a bare "+2"), and land names run long
// ("Port of Entry & Seuss Landing"), so the land name wraps to two
// lines at a size-appropriate font instead of truncating mid-word.
// Text stays at or above the kit's 11pt floor at every size.

import { useQuery } from "@tanstack/react-query";
import { api } from "./api";
import { DAYS, PARK_KEYS, type ParkKey } from "./days";
import { widgetId } from "./spaceTarget";
import { Pill, useWidgetSize, WidgetFrame, type WidgetSize } from "./widget-kit";

type ParkGroup = ParkKey;

interface LandRide {
  n: string;
  land: number;
  draw: number;
}

function datasetFor(group: ParkGroup) {
  const d = DAYS[group];
  return {
    parkLabel: d.parkLabel,
    resortLabel: d.resortLabel,
    timezone: d.timezone,
    zoneNames: d.zoneNames,
    rides: d.rides.map((r): LandRide => ({ n: r.n, land: r.land, draw: r.draw })),
    times: d.info,
  };
}

function fmtTime(mins: number): string {
  const m = ((mins % 1440) + 1440) % 1440;
  const h24 = Math.floor(m / 60);
  const mm = m % 60;
  const h = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h}:${mm.toString().padStart(2, "0")} ${h24 >= 12 ? "PM" : "AM"}`;
}

/** Minutes since midnight right now in the park's own timezone. */
function parkMinutesNow(tz: string): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: tz,
    hour: "numeric",
    minute: "numeric",
    hour12: false,
  }).formatToParts(new Date());
  let h = 0;
  let min = 0;
  for (const p of parts) {
    if (p.type === "hour") h = Number(p.value) % 24;
    if (p.type === "minute") min = Number(p.value);
  }
  return h * 60 + min;
}

function WaitRow({
  title,
  detail,
  large = false,
  wrap = false,
}: {
  title: string;
  detail: string;
  large?: boolean;
  wrap?: boolean;
}) {
  return (
    <div
      style={{
        display: "flex",
        alignItems: "baseline",
        justifyContent: "space-between",
        gap: 8,
        padding: large ? "5px 0" : "3px 0",
      }}
    >
      <span
        className={`${large ? "widget-body" : "widget-note"} ${wrap ? "widget-clamp-2" : "widget-truncate"}`}
        style={{ flex: 1, minWidth: 0 }}
      >
        {title}
      </span>
      <span className="widget-note widget-dim" style={{ flex: "none" }}>
        {detail}
      </span>
    </div>
  );
}

function ParkGlance() {
  const size: WidgetSize = useWidgetSize();
  const small = size === "small" || size === "watch" || size === "watch_round";
  const medium = size === "medium";
  const large = size === "large";

  const stateQ = useQuery({
    queryKey: ["state"],
    queryFn: () => api.getState({}),
    refetchInterval: 60_000,
    refetchIntervalInBackground: true,
  });
  const state = stateQ.data?.state;
  const group: ParkGroup = PARK_KEYS.includes(state?.parkGroup as ParkKey)
    ? (state!.parkGroup as ParkKey)
    : "epic";

  const statusQ = useQuery({
    queryKey: ["rideStatuses", group],
    queryFn: () => api.getRideStatuses({ parkGroup: group }),
    refetchInterval: 180_000,
    refetchIntervalInBackground: true,
    enabled: !!state,
  });
  const weatherQ = useQuery({
    queryKey: ["weather", group],
    queryFn: () => api.getWeather({ parkGroup: group }),
    refetchInterval: 600_000,
    refetchIntervalInBackground: true,
    enabled: !!state,
  });

  if (!state) {
    return (
      <div className="widget-column widget-text" style={{ gap: 4 }}>
        <div className="widget-title">Park Companion</div>
        <div className="widget-subtitle widget-dim">
          {stateQ.isError ? "Couldn't load — tap to open" : "Loading your park day…"}
        </div>
      </div>
    );
  }

  const ds = datasetFor(group);
  const landName = ds.zoneNames[state.zone] ?? "In the park";
  const parkShort = ds.parkLabel;
  const feed = statusQ.data;
  const byName = new Map((feed?.rides ?? []).map((r) => [r.name, r]));
  // Headliners first (the day datasets carry a draw/popularity note),
  // then dataset order — the widget's "top waits" are the land's
  // headline rides, not a shortest-queue ranking.
  const landRides = ds.rides
    .filter((r) => r.land === state.zone)
    .map((r, i) => ({ r, i }))
    .sort((a, b) => b.r.draw - a.r.draw || a.i - b.i)
    .map(({ r }) => {
      const s = byName.get(r.n);
      let detail = "—";
      if (feed?.ok && s) {
        if (s.wait !== null) detail = `${s.wait} min`;
        else if (s.status === "DOWN") detail = "Down";
        else if (s.status === "CLOSED" || s.status === "REFURBISHMENT")
          detail = "Closed";
      }
      return { name: r.n, detail };
    });

  const wx = weatherQ.data;
  const stormy = wx?.ok && wx.rain === "thunderstorm";
  const raining = wx?.ok && (wx.rain === "raining" || wx.rain === "soon");
  const tempLabel = wx?.ok && wx.tempF !== null ? `${wx.tempF}°F` : null;
  const condition = wx?.ok && wx.condition ? wx.condition : null;
  const sourceLabel = state.zoneSource === "manual" ? "Land set by hand" : "Auto-located";

  const stormPill = stormy ? (
    <Pill tone="alert">{small ? "Thunderstorms" : "Thunderstorms — outdoor rides paused"}</Pill>
  ) : null;

  /* ---------- Small (square): land + top 1–2 waits ---------- */
  if (small) {
    return (
      <div
        className="widget-column widget-text"
        style={{ gap: 3, height: "100%", overflow: "hidden" }}
      >
        <div
          style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 8 }}
        >
          <span className="widget-note widget-dim widget-truncate" style={{ flex: 1, minWidth: 0 }}>
            {parkShort}
          </span>
          {tempLabel ? (
            <span className="widget-note" style={{ flex: "none" }}>
              {tempLabel}
            </span>
          ) : null}
        </div>
        <div
          className="widget-clamp-2"
          style={{
            fontSize: landName.length > 11 ? 15 : landName.length > 8 ? 17 : 19,
            lineHeight: 1.15,
            fontWeight: 600,
          }}
        >
          {landName}
        </div>
        {stormPill ? (
          <div style={{ marginTop: 2 }}>{stormPill}</div>
        ) : condition ? (
          <div className="widget-note widget-dim widget-truncate">{condition}</div>
        ) : null}
        <div style={{ marginTop: 2 }}>
          {/* Single-line truncated titles at small: a two-line
              wrapped ride name ("Journey Into Imagination With
              Figment") plus a two-line land name overflowed the
              168px box and pushed the second row out of the widget. */}
          {landRides.slice(0, 2).map((r) => (
            <WaitRow key={r.name} title={r.name} detail={r.detail} />
          ))}
          {landRides.length === 0 ? (
            <div className="widget-note widget-dim">No rides in this land</div>
          ) : null}
        </div>
      </div>
    );
  }

  /* ---------- Medium (wide): land left, more rides right ---------- */
  if (medium) {
    return (
      <div className="widget-text" style={{ display: "flex", gap: 16, height: "100%" }}>
        <div className="widget-column" style={{ flex: "0 0 42%", gap: 3, minWidth: 0 }}>
          <div className="widget-note widget-dim widget-truncate">{ds.parkLabel}</div>
          <div
            className="widget-clamp-2"
            style={{
              fontSize: landName.length > 11 ? 16 : landName.length > 9 ? 19 : 23,
              lineHeight: 1.15,
              fontWeight: 600,
            }}
          >
            {landName}
          </div>
          {stormPill ? (
            <div style={{ marginTop: 3 }}>{stormPill}</div>
          ) : raining ? (
            <div className="widget-note" style={{ marginTop: 2 }}>
              Rain in the area
            </div>
          ) : null}
          <div className="widget-note widget-dim widget-clamp-2" style={{ marginTop: 2 }}>
            {[tempLabel, condition, sourceLabel].filter(Boolean).join(" · ")}
          </div>
        </div>
        <div style={{ flex: 1, minWidth: 0 }}>
          {landRides.slice(0, 4).map((r) => (
            <WaitRow key={r.name} title={r.name} detail={r.detail} wrap />
          ))}
          {landRides.length === 0 ? (
            <div className="widget-note widget-dim">No rides in this land</div>
          ) : null}
        </div>
      </div>
    );
  }

  /* ---------- Large (tall): fullest list + next times ---------- */
  const now = parkMinutesNow(ds.timezone);
  const upcoming = ds.times.filter((t) => t.t >= now);
  const nextTimes = (upcoming.length > 0 ? upcoming : ds.times).slice(0, 3);
  const nextLabel = upcoming.length > 0 ? "Coming up" : "Today's times";
  return (
    <div className="widget-column widget-text" style={{ gap: 4 }}>
      <div className="widget-title widget-clamp-2">{ds.parkLabel}</div>
      <div className="widget-clamp-2" style={{ fontSize: 30, lineHeight: 1.15, fontWeight: 600 }}>
        {landName}
      </div>
      {stormPill ? (
        <div style={{ marginTop: 4 }}>{stormPill}</div>
      ) : raining ? (
        <div className="widget-subtitle" style={{ marginTop: 2 }}>
          Rain in the area
        </div>
      ) : null}
      <div className="widget-subtitle widget-dim widget-clamp-2" style={{ marginTop: 2 }}>
        {[tempLabel, condition, sourceLabel].filter(Boolean).join(" · ")}
      </div>
      <div style={{ marginTop: 8 }}>
        <div className="widget-caption widget-dim" style={{ marginBottom: 2 }}>
          Rides here
        </div>
        {landRides.slice(0, 7).map((r) => (
          <WaitRow key={r.name} title={r.name} detail={r.detail} large />
        ))}
        {landRides.length === 0 ? (
          <div className="widget-note widget-dim">No rides in this land</div>
        ) : null}
      </div>
      {nextTimes.length > 0 ? (
        <div style={{ marginTop: 10 }}>
          <div className="widget-caption widget-dim" style={{ marginBottom: 2 }}>
            {nextLabel}
          </div>
          {nextTimes.map((t) => (
            <div
              key={`${t.t}-${t.label}`}
              style={{ display: "flex", alignItems: "baseline", gap: 8, padding: "3px 0" }}
            >
              <span className="widget-note" style={{ flex: "none", minWidth: 64 }}>
                {fmtTime(t.t)}
              </span>
              <span className="widget-note widget-truncate" style={{ flex: 1, minWidth: 0 }}>
                {t.label}
              </span>
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}

export function Widget() {
  return (
    <WidgetFrame surface>
      <div data-widget={widgetId ?? "park"} style={{ display: "contents" }}>
        <ParkGlance />
      </div>
    </WidgetFrame>
  );
}
