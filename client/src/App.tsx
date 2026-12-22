import {
useCallback,
useEffect,
useMemo,
useRef,
useState,
type CSSProperties,
type PointerEvent as ReactPointerEvent,
type ReactNode,
} from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./api";
import { DAYS, type DayKey, type FoodPlace } from "./days";
import {
IOA_FULL_MAP,
LAND_MAPS,
MAPS_PAGE_URL,
PARKS,
WDW_MAPS_PAGE_URL,
QUIET_SPOTS,
RESORTS,
RESORT_IDS,
VEG_FRIENDLY,
DEFAULT_HOME_RADIUS_M,
isNearHome,
isOutdoorRide,
nearestParkGroupClient,
nearestResortArea,
type HomeLocation,
type ParkGroup,
type ResortId,
} from "./parks";
import "./charm.css";

type FeedStatus = "OPERATING" | "DOWN" | "CLOSED" | "REFURBISHMENT";
type View = "around" | "food" | "rides" | "times" | "map" | "more";
type Mode = "day" | "night";
type RainState = "none" | "soon" | "raining" | "thunderstorm" | "clearing";

/* ================= time helpers (park-local time) ================= */

// Minutes since midnight right now in the given IANA timezone —
// each park's own zone (Florida parks America/New_York, Disneyland
// Resort America/Los_Angeles).
function minsInTz(date: Date, tz: string): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: tz,
    hour: "numeric",
    minute: "numeric",
    hourCycle: "h23",
  }).formatToParts(date);
  const get = (type: string) =>
    Number(parts.find((p) => p.type === type)?.value ?? "0");
  return (get("hour") % 24) * 60 + get("minute");
}

function fmt(mins: number): string {
  const m = ((mins % 1440) + 1440) % 1440;
  const h = Math.floor(m / 60);
  const mm = m % 60;
  const ap = h >= 12 ? "PM" : "AM";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${mm < 10 ? "0" : ""}${mm} ${ap}`;
}

function fmtShort(mins: number): string {
  const m = ((mins % 1440) + 1440) % 1440;
  const h = Math.floor(m / 60);
  const ap = h >= 12 ? "PM" : "AM";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}${ap}`;
}

function buzz(ms: number) {
  try {
    if (navigator.vibrate) navigator.vibrate(ms);
  } catch {
    /* best-effort */
  }
}

function ageText(iso: string | null): string {
  if (!iso) return "no fix yet";
  const ms = Date.now() - new Date(iso).getTime();
  if (ms < 0) return "just now";
  const m = Math.floor(ms / 60000);
  if (m < 1) return "just now";
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  return `${h}h ${m % 60}m ago`;
}

/* ================= park structure ================= */
// One pick per park, good on ANY park day. This used to be a dated
// trip structure (Thu–Sun picks for Dec 10–13, 2026, each with a
// daytime and an Orlando Informer party-night variant, plus a
// travel day) — all of that was trip-specific and is gone. What
// shows by default is decided by the default-resort logic below:
// an active trip hint from Muse's calendar awareness first, then
// GPS when the phone is near a resort — and never any guessing
// while the phone is near home, where the resort
// picker is shown instead.

// Venue rows survive only as an always-empty list shape now that
// the party nights are gone (CtxData.venues is always []).
interface Venue {
  n: string;
  land: number;
  open: number;
  close: number;
  kind: string;
  early?: boolean;
  late?: boolean;
  arrival?: boolean;
  note?: string;
}

interface Pick {
  id: string;
  label: string;
  group: ParkGroup;
  mode: Mode;
  dayKey?: DayKey;
  dateLabel: string;
}

const PICKS: Pick[] = [
  { id: "epic", label: "Epic Universe", group: "epic", mode: "day", dayKey: "epic", dateLabel: "Universal Orlando · Any park day" },
  { id: "usfioa", label: "USF & IOA", group: "usfioa", mode: "day", dayKey: "usfioa", dateLabel: "Universal Orlando · Any park day" },
  { id: "disneyland", label: "Disneyland", group: "disneyland", mode: "day", dayKey: "disneyland", dateLabel: "Disneyland Resort · Any park day" },
  { id: "dca", label: "California Adventure", group: "dca", mode: "day", dayKey: "dca", dateLabel: "Disneyland Resort · Any park day" },
  { id: "mk", label: "Magic Kingdom", group: "mk", mode: "day", dayKey: "mk", dateLabel: "Walt Disney World · Any park day" },
  { id: "epcot", label: "EPCOT", group: "epcot", mode: "day", dayKey: "epcot", dateLabel: "Walt Disney World · Any park day" },
  { id: "hs", label: "Hollywood Studios", group: "hs", mode: "day", dayKey: "hs", dateLabel: "Walt Disney World · Any park day" },
  { id: "ak", label: "Animal Kingdom", group: "ak", mode: "day", dayKey: "ak", dateLabel: "Walt Disney World · Any park day" },
];

interface CtxData {
  group: ParkGroup;
  mode: Mode;
  parkLabel: string;
  dateLabel: string;
  timezone: string;
  zones: string[];
  zoneNames: string[];
  rides: Array<{ n: string; land: number; tag?: string }>;
  dayFoods: FoodPlace[];
  venues: Venue[];
  info: Array<{ t: number; label: string; sub: string }>;
  start: number;
  end: number;
  parkOpen: number;
  parkClose: number;
  footnote: string;
  citywalkIndex: number | null;
}

function buildCtx(pick: Pick): CtxData {
  const d = DAYS[pick.dayKey ?? "epic"];
  return {
    group: pick.group,
    mode: "day",
    parkLabel: d.parkLabel,
    dateLabel: pick.dateLabel,
    timezone: d.timezone,
    zones: d.zones,
    zoneNames: d.zoneNames,
    rides: d.rides,
    dayFoods: d.foods,
    venues: [],
    info: d.info,
    start: d.dayStart,
    end: d.dayEnd,
    parkOpen: d.parkOpen,
    parkClose: d.parkClose,
    footnote: d.footnote,
    citywalkIndex: null,
  };
}

function zoneDist(ctx: CtxData, a: number, b: number): number {
  if (ctx.group === "usfioa") {
    const parkA = a < 5 ? 0 : 1;
    const parkB = b < 5 ? 0 : 1;
    if (parkA === parkB) return Math.abs(a - b);
    return 5 + Math.abs(a - b);
  }
  if (ctx.group === "epic") {
    const d = Math.abs(a - b);
    return Math.min(d, ctx.zones.length - d);
  }
  return Math.abs(a - b);
}

function proximityLabel(ctx: CtxData, from: number, to: number): string {
  if (from === to) return "Here — your land";
  if (ctx.group === "usfioa") {
    const parkA = from < 5 ? 0 : 1;
    const parkB = to < 5 ? 0 : 1;
    if (parkA !== parkB) return "Other park";
  }
  const d = zoneDist(ctx, from, to);
  if (d === 1) return "Next door";
  if (d === 2) return "A short walk";
  return "Further out";
}

/* ================= location ================= */

interface LocalFix {
  lat: number;
  lon: number;
  accuracy: number | null;
  altitude: number | null;
  altitudeAccuracy: number | null;
  heading: number | null;
  speed: number | null;
  ts: number;
  group: ParkGroup;
  detectedZone: number | null;
}

/* ================= shared row components ================= */

function RideRow({
  name,
  tag,
  status,
  wait,
  feedOk,
  pinned,
  onPin,
  stormy,
}: {
  name: string;
  tag?: string;
  status: FeedStatus | null;
  wait: number | null;
  feedOk: boolean;
  pinned: boolean;
  onPin: () => void;
  stormy: boolean;
}) {
  const isClosed =
    feedOk &&
    (status === "DOWN" || status === "CLOSED" || status === "REFURBISHMENT");
  const outdoor = isOutdoorRide(name);
  return (
    <div className={`pc-rRow${isClosed ? " closed" : ""}`}>
      <span className="rMain">
        <span className="rName">{name}</span>
        {tag ? <span className="rTag">{tag}</span> : null}
        {stormy && outdoor && !isClosed ? (
          <span className="rTag storm">Outdoor — may pause for lightning</span>
        ) : null}
      </span>
      {!feedOk || status === null ? (
        <span className="pc-wait unknown">NO LIVE DATA</span>
      ) : status === "OPERATING" ? (
        <span className="pc-wait">{wait !== null ? `${wait} min` : "—"}</span>
      ) : (
        <span className="pc-wait closed">
          {status === "DOWN"
            ? "DOWN"
            : status === "REFURBISHMENT"
              ? "REFURB"
              : "CLOSED"}
        </span>
      )}
      <button
        className={`pc-pinBtn${pinned ? " on" : ""}`}
        aria-label={pinned ? `Unpin ${name}` : `Pin ${name}`}
        aria-pressed={pinned}
        onClick={onPin}
      >
        {pinned ? "★ Pinned" : "☆ Pin"}
      </button>
    </div>
  );
}

function DayFoodRow({
  food,
  pinned,
  onPin,
}: {
  food: FoodPlace;
  pinned: boolean;
  onPin: () => void;
}) {
  return (
    <div className="pc-fRow">
      <div className="fTop">
        <div className="fName">{food.n}</div>
        <button
          className={`pc-pinBtn${pinned ? " on" : ""}`}
          aria-label={pinned ? `Unpin ${food.n}` : `Pin ${food.n}`}
          aria-pressed={pinned}
          onClick={onPin}
        >
          {pinned ? "★ Pinned" : "☆ Pin"}
        </button>
      </div>
      <div className="fDetail">{food.detail}</div>
      {food.note ? <div className="fNote">{food.note}</div> : null}
      <div className="fHours">
        Hours follow the park's schedule for the day
        {VEG_FRIENDLY.has(food.n) ? " · Good vegetarian selection" : ""}
      </div>
    </div>
  );
}

function venueState(v: Venue, t: number): "open" | "soon" | "done" {
  if (t >= v.open && t < v.close) return "open";
  if (t < v.open) return "soon";
  return "done";
}

function VenueRow({
  v,
  t,
  pinned,
  onPin,
}: {
  v: Venue;
  t: number;
  pinned: boolean;
  onPin: () => void;
}) {
  const st = venueState(v, t);
  return (
    <div className={`pc-fRow${st === "done" ? " done" : ""}`}>
      <div className="fTop">
        <div className="fName">{v.n}</div>
        <button
          className={`pc-pinBtn${pinned ? " on" : ""}`}
          aria-label={pinned ? `Unpin ${v.n}` : `Pin ${v.n}`}
          aria-pressed={pinned}
          onClick={onPin}
        >
          {pinned ? "★ Pinned" : "☆ Pin"}
        </button>
      </div>
      <div className="fDetail">
        {v.kind ? `${v.kind} · ` : ""}
        {st === "open"
          ? `Open now · to ${fmt(v.close)}`
          : st === "soon"
            ? `Opens ${fmt(v.open)}`
            : "Done tonight"}
      </div>
      {v.note ? <div className="fNote">{v.note}</div> : null}
    </div>
  );
}

