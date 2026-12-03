"""UI preview for index.html: every UI state side by side, no Flask needed.

    python3 preview/serve.py        # then open http://127.0.0.1:8099

Stops and timetables are the repo's real data (lines.py, standard library
only). Fake: the clock, the HERE quota, and network or server failures.
index.html and static/ are read again on every request, and the gallery
reloads itself when a file changes, so you can edit the page and watch every state at once.
Nothing here calls HERE or the internet (except Google Fonts from the page).
"""

from datetime import datetime, timedelta
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
import os
import sys
from urllib.parse import parse_qs, urlparse

sys.dont_write_bytecode = True
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ROOT)
from lines import KNOWN_REFS, LINES, STATION_BY_NO, TIMETABLES, estimate_leg  # noqa: E402

PAGE_PATH = os.path.join(ROOT, "index.html")
STATIC_DIR = os.path.join(ROOT, "static")
TYPES = {".css": "text/css", ".js": "text/javascript", ".svg": "image/svg+xml"}
HERE_DIR = os.path.dirname(os.path.abspath(__file__))
DEFAULT_LINE = next((r for r in KNOWN_REFS if r in LINES and TIMETABLES.get(r)), next(iter(LINES)))
HEADWAY = 15
FAKE_DAY = datetime(2026, 12, 2)  # a Wednesday, so weekday timetables

