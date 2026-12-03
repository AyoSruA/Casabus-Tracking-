// The Next bus view: line and stop fields, the countdown, the bus rows and Refresh.
import { atLeast, getJSON } from "./api.js";
import {
  confidencePill,
  emptyState,
  lineBadge,
  setLoading,
  skel,
} from "./components.js";
import { LIVE_FOR, MIN_REFRESH, SKELETON_DELAY } from "./config.js";
import { $, destination, el, hm } from "./dom.js";
import { t } from "./i18n/index.js";
import { icon } from "./icons.js";
import { setUsage, warnQuota } from "./quota.js";
import { isSaved } from "./saved.js";
import { openLineSheet, openStopSheet } from "./sheets.js";
import {
  current,
  currentDir,
  currentStop,
  line,
  lineCache,
  liveAt,
  noStops,
  query,
  remember,
  sel,
  selKey,
  setCurrent,
  setLine,
  usage,
} from "./state.js";
import { busWhere, routeMap } from "./route-map.js";
import { toast } from "./toast.js";

let lineRequest = null, // the /api/line request in flight
  lineToken = 0, // bumped per line load: stale answers are dropped
  stateToken = 0; // same for /api/state
export function renderFields() {
  const dir = currentDir(),
    st = currentStop();
  $("line-tile").replaceChildren(
    sel.line
      ? lineBadge(sel.line, noStops.has(sel.line) ? "muted" : "accent")
      : icon("bus"),
  );
  $("line-label").textContent = t("lineLabel");
  const lv = $("line-value");
  lv.textContent = sel.line
    ? t("lineValue", { line: sel.line })
    : t("linePlaceholder");
  lv.classList.toggle("is-empty", !sel.line);
  $("stop-label").textContent = dir
    ? t("stopLabel", { dest: destination(dir) })
    : t("stopLabelPlain");
  const sv = $("stop-value");
  sv.textContent = st ? st.name : t("stopPlaceholder");
  sv.classList.toggle("is-empty", !st);
  $("stop-field").disabled = !line;
  renderSaveButton();
}
export function renderSaveButton() {
  const b = $("save-btn"),
    on = isSaved(sel),
    label = on ? t("unsaveStop") : t("saveStop");
  b.hidden = !line || sel.station == null;
  b.classList.toggle("is-saved", on);
  b.setAttribute("aria-pressed", on ? "true" : "false");
  b.setAttribute("aria-label", label);
  b.title = label;
}
function showResults(on) {
  $("buses").hidden = !on;
  $("refresh-btn").hidden = !on;
  if (!on) $("note").hidden = true;
}
export function renderHeroLoading() {
  $("hero").replaceChildren(
    el(
      "section",
      {
        class: "ft-eta",
        "aria-busy": "true",
        "aria-label": t("nextBus"),
      },
      el(
        "div",
        { class: "ft-eta-top" },
        el("span", { class: "ft-eta-label", text: t("nextBus") }),
        skel("84px", "28px", "999px"),
      ),
      el("div", { class: "ft-eta-main" }, skel("120px", "64px", "16px")),
      el(
        "div",
        { class: "ft-eta-meta" },
        skel("110px", "20px"),
        skel("150px", "20px"),
      ),
    ),
  );
  $("buses").replaceChildren(
    skel("100%", "92px", "var(--radius-lg)"),
    skel("100%", "92px", "var(--radius-lg)"),
  );
  $("buses").hidden = false;
  $("note").hidden = true;
}
export function heroMessage(o) {
  renderFields();
  $("hero").replaceChildren(emptyState(o));
  showResults(false);
}
export function confidenceOf(d) {
  if (d.timetable_estimated) return "estimated";
  const at = liveAt.get(
    selKey({
      line: d.line,
      direction: d.direction,
      station: d.station_no,
    }),
  );
  return at && Date.now() - at < LIVE_FOR ? "live" : "scheduled";
}
export function renderState(d) {
  const nb = d.nearest_bus,
    mins = nb.arrives_in_minutes,
    arrival = hm(nb.eta_time_only);
  let main;
  if (mins <= 0) {
    main = el(
      "div",
      { class: "ft-eta-main" },
      el("span", { class: "ft-eta-num", text: t("now") }),
      el("span", { class: "ft-eta-unit", text: t("atStop") }),
    );
  } else if (mins > 90) {
    const tomorrow =
      nb.estimated_arrival.slice(0, 10) > d.query_timestamp.slice(0, 10);
    main = el(
      "div",
      { class: "ft-eta-main ft-eta-main-col" },
      el("span", { class: "ft-eta-clock", text: arrival }),
      el("span", {
        class: "ft-eta-sub",
        text: tomorrow ? t("firstTomorrow") : t("laterToday"),
      }),
    );
  } else {
    main = el(
      "div",
      { class: "ft-eta-main" },
      el("span", {
        class: "sr-only",
        text: t("arrivesIn", { n: mins }),
      }),
      el("span", {
        class: "ft-eta-num",
        "aria-hidden": "true",
        text: String(mins),
      }),
      el("span", {
        class: "ft-eta-unit",
        "aria-hidden": "true",
        text: t("min"),
      }),
    );
  }
  $("hero").replaceChildren(
    el(
      "section",
      { class: "ft-eta", "aria-label": t("nextBus") },
      el(
        "div",
        { class: "ft-eta-top" },
        el("span", { class: "ft-eta-label", text: t("nextBus") }),
        confidencePill(confidenceOf(d)),
      ),
      main,
      routeMap(d),
      el(
        "div",
        { class: "ft-eta-meta" },
        el(
          "span",
          null,
          icon("clock"),
          t("arrives") + " ",
          el("b", { text: arrival }),
        ),
        el("span", null, icon("bus-front"), ...busWhere(nb)),
      ),
    ),
  );
  const note = $("note");
  note.hidden = !d.timetable_estimated;
  if (d.timetable_estimated)
    note.replaceChildren(
      icon("triangle-alert"),
      el("span", {
        text: t("estimatedNote", { n: d.headway_minutes }),
      }),
    );
  const bus = (label, b, past) =>
    el(
      "div",
      { class: "ft-bus" + (past ? " is-past" : "") },
      el(
        "div",
        { class: "ft-bus-text" },
        el("div", { class: "ft-bus-label", text: label }),
        el("div", { class: "ft-bus-time", text: hm(b.eta_time_only) }),
        el("div", {
          class: "ft-bus-dep",
          text:
            (b.waiting_time_minutes < 0
              ? t("leftTerminus")
              : t("leavesTerminus")) +
            " " +
            b.dep_time_only,
        }),
      ),
    );
  $("buses").replaceChildren(
    bus(t("previous"), d.previous_bus, true),
    bus(t("afterThat"), d.next_bus, false),
  );
  showResults(true);
}