function ScrollList({
  label,
  children,
  resetKey,
  flat,
}: {
  label: string;
  children: ReactNode;
  resetKey: string;
  flat?: boolean;
}) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const prevResetKey = useRef(resetKey);
  const update = useCallback(() => {
    const wrap = wrapRef.current;
    const list = listRef.current;
    if (!wrap || !list) return;
    const atEnd =
      list.scrollHeight <= list.clientHeight + 4 ||
      list.scrollTop + list.clientHeight >= list.scrollHeight - 8;
    wrap.classList.toggle("atEnd", atEnd);
  }, []);
  useEffect(() => {
    // A new resetKey means a different view / land / day is now in
    // this scroller: start it at the top, like the phone's page
    // scroller does on a view switch. On the Charm the views swap
    // one shared .pc-scroll element at the same tree position, so
    // without this the Times (Menu) view opened at whatever offset
    // the previous view was left scrolled to — its picker and park
    // chips off-screen above. In flat (phone) mode listRef is null
    // and this is a no-op; the phone resets its own scroller.
    if (prevResetKey.current !== resetKey) {
      prevResetKey.current = resetKey;
      if (listRef.current) listRef.current.scrollTop = 0;
    }
    update();
    const id = window.setTimeout(update, 60);
    return () => window.clearTimeout(id);
  }, [update, resetKey, children]);
  // Flat mode (phone): no scroll container of its own — the page is a
  // single scrolling column owned by .pc-phoneScroll, so the header,
  // land chips and clock block above this list scroll away with it
  // instead of squeezing it into a fixed strip. The Charm keeps the
  // self-scrolling list inside its fixed stage.
  if (flat) return <div className="pc-scrollFlat">{children}</div>;
  return (
    <div className="pc-scrollWrap" ref={wrapRef}>
      <div
        className="pc-scroll"
        ref={listRef}
        tabIndex={0}
        aria-label={label}
        onScroll={update}
      >
        {children}
      </div>
      <div className="pc-scrollHint" aria-hidden="true">
        <span>Scroll for more</span>
        <span className="chev">▼</span>
      </div>
    </div>
  );
}

/* ================= zoomable official map ================= */
// The map image (official full-park map or the official per-land crop)
// supports pinch zoom, drag pan while zoomed, double-tap to toggle
// zoom, and mouse wheel + drag on desktop. Selecting a land swaps in
// that land's close crop and resets the transform to its framed view;
// "Full park" swaps back to the whole-park map. Re-selecting a land
// (a new resetKey) also resets any manual zoom/pan.

function ZoomableMap({
  src,
  alt,
  resetKey,
}: {
  src: string;
  alt: string;
  resetKey: string;
}) {
  const boxRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  const [tx, setTx] = useState(0);
  const [ty, setTy] = useState(0);
  const view = useRef({ scale: 1, tx: 0, ty: 0 });
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const pinchDist = useRef<number | null>(null);
  const lastTap = useRef<{ at: number; x: number; y: number } | null>(null);
  const dragMoved = useRef(false);

  const apply = useCallback((s: number, x: number, y: number) => {
    const box = boxRef.current;
    const w = box?.clientWidth ?? 0;
    const h = box?.clientHeight ?? 0;
    const ns = Math.min(4, Math.max(1, s));
    // Clamp panning so the map can never be dragged fully off-screen:
    // at scale s the overflow on each axis is (s-1)/2 of the box.
    const maxX = ((ns - 1) * w) / 2;
    const maxY = ((ns - 1) * h) / 2;
    const nx = ns === 1 ? 0 : Math.min(maxX, Math.max(-maxX, x));
    const ny = ns === 1 ? 0 : Math.min(maxY, Math.max(-maxY, y));
    view.current = { scale: ns, tx: nx, ty: ny };
    setScale(ns);
    setTx(nx);
    setTy(ny);
  }, []);

  const reset = useCallback(() => apply(1, 0, 0), [apply]);

  // A new land / full-park selection reframes from scratch.
  useEffect(() => {
    reset();
    pointers.current.clear();
    pinchDist.current = null;
  }, [resetKey, reset]);

  // Zoom to newScale keeping the content point under (px, py) — box
  // coordinates — stationary on screen.
  const zoomAt = useCallback(
    (px: number, py: number, newScale: number) => {
      const box = boxRef.current;
      if (!box) return;
      const rect = box.getBoundingClientRect();
      const cx = px - rect.width / 2;
      const cy = py - rect.height / 2;
      const { scale: s, tx: ox, ty: oy } = view.current;
      const ns = Math.min(4, Math.max(1, newScale));
      const qx = (cx - ox) / s;
      const qy = (cy - oy) / s;
      apply(ns, cx - qx * ns, cy - qy * ns);
    },
    [apply],
  );

  // Wheel zoom needs a non-passive listener to stop page scroll.
  useEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const rect = box.getBoundingClientRect();
      const factor = e.deltaY < 0 ? 1.15 : 1 / 1.15;
      zoomAt(e.clientX - rect.left, e.clientY - rect.top, view.current.scale * factor);
    };
    box.addEventListener("wheel", onWheel, { passive: false });
    return () => box.removeEventListener("wheel", onWheel);
  }, [zoomAt]);

  const onPointerDown = (e: ReactPointerEvent) => {
    (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    dragMoved.current = false;
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      if (a && b) pinchDist.current = Math.hypot(a.x - b.x, a.y - b.y);
    }
  };

  const onPointerMove = (e: ReactPointerEvent) => {
    const prev = pointers.current.get(e.pointerId);
    if (!prev) return;
    const dx = e.clientX - prev.x;
    const dy = e.clientY - prev.y;
    if (Math.abs(e.clientX - prev.x) + Math.abs(e.clientY - prev.y) > 2)
      dragMoved.current = true;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const box = boxRef.current;
    if (!box) return;
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      if (!a || !b) return;
      const dist = Math.hypot(a.x - b.x, a.y - b.y);
      const rect = box.getBoundingClientRect();
      const midX = (a.x + b.x) / 2 - rect.left;
      const midY = (a.y + b.y) / 2 - rect.top;
      if (pinchDist.current && pinchDist.current > 0) {
        zoomAt(midX, midY, view.current.scale * (dist / pinchDist.current));
      }
      pinchDist.current = dist;
      // The midpoint's own movement pans while pinching.
      apply(view.current.scale, view.current.tx + dx / 2, view.current.ty + dy / 2);
    } else if (pointers.current.size === 1 && view.current.scale > 1) {
      apply(view.current.scale, view.current.tx + dx, view.current.ty + dy);
    }
  };

  const endPointer = (e: ReactPointerEvent) => {
    const wasPinching = pointers.current.size === 2;
    pointers.current.delete(e.pointerId);
    if (pointers.current.size < 2) pinchDist.current = null;
    if (wasPinching || dragMoved.current) return;
    // Tap: a second quick tap at nearly the same spot toggles zoom.
    const now = Date.now();
    const box = boxRef.current;
    if (!box) return;
    const rect = box.getBoundingClientRect();
    const px = e.clientX - rect.left;
    const py = e.clientY - rect.top;
    const last = lastTap.current;
    if (
      last &&
      now - last.at < 350 &&
      Math.hypot(px - last.x, py - last.y) < 40
    ) {
      lastTap.current = null;
      if (view.current.scale > 1.05) reset();
      else zoomAt(px, py, 2.5);
    } else {
      lastTap.current = { at: now, x: px, y: py };
    }
  };

  const zoomed = scale > 1.02 || tx !== 0 || ty !== 0;
  return (
    <div
      className="pc-mapZoom"
      ref={boxRef}
      role="img"
      aria-label={alt}
      style={{ touchAction: "none" }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={endPointer}
      onPointerCancel={endPointer}
      onDoubleClick={(e) => {
        const box = boxRef.current;
        if (!box) return;
        const rect = box.getBoundingClientRect();
        if (view.current.scale > 1.05) reset();
        else zoomAt(e.clientX - rect.left, e.clientY - rect.top, 2.5);
      }}
    >
      <img
        src={src}
        alt={alt}
        draggable={false}
        style={{
          transform: `translate(${tx}px, ${ty}px) scale(${scale})`,
        }}
      />
      {zoomed ? (
        <button
          className="pc-mapReset"
          aria-label="Reset map zoom"
          onClick={(e) => {
            e.stopPropagation();
            reset();
          }}
          onPointerDown={(e) => e.stopPropagation()}
        >
          Reset zoom
        </button>
      ) : null}
    </div>
  );
}

/* ================= charm sun wash ================= */
// The sun wash replaces the old day ring (user-approved design from
// the Park Companion Charm Tester, ported 2026-12-21): a background
// gradient bleeding inward from all four edges whose reach and hue
// track the PERCENT OF THE PARK DAY ELAPSED — relative to the
// selected park's actual operating hours for today, never a clock
// position, so changing hours never change the scale. Gold at open,
// pale at midday, amber late, deep blue-purple after close. It is
// PURELY VISUAL: pointer-events:none, no hit layer, no gestures —
// the lesson the old ring's hit layer taught. Hours come from the
// live ThemeParks.wiki schedule (getParkSchedule); when a park/day
// has no schedule data the wash sits in its neutral pre-open rim
// state (the f = −0.20 keyframe) instead of guessing hours.

interface WashFrame {
  f: number;
  c: [number, number, number];
  a: number;
  r: number;
  inn: number;
}

// Keyframes copied verbatim from the approved tester.
const WASH_FRAMES: WashFrame[] = [
  { f: -0.2, c: [43, 50, 115], a: 0.55, r: 26, inn: 88 },
  { f: 0.0, c: [255, 166, 66], a: 0.5, r: 36, inn: 82 },
  { f: 0.25, c: [255, 196, 86], a: 0.55, r: 64, inn: 70 },
  { f: 0.5, c: [255, 226, 150], a: 0.6, r: 92, inn: 58 },
  { f: 0.75, c: [255, 150, 60], a: 0.68, r: 122, inn: 46 },
  { f: 0.92, c: [233, 99, 58], a: 0.74, r: 146, inn: 38 },
  { f: 1.0, c: [122, 72, 132], a: 0.8, r: 158, inn: 34 },
  { f: 1.2, c: [50, 42, 118], a: 0.9, r: 172, inn: 30 },
];

function washLerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function washFor(f: number): { color: string; r: number; inn: number } {
  let lo: WashFrame = WASH_FRAMES[0]!;
  let hi: WashFrame = WASH_FRAMES[WASH_FRAMES.length - 1]!;
  if (f <= lo.f) {
    hi = lo;
  } else if (f >= hi.f) {
    lo = hi;
  } else {
    for (let i = 0; i < WASH_FRAMES.length - 1; i++) {
      const a = WASH_FRAMES[i]!;
      const b = WASH_FRAMES[i + 1]!;
      if (f >= a.f && f <= b.f) {
        lo = a;
        hi = b;
        break;
      }
    }
  }
  const span = hi.f - lo.f;
  const t = span > 0 ? (f - lo.f) / span : 0;
  const r = Math.round(washLerp(lo.c[0], hi.c[0], t));
  const g = Math.round(washLerp(lo.c[1], hi.c[1], t));
  const b = Math.round(washLerp(lo.c[2], hi.c[2], t));
  const a = washLerp(lo.a, hi.a, t);
  return {
    color: `rgba(${r},${g},${b},${a.toFixed(2)})`,
    r: Math.round(washLerp(lo.r, hi.r, t)),
    inn: Math.round(washLerp(lo.inn, hi.inn, t)),
  };
}

// Fraction of the park day elapsed at `now`, from the live schedule
// days (open/close instants). Null when there is no schedule data —
// the caller renders the neutral rim state. A `now` inside a day's
// window uses that day; before the next opening it is negative
// (rim); after the last close it exceeds 1 (full night).
function dayFraction(
  days: Array<{ openAt: string; closeAt: string }>,
  now: Date,
): number | null {
  if (days.length === 0) return null;
  const t = now.getTime();
  const windows = days
    .map((d) => ({ open: Date.parse(d.openAt), close: Date.parse(d.closeAt) }))
    .filter((w) => !Number.isNaN(w.open) && !Number.isNaN(w.close) && w.close > w.open)
    .sort((a, b) => a.open - b.open);
  if (windows.length === 0) return null;
  for (const w of windows) {
    if (t >= w.open && t <= w.close) return (t - w.open) / (w.close - w.open);
  }
  // After a close — including the overnight gap before tomorrow's
  // open — the wash stays in the full night state: fraction > 1
  // against the day that just ended, never a reset to the rim.
  let lastPast: { open: number; close: number } | null = null;
  for (const w of windows) {
    if (t > w.close) lastPast = w;
  }
  if (lastPast) return (t - lastPast.open) / (lastPast.close - lastPast.open);
  // Before the first known opening: negative fraction (rim state).
  const upcoming = windows.find((w) => t < w.open);
  if (upcoming) return (t - upcoming.open) / (upcoming.close - upcoming.open);
  const last = windows[windows.length - 1]!;
  return (t - last.open) / (last.close - last.open);
}

