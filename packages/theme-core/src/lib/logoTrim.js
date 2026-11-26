/**
 * Logos often come with a wide transparent margin (Pano's default logo: 500×500 with the drawing in 311×255), so a
 * logo sized to a 44px bar shows a 22px drawing. A theme marks its logo images with `data-logo-trim`; this scales the
 * visible drawing up to the size the theme gave the image, centred, without changing the layout box.
 *
 * It uses the `translate` / `scale` properties (not `transform`), so a theme's own transform animation on the logo
 * keeps working. Images from another origin cannot be read and stay as they are. Opt-in only: themes that size their
 * logo around the margin are not touched.
 */

const SELECTOR = "img[data-logo-trim]";
/** Below this much margin (share of the image) nothing changes. */
const MIN_MARGIN = 0.06;
/** At most this much enlargement, so a nearly empty image does not turn into a blur. */
const MAX_SCALE = 3;

/** @type {Map<string, {x0: number, y0: number, x1: number, y1: number, w: number, h: number} | null>} */
const boxes = new Map();

/** The box of the visible (non-transparent) pixels of a loaded image, or null when it cannot be read. */
export function visibleBox(img, doc = img.ownerDocument) {
  const w = img.naturalWidth;
  const h = img.naturalHeight;
  if (!w || !h) return null;

  // Read a small copy: enough to find the edges, cheap for big logos.
  const step = Math.max(1, Math.ceil(Math.max(w, h) / 256));
  const cw = Math.ceil(w / step);
  const ch = Math.ceil(h / step);

  try {
    const canvas = doc.createElement("canvas");
    canvas.width = cw;
    canvas.height = ch;
    const g = canvas.getContext("2d", { willReadFrequently: true });
    if (!g) return null;
    g.drawImage(img, 0, 0, cw, ch);
    const data = g.getImageData(0, 0, cw, ch).data;

    let x0 = cw;
    let y0 = ch;
    let x1 = -1;
    let y1 = -1;
    for (let y = 0; y < ch; y++) {
      for (let x = 0; x < cw; x++) {
        if (data[(y * cw + x) * 4 + 3] > 12) {
          if (x < x0) x0 = x;
          if (x > x1) x1 = x;
          if (y < y0) y0 = y;
          if (y > y1) y1 = y;
        }
      }
    }
    if (x1 < 0) return null;

    return { x0: x0 / cw, y0: y0 / ch, x1: (x1 + 1) / cw, y1: (y1 + 1) / ch, w: cw, h: ch };
  } catch {
    // A cross-origin image taints the canvas.
    return null;
  }
}

/** The `translate` and `scale` values that make the visible box fill the image box, or null for no change. */
export function trimStyle(box) {
  if (!box) return null;
  const fw = box.x1 - box.x0;
  const fh = box.y1 - box.y0;
  if (fw <= 0 || fh <= 0) return null;
  if (1 - fw < MIN_MARGIN && 1 - fh < MIN_MARGIN) return null;

  const scale = Math.min(1 / fw, 1 / fh, MAX_SCALE);
  // Move the centre of the drawing to the centre of the image box (percentages of the image box).
  const cx = (box.x0 + box.x1) / 2 - 0.5;
  const cy = (box.y0 + box.y1) / 2 - 0.5;
  const round = (n) => Math.round(n * 1000) / 1000;

  return { translate: `${round(-cx * scale * 100)}% ${round(-cy * scale * 100)}%`, scale: `${round(scale)}` };
}

/**
 * The trim of the site logo is remembered in this cookie (`<logo hash>~<x %>~<y %>~<scale>`), so the server renders the
 * next pages with it (see logoTrimHeadStyle) and the logo does not grow after the page opened.
 */
export const LOGO_TRIM_COOKIE = "pano_logo_trim";
const HASH = /^[A-Za-z0-9_-]{1,80}$/;
const NUMBER = /^-?\d{1,4}(\.\d{1,3})?$/;

