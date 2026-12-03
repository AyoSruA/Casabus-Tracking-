// The live-traffic quota: how many HERE updates are left today, shared by everyone.
import { getJSON } from "./api.js";
import { KEYS } from "./config.js";
import { renderRefreshButton } from "./home.js";
import { t } from "./i18n/index.js";
import { renderSettings } from "./settings.js";
import { setUsageData, usage, view } from "./state.js";
import { load, store } from "./storage.js";
import { toast } from "./toast.js";

export function setUsage(u) {
  setUsageData(u);
  renderRefreshButton();
  if (view === "settings") renderSettings();
}
export async function loadUsage() {
  try {
    const r = await getJSON("/api/usage");
    if (r.res.ok && typeof r.data.used === "number") setUsage(r.data);
  } catch (e) {
    console.error("Could not load the live-update counter:", e);
  }
}
export function warnQuota() {
  if (
    !usage ||
    !usage.limit ||
    usage.left === 0 ||
    usage.used / usage.limit < 0.75
  )
    return;
  const today = new Date().toISOString().slice(0, 10);
  if (load(KEYS.warned, "") === today) return;
  store(KEYS.warned, today);
  toast({
    key: "quota",
    tone: usage.used / usage.limit >= 0.9 ? "danger" : "warning",
    title: t("lowQuota", { n: usage.left }),
  });
}
