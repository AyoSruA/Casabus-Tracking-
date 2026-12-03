// Small builders for the design system components (ft-* classes in components.css).
import { el } from "./dom.js";
import { t } from "./i18n/index.js";
import { icon } from "./icons.js";

export function pill(tone, text, o) {
  o = o || {};
  return el(
    "span",
    {
      class: "ft-pill ft-hued ft-hue-" + tone + (o.sm ? " ft-pill-sm" : ""),
    },
    o.dot
      ? el("span", { class: "ft-dot" + (o.live ? " ft-dot-live" : "") })
      : null,
    o.icon ? icon(o.icon) : null,
    text,
  );
}
const CONFIDENCE = {
  live: ["success", { dot: true, live: true }], // green whatever the accent: "live" must never read as an error
  scheduled: ["neutral", { icon: "clock" }],
  estimated: ["warning", { icon: "triangle-alert" }],
};
export function confidencePill(level, sm) {
  const c = CONFIDENCE[level];
  return pill(c[0], t(level), Object.assign({ sm: sm }, c[1]));
}
export function button(variant, label, o) {
  o = o || {};
  return el(
    "button",
    {
      type: "button",
      id: o.id,
      class:
        "ft-btn ft-btn-" +
        variant +
        (o.sm ? " ft-btn-sm" : "") +
        (o.block ? " ft-btn-block" : ""),
      onclick: o.onClick,
    },
    o.icon ? icon(o.icon) : null,
    el("span", { text: label }),
  );
}
export function iconButton(name, label, o) {
  o = o || {};
  return el(
    "button",
    {
      type: "button",
      id: o.id,
      class: "ft-icon-btn" + (o.variant ? " ft-icon-btn-" + o.variant : ""),
      "aria-label": label,
      title: label,
      onclick: o.onClick,
    },
    icon(name),
  );
}
export function setLoading(btn, on, label) {
  btn.disabled = on;
  if (on) btn.setAttribute("aria-busy", "true");
  else btn.removeAttribute("aria-busy");
  btn.replaceChildren(
    icon(on ? "loader-circle" : "refresh-cw", on ? "ft-spin" : null),
    el("span", { text: label }),
  );
}
export function lineBadge(ref, tone, lg) {
  return el(
    "span",
    {
      class:
        "ft-line" +
        (tone ? " ft-line-" + tone : "") +
        (lg ? " ft-line-lg" : ""),
      "aria-label": t("lineAria", { line: ref }),
    },
    ref,
  );
}
export function skel(w, h, r) {
  return el("span", {
    class: "ft-skel",
    "aria-hidden": "true",
    style: { width: w, height: h, "border-radius": r || null },
  });
}
export function emptyState(o) {
  return el(
    "div",
    {
      class:
        "ft-empty ft-hue-" +
        (o.tone || "neutral") +
        (o.small ? " ft-empty-sm" : ""),
      role: o.tone === "danger" ? "alert" : null,
    },
    el("span", { class: "ft-empty-icon" }, icon(o.icon || "info")),
    el("div", { class: "ft-empty-title", text: o.title }),
    o.message ? el("div", { class: "ft-empty-msg", text: o.message }) : null,
    o.action
      ? button(o.actionVariant || "secondary", o.action, {
          sm: true,
          icon: o.actionIcon,
          onClick: o.onAction,
        })
      : null,
  );
}
export function segmented(label, options, value, onChange) {
  const group = el("div", {
    class: "ft-seg",
    role: "radiogroup",
    "aria-label": label,
  });
  options.forEach((o, i) => {
    const b = el(
      "button",
      {
        type: "button",
        role: "radio",
        "aria-checked": o.value === value ? "true" : "false",
        tabindex: o.value === value ? "0" : "-1",
        "data-key": label + ":" + o.value,
        onclick: () => onChange(o.value),
        onkeydown: (e) => {
          // arrow keys move between options
          const d =
            e.key === "ArrowRight" || e.key === "ArrowDown"
              ? 1
              : e.key === "ArrowLeft" || e.key === "ArrowUp"
                ? -1
                : 0;
          if (!d) return;
          e.preventDefault();
          const next = options[(i + d + options.length) % options.length].value;
          onChange(next);
          // the group was redrawn: focus follows the new choice
          const chosen = document.querySelector(
            '[data-key="' + CSS.escape(label + ":" + next) + '"]',
          );
          if (chosen) chosen.focus();
        },
      },
      o.icon ? icon(o.icon) : null,
      el("span", { text: o.label }),
    );
    group.append(b);
  });
  return group;
}
