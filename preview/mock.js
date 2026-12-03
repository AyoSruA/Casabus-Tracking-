// Injected by preview/serve.py before the app's script. Replaces fetch,
// localStorage and alert so the page runs against one fake scenario.
(() => {
  const S = __SCENARIO__;
  const realFetch = window.fetch.bind(window);
  const behave = S.behave || {};
  const LIMIT = 160;
  let used = S.usage;

  // Each preview frame gets its own storage, seeded with the scenario's
  // remembered choice, so frames never overwrite each other's picks.
  const mem = new Map(
    S.saved ? [["casabus:last", JSON.stringify(S.saved)]] : [],
  );
  for (const k in S.storage || {}) mem.set(k, JSON.stringify(S.storage[k]));
  const store = {
    getItem: (k) => (mem.has(k) ? mem.get(k) : null),
    setItem: (k, v) => mem.set(k, String(v)),
    removeItem: (k) => mem.delete(k),
    clear: () => mem.clear(),
  };
  try {
    Object.defineProperty(window, "localStorage", {
      value: store,
      configurable: true,
    });
  } catch (e) {}

  const json = (body, status = 200) =>
    new Response(JSON.stringify(body), {
      status,
      headers: { "Content-Type": "application/json" },
    });
  const usage = () => ({ used, limit: LIMIT, left: Math.max(LIMIT - used, 0) });

  window.fetch = async (input, init = {}) => {
    const url = new URL(
      typeof input === "string" ? input : input.url,
      location.href,
    );
    const b = behave[url.pathname];
    if (b === "hang") {
      // never answers, but gives up when the app aborts, like a real fetch
      return new Promise(
        (_, reject) =>
          init.signal &&
          init.signal.addEventListener("abort", () =>
            reject(
              new DOMException("The operation was aborted.", "AbortError"),
            ),
          ),
      );
    }
    if (b === "offline") throw new TypeError("Failed to fetch");
    if (b === "html500") {
      return new Response(
        "<!DOCTYPE html><title>500 Internal Server Error</title><h1>Internal Server Error</h1>",
        { status: 500, headers: { "Content-Type": "text/html" } },
      );
    }
    if (b && typeof b === "object") return json(b.body, b.status);
    await new Promise((r) => setTimeout(r, 60)); // a little latency, like a real server
    const opts = { signal: init.signal };
    const state = () =>
      realFetch(
        `/mock/state${url.search}&clock=${encodeURIComponent(S.clock)}`,
        opts,
      );
    switch (url.pathname) {
      case "/api/lines":
        return realFetch("/mock/lines", opts);
      case "/api/line":
        return realFetch("/mock/line" + url.search, opts);
      case "/api/usage":
        return json(usage());
      case "/api/state":
        return state();
      case "/api/refresh": {
        const res = await state(),
          data = await res.json();
        if (!res.ok) return json(data, res.status);
        if (used < LIMIT) used += 1; // as if HERE was called
        return json({ ...data, usage: usage() });
      }
    }
    return realFetch(input, init);
  };

  // A real browser shows a native dialog. Here it is drawn inside the frame,
  // so one alert does not block the whole gallery.
  window.alert = (msg) => {
    const box = document.createElement("div");
    box.style.cssText =
      "position:fixed;inset:0;display:grid;place-items:center;background:#0008;z-index:9;font:14px system-ui,sans-serif";
    box.innerHTML =
      '<div style="background:#f4f4f5;color:#18181b;border-radius:10px;padding:18px 20px;max-width:300px;box-shadow:0 10px 30px #0006">' +
      '<div style="font-size:11px;color:#71717a;margin-bottom:8px">native alert() from the page</div><div class="m"></div>' +
      '<div style="text-align:right;margin-top:14px"><span style="background:#2563eb;color:#fff;padding:5px 14px;border-radius:6px;cursor:pointer">OK</span></div></div>';
    box.querySelector(".m").textContent = msg;
    box.querySelector("span").onclick = () => box.remove();
    document.body.appendChild(box);
  };

  if (S.auto_refresh) {
    addEventListener("load", () =>
      setTimeout(
        () => document.getElementById("refresh-btn").click(),
        S.auto_refresh,
      ),
    );
  }
  // clicks: [selector, ...] pressed one after another once the page has settled
  if (S.clicks) {
    addEventListener("load", () =>
      S.clicks.forEach((sel, i) =>
        setTimeout(
          () => {
            const el = document.querySelector(sel);
            if (el) el.click();
          },
          700 + i * 400,
        ),
      ),
    );
  }
})();
