// Values the server writes into the page (window.FIN_TOBIS), plus app constants.
const server = window.FIN_TOBIS || {};
export const DEFAULT_LINE = server.line ?? null,
  DEFAULT_DIRECTION = server.direction ?? null,
  DEFAULT_STOP = server.stop ?? "";
export const LAST_FETCHED = server.last ?? null; // last stop refreshed on any device
export const KEYS = {
  last: "casabus:last",
  prefs: "fintobis:prefs",
  saved: "fintobis:saved",
  warned: "fintobis:quota-warned",
};
export const PRESETS = ["sky", "lime", "teal", "coral", "amber"];
export const MAX_SAVED = 8,
  SKELETON_DELAY = 150, // wait this long before showing skeletons
  REQUEST_TIMEOUT = 15000,
  LIVE_FOR = 10 * 60 * 1000, // a live time counts as live for 10 min
  MIN_REFRESH = 900; // a refresh never looks instant: it shows its work this long
export const ISSUES_URL = "https://github.com/AyoSruA/Casabus-Tracking-/issues";
