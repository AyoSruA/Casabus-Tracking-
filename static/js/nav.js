// The bottom tab bar and switching between views.
import { $, el } from "./dom.js";
import {
  renderFields,
  renderRefreshButton,
  renderSaveButton,
  renderState,
} from "./home.js";
import { t } from "./i18n/index.js";
import { icon } from "./icons.js";
import { loadUsage } from "./quota.js";
import { renderSaved } from "./saved.js";
import { renderSettings } from "./settings.js";
import { booted, current, line, setView, view } from "./state.js";

const TABS = [
  ["home", "tabHome", "house"],
  ["saved", "tabSaved", "star"],
  ["settings", "tabSettings", "settings"],
];
function renderTabs() {
  $("tabs").setAttribute("aria-label", t("mainNav"));
  $("tabs").replaceChildren.apply(
    $("tabs"),
    TABS.map((x) =>
      el(
        "button",
        {
          type: "button",
          class: "ft-tab",
          "aria-current": view === x[0] ? "page" : null,
          onclick: () => showView(x[0]),
        },
        el("span", { class: "ft-tab-icon" }, icon(x[2])),
        t(x[1]),
      ),
    ),
  );
}
export function showView(name) {
  setView(name);
  ["home", "saved", "settings"].forEach((v) => {
    $("view-" + v).hidden = v !== name;
  });
  if (name === "saved") renderSaved();
  if (name === "settings") {
    renderSettings();
    loadUsage();
  }
  if (name === "home") renderSaveButton();
  renderTabs();
  window.scrollTo(0, 0);
}
export function renderAll() {
  document.title = t("appTitle");
  renderRefreshButton();
  if (booted) renderFields();
  if (current && line) renderState(current);
  renderTabs();
  if (view === "saved") renderSaved();
  if (view === "settings") renderSettings();
}
