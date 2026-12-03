// Saved stops: up to MAX_SAVED, kept in this browser only.
import { getJSON } from "./api.js";
import {
  button,
  confidencePill,
  emptyState,
  iconButton,
  lineBadge,
  pill,
  skel,
} from "./components.js";
import { KEYS, MAX_SAVED } from "./config.js";
import { $, destination, el, hm } from "./dom.js";
import { confidenceOf, loadLine, loadState, renderSaveButton } from "./home.js";
import { t } from "./i18n/index.js";
import { showView } from "./nav.js";
import {
  currentDir,
  currentStop,
  editing,
  query,
  remember,
  saved,
  sel,
  selKey,
  setEditing,
  setSaved,
} from "./state.js";
import { store } from "./storage.js";
import { toast } from "./toast.js";

export function isSaved(s) {
  return saved.some((x) => selKey(x) === selKey(s));
}
function storeSaved() {
  store(KEYS.saved, saved);
}
export function toggleSave() {
  const st = currentStop(),
    dir = currentDir();
  if (!st) return;
  const i = saved.findIndex((x) => selKey(x) === selKey(sel));
  if (i >= 0) {
    const item = saved.splice(i, 1)[0];
    storeSaved();
    toast({
      key: "save",
      tone: "info",
      title: t("removed"),
      action: t("undo"),
      onAction: () => {
        saved.splice(i, 0, item);
        storeSaved();
        renderSaveButton();
      },
    });
  } else if (saved.length >= MAX_SAVED) {
    toast({
      key: "save",
      tone: "warning",
      title: t("savedFull", { n: MAX_SAVED }),
    });
  } else {
    const item = {
      line: sel.line,
      direction: sel.direction,
      station: sel.station,
      stop: st.name,
      dest: destination(dir),
    };
    saved.push(item);
    storeSaved();
    toast({
      key: "save",
      tone: "success",
      title: t("saved"),
      action: t("undo"),
      onAction: () => {
        setSaved(saved.filter((x) => x !== item));
        storeSaved();
        renderSaveButton();
      },
    });
  }
  renderSaveButton();
}
export function renderSaved() {
  const v = $("view-saved");
  const head = el(
    "div",
    { class: "ft-screen-head" },
    el("h1", { class: "ft-screen-title", text: t("savedTitle") }),
    saved.length
      ? button("ghost", editing ? t("done") : t("edit"), {
          sm: true,
          onClick: () => {
            setEditing(!editing);
            renderSaved();
          },
        })
      : null,
  );
  if (!saved.length) {
    setEditing(false);
    v.replaceChildren(
      head,
      emptyState({
        tone: "accent",
        icon: "star",
        title: t("noSavedTitle"),
        message: t("noSavedMsg"),
        action: t("findStop"),
        actionVariant: "primary",
        onAction: () => showView("home"),
      }),
    );
    return;
  }
  const list = el("div", { class: "saved-list" });
  saved.forEach((item, i) => {
    const text = el(
      "span",
      { class: "ft-saved-text" },
      el("span", {
        class: "ft-saved-stop",
        style: { display: "block" },
        text: item.stop,
      }),
      el("span", {
        class: "ft-saved-dir",
        style: { display: "block" },
        text: t("to", { dest: item.dest }),
      }),
    );
    if (editing) {
      list.append(
        el(
          "div",
          { class: "ft-saved" },
          lineBadge(item.line, null, true),
          text,
          iconButton("trash-2", t("remove") + ": " + item.stop, {
            variant: "ghost",
            onClick: () => {
              saved.splice(i, 1);
              storeSaved();
              renderSaved();
            },
          }),
        ),
      );
      return;
    }
    const eta = el("span", { class: "ft-saved-eta" }, skel("48px", "24px"));
    list.append(
      el(
        "button",
        {
          type: "button",
          class: "ft-saved",
          onclick: () => openSaved(item),
        },
        lineBadge(item.line, null, true),
        text,
        eta,
      ),
    );
    fillSavedEta(item, eta);
  });
  v.replaceChildren(head, list);
}
async function fillSavedEta(item, slot) {
  try {
    const r = await getJSON("/api/state?" + query(item));
    if (!r.res.ok || r.data.error) {
      slot.replaceChildren(
        el("span", { class: "ft-saved-err", text: t("stopGone") }),
      );
      return;
    }
    const d = r.data,
      mins = d.nearest_bus.arrives_in_minutes;
    slot.replaceChildren(
      mins > 90
        ? el("span", {
            class: "ft-saved-clock",
            text: hm(d.nearest_bus.eta_time_only),
          })
        : el(
            "span",
            {
              class: "ft-saved-min",
              text: mins <= 0 ? t("now") : String(mins),
            },
            mins > 0 ? el("small", { text: t("min") }) : null,
          ),
      confidencePill(confidenceOf(d), true),
    );
  } catch (e) {
    slot.replaceChildren(
      pill("neutral", t("offline"), { sm: true, icon: "wifi-off" }),
    );
  }
}
async function openSaved(item) {
  showView("home");
  const result = await loadLine(
    item.line,
    item.direction,
    item.stop,
    item.station,
  );
  if (result) {
    remember();
    loadState();
  }
}
