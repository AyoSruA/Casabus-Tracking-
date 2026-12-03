// fetch wrapper: JSON in, { res, data } out, and every request ends within REQUEST_TIMEOUT.
import { REQUEST_TIMEOUT } from "./config.js";

export async function getJSON(url, opts) {
  opts = opts || {};
  const ctrl = new AbortController(),
    outer = opts.signal;
  if (outer)
    outer.addEventListener("abort", () => ctrl.abort(), { once: true });
  const timer = setTimeout(() => ctrl.abort(), REQUEST_TIMEOUT);
  try {
    const res = await fetch(
      url,
      Object.assign({}, opts, { signal: ctrl.signal }),
    );
    let data;
    try {
      data = await res.json();
    } catch (e) {
      data = { error: "Response was not JSON (" + res.status + ")" };
    }
    return { res: res, data: data };
  } catch (e) {
    if (outer && outer.aborted) {
      const a = new Error("Aborted");
      a.name = "AbortError";
      throw a;
    }
    throw e;
  } finally {
    clearTimeout(timer);
  }
}

// Resolves with the promise's value, but not before ms have passed.
export async function atLeast(ms, promise) {
  const [r] = await Promise.allSettled([
    promise,
    new Promise((done) => setTimeout(done, ms)),
  ]);
  if (r.status === "rejected") throw r.reason;
  return r.value;
}
