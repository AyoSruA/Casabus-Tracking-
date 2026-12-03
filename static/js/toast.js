// Toasts: at most three on screen; one with the same key replaces the old one.
import { iconButton } from "./components.js";
import { $, el } from "./dom.js";
import { t } from "./i18n/index.js";
import { icon } from "./icons.js";

const TOAST_ICON = {
  success: "circle-check",
  info: "info",
  warning: "triangle-alert",
  danger: "circle-alert",
  loading: "loader-circle",
};
const TOAST_MS = {
  success: 4000,
  info: 4000,
  warning: 6000,
  danger: 0,
  loading: 0,
};
const toasts = new Map();
let toastSeq = 0;
export function toast(o) {
  const id = o.key || "toast" + ++toastSeq,
    tone = o.tone || "info";
  dismiss(id);
  const node = el(
    "div",
    {
      class:
        "ft-toast ft-hued ft-hue-" + (tone === "loading" ? "accent" : tone),
      role: tone === "danger" || tone === "warning" ? "alert" : "status",
    },
    el(
      "span",
      { class: "ft-toast-icon" },
      icon(TOAST_ICON[tone], tone === "loading" ? "ft-spin" : null),
    ),
    el(
      "div",
      { class: "ft-toast-body" },
      el("div", { class: "ft-toast-title", text: o.title }),
      o.message ? el("div", { class: "ft-toast-msg", text: o.message }) : null,
    ),
    el(
      "div",
      { class: "ft-toast-actions" },
      o.action
        ? el("button", {
            type: "button",
            class: "ft-toast-action",
            text: o.action,
            onclick: () => {
              dismiss(id);
              o.onAction();
            },
          })
        : null,
      tone !== "loading"
        ? iconButton("x", t("dismiss"), {
            variant: "ghost",
            onClick: () => dismiss(id),
          })
        : null,
    ),
  );
  const ms = o.duration != null ? o.duration : TOAST_MS[tone];
  toasts.set(id, {
    node: node,
    timer: ms ? setTimeout(() => dismiss(id), ms) : null,
  });
  $("toasts").append(node);
  while (toasts.size > 3) dismiss(toasts.keys().next().value);
  return id;
}
function dismiss(id) {
  const t = toasts.get(id);
  if (!t) return;
  clearTimeout(t.timer);
  t.node.remove();
  toasts.delete(id);
}
