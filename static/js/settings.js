// The Settings view: theme, accent, language, quota and About.
import { segmented } from "./components.js";
import { ISSUES_URL, PRESETS } from "./config.js";
import { $, el, keepFocus } from "./dom.js";
import { t } from "./i18n/index.js";
import { icon } from "./icons.js";
import { renderAll } from "./nav.js";
import { customAccent, prefs, resolvedTheme, savePrefs } from "./prefs.js";
import { usage } from "./state.js";

export function renderSettings() {
  const v = $("view-settings");
  keepFocus(() => {
    const swatches = el("div", {
      class: "ft-swatches",
      role: "radiogroup",
      "aria-label": t("accent"),
    });
    PRESETS.forEach((n) =>
      swatches.append(
        el("button", {
          type: "button",
          role: "radio",
          class: "ft-swatch",
          "data-key": "accent:" + n,
          "aria-checked": prefs.accent === n ? "true" : "false",
          "aria-label": t(n),
          title: t(n),
          style: {
            "--sw": "var(--" + n + ")",
            "--sw-on": "var(--on-" + n + ")",
          },
          onclick: () => {
            prefs.accent = n;
            savePrefs();
            renderSettings();
          },
        }),
      ),
    );
    const picker = el("input", {
      type: "color",
      class: "color-input",
      tabindex: "-1",
      "aria-hidden": "true",
      value: prefs.custom || "#6cc4ff",
      oninput: (e) => {
        prefs.custom = e.target.value;
        prefs.accent = "custom";
        savePrefs();
      },
      onchange: () => renderSettings(),
    });
    const hasCustom = !!prefs.custom;
    swatches.append(
      el(
        "button",
        {
          type: "button",
          role: "radio",
          "data-key": "accent:custom",
          class: "ft-swatch ft-swatch-custom" + (hasCustom ? " has-color" : ""),
          "aria-checked": prefs.accent === "custom" ? "true" : "false",
          "aria-label": t("custom"),
          title: t("custom"),
          style: hasCustom
            ? {
                "--sw": prefs.custom,
                "--sw-on": customAccent(prefs.custom, resolvedTheme()).on,
              }
            : null,
          onclick: () => {
            if (hasCustom && prefs.accent !== "custom") {
              prefs.accent = "custom";
              savePrefs();
              renderSettings();
            } else picker.click();
          },
        },
        icon(hasCustom && prefs.accent === "custom" ? "palette" : "plus"),
      ),
      picker,
    );

    let meter;
    if (!usage) {
      meter = el("div", {
        class: "unavailable",
        text: t("usageUnavailable"),
      });
    } else {
      const pct = usage.limit
        ? Math.min(100, (usage.used / usage.limit) * 100)
        : 0;
      const tone = pct >= 90 ? "danger" : pct >= 75 ? "warning" : "accent";
      const foot =
        usage.left === 0
          ? t("quotaNone")
          : tone === "accent"
            ? t("quotaLeft", { n: usage.left })
            : t("quotaLow", { n: usage.left });
      meter = el(
        "div",
        { class: "ft-meter ft-hue-" + tone },
        el(
          "div",
          { class: "ft-meter-row" },
          el("span", {
            class: "ft-meter-label",
            text: t("quotaLabel"),
          }),
          el(
            "span",
            { class: "ft-meter-count" },
            String(usage.used),
            el("small", { text: " / " + usage.limit }),
          ),
        ),
        el(
          "div",
          {
            class: "ft-meter-track",
            role: "meter",
            "aria-label": t("quotaLabel"),
            "aria-valuemin": "0",
            "aria-valuemax": String(usage.limit),
            "aria-valuenow": String(usage.used),
          },
          el("div", {
            class: "ft-meter-fill",
            style: { width: pct + "%" },
          }),
        ),
        el(
          "div",
          { class: "ft-meter-foot" },
          tone !== "accent"
            ? icon(tone === "danger" ? "circle-alert" : "triangle-alert")
            : null,
          foot,
        ),
      );
    }
    const group = (title, ...kids) =>
      el(
        "div",
        { class: "group" },
        el("h2", { class: "group-title", text: title }),
        kids,
      );
    v.replaceChildren(
      el(
        "div",
        { class: "ft-screen-head" },
        el("h1", {
          class: "ft-screen-title",
          text: t("settingsTitle"),
        }),
      ),
      group(
        t("appearance"),
        segmented(
          t("appearance"),
          [
            { value: "system", label: t("system"), icon: "monitor" },
            { value: "light", label: t("light"), icon: "sun" },
            { value: "dark", label: t("dark"), icon: "moon" },
          ],
          prefs.theme,
          (val) => {
            prefs.theme = val;
            savePrefs();
            renderSettings();
          },
        ),
      ),
      group(t("accent"), swatches),
      group(
        t("language"),
        segmented(
          t("language"),
          [
            { value: "en", label: "English" },
            { value: "fr", label: "Français" },
          ],
          prefs.lang,
          (val) => {
            prefs.lang = val;
            savePrefs();
            renderAll();
          },
        ),
      ),
      group(
        t("liveTraffic"),
        el("p", {
          class: "group-text",
          text: t("liveTrafficMsg", {
            limit: usage ? usage.limit : 160,
          }),
        }),
        meter,
      ),
      group(
        t("about"),
        el("p", { class: "group-text", text: t("aboutText") }),
        el(
          "p",
          { class: "group-text" },
          el("a", {
            href: ISSUES_URL,
            target: "_blank",
            rel: "noopener",
            text: t("report"),
          }),
        ),
      ),
    );
  });
}