# Each scenario: what it shows, how the real app gets there, and the fakes.
# saved:  the browser's remembered choice (sets the starting line and stop)
# clock:  fake "now", HH:MM       usage: HERE requests already used today
# behave: per API path, "hang" | "offline" | "html500" | {"status", "body"}
# auto_refresh: ms after load to press Refresh
# clicks: selectors pressed after load      storage: extra localStorage keys
SCENARIOS = [
  # Normal use
  dict(key="normal", group="Normal use", title="Line loaded, real timetable",
       how="Default first visit: line, direction and stop picked, saved state shown.",
       saved=None, clock="08:12", usage=12),
  dict(key="estimated", group="Normal use", title="No timetable: estimated buses",
       how="Lines BW1, BW2, 40, 79, 97B, 169: a bus every 15 min is assumed.",
       saved=dict(line="BW1", direction="A", stop=""), clock="08:12", usage=12),
  dict(key="refreshed", group="Normal use", title="After pressing Refresh",
       how="POST /api/refresh succeeded: badge changes, counter goes up and pops.",
       saved=None, clock="08:12", usage=12, auto_refresh=900),
  dict(key="long-names", group="Normal use", title="Longest stop name",
       how="Line 51, stop 19 \"Mosquée de Lissasfa - Route d'El Jadida\", to Errahma.",
       saved=dict(line="51", direction="A", stop="Mosquée de Lissasfa - Route d'El Jadida"),
       clock="08:12", usage=12),
  dict(key="due-now", group="Normal use", title="Bus arriving now",
       how="The nearest bus reaches the stop this minute: \"Arrives in: 0 min\".",
       saved=None, clock="due", usage=12),
  dict(key="late-night", group="Normal use", title="After the last bus",
       how="23:40: the nearest bus is tomorrow morning, hundreds of minutes away.",
       saved=None, clock="23:40", usage=12),
  dict(key="usage-empty-refresh", group="HERE quota", title="Refresh with the quota used up",
       how="160 of 160 and Refresh pressed: saved times come back, with a warning.",
       saved=None, clock="08:12", usage=160, auto_refresh=900),
  # Loading
  dict(key="boot", group="Loading", title="First paint, nothing loaded",
       how="/api/lines has not answered yet (gives up after 15 s).",
       saved=None, clock="08:12", usage=12, behave={"/api/lines": "hang", "/api/usage": "hang"}),
  dict(key="loading-line", group="Loading", title="Loading stops of a line",
       how="/api/line is slow (>150 ms).",
       saved=None, clock="08:12", usage=12, behave={"/api/line": "hang"}),
  dict(key="state-pending", group="Loading", title="Stops loaded, ETA still loading",
       how="/api/state is slow (gives up after 15 s).",
       saved=None, clock="08:12", usage=12, behave={"/api/state": "hang"}),
  dict(key="recalculating", group="Loading", title="Refresh in progress (or failed)",
       how="POST /api/refresh pending (gives up after 15 s).",
       saved=None, clock="08:12", usage=12, behave={"/api/refresh": "hang"}, auto_refresh=900),
  # HERE quota
  dict(key="usage-warn", group="HERE quota", title="Quota at 78% (amber)",
       how="125 of 160 HERE requests used today (75 to 90%: warn colour).",
       saved=None, clock="08:12", usage=125),
  dict(key="usage-danger", group="HERE quota", title="Quota at 95% (red)",
       how="152 of 160 used (90% and up: danger colour).",
       saved=None, clock="08:12", usage=152),
  dict(key="usage-empty", group="HERE quota", title="Quota used up",
       how="160 of 160, then Refresh: the server falls back to saved times.",
       saved=None, clock="08:12", usage=160),
  dict(key="usage-missing", group="HERE quota", title="Counter failed to load",
       how="/api/usage failed. See it in Settings.",
       saved=None, clock="08:12", usage=12, behave={"/api/usage": "offline"}),
  dict(key="rate-limited", group="HERE quota", title="Refresh rate-limited (429)",
       how="More than 10 refreshes in an hour: the server answers 429.",
       saved=None, clock="08:12", usage=40, auto_refresh=900,
       behave={"/api/refresh": {"status": 429, "body": {
           "error": "Monthly quota limit protection triggered",
           "message": "Too many requests. Limit enforced to stay under 5,000/month."}}}),
  # New screens
  dict(key="line-sheet", group="New screens", title="Line picker",
       how="Tap the line field. Lines learnt to have no stops show \"Coming soon\".",
       saved=None, clock="08:12", usage=12, clicks=["#line-field"]),
  dict(key="stop-sheet", group="New screens", title="Stop picker",
       how="Tap the stop field: direction switch, search, route list.",
       saved=None, clock="08:12", usage=12, clicks=["#stop-field"]),
  dict(key="toast-saved", group="New screens", title="Stop saved toast",
       how="Tap the star: a success toast with Undo.",
       saved=None, clock="08:12", usage=12, clicks=["#save-btn"]),
  dict(key="saved-stops", group="New screens", title="Saved stops",
       how="Three saved stops, each loading its own next bus.",
       saved=None, clock="08:12", usage=12, clicks=["#tabs .ft-tab:nth-child(2)"],
       storage={"fintobis:saved": [
         {"line": "5", "direction": "A", "station": 2, "stop": "Al Wattassine", "dest": "Gare Casa-Port"},
         {"line": "BW1", "direction": "A", "station": 2, "stop": "Sbata", "dest": "Omar El Khayam Terminus"},
         {"line": "51", "direction": "A", "station": 19, "stop": "Mosquée de Lissasfa - Route d'El Jadida", "dest": "Errahma"}]}),
  dict(key="saved-empty", group="New screens", title="No saved stops yet",
       how="Saved tab before saving anything.",
       saved=None, clock="08:12", usage=12, clicks=["#tabs .ft-tab:nth-child(2)"]),
  dict(key="settings", group="New screens", title="Settings",
       how="Theme, accent colour, language, live-traffic quota, about.",
       saved=None, clock="08:12", usage=125, clicks=["#tabs .ft-tab:nth-child(3)"]),
  dict(key="light-lime", group="New screens", title="Light theme, lime accent",
       how="Saved preferences: theme light, accent lime.",
       saved=None, clock="08:12", usage=12, storage={"fintobis:prefs": {"theme": "light", "accent": "lime"}}),
  dict(key="custom-accent", group="New screens", title="Custom accent colour",
       how="Saved preference: a custom accent (#ff5c8a). Ink and on-colour are computed.",
       saved=None, clock="08:12", usage=12, auto_refresh=900, storage={"fintobis:prefs": {"accent": "custom", "custom": "#ff5c8a"}}),
  dict(key="french", group="New screens", title="En français",
       how="Saved preference: language French.",
       saved=None, clock="08:12", usage=12, auto_refresh=900, storage={"fintobis:prefs": {"lang": "fr"}}),
  # Errors
  dict(key="no-stops", group="Errors", title="Line without stops",
       how="Lines 1, 52, 302, 308, 511 are listed but have no stops (404 from /api/line).",
       saved=dict(line="52", direction="A", stop=""), clock="08:12", usage=12),
  dict(key="offline-boot", group="Errors", title="Server unreachable at start",
       how="/api/lines failed: the Retry button reloads the page.",
       saved=None, clock="08:12", usage=12, behave={"/api/lines": "offline", "/api/usage": "offline"}),
  dict(key="offline-line", group="Errors", title="Connection lost loading a line",
       how="/api/line failed: Retry loads the line again.",
       saved=None, clock="08:12", usage=12, behave={"/api/line": "offline"}),
  dict(key="server-error", group="Errors", title="Server error page (500)",
       how="A proxy or crash returns HTML instead of JSON.",
       saved=None, clock="08:12", usage=12, behave={"/api/line": "html500"}),
  dict(key="bad-station", group="Errors", title="Stop rejected by the server",
       how="/api/state returns 400 \"Invalid station for this direction\".",
       saved=None, clock="08:12", usage=12,
       behave={"/api/state": {"status": 400, "body": {"error": "Invalid station for this direction"}}}),
]
BY_KEY = {s["key"]: s for s in SCENARIOS}


