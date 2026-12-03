// The route map in the countdown card: a small isometric city block, the route
// along its streets, the bus as an arrow lying on the road and your stop under
// its name. It is drawn from the times alone (no GPS, no clock on this device),
// so busWhere() says in words what the picture shows.
import { el, svg } from "./dom.js";
import { t } from "./i18n/index.js";

// World units are flat ground, streets every 40. The 2:1 isometric projection
// below maps them into a 320 x 100 box; the panel keeps that shape, so the
// markers (positioned in %) stay on the drawing at any width.
const W = 320,
  H = 100,
  K = 1.2,
  OX = 140,
  OY = 20;
const iso = ([x, y]) => [OX + K * (x - y), OY + (K * (x + y)) / 2];
const GROUND = `matrix(${K} ${K / 2} ${-K} ${K / 2} ${OX} ${OY})`; // iso() for SVG
const at = (pt) => {
  const [x, y] = iso(pt);
  return { left: (x / W) * 100 + "%", top: (y / H) * 100 + "%" };
};

// The route from the terminus to your stop, then on past it.
const ROUTE = [
  [0, 80],
  [40, 80],
  [40, 40],
  [80, 40],
  [80, 0],
];
const PAST = "M80 0 L120 0 L120 -40";
const line = (pts) => "M" + pts.map((p) => p.join(" ")).join(" L");

// Where the bus is after a share p of the route, and which way it heads
// (degrees on the ground: 0 is +x).
function along(p) {
  let left = p * 40 * (ROUTE.length - 1);
  for (let i = 1; i < ROUTE.length; i++) {
    const [a, b] = [ROUTE[i - 1], ROUTE[i]],
      dx = Math.sign(b[0] - a[0]),
      dy = Math.sign(b[1] - a[1]),
      step = Math.min(left, 40);
    if (left <= 40 || i === ROUTE.length - 1) {
      const pt = [a[0] + dx * step, a[1] + dy * step];
      return {
        pt,
        heading: (Math.atan2(dy, dx) * 180) / Math.PI,
        done: [...ROUTE.slice(0, i), pt],
        ahead: [pt, ...ROUTE.slice(i)],
      };
    }
    left -= 40;
  }
}

// Low blocks in every street cell, tallest at the back. Heights come from the
// cell's position, so the city looks the same on every visit.
function blocks() {
  const out = [];
  for (let s = -160; s <= 280; s += 40) {
    for (let x0 = -120; x0 <= 160; x0 += 40) {
      const y0 = s - x0;
      if (y0 < -120 || y0 > 160) continue;
      const [cx, cy] = iso([x0 + 20, y0 + 20]);
      if (cx < -40 || cx > W + 40 || cy < -20 || cy > H + 40) continue;
      const h = 4 + ((Math.abs(x0 * 7 + y0 * 13) / 40) % 4) * 3,
        x1 = x0 + 32,
        y1 = y0 + 32,
        a = x0 + 8,
        b = y0 + 8;
      const up = (pt) => [pt[0], pt[1] - h];
      const poly = (cls, pts) =>
        svg("polygon", {
          class: cls,
          points: pts.map((p) => p.join(",")).join(" "),
        });
      const [p00, p10, p11, p01] = [
        iso([a, b]),
        iso([x1, b]),
        iso([x1, y1]),
        iso([a, y1]),
      ];
      out.push(
        poly("blk-r", [p10, p11, up(p11), up(p10)]),
        poly("blk-l", [p01, p11, up(p11), up(p01)]),
        poly("blk-top", [up(p00), up(p10), up(p11), up(p01)]),
      );
    }
  }
  return out;
}

// The words for what the map shows, so it never passes for GPS.
export function busWhere(nb) {
  const wait = nb.waiting_time_minutes,
    left = nb.arrives_in_minutes;
  if (left <= 0) return [t("routeHere")];
  if (wait > 60)
    return [t("leavesTerminus") + " ", el("b", { text: nb.dep_time_only })];
  if (wait > 0) return [t("routeWaiting", { n: wait })];
  return [t("routeOnWay", { n: left })];
}

export function routeMap(d) {
  const nb = d.nearest_bus,
    wait = nb.waiting_time_minutes,
    left = Math.max(nb.arrives_in_minutes, 0),
    p = wait >= 0 ? 0 : Math.min(1, -wait / (left - wait)),
    here = nb.arrives_in_minutes <= 0,
    bus = along(here ? 1 : p),
    stop = ROUTE[ROUTE.length - 1];
  const streets = [];
  for (let v = -120; v <= 200; v += 40)
    streets.push(`M${v} -200 L${v} 240`, `M-200 ${v} L240 ${v}`);
  // things lying on the ground: flattened by the same projection
  const flat = (cls, pt, turn = 0) =>
    el("span", {
      class: "ft-route-flat " + cls,
      style: {
        ...at(pt),
        transform: `translate(-50%, -50%) scaleY(0.5) rotate(45deg) rotate(${turn}deg)`,
      },
    });
  return el(
    "div",
    { class: "ft-route" + (here ? " is-here" : "") },
    svg(
      "svg",
      { viewBox: `0 0 ${W} ${H}`, "aria-hidden": "true" },
      svg("path", { class: "road", d: streets.join(" "), transform: GROUND }),
      ...blocks(),
      svg(
        "g",
        { transform: GROUND },
        svg("path", { class: "beyond", d: PAST }),
        svg("path", { class: "glow", d: line(bus.done) }),
        svg("path", { class: "done", d: line(bus.done) }),
        here ? null : svg("path", { class: "ahead", d: line(bus.ahead) }),
      ),
    ),
    p > 0 ? flat("ft-route-terminus", ROUTE[0]) : null,
    flat("ft-route-stop", stop),
    here
      ? // the bus is at your stop: a pin hovers over it, its shadow on the road
        [
          flat("ft-route-shadow", stop),
          el(
            "span",
            { class: "ft-route-pin", style: at(stop) },
            // the float moves; the drawing inside stands in the street's
            // plane, turned like the sides of the blocks
            el(
              "span",
              { class: "ft-route-pin-float" },
              svg(
                "svg",
                { viewBox: "0 0 24 24", "aria-hidden": "true" },
                svg("path", {
                  d: "M20 10c0 5-5.5 10.2-7.4 11.8a1 1 0 0 1-1.2 0C9.5 20.2 4 15 4 10a8 8 0 0 1 16 0Z",
                }),
                svg("circle", { cx: 12, cy: 10, r: 3 }),
              ),
            ),
          ),
        ]
      : el(
          "span",
          {
            class: "ft-route-flat ft-route-bus",
            style: {
              ...at(bus.pt),
              // the arrow points up: turn it along the road, then lay it flat
              transform: `translate(-50%, -50%) scaleY(0.5) rotate(45deg) rotate(${bus.heading + 90}deg)`,
            },
          },
          svg(
            "svg",
            { viewBox: "0 0 24 24", "aria-hidden": "true" },
            svg("path", { d: "M12 2 19 21 12 17 5 21Z" }),
          ),
        ),
    here ? null : el("span", { class: "ft-route-link", style: at(stop) }),
    el("span", {
      class: "ft-route-label ft-hued ft-hue-accent",
      style: at(stop),
      text: d.destination_stop,
    }),
  );
}