function logoHash(src) {
  try {
    const url = new URL(src, "http://x");
    if (!url.pathname.endsWith("/website-logo")) return null;
    const hash = url.searchParams.get("hash");
    return hash && HASH.test(hash) ? hash : null;
  } catch {
    return null;
  }
}

/** Parses the cookie; null when it is missing or not exactly the expected shape. */
export function parseLogoTrimCookie(value) {
  if (typeof value !== "string") return null;
  const [hash, x, y, scale, ...rest] = value.split("~");
  if (rest.length || !HASH.test(hash || "") || ![x, y, scale].every((n) => NUMBER.test(n || ""))) return null;
  return { hash, x: Number(x), y: Number(y), scale: Number(scale) };
}

/**
 * The `<style>` the server puts in the page head: the remembered trim of the site logo, and the other marked logos
 * kept invisible until they are measured (shown after 1.5 s anyway, should the script not run).
 */
export function logoTrimHeadStyle(cookieValue) {
  const saved = parseLogoTrimCookie(cookieValue);
  const known = saved ? `[src*="hash=${saved.hash}"]` : "";
  const rules = [
    `img[data-logo-trim]:not([data-logo-trimmed])${known ? `:not(${known})` : ""}{opacity:0;animation:pano-logo-reveal 0s 1.5s forwards}`,
    "@keyframes pano-logo-reveal{to{opacity:1}}",
  ];
  if (saved && saved.scale !== 1) {
    rules.push(`img[data-logo-trim]${known}{translate:${saved.x}% ${saved.y}%;scale:${saved.scale}}`);
  }
  return `<style data-pano-logo-trim>${rules.join("")}</style>`;
}

function remember(src, style, doc) {
  const hash = logoHash(src);
  if (!hash || !doc) return;
  const [x, y] = style ? style.translate.split(" ").map((v) => parseFloat(v)) : [0, 0];
  const value = `${hash}~${x}~${y}~${style ? style.scale : 1}`;
  if (!parseLogoTrimCookie(value)) return;
  try {
    doc.cookie = `${LOGO_TRIM_COOKIE}=${value}; path=/; max-age=31536000; SameSite=Lax`;
  } catch {
    // no cookies: the logo is measured on every page instead
  }
}

function apply(img) {
  const src = img.currentSrc || img.src;
  if (!src || !img.complete || !img.naturalWidth) return;
  if (img.dataset.logoTrimmed === src) return;

  const first = !boxes.has(src);
  if (first) boxes.set(src, visibleBox(img));
  const style = trimStyle(boxes.get(src));

  img.style.translate = style ? style.translate : "";
  img.style.scale = style ? style.scale : "";
  img.dataset.logoTrimmed = src;
  if (first) remember(src, style, img.ownerDocument);
}

function watch(img) {
  if (img.__panoLogoTrim) return;
  img.__panoLogoTrim = true;
  img.addEventListener("load", () => apply(img));
  apply(img);
}

/**
 * Trims every `img[data-logo-trim]` now and whenever one is added or its `src` changes. Returns the stop function.
 *
 * @param {Document} doc
 */
export function installLogoTrim(doc) {
  if (!doc?.body || typeof MutationObserver !== "function") return () => {};

  doc.querySelectorAll(SELECTOR).forEach(watch);

  const observer = new MutationObserver((records) => {
    for (const record of records) {
      if (record.type === "attributes") {
        const target = /** @type {HTMLImageElement} */ (record.target);
        if (target.matches?.(SELECTOR)) {
          watch(target);
          apply(target);
        }
        continue;
      }
      record.addedNodes.forEach((node) => {
        if (node.nodeType !== 1) return;
        const el = /** @type {Element} */ (node);
        if (el.matches(SELECTOR)) watch(/** @type {HTMLImageElement} */ (el));
        el.querySelectorAll?.(SELECTOR).forEach(watch);
      });
    }
  });

  observer.observe(doc.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["src", "data-logo-trim"] });

  return () => observer.disconnect();
}
