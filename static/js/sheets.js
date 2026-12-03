// Bottom sheets for picking a line and a stop.
import { emptyState, iconButton, segmented } from "./components.js";
import { destination, el, keepFocus } from "./dom.js";
import { loadState, pickLine, renderFields } from "./home.js";
import { t } from "./i18n/index.js";
import { icon } from "./icons.js";
import {
  line,
  lines,
  noStops,
  remember,
  sel,
  setSheet,
  sheet,
} from "./state.js";

function openSheet(title, searchLabel, render) {
  closeSheet(true);
  const body = el("div", { class: "ft-sheet-body" });
  const bar = el("div", { class: "ft-sheet-bar" }); // stays put while the body scrolls
  const input = searchLabel
    ? el("input", {
        type: "search",
        placeholder: searchLabel,
        "aria-label": searchLabel,
        autocomplete: "off",
      })
    : null;
  const panel = el(
    "div",
    {
      class: "ft-sheet",
      role: "dialog",
      "aria-modal": "true",
      "aria-label": title,
      tabindex: "-1",
    },
    el("div", { class: "ft-sheet-grab" }),
    el(
      "div",
      { class: "ft-sheet-head" },
      el("h2", { class: "ft-sheet-title", text: title }),
      iconButton("x", t("close"), { onClick: () => closeSheet() }),
    ),
    input ? el("label", { class: "ft-search" }, icon("search"), input) : null,
    bar,
    body,
  );
  const layer = el("div", { class: "ft-sheet-layer" }, panel);
  layer.addEventListener("click", (e) => {
    if (e.target === layer) closeSheet();
  });
  setSheet({ layer: layer, panel: panel, opener: document.activeElement });
  const update = () =>
    render(body, input ? input.value.trim().toLowerCase() : "", bar);
  if (input) input.addEventListener("input", update);
  document.body.append(layer);
  document.body.classList.add("sheet-open");
  update();
  panel.focus();
  const chosen = body.querySelector('[aria-current="true"]');
  if (chosen) chosen.scrollIntoView({ block: "center" });
}
function closeSheet(silent) {
  if (!sheet) return;
  sheet.layer.remove();
  document.body.classList.remove("sheet-open");
  const opener = sheet.opener;
  setSheet(null);
  if (!silent && opener && opener.focus) opener.focus();
}
document.addEventListener("keydown", (e) => {
  if (!sheet) return;
  if (e.key === "Escape") {
    e.preventDefault();
    closeSheet();
    return;
  }
  if (e.key !== "Tab") return; // keep focus inside the open sheet
  const f = sheet.panel.querySelectorAll(
    'button:not([disabled]):not([tabindex="-1"]), input, [tabindex="0"]',
  );
  if (!f.length) return;
  const first = f[0],
    last = f[f.length - 1];
  if (
    e.shiftKey &&
    (document.activeElement === first || document.activeElement === sheet.panel)
  ) {
    e.preventDefault();
    last.focus();
  } else if (!e.shiftKey && document.activeElement === last) {
    e.preventDefault();
    first.focus();
  }
});

export function openLineSheet() {
  openSheet(t("chooseLineTitle"), t("searchLines"), (body, q) => {
    const shown = lines.filter(
      (ref) => !q || ref.toLowerCase().indexOf(q) >= 0,
    );
    if (!shown.length) {
      body.replaceChildren(
        emptyState({
          small: true,
          icon: "search",
          title: t("noLineResult", { q: q }),
        }),
      );
      return;
    }
    const tile = (ref) =>
      el(
        "button",
        {
          type: "button",
          class: "line-opt" + (noStops.has(ref) ? " is-soon" : ""),
          "aria-current": ref === sel.line ? "true" : null,
          "aria-label":
            t("lineAria", { line: ref }) +
            (noStops.has(ref) ? ", " + t("comingSoon") : ""),
          onclick: () => {
            closeSheet();
            if (ref !== sel.line || !line) pickLine(ref);
          },
        },
        el("span", { text: ref }),
      );
    const grid = (refs) => el("div", { class: "line-grid" }, refs.map(tile));
    const ready = shown.filter((ref) => !noStops.has(ref)),
      soon = shown.filter((ref) => noStops.has(ref));
    body.replaceChildren(
      ...(ready.length ? [grid(ready)] : []),
      ...(soon.length
        ? [
            el(
              "h3",
              { class: "sheet-section" },
              el("span", { text: t("comingSoon") }),
              el("span", {
                class: "sheet-section-note",
                text: t("noStopsYet"),
              }),
            ),
            grid(soon),
          ]
        : []),
    );
  });
}
export function openStopSheet() {
  if (!line) return;
  let dirKey = sel.direction;
  openSheet(
    t("chooseStopTitle"),
    t("searchStops"),
    function render(body, q, bar) {
      const dir =
        line.directions.find((d) => d.key === dirKey) || line.directions[0];
      const parts = [];
      bar.replaceChildren();
      if (line.directions.length > 1) {
        bar.append(
          segmented(
            t("direction"),
            line.directions.map((d) => ({
              value: d.key,
              label: t("to", { dest: destination(d) }),
            })),
            dir.key,
            (val) => {
              dirKey = val;
              keepFocus(() => render(body, q, bar));
              body.scrollTop = 0;
            },
          ),
        );
      }
      const terminus = dir.label.split("→")[0].trim();
      const shown = dir.stations.filter(
        (s) => !q || s.name.toLowerCase().indexOf(q) >= 0,
      );
      if (!shown.length) {
        parts.push(
          emptyState({
            small: true,
            icon: "search",
            title: t("noStopResult", { q: q }),
          }),
        );
      } else {
        const list = el("ul", { class: "ft-stops" });
        if (!q)
          list.append(
            el(
              "li",
              null,
              el(
                "div",
                { class: "ft-stop is-terminus" },
                el("span", { class: "ft-stop-node" }),
                el("span", { class: "ft-stop-name", text: terminus }),
                el("span", {
                  class: "ft-stop-no",
                  text: t("departsHere"),
                }),
              ),
            ),
          );
        shown.forEach((s) => {
          const chosen = dir.key === sel.direction && s.no === sel.station;
          list.append(
            el(
              "li",
              null,
              el(
                "button",
                {
                  type: "button",
                  class: "ft-stop",
                  "aria-current": chosen ? "true" : null,
                  onclick: () => {
                    closeSheet();
                    Object.assign(sel, {
                      direction: dir.key,
                      station: s.no,
                    });
                    renderFields();
                    remember();
                    loadState();
                  },
                },
                el("span", { class: "ft-stop-node" }),
                el("span", { class: "ft-stop-name", text: s.name }),
                el("span", { class: "ft-stop-no", text: String(s.no) }),
              ),
            ),
          );
        });
        parts.push(list);
      }
      body.replaceChildren.apply(body, parts);
    },
  );
}
