// Theme, accent and language. A classic (non-module) script loaded in <head>
// so the right colours are set before the first paint: no flash of the wrong
// theme. The modules read it through prefs.js.
(function () {
  "use strict";
  const PREFS_KEY = "fintobis:prefs"; // same as KEYS.prefs in config.js
  const PRESETS = ["sky", "lime", "teal", "coral", "amber"]; // same as config.js

  function load(key, fallback) {
    try {
      const v = JSON.parse(localStorage.getItem(key));
      return v == null ? fallback : v;
    } catch (e) {
      return fallback;
    }
  }
  function store(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch (e) {}
  }

  const browserLang = (navigator.language || "").toLowerCase().startsWith("fr")
    ? "fr"
    : "en";
  const prefs = Object.assign(
    { theme: "system", accent: "sky", custom: null, lang: browserLang },
    load(PREFS_KEY, {}),
  );
  const media = window.matchMedia
    ? window.matchMedia("(prefers-color-scheme: light)")
    : null;

  function resolvedTheme() {
    return prefs.theme === "system"
      ? media && media.matches
        ? "light"
        : "dark"
      : prefs.theme;
  }

  function rgb(hex) {
    return [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  }
  function luminance(hex) {
    const c = rgb(hex).map((x) =>
      x <= 0.04045 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4),
    );
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  }
  function contrast(a, b) {
    const x = luminance(a),
      y = luminance(b);
    return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
  }
  function mix(a, b, p) {
    // p of a over b
    const A = rgb(a),
      B = rgb(b);
    return (
      "#" +
      A.map((x, i) =>
        Math.round((x * p + B[i] * (1 - p)) * 255)
          .toString(16)
          .padStart(2, "0"),
      ).join("")
    );
  }
  // Any colour becomes an accent trio: the fill, a text shade that reads 4.5:1 on
  // the theme's surface, and the darker or lighter of two inks on the fill.
  function customAccent(hex, theme) {
    const surface = theme === "light" ? "#ffffff" : "#141416",
      ink = theme === "light" ? "#111113" : "#f4f4f5";
    let text = hex;
    for (let p = 0; p <= 1 && contrast(text, surface) < 4.5; p += 0.05)
      text = mix(ink, hex, p);
    const on =
      contrast("#111113", hex) >= contrast("#ffffff", hex)
        ? "#111113"
        : "#ffffff";
    return { fill: hex, ink: text, on: on };
  }

  function applyPrefs() {
    const root = document.documentElement,
      theme = resolvedTheme();
    root.dataset.theme = theme;
    root.lang = prefs.lang;
    ["--accent", "--accent-ink", "--on-accent"].forEach((p) =>
      root.style.removeProperty(p),
    );
    if (
      prefs.accent === "custom" &&
      /^#[0-9a-f]{6}$/i.test(prefs.custom || "")
    ) {
      delete root.dataset.accent;
      const c = customAccent(prefs.custom, theme);
      root.style.setProperty("--accent", c.fill);
      root.style.setProperty("--accent-ink", c.ink);
      root.style.setProperty("--on-accent", c.on);
    } else {
      root.dataset.accent =
        PRESETS.indexOf(prefs.accent) >= 0 ? prefs.accent : "sky";
    }
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.content = theme === "light" ? "#f5f5f3" : "#0b0b0c";
  }
  function savePrefs() {
    store(PREFS_KEY, prefs);
    applyPrefs();
  }
  applyPrefs();
  if (media && media.addEventListener)
    media.addEventListener("change", () => {
      if (prefs.theme === "system") applyPrefs();
    });

  window.FinTobisTheme = {
    prefs,
    applyPrefs,
    savePrefs,
    resolvedTheme,
    customAccent,
  };
})();