function showNoStops(ref) {
  setLine(null);
  setCurrent(null);
  Object.assign(sel, { line: ref, direction: null, station: null });
  renderFields();
  heroMessage({
    tone: "neutral",
    icon: "bus",
    title: t("noStopsTitle", { line: ref }),
    message: t("noStopsMsg"),
    action: t("chooseLine"),
    onAction: openLineSheet,
  });
}

// Loads both directions of a line in one request. A newer pick cancels an
// older one, so a slow answer never overwrites the line on screen.
export async function loadLine(ref, keepDirection, keepName, keepNo) {
  const token = ++lineToken;
  if (lineRequest) lineRequest.abort();
  if (lineCache.has(ref))
    return applyLine(ref, lineCache.get(ref), keepDirection, keepName, keepNo);
  if (noStops.has(ref)) {
    showNoStops(ref);
    return null;
  }
  lineRequest = new AbortController();
  stateToken++; // any pending bus times belong to the old line
  const spin = setTimeout(
    () => token === lineToken && renderHeroLoading(),
    SKELETON_DELAY,
  );
  try {
    const r = await getJSON("/api/line?line=" + encodeURIComponent(ref), {
      signal: lineRequest.signal,
    });
    if (token !== lineToken) return null;
    if (r.res.status === 404) {
      noStops.add(ref);
      showNoStops(ref);
      return null;
    }
    if (!r.res.ok || r.data.error)
      throw new Error(r.data.error || "Server error " + r.res.status);
    lineCache.set(ref, r.data);
    return applyLine(ref, r.data, keepDirection, keepName, keepNo);
  } catch (e) {
    if (e.name === "AbortError" || token !== lineToken) return null;
    console.error("Could not load line " + ref + ":", e);
    const retry = () => pickLine(ref);
    if (line && current) {
      // keep the previous line on screen
      renderState(current);
      toast({
        key: "line",
        tone: "danger",
        title: t("lineFailed", { line: ref }),
        action: t("retry"),
        onAction: retry,
      });
    } else {
      heroMessage({
        tone: "danger",
        icon: navigator.onLine === false ? "wifi-off" : "circle-alert",
        title: t("lineFailed", { line: ref }),
        message: t("offlineMsg"),
        action: t("tryAgain"),
        actionIcon: "refresh-cw",
        onAction: retry,
      });
    }
    return null;
  } finally {
    clearTimeout(spin);
  }
}
// Station numbers belong to one direction, so a stop is kept by name.
// Returns 'kept' when the stop survived, 'moved' when the first stop was taken.
function applyLine(ref, data, keepDirection, keepName, keepNo) {
  setLine(data);
  const dir =
    data.directions.find((d) => d.key === keepDirection) || data.directions[0];
  const st =
    dir.stations.find((s) => s.name === keepName) ||
    dir.stations.find((s) => String(s.no) === String(keepNo)) ||
    dir.stations[0];
  Object.assign(sel, {
    line: ref,
    direction: dir.key,
    station: st ? st.no : null,
  });
  renderFields();
  return keepName && (!st || st.name !== keepName) ? "moved" : "kept";
}
export async function pickLine(ref) {
  const st = currentStop();
  const result = await loadLine(ref, sel.direction, st ? st.name : null);
  if (!result) return;
  remember();
  loadState();
  if (result === "moved") openStopSheet();
}