function SunWash({
  days,
  now,
}: {
  days: Array<{ openAt: string; closeAt: string }> | null;
  now: Date;
}) {
  const f = days ? dayFraction(days, now) : null;
  const w = washFor(f ?? -0.2);
  return (
    <div
      className="pc-wash"
      aria-hidden="true"
      style={
        {
          "--wash-c": w.color,
          "--wash-r": `${w.r}px`,
          "--wash-in": `${w.inn}%`,
        } as CSSProperties
      }
    />
  );
}

/* ================= charm eight-button edge navigation ================= */
// Geometry copied EXACTLY from the approved Park Companion Charm
// Tester (which itself copies the Curve Button Tester's Floating
// Sliver corners at the locked 18px): four corner slivers — Menu /
// Home top, Back / Next bottom — and four edge-centre tabs — Around
// across the top at tab width (x 150–330, same as Times), Food left,
// Rides right, Times bottom. The Around band runs behind the small
// 44px camera circle and its label is split around the lens
// (ARO · UND) so the camera can never cover a letter. Haptics only.
// In the real app: Menu opens Times (park & time controls live
// there), Home returns to Around at live time, Back / Next step to
// the previous / next land, and the edge tabs switch views.

type EdgeAction = "menu" | "home" | "back" | "next" | View;

function CharmEdgeNav({
  view,
  onAction,
}: {
  view: View;
  onAction: (action: EdgeAction) => void;
}) {
  const [pressed, setPressed] = useState<string | null>(null);
  const btn = (
    action: EdgeAction,
    label: string,
    active: boolean,
    shape: ReactNode,
    text: ReactNode,
  ) => (
    <g
      key={action}
      className={`tap${pressed === action ? " pressed" : ""}${active ? " active" : ""}`}
      role="button"
      aria-label={label}
      aria-pressed={action === "around" || action === "food" || action === "rides" || action === "times" ? active : undefined}
      tabIndex={0}
      onPointerDown={(e) => {
        e.preventDefault();
        setPressed(action);
        buzz(8);
      }}
      onPointerUp={() => setPressed(null)}
      onPointerLeave={() => setPressed(null)}
      onPointerCancel={() => setPressed(null)}
      onClick={() => onAction(action)}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onAction(action);
        }
      }}
      onContextMenu={(e) => e.preventDefault()}
    >
      <title>{label}</title>
      {shape}
      {text}
    </g>
  );
  return (
    <svg
      className="pc-edgeBtns"
      viewBox="0 0 480 480"
      aria-label="Charm navigation"
    >
      {btn(
        "menu",
        "Menu — park and time controls",
        false,
        <path className="shape" d="M15 105 A132 132 0 0 1 114 15 L123 33 A114 114 0 0 0 33 110 Z" />,
        <text transform="translate(73 73) rotate(-38)" fontSize={15}>MENU</text>,
      )}
      {btn(
        "home",
        "Home — back to Around at live time",
        false,
        <path className="shape" d="M465 105 A132 132 0 0 0 366 15 L357 33 A114 114 0 0 1 447 110 Z" />,
        <text transform="translate(407 73) rotate(38)" fontSize={15}>HOME</text>,
      )}
      {btn(
        "back",
        "Back — previous land",
        false,
        <path className="shape" d="M15 375 A132 132 0 0 0 114 465 L123 447 A114 114 0 0 1 33 370 Z" />,
        <text transform="translate(73 407) rotate(38)" fontSize={15}>BACK</text>,
      )}
      {btn(
        "next",
        "Next — next land",
        false,
        <path className="shape" d="M465 375 A132 132 0 0 1 366 465 L357 447 A114 114 0 0 0 447 370 Z" />,
        <text transform="translate(407 407) rotate(-38)" fontSize={15}>NEXT</text>,
      )}
      {btn(
        "around",
        "Around view",
        view === "around",
        <path className="shape" d="M150 0 H330 V30 Q330 46 314 46 H166 Q150 46 150 30 Z" />,
        <>
          <text transform="translate(208 29)" fontSize={12} style={{ textAnchor: "end" }}>ARO</text>
          <text transform="translate(272 29)" fontSize={12} style={{ textAnchor: "start" }}>UND</text>
        </>,
      )}
      {btn(
        "times",
        "Times view",
        view === "times",
        <path className="shape" d="M150 480 V444 Q150 428 166 428 H314 Q330 428 330 444 V480 Z" />,
        <text transform="translate(240 461)" fontSize={13}>TIMES</text>,
      )}
      {btn(
        "food",
        "Food view",
        view === "food",
        <path className="shape" d="M0 190 H28 Q44 190 44 206 V274 Q44 290 28 290 H0 Z" />,
        <text transform="translate(25 240) rotate(-90)" fontSize={13}>FOOD</text>,
      )}
      {btn(
        "rides",
        "Rides view",
        view === "rides",
        <path className="shape" d="M480 190 H452 Q436 190 436 206 V274 Q436 290 452 290 H480 Z" />,
        <text transform="translate(455 240) rotate(90)" fontSize={13}>RIDES</text>,
      )}
    </svg>
  );
}

/* ================= app ================= */

