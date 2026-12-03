// Entry point: wires the static markup, then loads lines, the chosen stop and the quota.
import { getJSON } from "./api.js";
import { SKELETON_DELAY } from "./config.js";
import { $ } from "./dom.js";
import {
  heroMessage,
  loadLine,
  loadState,
  refresh,
  renderHeroLoading,
} from "./home.js";
import { t } from "./i18n/index.js";
import { hydrateIcons } from "./icons.js";
import { renderAll } from "./nav.js";
import { loadUsage, warnQuota } from "./quota.js";
import { toggleSave } from "./saved.js";
import { openLineSheet, openStopSheet } from "./sheets.js";
import { lastChoice, setBooted, setLines } from "./state.js";

async function init() {
  hydrateIcons();
  $("line-field").addEventListener("click", openLineSheet);
  $("stop-field").addEventListener("click", openStopSheet);
  $("save-btn").addEventListener("click", toggleSave);
  $("refresh-btn").addEventListener("click", refresh);
  renderAll();
  const spin = setTimeout(renderHeroLoading, SKELETON_DELAY);
  try {
    const r = await getJSON("/api/lines");
    if (!r.res.ok || !Array.isArray(r.data.lines))
      throw new Error(r.data.error || "Server error " + r.res.status);
    setLines(r.data.lines);
  } catch (e) {
    clearTimeout(spin);
    console.error("Could not reach the server:", e);
    heroMessage({
      tone: "danger",
      icon: "wifi-off",
      title: t("offlineTitle"),
      message: t("offlineMsg"),
      action: t("tryAgain"),
      actionIcon: "refresh-cw",
      onAction: () => location.reload(),
    });
    return;
  }
  clearTimeout(spin);
  setBooted(true);
  const start = lastChoice();
  if (await loadLine(start.line, start.direction, start.stop, null))
    loadState();
  await loadUsage();
  warnQuota();
}

// Modules run after the document is parsed, so the markup is ready.
init();