export async function loadState() {
  if (!line || sel.station == null) return;
  const q = query(),
    token = ++stateToken;
  const spin = setTimeout(
    () => token === stateToken && renderHeroLoading(),
    SKELETON_DELAY,
  );
  try {
    const r = await getJSON("/api/state?" + q);
    if (token !== stateToken || q !== query()) return;
    if (r.res.status === 400 && r.data.error) {
      // the server rejected this stop
      console.error("Stop rejected:", r.data.error);
      toast({
        key: "stop",
        tone: "warning",
        title: t("badStop"),
        message: t("badStopMsg"),
      });
      heroMessage({
        tone: "warning",
        icon: "map-pin",
        title: t("badStop"),
        message: t("badStopMsg"),
        action: t("chooseStop"),
        onAction: openStopSheet,
      });
      openStopSheet();
      return;
    }
    if (!r.res.ok || r.data.error)
      throw new Error(r.data.error || "Server error " + r.res.status);
    setCurrent(r.data);
    renderState(r.data);
    remember();
  } catch (e) {
    if (token !== stateToken) return;
    console.error("Could not load bus times:", e);
    heroMessage({
      tone: "danger",
      icon: navigator.onLine === false ? "wifi-off" : "circle-alert",
      title: t("stateFailed"),
      message: t("offlineMsg"),
      action: t("tryAgain"),
      actionIcon: "refresh-cw",
      onAction: loadState,
    });
  } finally {
    clearTimeout(spin);
  }
}

let refreshing = false;
// With no live updates left the button still refreshes from saved estimates,
// so it steps down to a secondary button with plainer words.
export function renderRefreshButton() {
  const btn = $("refresh-btn"),
    out = !!(usage && usage.left === 0);
  btn.classList.toggle("ft-btn-primary", !out);
  btn.classList.toggle("ft-btn-secondary", out);
  // short words on the button, the full sentence for screen readers
  btn.setAttribute("aria-label", t(out ? "refreshNoLive" : "refresh"));
  if (!refreshing)
    setLoading(btn, false, t(out ? "refreshNoLiveShort" : "refreshShort"));
}
export async function refresh() {
  if (!line || refreshing) return;
  refreshing = true;
  const btn = $("refresh-btn"),
    q = query(),
    key = selKey(sel),
    before = usage ? usage.used : null;
  setLoading(btn, true, t("refreshing"));
  toast({ key: "refresh", tone: "loading", title: t("checking") });
  try {
    // never instant: a refresh that answers at once looks like it did nothing
    const r = await atLeast(
      MIN_REFRESH,
      getJSON("/api/refresh?" + q, {
        method: "POST",
        headers: { "X-Casabus": "1" },
      }),
    );
    if (r.res.status === 429) {
      toast({
        key: "refresh",
        tone: "danger",
        title: t("rateLimited"),
        message: t("rateLimitedMsg"),
      });
    } else if (!r.res.ok || r.data.error) {
      throw new Error(r.data.error || "Server error " + r.res.status);
    } else {
      const d = r.data,
        u = d.usage,
        live = !!(u && before != null && u.used > before);
      if (u) setUsage(u);
      if (live) liveAt.set(key, Date.now());
      if (q === query()) {
        setCurrent(d);
        renderState(d);
      }
      remember();
      if (live) {
        toast({
          key: "refresh",
          tone: "success",
          title: t("updated"),
          message: t("updatedMsg", {
            line: d.line,
            stop: d.destination_stop,
            time: hm(d.nearest_bus.eta_time_only),
          }),
        });
      } else if (u && u.left === 0) {
        toast({
          key: "refresh",
          tone: "warning",
          title: t("usedUp"),
          message: t("usedUpMsg"),
        });
      } else {
        toast({
          key: "refresh",
          tone: "info",
          title: t("noLive"),
          message: t("noLiveMsg"),
        });
      }
      warnQuota();
    }
  } catch (e) {
    console.error("Could not refresh:", e);
    toast({
      key: "refresh",
      tone: "danger",
      title: t("refreshFailed"),
      message: t("refreshFailedMsg"),
      action: t("retry"),
      onAction: refresh,
    });
  } finally {
    refreshing = false;
    renderRefreshButton();
  }
}