# ---- Mock API, same shapes as app.py ----

def api_line(ref):
  if ref not in LINES:
    known = ref in KNOWN_REFS
    msg = f"Line {ref} has no stops yet. Add them to manual_lines.py." if known else "Unknown line"
    return (404 if known else 400), {"line": ref, "error": msg}
  return 200, {"line": ref, "directions": [
      {"key": k, "label": d["label"], "stop_count": len(d["stations"]),
       "stations": [{"no": s["no"], "name": s["name"]} for s in d["stations"][1:]]}
      for k, d in LINES[ref].items()]}


def travel_seconds(line, direction, station_no):
  order = LINES[line][direction]["order"]
  if station_no not in order[1:]:
    raise ValueError
  route, st = order[:order.index(station_no) + 1], STATION_BY_NO[line][direction]
  return round(sum(estimate_leg(st[a], st[b])[0] for a, b in zip(route, route[1:])))


def timetable_for(line, direction, day):
  kind = "weekend" if day.weekday() in (5, 6) else "weekday"
  known = TIMETABLES.get(line, {}).get(direction, {}).get(kind)
  if known:
    return known, False
  return [f"{m // 60:02d}:{m % 60:02d}" for m in range(6 * 60, 22 * 60 + 1, HEADWAY)], True


def api_state(q, clock):
  line = q.get("line", DEFAULT_LINE)
  if line not in LINES:
    return 400, {"error": "Unknown line"}
  direction = q.get("direction", "A")
  if direction not in LINES[line]:
    return 400, {"error": "Unknown direction"}
  try:
    station_no = int(q.get("station") or LINES[line][direction]["stations"][1]["no"])
    secs = travel_seconds(line, direction, station_no)
  except (ValueError, IndexError):
    return 400, {"error": "Invalid station for this direction"}
  travel = timedelta(seconds=secs)
  departures, estimated = [], []
  for offset in (-1, 0, 1):
    date = FAKE_DAY + timedelta(days=offset)
    times, est = timetable_for(line, direction, date)
    departures += [datetime.strptime(f"{date:%Y-%m-%d} {t}", "%Y-%m-%d %H:%M") for t in times]
    estimated += [est] * len(times)
  if clock == "due":  # "now" = the moment a morning bus reaches the stop
    now = next(d for d in departures if d.date() == FAKE_DAY.date() and d.hour >= 8) + travel
  else:
    h, m = map(int, clock.split(":"))
    now = FAKE_DAY.replace(hour=h, minute=m, second=7)
  i = next((i for i, dep in enumerate(departures) if dep + travel >= now), len(departures) - 1)
  i = min(max(i, 1), len(departures) - 2)
  est = any(estimated[i - 1:i + 2])

  def bus(dep):
    arr = dep + travel
    return {"scheduled_departure": dep.strftime("%Y-%m-%d %H:%M:%S"), "dep_time_only": dep.strftime("%H:%M"),
            "estimated_arrival": arr.strftime("%Y-%m-%d %H:%M:%S"), "eta_time_only": arr.strftime("%H:%M:%S"),
            "waiting_time_minutes": round((dep - now).total_seconds() / 60),
            "arrives_in_minutes": round((arr - now).total_seconds() / 60),
            "travel_time_minutes": round(secs / 60)}

  d, st = LINES[line][direction], STATION_BY_NO[line][direction]
  return 200, {"line": line, "operator": "Casabus (Alsa)", "direction": direction, "direction_label": d["label"],
               "origin": st[d["order"][0]]["name"], "station_no": station_no,
               "destination_stop": st[station_no]["name"], "day_type": "weekday",
               "timetable_estimated": est, "headway_minutes": HEADWAY if est else None,
               "previous_bus": bus(departures[i - 1]), "nearest_bus": bus(departures[i]),
               "next_bus": bus(departures[i + 1]), "query_timestamp": now.strftime("%Y-%m-%d %H:%M:%S")}


