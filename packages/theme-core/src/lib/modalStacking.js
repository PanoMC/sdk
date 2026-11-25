/**
 * Keeps Bootstrap modals and offcanvas panels above their backdrop.
 *
 * Bootstrap appends the backdrop to <body>, but plugin views render their modal where they are placed. When an
 * ancestor of that modal creates a stacking context (transform, filter, isolation, z-index, will-change, contain …;
 * themes use these for heroes, reveal animations and background washes), the modal is painted inside that context and
 * the body-level backdrop covers it: the page goes dark and nothing can be clicked.
 *
 * While a modal is open, every ancestor that creates such a context gets those properties neutralised with inline
 * `!important` values; they are restored when the modal is hidden. Nothing is moved in the DOM, so Svelte's node
 * bookkeeping is untouched.
 */

const SHOW_EVENTS = ["show.bs.modal", "show.bs.offcanvas"];
const HIDDEN_EVENTS = ["hidden.bs.modal", "hidden.bs.offcanvas"];

/** Inline overrides applied to a stacking-context ancestor while the modal is open. */
const NEUTRAL = {
  transform: "none",
  filter: "none",
  "backdrop-filter": "none",
  isolation: "auto",
  "z-index": "auto",
  "will-change": "auto",
  contain: "none",
  perspective: "none",
  "mix-blend-mode": "normal",
};

/** Whether `el` creates a stacking context that would trap a fixed-position descendant under the backdrop. */
export function createsStackingContext(cs) {
  return (
    (cs.transform && cs.transform !== "none") ||
    (cs.filter && cs.filter !== "none") ||
    (cs.backdropFilter && cs.backdropFilter !== "none") ||
    cs.isolation === "isolate" ||
    (cs.zIndex && cs.zIndex !== "auto" && cs.position && cs.position !== "static") ||
    (cs.willChange && /transform|filter|opacity|z-index/.test(cs.willChange)) ||
    (cs.contain && /paint|layout|strict|content/.test(cs.contain)) ||
    (cs.perspective && cs.perspective !== "none") ||
    (cs.mixBlendMode && cs.mixBlendMode !== "normal")
  );
}

/** Installs the listeners on `doc`; returns a function that removes them and restores any patched ancestor. */
export function installModalStacking(doc = globalThis.document) {
  if (!doc || !doc.addEventListener) return () => {};
  const view = doc.defaultView;
  /** modal element → [{ el, previous: { prop: [value, priority] } }] */
  const patched = new Map();

  const restore = (modal) => {
    const list = patched.get(modal);
    if (!list) return;
    for (const { el, previous } of list) {
      for (const [prop, [value, priority]] of Object.entries(previous)) {
        if (value) el.style.setProperty(prop, value, priority);
        else el.style.removeProperty(prop);
      }
    }
    patched.delete(modal);
  };

  const onShow = (event) => {
    const modal = event.target;
    if (!(modal instanceof view.HTMLElement)) return;
    restore(modal);
    const list = [];
    for (let el = modal.parentElement; el && el !== doc.body && el !== doc.documentElement; el = el.parentElement) {
      if (!createsStackingContext(view.getComputedStyle(el))) continue;
      const previous = {};
      for (const [prop, value] of Object.entries(NEUTRAL)) {
        previous[prop] = [el.style.getPropertyValue(prop), el.style.getPropertyPriority(prop)];
        el.style.setProperty(prop, value, "important");
      }
      list.push({ el, previous });
    }
    if (list.length) patched.set(modal, list);
  };

  const onHidden = (event) => restore(event.target);

  for (const type of SHOW_EVENTS) doc.addEventListener(type, onShow, true);
  for (const type of HIDDEN_EVENTS) doc.addEventListener(type, onHidden, true);

  return () => {
    for (const type of SHOW_EVENTS) doc.removeEventListener(type, onShow, true);
    for (const type of HIDDEN_EVENTS) doc.removeEventListener(type, onHidden, true);
    for (const modal of [...patched.keys()]) restore(modal);
  };
}
