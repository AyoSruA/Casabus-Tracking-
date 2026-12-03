// DOM helpers. Server data is always set as text, never as HTML.
export const $ = (id) => document.getElementById(id);
export function el(tag, props) {
  const e = document.createElement(tag);
  for (const k in props || {}) {
    const v = props[k];
    if (v == null || v === false) continue;
    if (k === "class") e.className = v;
    else if (k === "text") e.textContent = v;
    else if (k === "style") for (const s in v) e.style.setProperty(s, v[s]);
    else if (k.slice(0, 2) === "on") e.addEventListener(k.slice(2), v);
    else e.setAttribute(k, v === true ? "" : v);
  }
  for (let i = 2; i < arguments.length; i++) {
    [].concat(arguments[i]).forEach((c) => {
      if (c != null && c !== false) e.append(c);
    });
  }
  return e;
}

// Re-rendering a block loses focus: put it back on the control with the same key.
export function keepFocus(render) {
  const key =
    document.activeElement && document.activeElement.getAttribute("data-key");
  render();
  if (key) {
    const again = document.querySelector(
      '[data-key="' + CSS.escape(key) + '"]',
    );
    if (again) again.focus();
  }
}
export const hm = (s) => (s || "").slice(0, 5);
export const destination = (dir) => {
  const p = dir.label.split("→");
  return p[p.length - 1].trim();
};

// The same for SVG elements (attributes only, no event handlers).
export function svg(tag, attrs, ...kids) {
  const e = document.createElementNS("http://www.w3.org/2000/svg", tag);
  for (const k in attrs || {}) e.setAttribute(k, attrs[k]);
  e.append(...kids);
  return e;
}
