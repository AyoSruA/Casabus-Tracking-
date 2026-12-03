// Shared app state. Other modules read these bindings (they stay live)
// and change them only through the setters below.
import {
  DEFAULT_DIRECTION,
  DEFAULT_LINE,
  DEFAULT_STOP,
  KEYS,
  LAST_FETCHED,
} from "./config.js";
import { load, store } from "./storage.js";

export let lines = []; // line refs from /api/lines
export let line = null; // the chosen line's stops, from /api/line
export let current = null; // the last /api/state answer for the chosen stop
export let usage = null; // live-traffic quota { used, limit, left }
export let view = "home";
export let editing = false; // Saved stops in edit mode
export let sheet = null; // the open picker sheet
export let booted = false;
export let saved = load(KEYS.saved, []);
if (!Array.isArray(saved)) saved = [];

export const lineCache = new Map(),
  noStops = new Set(), // lines the server says have no stops yet
  liveAt = new Map(); // stop key -> time of its last live update
export const sel = { line: null, direction: null, station: null };

export const setLines = (v) => (lines = v);
export const setLine = (v) => (line = v);
export const setCurrent = (v) => (current = v);
export const setUsageData = (v) => (usage = v);
export const setView = (v) => (view = v);
export const setEditing = (v) => (editing = v);
export const setSheet = (v) => (sheet = v);
export const setBooted = (v) => (booted = v);
export const setSaved = (v) => (saved = v);

export const selKey = (s) => [s.line, s.direction, s.station].join("|");
export const query = (s) => {
  s = s || sel;
  const e = encodeURIComponent;
  return (
    "line=" +
    e(s.line) +
    "&direction=" +
    e(s.direction) +
    "&station=" +
    e(s.station)
  );
};
export function currentDir() {
  return line ? line.directions.find((d) => d.key === sel.direction) : null;
}
export function currentStop() {
  const d = currentDir();
  return d ? d.stations.find((s) => s.no === sel.station) : null;
}
export function remember() {
  const st = currentStop();
  if (st)
    store(KEYS.last, {
      line: sel.line,
      direction: sel.direction,
      stop: st.name,
    });
}
export function lastChoice() {
  const c = load(KEYS.last, null);
  if (c && lines.indexOf(c.line) >= 0) return c;
  if (LAST_FETCHED && lines.indexOf(LAST_FETCHED.line) >= 0)
    return LAST_FETCHED;
  return {
    line: lines.indexOf(DEFAULT_LINE) >= 0 ? DEFAULT_LINE : lines[0],
    direction: DEFAULT_DIRECTION,
    stop: DEFAULT_STOP,
  };
}