export function App() {
  const queryClient = useQueryClient();

  /* ---------- device shape ---------- */
  const [isCharm, setIsCharm] = useState<boolean>(() => {
    if (typeof navigator !== "undefined" && /Muse Charm/i.test(navigator.userAgent))
      return true;
    return (
      window.innerWidth <= 520 &&
      window.innerHeight <= 520 &&
      Math.abs(window.innerWidth - window.innerHeight) < 60
    );
  });
  useEffect(() => {
    // Folding/unfolding (e.g. the iPhone Duo) is a viewport resize,
    // not a reload: all state, the current view and scroll positions
    // simply carry across. A single fold fires several resize events
    // including a transient size that belongs to no pose, so the
    // shape switch is debounced ~150ms and only the settled size is
    // acted on. Width is always re-measured here — never cached from
    // load, and never read from screen.width, which stays at the
    // folded value after unfolding.
    let timer = 0;
    const check = () => {
      if (/Muse Charm/i.test(navigator.userAgent)) {
        setIsCharm(true);
        return;
      }
      setIsCharm(
        window.innerWidth <= 520 &&
          window.innerHeight <= 520 &&
          Math.abs(window.innerWidth - window.innerHeight) < 60,
      );
    };
    const onResize = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(check, 150);
    };
    window.addEventListener("resize", onResize);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("resize", onResize);
    };
  }, []);

  /* ---------- clock ---------- */
  const [nowDate, setNowDate] = useState<Date>(() => new Date());
  useEffect(() => {
    const id = window.setInterval(() => setNowDate(new Date()), 20000);
    return () => window.clearInterval(id);
  }, []);

  /* ---------- selection ---------- */
  const [pickId, setPickId] = useState<string>("epic");
  const [clockMode, setClockMode] = useState<"live" | "preview">("live");
  const [previewMin, setPreviewMin] = useState(660);
  const [view, setView] = useState<View>("around");
  // The phone's single page scroller is shared across views; a tab or
  // day switch starts the new view at the top, like the per-view list
  // scrollers did before.
  const phoneScrollRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    phoneScrollRef.current?.scrollTo({ top: 0 });
  }, [view, pickId]);
  const pick = PICKS.find((p) => p.id === pickId) ?? PICKS[0]!;
  const ctx = useMemo(() => buildCtx(pick), [pick]);
  // "Live" means right now in the selected park's own timezone.
  const live = pick;
  const parkMins = minsInTz(nowDate, ctx.timezone);
  const t = clockMode === "live" ? parkMins : previewMin;

  /* ---------- shared state ---------- */
  // Why the Charm used to never pick up phone-originated changes:
  // its ONLY refresh drivers were this query's refetchInterval and
  // the host-bridged invalidation message. TanStack's interval timer
  // executes a fetch only while focusManager reports the window
  // focused — document.visibilityState !== "hidden" — and the
  // Charm's embedded WebView does not report visibility like a
  // foreground browser tab, so the 30s interval silently never fired
  // there; the SDK client also disables refetchOnWindowFocus, so
  // returning to the view refetched nothing either. The Charm
  // rendered its mount-time snapshot forever, while the phone (a
  // real foreground browser view, interval firing, bridge messages
  // delivered) picked up Charm-originated changes at once. Fix:
  // a shorter Charm interval that also runs in the background, plus
  // explicit refetches when the Charm becomes visible, regains
  // focus, or is touched.
  const STATE_POLL_MS = isCharm ? 12_000 : 30_000;
  const stateQ = useQuery({
    queryKey: ["state"],
    queryFn: () => api.getState({}),
    refetchInterval: STATE_POLL_MS,
    refetchIntervalInBackground: true,
  });
  const serverState = stateQ.data?.state;
  const stateMetaRef = useRef({
    dataUpdatedAt: 0,
    refetch: stateQ.refetch,
  });
  stateMetaRef.current = {
    dataUpdatedAt: stateQ.dataUpdatedAt,
    refetch: stateQ.refetch,
  };
  useEffect(() => {
    if (!isCharm) return;
    const kick = () =>
      queryClient.invalidateQueries({ queryKey: ["state"] });
    const onVis = () => {
      if (document.visibilityState === "visible") kick();
    };
    let lastTouch = 0;
    const onTouch = () => {
      const now = Date.now();
      if (now - lastTouch < 5000) return;
      lastTouch = now;
      kick();
    };
    document.addEventListener("visibilitychange", onVis);
    window.addEventListener("focus", kick);
    window.addEventListener("pointerdown", onTouch, true);
    return () => {
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("focus", kick);
      window.removeEventListener("pointerdown", onTouch, true);
    };
  }, [isCharm, queryClient]);
  const pins = stateQ.data?.pins ?? [];
  const pinNames = useMemo(
    () =>
      new Set(
        pins.filter((p) => p.parkGroup === ctx.group).map((p) => p.name),
      ),
    [pins, ctx.group],
  );

  /* ---------- default resort: home first, then trip hint → GPS ----------
     Which resort the app opens on, decided once per session from
     the first shared-state snapshot:
       0. HOME SUPPRESSES EVERYTHING: if the phone's last fix is
          near the user's home setting, no resort is auto-picked at
          all — not even from a trip hint — and the resort picker
          opens for the user to choose. No home set = no suppression.
       1. Away from home, an active trip hint (written by the Muse
          agent via reportTripContext from the user's calendar / trip
          awareness) wins — it names the resort for the trip's dates.
       2. Otherwise GPS: if the fix is near a resort area (within
          ~30 km of a resort centre), open on the nearest park there.
       3. No fix, or a fix nowhere near a resort: picker, no guess. */
  const [pickerOpen, setPickerOpen] = useState(false);
  const autoDefaultRef = useRef(false);
  useEffect(() => {
    if (autoDefaultRef.current || !stateQ.data) return;
    autoDefaultRef.current = true;
    const s = stateQ.data.state;
    const now = Date.now();
    const home: HomeLocation | null =
      s.homeLat !== null && s.homeLon !== null
        ? {
            lat: s.homeLat,
            lon: s.homeLon,
            radiusM: s.homeRadiusM ?? DEFAULT_HOME_RADIUS_M,
          }
        : null;
    // Home first: home suppresses ALL auto-selection, trip hints
    // included. Auto-selection only applies away from home.
    if (s.lat !== null && s.lon !== null && isNearHome(s.lat, s.lon, home)) {
      setPickerOpen(true);
      return;
    }
    const tripActive =
      !!s.tripResort &&
      (!s.tripStartsAt || Date.parse(s.tripStartsAt) <= now) &&
      (!s.tripEndsAt || Date.parse(s.tripEndsAt) >= now);
    if (tripActive && s.tripResort) {
      const resort = RESORTS[s.tripResort as ResortId];
      const g = resort?.groups[0];
      const target = g ? PICKS.find((p) => p.group === g) : undefined;
      if (target && target.group !== ctx.group) {
        setPickId(target.id);
        setClockMode("live");
        setZoneState(0);
        setContextM.mutate({
          parkGroup: target.group,
          mode: "day",
          zone: 0,
          zoneSource: "auto",
        });
      }
      return;
    }
    if (s.lat !== null && s.lon !== null) {
      if (nearestResortArea(s.lat, s.lon, 30_000, home)) {
        const g = nearestParkGroupClient(s.lat, s.lon);
        const target = g ? PICKS.find((p) => p.group === g) : undefined;
        if (target && target.group !== ctx.group) {
          setPickId(target.id);
          setClockMode("live");
          setZoneState(0);
          setContextM.mutate({
            parkGroup: target.group,
            mode: "day",
            zone: 0,
            zoneSource: "auto",
          });
        }
        return;
      }
    }
    setPickerOpen(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stateQ.data]);

  const setContextM = useMutation({
    mutationFn: async (args: {
      parkGroup?: ParkGroup;
      mode?: Mode;
      zone?: number;
      zoneSource?: "auto" | "manual";
    }) => await api.setContext(args),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["state"] }),
  });
  const reportLocationM = useMutation({
    mutationFn: async (args: {
      lat: number;
      lon: number;
      accuracyM: number | null;
      altitudeM: number | null;
      altitudeAccuracyM: number | null;
      headingDeg: number | null;
      speedMps: number | null;
      fixTimestamp: string | null;
    }) => await api.reportLocation(args),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["state"] }),
  });
  const reportHomeM = useMutation({
    mutationFn: async (args: {
      lat: number | null;
      lon: number | null;
      radiusM?: number | null;
    }) => await api.reportHome(args),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["state"] }),
  });
  const togglePinM = useMutation({
    mutationFn: async (args: {
      kind: "ride" | "food";
      name: string;
      parkGroup: ParkGroup;
      land: number;
    }) => await api.togglePin(args),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["state"] }),
  });

  /* ---------- zone + context (shared; server wins by updatedAt) ----------
     The second half of the one-way sync: the displayed context was
     local-only. pickId was initialised once from the wall clock and
     changed only by local taps — nothing ever applied the server's
     parkGroup/mode to it — and the single server→local effect copied
     just the zone, only when the server's parkGroup already equalled
     the local pick's group. A phone change of park/mode (and the
     land travelling with it) was dropped on the floor. Now a server
     snapshot is applied whole — pick (park group + day/night mode)
     and land — whenever its updatedAt is newer than the last one
     applied. A local change made in the last few seconds only
     defers snapshots that predate the base that change was made
     from, so applying a poll never fights the user mid-tap and
     never resurrects stale state over a newer change. */
  const [zone, setZoneState] = useState(0);
  const appliedServerMs = useRef(0);
  const hasAppliedState = useRef(false);
  const localChangeAt = useRef(0);
  const localBaseMs = useRef(0);
  useEffect(() => {
    if (!serverState?.updatedAt) return;
    const serverMs = Date.parse(serverState.updatedAt);
    if (Number.isNaN(serverMs) || serverMs <= appliedServerMs.current)
      return;
    if (
      Date.now() - localChangeAt.current < 5000 &&
      serverMs <= localBaseMs.current
    )
      return;
    const firstApply = !hasAppliedState.current;
    appliedServerMs.current = serverMs;
    hasAppliedState.current = true;
    if (serverState.parkGroup === ctx.group) {
      setZoneState(serverState.zone);
      return;
    }
    // The other device moved to a different park. On a session's
    // first snapshot, follow that move only if it is fresh (within
    // 15 min) — a leftover context from a previous trip must not
    // yank a freshly opened view away from the default pick.
    if (firstApply && Date.now() - serverMs > 15 * 60_000) return;
    const target = PICKS.find((p) => p.group === serverState.parkGroup);
    if (!target) return;
    setPickId(target.id);
    setClockMode("live");
    setZoneState(serverState.zone);
  }, [serverState, ctx.group]);
  const safeZone = Math.min(zone, ctx.zones.length - 1);
  const setZone = useCallback(
    (z: number, source: "auto" | "manual") => {
      void (async () => {
        // Never push this device's possibly-stale context over a
        // newer change from the other device: if our snapshot of
        // shared state is older than the poll interval, refresh it
        // first — and if the refresh shows the other device moved
        // the context (newer updatedAt, different park/mode), let
        // the apply effect sync this view instead of writing the
        // stale park/mode back over their change.
        if (Date.now() - stateMetaRef.current.dataUpdatedAt > STATE_POLL_MS) {
          const fresh = await stateMetaRef.current.refetch();
          const fs = fresh.data?.state;
          if (fs?.updatedAt) {
            const fsMs = Date.parse(fs.updatedAt);
            if (
              !Number.isNaN(fsMs) &&
              fsMs > appliedServerMs.current &&
              (fs.parkGroup !== ctx.group || fs.mode !== ctx.mode)
            )
              return;
          }
        }
        localChangeAt.current = Date.now();
        localBaseMs.current = appliedServerMs.current;
        setZoneState(z);
        setContextM.mutate({
          parkGroup: ctx.group,
          mode: ctx.mode,
          zone: z,
          zoneSource: source,
        });
        buzz(10);
      })();
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [ctx.group, ctx.mode, isCharm],
  );

  /* ---------- manual land: 5-minute idle expiry ----------
     A land set by hand is a temporary override: it clears back to
     automatic location after 5 minutes with NO use of the Space.
     Scrolling, tapping, or any other interaction in either view is
     use — it restarts the clock locally at once and heartbeats the
     server (throttled) so the other view's clock and the server's
     own enforcement agree. The server also enforces the expiry in
     getState/reportLocation, so the flag clears even while every
     view is closed; this effect is what clears it promptly, in
     front of the user, while a view is open but untouched. */
  const MANUAL_IDLE_MS = 5 * 60_000;
  const lastActivityMs = useRef(0);
  const lastHeartbeatMs = useRef(0);
  const idleFiredRef = useRef(false);
  const isManual = serverState?.zoneSource === "manual";
  // Adopt the server's activity clock whenever it is newer than
  // ours — the other view may be the one being used right now, and
  // its heartbeats arrive here through the normal state poll.
  useEffect(() => {
    if (!serverState) return;
    const serverActivity = serverState.lastActivityAt
      ? Date.parse(serverState.lastActivityAt)
      : serverState.updatedAt
        ? Date.parse(serverState.updatedAt)
          : NaN;
    if (!Number.isNaN(serverActivity) && serverActivity > lastActivityMs.current)
      lastActivityMs.current = serverActivity;
    if (serverState.zoneSource === "manual") idleFiredRef.current = false;
  }, [serverState]);
  useEffect(() => {
    if (!isManual) return;
    // Opening (or returning to) the Space while the flag is up is
    // itself use — start the clock from now unless the server has a
    // fresher timestamp (handled by the adopt effect above).
    if (Date.now() - lastActivityMs.current > MANUAL_IDLE_MS)
      lastActivityMs.current = Date.now();
    const markUse = () => {
      lastActivityMs.current = Date.now();
      idleFiredRef.current = false;
      const now = Date.now();
      if (now - lastHeartbeatMs.current >= 30_000) {
        lastHeartbeatMs.current = now;
        void api.reportActivity({}).catch(() => {});
      }
    };
    const opts: AddEventListenerOptions = { capture: true, passive: true };
    window.addEventListener("pointerdown", markUse, opts);
    window.addEventListener("touchstart", markUse, opts);
    window.addEventListener("touchmove", markUse, opts);
    window.addEventListener("wheel", markUse, opts);
    window.addEventListener("scroll", markUse, opts);
    window.addEventListener("keydown", markUse, opts);
    const id = window.setInterval(() => {
      if (idleFiredRef.current) return;
      if (Date.now() - lastActivityMs.current > MANUAL_IDLE_MS) {
        idleFiredRef.current = true;
        setContextM.mutate({ zoneSource: "auto" });
      }
    }, 10_000);
    return () => {
      window.removeEventListener("pointerdown", markUse, opts);
      window.removeEventListener("touchstart", markUse, opts);
      window.removeEventListener("touchmove", markUse, opts);
      window.removeEventListener("wheel", markUse, opts);
      window.removeEventListener("scroll", markUse, opts);
      window.removeEventListener("keydown", markUse);
      window.clearInterval(id);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isManual]);

  /* ---------- live rides + weather ---------- */
  const statusQ = useQuery({
    queryKey: ["rides", ctx.group],
    queryFn: () => api.getRideStatuses({ parkGroup: ctx.group }),
    refetchInterval: 180_000,
    refetchOnWindowFocus: true,
  });
  const feedOk = statusQ.data?.ok ?? false;
  const statusByName = useMemo(() => {
    const map = new Map<string, { status: FeedStatus | null; wait: number | null }>();
    for (const r of statusQ.data?.rides ?? [])
      map.set(r.name, { status: r.status, wait: r.wait });
    return map;
  }, [statusQ.data]);

  // Live operating hours for the Charm sun wash — fetched only on
  // the Charm (the phone has no wash). ok=false or no matching day
  // leaves the wash in its neutral rim state; hours are never
  // guessed from the dataset's generic display window.
  const hoursQ = useQuery({
    queryKey: ["hours", ctx.group],
    queryFn: () => api.getParkSchedule({ parkGroup: ctx.group }),
    refetchInterval: 600_000,
    enabled: isCharm,
  });

  const weatherQ = useQuery({
    queryKey: ["weather", ctx.group],
    queryFn: () => api.getWeather({ parkGroup: ctx.group }),
    refetchInterval: 600_000,
  });
  const wx = weatherQ.data;
  const rain: RainState = wx?.ok ? wx.rain : "none";
  const [rainOverride, setRainOverride] = useState<boolean | null>(null);
  const rainMode =
    rainOverride ?? (rain === "thunderstorm" || rain === "raining");
  const stormy = rain === "thunderstorm" || rain === "clearing";

  /* ---------- reopen watch on pinned rides ---------- */
  const prevStatus = useRef<Map<string, FeedStatus | null>>(new Map());
  const [reopened, setReopened] = useState<string | null>(null);
  useEffect(() => {
    if (!statusQ.data) return;
    for (const r of statusQ.data.rides) {
      const prev = prevStatus.current.get(r.name);
      if (
        prev &&
        prev !== "OPERATING" &&
        r.status === "OPERATING" &&
        pinNames.has(r.name)
      ) {
        setReopened(r.name);
        buzz(70);
      }
      prevStatus.current.set(r.name, r.status);
    }
  }, [statusQ.data, pinNames]);

  /* ---------- location ----------
     Primary source: the Muse agent. The user's phone is paired with
     Muse with always-on location permission, and the agent passes
     fixes into the reportLocation action; the server derives the
     land and both views read it from shared state. The in-page
     Geolocation API below is only an optional fallback for when it
     happens to work inside the app — never the primary path. */
  const [fix, setFix] = useState<LocalFix | null>(null);
  const [locError, setLocError] = useState<string | null>(null);

  const requestFix = useCallback(() => {
    if (!("geolocation" in navigator)) {
      setLocError("This view doesn't expose in-page geolocation — location normally arrives via Muse from your paired phone.");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocError(null);
        const c = pos.coords;
        const local: LocalFix = {
          lat: c.latitude,
          lon: c.longitude,
          accuracy: c.accuracy ?? null,
          altitude: c.altitude ?? null,
          altitudeAccuracy: c.altitudeAccuracy ?? null,
          heading: c.heading ?? null,
          speed: c.speed ?? null,
          ts: pos.timestamp,
          group: ctx.group,
          detectedZone: null,
        };
        setFix(local);
        // Same server entry point the agent uses; the server derives
        // the land from the fix.
        reportLocationM.mutate({
          lat: local.lat,
          lon: local.lon,
          accuracyM: local.accuracy,
          altitudeM: local.altitude,
          altitudeAccuracyM: local.altitudeAccuracy,
          headingDeg: local.heading,
          speedMps: local.speed,
          fixTimestamp: new Date(local.ts).toISOString(),
        });
      },
      (err) => {
        setLocError(
          err.code === err.PERMISSION_DENIED
            ? "In-page location permission denied — that's fine, location normally arrives via Muse from your paired phone."
            : "In-page location unavailable right now — showing the last fix Muse reported.",
        );
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 30_000 },
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ctx.group]);

  /* ---------- derived lists ---------- */
  const orderedZones = useMemo(() => {
    const idx = ctx.zones.map((_, i) => i);
    idx.sort((a, b) => zoneDist(ctx, a, safeZone) - zoneDist(ctx, b, safeZone) || a - b);
    return idx;
  }, [ctx, safeZone]);

  const hereRides = useMemo(
    () => ctx.rides.filter((r) => r.land === safeZone),
    [ctx, safeZone],
  );
  const hereDayFoods = useMemo(
    () => ctx.dayFoods.filter((f) => f.land === safeZone),
    [ctx, safeZone],
  );
  const hereVenues = useMemo(
    () => ctx.venues.filter((v) => v.land === safeZone),
    [ctx, safeZone],
  );
  const arrivalVenues = useMemo(
    () =>
      ctx.citywalkIndex !== null
        ? ctx.venues.filter((v) => v.land === ctx.citywalkIndex)
        : [],
    [ctx],
  );

  const downRides = useMemo(() => {
    if (!feedOk) return [];
    return ctx.rides.filter((r) => {
      const s = statusByName.get(r.n)?.status;
      return s === "DOWN" || s === "CLOSED" || s === "REFURBISHMENT";
    });
  }, [feedOk, ctx, statusByName]);

  const pinnedRides = useMemo(
    () => ctx.rides.filter((r) => pinNames.has(r.n)),
    [ctx, pinNames],
  );
  const pinnedFoods = useMemo(
    () => ctx.dayFoods.filter((f) => pinNames.has(f.n)),
    [ctx, pinNames],
  );
  const pinnedVenues = useMemo(
    () => ctx.venues.filter((v) => pinNames.has(v.n)),
    [ctx, pinNames],
  );
  const closingSoonPins = useMemo(
    () =>
      pinnedVenues.filter((v) => {
        const st = venueState(v, t);
        return st === "open" && v.close - t <= 30 && v.close - t > 0;
      }),
    [pinnedVenues, t],
  );

  /* ---------- wander dice ---------- */
  const [dice, setDice] = useState<string | null>(null);
  const rollDice = useCallback(() => {
    const candidates: string[] = [];
    for (const r of ctx.rides) {
      if (zoneDist(ctx, r.land, safeZone) > 2) continue;
      const s = statusByName.get(r.n);
      if (!feedOk || s?.status !== "OPERATING") continue;
      if (rainMode && isOutdoorRide(r.n)) continue;
      if (s.wait !== null && s.wait > 35) continue;
      candidates.push(
        `${r.n} — ${s.wait !== null ? `${s.wait} min` : "open"} · ${ctx.zoneNames[r.land] ?? ""}`,
      );
    }
    for (const f of ctx.dayFoods) {
      if (zoneDist(ctx, f.land, safeZone) > 2) continue;
      if (t < ctx.parkOpen || t >= ctx.parkClose) continue;
      candidates.push(`${f.n} — food · ${ctx.zoneNames[f.land] ?? ""}`);
    }
    for (const v of ctx.venues) {
      if (v.land !== safeZone) continue;
      if (venueState(v, t) !== "open") continue;
      candidates.push(`${v.n} — open to ${fmt(v.close)} · ${ctx.zoneNames[v.land] ?? ""}`);
    }
    if (candidates.length === 0) {
      setDice("Nothing open nearby to roll for right now — reroll later.");
    } else {
      setDice(candidates[Math.floor(Math.random() * candidates.length)] ?? null);
    }
    buzz(15);
  }, [ctx, safeZone, statusByName, feedOk, rainMode, t]);

  /* ---------- actions ---------- */
  const pickDay = (id: string) => {
    const p = PICKS.find((x) => x.id === id);
    if (!p) return;
    setPickId(id);
    setClockMode("live");
    setPickerOpen(false);
    setZoneState(0);
    localChangeAt.current = Date.now();
    localBaseMs.current = appliedServerMs.current;
    setContextM.mutate({ parkGroup: p.group, mode: "day", zone: 0, zoneSource: "manual" });
    setView("around");
    buzz(12);
  };
  const goLive = () => {
    localChangeAt.current = Date.now();
    localBaseMs.current = appliedServerMs.current;
    setClockMode("live");
    buzz(12);
  };
  const scrub = (delta: number) => {
    if (clockMode === "live") setPreviewMin(parkMins);
    setClockMode("preview");
    setPreviewMin((m) => Math.max(ctx.start - 60, Math.min(ctx.end, m + delta)));
    buzz(10);
  };
  const cycleZone = () => setZone((safeZone + 1) % ctx.zones.length, "manual");
  const prevZone = () =>
    setZone(
      (safeZone - 1 + ctx.zones.length) % ctx.zones.length,
      "manual",
    );
  const togglePin = (kind: "ride" | "food", name: string, land: number) => {
    togglePinM.mutate({ kind, name, parkGroup: ctx.group, land });
    buzz(10);
  };

  // Park hours vary by date and are not stored, so the clock never
  // claims a countdown to close — it just says whether the shown
  // time is live (park-local) or a preview.
  const remainText =
    clockMode === "live" ? "Live · park-local time" : "Previewing a time";

  // Short form for the phone's slim sticky mini-bar.
  const miniTime = clockMode === "live" ? `Live ${fmtShort(t)}` : fmtShort(t);

  const feedNote = !feedOk && statusQ.data ? (
    <div className="pc-feedNote">
      Live status unavailable — the feed could not be reached. No statuses
      are being shown rather than guessed ones.
    </div>
  ) : null;

  const weatherBanner = wx?.ok && rain !== "none" ? (
    <div className={`pc-wxBanner ${rain}`}>
      {rain === "thunderstorm" ? (
        <>
          <strong>Thunderstorms nearby — outdoor rides may close.</strong>{" "}
          {wx.alertHeadline ? `${wx.alertHeadline}. ` : ""}
          The parks don't publish a lightning radius; by industry practice
          outdoor rides typically pause when lightning is within about
          10 miles and reopen ~30 minutes after the last thunder. This is an
          estimate from weather alerts, not a measured strike distance.
        </>
      ) : rain === "clearing" ? (
        <>
          <strong>Storm activity easing.</strong> Outdoor rides typically
          reopen about 30 minutes after the last observed thunder
          {wx.reopenEstimateAt
            ? ` — estimate: around ${new Date(wx.reopenEstimateAt).toLocaleTimeString("en-US", { timeZone: ctx.timezone, hour: "numeric", minute: "2-digit" })}`
            : ""}
          .
        </>
      ) : rain === "raining" ? (
        <>
          <strong>Rain mode.</strong> Indoor picks near you are surfaced
          first. Outdoor rides keep running in rain alone — lightning is
          what pauses them.
        </>
      ) : (
        <>
          <strong>Rain likely soon</strong>
          {wx.precipChanceNow !== null
            ? ` — ${Math.round(wx.precipChanceNow)}% chance this hour.`
            : "."}{" "}
          Indoor picks are surfaced first.
        </>
      )}
    </div>
  ) : null;

  const reopenedBanner = reopened ? (
    <div className="pc-reopenBanner" role="alert">
      <strong>{reopened} is back</strong> — it just reopened.
      <button
        className="pc-miniBtn"
        aria-label="Dismiss reopened notice"
        onClick={() => setReopened(null)}
      >
        OK
      </button>
    </div>
  ) : null;

  const closingBanner =
    closingSoonPins.length > 0 ? (
      <div className="pc-wxBanner soon" role="alert">
        <strong>Closing soon:</strong>{" "}
        {closingSoonPins
          .map((v) => `${v.n} stops at ${fmt(v.close)}`)
          .join(" · ")}
      </div>
    ) : null;

  /* ================= views ================= */

  const home: HomeLocation | null =
    serverState?.homeLat !== null &&
    serverState?.homeLat !== undefined &&
    serverState?.homeLon !== null &&
    serverState?.homeLon !== undefined
      ? {
          lat: serverState.homeLat,
          lon: serverState.homeLon,
          radiusM: serverState.homeRadiusM ?? DEFAULT_HOME_RADIUS_M,
        }
      : null;

  const nearHome =
    serverState?.lat !== null &&
    serverState?.lat !== undefined &&
    serverState?.lon !== null &&
    serverState?.lon !== undefined
      ? isNearHome(serverState.lat, serverState.lon, home)
      : false;

  // The resort picker: shown by default whenever no resort could be
  // honestly auto-picked — above all near home, where the
  // app never guesses — and reopenable any time from the header.
  const resortPicker = pickerOpen ? (
    <div className="pc-charmControls">
      <div className="pc-rGroup">Choose your resort</div>
      <div className="pc-locLine">
        {nearHome
          ? "You're near home, so no resort is auto-picked — not even from a trip Muse knows about. Choose the one you're heading to; auto-picking only happens while you're away from home, near a resort."
          : "No resort was auto-picked — a trip Muse knows about picks one automatically while you're away, and so does being near a resort. Anywhere else, including at home, you choose here."}
        {serverState?.tripResort && serverState.tripLabel
          ? ` Trip on file: ${serverState.tripLabel}.`
          : ""}
      </div>
      <div className="pc-locLine">
        {home
          ? "Home is set: near home, no resort is auto-picked."
          : "No home is set: auto-picking is never suppressed for home."}
      </div>
      <div className="pc-pickRow" role="group" aria-label="Home setting">
        {serverState?.lat !== null &&
        serverState?.lat !== undefined &&
        serverState?.lon !== null &&
        serverState?.lon !== undefined ? (
          <button
            className="pc-chip"
            aria-label="Set current location as home"
            onClick={() =>
              reportHomeM.mutate({
                lat: serverState.lat,
                lon: serverState.lon,
                radiusM: DEFAULT_HOME_RADIUS_M,
              })
            }
          >
            Set current location as home
          </button>
        ) : null}
        {home ? (
          <button
            className="pc-chip"
            aria-label="Clear home setting"
            onClick={() => reportHomeM.mutate({ lat: null, lon: null })}
          >
            Clear home
          </button>
        ) : null}
      </div>
      {RESORT_IDS.map((rid) => (
        <div key={rid}>
          <div className="pc-rGroup">{RESORTS[rid].label}</div>
          <div
            className="pc-pickRow"
            role="group"
            aria-label={`Choose a park at ${RESORTS[rid].label}`}
          >
            {RESORTS[rid].groups.map((g) => (
              <button
                key={g}
                className={`pc-chip${g === ctx.group ? " on" : ""}`}
                aria-label={`Open ${PARKS[g].label}`}
                aria-pressed={g === ctx.group}
                onClick={() => pickDay(g)}
              >
                {PARKS[g].label}
              </button>
            ))}
          </div>
        </div>
      ))}
    </div>
  ) : null;

  const zoneHeader = (
    <div className="pc-zoneHead">
      {isCharm ? null : (
        <div className="pc-zoneChips" role="group" aria-label="Choose your land">
          {ctx.zones.map((z, i) => (
            <button
              key={z}
              className={`pc-chip${i === safeZone ? " on" : ""}`}
              aria-label={`Set my land to ${z}`}
              aria-pressed={i === safeZone}
              onClick={() => setZone(i, "manual")}
            >
              {z}
            </button>
          ))}
        </div>
      )}
      <div className="pc-locLine">
        {serverState?.accuracyM !== null &&
        serverState?.accuracyM !== undefined &&
        serverState.accuracyM > 250
          ? "Latest fix too imprecise to place you — showing the last known land; set it by hand if you've moved"
          : serverState?.zoneSource === "auto"
            ? "Land set from your phone's location, reported via Muse"
            : "Land set by hand — returns to auto after 5 min with no use of the app; scrolling or tapping keeps it"}
        {serverState?.fixAt
          ? ` · last fix ${ageText(serverState.fixAt)}${serverState.accuracyM !== null && serverState.accuracyM !== undefined ? ` · ±${Math.round(serverState.accuracyM)}m` : ""}${Date.now() - new Date(serverState.fixAt).getTime() > 15 * 60000 ? " · fix is stale — if you've moved, set your land by hand" : ""}`
          : " · no location fix reported yet"}
      </div>
      {nearHome ? (
        <div className="pc-locLine">
          Near home — the app doesn't auto-pick a resort from
          here; use “Choose resort” above to pick the one you're
          heading to.
        </div>
      ) : null}
    </div>
  );

  const clockRow = (
    <div className="pc-clockBlock">
      <div className="pc-scrubRow">
        <button className="pc-scrub" aria-label="Back 30 minutes" onClick={() => scrub(-30)}>
          −30m
        </button>
        <button
          className={`pc-modePill${clockMode === "live" ? " live" : ""}`}
          aria-label={clockMode === "live" ? "Live mode" : live ? "Preview mode — tap for live" : "Preview mode"}
          onClick={goLive}
        >
          {clockMode === "live" ? "● LIVE" : live ? "PREVIEW · TAP FOR LIVE" : "PREVIEW"}
        </button>
        <button className="pc-scrub" aria-label="Forward 30 minutes" onClick={() => scrub(30)}>
          +30m
        </button>
      </div>
      <div className="pc-clockRow">
        <span className="pc-clockSmall">{fmt(t)}</span>
        <span className="pc-remain">{remainText}</span>
      </div>
      {wx?.ok ? (
        <div className="pc-wxLine">
          {wx.tempF !== null ? `${Math.round(wx.tempF)}° · ` : ""}
          {wx.condition}
          {wx.precipChanceNow !== null
            ? ` · ${Math.round(wx.precipChanceNow)}% rain`
            : ""}
        </div>
      ) : null}
    </div>
  );

  const pinSection = (pinnedRides.length > 0 || pinnedFoods.length > 0 || pinnedVenues.length > 0) ? (
    <>
      <div className="pc-rGroup">Your pins</div>
      {pinnedRides.map((r) => {
        const s = statusByName.get(r.n);
        return (
          <RideRow
            key={`pin-${r.n}`}
            name={r.n}
            tag={ctx.zoneNames[r.land] ?? ""}
            status={s?.status ?? null}
            wait={s?.wait ?? null}
            feedOk={feedOk}
            pinned
            onPin={() => togglePin("ride", r.n, r.land)}
            stormy={stormy}
          />
        );
      })}
      {pinnedFoods.map((f) => (
        <DayFoodRow key={`pin-${f.n}`} food={f} pinned onPin={() => togglePin("food", f.n, f.land)} />
      ))}
      {pinnedVenues.map((v) => (
        <VenueRow key={`pin-${v.n}`} v={v} t={t} pinned onPin={() => togglePin("food", v.n, v.land)} />
      ))}
    </>
  ) : null;

  const indoorHere = hereRides.filter((r) => !isOutdoorRide(r.n));
  const outdoorHere = hereRides.filter((r) => isOutdoorRide(r.n));

  const downAlert =
    downRides.length > 0 && feedOk ? (
      <div className="pc-alert" role="alert">
        <div className="aName">
          {(() => {
            const nDown = downRides.filter(
              (r) => statusByName.get(r.n)?.status === "DOWN",
            ).length;
            const nClosed = downRides.length - nDown;
            const parts: string[] = [];
            if (nDown > 0)
              parts.push(`${nDown} ride${nDown === 1 ? "" : "s"} down`);
            if (nClosed > 0) parts.push(`${nClosed} closed`);
            return `${parts.join(" · ")} right now`;
          })()}
        </div>
        <div className="aSub">
          {downRides.slice(0, 3).map((r) => r.n).join(" · ")}
        </div>
      </div>
    ) : null;

  // CHARM: the Around scroller opens with CONTENT — the down-ride
  // alert band (only when a ride is actually down), then pins, then
  // ride/food rows. Everything that used to be stacked above the
  // rides (day picker, rain toggle, scrub row, location line,
  // weather) lives in the Times view on the Charm (charmControls
  // below) — the proven pattern from the earlier companions. The
  // phone keeps its full scrolling header stack, unchanged.
  const charmControls = isCharm ? (
    <div className="pc-charmControls">
      {resortPicker}
      <div className="pc-rGroup">Park &amp; time</div>
      <div
        className="pc-pickRow charm"
        role="group"
        aria-label="Choose a park to preview"
      >
        {PICKS.map((p) => (
          <button
            key={p.id}
            className={`pc-chip${p.id === pickId ? " on" : ""}`}
            aria-label={`Preview ${p.dateLabel}`}
            aria-pressed={p.id === pickId}
            onClick={() => pickDay(p.id)}
          >
            {p.label}
          </button>
        ))}
        {live && clockMode === "preview" ? (
          <button
            className="pc-chip live"
            aria-label="Return to live mode"
            onClick={goLive}
          >
            ● Live
          </button>
        ) : null}
        <button
          className="pc-chip"
          aria-label={pickerOpen ? "Hide the resort picker" : "Choose a resort and park"}
          aria-pressed={pickerOpen}
          onClick={() => setPickerOpen((v) => !v)}
        >
          Choose resort
        </button>
      </div>
      {clockRow}
      <label className="pc-rainToggle">
        <input
          type="checkbox"
          checked={rainMode}
          onChange={(e) => setRainOverride(e.target.checked)}
          aria-label="Rain mode"
        />
        Rain mode {rain !== "none" ? "(weather suggests it)" : ""}
      </label>
      <div className="pc-locLine">
        {serverState?.accuracyM !== null &&
        serverState?.accuracyM !== undefined &&
        serverState.accuracyM > 250
          ? "Latest fix too imprecise to place you — showing the last known land; set it by hand if you've moved"
          : serverState?.zoneSource === "auto"
            ? "Land set from your phone's location, reported via Muse"
            : "Land set by hand — returns to auto after 5 min with no use of the app; scrolling or tapping keeps it"}
        {serverState?.fixAt
          ? ` · last fix ${ageText(serverState.fixAt)}${serverState.accuracyM !== null && serverState.accuracyM !== undefined ? ` · ±${Math.round(serverState.accuracyM)}m` : ""}`
          : " · no location fix reported yet"}
      </div>
    </div>
  ) : null;

  const aroundHead = isCharm ? (
    <>
      {downAlert}
      {reopenedBanner}
      {closingBanner}
    </>
  ) : (
    <>
      {zoneHeader}
      {clockRow}
      {reopenedBanner}
      {closingBanner}
      {weatherBanner}
      {downAlert}
    </>
  );

  const aroundView = (
    <section className="pc-view" aria-label="What is around you">
      {!isCharm ? aroundHead : null}
      <ScrollList flat={!isCharm} label="Rides and food around you, scrollable list" resetKey={`${pickId}-${safeZone}-${view}`}>
        {isCharm ? aroundHead : null}
        {pinSection}
        {feedNote}
        <div className="pc-rGroup">
          {/* The Charm header already names the current land once,
              big — its group label doesn't repeat it. */}
          {isCharm
            ? "Rides here"
            : `Rides here · ${ctx.zoneNames[safeZone] ?? ""}`}
        </div>
        {hereRides.length === 0 && (
          <div className="pc-emptyLine">No headliner rides in this land.</div>
        )}
        {(rainMode ? [...indoorHere, ...outdoorHere] : hereRides).map((r) => {
          const s = statusByName.get(r.n);
          return (
            <RideRow
              key={r.n}
              name={r.n}
              tag={r.tag}
              status={s?.status ?? null}
              wait={s?.wait ?? null}
              feedOk={feedOk}
              pinned={pinNames.has(r.n)}
              onPin={() => togglePin("ride", r.n, r.land)}
              stormy={stormy}
            />
          );
        })}
        {rainMode && indoorHere.length > 0 ? (
          <div className="pc-emptyLine">Indoor rides listed first while the weather is wet.</div>
        ) : null}
        <div className="pc-rGroup">Food here</div>
        {hereDayFoods.length === 0 && hereVenues.length === 0 && (
          <div className="pc-emptyLine">No food places listed for this land.</div>
        )}
        {hereDayFoods.map((f) => (
          <DayFoodRow key={f.n} food={f} pinned={pinNames.has(f.n)} onPin={() => togglePin("food", f.n, f.land)} />
        ))}
        {hereVenues.map((v) => (
          <VenueRow key={v.n} v={v} t={t} pinned={pinNames.has(v.n)} onPin={() => togglePin("food", v.n, v.land)} />
        ))}
        {arrivalVenues.length > 0 && t < 1110 ? (
          <>
            <div className="pc-rGroup">CityWalk · Arrival Bites</div>
            {arrivalVenues.map((v) => (
              <VenueRow key={v.n} v={v} t={t} pinned={pinNames.has(v.n)} onPin={() => togglePin("food", v.n, v.land)} />
            ))}
          </>
        ) : null}
        <div className="pc-diceBox">
          <button className="pc-diceBtn" aria-label="Roll the wander dice for one open thing near you" onClick={rollDice}>
            🎲 Wander dice
          </button>
          {dice ? <div className="pc-diceResult">{dice}</div> : null}
        </div>
        <div className="pc-rGroup">Nearby lands</div>
        {orderedZones
          .filter((zi) => zi !== safeZone)
          .map((zi) => {
            const ridesHere = ctx.rides.filter((r) => r.land === zi);
            const foodsHere =
              ctx.dayFoods.filter((f) => f.land === zi).length +
              ctx.venues.filter((v) => v.land === zi).length;
            return (
              <button
                key={zi}
                className="pc-nearRow"
                aria-label={`Set my land to ${ctx.zoneNames[zi] ?? ""}`}
                onClick={() => setZone(zi, "manual")}
              >
                <span className="nearMain">
                  <span className="nearName">{ctx.zoneNames[zi]}</span>
                  <span className="nearSub">
                    {proximityLabel(ctx, safeZone, zi)} · {ridesHere.length} rides · {foodsHere} food
                  </span>
                </span>
                <span className="nearGo">›</span>
              </button>
            );
          })}
        {isCharm ? (
          <div className="pc-footNote">
            Day picker, rain mode, time scrub and park hours are in the
            Times view.
          </div>
        ) : null}
        <div className="pc-footNote">
          Grouped by how close each land is to the one you're in. Nothing
          here is in an order you have to follow — pick whatever sounds good.
        </div>
      </ScrollList>
    </section>
  );

  const [foodFilter, setFoodFilter] = useState<"all" | "open" | "veg">("all");
  const foodHead = (
    <>
      {/* On the Charm the centre header already names the view and
          land once, big — the in-list head/sub are phone-only. */}
      {!isCharm ? (
        <>
          <div className="pc-listHead">Food</div>
          <div className="pc-listSub">
            {ctx.parkLabel} · {ctx.dateLabel} · closest lands first
          </div>
        </>
      ) : null}
      {!isCharm ? (
        <div className="pc-filterRow" role="group" aria-label="Food filters">
          {(
            [
              ["all", "All food"],
              ["veg", "Vegetarian-friendly"],
            ] as Array<["all" | "open" | "veg", string]>
          ).map(([f, label]) => (
            <button
              key={f}
              className={`pc-chip${foodFilter === f ? " on" : ""}`}
              aria-label={`Show ${label.toLowerCase()}`}
              aria-pressed={foodFilter === f}
              onClick={() => setFoodFilter(f)}
            >
              {label}
            </button>
          ))}
        </div>
      ) : null}
    </>
  );
  const foodView = (
    <section className="pc-view" aria-label="Food by land">
      {!isCharm ? foodHead : null}
      <ScrollList flat={!isCharm} label="Food places grouped by land, scrollable list" resetKey={`${pickId}-${safeZone}-food-${foodFilter}`}>
        {isCharm ? foodHead : null}
        {ctx.mode === "day"
          ? orderedZones.map((zi) => {
              let foods = ctx.dayFoods.filter((f) => f.land === zi);
              // "Open now" can't be judged honestly for day food:
              // hours vary by date and aren't stored, so no day
              // food is filtered out by it.
              if (foodFilter === "veg")
                foods = foods.filter((f) => VEG_FRIENDLY.has(f.n));
              if (foods.length === 0) return null;
              return (
                <div key={zi}>
                  <div className="pc-rGroup">
                    {ctx.zoneNames[zi]} · {proximityLabel(ctx, safeZone, zi)}
                  </div>
                  {foods.map((f) => (
                    <DayFoodRow key={f.n} food={f} pinned={pinNames.has(f.n)} onPin={() => togglePin("food", f.n, f.land)} />
                  ))}
                </div>
              );
            })
          : orderedZones
              .concat(ctx.citywalkIndex !== null ? [ctx.citywalkIndex] : [])
              .map((zi) => {
                let venues = ctx.venues.filter((v) => v.land === zi);
                if (foodFilter === "open")
                  venues = venues.filter((v) => venueState(v, t) === "open");
                if (venues.length === 0) return null;
                return (
                  <div key={zi}>
                    <div className="pc-rGroup">
                      {ctx.zoneNames[zi] ?? "CityWalk"} ·{" "}
                      {zi === ctx.citywalkIndex ? "Arrival" : proximityLabel(ctx, safeZone, zi)}
                    </div>
                    {venues.map((v) => (
                      <VenueRow key={v.n} v={v} t={t} pinned={pinNames.has(v.n)} onPin={() => togglePin("food", v.n, v.land)} />
                    ))}
                  </div>
                );
              })}
        <div className="pc-footNote">{ctx.footnote}</div>
      </ScrollList>
    </section>
  );

  const ridesView = (
    <section className="pc-view" aria-label="All rides by land">
      {!isCharm ? (
        <>
          <div className="pc-listHead">Rides</div>
          <div className="pc-listSub">
            {ctx.parkLabel} · {ctx.dateLabel} · live waits from ThemeParks.wiki
          </div>
          {feedNote}
        </>
      ) : null}
      <ScrollList flat={!isCharm} label="All rides grouped by land, scrollable list" resetKey={`${pickId}-${safeZone}-rides`}>
        {isCharm ? <>{feedNote}</> : null}
        {orderedZones.map((zi) => {
          const rides = ctx.rides.filter((r) => r.land === zi);
          if (rides.length === 0) return null;
          return (
            <div key={zi}>
              <div className="pc-rGroup">
                {ctx.zoneNames[zi]} · {proximityLabel(ctx, safeZone, zi)}
              </div>
              {rides.map((r) => {
                const s = statusByName.get(r.n);
                return (
                  <RideRow
                    key={r.n}
                    name={r.n}
                    tag={r.tag}
                    status={s?.status ?? null}
                    wait={s?.wait ?? null}
                    feedOk={feedOk}
                    pinned={pinNames.has(r.n)}
                    onPin={() => togglePin("ride", r.n, r.land)}
                    stormy={stormy}
                  />
                );
              })}
            </div>
          );
        })}
        <div className="pc-footNote">
          {feedOk
            ? `Wait times are the live standby waits; a ride with no wait shown is running with no posted wait. Updated ${statusQ.data ? new Date(statusQ.data.updatedAt).toLocaleTimeString("en-US", { timeZone: ctx.timezone, hour: "numeric", minute: "2-digit" }) : ""} park time; re-checked every few minutes.`
            : "When the live feed is reachable, each ride shows its real wait here."}
        </div>
      </ScrollList>
    </section>
  );

  const diagFix = fix
    ? {
        lat: fix.lat,
        lon: fix.lon,
        accuracy: fix.accuracy,
        altitude: fix.altitude,
        altitudeAccuracy: fix.altitudeAccuracy,
        heading: fix.heading,
        speed: fix.speed,
        atIso: new Date(fix.ts).toISOString(),
        detected:
          serverState?.zoneSource === "auto" &&
          serverState.parkGroup === ctx.group
            ? (ctx.zoneNames[serverState.zone] ?? null)
            : null,
      }
    : serverState?.fixAt
      ? {
          lat: serverState.lat,
          lon: serverState.lon,
          accuracy: serverState.accuracyM ?? null,
          altitude: serverState.altitudeM ?? null,
          altitudeAccuracy: serverState.altitudeAccuracyM ?? null,
          heading: serverState.headingDeg ?? null,
          speed: serverState.speedMps ?? null,
          atIso: serverState.fixAt,
          detected: null,
        }
      : null;

  const timesView = (
    <section className="pc-view" aria-label="Times and park information">
      {!isCharm ? (
        <>
          <div className="pc-listHead">Times</div>
          <div className="pc-listSub">
            {ctx.parkLabel} · {ctx.dateLabel}
          </div>
        </>
      ) : null}
      <ScrollList flat={!isCharm} label="Park times, scrollable list" resetKey={pickId}>
        {isCharm ? <>{charmControls}</> : null}
        <div className="pc-rGroup">Park hours & times</div>
        {ctx.info.map((d) => (
          <div key={`${d.t}-${d.label}`} className="pc-dRow">
            <div className="pc-dTime">{fmtShort(d.t)}</div>
            <div className="pc-dText">
              {d.label}
              {d.sub ? <small>{d.sub}</small> : null}
            </div>
          </div>
        ))}
        <div className="pc-rGroup">Weather & lightning</div>
        <div className="pc-wxCard">
          {wx?.ok ? (
            <>
              <div>
                {wx.tempF !== null ? `${Math.round(wx.tempF)}° · ` : ""}
                {wx.condition}
                {wx.precipChanceNow !== null
                  ? ` · ${Math.round(wx.precipChanceNow)}% chance of rain this hour`
                  : ""}
              </div>
              {wx.alertHeadline ? (
                <div className="wxAlert">NWS alert: {wx.alertHeadline}</div>
              ) : null}
              <div className="wxNote">
                Rain mode turns on automatically when rain or thunderstorms
                are likely, and surfaces indoor picks first. Lightning is
                what pauses outdoor rides: the parks don't publish a
                radius, but by industry practice outdoor rides typically
                pause when lightning is within about 10 miles and reopen
                roughly 30 minutes after the last thunder. This app infers
                storms from National Weather Service alerts and forecasts —
                there is no public live strike feed, so it never claims a
                measured strike distance.
              </div>
              <button
                className="pc-miniBtn"
                aria-label={rainMode ? "Turn rain mode off" : "Turn rain mode on"}
                onClick={() => setRainOverride(!rainMode)}
              >
                Rain mode: {rainMode ? "on" : "off"} — tap to {rainMode ? "turn off" : "turn on"}
              </button>
            </>
          ) : (
            <div>Weather unavailable right now — no conditions are being guessed.</div>
          )}
        </div>
        {isCharm ? (
          <>
            <div className="pc-rGroup">Quiet spots — places to reset</div>
            {QUIET_SPOTS[ctx.group].map((q) => (
              <div key={q.n} className="pc-fRow">
                <div className="fName">{q.n}</div>
                <div className="fDetail">
                  {ctx.zoneNames[q.land] ?? ""} · {q.indoor ? "Indoor" : "Outdoor"}
                </div>
                <div className="fNote">{q.detail}</div>
              </div>
            ))}
            <div className="pc-rGroup">Location</div>
            <div className="pc-wxCard">
              {diagFix ? (
                <div>
                  Last fix {ageText(diagFix.atIso)}
                  {diagFix.accuracy !== null
                    ? ` · ±${Math.round(diagFix.accuracy)} m`
                    : ""}
                  {diagFix.detected ? ` · detected: ${diagFix.detected}` : ""}
                  . Full diagnostics are on the phone's More view.
                </div>
              ) : (
                <div>
                  No location fix yet — the Charm shows the land from the
                  last fix your phone reported through Muse.
                </div>
              )}
            </div>
            <div className="pc-rGroup">Sources</div>
            <div className="pc-footNote">
              Live ride status and wait times: ThemeParks.wiki. Weather
              and alerts: National Weather Service, with Open-Meteo as
              backup. Maps: the resorts' official park maps and
              guidemaps, loaded for all nine parks.
            </div>
          </>
        ) : null}
        <div className="pc-footNote">{ctx.footnote}</div>
      </ScrollList>
    </section>
  );

  // Arriving in the Map view starts framed on the land you're in —
  // its official close crop — not the whole-park map.
  const [mapLand, setMapLand] = useState<number | null>(() => safeZone);
  // Switching day/park reframes the map on the newly current land.
  useEffect(() => {
    setMapLand(safeZone);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pickId]);
  // Arriving in the Map view frames the land currently selected in
  // the rest of the app; explicit land taps inside the Map view then
  // override it until the view is entered again.
  useEffect(() => {
    if (view === "map") setMapLand(safeZone);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view]);
  const mapView = (
    <section className="pc-view" aria-label="Official park map">
      {!isCharm ? (
        <>
          <div className="pc-listHead">Map</div>
          <div className="pc-listSub">
            Park map — tap a land to zoom into its cut-out where one is
            loaded; pinch, scroll or double-tap to zoom further, drag to pan
          </div>
        </>
      ) : null}
      <ScrollList flat={!isCharm} label="Park map and land cut-outs, scrollable" resetKey={`${pickId}-map`}>
        {isCharm ? (
          <>
            <button
              className="pc-nearRow"
              aria-label="Back to the Around view"
              onClick={() => {
                setView("around");
                buzz(10);
              }}
            >
              <span className="nearMain">
                <span className="nearName">‹ Back to Around</span>
                <span className="nearSub">or use the tabs below</span>
              </span>
            </button>
            <div className="pc-listHead">Map</div>
            <div className="pc-listSub">
              Park map — tap a land to zoom into its cut-out where one is
              loaded; pinch, scroll or double-tap to zoom further, drag to pan
            </div>
          </>
        ) : null}
        {PARKS[ctx.group].fullMap === null ? (
          <div className="pc-emptyLine">
            No official map is loaded in the app for this park yet —
            today's map is in the official park app and on the boards at
            the park entrance. Nothing is redrawn or guessed here.
          </div>
        ) : (
          <>
            <div className="pc-mapBtns" role="group" aria-label="Choose a land map">
              <button
                className={`pc-chip${mapLand === null ? " on" : ""}`}
                aria-label="Show the full park map"
                aria-pressed={mapLand === null}
                onClick={() => setMapLand(null)}
              >
                Full park
              </button>
              {ctx.zones.map((z, i) => (
                <button
                  key={z}
                  className={`pc-chip${mapLand === i ? " on" : ""}`}
                  aria-label={`Show the official map cut-out for ${z}`}
                  aria-pressed={mapLand === i}
                  onClick={() => setMapLand(i)}
                >
                  {z}
                </button>
              ))}
            </div>
            {mapLand === null ? (
              <>
                <ZoomableMap
                  src={PARKS[ctx.group].fullMap ?? ""}
                  alt={`Official ${RESORTS[PARKS[ctx.group].resort].label} map of ${PARKS[ctx.group].label}`}
                  resetKey={`${ctx.group}-full`}
                />
                {ctx.group === "usfioa" ? (
                  <ZoomableMap
                    src={IOA_FULL_MAP}
                    alt="Official Universal Orlando map of Islands of Adventure"
                    resetKey="ioa-full"
                  />
                ) : null}
              </>
            ) : (
              <ZoomableMap
                src={LAND_MAPS[`${ctx.group}:${mapLand}`] ?? PARKS[ctx.group].fullMap ?? ""}
                alt={`Official ${RESORTS[PARKS[ctx.group].resort].label} map cut-out of ${ctx.zoneNames[mapLand] ?? ""}`}
                resetKey={`${ctx.group}-land-${mapLand}`}
              />
            )}
            {PARKS[ctx.group].resort === "universal-orlando" ? (
              <div className="pc-footNote">
                Maps are Universal Orlando's official park maps, cut into
                per-land views — nothing redrawn. Full interactive maps:{" "}
                <a href={MAPS_PAGE_URL} target="_blank" rel="noreferrer">
                  Universal's resort maps page
                </a>
                .
              </div>
            ) : PARKS[ctx.group].resort === "disney-world" ? (
              <div className="pc-footNote">
                Maps are Walt Disney World's official park guidemaps
                (2026 editions), cut into per-land views — nothing
                redrawn. Full interactive maps:{" "}
                <a href={WDW_MAPS_PAGE_URL} target="_blank" rel="noreferrer">
                  Disney World's park maps
                </a>
                .
              </div>
            ) : (
              <div className="pc-footNote">
                Maps are Disneyland Resort's official park guidemaps
                (January 2026 editions), cut into per-land views —
                nothing redrawn. The live interactive map is in the
                Disneyland app.
              </div>
            )}
          </>
        )}
      </ScrollList>
    </section>
  );

  const moreView = (
    <section className="pc-view" aria-label="Location, quiet spots and sources">
      {!isCharm ? <div className="pc-listHead">More</div> : null}
      <ScrollList flat={!isCharm} label="Location diagnostics, quiet spots and sources, scrollable" resetKey="more">
        {isCharm ? <div className="pc-listHead">More</div> : null}
        <div className="pc-rGroup">Location — what your phone reports via Muse</div>
        <div className="pc-diagCard">
          {!isCharm ? (
            <>
              <button className="pc-miniBtn" aria-label="Try in-page location as a fallback" onClick={requestFix}>
                Try in-page location (fallback)
              </button>
              {serverState?.zoneSource === "manual" ? (
                <button
                  className="pc-miniBtn"
                  aria-label="Resume automatic land detection"
                  onClick={() => setContextM.mutate({ zoneSource: "auto" })}
                >
                  Resume auto land
                </button>
              ) : null}
              {locError ? <div className="wxAlert">{locError}</div> : null}
            </>
          ) : (
            <div className="wxNote">
              The Charm has no GPS — it shows the land derived from the
              last fix your phone reported through Muse.
            </div>
          )}
          {diagFix ? (
            <dl className="pc-diagList">
              <div><dt>Latitude</dt><dd>{diagFix.lat?.toFixed(5) ?? "—"}</dd></div>
              <div><dt>Longitude</dt><dd>{diagFix.lon?.toFixed(5) ?? "—"}</dd></div>
              <div><dt>Accuracy</dt><dd>{diagFix.accuracy !== null ? `±${Math.round(diagFix.accuracy)} m` : "not reported"}</dd></div>
              <div><dt>Altitude</dt><dd>{diagFix.altitude !== null ? `${Math.round(diagFix.altitude)} m` : "not reported"}</dd></div>
              <div><dt>Altitude accuracy</dt><dd>{diagFix.altitudeAccuracy !== null ? `±${Math.round(diagFix.altitudeAccuracy)} m` : "not reported"}</dd></div>
              <div><dt>Heading</dt><dd>{diagFix.heading !== null ? `${Math.round(diagFix.heading)}° (direction of travel — not compass facing; empty when standing still)` : "not reported (stationary)"}</dd></div>
              <div><dt>Speed</dt><dd>{diagFix.speed !== null ? `${diagFix.speed.toFixed(1)} m/s` : "not reported"}</dd></div>
              <div><dt>Fix age</dt><dd>{ageText(diagFix.atIso)}</dd></div>
              {diagFix.detected ? <div><dt>Detected land</dt><dd>{diagFix.detected}</dd></div> : null}
            </dl>
          ) : (
            <div>No location fix yet on this trip.</div>
          )}
          {diagFix && diagFix.accuracy !== null && diagFix.accuracy > 250 ? (
            <div className="wxAlert">
              This fix is approximate (Precise Location may be off for the
              browser) — too coarse to pick a land, so land selection stays
              manual.
            </div>
          ) : null}
          <div className="wxNote">
            How location works here: your iPhone is paired with Muse
            with always-on location permission, so Muse can pull your
            phone's location (latitude, longitude, accuracy in meters,
            and a timestamp) and pass it into this app. The app derives
            your park and land from that fix on the server — a new land
            needs two agreeing fixes, so it doesn't bounce between
            neighbouring lands — and both this view and the Charm read
            the same shared result. A fix worse than about ±250 m is
            stored but never moves your land. A manual land choice is
            respected while you're using the app — scrolling or tapping
            keeps it — but after 5 minutes with no use of the app it
            clears on its own and automatic location takes over again
            (the "Resume auto land" button above does the same thing
            immediately). Both views always show the fix's age;
            when it's stale, set your land by hand. The in-page location
            button above is only a fallback — web geolocation inside an
            app view is foreground-only and isn't the primary source.
          </div>
        </div>
        <div className="pc-rGroup">Quiet spots — places to reset</div>
        {QUIET_SPOTS[ctx.group].map((q) => (
          <div key={q.n} className="pc-fRow">
            <div className="fName">{q.n}</div>
            <div className="fDetail">
              {ctx.zoneNames[q.land] ?? ""} · {q.indoor ? "Indoor" : "Outdoor"}
            </div>
            <div className="fNote">{q.detail}</div>
          </div>
        ))}
        <div className="pc-rGroup">Sources</div>
        <div className="pc-footNote">
          Live ride status and wait times: ThemeParks.wiki. Weather and
          alerts: National Weather Service (api.weather.gov), with
          Open-Meteo as backup. Maps: the resorts' official park
          maps and guidemaps, loaded for all nine parks. Lightning guidance is an industry-practice estimate —
          The parks do not publish a lightning radius, and no public
          feed reports live strike distances.
        </div>
      </ScrollList>
    </section>
  );

  const views: Record<View, ReactNode> = {
    around: aroundView,
    food: foodView,
    rides: ridesView,
    times: timesView,
    map: mapView,
    more: moreView,
  };

  /* ================= layouts ================= */

  if (isCharm) {
    // The Charm layout is the user-approved tester design (Park
    // Companion Charm Tester, tested on-device 2026-12-21 and
    // ported here verbatim in geometry):
    //   · the SUN WASH is the background — a gradient bleeding in
    //     from all edges, pointer-events:none, driven by the
    //     percent of the selected park's operating hours elapsed
    //     today (live schedule; rim state when no schedule data).
    //     It replaces the old day ring entirely;
    //   · EIGHT-BUTTON EDGE NAVIGATION replaces the bottom tab bar:
    //     Floating Sliver corners (Menu/Home top, Back/Next bottom)
    //     and edge-centre tabs (Around over the top — band behind
    //     the small 44px camera circle, label split ARO · UND —
    //     Food left, Rides right, Times bottom). Back/Next step
    //     between lands; Menu opens Times (park & time controls);
    //     Home returns to Around at live time;
    //   · the centre column (inset clear of every edge button)
    //     holds ONE header — view · land, named once, big — above
    //     ONE central scroll container that NOTHING overlays.
    // There is NO Map on the Charm (the user found it useless on
    // the round glass; the Map view is phone-only): no button leads
    // to it, and the body render below maps any stray "map"/"more"
    // view state back to Around. Day picker, scrub, rain and
    // location detail live in Times.
    const effectiveView: View =
      view === "map" || view === "more" ? "around" : view;
    const viewLabels: Record<View, string> = {
      around: "Around",
      food: "Food",
      rides: "Rides",
      times: "Times",
      map: "Around",
      more: "Around",
    };
    const onEdgeAction = (action: EdgeAction) => {
      if (action === "menu") {
        setView("times");
        buzz(12);
      } else if (action === "home") {
        setView("around");
        goLive();
        buzz(12);
      } else if (action === "back") {
        prevZone();
        buzz(12);
      } else if (action === "next") {
        cycleZone();
        buzz(12);
      } else {
        setView(action);
        buzz(12);
      }
    };
    return (
      <div className="pc-root charm">
        <div className="pc-stage">
          <SunWash
            days={hoursQ.data?.ok ? hoursQ.data.days : null}
            now={nowDate}
          />
          <div className="pc-charmBody">
            <header className="pc-charmHead">
              <div className="pc-charmViewName">
                {viewLabels[effectiveView]} ·{" "}
                <button
                  className="pc-charmLand"
                  aria-label={`Change the land you are in — currently ${ctx.zones[safeZone] ?? ""}. Tap for the next land.`}
                  onClick={cycleZone}
                >
                  {ctx.zones[safeZone]}
                </button>
              </div>
            </header>
            {views[effectiveView]}
          </div>
          <CharmEdgeNav view={effectiveView} onAction={onEdgeAction} />
          {/* The camera cutout: a small circle hugging the lens only
              (44px), as on the tester — the Around band runs behind
              it and only the circle itself is spared. Purely visual
              on this render; on the device it sits over the real
              lens. */}
          <div className="pc-scoop" aria-hidden="true" />
          <div className="pc-lens" aria-hidden="true" />
        </div>
      </div>
    );
  }

  const phoneNav: Array<[View, string]> = [
    ["around", "Around"],
    ["food", "Food"],
    ["rides", "Rides"],
    ["map", "Map"],
    ["times", "Times"],
    ["more", "More"],
  ];
  return (
    <div className="pc-root phone">
      {/* The ONLY fixed chrome at the top: one slim row — park, land,
          time left. Everything else lives in .pc-phoneScroll below and
          scrolls away; there is no fixed header block. */}
      <div className="pc-miniBar">
        <span className="pc-miniPark">{ctx.parkLabel}</span>
        <span className="pc-miniLand">{ctx.zones[safeZone] ?? ""}</span>
        <span className="pc-miniTime">{miniTime}</span>
      </div>
      <div className="pc-phoneScroll" ref={phoneScrollRef}>
        <header className="pc-phoneHead">
          <div className="pc-parkName">{ctx.parkLabel}</div>
          <div className="pc-headMeta">
            <div className="pc-dateLine">{ctx.dateLabel}</div>
            <label className="pc-rainToggle">
              <input
                type="checkbox"
                checked={rainMode}
                onChange={(e) => setRainOverride(e.target.checked)}
                aria-label="Rain mode"
              />
              Rain mode {rain !== "none" ? "(weather suggests it)" : ""}
            </label>
          </div>
          <div className="pc-pickRow" role="group" aria-label="Choose a park to preview">
            {PICKS.map((p) => (
              <button
                key={p.id}
                className={`pc-chip${p.id === pickId ? " on" : ""}`}
                aria-label={`Preview ${p.dateLabel}`}
                aria-pressed={p.id === pickId}
                onClick={() => pickDay(p.id)}
              >
                {p.label}
              </button>
            ))}
            {live && clockMode === "preview" ? (
              <button className="pc-chip live" aria-label="Return to live mode" onClick={goLive}>
                ● Live
              </button>
            ) : null}
            <button
              className="pc-chip"
              aria-label={pickerOpen ? "Hide the resort picker" : "Choose a resort and park"}
              aria-pressed={pickerOpen}
              onClick={() => setPickerOpen((v) => !v)}
            >
              Choose resort
            </button>
          </div>
        </header>
        {resortPicker}
        <main className="pc-phoneBody">{views[view]}</main>
      </div>
      <nav className="pc-phoneNav pb-safe" aria-label="Views">
        {phoneNav.map(([v, label]) => (
          <button
            key={v}
            className={`pc-navBtn${view === v ? " on" : ""}`}
            aria-label={`${label} view`}
            aria-pressed={view === v}
            onClick={() => {
              setView(v);
              buzz(10);
            }}
          >
            {label}
          </button>
        ))}
      </nav>
    </div>
  );
}