# ---- Pages ----

def app_page(key, theme=None):
  scenario = BY_KEY.get(key, BY_KEY["normal"])
  if theme in ("light", "dark"):  # the gallery's theme switch, unless the scenario sets its own
    storage = dict(scenario.get("storage") or {})
    prefs = dict(storage.get("fintobis:prefs") or {})
    prefs.setdefault("theme", theme)
    scenario = {**scenario, "storage": {**storage, "fintobis:prefs": prefs}}
  with open(PAGE_PATH, encoding="utf-8") as f:
    page = f.read()
  js = lambda v: json.dumps(v).replace("<", "\\u003c")
  page = (page.replace("__LINE__", js(DEFAULT_LINE)).replace("__DIR__", js("A"))
          .replace("__STOP__", js("")).replace("__LAST__", js(None)))
  with open(os.path.join(HERE_DIR, "mock.js"), encoding="utf-8") as f:
    mock = f.read().replace("__SCENARIO__", js(scenario))
  # The mock must run before the app's own script.
  return page.replace("<script>", f"<script>\n{mock}\n</script>\n<script>", 1)


def gallery_page():
  with open(os.path.join(HERE_DIR, "gallery.html"), encoding="utf-8") as f:
    return f.read().replace("__SCENARIOS__", json.dumps(
        [{k: s[k] for k in ("key", "group", "title", "how")} for s in SCENARIOS]).replace("<", "\\u003c"))


class Handler(BaseHTTPRequestHandler):
  def send(self, status, body, ctype="application/json"):
    data = (json.dumps(body) if ctype == "application/json" else body).encode()
    self.send_response(status)
    self.send_header("Content-Type", ctype + "; charset=utf-8")
    self.send_header("Cache-Control", "no-store")
    self.send_header("Content-Length", str(len(data)))
    self.end_headers()
    self.wfile.write(data)

  def do_GET(self):
    url = urlparse(self.path)
    q = {k: v[0] for k, v in parse_qs(url.query).items()}
    if url.path == "/":
      return self.send(200, gallery_page(), "text/html")
    if url.path == "/app":
      return self.send(200, app_page(q.get("s", "normal"), q.get("theme")), "text/html")
    if url.path.startswith("/static/"):
      return self.static(url.path[len("/static/"):])
    if url.path == "/mock/lines":
      return self.send(200, {"lines": KNOWN_REFS})
    if url.path == "/mock/line":
      return self.send(*api_line(q.get("line", DEFAULT_LINE)))
    if url.path == "/mock/state":
      return self.send(*api_state(q, q.get("clock", "08:12")))
    if url.path == "/mock/version":  # lets the gallery reload on edits
      watched = [PAGE_PATH, *(os.path.join(HERE_DIR, n) for n in ("mock.js", "gallery.html"))]
      watched += [os.path.join(d, f) for d, _, fs in os.walk(STATIC_DIR) for f in fs]
      mtimes = [os.path.getmtime(p) for p in watched]
      return self.send(200, {"version": max(mtimes)})
    self.send(404, {"error": "Not found"})

  def static(self, name):
    path = os.path.realpath(os.path.join(STATIC_DIR, name))
    if not path.startswith(STATIC_DIR + os.sep) or not os.path.isfile(path):
      return self.send(404, {"error": "Not found"})
    with open(path, encoding="utf-8") as f:
      return self.send(200, f.read(), TYPES.get(os.path.splitext(path)[1], "text/plain"))

  def log_message(self, fmt, *args):
    pass  # quiet: the gallery makes many requests


if __name__ == "__main__":
  port = int(os.getenv("PORT", "8099"))
  print(f"UI preview: http://127.0.0.1:{port}   (one state alone: /app?s=normal)")
  ThreadingHTTPServer(("127.0.0.1", port), Handler).serve_forever()
