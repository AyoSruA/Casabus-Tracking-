import { prefs } from "../prefs.js";
import en from "./en.js";
import fr from "./fr.js";

const STR = { en, fr };

// t("arrivesIn", { n: 7 }) -> "Arrives in 7 min". Unknown keys fall back to English, then to the key.
export function t(key, vars) {
  let s = (STR[prefs.lang] || STR.en)[key];
  if (s == null) s = STR.en[key] == null ? key : STR.en[key];
  return vars
    ? s.replace(/\{(\w+)\}/g, (m, k) => (vars[k] == null ? m : vars[k]))
    : s;
}
